export interface Audio {
  context: AudioContext
  /** Todo pasa por aquí: es lo que apaga el botón de sonido. */
  output: GainNode
  /** Dos segundos de ruido blanco para golpes, pasos y viento. */
  noise: AudioBuffer
}

let audio: Audio | undefined
let enabled = false

/** Debe llamarse desde un toque: iOS no permite sonido antes de eso. */
export function setSound(on: boolean): void {
  enabled = on
  if (on && !audio) audio = create()
  if (!audio) return
  audio.output.gain.setTargetAtTime(on ? 1 : 0, audio.context.currentTime, 0.2)
  if (on) void audio.context.resume()
}

/** Al volver a la app, iOS deja el audio detenido. */
export function resumeSound(): void {
  if (enabled && !document.hidden) void audio?.context.resume()
}

export function suspendSound(): void {
  void audio?.context.suspend()
}

/** El audio, si está encendido y listo para sonar. */
export function activeAudio(): Audio | undefined {
  return enabled && audio?.context.state === 'running' ? audio : undefined
}

function create(): Audio {
  const context = new AudioContext()
  // Evita que varios golpes a la vez saturen el altavoz.
  const limiter = context.createDynamicsCompressor()
  limiter.connect(context.destination)
  const output = context.createGain()
  output.gain.value = 0
  output.connect(limiter)

  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const created = { context, output, noise }
  startAmbience(created)
  return created
}

/** Mar y viento lejanos. */
function startAmbience({ context, output, noise }: Audio): void {
  const source = context.createBufferSource()
  source.buffer = noise
  source.loop = true
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 380
  const volume = context.createGain()
  volume.gain.value = 0.1

  // Sube y baja despacio, como olas.
  const wave = context.createOscillator()
  wave.frequency.value = 0.11
  const waveDepth = context.createGain()
  waveDepth.gain.value = 190
  wave.connect(waveDepth).connect(filter.frequency)

  source.connect(filter).connect(volume).connect(output)
  source.start()
  wave.start()
}
