import type { ItemCategory } from '../data/items'

/** Trazos de 24×24, mismos que los botones. Todo dibujado para este juego. */
const PATHS: Record<ItemCategory, string> = {
  food: 'M6 7v11c0 1.5 12 1.5 12 0V7M6 7c0 2 12 2 12 0s-12-2-12 0M6 12c0 1.5 12 1.5 12 0',
  drink: 'M10 3h4v3l2 3v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9l2-3zM8 13h8',
  health: 'M4 8h16v11H4zM9 8V5h6v3M12 11v5M9.5 13.5h5',
  weapon: 'M5 19 16.5 7.5c1.6-1.6.8-3.2-.9-3.7M16.5 7.5c1.1-1.1 2.6-.6 3.5.9',
  bag: 'M6 20V10a6 6 0 0 1 12 0v10zM9.5 5V3h5v2M9 13h6v4H9z',
  other: 'M12 4 4.5 8v8L12 20l7.5-4V8zM4.5 8 12 12l7.5-4M12 12v8',
}

export function categoryIcon(category: ItemCategory): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.classList.add('line')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', PATHS[category])
  svg.append(path)
  return svg
}
