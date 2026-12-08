/* RANGO S — "Cómo se hace": figura animada de referencia (SVG hecho en código, funciona sin internet).
   Convención de ángulos (grados), vista de perfil mirando a la derecha:
   - extremidades: 0 = hacia abajo, 90 = hacia adelante, -90 = hacia atrás, 180 = hacia arriba
   - tronco (t): 0 = vertical, 90 = tumbado hacia adelante
   L = pierna cercana, R = pierna lejana, A = brazo cercano, B = brazo lejano: [muslo/brazo, pierna/antebrazo, pie]
   Lt/Rt/At/Bt = [x, y, dobles] fija el pie o la mano en un punto (cinemática inversa). */
'use strict';

const HV = { W: 260, H: 170, G: 152 };
const LEN = { T: 36, N: 3, HD: 8.5, TH: 28, SH: 27, FT: 10, UA: 19, FA: 18 };
const D2R = Math.PI / 180;
const vdn = (a, l) => [Math.sin(a * D2R) * l, Math.cos(a * D2R) * l];
const vup = (a, l) => [Math.sin(a * D2R) * l, -Math.cos(a * D2R) * l];
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1]];
const angOf = v => Math.atan2(v[0], v[1]) / D2R;
const mix = (a, b, k) => a + (b - a) * k;

// Dos segmentos hacia un objetivo. bend = 1 o -1 elige hacia qué lado se dobla la articulación.
function ik2(root, tgt, a, b, bend) {
  const dx = tgt[0] - root[0], dy = tgt[1] - root[1];
  const d = Math.max(Math.abs(a - b) + 0.01, Math.min(a + b - 0.01, Math.hypot(dx, dy)));
  const base = Math.atan2(dy, dx);
  const al = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  const ks = [base + al, base - al].map(th => [Math.cos(th) * a, Math.sin(th) * a]);
  const k = ks.find(q => Math.sign(dx * q[1] - dy * q[0]) === bend) || ks[0];
  return [angOf(k), angOf([dx - k[0], dy - k[1]])];
}

const LIMB = { L: ['TH', 'SH', 'k', 'a', 't', 'N'], R: ['TH', 'SH', 'k', 'a', 't', 'F'], A: ['UA', 'FA', 'e', 'h', null, 'N'], B: ['UA', 'FA', 'e', 'h', null, 'F'] };

function fk(p, front) {
  const P = { hip: p.hip };
  P.sh = vadd(p.hip, vup(p.t, LEN.T));
  P.hd = vadd(P.sh, vup(p.t + (p.h || 0), LEN.N + LEN.HD));
  const u = vup(p.t, 1), perp = [u[1], -u[0]];
  const off = (pt, s) => front ? [pt[0] + perp[0] * s, pt[1] + perp[1] * s] : pt;
  P.rootL = off(p.hip, 6); P.rootR = off(p.hip, -6); P.rootA = off(P.sh, 11); P.rootB = off(P.sh, -11);
  for (const key of ['L', 'R', 'A', 'B']) {
    const [l1, l2, j1, j2, j3, s] = LIMB[key], v = p[key], r = P['root' + key];
    P[j1 + s] = vadd(r, vdn(v[0], LEN[l1]));
    P[j2 + s] = vadd(P[j1 + s], vdn(v[1], LEN[l2]));
    if (j3) P[j3 + s] = vadd(P[j2 + s], vdn(v[2], front ? 5 : LEN.FT));
  }
  return P;
}

function applyTargets(p, front) {
  let P = fk(p, front);
  let any = false;
  for (const key of ['L', 'R', 'A', 'B']) {
    const tg = p[key + 't'];
    if (!tg) continue;
    any = true;
    const [l1, l2] = LIMB[key];
    const [a1, a2] = ik2(P['root' + key], tg, LEN[l1], LEN[l2], tg[2] || 1);
    p[key] = [a1, a2, p[key][2]];
  }
  return any ? fk(p, front) : P;
}

function clonePose(p) {
  const o = Object.assign({}, p);
  for (const k of ['L', 'R', 'A', 'B', 'Lt', 'Rt', 'At', 'Bt', 'hip', 'ball']) if (p[k]) o[k] = p[k].slice();
  return o;
}

// Convierte una pose de autor en una pose resuelta: posición de cadera + ángulos completos
function resolvePose(src, m) {
  const front = !!m.front;
  const p = clonePose(Object.assign({ t: 0, h: 0, x: 0, y: 0, g: HV.G, L: [0, 0], R: [0, 0], A: [0, 0], B: [0, 0] }, src));
  const ftL = front ? -80 : 90, ftR = front ? 80 : 90;
  if (p.L[2] == null) p.L[2] = ftL;
  if (p.R[2] == null) p.R[2] = ftR;
  if (!p.hip) {
    p.hip = [0, 0];
    const P = fk(p, front);
    const an = p.anchor || m.anchor;
    let dx, dy;
    if (an) {
      dx = an.x - P[an.j][0];
      dy = an.y != null ? an.y - P[an.j][1] : null;
    } else {
      dx = (m.cx ?? 130) + p.x - P[p.hx || m.hx || 'aN'][0];
    }
    if (dy == null) {
      const skip = new Set();
      for (const key of ['L', 'R', 'A', 'B']) if (p[key + 't']) { const [, , j1, j2, j3, s] = LIMB[key]; skip.add(j1 + s); skip.add(j2 + s); if (j3) skip.add(j3 + s); }
      let maxY = -1e9;
      for (const [k, v] of Object.entries(P)) if (!k.startsWith('root') && !skip.has(k)) maxY = Math.max(maxY, k === 'hd' ? v[1] + LEN.HD : v[1]);
      dy = (p.g - 2.5 - p.y) - maxY;
    }
    p.hip = [dx, dy];
  }
  applyTargets(p, front);
  return p;
}

function lerpPose(a, b, k, front) {
  const p = { hip: [mix(a.hip[0], b.hip[0], k), mix(a.hip[1], b.hip[1], k)], t: mix(a.t, b.t, k), h: mix(a.h, b.h, k), flip: k < 1 ? a.flip : b.flip };
  for (const key of ['L', 'R', 'A', 'B']) {
    p[key] = a[key].map((v, i) => mix(v, b[key][i], k));
    const ta = a[key + 't'], tb = b[key + 't'];
    if (ta && tb) p[key + 't'] = [mix(ta[0], tb[0], k), mix(ta[1], tb[1], k), tb[2]];
  }
  const P = applyTargets(p, front);
  return { p, P };
}

