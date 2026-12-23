import { MAP } from '../data/map'
import type { GameEvent } from './events'
import { GAME_MAP } from './map'

/** Todo el estado del juego. Solo datos: debe poder convertirse a JSON. */
export type PlayerId = string
export type CharacterId = 'rosa' | 'bruno'

export interface Vec2 {
  /** Oeste-este, en metros. */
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
  running: boolean
  crouching: boolean
  /** Metros recorridos desde el último paso. */
  stepDistance: number
}

export interface DoorState {
  open: boolean
}

export interface GameState {
  tick: number
  /** Estado del azar; cambia con cada número que se pide. */
  seed: number
  players: Record<PlayerId, PlayerState>
  doors: Record<string, DoorState>
  events: GameEvent[]
  nextEventId: number
}

export function createPlayer(id: PlayerId, character: CharacterId): PlayerState {
  return {
    id,
    character,
    position: { ...MAP.spawn },
    velocity: { x: 0, z: 0 },
    facing: Math.PI / 4,
    moveInput: { x: 0, z: 0 },
    running: false,
    crouching: false,
    stepDistance: 0,
  }
}

export function createGameState(players: PlayerState[], seed = 1): GameState {
  return {
    tick: 0,
    seed,
    players: Object.fromEntries(players.map((player) => [player.id, player])),
    doors: Object.fromEntries(GAME_MAP.doors.map((door) => [door.id, { open: false }])),
    events: [],
    nextEventId: 1,
  }
}
