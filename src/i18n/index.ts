import { settings, updateSettings } from '../settings'
import { en } from './en'
import { es, type TextKey } from './es'

const texts = { es, en }

export function t(key: TextKey): string {
  return texts[settings.language][key]
}

/** Rellena todo elemento con data-text="clave" en el idioma actual. */
export function applyLanguage(): void {
  document.documentElement.lang = settings.language
  for (const element of document.querySelectorAll<HTMLElement>('[data-text]')) {
    element.textContent = t(element.dataset.text as TextKey)
  }
  for (const element of document.querySelectorAll<HTMLElement>('[data-label]')) {
    element.ariaLabel = t(element.dataset.label as TextKey)
  }
}

export function toggleLanguage(): void {
  updateSettings({ language: settings.language === 'es' ? 'en' : 'es' })
  applyLanguage()
}
