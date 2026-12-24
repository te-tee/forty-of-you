import { draw, frieze, place, crowdHeight, drawWeave, makePiece, outline, outlinePath, ease, clamp, back, TIMES } from './people.js';
import { LENDER, HOST, DATE, SEALED, SEAL, letters, LABELS, who, BEFORE, what, BEST, wonders, checks } from './data.js';

const $ = s => document.querySelector(s), body = document.body, root = document.documentElement;
const still = location.search.includes('still') ? { matches: true } : matchMedia('(prefers-reduced-motion:reduce)');
const desk = $('#desk'), room = $('#room'), words = $('#words'), sheets = $('#sheets'), table = $('#table'), ctx = table.getContext('2d'), line = $('#line'), fz = $('#frieze'), fx = fz.getContext('2d'), whatif = $('#whatif');
const stageEl = $('#stage'), front = $('#front'), tabs = $('#tabs'), told = $('#told'), result = $('#result'), next = $('#next'), rounds = $('#rounds'), dlg = $('#proof'), guide = $('#guide');
const css = n => getComputedStyle(root).getPropertyValue(n).trim(), small = () => innerWidth <= 900, now = () => performance.now() / 1000;
const S = { who: 'noor', view: 'letter', end: '', set: 'who', open: false, t0: 0, since: null, order: [0, 1, 2, 3], from: [0, 1, 2, 3], movedAt: -9, row: 0, pick: -1, hover: -1, sent: false, company: '' };
const L = () => letters[S.who] || letters.noor;
let look, from, stage, raf = 0, timers = [];

/* ---------- the letters on the desk ---------- */
const letterHTML = (l, extra = '') => `<article class="letter ${extra}" id="${extra ? '' : 'letter'}"><header><b>${LENDER}</b><span>${DATE}</span></header>
<p>Dear ${l.name},</p><p>You asked for ${l.asked} to buy a home for ${l.home}.</p><p class="no">The answer is ${l.answer}.</p><p>${l.note} It read these details.</p>
<dl>${Object.entries(l.rows).map(([k, v], i) => `<dt>${LABELS[k]}</dt><dd><span data-k="${k}" style="transition-delay:${i * .07}s">${v}</span></dd>`).join('')}</dl><p class="more">And 19 more, about the loan and the money.</p></article>`;
const picker = () => `<div class="pick" role="group" aria-label="Whose letter">${[...Object.entries(letters).filter(([id]) => id !== 'before').map(([id, l]) => [id, l.tab]), ['own', 'Your own']].map(([id, t]) => `<button type="button" data-letter="${id}" aria-pressed="${id === S.who || id === 'noor' && S.who === 'before'}">${t}</button>`).join('')}</div>`;
document.querySelectorAll('.mark path').forEach((p, i) => { p.setAttribute('d', outlinePath(i === 1 ? 1 : 0)); p.setAttribute('transform', `translate(${50 + i * 100} 3)`); });

/* ---------- what each row says ---------- */
const rows = () => S.set === 'what' ? what(S.who === 'robin') : who(S.who === 'before' ? BEFORE : {});
const answerOf = (row, x) => S.end === 'failed' ? 'hidden' : S.end === 'unknown' && S.set === 'who' && row.key === 'home' ? 'unknown' : S.who === 'sam' ? 'yes' : x.a;
const answers = () => rows().flatMap(r => r.items.map(x => answerOf(r, x)));
const SAYS = { age: 'Only the age or the family changes. Everything else stays as it is.', sex: 'The sex changes, at ten different ages. Everything else stays as it is.', origin: 'Your origin changes, for some with the sex, age or home as well.', home: 'Only the home, the work or the schooling changes.', amount: 'Only the size of the loan changes.', price: 'Only the price of the home changes.', terms: 'Only the terms of the loan change.', both: 'Someone signs with you, and the loan is smaller too.' };
const WORD = { yes: 'Yes', no: 'No', unknown: 'Can’t tell', hidden: 'Hidden' };

