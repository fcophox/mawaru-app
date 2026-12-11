// ---- Saved configurations, kept in IndexedDB (in the browser profile or the desktop app) ----
// Each record: { id, name, createdAt, updatedAt, config, bgImage, thumb }
//   config:  the project snapshot without its screen media (see captureConfiguration in project.js)
//   bgImage: data URL of the background image, when the background is an image (else null)
//   thumb:   small JPEG/PNG data URL of the viewport when it was saved
// Its own database: the models database is opened at version 1 elsewhere, and adding a store
// there would need a version bump that breaks that open call.
const DB = 'mawaru-configs', STORE = 'configs';

function db(){
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx(mode, fn){
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode), req = fn(t.objectStore(STORE));
    t.oncomplete = () => { d.close(); resolve(req?.result); };
    t.onerror = t.onabort = () => { d.close(); reject(t.error); };
  });
}

/** Newest first. */
export async function listConfigs(){
  const all = await tx('readonly', s => s.getAll());
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}
export const putConfig = rec => tx('readwrite', s => s.put(rec));
export const deleteConfig = id => tx('readwrite', s => s.delete(id));
export const newConfigId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
