import { WINDOWS, NO_WINDOW, spot, isValid, compare, newId, inviteLink, replyLink, pairLink, readLink } from './memory.js';
import { drawKitchen, ROOM, tableCentre, windowCentre, seatCentre, nearestTable, nearestWindow, nearestSeat } from './kitchen.js';
import { WORDS, QUESTION, pickLanguage } from './words.js';
import { recall, keep, forget, saveGame, loadGame, connect } from './store.js';


const $ = (id) => document.getElementById(id);
const board = $('board'), canvas = $('canvas'), spots = $('spots');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let lang = pickLanguage(location.search, navigator.languages || [navigator.language]);
let w = WORDS[lang];

// how: 'start' the first person · 'pass' second person on the same phone · 'remote' second person
// through an invitation · 'redo' first person whose drawing is not on this phone.
const fresh = () => ({ view: 'table', turn: 'a', how: 'start', id: null, a: null, b: null, draft: { table: 0, window: 0, seat: 0 }, before: null });
let game = fresh(), sending = false, revision = 0;

// ---- Going from one view to the next -------------------------------------------------------
// The drawings live in this tab, not in the address: an address stays in the history after they are erased.
// If the browser keeps nothing, a link that arrived stays where it was, so that a reload still opens it.
const clean = () => history.replaceState(null, '', location.pathname + location.search);
function settle() { if (saveGame({ ...game, hash: '' })) clean(); }

const BACK = { window: 'table', seat: 'window', invite: 'mine' };

function go(view, change = {}) {
    Object.assign(game, change, { view });
    sending = false;
    if (view !== 'print') dropPrint();
    if (view === 'result') settle();
    else saveGame({ ...game, hash: location.hash });
    render();
    $('heading').focus({ preventScroll: true });
    scrollTo(0, 0);
}

function finish() {
    const memory = { ...game.draft };
    if (!isValid(memory)) return go('empty');
    if (game.how === 'start') { if (game.id) keep(game.id, memory); return go('mine', { a: memory, before: null }); }
    if (game.how === 'remote') return go('done', { b: memory, before: null });
    return go('check', { before: null });
}

function reveal(pair) {
    go('result', { ...pair, how: 'pair' });
    appear();
}

const blank = () => ({ table: 0, window: 0, seat: 0 });
const waitNote = () => (recall(game.id) ? w.waitP : w.noStore);
const secondTurn = (how) => go('table', { how, turn: 'b', draft: blank(), b: null });

// The second drawing is finished: only now do the two meet.
const together = () => reveal(game.how === 'pass' ? { a: game.a, b: game.draft } : { a: game.draft, b: game.b });
const edit = (memory) => () => go('table', { draft: { ...memory }, kept: { ...memory }, before: game.view });
const leaveEdit = () => go(game.before, { draft: { ...game.kept }, before: null });

function invite() {
    const id = game.id || newId();
    keep(id, game.a);
    go('invite', { id });
}

async function another() {
    if (['mine', 'pass'].includes(game.view) && !(game.id && recall(game.id)) && !await sure(w.lose, w.again, w.back)) return;
    clean();
    game = fresh();
    go('table');
}

function open() {
    const link = readLink(location.hash), saved = loadGame();
    if (saved && saved.hash === location.hash && link.kind !== 'pair' && saved.draft) {
        game = saved; delete game.hash;
        if (game.view === 'print') game.view = game.from;   // the image is made again on request
        return render();
    }
    game = fresh();
    if (link.kind === 'broken') game.view = 'broken';
    if (link.kind === 'invite') { const mine = recall(link.id); Object.assign(game, { id: link.id }, mine ? { view: 'own', a: mine } : { view: 'welcome', turn: 'b', how: 'remote' }); }
    if (link.kind === 'reply') {
        const mine = recall(link.id);
        if (mine) return reveal({ a: mine, b: link.b });
        Object.assign(game, { view: 'redo', how: 'redo', b: link.b, id: link.id });
        settle();
    }
    if (link.kind === 'pair') { Object.assign(game, { view: 'result', how: 'pair', a: link.a, b: link.b }); settle(); render(); return appear(); }
    render();
}

