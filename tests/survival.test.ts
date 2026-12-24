import { describe, expect, it } from 'vitest'
import { ITEMS, type ItemId } from '../src/data/items'
import { LOOT } from '../src/data/loot'
import { NEEDS } from '../src/data/needs'
import { darkness, MINUTES_PER_DAY, readClock } from '../src/sim/clock'
import type { PlayerCommand } from '../src/sim/commands'
import { findInteraction } from '../src/sim/interaction'
import { canCarry, createItem, loadRatio } from '../src/sim/inventory'
import { GAME_MAP, type Rect } from '../src/sim/map'
import { needLevel } from '../src/sim/needs'
import { isFreeSpot } from '../src/sim/navigation'
import { createNewGame } from '../src/sim/newGame'
import { stepSimulation } from '../src/sim/simulation'
import { createGameState, createPlayer, type GameState } from '../src/sim/state'
import { TICKS_PER_SECOND } from '../src/sim/time'
import { addZombie } from '../src/sim/zombies'

const send = (state: GameState, ...commands: PlayerCommand[]) =>
  stepSimulation(state, commands.map((command) => ({ playerId: 'p1', command })))
const wait = (state: GameState, seconds: number) => {
  for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) stepSimulation(state, [])
}
const newGame = () => {
  const state = createGameState([createPlayer('p1', 'rosa')])
  return { state, player: state.players.p1! }
}
const give = (state: GameState, type: ItemId) => {
  const item = createItem(state, type)
  state.players.p1!.items.push(item)
  return item
}
/** Un sitio de pie, pegado al mueble y mirándolo. */
const standBy = (state: GameState, rect: Rect) => {
  const player = state.players.p1!
  const middle = { x: (rect.minX + rect.maxX) / 2, z: (rect.minZ + rect.maxZ) / 2 }
  for (let x = rect.minX - 0.6; x <= rect.maxX + 0.6; x += 0.2) {
    for (let z = rect.minZ - 0.6; z <= rect.maxZ + 0.6; z += 0.2) {
      if (!isFreeSpot({ x, z })) continue
      player.position = { x, z }
      player.facing = Math.atan2(middle.x - x, middle.z - z)
      const found = findInteraction(state, player)
      if (found && [...GAME_MAP.containers, ...GAME_MAP.fixtures].find((f) => f.id === found.id)?.rect === rect) return found
    }
  }
  return undefined
}

describe('saqueo', () => {
  it('cada mueble con saqueo se puede alcanzar', () => {
    const { state } = newGame()
    for (const { id, rect } of GAME_MAP.containers) expect(standBy(state, rect)?.id, id).toBe(id)
    for (const { id, rect } of GAME_MAP.fixtures) expect(standBy(state, rect)?.id, id).toBe(id)
  })

  it('el contenido tiene sentido, cambia con la semilla y alcanza para tres días', () => {
    const contents = (seed: number) => {
      const state = createNewGame('p1', seed)
      for (const { id, place, kind } of GAME_MAP.containers) {
        const allowed = LOOT[place][kind]!.items.map(([item]) => item)
        for (const { type } of state.containers[id]!.items) {
          if (type !== 'canOpener' && type !== 'medkit') expect(allowed, id).toContain(type)
        }
      }
      return Object.values(state.containers).flatMap((c) => c.items.map((item) => item.type))
    }
    expect(contents(1)).not.toEqual(contents(2))
    for (let seed = 1; seed <= 20; seed++) {
      const items = contents(seed)
      const food = items.reduce((sum, type) => sum + Math.max(0, ITEMS[type].food ?? 0), 0)
      expect(food).toBeGreaterThan(NEEDS.hungerPerMinute * MINUTES_PER_DAY * 3)
      expect(items).toContain('canOpener')
    }
  })

  it('registrar toma tiempo, moverse lo interrumpe y tomar todo llena la mochila', () => {
    const { state, player } = newGame()
    const { id, rect } = GAME_MAP.containers.find((c) => c.kind === 'fridge')!
    state.containers[id]!.items = [createItem(state, 'water'), createItem(state, 'apple')]
    standBy(state, rect)
    const search: PlayerCommand = { type: 'interact', targetId: id, action: 'search' }
    send(state, search)
    expect(player.task?.kind).toBe('search')
    expect(player.openContainer).toBeNull()
    const move = (x: number): PlayerCommand => ({ type: 'control', direction: { x, z: 0 }, run: false, crouch: false, attack: false })
    send(state, move(0.2))
    expect(player.task).toBeNull()
    send(state, move(0), search)
    wait(state, 2.2)
    expect(player.openContainer).toBe(id)
    send(state, { type: 'takeAll' })
    wait(state, 1.5)
    expect(player.items.map((item) => item.type)).toEqual(['water', 'apple'])
    expect(state.containers[id]!.items).toEqual([])
    send(state, { type: 'item', itemId: player.items[0]!.id, action: 'move' })
    wait(state, 0.5)
    expect(state.containers[id]!.items).toHaveLength(1)
  })

  it('lo que se deja en el suelo se puede recoger', () => {
    const { state, player } = newGame()
    player.position = { x: 0, z: 5 }
    send(state, { type: 'item', itemId: give(state, 'beans').id, action: 'drop' })
    expect(player.items).toHaveLength(0)
    const target = findInteraction(state, player)!
    expect(target.id).toMatch(/^ground/)
    send(state, { type: 'interact', targetId: target.id, action: 'search' })
    send(state, { type: 'takeAll' })
    wait(state, 1)
    expect(player.items).toHaveLength(1)
    send(state, { type: 'closeContainer' })
    expect(state.containers[target.id]).toBeUndefined()
  })

  it('el espacio es limitado y el exceso de peso frena', () => {
    const { state, player } = newGame()
    while (canCarry(player, 'water')) give(state, 'water')
    expect(player.items.length).toBeGreaterThan(10)
    expect(loadRatio(player)).toBeGreaterThan(1)
    player.position = { x: 0, z: 5 }
    send(state, { type: 'control', direction: { x: 1, z: 0 }, run: true, crouch: false, attack: false })
    wait(state, 1)
    expect(player.velocity.x).toBeLessThan(3.4)
  })
})

