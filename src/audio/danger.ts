import type { GameState, PlayerState } from '../sim/state'

const REACH = 18

/** De 0 (calma) a 1 (rodeado): sube con los que te persiguen y su cercanía. */
export function dangerFor(state: Readonly<GameState>, player: Readonly<PlayerState>): number {
  if (player.health <= 0) return 0
  let threat = 0
  for (const zombie of Object.values(state.zombies)) {
    if (zombie.prey !== player.id || zombie.mode === 'dead' || zombie.mode === 'down') continue
    const distance = Math.hypot(zombie.position.x - player.position.x, zombie.position.z - player.position.z)
    threat += Math.max(0, 1 - distance / REACH)
  }
  return 1 - Math.exp(-threat * 0.9)
}
