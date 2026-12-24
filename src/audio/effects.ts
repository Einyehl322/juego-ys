import type { Audio } from './engine'

interface Burst {
  filter: BiquadFilterType
  frequency: number
  volume: number
  seconds: number
  delay?: number
}

/** Ruido corto y filtrado: pasos, golpes, astillas. */
export function burst({ context, noise }: Audio, out: AudioNode, sound: Burst): void {
  const start = context.currentTime + (sound.delay ?? 0)
  const source = context.createBufferSource()
  source.buffer = noise
  const filter = context.createBiquadFilter()
  filter.type = sound.filter
  filter.frequency.value = sound.frequency
  const volume = context.createGain()
  volume.gain.setValueAtTime(sound.volume, start)
  volume.gain.exponentialRampToValueAtTime(0.0001, start + sound.seconds)
  source.connect(filter).connect(volume).connect(out)
  // Empieza en un punto distinto cada vez para que no suene repetido.
  source.start(start, Math.random() * 1.5, sound.seconds)
}

interface Tone {
  wave: OscillatorType
  from: number
  to: number
  volume: number
  seconds: number
  attack?: number
}

/** Nota que se desliza de un tono a otro. */
export function tone({ context }: Audio, out: AudioNode, sound: Tone): void {
  const start = context.currentTime
  const oscillator = context.createOscillator()
  oscillator.type = sound.wave
  oscillator.frequency.setValueAtTime(sound.from, start)
  oscillator.frequency.exponentialRampToValueAtTime(sound.to, start + sound.seconds)
  const volume = context.createGain()
  volume.gain.setValueAtTime(0.0001, start)
  volume.gain.exponentialRampToValueAtTime(sound.volume, start + (sound.attack ?? 0.005))
  volume.gain.exponentialRampToValueAtTime(0.0001, start + sound.seconds)
  oscillator.connect(volume).connect(out)
  oscillator.start(start)
  oscillator.stop(start + sound.seconds)
}

/** Quejido ronco. intensity 0: lejano y triste; 1: te vio. */
export function groan({ context, noise }: Audio, out: AudioNode, intensity: number): void {
  const start = context.currentTime
  const seconds = 0.9 + Math.random() * 0.9 - intensity * 0.3
  const pitch = 68 + Math.random() * 34 + intensity * 38
  const voice = context.createOscillator()
  voice.type = 'sawtooth'
  voice.frequency.setValueAtTime(pitch * 0.85, start)
  voice.frequency.linearRampToValueAtTime(pitch * (1.1 + intensity * 0.35), start + seconds * 0.35)
  voice.frequency.linearRampToValueAtTime(pitch * 0.7, start + seconds)
  // Temblor de garganta
  const rasp = context.createOscillator()
  rasp.frequency.value = 21 + Math.random() * 9
  const raspDepth = context.createGain()
  raspDepth.gain.value = pitch * 0.13
  rasp.connect(raspDepth).connect(voice.frequency)

  const breath = context.createBufferSource()
  breath.buffer = noise
  const breathVolume = context.createGain()
  breathVolume.gain.value = 0.35
  const mouth = context.createBiquadFilter()
  mouth.type = 'bandpass'
  mouth.Q.value = 2.2
  mouth.frequency.setValueAtTime(330, start)
  mouth.frequency.linearRampToValueAtTime(620 + intensity * 350, start + seconds * 0.4)
  mouth.frequency.linearRampToValueAtTime(280, start + seconds)
  const volume = context.createGain()
  volume.gain.setValueAtTime(0.0001, start)
  volume.gain.linearRampToValueAtTime(0.75, start + 0.12)
  volume.gain.setValueAtTime(0.75, start + seconds * 0.55)
  volume.gain.linearRampToValueAtTime(0.0001, start + seconds)

  voice.connect(mouth)
  breath.connect(breathVolume).connect(mouth)
  mouth.connect(volume).connect(out)
  for (const source of [voice, rasp]) {
    source.start(start)
    source.stop(start + seconds)
  }
  breath.start(start, Math.random() * 0.2, seconds)
}
