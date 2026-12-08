/* RANGO S — datos: ejercicios, pliometría, prevención, pruebas y rangos.
   Reglas tomadas del informe "Bases de nutrición entrenamiento y pliometría".
   E = con evidencia, H = heurística de diseño. */
'use strict';

const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'];
const RANK_NAMES = { E: 'Despertado', D: 'Aprendiz', C: 'Titular', B: 'Destacado', A: 'Élite', S: 'Leyenda' };
const RANK_LVL = { E: 1, D: 3, C: 6, B: 10, A: 15, S: 21 }; // H: nivel mínimo para cada rango

/* ---------- Fuerza: huecos por sesión A/B y variantes por equipo ---------- */
// mode: 'reps' | 'time'; load: lleva kilos; upper: tren superior (incrementos menores)
// ladder (peso corporal): de más fácil a más difícil; se sube al cumplir el tope del rango.
const SLOTS = {
  A: ['rodilla', 'empujeH', 'cadera', 'tironH', 'coreAE'],
  B: ['unilateral', 'empujeV', 'puente', 'tironV', 'coreLat'],
};
const SLOT_NAME = {
  rodilla: 'Dominante de rodilla', empujeH: 'Empuje horizontal', cadera: 'Bisagra de cadera',
  tironH: 'Tirón horizontal', coreAE: 'Core anti-extensión', unilateral: 'Pierna unilateral',
  empujeV: 'Empuje vertical', puente: 'Glúteo', tironV: 'Tirón vertical', coreLat: 'Core lateral',
};
const MAIN_SLOTS = ['rodilla', 'empujeH', 'cadera', 'unilateral'];

