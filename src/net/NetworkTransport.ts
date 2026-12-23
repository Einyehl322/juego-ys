import type { PlayerCommand } from '../sim/commands'
import type { GameState, PlayerId } from '../sim/state'

/** Dos estados seguidos y cuánto se ha avanzado entre ellos (0 a 1). */
export interface StateView {
  previous: Readonly<GameState>
  current: Readonly<GameState>
  alpha: number
}

/** El juego habla con esto sin saber si la partida es local u online. */
export interface NetworkTransport {
  readonly localPlayerId: PlayerId
  send(command: PlayerCommand): void
  /** Se llama en cada cuadro con el tiempo real transcurrido. */
  update(deltaSeconds: number): void
  getView(): StateView
  close(): void
}
