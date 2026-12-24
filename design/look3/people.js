// The paper people, trial of the fixes. One letter becomes one figure, then a chain of ten, then
// four chains standing one behind the other. Only the chain in front carries detail.
// Pure drawing on a 2D canvas: any moment can be drawn on its own, so motion can be skipped.

// Half outlines in a 100 x 146 cell, x measured from the middle. Both poses have the same
// number of points, so arms can move between them.
const DOWN = [[0,6],[[6.5,6],[10.5,11],[10.5,17.5]],[[10.5,24],[8,28.5],[5,31]],[[5,34.5],[6.5,37.5],[11,39]],[[20,42],[33,49],[50.4,49.5]],[[50.4,52],[50.4,54.5],[50.4,57]],[[38,57.5],[27,55],[18,52]],[[16.5,63],[16.5,74],[18.5,86]],[[21,104],[23,124],[24.5,143]],[[20.5,144.5],[15,144.5],[11,143]],[[9,126],[5,106],[0,92]]];
const UP = [[0,6],[[6.5,6],[10.5,11],[10.5,17.5]],[[10.5,24],[8,28.5],[5,31]],[[5,34.5],[6.5,37.5],[11,37.5]],[[18,35],[24,19],[28,-1]],[[31,-2.4],[34.5,-2],[38,0.5]],[[36,22],[30,40],[18.5,52]],[[16.5,63],[16.5,74],[18.5,86]],[[21,104],[23,124],[24.5,143]],[[20.5,144.5],[15,144.5],[11,143]],[[9,126],[5,106],[0,92]]];
const flat = P => [P[0], ...P.slice(1).flat()];
const D = flat(DOWN), U = flat(UP);
export const CELL = { w: 100, h: 146 };

export function outline(ctx, arms) {
  const p = D.map((d, i) => [d[0] + (U[i][0] - d[0]) * arms, d[1] + (U[i][1] - d[1]) * arms]);
  ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length; i += 3) ctx.bezierCurveTo(...p[i], ...p[i + 1], ...p[i + 2]);
  const m = [...p].reverse().map(([x, y]) => [-x, y]);
  for (let i = 1; i < m.length; i += 3) ctx.bezierCurveTo(...m[i], ...m[i + 1], ...m[i + 2]);
  ctx.closePath();
}

/** The same outline as an SVG path, for icons and for the no-canvas fallback. */
export function outlinePath(arms = 0) {
  let d = ''; const n = v => +v.toFixed(2);
  outline({ beginPath() {}, moveTo: (x, y) => d += `M${n(x)} ${n(y)}`, bezierCurveTo: (...a) => d += 'C' + a.map(n).join(' '), closePath: () => d += 'Z' }, arms);
  return d;
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = t => (t = clamp(t)) < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const out = t => 1 - Math.pow(1 - clamp(t), 3);
export const back = t => { t = clamp(t); const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };


const lerp = (a, b, t) => a + (b - a) * t;
const make = (w, h) => { if (globalThis.makeCanvas) return makeCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgb = hex => hex.match(/\w\w/g).map(v => parseInt(v, 16));
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(t))).toString(16).padStart(2, '0')).join(''); };

/** Seconds. The cut waits for the last fold, the crowd for the first chain. */
export const TIMES = { fold: 1.5, cut: .8, hold: .55, open: 1.25, ranks: 1.0 };
TIMES.one = TIMES.fold + TIMES.cut;
TIMES.chain = TIMES.one + TIMES.hold;
TIMES.crowd = TIMES.chain + TIMES.open;
TIMES.answers = TIMES.crowd + TIMES.ranks;

/** How each rank stands: size, height on the stage (0 is the front) and how far it has faded into the room. */
const RANKS = [{ s: 1, up: 0, fade: 0 }, { s: .8, up: 1.0, fade: .2 }, { s: .665, up: 1.8, fade: .34 }, { s: .565, up: 2.46, fade: .46 }];
const rank = d => { const i = Math.min(2, Math.floor(d)), t = d - i, A = RANKS[i], B = RANKS[i + 1]; return { s: lerp(A.s, B.s, t), up: lerp(A.up, B.up, t), fade: lerp(A.fade, B.fade, t) }; };
/** Height of the whole crowd for a front figure of width w. */
export const crowdHeight = (w, spread = 1) => w * 1.46 * (RANKS[3].up * spread + RANKS[3].s) + w * .12;
const LEAN = .2;   // how strongly a folded panel turns, seen as a slope from hand to hand