const LIB = {
  rodilla: {
    corporal: { ladder: ['Sentadilla a cajón', 'Sentadilla libre', 'Sentadilla con pausa 3 s', 'Sentadilla búlgara', 'Sentadilla a una pierna a cajón'], cue: 'Rodillas en la línea de los pies, pecho alto, baja controlado.' },
    mancuernas: { name: 'Sentadilla goblet', load: true, cue: 'Mancuerna pegada al pecho, codos entre las rodillas.' },
    gimnasio: { name: 'Sentadilla con barra', load: true, cue: 'Barra sobre trapecios, abdomen firme, profundidad cómoda.' },
    sub: {
      rodilla: { corporal: 'Sentadilla a cajón alto (rango sin dolor)', mancuernas: 'Sentadilla goblet a cajón', gimnasio: 'Prensa de piernas rango parcial' },
      espalda: { gimnasio: 'Prensa de piernas' },
    },
  },
  empujeH: {
    corporal: { ladder: ['Flexiones inclinadas (manos en mesa)', 'Flexiones', 'Flexiones con pausa abajo', 'Flexiones pies elevados', 'Flexiones arquero'], cue: 'Cuerpo en línea recta, codos a 45°.', upper: true },
    mancuernas: { name: 'Press de banca con mancuernas', load: true, upper: true, cue: 'En banco o en el suelo; baja hasta sentir el pecho estirado.' },
    gimnasio: { name: 'Press de banca con barra', load: true, upper: true, cue: 'Escápulas juntas, pies firmes, barra al pecho medio.' },
    sub: { hombro: { gimnasio: 'Press con mancuernas agarre neutro', mancuernas: 'Press con mancuernas agarre neutro', corporal: 'Flexiones inclinadas (manos en mesa)' } },
  },
  cadera: {
    corporal: { ladder: ['Puente de glúteo', 'Puente a una pierna', 'Peso muerto rumano a una pierna', 'Hip thrust a una pierna en sofá'], cue: 'Empuja con los talones, aprieta glúteo arriba.' },
    mancuernas: { name: 'Peso muerto rumano con mancuernas', load: true, cue: 'Cadera atrás, espalda neutra, mancuernas pegadas a las piernas.' },
    gimnasio: { name: 'Peso muerto rumano con barra', load: true, cue: 'Cadera atrás, rodillas suaves, barra pegada al cuerpo.' },
    sub: { espalda: { corporal: 'Puente de glúteo', mancuernas: 'Hip thrust con mancuerna', gimnasio: 'Hip thrust con barra' } },
  },
  tironH: {
    corporal: { ladder: ['Remo con toalla en puerta', 'Remo invertido bajo mesa (rodillas dobladas)', 'Remo invertido piernas estiradas', 'Remo invertido pies elevados'], cue: 'Lleva los codos atrás y junta escápulas.', upper: true },
    mancuernas: { name: 'Remo con mancuerna a una mano', load: true, upper: true, cue: 'Apoya mano y rodilla, tira hacia la cadera.' },
    gimnasio: { name: 'Remo en polea baja', load: true, upper: true, cue: 'Pecho alto, tira al ombligo sin balancearte.' },
  },
  coreAE: {
    corporal: { ladder: ['Dead bug', 'Plancha', 'Plancha con toques de hombro', 'Plancha con brazos extendidos al frente'], mode: 'time', cue: 'Costillas abajo, no dejes caer la cadera.' },
    mancuernas: { name: 'Plancha', mode: 'time', cue: 'Codos bajo hombros, cuerpo en línea.' },
    gimnasio: { name: 'Rueda abdominal de rodillas', cue: 'Sal solo hasta donde mantengas la espalda neutra.' },
    sub: { espalda: { corporal: 'Bird dog', mancuernas: 'Bird dog', gimnasio: 'Bird dog' } },
  },
  unilateral: {
    corporal: { ladder: ['Zancada atrás asistida', 'Zancada atrás', 'Sentadilla búlgara', 'Sentadilla búlgara con pausa'], cue: 'Torso alto, rodilla de atrás baja hacia el suelo.' },
    mancuernas: { name: 'Sentadilla búlgara con mancuernas', load: true, cue: 'Pie trasero en banco, baja vertical.' },
    gimnasio: { name: 'Sentadilla búlgara con mancuernas', load: true, cue: 'Pie trasero en banco, baja vertical.' },
    sub: { rodilla: { corporal: 'Step-up bajo', mancuernas: 'Step-up bajo con mancuernas', gimnasio: 'Step-up bajo con mancuernas' } },
  },
  empujeV: {
    corporal: { ladder: ['Flexiones pica en mesa', 'Flexiones pica', 'Flexiones pica pies elevados', 'Pino contra la pared (aguante)'], cue: 'Cadera alta, cabeza entre los brazos.', upper: true },
    mancuernas: { name: 'Press militar con mancuernas sentado', load: true, upper: true, cue: 'Abdomen firme, empuja sin arquear la espalda.' },
    gimnasio: { name: 'Press militar con mancuernas', load: true, upper: true, cue: 'Abdomen firme, empuja sin arquear la espalda.' },
    sub: { hombro: { corporal: 'Flexiones inclinadas (manos en mesa)', mancuernas: 'Press landmine con mancuerna', gimnasio: 'Press landmine' } },
  },
  puente: {
    corporal: { ladder: ['Puente de glúteo con pausa', 'Puente a una pierna con pausa', 'Hip thrust a una pierna en sofá', 'Hip thrust a una pierna con pausa'], cue: 'Mentón al pecho, empuja el suelo con el talón.' },
    mancuernas: { name: 'Hip thrust con mancuerna', load: true, cue: 'Espalda alta en banco, mancuerna en la cadera.' },
    gimnasio: { name: 'Hip thrust con barra', load: true, cue: 'Espalda alta en banco, barra con almohadilla.' },
  },
  tironV: {
    corporal: { ladder: ['Y-T-W bocabajo', 'Remo con toalla a una mano', 'Remo invertido agarre ancho', 'Dominada negativa (si tienes barra)'], cue: 'Hombros lejos de las orejas.', upper: true },
    mancuernas: { name: 'Remo inclinado con mancuernas', load: true, upper: true, cue: 'Torso a 45°, codos atrás.' },
    gimnasio: { name: 'Jalón al pecho', load: true, upper: true, cue: 'Pecho arriba, barra a la clavícula.' },
  },
  coreLat: {
    corporal: { ladder: ['Plancha lateral de rodillas', 'Plancha lateral', 'Plancha lateral con elevación de pierna'], mode: 'time', cue: 'Cadera alta, cuerpo en línea.' },
    mancuernas: { name: 'Paseo del granjero a una mano', load: true, mode: 'time', cue: 'Camina erguido sin inclinarte.' },
    gimnasio: { name: 'Pallof press', load: true, cue: 'Resiste el giro, brazos al frente.' },
  },
};

