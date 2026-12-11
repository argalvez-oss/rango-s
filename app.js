/* RANGO S — motor y pantallas. Todo se guarda en este dispositivo (localStorage). */
'use strict';

/* =========================================================
   1. Estado y utilidades
   ========================================================= */
const KEY = 'rangos.v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r0 = v => Math.round(v);
const r1 = v => Math.round(v * 10) / 10;
const fmt = v => Math.round(v).toLocaleString('es-EC');
const f1 = v => Number(v).toLocaleString('es-EC', { maximumFractionDigits: 1 });
const f2 = v => Number(v).toLocaleString('es-EC', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const DOW = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const DOW_L = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

function dkey(d = new Date()) {
  const z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(k, n) { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); }
function daysBetween(a, b) { return Math.round((parseKey(b) - parseKey(a)) / 864e5); }

const DEFAULT = () => ({
  v: 1, profile: null, xp: 0, rank: 'E', log: {}, tests: [], weights: [], water: {}, checkins: {},
  prog: {}, plio: { level: 1, sessions: 0 }, ab: 0, matches: [], noMatch: [], start: dkey(), introSeen: false,
});
let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return Object.assign(DEFAULT(), s); } catch (e) {}
  return DEFAULT();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('No se pudo guardar', 'El almacenamiento del navegador está lleno o bloqueado.', true); } }

const UI = { tab: 'home', ob: null, sheet: null, mission: null, timer: null };

/* =========================================================
   2. Nutrición (Tablas 1–3)
   ========================================================= */
const PAL = { sedentario: 1.4, ligero: 1.55, moderado: 1.75, muy: 1.95 };

function bmrOf(p) {
  const base = 10 * p.weight + 6.25 * p.height - 5 * p.age;
  return p.sex === 'F' ? base - 161 : p.sex === 'M' ? base + 5 : base - 78;
}
function nutrition(p, type = 'fuerza') {
  const w = p.weight;
  const bmr = bmrOf(p);
  const tdee = bmr * PAL[p.activity];
  let kcal = tdee, note = 'Mantenimiento';
  if (p.goal === 'perder') {
    const rate = p.football && p.phase === 'temporada' ? 0.005 : 0.006; // % peso/semana (≤0,7 % en temporada)
    kcal = tdee - (w * rate * 7700) / 7;
    note = `Déficit para bajar ~${f1(w * rate)} kg/semana`;
  } else if (p.goal === 'musculo') {
    const sur = p.level === 'principiante' ? 0.15 : 0.10;
    kcal = tdee * (1 + sur);
    note = `Superávit del ${r0(sur * 100)} % para ganar músculo`;
  } else if (p.goal === 'rendimiento') note = 'Mantenimiento con carbohidratos según el partido';
  const floor = bmr * 1.2;
  let floored = false;
  if (kcal < floor) { kcal = floor; floored = true; }
  const protKg = p.goal === 'perder' ? 2.2 : 1.8;
  const prot = protKg * w;
  const fat = Math.max((p.goal === 'perder' ? 0.22 : 0.25) * kcal / 9, 0.6 * w);
  let carbs = (kcal - prot * 4 - fat * 9) / 4;
  // Carbohidratos periodizados alrededor del partido (UEFA 2021)
  let carbNote = '';
  if (p.football && ['partido', 'activacion', 'recuperacion'].includes(type)) {
    const minC = (p.goal === 'perder' ? 5 : 6) * w;
    if (carbs < minC) { carbs = minC; kcal = prot * 4 + fat * 9 + carbs * 4; }
    carbNote = type === 'partido' ? 'Día de partido: 1–3 g/kg de carbohidratos 3–4 h antes y ~1 g/kg por hora durante 4 h después.'
      : type === 'activacion' ? 'Víspera de partido: carga de carbohidratos (6–8 g/kg).'
      : 'Día después del partido: recupera glucógeno (6–8 g/kg).';
  }
  const trainDay = !['descanso'].includes(type);
  const waterL = Math.max(p.sex === 'F' ? 1.6 : 2.0, 0.033 * w) + (trainDay ? 0.6 : 0);
  const bmi = w / ((p.height / 100) ** 2);
  const whtr = p.waist ? p.waist / p.height : null;
  return { bmr, tdee, kcal, note, floored, prot, fat, carbs, carbKg: carbs / w, protKg, waterL, glasses: Math.ceil(waterL / 0.25), bmi, whtr, carbNote };
}
function bmiLabel(bmi, whtr, trained) {
  if (bmi < 18.5) return ['Bajo peso', 'var(--cyan)'];
  if (bmi < 25) return ['Saludable', 'var(--lime)'];
  if (whtr && whtr < 0.5 && trained) return ['Probablemente masa muscular', 'var(--lime)'];
  if (bmi < 30) return ['Sobrepeso', 'var(--amber)'];
  return ['Obesidad', 'var(--red)'];
}

/* =========================================================
   3. Plan semanal y sesiones
   ========================================================= */
/* Partidos: fechas confirmadas (S.matches) o el día habitual si esa semana no se confirmó.
   S.noMatch guarda las semanas (domingo que las inicia) marcadas sin partido. */
const weekStart = k => addDays(k, -((parseKey(k).getDay() + 6) % 7)); // semanas de lunes a domingo
function matchesAround(k) {
  const p = S.profile, out = new Set();
  if (!p.football) return out;
  for (let w = -7; w <= 14; w += 7) {
    const ws = weekStart(addDays(k, w));
    const explicit = (S.matches || []).filter(m => weekStart(m) === ws);
    if (explicit.length) explicit.forEach(m => out.add(m));
    else if (!(S.noMatch || []).includes(ws) && p.matchDay != null && p.matchDay !== '') out.add(addDays(ws, (Number(p.matchDay) + 6) % 7));
  }
  return out;
}
const isConfirmed = k => (S.matches || []).includes(k);
function weekPlan(p, anchor = dkey()) {
  const ws = weekStart(anchor), M = matchesAround(anchor), isF = p.football;
  const nMatchWeek = [...M].filter(m => weekStart(m) === ws).length;
  const days = [];
  for (let i = 0; i < 7; i++) {
    const key = addDays(ws, i), dow = parseKey(key).getDay();
    let off = null;
    if (isF) for (let i = 0; i <= 6; i++) if (M.has(addDays(key, i))) { off = i; break; }
    const after = isF && M.has(addDays(key, -1));
    let type = p.trainDays.includes(dow) ? 'fuerza' : 'descanso', label = '';
    if (off === 0) { type = 'partido'; label = 'PARTIDO'; }
    else if (after) { type = 'recuperacion'; label = 'MD+1'; }
    else if (off === 1) { type = p.trainDays.includes(dow) ? 'activacion' : 'descanso'; label = 'MD−1'; }
    else if (off != null) label = `MD−${off}`;
    const est = off != null && !isConfirmed(addDays(key, off));
    days.push({ i, key, dow, type, off, label, est, plio: false, ab: null, nordic: false, cope: false,
      light: isF && (off === 2 || nMatchWeek >= 2), twoMatches: nMatchWeek >= 2 });
  }
  // Pliometría: 1/semana en temporada, 2 en pretemporada o sin competencia, separadas ≥48 h. Nada si hay 2 partidos.
  const maxPlio = nMatchWeek >= 2 ? 0 : isF && p.phase === 'temporada' ? 1 : 2;
  if (p.plio !== false && maxPlio) {
    let cands = days.filter(d => d.type === 'fuerza' && !d.light);
    if (isF) cands.sort((a, b) => Math.abs((a.off ?? 4) - 4) - Math.abs((b.off ?? 4) - 4));
    const chosen = [];
    for (const c of cands) {
      if (chosen.length >= maxPlio) break;
      if (chosen.every(x => Math.abs(x.i - c.i) >= 2)) chosen.push(c);
    }
    chosen.forEach(c => (c.plio = true));
  }
  // Fuerza A/B alternada; nórdico en A, Copenhague en B (nunca en MD−1)
  let n = 0, nord = 0, cope = 0;
  const maxCope = isF && p.phase === 'pretemporada' ? 3 : isF ? 1 : 2;
  days.forEach(d => {
    if (d.type !== 'fuerza') return;
    d.ab = n++ % 2 === 0 ? 'A' : 'B';
    if (d.ab === 'A' && nord < 2) { d.nordic = true; nord++; }
    if (d.ab === 'B' && cope < maxCope) { d.cope = true; cope++; }
  });
  if (isF && cope < maxCope) days.filter(d => d.type === 'fuerza' && !d.cope).slice(0, maxCope - cope).forEach(d => (d.cope = true));
  return days;
}
function dayOf(k) { return weekPlan(S.profile, k).find(d => d.key === k); }

const TYPE = {
  fuerza: { n: 'Fuerza', ic: 'dumbbell' }, plio: { n: 'Fuerza + Pliometría', ic: 'bolt' },
  partido: { n: 'Partido', ic: 'ball' }, activacion: { n: 'Activación', ic: 'spark' },
  recuperacion: { n: 'Recuperación', ic: 'leaf' }, descanso: { n: 'Descanso', ic: 'moon' },
};
const typeName = d => d.type === 'fuerza' && d.plio ? TYPE.plio.n : TYPE[d.type].n;
const typeIc = d => d.type === 'fuerza' && d.plio ? 'bolt' : TYPE[d.type].ic;

function resolveEx(slot, p) {
  const L = LIB[slot], eq = p.equipment;
  let v = L[eq] || L.corporal;
  for (const iss of p.issues || []) {
    const sub = L.sub && L.sub[iss] && L.sub[iss][eq];
    if (sub) return { id: `${slot}:${eq}:${iss}`, slot, name: sub, load: eq !== 'corporal', upper: !!v.upper, mode: v.mode || 'reps', cue: 'Variante adaptada a tu molestia. Trabaja en un rango sin dolor.' };
  }
  const id = `${slot}:${eq}`;
  if (v.ladder) {
    const start = { principiante: 0, intermedio: 1, avanzado: 2 }[p.level] || 0;
    const st = S.prog[id] || (S.prog[id] = { idx: Math.min(start, v.ladder.length - 1) });
    return { id, slot, name: v.ladder[st.idx], ladder: v.ladder, idx: st.idx, load: false, upper: !!v.upper, mode: v.mode || 'reps', cue: v.cue };
  }
  return { id, slot, name: v.name, load: !!v.load, upper: !!v.upper, mode: v.mode || 'reps', cue: v.cue };
}
function presc(ex, p, d, check) {
  const main = MAIN_SLOTS.includes(ex.slot);
  let sets = p.level === 'principiante' ? 2 : 3;
  if (p.level === 'avanzado' && main) sets = 4;
  if (d.light) sets = Math.max(2, sets - 1);
  if (check && (check.sleep < 6 || check.energy <= 2)) sets = Math.max(1, sets - 1);
  let range;
  if (ex.mode === 'time') range = p.level === 'principiante' ? [20, 40] : [30, 60];
  else if (p.goal === 'rendimiento' && main && p.level !== 'principiante') range = p.equipment === 'gimnasio' ? [4, 6] : [6, 10];
  else if (p.goal === 'musculo' || (p.goal === 'rendimiento')) range = [8, 12];
  else range = [10, 15];
  let rir = { principiante: 3, intermedio: 2, avanzado: 1 }[p.level];
  if (main) rir = Math.max(rir, 2);
  if (d.light) rir += 1;
  const rest = ex.mode === 'time' ? 60 : main ? (range[1] <= 6 ? 150 : 120) : (p.goal === 'perder' || p.goal === 'salud' ? 75 : 90);
  const st = S.prog[ex.id] || {};
  return { sets, range, rir, rest, kg: st.kg || '' };
}
function weeksSinceStart() { return Math.floor(daysBetween(S.start, dkey()) / 7) + 1; }

function plioBlock(p, check) {
  if ((p.issues || []).includes('salto')) {
    const ex = PLIO_NOJUMP.ex.filter(e => !e.eq || e.eq === p.equipment || p.equipment === 'gimnasio');
    return { level: 0, name: PLIO_NOJUMP.name, rest: PLIO_NOJUMP.rest, target: 0, ex: ex.map(e => ({ ...e })) };
  }
  let lv = S.plio.level;
  if ((p.issues || []).includes('rodilla') || p.age < 18) lv = 1;
  const L = PLIO[lv];
  const ramp = Math.min(1, S.plio.sessions / 6);
  let target = L.contacts[0] + (L.contacts[1] - L.contacts[0]) * ramp;
  if (p.football && p.phase === 'temporada') target *= 0.65;
  if (check && check.energy <= 2) target *= 0.8;
  const tot = L.ex.reduce((a, e) => a + e.s * e.r * e.c, 0);
  const f = target / tot;
  // Menos volumen: se acortan las series (no se quitan ejercicios). Más volumen: se agregan series.
  const ex = L.ex.map(e => f <= 1 ? { ...e, r: Math.max(3, Math.round(e.r * f)) } : { ...e, s: Math.max(1, Math.round(e.s * f)) });
  return { level: lv, name: L.name, rest: L.rest, target: r0(ex.reduce((a, e) => a + e.s * e.r * e.c, 0)), ex };
}

