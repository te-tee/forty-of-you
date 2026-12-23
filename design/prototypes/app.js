import { drawOpening, drawWeave, makeCloth, outline, outlinePath, delay, ease, clamp, back, TIMES } from './chain.js';
import { letter as L, who, what } from './data.js';

const $ = s => document.querySelector(s), still = location.search === '?still' ? { matches: true } : matchMedia('(prefers-reduced-motion:reduce)');
const stage = $('#main'), table = $('#table'), ctx = table.getContext('2d'), side = $('#side'), forty = $('#forty'), told = $('#told'), paper = $('#letter'), dlg = $('#proof');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COLS = 10, css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const other = '3be80f91d7264ac05c';
let S = { step: 'letter', set: 'who', end: 'careful', t0: 0, answerAt: null, focus: -1, hover: -1, open: false };
let look, from, cells = [], raf = 0;

/* ---------- the letter ---------- */
paper.innerHTML = `<header><b>${L.lender}</b><span>${L.date}</span></header>
<p>Dear ${L.name},</p>
<p>You asked us for a loan of <span class="loan">${L.asked}</span>.</p>
<p class="no">The answer is&nbsp;no.</p>
<p>An automated system made this decision. It looked at the details below.</p>
<dl>${L.details.map(([k, a, b], i) => `<dt>${a}</dt><dd><span data-k="${k}" style="transition-delay:${i * .12}s">${b}</span></dd>`).join('')}</dl>
<p class="tail">You may ask us what the system would have answered if any of these had been different.</p>
<p class="tail">${L.lender}, Lending</p>`;
document.querySelectorAll('.mark path').forEach((p, i) => { p.setAttribute('d', outlinePath(i === 1 ? 1 : 0)); p.setAttribute('transform', `translate(${50 + i * 100} 0)`); });