/* ---------- Pliometría por niveles (NSCA; Tabla 5) ---------- */
// c = contactos por repetición (2 si es por pierna/lado)
const PLIO = {
  1: {
    name: 'Iniciación', rest: 75, contacts: [60, 80],
    ex: [
      { n: 'Pogos (saltos de tobillo)', s: 2, r: 10, c: 1, cue: 'Rodillas casi rectas, rebota rápido sobre la punta del pie.' },
      { n: 'Saltos adelante-atrás sobre línea', s: 2, r: 10, c: 1, cue: 'Contactos cortos y silenciosos.' },
      { n: 'Saltitos laterales sobre línea', s: 2, r: 10, c: 1, cue: 'Pies juntos, ritmo constante.' },
      { n: 'Salto vertical con aterrizaje estable', s: 2, r: 5, c: 1, cue: 'Aterriza suave, rodillas alineadas con los pies, aguanta 2 s.' },
      { n: 'A-skip', s: 2, r: 8, c: 1, cue: 'Rodilla arriba, pie bajo la cadera.' },
    ],
  },
  2: {
    name: 'Intermedio', rest: 90, contacts: [80, 100],
    ex: [
      { n: 'Salto desde sentadilla (squat jump)', s: 2, r: 5, c: 1, cue: 'Pausa 2 s abajo y sal explosivo.' },
      { n: 'Salto con contramovimiento (CMJ)', s: 2, r: 6, c: 1, cue: 'Baja rápido y salta al máximo.' },
      { n: 'Salto de longitud', s: 3, r: 4, c: 1, cue: 'Brazos atrás-adelante, aterriza y estabiliza.' },
      { n: 'Box jump (bajar caminando)', s: 2, r: 5, c: 1, cue: 'Cajón 30–60 cm. Baja caminando, no saltando.' },
      { n: 'Hops a una pierna en el sitio', s: 2, r: 6, c: 2, cue: '6 por pierna. Rodilla alineada.' },
      { n: 'Skater bounds', s: 2, r: 6, c: 2, cue: '6 por lado. Aterriza y frena en una pierna.' },
    ],
  },
  3: {
    name: 'Avanzado', rest: 150, contacts: [100, 120],
    ex: [
      { n: 'Drop jump desde 30 cm', s: 3, r: 5, c: 1, cue: 'Déjate caer y rebota lo más rápido posible. Menos de 0,25 s en el suelo.' },
      { n: 'Depth jump + sprint 5 m', s: 3, r: 4, c: 1, cue: 'Cae, rebota y sal a sprint.' },
      { n: 'CMJ repetidos', s: 3, r: 6, c: 1, cue: 'Sin pausa entre saltos.' },
      { n: 'Bounds alternos', s: 3, r: 8, c: 1, cue: 'Zancadas largas y potentes, braceo activo.' },
      { n: 'Hops a una pierna consecutivos', s: 2, r: 6, c: 2, cue: '6 por pierna, hacia adelante.' },
    ],
  },
};
const PLIO_NOJUMP = {
  name: 'Potencia sin saltos', rest: 90,
  ex: [
    { n: 'Step-up rápido al cajón', s: 3, r: 6, c: 0, cue: '6 por pierna. Sube explosivo, baja controlado.' },
    { n: 'Swing con mancuerna', s: 3, r: 10, c: 0, cue: 'Bisagra de cadera, la mancuerna flota a la altura del pecho.', eq: 'mancuernas' },
    { n: 'Pase de pecho con balón contra la pared', s: 3, r: 8, c: 0, cue: 'Lanza tan fuerte como puedas.' },
  ],
};
// Requisitos de acceso (Tabla 5)
const PLIO_GATE = {
  2: ['Me sostengo 30 s en una pierna (cada lado) sin perder el equilibrio', 'Hago 5 sentadillas rápidas con buena técnica en 5 s', 'Aterrizo suave, con las rodillas alineadas con los pies y sin dolor'],
  3: ['Mi sentadilla llega a 1,5× mi peso corporal (o prensa 2×)', 'Llevo 6–8 semanas haciendo pliometría sin dolor'],
};