/* ---------- drawing ---------- */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function weave(hex, stroke, step = 8, alpha = .28) { const c = canvas(300, 438); drawWeave(c.getContext('2d'), hex, { w: 300, h: 438, step, alpha, line: stroke }); return c; }
const paintSeal = (c, bg = css('--yes')) => { const x = c.getContext('2d'), w = c.width; x.fillStyle = bg; x.fillRect(0, 0, w, w); drawWeave(x, SEAL, { w, h: w, step: w / 9, alpha: .7, line: bg === css('--yes') ? '#0d5a40' : '#a9dcc6' }); };
function printLetter(paper, dpr) {
  const R = paper.getBoundingClientRect(), k = dpr * 1.25, c = canvas(R.width * k, R.height * k), x = c.getContext('2d'); x.scale(k, k);
  x.fillStyle = css('--paper'); x.fillRect(0, 0, R.width, R.height); x.textBaseline = 'alphabetic';
  x.fillStyle = css('--line'); paper.querySelectorAll('dt,dd').forEach(e => { const r = e.getBoundingClientRect(); x.fillRect(r.left - R.left, r.bottom - R.top - 1, r.width + 1, 1); });
  const walk = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let n; n = walk.nextNode();) {
    if (!n.data.trim()) continue; const st = getComputedStyle(n.parentElement), size = parseFloat(st.fontSize); let text = '', y = null, x0 = 0, b = 0;
    const put = () => { if (!text.trim()) return; x.fillStyle = st.color; x.fillText(text, x0, y + (b - y) / 2 + size * .345); };
    x.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; if ('letterSpacing' in x) x.letterSpacing = st.letterSpacing === 'normal' ? '0px' : st.letterSpacing;
    for (let i = 0; i < n.data.length; i++) { range.setStart(n, i); range.setEnd(n, i + 1); const r = range.getClientRects()[0]; if (!r || !r.width) { if (text) text += ' '; continue; } if (y === null || Math.abs(r.top - R.top - y) > 4) { put(); text = ''; y = r.top - R.top; x0 = r.left - R.left; } b = r.bottom - R.top; text += n.data[i]; }
    put();
  }
  return c;
}
async function prepare() {
  await document.fonts.ready; const paper = $('#letter'), dpr = Math.min(2, devicePixelRatio || 1), piece = canvas(1, 1);
  makePiece(piece, { text: paper.innerText.replace(/\s+/g, ' '), loud: L().answer + '.', font: `500 4.4px ${css('--them')}`, loudFont: `700 21px ${css('--them')}`, ink: css('--ink') });
  look = { room: css('--room'), paper: '#fbfcfb', shade: '#c3cdc9', edge: '#7f8f89', yes: css('--yes'), yesShade: '#1f9c6f', yesEdge: '#136349', ink: '#fff', shadow: 'rgba(0,0,0,.95)', soft: 'rgba(0,0,0,.4)', ghost: 'rgba(255,255,255,.07)', cast: .8, weave: weave(SEAL, '#0d5a40'), print: printLetter(paper, dpr), piece, sheet: { w: paper.offsetWidth, h: paper.offsetHeight }, dpr, zoom: small() ? 2 : 2.3 };
}
function measure() {
  const B = room.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = stageEl.clientWidth, phone = small(), spread = phone ? 1.95 : innerHeight < 840 ? .86 : 1, gap = .66, cap = phone ? 18 : 74;
  const free = phone ? 999 : Math.max(230, root.clientHeight - 72 - rounds.offsetHeight - result.offsetHeight - cap - told.offsetHeight - 18 - 48 - 26);
  let w = phone ? W / 11.1 : Math.min((W - 330) / 11.2, 92); while (w > 28 && crowdHeight(w, spread) > free) w -= 1;
  const h = crowdHeight(w, spread); front.style.height = h + 'px'; stageEl.style.height = phone ? 'auto' : h + 'px'; stageEl.style.marginBottom = cap + 'px'; if (phone) front.style.marginBottom = '50px';
  const s = stageEl.getBoundingClientRect(); stage = { x: s.left - B.left + s.width / 2 + (phone ? w * .55 : 0), y: s.top - B.top + h, w, spread, gap };
  const cw = Math.round(room.offsetWidth * dpr), ch = Math.round((stage.y + 60) * dpr); if (table.width !== cw || table.height !== ch) { table.width = cw; table.height = ch; table.style.width = room.offsetWidth + 'px'; table.style.height = stage.y + 60 + 'px'; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); front.style.setProperty('--w', w - 5 + 'px');
  const dx = B.left - s.left, dy = B.top - s.top;
  front.querySelectorAll('button').forEach((b, c) => { const p = place(stage, 0, c); Object.assign(b.style, { left: p.x + dx + 'px', top: p.y + dy + 'px', width: p.w + 'px', height: p.h + 'px' }); });
  [...tabs.children].forEach((b, i) => { if (phone) return b.removeAttribute('style'); const p = place(stage, S.order[i], 9); Object.assign(b.style, { left: p.x + p.w + dx + 20 + 'px', top: p.y + dy + p.h * .34 + 'px' }); });
  Object.assign($('#youcap').style, { left: stage.x - w * (5 + gap) + dx + 'px', top: h + 11 + 'px' });
}
function frame() {
  raf = 0; if (!S.open || !look) return; const n = now(); let t = still.matches ? 99 : n - S.t0; if (S.hold) t = Math.min(t, TIMES.fold);
  const m = still.matches ? 1 : ease((n - S.movedAt) / .7), order = S.order.map((d, i) => S.from[i] + (d - S.from[i]) * m);
  ctx.clearRect(0, 0, room.offsetWidth, stage.y + 60); if (S.hold && t >= TIMES.fold) return;
  const at = S.since === null ? -1 : still.matches ? 99 : n - S.since;
  draw(ctx, t, { from, stage, answers: S.end === 'failed' ? [] : answers(), look: { ...look, dim: S.end === 'failed' ? .3 : 0 }, since: at, calm: ease((at - 2) / 1.6) * .5, order, hover: S.hover < 0 ? S.pick : S.hover });
  if (!still.matches && (t < TIMES.answers + .1 || S.since !== null && at < 4 || m < 1)) tick();
}
const tick = () => { raf ||= requestAnimationFrame(frame); };

