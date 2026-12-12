// Entry of the 3D summary of ML-labb 1: fills in every number, builds the table and starts the 3D figures.
import { initLang, onLang, fmt, fmtS, T, withUnc, inLangOf } from '../engine/i18n.js';
import { boot3D } from '../engine/main.js';
import { readData } from './data.js';
import { makeScenes } from './scenes.js';
import { mountMachine } from '../machines/explorer.js';
import { carMachine } from '../machines/car.js';

const R = readData();
if (R.personal) document.documentElement.classList.add('has-personal');

const V = {
  kres: () => { const w = withUnc(R.k, R.sk); return `${w.x} ± ${w.u}`; },
  devp: () => `${fmtS(R.procent, 2)} %`,
  dev: () => fmtS(R.avvikelse, 4),
  s: () => fmt(R.s, 2),
  n: () => String(R.n),
  k4: () => fmt(R.k, 4),
  kdec2: () => fmt(R.k, 2),
  kbast: () => fmt(R.k_bast, 3),
  top3: () => `${fmt(100 * R.top3share, 0)} %`,
  meanRatio: () => fmt(R.meanRatio, 4),
  largest: () => R.name(R.largest),
  kUtan: () => fmt(R.k_utan, 4),
  felsumma: () => fmt(R.felsumma, 2),
  Lmin: () => fmt(R.L_min, 2),
  k2: () => fmt(R.k2, 4),
  m2: () => fmt(R.m2, 2),
  seM: () => fmt(R.se_m, 2),
  interval: () => `${fmt(R.k - R.sk, 4)}–${fmt(R.k + R.sk, 4)}`,
  insideText: () => (R.inside
    ? T('π = 3,1416 ligger inom intervallet, så mätningen är förenlig med det sanna värdet.', 'π = 3.1416 lies inside the interval, so the measurement is consistent with the true value.')
    : T('π ligger utanför intervallet. Leta efter ett systematiskt fel!', 'π lies outside the interval. Look for a systematic error!')),
  insideCard: () => `<div class="v">${R.inside ? '✓' : '✗'} ${R.inside ? T('förenligt med π', 'consistent with π') : T('inte förenligt', 'not consistent')}</div><div class="l">${R.inside ? T('π ligger inom vår osäkerhet (Del 7)', 'π lies within our uncertainty (part 7)') : T('π ligger utanför vår osäkerhet (Del 7)', 'π lies outside our uncertainty (part 7)')}</div>`,
  residuals: () => R.residual.map((r) => fmtS(r, 2)).join('&ensp;'),
  nklass: () => String(R.klass.length),
  medel: () => fmt(R.medel, 4),
  spr: () => fmt(R.spridning, 3),
  odo: () => fmt(Math.abs(R.odoPerKm), 1),
  accText: () => {
    const se = R.spridning / Math.sqrt(R.klass.length);
    const ok = Math.abs(R.medelfel) < 2 * se;
    return ok
      ? T(`Klassens medelvärde ${fmt(R.medel, 4)} ligger bara ${fmt(Math.abs(R.medelfel), 4)} från π, mindre än vad slumpen kan förklara. Hög noggrannhet.`, `The class mean ${fmt(R.medel, 4)} is only ${fmt(Math.abs(R.medelfel), 4)} from π, less than chance can explain. High accuracy.`)
      : T(`Klassens medelvärde ${fmt(R.medel, 4)} ligger ${fmt(Math.abs(R.medelfel), 4)} från π, mer än slumpen förklarar. Finns ett systematiskt fel som alla grupper gjorde?`, `The class mean ${fmt(R.medel, 4)} is ${fmt(Math.abs(R.medelfel), 4)} from π, more than chance explains. Is there a systematic error that every group made?`);
  },
  precText: () => {
    const ratio = R.spridning / R.sk;
    return ratio > 2
      ? T(`Spridningen mellan grupperna är ${fmt(R.spridning, 3)}, <b>${fmt(ratio, 1)} gånger</b> större än osäkerheten inom vår grupp. Grupperna mätte alltså på olika sätt: skillnaderna är inte bara slump.`, `The spread between the groups is ${fmt(R.spridning, 3)}, <b>${fmt(ratio, 1)} times</b> larger than the uncertainty within our group. So the groups measured in different ways: the differences are not just chance.`)
      : T(`Spridningen mellan grupperna är ${fmt(R.spridning, 3)}, ungefär lika stor som osäkerheten inom vår grupp. Skillnaderna kan vara slump.`, `The spread between the groups is ${fmt(R.spridning, 3)}, about the same as the uncertainty within our group. The differences may be chance.`);
  },
};

function table() {
  const t = document.getElementById('datatable');
  if (!t) return;
  const wmax = Math.max(...R.weight);
  const rows = R.d.map((d, i) => `<tr><td>${R.name(i)}</td><td>${fmt(d, 1)}</td><td>${fmt(R.C[i], 1)}</td><td>${fmt(R.ratio[i], 3)}</td><td><span class="bar" style="width:${(54 * R.weight[i]) / wmax}px"></span>${fmt(100 * R.weight[i], 1)} %</td></tr>`).join('');
  t.innerHTML = `<thead><tr><th>${T('Föremål', 'Object')}</th><th><var>d</var> (cm)</th><th><var>C</var> (cm)</th><th><var>C</var>/<var>d</var></th><th>${T('vikt i svaret', 'weight in the answer')}</th></tr></thead><tbody>${rows}</tbody>`;
}

function render() {
  // values inside the English-only sections are written in English (decimal point)
  for (const el of document.querySelectorAll('[data-v]')) { const f = V[el.dataset.v]; if (f) el.innerHTML = inLangOf(el, f); }
  const card = document.querySelector('[data-v="insideCard"]');
  if (card) card.classList.toggle('ok', R.inside);
  table();
}
onLang(render);
initLang();
boot3D(makeScenes(R));
// the interactive 3D car in the application section
const carEl = document.querySelector('[data-machine="car"]');
if (carEl) mountMachine(carEl, carMachine({ k: R.k, sk: R.sk, odoPerKm: R.odoPerKm }));

// a new link with other data (#...) in the same tab: start again with that data
window.addEventListener('hashchange', () => location.reload());
