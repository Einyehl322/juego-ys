import type { PlayerCommand } from '../sim/commands'
import type { GameState, PlayerId } from '../sim/state'
import type { NetworkTransport, StateView } from './NetworkTransport'

/** Mensajes entre los dos teléfonos. El anfitrión nunca recibe estados. */
export type PeerMessage =
  | { type: 'command'; command: PlayerCommand }
  | { type: 'state'; state: GameState }

/**
 * Esqueleto de la partida online (fase 4, WebRTC con PeerJS).
 * El anfitrión simula y envía 'state'; el invitado solo envía 'command'.
 */
export class PeerTransport implements NetworkTransport {
  readonly localPlayerId: PlayerId

  constructor(localPlayerId: PlayerId) {
    this.localPlayerId = localPlayerId
  }

  send(_command: PlayerCommand): void {
    throw notReady()
  }

  update(_deltaSeconds: number): void {
    throw notReady()
  }

  getView(): StateView {
    throw notReady()
  }

  close(): void {}
}

function notReady(): Error {
  return new Error('El modo online llega en la fase 4')
}
