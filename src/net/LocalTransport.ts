import type { IssuedCommand, PlayerCommand } from '../sim/commands'
import { stepSimulation } from '../sim/simulation'
import type { GameState, PlayerId } from '../sim/state'
import { TICK_SECONDS } from '../sim/time'
import type { NetworkTransport, StateView } from './NetworkTransport'

/** Tras una pausa larga no se intenta recuperar todo el tiempo perdido. */
const MAX_CATCH_UP_SECONDS = 0.25

/** Partida sin red: la simulación corre en este mismo teléfono. */
export class LocalTransport implements NetworkTransport {
  readonly localPlayerId: PlayerId
  private previous: GameState
  private readonly current: GameState
  private queue: IssuedCommand[] = []
  private accumulator = 0

  constructor(initialState: GameState, localPlayerId: PlayerId) {
    this.current = structuredClone(initialState)
    this.previous = structuredClone(initialState)
    this.localPlayerId = localPlayerId
  }

  send(command: PlayerCommand): void {
    this.queue.push({ playerId: this.localPlayerId, command })
  }

  update(deltaSeconds: number): void {
    this.accumulator += Math.min(Math.max(0, deltaSeconds), MAX_CATCH_UP_SECONDS)
    while (this.accumulator >= TICK_SECONDS) {
      this.accumulator -= TICK_SECONDS
      this.previous = structuredClone(this.current)
      stepSimulation(this.current, this.queue)
      this.queue = []
    }
  }

  getView(): StateView {
    return {
      previous: this.previous,
      current: this.current,
      alpha: this.accumulator / TICK_SECONDS,
    }
  }

  close(): void {
    this.queue = []
  }
}