// ---- Views ---------------------------------------------------------------------------------
// shows: which memories the board may draw. Anything else never reaches the page.
// An invitation opens in the language it was written in. An answer opens in the reader's own.
const url = (hash) => location.origin + location.pathname + (hash.startsWith('#1i-') ? '?lang=' + lang : '') + hash;
const same = (field) => game.draft[field] > 0 && [field === 'window' && game.draft.window === NO_WINDOW ? w.sameNone : w.same, () => mark(field, game.draft[field]), 'main'];
const touches = () => matchMedia('(pointer: coarse)').matches;
const VIEWS = {
    table: () => ({ step: 1, head: w.tableH, text: game.turn === 'b' ? w.tablePB : w.tableP, live: 'table', shows: 'draft', actions: [same('table'), [w.forgot, () => mark('table', 0)], game.before && [w.back, leaveEdit]] }),
    window: () => ({ step: 2, head: w.windowH, text: game.draft.table ? w.windowP : w.lastLight, live: 'window', shows: 'draft', actions: [same('window'), [w.noWindow, () => mark('window', NO_WINDOW)], [w.forgot, () => mark('window', 0)], [w.back, back]] }),
    seat: () => ({ step: 3, head: w.seatH, text: w.seatP, live: 'seat', shows: 'draft', actions: [same('seat'), [w.forgot, () => mark('seat', 0)], [w.back, back]] }),
    empty: () => ({ head: w.emptyH, text: w.emptyP, actions: [[w.emptyGo, () => go('table'), 'main']] }),
    mine: () => ({ head: w.mineH, text: w.mineP, shows: 'a', actions: [[w.invite, invite, 'main'], [w.pass, () => go('pass')], [w.print, () => openPrint('mine')], [w.edit, edit(game.a)], [w.again, another]] }),
    invite: () => ({ head: w.inviteH, text: recall(game.id) ? w.inviteP : w.noStore, shows: 'a', actions: [[w.share, () => send(w.inviteText, inviteLink(game.id), waitNote()), 'main'], [w.copy, () => copy(inviteLink(game.id), waitNote())], [w.back, back], [w.again, another]] }),
    pass: () => ({ head: w.passH, text: w.passP, actions: [[w.passGo, () => secondTurn('pass'), 'main'], [w.again, another]] }),
    check: () => ({ head: w.checkH, text: w.checkP, shows: 'draft', actions: [[w.checkGo, together, 'main'], [w.edit, edit(game.draft)]] }),
    welcome: () => ({ head: w.welcomeH, text: w.welcomeP, actions: [[w.welcomeGo, () => secondTurn('remote'), 'main']] }),
    own: () => ({ head: w.ownH, text: w.ownP, actions: [[w.ownSee, () => { clean(); go('mine', { how: 'start' }); }, 'main'], [w.ownAnswer, () => secondTurn('pass')]] }),
    done: () => ({ head: w.doneH, text: w.doneP, shows: 'b', actions: [[w.reply, () => send(w.replyText, replyLink(game.id, game.b)), 'main'], [w.copy, () => copy(replyLink(game.id, game.b))], [w.print, () => openPrint('done')], [w.edit, edit(game.b)]] }),
    redo: () => ({ head: w.redoH, text: w.redoP, actions: [[w.redoGo, () => go('table', { draft: blank() }), 'main']] }),
    result: () => ({ head: w[compare(game.a, game.b)], ask: w[QUESTION[compare(game.a, game.b)]], shows: 'ab', legend: true, actions: [[w.sharePair, () => send(w.pairText, pairLink(game.a, game.b)), 'main'], [w.printPair, () => openPrint('result')], [w.list, listMarks], [w.again, another]] }),
    print: () => ({ head: w.printH, text: touches() ? w.printP : w.printMouse, print: true, actions: [[w.save, savePrint, 'main'], [w.back, () => go(game.from)]] }),
    broken: () => ({ head: w.brokenH, text: w.brokenP, actions: [[w.start, another, 'main']] })
};
function back() { go(BACK[game.view]); }

