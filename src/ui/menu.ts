import { registerSW } from 'virtual:pwa-register'
import { setAmbience } from '../audio/ambience'
import { applyLanguage, t, toggleLanguage } from '../i18n'
import { settings, updateSettings } from '../settings'
import { element } from './dom'

/** Menú de inicio y de pausa: es la misma pantalla. */
export function setupMenu(onPlay: () => void): { open(): void } {
  const menu = element('menu')
  const play = element('play')
  const sound = element('sound')
  const fps = element('toggle-fps')

  const refresh = () => {
    applyLanguage()
    sound.textContent = t(settings.sound ? 'soundOn' : 'soundOff')
    fps.textContent = t(settings.showFps ? 'fpsOn' : 'fpsOff')
    element('fps').hidden = !settings.showFps
  }

  play.addEventListener('click', () => {
    setAmbience(settings.sound)
    play.dataset.text = 'resume'
    menu.hidden = true
    refresh()
    onPlay()
  })
  element('language').addEventListener('click', () => {
    toggleLanguage()
    refresh()
  })
  sound.addEventListener('click', () => {
    updateSettings({ sound: !settings.sound })
    setAmbience(settings.sound)
    refresh()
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
      menu.hidden = false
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
