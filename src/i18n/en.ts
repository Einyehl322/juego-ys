import type { TextKey } from './es'

/** Si falta un texto, el proyecto no compila. */
export const en: Record<TextKey, string> = {
  title: 'Puerto Ceniza',
  tagline: 'How many days can you last together?',
  play: 'Play',
  resume: 'Continue',
  pause: 'Pause',
  language: 'Language: English',
  soundOn: 'Sound: on',
  soundOff: 'Sound: off',
  fpsOn: 'Show FPS: on',
  fpsOff: 'Show FPS: off',
  install: 'Download to iPhone',
  installTitle: 'Download to iPhone',
  installStep1: 'Open this page in Safari and tap Share. If you can’t see it, tap the three dots (···) first.',
  installStep2: 'Scroll down and choose “Add to Home Screen”.',
  installStep3: 'Tap “Add”. The Rosa icon will appear.',
  installStep4: 'Open the icon once while online and wait for the “Downloaded” message.',
  close: 'Got it',
  downloaded: '✓ Downloaded: works offline',
  update: 'New version available. Update',
  rotate: 'Rotate your phone',
  moveHintTouch: 'Move the circle: gently to walk, all the way to jog',
  moveHintKeys: 'Use W A S D or the arrow keys to move',
  loadError: 'The game could not start. Close other apps and open it again.',
}
