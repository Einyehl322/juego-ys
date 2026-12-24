const FILE_NAME = 'puerto-ceniza.json'

/** En el iPhone abre «Compartir»; en la computadora, descarga el archivo. */
export async function exportSave(text: string): Promise<void> {
  const file = new File([text], FILE_NAME, { type: 'application/json' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (error) {
      // Cerrar la hoja de compartir no es un fallo; con cualquier otro, se descarga.
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = FILE_NAME
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
