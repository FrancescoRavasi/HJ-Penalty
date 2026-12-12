// A single draft, independent of the permanent history.
let connection
export function openCurrent() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('scan-send-current', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('draft')
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => { db.close(); connection = null }
      resolve(db)
    }
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Database acquisizione bloccato'))
  }).catch(error => { connection = null; throw error })
  return connection
}
async function transaction(mode, action) {
  const db = await openCurrent()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('draft', mode)
    const request = action(tx.objectStore('draft'))
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = tx.onerror = () => reject(tx.error || new Error('Memorizzazione non riuscita'))
  })
}
export const readCurrent = () => transaction('readonly', store => store.get('active'))
export const writeCurrent = draft => transaction('readwrite', store => draft ? store.put(draft, 'active') : store.delete('active'))
