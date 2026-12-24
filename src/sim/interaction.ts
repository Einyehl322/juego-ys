import { PLAYER } from '../data/player'
import { overlapsCircle } from './collision'
import { GAME_MAP } from './map'
import type { GameState, PlayerState } from './state'

export interface Interaction {
  type: 'door'
  id: string
  action: 'open' | 'close'
}

/** Lo que el jugador puede usar ahora. Lo consultan la simulación y la pantalla. */
export function findInteraction(state: GameState, player: PlayerState): Interaction | undefined {
  let best: Interaction | undefined
  let bestDistance: number = PLAYER.reach
  for (const door of GAME_MAP.doors) {
    const distance = Math.hypot(door.center.x - player.position.x, door.center.z - player.position.z)
    if (distance > bestDistance) continue
    const doorState = state.doors[door.id]
    if (!doorState || doorState.health <= 0) continue
    const { open } = doorState
    // No se puede cerrar una puerta con alguien en el marco.
    const blocked =
      open &&
      [...Object.values(state.players), ...Object.values(state.zombies)].some((body) =>
        overlapsCircle(door.rect, body.position, PLAYER.radius),
      )
    if (blocked) continue
    best = { type: 'door', id: door.id, action: open ? 'close' : 'open' }
    bestDistance = distance
  }
  return best
}
