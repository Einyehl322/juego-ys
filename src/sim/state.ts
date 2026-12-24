import { CHARACTERS } from '../data/characters'
import { WEAPONS, type ActionKind, type WeaponId } from '../data/combat'
import type { ItemId } from '../data/items'
import { MAP } from '../data/map'
import { NEEDS } from '../data/needs'
import type { GestureKind, NubiSkin } from '../data/nubi'
import { PLAYER } from '../data/player'
import { DOOR_HEALTH } from '../data/zombies'
import { START_MINUTE } from './clock'
import type { GameEvent } from './events'
import { GAME_MAP } from './map'

/** Todo el estado del juego. Solo datos: debe poder convertirse a JSON. */
export type PlayerId = string
export type CharacterId = 'rosa' | 'bruno' | 'nubi'

export interface Vec2 {
  /** Oeste-este, en metros. */
  x: number
  /** Norte-sur, en metros. */
  z: number
}

export interface PlayerState {
  id: PlayerId
  character: CharacterId
  /** Colores de Nubi; los demás personajes no lo usan. */
  skin: NubiSkin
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
  health: number
  /** Segundos desde el último golpe recibido. */
  sinceHurt: number
  energy: number
  exhausted: boolean
  attackHeld: boolean
  /** Segundos que lleva cargando el golpe. */
  charge: number
  /** Lo pedido mientras terminaba otra acción. */
  queued: { kind: 'swing' | 'shove'; power: number } | null
  action: ActionState | null
  /** Salto o saludo en curso. */
  gesture: { kind: GestureKind; elapsed: number } | null
  weapon: { id: WeaponId; uses: number }
  kills: number
  /** De 0 (bien) a 100. */
  hunger: number
  thirst: number
  fatigue: number
  asleep: boolean
  /** Lo que lleva encima, sin contar el arma en la mano ni la mochila. */
  items: Item[]
  bag: BagId | null
  /** Algo que toma tiempo; moverse lo interrumpe. */
  task: TaskState | null
  /** Mueble o montón que tiene abierto. */
  openContainer: string | null
  /** Cuándo murió según el reloj del juego, o null si sigue con vida. */
  diedAtMinute: number | null
  deathCause: DeathCause | null
}

export type DeathCause = 'zombie' | 'hunger' | 'thirst' | 'load'
export type BagId = 'courierBag' | 'hikingBag'

export interface Item {
  id: string
  type: ItemId
  /** Golpes que le quedan, si es un arma. */
  uses: number
}

export type TaskKind =
  | 'search'
  | 'take'
  | 'store'
  | 'eat'
  | 'drink'
  | 'forceCan'
  | 'heal'
  | 'equip'
  | 'tap'

export interface TaskState {
  kind: TaskKind
  /** Objeto o mueble sobre el que actúa. */
  target: string
  elapsed: number
  total: number
  /** Objetos que siguen después de este. */
  queue: string[]
}

export interface ContainerState {
  items: Item[]
  searched: boolean
  /** Solo en lo que se dejó en el suelo. */
  position?: Vec2
}

export interface ActionState {
  kind: ActionKind
  /** Carga del golpe, de 0 a 1. */
  power: number
  elapsed: number
  tired: boolean
  speed: number
}

export type ZombieMode =
  | 'idle'
  | 'wander'
  | 'investigate'
  | 'chase'
  | 'bang'
  | 'attack'
  | 'recover'
  | 'eat'
  | 'down'
  | 'dead'

export interface ZombieState {
  id: string
  /** Número fijo del que sale su aspecto. */
  look: number
  position: Vec2
  velocity: Vec2
  facing: number
  health: number
  /** Multiplica su velocidad. */
  pace: number
  mode: ZombieMode
  /** Segundos que le quedan a lo que está haciendo. */
  timer: number
  /** Segundos aturdido por un golpe o empujón. */
  stagger: number
  /** 0 distraído, 1 te descubrió. */
  alert: number
  goal: Vec2 | null
  /** Jugador al que persigue. */
  prey: PlayerId | null
  /** Puerta que está golpeando. */
  door: string | null
  crawling: boolean
}

export interface DoorState {
  open: boolean
  /** En 0 queda rota y abierta para siempre. */
  health: number
}

export interface GameState {
  tick: number
  /** Minutos de juego desde las 00:00 del día 1. */
  clock: number
  /** Estado del azar; cambia con cada número que se pide. */
  seed: number
  players: Record<PlayerId, PlayerState>
  doors: Record<string, DoorState>
  containers: Record<string, ContainerState>
  nextItemId: number
  zombies: Record<string, ZombieState>
  nextZombieId: number
  /** Si siguen llegando zombies. */
  hordeActive: boolean
  events: GameEvent[]
  nextEventId: number
}

export function createPlayer(id: PlayerId, character: CharacterId, skin: NubiSkin = 'original'): PlayerState {
  const { weapon } = CHARACTERS[character]
  return {
    id,
    character,
    skin,
    position: { ...MAP.spawn },
    velocity: { x: 0, z: 0 },
    facing: Math.PI / 4,
    moveInput: { x: 0, z: 0 },
    running: false,
    crouching: false,
    stepDistance: 0,
    health: PLAYER.health,
    sinceHurt: 1000,
    energy: PLAYER.energy,
    exhausted: false,
    attackHeld: false,
    charge: 0,
    queued: null,
    action: null,
    gesture: null,
    weapon: { id: weapon, uses: WEAPONS[weapon].uses },
    kills: 0,
    ...NEEDS.start,
    asleep: false,
    items: [],
    bag: 'courierBag',
    task: null,
    openContainer: null,
    diedAtMinute: null,
    deathCause: null,
  }
}

export function createGameState(players: PlayerState[], seed = 1): GameState {
  return {
    tick: 0,
    clock: START_MINUTE,
    seed,
    players: Object.fromEntries(players.map((player) => [player.id, player])),
    doors: Object.fromEntries(GAME_MAP.doors.map((door) => [door.id, { open: false, health: DOOR_HEALTH }])),
    containers: Object.fromEntries(GAME_MAP.containers.map(({ id }) => [id, { items: [], searched: false }])),
    nextItemId: 1,
    zombies: {},
    nextZombieId: 1,
    hordeActive: false,
    events: [],
    nextEventId: 1,
  }
}
