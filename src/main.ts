import './style.css'
import { resumeSound, suspendSound } from './audio/engine'
import { GameAudio } from './audio/GameAudio'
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
import { ITEMS } from './data/items'
import { EventReader } from './sim/EventReader'
import { createNewGame } from './sim/newGame'
import { deserialize, serialize } from './save/saveFile'
import { deleteSave, readSave, writeSave } from './save/saveStore'
import { exportSave } from './save/shareSave'
import { readClock } from './sim/clock'
import type { GameState } from './sim/state'
import { createTips } from './ui/tips'
import { TICK_SECONDS } from './sim/time'
import { canSleep } from './sim/tasks'
import { element } from './ui/dom'
import { setupDeath } from './ui/death'
import { createHud } from './ui/hud'
import { createInventory } from './ui/inventory'
import { setupMenu } from './ui/menu'

const DEATH_PAUSE_MS = 1800
const LEARNING_MS = 9000
const SAVE_EVERY_SECONDS = 60
const NO_CONTROL: ControlCommand = {
  type: 'control',
  direction: { x: 0, z: 0 },
  run: false,
  crouch: false,
  attack: false,
}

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
  let transport = createLocalGame()
  const currentTarget = () => {
    const state = transport.getView().current
    const player = state.players[transport.localPlayerId]
    return player && findInteraction(state, player)
  }
  const actions = new ActionInput(() => {
    const target = currentTarget()
    const { current } = transport.getView()
    const player = current.players[transport.localPlayerId]
    if (!playing || !target || !player || inventory.isOpen) return
    if (target.type === 'bed') {
      const answer = canSleep(current, player)
      if (answer !== 'yes') hud.announce(answer)
    }
    transport.send({ type: 'interact', targetId: target.id, action: target.action })
  }, () => {
    if (playing && !inventory.isOpen) transport.send({ type: 'shove' })
  }, (gesture) => {
    if (playing && !inventory.isOpen) transport.send({ type: 'gesture', gesture })
  })
  setupZoom(element('hud'), (factor) => renderer.zoomBy(factor), () => input.cancelStick())
  const audio = new GameAudio()
  const events = new EventReader()
  const hud = createHud()
  const fps = element('fps')
  const tips = createTips()
  const portrait = window.matchMedia('(orientation: portrait) and (pointer: coarse)')

  let playing = false
  /** Hora en la que murió el jugador, para esperar antes del resumen. */
  let diedAt: number | undefined
  let summary = false
  let learningTimer = 0
  /** Si hay una partida que continuar. */
  let started = false
  let sinceSave = 0
  let lastFrame = performance.now()
  let sent = NO_CONTROL
  let frames = 0
  let framesSince = lastFrame

  const showHud = () => {
    element('hud').hidden = !playing || diedAt !== undefined || inventory.isOpen
  }
  const inventory = createInventory(
    (command) => transport.send(command),
    () => {
      input.reset()
      actions.reset()
      showHud()
    },
  )
  const toggleBag = () => {
    if (!playing || diedAt !== undefined) return
    if (inventory.isOpen) inventory.close()
    else inventory.open()
  }
  element('open-bag').addEventListener('click', toggleBag)
  element('heal').addEventListener('click', () => {
    const items = transport.getView().current.players[transport.localPlayerId]?.items ?? []
    // Primero lo más sencillo: el botiquín se guarda para después.
    const [best] = items.filter((item) => ITEMS[item.type].heal).sort((a, b) => ITEMS[a.type].heal! - ITEMS[b.type].heal!)
    if (best) transport.send({ type: 'item', itemId: best.id, action: 'use' })
  })
  const switchTo = (next: NetworkTransport) => {
    transport.close()
    transport = next
    renderer.reset()
    hud.reset()
    input.reset()
    actions.reset()
    sent = NO_CONTROL
    diedAt = undefined
    summary = false
    sinceSave = 0
    death.hide()
    showHud()
  }
  const death = setupDeath(() => switchTo(createLocalGame()))
  const localPlayer = () => transport.getView().current.players[transport.localPlayerId]
  /** Autoguardado: cada minuto, al pausar y al salir de la app. */
  const save = () => {
    sinceSave = 0
    if (!started || (localPlayer()?.health ?? 0) <= 0) return
    writeSave(serialize(transport.getView().current)).catch((error: unknown) => {
      console.warn(error)
      if (playing) hud.announce('saveFailed')
      else menu.message('saveFailed')
    })
  }
  const showProgress = () => {
    const { day, hour, minute } = readClock(transport.getView().current.clock)
    const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    menu.setProgress(started, t('clock').replace('{d}', String(day)).replace('{t}', time))
  }
  const menu = setupMenu({ onPlay: () => {
    playing = true
    started = true
    renderer.setMenuView(false)
    element('hud').classList.add('learning')
    clearTimeout(learningTimer)
    learningTimer = window.setTimeout(() => element('hud').classList.remove('learning'), LEARNING_MS)
    death.refresh()
    showHud()
  }, onLook: () => {
    if (!settings.character) return
    transport.send({ type: 'look', character: settings.character, skin: settings.skin })
    // Un solo tick, para verla detrás del menú aunque esté en pausa.
    transport.update(TICK_SECONDS)
    save()
  }, onNewGame: () => {
    switchTo(createLocalGame())
  }, onExport: () => {
    exportSave(serialize(transport.getView().current)).catch(() => menu.message('saveFailed'))
  }, onImport: (text) => {
    const state = deserialize(text)
    if (!state?.players.local || state.players.local.health <= 0) return false
    switchTo(openGame(state))
    started = true
    save()
    showProgress()
    return true
  } })
  void readSave()
    .then((text) => {
      const state = text ? deserialize(text) : undefined
      // Si ya empezó a jugar mientras cargaba, no se le cambia la partida.
      if (started || !state?.players.local) return
      switchTo(openGame(state))
      started = true
      showProgress()
    })
    .catch((error: unknown) => console.warn(error))
  const pause = () => {
    if (!playing) return
    inventory.close()
    playing = false
    renderer.setMenuView(true)
    save()
    showProgress()
    input.reset()
    actions.reset()
    showHud()
    menu.open()
  }

  element('pause').addEventListener('click', pause)
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') pause()
    if (event.code === 'KeyI' && !event.repeat) toggleBag()
  })
  // Solo se juega en horizontal. iOS no deja fijar la orientación desde una web:
  // en vertical se pausa y se guarda, y el aviso tapa todo.
  const checkOrientation = () => {
    if (!portrait.matches) return
    pause()
    input.reset()
    actions.reset()
    // Las hojas abiertas se dibujan por encima de cualquier aviso.
    for (const sheet of document.querySelectorAll('dialog')) sheet.close()
  }
  portrait.addEventListener('change', checkOrientation)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause()
      suspendSound()
    } else {
      resumeSound()
    }
  })
  // iOS a veces solo reactiva el audio con un toque nuevo.
  document.addEventListener('pointerup', resumeSound)

  const frame = (now: number) => {
    requestAnimationFrame(frame)
    const delta = Math.min((now - lastFrame) / 1000, 0.25)
    lastFrame = now

    if (playing && !portrait.matches) {
      const control: ControlCommand = inventory.isOpen
        ? NO_CONTROL
        : { type: 'control', direction: screenToWorldDirection(input.read()), ...actions.read() }
      if (!sameControl(control, sent)) {
        transport.send(control)
        sent = control
      }
      transport.update(delta)
      const { current } = transport.getView()
      const player = current.players[transport.localPlayerId]
      sinceSave += delta
      if (sinceSave > SAVE_EVERY_SECONDS) save()
      if (player) {
        if (!inventory.isOpen && player.health > 0) tips.update({ state: current, player, target: currentTarget() }, delta)
        inventory.update(current, player)
        hud.update(currentTarget(), player, current)
      }
      for (const event of events.read(current)) {
        if (event.type === 'full' && event.source === transport.localPlayerId) hud.announce('full')
      }
      if (player && player.health <= 0) {
        if (diedAt === undefined) {
          diedAt = now
          // La muerte es permanente.
          started = false
          deleteSave().catch((error: unknown) => console.warn(error))
          input.reset()
          actions.reset()
          showHud()
        } else if (!summary && now - diedAt > DEATH_PAUSE_MS) {
          summary = true
          death.show(player)
        }
      }
    }
    audio.update(transport.getView().current, transport.localPlayerId, playing && !portrait.matches, delta)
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

function createLocalGame(): NetworkTransport {
  return openGame(createNewGame('local', Date.now() | 0, settings.character, settings.skin))
}

function openGame(state: GameState): NetworkTransport {
  const transport = new LocalTransport(state, 'local')
  // Solo en la computadora de desarrollo, para revisar la partida.
  if (import.meta.env.DEV) Object.assign(window, { game: transport })
  return transport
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
