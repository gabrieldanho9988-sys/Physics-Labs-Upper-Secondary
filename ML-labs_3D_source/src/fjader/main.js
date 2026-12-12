// Entry of the 3D summary of ML-labb 3: fills in every number and starts the 3D figures.
import { initLang, onLang, fmt, T, inLangOf } from '../engine/i18n.js';
import { boot3D } from '../engine/main.js';
import { readData, TERMS } from './data.js';
import { makeScenes } from './scenes.js';
import { mountMachine } from '../machines/explorer.js';
import { scannerMachine } from '../machines/scanner.js';
import { watchMachine } from '../machines/watch.js';

const R = readData();
const A = R.A, B = R.B, C = R.C, D = C.discovery;
if (R.any) document.documentElement.classList.add('has-personal');

const V = {
  whichPersonal: () => [R.personal.A && T('del A', 'part A'), R.personal.B && T('del B', 'part B'), R.personal.C && T('del C', 'part C')].filter(Boolean).join(', '),
  gv: () => fmt(A.g_v, 2),
  gs: () => fmt(A.g_s, 2),
  gdiff: () => `${fmt((Math.abs(A.g_v - 9.82) / 9.82) * 100, 1)} %`,
  gwide: () => fmt(A.g_wide, 1),
  k: () => fmt(B.k, 1),
  ntrain: () => String(B.train.length),
  testfel: () => fmt(B.testfel, 1),
  nbad: () => String(A.nbad),
  nsel: () => String(A.n),
  interval: () => `${fmt(A.ts, 2)}–${fmt(A.te, 2)} s`,
  testm: () => B.testIdx.map((i) => `${fmt(B.m[i], 0)} g`).join(T(' och ', ' and ')) || '–',
  Lg: () => fmt(B.L_gissning, 3),
  Lmin: () => fmt(B.L, 6),
  dl2kg: () => fmt((2 * B.g) / B.k, 2),
  medel: () => fmt(C.medel, 3),
  l200: () => { const i = B.m.findIndex((m) => Math.abs(m - 200) < 1e-9); return i >= 0 ? fmt(B.l[i], 3) : '–'; },
  T: () => fmt(C.T, 2),
  accFlight: () => fmt(A.accFlight, 2),
  equation: () => {
    if (!D || !D.ok) return T('Datan var för brusig för att hitta en säker ekvation.', 'The data was too noisy to find a reliable equation.');
    const term = (j, c) => (j === 0 ? '' : `${c < 0 ? '−' : '+'} ${fmt(Math.abs(c), j === 1 ? 1 : 2)} · <var>${TERMS[j].replace('·', '</var>·<var>')}</var>`);
    const parts = D.chosen.filter((j) => j !== 0).map((j) => term(j, D.coef[j]));
    const first = parts.length ? parts[0].replace(/^\+ /, '').replace(/^− /, '−') : '';
    return `<var>a</var> = ${[first, ...parts.slice(1)].join(' ')}${D.chosen.includes(0) ? T(' <span class="small muted">(+ en liten förskjutning av mittläget)</span>', ' <span class="small muted">(+ a small shift of the centre)</span>') : ''}`;
  },
  hiddenText: () => {
    if (!D || !D.ok) return T('Med tydligare data kan datorn räkna ut massan som svänger.', 'With clearer data the computer can work out the mass that oscillates.');
    return T(
      `Termen −${fmt(D.w0sq, 1)} · <var>x</var> är Newtons andra lag för en fjäder: <var>a</var> = −(<var>k</var>/<var>m</var>) · <var>x</var>. Termen med <var>v</var> är dämpningen (luftmotstånd och friktion). Ekvationen ger svängningstiden ${fmt(D.T0, 2)} s. Med ert <var>k</var> = ${fmt(B.k, 1)} N/m från del B blir den svängande massan <var>m</var> = <var>k</var> / ${fmt(D.w0sq, 1)} = <b>${fmt(D.mass * 1000, 0)} g</b>. Ni hängde på 200 g, så ungefär <b>${fmt(D.hidden * 1000, 0)} g</b> till svänger med: troligen viktkroken och en del av fjädern själv. Ingen vägde dem, men datorn hittade dem i datan.`,
      `The term −${fmt(D.w0sq, 1)} · <var>x</var> is Newton's second law for a spring: <var>a</var> = −(<var>k</var>/<var>m</var>) · <var>x</var>. The term with <var>v</var> is the damping (air resistance and friction). The equation gives the period ${fmt(D.T0, 2)} s. With your <var>k</var> = ${fmt(B.k, 1)} N/m from part B, the oscillating mass is <var>m</var> = <var>k</var> / ${fmt(D.w0sq, 1)} = <b>${fmt(D.mass * 1000, 0)} g</b>. You hung 200 g, so about <b>${fmt(D.hidden * 1000, 0)} g</b> more is moving: probably the mass hanger and part of the spring itself. Nobody weighed them, but the computer found them in the data.`);
  },
};

function render() {
  // values inside the English-only sections are written in English (decimal point)
  for (const el of document.querySelectorAll('[data-v]')) { const f = V[el.dataset.v]; if (f) el.innerHTML = inLangOf(el, f); }
}
onLang(render);
initLang();
boot3D(makeScenes(R));
// the interactive 3D machines in the healthcare section
const scanEl = document.querySelector('[data-machine="scanner"]');
if (scanEl) mountMachine(scanEl, scannerMachine({ k: B.k }));
const watchEl = document.querySelector('[data-machine="watch"]');
if (watchEl) mountMachine(watchEl, watchMachine({ accHand: A.accHand, accFlight: A.accFlight, accPeak: A.accPeak, k: B.k, g: A.g_v }));

// a new link with other data (#...) in the same tab: start again with that data
window.addEventListener('hashchange', () => location.reload());