describe('necesidades', () => {
  it('comer y beber ayudan; las latas piden abrelatas', () => {
    const { state, player } = newGame()
    player.hunger = player.thirst = 70
    send(state, { type: 'item', itemId: give(state, 'water').id, action: 'use' })
    wait(state, 2)
    expect(player.thirst).toBeLessThan(30)
    expect(player.items[0]!.type).toBe('emptyBottle')

    send(state, { type: 'item', itemId: give(state, 'beans').id, action: 'use' })
    expect(player.task?.kind).toBe('forceCan')
    wait(state, 5.2)
    const forced = 70 - player.hunger
    give(state, 'canOpener')
    player.hunger = 70
    send(state, { type: 'item', itemId: give(state, 'beans').id, action: 'use' })
    expect(player.task?.kind).toBe('eat')
    wait(state, 3)
    expect(70 - player.hunger).toBeGreaterThan(forced * 1.5)
  })

  it('el lavamanos quita la sed y llena las botellas', () => {
    const { state, player } = newGame()
    player.thirst = 80
    give(state, 'emptyBottle')
    const sink = GAME_MAP.fixtures.find((f) => f.kind === 'sink')!
    standBy(state, sink.rect)
    send(state, { type: 'interact', targetId: sink.id, action: 'drink' })
    wait(state, 2.4)
    expect(player.thirst).toBeLessThan(1)
    expect(player.items[0]!.type).toBe('water')
  })

  it('la venda cura y el arma se puede cambiar sin perder su desgaste', () => {
    const { state, player } = newGame()
    player.health = 40
    send(state, { type: 'item', itemId: give(state, 'bandage').id, action: 'use' })
    wait(state, 3.4)
    expect(player.health).toBeGreaterThanOrEqual(70)
    player.weapon.uses = 12
    send(state, { type: 'item', itemId: give(state, 'bat').id, action: 'use' })
    wait(state, 1)
    expect(player.weapon.id).toBe('bat')
    expect(player.items).toMatchObject([{ type: 'crowbar', uses: 12 }])
  })

  it('sin beber se muere en un par de días, no antes de uno', () => {
    const { state, player } = newGame()
    player.items = []
    while (player.health > 0 && state.tick < 200_000) stepSimulation(state, [])
    expect(player.deathCause).toBe('thirst')
    const days = (player.diedAtMinute! - 480) / MINUTES_PER_DAY
    expect(days).toBeGreaterThan(1)
    expect(days).toBeLessThan(2.2)
    expect(needLevel(player.hunger)).toBeGreaterThan(0)
  })
})

describe('dormir y reloj', () => {
  const inBed = () => {
    const { state, player } = newGame()
    const bed = GAME_MAP.fixtures.find((f) => f.kind === 'bed')!
    standBy(state, bed.rect)
    player.fatigue = 80
    const sleep: PlayerCommand = { type: 'interact', targetId: bed.id, action: 'sleep' }
    return { state, player, sleep }
  }

  it('dormir descansa y adelanta el reloj', () => {
    const { state, player, sleep } = inBed()
    const before = state.clock
    send(state, sleep)
    expect(player.asleep).toBe(true)
    wait(state, 25)
    expect(player.asleep).toBe(false)
    expect(player.fatigue).toBeLessThan(2)
    expect((state.clock - before) / 60).toBeGreaterThan(6)
  })

  it('no se duerme sin sueño, y un ataque despierta', () => {
    const rested = inBed()
    rested.player.fatigue = 5
    send(rested.state, rested.sleep)
    expect(rested.player.asleep).toBe(false)

    const { state, player, sleep } = inBed()
    send(state, sleep)
    const zombie = addZombie(state, { x: player.position.x, z: player.position.z + 0.8 })
    zombie.facing = Math.PI
    wait(state, 2)
    expect(player.asleep).toBe(false)
  })

  it('el tiempo solo corre si ambos duermen', () => {
    const { state, player, sleep } = inBed()
    state.players.p2 = createPlayer('p2', 'bruno')
    send(state, sleep)
    const before = state.clock
    wait(state, 5)
    expect(player.asleep).toBe(true)
    expect(state.clock - before).toBeLessThan(4)
  })

  it('un día dura 40 minutos reales y la noche es oscura', () => {
    const { state } = newGame()
    const before = state.clock
    wait(state, 60)
    expect(state.clock - before).toBeCloseTo(36)
    expect(readClock(MINUTES_PER_DAY + 125)).toEqual({ day: 2, hour: 2, minute: 5 })
    expect(darkness(12 * 60)).toBe(0)
    expect(darkness(23 * 60)).toBe(1)
    expect(darkness(20 * 60)).toBeCloseTo(0.5)
  })
})
