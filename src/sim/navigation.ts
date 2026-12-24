import { ZOMBIE } from '../data/zombies'
import { clamp, overlapsCircle } from './collision'
import { GAME_MAP, isClosed } from './map'
import type { GameState, Vec2 } from './state'
import { segmentEntry } from './vision'

/** Caben en el paso libre de una puerta: 1,2 m menos el ancho del cuerpo. */
const CELL = 0.4
const { bounds } = GAME_MAP
const COLUMNS = Math.floor((bounds.maxX - bounds.minX) / CELL)
const ROWS = Math.floor((bounds.maxZ - bounds.minZ) / CELL)
const STRAIGHT = 2
const DIAGONAL = 3
/** Romper una puerta cuesta como dar un rodeo de varios metros. */
const DOOR_COST = 14
const FAR = 0xffff
const LOOK_AHEAD = 8
const MAX_CACHED = 16

const free = new Uint8Array(COLUMNS * ROWS)
/** Puerta que ocupa la celda, contando desde 1; 0 si ninguna. */
const doorAt = new Uint8Array(COLUMNS * ROWS)
for (let index = 0; index < free.length; index++) {
  const center = centerOf(index)
  if (!GAME_MAP.colliders.some((rect) => overlapsCircle(rect, center, ZOMBIE.radius))) free[index] = 1
  doorAt[index] = GAME_MAP.doors.findIndex((door) => overlapsCircle(door.rect, center, ZOMBIE.radius)) + 1
}

/**
 * Distancias a un destino desde todo el mapa. Se comparten entre los zombies
 * que van al mismo sitio. Se deducen del estado, así que no van en él.
 */
const cache = new Map<string, Uint16Array>()

export interface Route {
  point: Vec2
  /** Puerta cerrada en el camino. */
  door: string | undefined
}

/** Siguiente punto en línea recta hacia el destino, rodeando paredes. */
export function routeTo(state: Readonly<GameState>, from: Vec2, target: Vec2): Route | undefined {
  if (canWalkStraight(state, from, target)) return { point: target, door: undefined }
  const start = nearestFree(from)
  const goal = nearestFree(target)
  if (start === undefined || goal === undefined) return undefined
  const field = fieldTo(state, goal)
  if (field[start] === FAR) return undefined

  let cell = start
  let point: Vec2 | undefined
  let door: string | undefined
  for (let step = 0; step < LOOK_AHEAD; step++) {
    const next = downhill(field, cell)
    if (next === cell) break
    cell = next
    const center = centerOf(cell)
    const candidate = GAME_MAP.doors[doorAt[cell]! - 1]
    if (candidate && isClosed(state, candidate.id)) {
      door = candidate.id
      point ??= center
      break
    }
    if (!point || canWalkStraight(state, from, center)) point = center
  }
  return { point: point ?? target, door }
}

export function isReachable(state: Readonly<GameState>, from: Vec2, target: Vec2): boolean {
  const start = nearestFree(from)
  const goal = nearestFree(target)
  return start !== undefined && goal !== undefined && fieldTo(state, goal)[start] !== FAR
}

export function canWalkStraight(state: Readonly<GameState>, from: Vec2, to: Vec2): boolean {
  const dx = to.x - from.x
  const dz = to.z - from.z
  const margin = ZOMBIE.radius * 0.95
  return (
    GAME_MAP.colliders.every((rect) => segmentEntry(rect, from, dx, dz, margin) === Infinity) &&
    GAME_MAP.doors.every(
      (door) => !isClosed(state, door.id) || segmentEntry(door.rect, from, dx, dz, margin) === Infinity,
    )
  )
}

/** Si alguien puede estar de pie ahí. */
export function isFreeSpot(point: Vec2): boolean {
  return free[cellOf(point)] === 1
}

function centerOf(index: number): Vec2 {
  return {
    x: bounds.minX + ((index % COLUMNS) + 0.5) * CELL,
    z: bounds.minZ + (Math.floor(index / COLUMNS) + 0.5) * CELL,
  }
}

function cellOf({ x, z }: Vec2): number {
  const column = clamp(Math.floor((x - bounds.minX) / CELL), 0, COLUMNS - 1)
  const row = clamp(Math.floor((z - bounds.minZ) / CELL), 0, ROWS - 1)
  return row * COLUMNS + column
}

function nearestFree(point: Vec2): number | undefined {
  const cell = cellOf(point)
  if (free[cell]) return cell
  let best: number | undefined
  let bestDistance = Infinity
  const column = cell % COLUMNS
  const row = Math.floor(cell / COLUMNS)
  for (let r = Math.max(0, row - 2); r <= Math.min(ROWS - 1, row + 2); r++) {
    for (let c = Math.max(0, column - 2); c <= Math.min(COLUMNS - 1, column + 2); c++) {
      const index = r * COLUMNS + c
      if (!free[index]) continue
      const center = centerOf(index)
      const distance = Math.hypot(center.x - point.x, center.z - point.z)
      if (distance < bestDistance) {
        best = index
        bestDistance = distance
      }
    }
  }
  return best
}

/** Visita las celdas vecinas a las que se puede pasar. */
function forNeighbors(cell: number, visit: (next: number, cost: number) => void): void {
  const column = cell % COLUMNS
  const row = Math.floor(cell / COLUMNS)
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue
      const r = row + dr
      const c = column + dc
      if (r < 0 || c < 0 || r >= ROWS || c >= COLUMNS) continue
      const next = r * COLUMNS + c
      if (!free[next]) continue
      if (dr === 0 || dc === 0) visit(next, STRAIGHT)
      // En diagonal no se cortan las esquinas.
      else if (free[row * COLUMNS + c] && free[r * COLUMNS + column]) visit(next, DIAGONAL)
    }
  }
}

function downhill(field: Uint16Array, cell: number): number {
  let best = cell
  forNeighbors(cell, (next) => {
    if (field[next]! < field[best]!) best = next
  })
  return best
}

function fieldTo(state: Readonly<GameState>, goal: number): Uint16Array {
  let key = `${goal}:`
  for (const door of GAME_MAP.doors) key += isClosed(state, door.id) ? '1' : '0'
  const known = cache.get(key)
  if (known) return known

  const field = new Uint16Array(COLUMNS * ROWS).fill(FAR)
  // Una lista por distancia: más rápido que ordenar.
  const buckets: number[][] = [[goal]]
  field[goal] = 0
  for (let distance = 0; distance < buckets.length; distance++) {
    for (const cell of buckets[distance] ?? []) {
      if (field[cell] !== distance) continue
      const door = GAME_MAP.doors[doorAt[cell]! - 1]
      const extra = door && isClosed(state, door.id) ? DOOR_COST : 0
      forNeighbors(cell, (next, cost) => {
        const total = distance + cost + extra
        if (total >= field[next]!) return
        field[next] = total
        ;(buckets[total] ??= []).push(next)
      })
    }
  }
  if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value!)
  cache.set(key, field)
  return field
}