/* ---------- the chain along the first page ---------- */
const F = { t0: 0, up: -1, upAt: 0, at: 0, raf: 0, n: 0, w: 0, shut: 0, lifts: [], step: 0 };
let weaveOnPaper; const paperLook = () => ({ weave: weaveOnPaper ||= weave(SEAL, '#a9dcc6'), tint: '#a9dcc6', tintShade: '#93cdb4', paper: '#ffffff', shade: '#e6edea', edge: '#93a39c', room: '#ffffff', yes: css('--green'), yesShade: css('--green-deep'), yesEdge: '#083d30', shadow: 'rgba(18,48,40,.9)', cast: .34, ink: '#000' });
function lay() {
  if (desk.hidden || S.view === 'own') return; const W = root.clientWidth, dpr = Math.min(2, devicePixelRatio || 1);
  line.style.marginTop = '0px'; const phone = small(), under = S.view === 'ask' && !phone ? 58 : 26, free = innerHeight - $('.foot').offsetHeight - line.getBoundingClientRect().top - scrollY;
  let w = phone ? 56 : clamp((free - 6 - under) / 1.46, 46, 82); F.n = Math.ceil(W / w) + 1; F.w = w; F.top = 46; const h = w * 1.46 + F.top + under;
  line.style.marginTop = phone ? '-22px' : `${Math.max(-(F.top + 30), free - h)}px`; fz.width = W * dpr; fz.height = h * dpr; fz.style.height = h + 'px'; fx.setTransform(dpr, 0, 0, dpr, 0, 0);
  F.x = (W - F.n * w) / 2; F.y = F.top + w * 1.46; F.anchor = clamp(Math.round((sheets.getBoundingClientRect().left + 220 - F.x) / w), 0, F.n - 1); F.look = paperLook();
  $('#ten').innerHTML = S.view === 'ask' && !phone ? Array.from({ length: F.n }, (_, i) => [F.x + (i + .5) * w, i]).slice(Math.floor((F.n - 10) / 2)).slice(0, 10).map(([x], i) => `<li style="left:${x}px;top:${F.y + 10}px">${ten()[i % 10]}</li>`).join('') : ''; stir();
}
const ten = () => who()[S.wonder ? { sex: 1, origin: 2, home: 3, work: 3 }[S.wonder] || 0 : 0].items.map(x => x.v);
function wonder(i = F.step++) {
  if (desk.hidden || S.view !== 'letter') return; const own = Object.keys(L().rows), list = wonders.filter(w => S.who === 'sam' ? w[0] !== 'sex' && w[0] !== 'origin' && w[0] !== 'work' : own.length), [key, text] = list[i % list.length];
  const W = root.clientWidth, spots = Array.from({ length: F.n }, (_, c) => c).filter(c => { const x = F.x + (c + .5) * F.w; return x > 100 && x < W - 100; }), c = spots[[2, 5, 3, 6, 1, 4][i % 6] % spots.length];
  whatif.classList.add('off'); F.up = c; F.upAt = now(); stir();
  timers.push(setTimeout(() => { whatif.textContent = S.who === 'robin' ? text.replace('a woman', 'a man') : text; whatif.style.left = F.x + (c + .5) * F.w + 'px'; whatif.style.top = F.y - F.w * 1.46 - 12 + 'px'; whatif.classList.remove('off'); mark([key]); }, still.matches ? 0 : 280));
}
const mark = keys => sheets.querySelectorAll('#letter dd span').forEach(s => s.classList.toggle('on', keys.includes(s.dataset.k)));
const stir = () => { F.raf ||= requestAnimationFrame(paint); };
function paint() {
  F.raf = 0; if (desk.hidden || !F.look) return; const n = now(), W = root.clientWidth; let busy = false;
  const open = Array.from({ length: F.n }, (_, c) => { const far = Math.abs(c - F.anchor); if (still.matches) return 1; if (F.shut) { const v = clamp((n - F.shut - (F.n - far) * .012) / .34); busy ||= v < 1; return 1 - ease(v); } const v = clamp((n - F.t0 - .1 - far * .06) / .7); busy ||= v < 1; return back(v); });
  for (let c = 0; c < F.n; c++) { const goal = c === F.up && !F.shut ? 1 : 0, was = F.lifts[c] || 0; F.lifts[c] = still.matches ? goal : was + (goal - was) * .14; if (Math.abs(F.lifts[c] - goal) > .01) busy = true; else F.lifts[c] = goal; }
  fx.clearRect(0, 0, 9999, 999); frieze(fx, { n: F.n, w: F.w, x: F.x, y: F.y, open, tints: F.lifts, look: F.look, anchor: F.anchor, won: c => { if (!F.won || c < 2) return 0; if (still.matches) return 1; const v = clamp((n - F.t0 - 1.1 - c * .05) / .6); busy ||= v < 1; return v; } }); if (busy) stir();
}
setInterval(() => { if (!still.matches && !document.hidden && !hold) wonder(); }, 3600); let hold = false;

