import { describe, expect, it } from 'vitest'
import { NOISE } from '../src/data/noise'
import { BODY_HEIGHT } from '../src/data/vision'
import { GAME_MAP } from '../src/sim/map'
import { random } from '../src/sim/random'
import { stepSimulation } from '../src/sim/simulation'
import { createGameState, createPlayer, type CharacterId } from '../src/sim/state'
import { canHear, playerSees, sightBlocked } from '../src/sim/vision'

const door = GAME_MAP.doors.find((d) => d.id === 'house-a-door-1')!
const outside = { x: door.center.x, z: door.center.z + 1.5 }
const inside = { x: door.center.x, z: door.center.z - 1.5 }
const newGame = (character: CharacterId = 'rosa') => createGameState([createPlayer('p1', character)])

describe('visión', () => {
  it('ve hacia delante, no detrás; muy cerca percibe todo', () => {
    const state = newGame()
    const player = state.players.p1!
    player.position = { x: 0, z: 5 }
    player.facing = Math.PI / 2
    expect(playerSees(state, player, { x: 5, z: 5 })).toBe(true)
    expect(playerSees(state, player, { x: -5, z: 5 })).toBe(false)
    expect(playerSees(state, player, { x: -1.2, z: 5 })).toBe(true)
  })

  it('una puerta cerrada tapa y una abierta deja ver', () => {
    const state = newGame()
    expect(sightBlocked(state, outside, inside, BODY_HEIGHT.standing)).toBe(true)
    state.doors[door.id]!.open = true
    expect(sightBlocked(state, outside, inside, BODY_HEIGHT.standing)).toBe(false)
  })

  it('agachado, un auto esconde; de pie, no', () => {
    const state = newGame()
    const [a, b] = [{ x: -12, z: 1.8 }, { x: -12, z: 5 }]
    expect(sightBlocked(state, a, b, BODY_HEIGHT.crouched)).toBe(true)
    expect(sightBlocked(state, a, b, BODY_HEIGHT.standing)).toBe(false)
  })
})

describe('ruido', () => {
  const loudestStep = (run: boolean, crouch: boolean, character: CharacterId = 'rosa') => {
    const state = newGame(character)
    for (let i = 0; i < 20; i++) {
      const command = { type: 'control' as const, direction: { x: 1, z: 0 }, run, crouch, attack: false }
      stepSimulation(state, i === 0 ? [{ playerId: 'p1', command }] : [])
    }
    return Math.max(...state.events.filter((e) => e.type === 'step').map((e) => e.radius))
  }

  it('correr suena más que agacharse, y Bruno más que Rosa', () => {
    expect(loudestStep(true, false)).toBeCloseTo(NOISE.run * 0.7)
    expect(loudestStep(false, true)).toBeCloseTo(NOISE.crouch * 0.7)
    expect(loudestStep(true, false, 'bruno')).toBeGreaterThan(loudestStep(true, false))
  })

  it('las paredes y puertas cerradas lo apagan', () => {
    const state = newGame()
    const noise = { ...inside, radius: 4 }
    expect(canHear(state, noise, outside)).toBe(false)
    state.doors[door.id]!.open = true
    expect(canHear(state, noise, outside)).toBe(true)
  })

  it('los sucesos viejos se olvidan', () => {
    const state = newGame()
    const command = { type: 'control' as const, direction: { x: 1, z: 0 }, run: true, crouch: false, attack: false }
    stepSimulation(state, [{ playerId: 'p1', command }])
    for (let i = 0; i < 300; i++) stepSimulation(state, [])
    expect(state.events.length).toBeLessThan(20)
  })
})

it('el azar se repite con la misma semilla', () => {
  const draw = (seed: number) => {
    const source = { seed }
    return [random(source), random(source), random(source)]
  }
  expect(draw(7)).toEqual(draw(7))
  expect(draw(7)).not.toEqual(draw(8))
})
