import { tone } from './effects'
import type { Audio } from './engine'

/** Notas sueltas y lentas para los momentos tranquilos. */
const CALM_NOTES = [220, 261.6, 329.6, 293.7, 196, 246.9]

/** Música propia: casi silencio en calma, latido y tensión en peligro. */
export class Music {
  private readonly audio: Audio
  private readonly drone: GainNode
  private readonly droneFilter: BiquadFilterNode
  private readonly strings: GainNode
  private readonly bus: GainNode
  private nextBeat = 0
  private nextNote = 0
  private danger = 0

  constructor(audio: Audio) {
    this.audio = audio
    const { context, output } = audio
    this.bus = context.createGain()
    this.bus.gain.value = 0.5
    this.bus.connect(output)

    this.droneFilter = context.createBiquadFilter()
    this.droneFilter.type = 'lowpass'
    this.droneFilter.frequency.value = 200
    this.drone = context.createGain()
    this.drone.gain.value = 0
    this.droneFilter.connect(this.drone).connect(this.bus)
    for (const [frequency, wave] of [[73.4, 'sawtooth'], [73.9, 'sawtooth'], [110, 'triangle']] as const) {
      this.hum(frequency, wave, this.droneFilter)
    }

    // Dos notas muy juntas que rozan: incomodan sin ser fuertes.
    this.strings = context.createGain()
    this.strings.gain.value = 0
    this.strings.connect(this.bus)
    this.hum(440, 'triangle', this.strings)
    this.hum(466.2, 'triangle', this.strings)
  }

  update(danger: number, playing: boolean, deltaSeconds: number): void {
    // Sube rápido y se calma despacio.
    const rate = danger > this.danger ? 2.5 : 0.35
    this.danger += (danger - this.danger) * (1 - Math.exp(-rate * deltaSeconds))
    const level = playing ? this.danger : 0
    const now = this.audio.context.currentTime
    this.drone.gain.setTargetAtTime(level * 0.3, now, 0.3)
    this.droneFilter.frequency.setTargetAtTime(160 + level * 620, now, 0.3)
    this.strings.gain.setTargetAtTime(Math.max(0, level - 0.55) * 0.09, now, 0.4)
    if (!playing) return

    if (level > 0.12 && now >= this.nextBeat) {
      this.nextBeat = now + 1.05 - level * 0.6
      tone(this.audio, this.bus, { wave: 'sine', from: 105, to: 42, volume: 0.25 + level * 0.6, seconds: 0.28 })
    }
    if (level < 0.12 && now >= this.nextNote) {
      this.nextNote = now + 5 + Math.random() * 7
      const note = CALM_NOTES[Math.floor(Math.random() * CALM_NOTES.length)]!
      tone(this.audio, this.bus, { wave: 'triangle', from: note, to: note * 0.995, volume: 0.09, seconds: 4.5, attack: 0.5 })
    }
  }

  private hum(frequency: number, wave: OscillatorType, out: AudioNode): void {
    const oscillator = this.audio.context.createOscillator()
    oscillator.type = wave
    oscillator.frequency.value = frequency
    oscillator.connect(out)
    oscillator.start()
  }
}