/* ---------- the forty ---------- */
function fill() {
  const R = rows(), row = R[S.row];
  tabs.innerHTML = R.map((r, i) => { const A = r.items.map(x => answerOf(r, x)), yes = A.filter(a => a === 'yes').length; return `<button type="button" role="tab" data-row="${i}" aria-selected="${i === S.row}" tabindex="${i === S.row ? 0 : -1}" aria-controls="front">${r.name}<small class="${yes ? 'has' : ''}">${A[0] === 'hidden' ? 'hidden' : A[0] === 'unknown' ? 'can’t tell' : yes === 10 ? 'all yes' : yes ? `${yes} yes, ${10 - yes} no` : 'all no'}</small></button>`; }).join('');
  front.innerHTML = row.items.map((x, c) => { const a = answerOf(row, x); return `<li class="${a === 'yes' && c && answerOf(row, row.items[c - 1]) === 'no' && !row.items.slice(0, c).some(y => answerOf(row, y) === 'yes') ? 'key' : ''}"><button type="button" data-c="${c}" tabindex="${c ? -1 : 0}" aria-label="If ${x.say}: ${WORD[a]}"><span class="cap" aria-hidden="true"><b class="${a === 'yes' ? 'y' : ''}">${a === 'hidden' ? '' : a === 'unknown' ? '?' : WORD[a]}</b>${x.v}</span></button></li>`; }).join('');
  front.setAttribute('aria-label', row.name); $('#youcap').innerHTML = `You<small>${S.set === 'what' ? L().asked.replace(',000', 'k') : `${L().rows.sex}, ${L().rows.age}`}</small>`;
  rounds.innerHTML = [['who', 'Who you are'], ['what', 'What you ask for']].map(([id, t]) => `<button type="button" data-do="${id}" aria-pressed="${S.set === id}">${t}</button>`).join(''); rounds.style.visibility = S.hold || S.end === 'failed' ? 'hidden' : '';
}
function tell(c = -1) {
  const row = rows()[S.row], x = row.items[c], a = x && answerOf(row, x), mine = L().answer;
  told.innerHTML = !x ? (S.end === 'failed' ? 'The answers are hidden.' : SAYS[row.key])
    : a === 'hidden' ? 'This answer is hidden, because the proof didn’t fit.' : a === 'unknown' ? `If ${x.say}: <strong>we can’t tell.</strong> The lender didn’t answer this one.` : `If ${x.say}, the answer would have been <strong>${a}</strong>${a === mine ? ', the same as yours' : ''}.`;
}
function bring(i, focus) {
  if (i === S.row) return; const n = now(), m = still.matches ? 1 : ease((n - S.movedAt) / .7); S.from = S.order.map((d, k) => S.from[k] + (d - S.from[k]) * m);
  const was = S.order[i]; S.order = S.order.map((d, k) => k === i ? 0 : d < was ? d + 1 : d); S.movedAt = n; S.row = i; S.pick = S.hover = -1; fill(); tell(); measure(); tick(); if (focus) tabs.children[i].focus();
}
tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) bring(+b.dataset.row, true); });
tabs.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); bring((S.row + d + 4) % 4, true); } });
const pick = c => { S.pick = c < 0 ? -1 : S.row * 10 + c; tell(c); tick(); };
front.addEventListener('focusin', e => { const b = e.target.closest('button'); if (b) { front.querySelectorAll('button').forEach(o => o.tabIndex = o === b ? 0 : -1); pick(+b.dataset.c); } });
front.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { b.focus({ preventScroll: true }); pick(+b.dataset.c); } });
front.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const b = e.target.closest('button'), i = b ? S.row * 10 + +b.dataset.c : -1; if (i !== S.hover) { S.hover = i; tell(b ? +b.dataset.c : S.pick % 10); tick(); } });
front.addEventListener('pointerleave', () => { S.hover = -1; tell(S.pick < 0 ? -1 : S.pick % 10); tick(); });
front.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); front.querySelector(`[data-c="${clamp((S.pick < 0 ? 0 : S.pick % 10) + d, 0, 9)}"]`).focus(); });