function buildMission(k, forceType) {
  const p = S.profile;
  const d0 = dayOf(k);
  const d = forceType ? { ...d0, type: forceType, plio: false, ab: d0.ab || (S.ab % 2 ? 'B' : 'A'), nordic: false, cope: false } : d0;
  if (forceType === 'fuerza' && !d.ab) d.ab = S.ab % 2 ? 'B' : 'A';
  const check = S.checkins[k];
  const pain = check && check.pain;
  const m = { key: k, type: d.type, plio: d.plio && !pain, label: d.label, parts: [] };
  const isF = p.football;
  const warm = { id: 'warm', kind: 'check', title: isF ? 'Calentamiento FIFA 11+' : 'Calentamiento', xp: 20,
    items: (d.type === 'partido' || d.type === 'activacion') ? FIFA11.filter(x => x.p !== 2) : FIFA11 };
  if (d.type === 'descanso') {
    m.parts.push({ id: 'walk', kind: 'check', title: 'Misión secundaria', xp: 20, items: [{ n: 'Caminata o trote suave', d: '30 min' }, { n: 'Movilidad de cadera y tobillo', d: '5 min' }] });
    return m;
  }
  if (d.type === 'partido') {
    m.parts.push(warm);
    m.parts.push({ id: 'match', kind: 'check', title: 'Partido', xp: 60, items: [{ n: 'Jugué el partido', d: '' }, { n: 'Comida de recuperación con carbohidratos y proteína', d: 'hasta 1 h después' }] });
    return m;
  }
  if (d.type === 'recuperacion') {
    m.parts.push({ id: 'recov', kind: 'check', title: 'Recuperación activa', xp: 20, items: [{ n: 'Caminata, bici o piscina suave', d: '20–30 min' }, { n: 'Movilidad general', d: '10 min' }, { n: 'Dormir 7 h o más', d: '' }] });
    return m;
  }
  m.parts.push(warm);
  if (d.type === 'activacion') {
    m.parts.push({ id: 'speed', kind: 'check', title: 'Activación de velocidad', xp: 30, items: [{ n: 'Sprints de 10 m al 90 %', d: '4 × 10 m, 1 min de pausa' }, { n: 'Cambios de dirección suaves', d: '3 × 2' }] });
    return m;
  }
  if (m.plio) {
    const b = plioBlock(p, check);
    m.parts.push({ id: 'plio', kind: 'plio', title: `Pliometría · ${b.level ? 'Nivel ' + b.level : b.name}`, xp: 30, block: b });
    if (isF) m.parts.push({ id: 'sprint', kind: 'check', title: 'Sprints cortos', xp: 10, items: [{ n: 'Sprint 10 m desde parado', d: '4 × 10 m, 90 s de pausa' }] });
  }
  const ab = d.ab || 'A';
  const exs = SLOTS[ab].map(slot => { const e = resolveEx(slot, p); return { ...e, rx: presc(e, p, d, check) }; });
  m.parts.push({ id: 'str', kind: 'str', title: `Fuerza · Sesión ${ab}`, xp: 40, ab, exs });
  const prev = [];
  if (d.nordic) { const nd = nordicDose(countPart('nordic') < 2 ? 1 : countPart('nordic') < 4 ? 2 : countPart('nordic') < 8 ? 3 : 5); prev.push({ id: 'nordic', n: 'Curl nórdico (isquiotibiales)', s: nd.s, r: nd.r, cue: 'Rodillas en el suelo, alguien sujeta tus tobillos. Baja lo más lento que puedas y empuja con las manos para volver.' }); }
  if (d.cope) { const lv = countPart('cope') < 8 ? 0 : countPart('cope') < 16 ? 1 : 2; const c = COPENHAGEN[lv]; prev.push({ id: 'cope', n: c.n, s: c.s, r: c.r, cue: 'Pierna de arriba sobre un banco o sofá. Sube la cadera y aguanta. Por lado.' }); }
  if (prev.length) m.parts.push({ id: 'prev', kind: 'prev', title: 'Prevención de lesiones', xp: 15 * prev.length, items: prev });
  return m;
}
function countPart(id) { return Object.values(S.log).filter(l => l.parts && l.parts[id]).length; }

/* =========================================================
   4. XP, nivel, racha, rango y stats
   ========================================================= */
const need = n => Math.round(80 * n ** 1.35);
function levelOf(xp) { let lv = 1, rem = xp; while (rem >= need(lv)) { rem -= need(lv); lv++; } return { lv, rem, next: need(lv) }; }
function streak() {
  if (!S.profile) return 0;
  let n = 0, k = dkey();
  if (!S.log[k]) k = addDays(k, -1);
  for (let i = 0; i < 120; i++) {
    const d = dayOf(k);
    if (S.log[k]) n++;
    else if (d.type !== 'descanso' && daysBetween(S.start, k) >= 0) break;
    if (daysBetween(S.start, k) <= 0) break;
    k = addDays(k, -1);
  }
  return n;
}
function addXp(n, why) {
  const before = levelOf(S.xp).lv;
  S.xp += n;
  const after = levelOf(S.xp).lv;
  save();
  if (after > before) setTimeout(() => burst('level', after), 450);
  return after > before;
}
function testsOf(id) { return S.tests.filter(t => t.id === id).sort((a, b) => a.date < b.date ? -1 : 1); }
function improvement(id) {
  const t = testsOf(id); if (t.length < 2) return null;
  const a = t[0].v, b = t[t.length - 1].v, T = TESTS[id];
  return T.better === 'up' ? (b - a) / a * 100 : (a - b) / a * 100;
}
function normApplies(p) { return p.sex === 'M' && p.age >= 18 && p.age <= 39; }
function testRank(id) {
  const T = TESTS[id], t = testsOf(id), p = S.profile;
  if (!t.length) return null;
  if (T.norm && normApplies(p)) { const v = t[t.length - 1].v; let i = 0; T.norm.forEach(c => { if (v >= c) i++; }); return i; }
  const imp = improvement(id); if (imp == null) return 0;
  let i = 0; IMPROVE_STEPS.forEach((c, j) => { if (j && imp >= c) i = j; }); return i;
}
function potentialRank() {
  const p = S.profile;
  let ids = normApplies(p) ? ['cmj', 'pushups'].concat(p.football ? ['yoyo'] : []) : Object.keys(TESTS);
  const rs = ids.map(testRank).filter(v => v != null).sort((a, b) => a - b);
  if (!rs.length) return 0;
  return rs[Math.floor((rs.length - 1) / 2)];
}
function gates() {
  const lv = levelOf(S.xp).lv;
  const since = addDays(dkey(), -28);
  const warm28 = Object.entries(S.log).filter(([k, l]) => k >= since && l.parts && l.parts.warm).length;
  return { lv, warm28, nordic: countPart('nordic'), cope: countPart('cope'), tests: S.tests.length };
}
function allowedRank() {
  const g = gates();
  let max = 0;
  RANKS.forEach((r, i) => { if (g.lv >= RANK_LVL[r]) max = i; });
  if (max >= 3 && g.warm28 < 8) max = 2;
  if (max >= 4 && (g.nordic < 8 || g.cope < 8)) max = 3;
  return max;
}
function currentRankIdx() { return Math.min(potentialRank(), allowedRank()); }
function syncRank() {
  const idx = currentRankIdx(), r = RANKS[idx];
  if (RANKS.indexOf(r) > RANKS.indexOf(S.rank)) { S.rank = r; save(); setTimeout(() => burst('rank', r), 900); }
  else if (r !== S.rank) { S.rank = r; save(); }
}
function stats() {
  const fromTest = (id, alt) => {
    const r = testRank(id); const r2 = alt ? testRank(alt) : null;
    if (r == null && r2 == null) return null;
    const imp = Math.max(improvement(id) || 0, alt ? improvement(alt) || 0 : 0);
    return clamp(10 + 15 * Math.max(r ?? 0, r2 ?? 0) + Math.min(14, imp / 2), 1, 99);
  };
  const sp = testsOf('sprint20').length ? clamp(25 + (improvement('sprint20') || 0) * 4, 1, 99) : null;
  // Vitalidad = constancia de las últimas 4 semanas
  let plan = 0, done = 0;
  for (let i = 1; i <= 28; i++) {
    const k = addDays(dkey(), -i);
    if (daysBetween(S.start, k) < 0) break;
    if (dayOf(k).type !== 'descanso') { plan++; if (S.log[k]) done++; }
  }
  const vit = plan ? clamp(10 + (done / plan) * 89, 1, 99) : null;
  return [
    { k: 'FUE', n: 'Fuerza', v: fromTest('pushups', 'plank') },
    { k: 'EXP', n: 'Explosión', v: fromTest('cmj', 'broad') },
    { k: 'RES', n: 'Resistencia', v: fromTest(S.profile.football ? 'yoyo' : 'cooper') },
    { k: 'VEL', n: 'Velocidad', v: sp },
    { k: 'VIT', n: 'Vitalidad', v: vit },
  ];
}

/* =========================================================
   5. Iconos y piezas
   ========================================================= */
const IC = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  sword: '<path d="M14.5 4H20v5.5L9 20.5 3.5 15zM5 13l6 6M3 21l3-3"/>',
  hexg: '<path d="M12 2.5 20.5 7.3v9.4L12 21.5 3.5 16.7V7.3z"/><path d="M9 12l2 2 4-4"/>',
  food: '<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v6M3 3v6a4 4 0 0 0 4 4M17 21V3c2.2 1 4 3.6 4 7s-1.3 4-4 4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 5h-5L8 10z"/><path d="M12 3v4M21 10l-5 0M3 10h5M7 20l2.5-5M17 20l-2.5-5"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19l7-7"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  warn: '<path d="M12 3 2 20h20zM12 10v4M12 17.5v.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
  cam: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  flame: '<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-3-1.5 2-2 4-2 7 0 4 3 7 7 7z"/>',
  drop: '<path d="M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12z"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
};
const icon = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;

function hexBadge(r, size = 96, glow = true) {
  return `<div class="hex ${r} ${glow ? 'glow' : ''}" style="width:${size}px;height:${size * 1.1}px;font-size:${size * 0.5}px">
    <svg viewBox="0 0 100 110"><path d="M50 3 96 29v52L50 107 4 81V29z" fill="rgba(0,0,0,.35)" stroke="currentColor" stroke-width="3"/>
    <path d="M50 13 87 34v42L50 97 13 76V34z" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1.2"/></svg>
    <span class="l">${r}</span></div>`;
}

/* =========================================================
   6. Notificaciones, capas y efectos
   ========================================================= */
function toast(title, msg, warn) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<div class="tag ${warn ? 'warn' : ''}">${esc(title)}</div><div>${esc(msg)}</div>`;
  $('#toasts').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 3200);
}
function openSheet(html) {
  closeSheet();
  const s = document.createElement('div');
  s.className = 'sheet'; s.id = 'sheet';
  s.innerHTML = `<div class="pane" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  s.addEventListener('click', e => { if (e.target === s) closeSheet(); });
  document.body.appendChild(s);
}
function closeSheet() { const s = $('#sheet'); if (s) s.remove(); if (UI.video) { URL.revokeObjectURL(UI.video); UI.video = null; } if (UI.how) { UI.how.stop(); UI.how = null; } if (UI.work) workStop(); }

