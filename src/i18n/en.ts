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
  installHint: 'To play full screen: open the Share menu in Safari and choose “Add to Home Screen”.',
  update: 'New version available. Update',
  rotate: 'Rotate your phone',
  moveHintTouch: 'Move the circle: gently to walk, all the way to jog',
  moveHintKeys: 'Use W A S D or the arrow keys to move',
  loadError: 'The game could not start. Close other apps and open it again.',
}
