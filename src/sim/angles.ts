/** Diferencia más corta entre dos ángulos, entre -PI y PI. */
export function angleDelta(from: number, to: number): number {
  const delta = (to - from) % (Math.PI * 2)
  if (delta > Math.PI) return delta - Math.PI * 2
  if (delta < -Math.PI) return delta + Math.PI * 2
  return delta
}
