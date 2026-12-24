import './style.css'
import { resumeAmbience, suspendAmbience } from './audio/ambience'
import { t } from './i18n'
import { ActionInput } from './input/ActionInput'
import { MoveInput } from './input/MoveInput'
import { setupZoom } from './input/setupZoom'
import { LocalTransport } from './net/LocalTransport'
import type { NetworkTransport } from './net/NetworkTransport'
import { GameRenderer } from './render/GameRenderer'
import { screenToWorldDirection } from './render/view'
import { settings } from './settings'
import type { ControlCommand } from './sim/commands'
import { findInteraction } from './sim/interaction'
import { createGameState, createPlayer } from './sim/state'
import { populate } from './sim/zombies'
import { element } from './ui/dom'
import { createHud } from './ui/hud'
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
  const newGame = createGameState([createPlayer('local', 'rosa')], Date.now() | 0)
  populate(newGame)
  const transport: NetworkTransport = new LocalTransport(newGame, 'local')
  if (import.meta.env.DEV) Object.assign(window, { game: transport })
  const currentTarget = () => {
    const state = transport.getView().current
    const player = state.players[transport.localPlayerId]
    return player && findInteraction(state, player)
  }
  const actions = new ActionInput(() => {
    const target = currentTarget()
    if (playing && target) transport.send({ type: 'interact', targetId: target.id, action: target.action })
  }, () => {
    if (playing) transport.send({ type: 'shove' })
  })
  setupZoom(element('hud'), (factor) => renderer.zoomBy(factor), () => input.cancelStick())
  const hud = createHud()
  const fps = element('fps')
  const hint = element('move-hint')
  const portrait = window.matchMedia('(orientation: portrait) and (pointer: coarse)')

  let playing = false
  let lastFrame = performance.now()
  let sent: ControlCommand = { type: 'control', direction: { x: 0, z: 0 }, run: false, crouch: false, attack: false }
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
    actions.reset()
    element('hud').hidden = true
    menu.open()
  }

  element('pause').addEventListener('click', pause)
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') pause()
  })
  portrait.addEventListener('change', () => {
    input.reset()
    actions.reset()
  })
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
      const control: ControlCommand = {
        type: 'control',
        direction: screenToWorldDirection(input.read()),
        ...actions.read(),
      }
      if (!sameControl(control, sent)) {
        transport.send(control)
        sent = control
        if (control.direction.x !== 0 || control.direction.z !== 0) hint.classList.add('done')
      }
      transport.update(delta)
      const player = transport.getView().current.players[transport.localPlayerId]
      if (player) hud.update(currentTarget(), player.position)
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

function sameControl(a: ControlCommand, b: ControlCommand): boolean {
  return (
    a.direction.x === b.direction.x &&
    a.direction.z === b.direction.z &&
    a.run === b.run &&
    a.crouch === b.crouch &&
    a.attack === b.attack
  )
}
