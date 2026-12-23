import { element } from '../ui/dom'

/** Botones de la derecha y sus teclas. */
export class ActionInput {
  private runButton = false
  private runKey = false
  private crouching = false
  private readonly run = element('run')
  private readonly crouch = element('crouch')

  constructor(onInteract: () => void) {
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

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return
      if (event.key === 'Shift') {
        this.runKey = true
        this.setCrouch(false)
      }
      if (event.code === 'KeyC') this.setCrouch(!this.crouching)
      if (event.code === 'KeyE') onInteract()
    })
    window.addEventListener('keyup', (event) => {
      if (event.key === 'Shift') this.runKey = false
    })
    window.addEventListener('blur', () => this.reset())
  }

  read(): { run: boolean; crouch: boolean } {
    return { run: this.runButton || this.runKey, crouch: this.crouching }
  }

  reset(): void {
    this.runKey = false
    this.setRun(false)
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