/* ---------- Prevención (Tabla 8) ---------- */
const FIFA11 = [
  { p: 1, n: 'Carrera recta ida y vuelta', d: '2 vueltas' },
  { p: 1, n: 'Carrera con cadera hacia afuera', d: '2 vueltas' },
  { p: 1, n: 'Carrera con cadera hacia adentro', d: '2 vueltas' },
  { p: 1, n: 'Círculos alrededor del compañero (o cono)', d: '2 vueltas' },
  { p: 1, n: 'Saltos con contacto de hombros', d: '2 vueltas' },
  { p: 1, n: 'Carrera rápida adelante y atrás', d: '2 vueltas' },
  { p: 2, n: 'Plancha', d: '3 × 20–30 s' },
  { p: 2, n: 'Plancha lateral', d: '3 × 20–30 s por lado' },
  { p: 2, n: 'Isquiotibiales (nórdico)', d: '1 × 3–5' },
  { p: 2, n: 'Equilibrio a una pierna', d: '2 × 30 s por pierna' },
  { p: 2, n: 'Sentadillas', d: '2 × 30 s' },
  { p: 2, n: 'Saltos (verticales y laterales)', d: '2 × 30 s' },
  { p: 3, n: 'Carrera a través del campo', d: '2 vueltas' },
  { p: 3, n: 'Carrera con saltos largos', d: '2 vueltas' },
  { p: 3, n: 'Cambios de dirección', d: '2 vueltas' },
];
// Nórdico: introducción por semanas, luego mantenimiento
function nordicDose(weekN) {
  if (weekN <= 1) return { s: 2, r: 5 };
  if (weekN === 2) return { s: 2, r: 6 };
  if (weekN <= 4) return { s: 3, r: 6 };
  return { s: 2, r: 5 }; // mantenimiento 8–30 rep/semana
}
const COPENHAGEN = [
  { n: 'Copenhague palanca corta (rodilla apoyada)', s: 3, r: 6 },
  { n: 'Copenhague palanca larga (pie apoyado)', s: 3, r: 6 },
  { n: 'Copenhague dinámico', s: 3, r: 8 },
];

/* ---------- Pruebas y rangos (Tabla 6 y 7) ---------- */
// norm: cortes para D, C, B, A, S (varones adultos, provisionales). better: 'up' | 'down'
const TESTS = {
  cmj: { name: 'Salto vertical (CMJ)', unit: 'cm', stat: 'exp', better: 'up', norm: [28, 34, 38, 41, 45],
    how: 'Manos en la cadera. Baja rápido y salta. 3 intentos, se guarda el mejor. Mídelo con la cámara.' },
  pushups: { name: 'Flexiones máximas', unit: 'rep', stat: 'fue', better: 'up', norm: [11, 17, 22, 29, 36],
    how: 'Cuerpo recto, pecho a un puño del suelo. Sin pausas, hasta que se rompa la técnica.' },
  yoyo: { name: 'Yo-Yo IR1', unit: 'm', stat: 'res', better: 'up', norm: [720, 1040, 1481, 2000, 2300], foot: true,
    how: 'Ida y vuelta de 20 m al ritmo del audio oficial, con 10 s de recuperación. Anota la distancia total.' },
  sprint20: { name: 'Sprint 20 m', unit: 's', stat: 'agi', better: 'down',
    how: 'Salida desde parado a 0,5 m de la línea. Graba en cámara lenta desde el lado de la meta.' },
  broad: { name: 'Salto de longitud', unit: 'cm', stat: 'exp', better: 'up',
    how: 'Con balanceo de brazos. Mide hasta el talón más atrasado. Mejor de 3.' },
  plank: { name: 'Plancha máxima', unit: 's', stat: 'fue', better: 'up',
    how: 'Antebrazos en el suelo, cuerpo recto. Se detiene cuando cae la cadera.' },
  cooper: { name: 'Test de Cooper (12 min)', unit: 'm', stat: 'res', better: 'up', nofoot: true,
    how: 'Corre la mayor distancia posible en 12 minutos. Mídela con el GPS del celular.' },
};
// H: rango por mejora personal (pruebas sin norma o usuarios sin cortes absolutos)
const IMPROVE_STEPS = [0, 5, 10, 15, 22, 30];

/* ---------- Cuestionario de salud (PAR-Q+, preguntas generales) ---------- */
const PARQ = [
  '¿Un médico te ha dicho que tienes una condición del corazón o presión alta?',
  '¿Sientes dolor en el pecho en reposo, en tus actividades diarias o al hacer ejercicio?',
  '¿Pierdes el equilibrio por mareos o te has desmayado en los últimos 12 meses?',
  '¿Te han diagnosticado otra enfermedad crónica?',
  '¿Tomas medicamentos recetados para una enfermedad crónica?',
  '¿Tienes ahora (o en el último año) un problema de huesos, articulaciones o músculos que pueda empeorar con más actividad?',
  '¿Un médico te ha dicho que solo hagas actividad física con supervisión médica?',
];
