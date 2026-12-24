import { MOOD } from '../data/mood'
import { PLAYER } from '../data/player'
import { needLevel } from './needs'
import type { GameState, PlayerState } from './state'
import { playerSees } from './vision'

export type Mood = 'calm' | 'scared' | 'breathless' | 'sad' | 'thirsty' | 'hungry' | 'sleepy'

/** Cómo se siente, de lo más urgente a lo menos. No cambia el estado: solo lo lee. */
export function moodOf(state: Readonly<GameState>, player: Readonly<PlayerState>): Mood {
  if (player.health <= 0 || player.asleep) return 'calm'
  if (isScared(state, player)) return 'scared'
  if (player.exhausted || player.energy < PLAYER.energy * MOOD.breathlessBelow) return 'breathless'
  if (player.health < PLAYER.health * MOOD.sadBelow) return 'sad'
  const needs = [
    ['thirsty', needLevel(player.thirst)],
    ['hungry', needLevel(player.hunger)],
    ['sleepy', needLevel(player.fatigue)],
  ] as const
  // Gana la necesidad más grave; con empate, la primera.
  const [mood, level] = needs.reduce((worst, need) => (need[1] > worst[1] ? need : worst))
  return level > 0 ? mood : 'calm'
}

/** Evita parpadeos: un estado que se muestra dura un momento, salvo que llegue algo urgente. */
export function canChangeMood(shown: Mood, next: Mood, seconds: number): boolean {
  if (next === shown) return false
  return shown === 'calm' || next === 'scared' || next === 'breathless' || seconds >= MOOD.holdSeconds
}

/** Solo por zombies que ve o que tiene encima: el miedo no delata a los escondidos. */
function isScared(state: Readonly<GameState>, player: Readonly<PlayerState>): boolean {
  return Object.values(state.zombies).some((zombie) => {
    if (zombie.mode === 'dead') return false
    const distance = Math.hypot(zombie.position.x - player.position.x, zombie.position.z - player.position.z)
    if (zombie.prey === player.id && distance < MOOD.scaredTouching) return true
    const reach = zombie.prey === player.id ? MOOD.scaredChased : MOOD.scaredNear
    return distance < reach && playerSees(state, player, zombie.position)
  })
}