function render() {
    revision++;
    sending = false;
    $('link').value = '';
    $('marks').replaceChildren();
    const v = VIEWS[game.view]();
    document.documentElement.lang = lang;
    document.title = w.title;
    $('name').textContent = w.title;
    $('help').setAttribute('aria-label', w.help);
    $('language').textContent = w.other; $('language').setAttribute('aria-label', w.otherLabel); $('language').lang = lang === 'es' ? 'en' : 'es';
    $('step').textContent = v.step ? (game.turn === 'b' ? w.second + ' · ' : '') + w.step(v.step, v.live === 'window' && !game.draft.table ? 2 : 3) : '';
    $('heading').textContent = v.head;
    $('text').textContent = v.text || '';
    $('ask').textContent = v.ask || '';
    $('note').textContent = '';
    $('link').hidden = $('marks').hidden = true;
    $('actions').replaceChildren(...v.actions.filter(Boolean).map(([label, act, kind]) => {
        const b = document.createElement('button');
        b.textContent = label; b.className = kind || ''; b.onclick = act;
        return b;
    }));
    $('legend').hidden = !v.legend;
    $('legend').replaceChildren(...(v.legend ? [['a', w.first], ['b', w.answer]].map(([who, name]) => Object.assign(document.createElement('span'), { className: who, textContent: name })) : []));
    board.hidden = !!v.print;
    $('print').hidden = !v.print || !$('print').src;
    prepareBoard(v);
}

// ---- The board -----------------------------------------------------------------------------
let live = null, shown = {}, show = { a: 1, b: 1 }, ghost = null, busy = false, turnId = 0;
let eye = { x: 160, y: 160, zoom: 1 }, target = eye;

function describe(m) {
    const place = WINDOWS[m.window];
    return {
        table: m.table ? w.place(spot(m.table)) : w.blank,
        window: place ? `${w.walls[place.wall]}, ${w.along[place.wall][place.at]}` : m.window === NO_WINDOW ? w.none : w.blank,
        seat: m.seat ? w.seats[m.seat] : w.blank
    };
}
const sentence = (m) => { const d = describe(m); return `${w.table}: ${d.table}. ${w.window}: ${d.window}. ${w.seat}: ${d.seat}.`; };

function prepareBoard(v) {
    turnId++; busy = false;
    live = v.live || null;
    ghost = null; show = { a: 1, b: 1 };
    shown = v.shows === 'draft' ? { [game.turn]: { ...game.draft } } : v.shows === 'a' ? { a: game.a } : v.shows === 'b' ? { b: game.b } : v.shows === 'ab' ? { a: game.a, b: game.b } : {};
    if (live) for (const later of { table: ['table', 'window', 'seat'], window: ['window', 'seat'], seat: ['seat'] }[live]) shown[game.turn][later] = 0;
    canvas.setAttribute('aria-label', [w.board, shown.a && !live && `${w.first}: ${sentence(shown.a)}`, shown.b && !live && `${w.answer}: ${sentence(shown.b)}`].filter(Boolean).join(' '));
    const near = live === 'seat' && tableCentre(game.draft.table);
    waiting();
    look(near ? { x: near.x, y: near.y, zoom: 2.5 } : { x: 160, y: 160, zoom: 1 });
    board.classList.toggle('live', !!live);
    spots.className = live || '';
    spots.setAttribute('aria-label', live ? w[live] : '');
    spots.replaceChildren(...(live ? places().map(button) : []));
}

// The table waits in the doorway and the chair to one side, ready to be carried in.
// When correcting, each thing is where it was left.
function waiting() {
    const { table, window, seat } = game.draft;
    ghost = null;
    if (live === 'table' && table) { ghost = { who: game.turn, table: true, ...tableCentre(table) }; return; }
    if (live === 'seat' && seat) { ghost = { who: game.turn, chair: true, seat, near: table }; return; }
    if (live === 'window' && WINDOWS[window]) ghost = { who: game.turn, window };
    if (live === 'table') ghost = { who: game.turn, table: true, x: 160, y: 300 };
    if (live === 'seat') { const c = tableCentre(game.draft.table); ghost = { who: game.turn, chair: true, x: c.x + 47, y: c.y + 49 }; }
}

