// The paper chain: one letter folds, is cut once, and opens into forty of the same figure.
// Pure drawing on a 2D canvas. No libraries, no WebGL. `draw` can run at any time t, so a
// frame can be tested, scrubbed or skipped to the end (reduced motion).

// Half outlines in a 100 x 146 cell, x measured from the middle. Both poses have the same
// number of points, so arms can move between them.
const DOWN = [[0,8],[[8,8],[13,14],[13,22]],[[13,29],[10,34],[6.5,37]],[[6.5,41],[8,45],[13,46.5]],[[22,49],[33,55],[50.4,55]],[[50.4,58],[50.4,61],[50.4,65]],[[38,66],[28,63],[20.5,60.5]],[[18.5,72],[19.5,84],[22,95]],[[25,111],[27,127],[28.5,143]],[[24,144.5],[17,144.5],[12.5,143]],[[10,127],[6,113],[0,103]]];
const UP = [[0,8],[[8,8],[13,14],[13,22]],[[13,29],[10,34],[6.5,37]],[[6.5,41],[8,45],[13,44.5]],[[20,42],[27,24],[31,3]],[[35,2.5],[39,3],[42.5,5]],[[40,27],[33,46],[21.5,60]],[[18.5,72],[19.5,84],[22,95]],[[25,111],[27,127],[28.5,143]],[[24,144.5],[17,144.5],[12.5,143]],[[10,127],[6,113],[0,103]]];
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

export const TIMES = { fold: 1.25, cut: .95, hold: .45, open: 1.35, drop: .75 };
TIMES.answers = TIMES.fold + TIMES.cut + TIMES.hold + TIMES.open + TIMES.drop;

/**
 * figure: { x, y, w, turn 0..1, arms 0..1, open 0..1, side, lift, dim, print:[sx,sy,sw,sh], state }
 */
export function drawFigure(ctx, f, look) {
  const k = f.w / 100, flip = Math.cos(f.turn * Math.PI), backSide = flip < 0;
  const sx = Math.max(.02, Math.abs(flip)) * (f.open ?? 1);
  ctx.save();
  ctx.translate(f.x + f.w / 2, f.y - (f.lift || 0));
  ctx.globalAlpha = f.dim ?? 1;
  if (f.lean) { ctx.translate(0, 143 * k); ctx.rotate(f.lean); ctx.translate(0, -143 * k); }
  // shadow on the table
  ctx.save(); ctx.translate(2.4 * k + (f.lift || 0) * .5, 4 * k + (f.lift || 0) * 1.2); ctx.scale(k * sx, k);
  outline(ctx, f.arms); ctx.fillStyle = look.shadow; ctx.fill(); ctx.restore();
  ctx.scale(k * sx, k);
  outline(ctx, f.arms);
  if (f.state === 'unknown') {
    ctx.fillStyle = look.ghost; ctx.fill(); ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.strokeStyle = look.ink; ctx.stroke();
    ctx.restore(); return;
  }
  ctx.fillStyle = backSide ? look.yes : look.paper; ctx.fill();
  ctx.save(); ctx.clip();
  if (backSide) { ctx.drawImage(look.weave, -52, 0, 104, 146); }
  else if (look.cloth && f.print) {
    ctx.globalAlpha *= look.printInk; ctx.drawImage(look.cloth, ...f.print, -50.5, 0, 101, 146); ctx.globalAlpha = f.dim ?? 1;
  }
  // folds: every other panel turns a little from the light
  const shade = (f.side ? .075 : 0) + (1 - (f.open ?? 1)) * (f.side ? .3 : .12) + (1 - Math.abs(flip)) * .25;
  if (shade > .004) { ctx.fillStyle = `rgba(10,40,34,${shade})`; ctx.fillRect(-52, 0, 104, 146); }
  ctx.restore();
  if (f.focus) { outline(ctx, f.arms); ctx.lineWidth = 3.2 / k; ctx.lineJoin = 'round'; ctx.strokeStyle = look.ink; ctx.stroke(); }
  ctx.restore();
}

