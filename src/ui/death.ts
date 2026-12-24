import { t } from '../i18n'
import type { TextKey } from '../i18n/es'
import type { PlayerState } from '../sim/state'
import { TICKS_PER_SECOND } from '../sim/time'
import { element } from './dom'

const RECORD_KEY = 'puerto-ceniza.record'

/** Resumen al morir, con el mejor tiempo y el botón para reintentar. */
export function setupDeath(onRetry: () => void): { show(player: PlayerState): void; hide(): void; refresh(): void } {
  const screen = element('death')
  let shown: { seconds: number; kills: number; best: number; isRecord: boolean } | undefined

  const refresh = () => {
    if (!shown) return
    element('death-time').textContent = fill('survived', formatTime(shown.seconds))
    element('death-kills').textContent = fill('kills', String(shown.kills))
    element('death-record').textContent = shown.isRecord ? t('newRecord') : fill('record', formatTime(shown.best))
  }
  element('retry').addEventListener('click', onRetry)

  return {
    refresh,
    show(player) {
      const seconds = Math.floor((player.diedAtTick ?? 0) / TICKS_PER_SECOND)
      const before = loadRecord()
      shown = { seconds, kills: player.kills, best: Math.max(before, seconds), isRecord: seconds > before }
      if (shown.isRecord) saveRecord(seconds)
      refresh()
      screen.hidden = false
    },
    hide() {
      screen.hidden = true
    },
  }
}

const fill = (key: TextKey, value: string): string => t(key).replace('{x}', value)

function formatTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function loadRecord(): number {
  try {
    return Number(localStorage.getItem(RECORD_KEY)) || 0
  } catch {
    return 0
  }
}

function saveRecord(seconds: number): void {
  try {
    localStorage.setItem(RECORD_KEY, String(seconds))
  } catch {
    // En navegación privada puede fallar: solo se pierde el récord.
  }
}
