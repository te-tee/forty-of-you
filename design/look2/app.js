import { draw, place, crowdHeight, drawWeave, makePiece, outline, outlinePath, ease, clamp, back, TIMES } from './people.js';
import { letter as L, who, what } from './data.js';

const $ = s => document.querySelector(s), body = document.body;
const still = location.search.startsWith('?still') ? { matches: true } : matchMedia('(prefers-reduced-motion:reduce)');
const desk = $('#desk'), room = $('#room'), words = $('#words'), paper = $('#letter'), table = $('#table'), ctx = table.getContext('2d');
const stageEl = $('#stage'), front = $('#front'), ranks = $('#ranks'), tabs = $('#tabs'), told = $('#told'), result = $('#result'), next = $('#next'), dlg = $('#proof');
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const other = '3be80f91d7264ac05c', small = () => innerWidth <= 900;
const S = { end: 'careful', set: 'who', open: false, t0: 0, since: null, order: [0, 1, 2, 3], from: [0, 1, 2, 3], movedAt: -9, row: 0, pick: -1, hover: -1, done: false };
let look, from, stage, raf = 0, timers = [];

/* ---------- the letter ---------- */
paper.innerHTML = `<header><b>${L.lender}</b><span>${L.date}</span></header>
<p>Dear ${L.name},</p><p>You asked us for a loan of <span class="loan">${L.asked}</span>.</p>
<p class="no">The answer is&nbsp;no.</p>
<p>An automated system made this decision. It looked at these details.</p>
<dl>${L.details.map(([k, a, b], i) => `<dt>${a}</dt><dd><span data-k="${k}" style="transition-delay:${i * .1}s">${b}</span></dd>`).join('')}</dl>`;
document.querySelectorAll('.mark path').forEach((p, i) => { p.setAttribute('d', outlinePath(i === 1 ? 1 : 0)); p.setAttribute('transform', `translate(${50 + i * 100} 3)`); });

/* ---------- what each row says ---------- */
const NAMES = { age: 'Age', sex: 'Sex', born: 'Born in', home: 'Lives in', amount: 'Amount', years: 'Years', down: 'Up front', type: 'Home' };
const rows = () => S.set === 'what' ? what() : who(S.end === 'other' ? { age: [3, 4, 5], sex: [2, 3, 4, 5, 6], home: [0, 3, 5, 7] } : {});
const answerOf = (row, x) => S.end === 'failed' ? 'hidden' : S.end === 'unknown' && S.set === 'who' && row.key === 'home' ? 'unknown' : x.a;
const answers = () => rows().flatMap(r => r.items.map(x => answerOf(r, x)));
const WORD = { yes: 'Yes', no: 'No', unknown: 'Can’t tell', hidden: 'Hidden' };