// Soft shadows are drawn once for each pose and reused.
const shadows = new Map();
function shadowOf(arms, color) {
  const step = Math.round(clamp(arms) * 5), key = step + color; if (shadows.has(key)) return shadows.get(key);
  const c = make(420, 520), x = c.getContext('2d'); x.shadowColor = color; x.shadowBlur = 26; x.shadowOffsetX = 2000;
  x.translate(210 - 2000, 60); x.scale(2.6, 2.6); outline(x, step / 5); x.fillStyle = '#000'; x.fill(); shadows.set(key, c); return c;
}

// On the ground, falling back and to the right. A whole chain casts its shadow before anyone is drawn.
function ground(ctx, f, look) {
  const k = f.w / 100, wide = Math.max(.02, Math.abs(Math.cos(f.turn * Math.PI))) * f.open;
  ctx.save(); ctx.globalAlpha = (f.alpha ?? 1) * (1 - f.fade * .7) * (1 - clamp(f.lift / 60) * .5) * look.cast;
  ctx.translate(f.x + f.lift * .4, f.y + 1.5 * k); ctx.transform(k * wide, 0, -.62 * k, .34 * k, 0, 0); ctx.translate(0, -143);
  ctx.drawImage(shadowOf(f.arms, look.shadow), -210 / 2.6, -60 / 2.6, 420 / 2.6, 520 / 2.6); ctx.restore();
}

/** f: { x (middle), y (feet), w, open, side, turn, arms, lift, fade, print, alpha, focus } */
function person(ctx, f, look) {
  const k = f.w / 100, face = Math.cos(f.turn * Math.PI), back = face < 0, wide = Math.max(.02, Math.abs(face)) * f.open;
  const slope = (f.side ? -1 : 1) * LEAN * (1 - Math.abs(f.turn - Math.round(f.turn)) * 2) * (f.turn > .5 ? 0 : 1) * (f.flat ? 0 : 1) * (.35 + .65 * (1 - f.open * .5));
  ctx.save(); ctx.globalAlpha = f.alpha ?? 1;
  ctx.translate(f.x, f.y - f.lift); ctx.transform(k * wide, slope * k * wide, 0, k, 0, 0); ctx.translate(0, -143);
  if (f.state === 'unknown') { outline(ctx, 0); ctx.globalAlpha *= 1 - f.fade; ctx.fillStyle = look.ghost; ctx.fill(); ctx.setLineDash([5, 4]); ctx.lineWidth = 1.6; ctx.strokeStyle = look.paper; ctx.stroke(); ctx.restore(); return; }
  // thickness of the sheet
  ctx.save(); ctx.translate(.9 / Math.max(.3, wide), 1.1); outline(ctx, f.arms); ctx.fillStyle = mix(back ? look.yesEdge : look.edge, look.room, f.fade); ctx.fill(); ctx.restore();
  outline(ctx, f.arms);
  const white = f.tint ? mix(look.paper, look.tint, f.tint) : look.paper, shade = f.tint ? mix(look.shade, look.tintShade, f.tint) : look.shade, base = back ? look.yes : white, lit = f.side ? (back ? look.yesShade : shade) : base;
  const g = ctx.createLinearGradient(-50, 0, 50, 0); g.addColorStop(0, mix(f.side ? lit : mix(base, lit, 0), look.room, f.fade)); g.addColorStop(1, mix(f.side ? mix(lit, base, .55) : mix(base, back ? look.yesShade : shade, .5), look.room, f.fade));
  ctx.fillStyle = g; ctx.fill();
  if (f.print || (back && f.fade < .2)) {
    ctx.save(); ctx.clip();
    if (back) { ctx.globalAlpha *= (1 - f.fade * 5) * .9; ctx.drawImage(look.weave, -52, 0, 104, 146); }
    else { ctx.globalAlpha *= f.printed; ctx.drawImage(look.piece, -50, 0, 100, 146); }
    ctx.restore();
  }
  const dark = (1 - f.open) * .32 + (1 - Math.abs(face)) * .22; if (dark > .01) { outline(ctx, f.arms); ctx.fillStyle = `rgba(16,24,32,${dark})`; ctx.fill(); }
  if (f.focus) { outline(ctx, f.arms); ctx.lineWidth = 2.4 / k; ctx.lineJoin = 'round'; ctx.strokeStyle = look.ink; ctx.stroke(); }
  ctx.restore();
}

