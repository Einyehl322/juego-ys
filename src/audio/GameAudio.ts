import { screenRight } from '../render/view'
import { EventReader } from '../sim/EventReader'
import type { GameEvent } from '../sim/events'
import type { GameState, PlayerId, Vec2 } from '../sim/state'
import { sightBlocked } from '../sim/vision'
import { dangerFor } from './danger'
import { burst, groan, tone } from './effects'
import { activeAudio, type Audio } from './engine'
import { Music } from './Music'
import { surfaceAt } from './surface'

const HEARING = 24
/** Una puerta o pared entre medio deja el sonido apagado. */
const WALL_HEIGHT = 2
const MAX_PER_FRAME = 10

/** Convierte lo que pasa en la partida en sonido con dirección. */
export class GameAudio {
  private readonly events = new EventReader()
  private music: Music | undefined

  update(state: Readonly<GameState>, playerId: PlayerId, playing: boolean, deltaSeconds: number): void {
    const events = this.events.read(state)
    const audio = activeAudio()
    const player = state.players[playerId]
    if (!audio || !player) return
    this.music ??= new Music(audio)
    this.music.update(dangerFor(state, player), playing, deltaSeconds)

    const audible = events.filter((event) => distance(event, player.position) < HEARING).slice(-MAX_PER_FRAME)
    for (const event of audible) {
      const own = event.source === playerId && event.type !== 'hit' && event.type !== 'kill'
      const out = own ? this.direct(audio) : this.placed(audio, state, event, player.position)
      play(audio, out, event, state)
    }
  }

  private direct({ context, output }: Audio): AudioNode {
    const volume = context.createGain()
    volume.connect(output)
    return release(volume)
  }

  /** Coloca el sonido a la izquierda o derecha de la pantalla, más o menos lejos. */
  private placed({ context, output }: Audio, state: Readonly<GameState>, at: Vec2, listener: Vec2): AudioNode {
    const muffled = sightBlocked(state, at, listener, WALL_HEIGHT)
    const away = distance(at, listener)
    const volume = context.createGain()
    volume.gain.value = ((1 - away / HEARING) / (1 + away / 5)) * (muffled ? 0.6 : 1)
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = muffled ? 650 : 14000 - away * 400
    const pan = context.createStereoPanner()
    pan.pan.value = Math.max(-0.95, Math.min(0.95, screenRight(at.x - listener.x, at.z - listener.z) / 6))
    volume.connect(filter).connect(pan).connect(output)
    release(pan)
    return volume
  }
}

/** Se desconecta solo cuando el sonido ya terminó. */
function release(node: AudioNode): AudioNode {
  setTimeout(() => node.disconnect(), 3000)
  return node
}

const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z)

