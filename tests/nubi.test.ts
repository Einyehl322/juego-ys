import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import sheet from '../src/assets/nubi/hojas/nubi.json'
import { GESTURES, NUBI_SKINS } from '../src/data/nubi'
import type { PlayerCommand } from '../src/sim/commands'
import { jumpHeight } from '../src/sim/gestures'
import { stepSimulation } from '../src/sim/simulation'
import { createGameState, createPlayer, type GameState } from '../src/sim/state'

const send = (state: GameState, command: PlayerCommand) => stepSimulation(state, [{ playerId: 'p1', command }])

describe('Nubi', () => {
  it('tiene las 8 skins del paquete, con hojas de 2048 x 1024', () => {
    expect([...NUBI_SKINS]).toEqual(Object.keys(sheet.meta.skins))
    for (const { imagen } of Object.values(sheet.meta.skins)) {
      const png = readFileSync(`src/assets/nubi/hojas/${imagen}`)
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([sheet.meta.size.w, sheet.meta.size.h])
    }
  })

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
})