// Folding a sheet in half: one half stays, the other turns over the crease.
function foldHalf(ctx, look, sheet, axis, p) {
  const { x, y, w, h, face, under } = sheet, a = p * Math.PI, c = Math.cos(a), K = look.print.width / look.sheet.w;
  const half = axis === 'x' ? [x, y, w / 2, h] : [x, y, w, h / 2];
  const part = (X, Y, W, H, kind, sx, sy) => { ctx.fillStyle = kind === 'back' ? look.yes : look.paper; ctx.fillRect(X, Y, W, H); if (kind === 'front') ctx.drawImage(look.print, sx * K, sy * K, W * K, H * K, X, Y, W, H); };
  ctx.save(); ctx.shadowColor = look.soft; ctx.shadowBlur = 34 * look.dpr; ctx.shadowOffsetY = 14 * look.dpr; ctx.fillStyle = look.paper; ctx.fillRect(...half); ctx.restore();
  part(...half, face, 0, 0);
  const g = axis === 'x' ? ctx.createLinearGradient(x, 0, x + w / 2, 0) : ctx.createLinearGradient(0, y, 0, y + h / 2); g.addColorStop(.6, 'rgba(16,24,32,0)'); g.addColorStop(1, `rgba(16,24,32,${.14 * Math.sin(a)})`); ctx.fillStyle = g; ctx.fillRect(...half);
  ctx.save(); ctx.translate(x + w / 2, y + h / 2);
  if (axis === 'x') { ctx.transform(c, Math.sin(a) * .1, 0, 1 + Math.sin(a) * .05, 0, 0); c >= 0 ? part(0, -h / 2, w / 2, h, face, w / 2, 0) : part(0, -h / 2, w / 2, h, under, 0, 0); }
  else { ctx.transform(1 + Math.sin(a) * .05, 0, Math.sin(a) * .06, c, 0, 0); if (c >= 0) part(-w / 2, 0, w, h / 2, face, 0, h / 2); else { ctx.scale(1, -1); part(-w / 2, -h / 2, w, h / 2, under, 0, 0); } }
  ctx.fillStyle = `rgba(16,24,32,${.2 * Math.sin(a)})`; axis === 'x' ? ctx.fillRect(0, -h / 2, w / 2, h) : ctx.fillRect(-w / 2, c < 0 ? -h / 2 : 0, w, h / 2);
  ctx.restore();
}

/**
 * Draw time t. stage: { x (middle), y (feet of the front chain), w (front figure) }.
 * order: which row stands at which depth, as numbers that may lie between two places.
 * answers: forty of 'yes' | 'no'. since: seconds since the answers were let go.
 */
