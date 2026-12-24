import { registerSW } from 'virtual:pwa-register'
import { setSound } from '../audio/engine'
import { applyLanguage, t, toggleLanguage } from '../i18n'
import type { TextKey } from '../i18n/es'
import { settings, updateSettings } from '../settings'
import { setupCharacters } from './characters'
import { element } from './dom'

export interface MenuActions {
  onPlay(): void
  onLook(): void
  onNewGame(): void
  onExport(): void
  /** Devuelve si el archivo servía. */
  onImport(text: string): boolean
}

export interface Menu {
  open(): void
  /** Texto del botón principal según haya o no una partida empezada. */
  setProgress(started: boolean, detail?: string): void
  message(key: TextKey): void
}

/** Menú de inicio y de pausa: es la misma pantalla. */
export function setupMenu({ onPlay, onLook, onNewGame, onExport, onImport }: MenuActions): Menu {
  const menu = element('menu')
  const play = element('play')
  const sound = element('sound')
  const fps = element('toggle-fps')

  const tips = element('toggle-tips')
  const newGame = element('new-game')
  const message = element('menu-message')
  const file = element('import-file') as HTMLInputElement
  let started = false
  let detail = ''
  /** Botón que espera un segundo toque antes de borrar algo. */
  let confirming: 'new' | 'import' | undefined

  const refresh = () => {
    applyLanguage()
    play.textContent = started ? [t('continueGame'), detail].filter(Boolean).join(' · ') : t('play')
    newGame.hidden = element('export').hidden = !started
    newGame.textContent = t(confirming === 'new' ? 'newGameSure' : 'newGame')
    newGame.classList.toggle('sure', confirming === 'new')
    tips.textContent = t(settings.tips ? 'tipsOn' : 'tipsOff')
    sound.textContent = t(settings.sound ? 'soundOn' : 'soundOff')
    fps.textContent = t(settings.showFps ? 'fpsOn' : 'fpsOff')
    element('fps').hidden = !settings.showFps
  }

  const characters = setupCharacters(onLook)
  element('character').addEventListener('click', () => characters.open())
  const start = () => {
    menu.hidden = true
    message.textContent = ''
    confirming = undefined
    refresh()
    onPlay()
  }
  play.addEventListener('click', () => {
    // En este mismo toque: iOS no deja encender el sonido después.
    setSound(settings.sound)
    if (settings.character) start()
    else characters.open(start)
  })
  element('language').addEventListener('click', () => {
    toggleLanguage()
    refresh()
  })
  sound.addEventListener('click', () => {
    updateSettings({ sound: !settings.sound })
    setSound(settings.sound)
    refresh()
  })
  tips.addEventListener('click', () => {
    // Al volver a activarlos, salen todos otra vez.
    updateSettings({ tips: !settings.tips, tipsSeen: [] })
    refresh()
  })
  newGame.addEventListener('click', () => {
    if (confirming !== 'new') {
      confirming = 'new'
      refresh()
      return
    }
    confirming = undefined
    setSound(settings.sound)
    onNewGame()
    start()
  })
  element('export').addEventListener('click', onExport)
  element('import').addEventListener('click', () => {
    if (started && confirming !== 'import') {
      confirming = 'import'
      message.textContent = t('importSure')
      return
    }
    confirming = undefined
    message.textContent = ''
    file.click()
  })
  file.addEventListener('change', async () => {
    const [chosen] = file.files ?? []
    if (!chosen) return
    const loaded = onImport(await chosen.text())
    file.value = ''
    message.textContent = t(loaded ? 'imported' : 'importFailed')
  })
  fps.addEventListener('click', () => {
    updateSettings({ showFps: !settings.showFps })
    refresh()
  })

  setupInstall()
  setupUpdates(element('update'))
  refresh()

  return {
    open() {
      refresh()
      menu.hidden = false
    },
    setProgress(value, text = '') {
      started = value
      detail = text
      refresh()
    },
    message(key) {
      message.textContent = t(key)
    },
  }
}

function setupInstall(): void {
  const guide = element('install-guide') as HTMLDialogElement
  const install = element('install')
  install.addEventListener('click', () => guide.showModal())
  if (isIosBrowserTab()) {
    // El ícono guarda su propia copia: aquí «Descargado» confundiría.
    install.hidden = false
    return
  }

  // Se activa solo cuando todos los archivos ya están en el teléfono.
  // Por Wi-Fi (http) no existe: ahí el juego no se puede descargar.
  void navigator.serviceWorker?.ready.then(() => {
    element('downloaded').hidden = false
  })
}

/** La actualización espera al botón: recargar sola cortaría la partida. */
function setupUpdates(button: HTMLElement): void {
  const update = registerSW({
    onNeedRefresh() {
      button.hidden = false
    },
  })
  button.addEventListener('click', () => void update(true))
}

function isIosBrowserTab(): boolean {
  const installed = window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
  return /iPhone|iPad|iPod/.test(navigator.userAgent) && !installed
}