/* ---------- drawing ---------- */
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function weave(hex, line = css('--green-line')) { const c = canvas(300, 438); drawWeave(c.getContext('2d'), hex, { w: 300, h: 438, step: 9, alpha: .45, line }); return c; }
// Paint the letter exactly as the page set it, line by line.
function printLetter(dpr) {
  const R = paper.getBoundingClientRect(), k = dpr * 1.5, c = canvas(R.width * k, R.height * k), x = c.getContext('2d'); x.scale(k, k);
  x.fillStyle = css('--paper'); x.fillRect(0, 0, R.width, R.height); x.textBaseline = 'alphabetic';
  const tw = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let n; n = tw.nextNode();) {
    if (!n.data.trim() || !n.parentElement.offsetParent) continue;
    const st = getComputedStyle(n.parentElement), size = parseFloat(st.fontSize); let line = '', y = null, x0 = 0, b = 0;
    const put = () => { if (!line.trim()) return; if (parseFloat(st.backgroundSize) > 1 && /gradient/.test(st.backgroundImage)) { x.fillStyle = css('--pen'); x.fillRect(x0 - 5, y - 1, x.measureText(line).width + 10, b - y + 2); } x.fillStyle = st.color; x.fillText(line, x0, y + (b - y) / 2 + size * .345); };
    x.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; if ('letterSpacing' in x) x.letterSpacing = st.letterSpacing === 'normal' ? '0px' : st.letterSpacing;
    for (let i = 0; i < n.data.length; i++) { range.setStart(n, i); range.setEnd(n, i + 1); const r = range.getClientRects()[0]; if (!r || !r.width) { if (line) line += ' '; continue; } if (y === null || Math.abs(r.top - R.top - y) > 4) { put(); line = ''; y = r.top - R.top; x0 = r.left - R.left; } b = r.bottom - R.top; line += n.data[i]; }
    put();
  }
  return c;
}
function measure() {
  const B = stage.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  if (table.width !== Math.round(B.width * dpr) || table.height !== Math.round(B.height * dpr)) { table.width = Math.round(B.width * dpr); table.height = Math.round(B.height * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cells = [...forty.querySelectorAll('i')].map(e => { const r = e.getBoundingClientRect(); return { x: r.left - B.left, y: r.top - B.top, w: r.width }; });
  look && (look.dpr = 1);
}
async function prepare() {
  await document.fonts.ready; const dpr = Math.min(2, devicePixelRatio || 1);
  const cloth = canvas(1, 1), words = [...paper.querySelectorAll('p,dt,dd,b,header span')].map(e => e.textContent).join(' ');
  makeCloth(cloth, { text: words, loud: 'The answer is no.', font: `600 11px ${css('--them')}`, loudFont: `800 31px ${css('--them')}`, ink: css('--ink'), scale: 2 });
  look = { paper: css('--paper'), yes: css('--green'), ink: css('--ink'), shadow: 'rgba(120,30,60,.26)', ghost: 'rgba(255,255,255,.35)', print: printLetter(dpr), printInk: .78, cloth, weave: weave(L.seal), sheet: { w: paper.offsetWidth, h: paper.offsetHeight }, dpr: 1, zoom: innerWidth < 900 ? 1.9 : 2.3 };
}
function answers() { const g = groups(); return g.flatMap(r => r.items.map(x => S.end === 'unknown' && S.set === 'who' && r.key === 'home' ? 'unknown' : x.a)); }
const groups = () => S.set === 'what' ? what() : who(S.end === 'other' ? { age: [3, 4, 5], sex: [2, 3, 4, 5, 6], home: [0, 3, 5, 7] } : {});

function frame() {
  raf = 0; if (!S.open || !look) return;
  const t = S.hold ? Math.min(TIMES.fold + .02, (performance.now() - S.t0) / 1000) : (performance.now() - S.t0) / 1000;
  ctx.clearRect(0, 0, stage.clientWidth, stage.clientHeight);
  const done = still.matches || t > TIMES.answers;
  drawOpening(ctx, still.matches ? (S.hold ? TIMES.fold + .02 : 99) : t, { from, cells, cols: COLS, answers: S.blank ? [] : answers(), look: S.blank ? { ...look, cloth: null } : look, answerAt: S.blank ? null : S.answerAt, focus: S.focus, hover: S.hover, still: still.matches && !S.hold });
  const until = (S.answerAt ?? TIMES.answers) + 3.2;
  if (!still.matches && t < until) tick();
}
const tick = () => { raf ||= requestAnimationFrame(frame); };

/* ---------- the forty ---------- */
function drawForty() {
  let i = 0; const A = answers();
  forty.innerHTML = groups().map(g => `<section class="kind"><h3 id="g-${g.key}">${g.lead}</h3><ol aria-labelledby="g-${g.key}">${g.items.map(x => { const n = i++, a = A[n], word = S.blank ? 'hidden' : a === 'yes' ? 'Yes' : a === 'no' ? 'No' : 'Can’t tell'; return `<li><button type="button" data-i="${n}" tabindex="${n ? -1 : 0}" aria-label="If ${esc(x.say)}: ${word}"><i></i><span class="cap" style="--d:${delay(n, COLS) + .15}s"><span>${esc(x.v)}</span>${S.blank ? '' : `<b class="${a}">${word}</b>`}</span></button></li>`; }).join('')}</ol></section>`).join('');
}
function tell(i) {
  S.focus = i; const x = groups().flatMap(g => g.items)[i], a = answers()[i]; if (!x) return;
  told.innerHTML = S.blank ? 'This answer is hidden, because the proof didn’t fit.' : `If <mark>${esc(x.say)}</mark>, the answer would have been ${a === 'unknown' ? '… the lender’s AI doesn’t use this, so we can’t tell.' : `<strong>${a}</strong>${a === 'no' ? ', the same as yours.' : '.'}`}`;
  if (a === 'unknown' && !S.blank) told.innerHTML = `If <mark>${esc(x.say)}</mark>: we can’t tell. The lender didn’t answer this one.`;
  tick();
}
forty.addEventListener('focusin', e => { const b = e.target.closest('button'); if (b) { forty.querySelectorAll('button').forEach(o => o.tabIndex = o === b ? 0 : -1); tell(+b.dataset.i); } });
forty.addEventListener('pointermove', e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#forty button'), i = b ? +b.dataset.i : -1; if (i !== S.hover) { S.hover = i; if (i >= 0) tell(i); tick(); } });
forty.addEventListener('pointerleave', () => { S.hover = -1; tick(); });
forty.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLS, ArrowUp: -COLS }[e.key]; if (!d) return; e.preventDefault(); const n = clamp(S.focus + d, 0, 39); forty.querySelector(`[data-i="${n}"]`).focus(); });