export function draw(ctx, t, { from, stage, answers, look, since = -1, calm = 0, order = [0, 1, 2, 3], hover = -1, focus = -1 }) {
  const T = TIMES, cols = 10, pw = from.w / 4, ph = from.h / 4;
  if (t < T.fold) {
    const steps = [['x', from.w, from.h, 'front', 'back'], ['y', from.w / 2, from.h, 'back', 'front'], ['x', from.w / 2, from.h / 2, 'front', 'back'], ['y', from.w / 4, from.h / 2, 'back', 'front']];
    const u = clamp(t / T.fold) * 4, i = Math.min(3, Math.floor(u)), [ax, w, h, face, under] = steps[i], e = ease(t / T.fold);
    const mx = lerp(from.x, stage.x - pw / 2, e), my = lerp(from.y, stage.y - stage.w * 1.6 - ph / 2, e);
    foldHalf(ctx, look, { x: mx, y: my, w, h, face, under }, ax, ease(u - i)); return;
  }
  const mid = { x: stage.x, y: stage.y - stage.w * 1.6 }, big = Math.min(pw, ph / 1.46) * .96, zoom = look.zoom;
  const tc = t - T.fold, near = lerp(1, zoom, ease(tc / (T.cut * .9)));
  if (tc < T.cut + T.hold) {
    const cut = clamp(tc / (T.cut * .7)), fall = clamp((tc - T.cut * .7) / .55), px = -pw / 2, py = -ph / 2;
    ctx.save(); ctx.translate(mid.x, lerp(mid.y, stage.y - big * zoom * .71, ease(tc / (T.cut + T.hold)))); ctx.scale(near, near);
    if (fall < 1) {
      ctx.save(); ctx.translate(0, fall * fall * 90); ctx.rotate(fall * .25); ctx.globalAlpha = Math.pow(1 - fall, 2.2);
      if (!fall) { ctx.save(); ctx.shadowColor = look.soft; ctx.shadowBlur = 34 * look.dpr; ctx.shadowOffsetY = 14 * look.dpr; ctx.fillStyle = look.paper; ctx.fillRect(px, py, pw, ph); ctx.restore(); }
      ctx.beginPath(); ctx.rect(px, py, pw, ph); if (fall) { ctx.save(); ctx.translate(0, -big * .73); ctx.scale(big / 100, big / 100); trace(ctx); ctx.restore(); ctx.clip('evenodd'); } else ctx.clip();
      ctx.fillStyle = look.paper; ctx.fillRect(px, py, pw, ph); ctx.globalAlpha *= 1 - clamp(tc / .3); ctx.drawImage(look.print, 0, 0, look.print.width / 4, look.print.height / 4, px, py, pw, ph); ctx.restore();
    }
    if (fall > 0) { const f = { x: 0, y: big * .7, w: big, open: 1, side: 0, turn: 0, arms: 0, lift: 0, fade: 0, print: true, printed: 1, flat: true }; ground(ctx, { ...f, alpha: fall }, look); person(ctx, f, look); }
    else { ctx.save(); ctx.translate(0, -big * .73); ctx.scale(big / 100, big / 100); if (cut > 0) { outline(ctx, 0); ctx.setLineDash([560 * ease(cut), 560]); ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.strokeStyle = look.yes; ctx.stroke(); } ctx.restore(); }
    ctx.restore(); return;
  }
  const to = tc - T.cut - T.hold, grow = ease(to / 1.0), w0 = lerp(big * zoom, stage.w, grow), td = to - T.open;
  // You stay where the light falls, printed with your letter. The others unfold from your hand.
  const youX = lerp(stage.x, stage.x - stage.w * (5 + stage.gap), grow), firstX = lerp(stage.x + w0 * .5, stage.x - stage.w * 5, grow);
  const o = [...Array(cols)].map((_, c) => back(clamp((to - .05 - c * .07) / .6)));
  const rows = [0, 1, 2, 3].map(r => ({ r, d: order[r] * ease((td - order[r] * .1) / .75) })).sort((a, b) => b.d - a.d);
  const you = { x: youX, y: stage.y, w: w0, open: 1, side: 0, turn: 0, arms: 0, lift: 0, fade: 0, print: true, printed: 1, flat: true, alpha: look.dim ? .6 : 1 }; ground(ctx, you, look);
  for (const { r, d } of rows) {
    if (d < .02 && order[r] > .5 && td < .05) continue;
    const R = rank(clamp(d, 0, 3)), w = w0 * R.s; let x = lerp(firstX, stage.x - 5 * w, clamp(d)); const y = stage.y - stage.w * 1.46 * R.up * (stage.spread || 1);
    const list = [];
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c, op = o[c]; x += w * op;
      const a = answers?.[i], ta = since < 0 ? -1 : since - c * .045 - order[r] * .22; let turn = 0, arms = 0, lift = 0;
      if (a === 'yes') { turn = ease(ta / .55); arms = back(clamp((ta - .25) / .5)); lift = Math.sin(clamp(ta / .65) * Math.PI) * w * .14; }
      if (hover === i) lift += w * .06;
            list.push({ x: x - w * op / 2, y, w, open: op, side: c % 2, turn, arms, lift, fade: Math.min(.86, R.fade * (1 + .32 * calm)), print: false, focus: focus === i, state: a === 'unknown' && ta > 0 ? 'unknown' : '', alpha: look.dim || 1 });
    }
    for (const f of list) if (f.open > .02) f.state || ground(ctx, f, look);
    for (const f of list) if (f.open > .02) person(ctx, f, look);
  }
  person(ctx, you, look);
}
/** A chain standing along the foot of a light page. anchor: the figure that stays put when it folds up. */
export function frieze(ctx, { n, w, x, y, open, tints = [], look, anchor = 0, won = () => 0 }) {
  const before = open.slice(0, anchor).reduce((a, b) => a + b, 0); let at = x + (anchor - before) * w; const list = [];
  for (let c = 0; c < n; c++) { list.push({ x: at + open[c] * w / 2, y, w, open: open[c], side: c % 2, turn: ease(won(c)), arms: back(clamp(won(c) * 1.4 - .4)), tint: tints[c] || 0, lift: Math.sin(clamp(won(c)) * Math.PI) * w * .12, fade: 0, state: '' }); at += open[c] * w; }
  for (const f of list) if (f.open > .02) ground(ctx, f, look);
  for (const f of list) if (f.open > .02) person(ctx, f, look);
}
function trace(ctx) { outline({ beginPath() {}, moveTo: (x, y) => ctx.moveTo(x, y), bezierCurveTo: (...a) => ctx.bezierCurveTo(...a), closePath: () => ctx.closePath() }, 0); }
/** Where front figure c stands, for the page's own buttons. */
export const place = (stage, depth, c) => { const R = rank(depth), w = stage.w * R.s; return { x: stage.x + (c - 5) * w, y: stage.y - stage.w * 1.46 * R.up * (stage.spread || 1) - w * 1.46, w, h: w * 1.46 }; };
/** A weave drawn from a fingerprint. Two models never share one, so a swap can be seen. */
export function drawWeave(ctx, hex, { w, h, line = '#fff', alpha = .5, step = 7 }) {
  const b = (hex.match(/../g) || []).map(x => parseInt(x, 16)), g = i => (b[i % b.length] || 0) / 255;
  ctx.save(); ctx.strokeStyle = line; ctx.globalAlpha = alpha; ctx.lineWidth = Math.max(.8, step * .2);
  const f1 = 1 + Math.floor(g(0) * 4), f2 = 2 + Math.floor(g(1) * 6), a1 = step * (.5 + g(2) * 1.1), a2 = step * (.2 + g(3) * .7), p1 = g(4) * 6.28, p2 = g(5) * 6.28, dr = (g(6) - .5) * .5, bend = (g(7) - .5) * 2.6;
  for (const s of [1, -1]) for (let y = -h * .2; y < h * 1.2; y += step * (s > 0 ? 1 : 1.5 + g(8))) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += Math.max(1, w / 90)) { const u = x / w, v = y / h; const Y = y + s * (Math.sin(u * 6.28 * f1 + p1 + v * bend * 6) * a1 + Math.sin(u * 6.28 * f2 + p2 - v * 5) * a2) + dr * x * s; x ? ctx.lineTo(x, Y) : ctx.moveTo(x, Y); }
    ctx.stroke();
  }
  ctx.restore();
}

/** The piece of the letter that the first figure is cut from: small print, and the answer on the chest. */
export function makePiece(canvas, { text, loud, font, loudFont, ink }) {
  const k = 4, ctx = canvas.getContext('2d'); canvas.width = 100 * k; canvas.height = 146 * k; ctx.scale(k, k); ctx.fillStyle = ink;
  const words = text.split(/\s+/); let n = 0; ctx.font = font; ctx.globalAlpha = .5;
  for (let y = 8; y < 146; y += 6.4) { if (y > 46 && y < 66) continue; let x = 2 - (n * 7) % 9; while (x < 100) { const w = words[n++ % words.length]; ctx.fillText(w, x, y); x += ctx.measureText(w + ' ').width; } }
  ctx.globalAlpha = 1; ctx.font = loudFont; ctx.textAlign = 'center'; ctx.fillText(loud, 50, 62);
}
