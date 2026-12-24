import { PLAYER } from '../data/player'
import { angleDelta } from './angles'
import { clamp, overlapsCircle } from './collision'
import { GAME_MAP, type Rect } from './map'
import type { GameState, PlayerState } from './state'
import { sightBlocked } from './vision'

export type InteractionAction = 'open' | 'close' | 'search' | 'drink' | 'sleep'

export interface Interaction {
  type: 'door' | 'container' | 'sink' | 'bed'
  id: string
  action: InteractionAction
}

/** Más alto que cualquier mueble: solo cuentan las paredes. */
const WALL_HEIGHT = 2.1
const PILE_SIZE = 0.25

/** Lo que el jugador puede usar ahora. Lo consultan la simulación y la pantalla. */
export function findInteraction(state: Readonly<GameState>, player: Readonly<PlayerState>): Interaction | undefined {
  let best: Interaction | undefined
  let bestScore = Infinity
  const consider = (option: Interaction, x: number, z: number, extra = 0) => {
    const dx = x - player.position.x
    const dz = z - player.position.z
    const distance = Math.hypot(dx, dz)
    // Entre dos cosas cercanas gana la que se tiene enfrente.
    const turn = distance < 0.05 ? 0 : Math.abs(angleDelta(player.facing, Math.atan2(dx, dz))) / Math.PI
    const score = distance + turn * 1.2 + extra
    if (score >= bestScore) return
    best = option
    bestScore = score
  }

  for (const door of GAME_MAP.doors) {
    const distance = Math.hypot(door.center.x - player.position.x, door.center.z - player.position.z)
    if (distance > PLAYER.reach) continue
    const doorState = state.doors[door.id]
    if (!doorState || doorState.health <= 0) continue
    const { open } = doorState
    // No se puede cerrar una puerta con alguien en el marco.
    const blocked =
      open &&
      [...Object.values(state.players), ...Object.values(state.zombies)].some((body) =>
        overlapsCircle(door.rect, body.position, PLAYER.radius),
      )
    if (!blocked) consider({ type: 'door', id: door.id, action: open ? 'close' : 'open' }, door.center.x, door.center.z)
  }

  for (const [id, container] of Object.entries(state.containers)) {
    const rect = findContainer(state, id)?.rect
    if (!rect || !isWithinReach(state, player, rect)) continue
    const point = nearestPoint(rect, player)
    // Un mueble ya vaciado estorba menos que uno por revisar.
    const extra = container.searched && container.items.length === 0 ? 0.6 : 0
    consider({ type: 'container', id, action: 'search' }, point.x, point.z, extra)
  }
  for (const { id, kind, rect } of GAME_MAP.fixtures) {
    if (!isWithinReach(state, player, rect)) continue
    const point = nearestPoint(rect, player)
    consider({ type: kind, id, action: kind === 'sink' ? 'drink' : 'sleep' }, point.x, point.z)
  }
  return best
}

/** El mueble o el montón del suelo, con el sitio que ocupa. */
export function findContainer(state: Readonly<GameState>, id: string): { rect: Rect } | undefined {
  const fixed = GAME_MAP.containersById[id]
  if (fixed) return fixed
  const position = state.containers[id]?.position
  if (!position) return undefined
  const { x, z } = position
  return { rect: { minX: x - PILE_SIZE, maxX: x + PILE_SIZE, minZ: z - PILE_SIZE, maxZ: z + PILE_SIZE } }
}

export function isWithinReach(state: Readonly<GameState>, player: Readonly<PlayerState>, rect: Rect): boolean {
  if (!overlapsCircle(rect, player.position, PLAYER.useReach)) return false
  return !sightBlocked(state, player.position, nearestPoint(rect, player), WALL_HEIGHT)
}

function nearestPoint(rect: Rect, { position }: Readonly<PlayerState>) {
  return { x: clamp(position.x, rect.minX, rect.maxX), z: clamp(position.z, rect.minZ, rect.maxZ) }
}
