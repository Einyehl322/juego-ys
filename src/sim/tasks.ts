import { FORCED_CAN, ITEMS, TASK_SECONDS } from '../data/items'
import { SLEEP } from '../data/needs'
import { PLAYER } from '../data/player'
import { clamp } from './collision'
import { emit } from './events'
import { canCarry, createItem, removeItem } from './inventory'
import { findContainer, isWithinReach } from './interaction'
import type { GameState, PlayerState, TaskKind } from './state'
import { TICK_SECONDS } from './time'

export function startTask(player: PlayerState, kind: TaskKind, target: string, total: number, queue: string[] = []): void {
  player.task = { kind, target, elapsed: 0, total, queue }
}

export function openContainer(state: GameState, player: PlayerState, id: string): void {
  if (state.containers[id]?.searched) player.openContainer = id
  else startTask(player, 'search', id, TASK_SECONDS.search)
}

/** Pasar un objeto entre la mochila y el mueble abierto. Varios toques hacen cola. */
export function moveItem(state: GameState, player: PlayerState, itemId: string): void {
  const { task } = player
  if (task?.kind === 'take' || task?.kind === 'store') {
    if (task.target !== itemId && !task.queue.includes(itemId)) task.queue.push(itemId)
    return
  }
  moveNext(state, player, [itemId])
}

export function takeAll(state: GameState, player: PlayerState): void {
  const container = player.openContainer ? state.containers[player.openContainer] : undefined
  if (container) moveNext(state, player, container.items.map((item) => item.id))
}

function moveNext(state: GameState, player: PlayerState, queue: string[]): void {
  const container = player.openContainer ? state.containers[player.openContainer] : undefined
  if (!container) return
  let full = false
  for (let index = 0; index < queue.length; index++) {
    const id = queue[index]!
    const rest = queue.slice(index + 1)
    if (player.items.some((item) => item.id === id)) return startTask(player, 'store', id, TASK_SECONDS.store, rest)
    const item = container.items.find((candidate) => candidate.id === id)
    if (!item) continue
    if (canCarry(player, item.type)) return startTask(player, 'take', id, TASK_SECONDS.take, rest)
    full = true
  }
  if (full) emit(state, 'full', player.position, 0, player.id)
}

export function hasOpener(player: Readonly<PlayerState>): boolean {
  return player.items.some((item) => item.type === 'canOpener')
}

export function useItem(player: PlayerState, itemId: string): void {
  const item = player.items.find((candidate) => candidate.id === itemId)
  if (!item) return
  const data = ITEMS[item.type]
  if (data.canned && !hasOpener(player)) {
    // Con las manos vacías no hay forma de abrirla.
    if (player.weapon.id !== 'fists') startTask(player, 'forceCan', itemId, TASK_SECONDS.forceCan)
  } else if (data.food || data.water) {
    startTask(player, data.category === 'drink' ? 'drink' : 'eat', itemId, TASK_SECONDS[data.category === 'drink' ? 'drink' : 'eat'])
  } else if (data.heal) {
    if (player.health < PLAYER.health) startTask(player, 'heal', itemId, TASK_SECONDS.heal)
  } else if (data.weapon || data.capacity) {
    startTask(player, 'equip', itemId, TASK_SECONDS.equip)
  }
}

/** Deja algo en el mueble abierto o, si no hay, en el suelo. */
export function dropItem(state: GameState, player: PlayerState, itemId: string): void {
  const item = removeItem(player.items, itemId)
  if (!item) return
  groundPile(state, player).items.push(item)
  emit(state, 'item', player.position, 0, player.id)
}

function groundPile(state: GameState, player: PlayerState) {
  for (const pile of Object.values(state.containers)) {
    if (pile.position && Math.hypot(pile.position.x - player.position.x, pile.position.z - player.position.z) < 0.8) {
      return pile
    }
  }
  const pile = { items: [], searched: true, position: { ...player.position } }
  state.containers[`ground-${state.nextItemId++}`] = pile
  return pile
}