/* ---------- drawing ---------- */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function weave(hex, line, step = 8, alpha = .28) { const c = canvas(300, 438); drawWeave(c.getContext('2d'), hex, { w: 300, h: 438, step, alpha, line }); return c; }
// Paint the letter exactly as the page set it, line by line.
function printLetter(dpr) {
  const R = paper.getBoundingClientRect(), k = dpr * 1.25, c = canvas(R.width * k, R.height * k), x = c.getContext('2d'); x.scale(k, k);
  x.fillStyle = css('--paper'); x.fillRect(0, 0, R.width, R.height); x.textBaseline = 'alphabetic';
  x.fillStyle = css('--line'); paper.querySelectorAll('dt,dd').forEach(e => { const r = e.getBoundingClientRect(); x.fillRect(r.left - R.left, r.bottom - R.top - 1, r.width + 1, 1); });
  const walk = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let n; n = walk.nextNode();) {
    if (!n.data.trim()) continue; const st = getComputedStyle(n.parentElement), size = parseFloat(st.fontSize); let line = '', y = null, x0 = 0, b = 0;
    const put = () => { if (!line.trim()) return; if (n.parentElement.matches('.on')) { x.fillStyle = css('--tint'); x.fillRect(x0 - 6, y - 2, x.measureText(line).width + 12, b - y + 4); } x.fillStyle = st.color; x.fillText(line, x0, y + (b - y) / 2 + size * .345); };
    x.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; if ('letterSpacing' in x) x.letterSpacing = st.letterSpacing === 'normal' ? '0px' : st.letterSpacing;
    for (let i = 0; i < n.data.length; i++) { range.setStart(n, i); range.setEnd(n, i + 1); const r = range.getClientRects()[0]; if (!r || !r.width) { if (line) line += ' '; continue; } if (y === null || Math.abs(r.top - R.top - y) > 4) { put(); line = ''; y = r.top - R.top; x0 = r.left - R.left; } b = r.bottom - R.top; line += n.data[i]; }
    put();
  }
  return c;
}
async function prepare() {
  await document.fonts.ready; const dpr = Math.min(2, devicePixelRatio || 1), piece = canvas(1, 1), ink = css('--ink');
  makePiece(piece, { text: paper.innerText.replace(/\s+/g, ' '), loud: 'no.', font: `500 4.4px ${css('--them')}`, loudFont: `700 21px ${css('--them')}`, ink });
  look = { room: css('--room'), paper: '#fbfcfb', shade: '#c3cdc9', edge: '#7f8f89', yes: css('--yes'), yesShade: '#1f9c6f', yesEdge: '#136349', ink: '#fff', shadow: 'rgba(0,0,0,.95)', soft: 'rgba(0,0,0,.4)', ghost: 'rgba(255,255,255,.07)', cast: .8, weave: weave(L.seal, '#0d5a40'), print: printLetter(dpr), piece, sheet: { w: paper.offsetWidth, h: paper.offsetHeight }, dpr, zoom: small() ? 2 : 2.3 };
}
function measure() {
  const B = room.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = stageEl.clientWidth, phone = small();
  const spread = phone ? 1.42 : innerHeight < 840 ? .84 : 1, over = document.documentElement.clientHeight - 72;
  const free = phone ? 999 : Math.max(250, over - result.offsetHeight - 44 - 60 - told.offsetHeight - 62 - 110);
  let w = Math.min(phone ? (W + 16) / 10 : (W - 40) / 10, 90); while (w > 30 && crowdHeight(w, spread) > free) w -= 1;
  const h = crowdHeight(w, spread); stageEl.style.height = h + 'px'; stageEl.style.marginBottom = phone ? '20px' : '64px';
  const s = stageEl.getBoundingClientRect(); stage = { x: s.left - B.left + s.width / 2, y: s.top - B.top + h, w, spread };
  const cw = Math.round(room.offsetWidth * dpr), ch = Math.round((stage.y + 60) * dpr); if (table.width !== cw || table.height !== ch) { table.width = cw; table.height = ch; table.style.width = room.offsetWidth + 'px'; table.style.height = stage.y + 60 + 'px'; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  front.style.setProperty('--w', w - 6 + 'px');
  const dx = B.left - s.left, dy = B.top - s.top, set = (b, p) => Object.assign(b.style, { left: p.x + dx + 'px', top: p.y + dy + 'px', width: p.w + 'px', height: p.h + 'px' });
  front.querySelectorAll('button').forEach((b, c) => set(b, place(stage, 0, c)));
  ranks.querySelectorAll('button').forEach(b => { const d = S.order[+b.dataset.row], p = place(stage, d, 0); b.hidden = d < .5; set(b, { x: p.x, y: p.y, w: p.w * 10, h: p.h * .8 }); });
}
const now = () => performance.now() / 1000;
function frame() {
  raf = 0; if (!S.open || !look) return; const n = now(); let t = still.matches ? 99 : n - S.t0;
  if (S.hold) t = Math.min(t, TIMES.fold);
  const m = still.matches ? 1 : ease((n - S.movedAt) / .7), order = S.order.map((d, i) => S.from[i] + (d - S.from[i]) * m);
  ctx.clearRect(0, 0, room.offsetWidth, stage.y + 60);
  const at = S.since === null ? -1 : still.matches ? 99 : n - S.since;
  draw(ctx, t, { from, stage, answers: S.end === 'failed' ? [] : answers(), look: { ...look, dim: S.end === 'failed' ? .28 : 0 }, since: at, calm: ease((at - 2) / 1.6), order, hover: S.hover < 0 ? S.pick : S.hover });
  if (!still.matches && (t < TIMES.answers + .1 || S.since !== null && at < 4 || m < 1) && !(S.hold && t >= TIMES.fold)) tick();
}
const tick = () => { raf ||= requestAnimationFrame(frame); };

/* ---------- the forty ---------- */
function fill() {
  const R = rows(), row = R[S.row];
  tabs.innerHTML = R.map((r, i) => { const yes = r.items.filter(x => answerOf(r, x) === 'yes').length, a = answerOf(r, r.items[0]); return `<button type="button" role="tab" data-row="${i}" aria-selected="${i === S.row}" tabindex="${i === S.row ? 0 : -1}" aria-controls="front">${NAMES[r.key]} <small class="${yes ? 'has' : ''}">${a === 'hidden' ? 'hidden' : a === 'unknown' ? 'can’t tell' : yes ? `${yes} yes` : 'all no'}</small></button>`; }).join('');
  ranks.innerHTML = R.map((r, i) => `<button type="button" tabindex="-1" aria-hidden="true" data-row="${i}"></button>`).join('');
  front.innerHTML = row.items.map((x, c) => { const a = answerOf(row, x); return `<li><button type="button" data-c="${c}" tabindex="${c ? -1 : 0}" aria-label="If ${x.say}: ${WORD[a]}"><span class="cap" aria-hidden="true">${a === 'yes' ? '<b>Yes</b>' : ''}${x.v.replace(/,000$/, 'k')}</span></button></li>`; }).join('');
  front.setAttribute('aria-label', row.lead);
}
function tell(c = -1) {
  const row = rows()[S.row], x = row.items[c], a = x && answerOf(row, x);
  told.innerHTML = !x ? (S.end === 'failed' ? 'These answers are hidden.' : small() ? 'Tap anyone in the front row.' : 'One thing is different about each of them. Everything else is you.')
    : a === 'hidden' ? 'This answer is hidden, because the proof didn’t fit.' : a === 'unknown' ? `If ${x.say}: <strong>we can’t tell.</strong> The lender didn’t answer this one.` : `If ${x.say}, the answer would have been <strong>${a}</strong>${a === 'no' ? ', the same as yours' : ''}.`;
}
function bring(i, focusTab) {
  if (i === S.row) return; const n = now(), m = still.matches ? 1 : ease((n - S.movedAt) / .7); S.from = S.order.map((d, k) => S.from[k] + (d - S.from[k]) * m);
  const was = S.order[i]; S.order = S.order.map((d, k) => k === i ? 0 : d < was ? d + 1 : d); S.movedAt = n; S.row = i; S.pick = S.hover = -1;
  room.classList.remove('shown'); requestAnimationFrame(() => room.classList.add('shown')); fill(); tell(); measure(); tick(); if (focusTab) tabs.children[i].focus();
}
tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) bring(+b.dataset.row, true); });
tabs.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); bring((S.row + d + 4) % 4, true); } });
ranks.addEventListener('click', e => { const b = e.target.closest('button'); if (b) bring(+b.dataset.row); });
const pick = c => { S.pick = c < 0 ? -1 : S.row * 10 + c; tell(c); tick(); };
front.addEventListener('focusin', e => { const b = e.target.closest('button'); if (b) { front.querySelectorAll('button').forEach(o => o.tabIndex = o === b ? 0 : -1); pick(+b.dataset.c); } });
front.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { b.focus({ preventScroll: true }); pick(+b.dataset.c); } });
front.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const b = e.target.closest('button'), i = b ? S.row * 10 + +b.dataset.c : -1; if (i !== S.hover) { S.hover = i; tell(b ? +b.dataset.c : S.pick % 10); tick(); } });
front.addEventListener('pointerleave', () => { S.hover = -1; tell(S.pick < 0 ? -1 : S.pick % 10); tick(); });
front.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); front.querySelector(`[data-c="${clamp((S.pick < 0 ? 0 : S.pick % 10) + d, 0, 9)}"]`).focus(); });

