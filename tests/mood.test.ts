import { describe, expect, it } from 'vitest'
import { moodOf } from '../src/sim/mood'
import { createNewGame } from '../src/sim/newGame'

const quiet = () => {
  const state = createNewGame('local', 5, 'nubi')
  const [zombie] = Object.values(state.zombies)
  state.zombies = {}
  const player = state.players.local!
  player.position = { x: -6, z: 4 }
  player.facing = Math.PI / 2
  return { state, player, zombie: zombie! }
}

describe('ánimo', () => {
  it('está tranquila al empezar y cada necesidad se nota', () => {
    const { state, player } = quiet()
    expect(moodOf(state, player)).toBe('calm')
    player.hunger = 45
    expect(moodOf(state, player)).toBe('hungry')
    player.thirst = 65
    expect(moodOf(state, player)).toBe('thirsty')
    player.fatigue = 85
    expect(moodOf(state, player)).toBe('sleepy')
    player.health = 40
    expect(moodOf(state, player)).toBe('sad')
    player.energy = 10
    expect(moodOf(state, player)).toBe('breathless')
  })

  it('tiene miedo del zombie que ve, no del que está escondido ni del muerto', () => {
    const { state, player, zombie } = quiet()
    state.zombies = { z: zombie }
    zombie.prey = null
    zombie.position = { x: -3, z: 4 }
    expect(moodOf(state, player)).toBe('scared')
    zombie.position = { x: -10, z: 4 }
    expect(moodOf(state, player)).toBe('calm')
    zombie.position = { x: -3, z: 4 }
    zombie.mode = 'dead'
    expect(moodOf(state, player)).toBe('calm')
  })
})
