import { WEAPONS } from '../data/combat'
import { ITEMS, type ItemCategory } from '../data/items'
import { t } from '../i18n'
import type { TextKey } from '../i18n/es'
import type { PlayerCommand } from '../sim/commands'
import { carriedVolume, carriedWeight, volumeLimit, weightLimit } from '../sim/inventory'
import { GAME_MAP } from '../sim/map'
import type { GameState, Item, PlayerState } from '../sim/state'
import { hasOpener } from '../sim/tasks'
import { element } from './dom'
import { categoryIcon } from './icons'

const ORDER: ItemCategory[] = ['food', 'drink', 'health', 'weapon', 'bag', 'other']

export interface InventoryPanel {
  readonly isOpen: boolean
  open(): void
  close(): void
  update(state: Readonly<GameState>, player: PlayerState): void
}

/** Mochila a pantalla completa. A la derecha, el mueble abierto. */
export function createInventory(send: (command: PlayerCommand) => void, onToggle: () => void): InventoryPanel {
  const panel = element('bag')
  const own = element('bag-items')
  const other = element('box-items')
  const actions = element('bag-actions')
  let open = false
  let selected: string | undefined
  let drawn = ''
  let lastContainer: string | null = null

  const setOpen = (value: boolean) => {
    if (open === value) return
    open = value
    panel.hidden = !value
    selected = undefined
    drawn = ''
    if (!value) send({ type: 'closeContainer' })
    onToggle()
  }
  element('bag-close').addEventListener('click', () => setOpen(false))
  element('take-all').addEventListener('click', () => send({ type: 'takeAll' }))

  const draw = (state: Readonly<GameState>, player: PlayerState) => {
    const container = player.openContainer ? state.containers[player.openContainer] : undefined
    const pending = new Set(player.task ? [player.task.target, ...player.task.queue] : [])
    if (!player.items.some((item) => item.id === selected)) selected = undefined

    const weight = carriedWeight(player)
    const limit = weightLimit(player)
    const load = element('bag-load')
    load.textContent = `${kilos(weight)} / ${kilos(limit)} kg · ${liters(carriedVolume(player))} / ${liters(volumeLimit(player))} L`
    load.classList.toggle('over', weight > limit)
    element('bag-worn').textContent = [
      player.weapon.id === 'fists' ? t('fists') : `${t(`item_${player.weapon.id}`)} ${condition(player.weapon.id, player.weapon.uses)}`,
      player.bag && t(`item_${player.bag}`),
    ]
      .filter(Boolean)
      .join(' · ')

    own.replaceChildren(
      ...rows(player.items, pending, (group) => {
        selected = selected && group.some((item) => item.id === selected) ? undefined : group[0]!.id
        drawn = ''
      }, selected),
    )
    if (player.items.length === 0) own.append(note('bagEmpty'))

    const chosen = player.items.find((item) => item.id === selected)
    actions.replaceChildren()
    if (chosen) {
      const label = useLabel(chosen, player)
      if (label) actions.append(actionButton(label, () => send({ type: 'item', itemId: chosen.id, action: 'use' }), true))
      if (container) actions.append(actionButton('store', () => send({ type: 'item', itemId: chosen.id, action: 'move' })))
      actions.append(actionButton('drop', () => send({ type: 'item', itemId: chosen.id, action: 'drop' })))
    }

    element('box').hidden = !container
    panel.classList.toggle('with-box', container !== undefined)
    if (!container) return
    const kind = GAME_MAP.containersById[player.openContainer!]?.kind
    element('box-title').textContent = t(kind ? (`prop_${kind}` as TextKey) : 'ground')
    element('take-all').hidden = container.items.length === 0
    other.replaceChildren(
      ...rows(container.items, pending, (group) => {
        const next = group.find((item) => !pending.has(item.id))
        if (next) send({ type: 'item', itemId: next.id, action: 'move' })
      }),
    )
    if (container.items.length === 0) other.append(note('boxEmpty'))
  }

  return {
    get isOpen() {
      return open
    },
    open: () => setOpen(true),
    close: () => setOpen(false),
    update(state, player) {
      // Se abre solo al terminar de registrar y se cierra si te atacan.
      if (player.openContainer && player.openContainer !== lastContainer) setOpen(true)
      else if (open && (player.sinceHurt < 0.2 || player.health <= 0 || (lastContainer && !player.openContainer))) setOpen(false)
      lastContainer = player.openContainer
      if (!open) return
      const box = player.openContainer ? state.containers[player.openContainer]?.items : undefined
      const key = JSON.stringify([
        player.items, player.weapon, player.bag, player.openContainer, box, player.task?.target, player.task?.queue, selected,
        document.documentElement.lang, player.health < 100,
      ])
      if (key === drawn) return
      drawn = key
      draw(state, player)
    },
  }
}

/** Una fila por tipo de objeto, agrupadas por sección. */
function rows(items: Item[], pending: Set<string>, onTap: (group: Item[]) => void, selected?: string): HTMLElement[] {
  const result: HTMLElement[] = []
  for (const category of ORDER) {
    const groups = new Map<string, Item[]>()
    for (const item of items) {
      if (ITEMS[item.type].category !== category) continue
      // Las armas no se agrupan: cada una tiene su desgaste.
      const key = category === 'weapon' ? item.id : item.type
      groups.set(key, [...(groups.get(key) ?? []), item])
    }
    if (groups.size === 0) continue
    const heading = document.createElement('h3')
    heading.textContent = t(`cat_${category}`)
    result.push(heading)
    for (const group of groups.values()) {
      const { type, uses } = group[0]!
      const row = document.createElement('button')
      row.type = 'button'
      row.className = 'item'
      row.classList.toggle('selected', group.some((item) => item.id === selected))
      row.classList.toggle('pending', group.some((item) => pending.has(item.id)))
      const name = document.createElement('span')
      name.textContent = t(`item_${type}`)
      const detail = document.createElement('small')
      detail.textContent = category === 'weapon' ? condition(type, uses) : group.length > 1 ? `×${group.length}` : ''
      row.append(categoryIcon(category), name, detail)
      row.addEventListener('click', () => onTap(group))
      result.push(row)
    }
  }
  return result
}

function useLabel(item: Item, player: PlayerState): TextKey | undefined {
  const data = ITEMS[item.type]
  if (data.canned && !hasOpener(player)) return player.weapon.id === 'fists' ? undefined : 'forceCan'
  if (data.category === 'drink') return 'drinkIt'
  if (data.food) return 'eat'
  if (data.heal) return player.health < 100 ? 'healUp' : undefined
  if (data.weapon) return 'wield'
  return data.capacity ? 'wear' : undefined
}

function actionButton(label: TextKey, onClick: () => void, main = false): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = t(label)
  button.classList.toggle('main', main)
  button.addEventListener('click', onClick)
  return button
}

function note(key: TextKey): HTMLElement {
  const text = document.createElement('p')
  text.className = 'note'
  text.textContent = t(key)
  return text
}

const kilos = (value: number): string => value.toFixed(1)
const liters = (value: number): string => String(Math.round(value))

function condition(type: Item['type'], uses: number): string {
  const { weapon } = ITEMS[type]
  return weapon ? `${Math.ceil((uses / WEAPONS[weapon].uses) * 100)} %` : ''
}
