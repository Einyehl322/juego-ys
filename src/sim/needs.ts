import { CHARACTERS } from '../data/characters'
import { CARRY } from '../data/items'
import { NEEDS } from '../data/needs'
import { clamp } from './collision'
import { loadRatio } from './inventory'
import type { DeathCause, PlayerState } from './state'
import { TICK_SECONDS } from './time'

export type NeedId = 'hunger' | 'thirst' | 'fatigue'

/** Gravedad de 0 (bien) a 4 (crítico). */
export function needLevel(value: number): number {
  return NEEDS.levels.filter((start) => value >= start).length
}

export function strengthOf(player: Readonly<PlayerState>): number {
  return (
    CHARACTERS[player.character].strength *
    NEEDS.hungerStrength[needLevel(player.hunger)]! *
    NEEDS.fatigueStrength[needLevel(player.fatigue)]!
  )
}

/** Qué tan rápido vuelve la energía. */
export function recoveryOf(player: Readonly<PlayerState>): number {
  const load = loadRatio(player) > 1 ? 0.6 : 1
  return NEEDS.thirstRecovery[needLevel(player.thirst)]! * NEEDS.fatigueRecovery[needLevel(player.fatigue)]! * load
}

export function canHeal(player: Readonly<PlayerState>): boolean {
  return needLevel(player.hunger) < NEEDS.noHealingLevel && needLevel(player.thirst) < NEEDS.noHealingLevel
}

/** Avanza las necesidades y devuelve lo que esté quitando vida. */
export function stepNeeds(player: PlayerState, minutes: number): { damage: number; cause: DeathCause } | undefined {
  const pace = player.asleep ? NEEDS.asleepFactor : 1
  const { appetite } = CHARACTERS[player.character]
  player.hunger = clamp(player.hunger + NEEDS.hungerPerMinute * minutes * pace * appetite, 0, 100)
  player.thirst = clamp(player.thirst + NEEDS.thirstPerMinute * minutes * pace, 0, 100)
  const rest = player.asleep ? -NEEDS.restPerMinute : NEEDS.fatiguePerMinute
  player.fatigue = clamp(player.fatigue + rest * minutes, 0, 100)

  if (needLevel(player.thirst) === 4) return { damage: NEEDS.dehydrated * TICK_SECONDS, cause: 'thirst' }
  if (needLevel(player.hunger) === 4) return { damage: NEEDS.starving * TICK_SECONDS, cause: 'hunger' }
  if (loadRatio(player) > CARRY.hurtsAt) return { damage: CARRY.damagePerSecond * TICK_SECONDS, cause: 'load' }
  return undefined
}