/* ---------- the side ---------- */
const views = {
  letter: () => `<h1>Would it still be no if one thing about you were different?</h1>
    <p class="lede">${L.lender}’s AI turned Noor down. Ask it the same question forty more times, and change one thing each time.</p>
    <form class="wonder"><label for="worry">What makes you wonder?</label>
    <textarea id="worry" rows="2" placeholder="Maybe it’s my age, or where I was born"></textarea>
    <button class="go">Find the forty</button></form>`,
  ask: () => `<p class="lede" id="agent">I’ve marked what I’ll change: your <mark>age</mark>, your <mark>sex</mark>, where you were <mark>born</mark> and where you <mark>live</mark>. That makes forty of you. Nothing has left this page yet.</p>
    <div class="slip" role="group" aria-labelledby="slipT"><h2 id="slipT">Send these forty to ${L.lender}?</h2><p class="to">${L.host}</p>
    <dl><div><dt>They get</dt><dd>The details on your letter, forty times, with one thing changed each time.</dd></div><div><dt>They don’t get</dt><dd>What you wrote to me.</dd></div><div><dt>They will know</dt><dd>That you asked.</dd></div></dl>
    <div class="row"><button class="go" data-do="send">Send the forty</button><button class="go plain" data-do="back">Not now</button></div></div>`,
  wait: () => `<h2>This is you.</h2><p class="lede">One letter, folded and cut once.</p>`,
  who: () => S.end === 'other'
    ? `<h2>Twelve of you would have heard yes.</h2><p class="lede">Same loan, same income, same debts. Only your age, your sex or your neighbourhood was different.</p>${btn('Write to ' + L.lender, 'write')}${btn2('Now change what you ask for', 'what')}${seal()}`
    : S.end === 'unknown'
      ? `<h2>For thirty of you, nothing changed.</h2><p class="lede">We can’t tell for the other ten. ${L.lender} didn’t answer the ones about where you live.</p>${btn('Now change what you ask for', 'what')}${btn2('Ask them why', 'write')}${seal()}`
      : `<h2>Who you are changed nothing.</h2><p class="lede">All forty of you got the same answer: no. It wasn’t your age, your sex, where you were born or where you live.</p>${btn('Now change what you ask for', 'what')}${seal()}`,
  what: () => `<h2>A smaller loan would have been a yes.</h2>
    <div class="scale" style="--at:${L.bestAt}%" role="img" aria-label="Yes at ${L.best}. You asked for ${L.askedShort}."><div><b>Yes at ${L.best}</b></div><p><span></span><span>You asked for ${L.askedShort}</span></p></div>
    <p class="lede">So would paying $35,000 more up front. Taking longer to pay it back changed nothing.</p>${btn('Ask for ' + L.best, 'write')}${btn2('Back to who you are', 'who')}${seal()}`,
  refused: () => `<h2>${L.lender} won’t answer.</h2><p class="lede">So the letter stays folded, and we can’t say what the forty would have heard. That tells you nothing about your answer, good or bad. You can still ask them in writing.</p>${btn('Write to ' + L.lender, 'write')}${btn2('Unfold the letter', 'again')}`,
  failed: () => `<h2>These answers don’t fit.</h2><p class="lede">They didn’t come from the AI that ${L.lender} sealed before you applied. We’ve taken them off the page, because you can’t rely on them.</p>${btn('See what didn’t fit', 'proof')}${btn2('Ask them to explain', 'write')}`,
  write: () => `<div class="slip" style="margin-top:0"><h2>Your letter back</h2><p style="font-family:var(--them);font-size:16px">Dear ${L.lender},<br><br>${S.set === 'what' ? `On 23 December you refused my loan of ${L.askedShort}. Your own system shows that it would have accepted ${L.best}. I would like to apply for that amount.` : 'On 23 December you refused my loan. Please have a person look at my application again, and tell me in writing which details led to the answer.'}<br><br>${L.name}</p><div class="row"><button class="go" data-do="copy">Copy the letter</button><button class="go plain" data-do="${S.end === 'refused' || S.end === 'failed' ? S.end : S.set}">Back</button></div><p class="to" role="status" id="copied"></p></div>`,
};
const btn = (t, d) => `<div><button class="go" type="button" data-do="${d}">${t}</button></div>`, btn2 = (t, d) => `<div><button class="link" type="button" data-do="${d}" style="margin-top:8px">${t}</button></div>`;
const seal = () => `<button class="checked" type="button" data-do="proof"><canvas width="108" height="108"></canvas><span>Checked: these answers come from the AI ${L.lender} sealed on ${L.sealed}. <u>See how</u></span></button>`;
function show(step) {
  S.step = step; stage.dataset.step = step; side.innerHTML = views[step]();
  const c = side.querySelector('.checked canvas'); if (c) { const x = c.getContext('2d'); x.fillStyle = css('--green'); x.fillRect(0, 0, 108, 108); drawWeave(x, L.seal, { w: 108, h: 108, step: 7, alpha: .6, line: css('--green-line') }); }
}

