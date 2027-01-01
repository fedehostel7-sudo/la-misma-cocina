import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { NO_WINDOW, WINDOWS, isValid, compare, newId, inviteLink, replyLink, pairLink, readLink, spot } from '../js/memory.js';
import { ROOM, tableCentre, windowCentre, seatCentre, nearestTable, nearestWindow, nearestSeat } from '../js/kitchen.js';
import { WORDS, QUESTION, pickLanguage } from '../js/words.js';

const m = (table, window, seat) => ({ table, window, seat });
const everything = [];
for (let t = 0; t <= 25; t++) for (let l = 0; l <= NO_WINDOW; l++) for (let s = 0; s <= 4; s++) if (isValid(m(t, l, s))) everything.push(m(t, l, s));

test('a memory needs a table or a window, and a seat needs a table', () => {
    assert.equal(everything.length, 25 * 13 * 5 + 12);
    assert.ok(!isValid(m(0, 0, 0)) && !isValid(m(0, 3, 1)) && !isValid(m(26, 1, 1)) && !isValid(m(1, 13, 1)) && !isValid(m(1.5, 1, 1)) && !isValid(null));
});

test('an invitation says nothing about the first drawing', () => {
    const link = inviteLink('abcd2345');
    assert.deepEqual(readLink(link), { kind: 'invite', id: 'abcd2345' });
    assert.equal(link.length, 12);   // '#1i-' and the id: there is no room for anything else
    assert.equal(inviteLink.length, 1);
});

test('every reply comes back whole, and so does every memory in a pair', () => {
    for (const x of everything) {
        assert.deepEqual(readLink(replyLink('abcd2345', x)), { kind: 'reply', id: 'abcd2345', b: x });
        const y = everything[(everything.indexOf(x) * 7 + 3) % everything.length];
        assert.deepEqual(readLink(pairLink(x, y)), { kind: 'pair', a: x, b: y });
    }
});

test('a cut, changed or invented link is refused', () => {
    const pair = pairLink(m(13, 2, 3), m(14, 8, 2));
    for (let i = 1; i < pair.length; i++) assert.equal(readLink(pair.slice(0, i)).kind, i === 1 ? 'empty' : 'broken');
    for (let i = 4; i < pair.length; i++) for (const c of '0123456789abcdefghijklmnopqrstuvwxyz') if (c !== pair[i]) assert.equal(readLink(pair.slice(0, i) + c + pair.slice(i + 1)).kind, 'broken');
    for (const bad of ['#2p-abcabca', '#1p-000d231', '#1i-<script>', '#1i-abcd23456', '#hola', pair + '0']) assert.equal(readLink(bad).kind, 'broken');
    assert.equal(readLink('').kind, 'empty');
    for (const stuck of ['.', ')', '%20', ' ', '!»', '%C2%BB', '%E2%80%9D']) assert.deepEqual(readLink(pair + stuck), readLink(pair));
});

test('ids are eight characters and do not repeat', () => {
    const ids = new Set(Array.from({ length: 2000 }, () => newId()));
    assert.equal(ids.size, 2000);
    for (const id of ids) assert.match(id, /^[0-9a-z]{8}$/);
});

test('the sentence under two memories', () => {
    const cases = [
        [m(13, 2, 3), m(13, 2, 3), 'identical'], [m(13, 2, 3), m(14, 8, 2), 'oppositeLightNear'], [m(13, 5, 3), m(13, 11, 2), 'oppositeLight'],
        [m(1, 2, 3), m(25, 2, 3), 'twoTables'], [m(13, 2, 1), m(13, 5, 1), 'otherWindow'], [m(13, 2, 1), m(7, 5, 1), 'otherWindowNear'], [m(13, 2, 1), m(13, 3, 4), 'ownSeats'],
        [m(0, 2, 0), m(13, 2, 1), 'sameLight'], [m(0, 12, 0), m(0, 12, 0), 'noWindows'], [m(0, 2, 0), m(13, 3, 1), 'sameLight'], [m(0, 2, 0), m(0, 8, 0), 'gaps'],
        [m(13, 12, 1), m(13, 12, 1), 'identical'], [m(13, 2, 0), m(13, 2, 0), 'alike'], [m(13, 0, 1), m(13, 0, 1), 'sameTable'],
        [m(13, 2, 1), m(14, 2, 1), 'sameTableNear'], [m(13, 2, 1), m(13, 12, 1), 'oneWindow'], [m(13, 12, 1), m(12, 2, 1), 'oneWindowNear']
    ];
    for (const [a, b, want] of cases) assert.equal(compare(a, b), want);
    for (const x of everything) assert.notEqual(compare(x, x), 'gaps');   // equal drawings are never called different
    for (const a of everything) for (const b of everything.filter((_, i) => i % 37 === 0)) assert.equal(compare(a, b), compare(b, a));   // nobody goes first
});

test('a finger on a place picks that place, and everything stays in the room', () => {
    for (let t = 1; t <= 25; t++) {
        const c = tableCentre(t);
        assert.equal(nearestTable(c.x + 9, c.y - 9), t);
        for (let s = 1; s <= 4; s++) {
            const p = seatCentre(c, s);
            assert.equal(nearestSeat(c, p.x, p.y), s);
            assert.ok(p.x - 9 > 26 && p.x + 9 < ROOM - 26 && p.y - 9 > 26 && p.y + 9 < ROOM - 26);
        }
    }
    for (let l = 1; l <= 11; l++) { const c = windowCentre(l); assert.equal(nearestWindow(c.x, c.y), l); if (WINDOWS[l].wall === 'door') assert.ok(Math.abs(c.x - 160) - 27 > 26); }
    assert.deepEqual(spot(13), { col: 2, row: 2 });
});

test('both languages say everything', () => {
    const shape = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.length : typeof v === 'object' ? shape(v) : typeof v]));
    assert.deepEqual(shape(WORDS.es), shape(WORDS.en));
    for (const l of ['es', 'en']) for (const [k, q] of Object.entries(QUESTION)) assert.ok(WORDS[l][k] && WORDS[l][q]);
    assert.equal(pickLanguage('', ['es-UY']), 'es'); assert.equal(pickLanguage('', ['pt-BR']), 'en'); assert.equal(pickLanguage('?lang=en', ['es']), 'en'); assert.equal(pickLanguage('?lang=xx', ['es']), 'es');
});

test('the page cannot send anything anywhere', () => {
    assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /connect-src 'none'/);
    for (const f of readdirSync(new URL('../js/', import.meta.url))) assert.doesNotMatch(readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'), /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|cookie|innerHTML/);
});

test('the inline retry can run under the page content policy', async () => {
    const { createHash } = await import('node:crypto');
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const source = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
    const digest = createHash('sha256').update(source).digest('base64');
    assert.ok(html.includes("'sha256-" + digest + "'"));
    assert.doesNotMatch(html, /unsafe-inline/);
});
