const DB = 'takbon', STORE = 'captures';
export const OUTBOX = '__outbox';   // Claude에 보내려고 준비한 조각 묶음
function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); res(req && req.result); };
    t.onerror = t.onabort = () => { db.close(); rej(t.error); };
  });
}
export const put = rec => tx('readwrite', s => s.put(rec));
export const get = id => tx('readonly', s => s.get(id));
export const remove = id => tx('readwrite', s => s.delete(id));
export const clear = () => tx('readwrite', s => s.clear());
export async function list() {
  const all = (await tx('readonly', s => s.getAll())) || [];
  return all.filter(r => r.id !== OUTBOX).sort((a, b) => b.createdAt - a.createdAt);
}
export async function forgetOutbox(id) { const ob = await get(OUTBOX); if (ob && (!id || ob.recId === id)) await remove(OUTBOX); }
export async function prune(limit) {
  if (!limit || limit < 1) return;
  const all = await list();
  for (const r of all.slice(limit)) await remove(r.id);
}
