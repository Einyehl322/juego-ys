/** Tamaño en pantalla de una casilla isométrica (proporción 2:1). */
export const TILE_WIDTH = 64
export const TILE_HEIGHT = 32

export interface Point {
  x: number
  y: number
}

/** De casillas del mundo a píxeles en pantalla. */
export function worldToScreen(x: number, y: number): Point {
  return { x: ((x - y) * TILE_WIDTH) / 2, y: ((x + y) * TILE_HEIGHT) / 2 }
}

/** De píxeles en pantalla a casillas del mundo. */
export function screenToWorld(x: number, y: number): Point {
  return { x: x / TILE_WIDTH + y / TILE_HEIGHT, y: y / TILE_HEIGHT - x / TILE_WIDTH }
}