/* ---------- moving on ---------- */
async function send() {
  await prepare(); measureLetter(); S.open = true; S.focus = S.hover = -1; S.set = 'who'; S.hold = S.end === 'refused'; S.blank = S.end === 'failed';
  drawForty(); stage.classList.add('gone'); show('wait');
  forty.hidden = told.hidden = S.hold; if (!S.hold) { paper.style.position = 'absolute'; paper.style.top = 0; paper.style.pointerEvents = 'none'; }
  forty.classList.remove('shown'); told.textContent = innerWidth < 900 ? 'Slide a finger along the chain.' : 'Point at anyone in the chain.';
  measure(); S.t0 = performance.now(); S.answerAt = TIMES.answers + .1; tick();
  if (innerWidth < 900) scrollTo({ top: 0, behavior: 'smooth' });
  const wait = still.matches ? 0 : (S.hold ? TIMES.fold : TIMES.answers) * 1000;
  setTimeout(() => forty.classList.add('shown'), wait); setTimeout(() => { if (S.step === 'wait') show(S.hold ? 'refused' : S.blank ? 'failed' : 'who'); }, wait + (still.matches ? 0 : S.hold ? 300 : 1500));
}
function measureLetter() { const B = stage.getBoundingClientRect(), r = paper.getBoundingClientRect(); from = { x: r.left - B.left, y: r.top - B.top, w: r.width, h: r.height }; }
function change(set) {
  S.set = set; S.focus = S.hover = -1; forty.classList.remove('shown'); drawForty(); measure(); told.textContent = innerWidth < 900 ? 'Slide a finger along the chain.' : 'Point at anyone in the chain.';
  S.t0 = performance.now() - 30000; S.answerAt = 30.35; tick(); requestAnimationFrame(() => forty.classList.add('shown'));
  if (innerWidth < 900) scrollTo({ top: 0, behavior: 'smooth' }); show(set);
}
function again() { S.open = false; stage.classList.remove('gone'); paper.removeAttribute('style'); paper.classList.remove('marked'); forty.hidden = told.hidden = true; ctx.clearRect(0, 0, 1e5, 1e5); show('letter'); }
document.addEventListener('submit', e => { e.preventDefault(); mark(); });
function mark() { paper.classList.add('marked'); paper.querySelectorAll('dd span').forEach(s => s.classList.toggle('on', ['age', 'sex', 'born', 'home'].includes(s.dataset.k))); show('ask'); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-do],[data-end],#proofLink,.mark'); if (!b) return;
  if (b.matches('.mark')) { e.preventDefault(); return again(); } if (b.id === 'proofLink') return proof();
  if (b.dataset.end) { S.end = b.dataset.end; document.querySelectorAll('[data-end]').forEach(x => x.setAttribute('aria-pressed', x === b)); again(); requestAnimationFrame(() => { mark(); setTimeout(send, still.matches ? 0 : 700); }); scrollTo({ top: 0 }); return; }
  const d = b.dataset.do; ({ send, back: again, again, proof, who: () => S.step === 'write' && S.set === 'who' ? show('who') : change('who'), what: () => S.step === 'write' ? show('what') : change('what'), write: () => show('write'), refused: () => show('refused'), failed: () => show('failed'), copy: () => navigator.clipboard.writeText(side.querySelector('.slip p').innerText).then(() => $('#copied').textContent = 'Copied.', () => $('#copied').textContent = 'Copying didn’t work. Select the text instead.') }[d])?.();
});
// The words beside the chain change the height of the page, so follow the stage itself, not only the window.
new ResizeObserver(() => { if (S.open) { measure(); cancelAnimationFrame(raf); frame(); } }).observe(stage);
addEventListener('resize', () => { if (S.open && S.step !== 'wait') { S.t0 = Math.min(S.t0, performance.now() - 20000); S.answerAt = Math.min(S.answerAt, 10); tick(); } });

