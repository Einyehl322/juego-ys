import { describe, expect, it } from 'vitest'
import { PLAYER } from '../src/data/player'
import type { PlayerCommand } from '../src/sim/commands'
import { stepSimulation } from '../src/sim/simulation'
import { createGameState, createPlayer, type GameState } from '../src/sim/state'
import { TICKS_PER_SECOND } from '../src/sim/time'
import { addZombie } from '../src/sim/zombies'

const send = (state: GameState, ...commands: PlayerCommand[]) =>
  stepSimulation(state, commands.map((command) => ({ playerId: 'p1', command })))
const wait = (state: GameState, seconds: number) => {
  for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) stepSimulation(state, [])
}
const hold = (attack: boolean): PlayerCommand => ({
  type: 'control',
  direction: { x: 0, z: 0 },
  run: false,
  crouch: false,
  attack,
})
/** Rosa en la calle con un zombie aturdido a cierta distancia. */
const fight = (distance = 1, seed = 1) => {
  const state = createGameState([createPlayer('p1', 'rosa')], seed)
  const player = state.players.p1!
  player.position = { x: 0, z: 5 }
  player.facing = Math.PI / 2
  const zombie = addZombie(state, { x: distance, z: 5 })
  zombie.health = 1000
  zombie.stagger = 100
  return { state, player, zombie }
}

describe('combate', () => {
  it('un toque golpea, y cargado hace más daño', () => {
    const quick = fight()
    // Pulsar y soltar dentro del mismo tick también cuenta.
    send(quick.state, hold(true), hold(false))
    wait(quick.state, 0.5)
    const quickDamage = 1000 - quick.zombie.health
    expect(quickDamage).toBeGreaterThan(15)

    const charged = fight()
    send(charged.state, hold(true))
    wait(charged.state, 1.2)
    expect(charged.zombie.health).toBe(1000)
    send(charged.state, hold(false))
    wait(charged.state, 0.5)
    expect(1000 - charged.zombie.health).toBeGreaterThan(quickDamage * 1.8)
  })

  it('de lejos falla', () => {
    const { state, zombie } = fight(1.9)
    send(state, hold(true), hold(false))
    wait(state, 1)
    expect(zombie.health).toBe(1000)
  })

  it('empujar aleja sin matar', () => {
    const { state, zombie } = fight()
    send(state, { type: 'shove' })
    wait(state, 0.7)
    expect(zombie.position.x).toBeGreaterThan(1.4)
    expect(zombie.health).toBe(1000)
  })

  it('remata al que está en el suelo y cuenta la baja', () => {
    const { state, player, zombie } = fight()
    Object.assign(zombie, { mode: 'down', stagger: 0, timer: 5, health: 60 })
    send(state, hold(true), hold(false))
    expect(player.action?.kind).toBe('finish')
    wait(state, 1)
    expect(zombie.mode).toBe('dead')
    expect(player.kills).toBe(1)
  })

  it('cansada pega más flojo', () => {
    const { state, player, zombie } = fight()
    player.energy = 0
    send(state, hold(true), hold(false))
    wait(state, 1)
    expect(1000 - zombie.health).toBeGreaterThan(5)
    expect(1000 - zombie.health).toBeLessThan(15)
  })

  it('correr agota y obliga a descansar', () => {
    const state = createGameState([createPlayer('p1', 'rosa')])
    const player = state.players.p1!
    // De un lado a otro de la calle, para no chocar.
    for (let i = 0; i < 8 && !player.exhausted; i++) {
      send(state, { type: 'control', direction: { x: i % 2 ? -1 : 1, z: 0 }, run: true, crouch: false, attack: false })
      wait(state, 3)
    }
    expect(player.exhausted).toBe(true)
    expect(Math.hypot(player.velocity.x, player.velocity.z)).toBeLessThanOrEqual(PLAYER.jogSpeed + 0.01)
    send(state, hold(false))
    wait(state, 4)
    expect(player.exhausted).toBe(false)
  })

  it('el arma se gasta y se rompe', () => {
    const { state, player } = fight()
    player.weapon.uses = 1
    send(state, hold(true), hold(false))
    wait(state, 0.5)
    expect(player.weapon.id).toBe('fists')
  })

  it('uno solo se vence sin perder mucha vida', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { state, player, zombie } = fight(4, seed)
      Object.assign(zombie, { health: 70, stagger: 0, mode: 'chase', prey: 'p1', goal: { x: 0, z: 5 }, timer: 9 })
      for (let i = 0; i < 40 && zombie.mode !== 'dead'; i++) {
        const near = Math.hypot(zombie.position.x - player.position.x, zombie.position.z - player.position.z) < 1.35
        send(state, hold(near), hold(false))
        wait(state, 0.35)
      }
      expect(zombie.mode).toBe('dead')
      expect(player.health).toBeGreaterThan(60)
    }
  })
})

describe('muerte', () => {
  it('se puede morir; después nadie mueve al personaje y lo devoran', () => {
    const state = createGameState([createPlayer('p1', 'rosa')], 9)
    const player = state.players.p1!
    player.position = { x: 0, z: 5 }
    for (const [x, z] of [[1, 5], [-1, 5], [0, 6]] as const) {
      Object.assign(addZombie(state, { x, z }), { mode: 'chase', prey: 'p1', goal: { x: 0, z: 5 }, timer: 9 })
    }
    wait(state, 15)
    expect(player.health).toBe(0)
    expect(player.diedAtMinute).toBeGreaterThan(0)
    expect(player.deathCause).toBe('zombie')
    const { position } = structuredClone(player)
    send(state, { type: 'control', direction: { x: 1, z: 0 }, run: true, crouch: false, attack: true })
    wait(state, 3)
    expect(player.position).toEqual(position)
    expect(player.action).toBeNull()
    expect(Object.values(state.zombies).some((zombie) => zombie.mode === 'eat')).toBe(true)
  })

  it('uno solo, sin defenderse, tarda en matar', () => {
    const state = createGameState([createPlayer('p1', 'rosa')], 9)
    state.players.p1!.position = { x: 0, z: 5 }
    addZombie(state, { x: 0.9, z: 5 }).facing = -Math.PI / 2
    wait(state, 8)
    expect(state.players.p1!.health).toBeGreaterThan(25)
    expect(state.players.p1!.health).toBeLessThan(80)
  })
})