/* ---------- Cómo se hace ---------- */
const howBtn = n => howTo(n) ? `<button class="howb" data-a="how" data-v="${esc(n)}" aria-label="Ver cómo se hace: ${esc(n)}">${icon('play')}</button>` : '';
function openHow(name) {
  const g = howTo(name);
  if (!g) return;
  openSheet(`<div class="tag">Cómo se hace</div><div class="h1">${esc(name)}</div>
    <div class="stage" id="hstage"></div>
    <div class="hbar"><div class="hcap" id="hcap" aria-live="polite"></div>
      <div class="seg hspd">${[[1, 'Normal'], [0.4, 'Lenta']].map(([v, t]) => `<button data-a="howSpd" data-v="${v}" class="${v === 1 ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <div class="h2">Paso a paso</div>
    <ol class="steps">${g.p.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
    ${g.e && g.e.length ? `<div class="h2">Evita</div><ul class="avoid">${g.e.map(t => `<li>${icon('close')}<span>${esc(t)}</span></li>`).join('')}</ul>` : ''}
    <p class="small" style="margin-top:16px">La figura es una guía del movimiento. Si algo duele, detente.</p>
    <button class="btn" style="margin-top:14px" data-a="closeSheet">Entendido</button>`);
  UI.how = playMotion($('#hstage'), g.m, { caption: $('#hcap'), hold: g.hold });
}

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
function particles(canvas, opts = {}) {
  if (reduce) return () => {};
  const ctx = canvas.getContext('2d');
  let w, h, raf, alive = true;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const fit = () => { w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  fit();
  const N = opts.n || 60, burstMode = !!opts.burst;
  const ps = Array.from({ length: N }, () => mk());
  function mk() {
    if (burstMode) { const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 6; return { x: w / 2, y: h * 0.45, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 1 + Math.random() * 2.5, l: 1 }; }
    return { x: Math.random() * w, y: h + Math.random() * h, vx: (Math.random() - .5) * .3, vy: -(.3 + Math.random() * .9), r: .6 + Math.random() * 2, l: .3 + Math.random() * .7 };
  }
  function tick() {
    if (!alive) return;
    ctx.clearRect(0, 0, w, h);
    ps.forEach((q, i) => {
      q.x += q.vx; q.y += q.vy;
      if (burstMode) { q.vx *= .97; q.vy *= .97; q.l -= .008; }
      if (!burstMode && q.y < -10) ps[i] = Object.assign(mk(), { y: h + 10 });
      ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7);
      ctx.fillStyle = `rgba(190,242,100,${Math.max(0, q.l)})`;
      ctx.shadowColor = '#A3E635'; ctx.shadowBlur = 8; ctx.fill();
    });
    raf = requestAnimationFrame(tick);
  }
  tick();
  return () => { alive = false; cancelAnimationFrame(raf); };
}
function burst(kind, val) {
  const b = document.createElement('div');
  b.className = 'burst';
  const inner = kind === 'level'
    ? `<div class="k">NIVEL ALCANZADO</div><div class="big num">LVL ${val}</div><p class="sub" style="margin-top:12px">Tu constancia te hace más fuerte.</p>`
    : `<div class="k">NUEVO RANGO</div>${hexBadge(val, 150)}<div class="h1" style="margin-top:16px">Rango ${val} · ${RANK_NAMES[val]}</div><p class="sub" style="margin-top:8px">Lo ganaste con pruebas reales.</p>`;
  b.innerHTML = `<canvas></canvas><div class="bt">${inner}<div style="height:28px"></div><button class="btn sm" data-a="closeBurst">Continuar</button></div>`;
  document.body.appendChild(b);
  const stop = particles($('canvas', b), { n: 90, burst: true });
  b._stop = stop;
  if (navigator.vibrate) navigator.vibrate([40, 60, 80]);
}

/* =========================================================
   7. Onboarding
   ========================================================= */
const INTRO = [
  { t: 'El Sistema te ha elegido', d: 'Cada entrenamiento suma experiencia. Cada prueba real sube tu rango. De E a S.', art: 'awaken' },
  { t: 'Explosión de futbolista', d: 'Pliometría por niveles, con el volumen que recomienda la NSCA, para saltar más y arrancar más rápido.', art: 'jump' },
  { t: 'Ciencia, no humo', d: 'Calorías, macros y cargas calculadas con fórmulas validadas. Sin cifras inventadas.', art: 'data' },
  { t: 'Tu despertar empieza hoy', d: 'Responde unas preguntas y el Sistema arma tu plan.', art: 'rank' },
];
function introArt(kind) {
  if (kind === 'awaken') return `<div class="logo">RANGO <em>S</em></div>`;
  if (kind === 'rank') return `<div style="display:flex;gap:8px;align-items:flex-end">${['E', 'D', 'C', 'B', 'A'].map((r, i) => `<div style="opacity:${.35 + i * .12}">${hexBadge(r, 34 + i * 6, false)}</div>`).join('')}${hexBadge('S', 104)}</div>`;
  if (kind === 'jump') return `<svg viewBox="0 0 240 240" width="240" height="240" fill="none" stroke="#A3E635" stroke-width="2">
    <ellipse cx="120" cy="205" rx="90" ry="16" stroke-opacity=".5"/><ellipse cx="120" cy="205" rx="60" ry="10" stroke-opacity=".8"/>
    <path d="M120 60v80M120 90l-28 22M120 90l28-30M120 140l-22 40M120 140l26 30" stroke-width="7" stroke-linecap="round" stroke="#E6F4DC"/>
    <circle cx="120" cy="44" r="14" fill="#E6F4DC" stroke="none"/>
    <path d="M70 170c10-40 90-40 100 0" stroke-dasharray="4 6" stroke-opacity=".6"/><path d="M120 196v-26" stroke-dasharray="3 5"/></svg>`;
  return `<div class="win hl" style="width:260px"><div class="tag">Análisis</div>
    <div class="kv"><span>Gasto en reposo</span><b>Mifflin-St Jeor</b></div><div class="kv"><span>Proteína</span><b>1,6–2,2 g/kg</b></div>
    <div class="kv"><span>Fuerza</span><b>RIR 1–3</b></div><div class="kv"><span>Pliometría</span><b>60–120 contactos</b></div></div>`;
}
let stopIntro = null;
function renderIntro(i = 0) {
  const s = INTRO[i];
  $('#app').innerHTML = `<section class="intro">
    <canvas id="pc"></canvas>
    <div class="art"><img src="img/intro${i + 1}.webp" alt="" onerror="this.remove()">${introArt(s.art)}</div>
    <div class="txt"><h2>${s.t}</h2><p>${s.d}</p>
      <div class="dots">${INTRO.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>
      <button class="btn" data-a="introNext" data-i="${i}">${i === INTRO.length - 1 ? 'Aceptar' : 'Siguiente'}</button>
    </div></section>`;
  if (stopIntro) stopIntro();
  stopIntro = particles($('#pc'), { n: 50 });
}

// Pasos del cuestionario
const OB_STEPS = [
  { id: 'nick', q: '¿Cómo te llamamos, jugador?', type: 'text', ph: 'Tu apodo' },
  { id: 'sex', q: 'Sexo biológico', qd: 'Se usa para la fórmula de gasto energético.', type: 'one', opts: [['M', 'Hombre'], ['F', 'Mujer'], ['X', 'Prefiero no decirlo']] },
  { id: 'age', q: '¿Cuántos años tienes?', type: 'wheel', min: 16, max: 80, def: 24, unit: 'AÑOS' },
  { id: 'height', q: '¿Cuánto mides?', type: 'wheel', min: 140, max: 215, def: 173, unit: 'CM' },
  { id: 'weight', q: '¿Cuál es tu peso actual?', type: 'wheel', min: 40, max: 160, def: 68, unit: 'KG' },
  { id: 'waist', q: '¿Cuánto mide tu cintura?', qd: 'Opcional. Mide a la altura del ombligo. Sirve para distinguir músculo de grasa.', type: 'num', ph: 'cm (opcional)', opt: true },
  { id: 'goal', q: 'Elige tu objetivo', type: 'one', opts: [['rendimiento', 'Rendimiento en el fútbol', 'Más explosión, velocidad y resistencia'], ['musculo', 'Ganar músculo'], ['perder', 'Perder grasa'], ['salud', 'Salud y forma general']] },
  { id: 'goalWeight', q: '¿Cuál es tu peso objetivo?', type: 'wheel', min: 40, max: 160, defFrom: 'weight', unit: 'KG', when: p => p.goal === 'perder' || p.goal === 'musculo' },
  { id: 'level', q: 'Tu nivel con las pesas', type: 'one', opts: [['principiante', 'Principiante', 'Menos de 6 meses entrenando fuerza'], ['intermedio', 'Intermedio', 'De 6 meses a 2 años'], ['avanzado', 'Avanzado', 'Más de 2 años entrenando en serio']] },
  { id: 'activity', q: 'Tu nivel de actividad', qd: 'Contando trabajo, fútbol y entrenamientos.', type: 'one', opts: [['sedentario', 'Sedentario', 'Poco movimiento en el día'], ['ligero', 'Ligeramente activo', '1–3 sesiones por semana'], ['moderado', 'Moderadamente activo', 'Fútbol 2 veces + partido, o 4–5 sesiones'], ['muy', 'Muy activo', '6–7 sesiones o trabajo físico']] },
  { id: 'football', q: '¿Juegas fútbol?', type: 'one', opts: [[true, 'Sí, juego', 'Activa el plan alrededor del partido'], [false, 'No por ahora']] },
  { id: 'matchDay', q: '¿Qué día juegas normalmente?', qd: 'Si un partido cae otro día, lo confirmas cada semana en Inicio.', type: 'chips', single: true, opts: DOW_L.map((d, i) => [i, d]), when: p => p.football },
  { id: 'phase', q: '¿En qué momento de la temporada estás?', type: 'one', opts: [['pretemporada', 'Pretemporada', '2 sesiones de pliometría por semana'], ['temporada', 'En temporada', '1 sesión por semana para no llegar cansado'], ['libre', 'Sin competencia', 'Puedo entrenar con más volumen']], when: p => p.football },
  { id: 'trainDays', q: 'Elige tus días de entrenamiento', qd: 'Además de tus prácticas con el equipo. Se recomiendan al menos 2.', type: 'chips', opts: DOW_L.map((d, i) => [i, d]) },
  { id: 'equipment', q: '¿A qué equipo tienes acceso?', type: 'one', opts: [['corporal', 'Solo peso corporal'], ['mancuernas', 'Mancuernas'], ['gimnasio', 'Gimnasio completo']] },
  { id: 'issues', q: '¿Alguna molestia?', qd: 'El plan cambia los ejercicios que podrían agravarla.', type: 'multi', none: 'ninguna', opts: [['ninguna', 'Ninguna'], ['rodilla', 'Rodilla'], ['espalda', 'Espalda baja o hernia'], ['hombro', 'Hombro'], ['salto', 'No puedo saltar']] },
  { id: 'parq', q: 'Revisión de salud', qd: 'Cuestionario PAR-Q+. Marca las que te apliquen.', type: 'parq' },
];
function obSteps() { return OB_STEPS.filter(s => !s.when || s.when(UI.ob)); }
function startOnboarding(edit) {
  UI.ob = edit && S.profile ? JSON.parse(JSON.stringify(S.profile)) : { issues: [], trainDays: [], parq: [] };
  UI.obEdit = !!edit; UI.obI = 0;
  renderOb();
}
function renderOb(errMsg = '') {
  if (stopIntro) { stopIntro(); stopIntro = null; }
  const steps = obSteps(), st = steps[UI.obI], p = UI.ob;
  const pct = ((UI.obI + 1) / (steps.length + 1)) * 100;
  let body = '';
  const v = p[st.id];
  if (st.type === 'text') body = `<label class="field"><span class="sr">${st.q}</span><input class="inp" id="obIn" maxlength="20" autocomplete="nickname" enterkeyhint="next" placeholder="${st.ph}" value="${esc(v || '')}"></label>`;
  if (st.type === 'num') body = `<label class="field"><span class="sr">${st.q}</span><input class="inp" id="obIn" inputmode="decimal" enterkeyhint="next" placeholder="${st.ph}" value="${esc(v || '')}"></label>`;
  if (st.type === 'one') body = st.opts.map(([val, t, d]) => `<button class="opt ${v === val ? 'on' : ''}" data-a="obPick" data-v='${JSON.stringify(val)}'><div><div class="t">${t}</div>${d ? `<div class="d">${d}</div>` : ''}</div><span class="chk"></span></button>`).join('');
  if (st.type === 'multi') body = st.opts.map(([val, t]) => { const on = val === 'ninguna' ? !(v || []).length : (v || []).includes(val); return `<button class="opt ${on ? 'on' : ''}" data-a="obMulti" data-v="${val}"><div class="t">${t}</div><span class="chk"></span></button>`; }).join('');
  if (st.type === 'chips') {
    const md = p.football ? Number(p.matchDay) : -1;
    body = `<div class="chips">${st.opts.map(([val, t]) => { const on = st.single ? v === val : (v || []).includes(val); const isM = !st.single && val === md; return `<button class="chip ${on ? 'on' : ''} ${isM ? 'match' : ''}" data-a="obChip" data-v="${val}" ${isM ? 'aria-disabled="true"' : ''}>${t}${isM ? ' · partido' : ''}</button>`; }).join('')}</div>`;
    if (!st.single && p.football) body += `<p class="small" style="text-align:center;margin-top:16px">El día anterior al partido será de activación y el siguiente de recuperación.</p>`;
  }
  if (st.type === 'wheel') {
    const def = v ?? (st.defFrom ? p[st.defFrom] : st.def);
    let items = ''; for (let n = st.min; n <= st.max; n++) items += `<div class="it" data-n="${n}">${n}</div>`;
    body = `<div class="wheelwrap"><div class="wheel" id="wheel" data-def="${def}" data-min="${st.min}" tabindex="0" aria-label="${st.q}"><div class="pad"></div>${items}<div class="pad"></div></div></div><div class="unit">${st.unit}</div>`;
  }
  if (st.type === 'parq') body = PARQ.map((q, i) => `<button class="opt ${(p.parq || []).includes(i) ? 'on' : ''}" data-a="obParq" data-v="${i}"><div class="d" style="font-size:15px;color:var(--text)">${q}</div><span class="chk"></span></button>`).join('') + `<p class="small" style="margin-top:14px;text-align:center">Si no te aplica ninguna, solo continúa.</p>`;
  $('#app').innerHTML = `<section class="ob">
    <div class="bar"><button class="ibtn" data-a="obBack" aria-label="Atrás">${icon('back')}</button><div class="prog"><i style="width:${pct}%"></i></div></div>
    <h1 class="q">${st.q}</h1>${st.qd ? `<p class="qd">${st.qd}</p>` : '<div style="height:14px"></div>'}
    <div class="body">${body}</div>
    <div class="foot"><div class="err" role="alert">${errMsg}</div><button class="btn" data-a="obNext">Continuar</button></div></section>`;
  if (st.type === 'wheel') initWheel($('#wheel'));
  const inp = $('#obIn'); if (inp) { inp.addEventListener('keydown', e => { if (e.key === 'Enter') obNext(); }); inp.addEventListener('input', () => ($('.err').textContent = '')); }
}
function initWheel(w) {
  const H = 56, min = Number(w.dataset.min);
  const items = $$('.it', w);
  const set = () => { const i = clamp(Math.round(w.scrollTop / H), 0, items.length - 1); items.forEach((x, j) => x.classList.toggle('sel', j === i)); w.dataset.val = min + i; };
  w.scrollTop = (Number(w.dataset.def) - min) * H;
  set();
  w.addEventListener('scroll', () => requestAnimationFrame(set), { passive: true });
  w.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { w.scrollTop += H; e.preventDefault(); } if (e.key === 'ArrowUp') { w.scrollTop -= H; e.preventDefault(); } });
  items.forEach((it, j) => it.addEventListener('click', () => w.scrollTo({ top: j * H, behavior: 'smooth' })));
}
function obNext() {
  const steps = obSteps(), st = steps[UI.obI], p = UI.ob;
  if (st.type === 'text') { const v = $('#obIn').value.trim(); if (!v) return renderOb('Escribe un apodo para continuar.'); p[st.id] = v; }
  if (st.type === 'num') { const raw = $('#obIn').value.trim().replace(',', '.'); if (raw) { const n = Number(raw); if (!(n >= 50 && n <= 160)) return renderOb('Escribe la cintura en centímetros, entre 50 y 160.'); p[st.id] = n; } else p[st.id] = null; }
  if (st.type === 'wheel') p[st.id] = Number($('#wheel').dataset.val);
  if (st.type === 'one' && p[st.id] === undefined) return renderOb('Elige una opción para continuar.');
  if (st.type === 'chips' && st.single && (p[st.id] === undefined || p[st.id] === null || p[st.id] === '')) return renderOb('Elige el día del partido.');
  if (st.id === 'trainDays' && (p.trainDays || []).length < 1) return renderOb('Elige al menos un día.');
  if (st.id === 'goalWeight') {
    if (p.goal === 'perder' && p.goalWeight >= p.weight) return renderOb('Para perder grasa, el peso objetivo debe ser menor que el actual.');
    if (p.goal === 'musculo' && p.goalWeight < p.weight) return renderOb('Para ganar músculo, el peso objetivo debe ser igual o mayor que el actual.');
  }
  if (UI.obI < steps.length - 1) { UI.obI++; renderOb(); return; }
  finishOnboarding();
}
function finishOnboarding() {
  const p = UI.ob;
  if (!p.football) { p.matchDay = null; p.phase = null; }
  if (p.football && p.trainDays) p.trainDays = p.trainDays.filter(d => d !== Number(p.matchDay));
  p.plio = p.plio !== false;
  const first = !S.profile;
  S.profile = p;
  if (first) { S.start = dkey(); S.weights.push({ date: dkey(), kg: p.weight }); }
  save();
  if (first) renderAnalysis(); else { UI.tab = 'me'; render(); toast('Sistema', 'Tu plan se recalculó con los datos nuevos.'); }
}
function renderAnalysis() {
  const p = S.profile, n = nutrition(p), plan = weekPlan(p);
  const [bl, bc] = bmiLabel(n.bmi, n.whtr, p.level !== 'principiante');
  const pos = clamp((n.bmi - 15) / 20 * 100, 2, 98);
  $('#app').innerHTML = `<section class="ob">
    <div class="bar"></div>
    <h1 class="q">Análisis completo</h1><p class="qd">Esto es lo que el Sistema calculó con tus datos.</p>
    <div class="body">
      <div class="win hl"><div class="tag">Objetivo calórico</div><div class="kcal num">${fmt(n.kcal)}<small>KCAL/DÍA</small></div><p class="small" style="margin-top:6px">${n.note}. Margen real de la fórmula: ±10 %.</p>
        <div class="grid3" style="margin-top:14px">${macroTile('Proteína', n.prot, 'var(--lime)')}${macroTile('Carbos', n.carbs, 'var(--cyan)')}${macroTile('Grasa', n.fat, 'var(--amber)')}</div></div>
      <div class="win"><div class="tag">Índice de masa corporal</div><div class="row between"><span class="kcal num" style="font-size:40px">${f1(n.bmi)}</span><b style="color:${bc}">${bl}</b></div>
        <div class="scale"><i style="left:${pos}%"></i></div><div class="row between small"><span>Bajo</span><span>Normal</span><span>Sobrepeso</span><span>Obesidad</span></div>
        ${n.whtr ? `<div class="kv" style="margin-top:10px"><span>Cintura / estatura</span><b>${f2(n.whtr)} ${n.whtr < .5 ? '· saludable' : n.whtr < .6 ? '· aumentado' : '· alto'}</b></div>` : ''}</div>
      <div class="win"><div class="tag">Tu semana</div>${weekStrip(plan, false)}</div>
      <div class="grid2" style="margin-top:10px"><div class="win"><div class="tag">Agua</div><div class="kcal num" style="font-size:30px">${f1(n.waterL)} L</div><div class="small">${n.glasses} vasos de 250 ml</div></div>
        <div class="win"><div class="tag">Rango inicial</div><div class="row">${hexBadge('E', 44, false)}<div class="small">Haz tus pruebas para medir tu punto de partida.</div></div></div></div>
      ${p.age < 18 ? `<div class="banner" style="margin-top:10px">${icon('warn')}<div>Tienes menos de 18 años: este plan está pensado para adultos. Entrena con supervisión de un entrenador; la pliometría se queda en nivel 1.</div></div>` : ''}
      ${(p.parq || []).length ? `<div class="banner red" style="margin-top:12px">${icon('warn')}<div>Marcaste ${p.parq.length} punto(s) en la revisión de salud. Consulta con un médico antes de empezar a entrenar fuerte.</div></div>` : ''}
    </div>
    <div class="foot"><button class="btn" data-a="obDone">Entrar al Sistema</button></div></section>`;
}
const macroTile = (n, g, c) => `<div class="macro"><span>${n}</span><b class="num">${fmt(g)} g</b><div class="mb" style="background:${c}"></div></div>`;

/* =========================================================
   8. Pantallas principales
   ========================================================= */
function render() {
  if (!S.profile) { if (!S.introSeen) renderIntro(0); else startOnboarding(); return; }
  if (stopIntro) { stopIntro(); stopIntro = null; }
  syncRank();
  const scr = { home: scrHome, mission: scrMission, tests: scrTests, food: scrFood, me: scrMe }[UI.tab]();
  $('#app').innerHTML = `<main class="screen">${scr}</main>${tabs()}`;
  afterRender();
}
function tabs() {
  const T = [['home', 'Inicio', 'home'], ['mission', 'Misión', 'sword'], ['tests', 'Rango', 'hexg'], ['food', 'Nutrición', 'food'], ['me', 'Perfil', 'user']];
  return `<div class="tabs"><nav>${T.map(([id, n, ic]) => `<button class="tab ${UI.tab === id ? 'on' : ''}" data-a="tab" data-v="${id}" aria-current="${UI.tab === id}">${icon(ic)}${n}</button>`).join('')}</nav></div>`;
}
function weekStrip(plan, interactive = true) {
  const today = dkey(), td = new Date().getDay();
  return `<div class="week">${plan.map(d => {
    const k = d.key;
    const st = !interactive ? '' : S.log[k] ? 'done' : (k < today && d.type !== 'descanso' && daysBetween(S.start, k) >= 0) ? 'miss' : '';
    const t = d.type === 'fuerza' && d.plio ? 'plio' : d.type;
    return `<div class="day ${k === today && interactive ? 'today' : ''} ${st}" title="${DOW_L[d.dow]}: ${typeName(d)}"><div class="dn">${DOW[d.dow]}</div><div class="ic t-${t}">${st === 'done' ? icon('check') : icon(typeIc(d))}</div><div class="md">${d.label ? d.label + (d.est ? '?' : '') : (d.ab ? d.ab : '')}</div></div>`;
  }).join('')}</div>`;
}
function scrHome() {
  const p = S.profile, L = levelOf(S.xp), rk = RANKS[currentRankIdx()], k = dkey(), d = dayOf(k);
  const done = S.log[k], st = stats(), sk = streak(), n = nutrition(p, d.type);
  const water = S.water[k] || 0, chk = S.checkins[k];
  const m = buildMission(k);
  const parts = m.parts.map(x => `<span class="pill ${x.id === 'plio' ? 'cy' : x.id === 'prev' ? 'am' : ''}">${x.title.split(' · ')[0]}</span>`).join('');
  const pot = potentialRank(), al = allowedRank();
  return `
  <div class="top"><div><div class="brand">RANGO <b>S</b></div><div class="h1" style="margin-top:4px">${esc(p.nick)}</div></div>
    <div class="row">${sk ? `<div class="pill am" title="Racha">${icon('flame', '')}<span class="num">${sk}</span></div>` : ''}</div></div>
  ${p.age < 18 ? `<div class="banner" style="margin-bottom:10px">${icon('warn')}<div>Tienes menos de 18 años: este plan está pensado para adultos. Entrena con supervisión de un entrenador; la pliometría se queda en nivel 1.</div></div>` : ''}
  ${(p.parq || []).length ? `<div class="banner red" style="margin-bottom:10px">${icon('warn')}<div>Recuerda consultar con un médico antes de entrenar fuerte.</div></div>` : ''}
  <div class="win hl"><div class="tag">Ventana de estado</div>
    <div class="status">${hexBadge(rk, 96)}<div>
      <div class="lvl num"><small>LVL</small>${L.lv}</div>
      <div class="xpbar"><i style="width:${(L.rem / L.next) * 100}%"></i></div>
      <div class="small num">${fmt(L.rem)} / ${fmt(L.next)} XP · Rango ${rk} ${RANK_NAMES[rk]}</div>
    </div></div>
    <div class="stats">${st.map(s => `<div class="stat ${s.v == null ? 'q' : ''}" title="${s.n}"><b class="num">${s.v == null ? '?' : r0(s.v)}</b><span>${s.k}</span></div>`).join('')}</div>
    ${st.some(s => s.v == null) ? `<p class="small" style="margin-top:10px">Los stats con “?” se revelan al hacer tus pruebas.</p>` : ''}
  </div>
  ${pot > al ? `<div class="banner ok" style="margin-top:10px">${icon('hexg')}<div>Tus pruebas ya valen rango ${RANKS[pot]}. Cumple los requisitos en la pestaña Rango para desbloquearlo.</div></div>` : ''}
  <h2 class="h2">Misión de hoy · ${DOW_L[d.dow]}</h2>
  <div class="win mission ${done ? '' : 'hl'}">
    <div class="tag ${d.type === 'partido' ? 'warn' : ''}">${done ? 'Misión completada' : d.type === 'descanso' ? 'Día libre' : 'Misión diaria'} ${d.label ? '· ' + d.label : ''}</div>
    <h3>${done ? typeName({ type: done.type, plio: !!done.parts.plio }) : typeName(d)}</h3>
    <div class="small">${done ? 'Misión registrada. Descansa, hidrátate y vuelve mañana.' : missionDesc(d)}</div>
    ${done ? '<div style="height:14px"></div>' : `<div class="parts">${parts}</div>`}
    ${done ? `<button class="btn ghost" data-a="tab" data-v="mission">Ver resumen · +${done.xp} XP</button>` : `<button class="btn" data-a="startMission">${d.type === 'descanso' ? 'Ver misión secundaria' : 'Aceptar misión'}</button>`}
  </div>
  ${p.football ? matchCard() : ''}
  <h2 class="h2">Tu semana</h2>
  <div class="win">${weekStrip(weekPlan(p))}</div>
  <h2 class="h2">Hoy</h2>
  <div class="win"><div class="row between"><div class="tag" style="margin:0">Agua · ${f1(water * .25)} / ${f1(n.waterL)} L</div><span class="small num">${water}/${n.glasses}</span></div>
    <div class="water" style="margin-top:12px">${Array.from({ length: n.glasses }, (_, i) => `<button class="glass ${i < water ? 'f' : ''}" data-a="water" data-v="${i + 1}" aria-label="Vaso ${i + 1}"></button>`).join('')}</div></div>
  <div class="win"><div class="row between"><div><div class="tag" style="margin:0 0 4px">Chequeo diario</div><div class="small">${chk ? `Sueño ${chk.sleep} h · energía ${chk.energy}/5${chk.pain ? ' · con dolor' : ''}` : 'Cómo dormiste y cómo llegas hoy. +5 XP'}</div></div>
    <button class="btn sm ${chk ? 'dark' : ''}" data-a="checkin">${chk ? 'Editar' : 'Hacer'}</button></div></div>`;
}
function missionDesc(d) {
  const p = S.profile;
  return {
    fuerza: d.plio ? 'Calentamiento, saltos por nivel, fuerza y prevención.' : d.light ? 'Sesión más corta para llegar fresco al partido.' : 'Calentamiento, fuerza de cuerpo completo y prevención.',
    partido: 'Calienta con el FIFA 11+ y registra tu partido.',
    activacion: 'Víspera de partido: sesión corta, rápida y sin cansarte.',
    recuperacion: 'Muévete suave para recuperarte del partido.',
    descanso: p.football ? 'Descansar también es entrenar. Si quieres, haz la misión secundaria.' : 'Descansa o haz la misión secundaria para sumar actividad aeróbica.',
  }[d.type];
}

/* ---------- Partido de la semana ---------- */
const fmtDay = k => { const d = parseKey(k); return `${DOW_L[d.getDay()]} ${d.getDate()}`; };
function weekMatches(k = dkey()) {
  const ws = weekStart(k);
  return [...matchesAround(k)].filter(m => weekStart(m) === ws).sort();
}
function matchCard() {
  const k = dkey(), ws = weekStart(k), ms = weekMatches(k);
  const none = (S.noMatch || []).includes(ws);
  const conf = ms.filter(isConfirmed);
  let title, body, cls = 'hl';
  if (none) { title = 'Sin partido esta semana'; body = 'El plan reparte tus sesiones sin días de partido.'; cls = ''; }
  else if (conf.length) { title = conf.map(fmtDay).join(' y '); body = conf.length > 1 ? 'Dos partidos: el Sistema quitó la pliometría y bajó el volumen.' : 'Partido confirmado. Tu plan ya está armado alrededor de esa fecha.'; cls = ''; }
  else { title = ms.length ? `${fmtDay(ms[0])} (estimado)` : 'Sin fecha'; body = 'Cuando te confirmen el partido, regístralo para ajustar tu semana.'; }
  return `<h2 class="h2">Partido de esta semana</h2>
  <div class="win ${cls}"><div class="row between"><div><div class="tag ${conf.length ? '' : 'warn'}" style="margin-bottom:4px">${conf.length || none ? 'Confirmado' : 'Por confirmar'}</div>
    <div class="h1" style="font-size:20px">${title}</div><div class="small" style="margin-top:4px">${body}</div></div></div>
    <div style="height:12px"></div><button class="btn ${conf.length || none ? 'dark' : ''} sm" style="width:100%" data-a="matchSheet">${conf.length || none ? 'Cambiar' : 'Confirmar partido'}</button></div>`;
}
function matchSheet() {
  const k = dkey(), ws = weekStart(k), end = addDays(ws, 13);
  const up = (S.matches || []).filter(m => m >= k).sort();
  openSheet(`<div class="tag">Partido</div><div class="h1">¿Cuándo juegas?</div>
    <p class="sub" style="margin:8px 0 14px">Agrega la fecha que te confirmaron. Si hay dos partidos en la semana, agrega los dos.</p>
    <label class="field"><span>Fecha del partido</span><input class="inp" type="date" id="mdate" min="${k}" max="${end}" value="${k}"></label>
    <div class="err" id="merr"></div>
    <button class="btn" data-a="matchAdd">Agregar partido</button>
    ${up.length ? `<div class="h2">Partidos registrados</div>${up.map(m => `<div class="kv"><span>${fmtDay(m)}</span><button class="link" data-a="matchDel" data-v="${m}">Quitar</button></div>`).join('')}` : ''}
    <div style="height:14px"></div>
    <button class="btn ghost sm" style="width:100%" data-a="noMatch">${(S.noMatch || []).includes(ws) ? 'Sí hay partido esta semana' : 'No hay partido esta semana'}</button>`);
}

/* ---------- Misión (sesión guiada) ---------- */
function scrMission() {
  const k = dkey(), logged = S.log[k];
  if (logged && !UI.mission) return missionSummary(logged);
  if (!UI.mission) UI.mission = { m: buildMission(k), st: {} };
  const { m, st } = UI.mission, d = dayOf(k);
  const chk = S.checkins[k];
  let warn = '';
  if (chk && chk.pain && d.plio) warn = `<div class="banner" style="margin-bottom:10px">${icon('warn')}<div>Reportaste dolor hoy: se quitó la pliometría. Si el dolor sigue, consulta a un profesional.</div></div>`;
  else if (chk && (chk.sleep < 6 || chk.energy <= 2)) warn = `<div class="banner" style="margin-bottom:10px">${icon('info')}<div>Dormiste poco o tienes poca energía: el Sistema quitó una serie por ejercicio.</div></div>`;
  const parts = m.parts.map(pt => renderPart(pt, st)).join('');
  const total = m.parts.reduce((a, pt) => a + pt.xp, 0);
  return `
  <div class="top"><div><div class="brand">MISIÓN · ${DOW_L[d.dow].toUpperCase()}</div><div class="h1" style="margin-top:4px">${m.type === 'descanso' ? 'Misión secundaria' : typeName({ ...d, type: m.type, plio: m.plio })}</div></div>
    <div class="pill num">${total} XP</div></div>
  ${warn}
  ${d.twoMatches && m.type !== 'descanso' ? `<div class="banner" style="margin-bottom:10px">${icon('ball')}<div>Semana con dos partidos: sin pliometría y con menos series para que llegues fresco.</div></div>` : ''}
  ${m.type === 'descanso' ? `<div class="banner ok" style="margin-bottom:10px">${icon('moon')}<div>Hoy no toca entrenar. ¿Quieres entrenar igual? <button class="link" data-a="forceTrain">Hacer sesión de fuerza</button></div></div>` : ''}
  ${m.type !== 'descanso' ? `<p class="small howhint">Toca ${icon('play')} junto a un ejercicio para ver cómo se hace.</p>` : ''}
  ${parts}
  <div style="height:16px"></div>
  <button class="btn" data-a="finishMission">Completar misión</button>
  <p class="small" style="text-align:center;margin-top:10px">Ganas XP por cada parte que completes.</p>`;
}
function renderPart(pt, st) {
  const s = st[pt.id] || (st[pt.id] = {});
  const done = partDone(pt, s);
  const ic = { warm: 'spark', plio: 'bolt', str: 'dumbbell', prev: 'shield', match: 'ball', speed: 'bolt', sprint: 'bolt', recov: 'leaf', walk: 'moon' }[pt.id] || 'check';
  let inner = '';
  if (pt.kind === 'check') {
    const groups = pt.id === 'warm' ? [1, 2, 3].map(g => pt.items.map((x, i) => [x, i]).filter(([x]) => x.p === g)).filter(g => g.length) : [pt.items.map((x, i) => [x, i])];
    inner = groups.map((g, gi) => `${pt.id === 'warm' ? `<div class="small" style="margin:10px 0 2px;font-family:var(--disp);letter-spacing:.14em">PARTE ${g[0][0].p}</div>` : ''}${g.map(([x, i]) => `<div class="chkrow tap ${s[i] ? 'on' : ''}" data-a="chk" data-p="${pt.id}" data-i="${i}" role="checkbox" aria-checked="${!!s[i]}"><span class="bx"></span><span class="n">${x.n}</span>${parseTimed(x.d) ? `<button class="d tmd" data-a="workChk" data-p="${pt.id}" data-i="${i}" aria-label="Cronómetro: ${esc(x.n)}">${icon('clock')}<span>${x.d}</span></button>` : `<span class="d">${x.d || ''}</span>`}${howBtn(x.n)}</div>`).join('')}`).join('');
    if (pt.id === 'warm') inner += `<button class="link" style="margin-top:10px" data-a="chkAll" data-p="warm">Marcar todo el calentamiento</button>`;
  }
  if (pt.kind === 'plio') {
    const b = pt.block;
    const cont = b.ex.reduce((a, e, i) => a + (s[i] || 0) * e.r * e.c, 0);
    inner = `<div class="contacts">Contactos: <b class="num">${cont}</b> / ${b.target || '—'} · descanso ${b.rest} s entre series</div>` +
      b.ex.map((e, i) => `<div class="ex"><div class="enr"><div class="en">${e.n}</div>${howBtn(e.n)}</div><div class="ep">${e.s} × ${e.r}${e.c === 2 ? ' por lado' : ''}</div><div class="ec">${e.cue}</div>
      <div class="tapc">${Array.from({ length: e.s }, (_, j) => `<button class="${(s[i] || 0) > j ? 'on' : ''}" data-a="plioSet" data-i="${i}" data-j="${j}" data-rest="${b.rest}">Serie ${j + 1}</button>`).join('')}</div></div>`).join('') +
      `<div class="note">Calidad antes que cantidad: si el aterrizaje se vuelve ruidoso o pierdes la técnica, termina la serie.</div>`;
  }
  if (pt.kind === 'str') {
    inner = pt.exs.map((e, i) => {
      const rx = e.rx, sv = s[i] || (s[i] = { sets: [] });
      const unit = e.mode === 'time' ? 's' : 'rep';
      return `<div class="ex"><div class="enr"><div class="en">${e.name}</div>${howBtn(e.name)}</div>
        <div class="ep">${rx.sets} × ${rx.range[0]}–${rx.range[1]} ${unit} · ${rx.rir} en reserva · ${rx.rest} s</div>
        <div class="ec">${e.cue || ''}${e.ladder ? ` Variante ${e.idx + 1} de ${e.ladder.length}.` : ''}</div>
        ${e.mode === 'time' ? `<button class="tmb" data-a="workStr" data-i="${i}">${icon('clock')} Cronómetro${sideOf(e.name) ? ` · por ${sideOf(e.name)}` : ''}</button>` : ''}
        <div class="sets">${Array.from({ length: rx.sets }, (_, j) => { const x = sv.sets[j] || {}; return `
          <div class="set ${e.load ? '' : 'nokg'} ${x.ok ? 'on' : ''}">
            <span class="sn">${j + 1}</span>
            ${e.load ? `<input inputmode="decimal" placeholder="${rx.kg || 'kg'}" aria-label="Kilos serie ${j + 1}" data-in="kg" data-i="${i}" data-j="${j}" value="${x.kg ?? (rx.kg || '')}">` : ''}
            <input inputmode="numeric" placeholder="${rx.range[1]}" aria-label="${unit} serie ${j + 1}" data-in="reps" data-i="${i}" data-j="${j}" value="${x.reps ?? ''}">
            <button class="ok" data-a="setOk" data-i="${i}" data-j="${j}" data-rest="${rx.rest}" aria-label="Serie hecha">${icon('check')}</button>
          </div>`; }).join('')}
          <div class="set ${e.load ? '' : 'nokg'}"><span></span>${e.load ? '<span class="lb">KG</span>' : ''}<span class="lb">${unit.toUpperCase()}</span><span></span></div></div></div>`;
    }).join('') + `<div class="note">“En reserva” = repeticiones que aún podrías hacer con buena técnica. No llegues al fallo.</div>`;
  }
  if (pt.kind === 'prev') {
    inner = pt.items.map((e, i) => `<div class="ex"><div class="enr"><div class="en">${e.n}</div>${howBtn(e.n)}</div><div class="ep">${e.s} × ${e.r}</div><div class="ec">${e.cue}</div>
      <div class="tapc">${Array.from({ length: e.s }, (_, j) => `<button class="${(s[i] || 0) > j ? 'on' : ''}" data-a="prevSet" data-i="${i}" data-j="${j}">Serie ${j + 1}</button>`).join('')}</div></div>`).join('');
  }
  const sub = pt.kind === 'str' ? `${pt.exs.length} ejercicios` : pt.kind === 'plio' ? `${pt.block.target ? pt.block.target + ' contactos' : 'sin impacto'}` : pt.kind === 'prev' ? pt.items.map(x => x.id === 'nordic' ? 'Nórdico' : 'Copenhague').join(' + ') : `${pt.items.length} ejercicios`;
  return `<details class="sec ${done ? 'done' : ''}" ${UI.openPart === pt.id || (!UI.openPart && pt === UI.mission.m.parts[0]) ? 'open' : ''} data-part="${pt.id}">
    <summary><span class="si">${done ? icon('check') : icon(ic)}</span><div><div class="st">${pt.title}</div><div class="sd">${sub}</div></div><span class="xp num">+${pt.xp}</span></summary>
    <div class="in">${inner}</div></details>`;
}
function partFrac(pt, s) {
  if (pt.kind === 'check') return pt.items.filter((_, i) => s[i]).length / pt.items.length;
  if (pt.kind === 'plio' || pt.kind === 'prev') { const ex = pt.kind === 'plio' ? pt.block.ex : pt.items; const tot = ex.reduce((a, e) => a + e.s, 0); return ex.reduce((a, e, i) => a + Math.min(e.s, s[i] || 0), 0) / tot; }
  if (pt.kind === 'str') { let tot = 0, ok = 0; pt.exs.forEach((e, i) => { tot += e.rx.sets; ok += ((s[i] && s[i].sets) || []).filter(x => x && x.ok).length; }); return ok / tot; }
  return 0;
}
const partDone = (pt, s) => partFrac(pt, s) >= 0.999;

function finishMission() {
  const k = dkey(), { m, st } = UI.mission;
  let xp = 0; const parts = {}; const msgs = [];
  m.parts.forEach(pt => {
    const f = partFrac(pt, st[pt.id] || {});
    if (pt.id === 'warm' && f >= 0.8) parts.warm = 1;
    if (pt.id === 'plio' && f >= 0.6) parts.plio = 1;
    if (pt.id === 'str' && f > 0) parts.str = 1;
    if (pt.id === 'prev') pt.items.forEach((it, i) => { if ((st.prev || {})[i] >= it.s) parts[it.id] = 1; });
    if (['match', 'recov', 'walk', 'speed', 'sprint'].includes(pt.id) && f > 0) parts[pt.id] = 1;
    xp += Math.round(pt.xp * f);
  });
  if (xp === 0) { toast('Sistema', 'Completa al menos una parte de la misión para registrarla.', true); return; }
  // Progresión de fuerza (doble progresión, Tabla 4)
  const strP = m.parts.find(pt => pt.kind === 'str');
  const strLog = [];
  if (strP) strP.exs.forEach((e, i) => {
    const sets = ((st.str || {})[i] || { sets: [] }).sets.filter(x => x && x.ok);
    if (!sets.length) return;
    const reps = sets.map(x => Number(x.reps) || 0), kg = Math.max(0, ...sets.map(x => Number(String(x.kg).replace(',', '.')) || 0));
    strLog.push({ n: e.name, reps, kg });
    const pr = S.prog[e.id] || (S.prog[e.id] = {});
    if (e.load && kg) pr.kg = kg;
    const top = e.rx.range[1], bottom = e.rx.range[0];
    const allTop = sets.length >= e.rx.sets && reps.every(r => r >= top);
    if (allTop) {
      if (e.load && kg) { const inc = e.upper ? Math.max(1, kg * 0.025) : Math.max(2.5, kg * 0.05); pr.kg = Math.round((kg + inc) * 2) / 2; msgs.push(`${e.name}: sube a ${pr.kg} kg`); }
      else if (e.ladder && e.idx < e.ladder.length - 1) { pr.idx = e.idx + 1; msgs.push(`Nueva variante: ${e.ladder[pr.idx]}`); }
      pr.stall = 0;
    } else if (reps.some(r => r < bottom)) {
      pr.stall = (pr.stall || 0) + 1;
      if (pr.stall >= 2) { if (e.load && kg) { pr.kg = Math.round(kg * 0.92 * 2) / 2; msgs.push(`${e.name}: baja a ${pr.kg} kg y vuelve a construir`); } else if (e.ladder && e.idx > 0) { pr.idx = e.idx - 1; msgs.push(`Volvemos a: ${e.ladder[pr.idx]}`); } pr.stall = 0; }
    }
  });
  if (strP) S.ab++;
  if (parts.plio) { const pb = m.parts.find(x => x.id === 'plio').block; if (pb.level) S.plio.sessions++; }
  const sk = streak() + 1;
  const bonus = Math.min(0.5, sk * 0.05);
  const total = Math.round(xp * (1 + bonus));
  S.log[k] = { type: m.type, xp: total, base: xp, bonus: r0(bonus * 100), parts, str: strLog, at: Date.now() };
  UI.mission = null; UI.openPart = null;
  addXp(total);
  timerStop();
  render();
  toast('Misión completada', `+${total} XP${bonus ? ` (incluye +${r0(bonus * 100)} % por racha)` : ''}`);
  msgs.slice(0, 3).forEach((mm, i) => setTimeout(() => toast('Progresión', mm), 700 * (i + 1)));
}
function missionSummary(l) {
  const plvl = S.plio;
  return `<div class="top"><div><div class="brand">MISIÓN DE HOY</div><div class="h1" style="margin-top:4px">Completada</div></div><div class="pill num">+${l.xp} XP</div></div>
  <div class="win hl"><div class="tag">Informe del Sistema</div>
    <div class="kv"><span>XP base</span><b class="num">${l.base}</b></div>
    <div class="kv"><span>Bonus de racha</span><b class="num">+${l.bonus} %</b></div>
    ${Object.keys(l.parts).map(p => `<div class="kv"><span>${{ warm: 'Calentamiento', plio: 'Pliometría', str: 'Fuerza', nordic: 'Nórdico', cope: 'Copenhague', match: 'Partido', recov: 'Recuperación', walk: 'Misión secundaria', speed: 'Activación', sprint: 'Sprints' }[p]}</span><b style="color:var(--lime)">Hecho</b></div>`).join('')}
  </div>
  ${l.str && l.str.length ? `<div class="win"><div class="tag">Registro de fuerza</div>${l.str.map(x => `<div class="kv"><span>${x.n}</span><b class="num">${x.kg ? x.kg + ' kg · ' : ''}${x.reps.join(' / ')}</b></div>`).join('')}</div>` : ''}
  <div class="win"><div class="tag">Pliometría</div><div class="kv"><span>Nivel actual</span><b>${PLIO[plvl.level].name} (${plvl.level})</b></div><div class="kv"><span>Sesiones en este nivel</span><b class="num">${plvl.sessions}</b></div>
    ${plioUnlockHtml()}</div>
  <div style="height:12px"></div><button class="btn ghost" data-a="redoMission">Corregir el registro de hoy</button>`;
}
function plioUnlockHtml() {
  const lv = S.plio.level, p = S.profile;
  if ((p.issues || []).includes('salto')) return `<p class="small" style="margin-top:8px">Marcaste que no puedes saltar: haces potencia sin impacto.</p>`;
  if ((p.issues || []).includes('rodilla')) return `<p class="small" style="margin-top:8px">Por tu molestia de rodilla, la pliometría se queda en nivel 1.</p>`;
  if (p.age < 18) return `<p class="small" style="margin-top:8px">Por ser menor de 18, la pliometría se queda en nivel 1.</p>`;
  if (lv >= 3) return `<p class="small" style="margin-top:8px">Nivel máximo alcanzado.</p>`;
  const req = 8;
  if (S.plio.sessions < req) return `<p class="small" style="margin-top:8px">Nivel ${lv + 1} disponible tras ${req} sesiones con buena técnica (te faltan ${req - S.plio.sessions}).</p>`;
  return `<button class="btn sm" style="margin-top:10px" data-a="plioGate">Desbloquear nivel ${lv + 1}</button>`;
}

/* ---------- Rango y pruebas ---------- */
function scrTests() {
  const p = S.profile, idx = currentRankIdx(), rk = RANKS[idx], pot = potentialRank(), g = gates();
  const next = RANKS[Math.min(5, idx + 1)];
  const ids = Object.keys(TESTS).filter(id => !(TESTS[id].foot && !p.football) && !(TESTS[id].nofoot && p.football));
  const gl = [];
  if (idx < 5) {
    gl.push([g.lv >= RANK_LVL[next], `Nivel ${RANK_LVL[next]} o más (tienes ${g.lv})`]);
    gl.push([pot > idx, `Tus pruebas valen rango ${next} (hoy valen ${RANKS[pot]})`]);
    if (idx + 1 >= 3) gl.push([g.warm28 >= 8, `Calentamiento de prevención 8 veces en 4 semanas (${g.warm28}/8)`]);
    if (idx + 1 >= 4) { gl.push([g.nordic >= 8, `8 sesiones de nórdico (${g.nordic}/8)`]); gl.push([g.cope >= 8, `8 sesiones de Copenhague (${g.cope}/8)`]); }
  }
  return `
  <div class="top"><div><div class="brand">RANGO</div><div class="h1" style="margin-top:4px">Pruebas del Sistema</div></div></div>
  <div class="win hl"><div class="rankhero">${hexBadge(rk, 112)}<div><div class="tag" style="margin-bottom:4px">Rango actual</div><div class="h1">${rk} · ${RANK_NAMES[rk]}</div>
    <div class="small" style="margin-top:6px">${normApplies(p) ? 'Se calcula con la mediana de tus pruebas con norma.' : 'Se calcula con tu mejora personal en las pruebas.'}</div></div></div>
    ${idx < 5 ? `<div class="h2" style="margin-top:16px">Para subir a ${next}</div>${gl.map(([ok, t]) => `<div class="gate ${ok ? 'ok' : ''}"><i></i>${t}</div>`).join('')}` : '<p class="sub" style="margin-top:12px">Llegaste al rango máximo. Mantén tus pruebas.</p>'}
  </div>
  <h2 class="h2">Pruebas</h2>
  <div class="win">${ids.map(id => testRow(id)).join('')}</div>
  <p class="small" style="margin:12px 4px">Repite las pruebas cada 6–8 semanas, en las mismas condiciones. Los cortes de rango son provisionales: no existe todavía una escala validada de seis niveles.</p>`;
}
function testRow(id) {
  const T = TESTS[id], t = testsOf(id), last = t[t.length - 1], r = testRank(id), imp = improvement(id);
  const normed = T.norm && normApplies(S.profile);
  return `<div class="test"><div><div class="tn">${T.name}</div>
    <div class="tm">${last ? `${t.length} registro(s) · ${imp != null ? `<span class="${imp >= 0 ? 'up' : 'down'}">${imp >= 0 ? '+' : ''}${f1(imp)} %</span>` : 'línea base'}` : 'Sin registrar'}${normed ? ' · con norma' : ' · progreso personal'}</div></div>
    <div class="row">${last ? `<div class="tv num">${f1(last.v)}<span class="small"> ${T.unit}</span></div>` : ''}${r != null ? hexBadge(RANKS[r], 30, false) : ''}
    <button class="ibtn" data-a="${id === 'cmj' ? 'jumpTool' : 'testAdd'}" data-v="${id}" aria-label="Registrar ${T.name}">${icon(id === 'cmj' ? 'cam' : 'plus')}</button></div></div>`;
}
function testSheet(id) {
  const T = TESTS[id];
  openSheet(`<div class="tag">Prueba</div><div class="h1">${T.name}</div><p class="sub" style="margin:8px 0 16px">${T.how}</p>
    <label class="field"><span>Resultado (${T.unit})</span><input class="inp" id="tv" inputmode="decimal" placeholder="${T.unit}"></label>
    <div class="err" id="terr"></div><button class="btn" data-a="testSave" data-v="${id}">Guardar resultado</button>`);
  setTimeout(() => $('#tv') && $('#tv').focus(), 300);
}
function saveTest(id, v) {
  const T = TESTS[id];
  const lim = { cm: [5, 400], rep: [0, 200], m: [40, 5000], s: [1, 900] }[T.unit];
  if (!(v >= lim[0] && v <= lim[1])) return false;
  const prevSame = testsOf(id).filter(t => daysBetween(t.date, dkey()) < 42);
  S.tests.push({ id, v: r1(v), date: dkey() });
  save(); closeSheet();
  if (!prevSame.length) { addXp(50); toast('Prueba registrada', `${T.name}: ${f1(v)} ${T.unit} · +50 XP`); }
  else toast('Prueba registrada', `${T.name}: ${f1(v)} ${T.unit}. El XP de esta prueba se gana una vez cada 6 semanas.`);
  render();
  return true;
}

/* Medidor de salto con video (método del tiempo de vuelo) */
function jumpSheet() {
  UI.jump = { take: null, land: null, slow: 1, fps: 240 };
  openSheet(`<div class="tag">Medidor de salto</div><div class="h1">Salto vertical</div>
    <p class="sub" style="margin:8px 0 14px">Graba de lado, a 1,5 m, con el celular apoyado y los pies a la vista. Usa cámara lenta si puedes. Manos en la cadera y cae con las piernas estiradas.</p>
    <label class="btn dark" style="cursor:pointer">${icon('cam')}Elegir o grabar video<input type="file" accept="video/*" capture="environment" id="jfile" class="sr"></label>
    <div id="jwork" class="hidden" style="margin-top:14px">
      <video class="jv" id="jv" playsinline muted preload="auto"></video>
      <input type="range" id="jr" min="0" max="1000" value="0" step="1" aria-label="Posición del video">
      <div class="row" style="justify-content:center;gap:8px">
        <button class="btn dark sm" data-a="jStep" data-v="-10">−10</button><button class="btn dark sm" data-a="jStep" data-v="-1">−1</button>
        <span class="num small" id="jt" style="min-width:70px;text-align:center">0.000 s</span>
        <button class="btn dark sm" data-a="jStep" data-v="1">+1</button><button class="btn dark sm" data-a="jStep" data-v="10">+10</button></div>
      <div class="small" style="margin:12px 0 6px">Tipo de video</div>
      <div class="seg" id="jslow">${[[1, 'Normal'], [4, 'Lenta ×4'], [8, 'Lenta ×8']].map(([v, t]) => `<button data-a="jSlow" data-v="${v}" class="${v === 1 ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="grid2" style="margin-top:12px"><button class="btn dark sm" data-a="jMark" data-v="take" style="width:100%">Despegue <span id="jtk" class="num"></span></button>
        <button class="btn dark sm" data-a="jMark" data-v="land" style="width:100%">Aterrizaje <span id="jld" class="num"></span></button></div>
      <div class="win hl" style="margin-top:12px;text-align:center"><div class="tag" style="justify-content:center">Altura calculada</div><div class="kcal num" id="jh">—</div><div class="small" id="jft"></div></div>
      <button class="btn" style="margin-top:12px" data-a="jSave">Guardar salto</button>
    </div>
    <div class="h2">O escribe el resultado</div>
    <div class="grid2"><input class="inp" id="jman" inputmode="decimal" placeholder="Altura en cm"><button class="btn dark" data-a="jManual">Guardar</button></div>
    <div class="err" id="jerr"></div>
    <p class="small" style="margin-top:10px">Fórmula: altura = 9,81 × tiempo de vuelo² / 8. El método está validado contra plataforma de fuerza (My Jump, 2015). Precisión aproximada a 240 fps: ±0,6 cm por cuadro.</p>`);
  $('#jfile').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    if (UI.video) URL.revokeObjectURL(UI.video);
    UI.video = URL.createObjectURL(f);
    const v = $('#jv'); v.src = UI.video; $('#jwork').classList.remove('hidden');
    v.addEventListener('loadedmetadata', () => { $('#jr').max = Math.round(v.duration * 1000); });
    v.addEventListener('seeked', jUpdate);
  });
  $('#jr') && $('#jr').addEventListener('input', e => { const v = $('#jv'); v.currentTime = Number(e.target.value) / 1000; });
}
function jUpdate() {
  const v = $('#jv'); if (!v) return;
  $('#jt').textContent = v.currentTime.toFixed(3) + ' s';
  $('#jr').value = Math.round(v.currentTime * 1000);
  const J = UI.jump;
  $('#jtk').textContent = J.take != null ? J.take.toFixed(3) : '';
  $('#jld').textContent = J.land != null ? J.land.toFixed(3) : '';
  if (J.take != null && J.land != null && J.land > J.take) {
    const t = (J.land - J.take) / J.slow;
    const h = 9.81 * t * t / 8 * 100;
    J.h = h;
    $('#jh').textContent = f1(h) + ' cm';
    $('#jft').textContent = `Tiempo de vuelo: ${(t * 1000).toFixed(0)} ms` + (t < 0.2 || t > 1 ? ' · revisa las marcas' : '');
  }
}

/* ---------- Nutrición ---------- */
function scrFood() {
  const p = S.profile, k = dkey(), d = dayOf(k), n = nutrition(p, d.type), base = nutrition(p, 'fuerza');
  const [bl, bc] = bmiLabel(n.bmi, n.whtr, p.level !== 'principiante');
  const ws = S.weights.slice(-60);
  const avg7 = avgWeight(7), trend = weightTrend();
  return `
  <div class="top"><div><div class="brand">NUTRICIÓN</div><div class="h1" style="margin-top:4px">Combustible de hoy</div></div><div class="pill">${typeName(d)}</div></div>
  <div class="win hl"><div class="tag">Objetivo calórico</div><div class="kcal num">${fmt(n.kcal)}<small>KCAL</small></div>
    <p class="small" style="margin-top:6px">${n.note}.${n.kcal > base.kcal + 20 ? ` Hoy +${fmt(n.kcal - base.kcal)} kcal por el partido.` : ''}${n.floored ? ' Ajustado al mínimo seguro (gasto en reposo × 1,2).' : ''}</p>
    <div class="grid3" style="margin-top:14px">${macroTile('Proteína', n.prot, 'var(--lime)')}${macroTile('Carbos', n.carbs, 'var(--cyan)')}${macroTile('Grasa', n.fat, 'var(--amber)')}</div>
    <div class="kv" style="margin-top:10px"><span>Proteína por comida</span><b class="num">~${r0(0.4 * p.weight)} g × 4</b></div>
    <div class="kv"><span>Carbohidratos</span><b class="num">${f1(n.carbKg)} g/kg</b></div>
    ${n.carbNote ? `<div class="note">${n.carbNote}</div>` : ''}</div>
  <div class="win"><div class="tag">Cómo se calculó</div>
    <div class="kv"><span>Gasto en reposo (Mifflin-St Jeor)</span><b class="num">${fmt(n.bmr)} kcal</b></div>
    <div class="kv"><span>Factor de actividad</span><b class="num">× ${f2(PAL[p.activity])}</b></div>
    <div class="kv"><span>Gasto total estimado</span><b class="num">${fmt(n.tdee)} kcal</b></div>
    <p class="small" style="margin-top:8px">Ninguna fórmula baja de ±10 % de error. Tu báscula es la que manda: el Sistema te avisa si hay que ajustar.</p></div>
  <h2 class="h2">Peso</h2>
  <div class="win"><div class="row between"><div><div class="kcal num" style="font-size:34px">${avg7 ? r1(avg7) : p.weight}<small>KG</small></div><div class="small">Media de 7 días${p.goalWeight ? ` · objetivo ${p.goalWeight} kg` : ''}</div></div>
    <button class="btn sm" data-a="weightAdd">Registrar</button></div>
    ${ws.length > 1 ? sparkline(ws.map(w => w.kg)) : '<p class="small" style="margin-top:10px">Pésate en ayunas 3–4 veces por semana para ver tu tendencia real.</p>'}
    ${trend ? `<div class="banner ${trend.ok ? 'ok' : ''}" style="margin-top:10px">${icon(trend.ok ? 'check' : 'info')}<div>${trend.msg}</div></div>` : ''}</div>
  <h2 class="h2">Cuerpo</h2>
  <div class="win"><div class="row between"><span class="kcal num" style="font-size:34px">${f1(n.bmi)}</span><b style="color:${bc}">${bl}</b></div>
    <div class="scale"><i style="left:${clamp((n.bmi - 15) / 20 * 100, 2, 98)}%"></i></div>
    <div class="kv"><span>Cintura / estatura</span><b>${n.whtr ? f2(n.whtr) + (n.whtr < .5 ? ' · saludable' : n.whtr < .6 ? ' · aumentado' : ' · alto') : 'Agrega tu cintura en Perfil'}</b></div>
    ${n.whtr && n.whtr >= .6 ? `<div class="banner red" style="margin-top:8px">${icon('warn')}<div>Tu índice cintura/estatura es alto. Vale la pena una consulta con un profesional de salud.</div></div>` : ''}</div>
  <h2 class="h2">Agua y suplementos</h2>
  <div class="win"><div class="kv"><span>Agua de bebida hoy</span><b class="num">${f1(n.waterL)} L</b></div>
    <div class="kv"><span>4 h antes de entrenar</span><b class="num">${r0(5 * p.weight)}–${r0(7 * p.weight)} ml</b></div>
    <div class="kv"><span>Después, por cada kg perdido</span><b class="num">1,5 L</b></div>
    <div class="kv"><span>Creatina monohidratada</span><b>3–5 g/día</b></div>
    <div class="kv"><span>Cafeína (opcional)</span><b class="num">${r0(3 * p.weight)}–${Math.min(400, r0(6 * p.weight))} mg, 60 min antes</b></div>
    <div class="kv"><span>BCAA</span><b style="color:var(--mute)">No hacen falta si llegas a tu proteína</b></div>
    <p class="small" style="margin-top:8px">Elige suplementos con certificación (Informed Sport o NSF). Esta información es educativa y no reemplaza a un nutricionista.</p></div>`;
}
function avgWeight(days) {
  const since = addDays(dkey(), -days + 1);
  const w = S.weights.filter(x => x.date >= since);
  return w.length ? w.reduce((a, x) => a + x.kg, 0) / w.length : null;
}
function weightTrend() {
  const p = S.profile;
  if (daysBetween(S.weights[0].date, dkey()) < 14 || S.weights.length < 4) return null;
  const now = avgWeight(7), prevSince = addDays(dkey(), -20), prevTo = addDays(dkey(), -14);
  const prev = S.weights.filter(x => x.date >= prevSince && x.date <= prevTo);
  if (!prev.length || !now) return null;
  const pa = prev.reduce((a, x) => a + x.kg, 0) / prev.length;
  const perWeek = (now - pa) / 2;
  const w = p.weight;
  if (p.goal === 'perder') {
    if (perWeek > -0.0025 * w) return { ok: false, msg: `Bajas ${f1(-perWeek)} kg/semana, menos de lo previsto. Prueba reducir 100–200 kcal al día.` };
    if (perWeek < -0.01 * w) return { ok: false, msg: `Bajas ${f1(-perWeek)} kg/semana, más del 1 %. Sube 100–200 kcal para cuidar tu músculo.` };
    return { ok: true, msg: `Vas a ${f1(-perWeek)} kg/semana. Ritmo correcto.` };
  }
  if (p.goal === 'musculo') {
    if (perWeek < 0.0025 * w * 0.5) return { ok: false, msg: `Subes ${f1(perWeek)} kg/semana. Agrega 100–200 kcal al día.` };
    if (perWeek > 0.006 * w) return { ok: false, msg: `Subes ${f1(perWeek)} kg/semana, más de lo ideal. Quita 100–200 kcal.` };
    return { ok: true, msg: `Subes ${f1(perWeek)} kg/semana. Ritmo correcto.` };
  }
  if (Math.abs(perWeek) > 0.25) return { ok: false, msg: `Tu peso cambia ${f1(perWeek)} kg/semana. Ajusta 100–200 kcal para mantenerte.` };
  return { ok: true, msg: 'Peso estable. Vas bien.' };
}
function sparkline(vals) {
  const w = 300, h = 56, min = Math.min(...vals) - 0.5, max = Math.max(...vals) + 0.5;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * w},${h - ((v - min) / (max - min)) * (h - 8) - 4}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="margin-top:12px"><polyline points="${pts}" fill="none" stroke="#A3E635" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}

/* ---------- Perfil ---------- */
function scrMe() {
  const p = S.profile, L = levelOf(S.xp);
  const lbl = { rendimiento: 'Rendimiento en el fútbol', musculo: 'Ganar músculo', perder: 'Perder grasa', salud: 'Salud y forma', corporal: 'Peso corporal', mancuernas: 'Mancuernas', gimnasio: 'Gimnasio', pretemporada: 'Pretemporada', temporada: 'En temporada', libre: 'Sin competencia' };
  return `
  <div class="top"><div><div class="brand">PERFIL</div><div class="h1" style="margin-top:4px">${esc(p.nick)}</div></div>${hexBadge(RANKS[currentRankIdx()], 44, false)}</div>
  <div class="win"><div class="tag">Ficha del jugador</div>
    <div class="kv"><span>Edad · estatura · peso</span><b class="num">${p.age} · ${p.height} cm · ${p.weight} kg</b></div>
    <div class="kv"><span>Objetivo</span><b>${lbl[p.goal]}</b></div>
    <div class="kv"><span>Nivel</span><b style="text-transform:capitalize">${p.level}</b></div>
    <div class="kv"><span>Equipo</span><b>${lbl[p.equipment]}</b></div>
    ${p.football ? `<div class="kv"><span>Partido habitual</span><b>${DOW_L[p.matchDay]} · ${lbl[p.phase]}</b></div>` : ''}
    <div class="kv"><span>Días de entrenamiento</span><b>${p.trainDays.slice().sort().map(d => DOW[d]).join(' ') || '—'}</b></div>
    <div class="kv"><span>Molestias</span><b>${(p.issues || []).length ? p.issues.join(', ') : 'Ninguna'}</b></div>
    <div style="height:12px"></div><button class="btn ghost" data-a="editProfile">Editar datos y plan</button></div>
  <div class="win"><div class="tag">Progreso</div>
    <div class="kv"><span>Nivel</span><b class="num">LVL ${L.lv} · ${fmt(S.xp)} XP totales</b></div>
    <div class="kv"><span>Misiones completadas</span><b class="num">${Object.keys(S.log).length}</b></div>
    <div class="kv"><span>Pliometría</span><b>Nivel ${S.plio.level} · ${S.plio.sessions} sesiones</b></div>
    <div class="kv"><span>Desde</span><b>${parseKey(S.start).toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' })}</b></div></div>
  <div class="win"><div class="tag">Tus datos</div><p class="small" style="margin-bottom:12px">Todo se guarda solo en este dispositivo. Descarga un respaldo de vez en cuando para no perderlo si cambias de celular o borras el navegador.</p>
    <div class="grid2"><button class="btn dark sm" style="width:100%" data-a="export">Descargar respaldo</button>
    <label class="btn dark sm" style="width:100%">Cargar respaldo<input type="file" accept="application/json,.json" id="imp" class="sr"></label></div>
    <div style="height:10px"></div><button class="btn ghost sm" style="width:100%;color:var(--red);border-color:rgba(248,113,113,.3)" data-a="wipe">Borrar todos los datos</button></div>
  <p class="small" style="text-align:center;margin:18px 0 4px">RANGO S · Información educativa, no reemplaza a un profesional de salud.</p>`;
}

/* =========================================================
   9. Después de pintar: eventos de inputs
   ========================================================= */
function afterRender() {
  $$('details.sec').forEach(dt => dt.addEventListener('toggle', () => { if (dt.open) UI.openPart = dt.dataset.part; }));
  $$('[data-in]').forEach(inp => inp.addEventListener('input', () => {
    const { i, j } = inp.dataset, st = UI.mission.st.str || (UI.mission.st.str = {});
    const sv = st[i] || (st[i] = { sets: [] }); const x = sv.sets[j] || (sv.sets[j] = {});
    x[inp.dataset.in] = inp.value;
  }));
  const imp = $('#imp');
  if (imp) imp.addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => {
      try { const o = JSON.parse(t); if (!o || o.v !== 1 || !o.profile) throw 0; if (!confirm('Esto reemplaza tus datos actuales por los del respaldo. ¿Continuar?')) return; S = Object.assign(DEFAULT(), o); save(); render(); toast('Sistema', 'Respaldo cargado.'); }
      catch (err) { toast('Respaldo inválido', 'El archivo no es un respaldo de RANGO S.', true); }
    });
  });
}

