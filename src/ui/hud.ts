import { t } from '../i18n'
import type { Interaction } from '../sim/interaction'
import { contains, GAME_MAP } from '../sim/map'
import type { Vec2 } from '../sim/state'
import { element } from './dom'

const PLACE_SECONDS = 2.5

/** Botón según lo que haya cerca y nombre del lugar al entrar. */
export function createHud(): { update(target: Interaction | undefined, position: Vec2): void } {
  const interact = element('interact')
  const place = element('place')
  let currentBuilding: string | undefined
  let hideTimer = 0

  return {
    update(target, position) {
      interact.hidden = !target
      if (target) {
        const label = t(target.action === 'open' ? 'open' : 'shut')
        if (interact.textContent !== label) interact.textContent = label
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
