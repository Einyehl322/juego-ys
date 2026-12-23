import type { PlayerId, Vec2 } from './state'

/** Lo único que un jugador puede enviar a la simulación. */
export type PlayerCommand = { type: 'move'; direction: Vec2 }

/** El remitente lo pone la red, no el jugador: así nadie mueve al otro. */
export interface IssuedCommand {
  playerId: PlayerId
  command: PlayerCommand
}
