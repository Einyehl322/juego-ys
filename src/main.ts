import './style.css'
import { resumeAmbience, suspendAmbience } from './audio/ambience'
import { t } from './i18n'
import { MoveInput } from './input/MoveInput'
import { LocalTransport } from './net/LocalTransport'
import type { NetworkTransport } from './net/NetworkTransport'
import { GameRenderer } from './render/GameRenderer'
import { screenToWorldDirection } from './render/view'
import { settings } from './settings'
import type { Vec2 } from './sim/state'
import { createGameState, createPlayer } from './sim/state'
import { element } from './ui/dom'
import { setupMenu } from './ui/menu'

// Safari ignora user-scalable=no; esto evita el zoom con dos dedos.
document.addEventListener('gesturestart', (event) => event.preventDefault())

try {
  startGame()
} catch (error) {
  console.error(error)
  const message = element('error')
  message.textContent = t('loadError')
  message.hidden = false
}

function startGame(): void {
  const renderer = new GameRenderer(element('game'))
  const input = new MoveInput(element('move-zone'), element('stick'), element('knob'))
  const transport: NetworkTransport = new LocalTransport(
    createGameState([createPlayer('local', 'rosa')]),
    'local',
  )
  const fps = element('fps')
  const hint = element('move-hint')
  const portrait = window.matchMedia('(orientation: portrait) and (pointer: coarse)')

  let playing = false
  let lastFrame = performance.now()
  let sent: Vec2 = { x: 0, z: 0 }
  let frames = 0
  let framesSince = lastFrame

  const menu = setupMenu(() => {
    playing = true
    element('hud').hidden = false
  })
  const pause = () => {
    if (!playing) return
    playing = false
    input.reset()
    element('hud').hidden = true
    menu.open()
  }

  element('pause').addEventListener('click', pause)
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') pause()
  })
  portrait.addEventListener('change', () => input.reset())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause()
      suspendAmbience()
    } else {
      resumeAmbience()
    }
  })
  // iOS a veces solo reactiva el audio con un toque nuevo.
  document.addEventListener('pointerup', resumeAmbience)

  const frame = (now: number) => {
    requestAnimationFrame(frame)
    const delta = Math.min((now - lastFrame) / 1000, 0.25)
    lastFrame = now

    if (playing && !portrait.matches) {
      const direction = screenToWorldDirection(input.read())
      if (direction.x !== sent.x || direction.z !== sent.z) {
        transport.send({ type: 'move', direction })
        sent = direction
        hint.classList.add('done')
      }
      transport.update(delta)
    }
    renderer.render(transport.getView(), transport.localPlayerId, delta, now / 1000)

    frames++
    if (now - framesSince >= 500) {
      if (settings.showFps) fps.textContent = `${Math.round((frames * 1000) / (now - framesSince))} FPS`
      frames = 0
      framesSince = now
    }
  }
  requestAnimationFrame(frame)
}
