import { contains, GAME_MAP } from '../sim/map'
import type { Vec2 } from '../sim/state'

export type Surface = 'wood' | 'tile' | 'concrete' | 'grass'

/** De qué es el suelo, para que cada paso suene distinto. */
export function surfaceAt({ x, z }: Vec2): Surface {
  const building = GAME_MAP.buildings.find((b) => contains(b.rect, x, z))
  if (building) return building.place === 'house' ? 'wood' : 'tile'
  // Aceras y calles: al sur y al este de la manzana.
  return z >= -1 || x >= 13 ? 'concrete' : 'grass'
}
