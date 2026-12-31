// Draws the kitchen, seen from above, on any 2D canvas. The page and the saved print use the
// same code, so what you keep is what you saw. The room is 320 × 320 units; the door is below.
import { WINDOWS, spot } from './memory.js';

export const ROOM = 320;
const FLOOR = 26, FAR = ROOM - FLOOR, TILE = (FAR - FLOOR) / 10;
const WINDOW_LENGTH = 54, SEAT_AT = 28;
export const INK = { a: '#f0bb52', b: '#79b8f2' };
const RGB = { a: '246,190,84', b: '112,178,246' };

export const tableCentre = (table) => { const s = spot(table); return { x: 64 + s.col * 48, y: 64 + s.row * 48 }; };

export function windowCentre(n) {
    const w = WINDOWS[n], along = [84, 160, 236][w.at], ends = [68, 160, 252][w.at];
    if (w.wall === 'left') return { x: 19, y: along };
    if (w.wall === 'right') return { x: 301, y: along };
    return { x: w.wall === 'door' ? ends : along, y: w.wall === 'back' ? 19 : 301 };
}
const INWARD = { left: 0, back: Math.PI / 2, right: Math.PI, door: -Math.PI / 2 };
const SEAT_ANGLE = [0, -Math.PI / 2, 0, Math.PI / 2, Math.PI];
export const seatCentre = (c, seat, d = SEAT_AT) => ({ x: c.x + Math.cos(SEAT_ANGLE[seat]) * d, y: c.y + Math.sin(SEAT_ANGLE[seat]) * d });

// Nearest place for a finger, in room units.
const nearest = (list, x, y) => list.reduce((best, p) => { const d = (p.x - x) ** 2 + (p.y - y) ** 2; return d < best.d ? { d, n: p.n } : best; }, { d: Infinity, n: 0 }).n;
const TABLES = Array.from({ length: 25 }, (_, i) => ({ n: i + 1, ...tableCentre(i + 1) }));
const WINDOW_SPOTS = Array.from({ length: 11 }, (_, i) => ({ n: i + 1, ...windowCentre(i + 1) }));
export const nearestTable = (x, y) => nearest(TABLES, x, y);
export const nearestWindow = (x, y) => nearest(WINDOW_SPOTS, x, y);
export const nearestSeat = (c, x, y) => nearest([1, 2, 3, 4].map((n) => ({ n, ...seatCentre(c, n) })), x, y);

function floor(ctx) {
    ctx.fillStyle = '#15110d';
    ctx.fillRect(0, 0, ROOM, ROOM);
    ctx.fillStyle = '#1b1611';
    ctx.fillRect(FLOOR, FLOOR, FAR - FLOOR, FAR - FLOOR);
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#30281f' : '#1f1a14';
        ctx.fillRect(FLOOR + i * TILE + 0.35, FLOOR + j * TILE + 0.35, TILE - 0.7, TILE - 0.7);
    }
}

function walls(ctx) {
    ctx.fillStyle = '#0b0a09';
    ctx.beginPath();
    ctx.rect(0, 0, ROOM, ROOM);
    ctx.rect(FLOOR, FLOOR, FAR - FLOOR, FAR - FLOOR);
    ctx.fill('evenodd');
    ctx.strokeStyle = '#6d5a38';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(12, 12, ROOM - 24, ROOM - 24);
    ctx.strokeRect(FLOOR, FLOOR, FAR - FLOOR, FAR - FLOOR);
    // The door, open towards you.
    ctx.fillStyle = '#1d1813';
    ctx.fillRect(134, FAR - 1, 52, FLOOR + 1);
    ctx.strokeStyle = '#d9b566';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(134, FAR); ctx.lineTo(134, 308);
    ctx.moveTo(186, FAR); ctx.lineTo(186, 308);
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(134, FAR); ctx.lineTo(134, FAR - 46); ctx.stroke();
    ctx.lineWidth = 0.7;
    ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.arc(134, FAR, 50, -Math.PI / 2, 0); ctx.stroke();
    ctx.setLineDash([]);
}

