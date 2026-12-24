import { NOISE } from '../data/noise'
import { PLAYER } from '../data/player'
import { t } from '../i18n'
import type { TextKey } from '../i18n/es'
import type { Interaction } from '../sim/interaction'
import { contains, GAME_MAP } from '../sim/map'
import type { GameState, PlayerState } from '../sim/state'
import { TICKS_PER_SECOND } from '../sim/time'
import { element } from './dom'

const PLACE_SECONDS = 2.5
const NOTICE_SECONDS = 2.5
const WORN_USES = 15
const LOW_HEALTH = 35

/** Vida, energía, avisos, botón de usar y nombre del lugar. */
export function createHud(): { update(target: Interaction | undefined, player: PlayerState, state: Readonly<GameState>): void; reset(): void } {
  const interact = element('interact')
  const place = element('place')
  let currentBuilding: string | undefined
  let hideTimer = 0
  const health = element('health')
  const energy = element('energy')
  const healthBar = health.querySelector<HTMLElement>('i')!
  const energyBar = energy.querySelector<HTMLElement>('i')!
  const noise = element('noise')
  const hurt = element('hurt')
  const notice = element('notice')
  let noticeTimer = 0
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
  const showNotices = (player: PlayerState) => {
    const now = { exhausted: player.exhausted, uses: player.weapon.uses, weapon: player.weapon.id }
    if (before) {
      if (now.exhausted && !before.exhausted) announce('exhausted')
      if (now.weapon !== before.weapon) announce('weaponBroken')
      else if (now.uses === WORN_USES && before.uses > WORN_USES) announce('weaponWorn')
    }
    before = now
  }

  return {
    reset() {
      before = undefined
      currentBuilding = undefined
      hurt.style.opacity = '0'
    },
    update(target, player, state) {
      showNoise(player, state)
      const { position } = player
      showVitals(player)
      showNotices(player)
      interact.hidden = !target
      if (target) {
        const label = t(target.action === 'open' ? 'open' : 'shut')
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
