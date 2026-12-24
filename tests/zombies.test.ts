import { describe, expect, it } from 'vitest'
import { MAP } from '../src/data/map'
import { HORDE } from '../src/data/zombies'
import { GAME_MAP, isClosed } from '../src/sim/map'
import { isReachable } from '../src/sim/navigation'
import { stepSimulation } from '../src/sim/simulation'
import { createGameState, createPlayer, type GameState } from '../src/sim/state'
import { TICKS_PER_SECOND } from '../src/sim/time'
import { addZombie, populate } from '../src/sim/zombies'

const seconds = (state: GameState, amount: number) => {
  for (let i = 0; i < amount * TICKS_PER_SECOND; i++) stepSimulation(state, [])
  return state
}
const street = (playerX = 0, zombieX = 6) => {
  const state = createGameState([createPlayer('p1', 'rosa')])
  const player = state.players.p1!
  player.position = { x: playerX, z: 5 }
  const zombie = addZombie(state, { x: zombieX, z: 5 })
  zombie.facing = -Math.PI / 2
  return { state, player, zombie }
}

describe('zombies', () => {
  it('ven de frente, persiguen y golpean', () => {
    const { state, player, zombie } = street()
    seconds(state, 3)
    expect(zombie.mode).toBe('chase')
    seconds(state, 6)
    expect(player.health).toBeLessThan(100)
  })

  it('no ven por la espalda, pero oyen correr', () => {
    const { state, player, zombie } = street()
    zombie.facing = Math.PI / 2
    zombie.timer = 100
    seconds(state, 3)
    expect(zombie.mode).toBe('idle')
    stepSimulation(state, [
      { playerId: 'p1', command: { type: 'control', direction: { x: 0, z: 1 }, run: true, crouch: false, attack: false } },
    ])
    seconds(state, 1)
    expect(['investigate', 'chase']).toContain(zombie.mode)
    expect(player.health).toBe(100)
  })

  it('pierden el rastro si te escondes', () => {
    const { state, player, zombie } = street()
    seconds(state, 3)
    player.position = { x: -20, z: -20 }
    seconds(state, 40)
    expect(['idle', 'wander']).toContain(zombie.mode)
  })

  it('rompen la puerta de quien vieron entrar', () => {
    const state = createGameState([createPlayer('p1', 'rosa')])
    const door = GAME_MAP.doors.find((d) => d.id === 'house-a-door-1')!
    state.players.p1!.position = { x: door.center.x, z: door.center.z - 2.5 }
    const zombie = addZombie(state, { x: door.center.x, z: door.center.z + 2 })
    zombie.mode = 'chase'
    zombie.prey = 'p1'
    zombie.goal = { ...state.players.p1!.position }
    zombie.timer = 7
    seconds(state, 3)
    expect(zombie.mode).toBe('bang')
    expect(isClosed(state, door.id)).toBe(true)
    seconds(state, 17)
    expect(state.doors[door.id]).toEqual({ open: true, health: 0 })
    seconds(state, 8)
    expect(state.players.p1!.health).toBeLessThan(100)
  })

  it('llegan a cualquier habitación desde la calle', () => {
    const state = createGameState([createPlayer('p1', 'rosa')])
    for (const spot of HORDE.indoors) expect(isReachable(state, MAP.spawn, spot)).toBe(true)
    for (const door of GAME_MAP.doors) expect(isReachable(state, MAP.spawn, door.center), door.id).toBe(true)
  })

  it('el barrio se llena lejos del inicio y continúa igual desde JSON', () => {
    const state = createGameState([createPlayer('p1', 'rosa')], 42)
    populate(state)
    expect(Object.keys(state.zombies)).toHaveLength(HORDE.start + HORDE.indoors.length)
    for (const { position } of Object.values(state.zombies)) {
      expect(Math.hypot(position.x - MAP.spawn.x, position.z - MAP.spawn.z)).toBeGreaterThan(8)
    }
    seconds(state, 20)
    const restored: GameState = JSON.parse(JSON.stringify(state))
    expect(seconds(restored, 20)).toEqual(seconds(state, 20))
  })

  it('un tick con 60 zombies persiguiendo es rápido', () => {
    const state = createGameState([createPlayer('p1', 'rosa')], 3)
    state.players.p1!.health = 1e9
    for (let i = 0; i < 60; i++) addZombie(state, { x: -20 + (i % 20) * 2, z: 9 + Math.floor(i / 20) * 0.7 })
    const start = performance.now()
    for (let i = 0; i < 200; i++) {
      for (const zombie of Object.values(state.zombies)) {
        zombie.goal = { x: 8, z: -18 }
        if (zombie.mode === 'idle') zombie.mode = 'investigate'
        zombie.timer = 5
      }
      stepSimulation(state, [])
    }
    const average = (performance.now() - start) / 200
    console.log(`tick medio: ${average.toFixed(2)} ms`)
    expect(average).toBeLessThan(15)
  })
})