function places() {
    if (live === 'table') return Array.from({ length: 25 }, (_, i) => ({ n: i + 1, ...tableCentre(i + 1), label: w.place(spot(i + 1)), w: 48, h: 48 }));
    if (live === 'window') return Array.from({ length: 11 }, (_, i) => {
        const p = windowCentre(i + 1), side = WINDOWS[i + 1].wall, tall = side === 'left' || side === 'right';
        return { n: i + 1, x: Math.min(298, Math.max(22, p.x)), y: Math.min(298, Math.max(22, p.y)), label: describe({ window: i + 1 }).window, w: tall ? 44 : 66, h: tall ? 66 : 44, tall };
    });
    const c = tableCentre(game.draft.table);
    return [1, 2, 3, 4].map((n) => ({ n, ...seatCentre(c, n, 31), label: w.seats[n], w: 34, h: 34 }));
}

function button(p, i) {
    const b = document.createElement('button'), at = (n, k) => ((n - target[k]) * target.zoom / ROOM + 0.5) * 100 + '%';
    b.style.left = at(p.x, 'x'); b.style.top = at(p.y, 'y');
    b.style.width = p.w * target.zoom / ROOM * 100 + '%'; b.style.height = p.h * target.zoom / ROOM * 100 + '%';
    b.setAttribute('aria-label', p.label);
    b.dataset.n = p.n; b.tabIndex = i ? -1 : 0;
    if (game.draft[live] === p.n) b.setAttribute('aria-current', 'true');
    if (p.tall) b.className = 'tall';
    b.onclick = () => { if (performance.now() - lifted > 500) mark(live, p.n); };   // keyboards and screen readers; fingers go through the board
    return b;
}

// Arrows move to the nearest place in that direction. They never choose.
spots.addEventListener('keydown', (e) => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir || !e.target.dataset.n) return;
    e.preventDefault();
    const from = e.target.getBoundingClientRect(), mid = (r) => [r.x + r.width / 2, r.y + r.height / 2], [x, y] = mid(from);
    let best = null, least = Infinity;
    for (const b of spots.children) {
        const [bx, by] = mid(b.getBoundingClientRect()), ahead = (bx - x) * dir[0] + (by - y) * dir[1], aside = Math.abs((bx - x) * dir[1]) + Math.abs((by - y) * dir[0]);
        if (ahead > 4 && ahead + aside * 2 < least) { least = ahead + aside * 2; best = b; }
    }
    if (best) { e.target.tabIndex = -1; best.tabIndex = 0; best.focus(); }
});

function mark(field, value) {
    if (busy || !VIEWS[game.view]().live) return;
    busy = true;
    game.draft[field] = value;
    if (field === 'table' && !value) game.draft.seat = 0;
    ghost = null; spots.classList.add('busy');
    shown[game.turn] = { ...shown[game.turn], [field]: value };
    draw();
    const next = field === 'table' ? 'window' : field === 'window' && game.draft.table ? 'seat' : null, mine = turnId;
    setTimeout(() => { if (mine !== turnId) return; next ? go(next) : finish(); }, value && !calm.matches ? 420 : 60);
}

