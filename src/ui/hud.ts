import { CARRY, ITEMS } from '../data/items'
import { NOISE } from '../data/noise'
import { PLAYER } from '../data/player'
import { darkness, readClock } from '../sim/clock'
import { t } from '../i18n'
import type { TextKey } from '../i18n/es'
import type { Interaction, InteractionAction } from '../sim/interaction'
import { loadRatio } from '../sim/inventory'
import { canChangeMood, moodOf, type Mood } from '../sim/mood'
import { needLevel, type NeedId } from '../sim/needs'
import { contains, GAME_MAP } from '../sim/map'
import type { GameState, PlayerState } from '../sim/state'
import { TICKS_PER_SECOND } from '../sim/time'
import { element } from './dom'

const PLACE_SECONDS = 2.5
const NOTICE_SECONDS = 2.5
const WORN_USES = 15
const LOW_HEALTH = 35
/** Con menos vida que esto aparece el botón rápido de curar. */
const QUICK_HEAL_BELOW = 75
const ACTION_TEXT: Record<InteractionAction, TextKey> = {
  open: 'open',
  close: 'shut',
  search: 'search',
  drink: 'drinkTap',
  sleep: 'sleepIn',
}
const pad = (value: number): string => String(value).padStart(2, '0')

/** Vida, energía, avisos, botón de usar y nombre del lugar. */
export function createHud(): { update(target: Interaction | undefined, player: PlayerState, state: Readonly<GameState>): void; reset(): void; announce(key: TextKey): void } {
  const interact = element('interact')
  const place = element('place')
  let currentBuilding: string | undefined
  let hideTimer = 0
  const health = element('health')
  const energy = element('energy')
  const healthBar = health.querySelector<HTMLElement>('i')!
  const energyBar = energy.querySelector<HTMLElement>('i')!
  const clock = element('clock')
  const sleep = element('sleep')
  const sleepClock = element('sleep-clock')
  const taskBox = element('task')
  const taskLabel = taskBox.querySelector<HTMLElement>('p')!
  const taskBar = taskBox.querySelector<HTMLElement>('i')!
  const heal = element('heal')
  const noise = element('noise')
  const hurt = element('hurt')
  const notice = element('notice')
  let noticeTimer = 0
  const moodLabel = element('mood')
  let mood: Mood = 'calm'
  let moodTick = 0
  let before: { exhausted: boolean; uses: number; weapon: string } | undefined

  const announce = (key: TextKey) => {
    notice.textContent = t(key)
    notice.classList.add('shown')
    clearTimeout(noticeTimer)
    noticeTimer = window.setTimeout(() => notice.classList.remove('shown'), NOTICE_SECONDS * 1000)
  }
  const showVitals = (player: PlayerState) => {
    healthBar.style.transform = `scaleX(${player.health / PLAYER.health})`
    energyBar.style.transform = `scaleX(${player.energy / PLAYER.energy})`
    health.ariaLabel = `${t('healthLabel')}: ${Math.ceil(player.health)}`
    energy.ariaLabel = `${t('energyLabel')}: ${Math.ceil(player.energy)}`
    energy.classList.toggle('full', player.energy >= PLAYER.energy)
    energy.classList.toggle('tired', player.exhausted)
    // Un destello con cada golpe y un borde fijo cuando queda poca vida.
    const flash = player.health < PLAYER.health ? Math.max(0, 1 - player.sinceHurt / 0.6) : 0
    const low = Math.max(0, 1 - player.health / LOW_HEALTH) * 0.7
    hurt.style.opacity = String(Math.max(flash * 0.8, low))
  }
  /** 0 silencio, 1 bajo, 2 medio, 3 te oyen de lejos. */
  const showNoise = (player: PlayerState, state: Readonly<GameState>) => {
    let loudest = 0
    for (const event of state.events) {
      if (event.source === player.id && state.tick - event.tick < TICKS_PER_SECOND * 0.6) {
        loudest = Math.max(loudest, event.radius)
      }
    }
    const level = loudest === 0 ? 0 : loudest <= NOISE.crouch * 1.2 ? 1 : loudest < NOISE.jog ? 2 : 3
    if (noise.dataset.level === String(level)) return
    noise.dataset.level = String(level)
    noise.ariaLabel = `${t('noiseLabel')}: ${level}/3`
  }
  const showNeeds = (player: PlayerState) => {
    const show = (id: string, label: TextKey, level: number) => {
      const icon = document.getElementById(`need-${id}`)!
      if (icon.dataset.level === String(level)) return
      icon.dataset.level = String(level)
      icon.setAttribute('aria-label', `${t(label)}: ${level}/4`)
    }
    for (const need of ['hunger', 'thirst', 'fatigue'] as NeedId[]) show(need, need, needLevel(player[need]))
    const load = loadRatio(player)
    show('load', 'overloaded', load <= 1 ? 0 : load < CARRY.noRunAt ? 1 : load < CARRY.hurtsAt ? 3 : 4)
  }
  const setText = (target: HTMLElement, text: string) => {
    if (target.textContent !== text) target.textContent = text
  }
  const showClock = (state: Readonly<GameState>) => {
    const { day, hour, minute } = readClock(state.clock)
    // Los minutos van de diez en diez para no distraer.
    const time = `${pad(hour)}:${pad(Math.floor(minute / 10) * 10)}`
    setText(clock, t('clock').replace('{d}', String(day)).replace('{t}', time))
    clock.classList.toggle('night', darkness(state.clock) > 0.5)
    setText(sleepClock, time)
  }
  /** Mismo ritmo que el globito: un estado dura al menos un momento. */
  const showMood = (player: PlayerState, state: Readonly<GameState>) => {
    const now = moodOf(state, player)
    if (canChangeMood(mood, now, (state.tick - moodTick) / TICKS_PER_SECOND)) {
      mood = now
      moodTick = state.tick
      moodLabel.dataset.mood = now
    }
    setText(moodLabel, mood === 'calm' ? '' : t(`mood_${mood}`))
  }
  const showTask = (player: PlayerState) => {
    const { task } = player
    taskBox.hidden = !task
    sleep.hidden = !player.asleep
    if (!task) return
    setText(taskLabel, t(`task_${task.kind}`))
    taskBar.style.transform = `scaleX(${Math.min(1, task.elapsed / task.total)})`
  }
  const showNotices = (player: PlayerState) => {
    const now = { exhausted: player.exhausted, uses: player.weapon.uses, weapon: player.weapon.id }
    if (before) {
      if (now.exhausted && !before.exhausted) announce('exhausted')
      if (now.weapon !== before.weapon && now.weapon === 'fists') announce('weaponBroken')
      else if (now.uses === WORN_USES && before.uses > WORN_USES && now.weapon === before.weapon) announce('weaponWorn')
    }
    before = now
  }

  return {
    reset() {
      before = undefined
      mood = 'calm'
      moodTick = 0
      currentBuilding = undefined
      hurt.style.opacity = '0'
      taskBox.hidden = true
      sleep.hidden = true
    },
    announce,
    update(target, player, state) {
      showNoise(player, state)
      const { position } = player
      showVitals(player)
      showNeeds(player)
      showClock(state)
      showTask(player)
      showMood(player, state)
      heal.hidden = player.health > QUICK_HEAL_BELOW || !player.items.some((item) => ITEMS[item.type].heal)
      showNotices(player)
      interact.hidden = !target
      if (target) {
        const label = t(ACTION_TEXT[target.action])
        interact.dataset.kind = target.type
        if (interact.ariaLabel !== label) interact.ariaLabel = label
      }

      const building = GAME_MAP.buildings.find((b) => contains(b.rect, position.x, position.z, -0.2))
      if (building?.id === currentBuilding) return
      currentBuilding = building?.id
      clearTimeout(hideTimer)
      place.classList.toggle('shown', building !== undefined)
      if (!building) return
      place.textContent = t(building.place)
      hideTimer = window.setTimeout(() => place.classList.remove('shown'), PLACE_SECONDS * 1000)
    },
  }
}
