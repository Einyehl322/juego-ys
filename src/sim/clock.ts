import { TIME } from '../data/time'
import { TICK_SECONDS } from './time'

export const MINUTES_PER_DAY = 24 * 60
/** Minutos de juego que pasan en un tick. */
export const MINUTES_PER_TICK = (MINUTES_PER_DAY / (TIME.realMinutesPerDay * 60)) * TICK_SECONDS
export const START_MINUTE = TIME.startHour * 60

export function readClock(minutes: number): { day: number; hour: number; minute: number } {
  const total = Math.floor(minutes)
  return {
    day: Math.floor(total / MINUTES_PER_DAY) + 1,
    hour: Math.floor((total % MINUTES_PER_DAY) / 60),
    minute: total % 60,
  }
}

/** 0 de día, 1 de noche, con paso gradual al amanecer y al anochecer. */
export function darkness(minutes: number): number {
  const hour = (minutes % MINUTES_PER_DAY) / 60
  const { dawn, dusk } = TIME
  if (hour < dawn.from || hour >= dusk.to) return 1
  if (hour < dawn.to) return 1 - (hour - dawn.from) / (dawn.to - dawn.from)
  if (hour < dusk.from) return 0
  return (hour - dusk.from) / (dusk.to - dusk.from)
}

/** 1 con el sol en el horizonte; 0 a pleno día o de noche cerrada. */
export function twilight(minutes: number): number {
  const night = darkness(minutes)
  return 4 * night * (1 - night)
}