function play(audio: Audio, out: AudioNode, event: GameEvent, state: Readonly<GameState>): void {
  switch (event.type) {
    case 'step':
      return playStep(audio, out, event)
    case 'groan':
      return groan(audio, out, state.zombies[event.source]?.prey ? 0.6 : 0)
    case 'alert':
      return groan(audio, out, 1)
    case 'swing':
      return burst(audio, out, { filter: 'bandpass', frequency: 900, volume: 0.22, seconds: 0.16 })
    case 'shove':
      return burst(audio, out, { filter: 'lowpass', frequency: 420, volume: 0.8, seconds: 0.12 })
    case 'hit':
      tone(audio, out, { wave: 'sine', from: 170, to: 55, volume: 0.9, seconds: 0.14 })
      return burst(audio, out, { filter: 'lowpass', frequency: 1300, volume: 0.7, seconds: 0.11 })
    case 'kill':
      return burst(audio, out, { filter: 'lowpass', frequency: 260, volume: 1, seconds: 0.3, delay: 0.2 })
    case 'hurt':
      tone(audio, out, { wave: 'triangle', from: 420, to: 190, volume: 0.35, seconds: 0.22 })
      return burst(audio, out, { filter: 'lowpass', frequency: 700, volume: 0.8, seconds: 0.14 })
    case 'death':
      return tone(audio, out, { wave: 'triangle', from: 196, to: 65, volume: 0.6, seconds: 2.4 })
    case 'bang':
      tone(audio, out, { wave: 'sine', from: 120, to: 60, volume: 1, seconds: 0.2 })
      return burst(audio, out, { filter: 'lowpass', frequency: 480, volume: 1, seconds: 0.16 })
    case 'doorBreak':
      tone(audio, out, { wave: 'sine', from: 95, to: 35, volume: 1, seconds: 0.4 })
      for (let i = 0; i < 4; i++) {
        burst(audio, out, { filter: 'bandpass', frequency: 700 + i * 450, volume: 0.9, seconds: 0.18, delay: i * 0.06 })
      }
      return
    case 'doorOpen':
      tone(audio, out, { wave: 'sawtooth', from: 210, to: 330, volume: 0.04, seconds: 0.35, attack: 0.1 })
      return burst(audio, out, { filter: 'bandpass', frequency: 1500, volume: 0.3, seconds: 0.05 })
    case 'doorClose':
      tone(audio, out, { wave: 'sine', from: 130, to: 70, volume: 0.4, seconds: 0.12 })
      return burst(audio, out, { filter: 'lowpass', frequency: 900, volume: 0.45, seconds: 0.08 })
    case 'jump':
      return tone(audio, out, { wave: 'sine', from: 210, to: 430, volume: 0.13, seconds: 0.16 })
    case 'item':
      return burst(audio, out, { filter: 'bandpass', frequency: 1800, volume: 0.16, seconds: 0.07 })
    case 'full':
      return tone(audio, out, { wave: 'triangle', from: 200, to: 150, volume: 0.2, seconds: 0.16 })
    case 'eat':
      for (let i = 0; i < 3; i++) {
        burst(audio, out, { filter: 'bandpass', frequency: 1300, volume: 0.22, seconds: 0.06, delay: i * 0.17 })
      }
      return
    case 'drink':
      for (let i = 0; i < 3; i++) {
        burst(audio, out, { filter: 'lowpass', frequency: 520, volume: 0.4, seconds: 0.08, delay: i * 0.2 })
      }
      return
    case 'heal':
      return burst(audio, out, { filter: 'highpass', frequency: 1900, volume: 0.16, seconds: 0.3 })
    case 'forceCan':
      tone(audio, out, { wave: 'square', from: 620, to: 380, volume: 0.1, seconds: 0.12 })
      return burst(audio, out, { filter: 'bandpass', frequency: 1700, volume: 0.6, seconds: 0.12 })
    case 'weaponBreak':
      tone(audio, out, { wave: 'square', from: 1300, to: 700, volume: 0.12, seconds: 0.25 })
      return burst(audio, out, { filter: 'highpass', frequency: 2200, volume: 0.4, seconds: 0.12 })
  }
}

function playStep(audio: Audio, out: AudioNode, event: GameEvent): void {
  // Más fuerte cuanto más ruido hace el paso.
  const volume = Math.min(0.5, 0.05 + event.radius * 0.035)
  switch (surfaceAt(event)) {
    case 'wood':
      tone(audio, out, { wave: 'sine', from: 150, to: 85, volume: volume * 0.9, seconds: 0.09 })
      return burst(audio, out, { filter: 'lowpass', frequency: 600, volume, seconds: 0.07 })
    case 'tile':
      return burst(audio, out, { filter: 'bandpass', frequency: 2100, volume: volume * 1.2, seconds: 0.045 })
    case 'concrete':
      return burst(audio, out, { filter: 'lowpass', frequency: 1100, volume, seconds: 0.06 })
    case 'grass':
      return burst(audio, out, { filter: 'highpass', frequency: 2600, volume: volume * 0.45, seconds: 0.12 })
  }
}
