import { describe, expect, it } from 'vitest'
import { MAP } from '../src/data/map'
import { PLAYER } from '../src/data/player'
import { overlapsCircle } from '../src/sim/collision'
import { GAME_MAP, type Rect } from '../src/sim/map'

const STEP = 0.1
const { bounds } = GAME_MAP
const columns = Math.round((bounds.maxX - bounds.minX) / STEP)
const rows = Math.round((bounds.maxZ - bounds.minZ) / STEP)
const cell = (x: number, z: number) =>
  Math.round((z - bounds.minZ) / STEP) * columns + Math.round((x - bounds.minX) / STEP)

/** Todos los puntos a los que se puede caminar desde el inicio. */
function reachable(blockers: Rect[]): Uint8Array {
  const seen = new Uint8Array(columns * rows)
  for (const rect of blockers) {
    for (let r = Math.floor((rect.minZ - 0.4 - bounds.minZ) / STEP); r <= (rect.maxZ + 0.4 - bounds.minZ) / STEP; r++) {
      for (let c = Math.floor((rect.minX - 0.4 - bounds.minX) / STEP); c <= (rect.maxX + 0.4 - bounds.minX) / STEP; c++) {
        if (r < 0 || c < 0 || r >= rows || c >= columns) continue
        const point = { x: bounds.minX + c * STEP, z: bounds.minZ + r * STEP }
        if (overlapsCircle(rect, point, PLAYER.radius)) seen[r * columns + c] = 2
      }
    }
  }
  const start = cell(MAP.spawn.x, MAP.spawn.z)
  expect(seen[start]).toBe(0)
  const stack = [start]
  seen[start] = 1
  while (stack.length > 0) {
    const at = stack.pop()!
    const column = at % columns
    const next = [at - columns, at + columns, column > 0 ? at - 1 : -1, column < columns - 1 ? at + 1 : -1]
    for (const index of next) {
      if (index >= 0 && index < seen.length && seen[index] === 0) {
        seen[index] = 1
        stack.push(index)
      }
    }
  }
  return seen
}

/** Un punto libre de cada habitación, medido desde la esquina del edificio. */
const ROOMS: Record<string, [number, number][]> = {
  house: [[4, 6], [2.5, 2.8], [4.8, 3], [7.4, 2]],
  shop: [[4.8, 7], [5, 1.5], [8, 7]],
  pharmacy: [[7, 4], [1.8, 5], [3.6, 3]],
}

describe('mapa', () => {
  const open = reachable(GAME_MAP.colliders)
  const closed = reachable([...GAME_MAP.colliders, ...GAME_MAP.doors.map((door) => door.rect)])

  for (const building of MAP.buildings) {
    it(`${building.id}: se llega a cada habitación, y las puertas cerradas lo impiden`, () => {
      for (const [x, z] of ROOMS[building.place]!) {
        const index = cell(building.x + (building.mirror ? building.width - x : x), building.z + z)
        expect(open[index], `abierto ${x},${z}`).toBe(1)
        expect(closed[index], `cerrado ${x},${z}`).toBe(0)
      }
    })
  }

  it('se puede pasar por todas las puertas', () => {
    for (const door of GAME_MAP.doors) expect(open[cell(door.center.x, door.center.z)], door.id).toBe(1)
  })
})
