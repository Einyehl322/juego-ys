/** Busca un elemento de index.html y avisa si falta. */
export function element(id: string): HTMLElement {
  const found = document.getElementById(id)
  if (!found) throw new Error(`Falta #${id} en index.html`)
  return found
}
