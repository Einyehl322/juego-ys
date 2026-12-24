import { emit } from './events'
import type { DeathCause, GameState, PlayerState } from './state'

/** Quita vida y, si se acaba, termina la historia de ese personaje. */
export function damagePlayer(state: GameState, player: PlayerState, damage: number, cause: DeathCause): void {
  player.health = Math.max(0, player.health - damage)
  if (player.health > 0) return
  player.diedAtMinute = state.clock
  player.deathCause = cause
  player.velocity = { x: 0, z: 0 }
  player.moveInput = { x: 0, z: 0 }
  player.attackHeld = false
  player.charge = 0
  player.queued = null
  player.action = null
  player.gesture = null
  player.task = null
  player.asleep = false
  player.openContainer = null
  emit(state, 'death', player.position, 0, player.id)
}