/* =========================================================
   10. Temporizador de descanso
   ========================================================= */
function timerStart(sec) {
  timerStop(true);
  CUE.unlock();
  UI.timer = { end: Date.now() + sec * 1000, last: null };
  $('#timer').classList.add('show');
  const tick = () => {
    if (!UI.timer) return;
    const left = Math.max(0, Math.ceil((UI.timer.end - Date.now()) / 1000));
    $('#timerT').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (left !== UI.timer.last) { UI.timer.last = left; CUE.count(left, Math.round((UI.timer.end - UI.timer.start) / 1000), 'Siguiente serie'); }
    if (left <= 0) { toast('Descanso terminado', 'Siguiente serie.'); timerStop(); return; }
    UI.timer.t = setTimeout(tick, 200);
  };
  UI.timer.start = Date.now();
  tick();
}
function timerStop(keep) { if (UI.timer) clearTimeout(UI.timer.t); UI.timer = null; if (!keep) $('#timer').classList.remove('show'); }

/* ---------- Avisos: voz, pitidos y vibración ---------- */
const NUM_ES = ['cero', 'uno', 'dos', 'tres'];
const CUE = {
  ctx: null, voice: null,
  // El audio solo se habilita después de un toque del usuario (requisito de los navegadores móviles)
  unlock() {
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { /* sin audio */ }
  },
  beep(freq = 880, ms = 140, vol = 0.3) {
    const c = this.ctx;
    if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + ms / 1000 + 0.03);
  },
  pickVoice() {
    if (this.voice || !('speechSynthesis' in window)) return this.voice;
    const vs = speechSynthesis.getVoices();
    this.voice = vs.find(v => /^es[-_](EC|419|MX|CO|US|AR|PE|CL)/i.test(v.lang)) || vs.find(v => /^es/i.test(v.lang)) || null;
    return this.voice;
  },
  say(text) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'es-ES'; u.rate = 1.08;
    const v = this.pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; }
    speechSynthesis.speak(u);
  },
  buzz(p) { if (navigator.vibrate) navigator.vibrate(p); },
  // Se llama una vez por cada segundo que cambia de una cuenta regresiva
  count(left, total, endWord) {
    if (left === 10 && total >= 20) { this.beep(660, 120, 0.22); this.say('Quedan diez segundos'); }
    else if (left >= 1 && left <= 3) { this.beep(880, 130); this.say(NUM_ES[left]); this.buzz(50); }
    else if (left === 0) { this.beep(1320, 480, 0.35); if (endWord) this.say(endWord); this.buzz([220, 90, 220]); }
  },
};
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { CUE.voice = null; CUE.pickVoice(); };

