const VOLUME = 0.12

let context: AudioContext | undefined
let output: GainNode | undefined
let enabled = false

/** Debe llamarse desde un toque: iOS no permite sonido antes de eso. */
export function setAmbience(on: boolean): void {
  enabled = on
  if (on && !context) start()
  if (!context || !output) return
  output.gain.setTargetAtTime(on ? VOLUME : 0, context.currentTime, 0.4)
  if (on) void context.resume()
}

/** Al volver a la app, iOS deja el audio detenido. */
export function resumeAmbience(): void {
  if (enabled) void context?.resume()
}

export function suspendAmbience(): void {
  void context?.suspend()
}

/** Mar y viento lejanos, generados con ruido filtrado. */
function start(): void {
  context = new AudioContext()
  output = context.createGain()
  output.gain.value = 0
  output.connect(context.destination)

  const seconds = 4
  const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1

  const noise = context.createBufferSource()
  noise.buffer = buffer
  noise.loop = true
  const filter = context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 380

  // Sube y baja despacio, como olas.
  const wave = context.createOscillator()
  wave.frequency.value = 0.11
  const waveDepth = context.createGain()
  waveDepth.gain.value = 190
  wave.connect(waveDepth).connect(filter.frequency)

  noise.connect(filter).connect(output)
  noise.start()
  wave.start()
}
