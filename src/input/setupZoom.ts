/** Dos dedos que se apoyan casi a la vez son un pellizco, no dos controles. */
const PINCH_WINDOW_MS = 300

interface Touch {
  x: number
  y: number
  time: number
}

/** Zoom con pellizco en cualquier parte, o con la rueda del ratón. */
export function setupZoom(surface: HTMLElement, onZoom: (factor: number) => void, onPinchStart: () => void): void {
  const touches = new Map<number, Touch>()
  let pinch: [number, number] | undefined
  let distance = 0

  const measure = (): number => {
    const a = pinch && touches.get(pinch[0])
    const b = pinch && touches.get(pinch[1])
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }

  surface.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType !== 'touch' || (event.target as Element).closest('button')) return
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY, time: event.timeStamp })
      if (pinch) return
      for (const [id, touch] of touches) {
        if (id === event.pointerId || event.timeStamp - touch.time > PINCH_WINDOW_MS) continue
        pinch = [id, event.pointerId]
        distance = measure()
        // Después de que el joystick reciba este mismo toque.
        setTimeout(onPinchStart)
      }
    },
    { capture: true },
  )
  window.addEventListener('pointermove', (event) => {
    const touch = touches.get(event.pointerId)
    if (!touch) return
    touch.x = event.clientX
    touch.y = event.clientY
    if (!pinch) return
    const next = measure()
    if (distance > 0 && next > 0) onZoom(next / distance)
    distance = next
  })
  for (const type of ['pointerup', 'pointercancel'] as const) {
    window.addEventListener(type, (event) => {
      touches.delete(event.pointerId)
      if (pinch?.includes(event.pointerId)) pinch = undefined
    })
  }
  surface.addEventListener('wheel', (event) => onZoom(Math.exp(-event.deltaY * 0.001)), { passive: true })
}