// Light adds to light: where two windows meet, the floor is brighter.
function beam(ctx, n, who, amount) {
    const c = windowCentre(n), half = WINDOW_LENGTH / 2;
    ctx.save();
    ctx.beginPath(); ctx.rect(FLOOR, FLOOR, FAR - FLOOR, FAR - FLOOR); ctx.clip();
    ctx.translate(c.x, c.y); ctx.rotate(INWARD[WINDOWS[n].wall]); ctx.translate(7, 0);
    // Lean towards the middle of the room, so a corner window does not light only its own wall.
    const w = WINDOWS[n], turned = w.wall === 'back' || w.wall === 'right' ? -1 : 1;
    const lean = [0.3, 0.12, -0.3][w.at] * turned;
    ctx.transform(1, lean, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    const reach = 300 * amount;
    if (reach < 1) { ctx.restore(); return; }
    const fade = ctx.createLinearGradient(0, 0, reach, 0);
    for (const [at, light] of [[0, 0.2], [0.3, 0.135], [0.65, 0.06], [1, 0]]) fade.addColorStop(at, `rgba(${RGB[who]},${light * amount})`);
    ctx.fillStyle = fade;
    // Two panes with the shadow of the frame between them. Four passes, each a little wider, soften the edge.
    for (const [from, to] of [[-1, -0.03], [0.03, 1]]) for (const soft of [0, 0.03, 0.06, 0.09]) {
        const near = [from + soft * 0.4, to - soft * 0.4], far = [from * 1.9 + soft * 2, to * 1.9 - soft * 2];
        ctx.beginPath();
        ctx.moveTo(0, near[0] * half); ctx.lineTo(reach, far[0] * half); ctx.lineTo(reach, far[1] * half); ctx.lineTo(0, near[1] * half);
        ctx.fill();
    }
    ctx.restore();
}

function pane(ctx, n, who, amount, shared) {
    const c = windowCentre(n), half = WINDOW_LENGTH / 2, outer = who === 'b' && shared;
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(INWARD[WINDOWS[n].wall]);
    ctx.globalAlpha = amount;
    ctx.fillStyle = '#0b0a09';
    if (!outer) ctx.fillRect(-7.6, -half - 1, 15.2, 2 * half + 2);
    ctx.fillStyle = INK[who];
    // Same window for both: half the thickness each.
    const [x, w] = shared ? (outer ? [-5, 4.6] : [0.4, 4.6]) : [-4, 8];
    ctx.shadowColor = `rgba(${RGB[who]},.8)`; const now = ctx.getTransform(); ctx.shadowBlur = 3 * Math.hypot(now.a, now.b);   // blur ignores the scale
   
    ctx.fillRect(x, -half, w, half - 1); ctx.fillRect(x, 1, w, half - 1);
    ctx.restore();
}

function shadow(ctx, c, r, lights, amount) {
    for (const n of lights) {
        const w = windowCentre(n), angle = Math.atan2(c.y - w.y, c.x - w.x);
        ctx.save();
        ctx.beginPath(); ctx.rect(FLOOR, FLOOR, FAR - FLOOR, FAR - FLOOR); ctx.clip();
        ctx.translate(c.x, c.y); ctx.rotate(angle);
        const g = ctx.createLinearGradient(0, 0, r * 3.4, 0);
        g.addColorStop(0, `rgba(5,4,3,${0.72 * amount})`); g.addColorStop(1, 'rgba(5,4,3,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, r, Math.PI / 2, -Math.PI / 2); ctx.lineTo(r * 3.4, -r * 1.2); ctx.lineTo(r * 3.4, r * 1.2); ctx.closePath(); ctx.fill();
        ctx.restore();
    }
}

function tableTop(ctx, c, who, amount, ring) {
    const r = ring ? 23 : 18.5;
    ctx.save();
    ctx.translate(c.x, c.y); ctx.scale(0.9 + 0.1 * amount, 0.9 + 0.1 * amount);
    ctx.globalAlpha = amount;
    if (ring) {   // both remember this very spot: the second memory goes around the first
        ctx.strokeStyle = INK[who]; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, 7); ctx.stroke();
        ctx.restore(); return;
    }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7);
    if (who === 'a') {
        const g = ctx.createRadialGradient(-6, -7, 2, 0, 0, r);
        g.addColorStop(0, '#f9d17c'); g.addColorStop(1, '#c98f2e');
        ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = '#ffe4a8';
    } else {
        ctx.fillStyle = '#10202e'; ctx.fill();
        ctx.strokeStyle = INK.b;
    }
    ctx.lineWidth = 1.5; ctx.stroke();
    // Boards, a plate and a glass: enough to read as a table at any size.
    ctx.strokeStyle = who === 'a' ? 'rgba(92,56,12,.5)' : 'rgba(121,184,242,.38)';
    ctx.lineWidth = 0.7;
    for (const x of [-11, -3.7, 3.7, 11]) { const h = Math.sqrt(17.4 ** 2 - x * x); ctx.beginPath(); ctx.moveTo(x, -h); ctx.lineTo(x, h); ctx.stroke(); }
    ctx.fillStyle = who === 'a' ? '#fff3d6' : INK.b;
    ctx.beginPath(); ctx.arc(-3.5, 4, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = who === 'a' ? '#b98a3c' : '#10202e'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(-3.5, 4, 3.9, 0, 7); ctx.stroke();
    ctx.fillStyle = who === 'a' ? '#7c4a12' : INK.b;
    ctx.beginPath(); ctx.arc(7, -6, 2.3, 0, 7); ctx.fill();
    ctx.restore();
}

function chair(ctx, c, seat, who, amount, shift) {
    const angle = SEAT_ANGLE[seat];
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(angle);
    ctx.translate(SEAT_AT + (1 - amount) * 9, shift);
    ctx.globalAlpha = amount;
    ctx.lineCap = 'round';
    const path = () => { ctx.beginPath(); ctx.moveTo(-6, -5); ctx.lineTo(3, -6.6); ctx.lineTo(3, 6.6); ctx.lineTo(-6, 5); ctx.closePath(); };
    const rest = () => { ctx.beginPath(); ctx.arc(-6, 0, 14, -0.62, 0.62); };
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0d0b09'; ctx.lineWidth = 5; path(); ctx.stroke(); ctx.lineWidth = 6; rest(); ctx.stroke();
    ctx.strokeStyle = INK[who]; ctx.fillStyle = who === 'a' ? '#d99f3c' : '#10202e';
    ctx.lineWidth = 1.5; path(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 2.8; rest(); ctx.stroke();
    ctx.restore();
}

// memories: { a, b }, either may be missing. show: how far along each appears, 0 to 1.
export function drawKitchen(ctx, { a, b, show = { a: 1, b: 1 }, ghost = null }) {
    const all = [['a', a, show.a], ['b', b, show.b]].filter(([, m, s]) => m && s > 0);
    floor(ctx);
    const lit = all.filter(([, m]) => WINDOWS[m.window]);
    for (const [who, m, s] of lit) beam(ctx, m.window, who, s);
    if (ghost && ghost.window) beam(ctx, ghost.window, ghost.who, 0.55);
    walls(ctx);
    const sameWindow = a && b && a.window === b.window, sameTable = a && b && a.table === b.table;
    for (const [who, m, s] of lit) pane(ctx, m.window, who, s, sameWindow);
    if (ghost && ghost.window) pane(ctx, ghost.window, ghost.who, 0.8, false);
    const lights = lit.map(([, m]) => m.window);
    for (const [who, m, s] of all) if (m.table && !(who === 'b' && sameTable)) shadow(ctx, tableCentre(m.table), 18.5, lights, s);
    for (const [who, m, s] of all) if (m.table) tableTop(ctx, tableCentre(m.table), who, s, who === 'b' && sameTable && show.a > 0);
    const sameSeat = sameTable && a.seat === b.seat;
    for (const [who, m, s] of all) if (m.table && m.seat) chair(ctx, tableCentre(m.table), m.seat, who, s, sameSeat ? (who === 'a' ? -9 : 9) : 0);
    if (ghost && ghost.table) {
        if (ghost.on) {   // where it will land
            const c = tableCentre(ghost.on);
            ctx.strokeStyle = INK[ghost.who]; ctx.lineWidth = 1; ctx.globalAlpha = 0.8;
            ctx.beginPath(); ctx.arc(c.x, c.y, 21, 0, 7); ctx.moveTo(FLOOR, c.y); ctx.lineTo(c.x - 21, c.y); ctx.moveTo(c.x + 21, c.y); ctx.lineTo(FAR, c.y);
            ctx.moveTo(c.x, FLOOR); ctx.lineTo(c.x, c.y - 21); ctx.moveTo(c.x, c.y + 21); ctx.lineTo(c.x, FAR); ctx.stroke();
            ctx.globalAlpha = 1;
        }
        tableTop(ctx, ghost, ghost.who, 1, false);
    }
    if (ghost && ghost.chair) ghost.seat ? chair(ctx, tableCentre(ghost.near), ghost.seat, ghost.who, 1, 0) : chair(ctx, { x: ghost.x - SEAT_AT, y: ghost.y }, 2, ghost.who, 1, 0);
}
