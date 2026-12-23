import { GAME_MAP, isClosed, type Rect } from './map'
import type { GameState, Vec2 } from './state'

/** Si un círculo toca el rectángulo. */
export function overlapsCircle(rect: Rect, { x, z }: Vec2, radius: number): boolean {
  const dx = x - clamp(x, rect.minX, rect.maxX)
  const dz = z - clamp(z, rect.minZ, rect.maxZ)
  return dx * dx + dz * dz < radius * radius
}

/** Saca al círculo de paredes, muebles y puertas cerradas. */
export function resolveCollisions(state: GameState, position: Vec2, radius: number): void {
  // Varias pasadas: en una esquina, salir de una pared puede meterlo en otra.
  for (let pass = 0; pass < 3; pass++) {
    let moved = false
    for (const rect of GAME_MAP.colliders) moved = pushOut(rect, position, radius) || moved
    for (const door of GAME_MAP.doors) {
      if (isClosed(state, door.id)) moved = pushOut(door.rect, position, radius) || moved
    }
    if (!moved) break
  }
  const { bounds } = GAME_MAP
  position.x = clamp(position.x, bounds.minX + radius, bounds.maxX - radius)
  position.z = clamp(position.z, bounds.minZ + radius, bounds.maxZ - radius)
}

function pushOut(rect: Rect, position: Vec2, radius: number): boolean {
  if (!overlapsCircle(rect, position, radius)) return false
  const dx = position.x - clamp(position.x, rect.minX, rect.maxX)
  const dz = position.z - clamp(position.z, rect.minZ, rect.maxZ)
  const distance = Math.hypot(dx, dz)
  if (distance > 0) {
    position.x += (dx / distance) * (radius - distance)
    position.z += (dz / distance) * (radius - distance)
    return true
  }
  // El centro quedó dentro: sale por el lado más cercano.
  const exits = [
    { size: position.x - rect.minX, apply: () => (position.x = rect.minX - radius) },
    { size: rect.maxX - position.x, apply: () => (position.x = rect.maxX + radius) },
    { size: position.z - rect.minZ, apply: () => (position.z = rect.minZ - radius) },
    { size: rect.maxZ - position.z, apply: () => (position.z = rect.maxZ + radius) },
  ]
  exits.reduce((best, exit) => (exit.size < best.size ? exit : best)).apply()
  return true
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