export function canSleep(state: Readonly<GameState>, player: Readonly<PlayerState>): 'yes' | 'notTired' | 'unsafe' {
  const unsafe = Object.values(state.zombies).some(
    (zombie) =>
      zombie.mode !== 'dead' &&
      (zombie.prey === player.id || zombie.mode === 'bang') &&
      Math.hypot(zombie.position.x - player.position.x, zombie.position.z - player.position.z) < SLEEP.safeDistance,
  )
  if (unsafe) return 'unsafe'
  return player.fatigue < SLEEP.minFatigue ? 'notTired' : 'yes'
}

export function stepTask(state: GameState, player: PlayerState): void {
  const busy = Math.hypot(player.moveInput.x, player.moveInput.z) > 0 || player.action || player.attackHeld
  const hurt = player.sinceHurt < TICK_SECONDS * 2
  if (busy || hurt) {
    player.task = null
    player.asleep = false
    if (hurt) player.openContainer = null
  }
  if (player.asleep && (player.fatigue === 0 || canSleep(state, player) === 'unsafe')) player.asleep = false
  if (player.openContainer) {
    const container = findContainer(state, player.openContainer)
    if (!container || !isWithinReach(state, player, container.rect)) player.openContainer = null
  }

  const { task } = player
  if (!task) return
  task.elapsed += TICK_SECONDS
  if (task.elapsed < task.total) return
  player.task = null
  finish(state, player, task.kind, task.target)
  if (task.queue.length > 0) moveNext(state, player, task.queue)
}

function finish(state: GameState, player: PlayerState, kind: TaskKind, target: string): void {
  switch (kind) {
    case 'search': {
      const container = state.containers[target]
      if (!container) return
      container.searched = true
      player.openContainer = target
      return
    }
    case 'take': {
      const container = player.openContainer ? state.containers[player.openContainer] : undefined
      const item = container?.items.find((candidate) => candidate.id === target)
      if (!container || !item) return
      if (!canCarry(player, item.type)) return emit(state, 'full', player.position, 0, player.id)
      removeItem(container.items, target)
      player.items.push(item)
      break
    }
    case 'store': {
      const container = player.openContainer ? state.containers[player.openContainer] : undefined
      const item = container && removeItem(player.items, target)
      if (!container || !item) return
      container.items.push(item)
      break
    }
    case 'equip':
      equip(state, player, target)
      break
    case 'tap':
      player.thirst = 0
      for (const item of player.items) if (item.type === 'emptyBottle') item.type = 'water'
      return emit(state, 'drink', player.position, 0, player.id)
    case 'eat':
    case 'drink':
    case 'forceCan':
    case 'heal':
      consume(state, player, target, kind === 'forceCan')
      return
  }
  emit(state, 'item', player.position, 0, player.id)
}

function consume(state: GameState, player: PlayerState, itemId: string, forced: boolean): void {
  const item = removeItem(player.items, itemId)
  if (!item) return
  const { food = 0, water = 0, heal = 0, leaves, category } = ITEMS[item.type]
  const share = forced ? FORCED_CAN.keeps : 1
  player.hunger = clamp(player.hunger - food * share, 0, 100)
  player.thirst = clamp(player.thirst - water * share, 0, 100)
  player.health = Math.min(PLAYER.health, player.health + heal)
  if (leaves) player.items.push(createItem(state, leaves))
  if (forced) emit(state, 'forceCan', player.position, FORCED_CAN.noise, player.id)
  else emit(state, heal ? 'heal' : category === 'drink' ? 'drink' : 'eat', player.position, 0, player.id)
}

function equip(state: GameState, player: PlayerState, itemId: string): void {
  const item = removeItem(player.items, itemId)
  if (!item) return
  const { weapon } = ITEMS[item.type]
  if (weapon) {
    // El arma anterior vuelve a la mochila, con su desgaste.
    if (player.weapon.id !== 'fists') player.items.push(createItem(state, player.weapon.id, player.weapon.uses))
    player.weapon = { id: weapon, uses: item.uses }
    return
  }
  const before = player.bag
  player.bag = item.type as NonNullable<PlayerState['bag']>
  if (before) groundPile(state, player).items.push(createItem(state, before))
}
