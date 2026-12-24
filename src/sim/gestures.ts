import { GESTURES, type GestureKind } from '../data/nubi'
import { emit } from './events'
import type { GameState, PlayerState } from './state'
import { TICK_SECONDS } from './time'

export function startGesture(state: GameState, player: PlayerState, kind: GestureKind): void {
  if (player.gesture || player.action || player.asleep) return
  if (kind === 'jump') {
    if (player.energy < GESTURES.jump.energy) return
    player.energy -= GESTURES.jump.energy
    emit(state, 'jump', player.position, 0, player.id)
  }
  player.task = null
  player.gesture = { kind, elapsed: 0 }
}

export function stepGesture(state: GameState, player: PlayerState): void {
  const { gesture } = player
  if (!gesture) return
  gesture.elapsed += TICK_SECONDS
  const moving = Math.hypot(player.moveInput.x, player.moveInput.z) > 0
  const interrupted = gesture.kind === 'wave' && (moving || player.action !== null)
  if (gesture.elapsed < GESTURES[gesture.kind].seconds && !interrupted) return
  // Caer también hace ruido.
  if (gesture.kind === 'jump') emit(state, 'step', player.position, GESTURES.jump.landingNoise, player.id)
  player.gesture = null
}

/** Metros sobre el suelo en un momento del salto. */
export function jumpHeight(elapsed: number): number {
  const progress = Math.min(1, elapsed / GESTURES.jump.seconds)
  return 4 * GESTURES.jump.height * progress * (1 - progress)
}
