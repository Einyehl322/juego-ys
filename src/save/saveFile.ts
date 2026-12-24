import { WEAPONS } from '../data/combat'
import { ITEMS } from '../data/items'
import { NUBI_SKINS } from '../data/nubi'
import { createGameState, createPlayer, type GameState, type Item, type PlayerState, type Vec2 } from '../sim/state'

/** Súbelo al cambiar la forma del estado y añade su paso en MIGRATIONS. */
export const SAVE_VERSION = 1

type Raw = Record<string, unknown>

/** MIGRATIONS[n] convierte un estado de la versión n a la n + 1. */
const MIGRATIONS: Record<number, (state: Raw) => Raw> = {}

export function serialize(state: Readonly<GameState>): string {
  return JSON.stringify({ game: 'puerto-ceniza', version: SAVE_VERSION, state })
}

/** Lee una partida guardada o importada. Devuelve undefined si no sirve. */
export function deserialize(text: string): GameState | undefined {
  try {
    const file: unknown = JSON.parse(text)
    if (!isRecord(file) || file.game !== 'puerto-ceniza' || !isRecord(file.state)) return undefined
    const { version } = file
    if (typeof version !== 'number' || version < 1 || version > SAVE_VERSION) return undefined
    let raw = file.state
    for (let step = version; step < SAVE_VERSION; step++) raw = MIGRATIONS[step]!(raw)
    return restore(raw)
  } catch {
    return undefined
  }
}

/** Completa con valores iniciales lo que falte y descarta lo que ya no exista. */
function restore(raw: Raw): GameState | undefined {
  if (!isRecord(raw.players) || !isRecord(raw.zombies) || !isRecord(raw.containers) || !isRecord(raw.doors)) return undefined
  for (const key of ['tick', 'clock', 'seed', 'nextItemId', 'nextZombieId', 'nextEventId']) {
    if (!Number.isFinite(raw[key])) return undefined
  }

  const players: PlayerState[] = []
  for (const [id, saved] of Object.entries(raw.players)) {
    if (!isRecord(saved) || !isPoint(saved.position)) return undefined
    const { character } = saved
    if (character !== 'rosa' && character !== 'bruno' && character !== 'nubi') return undefined
    const base = createPlayer(id, character)
    const player = { ...base, ...(saved as Partial<PlayerState>), id }
    for (const key of ['health', 'energy', 'hunger', 'thirst', 'fatigue', 'facing', 'kills'] as const) {
      if (!Number.isFinite(player[key])) return undefined
    }
    if (!NUBI_SKINS.includes(player.skin)) player.skin = 'original'
    if (!(player.weapon?.id in WEAPONS)) player.weapon = base.weapon
    if (player.bag && !ITEMS[player.bag]?.capacity) player.bag = base.bag
    player.items = cleanItems(player.items)
    // Nada queda a medias al volver: ni golpes, ni tareas, ni botones pulsados.
    Object.assign(player, {
      velocity: { x: 0, z: 0 },
      moveInput: { x: 0, z: 0 },
      running: false,
      crouching: false,
      attackHeld: false,
      charge: 0,
      queued: null,
      action: null,
      gesture: null,
      task: null,
      openContainer: null,
      asleep: false,
    })
    players.push(player)
  }
  if (players.length === 0) return undefined

  const base = createGameState(players)
  const state: GameState = { ...base, ...(raw as Partial<GameState>), players: base.players, events: [] }
  state.zombies = {}
  for (const [id, zombie] of Object.entries(raw.zombies)) {
    if (isRecord(zombie) && isPoint(zombie.position)) state.zombies[id] = zombie as unknown as GameState['zombies'][string]
  }
  // El mapa manda: puertas y muebles nuevos aparecen y los que ya no existen se van.
  state.doors = base.doors
  for (const [id, door] of Object.entries(raw.doors)) {
    if (state.doors[id] && isRecord(door)) Object.assign(state.doors[id], door)
  }
  state.containers = base.containers
  for (const [id, container] of Object.entries(raw.containers)) {
    if (!isRecord(container)) continue
    const items = cleanItems(container.items)
    const searched = container.searched === true
    if (isPoint(container.position)) state.containers[id] = { items, searched, position: container.position }
    else if (state.containers[id]) state.containers[id] = { items, searched }
  }
  return state
}

function cleanItems(value: unknown): Item[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is Item =>
      isRecord(item) && typeof item.id === 'string' && Object.hasOwn(ITEMS, String(item.type)) && Number.isFinite(item.uses),
  )
}

const isRecord = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value)

const isPoint = (value: unknown): value is Vec2 =>
  isRecord(value) && Number.isFinite(value.x) && Number.isFinite(value.z)
