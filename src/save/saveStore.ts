const DATABASE = 'puerto-ceniza'
const STORE = 'saves'
const SLOT = 'current'

/** Una sola partida guardada en este teléfono. */
export async function readSave(): Promise<string | undefined> {
  const value: unknown = await run('readonly', (store) => store.get(SLOT))
  return typeof value === 'string' ? value : undefined
}

export async function writeSave(text: string): Promise<void> {
  await run('readwrite', (store) => store.put(text, SLOT))
}

export async function deleteSave(): Promise<void> {
  await run('readwrite', (store) => store.delete(SLOT))
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<unknown> {
  // Se abre cada vez: iOS puede cerrar la conexión cuando la app queda atrás.
  const database = await open()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode)
      const request = action(transaction.objectStore(STORE))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    database.close()
  }
}
