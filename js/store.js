// Only the sender's invitations live in localStorage. A game belongs to one tab.
// The shared database holds one random generation, never a drawing or a link.
// A tab visiting another page can miss a message. Its old game must still expire.
import { isValid } from './memory.js';

const KEY = 'la-misma-cocina', LIMIT = 40;
const attempt = (f, otherwise = false) => { try { return f(); } catch { return otherwise; } };
const signal = attempt(() => new BroadcastChannel(KEY + ':erase'), null);
let epoch = null;

function generation(renew = false) {
    return new Promise((resolve) => {
        let done = false, db, tx;
        const finish = (value) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            db?.close();
            resolve(value);
        };
        const timer = setTimeout(() => { attempt(() => tx.abort()); finish(null); }, 2400);
        try {
            const req = indexedDB.open(KEY + ':state', 1);
            req.onupgradeneeded = () => req.result.createObjectStore('state');
            req.onerror = req.onblocked = () => finish(null);
            req.onsuccess = () => {
                db = req.result;
                if (done) return db.close();
                // A read/write transaction also serializes two first visits.
                tx = db.transaction('state', 'readwrite');
                const store = tx.objectStore('state'), get = store.get('generation');
                let id;
                get.onsuccess = () => {
                    id = get.result;
                    if (!id || renew) {
                        id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
                        store.put(id, 'generation');
                    }
                };
                tx.oncomplete = () => finish(id);
                tx.onabort = tx.onerror = () => finish(null);
            };
        } catch { finish(null); }
    });
}

// Phones sometimes refuse the database for a moment after a visit to another app.
// One refusal must not cost the drawing. If it keeps failing, the drawing is not shown.
async function current() {
    const start = Date.now();
    let id = await generation();
    for (const wait of [200, 600]) {
        if (id || Date.now() - start > 2000) break;
        await new Promise((ok) => setTimeout(ok, wait));
        id = await generation();
    }
    return id;
}

const discard = () => attempt(() => { sessionStorage.removeItem(KEY); return sessionStorage.getItem(KEY) === null; });
const all = () => attempt(() => {
    const list = JSON.parse(localStorage.getItem(KEY));
    // Invitations from the initial version can still be answered.
    return Array.isArray(list) ? list.filter(e => e && (!e.epoch || e.epoch === epoch)) : [];
}, []);
export function recall(id) {
    const entry = all().find(e => e.id === id);
    return entry && isValid(entry.memory) ? entry.memory : null;
}
export const keep = (id, memory) => !!epoch && attempt(() => {
    localStorage.setItem(KEY, JSON.stringify([{ id, memory, epoch }, ...all().filter(e => e.id !== id)].slice(0, LIMIT)));
    return true;
});

export function saveGame(game) {
    if (!game) return discard();
    if (!epoch) return false;
    const ok = attempt(() => { sessionStorage.setItem(KEY, JSON.stringify({ epoch, game })); return true; });
    if (!ok) discard();
    return ok;
}
export function loadGame() {
    const row = attempt(() => JSON.parse(sessionStorage.getItem(KEY)), null);
    if (row && epoch && row.epoch === epoch && row.game) return row.game;
    if (row) discard(); // includes unversioned sessions
    return null;
}

let sequence = 0;
export async function connect(reset) {
    epoch = await current();
    // Avoid restoring an old tab if its storage cannot be coordinated.
    if (!epoch) discard();
    const check = async (force = false) => {
        const turn = ++sequence;
        const next = await current();
        if (turn !== sequence) return;
        if (next !== epoch || force) {
            discard();
            epoch = next;
            reset();
        }
    };
    if (signal) signal.onmessage = e => { if (!e.data || e.data !== epoch) check(true); };
    attempt(() => localStorage.getItem(KEY));
    addEventListener('storage', e => {
        if (e.key === null || (e.key === KEY && e.newValue === null)) check(true);
    });
    addEventListener('focus', () => check());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    return check;
}

export async function forget() {
    ++sequence;
    epoch = null;
    const cleared = discard();
    // Do not require a successful write before deleting the actual invitations.
    const removed = attempt(() => { localStorage.removeItem(KEY); return localStorage.getItem(KEY) === null; });
    const next = await generation(true);
    ++sequence;
    epoch = next;
    attempt(() => signal?.postMessage(next));
    return !!next && cleared && removed && attempt(() => localStorage.getItem(KEY) === null && sessionStorage.getItem(KEY) === null);
}
