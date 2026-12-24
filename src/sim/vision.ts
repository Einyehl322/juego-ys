import { NEEDS } from '../data/needs'
import { NOISE } from '../data/noise'
import { BODY_HEIGHT, VISION } from '../data/vision'
import { angleDelta } from './angles'
import { GAME_MAP, isClosed, type Rect } from './map'
import { needLevel } from './needs'
import type { GameState, PlayerState, Vec2 } from './state'

const DOOR_HEIGHT = 2.1

/** Dónde entra el segmento al rectángulo: de 0 a 1, o Infinity si no lo toca. */
export function segmentEntry(rect: Rect, from: Vec2, dx: number, dz: number, margin = 0): number {
  let enter = 0
  let exit = 1
  const clip = (start: number, delta: number, min: number, max: number): boolean => {
    if (Math.abs(delta) < 1e-9) return start >= min && start <= max
    const a = (min - start) / delta
    const b = (max - start) / delta
    enter = Math.max(enter, Math.min(a, b))
    exit = Math.min(exit, Math.max(a, b))
    return enter <= exit
  }
  return clip(from.x, dx, rect.minX - margin, rect.maxX + margin) &&
    clip(from.z, dz, rect.minZ - margin, rect.maxZ + margin)
    ? enter
    : Infinity
}

/** Si algo de al menos esa altura queda entre los dos puntos. */
export function sightBlocked(state: Readonly<GameState>, from: Vec2, to: Vec2, height: number): boolean {
  return countBlockers(state, from, to, height, 1) > 0
}

function countBlockers(state: Readonly<GameState>, from: Vec2, to: Vec2, height: number, limit: number): number {
  const dx = to.x - from.x
  const dz = to.z - from.z
  let count = 0
  for (const { rect, top } of GAME_MAP.sightBlockers) {
    if (top >= height && segmentEntry(rect, from, dx, dz) !== Infinity && ++count >= limit) return count
  }
  for (const door of GAME_MAP.doors) {
    if (isClosed(state, door.id) && segmentEntry(door.rect, from, dx, dz) !== Infinity && ++count >= limit) return count
  }
  return count
}

/** El cansancio cierra el cono de visión. */
export function visionHalfAngle(player: Readonly<PlayerState>): number {
  return ((VISION.halfAngleDegrees * Math.PI) / 180) * NEEDS.fatigueVision[needLevel(player.fatigue)]!
}

/** Lo que el jugador ve ahora: un cono hacia delante, sin atravesar paredes. */
export function playerSees(state: Readonly<GameState>, player: Readonly<PlayerState>, point: Vec2): boolean {
  const dx = point.x - player.position.x
  const dz = point.z - player.position.z
  const distance = Math.hypot(dx, dz)
  if (distance > VISION.range) return false
  const angle = Math.abs(angleDelta(player.facing, Math.atan2(dx, dz)))
  if (distance > VISION.nearRadius && angle > visionHalfAngle(player)) return false
  return !sightBlocked(state, player.position, point, BODY_HEIGHT.standing)
}

/** Si un ruido llega hasta ese punto; las paredes lo apagan. */
export function canHear(state: Readonly<GameState>, noise: Vec2 & { radius: number }, ear: Vec2): boolean {
  const distance = Math.hypot(noise.x - ear.x, noise.z - ear.z)
  if (distance > noise.radius) return false
  const walls = countBlockers(state, noise, ear, DOOR_HEIGHT, NOISE.maxWalls)
  return distance <= noise.radius * NOISE.wallFactor ** walls
}

/** Metros visibles en cada dirección, para oscurecer lo que queda tapado. */
export function castSight(state: Readonly<GameState>, from: Vec2, range: number, out: Float32Array): void {
  const near = (rect: Rect) =>
    rect.minX < from.x + range && rect.maxX > from.x - range && rect.minZ < from.z + range && rect.maxZ > from.z - range
  const rects = GAME_MAP.sightBlockers.filter((b) => b.top >= BODY_HEIGHT.standing && near(b.rect)).map((b) => b.rect)
  for (const door of GAME_MAP.doors) if (isClosed(state, door.id) && near(door.rect)) rects.push(door.rect)
  for (let i = 0; i < out.length; i++) {
    const angle = ((i + 0.5) / out.length) * Math.PI * 2
    const dx = Math.sin(angle) * range
    const dz = Math.cos(angle) * range
    let nearest = 1
    for (const rect of rects) nearest = Math.min(nearest, segmentEntry(rect, from, dx, dz))
    out[i] = nearest * range
  }
}
