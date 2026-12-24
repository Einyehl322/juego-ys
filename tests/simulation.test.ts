import { describe, expect, it } from 'vitest'
import { PLAYER } from '../src/data/player'
import { LocalTransport } from '../src/net/LocalTransport'
import type { ControlCommand, IssuedCommand } from '../src/sim/commands'
import { GAME_MAP } from '../src/sim/map'
import { stepSimulation } from '../src/sim/simulation'
import { createGameState, createPlayer, type GameState } from '../src/sim/state'
import { TICKS_PER_SECOND } from '../src/sim/time'

const newGame = () => createGameState([createPlayer('p1', 'rosa'), createPlayer('p2', 'bruno')])
const control = (x: number, z: number, extra: Partial<ControlCommand> = {}, playerId = 'p1'): IssuedCommand => ({
  playerId,
  command: { type: 'control', direction: { x, z }, run: false, crouch: false, attack: false, ...extra },
})

function run(state: GameState, commands: IssuedCommand[] = [], ticks = TICKS_PER_SECOND) {
  stepSimulation(state, commands)
  for (let i = 1; i < ticks; i++) stepSimulation(state, [])
  return state
}

const speedOf = (state: GameState) => Math.hypot(state.players.p1!.velocity.x, state.players.p1!.velocity.z)

describe('movimiento', () => {
  it('tiene cuatro velocidades', () => {
    expect(speedOf(run(newGame(), [control(0.4, 0)]))).toBeCloseTo(PLAYER.walkSpeed)
    expect(speedOf(run(newGame(), [control(1, 0)]))).toBeCloseTo(PLAYER.jogSpeed)
    expect(speedOf(run(newGame(), [control(1, 0, { run: true })]))).toBeCloseTo(PLAYER.runSpeed)
    expect(speedOf(run(newGame(), [control(1, 0, { crouch: true, run: true })]))).toBeCloseTo(PLAYER.crouchSpeed)
  })

  it('no permite trampas: ni más velocidad ni valores inválidos', () => {
    expect(speedOf(run(newGame(), [control(50, 0)]))).toBeCloseTo(PLAYER.jogSpeed)
    const start = newGame().players.p1!.position
    expect(run(newGame(), [control(Number.NaN, 0)]).players.p1!.position).toEqual(start)
  })

  it('solo mueve al jugador que envió el comando', () => {
    const start = newGame().players.p1!.position
    const state = run(newGame(), [control(1, 0, {}, 'p2'), control(1, 0, {}, 'desconocido')])
    expect(state.players.p1!.position).toEqual(start)
    expect(state.players.p2!.position.x).toBeGreaterThan(start.x + 1)
  })

  it('se detiene al soltar y no sale del mapa', () => {
    const state = run(newGame(), [control(0, 1, { run: true })], 200)
    expect(state.players.p1!.position.z).toBeCloseTo(GAME_MAP.bounds.maxZ - PLAYER.radius)
    run(state, [control(0, 0)])
    expect(speedOf(state)).toBe(0)
  })

  it('gira poco a poco, sin saltos', () => {
    const state = newGame()
    const before = state.players.p1!.facing
    stepSimulation(state, [control(-1, -1)])
    const turned = Math.abs(state.players.p1!.facing - before)
    expect(turned).toBeGreaterThan(0)
    expect(turned).toBeLessThanOrEqual(PLAYER.turnSpeed / TICKS_PER_SECOND + 1e-9)
  })

  it('continúa igual tras guardarse y cargarse como JSON', () => {
    const original = run(newGame(), [control(0.6, -0.8)], 7)
    const restored: GameState = JSON.parse(JSON.stringify(original))
    expect(restored).toEqual(original)
    expect(run(restored)).toEqual(run(original))
  })
})

describe('puertas', () => {
  const door = GAME_MAP.doors.find((d) => d.id.startsWith('house-a') && d.at === GAME_MAP.buildings[0]!.rect.maxZ)!
  const use = (action: 'open' | 'close'): IssuedCommand => ({
    playerId: 'p1',
    command: { type: 'interact', targetId: door.id, action },
  })
  /** Rosa en la acera, frente a la puerta de su casa. */
  const atDoor = () => {
    const state = newGame()
    state.players.p1!.position = { x: door.center.x, z: door.center.z + 1 }
    return state
  }

  it('cerrada bloquea incluso corriendo; abierta deja pasar', () => {
    const closed = run(atDoor(), [control(0, -1, { run: true })])
    expect(closed.players.p1!.position.z).toBeGreaterThan(door.at)
    const open = run(atDoor(), [use('open'), control(0, -1)])
    expect(open.players.p1!.position.z).toBeLessThan(door.at - 1)
  })

  it('no se abre de lejos ni se cierra con alguien en el marco', () => {
    const far = newGame()
    far.players.p1!.position = { x: door.center.x, z: door.center.z + 4 }
    expect(run(far, [use('open')]).doors[door.id]!.open).toBe(false)

    const state = run(atDoor(), [use('open')], 1)
    state.players.p2!.position = { ...door.center }
    expect(run(state, [use('close')], 1).doors[door.id]!.open).toBe(true)
    state.players.p2!.position = { x: 0, z: 5 }
    expect(run(state, [use('close')], 1).doors[door.id]!.open).toBe(false)
  })
})

describe('LocalTransport', () => {
  it('da el mismo resultado a 30 y a 60 cuadros por segundo', () => {
    const play = (fps: number) => {
      const transport = new LocalTransport(newGame(), 'p1')
      transport.send(control(1, 0).command)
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
