import type { PlayerId, Vec2 } from './state'

/** Lo que el jugador mantiene pulsado en este momento. */
export interface ControlCommand {
  type: 'control'
  direction: Vec2
  run: boolean
  crouch: boolean
  /** Mantener carga el golpe; soltar lo da. */
  attack: boolean
}

/** Usar lo que se veía al tocar el botón; si ya no aplica, se ignora. */
export interface InteractCommand {
  type: 'interact'
  targetId: string
  action: 'open' | 'close'
}

export interface ShoveCommand {
  type: 'shove'
}

/** Lo único que un jugador puede enviar a la simulación. */
export type PlayerCommand = ControlCommand | InteractCommand | ShoveCommand

/** El remitente lo pone la red, no el jugador: así nadie mueve al otro. */
export interface IssuedCommand {
  playerId: PlayerId
  command: PlayerCommand
}
