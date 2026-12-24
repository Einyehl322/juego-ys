import type { NubiSkin } from '../data/nubi'
import type { CharacterId } from '../sim/state'
import type { CharacterModel } from './CharacterModel'
import { createNubiModel } from './nubiModel'
import { createRosaModel } from './rosaModel'

export function createModel(character: CharacterId, skin: NubiSkin): CharacterModel {
  // Bruno tendrá su modelo en la fase 4, cuando se pueda elegir.
  return character === 'nubi' ? createNubiModel(skin) : createRosaModel()
}
