import type { Vec2 } from '../sim/state'

const STICK_RADIUS = 52
const DEAD_ZONE = 0.15
const NONE: Readonly<Vec2> = { x: 0, z: 0 }

const KEYS: Record<string, Vec2> = {
  KeyW: { x: 0, z: -1 },
  ArrowUp: { x: 0, z: -1 },
  KeyS: { x: 0, z: 1 },
  ArrowDown: { x: 0, z: 1 },
  KeyA: { x: -1, z: 0 },
  ArrowLeft: { x: -1, z: 0 },
  KeyD: { x: 1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
}

/** Joystick y teclado. Da la dirección en pantalla: x derecha, z abajo. */
export class MoveInput {
  private readonly pressed = new Set<string>()
  private stick: Vec2 = { ...NONE }
  private pointerId: number | undefined
  private origin = { x: 0, y: 0 }
  private readonly zone: HTMLElement
  private readonly base: HTMLElement
  private readonly knob: HTMLElement

  constructor(zone: HTMLElement, base: HTMLElement, knob: HTMLElement) {
    this.zone = zone
    this.base = base
    this.knob = knob

    zone.addEventListener('pointerdown', this.onDown)
    zone.addEventListener('pointermove', this.onMove)
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      zone.addEventListener(type, this.onUp)
    }
    window.addEventListener('keydown', (event) => {
      if (event.code in KEYS) this.pressed.add(event.code)
    })
    window.addEventListener('keyup', (event) => this.pressed.delete(event.code))
    window.addEventListener('blur', () => this.reset())
  }

  read(): Vec2 {
    if (this.pointerId !== undefined) return this.stick
    let x = 0
    let z = 0
    for (const code of this.pressed) {
      x += KEYS[code]?.x ?? 0
      z += KEYS[code]?.z ?? 0
    }
    const length = Math.hypot(x, z)
    return length > 0 ? { x: x / length, z: z / length } : NONE
  }

  reset(): void {
    this.pressed.clear()
    this.release()
  }

  /** Suelta el círculo: ese dedo resultó ser parte de un pellizco. */
  cancelStick(): void {
    this.release()
  }

  private readonly onDown = (event: PointerEvent): void => {
    if (this.pointerId !== undefined) return
    this.pointerId = event.pointerId
    this.zone.setPointerCapture(event.pointerId)
    // El círculo aparece donde se apoya el pulgar.
    const zone = this.zone.getBoundingClientRect()
    this.origin = { x: event.clientX, y: event.clientY }
    this.base.style.left = `${event.clientX - zone.left}px`
    this.base.style.top = `${event.clientY - zone.top}px`
    this.base.classList.add('active')
  }

  private readonly onMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.pointerId) return
    let x = (event.clientX - this.origin.x) / STICK_RADIUS
    let z = (event.clientY - this.origin.y) / STICK_RADIUS
    const length = Math.hypot(x, z)
    if (length > 1) {
      x /= length
      z /= length
    }
    this.knob.style.transform = `translate(${x * STICK_RADIUS}px, ${z * STICK_RADIUS}px)`
    this.stick = length < DEAD_ZONE ? { ...NONE } : { x, z }
  }

  private readonly onUp = (event: PointerEvent): void => {
    if (event.pointerId === this.pointerId) this.release()
  }

  private release(): void {
    this.pointerId = undefined
    this.stick = { ...NONE }
    this.knob.style.transform = ''
    this.base.style.left = ''
    this.base.style.top = ''
    this.base.classList.remove('active')
  }
}