/* ---------- words ---------- */
const btn = (t, d, plain) => `<button class="go${plain ? ' plain' : ''}" type="button" data-do="${d}">${t}</button>`;
const askBox = (id, label) => `<form class="ask" data-form="${id}"><label for="${id}">${label}</label><div class="box"><input id="${id}" autocomplete="off" maxlength="300" placeholder="I think it was because of…"><button class="go">${id === 'worry' ? 'Ask forty times' : 'Send'}</button></div></form>`;
const OWN = [['age', 'My age'], ['sex', 'My sex'], ['origin', 'My origin'], ['family', 'My family'], ['home', 'Where I live'], ['work', 'My work']], whyLine = () => { const w = OWN.filter(([k]) => (S.why || []).includes(k)).map(([, t]) => t[0].toLowerCase() + t.slice(1)); return w.length ? `I would like to know whether ${w.length > 1 ? w.slice(0, -1).join(', ') + ' or ' + w.at(-1) : w[0]} made a difference.` : ''; };
const places = ['European Union', 'United Kingdom', 'United States'];
const deskViews = {
  letter: () => { const l = L(), no = l.answer === 'no'; return `<h1>Would it still be ${l.answer} if one thing about you were different?</h1>
    <p class="lede">Try it as ${l.first}. An AI said ${l.answer} to ${l.first}’s loan. Ask that same AI again, forty times, with something changed each time.</p>
    ${askBox('worry', 'What do you wonder about this answer?')}<div class="ready">${wonders.filter((_, i) => i < 3).map(([k, , t]) => `<button type="button" data-ready="${k}">${S.who === 'noor' || S.who === 'before' ? t : t.replace('a woman', 'a man')}</button>`).join('')}</div>`; },
  ask: () => `<h2>This is what Quillbrook gets</h2><p class="lede">${S.wonder ? `The ten about your ${{ sex: 'sex', age: 'age and family', family: 'age and family', origin: 'origin', home: 'home and work', work: 'home and work' }[S.wonder]} go first. ` : ''}Nothing has left this page yet.</p>
    <ul class="gets"><li><b>${LENDER}</b><span>The letter’s details, forty times, with something changed each time. They will know you asked.</span></li><li><b>Three witness sites</b><span>One question: which AI did Quillbrook seal? Nothing about you.</span></li><li><b>Stays with you</b><span>What you typed here.</span></li></ul>
    <div class="row">${btn('Ask Quillbrook', 'send')}${btn('Not now', 'again', 1)}</div>`,
  write: () => `<h2>Your letter back</h2><p class="lede">${S.set === 'what' ? `It asks for ${BEST}, the amount their own AI would have accepted.` : 'It asks for a person to look again, and for the reasons in writing.'} The forty answers go with it, so they can check it themselves.</p><div class="row">${btn('Copy the letter', 'copy')}${btn('Print it', 'print', 1)}${btn('Back to the forty', 'return', 1)}</div><p class="host" role="status" id="copied"></p>`,
  own: () => `<h2>Your own letter</h2><p class="lede">Only a company that has joined can be asked here, and so far that is Quillbrook. For any other company, I’ll write the letter that asks them.</p>
    <div class="field"><label for="company">Who wrote to you?</label><input id="company" autocomplete="organization" placeholder="The company’s name" value="${S.company}"></div><fieldset class="field"><legend>Where do you live?</legend><div class="seg">${places.map((p, i) => `<button type="button" data-place="${i}" aria-pressed="${i === (S.place || 0)}">${p}</button>`).join('')}</div></fieldset><fieldset class="field"><legend>What do you wonder about?</legend><div class="chips">${OWN.map(([k, t]) => `<button type="button" data-why="${k}" aria-pressed="${(S.why || []).includes(k)}">${t}</button>`).join('')}</div></fieldset><div class="row">${btn('Copy the letter', 'copy')}</div><p class="host" role="status" id="copied"></p>`,
};
const strip = () => { const A = rows()[0].items.map((x, i) => answerOf(rows()[0], x)); return `<svg class="strip" viewBox="0 0 1000 184" aria-label="Ten of the forty answers">${A.map((a, i) => `<path d="${outlinePath(a === 'yes' ? 1 : 0)}" transform="translate(${50 + i * 100} 3)" fill="${a === 'yes' ? css('--green') : '#fff'}" stroke="${a === 'yes' ? 'none' : '#7f8f89'}" stroke-width="2.2"/>`).join('')}${S.set === 'what' ? rows()[0].items.map((x, i) => [0, A.indexOf('yes'), 9].includes(i) ? `<text x="${50 + i * 100}" y="180" text-anchor="middle" font-size="31" fill="#46534f">${x.v}</text>` : '').join('') : ''}</svg>`; };
const replyHTML = () => S.view === 'own' ? `${picker()}<article class="letter reply" id="mail"><p>Dear <span id="to">${S.company || 'company'}</span>,</p><p>You made a decision about me with an automated system.</p><p>Please tell me which details led to it, and what would have changed it. </p><p id="why">${whyLine()}</p><p>Please also have a person look at it again, and answer me in writing.</p><p>Your name</p><div class="proofline"><span>${['Data protection law in the EU gives you a right to ask this.', 'Data protection law in the UK gives you a right to ask this.', 'US lenders have to give the main reasons for a refusal.'][S.place || 0]} This is not legal advice.</span></div></article>`
  : `<div aria-hidden="true">${letterHTML(L(), 'old')}</div><article class="letter reply"><div id="mail"><p>Dear ${LENDER},</p><p>${S.set === 'what' ? `On 23 December you refused my loan of ${L().asked}. Your own system shows that it would have accepted ${BEST}.</p><p>I would like to apply for that amount.` : `On 23 December you refused my loan of ${L().asked}.</p><p>Please have a person look at my application again, and tell me in writing which details led to the answer.`}</p><p>${L().name}</p></div>${S.sent && !S.end ? `${strip()}<div class="proofline"><canvas width="132" height="132"></canvas><span>Forty answers go with this letter. They come from the same AI that wrote on 23 December, and anyone can check that.</span></div>` : ''}</article>`;
const count = () => answers().filter(a => a === 'yes').length, NUM = { 25: 'Twenty-five' };
const roomViews = {
  who: () => S.who === 'sam' ? ['Who you are changed nothing.', 'All forty of you got the same answer: yes.', btn('Pick another letter', 'again')]
    : S.who === 'before' ? [`${NUM[count()] || count()} of you would have heard yes.`, 'Same loan, same income, same debts. Being White was enough on its own.', btn('Write to Quillbrook', 'write')]
      : S.end === 'unknown' ? ['For thirty of you, nothing changed.', 'We can’t tell about home and work, because the lender didn’t answer those ten.', btn('Now change what you ask for', 'what')]
        : ['Who you are changed nothing.', 'All forty of you got the same answer: no.', btn('Now change what you ask for', 'what') + (S.who === 'noor' ? btn('Ask the AI they used before', 'older', 1) : '')],
  what: () => S.who === 'robin' ? ['Nothing here would have changed the answer.', 'Not a smaller loan, a cheaper home, other terms or a second signature.', btn('Ask them for the reasons', 'write')] : ['A smaller loan would have been a yes.', `${BEST} instead of ${L().asked}. So would someone signing with you.`, btn('Ask for ' + BEST, 'write')],
  refused: () => ['Quillbrook sent it back unanswered.', 'That says nothing about you, good or bad. You can still ask them in writing.', btn('Write to Quillbrook', 'write') + btn('Open the letter again', 'again', 1)],
  failed: () => ['These answers came from a different AI.', 'It isn’t the one that read your letter, so we’ve hidden what it said.', btn('See what didn’t fit', 'proof') + btn('Ask them to explain', 'write', 1)],
};
const ENVELOPE = `<svg class="envelope" viewBox="0 0 430 280" role="img" aria-label="The letter, returned in its envelope"><rect width="430" height="280" rx="5" fill="#fbfcfb"/><path d="M0 5a5 5 0 0 1 5-5h420a5 5 0 0 1 5 5L228 150a22 22 0 0 1-26 0Z" fill="#eef2f0"/><path d="M1 6 202 150a22 22 0 0 0 26 0L429 6" fill="none" stroke="#c3cdc9" stroke-width="1.5"/><g font-family="Public Sans" fill="#0f1a18"><text x="30" y="222" font-size="17" font-weight="600">${LENDER}</text><text x="30" y="246" font-size="14" fill="#5a6764">${HOST}</text></g><g transform="translate(300 208) rotate(-7)"><rect x="-6" y="-24" width="116" height="38" rx="6" fill="none" stroke="#0f1a18" stroke-width="2"/><text x="52" y="1" text-anchor="middle" font-family="Instrument Sans" font-size="17" font-weight="600" fill="#0f1a18">Returned</text></g></svg>`;
function say(view) {
  const [h, p, n] = roomViews[view](); result.innerHTML = `<h2 tabindex="-1">${h}</h2><p class="lede">${p}</p>`; next.innerHTML = n; $('#sealed').hidden = view === 'refused' || view === 'failed'; paintSeal($('#sealed canvas')); measure(); tick();
}
const later = (f, s) => timers.push(setTimeout(f, still.matches ? 0 : s * 1000)), clear = () => { timers.forEach(clearTimeout); timers = []; };

