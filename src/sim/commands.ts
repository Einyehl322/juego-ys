import type { InteractionAction } from './interaction'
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
  action: InteractionAction
}

export interface ShoveCommand {
  type: 'shove'
}

/** Lo que se hace con un objeto desde la mochila. */
export interface ItemCommand {
  type: 'item'
  itemId: string
  /** move: entre la mochila y el mueble abierto. */
  action: 'move' | 'use' | 'drop'
}

export interface SimpleCommand {
  type: 'takeAll' | 'closeContainer' | 'cancelTask'
}

/** Lo único que un jugador puede enviar a la simulación. */
export type PlayerCommand = ControlCommand | InteractCommand | ShoveCommand | ItemCommand | SimpleCommand

/** El remitente lo pone la red, no el jugador: así nadie mueve al otro. */
export interface IssuedCommand {
  playerId: PlayerId
  command: PlayerCommand
}