// Mantener la pantalla encendida mientras corre el cronómetro
const AWAKE = {
  lock: null,
  async on() { try { if ('wakeLock' in navigator && !this.lock) { this.lock = await navigator.wakeLock.request('screen'); this.lock.addEventListener('release', () => { this.lock = null; }); } } catch (e) { /* no disponible */ } },
  off() { if (this.lock) { this.lock.release().catch(() => {}); this.lock = null; } },
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && UI.work && UI.work.phase !== 'idle' && UI.work.phase !== 'done') AWAKE.on(); });

/* ---------- Cronómetro de ejercicios por tiempo ---------- */
// "3 × 20–30 s por lado" -> { sets: 3, lo: 20, hi: 30, side: 'lado' }
function parseTimed(d) {
  const m = /(\d+)\s*×\s*(\d+)(?:\s*[–-]\s*(\d+))?\s*s\b(?:\s*por\s+(lado|pierna|mano))?/.exec(d || '');
  if (!m) return null;
  return { sets: Number(m[1]), lo: Number(m[2]), hi: Number(m[3] || m[2]), side: m[4] || null };
}
const sideOf = name => /lateral/i.test(name) ? 'lado' : /una mano/i.test(name) ? 'mano' : null;
const PREP = 5, SWITCH = 5;
const durOpts = (lo, hi) => lo === hi ? [lo] : hi - lo >= 20 ? [lo, Math.round((lo + hi) / 10) * 5, hi] : [lo, hi];