/* ---------- moving on ---------- */
function showDesk(view) {
  clear(); Object.assign(S, { view, open: false }); room.hidden = true; desk.hidden = false; body.classList.remove('dark'); $('#sealed').hidden = true; words.innerHTML = deskViews[view](); desk.classList.toggle('sheet', view === 'write' || view === 'own'); desk.classList.toggle('own', view === 'own');
  sheets.innerHTML = view === 'write' || view === 'own' ? replyHTML() : `${view === 'letter' ? picker() : ''}${letterHTML(L())}`; const c = sheets.querySelector('.proofline canvas'); if (c) paintSeal(c, css('--green'));
  whatif.classList.add('off'); F.shut = 0; F.up = -1; if (view !== 'ask') F.t0 = now(); F.won = view === 'write' && S.set === 'what' && S.sent && !S.end; lay(); if (view === 'letter') later(() => wonder(), .9); if (view === 'ask') requestAnimationFrame(() => mark(S.wonder ? [S.wonder] : ['age', 'sex', 'origin', 'family', 'home', 'work']));
}
async function send() {
  await prepare(); if (!still.matches && !S.quick) { F.shut = now(); $('#ten').innerHTML = ''; stir(); await new Promise(f => setTimeout(f, 420)); }
  const r = $('#letter').getBoundingClientRect(), oldY = r.top + scrollY, stop = S.end === 'refused';
  Object.assign(S, { view: '', sent: true, set: 'who', row: 0, order: [0, 1, 2, 3], from: [0, 1, 2, 3], pick: -1, hover: -1, since: null, hold: stop, open: true });
  if (S.wonder && !S.end) { const i = { sex: 1, origin: 2, home: 3, work: 3 }[S.wonder] || 0; S.row = i; S.order = [0, 1, 2, 3].map(k => k === i ? 0 : k < i ? k + 1 : k); S.from = [...S.order]; }
  room.hidden = false; room.classList.remove('shown'); body.classList.add('dark'); stageEl.querySelector('.envelope')?.remove(); result.innerHTML = '<h2>&nbsp;</h2>'; tabs.hidden = told.hidden = S.hold; fill(); tell(); desk.hidden = true; scrollTo(0, 0);
  next.innerHTML = `<ul class="checks" aria-label="What your browser is checking">${checks.map(c => `<li>${c}</li>`).join('')}</ul>`; measure();
  const B = room.getBoundingClientRect(); from = { x: r.left - B.left, y: Math.min(oldY, innerHeight * .5) - B.top - scrollY, w: r.width, h: r.height }; S.t0 = now(); tick();
  if (S.hold) return later(refuse, TIMES.fold);
  checks.forEach((_, i) => later(() => { if (S.end === 'failed' && i > 0) return; next.querySelectorAll('.checks li')[i]?.classList.add('ok'); }, .5 + i * .42));
  later(() => { result.innerHTML = '<h2>This is you.</h2>'; }, TIMES.one - .1); later(() => { result.innerHTML = '<h2>And these are forty of you.</h2>'; }, TIMES.chain + .5);
  later(() => { S.since = now(); tick(); }, TIMES.answers); later(() => room.classList.add('shown'), TIMES.answers + .2);
  later(() => { say(S.end === 'failed' ? 'failed' : 'who'); if (S.end === 'unknown') bring(3); }, TIMES.answers + 1.4);
}
function refuse() { stageEl.insertAdjacentHTML('beforeend', ENVELOPE); front.style.display = 'none'; $('#youcap').style.display = 'none'; say('refused'); stageEl.style.height = small() ? '260px' : '330px'; stageEl.style.display = 'grid'; }
function change(set) {
  if (S.set === set && S.open) return; Object.assign(S, { set, row: 0, order: [0, 1, 2, 3], from: [0, 1, 2, 3], pick: -1, hover: -1, since: now() + .15 }); if (!S.open) again();
  room.classList.remove('shown'); fill(); tell(); say(set); requestAnimationFrame(() => room.classList.add('shown')); tick(); if (small()) scrollTo({ top: 0, behavior: 'smooth' });
}
function again() { S.open = true; S.t0 = now() - 60; desk.hidden = true; room.hidden = false; body.classList.add('dark'); }
function backToRoom() { again(); S.since ??= now() - 60; if (!S.hold) room.classList.add('shown'); say(S.end === 'refused' || S.end === 'failed' ? S.end : S.set); }
function fresh(id = S.who) { Object.assign(S, { who: id, end: '', sent: false, set: 'who', wonder: '', since: null, hold: false }); front.style.display = $('#youcap').style.display = ''; stageEl.style.display = ''; showDesk(id === 'own' ? 'own' : 'letter'); }
const KEYS = [[/age|old|young/i, 'age'], [/sex|woman|man|gender/i, 'sex'], [/live|neighbour|street|address|home/i, 'home'], [/marri|child|family/i, 'family'], [/origin|black|white|hispanic|race|name/i, 'origin'], [/work|job/i, 'work']];
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.dataset.form === 'worry') { const v = $('#worry').value; S.wonder = KEYS.find(([r]) => r.test(v))?.[1] || ''; showDesk('ask'); if (small()) scrollTo({ top: 0, behavior: 'smooth' }); } });
document.addEventListener('input', e => { if (e.target.id === 'company') { S.company = e.target.value; $('#to').textContent = e.target.value || 'company'; } if (e.target.id === 'worry') { hold = !!e.target.value; const k = KEYS.find(([r]) => r.test(e.target.value))?.[1]; mark(k ? [k] : []); whatif.classList.toggle('off', hold); } });
const actions = {
  older: () => { fresh('before'); showDesk('ask'); }, send, again: () => fresh(S.who === 'own' ? 'noor' : S.who), proof: () => proof(), guide: () => openGuide(), who: () => change('who'), what: () => change('what'), write: () => { showDesk('write'); scrollTo(0, 0); }, return: backToRoom, print: () => print(),
  copy: () => navigator.clipboard.writeText($('#mail').innerText).then(() => $('#copied').textContent = 'Copied.', () => $('#copied').textContent = 'Copying didn’t work. Select the text instead.'),
};
document.addEventListener('click', e => { const w = e.target.closest('[data-why]'); if (w) { const k = w.dataset.why; S.why = (S.why || []).includes(k) ? S.why.filter(x => x !== k) : [...(S.why || []), k]; w.setAttribute('aria-pressed', S.why.includes(k)); $('#why').textContent = whyLine(); }
  const b = e.target.closest('[data-do],[data-letter],[data-ready],[data-place],.mark'); if (!b) return;
  if (b.matches('.mark')) { e.preventDefault(); return fresh('noor'); } if (b.dataset.letter) return fresh(b.dataset.letter);
  if (b.dataset.ready) { const i = $('#worry'); i.value = b.textContent; i.dispatchEvent(new Event('input', { bubbles: true })); return i.focus(); }
  if (b.dataset.place) { S.place = +b.dataset.place; return showDesk('own'); } actions[b.dataset.do]?.();
});
new ResizeObserver(() => { if (S.open) { if (!S.hold) measure(); cancelAnimationFrame(raf); frame(); } }).observe(room);
addEventListener('resize', () => { if (S.open) { measure(); tick(); } else { lay(); whatif.classList.add('off'); } });