/* ---------- Dibujo ---------- */
const SVGNS = 'http://www.w3.org/2000/svg';
const COL = { near: '#A3E635', far: '#5F8F25', ghost: 'rgba(147,172,155,.38)', prop: 'rgba(163,230,53,.22)', propL: 'rgba(163,230,53,.5)', ground: 'rgba(163,230,53,.32)' };
function el(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
const pth = (...pts) => 'M' + pts.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L');

function mirrorP(P, x0) {
  const o = {};
  for (const k in P) o[k] = [2 * x0 - P[k][0], P[k][1]];
  return o;
}

function drawProp(g, pr, kfs) {
  const G = HV.G;
  let x = pr.x, top = pr.top, w = pr.w || 40;
  if (pr.at) {
    const q = (kfs[pr.kf || 0] || kfs[0]).P[pr.at];
    x = q[0] - w / 2 + (pr.dx || 0);
    top = q[1] + (pr.dy || 0);
  }
  if (top == null && pr.h) top = G - pr.h;
  const st = { fill: COL.prop, stroke: COL.propL, 'stroke-width': 1.5 };
  switch (pr.k) {
    case 'box': el('rect', { x, y: top, width: w, height: G - top, rx: 3, ...st }, g); break;
    case 'bench':
      el('rect', { x, y: top, width: w, height: 6, rx: 2, ...st }, g);
      el('path', { d: `M${x + 5} ${top + 6}V${G}M${x + w - 5} ${top + 6}V${G}`, stroke: COL.propL, 'stroke-width': 2.5, fill: 'none' }, g); break;
    case 'table':
      el('path', { d: `M${x} ${top}H${x + w}M${x + 6} ${top}V${G}M${x + w - 4} ${top}V${G}`, stroke: COL.propL, 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }, g); break;
    case 'wall': el('rect', { x, y: 8, width: 10, height: G - 8, fill: COL.prop, stroke: COL.propL, 'stroke-width': 1.5 }, g); break;
    case 'door':
      el('rect', { x, y: 20, width: 8, height: G - 20, fill: COL.prop, stroke: COL.propL, 'stroke-width': 1.5 }, g);
      el('circle', { cx: x + 2, cy: pr.hy || 90, r: 3, fill: COL.propL }, g); break;
    case 'line': el('path', { d: `M${x} ${G - 1}v4`, stroke: '#FBBF24', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
      el('path', { d: `M${x - 18} ${G + 4}H${x + 18}`, stroke: 'rgba(251,191,36,.55)', 'stroke-width': 2, 'stroke-dasharray': '3 3' }, g); break;
    case 'cone': el('path', { d: `M${x - 8} ${G}L${x} ${G - 18}L${x + 8} ${G}Z`, fill: 'rgba(251,191,36,.35)', stroke: '#FBBF24', 'stroke-width': 1.5 }, g); break;
    case 'bar':
      el('path', { d: `M${pr.x1} ${pr.y}H${pr.x2}M${pr.x1 + 4} ${pr.y}V${G}M${pr.x2 - 4} ${pr.y}V${G}`, stroke: COL.propL, 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' }, g); break;
    case 'mat': el('rect', { x: pr.x, y: pr.y, width: pr.w, height: pr.h, rx: 10, fill: 'rgba(163,230,53,.07)', stroke: COL.prop, 'stroke-width': 1.5 }, g); break;
    case 'recline': el('path', { d: pr.d, stroke: COL.propL, 'stroke-width': 6, fill: 'none', 'stroke-linecap': 'round', opacity: .6 }, g); break;
    case 'floorPin': el('circle', { cx: pr.x, cy: G - 3, r: 4, fill: COL.propL }, g); break;
    case 'pulley': el('path', { d: `M${pr.x} 8V${G}`, stroke: COL.propL, 'stroke-width': 4, fill: 'none' }, g);
      el('circle', { cx: pr.x, cy: pr.y, r: 4, fill: COL.propL }, g); break;
  }
}

function drawFigure(g, color, farColor, w) {
  const mk = (c, sw) => el('path', { fill: 'none', stroke: c, 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
  const f = { R: mk(farColor, w - 0.8), B: mk(farColor, w - 1.2) };
  f.T = mk(color, w + 1.5);
  f.head = el('circle', { r: LEN.HD, fill: color }, g);
  f.L = mk(color, w); f.A = mk(color, w - 0.6);
  return f;
}
function updFigure(f, P) {
  f.R.setAttribute('d', pth(P.rootR, P.kF, P.aF, P.tF));
  f.B.setAttribute('d', pth(P.rootB, P.eF, P.hF));
  f.T.setAttribute('d', pth(P.hip, P.sh));
  f.head.setAttribute('cx', P.hd[0].toFixed(1)); f.head.setAttribute('cy', P.hd[1].toFixed(1));
  f.L.setAttribute('d', pth(P.rootL, P.kN, P.aN, P.tN));
  f.A.setAttribute('d', pth(P.rootA, P.eN, P.hN));
}

const ease = k => 0.5 - 0.5 * Math.cos(Math.PI * k);

/* Reproduce un movimiento en un contenedor. Devuelve { speed(v), stop() } */
function playMotion(host, id, opts = {}) {
  const m = MOTIONS[id];
  if (!m) return null;
  const front = !!m.front;
  const kfs = m.k.map(kf => {
    const p = resolvePose(kf.p, m);
    let P = fk(p, front);
    if (p.flip) P = mirrorP(P, p.hip[0]);
    return { ...kf, p, P };
  });
  const svg = el('svg', { viewBox: `0 0 ${HV.W} ${HV.H}`, role: 'img', 'aria-label': 'Animación del ejercicio' });
  host.innerHTML = '';
  host.appendChild(svg);
  const defs = el('defs', {}, svg);
  const gr = el('radialGradient', { id: 'hglow', cx: '50%', cy: '60%', r: '60%' }, defs);
  el('stop', { offset: '0', 'stop-color': 'rgba(163,230,53,.16)' }, gr); el('stop', { offset: '1', 'stop-color': 'rgba(163,230,53,0)' }, gr);
  el('rect', { x: 0, y: 0, width: HV.W, height: HV.H, fill: 'url(#hglow)' }, svg);
  const props = el('g', {}, svg);
  if (!m.noGround) {
    el('path', { d: `M6 ${HV.G}H${HV.W - 6}`, stroke: COL.ground, 'stroke-width': 1.5 }, props);
  }
  const ticks = el('path', { d: Array.from({ length: 14 }, (_, i) => `M${i * 24} ${HV.G + 7}h10`).join(''), stroke: 'rgba(163,230,53,.18)', 'stroke-width': 2 }, props);
  if (!m.scroll) ticks.style.display = 'none';
  (m.props || []).concat(opts.props || []).forEach(pr => {
    if (pr.k === 'fig') {
      const gp = resolvePose(pr.p, { ...m, front: pr.front ?? front });
      let GP = fk(gp, pr.front ?? front);
      if (pr.flip) GP = mirrorP(GP, gp.hip[0]);
      const gf = drawFigure(el('g', {}, props), COL.ghost, COL.ghost, 5);
      updFigure(gf, GP);
    } else drawProp(props, pr, kfs);
  });
  const shadow = el('ellipse', { cy: HV.G + 1, rx: 18, ry: 3, fill: 'rgba(0,0,0,.45)' }, svg);
  if (m.noGround) shadow.style.display = 'none';
  const fig = drawFigure(el('g', {}, svg), COL.near, front ? COL.near : COL.far, 6);
  const hold = opts.hold ?? m.hold;
  const holdG = el('g', {}, svg);
  const ropes = (m.ropes || []).map(r => ({ ...r, e: el('path', { stroke: 'rgba(230,244,220,.55)', 'stroke-width': r.w || 1.6, fill: 'none', 'stroke-linecap': 'round' }, holdG) }));
  let H1, H2;
  if (hold === 'db2' || hold === 'db1' || hold === 'dbHands' || hold === 'dbHip') {
    H1 = el('rect', { width: 12, height: 7, rx: 2.5, fill: '#D9F99D', stroke: '#0A1C12', 'stroke-width': 1.5 }, holdG);
    if (hold === 'db2') H2 = el('rect', { width: 12, height: 7, rx: 2.5, fill: '#6E8F4A', stroke: '#0A1C12', 'stroke-width': 1.5 }, holdG);
  } else if (hold === 'barBack' || hold === 'barHand' || hold === 'barHip') {
    H1 = el('circle', { r: 11, fill: 'rgba(217,249,157,.18)', stroke: '#D9F99D', 'stroke-width': 2.5 }, holdG);
    H2 = el('circle', { r: 2.5, fill: '#D9F99D' }, holdG);
  } else if (hold === 'ball') {
    H1 = el('circle', { r: 8, fill: '#E6F4DC', stroke: '#0A1C12', 'stroke-width': 1.5 }, holdG);
  } else if (hold === 'wheel') {
    H1 = el('circle', { r: 7, fill: 'none', stroke: '#D9F99D', 'stroke-width': 3 }, holdG);
  } else if (hold === 'handle') {
    H1 = el('path', { stroke: '#D9F99D', 'stroke-width': 3.5, 'stroke-linecap': 'round' }, holdG);
  } else if (hold === 'plate') {
    H1 = el('path', { stroke: '#D9F99D', 'stroke-width': 5, 'stroke-linecap': 'round' }, holdG);
  }

  // línea de tiempo
  const segs = [];
  let total = 0;
  kfs.forEach((_, i) => {
    const b = kfs[(i + 1) % kfs.length];
    segs.push({ a: kfs[i], b, start: total, dur: b.d, hold: b.w || 0 });
    total += b.d + (b.w || 0);
  });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let clock = 0, last = performance.now(), speed = 1, alive = true, lastLabel = null;

  function render(seg, k) {
    const sameK = k >= 1 ? 1 : k <= 0 ? 0 : (m.lin ? k : ease(k));
    const { p, P: P0 } = lerpPose(seg.a.p, seg.b.p, sameK, front);
    const P = p.flip ? mirrorP(P0, p.hip[0]) : P0;
    updFigure(fig, P);
    let lowest = -1e9;
    for (const kk of ['aN', 'aF', 'tN', 'tF']) lowest = Math.max(lowest, P[kk][1]);
    const air = Math.max(0, HV.G - 3 - lowest);
    shadow.setAttribute('cx', P.hip[0].toFixed(1));
    shadow.setAttribute('rx', (18 * Math.max(0.45, 1 - air / 70)).toFixed(1));
    shadow.setAttribute('opacity', Math.max(0.3, 1 - air / 80).toFixed(2));
    if (m.scroll) ticks.setAttribute('transform', `translate(${-((clock / 1000 * m.scroll) % 24)} 0)`);
    const hN = P.hN, hF = P.hF;
    if (H1) {
      if (hold === 'db2' || hold === 'db1' || hold === 'dbHands') { H1.setAttribute('x', hN[0] - 6); H1.setAttribute('y', hN[1] - 3.5); if (H2) { H2.setAttribute('x', hF[0] - 6); H2.setAttribute('y', hF[1] - 3.5); } }
      if (hold === 'dbHip') { H1.setAttribute('x', P.hip[0] - 6); H1.setAttribute('y', P.hip[1] - 10); }
      if (hold === 'barBack' || hold === 'barHand' || hold === 'barHip') {
        const c = hold === 'barBack' ? vadd(P.sh, vup(p.t - 90, 4)) : hold === 'barHip' ? [P.hip[0], P.hip[1] - 13] : hN;
        for (const e of [H1, H2]) { e.setAttribute('cx', c[0].toFixed(1)); e.setAttribute('cy', c[1].toFixed(1)); }
      }
      if (hold === 'ball') {
        const ba = seg.a.p.ball || vadd(seg.a.P.hN, [6, -2]), bb = seg.b.p.ball || vadd(seg.b.P.hN, [6, -2]);
        const c = (seg.a.p.ball || seg.b.p.ball) ? [mix(ba[0], bb[0], sameK), mix(ba[1], bb[1], sameK)] : vadd(hN, [6, -2]);
        H1.setAttribute('cx', c[0].toFixed(1)); H1.setAttribute('cy', c[1].toFixed(1));
      }
      if (hold === 'wheel') { H1.setAttribute('cx', hN[0].toFixed(1)); H1.setAttribute('cy', (HV.G - 7).toFixed(1)); }
      if (hold === 'handle') H1.setAttribute('d', `M${hN[0]} ${hN[1] - 5}V${hN[1] + 5}`);
      if (hold === 'plate') { const d = vdn(p.L[1] + 90, 9); H1.setAttribute('d', `M${P.tN[0] - d[0]} ${P.tN[1] - d[1]}L${P.tN[0] + d[0]} ${P.tN[1] + d[1]}`); }
    }
    for (const r of ropes) { const a = P[r.j]; r.e.setAttribute('d', `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${r.to[0]} ${r.to[1]}`); }
    const lab = seg.b.l || seg.a.l || '';
    if (opts.caption && lab !== lastLabel) { opts.caption.textContent = lab; lastLabel = lab; }
  }

  function tick(now) {
    if (!alive || !svg.isConnected) { alive = false; return; }
    const dt = Math.min(64, now - last); last = now;
    clock += dt * speed;
    if (reduce) {
      const i = Math.floor(clock / 1600) % kfs.length;
      render({ a: kfs[i], b: kfs[i] }, 1);
    } else {
      const tt = clock % total;
      const seg = segs.find(s => tt < s.start + s.dur + s.hold) || segs[segs.length - 1];
      const k = seg.dur ? (tt - seg.start) / seg.dur : 1;
      render(seg, k);
    }
    requestAnimationFrame(tick);
  }
  if (opts.freeze != null) { const f = kfs[opts.freeze]; render({ a: f, b: f }, 1); return { speed() {}, stop() {}, kfs }; }
  render(segs[0], 0);
  requestAnimationFrame(tick);
  return { speed: v => { speed = v; }, stop: () => { alive = false; }, kfs };
}

/* ---------- Movimientos ---------- */
const C = 130, AK = HV.G - 3;          // centro y altura del tobillo con el pie en el suelo
const KF = -1;                          // doblez de rodilla hacia adelante
const KB = 1;                           // doblez de rodilla hacia atrás
const K = (p, d, l, w) => ({ p, d, l, w });
const S0 = o => Object.assign({ t: 0, L: [0, 0], R: [0, 0], A: [4, 12], B: [-4, 8] }, o);
const F0 = o => Object.assign({ t: 0, L: [-3, 0], R: [3, 0], A: [-14, -6], B: [14, 6] }, o); // de frente
const hipFrom = (sh, t) => [sh[0] - Math.sin(t * D2R) * LEN.T, sh[1] + Math.cos(t * D2R) * LEN.T];

function runCycle(o) {
  const a = { t: o.t, L: [o.th, o.sh, 95], R: [-o.bk, -o.bk - o.kb, 20], A: [-o.ar, -o.ar + 85], B: [o.ar, o.ar + 95], y: o.y || 3 };
  const b = { t: o.t, L: a.R.slice(), R: a.L.slice(), A: a.B.slice(), B: a.A.slice(), y: o.y || 3 };
  return [a, b];
}
const RUN = runCycle({ t: 10, th: 55, sh: 5, bk: 35, kb: 60, ar: 40 });
const SPR = runCycle({ t: 18, th: 75, sh: 20, bk: 40, kb: 70, ar: 60, y: 5 });
const WLK = runCycle({ t: 2, th: 22, sh: 5, bk: 18, kb: 10, ar: 18, y: 0 });
WLK.forEach(p => { p.A = [p.A[0], p.A[0] + 8]; p.B = [p.B[0], p.B[0] + 8]; });

const MOTIONS = {
  run: { hx: 'hip', scroll: 70, k: [K(RUN[0], 300, 'Trote suave'), K(RUN[1], 300)] },
  sprint: { hx: 'hip', scroll: 170, k: [K(SPR[0], 190, 'Rápido, braceo activo'), K(SPR[1], 190)] },
  walk: { hx: 'hip', scroll: 38, k: [K(WLK[0], 520, 'Ritmo cómodo'), K(WLK[1], 520)] },
  farmer: { hx: 'hip', scroll: 38, hold: 'db1', k: [K({ ...WLK[0], A: [2, 2], B: [-15, -5] }, 520, 'Erguido, sin inclinarte'), K({ ...WLK[1], A: [2, 2], B: [20, 30] }, 520)] },

  fwdBack: { hx: 'hip', k: [
    K({ ...RUN[0], x: -45 }, 260, 'Hacia atrás'), K({ ...RUN[1], x: -20 }, 230, 'Rápido hacia adelante'), K({ ...RUN[0], x: 5 }, 230), K({ ...RUN[1], x: 30 }, 230), K({ ...RUN[0], x: 55 }, 230),
    K(S0({ t: -4, L: [25, -15], R: [-12, -45], A: [15, 110], B: [-15, 95], x: 35 }), 280, 'Hacia atrás'),
    K(S0({ t: -4, L: [-12, -45], R: [25, -15], A: [-15, 95], B: [15, 110], x: 10 }), 280), K(S0({ t: -4, L: [25, -15], R: [-12, -45], A: [15, 110], B: [-15, 95], x: -15 }), 280)] },

  sprintStart: { hx: 'hip', k: [
    K(S0({ t: 35, L: [55, -15], R: [-22, -25], A: [-35, 50], B: [45, 120], x: -95 }), 0, 'Posición de salida', 700),
    K({ ...SPR[0], x: -75 }, 220, 'Sal explosivo'), K({ ...SPR[1], x: -45 }, 200), K({ ...SPR[0], x: -15 }, 190), K({ ...SPR[1], x: 15 }, 190), K({ ...SPR[0], x: 45 }, 190, 'Frena suave', 300)] },

  cut: { hx: 'hip', k: [
    K({ ...RUN[0], x: -70 }, 0, 'Corre de frente'), K({ ...RUN[1], x: -45 }, 240), K({ ...RUN[0], x: -20 }, 240), K({ ...RUN[1], x: 0 }, 220),
    K(S0({ t: -18, L: [45, 25], R: [-20, -30], A: [40, 100], B: [-30, 40], x: 12 }), 220, 'Frena con el pie de afuera', 250),
    K({ ...RUN[0], x: -5, flip: true }, 240, 'Sal hacia el otro lado'), K({ ...RUN[1], x: -35, flip: true }, 240), K({ ...RUN[0], x: -65, flip: true }, 240, '', 300)] },

  hipOut: { front: true, hx: 'hip', k: [
    K(F0({}), 500, 'Vuelve a apoyar', 200),
    K(F0({ R: [30, 0, 80], A: [-25, -10], B: [10, 0] }), 420, 'Levanta la rodilla'),
    K(F0({ R: [85, 10, 80], A: [-35, -15], B: [10, 0], t: -4 }), 420, 'Ábrela hacia afuera', 250)] },
  hipIn: { front: true, hx: 'hip', k: [
    K(F0({}), 500, 'Vuelve a apoyar', 200),
    K(F0({ R: [85, 10, 80], A: [-35, -15], B: [10, 0], t: -4 }), 420, 'Rodilla afuera'),
    K(F0({ R: [-10, 15, 80], A: [-25, -10], B: [10, 0] }), 420, 'Llévala hacia adentro', 250)] },

  shuffle: { front: true, hx: 'hip', props: [{ k: 'cone', x: 215 }], k: [
    K(F0({ L: [-18, -8], R: [18, 8], A: [-30, -20], B: [30, 20], x: -60 }), 220, 'Pasos laterales, sin cruzar los pies'),
    K(F0({ L: [-4, -2], R: [4, 2], A: [-25, -15], B: [25, 15], x: -35, y: 3 }), 220), K(F0({ L: [-18, -8], R: [18, 8], A: [-30, -20], B: [30, 20], x: -10 }), 220),
    K(F0({ L: [-4, -2], R: [4, 2], A: [-25, -15], B: [25, 15], x: 15, y: 3 }), 220), K(F0({ L: [-18, -8], R: [18, 8], A: [-30, -20], B: [30, 20], x: 40 }), 220, 'Rodea el cono', 300),
    K(F0({ L: [-4, -2], R: [4, 2], A: [-25, -15], B: [25, 15], x: 15, y: 3 }), 220, 'Vuelve igual'), K(F0({ L: [-18, -8], R: [18, 8], A: [-30, -20], B: [30, 20], x: -10 }), 220),
    K(F0({ L: [-4, -2], R: [4, 2], A: [-25, -15], B: [25, 15], x: -35, y: 3 }), 220)] },

  shoulderJump: { front: true, hx: 'hip', props: [{ k: 'fig', front: true, p: F0({ t: -16, x: 66, A: [-14, -6], B: [30, 15] }) }], k: [
    K(F0({ x: -40 }), 500, 'Desplázate de lado', 200),
    K(F0({ L: [-22, 14], R: [22, -14], A: [-35, -20], B: [35, 20], x: -6 }), 450, 'Prepárate'),
    K(F0({ L: [-8, 0, -60], R: [12, 8, 60], A: [-50, -30], B: [20, 10], t: 18, x: 18, y: 22 }), 260, 'Salta y choca hombros'),
    K(F0({ L: [-22, 14], R: [22, -14], A: [-35, -20], B: [35, 20], x: 22 }), 260, 'Aterriza con ambos pies, rodillas flexionadas', 450)] },

  plank: { anchor: { j: 'eN', x: C + 42, y: HV.G - 3 }, k: [
    K({ t: 84, L: [-84, -84, 20], R: [-84, -84, 20], A: [0, 90], B: [0, 90] }, 1500, 'Cuerpo en línea recta'),
    K({ t: 83, L: [-83, -83, 20], R: [-83, -83, 20], A: [0, 90], B: [0, 90] }, 1500, 'Aprieta abdomen y glúteos')] },
  plankReach: { anchor: { j: 'eN', x: C + 52, y: HV.G - 3 }, k: [
    K({ t: 86, L: [-86, -86, 20], R: [-86, -86, 20], A: [38, 92], B: [38, 92] }, 1500, 'Codos por delante de los hombros'),
    K({ t: 85, L: [-85, -85, 20], R: [-85, -85, 20], A: [38, 92], B: [38, 92] }, 1500, 'Sin hundir la cadera')] },
  plankTaps: { anchor: { j: 'tN', x: C - 62, y: HV.G - 2 }, k: [
    K({ t: 76, L: [-76, -76, 10], R: [-76, -76, 10], At: [C + 26, AK, 1], Bt: [C + 26, AK, 1] }, 450, 'Manos bajo los hombros'),
    K({ t: 76, L: [-76, -76, 10], R: [-76, -76, 10], A: [62, -150], Bt: [C + 26, AK, 1] }, 450, 'Toca el hombro contrario', 150),
    K({ t: 76, L: [-76, -76, 10], R: [-76, -76, 10], At: [C + 26, AK, 1], Bt: [C + 26, AK, 1] }, 450, 'Cadera quieta'),
    K({ t: 76, L: [-76, -76, 10], R: [-76, -76, 10], At: [C + 26, AK, 1], B: [62, -150] }, 450, 'Cambia de mano', 150)] },
  sidePlank: { anchor: { j: 'eN', x: C + 48, y: HV.G - 3 }, k: [
    K({ t: 70, L: [-70, -70, 10], R: [-68, -68, 10], A: [0, 90], B: [175, 178] }, 1500, 'Cadera alta, cuerpo en línea'),
    K({ t: 72, L: [-72, -72, 10], R: [-70, -70, 10], A: [0, 90], B: [178, 180] }, 1500, 'Aguanta sin dejar caer la cadera')] },
  sidePlankKnee: { anchor: { j: 'eN', x: C + 40, y: HV.G - 3 }, k: [
    K({ t: 62, L: [-62, -92, -92], R: [-60, -92, -92], A: [0, 90], B: [175, 178] }, 1500, 'Apoyo en rodilla y antebrazo'),
    K({ t: 64, L: [-64, -92, -92], R: [-62, -92, -92], A: [0, 90], B: [178, 180] }, 1500, 'Cadera alta')] },
  sidePlankLeg: { anchor: { j: 'eN', x: C + 48, y: HV.G - 3 }, k: [
    K({ t: 70, L: [-70, -70, 10], R: [-70, -70, 10], A: [0, 90], B: [175, 178] }, 700, 'Cuerpo en línea'),
    K({ t: 70, L: [-70, -70, 10], R: [-112, -112, -30], A: [0, 90], B: [175, 178] }, 700, 'Sube la pierna de arriba', 200)] },

  copen: { anchor: { j: 'eN', x: C + 62, y: HV.G - 3 }, props: [{ k: 'bench', at: 'aN', w: 44, dy: 3 }], k: [
    K({ t: 100, L: [-96, -96, -96], R: [-55, -15, 20], A: [0, 90], B: [150, 150] }, 900, 'Pie de arriba en el banco'),
    K({ t: 102, L: [-96, -96, -96], R: [-93, -93, -93], A: [0, 90], B: [150, 150] }, 900, 'Cuerpo en línea, sube la pierna de abajo', 300)] },
  copenShort: { anchor: { j: 'eN', x: C + 62, y: HV.G - 3 }, props: [{ k: 'bench', at: 'kN', w: 52, dx: -12, dy: 3 }], k: [
    K({ t: 100, L: [-96, -96, -96], R: [-55, -15, 20], A: [0, 90], B: [150, 150] }, 900, 'Rodilla de arriba en el banco'),
    K({ t: 102, L: [-96, -96, -96], R: [-93, -93, -93], A: [0, 90], B: [150, 150] }, 900, 'Cuerpo en línea, sube la pierna de abajo', 300)] },
  copenDyn: { anchor: { j: 'eN', x: C + 62, y: HV.G - 3 }, props: [{ k: 'bench', at: 'aN', w: 44, dy: 3 }], k: [
    K({ t: 108, L: [-100, -96, -96], R: [-60, -20, 20], A: [0, 90], B: [150, 150] }, 700, 'Baja la cadera'),
    K({ t: 98, L: [-94, -94, -96], R: [-93, -93, -93], A: [0, 90], B: [150, 150] }, 700, 'Sube hasta quedar en línea', 200)] },

  nordic: { anchor: { j: 'kN', x: C - 6, y: HV.G - 4 },
    props: [{ k: 'fig', p: { hip: [C - 74, HV.G - 34], t: 30, L: [0, -90, 0], R: [0, -90, 0], At: [C - 34, HV.G - 7, -1], Bt: [C - 34, HV.G - 7, -1] } }],
    k: [
      K({ t: 0, L: [0, -90, 0], R: [0, -90, 0], A: [30, 150], B: [30, 150] }, 900, 'Sube empujando con las manos', 600),
      K({ t: 48, L: [-48, -90, 0], R: [-48, -90, 0], A: [40, 140], B: [40, 140] }, 2200, 'Baja lo más lento que puedas'),
      K({ t: 76, L: [-76, -90, 0], R: [-76, -90, 0], A: [70, 40], B: [70, 40] }, 700, 'Frena con las manos', 250)] },

  balance: { hx: 'aN', k: [
    K(S0({ R: [72, -5], A: [60, 75], B: [45, 60] }), 1200, 'Aguanta en una pierna'),
    K(S0({ t: 4, R: [75, -5], A: [70, 85], B: [40, 55] }), 1200, 'Rodilla de apoyo un poco flexionada')] },

  squat: { k: [
    K({ hip: [C - 2, AK - 54], t: 2, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [4, 10], B: [-4, 6] }, 800, 'Sube empujando el suelo', 500),
    K({ hip: [C - 30, AK - 27], t: 42, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [85, 88], B: [80, 85] }, 1000, 'Cadera atrás y abajo', 200)] },
  goblet: { hold: 'dbHands', k: [
    K({ hip: [C - 2, AK - 54], t: 2, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [22, 165], B: [22, 165] }, 800, 'Sube empujando el suelo', 500),
    K({ hip: [C - 30, AK - 27], t: 38, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [55, 195], B: [55, 195] }, 1000, 'Codos entre las rodillas', 200)] },
  barSquat: { hold: 'barBack', k: [
    K({ hip: [C - 2, AK - 54], t: 2, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [-30, 150], B: [-30, 150] }, 900, 'Sube empujando el suelo', 500),
    K({ hip: [C - 32, AK - 28], t: 44, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [10, 175], B: [10, 175] }, 1100, 'Baja con el abdomen firme', 200)] },
  boxSquat: { props: [{ k: 'box', at: 'hip', kf: 1, w: 30, dx: -6, dy: 8 }], k: [
    K({ hip: [C - 2, AK - 54], t: 2, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [4, 10], B: [-4, 6] }, 800, 'Sube sin balancearte', 500),
    K({ hip: [C - 30, AK - 29], t: 38, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [85, 88], B: [80, 85] }, 1000, 'Toca el cajón sin dejarte caer', 300)] },
  pauseSquat: { k: [
    K({ hip: [C - 2, AK - 54], t: 2, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [4, 10], B: [-4, 6] }, 800, 'Sube empujando el suelo', 500),
    K({ hip: [C - 30, AK - 27], t: 42, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [85, 88], B: [80, 85] }, 1000, 'Pausa de 3 s abajo', 2400)] },
  pistolBox: { props: [{ k: 'box', at: 'hip', kf: 1, w: 30, dx: -6, dy: 8 }], k: [
    K({ hip: [C - 2, AK - 54], t: 2, Lt: [C, AK, KF], R: [25, 25, 90], A: [30, 40], B: [20, 30] }, 900, 'Sube con una sola pierna', 400),
    K({ hip: [C - 28, AK - 31], t: 36, Lt: [C, AK, KF], R: [78, 82, 100], A: [88, 90], B: [80, 85] }, 1100, 'Baja hasta tocar el cajón', 300)] },
  legpress: { props: [{ k: 'recline', d: `M${C - 64} ${HV.G - 70}L${C - 30} ${HV.G - 22}L${C + 6} ${HV.G - 22}` }], hold: 'plate', k: [
    K({ hip: [C - 26, HV.G - 26], t: -52, L: [142, 58, 150], R: [140, 56, 150], A: [-60, -20], B: [-60, -20] }, 1100, 'Baja controlado'),
    K({ hip: [C - 26, HV.G - 26], t: -52, L: [112, 108, 200], R: [110, 106, 200], A: [-60, -20], B: [-60, -20] }, 900, 'Empuja sin bloquear las rodillas', 300)] },

  lunge: { k: [
    K({ hip: [C + 6, AK - 54], t: 0, Lt: [C + 10, AK, KF], Rt: [C + 4, AK, KF], A: [4, 10], B: [-4, 6] }, 800, 'Vuelve empujando con la pierna de adelante', 400),
    K({ hip: [C - 2, AK - 44], t: 2, Lt: [C + 10, AK, KF], Rt: [C - 26, AK - 14, KF], A: [10, 20], B: [-10, 0] }, 450, 'Paso largo hacia atrás'),
    K({ hip: [C - 10, AK - 30], t: 4, Lt: [C + 10, AK, KF], Rt: [C - 44, AK - 6, KF], A: [10, 20], B: [-10, 0] }, 700, 'Baja la rodilla de atrás', 300)] },
  bulgarian: { hold: undefined, props: [{ k: 'bench', x: C - 88, w: 42, top: AK - 36 }], k: [
    K({ hip: [C - 8, AK - 50], t: 6, Lt: [C + 6, AK, KF], Rt: [C - 56, AK - 38, KF], A: [4, 10], B: [-4, 6] }, 900, 'Sube empujando con el talón', 400),
    K({ hip: [C - 18, AK - 29], t: 12, Lt: [C + 6, AK, KF], Rt: [C - 56, AK - 38, KF], A: [10, 15], B: [-10, 0] }, 1000, 'Baja vertical, torso alto', 300)] },
  stepUp: { props: [{ k: 'box', x: C + 22, w: 50, h: 22 }], k: [
    K({ hip: [C + 4, AK - 50], t: 6, Lt: [C + 36, AK - 22, KF], Rt: [C - 6, AK, KF], A: [-20, 0], B: [25, 60] }, 800, 'Baja controlado', 400),
    K({ hip: [C + 34, AK - 75], t: 2, Lt: [C + 36, AK - 22, KF], Rt: [C + 22, AK - 42, KF], A: [25, 60], B: [-20, 0] }, 650, 'Sube empujando con la pierna de arriba', 250)] },

  jump: { hx: 'aN', k: [
    K(S0({ A: [4, 10], B: [-4, 6] }), 500, 'De pie, relajado', 400),
    K(S0({ t: 30, L: [62, -30], R: [62, -30], A: [-55, -40], B: [-55, -40] }), 380, 'Baja rápido'),
    K(S0({ y: 16, L: [3, 3, 25], R: [3, 3, 25], A: [168, 172], B: [165, 170] }), 230, 'Salta al máximo', 60),
    K(S0({ t: 26, L: [55, -25], R: [55, -25], A: [55, 70], B: [50, 65] }), 240, 'Aterriza suave', 350)] },
  squatJump: { hx: 'aN', k: [
    K(S0({ A: [4, 10], B: [-4, 6] }), 500, 'Ponte de pie', 400),
    K(S0({ t: 36, L: [86, -28], R: [86, -28], A: [55, 70], B: [50, 65] }), 800, 'Pausa 2 s abajo', 1500),
    K(S0({ y: 16, L: [3, 3, 25], R: [3, 3, 25], A: [160, 170], B: [158, 168] }), 240, 'Sal explosivo', 60),
    K(S0({ t: 26, L: [55, -25], R: [55, -25], A: [55, 70], B: [50, 65] }), 240, 'Aterriza suave', 350)] },
  jumpStick: { hx: 'aN', k: [
    K(S0({ A: [4, 10], B: [-4, 6] }), 500, 'Ponte de pie', 300),
    K(S0({ t: 30, L: [62, -30], R: [62, -30], A: [-55, -40], B: [-55, -40] }), 380, 'Baja y salta'),
    K(S0({ y: 14, L: [3, 3, 25], R: [3, 3, 25], A: [150, 165], B: [148, 160] }), 230, '', 50),
    K(S0({ t: 28, L: [58, -26], R: [58, -26], A: [60, 75], B: [55, 70] }), 240, 'Aguanta 2 s quieto', 1700)] },
  pogo: { hx: 'aN', lin: false, k: [
    K(S0({ L: [4, 0, 55], R: [4, 0, 55], A: [25, 100], B: [20, 95] }), 170, 'Rebota sobre la punta del pie'),
    K(S0({ y: 10, L: [2, 2, 30], R: [2, 2, 30], A: [30, 110], B: [25, 105] }), 170)] },
  lineFB: { hx: 'aN', props: [{ k: 'line', x: C + 4 }], k: [
    K(S0({ x: -12, L: [14, -8, 70], R: [14, -8, 70], A: [25, 95], B: [20, 90] }), 190, 'Contactos cortos'),
    K(S0({ x: 0, y: 10, L: [6, 0, 35], R: [6, 0, 35], A: [25, 100], B: [20, 95] }), 190),
    K(S0({ x: 12, L: [14, -8, 70], R: [14, -8, 70], A: [25, 95], B: [20, 90] }), 190, 'Adelante y atrás sobre la línea'),
    K(S0({ x: 0, y: 10, L: [6, 0, 35], R: [6, 0, 35], A: [25, 100], B: [20, 95] }), 190)] },
  lineLat: { front: true, hx: 'hip', props: [{ k: 'line', x: C }], k: [
    K(F0({ x: -14, L: [-5, 3], R: [5, -3], A: [-20, -10], B: [20, 10] }), 190, 'Pies juntos'),
    K(F0({ x: 0, y: 10, L: [-2, 0], R: [2, 0], A: [-25, -15], B: [25, 15] }), 190),
    K(F0({ x: 14, L: [-5, 3], R: [5, -3], A: [-20, -10], B: [20, 10] }), 190, 'De lado a lado de la línea'),
    K(F0({ x: 0, y: 10, L: [-2, 0], R: [2, 0], A: [-25, -15], B: [25, 15] }), 190)] },
  askip: { hx: 'hip', scroll: 45, k: [
    K(S0({ t: 4, L: [88, 0, 70], R: [2, 2, 60], A: [-40, 50], B: [55, 140], y: 4 }), 300, 'Rodilla arriba, pie bajo la cadera'),
    K(S0({ t: 4, L: [2, 2, 60], R: [88, 0, 70], A: [55, 140], B: [-40, 50], y: 4 }), 300)] },
  bounds: { hx: 'hip', scroll: 120, k: [
    K(S0({ t: 12, L: [72, 28, 75], R: [-30, -65, 10], A: [-45, 40], B: [60, 140], y: 16 }), 340, 'Zancadas largas y potentes'),
    K(S0({ t: 12, L: [-30, -65, 10], R: [72, 28, 75], A: [60, 140], B: [-45, 40], y: 16 }), 340)] },
  singleHop: { hx: 'aN', k: [
    K(S0({ L: [24, -14, 80], R: [20, -75], A: [25, 95], B: [-20, 70] }), 220, 'Rebota en una pierna'),
    K(S0({ y: 14, L: [6, 4, 35], R: [20, -75], A: [40, 120], B: [-10, 80] }), 220, 'Rodilla alineada con el pie')] },
  singleHopFwd: { hx: 'hip', scroll: 55, k: [
    K(S0({ t: 8, L: [28, -14, 80], R: [25, -80], A: [-25, 60], B: [35, 120] }), 230, 'Aterriza estable'),
    K(S0({ t: 8, y: 16, L: [8, 4, 35], R: [35, -60], A: [35, 120], B: [-25, 60] }), 230, 'Salta hacia adelante en una pierna')] },
  skater: { front: true, hx: 'hip', k: [
    K(F0({ x: 34, t: 10, R: [6, -6, 80], L: [28, 38, -30], A: [-45, -30], B: [20, 30] }), 300, 'Aterriza y frena en una pierna', 250),
    K(F0({ x: 0, y: 16, L: [-22, -16], R: [22, 16], A: [-50, -40], B: [50, 40] }), 260, 'Salta de lado'),
    K(F0({ x: -34, t: -10, L: [-6, 6, -80], R: [-28, -38, 30], A: [-20, -30], B: [45, 30] }), 260, 'Aterriza y frena en la otra', 250),
    K(F0({ x: 0, y: 16, L: [-22, -16], R: [22, 16], A: [-50, -40], B: [50, 40] }), 260)] },
  broad: { hx: 'aN', k: [
    K(S0({ x: -50 }), 0, 'Pies al ancho de cadera', 400),
    K(S0({ x: -50, t: 40, L: [64, -30], R: [64, -30], A: [-80, -60], B: [-80, -60] }), 420, 'Brazos atrás, baja'),
    K(S0({ x: -12, y: 20, t: 18, L: [50, 0, 60], R: [48, -2, 60], A: [110, 120], B: [105, 115] }), 260, 'Salta lejos'),
    K(S0({ x: 30, t: 34, L: [66, -26], R: [66, -26], A: [90, 92], B: [85, 88] }), 260, 'Aterriza y estabiliza', 900),
    K(S0({ x: 30 }), 500, '', 300)] },
  boxJump: { hx: 'aN', cx: 92, props: [{ k: 'box', x: 120, w: 50, h: 36 }], k: [
    K(S0({ x: -26 }), 0, 'Frente al cajón', 400),
    K(S0({ x: -26, t: 34, L: [62, -30], R: [62, -30], A: [-60, -45], B: [-60, -45] }), 380, 'Brazos atrás, baja'),
    K(S0({ x: 12, y: 46, t: 12, L: [88, 0, 70], R: [86, -2, 70], A: [100, 110], B: [95, 105] }), 280, 'Salta'),
    K(S0({ x: 46, g: HV.G - 36, t: 30, L: [62, -28], R: [62, -28], A: [70, 80], B: [65, 75] }), 240, 'Aterriza suave arriba', 400),
    K(S0({ x: 46, g: HV.G - 36 }), 400, 'Ponte de pie', 300),
    K(S0({ x: 78, g: HV.G - 36, L: [40, -5], R: [-10, -30] }), 400, 'Baja caminando, no saltando'),
    K(S0({ x: 98 }), 450, '', 300)] },
  drop: { hx: 'aN', cx: 90, props: [{ k: 'box', x: 56, w: 46, h: 30 }], k: [
    K(S0({ x: -12, g: HV.G - 30 }), 0, 'Arriba del cajón', 500),
    K(S0({ x: 24, y: 12, L: [30, 10, 40], R: [-5, -10, 40], A: [30, 50], B: [20, 40] }), 320, 'Déjate caer'),
    K(S0({ x: 30, t: 18, L: [38, -18], R: [38, -18], A: [-35, -20], B: [-35, -20] }), 200, 'Toca el suelo y rebota ya'),
    K(S0({ x: 30, y: 18, L: [3, 3, 25], R: [3, 3, 25], A: [165, 172], B: [160, 168] }), 220, ''),
    K(S0({ x: 30, t: 26, L: [55, -25], R: [55, -25], A: [55, 70], B: [50, 65] }), 240, 'Aterriza suave', 500)] },
  depthSprint: { hx: 'hip', cx: 70, props: [{ k: 'box', x: 34, w: 42, h: 30 }], k: [
    K(S0({ x: -15, g: HV.G - 30, hx: 'aN' }), 0, 'Arriba del cajón', 500),
    K(S0({ x: 12, y: 12, L: [30, 10, 40], R: [-5, -10, 40], A: [30, 50], B: [20, 40], hx: 'aN' }), 320, 'Déjate caer'),
    K(S0({ x: 22, t: 24, L: [45, -20], R: [45, -20], A: [-35, -20], B: [-35, -20] }), 200, 'Rebota'),
    K({ ...SPR[0], x: 45 }, 210, 'Sal a sprint'), K({ ...SPR[1], x: 70 }, 200), K({ ...SPR[0], x: 95 }, 190), K({ ...SPR[1], x: 118 }, 190, '', 300)] },

  stepUpFast: { props: [{ k: 'box', x: C + 22, w: 50, h: 26 }], k: [
    K({ hip: [C + 4, AK - 48], t: 8, Lt: [C + 36, AK - 26, KF], Rt: [C - 6, AK, KF], A: [-30, 10], B: [35, 80] }, 600, 'Baja controlado', 300),
    K({ hip: [C + 34, AK - 79], t: 2, Lt: [C + 36, AK - 26, KF], Rt: [C + 28, AK - 52, KF], A: [40, 110], B: [-35, 0] }, 300, 'Sube explosivo', 300)] },
  swing: { hold: 'dbHands', k: [
    K({ hip: [C - 22, AK - 46], t: 64, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [-28, -32], B: [-28, -32] }, 480, 'Cadera atrás, mancuerna entre las piernas'),
    K({ hip: [C - 1, AK - 54], t: -3, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [92, 92], B: [90, 90] }, 420, 'Empuja la cadera, la mancuerna flota', 120)] },
  chestPass: { hold: 'ball', props: [{ k: 'wall', x: 234 }], k: [
    K({ hip: [C - 6, AK - 50], t: 8, Lt: [C + 8, AK, KF], Rt: [C - 18, AK, KF], A: [28, 150], B: [28, 150] }, 450, 'Balón al pecho', 350),
    K({ hip: [C - 2, AK - 51], t: 12, Lt: [C + 8, AK, KF], Rt: [C - 18, AK, KF], A: [86, 88], B: [86, 88] }, 160, 'Lanza tan fuerte como puedas'),
    K({ hip: [C - 2, AK - 51], t: 12, Lt: [C + 8, AK, KF], Rt: [C - 18, AK, KF], A: [86, 88], B: [86, 88], ball: [226, AK - 72] }, 220, ''),
    K({ hip: [C - 4, AK - 51], t: 10, Lt: [C + 8, AK, KF], Rt: [C - 18, AK, KF], A: [75, 95], B: [75, 95] }, 300, 'Recíbelo')] },

  pushup: { anchor: { j: 'tN', x: C - 62, y: HV.G - 2 }, k: [
    K({ t: 74, L: [-74, -74, 10], R: [-74, -74, 10], At: [C + 26, AK, 1], Bt: [C + 26, AK, 1] }, 700, 'Empuja y vuelve arriba', 300),
    K({ t: 85, L: [-85, -85, 10], R: [-85, -85, 10], At: [C + 26, AK, 1], Bt: [C + 26, AK, 1] }, 900, 'Baja con el cuerpo recto', 150)] },
  inclinePush: { anchor: { j: 'tN', x: C - 72, y: HV.G - 2 }, props: [{ k: 'table', at: 'hN', w: 56, dx: 14, dy: 3 }], k: [
    K({ t: 52, L: [-52, -52, 10], R: [-52, -52, 10], At: [C + 4, HV.G - 34, 1], Bt: [C + 4, HV.G - 34, 1] }, 700, 'Empuja y vuelve arriba', 300),
    K({ t: 64, L: [-64, -64, 10], R: [-64, -64, 10], At: [C + 4, HV.G - 34, 1], Bt: [C + 4, HV.G - 34, 1] }, 900, 'Pecho al borde de la mesa', 150)] },
  declinePush: { anchor: { j: 'tN', x: C - 66, y: HV.G - 32 }, props: [{ k: 'box', x: C - 92, w: 40, h: 30 }], k: [
    K({ t: 92, L: [-92, -92, 10], R: [-92, -92, 10], At: [C + 26, AK, 1], Bt: [C + 26, AK, 1] }, 700, 'Empuja y vuelve arriba', 300),
    K({ t: 104, L: [-104, -104, 10], R: [-104, -104, 10], At: [C + 26, AK, 1], Bt: [C + 26, AK, 1] }, 900, 'Baja con el cuerpo recto', 150)] },
  pike: { anchor: { j: 'tN', x: C - 48, y: HV.G - 2 }, k: [
    K({ t: 128, L: [-38, -38, 10], R: [-38, -38, 10], At: [C + 14, AK, 1], Bt: [C + 14, AK, 1] }, 700, 'Empuja y vuelve arriba', 300),
    K({ t: 150, L: [-32, -32, 10], R: [-32, -32, 10], At: [C + 14, AK, 1], Bt: [C + 14, AK, 1] }, 900, 'Cabeza entre las manos', 150)] },
  pikeTable: { anchor: { j: 'tN', x: C - 56, y: HV.G - 2 }, props: [{ k: 'table', at: 'hN', w: 50, dx: 12, dy: 3 }], k: [
    K({ t: 120, L: [-40, -40, 10], R: [-40, -40, 10], At: [C + 10, HV.G - 34, 1], Bt: [C + 10, HV.G - 34, 1] }, 700, 'Empuja y vuelve arriba', 300),
    K({ t: 140, L: [-34, -34, 10], R: [-34, -34, 10], At: [C + 10, HV.G - 34, 1], Bt: [C + 10, HV.G - 34, 1] }, 900, 'Cadera alta, baja la cabeza', 150)] },
  pikeFeet: { anchor: { j: 'tN', x: C - 36, y: HV.G - 34 }, props: [{ k: 'box', x: C - 58, w: 36, h: 32 }], k: [
    K({ t: 150, L: [-60, -60, 30], R: [-60, -60, 30], At: [C + 16, AK, 1], Bt: [C + 16, AK, 1] }, 700, 'Empuja y vuelve arriba', 300),
    K({ t: 165, L: [-55, -55, 30], R: [-55, -55, 30], At: [C + 16, AK, 1], Bt: [C + 16, AK, 1] }, 900, 'Cabeza entre las manos', 150)] },
  handstand: { props: [{ k: 'wall', x: C + 16 }], k: [
    K({ hip: hipFrom([C, AK - 36], 178), t: 178, L: [172, 172, 175], R: [174, 174, 175], At: [C, AK, 1], Bt: [C - 2, AK, 1] }, 1500, 'Brazos estirados, abdomen firme'),
    K({ hip: hipFrom([C, AK - 36], 176), t: 176, L: [170, 170, 175], R: [172, 172, 175], At: [C, AK, 1], Bt: [C - 2, AK, 1] }, 1500, 'Aguanta respirando')] },

  rdl: { hold: 'barHand', k: [
    K({ hip: [C - 2, AK - 54], t: 2, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [2, 2], B: [2, 2] }, 800, 'Sube apretando glúteos', 400),
    K({ hip: [C - 22, AK - 49], t: 76, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [0, 0], B: [0, 0] }, 1100, 'Cadera atrás, espalda recta', 200)] },
  sldl: { k: [
    K({ hip: [C - 2, AK - 54], t: 2, Lt: [C, AK, KF], R: [6, 6, 90], A: [4, 10], B: [-4, 6] }, 800, 'Vuelve apretando el glúteo', 300),
    K({ hip: [C - 20, AK - 50], t: 78, Lt: [C, AK, KF], R: [-78, -78, -10], A: [0, 0], B: [0, 0] }, 1100, 'Cadera y pierna de atrás en línea', 300)] },
  bridge: { k: [
    K({ hip: [C + 4, AK - 2], t: 90, Lt: [C - 24, AK, KB], Rt: [C - 26, AK, KB], A: [-88, -88], B: [-88, -88], L: [0, 0, -90], R: [0, 0, -90] }, 800, 'Baja controlado', 300),
    K({ hip: [C + 9, AK - 19], t: 118, Lt: [C - 24, AK, KB], Rt: [C - 26, AK, KB], A: [-80, -80], B: [-80, -80], L: [0, 0, -90], R: [0, 0, -90] }, 800, 'Empuja con los talones y aprieta', 900)] },
  bridge1: { k: [
    K({ hip: [C + 4, AK - 2], t: 90, Lt: [C - 24, AK, KB], R: [-150, -150, -150], A: [-88, -88], B: [-88, -88], L: [0, 0, -90] }, 800, 'Baja controlado', 300),
    K({ hip: [C + 9, AK - 19], t: 118, Lt: [C - 24, AK, KB], R: [-118, -118, -118], A: [-80, -80], B: [-80, -80], L: [0, 0, -90] }, 800, 'Sube con una pierna', 900)] },
  hipThrust: { props: [{ k: 'bench', x: C + 30, w: 56, top: HV.G - 29 }], k: [
    K({ hip: hipFrom([C + 36, HV.G - 33], 46), t: 46, Lt: [C - 28, AK, KB], Rt: [C - 30, AK, KB], A: [-35, -60], B: [-35, -60], L: [0, 0, -90], R: [0, 0, -90] }, 850, 'Baja controlado', 300),
    K({ hip: hipFrom([C + 36, HV.G - 33], 92), t: 92, Lt: [C - 28, AK, KB], Rt: [C - 30, AK, KB], A: [-80, -110], B: [-80, -110], L: [0, 0, -90], R: [0, 0, -90] }, 850, 'Cadera arriba, mentón al pecho', 900)] },
  hipThrust1: { props: [{ k: 'bench', x: C + 30, w: 56, top: HV.G - 29 }], k: [
    K({ hip: hipFrom([C + 36, HV.G - 33], 46), t: 46, Lt: [C - 28, AK, KB], R: [-160, -90, -90], A: [-35, -60], B: [-35, -60], L: [0, 0, -90] }, 850, 'Baja controlado', 300),
    K({ hip: hipFrom([C + 36, HV.G - 33], 92), t: 92, Lt: [C - 28, AK, KB], R: [-120, -120, -120], A: [-80, -110], B: [-80, -110], L: [0, 0, -90] }, 850, 'Sube con una pierna', 900)] },

  towelRow: { props: [{ k: 'door', x: 214, hy: 84 }], ropes: [{ j: 'hN', to: [216, 84] }], hx: 'aN', cx: C + 20, k: [
    K({ t: -28, L: [28, 28, 90], R: [26, 26, 90], At: [C + 36, 80, -1], Bt: [C + 36, 80, -1] }, 900, 'Baja estirando los brazos', 200),
    K({ t: -9, L: [9, 9, 90], R: [8, 8, 90], At: [C + 36, 80, -1], Bt: [C + 36, 80, -1] }, 800, 'Codos atrás, junta escápulas', 300)] },
  towelRow1: { props: [{ k: 'door', x: 214, hy: 84 }], ropes: [{ j: 'hN', to: [216, 84] }], hx: 'aN', cx: C + 20, k: [
    K({ t: -26, L: [26, 26, 90], R: [24, 24, 90], At: [C + 36, 80, -1], B: [5, 10] }, 900, 'Baja estirando el brazo', 200),
    K({ t: -9, L: [9, 9, 90], R: [8, 8, 90], At: [C + 36, 80, -1], B: [5, 10] }, 800, 'Codo atrás, sin girar el cuerpo', 300)] },
  invRow: { anchor: { j: 'aN', x: C - 62, y: AK - 1 }, props: [{ k: 'table', x: C + 24, w: 80, top: 84 }], k: [
    K({ t: 76, L: [-76, -76, 180], R: [-76, -76, 180], At: [C + 28, 88, 1], Bt: [C + 28, 88, 1] }, 900, 'Baja con el cuerpo recto', 200),
    K({ t: 62, L: [-62, -62, 180], R: [-62, -62, 180], At: [C + 28, 88, 1], Bt: [C + 28, 88, 1] }, 800, 'Pecho a la mesa', 300)] },
  invRowKnee: { props: [{ k: 'table', x: C + 18, w: 80, top: 84 }], k: [
    K({ hip: [C - 8, 128], t: 80, Lt: [C - 36, AK, KB], Rt: [C - 38, AK, KB], At: [C + 26, 88, 1], Bt: [C + 26, 88, 1], L: [0, 0, -90], R: [0, 0, -90] }, 900, 'Baja con la cadera alta', 200),
    K({ hip: [C - 6, 112], t: 76, Lt: [C - 36, AK, KB], Rt: [C - 38, AK, KB], At: [C + 26, 88, 1], Bt: [C + 26, 88, 1], L: [0, 0, -90], R: [0, 0, -90] }, 800, 'Pecho a la mesa', 300)] },
  invRowFeet: { anchor: { j: 'aN', x: C - 72, y: HV.G - 36 }, props: [{ k: 'box', x: C - 96, w: 36, h: 32 }, { k: 'table', x: C + 24, w: 80, top: 76 }], k: [
    K({ t: 89, L: [-89, -89, 180], R: [-89, -89, 180], At: [C + 26, 80, 1], Bt: [C + 26, 80, 1] }, 900, 'Baja con el cuerpo recto', 200),
    K({ t: 79, L: [-79, -79, 180], R: [-79, -79, 180], At: [C + 26, 80, 1], Bt: [C + 26, 80, 1] }, 800, 'Pecho a la mesa', 300)] },
  dbRow: { hold: 'db1', props: [{ k: 'bench', at: 'hF', w: 46, dx: 6, dy: 3 }], k: [
    K({ hip: [C - 18, AK - 52], t: 84, Lt: [C - 8, AK, KF], Rt: [C - 30, AK, KF], A: [0, 0], B: [2, 2] }, 800, 'Baja estirando el brazo', 200),
    K({ hip: [C - 18, AK - 52], t: 84, Lt: [C - 8, AK, KF], Rt: [C - 30, AK, KF], A: [-118, -2], B: [2, 2] }, 700, 'Tira hacia la cadera', 300)] },
  bentRow: { hold: 'db2', k: [
    K({ hip: [C - 18, AK - 50], t: 48, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [0, 0], B: [0, 0] }, 800, 'Baja estirando los brazos', 200),
    K({ hip: [C - 18, AK - 50], t: 48, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [-100, -10], B: [-100, -10] }, 700, 'Torso a 45°, codos atrás', 300)] },
  cableRow: { hold: 'handle', props: [{ k: 'box', x: C - 54, w: 40, h: 18 }, { k: 'pulley', x: 232, y: HV.G - 40 }], ropes: [{ j: 'hN', to: [232, HV.G - 40] }], k: [
    K({ hip: [C - 34, HV.G - 23], t: 4, L: [84, 62, 160], R: [84, 62, 160], A: [86, 88], B: [86, 88] }, 900, 'Estira los brazos sin encorvarte', 200),
    K({ hip: [C - 34, HV.G - 23], t: -2, L: [84, 62, 160], R: [84, 62, 160], A: [-80, 86], B: [-80, 86] }, 800, 'Pecho alto, tira al ombligo', 300)] },
  pulldown: { hold: 'handle', props: [{ k: 'box', x: C - 22, w: 36, h: 30 }, { k: 'pulley', x: 210, y: 10 }], ropes: [{ j: 'hN', to: [C + 4, 6] }], k: [
    K({ hip: [C - 6, HV.G - 36], t: -6, L: [88, 2, 90], R: [88, 2, 90], A: [172, 176], B: [172, 176] }, 900, 'Sube los brazos controlado', 200),
    K({ hip: [C - 6, HV.G - 36], t: -14, L: [88, 2, 90], R: [88, 2, 90], A: [-12, 172], B: [-12, 172] }, 800, 'Barra a la clavícula, pecho arriba', 300)] },
  pullNeg: { anchor: { j: 'hN', x: C + 6, y: 30 }, props: [{ k: 'bar', x1: C - 50, x2: C + 60, y: 28 }], k: [
    K({ t: 0, L: [12, -20, 60], R: [10, -22, 60], A: [22, 176], B: [22, 176] }, 800, 'Sube (salta o con ayuda)', 300),
    K({ t: 0, L: [6, -6, 50], R: [4, -8, 50], A: [178, 179], B: [178, 179] }, 3200, 'Baja lento: 3–5 s', 400)] },
  ytw: { front: true, noGround: true, anchor: { j: 'hip', x: C, y: 118 }, props: [{ k: 'mat', x: C - 66, y: 8, w: 132, h: 156 }], k: [
    K({ t: 0, L: [-4, -4, 0], R: [4, 4, 0], A: [-148, -150], B: [148, 150] }, 700, 'Y: brazos arriba en diagonal', 700),
    K({ t: 0, L: [-4, -4, 0], R: [4, 4, 0], A: [-92, -92], B: [92, 92] }, 700, 'T: brazos en cruz', 700),
    K({ t: 0, L: [-4, -4, 0], R: [4, 4, 0], A: [-55, -150], B: [55, 150] }, 700, 'W: codos abajo, junta escápulas', 700)] },
  deadbug: { k: [
    K({ hip: [C - 6, AK - 4], t: 90, L: [180, -90, 180], R: [180, -90, 180], A: [180, 180], B: [178, 178] }, 700, 'Vuelve al centro', 300),
    K({ hip: [C - 6, AK - 4], t: 90, L: [-96, -94, -100], R: [180, -90, 180], A: [180, 180], B: [96, 96] }, 900, 'Brazo y pierna contrarios', 300),
    K({ hip: [C - 6, AK - 4], t: 90, L: [180, -90, 180], R: [180, -90, 180], A: [180, 180], B: [178, 178] }, 700, 'Espalda baja pegada al suelo', 300),
    K({ hip: [C - 6, AK - 4], t: 90, L: [180, -90, 180], R: [-96, -94, -100], A: [96, 96], B: [178, 178] }, 900, 'Cambia de lado', 300)] },
  birddog: { hx: 'kN', cx: C - 20, k: [
    K({ t: 90, L: [0, -90, -90], R: [0, -90, -90], A: [0, 0], B: [0, 0] }, 700, 'Manos bajo hombros, rodillas bajo cadera', 300),
    K({ t: 90, L: [0, -90, -90], R: [-90, -90, -90], A: [96, 96], B: [0, 0] }, 900, 'Estira brazo y pierna contrarios', 600)] },
  wheel: { hold: 'wheel', anchor: { j: 'kN', x: C - 46, y: HV.G - 4 }, k: [
    K({ t: 32, L: [0, -90, -90], R: [0, -90, -90], At: [C - 12, HV.G - 7, 1], Bt: [C - 12, HV.G - 7, 1] }, 900, 'Vuelve sin arquear la espalda', 300),
    K({ t: 72, L: [-58, -90, -90], R: [-58, -90, -90], At: [C + 42, HV.G - 7, 1], Bt: [C + 42, HV.G - 7, 1] }, 1100, 'Sal solo hasta donde controles', 300)] },
  press: { hold: 'db2', k: [
    K({ hip: [C - 1, AK - 54], t: 0, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [24, 176], B: [24, 176] }, 800, 'Baja a la altura de los hombros', 200),
    K({ hip: [C - 1, AK - 54], t: 0, Lt: [C, AK, KF], Rt: [C - 3, AK, KF], A: [178, 180], B: [178, 180] }, 800, 'Empuja arriba sin arquear la espalda', 300)] },
  pressSeat: { hold: 'db2', props: [{ k: 'box', x: C - 22, w: 34, h: 30 }], k: [
    K({ hip: [C - 6, HV.G - 36], t: 0, L: [88, 2, 90], R: [88, 2, 90], A: [24, 176], B: [24, 176] }, 800, 'Baja a la altura de los hombros', 200),
    K({ hip: [C - 6, HV.G - 36], t: 0, L: [88, 2, 90], R: [88, 2, 90], A: [178, 180], B: [178, 180] }, 800, 'Empuja arriba, abdomen firme', 300)] },
  landmine: { props: [{ k: 'floorPin', x: 40 }], ropes: [{ j: 'hN', to: [40, HV.G - 3], w: 4 }], k: [
    K({ hip: [C - 4, AK - 52], t: 10, Lt: [C + 8, AK, KF], Rt: [C - 18, AK, KF], A: [26, 168], B: [20, 160] }, 800, 'Baja controlado', 200),
    K({ hip: [C - 2, AK - 52], t: 14, Lt: [C + 8, AK, KF], Rt: [C - 18, AK, KF], A: [128, 132], B: [20, 160] }, 700, 'Empuja hacia arriba y adelante', 300)] },
  bench: { hold: 'barHand', props: [{ k: 'bench', x: C - 40, w: 82, top: HV.G - 27 }], k: [
    K({ hip: [C - 24, HV.G - 31], t: 90, Lt: [C - 52, AK, KB], Rt: [C - 54, AK, KB], A: [178, 180], B: [178, 180], L: [0, 0, 90], R: [0, 0, 90] }, 900, 'Empuja hasta estirar', 300),
    K({ hip: [C - 24, HV.G - 31], t: 90, Lt: [C - 52, AK, KB], Rt: [C - 54, AK, KB], A: [-38, 172], B: [-38, 172], L: [0, 0, 90], R: [0, 0, 90] }, 1000, 'Baja a la mitad del pecho', 200)] },
  benchDB: { hold: 'db2', props: [{ k: 'bench', x: C - 40, w: 82, top: HV.G - 27 }], k: [
    K({ hip: [C - 24, HV.G - 31], t: 90, Lt: [C - 52, AK, KB], Rt: [C - 54, AK, KB], A: [178, 180], B: [178, 180], L: [0, 0, 90], R: [0, 0, 90] }, 900, 'Empuja hasta estirar', 300),
    K({ hip: [C - 24, HV.G - 31], t: 90, Lt: [C - 52, AK, KB], Rt: [C - 54, AK, KB], A: [-38, 172], B: [-38, 172], L: [0, 0, 90], R: [0, 0, 90] }, 1000, 'Baja hasta sentir el pecho estirado', 200)] },
  pallof: { hold: 'handle', props: [{ k: 'pulley', x: 22, y: AK - 76 }], ropes: [{ j: 'hN', to: [22, AK - 76] }], k: [
    K({ hip: [C - 4, AK - 50], t: 4, Lt: [C + 10, AK, KF], Rt: [C - 14, AK, KF], A: [26, 150], B: [26, 150] }, 700, 'Manos al pecho', 300),
    K({ hip: [C - 4, AK - 50], t: 4, Lt: [C + 10, AK, KF], Rt: [C - 14, AK, KF], A: [88, 90], B: [88, 90] }, 700, 'Empuja al frente y aguanta sin girar', 900)] },
  mobility: { k: [
    K({ hip: [C - 14, AK - 30], t: 4, Lt: [C + 18, AK, KF], R: [-6, -90, -90], A: [20, 60], B: [20, 60] }, 900, 'Vuelve atrás', 200),
    K({ hip: [C - 2, AK - 26], t: 0, Lt: [C + 18, AK, KF], R: [-28, -92, -90], A: [20, 60], B: [20, 60] }, 900, 'Lleva la cadera y la rodilla adelante', 600)] },
};