// cfg: { name, sets, lo, hi, side, done, rest, onSet(i, seg), onAll() }
function openWork(cfg) {
  const opts = durOpts(cfg.lo, cfg.hi);
  const dur = UI.workDur && opts.includes(UI.workDur[cfg.name]) ? UI.workDur[cfg.name] : opts[0];
  openSheet(`<div class="tag">${icon('clock')} Cronómetro</div><div class="h1">${esc(cfg.name)}</div>
    <div class="wk">
      <div class="wring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" id="wfg"/></svg>
        <div class="wmid"><div class="wph" id="wph">Listo</div><div class="wt num" id="wt">${dur}</div><div class="wsd" id="wsd"></div></div></div>
      <div class="wdots" id="wdots"></div>
    </div>
    <div id="wctl"></div>
    <p class="small" style="margin-top:14px;text-align:center">Sube el volumen. La pantalla se queda encendida mientras corre el tiempo.</p>`);
  UI.work = { cfg, opts, dur, set: Math.min(cfg.done || 0, cfg.sets), side: 0, phase: cfg.done >= cfg.sets ? 'done' : 'idle', end: 0, total: 0, last: null, t: null };
  workPaint();
}
function workCtl() {
  const w = UI.work, c = w.cfg;
  if (w.phase === 'done') return `<button class="btn" data-a="closeSheet">${icon('check')} Listo</button>`;
  if (w.phase === 'idle') return `${w.opts.length > 1 ? `<div class="small" style="margin:4px 2px 8px">Duración de cada serie</div><div class="seg">${w.opts.map(v => `<button data-a="workDur" data-v="${v}" class="${v === w.dur ? 'on' : ''}">${v} s</button>`).join('')}</div><div style="height:14px"></div>` : ''}
    <button class="btn" data-a="workGo">${icon('play')} Iniciar serie ${w.set + 1} de ${c.sets}</button>
    ${w.set > 0 ? `<button class="btn ghost sm" style="width:100%;margin-top:10px" data-a="workFinish">Terminar aquí</button>` : ''}`;
  return `<button class="btn dark" data-a="workStop">Detener</button>`;
}
function workPaint() {
  const w = UI.work;
  if (!w || !$('#wctl')) return;
  const c = w.cfg;
  $('#wdots').innerHTML = Array.from({ length: c.sets }, (_, i) => `<i class="${i < w.set ? 'on' : i === w.set && w.phase !== 'idle' && w.phase !== 'done' ? 'cur' : ''}"></i>`).join('');
  $('#wctl').innerHTML = workCtl();
  const ph = { idle: w.set === 0 ? 'Listo' : 'Descansa y sigue', prep: 'Ponte en posición', run: '¡Aguanta!', switch: `Cambia de ${c.side}`, done: '¡Completado!' }[w.phase];
  $('#wph').textContent = ph;
  $('#wsd').textContent = c.side && (w.phase === 'run' || w.phase === 'switch' || w.phase === 'prep') ? `${c.side[0].toUpperCase() + c.side.slice(1)} ${w.side + 1} de 2` : `Serie ${Math.min(w.set + 1, c.sets)} de ${c.sets}`;
  if (w.phase === 'idle' || w.phase === 'done') { $('#wt').textContent = w.phase === 'done' ? '✓' : w.dur; $('#wfg').style.strokeDashoffset = w.phase === 'done' ? 0 : 326.7; $('#wfg').classList.toggle('prep', false); }
}
function workPhase(phase, secs) {
  const w = UI.work;
  w.phase = phase; w.total = secs; w.end = Date.now() + secs * 1000; w.last = null;
  workPaint();
  $('#wfg').classList.toggle('prep', phase !== 'run');
  if (phase === 'prep') CUE.say('Ponte en posición');
  if (phase === 'switch') CUE.say(`Cambia de ${w.cfg.side}`);
  clearInterval(w.t);
  w.t = setInterval(workTick, 100);
  workTick();
}
function workTick() {
  const w = UI.work;
  if (!w || !$('#wt')) { if (w) clearInterval(w.t); return; }
  const msLeft = Math.max(0, w.end - Date.now());
  const left = Math.ceil(msLeft / 1000);
  $('#wt').textContent = left;
  $('#wfg').style.strokeDashoffset = (326.7 * (1 - msLeft / (w.total * 1000))).toFixed(1);
  if (left === w.last) return;
  w.last = left;
  const lastSide = !w.cfg.side || w.side === 1;
  const endWord = w.phase === 'run' ? (lastSide ? (w.set + 1 >= w.cfg.sets ? '¡Tiempo! Terminaste' : '¡Tiempo!') : '') : '¡Ya!';
  if (w.phase === 'run' && left === 0 && !lastSide) { CUE.beep(1320, 300); CUE.buzz([200, 80, 200]); }
  else CUE.count(left, w.total, endWord);
  if (left > 0) return;
  clearInterval(w.t);
  if (w.phase === 'prep' || w.phase === 'switch') return workPhase('run', w.dur);
  if (w.cfg.side && w.side === 0) { w.side = 1; return workPhase('switch', SWITCH); }
  // serie terminada
  w.cfg.onSet && w.cfg.onSet(w.set, w.dur);
  w.set++; w.side = 0;
  if (w.set >= w.cfg.sets) { w.phase = 'done'; AWAKE.off(); w.cfg.onAll && w.cfg.onAll(); }
  else { w.phase = 'idle'; AWAKE.off(); if (w.cfg.rest) timerStart(w.cfg.rest); }
  workPaint();
}
function workStop() { if (UI.work) { clearInterval(UI.work.t); UI.work = null; } AWAKE.off(); if ('speechSynthesis' in window) speechSynthesis.cancel(); }