// One finger: press, carry, let go. A tap is a very short carry.
let finger = null, lifted = -1000;
function room(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.x) / r.width - 0.5) * ROOM / target.zoom + target.x, y: ((e.clientY - r.y) / r.height - 0.5) * ROOM / target.zoom + target.y };
}
function choice(p) {
    if (p.x < target.x - 176 / target.zoom || p.x > target.x + 176 / target.zoom || p.y < target.y - 176 / target.zoom || p.y > target.y + 176 / target.zoom) return 0;
    return live === 'table' ? nearestTable(p.x, p.y) : live === 'window' ? nearestWindow(p.x, p.y) : nearestSeat(tableCentre(game.draft.table), p.x, p.y);
}
function carry(e) {
    const p = room(e), n = choice(p);
    finger.n = n;
    spots.classList.toggle('busy', !!n);
    if (!n) waiting();
    else if (live === 'table') ghost = { who: game.turn, table: true, x: p.x, y: p.y, on: n };
    else if (live === 'window') ghost = { who: game.turn, window: n };
    else ghost = { who: game.turn, chair: true, seat: n, near: game.draft.table };
    draw();
}
board.addEventListener('pointerdown', (e) => {
    if (!live || busy || finger || (e.pointerType === 'mouse' && e.button)) return;
    finger = { id: e.pointerId, n: 0 };
    try { board.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    carry(e);
});
board.addEventListener('pointermove', (e) => { if (finger && finger.id === e.pointerId) carry(e); });
board.addEventListener('pointerup', (e) => {
    if (!finger || finger.id !== e.pointerId) return;
    carry(e);
    const { n } = finger; finger = null; lifted = performance.now();
    if (n) mark(live, n); else { spots.classList.remove('busy'); draw(); }
});
board.addEventListener('pointercancel', (e) => {
    if (!finger || finger.id !== e.pointerId) return;
    finger = null; lifted = performance.now(); spots.classList.remove('busy'); waiting(); draw(); });

function draw() {
    const size = Math.round(canvas.clientWidth * Math.min(3, devicePixelRatio || 1));
    if (!size) return;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d'), k = size / ROOM * eye.zoom;
    ctx.setTransform(k, 0, 0, k, size / 2 - eye.x * k, size / 2 - eye.y * k);
    drawKitchen(ctx, { a: shown.a, b: shown.b, show, ghost });
}
new ResizeObserver(draw).observe(canvas);

function animate(ms, step) {
    const mine = turnId, start = performance.now();
    if (calm.matches) { step(1); return draw(); }
    const tick = (now) => {
        if (mine !== turnId) return;
        const t = Math.min(1, Math.max(0, (now - start) / ms));
        step(t); draw();
        if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
}
const ease = (t) => 1 - (1 - t) ** 3;
function look(to) {
    const from = eye; target = to;
    if (from.zoom === to.zoom) { eye = to; return draw(); }
    animate(320, (t) => { const e = ease(t); eye = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, zoom: from.zoom + (to.zoom - from.zoom) * e }; });
}
// The first light comes in, then the other one.
function appear() {
    show = { a: 0, b: 0 };
    animate(2300, (t) => { show = { a: ease(Math.min(1, t / 0.42)), b: ease(Math.min(1, Math.max(0, (t - 0.5) / 0.5))) }; });
}

function listMarks() {
    const box = $('marks');
    box.hidden = !box.hidden;
    box.replaceChildren(...[['a', w.first, game.a], ['b', w.answer, game.b]].map(([who, name, m]) => {
        const col = document.createElement('div'), h = document.createElement('h2'), dl = document.createElement('dl'), d = describe(m);
        h.className = who; h.textContent = name;
        for (const key of ['table', 'window', 'seat']) dl.append(Object.assign(document.createElement('dt'), { textContent: w[key] }), Object.assign(document.createElement('dd'), { textContent: d[key] }));
        col.append(h, dl);
        return col;
    }));
    if (!box.hidden) box.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
}

// ---- Sending -------------------------------------------------------------------------------
async function send(text, hash, after = '') {
    if (sending) return;
    const ticket = revision;
    if (!navigator.share) return copy(hash, after);
    sending = true;
    try {
        await navigator.share({ text, url: url(hash) });
        if (ticket === revision) $('note').textContent = after;
    } catch (e) {
        if (ticket === revision && e.name !== 'AbortError') await copy(hash, after);
    } finally { if (ticket === revision) sending = false; }
}
async function copy(hash, after = '') {
    const ticket = revision;
    try {
        await navigator.clipboard.writeText(url(hash));
        if (ticket === revision) $('note').textContent = w.copied + ' ' + after;
    } catch {
        if (ticket !== revision) return;
        $('note').textContent = [w.manual, after].filter(Boolean).join(' ');
        const field = $('link');
        field.value = url(hash); field.hidden = false; field.setAttribute('aria-label', w.manual);
        field.focus(); field.select();
    }
}

// ---- The print -----------------------------------------------------------------------------
let print = null, printJob = 0;
function dropPrint() { printJob++; if (print) URL.revokeObjectURL(print.src); print = null; $('print').alt = ''; $('print').removeAttribute('src'); $('print').hidden = true; }

async function openPrint(from) {
    go('print', { from });
    dropPrint();
    const job = printJob, save = $('actions').firstChild, both = from === 'result';
    const a = from === 'done' ? null : game.a, b = from === 'mine' ? null : game.b;
    save.disabled = true; $('note').textContent = w.printBusy;
    try {
        const { makePrint } = await import('./print.js');
        if (job !== printJob) return;
        const blob = await makePrint({ a, b, title: w.title, sentence: both ? w[compare(a, b)] : w.mineH, legendA: both ? w.first : w.only, legendB: both ? w.answer : w.only });
        if (job !== printJob) return;
        print = { file: new File([blob], `${lang === 'es' ? 'la-misma-cocina' : 'the-same-kitchen'}.png`, { type: 'image/png' }), src: URL.createObjectURL(blob) };
        $('print').src = print.src; $('print').hidden = false;
        $('print').alt = [w.printAlt, a && `${both ? w.first : w.only}: ${sentence(a)}`, b && `${both ? w.answer : w.only}: ${sentence(b)}`].filter(Boolean).join('. ');
        save.disabled = false; $('note').textContent = '';
    } catch { if (job === printJob) $('note').textContent = w.printFail; }
}
async function savePrint() {
    if (!print) return;
    if (touches() &&   // on a phone, the share sheet is what leads to Photos
        navigator.canShare && navigator.canShare({ files: [print.file] })) {
        try { return await navigator.share({ files: [print.file] }); } catch (e) { if (e.name === 'AbortError') return; }
    }
    Object.assign(document.createElement('a'), { href: print.src, download: print.file.name }).click();
}

// ---- Around the game -----------------------------------------------------------------------
$('language').onclick = () => {
    lang = lang === 'es' ? 'en' : 'es'; w = WORDS[lang];
    const q = new URLSearchParams(location.search); q.set('lang', lang);
    history.replaceState(null, '', `${location.pathname}?${q}${location.hash}`);
    if (game.view === 'print') openPrint(game.from); else render();
};
$('name').onclick = () => { if (['result', 'broken', 'mine', 'invite'].includes(game.view)) another(); };
$('help').onclick = () => {
    $('guide-title').textContent = w.helpH;
    $('guide-list').replaceChildren(...w.helpList.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
    $('guide-privacy').textContent = w.privacy; $('forget').textContent = w.forget;
    $('by').textContent = w.by; $('code').textContent = w.code; $('guide-close').textContent = w.close;
    $('guide').showModal();
    $('guide-title').focus(); $('guide').scrollTop = 0;   // open at the top on small screens
};
$('guide-close').onclick = () => $('guide').close();
$('forget').onclick = async () => {
    if (!await sure(w.forgetAsk, w.yes, w.no)) return;
    $('guide').close();
    startOver();
    document.body.inert = true;
    try {
        if (!await forget()) {
            $('note').textContent = w.eraseError;
            const again = document.createElement('button');
            again.className = 'plain under'; again.textContent = w.retryErase;
            again.onclick = () => $('forget').click();
            $('actions').append(again);
        }
    } finally { document.body.inert = false; }
};
function startOver() { finger = null; dropPrint(); clean(); game = fresh(); render(); }
// Our own question: some in-app browsers answer No to confirm() without showing it.
function sure(question, yes, no) {
    const box = $('sure');
    $('sure-text').textContent = question; $('sure-yes').textContent = yes; $('sure-no').textContent = no;
    box.returnValue = ''; box.showModal();
    return new Promise((done) => box.addEventListener('close', () => done(box.returnValue === 'yes'), { once: true }));
}
$('sure-yes').onclick = () => $('sure').close('yes');
$('sure-no').onclick = () => $('sure').close();
const checkStorage = await connect(() => {
    for (const box of ['sure', 'guide']) if ($(box).open) $(box).close();
    startOver();
});
addEventListener('hashchange', (e) => { if (new URL(e.newURL).hash === location.hash) open(); });   // otherwise it was already read and cleaned
addEventListener('popstate', open);
// Keep the previous image covered when a suspended tab comes back.
addEventListener('pagehide', () => { document.body.dataset.checking = ''; });
addEventListener('pageshow', async (e) => {
    if (!e.persisted) return;
    if (!loadGame() && !location.hash) startOver();
    try { await checkStorage(); open(); }
    finally { delete document.body.dataset.checking; }
});
addEventListener('kitchen-ready', draw, { once: true });
document.fonts?.ready.then(draw);
open();
