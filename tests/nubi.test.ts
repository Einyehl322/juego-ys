import { Box3 } from 'three'
import { describe, expect, it } from 'vitest'
import { GESTURES } from '../src/data/nubi'
import type { PlayerCommand } from '../src/sim/commands'
import { createNubiModel } from '../src/render/nubiModel'
import { jumpHeight } from '../src/sim/gestures'
import { stepSimulation } from '../src/sim/simulation'
import { createGameState, createPlayer, type GameState } from '../src/sim/state'

const send = (state: GameState, command: PlayerCommand) => stepSimulation(state, [{ playerId: 'p1', command }])

describe('Nubi', () => {
  it('salta y vuelve al suelo; no salta dos veces en el aire', () => {
    const state = createGameState([createPlayer('p1', 'nubi', 'galaxia')])
    const player = state.players.p1!
    send(state, { type: 'gesture', gesture: 'jump' })
    for (let i = 0; i < 5; i++) stepSimulation(state, [])
    expect(jumpHeight(player.gesture!.elapsed)).toBeGreaterThan(0.6)
    const { elapsed } = player.gesture!
    send(state, { type: 'gesture', gesture: 'jump' })
    expect(player.gesture!.elapsed).toBeGreaterThan(elapsed)
    for (let i = 0; i < 10; i++) stepSimulation(state, [])
    expect(player.gesture).toBeNull()
    expect(jumpHeight(GESTURES.jump.seconds)).toBe(0)
  })

  it('saluda quieta y deja de saludar al moverse', () => {
    const state = createGameState([createPlayer('p1', 'nubi')])
    send(state, { type: 'gesture', gesture: 'wave' })
    expect(state.players.p1!.gesture?.kind).toBe('wave')
    send(state, { type: 'control', direction: { x: 1, z: 0 }, run: false, crouch: false, attack: false })
    expect(state.players.p1!.gesture).toBeNull()
  })

  it('cambia de skin sin perder nada e ignora las que no existen', () => {
    const state = createGameState([createPlayer('p1', 'rosa')])
    Object.assign(state.players.p1!, { health: 50, sinceHurt: 1 })
    send(state, { type: 'look', character: 'nubi', skin: 'reina' })
    expect(state.players.p1).toMatchObject({ character: 'nubi', skin: 'reina', health: 50 })
    send(state, { type: 'look', character: 'nubi', skin: 'otra' as never })
    expect(state.players.p1!.skin).toBe('reina')
  })

  it('el pie de apoyo queda siempre en el suelo al andar y al correr', () => {
    for (const effort of [0.3, 0.7, 1]) {
      const model = createNubiModel('original')
      const box = new Box3()
      for (let i = 0; i < 60; i++) {
        model.animate({
          stride: i * 0.21, effort, crouch: 0, time: i / 30, charge: 0, action: undefined, weapon: 'fists', flinch: 0, fall: 0,
          jump: 0, waving: false, asleep: false, busy: false, mood: 'calm',
        })
        const { min, max } = box.setFromObject(model.root, true)
        // Hasta 7 cm: la punta al despegar o el breve vuelo al correr.
        expect(Math.abs(min.y), `esfuerzo ${effort}, cuadro ${i}`).toBeLessThan(0.075)
        expect(max.y).toBeGreaterThan(1.3)
      }
    }
  })
})
