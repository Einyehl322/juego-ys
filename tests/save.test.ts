import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../src/save/saveFile'
import { createNewGame } from '../src/sim/newGame'
import { stepSimulation } from '../src/sim/simulation'
import { nextTip } from '../src/ui/tips'

const played = () => {
  const state = createNewGame('local', 5, 'nubi', 'menta')
  for (let i = 0; i < 400; i++) stepSimulation(state, [])
  return state
}

describe('guardado', () => {
  it('se retoma igual: posición, objetos, muebles, zombies y reloj', () => {
    const state = played()
    state.doors['house-a-door-1']!.open = true
    const loaded = deserialize(serialize(state))!
    expect({ ...loaded, events: [] }).toEqual({ ...state, events: [] })
    for (let i = 0; i < 100; i++) stepSimulation(loaded, [])
    expect(loaded.tick).toBe(500)
  })

  it('no deja acciones a medias ni partes de un mapa viejo', () => {
    const state = played()
    const player = state.players.local!
    player.task = { kind: 'eat', target: 'x', elapsed: 1, total: 2, queue: [] }
    player.attackHeld = true
    const raw = JSON.parse(serialize(state))
    delete raw.state.doors['house-a-door-1']
    raw.state.containers['mueble-que-ya-no-existe'] = { items: [], searched: true }
    raw.state.players.local.items.push({ id: 'i999', type: 'objeto-raro', uses: 1 })
    const loaded = deserialize(JSON.stringify(raw))!
    expect(loaded.players.local).toMatchObject({ task: null, attackHeld: false })
    expect(loaded.players.local!.items.map((item) => item.type)).not.toContain('objeto-raro')
    expect(loaded.doors['house-a-door-1']).toBeDefined()
    expect(loaded.containers['mueble-que-ya-no-existe']).toBeUndefined()
  })

  it('rechaza archivos que no son una partida o de una versión futura', () => {
    const good = JSON.parse(serialize(played()))
    const bad = ['', 'hola', '{}', '[]', 'null', JSON.stringify({ ...good, version: 99 }), JSON.stringify({ ...good, state: {} }),
      JSON.stringify({ ...good, state: { ...good.state, players: { local: { character: 'nubi' } } } })]
    for (const text of bad) expect(deserialize(text), text.slice(0, 40)).toBeUndefined()
  })
})

it('los consejos salen según la situación y una sola vez', () => {
  const state = createNewGame('local', 5)
  state.zombies = {}
  const player = state.players.local!
  const situation = { state, player, target: undefined, touch: true }
  expect(nextTip(situation, [])?.id).toBe('move')
  expect(nextTip(situation, ['move'])).toBeUndefined()
  player.hunger = 50
  expect(nextTip(situation, ['move'])?.id).toBe('eat')
  expect(nextTip(situation, ['move', 'eat'])).toBeUndefined()
})