// Folding a sheet in half: one half stays, the other turns over the crease.
function foldHalf(ctx, look, sheet, axis, p) {
  const { x, y, w, h, face } = sheet, a = p * Math.PI, c = Math.cos(a);
  const half = axis === 'x' ? [x, y, w / 2, h] : [x, y, w, h / 2];
  const part = (X, Y, W, H, kind, src) => {
    if (kind === 'back') { ctx.fillStyle = look.yes; ctx.fillRect(X, Y, W, H); ctx.save(); ctx.beginPath(); ctx.rect(X, Y, W, H); ctx.clip(); const s = Math.max(W, 90); for (let yy = Y; yy < Y + H; yy += s * 1.46) for (let xx = X; xx < X + W; xx += s) ctx.drawImage(look.weave, xx, yy, s, s * 1.46); ctx.restore(); }
    else { ctx.fillStyle = look.paper; ctx.fillRect(X, Y, W, H); if (look.print) { ctx.save(); ctx.beginPath(); ctx.rect(X, Y, W, H); ctx.clip(); ctx.drawImage(look.print, ...src, X, Y, W, H); ctx.restore(); } }
  };
  const S = look.sheet, K = look.print ? look.print.width / S.w : 1;
  const srcOf = r => [(r[0]) * K, (r[1]) * K, r[2] * K, r[3] * K];
  ctx.save(); ctx.shadowColor = look.shadow; ctx.shadowBlur = 0; ctx.shadowOffsetX = 3 * look.dpr; ctx.shadowOffsetY = 6 * look.dpr;
  ctx.fillStyle = look.paper; ctx.fillRect(...half); ctx.restore();
  part(...half, face, srcOf([sheet.sx, sheet.sy, half[2], half[3]]));
  // turning half
  ctx.save();
  if (axis === 'x') { ctx.translate(x + w / 2, y + h / 2); ctx.transform(c, Math.sin(a) * .09, 0, 1 + Math.sin(a) * .06, 0, 0); if (c >= 0) part(0, -h / 2, w / 2, h, face, srcOf([sheet.sx + w / 2, sheet.sy, w / 2, h])); else part(0, -h / 2, w / 2, h, sheet.under, srcOf([sheet.sx, sheet.sy, w / 2, h])); }
  else { ctx.translate(x + w / 2, y + h / 2); ctx.transform(1 + Math.sin(a) * .06, 0, Math.sin(a) * .05, c, 0, 0); if (c >= 0) part(-w / 2, 0, w, h / 2, face, srcOf([sheet.sx, sheet.sy + h / 2, w, h / 2])); else { ctx.scale(1, -1); part(-w / 2, -h / 2, w, h / 2, sheet.under, srcOf([sheet.sx, sheet.sy, w, h / 2])); } }
  ctx.fillStyle = `rgba(10,40,34,${.26 * Math.sin(a)})`; axis === 'x' ? ctx.fillRect(0, -h / 2, w / 2, h) : ctx.fillRect(-w / 2, c < 0 ? -h / 2 : 0, w, h / 2);
  ctx.restore();
}

/**
 * Draw the opening at time t (seconds).
 * from: the letter's rectangle. cells: forty { x, y, w } in reading order. cols: figures per row.
 * answers: per figure 'yes' | 'no' | 'unknown' | null, revealed at TIMES.answers.
 */
