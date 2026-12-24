import { CHARACTERS } from '../data/characters'
import { CARRY, ITEMS, type ItemId } from '../data/items'
import { GUARANTEED, LOOT, type LootTable } from '../data/loot'
import { WEAPONS } from '../data/combat'
import { GAME_MAP } from './map'
import { random } from './random'
import type { GameState, Item, PlayerState } from './state'

export function createItem(state: { nextItemId: number }, type: ItemId, uses?: number): Item {
  const { weapon } = ITEMS[type]
  return { id: `i${state.nextItemId++}`, type, uses: uses ?? (weapon ? WEAPONS[weapon].uses : 1) }
}

export function carriedWeight(player: Readonly<PlayerState>): number {
  let total = player.items.reduce((sum, item) => sum + ITEMS[item.type].weight, 0)
  if (player.weapon.id !== 'fists') total += ITEMS[player.weapon.id].weight
  if (player.bag) total += ITEMS[player.bag].weight
  return total
}

export function carriedVolume(player: Readonly<PlayerState>): number {
  return player.items.reduce((sum, item) => sum + ITEMS[item.type].volume, 0)
}

export function weightLimit(player: Readonly<PlayerState>): number {
  return CARRY.weight * CHARACTERS[player.character].carry
}

export function volumeLimit(player: Readonly<PlayerState>): number {
  return CARRY.pockets + (player.bag ? (ITEMS[player.bag].capacity ?? 0) : 0)
}

/** 1 es justo el peso cómodo; más es ir sobrecargado. */
export function loadRatio(player: Readonly<PlayerState>): number {
  return carriedWeight(player) / weightLimit(player)
}

export function canCarry(player: Readonly<PlayerState>, type: ItemId): boolean {
  const { weight, volume } = ITEMS[type]
  return (
    carriedVolume(player) + volume <= volumeLimit(player) + 1e-9 &&
    carriedWeight(player) + weight <= weightLimit(player) * CARRY.maxAt
  )
}

export function removeItem(items: Item[], id: string): Item | undefined {
  const index = items.findIndex((item) => item.id === id)
  return index < 0 ? undefined : items.splice(index, 1)[0]
}

/** Reparte el saqueo: con otra semilla, todo cambia de sitio. */
export function stockContainers(state: GameState): void {
  for (const { id, kind, place } of GAME_MAP.containers) {
    const table = LOOT[place][kind]
    const container = state.containers[id]
    if (!table || !container) continue
    const [min, max] = table.rolls
    const amount = min + Math.floor(random(state) * (max - min + 1))
    for (let i = 0; i < amount; i++) container.items.push(createItem(state, draw(state, table)))
  }
  for (const { item, place, kind } of GUARANTEED) {
    const options = GAME_MAP.containers.filter((c) => c.place === place && c.kind === kind)
    const chosen = options[Math.floor(random(state) * options.length)]
    if (chosen) state.containers[chosen.id]!.items.push(createItem(state, item))
  }
}

function draw(state: GameState, { items }: LootTable): ItemId {
  let ticket = random(state) * items.reduce((sum, [, weight]) => sum + weight, 0)
  for (const [item, weight] of items) {
    ticket -= weight
    if (ticket < 0) return item
  }
  return items[0]![0]
}
