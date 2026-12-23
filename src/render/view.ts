import { CAMERA } from '../data/camera'
import type { Vec2 } from '../sim/state'

const YAW = (CAMERA.yawDegrees * Math.PI) / 180

/** Convierte "derecha/abajo en pantalla" en una dirección del mundo. */
export function screenToWorldDirection({ x, z }: Vec2): Vec2 {
  const sin = Math.sin(YAW)
  const cos = Math.cos(YAW)
  return { x: cos * x + sin * z, z: cos * z - sin * x }
}