/* ---------- the proof: two halves of one figure ---------- */
function proof(bad = S.end === 'failed') {
  dlg.innerHTML = `<button class="link x" data-close>Close</button><div class="in"><figure><canvas class="halves" width="860" height="1070"></canvas><figcaption><span>Sealed on ${L.sealed}, before Noor applied</span><span id="usedCap">Used for these forty answers</span></figcaption></figure>
  <div><h2 id="proofTitle">Two halves of one sheet</h2><p class="lede" style="margin-top:16px;max-width:33em">The pattern is drawn from the AI itself: change the AI, and the pattern changes. Three other sites have kept one half since ${L.sealed}. The forty answers arrive with the other.</p>
  <p class="verdict" role="status" id="verdict"></p>
  <ul class="three"><li><b>It’s about your letter</b><p>The proof only fits the details on the letter dated ${L.date.replace(' 2026', '')}.</p></li><li><b>The AI stays secret</b><p>You see what it answers. Nobody sees how it works, and neither do we.</p></li><li><b>It says nothing about why</b><p>It shows what this AI would have answered. It doesn’t judge the lender’s rules.</p></li></ul>
  <button class="go" id="swap" type="button"></button>
  <details><summary>For people who want the maths</summary><p>The lender makes a zero-knowledge proof that all forty answers and your letter’s answer come from one committed model. Your browser checks it. No answer appears here before that check passes.</p></details></div></div>`;
  const c = dlg.querySelector('canvas'), x = c.getContext('2d'), P = [weave(L.seal, css('--green')), weave(other, css('--green'))]; let t0 = 0, isBad = bad, r = 0;
  const words = () => { $('#verdict').textContent = isBad ? 'They don’t fit. The answers would be hidden.' : 'They fit. It’s the same AI.'; $('#swap').textContent = isBad ? 'Put the real one back' : 'What if they used a kinder AI?'; };
  const go = () => {
    r = 0; const t = still.matches ? 9 : (performance.now() - t0) / 1000, k = 6.5; x.clearRect(0, 0, 860, 1180);
    const gap = isBad ? 34 + 100 * (1 - back(t / .8)) + Math.sin(clamp((t - .5) / .5) * 9.4) * 16 * (1 - clamp((t - .5) / .5)) : 130 * (1 - ease(t / 1.05));
    for (const s of [-1, 1]) { x.save(); x.translate(430 + s * gap, 90); x.scale(k, k); x.save(); x.beginPath(); wavy(x, s); x.clip(); outline(x, 1); x.fillStyle = css('--table'); x.fill(); x.clip(); x.drawImage(P[s > 0 && isBad ? 1 : 0], -52, 0, 104, 152); if (s > 0) { x.fillStyle = 'rgba(11,42,36,.07)'; x.fillRect(-52, 0, 104, 150); } x.restore(); x.restore(); }
    if (t < 1.4) r ||= requestAnimationFrame(go);
  };
  const start = () => { words(); t0 = performance.now(); r ||= requestAnimationFrame(go); };
  $('#swap').onclick = () => { isBad = !isBad; start(); }; dlg.querySelector('[data-close]').onclick = () => dlg.close(); dlg.showModal(); start();
}
// The two halves were parted along a wavy cut, the way old contracts were.
function wavy(x, s) { x.moveTo(s * 60, -6); x.lineTo(0, -6); for (let y = -6; y < 152; y += 4) x.quadraticCurveTo(Math.sin(y * .23) * 4.6, y + 2, Math.sin((y + 4) * .23) * 4.6, y + 4); x.lineTo(s * 60, 152); x.closePath(); }

show('letter');
const at = location.hash.slice(1); // design review: open the page at a given moment
if (at) { if (['other', 'unknown', 'refused', 'failed'].includes(at)) S.end = at; document.fonts.ready.then(async () => { mark(); if (at === 'ask') return; if (at === 'proof') return proof(false); if (at === 'swapped') return proof(true); await send(); S.t0 -= 20000; S.answerAt = 1; tick(); if (at === 'what') change('what'); if (at === 'write') { change('what'); show('write'); } }); }
