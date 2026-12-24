import { NUBI_SKINS, type NubiSkin } from '../data/nubi'
import { t } from '../i18n'
import type { TextKey } from '../i18n/es'
import { poseRect, sheetUrl } from '../render/nubiSheet'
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
      ...NUBI_SKINS.map((skin) => card(`skin_${skin}`, nubiPortrait(skin), () => choose({ character: 'nubi', skin }), skin)),
      card('rosa', rosaPortrait(), () => choose({ character: 'rosa' })),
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
  // Al cerrar se sueltan las imágenes grandes para liberar memoria.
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

function card(label: TextKey, portrait: HTMLElement, onClick: () => void, skin?: NubiSkin): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  if (skin) button.dataset.skin = skin
  const name = document.createElement('span')
  name.textContent = t(label)
  button.append(portrait, name)
  button.addEventListener('click', onClick)
  return button
}

/** Recorta la pose normal de la hoja, sin modificarla. */
function nubiPortrait(skin: NubiSkin): HTMLElement {
  const { x, y, w, h } = poseRect('01-normal')
  const portrait = document.createElement('i')
  portrait.style.backgroundImage = `url("${sheetUrl(skin)}")`
  portrait.style.backgroundSize = `${100 / w}% ${100 / h}%`
  portrait.style.backgroundPosition = `${(x / (1 - w)) * 100}% ${(y / (1 - h)) * 100}%`
  return portrait
}

function rosaPortrait(): HTMLElement {
  const portrait = document.createElement('i')
  portrait.className = 'photo'
  portrait.style.backgroundImage = `url("${import.meta.env.BASE_URL}icon.svg")`
  return portrait
}