/* =========================================================
   11. Acciones
   ========================================================= */
const A = {
  workChk: el => {
    CUE.unlock();
    const p = el.dataset.p, i = Number(el.dataset.i), pt = UI.mission.m.parts.find(x => x.id === p), it = pt.items[i], t = parseTimed(it.d);
    const s = UI.mission.st[p] || (UI.mission.st[p] = {});
    openWork({ name: it.n, sets: t.sets, lo: t.lo, hi: t.hi, side: t.side, done: s[i] ? t.sets : 0,
      onAll: () => { s[i] = true; UI.openPart = p; render(); toast('Sistema', `${it.n}: completado.`); } });
  },
  workStr: el => {
    CUE.unlock();
    const i = Number(el.dataset.i), ex = UI.mission.m.parts.find(pt => pt.kind === 'str').exs[i];
    const st = UI.mission.st.str || (UI.mission.st.str = {}), sv = st[i] || (st[i] = { sets: [] });
    const done = Array.from({ length: ex.rx.sets }, (_, j) => sv.sets[j] && sv.sets[j].ok).filter(Boolean).length;
    openWork({ name: ex.name, sets: ex.rx.sets, lo: ex.rx.range[0], hi: ex.rx.range[1], side: sideOf(ex.name), done, rest: ex.rx.rest,
      onSet: () => {
        const j = Array.from({ length: ex.rx.sets }, (_, k) => k).find(k => !(sv.sets[k] && sv.sets[k].ok));
        if (j == null) return;
        const x = sv.sets[j] || (sv.sets[j] = {});
        x.reps = UI.work.dur; x.ok = true; UI.openPart = 'str'; render();
      } });
  },
  workDur: el => { const w = UI.work; w.dur = Number(el.dataset.v); (UI.workDur || (UI.workDur = {}))[w.cfg.name] = w.dur; workPaint(); },
  workGo: () => { CUE.unlock(); timerStop(); AWAKE.on(); workPhase('prep', PREP); },
  workStop: () => { const w = UI.work; clearInterval(w.t); w.phase = 'idle'; w.side = 0; AWAKE.off(); if ('speechSynthesis' in window) speechSynthesis.cancel(); workPaint(); },
  workFinish: () => { const w = UI.work; w.phase = 'done'; if (w.cfg.onAll) w.cfg.onAll(); workPaint(); },
  how: el => openHow(el.dataset.v),
  closeSheet: () => closeSheet(),
  howSpd: el => { if (UI.how) UI.how.speed(Number(el.dataset.v)); el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); },
  introNext: el => { const i = Number(el.dataset.i); if (i < INTRO.length - 1) renderIntro(i + 1); else { S.introSeen = true; save(); startOnboarding(); } },
  obBack: () => { if (UI.obI > 0) { UI.obI--; renderOb(); } else if (UI.obEdit) { UI.ob = null; render(); } else { S.introSeen = false; renderIntro(INTRO.length - 1); } },
  obNext: () => obNext(),
  obPick: el => { const st = obSteps()[UI.obI]; UI.ob[st.id] = JSON.parse(el.dataset.v); renderOb(); setTimeout(obNext, 160); },
  obMulti: el => { const v = el.dataset.v; let a = UI.ob.issues || []; a = v === 'ninguna' ? [] : a.includes(v) ? a.filter(x => x !== v) : a.concat(v); UI.ob.issues = a; renderOb(); },
  obChip: el => {
    if (el.getAttribute('aria-disabled') === 'true') return;
    const st = obSteps()[UI.obI], v = Number(el.dataset.v);
    if (st.single) UI.ob[st.id] = v; else { const a = UI.ob[st.id] || []; UI.ob[st.id] = a.includes(v) ? a.filter(x => x !== v) : a.concat(v); }
    renderOb();
  },
  obParq: el => { const v = Number(el.dataset.v), a = UI.ob.parq || []; UI.ob.parq = a.includes(v) ? a.filter(x => x !== v) : a.concat(v); renderOb(); },
  obDone: () => { UI.tab = 'tests'; render(); setTimeout(() => toast('Sistema', 'Empieza por tus pruebas: así el Sistema mide tu punto de partida.'), 400); },
  tab: el => { UI.tab = el.dataset.v; render(); scrollTo(0, 0); },
  startMission: () => { UI.tab = 'mission'; render(); scrollTo(0, 0); },
  forceTrain: () => { UI.mission = { m: buildMission(dkey(), 'fuerza'), st: {} }; render(); },
  chk: el => { const { p, i } = el.dataset, s = UI.mission.st[p] || (UI.mission.st[p] = {}); s[i] = !s[i]; UI.openPart = p; render(); },
  chkAll: el => { const p = el.dataset.p, pt = UI.mission.m.parts.find(x => x.id === p); const s = UI.mission.st[p] = {}; pt.items.forEach((_, i) => (s[i] = true)); UI.openPart = p; render(); },
  plioSet: el => { const s = UI.mission.st.plio || (UI.mission.st.plio = {}); const i = el.dataset.i, j = Number(el.dataset.j); const was = s[i] || 0; s[i] = was > j ? j : j + 1; UI.openPart = 'plio'; render(); if (s[i] > was) timerStart(Number(el.dataset.rest)); },
  prevSet: el => { const s = UI.mission.st.prev || (UI.mission.st.prev = {}); const i = el.dataset.i, j = Number(el.dataset.j); s[i] = (s[i] || 0) > j ? j : j + 1; UI.openPart = 'prev'; render(); },
  setOk: el => {
    const { i, j } = el.dataset, st = UI.mission.st.str || (UI.mission.st.str = {});
    const sv = st[i] || (st[i] = { sets: [] }); const x = sv.sets[j] || (sv.sets[j] = {});
    const ex = UI.mission.m.parts.find(pt => pt.kind === 'str').exs[i];
    if (!x.ok) {
      if (x.reps == null || x.reps === '') x.reps = ex.rx.range[1];
      if (ex.load && (x.kg == null || x.kg === '') && ex.rx.kg) x.kg = ex.rx.kg;
      x.ok = true; timerStart(Number(el.dataset.rest));
      if (navigator.vibrate) navigator.vibrate(15);
    } else x.ok = false;
    UI.openPart = 'str'; render();
  },
  finishMission: () => finishMission(),
  redoMission: () => { if (!confirm('Se borrará el registro de hoy y el XP que te dio. ¿Continuar?')) return; const l = S.log[dkey()]; S.xp = Math.max(0, S.xp - l.xp); delete S.log[dkey()]; save(); render(); },
  timerAdd: () => { if (UI.timer) UI.timer.end += 15000; },
  timerStop: () => timerStop(),
  closeBurst: el => { const b = el.closest('.burst'); if (b._stop) b._stop(); b.remove(); },
  water: el => { const k = dkey(), v = Number(el.dataset.v), cur = S.water[k] || 0; S.water[k] = cur === v ? v - 1 : v; const goal = nutrition(S.profile, dayOf(k).type).glasses; save(); if (S.water[k] >= goal && cur < goal) { addXp(10); toast('Hidratación', 'Meta de agua cumplida. +10 XP'); } render(); },
  checkin: () => {
    const c = S.checkins[dkey()] || { sleep: 7, energy: 3, pain: false };
    openSheet(`<div class="tag">Chequeo diario</div><div class="h1">¿Cómo llegas hoy?</div>
      <label class="field" style="margin-top:16px"><span>Horas de sueño: <b id="slv" class="num">${c.sleep}</b> h</span><input type="range" id="sl" min="3" max="11" step="0.5" value="${c.sleep}"></label>
      <div class="small" style="margin:6px 0">Energía</div><div class="seg" id="en">${[1, 2, 3, 4, 5].map(v => `<button data-a="segPick" data-v="${v}" class="${v === c.energy ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div class="small" style="margin:14px 0 6px">¿Dolor en alguna articulación?</div><div class="seg" id="pn"><button data-a="segPick" data-v="0" class="${!c.pain ? 'on' : ''}">No</button><button data-a="segPick" data-v="1" class="${c.pain ? 'on' : ''}">Sí</button></div>
      <div style="height:18px"></div><button class="btn" data-a="checkinSave">Guardar</button>`);
    $('#sl').addEventListener('input', e => ($('#slv').textContent = e.target.value));
  },
  segPick: el => { $$('button', el.parentElement).forEach(b => b.classList.toggle('on', b === el)); },
  checkinSave: () => {
    const k = dkey(), first = !S.checkins[k];
    S.checkins[k] = { sleep: Number($('#sl').value), energy: Number($('#en .on').dataset.v), pain: $('#pn .on').dataset.v === '1' };
    save(); closeSheet();
    if (first) { addXp(5); toast('Chequeo guardado', '+5 XP'); }
    UI.mission = null; render();
  },
  weightAdd: () => {
    openSheet(`<div class="tag">Peso</div><div class="h1">Registrar peso</div><p class="sub" style="margin:8px 0 14px">En ayunas, después de ir al baño.</p>
      <input class="inp" id="wv" inputmode="decimal" placeholder="kg" value="${S.weights.length ? S.weights[S.weights.length - 1].kg : ''}"><div class="err" id="werr"></div>
      <button class="btn" data-a="weightSave">Guardar</button>`);
  },
  weightSave: () => {
    const v = Number($('#wv').value.replace(',', '.'));
    if (!(v >= 30 && v <= 250)) { $('#werr').textContent = 'Escribe un peso entre 30 y 250 kg.'; return; }
    const k = dkey(), had = S.weights.some(w => w.date === k);
    S.weights = S.weights.filter(w => w.date !== k).concat({ date: k, kg: r1(v) }).sort((a, b) => a.date < b.date ? -1 : 1);
    S.profile.weight = r1(avgWeight(7) || v);
    save(); closeSheet();
    if (!had) { addXp(5); toast('Peso registrado', '+5 XP'); }
    render();
  },
  testAdd: el => testSheet(el.dataset.v),
  testSave: el => {
    const v = Number(($('#tv').value || '').replace(',', '.'));
    if (!$('#tv').value || !saveTest(el.dataset.v, v)) $('#terr').textContent = 'Revisa el valor: parece fuera de rango.';
  },
  jumpTool: () => jumpSheet(),
  jStep: el => { const v = $('#jv'); if (!v || !v.duration) return; v.pause(); v.currentTime = clamp(v.currentTime + Number(el.dataset.v) / 240, 0, v.duration); },
  jSlow: el => { UI.jump.slow = Number(el.dataset.v); $$('#jslow button').forEach(b => b.classList.toggle('on', b === el)); jUpdate(); },
  jMark: el => { const v = $('#jv'); if (!v || !v.duration) return; UI.jump[el.dataset.v] = v.currentTime; jUpdate(); },
  jSave: () => {
    const h = UI.jump.h;
    if (!h || h < 5 || h > 120) { $('#jerr').textContent = 'Marca despegue y aterrizaje primero. La altura debe quedar entre 5 y 120 cm.'; return; }
    saveTest('cmj', h);
  },
  jManual: () => { const v = Number(($('#jman').value || '').replace(',', '.')); if (!saveTest('cmj', v)) $('#jerr').textContent = 'Escribe una altura entre 5 y 400 cm.'; },
  plioGate: () => {
    const lv = S.plio.level + 1;
    openSheet(`<div class="tag warn">Requisitos de seguridad</div><div class="h1">Pliometría nivel ${lv}</div><p class="sub" style="margin:8px 0 12px">Confirma con honestidad. Un nivel que te queda grande aumenta el riesgo de lesión.</p>
      ${PLIO_GATE[lv].map((t, i) => `<button class="opt" data-a="gateTog"><div class="d" style="color:var(--text);font-size:15px">${t}</div><span class="chk"></span></button>`).join('')}
      <div class="err" id="gerr"></div><button class="btn" data-a="gateOk">Desbloquear</button>`);
  },
  gateTog: el => el.classList.toggle('on'),
  gateOk: () => {
    if ($$('#sheet .opt').some(o => !o.classList.contains('on'))) { $('#gerr').textContent = 'Necesitas cumplir todos los requisitos.'; return; }
    S.plio.level++; S.plio.sessions = 0; save(); closeSheet(); render();
    toast('Nueva habilidad', `Pliometría nivel ${S.plio.level} desbloqueada.`);
  },
  editProfile: () => startOnboarding(true),
  export: () => {
    const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `rango-s-respaldo-${dkey()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  matchSheet: () => matchSheet(),
  matchAdd: () => {
    const v = $('#mdate').value, k = dkey();
    if (!v || v < k || v > addDays(weekStart(k), 13)) { $('#merr').textContent = 'Elige una fecha entre hoy y el domingo de la próxima semana.'; return; }
    S.matches = [...new Set((S.matches || []).concat(v))].sort();
    S.noMatch = (S.noMatch || []).filter(w => w !== weekStart(v));
    save(); closeSheet(); UI.mission = null; render();
    toast('Partido registrado', `${fmtDay(v)}. Tu semana se reorganizó.`);
  },
  matchDel: el => { S.matches = (S.matches || []).filter(m => m !== el.dataset.v); save(); UI.mission = null; matchSheet(); render(); },
  noMatch: () => {
    const ws = weekStart(dkey()), a = S.noMatch || [];
    S.noMatch = a.includes(ws) ? a.filter(w => w !== ws) : a.concat(ws);
    if (S.noMatch.includes(ws)) S.matches = (S.matches || []).filter(m => weekStart(m) !== ws);
    save(); closeSheet(); UI.mission = null; render();
  },
  wipe: () => { if (confirm('Se borrará todo tu progreso de este dispositivo. No se puede deshacer. ¿Continuar?')) { localStorage.removeItem(KEY); S = DEFAULT(); UI.tab = 'home'; UI.mission = null; render(); } },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  const fn = A[el.dataset.a];
  if (fn) { e.preventDefault(); fn(el); }
});

render();
