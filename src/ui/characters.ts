import { NUBI_SKINS, type NubiSkin } from '../data/nubi'
import { t } from '../i18n'
import type { TextKey } from '../i18n/es'
import { portraitOf } from '../render/portraits'
import { settings, updateSettings, type Settings } from '../settings'
import { element } from './dom'

/** Pantalla para elegir personaje y skin. La elección queda guardada. */
export function setupCharacters(onChange: () => void): { open(onDone?: () => void): void } {
  const dialog = element('characters') as HTMLDialogElement
  const list = element('character-list')
  let done: (() => void) | undefined

  const choose = (choice: Pick<Settings, 'character'> & Partial<Pick<Settings, 'skin'>>) => {
    updateSettings(choice)
    onChange()
    mark()
  }
  const mark = () => {
    for (const card of list.querySelectorAll<HTMLElement>('button')) {
      const { skin } = card.dataset
      const chosen = skin ? settings.character === 'nubi' && settings.skin === skin : settings.character === 'rosa'
      card.ariaPressed = String(chosen)
    }
  }
  const draw = () => {
    list.replaceChildren(
      ...NUBI_SKINS.map((skin) => card(`skin_${skin}`, portrait('nubi', skin), () => choose({ character: 'nubi', skin }), skin)),
      card('rosa', portrait('rosa', settings.skin), () => choose({ character: 'rosa' })),
    )
    mark()
  }

  element('characters-done').addEventListener('click', () => {
    // Sin tocar nada, vale la que aparece marcada.
    if (!settings.character) choose({ character: 'nubi', skin: settings.skin })
    const next = done
    dialog.close()
    next?.()
  })
  dialog.addEventListener('close', () => {
    list.replaceChildren()
    done = undefined
  })

  return {
    open(onDone) {
      done = onDone
      draw()
      dialog.showModal()
      if (!settings.character) list.querySelector<HTMLElement>(`[data-skin='${settings.skin}']`)!.ariaPressed = 'true'
    },
  }
}

function card(label: TextKey, picture: HTMLElement, onClick: () => void, skin?: NubiSkin): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  if (skin) button.dataset.skin = skin
  const name = document.createElement('span')
  name.textContent = t(label)
  button.append(picture, name)
  button.addEventListener('click', onClick)
  return button
}

/** Pinta en el elemento la cara del personaje elegido. */
export function showPortrait(target: HTMLElement): void {
  paint(target, settings.character ?? 'nubi', settings.skin)
}

function portrait(character: 'rosa' | 'nubi', skin: NubiSkin): HTMLElement {
  const target = document.createElement('i')
  paint(target, character, skin)
  return target
}

function paint(target: HTMLElement, character: 'rosa' | 'nubi', skin: NubiSkin): void {
  target.style.backgroundImage = `url("${portraitOf(character, skin)}")`
}