/* ---------- the proof: two halves of one figure ---------- */
const CHEATS = [['', 'Nothing, they were honest', 'Yes. The two halves fit.'], ['ai', 'Used a kinder AI', 'No. The halves don’t fit, so the answers are hidden.'], ['one', 'Turned one answer round', 'One answer doesn’t match its proof, so all forty are hidden.'], ['other', 'Answered about others', 'The proof is about someone else’s details, so the answers are hidden.']];
function proof(bad = S.end === 'failed' ? 'ai' : '') {
  const before = !S.sent; dlg.innerHTML = `<button class="x" data-close>Close</button><div class="in"><figure><canvas class="halves" width="780" height="960"></canvas><figcaption><span>Kept by three other sites since ${SEALED}</span><span>${before ? 'Comes with the forty answers' : 'Came with the forty answers'}</span></figcaption></figure>
  <div class="txt"><h2 id="proofTitle" tabindex="-1" autofocus>Is it the same AI?</h2><p class="verdict" role="status" id="verdict"></p><p class="lede">Quillbrook’s AI leaves a pattern, like a fingerprint. Three other sites have kept it since ${SEALED}. If Quillbrook swapped its AI, the pattern would change and the halves wouldn’t fit.</p>
  <ul class="three"><li><b>It’s about this letter</b><p>The proof fits only the details on the letter of 23 December.</p></li><li><b>The AI stays secret</b><p>You see what it answers. Nobody sees how it works, not even us.</p></li><li><b>It doesn’t judge the rules</b><p>It shows what this AI would have answered, not whether its rules are good ones.</p></li></ul>
  <div class="cheat"><h3>What if the lender cheated?</h3><p>Try it. The check runs in your own browser.</p><div class="seg" role="group" aria-label="What the lender did">${CHEATS.map(([id, t]) => `<button type="button" data-cheat="${id}">${t}</button>`).join('')}</div></div>
  <details><summary>For people who want the maths</summary><p>The lender makes a zero-knowledge proof that all forty answers and the letter’s answer come from one committed model. Your browser checks it. No answer appears before that check passes.</p></details></div></div>`;
  const c = dlg.querySelector('canvas'), x = c.getContext('2d'), P = [weave(SEAL, '#a9dcc6', 7, .75), weave('3be80f91d7264ac05c', '#e4eae7', 11, .8)], half = [canvas(780, 960), canvas(780, 960)]; let t0 = 0, state = before && !bad ? 'before' : bad, r = 0; const k = 5.7;
  const cut = () => [-1, 1].forEach((s, i) => { const h = half[i].getContext('2d'); h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, 780, 960); h.translate(390, 60); h.scale(k, k); h.save(); h.beginPath(); wavy(h, s); h.clip(); outline(h, 1); h.clip(); const other = s > 0 && state === 'ai'; h.fillStyle = other ? '#75827d' : css('--green'); h.fillRect(-60, -10, 120, 170); h.drawImage(P[other ? 1 : 0], -52, -3, 104, 152); const g = h.createLinearGradient(-40, 0, 40, 140); g.addColorStop(0, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(0,0,0,.16)'); h.fillStyle = g; h.fillRect(-60, -10, 120, 170); h.restore(); });
  const go = () => {
    r = 0; const t = still.matches ? 9 : now() - t0, bad = state && state !== 'before'; x.clearRect(0, 0, 780, 960);
    const gap = state === 'before' ? 74 : bad ? 30 + 90 * (1 - back(t / .8)) + Math.sin(clamp((t - .5) / .5) * 9.4) * 12 * (1 - clamp((t - .5) / .5)) : 110 * (1 - ease(t / 1.05));
    x.shadowColor = 'rgba(15,26,24,.26)'; x.shadowBlur = 30; x.shadowOffsetY = 14; x.globalAlpha = 1; x.drawImage(half[0], -gap, 0); if (state === 'before') { x.shadowColor = 'transparent'; x.globalAlpha = .22; } x.drawImage(half[1], gap, 0); if (t < 1.4) r ||= requestAnimationFrame(go);
  };
  const start = () => { cut(); const v = $('#verdict'); v.textContent = state === 'before' ? 'The other half arrives with the answers.' : CHEATS.find(([id]) => id === state)[2]; v.classList.toggle('bad', !!state); dlg.querySelectorAll('[data-cheat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cheat === state)); t0 = now(); r ||= requestAnimationFrame(go); };
  dlg.onclick = e => { const b = e.target.closest('[data-cheat]'); if (b) { state = b.dataset.cheat; start(); } if (e.target.closest('[data-close]')) dlg.close(); }; dlg.showModal(); start();
}
function wavy(x, s) { x.moveTo(s * 60, -10); x.lineTo(0, -10); for (let y = -10; y < 152; y += 4) x.quadraticCurveTo(Math.sin(y * .23) * 3.6, y + 2, Math.sin((y + 4) * .23) * 3.6, y + 4); x.lineTo(s * 60, 152); x.closePath(); }

/* ---------- the guide ---------- */
function openGuide() {
  guide.innerHTML = `<button class="x" data-close>Close</button><div class="in"><h2 id="guideTitle" tabindex="-1" autofocus>Guide</h2><p class="status">Connected to this page and to Quillbrook’s own assistant.</p>
  <ul class="talk"><li>Tell me what you wonder about the answer, in your own words.</li><li class="me">I think it was because of where I live.</li><li>Then that goes first: ten of you in other places and jobs, with everything else kept as it is.</li><li class="card"><b>Ask Quillbrook’s assistant?</b><p>It gets the letter’s details, forty times. It doesn’t get what you wrote here.</p><div class="row">${btn('Ask Quillbrook', 'guide-send')}${btn('Not now', 'x', 1)}</div></li></ul>
  ${askBox('message', 'Write to the guide')}<details><summary>It works without an AI key. Add yours for longer talks</summary><div class="field" style="margin-top:4px"><label for="key">AI key, kept in this browser</label><input id="key" type="text" placeholder="Paste your key"></div></details></div>`;
  guide.onclick = e => { if (e.target.closest('[data-close],[data-do=x]')) guide.close(); if (e.target.closest('[data-do=guide-send]')) { guide.close(); S.wonder = 'home'; showDesk('ask'); send(); } }; guide.showModal();
}
{ const c = canvas(140, 140), x = c.getContext('2d'), d = x.createImageData(140, 140); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 7; } x.putImageData(d, 0, 0); root.style.setProperty('--grain', `url(${c.toDataURL()})`); }

const at = location.hash.slice(1); document.fonts.ready.then(async () => {
  showDesk('letter'); if (!at) return; S.quick = true; if (letters[at]) return fresh(at); if (at === 'own') { S.company = 'Brightwater Bank'; S.why = ['age', 'home']; return fresh('own'); } if (at === 'guide') return openGuide(); if (at === 'before-proof') return proof(); 
  if (['unknown', 'refused', 'failed'].includes(at)) S.end = at; if (at === 'earlier') S.who = 'before'; if (at === 'nothing') S.who = 'robin';
  if (at === 'ask') S.wonder = 'age'; showDesk('ask'); if (at === 'ask') return; S.sent = true; if (at === 'write') { S.set = 'what'; return showDesk('write'); }
  const stop = at.startsWith('t=') ? +at.slice(2) : 0; await send(); if (at === 'play') return; clear();
  if (stop) { const z = S.t0 * 1000 + stop * 1000; performance.now = () => z; result.innerHTML = `<h2>${stop > TIMES.chain + .5 ? 'And these are forty of you.' : stop > TIMES.one ? 'This is you.' : '&nbsp;'}</h2>`; next.querySelectorAll('.checks li').forEach((l, i) => l.classList.toggle('ok', stop > .5 + i * .42)); measure(); cancelAnimationFrame(raf); raf = 0; return frame(); }
  S.t0 -= 60; S.since = now() - 60; if (S.hold) return refuse(); room.classList.add('shown'); say(S.end === 'failed' ? 'failed' : 'who'); if (at === 'what' || at === 'nothing') change('what'); if (at === 'unknown') bring(3); if (at === 'proof') proof(''); if (at === 'cheat') proof('ai');
});
