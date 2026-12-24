import type { GameEvent } from './events'
import type { GameState } from './state'

/** Entrega cada suceso una sola vez, aunque pasen varios ticks por cuadro. */
export class EventReader {
  private lastId = 0

  read(state: Readonly<GameState>): GameEvent[] {
    // Una partida nueva vuelve a contar desde 1.
    if (state.nextEventId <= this.lastId) this.lastId = 0
    const fresh = state.events.filter((event) => event.id > this.lastId)
    this.lastId = state.nextEventId - 1
    return fresh
  }
}
