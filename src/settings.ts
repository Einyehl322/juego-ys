import { NUBI_SKINS, type NubiSkin } from './data/nubi'

export interface Settings {
  language: 'es' | 'en'
  sound: boolean
  showFps: boolean
  /** Sin elegir todavía: se pregunta antes de la primera partida. */
  character: 'rosa' | 'nubi' | undefined
  /** Id de la skin de Nubi, no su nombre visible. */
  skin: NubiSkin
  tips: boolean
  /** Consejos que ya se mostraron. */
  tipsSeen: string[]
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
    character: saved.character === 'rosa' || saved.character === 'nubi' ? saved.character : undefined,
    skin: NUBI_SKINS.find((skin) => skin === saved.skin) ?? 'original',
    tips: saved.tips !== false,
    tipsSeen: Array.isArray(saved.tipsSeen) ? saved.tipsSeen : [],
  }
}
