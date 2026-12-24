import type { GestureKind } from '../data/nubi'
import { element } from '../ui/dom'

/** Botones de la derecha y sus teclas. */
export class ActionInput {
  private runButton = false
  private runKey = false
  private crouching = false
  private attackButton = false
  private attackKey = false
  /** Un toque muy rápido también debe llegar al juego. */
  private attackTapped = false
  private readonly attack = element('attack')
  private readonly run = element('run')
  private readonly crouch = element('crouch')

  constructor(onInteract: () => void, onShove: () => void, onGesture: (kind: GestureKind) => void) {
    // Correr: mientras se mantiene. Agacharse: un toque sí, otro no.
    this.run.addEventListener('pointerdown', (event) => {
      this.run.setPointerCapture(event.pointerId)
      this.setRun(true)
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      this.run.addEventListener(type, () => this.setRun(false))
    }
    this.crouch.addEventListener('pointerdown', () => this.setCrouch(!this.crouching))
    element('interact').addEventListener('pointerdown', onInteract)

    this.attack.addEventListener('pointerdown', (event) => {
      this.attack.setPointerCapture(event.pointerId)
      this.setAttack(true)
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      this.attack.addEventListener(type, () => this.setAttack(false))
    }
    element('shove').addEventListener('pointerdown', onShove)
    element('jump').addEventListener('pointerdown', () => onGesture('jump'))
    element('wave').addEventListener('pointerdown', () => onGesture('wave'))

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return
      if (event.key === 'Shift') {
        this.runKey = true
        this.setCrouch(false)
      }
      if (event.code === 'KeyC') this.setCrouch(!this.crouching)
      if (event.code === 'KeyE') onInteract()
      if (event.code === 'KeyF') onShove()
      if (event.code === 'KeyJ') onGesture('jump')
      if (event.code === 'KeyH') onGesture('wave')
      if (event.code === 'Space') {
        this.attackKey = true
        this.attackTapped = true
      }
    })
    window.addEventListener('keyup', (event) => {
      if (event.key === 'Shift') this.runKey = false
      if (event.code === 'Space') this.attackKey = false
    })
    window.addEventListener('blur', () => this.reset())
  }

  read(): { run: boolean; crouch: boolean; attack: boolean } {
    const attack = this.attackButton || this.attackKey || this.attackTapped
    this.attackTapped = false
    return { run: this.runButton || this.runKey, crouch: this.crouching, attack }
  }

  reset(): void {
    this.runKey = false
    this.attackKey = false
    this.setRun(false)
    this.setAttack(false)
    this.attackTapped = false
  }

  private setAttack(on: boolean): void {
    this.attackButton = on
    if (on) this.attackTapped = true
    this.attack.classList.toggle('held', on)
  }

  private setRun(on: boolean): void {
    this.runButton = on
    this.run.classList.toggle('held', on)
    if (on) this.setCrouch(false)
  }

  private setCrouch(on: boolean): void {
    this.crouching = on
    this.crouch.ariaPressed = String(on)
  }
}
