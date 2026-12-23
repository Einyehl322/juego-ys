export interface Settings {
  language: 'es' | 'en'
  sound: boolean
  showFps: boolean
}

const STORAGE_KEY = 'puerto-ceniza.settings'

export const settings: Settings = load()

export function updateSettings(change: Partial<Settings>): void {
  Object.assign(settings, change)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // En navegación privada puede fallar: los ajustes duran hasta cerrar.
  }
}

function load(): Settings {
  let saved: Partial<Settings> = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {}
  } catch {
    // Ajustes ilegibles: se usan los iniciales.
  }
  return {
    language: saved.language === 'en' ? 'en' : 'es',
    sound: saved.sound !== false,
    showFps: saved.showFps === true,
  }
}