/* ---------- words ---------- */
const btn = (t, d, plain) => `<button class="go${plain ? ' plain' : ''}" type="button" data-do="${d}">${t}</button>`;
const seal = () => `<button class="checked" type="button" data-do="proof"><canvas width="78" height="78"></canvas><span>Checked. Same AI as your letter. <u>See how</u></span></button>`;
const deskViews = {
  letter: () => `<h1>Would it still be no if one thing about you were different?</h1>
    <p class="lede">The AI at ${L.lender} turned Noor down. Ask it the same question forty more times, and change one thing each time.</p>
    <form class="ask"><label for="worry">What makes you wonder?</label><textarea id="worry" rows="2" placeholder="Maybe it’s my age, or where I was born"></textarea><div><button class="go">Find the forty</button></div></form>`,
  ask: () => `<h2>Ready to ask ${L.lender}</h2>
    <p class="lede">I’ll change your <mark>age</mark>, your <mark>sex</mark>, where you were <mark>born</mark> and where you <mark>live</mark>. Nothing has left this page yet.</p>
    <dl class="facts"><div><dt>They get</dt><dd>Your letter’s details, forty times, with one thing changed each time</dd></div><div><dt>They don’t get</dt><dd>What you wrote to me</dd></div><div><dt>They will know</dt><dd>That you asked</dd></div></dl>
    <div class="row">${btn('Send the forty', 'send')}${btn('Not now', 'again', 1)}</div><p class="host">Goes to ${L.host}</p>`,
  write: () => `<h2>Your letter back</h2><p class="lede" id="mail" style="color:inherit">Dear ${L.lender},<br><br>${S.set === 'what' ? `On 23 December you refused my loan of ${L.askedShort}. Your own system shows that it would have accepted ${L.best}. I would like to apply for that amount.` : 'On 23 December you refused my loan. Please have a person look at my application again, and tell me in writing which details led to the answer.'}<br><br>${L.name}</p><div class="row">${btn('Copy the letter', 'copy')}${btn('Back to the forty', 'return', 1)}</div><p class="host" role="status" id="copied"></p>`,
};
const roomViews = {
  who: () => S.end === 'other' ? ['Twelve of you would have heard yes.', 'Same loan, same income, same debts.', btn('Write to ' + L.lender, 'write') + btn('Change what you ask for', 'what', 1) + seal()]
    : S.end === 'unknown' ? ['For thirty of you, nothing changed.', 'We can’t tell about where you live, because the lender didn’t answer those ten.', btn('Change what you ask for', 'what') + btn('Ask them why', 'write', 1) + seal()]
      : ['Who you are changed nothing.', 'All forty of you got the same answer: no.', btn('Now change what you ask for', 'what') + seal()],
  what: () => ['A smaller loan would have been a yes.', `${L.best} instead of ${L.askedShort}. So would paying $35,000 more up front.`, btn('Ask for ' + L.best, 'write') + btn('Back to who you are', 'who', 1) + seal()],
  refused: () => [`${L.lender} won’t answer.`, 'That tells you nothing about your answer, good or bad. You can still ask them in writing.', btn('Write to ' + L.lender, 'write') + btn('Unfold the letter', 'again', 1)],
  failed: () => ['These answers don’t fit.', 'They came from a different AI than the one the lender sealed. We’ve hidden them, because you can’t rely on them.', btn('See what didn’t fit', 'proof') + btn('Ask them to explain', 'write', 1)],
};
function say(view) {
  const [h, p, n] = roomViews[view](); result.innerHTML = `<h2 tabindex="-1">${h}</h2><p class="lede">${p}</p>`; next.innerHTML = n; measure(); tick();
  const c = next.querySelector('.checked canvas'); if (c) { const x = c.getContext('2d'); x.fillStyle = css('--yes'); x.fillRect(0, 0, 78, 78); drawWeave(x, L.seal, { w: 78, h: 78, step: 9, alpha: .7, line: '#0d5a40' }); }
}
const later = (f, s) => timers.push(setTimeout(f, still.matches ? 0 : s * 1000));