export function drawOpening(ctx, t, { from, cells, cols, answers, look, answerAt, focus = -1, hover = -1, still = false }) {
  const T = TIMES, rows = Math.ceil(cells.length / cols);
  const c0 = cells[0], pw = from.w / 4, ph = from.h / 4;
  const mid = { x: from.x + from.w / 2, y: from.y + from.h * .42 };
  if (!still && t < T.fold) {
    const steps = [['x', from.w, from.h, 'front', 'back'], ['y', from.w / 2, from.h, 'back', 'front'], ['x', from.w / 2, from.h / 2, 'front', 'front'], ['y', from.w / 4, from.h / 2, 'front', 'front']];
    const u = t / T.fold * 4, i = Math.min(3, Math.floor(u)), p = ease((u - i));
    const [ax, w, h, face, under] = steps[i];
    // the packet drifts so that it ends in the middle
    const e = ease(t / T.fold), x = from.x + (mid.x - pw / 2 - from.x) * e, y = from.y + (mid.y - ph / 2 - from.y) * e;
    foldHalf(ctx, look, { x, y, w, h, face, under, sx: 0, sy: 0 }, ax, p); return;
  }
  // one packet, one cut
  const big = Math.min(pw, ph / 1.46) * .96, bx = mid.x - big / 2, by = mid.y - big * .73;
  const tc = t - T.fold, slice = i => figurePrint(i, cols, look), zoom = look.zoom || 2.4;
  const near = 1 + (zoom - 1) * ease(tc / (T.cut * .8));
  if (!still && tc < T.cut + T.hold) {
    const cut = clamp(tc / (T.cut * .72)), fall = clamp((tc - T.cut * .72) / .5);
    const px = mid.x - pw / 2, py = mid.y - ph / 2;
    ctx.save(); ctx.translate(mid.x, mid.y); ctx.scale(near, near); ctx.translate(-mid.x, -mid.y);
    if (fall < 1) { // the offcut
      ctx.save(); ctx.translate(mid.x, mid.y); ctx.translate(0, fall * fall * from.h * .8); ctx.rotate(fall * .35); ctx.globalAlpha = 1 - fall * fall; ctx.translate(-mid.x, -mid.y);
      ctx.fillStyle = look.shadow; if (!fall) ctx.fillRect(px + 3, py + 6, pw, ph);
      ctx.save(); ctx.beginPath(); ctx.rect(px, py, pw, ph);
      if (fall > 0) { ctx.save(); ctx.translate(bx + big / 2, by); ctx.scale(big / 100, big / 100); traceInto(ctx); ctx.restore(); ctx.clip('evenodd'); } else ctx.clip();
      ctx.fillStyle = look.paper; ctx.fillRect(px, py, pw, ph);
      const mix = clamp(tc / (T.cut * .3));
      if (look.print && mix < 1) { ctx.save(); ctx.globalAlpha *= 1 - mix; ctx.drawImage(look.print, 0, 0, look.print.width / 4, look.print.height / 4, px, py, pw, ph); ctx.restore(); }
      const s0 = slice(Math.floor((cols - 1) / 2));
      if (s0) { const q = s0[2] / big; ctx.save(); ctx.globalAlpha *= mix * look.printInk; ctx.drawImage(look.cloth, s0[0] + (px - bx) * q, Math.max(0, s0[1] + (py - by) * q), pw * q, ph * q, px, py, pw, ph); ctx.restore(); }
      ctx.restore(); ctx.restore();
    }
    if (fall > 0) drawFigure(ctx, { x: bx, y: by, w: big, turn: 0, arms: 0, open: 1, side: 0, print: slice(Math.floor((cols - 1) / 2)) }, look);
    if (cut > 0 && fall === 0) { // the blade
      ctx.save(); ctx.translate(bx + big / 2, by); ctx.scale(big / 100, big / 100); outline(ctx, 0);
      const len = 560; ctx.setLineDash([len * ease(cut), len]); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.strokeStyle = look.yes; ctx.stroke(); ctx.restore();
    }
    ctx.restore(); return;
  }
  const to = still ? 99 : tc - T.cut - T.hold, cc = (cols - 1) / 2, r0 = 0;
  const grow = ease(to / .85);
  const W = c0.w, B = big * zoom, w = B + (W - B) * grow;
  const rowMid = cells[0].x + (cells[cols - 1].x + W - cells[0].x) / 2;
  const cx = mid.x + (rowMid - mid.x) * grow, top = mid.y - B * .73 + (c0.y - mid.y + B * .73) * ease((to - .25) / .9);
  const start = Math.floor(cc);
  const at = c => still ? 1 : back(clamp((to - .06 - Math.abs(c - start) * .1) / .55));
  // accordion: every panel hangs on the edge of the one before it
  const xs = []; { const o = [...Array(cols)].map((_, c) => c === start ? 1 : at(c)); xs[start] = 0; for (let c = start + 1; c < cols; c++) xs[c] = xs[c - 1] + w * o[c - 1]; for (let c = start - 1; c >= 0; c--) xs[c] = xs[c + 1] - w * o[c]; const L = xs[0], R = xs[cols - 1] + w * o[cols - 1]; const s = cx - (L + R) / 2; for (let c = 0; c < cols; c++) xs[c] = { x: xs[c] + s, o: o[c] }; }
  const td = to - T.open;
  for (let r = rows - 1; r >= 0; r--) {
    const dr = still ? 1 : r === r0 ? 1 : back((td + .05 - (r - 1) * .1) / .55);
    if (r !== r0 && td < -.05 && !still) continue;
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c, cell = cells[i]; if (!cell) continue;
      const settled = still || td > T.drop + .2;
      let x = settled ? cell.x : xs[c].x, y = settled ? cell.y : top + (cell.y - top) * (r === r0 ? 1 : dr), o = xs[c].o;
      if (o < .01) continue;
      const a = answers?.[i], ta = answerAt == null ? -1 : still ? 9 : t - answerAt - delay(i, cols);
      let turn = 0, arms = 0, lift = 0, lean = 0;
      if (a === 'yes') { turn = ease(ta / .5); arms = back(clamp((ta - .22) / .5)); lift = Math.sin(clamp(ta / .6) * Math.PI) * w * .16; }
      else if (a === 'no') { lift = Math.sin(clamp(ta / .4) * Math.PI) * w * .05; }
      if (hover === i) lift += w * .05;
      drawFigure(ctx, { x: x + (w * (1 - o)) * -.5 + w * (o - 1) * 0, y, w, turn, arms, open: o, side: (c + (rows > 1 ? 0 : 0)) % 2, lift, lean, print: slice(i), state: ta > .2 && a === 'unknown' ? 'unknown' : '', focus: focus === i }, look);
    }
  }
}
export const delay = (i, cols) => (i % cols) * .05 + Math.floor(i / cols) * .3;
function traceInto(ctx) { const c = { beginPath() {}, moveTo: (x, y) => ctx.moveTo(x, y), bezierCurveTo: (...a) => ctx.bezierCurveTo(...a), closePath: () => ctx.closePath() }; outline(c, 0); }
/** Which piece of the cloth (the letter's words, reset to run across the whole chain) figure i carries. */
export function figurePrint(i, cols, look) {
  const P = look.cloth; if (!P) return null;
  const sw = P.width / cols, sh = sw * 1.46, r = Math.floor(i / cols);
  return [(i % cols) * sw, (r * sh) % Math.max(1, P.height - sh + 1), sw, sh];
}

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

/** Set the letter's words again as one wide cloth, ten figures by four. */
export function makeCloth(canvas, { text, loud, font, loudFont, ink, scale = 2 }) {
  const w = 1000 * scale, h = 584 * scale, ctx = canvas.getContext('2d'); canvas.width = w; canvas.height = h;
  ctx.scale(scale, scale); ctx.fillStyle = ink; const words = (text + ' ').split(/\s+/).filter(Boolean); let n = 0;
  // In every row the refusal runs across the chests, and the small print fills the rest.
  for (let r = 0; r < 4; r++) for (const dy of [12, 25, 38, 51, 63, 0, 104, 117, 130, 143]) {
    const y = r * 146 + dy; let x = 4;
    ctx.globalAlpha = dy ? .62 : 1; if (!dy) { ctx.font = loudFont; x = -40 - r * 118; while (x < 1000) { ctx.fillText(loud, x, r * 146 + 91); x += ctx.measureText(loud + '  ').width; } continue; }
    ctx.font = font; while (x < 1000) { const wd = words[n++ % words.length]; ctx.fillText(wd, x, y); x += ctx.measureText(wd + ' ').width; }
  }
}
