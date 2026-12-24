import type { GameState, Vec2 } from './state'

export type GameEventType = 
  | 'step'
  | 'jump'
  | 'doorOpen'
  | 'doorClose'
  | 'doorBreak'
  | 'bang'
  | 'groan'
  | 'alert'
  | 'hurt'
  | 'death'
  | 'swing'
  | 'shove'
  | 'hit'
  | 'kill'
  | 'weaponBreak'
  | 'item'
  | 'full'
  | 'eat'
  | 'drink'
  | 'heal'
  | 'forceCan'

/** Algo que acaba de pasar: lo oyen los zombies, el sonido y los efectos. */
export interface GameEvent {
  id: number
  tick: number
  type: GameEventType
  x: number
  z: number
  /** Metros a los que se oye. 0: no atrae a nadie. */
  radius: number
  /** Jugador o zombie que lo causó. */
  source: string
}

/** Tiempo de sobra para que la pantalla y la red lo alcancen a ver. */
const KEEP_TICKS = 30

export function emit(state: GameState, type: GameEventType, at: Vec2, radius: number, source: string): void {
  state.events.push({ id: state.nextEventId++, tick: state.tick, type, x: at.x, z: at.z, radius, source })
}

export function forgetOldEvents(state: GameState): void {
  const first = state.events.findIndex((event) => state.tick - event.tick < KEEP_TICKS)
  state.events.splice(0, first < 0 ? state.events.length : first)
}
