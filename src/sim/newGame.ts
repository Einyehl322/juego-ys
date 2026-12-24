import { STARTING_ITEMS } from '../data/player'
import { createItem, stockContainers } from './inventory'
import { createGameState, createPlayer, type GameState, type PlayerId } from './state'
import { populate } from './zombies'

/** Partida nueva: barrio con zombies, muebles llenos y Rosa con lo puesto. */
export function createNewGame(playerId: PlayerId, seed: number): GameState {
  const player = createPlayer(playerId, 'rosa')
  const state = createGameState([player], seed)
  player.items = STARTING_ITEMS.map((type) => createItem(state, type))
  stockContainers(state)
  populate(state)
  return state
}
