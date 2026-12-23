/** Todo el estado del juego. Solo datos: debe poder convertirse a JSON. */
export type PlayerId = string
export type CharacterId = 'rosa' | 'bruno'

export interface Vec2 {
  /** Este-oeste, en metros. */
  x: number
  /** Norte-sur, en metros. */
  z: number
}

export interface PlayerState {
  id: PlayerId
  character: CharacterId
  position: Vec2
  velocity: Vec2
  /** Hacia dónde mira, en radianes. 0 apunta a +z. */
  facing: number
  /** Dirección que pide el jugador; su largo va de 0 a 1. */
  moveInput: Vec2
}

export interface GameState {
  tick: number
  players: Record<PlayerId, PlayerState>
}

export function createPlayer(id: PlayerId, character: CharacterId): PlayerState {
  return {
    id,
    character,
    position: { x: 0, z: 0 },
    velocity: { x: 0, z: 0 },
    facing: Math.PI / 4,
    moveInput: { x: 0, z: 0 },
  }
}

export function createGameState(players: PlayerState[]): GameState {
  return { tick: 0, players: Object.fromEntries(players.map((player) => [player.id, player])) }
}
