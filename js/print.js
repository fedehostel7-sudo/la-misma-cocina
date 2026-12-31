// The print: 1600 × 2000 PNG, drawn with the same code as the screen.
import { drawKitchen, ROOM, INK } from './kitchen.js';

const W = 1600, H = 2000, EDGE = 120, SIDE = W - 2 * EDGE;

function grain(ctx) {   // very light noise, so that the soft light does not band
    const n = 200, tile = document.createElement('canvas');
    tile.width = tile.height = n;
    const t = tile.getContext('2d'), data = t.createImageData(n, n);
    for (let i = 0; i < data.data.length; i += 4) { data.data[i] = data.data[i + 1] = data.data[i + 2] = Math.random() * 255; data.data[i + 3] = 10; }
    t.putImageData(data, 0, 0);
    ctx.fillStyle = ctx.createPattern(tile, 'repeat');
    ctx.fillRect(0, 0, W, H);
}

export async function makePrint({ a, b, title, sentence, legendA, legendB }) {
    if (document.fonts) await Promise.all([document.fonts.load('italic 400 90px Fraunces'), document.fonts.load('400 40px Fraunces')]).catch(() => {});
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0b0a09'; ctx.fillRect(0, 0, W, H);
    const text = (words, x, y, font, colour, align = 'left', max = SIDE) => {
        ctx.font = font; ctx.fillStyle = colour; ctx.textAlign = align; ctx.fillText(words, x, y, max);
    };
    text(title, W / 2, 190, 'italic 400 104px Fraunces, Georgia, serif', '#f4ead8', 'center');
    ctx.save();
    ctx.translate(EDGE, 270); ctx.scale(SIDE / ROOM, SIDE / ROOM);
    ctx.beginPath(); ctx.rect(0, 0, ROOM, ROOM); ctx.clip();
    drawKitchen(ctx, { a, b });
    ctx.restore();
    const dot = (x, y, colour, full) => { ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.lineWidth = 4; ctx.strokeStyle = ctx.fillStyle = colour; if (full) ctx.fill(); ctx.stroke(); };
    const small = '400 38px Fraunces, Georgia, serif';
    if (a) { dot(EDGE + 13, 1690, INK.a, true); text(legendA, EDGE + 42, 1703, small, INK.a); }
    if (b) { text(legendB, W - EDGE, 1703, small, INK.b, 'right'); dot(W - EDGE - ctx.measureText(legendB).width - 30, 1690, INK.b, false); }
    text(sentence, W / 2, 1828, '400 66px Fraunces, Georgia, serif', '#f4ead8', 'center');
    text('Federico Rodríguez Páez', W / 2, 1916, '400 32px Fraunces, Georgia, serif', '#a8926a', 'center');
    grain(ctx);
    return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('no image'))), 'image/png'));
}
