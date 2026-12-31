// What stays on this device. Nothing here leaves the browser.
// Storage may be blocked (private windows, some in-app browsers): the game goes on without it.
import { isValid } from './memory.js';

const KEY = 'la-misma-cocina', LIMIT = 40;
const attempt = (f, otherwise) => { try { return f(); } catch { return otherwise; } };
const all = () => attempt(() => { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; }, []);

export const recall = (id) => { const found = all().find((e) => e && e.id === id); return found && isValid(found.memory) ? found.memory : null; };
export const keep = (id, memory) => attempt(() => { localStorage.setItem(KEY, JSON.stringify([{ id, memory }, ...all().filter((e) => e && e.id !== id)].slice(0, LIMIT))); return true; }, false);
// Writing before removing makes the browser tell the other tabs, also when nothing was kept.
export const forget = () => { attempt(() => { localStorage.setItem(KEY, '[]'); localStorage.removeItem(KEY); }); attempt(() => sessionStorage.removeItem(KEY)); };
// Safari tells only the tabs that have already looked at the storage.
export const onErased = (then) => { all(); addEventListener('storage', (e) => { if (e.newValue === null && (e.key === KEY || e.key === null)) { attempt(() => sessionStorage.removeItem(KEY)); then(); } }); };

// The game in progress, so that a reload or a visit to another app does not lose it.
export const saveGame = (game) => attempt(() => { game ? sessionStorage.setItem(KEY, JSON.stringify(game)) : sessionStorage.removeItem(KEY); return true; }, false);
export const loadGame = () => attempt(() => JSON.parse(sessionStorage.getItem(KEY)), null);
