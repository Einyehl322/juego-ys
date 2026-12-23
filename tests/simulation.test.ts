import { describe, expect, it } from 'vitest'
import { PLAYER } from '../src/data/player'
import { WORLD } from '../src/data/world'
import { LocalTransport } from '../src/net/LocalTransport'
import type { IssuedCommand } from '../src/sim/commands'
import { stepSimulation, TICKS_PER_SECOND } from '../src/sim/simulation'
import { createGameState, createPlayer } from '../src/sim/state'

const newGame = () => createGameState([createPlayer('p1', 'rosa'), createPlayer('p2', 'bruno')])
const move = (x: number, z: number, playerId = 'p1'): IssuedCommand => ({
  playerId,
  command: { type: 'move', direction: { x, z } },
})

function run(state = newGame(), commands: IssuedCommand[] = [], ticks = TICKS_PER_SECOND) {
  stepSimulation(state, commands)
  for (let i = 1; i < ticks; i++) stepSimulation(state, [])
  return state
}

describe('simulación', () => {
  it('camina con el joystick suave y trota a fondo', () => {
    expect(run(newGame(), [move(0.4, 0)]).players.p1!.velocity.x).toBeCloseTo(PLAYER.walkSpeed)
    expect(run(newGame(), [move(1, 0)]).players.p1!.velocity.x).toBeCloseTo(PLAYER.jogSpeed)
  })

  it('no permite trampas: ni más velocidad ni valores inválidos', () => {
    const fast = run(newGame(), [move(50, 50)]).players.p1!
    expect(Math.hypot(fast.velocity.x, fast.velocity.z)).toBeCloseTo(PLAYER.jogSpeed)
    expect(run(newGame(), [move(Number.NaN, 0)]).players.p1!.position).toEqual({ x: 0, z: 0 })
  })

  it('solo mueve al jugador que envió el comando', () => {
    const state = run(newGame(), [move(1, 0, 'p2'), move(1, 0, 'desconocido')])
    expect(state.players.p1!.position.x).toBe(0)
    expect(state.players.p2!.position.x).toBeGreaterThan(1)
  })

  it('se detiene al soltar y no sale del mapa', () => {
    const state = run(newGame(), [move(1, 0)], 200)
    expect(state.players.p1!.position.x).toBeCloseTo(WORLD.halfSize - PLAYER.radius)
    run(state, [move(0, 0)])
    expect(state.players.p1!.velocity).toEqual({ x: 0, z: 0 })
  })

  it('gira poco a poco, sin saltos', () => {
    const state = newGame()
    const before = state.players.p1!.facing
    stepSimulation(state, [move(-1, -1)])
    const turned = Math.abs(state.players.p1!.facing - before)
    expect(turned).toBeGreaterThan(0)
    expect(turned).toBeLessThanOrEqual(PLAYER.turnSpeed / TICKS_PER_SECOND + 1e-9)
  })

  it('continúa igual tras guardarse y cargarse como JSON', () => {
    const original = run(newGame(), [move(0.6, -0.8)], 7)
    const restored = JSON.parse(JSON.stringify(original))
    expect(restored).toEqual(original)
    expect(run(restored)).toEqual(run(original))
  })
})

describe('LocalTransport', () => {
  it('da el mismo resultado a 30 y a 60 cuadros por segundo', () => {
    const play = (fps: number) => {
      const transport = new LocalTransport(newGame(), 'p1')
      transport.send({ type: 'move', direction: { x: 1, z: 0 } })
      for (let i = 0; i < fps * 2; i++) transport.update(1 / fps + 1e-9)
      return transport.getView().current
    }
    expect(play(30)).toEqual(play(60))
    expect(play(60).tick).toBe(2 * TICKS_PER_SECOND)
  })

  it('no se acelera al volver de una pausa larga', () => {
    const transport = new LocalTransport(newGame(), 'p1')
    transport.update(600)
    expect(transport.getView().current.tick).toBeLessThanOrEqual(5)
  })
})
