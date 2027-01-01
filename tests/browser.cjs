// Plays the whole game with real touch events. Needs Playwright:  node tests/browser.cjs
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium, webkit, devices } = require('playwright');
const root = path.join(__dirname, '..'), engine = process.argv.includes('--webkit') ? webkit : chromium, only = process.argv.slice(2).find((a) => a[0] !== '-');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
    const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r);
});

const phone = (name) => { const { defaultBrowserType, ...d } = devices[name]; return d; };
const tableAt = (t) => [64 + (t - 1) % 5 * 48, 64 + Math.floor((t - 1) / 5) * 48];
const WIN = [null, [19, 236], [19, 160], [19, 84], [84, 19], [160, 19], [236, 19], [301, 84], [301, 160], [301, 236], [252, 301], [68, 301]];
const SEAT = [null, [0, -28], [28, 0], [0, 28], [-28, 0]];
let base, browser;

async function open(options, link = '', setup) {
    const context = options.newPage ? options : await browser.newContext({ locale: 'es-UY', ...options });
    const page = await context.newPage();
    page.problems = [];
    page.on('pageerror', (e) => page.problems.push(String(e))); page.on('console', (m) => m.type() === 'error' && page.problems.push(m.text()));
    page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && !r.url().startsWith(base)) page.problems.push('outside request ' + r.url()); });
    await page.addInitScript(() => { window.shared = []; navigator.share = async (d) => { window.shared.push({ url: d.url, text: d.text, files: d.files && d.files.map((f) => [f.name, f.size]) }); }; navigator.canShare = () => true; });
    if (setup) await setup(page, context);
    await page.goto(base + link); await page.waitForSelector('#actions button');
    if (engine === chromium) page.cdp = await context.newCDPSession(page);
    return page;
}
const head = (p) => p.textContent('#heading');
const click = (p, name) => p.getByRole('button', { name, exact: true }).click();
async function until(p, text) { await p.waitForFunction((t) => document.getElementById('heading').textContent === t, text, { timeout: 5000 }); await p.waitForTimeout(380); }
async function pt(p, [x, y], eye = [160, 160, 1]) { const b = await p.locator('#canvas').boundingBox(); return { x: b.x + ((x - eye[0]) * eye[2] / 320 + 0.5) * b.width, y: b.y + ((y - eye[1]) * eye[2] / 320 + 0.5) * b.height }; }
// Chromium gets real touch events. Playwright cannot drag by touch in WebKit, so there the mouse does it.
async function touch(p, type, at) {
    if (p.cdp) return p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
    if (at) await p.mouse.move(at.x, at.y);
    if (type === 'touchStart') await p.mouse.down();
    if (type === 'touchEnd') await p.mouse.up();
}
async function drag(p, from, to, eye) {
    const a = await pt(p, from, eye), b = await pt(p, to, eye);
    await touch(p, 'touchStart', a);
    for (let i = 1; i <= 8; i++) await touch(p, 'touchMove', { x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y) * i / 8 });
    await touch(p, 'touchEnd');
}
async function tap(p, at, eye) { const a = await pt(p, at, eye); await touch(p, 'touchStart', a); await touch(p, 'touchEnd'); }
async function play(p, [t, l, s], how = drag, words = ['¿Dónde estaba la mesa?', '¿Por dónde entraba la luz?', '¿Dónde te sentabas?']) {
    await until(p, words[0]);
    const c = tableAt(t), near = [...c, 2.5], seat = [c[0] + SEAT[s][0], c[1] + SEAT[s][1]];
    how === drag ? await drag(p, [160, 300], c) : await tap(p, c);
    await until(p, words[1]);
    how === drag ? await drag(p, [160, 160], WIN[l]) : await tap(p, WIN[l]);
    await until(p, words[2]);
    how === drag ? await drag(p, [c[0] + 47, c[1] + 49], seat, near) : await tap(p, seat, near);
}
// Two drawings differ if any pixel does. Used to prove that a covered board is an empty one.
const pixels = (p) => p.evaluate(() => { const c = document.getElementById('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let gold = 0, blue = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > 190 && d[i + 2] < 140) gold++; if (d[i + 2] > 180 && d[i] < 150) blue++; } return { gold, blue }; });
const everythingOnPage = (p) => p.evaluate(() => document.documentElement.outerHTML);
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

const tests = {
    async 'returning from another page respects erasure with and without a pair link'() {
        const A = await open({ ...phone('iPhone 13'), reducedMotion: 'reduce' }, '?lang=es');
        const B = await open(A.context(), '?lang=es'), result = 'Hasta la silla coincidió.';
        const trip = async (erase) => {
            await until(B, result);
            assert.equal(new URL(B.url()).hash, '');
            await B.goto(base + 'README.md');
            if (erase) {
                await A.click('#help'); await A.click('#forget'); await click(A, 'Sí, borrar');
                await A.waitForFunction(() => !document.body.inert && !document.getElementById('sure').open && !document.getElementById('guide').open);
            }
            await B.goBack(); await B.waitForSelector('#actions button');
            const wanted = erase ? '¿Dónde estaba la mesa?' : result;
            await until(B, wanted);
            await B.reload(); await B.waitForSelector('#actions button');
            assert.equal(await head(B), wanted);
            if (erase) assert.equal(await B.evaluate(() => sessionStorage.getItem('la-misma-cocina')), null);
        };
        await play(B, [3, 8, 4], tap); await until(B, 'Así te la acordás vos');
        await click(B, 'Pasar el teléfono'); await click(B, 'Ya lo tengo'); await play(B, [3, 8, 4], tap);
        await until(B, '¿Así era?'); await click(B, 'Ver las dos juntas');
        assert.equal(await B.evaluate(() => shared.length), 0);
        await trip(false); await trip(true);
        await B.goto(base + '?lang=es#1p-384384h'); await trip(false); await trip(true);
        return [A,B];
    },
    async 'a database that fails for a moment does not lose the drawing'() {
        const p = await open({ ...phone('iPhone 13'), reducedMotion: 'reduce' });
        await play(p, [3, 8, 4], tap); await until(p, 'Así te la acordás vos');
        await p.evaluate(() => {
            const open = IDBFactory.prototype.open; window.refused = 0;
            IDBFactory.prototype.open = function (...a) { if (!window.refused++) throw new DOMException('lost', 'UnknownError'); return open.apply(this, a); };
            dispatchEvent(new Event('focus'));
        });
        await p.waitForFunction(() => window.refused > 1); await p.waitForTimeout(400);
        assert.equal(await head(p), 'Así te la acordás vos');
        return [p];
    },
    async 'a blocked write does not block erasing the invitation'() {
        const p = await open({ ...phone('iPhone 13'), reducedMotion: 'reduce' });
        await play(p, [3, 8, 4]); await until(p, 'Así te la acordás vos'); await click(p, 'Invitar por mensaje');
        const id = await p.evaluate(() => {
            const set = Storage.prototype.setItem;
            Storage.prototype.setItem = function (key, value) {
                if (this === localStorage) throw new DOMException('storage full', 'QuotaExceededError');
                return set.call(this, key, value);
            };
            return JSON.parse(localStorage.getItem('la-misma-cocina'))[0].id;
        });
        await p.click('#help'); await p.click('#forget'); await click(p, 'Sí, borrar'); await until(p, '¿Dónde estaba la mesa?');
        assert.equal(await p.evaluate(() => localStorage.getItem('la-misma-cocina')), null);
        await p.goto(base + '?lang=es#1i-' + id); await until(p, '¿Te acordás de esa cocina?');
        return [p];
    },
    async 'a failed removal is disclosed and can be retried'() {
        const p = await open(phone('iPhone 13'), '#1p-384384h');
        await p.evaluate(() => {
            const remove = Storage.prototype.removeItem;
            Storage.prototype.removeItem = function (key) {
                if (this === localStorage) { Storage.prototype.removeItem = remove; throw Error('blocked'); }
                return remove.call(this, key);
            };
        });
        await p.click('#help'); await p.click('#forget'); await click(p, 'Sí, borrar');
        await p.waitForSelector('#actions button.under'); assert.match(await p.textContent('#note'), /confirmar el borrado/);
        await click(p,'Volver a borrar'); await click(p, 'Sí, borrar'); await until(p, '¿Dónde estaba la mesa?');
        assert.equal(await p.textContent('#note'), '');
        return [p];
    },
    async 'manual copy tells both languages when the drawing cannot be stored'() {
        const pages = [];
        for (const lang of ['es', 'en']) {
            const p = await open({ ...phone('iPhone 13'), reducedMotion: 'reduce' }, '', pg => pg.addInitScript(() => {
                for (const item of ['share', 'clipboard']) Object.defineProperty(navigator, item, { value: undefined });
                for (const item of ['localStorage', 'sessionStorage']) Object.defineProperty(window, item, { get() { throw Error('blocked'); } });
            }));
            await play(p,[3,8,4],tap); await until(p,'Así te la acordás vos'); await click(p,'Invitar por mensaje');
            if (lang === 'en') await p.click('#language');
            const msg = lang === 'es' ? /hacer el tuyo otra vez/ : /make yours again/;
            assert.match(await p.textContent('#text'), msg); await p.locator('#actions button').nth(1).click();
            assert.match(await p.textContent('#note'), msg); assert.match(await p.inputValue('#link'), /#1i-/);
            assert.equal(await p.getAttribute('#link', 'aria-describedby'), 'note');
            pages.push(p);
        }
        return pages;
    },
    async 'erase clears the hidden fields and ignores a late clipboard failure'() {
        const p = await open(phone('iPhone 13'), '#1p-384384h', pg => pg.addInitScript(() => {
            Object.defineProperty(navigator, 'share', { value: undefined });
            Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw Error('blocked'); } } });
        }));
        await click(p, 'Mandar las dos'); await p.waitForSelector('#link:visible');
        assert.match(await p.inputValue('#link'), /#1p-/);
        await click(p, 'Guardar la lámina'); await p.waitForSelector('#print[src]'); await click(p, 'Volver');
        await click(p, 'Ver las marcas');
        await p.evaluate(() => { navigator.clipboard.writeText = () => new Promise((ok, fail) => { window.rejectCopy = fail; }); });
        await click(p, 'Mandar las dos'); await p.click('#help'); await p.click('#forget'); await click(p, 'Sí, borrar');
        await until(p, '¿Dónde estaba la mesa?'); await p.evaluate(() => window.rejectCopy(Error('late')));
        assert.deepEqual(await p.evaluate(() => ['link','marks','print'].map(id => { const e = document.getElementById(id); return e.value || e.alt || e.textContent; })), ['', '', '']);
        assert.equal(await p.locator('#link').isVisible(), false);
        return [p];
    },
    async 'a missing print module leaves the drawing and guide available'() {
        let requests = 0;
        const p = await open(phone('iPhone 13'), '#1i-abcd2345', pg => pg.route('**/js/print.js', route => { requests++; return route.abort(); }));
        assert.equal(requests, 0);
        await p.click('#help'); await p.click('#guide-close'); await click(p,'Hacer la mía');
        await play(p, [3,8,4]); await until(p,'Listo. Ahora mandásela');
        await click(p, 'Guardar lámina'); await p.waitForFunction(() => document.getElementById('note').textContent.includes('captura'));
        assert.equal(requests, 1);
        await click(p, 'Volver'); await until(p,'Listo. Ahora mandásela');
        // Discard only the simulated failed HTTP request from this page's diagnostics.
        assert.ok(p.problems.every(v => /Failed to load resource|Load failed|aborted|network error/i.test(v)), p.problems.join());
        return [];
    },
    async 'essential module failure keeps the link and retry opens it'() {
        const c = await browser.newContext(phone('iPhone 13')), p = await c.newPage();
        await p.route('**/js/words.js', r => r.abort());
        await p.goto(base + '?lang=en#1i-abcd2345');
        await p.waitForSelector('#retry:visible'); assert.equal(await p.textContent('#retry'), 'Try again');
        assert.equal(new URL(p.url()).hash, '#1i-abcd2345');
        await p.unroute('**/js/words.js'); await p.click('#retry');
        await p.waitForSelector('#actions button'); assert.equal(await p.getAttribute('html','lang'), 'en');
        assert.equal(new URL(p.url()).hash, '#1i-abcd2345'); return [];
    },
    async 'a reply can be reopened if session storage fails even with the sender drawing saved'() {
        const { replyLink } = await import('../js/memory.js');
        const p = await open({ ...phone('iPhone 13'), reducedMotion:'reduce' }, '?lang=es', pg=>pg.addInitScript(()=>{
            const write=Storage.prototype.setItem;
            Storage.prototype.setItem=function(key,value){
                if (this===sessionStorage) throw new DOMException('full','QuotaExceededError');
                return write.call(this,key,value);
            };
        }));
        await play(p,[3,8,4],tap); await until(p,'Así te la acordás vos'); await click(p,'Invitar por mensaje');
        const id=await p.evaluate(()=>JSON.parse(localStorage.getItem('la-misma-cocina'))[0].id);
        const hash=replyLink(id,{table:3,window:8,seat:4});
        await p.goto(base+'?lang=es'+hash); await until(p,'Hasta la silla coincidió.');
        assert.equal(new URL(p.url()).hash,hash);
        await p.reload(); await until(p,'Hasta la silla coincidió.');
        await p.click('#help'); await p.click('#forget'); await click(p,'Sí, borrar');
        await until(p,'¿Dónde estaba la mesa?'); assert.equal(new URL(p.url()).hash,'');
        return [p];
    },
    async 'if no storage works the incoming answer survives redrawing and reloading'() {
        const { replyLink } = await import('../js/memory.js');
        const hash=replyLink('abcd2345',{table:3,window:8,seat:4});
        const p=await open({ ...phone('iPhone 13'), reducedMotion:'reduce' },'?lang=es'+hash, pg=>pg.addInitScript(()=>{
            for (const name of ['localStorage','sessionStorage']) Object.defineProperty(window,name,{get(){throw Error('blocked');}});
        }));
        await click(p,'Hacer la mía'); await play(p,[3,8,4],tap); await until(p,'¿Así era?');
        await click(p,'Ver las dos juntas'); await until(p,'Hasta la silla coincidió.'); assert.equal(new URL(p.url()).hash,hash);
        await p.reload(); await until(p,'Te contestaron'); return [p];
    },
    async 'leaving the table blank explains the shorter sequence and how to use a keyboard'() {
        const pages=[];
        for(const [lang,skip,last,why,arrows] of [['es','No me acuerdo','2 de 2',/silla/,/flechas/],['en','I don’t remember','2 of 2',/chair/,/arrow keys/]]) {
            const p=await open(phone('iPhone 13'),'?lang='+lang);
            await click(p,skip);
            await p.waitForFunction(s=>document.querySelector('#step').textContent===s,last);
            assert.match(await p.innerText('#text'),why); await p.click('#help');
            assert.match(await p.innerText('#guide-list'),arrows);
            await p.click('#guide-close'); await p.focus('#spots button');
            await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter');
            await p.waitForFunction(()=>document.querySelector('#step').textContent==='');
            pages.push(p);
        }
        return pages;
    },
    async 'two phones, by link, dragging'() {
        const A = await open(phone('iPhone 13'));
        await play(A, [12, 2, 3]); await until(A, 'Así te la acordás vos');
        await click(A, 'Invitar por mensaje'); await click(A, 'Mandar');
        const invite = (await A.evaluate(() => shared[0])).url;
        assert.equal(invite.replace(/[0-9a-z]{8}$/, ''), base + '?lang=es#1i-');
        assert.ok(!(await A.evaluate(() => shared[0].text)).match(/centro|izquierda/));

        const B = await open(phone('iPhone 13'), invite.slice(base.length));
        assert.equal(await head(B), '¿Te acordás de esa cocina?');
        const covered = await pixels(B), empty = await pixels(await open(phone('iPhone 13'), '#1i-zzzzzzzz'));
        assert.deepEqual(covered, empty);
        await click(B, 'Hacer la mía');
        await play(B, [13, 8, 2]); await until(B, 'Listo. Ahora mandásela');
        assert.ok((await pixels(B)).blue > 50); assert.doesNotMatch(await everythingOnPage(B), /pared izquierda/);
        assert.equal(await B.evaluate(() => localStorage.length), 0);
        await click(B, 'Mandar mi respuesta');
        const reply = (await B.evaluate(() => shared[0])).url;

        const back = await open(A.context(), reply.slice(base.length));
        await until(back, 'Casi la misma mesa. La\u00a0luz, de\u00a0dos\u00a0lados.');
        await back.waitForTimeout(2600);
        const both = await pixels(back); assert.ok(both.gold > 50 && both.blue > 50);
        await click(back, 'Mandar las dos');
        const pair = (await back.evaluate(() => shared[0])).url;
        assert.match(pair, /#1p-[0-9a-z]{7}$/); assert.equal(new URL(back.url()).hash, '');   // the link is made on request; the address keeps nothing
        const last = await open(phone('iPhone 13'), pair.slice(base.length) );
        assert.equal(await head(last), 'Casi la misma mesa. La\u00a0luz, de\u00a0dos\u00a0lados.');
        await click(last, 'Ver las marcas');
        assert.match(await last.textContent('#marks'), /pared izquierda.*pared derecha/);
        return [A, B, back, last];
    },
    async 'one phone passed around, tapping: the first drawing is really covered'() {
        const p = await open(phone('iPhone SE'));
        await play(p, [1, 5, 2], tap); await until(p, 'Así te la acordás vos');
        assert.ok((await pixels(p)).gold > 50);
        await click(p, 'Pasar el teléfono');
        const empty = await pixels(await open(phone('iPhone SE'), '#1i-zzzzzzzz'));
        for (const step of ['cover', 'reload', 'turn']) {
            if (step === 'reload') { await p.reload(); await p.waitForSelector('#actions button'); }
            if (step === 'turn') { await click(p, 'Ya lo tengo'); await p.waitForTimeout(300); }
            step === 'turn' ? assert.ok((await pixels(p)).gold <= empty.gold) : assert.deepEqual(await pixels(p), empty);
            assert.doesNotMatch(await p.getAttribute('#canvas', 'aria-label'), /Mesa/);
            assert.ok(!(await p.getByRole('button', { name: 'Volver', exact: true }).count()));
        }
        await play(p, [25, 5, 2], tap); await until(p, '¿Así era?');
        assert.doesNotMatch(await p.getAttribute('#canvas', 'aria-label'), /contra la izquierda/);
        await click(p, 'Corregir'); await until(p, '¿Dónde estaba la mesa?'); await tap(p, tableAt(19)); await until(p, '¿Por dónde entraba la luz?');
        await click(p, 'Dejarla así'); await until(p, '¿Dónde te sentabas?'); await click(p, 'Dejarla así'); await until(p, '¿Así era?');
        await click(p, 'Ver las dos juntas'); await until(p, 'Dos mesas para una cocina.');
        return [p];
    },
    async 'the table is there to be dragged, every time'() {
        const p = await open(phone('iPhone 13'));
        // Colour in the doorway, where the table waits.
        const waiting = () => p.evaluate(() => { const c = document.getElementById('canvas'), k = c.width / 320, d = c.getContext('2d').getImageData(150 * k, 288 * k, 20 * k, 20 * k).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 || d[i + 2] > 150) n++; return n / (d.length / 4); });
        assert.ok(await waiting() > 0.5);
        await p.click('#language'); assert.ok(await waiting() > 0.5); await p.click('#language');
        await play(p, [13, 2, 3]); await until(p, 'Así te la acordás vos'); await click(p, 'Pasar el teléfono'); assert.ok(await waiting() < 0.05);
        await click(p, 'Ya lo tengo'); await p.waitForTimeout(300); const blue = await waiting(); assert.ok(blue > 0.05, String(blue));
        return [p];
    },
    async 'a second kitchen does not touch the first invitation'() {
        const p = await open(phone('iPhone 13'));
        await play(p, [12, 2, 3]); await until(p, 'Así te la acordás vos');
        await click(p, 'Otra cocina'); await p.locator('#sure').getByRole('button', { name: 'Volver' }).click(); assert.equal(await head(p), 'Así te la acordás vos');
        await click(p, 'Invitar por mensaje'); await click(p, 'Mandar');
        await click(p, 'Otra cocina'); await play(p, [1, 5, 2]); await until(p, 'Así te la acordás vos'); await click(p, 'Invitar por mensaje'); await click(p, 'Mandar');
        const [one, two] = await p.evaluate(() => shared.map((s) => s.url)); assert.notEqual(one, two);
        const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('la-misma-cocina')).map((e) => e.memory.table)); assert.deepEqual(kept, [1, 12]);
        return [p];
    },
    async 'the window glows the same on every wall'() {
        const p = await open(phone('iPhone 13')), glow = await p.evaluate(async () => {
            const { drawKitchen } = await import('./js/kitchen.js'), shine = [];
            const blur = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'shadowBlur');
            for (const window of [2, 5, 8, 11]) {
                const c = document.createElement('canvas'); c.width = c.height = 640; const ctx = c.getContext('2d'); ctx.scale(2, 2);
                let most = 0; Object.defineProperty(ctx, 'shadowBlur', { set(v) { most = Math.max(most, v); blur.set.call(ctx, v); }, get() { return blur.get.call(ctx); } });
                drawKitchen(ctx, { a: { table: 13, window, seat: 0 } }); shine.push(Math.round(most * 100));
            }
            return shine;
        });
        assert.deepEqual(glow, [600, 600, 600, 600]);
        return [p];
    },
    async 'reloading on the print keeps the drawing'() {
        const p = await open(phone('iPhone 13'), '#1i-abcd2345');
        await click(p, 'Hacer la mía'); await play(p, [13, 8, 2]); await until(p, 'Listo. Ahora mandásela'); await click(p, 'Guardar lámina'); await p.waitForSelector('#print[src^=blob]');
        await p.reload(); await p.waitForSelector('#actions button');
        assert.equal(await head(p), 'Listo. Ahora mandásela'); assert.match(await p.getAttribute('#canvas', 'aria-label'), /pared derecha/);
        return [p];
    },
    async 'erasing asks first, and then nothing is left'() {
        const p = await open(phone('iPhone 13'));
        await play(p, [12, 2, 3]); await until(p, 'Así te la acordás vos'); await click(p, 'Invitar por mensaje');
        const left = () => p.evaluate(() => localStorage.length);
        await p.click('#help'); assert.deepEqual(await p.evaluate(() => [document.activeElement.id, document.getElementById('guide').scrollTop]), ['guide-title', 0]);
        await p.click('#forget'); await click(p, 'No'); assert.equal(await left(), 1);
        await p.click('#forget'); await click(p, 'Sí, borrar'); await until(p, '¿Dónde estaba la mesa?'); assert.equal(await left(), 0);
        await p.reload(); await p.waitForSelector('#actions button'); assert.equal(await head(p), '¿Dónde estaba la mesa?');
        return [p];
    },
    async 'after erasing, Back and Forward do not bring the pair back'() {
        const same = 'Hasta la silla coincidió.', p = await open(phone('iPhone 13'), '?lang=es');
        const loaded = () => p.waitForSelector('#actions button'), hash = () => new URL(p.url()).hash;
        const erase = async () => { await p.click('#help'); await p.click('#forget'); assert.match(await p.textContent('#sure-text'), /navegador.*descargadas.*enlaces/); await click(p, 'Sí, borrar'); await until(p, '¿Dónde estaba la mesa?'); };
        const nothing = async (when) => {
            assert.equal(await head(p), '¿Dónde estaba la mesa?', when); assert.doesNotMatch(await everythingOnPage(p), /coincidió|#1p-/, when);
            assert.deepEqual(await p.evaluate(() => [location.hash, localStorage.length, sessionStorage.length]), ['', 0, 0], when);
        };
        const travel = async () => {
            for (const go of ['back', 'forward']) {
                await p[go === 'back' ? 'goBack' : 'goForward']({ waitUntil: 'commit', timeout: 3000 }).catch(() => { /* nowhere to go */ }); await p.waitForTimeout(400);
                if (!p.url().startsWith(base)) await p.goForward();   // Back left the page altogether
                await loaded(); await nothing(go);
            }
        };
        const pass = async () => { await play(p, [3, 8, 4], tap); await until(p, 'Así te la acordás vos'); await click(p, 'Pasar el teléfono'); await click(p, 'Ya lo tengo'); await play(p, [3, 8, 4], tap); await until(p, '¿Así era?'); await click(p, 'Ver las dos juntas'); await until(p, same); };

        await pass(); assert.equal(hash(), '');
        await p.reload(); await loaded(); assert.equal(await head(p), same, 'a reload keeps the pair');
        await erase(); await nothing('erased'); await travel(); await p.reload(); await loaded(); await nothing('reloaded');
        await pass(); await click(p, 'Otra cocina'); await until(p, '¿Dónde estaba la mesa?'); await erase(); await travel();   // the way the fault was found
        await p.evaluate(() => { location.hash = '#1p-384384h'; }); await until(p, same);   // a pair that arrives by link
        assert.equal(hash(), ''); await p.reload(); await loaded(); assert.equal(await head(p), same);
        await erase(); await travel();
        return [p];
    },
    async 'an answer leaves no marks in the address, and erasing in one tab reaches the others'() {
        const { replyLink } = await import('../js/memory.js');
        const p = await open(phone('iPhone 13'), replyLink('abcd2345', { table: 13, window: 8, seat: 2 })), other = await open(p.context(), '#1p-384384h');
        assert.equal(new URL(p.url()).hash, ''); await p.reload(); await p.waitForSelector('#actions button'); assert.equal(await head(p), 'Te contestaron');
        assert.equal(await head(other), 'Hasta la silla coincidió.');
        await p.click('#help'); await p.click('#forget'); await click(p, 'Sí, borrar');
        await until(other, '¿Dónde estaba la mesa?'); assert.equal(await other.evaluate(() => sessionStorage.length), 0);
        await other.reload(); await other.waitForSelector('#actions button'); assert.equal(await head(other), '¿Dónde estaba la mesa?');
        return [p, other];
    },
    async 'a page the browser kept in memory does not bring the pair back'() {
        const p = await open(phone('iPhone 13'), '#1p-384384h'); assert.equal(await head(p), 'Hasta la silla coincidió.');
        await p.evaluate(() => { sessionStorage.clear(); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });   // erased meanwhile, further on in the same tab
        assert.equal(await head(p), '¿Dónde estaba la mesa?');
        return [p];
    },
    async 'without storage, a pair that arrived still survives a reload'() {
        const p = await open(phone('iPhone 13'), '#1p-384384h', (page) => page.addInitScript(() => { for (const s of ['localStorage', 'sessionStorage']) Object.defineProperty(window, s, { get() { throw new Error('blocked'); } }); }));
        await p.reload(); await p.waitForSelector('#actions button'); assert.equal(await head(p), 'Hasta la silla coincidió.');
        return [p];
    },
    async 'whoever answers is told how to see both, and the questions fit a small screen'() {
        const pages = [];
        for (const [lang, word, table, light, seat, done, go] of [['es', /toque «Mandar las dos»/, '¿Dónde estaba la mesa?', '¿Por dónde entraba la luz?', '¿Dónde te sentabas?', 'Listo. Ahora mandásela', 'Hacer la mía'], ['en', /tap “Send both”/, 'Where was the table?', 'Where did the light come in?', 'Where did you sit?', 'Done. Now send it back', 'Make mine']]) {
            const p = await open({ viewport: { width: 320, height: 568 }, hasTouch: true }, '?lang=' + lang + '#1i-abcd2345'); pages.push(p);
            await click(p, go); await play(p, [13, 8, 2], tap, [table, light, seat]); await until(p, done);
            assert.match(await p.textContent('#text'), word); assert.ok(await fits(p));
            await p.click('#help'); await p.click('#forget');
            assert.ok(await p.evaluate(() => { const d = document.getElementById('sure'), r = d.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && d.scrollHeight <= d.clientHeight && d.scrollWidth <= d.clientWidth; }));
        }
        return pages;
    },
    async 'same window: both colours stay'() {
        const { pairLink } = await import('../js/memory.js');
        const p = await open({ ...phone('iPhone 13'), reducedMotion: 'reduce' }, pairLink({ table: 13, window: 2, seat: 3 }, { table: 13, window: 2, seat: 3 }));
        const seen = await p.evaluate(() => { const c = document.getElementById('canvas'), k = c.width / 320, d = c.getContext('2d').getImageData(12 * k, 145 * k, 14 * k, 8 * k).data; let gold = 0, blue = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > 210 && d[i + 2] < 120) gold++; if (d[i + 2] > 210 && d[i] < 150) blue++; } return [gold, blue]; });
        assert.ok(seen[0] > 20 && seen[1] > 20, String(seen));
        return [p];
    },
    async 'the first phone lost its drawing: it must draw again before the answer opens'() {
        const { replyLink } = await import('../js/memory.js');
        const p = await open(phone('iPhone 13'), replyLink('abcd2345', { table: 13, window: 8, seat: 2 }));
        assert.equal(await head(p), 'Te contestaron');
        assert.equal((await pixels(p)).blue, 0); assert.doesNotMatch(await everythingOnPage(p), /pared derecha/);
        await click(p, 'Hacer la mía'); await play(p, [13, 8, 2]); await until(p, '¿Así era?'); assert.doesNotMatch(await everythingOnPage(p), /La respuesta/); await click(p, 'Ver las dos juntas'); await until(p, 'Hasta la silla coincidió.');
        return [p];
    },
    async 'opening your own invitation does not show the drawing to whoever is holding the phone'() {
        const A = await open(phone('iPhone 13'));
        await play(A, [12, 2, 3]); await until(A, 'Así te la acordás vos'); await click(A, 'Invitar por mensaje'); await click(A, 'Mandar');
        const p = await open(A.context(), (await A.evaluate(() => shared[0])).url.slice(base.length));
        assert.equal(await head(p), 'Este enlace es para la otra persona'); assert.deepEqual(await pixels(p), await pixels(await open(phone('iPhone 13'), '#1i-zzzzzzzz')));
        return [A, p];
    },
    async 'letting go outside, a second finger and a cancelled touch choose nothing'() {
        const p = await open(phone('iPhone 13'));
        const a = await pt(p, [160, 300]), b = await pt(p, [160, 160]), size = p.viewportSize();
        await touch(p, 'touchStart', a); await touch(p, 'touchMove', b); await touch(p, 'touchMove', { x: size.width / 2, y: size.height - 8 }); await touch(p, 'touchEnd'); await p.waitForTimeout(600);
        assert.equal(await head(p), '¿Dónde estaba la mesa?');
        if (p.cdp) { await touch(p, 'touchStart', a); await touch(p, 'touchMove', b); await touch(p, 'touchCancel'); await p.waitForTimeout(600); }
        assert.equal(await head(p), '¿Dónde estaba la mesa?');
        await tap(p, tableAt(13)); await tap(p, tableAt(1));   // a nervous double tap is one step
        await until(p, '¿Por dónde entraba la luz?');
        return [p];
    },
    async 'keyboard only, in English, on a computer'() {
        const p = await open({ viewport: { width: 1366, height: 768 }, locale: 'en-US' });
        assert.equal(await head(p), 'Where was the table?');
        const on = () => p.evaluate(() => document.activeElement.getAttribute('aria-label'));
        await p.locator('#spots button').first().focus();
        await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowDown');
        assert.equal(await on(), 'towards the back, on the left');
        await p.keyboard.press('Enter'); await until(p, 'Where did the light come in?');
        await p.locator('#spots button').first().focus(); await p.keyboard.press('ArrowUp'); assert.match(await on(), /left wall/); await p.keyboard.press('Space');
        await until(p, 'Where did you sit?'); await p.locator('#spots button').first().focus(); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter');
        await until(p, 'This is how you remember it');
        assert.match(await p.getAttribute('#canvas', 'aria-label'), /Table: towards the back, on the left/);
        return [p];
    },
    async 'mouse drag, blanks, going back and editing'() {
        const p = await open({ viewport: { width: 1366, height: 768 } });
        await click(p, 'No me acuerdo'); await until(p, '¿Por dónde entraba la luz?'); await click(p, 'No me acuerdo'); await until(p, 'Falta una marca');
        await click(p, 'Marcar la mesa'); const a = await pt(p, [160, 300]), b = await pt(p, tableAt(8));
        await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 6 }); await p.mouse.up();
        await until(p, '¿Por dónde entraba la luz?'); await click(p, 'Volver'); await until(p, '¿Dónde estaba la mesa?');
        await click(p, 'No me acuerdo'); await until(p, '¿Por dónde entraba la luz?'); await click(p, 'No había ventana'); await until(p, 'Así te la acordás vos');
        assert.match(await p.getAttribute('#canvas', 'aria-label'), /Mesa: en blanco. Luz: sin ventana. Silla: en blanco/);
        await click(p, 'Corregir'); await until(p, '¿Dónde estaba la mesa?'); await click(p, 'Volver'); await until(p, 'Así te la acordás vos');
        assert.match(await p.getAttribute('#canvas', 'aria-label'), /sin ventana/);
        return [p];
    },
    async 'the print is a 1600 × 2000 PNG and goes to the share sheet on a phone'() {
        const { pairLink } = await import('../js/memory.js');
        const p = await open(phone('iPhone 13'), pairLink({ table: 12, window: 2, seat: 3 }, { table: 13, window: 8, seat: 2 }));
        await click(p, 'Guardar la lámina'); await p.waitForSelector('#print[src^=blob]');
        assert.deepEqual(await p.evaluate(async () => { const i = document.getElementById('print'); await i.decode(); return [i.naturalWidth, i.naturalHeight]; }), [1600, 2000]);
        await click(p, 'Guardar imagen');
        const [name, bytes] = (await p.evaluate(() => shared[0].files))[0]; assert.equal(name, 'la-misma-cocina.png'); assert.ok(bytes > 1e5 && bytes < 8e6, String(bytes));
        await click(p, 'Volver'); assert.equal(await head(p), 'Casi la misma mesa. La\u00a0luz, de\u00a0dos\u00a0lados.');
        return [p];
    },
    async 'no share sheet, no clipboard and no storage: the link can still be copied by hand'() {
        const p = await open(phone('iPhone 13'), '', (page) => page.addInitScript(() => {
            Object.defineProperty(navigator, 'share', { value: undefined }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('denied'); } } });
            Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('blocked'); } });
        }));
        await play(p, [12, 2, 3]); await until(p, 'Así te la acordás vos'); await click(p, 'Invitar por mensaje'); await click(p, 'Copiar el enlace');
        assert.match(await p.inputValue('#link'), /#1i-/); assert.match(await p.textContent('#note'), /apretado/);
        return [p];
    },
    async 'an invitation opens in the language it was written in, an answer in the reader’s own'() {
        const A = await open({ ...phone('iPhone 13'), locale: 'en-US' });
        await play(A, [12, 2, 3], tap, ['Where was the table?', 'Where did the light come in?', 'Where did you sit?']); await until(A, 'This is how you remember it');
        const buttons = A.locator('#actions button'); await buttons.first().click(); await A.waitForTimeout(400); await A.locator('#actions .main').click();
        await A.waitForFunction(() => shared.length); const invite = (await A.evaluate(() => shared[0])).url; assert.match(invite, /\?lang=en#1i-/);
        const B = await open(phone('iPhone 13'), invite.slice(base.length)); assert.equal(await B.getAttribute('html', 'lang'), 'en');
        await B.click('#language'); await click(B, 'Hacer la mía'); await play(B, [13, 8, 2]); await until(B, 'Listo. Ahora mandásela'); await click(B, 'Mandar mi respuesta');
        const reply = (await B.evaluate(() => shared[0])).url; assert.match(reply, /\/#1r-/);
        const back = await open(A.context(), reply.slice(base.length)); assert.equal(await back.getAttribute('html', 'lang'), 'en');
        return [A, B, back];
    },
    async 'reloading halfway keeps the marks already made'() {
        const p = await open(phone('iPhone 13'));
        await tap(p, tableAt(12)); await until(p, '¿Por dónde entraba la luz?');
        await p.reload(); await p.waitForSelector('#actions button'); assert.equal(await head(p), '¿Por dónde entraba la luz?'); assert.ok((await pixels(p)).gold > 50);
        await tap(p, WIN[2]); await until(p, '¿Dónde te sentabas?'); await p.reload(); await p.waitForSelector('#actions button'); assert.equal(await head(p), '¿Dónde te sentabas?');
        return [p];
    },
    async 'on a computer the print is downloaded'() {
        const { pairLink } = await import('../js/memory.js');
        const p = await open({ viewport: { width: 1366, height: 768 }, acceptDownloads: true }, pairLink({ table: 12, window: 2, seat: 3 }, { table: 13, window: 8, seat: 2 }), (page) => page.addInitScript(() => { navigator.canShare = () => false; }));
        await click(p, 'Guardar la lámina'); await p.waitForSelector('#print[src^=blob]');
        const [file] = await Promise.all([p.waitForEvent('download'), click(p, 'Guardar imagen')]);
        assert.equal(file.suggestedFilename(), 'la-misma-cocina.png');
        const png = fs.readFileSync(await file.path()); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1600, 2000]);
        return [p];
    },
    async 'text is easy to read against its background'() {
        const p = await open(phone('iPhone 13')); await play(p, [12, 2, 3], tap); await until(p, 'Así te la acordás vos'); await p.click('#help');
        const low = await p.evaluate(() => {
            const rgb = (c) => c.match(/[\d.]+/g).map(Number), light = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
            const behind = (e) => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length < 4 || c[3] === 1) return c; } return [255, 255, 255]; };
            const found = [];
            for (const e of document.querySelectorAll('body *')) {
                if (e.closest('noscript, script') || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || e.disabled || !e.getClientRects().length) continue;
                const [a, b] = [light(rgb(getComputedStyle(e).color)), light(behind(e))].sort((x, y) => y - x), ratio = (a + .05) / (b + .05);
                if (ratio < 4.5) found.push(`${e.textContent.trim().slice(0, 30)}: ${ratio.toFixed(2)}`);
            }
            return found;
        });
        assert.deepEqual(low, []);
        return [p];
    },
    async 'zoomed to 200 % and 400 % nothing is lost sideways'() {
        const pages = [];
        for (const [width, height] of [[683, 384], [320, 256]]) {   // 1366 × 768 at 200 %, 1280 × 1024 at 400 %
            const p = await open({ viewport: { width, height } }); pages.push(p); assert.ok(await fits(p));
            await click(p, 'No me acuerdo'); await until(p, '¿Por dónde entraba la luz?'); assert.ok(await fits(p));
            await p.click('#help'); assert.ok(await p.evaluate(() => { const d = document.getElementById('guide'), r = d.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && d.scrollWidth <= d.clientWidth; }));
            await p.keyboard.press('Escape'); assert.equal(await p.evaluate(() => document.activeElement.id), 'help');
        }
        return pages;
    },
    async 'with reduced motion nothing on the page is animated'() {
        const p = await open({ ...phone('iPhone 13'), reducedMotion: 'reduce' }); await tap(p, tableAt(13)); await until(p, '¿Por dónde entraba la luz?');
        assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
        return [p];
    },
    async 'broken link, language change halfway, sideways and small screens'() {
        const p = await open(phone('iPhone 13'), '#1p-abc');
        assert.equal(await head(p), 'A este enlace le falta una parte'); await click(p, 'Empezar una cocina'); await until(p, '¿Dónde estaba la mesa?');
        await drag(p, [160, 300], tableAt(7)); await until(p, '¿Por dónde entraba la luz?'); await p.click('#language'); assert.equal(await head(p), 'Where did the light come in?'); assert.ok((await pixels(p)).gold > 50);
        const pages = [p];
        for (const [width, height] of [[320, 568], [375, 667], [390, 664], [430, 932], [667, 375], [844, 390], [768, 1024], [1366, 768], [1920, 1080]]) {
            const q = await open({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
            assert.ok(await fits(q), `${width} overflows`);
            const small = await q.evaluate(() => [...document.querySelectorAll('header button, #actions button')].filter((b) => { const r = b.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length);
            assert.equal(small, 0);
            const box = await q.locator('#board').boundingBox(); assert.ok(box.y + box.height <= height + 1, `${width}×${height}: board ends at ${box.y + box.height}`);
            await tap(q, tableAt(13)); await until(q, '¿Por dónde entraba la luz?');
            if (width === 320) for (const change of ['es', 'en']) {
                const last = await q.locator('#actions button').last().boundingBox(); assert.ok(last.y + last.height <= height, `${change}: the last button ends at ${last.y + last.height}`);
                await q.click('#language');
            }
            pages.push(q);
        }
        return pages;
    }
};

server.listen(0, async () => {
    base = `http://localhost:${server.address().port}/`;
    browser = await engine.launch();
    let failed = 0;
    for (const [name, run] of Object.entries(tests)) {
        if (only && !name.includes(only)) continue;
        try { const pages = await run(); assert.deepEqual(pages.flatMap((p) => p.problems), []); console.log('ok   ', name); } catch (e) { failed++; console.log('FAIL ', name, '\n      ', String(e.stack).split('\n').slice(0, 6).join('\n       ')); }
        for (const c of browser.contexts()) await c.close();
    }
    await browser.close(); server.close();
    console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
});
