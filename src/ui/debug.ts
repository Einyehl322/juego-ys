const element = document.querySelector<HTMLDivElement>('#debug')
let lastUpdate = 0

/** Muestra datos de prueba; se actualiza 4 veces por segundo. */
export function updateDebug(fps: number): void {
  const now = performance.now()
  if (!element || now - lastUpdate < 250) return
  lastUpdate = now
  element.textContent = `Paso 1 - prueba\nFPS: ${Math.round(fps)}\nPantalla: ${window.innerWidth} x ${window.innerHeight}`
}