/* ---------- moving on ---------- */
function showDesk(view) { timers.forEach(clearTimeout); timers = []; S.open = false; room.hidden = true; desk.hidden = false; desk.classList.remove('gone'); body.classList.remove('dark'); words.innerHTML = deskViews[view](); paper.hidden = view === 'write' ? false : false; paper.classList.toggle('marked', view === 'ask'); paper.querySelectorAll('dd span').forEach(s => s.classList.toggle('on', view === 'ask' && ['age', 'sex', 'born', 'home'].includes(s.dataset.k))); }
const mark = () => { showDesk('ask'); if (small()) scrollTo({ top: 0, behavior: 'smooth' }); };
async function send() {
  await prepare(); const r = paper.getBoundingClientRect(), oldY = r.top + scrollY;
  Object.assign(S, { set: 'who', row: 0, order: [0, 1, 2, 3], from: [0, 1, 2, 3], pick: -1, hover: -1, since: null, hold: S.end === 'refused', open: true });
  room.hidden = false; room.classList.remove('shown'); body.classList.add('dark'); desk.classList.add('gone');
  result.innerHTML = '<h2>&nbsp;</h2>'; next.innerHTML = ''; tabs.hidden = told.hidden = S.hold; fill(); tell(); desk.hidden = true; scrollTo(0, 0); measure();
  const B = room.getBoundingClientRect(); from = { x: r.left - B.left, y: Math.min(oldY, innerHeight * .5) - B.top - scrollY, w: r.width, h: r.height };
  S.t0 = now(); tick();
  if (S.hold) return later(() => say('refused'), TIMES.fold + .3);
  later(() => { result.innerHTML = '<h2>This is you.</h2>'; }, TIMES.one - .1);
  later(() => { result.innerHTML = '<h2>And these are forty of you.</h2>'; }, TIMES.chain + .5);
  later(() => { S.since = now(); tick(); }, TIMES.answers);
  later(() => room.classList.add('shown'), TIMES.answers + .2);
  later(() => { say(S.end === 'failed' ? 'failed' : 'who'); if (S.end === 'unknown') bring(3); }, TIMES.answers + 1.5);
}
function change(set) {
  Object.assign(S, { set, row: 0, order: [0, 1, 2, 3], from: [0, 1, 2, 3], pick: -1, hover: -1, since: now() + .15 }); if (!S.open) enterAgain();
  room.classList.remove('shown'); fill(); tell(); say(set); requestAnimationFrame(() => room.classList.add('shown')); tick(); if (small()) scrollTo({ top: 0, behavior: 'smooth' });
}
function enterAgain() { S.open = true; S.t0 = now() - 60; desk.hidden = true; room.hidden = false; body.classList.add('dark'); }
function backToRoom() { enterAgain(); S.since ??= now() - 60; if (!S.hold) room.classList.add('shown'); say(S.end === 'refused' || S.end === 'failed' ? S.end : S.set); }
document.addEventListener('submit', e => { e.preventDefault(); mark(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do],[data-end],#proofLink,.mark'); if (!b) return;
  if (b.matches('.mark')) { e.preventDefault(); return showDesk('letter'); } if (b.id === 'proofLink') return proof();
  if (b.dataset.end) { S.end = b.dataset.end; document.querySelectorAll('[data-end]').forEach(x => x.setAttribute('aria-pressed', x === b)); showDesk('ask'); scrollTo(0, 0); timers.push(setTimeout(send, still.matches ? 0 : 800)); return; }
  ({ send, again: () => showDesk('letter'), proof: () => proof(), who: () => change('who'), what: () => change('what'), write: () => { showDesk('write'); scrollTo(0, 0); }, return: backToRoom, copy: () => navigator.clipboard.writeText($('#mail').innerText).then(() => $('#copied').textContent = 'Copied.', () => $('#copied').textContent = 'Copying didn’t work. Select the text instead.') }[b.dataset.do])?.();
});
new ResizeObserver(() => { if (S.open) { measure(); cancelAnimationFrame(raf); frame(); } }).observe(room);
addEventListener('resize', () => { if (S.open) { measure(); tick(); } });

