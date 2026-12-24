import { expect, it } from 'vitest'
import { dangerFor } from '../src/audio/danger'
import { surfaceAt } from '../src/audio/surface'
import { screenRight, screenToWorldDirection } from '../src/render/view'
import { createGameState, createPlayer } from '../src/sim/state'
import { addZombie } from '../src/sim/zombies'

it('la música sube con los que persiguen, no con los distraídos', () => {
  const state = createGameState([createPlayer('p1', 'rosa')])
  const player = state.players.p1!
  const zombie = addZombie(state, { x: player.position.x + 3, z: player.position.z })
  expect(dangerFor(state, player)).toBe(0)
  zombie.prey = 'p1'
  const one = dangerFor(state, player)
  expect(one).toBeGreaterThan(0.2)
  addZombie(state, { x: player.position.x - 2, z: player.position.z }).prey = 'p1'
  expect(dangerFor(state, player)).toBeGreaterThan(one)
})

it('el piso cambia según el lugar', () => {
  expect(surfaceAt({ x: -18, z: -3 })).toBe('wood')
  expect(surfaceAt({ x: 8, z: -3 })).toBe('tile')
  expect(surfaceAt({ x: 0, z: 5 })).toBe('concrete')
  expect(surfaceAt({ x: -5, z: -15 })).toBe('grass')
})

it('la derecha del sonido es la derecha de la pantalla', () => {
  const right = screenToWorldDirection({ x: 1, z: 0 })
  expect(screenRight(right.x, right.z)).toBeCloseTo(1)
  const down = screenToWorldDirection({ x: 0, z: 1 })
  expect(screenRight(down.x, down.z)).toBeCloseTo(0)
})
