import { t } from '../i18n'
import type { TextKey } from '../i18n/es'
import type { PlayerState } from '../sim/state'
import { MINUTES_PER_DAY, START_MINUTE } from '../sim/clock'
import { element } from './dom'

const RECORD_KEY = 'puerto-ceniza.record-minutes'

/** Resumen al morir, con el mejor tiempo y el botón para reintentar. */
export function setupDeath(onRetry: () => void): { show(player: PlayerState): void; hide(): void; refresh(): void } {
  const screen = element('death')
  let shown: { minutes: number; cause: PlayerState['deathCause']; kills: number; best: number; isRecord: boolean } | undefined

  const refresh = () => {
    if (!shown) return
    element('death-cause').textContent = shown.cause ? t(`cause_${shown.cause}`) : ''
    element('death-time').textContent = fill('survived', duration(shown.minutes))
    element('death-kills').textContent = fill('kills', String(shown.kills))
    element('death-record').textContent = shown.isRecord ? t('newRecord') : fill('record', duration(shown.best))
  }
  element('retry').addEventListener('click', onRetry)

  return {
    refresh,
    show(player) {
      const minutes = Math.floor((player.diedAtMinute ?? START_MINUTE) - START_MINUTE)
      const before = loadRecord()
      shown = {
        minutes,
        cause: player.deathCause,
        kills: player.kills,
        best: Math.max(before, minutes),
        isRecord: minutes > before,
      }
      if (shown.isRecord) saveRecord(minutes)
      refresh()
      screen.hidden = false
    },
    hide() {
      screen.hidden = true
    },
  }
}

const fill = (key: TextKey, value: string): string => t(key).replace('{x}', value)

/** Tiempo del juego: 1 d 5 h 20 min, sin los ceros de delante. */
function duration(minutes: number): string {
  return t('duration')
    .replace('{d}', String(Math.floor(minutes / MINUTES_PER_DAY)))
    .replace('{h}', String(Math.floor((minutes % MINUTES_PER_DAY) / 60)))
    .replace('{m}', String(minutes % 60))
    .replace(/^0 d (0 h )?/, '')
}

function loadRecord(): number {
  try {
    return Number(localStorage.getItem(RECORD_KEY)) || 0
  } catch {
    return 0
  }
}

function saveRecord(minutes: number): void {
  try {
    localStorage.setItem(RECORD_KEY, String(minutes))
  } catch {
    // En navegación privada puede fallar: solo se pierde el récord.
  }
}
