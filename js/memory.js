// What a memory is, how two of them compare, and how they travel in a link.
// Pure functions: no page, no storage. Tested in tests/memory.test.js.
//
// A memory has three marks:
//   table   1–25, a spot on a 5 × 5 floor, row by row from the back; 0 = not remembered
//   window  1–11, a stretch of wall; 12 = there was no window; 0 = not remembered
//   seat    1–4, side of the table: back, right, door, left; 0 = not remembered

export const NO_WINDOW = 12;

// The door is in the middle of the front wall, so that wall only has two places for a window.
export const WINDOWS = [
    null,
    { wall: 'left', at: 2 }, { wall: 'left', at: 1 }, { wall: 'left', at: 0 },
    { wall: 'back', at: 0 }, { wall: 'back', at: 1 }, { wall: 'back', at: 2 },
    { wall: 'right', at: 0 }, { wall: 'right', at: 1 }, { wall: 'right', at: 2 },
    { wall: 'door', at: 2 }, { wall: 'door', at: 0 }
];
const OPPOSITE = { left: 'right', right: 'left', back: 'door', door: 'back' };

export const spot = (table) => ({ col: (table - 1) % 5, row: Math.floor((table - 1) / 5) });

const inRange = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;

export function isValid(m) {
    return !!m && inRange(m.table, 25) && inRange(m.window, NO_WINDOW) && inRange(m.seat, 4) &&
        (m.table > 0 || m.seat === 0) && (m.table > 0 || m.window > 0);
}

// How two memories relate. Nobody is right: this only picks the sentence under the drawing.
export function compare(a, b) {
    const v = WINDOWS[a.window], w = WINDOWS[b.window], bothWithout = a.window === NO_WINDOW && b.window === NO_WINDOW;
    const sameLight = bothWithout || (v && w && v.wall === w.wall);
    if (!a.table || !b.table) return bothWithout ? 'noWindows' : sameLight ? 'sameLight' : 'gaps';
    if (a.table === b.table && a.window === b.window && a.seat === b.seat && a.window) return a.seat ? 'identical' : 'alike';
    const p = spot(a.table), q = spot(b.table);
    if (Math.max(Math.abs(p.col - q.col), Math.abs(p.row - q.row)) > 1) return 'twoTables';
    const near = a.table === b.table ? '' : 'Near';
    if (v && w && OPPOSITE[v.wall] === w.wall) return 'oppositeLight' + near;
    if (v && w && v.wall !== w.wall) return 'otherWindow' + near;
    if ((v && b.window === NO_WINDOW) || (w && a.window === NO_WINDOW)) return 'oneWindow' + near;
    if (a.seat && b.seat && a.seat !== b.seat) return 'ownSeats';
    return 'sameTable' + near;
}

// ---- Links -------------------------------------------------------------------------------
// Everything goes after the #, which browsers never send to the server.
//   #1i-<id>              invitation. It carries NO marks: there is nothing in it to peek at.
//   #1r-<id>-<b><check>   the reply, on its way back to whoever invited
//   #1p-<a><b><check>     both memories
const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';
const pack = (m) => DIGITS[m.table] + DIGITS[m.window] + DIGITS[m.seat];
const unpack = (s) => ({ table: DIGITS.indexOf(s[0]), window: DIGITS.indexOf(s[1]), seat: DIGITS.indexOf(s[2]) });
function check(s) {
    let sum = 0;
    for (let i = 0; i < s.length; i++) sum = (sum * 7 + DIGITS.indexOf(s[i]) + 1) % 31;
    return DIGITS[sum];
}

export function newId(random = crypto.getRandomValues(new Uint8Array(8))) {
    return Array.from(random, (n) => DIGITS[n % 32]).join('');
}

export const inviteLink = (id) => `#1i-${id}`;
export const replyLink = (id, b) => `#1r-${id}-${pack(b)}${check(id + pack(b))}`;
export const pairLink = (a, b) => `#1p-${pack(a)}${pack(b)}${check(pack(a) + pack(b))}`;

// Chats sometimes stick a full stop, a bracket or a space to the end of a link.
export function readLink(raw) {
    const hash = (raw || '').replace(/(%20|%C2%BB|%E2%80%9[9D]|[\s.,;:!?)\]>"'»”’*_])+$/i, '');
    if (!hash || hash === '#') return { kind: 'empty' };
    let m = /^#1i-([0-9a-z]{8})$/.exec(hash);
    if (m) return { kind: 'invite', id: m[1] };
    m = /^#1r-([0-9a-z]{8})-([0-9a-z]{3})([0-9a-z])$/.exec(hash);
    if (m && check(m[1] + m[2]) === m[3] && isValid(unpack(m[2]))) return { kind: 'reply', id: m[1], b: unpack(m[2]) };
    m = /^#1p-([0-9a-z]{3})([0-9a-z]{3})([0-9a-z])$/.exec(hash);
    if (m && check(m[1] + m[2]) === m[3] && isValid(unpack(m[1])) && isValid(unpack(m[2]))) return { kind: 'pair', a: unpack(m[1]), b: unpack(m[2]) };
    return { kind: 'broken' };
}
