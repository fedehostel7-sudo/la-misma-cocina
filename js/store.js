// What stays on this device. Nothing here leaves the browser.
// Storage may be blocked (private windows, some in-app browsers): the game goes on without it.
import { isValid } from './memory.js';

const KEY = 'la-misma-cocina', LIMIT = 40;
const attempt = (f, otherwise) => { try { return f(); } catch { return otherwise; } };
const all = () => attempt(() => { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; }, []);

export const recall = (id) => { const found = all().find((e) => e && e.id === id); return found && isValid(found.memory) ? found.memory : null; };
export const keep = (id, memory) => attempt(() => { localStorage.setItem(KEY, JSON.stringify([{ id, memory }, ...all().filter((e) => e && e.id !== id)].slice(0, LIMIT))); return true; }, false);
export const forget = () => { attempt(() => localStorage.removeItem(KEY)); attempt(() => sessionStorage.removeItem(KEY)); };

// The game in progress, so that a reload or a visit to another app does not lose it.
export const saveGame = (game) => attempt(() => sessionStorage.setItem(KEY, JSON.stringify(game)));
export const loadGame = () => attempt(() => JSON.parse(sessionStorage.getItem(KEY)), null);
