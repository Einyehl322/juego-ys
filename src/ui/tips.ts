import { t } from '../i18n'
import type { TextKey } from '../i18n/es'
import { settings, updateSettings } from '../settings'
import { darkness } from '../sim/clock'
import type { Interaction } from '../sim/interaction'
import { needLevel } from '../sim/needs'
import type { GameState, PlayerState } from '../sim/state'
import { playerSees } from '../sim/vision'
import { element } from './dom'

export interface Situation {
  state: Readonly<GameState>
  player: Readonly<PlayerState>
  target: Interaction | undefined
  touch: boolean
}

interface Tip {
  id: string
  text: TextKey
  when(situation: Situation): boolean
}

const zombies = ({ state }: Situation) => Object.values(state.zombies).filter((zombie) => zombie.mode !== 'dead')
const distance = (player: Readonly<PlayerState>, at: { x: number; z: number }) =>
  Math.hypot(at.x - player.position.x, at.z - player.position.z)

/** En orden de urgencia: si varios aplican, sale el primero. */
export const TIPS: Tip[] = [
  { id: 'move', text: 'moveHintTouch', when: ({ touch }) => touch },
  { id: 'keys', text: 'moveHintKeys', when: ({ touch }) => !touch },
  {
    id: 'fight',
    text: 'tipFight',
    when: (s) => zombies(s).some((zombie) => zombie.prey === s.player.id && distance(s.player, zombie.position) < 5),
  },
  {
    id: 'hide',
    text: 'tipHide',
    when: (s) => zombies(s).some((zombie) => !zombie.prey && playerSees(s.state, s.player, zombie.position)),
  },
  {
    id: 'heal',
    text: 'tipHeal',
    when: ({ player }) => player.health < 65 && player.items.some(({ type }) => type === 'bandage' || type === 'medkit'),
  },
  { id: 'breath', text: 'tipBreath', when: ({ player }) => player.energy < 45 },
  { id: 'noise', text: 'tipNoise', when: ({ player }) => player.running && Math.hypot(player.velocity.x, player.velocity.z) > 4 },
  { id: 'door', text: 'tipDoor', when: ({ target }) => target?.type === 'door' },
  { id: 'search', text: 'tipSearch', when: ({ target }) => target?.type === 'container' },
  { id: 'sink', text: 'tipSink', when: ({ target }) => target?.type === 'sink' },
  { id: 'eat', text: 'tipEat', when: ({ player }) => needLevel(player.hunger) > 0 || needLevel(player.thirst) > 0 },
  { id: 'sleep', text: 'tipSleep', when: ({ player }) => needLevel(player.fatigue) > 0 },
  { id: 'night', text: 'tipNight', when: ({ state }) => darkness(state.clock) > 0.3 },
]

export function nextTip(situation: Situation, seen: readonly string[]): Tip | undefined {
  return TIPS.find((tip) => !seen.includes(tip.id) && tip.when(situation))
}

const SHOW_SECONDS = 6.5
const REST_SECONDS = 2

/** Consejos del primer día: uno a la vez y una sola vez cada uno. */
export function createTips(): { update(situation: Omit<Situation, 'touch'>, deltaSeconds: number): void } {
  const box = element('tip')
  const touch = window.matchMedia('(pointer: coarse)').matches
  let timer = 1

  return {
    update(situation, deltaSeconds) {
      if (!settings.tips) {
        box.classList.remove('shown')
        return
      }
      timer -= deltaSeconds
      if (timer > 0) return
      if (box.classList.contains('shown')) {
        box.classList.remove('shown')
        timer = REST_SECONDS
        return
      }
      const tip = nextTip({ ...situation, touch }, settings.tipsSeen)
      // Sin consejo que dar, vuelve a mirar en medio segundo.
      timer = tip ? SHOW_SECONDS : 0.5
      if (!tip) return
      box.textContent = t(tip.text)
      box.classList.add('shown')
      updateSettings({ tipsSeen: [...settings.tipsSeen, tip.id] })
    },
  }
}