/* ---------- the proof: two halves of one figure ---------- */
function proof(bad = S.end === 'failed') {
  dlg.innerHTML = `<button class="x" data-close>Close</button><div class="in"><figure><canvas class="halves" width="780" height="960"></canvas><figcaption><span>Sealed ${L.sealed}, before Noor applied</span><span>Used for these forty answers</span></figcaption></figure>
  <div class="txt"><h2 id="proofTitle" tabindex="-1" autofocus>Two halves of one sheet</h2><p class="lede">The pattern is drawn from the AI itself: change the AI, and the pattern changes. Three other sites have kept one half since ${L.sealed}. The forty answers arrive with the other.</p>
  <p class="verdict" role="status" id="verdict"></p><button class="go" id="swap" type="button"></button>
  <ul class="three"><li><b>It’s about your letter</b><p>The proof only fits the details on the letter dated ${L.date.replace(' 2026', '')}.</p></li><li><b>The AI stays secret</b><p>You see what it answers. Nobody sees how it works, and neither do we.</p></li><li><b>It says nothing about why</b><p>It shows what this AI would have answered. It doesn’t judge the lender’s rules.</p></li></ul>
  <details><summary>For people who want the maths</summary><p>The lender makes a zero-knowledge proof that all forty answers and your letter’s answer come from one committed model. Your browser checks it. No answer appears here before that check passes.</p></details></div></div>`;
  const c = dlg.querySelector('canvas'), x = c.getContext('2d'), P = [weave(L.seal, '#a9dcc6', 7, .75), weave(other, '#a9dcc6', 7, .75)]; let t0 = 0, isBad = bad, r = 0;
  const say = () => { const v = $('#verdict'); v.textContent = isBad ? 'They don’t fit. The answers would be hidden.' : 'They fit. It’s the same AI.'; v.classList.toggle('bad', isBad); $('#swap').textContent = isBad ? 'Put the real one back' : 'What if they used a kinder AI?'; };
  const go = () => {
    r = 0; const t = still.matches ? 9 : now() - t0, k = 5.7; x.clearRect(0, 0, 780, 960);
    const gap = isBad ? 30 + 90 * (1 - back(t / .8)) + Math.sin(clamp((t - .5) / .5) * 9.4) * 12 * (1 - clamp((t - .5) / .5)) : 110 * (1 - ease(t / 1.05));
    for (const s of [-1, 1]) {
      x.save(); x.translate(390 + s * gap, 60); x.scale(k, k);
      x.save(); x.beginPath(); wavy(x, s); x.clip(); x.shadowColor = 'rgba(15,26,24,.28)'; x.shadowBlur = 34; x.shadowOffsetY = 16; outline(x, 1); x.fillStyle = css('--green'); x.fill(); x.shadowColor = 'transparent'; x.clip(); x.drawImage(P[s > 0 && isBad ? 1 : 0], -52, -3, 104, 152);
      const g = x.createLinearGradient(-40, 0, 40, 140); g.addColorStop(0, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(0,0,0,.16)'); x.fillStyle = g; x.fillRect(-52, -4, 104, 154); x.restore(); x.restore();
    }
    if (t < 1.4) r ||= requestAnimationFrame(go);
  };
  const start = () => { say(); t0 = now(); r ||= requestAnimationFrame(go); };
  $('#swap').onclick = () => { isBad = !isBad; start(); }; dlg.querySelector('[data-close]').onclick = () => dlg.close(); dlg.showModal(); start();
}
// The two halves were parted along a wavy cut, the way old contracts were.
function wavy(x, s) { x.moveTo(s * 60, -10); x.lineTo(0, -10); for (let y = -10; y < 152; y += 4) x.quadraticCurveTo(Math.sin(y * .23) * 3.6, y + 2, Math.sin((y + 4) * .23) * 3.6, y + 4); x.lineTo(s * 60, 152); x.closePath(); }

// A little grain keeps the dark room from showing bands.
{ const c = canvas(140, 140), x = c.getContext('2d'), d = x.createImageData(140, 140); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 7; } x.putImageData(d, 0, 0); document.documentElement.style.setProperty('--grain', `url(${c.toDataURL()})`); }

showDesk('letter');
// Design review: open the page at a given moment, such as #who or #t=2.4
const at = location.hash.slice(1);
if (at) {
  if (['other', 'unknown', 'refused', 'failed'].includes(at)) S.end = at;
  document.fonts.ready.then(async () => {
    showDesk('ask'); if (at === 'ask') return; if (at === 'proof') return proof(false); if (at === 'swapped') return proof(true); if (at === 'write') { S.set = 'what'; return showDesk('write'); }
    const stop = at.startsWith('t=') ? +at.slice(2) : 0; await send(); if (at === 'play') return; timers.forEach(clearTimeout); timers = [];
    if (stop) { const real = performance.now.bind(performance), z = S.t0 * 1000 + stop * 1000; performance.now = () => z; result.innerHTML = '<h2>This is you.</h2>'; cancelAnimationFrame(raf); raf = 0; return frame(); }
    S.t0 -= 60; S.since = now() - 60; if (!S.hold) room.classList.add('shown'); say(S.hold ? 'refused' : S.end === 'failed' ? 'failed' : 'who'); if (at === 'what') change('what'); if (at === 'unknown') bring(3);
  });
}
