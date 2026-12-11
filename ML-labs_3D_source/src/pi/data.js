// The data of ML-labb 1 and every result, calculated with the same formulas as in the notebook.
// Default: the notebook's example values (lab1.json, exported when the notebook was run).
// A link from the notebook can carry a group's own values after #: d=…&C=…&namn=…|…&klass=…
import RES from '../../data/lab1.json';
import { sum, polyfit } from '../engine/kit.js';
import { T } from '../engine/i18n.js';

// English names of the notebook's example objects, used when the page is shown in English.
// A group's own names (from a personal link) are shown as the group wrote them.
const EN_NAMES = {
  '1-krona': '1-krona coin', Tejprulle: 'Tape roll', Konservburk: 'Tin can', Kaffekopp: 'Coffee cup',
  'CD-skiva': 'CD', Tallrik: 'Plate', Hink: 'Bucket', Papperskorg: 'Wastebasket',
};

export function readData() {
  const D = { d: RES.d.slice(), C: RES.C.slice(), namn: RES.namn.slice(), klass: RES.klassens_k.slice(), personal: false };
  D.namnEN = D.namn.map((s) => EN_NAMES[s] || s);
  try {
    const h = new URLSearchParams(location.hash.slice(1));
    const nums = (s) => (s || '').split(',').map((x) => Number(x.trim())).filter((x) => x !== '' && isFinite(x));
    if (h.get('d') && h.get('C')) {
      const d = nums(h.get('d')), C = nums(h.get('C'));
      if (d.length === C.length && d.length >= 2 && d.every((x) => x > 0) && C.every((x) => x > 0)) {
        D.d = d; D.C = C; D.personal = true;
        const nm = (h.get('namn') || '').split('|').map((s) => s.trim()).filter(Boolean);
        D.namn = d.map((_, i) => nm[i] || `Föremål ${i + 1}`);
        D.namnEN = d.map((_, i) => nm[i] || `Object ${i + 1}`);
      }
    }
    if (h.get('klass')) {
      const k = nums(h.get('klass'));
      if (k.length >= 2) { D.klass = k; D.personal = true; }
    }
  } catch (e) { /* keep the example data */ }
  return compute(D);
}

export function compute(D) {
  const { d, C } = D;
  const n = d.length;
  const R = { ...D, n };
  // the name of object i in the current language
  R.name = (i) => T(D.namn[i], (D.namnEN || D.namn)[i]);
  const Sdd = sum(d.map((x) => x * x)), SdC = sum(d.map((x, i) => x * C[i]));
  R.L = (k, m = 0) => sum(d.map((x, i) => (C[i] - k * x - m) ** 2));
  // Del 3: the guess
  R.mitt_k = 3.0; R.felsumma = R.L(3.0);
  // Del 4: 1301 values of k between 2.5 and 3.8
  let best = Infinity, kb = 0;
  for (let i = 0; i <= 1300; i++) { const k = 2.5 + (1.3 * i) / 1300; const L = R.L(k); if (L < best) { best = L; kb = k; } }
  R.k_bast = kb; R.L_bast = best;
  // Del 5: the exact formula
  R.k = SdC / Sdd; R.L_min = R.L(R.k);
  // Del 6: accuracy
  R.avvikelse = R.k - Math.PI; R.procent = (100 * R.avvikelse) / Math.PI;
  // Del 7: residuals and uncertainty
  R.residual = d.map((x, i) => C[i] - R.k * x);
  R.s = Math.sqrt(sum(R.residual.map((r) => r * r)) / (n - 1));
  R.sk = R.s / Math.sqrt(Sdd);
  R.places = R.sk > 0 ? Math.max(0, -Math.floor(Math.log10(R.sk))) : 4;
  R.inside = Math.abs(R.avvikelse) < R.sk;
  // Del 8: the class
  const kl = D.klass;
  R.medel = sum(kl) / kl.length;
  R.spridning = Math.sqrt(sum(kl.map((x) => (x - R.medel) ** 2)) / (kl.length - 1));
  R.medelfel = R.medel - Math.PI;
  // each object's own ratio and its weight in the least squares answer: k = sum (d^2/sum d^2) (C/d)
  R.ratio = d.map((x, i) => C[i] / x);
  R.weight = d.map((x) => (x * x) / Sdd);
  R.meanRatio = sum(R.ratio) / n;
  const order = d.map((_, i) => i).sort((a, b) => d[b] - d[a]);
  R.largest = order[0];
  R.top3share = sum(order.slice(0, 3).map((i) => R.weight[i]));
  const keep = d.map((_, i) => i).filter((i) => i !== R.largest);
  R.k_utan = sum(keep.map((i) => d[i] * C[i])) / sum(keep.map((i) => d[i] * d[i]));
  // the 3D extra: two parameters, C = k d + m
  const [k2, m2] = polyfit(d, C, 1);
  R.k2 = k2; R.m2 = m2;
  const rss2 = R.L(k2, m2);
  const dm = sum(d) / n, Sxx = sum(d.map((x) => (x - dm) ** 2));
  R.se_m = n > 2 ? Math.sqrt((rss2 / (n - 2)) * (1 / n + (dm * dm) / Sxx)) : NaN;
  // gradient descent path, exactly as in the notebook's 3D cell
  R.kGrid = [k2 - 0.3, k2 + 0.3]; R.mGrid = [m2 - 6, m2 + 6];
  const ks = [R.kGrid[0] + (0.6 * 4) / 60], ms = [R.mGrid[0] + (12 * 56) / 60];
  for (let s = 0; s < 60; s++) {
    const kk = ks[ks.length - 1], mm = ms[ms.length - 1];
    const fel = d.map((x, i) => C[i] - kk * x - mm);
    ks.push(kk + (0.9 * sum(fel.map((f, i) => f * d[i]))) / Sdd);
    ms.push(mm + (0.9 * sum(fel)) / n);
  }
  R.gd = ks.map((k, i) => [k, ms[i]]);
  // the application: odometry error per kilometre if the car used k instead of pi
  R.odoPerKm = (1000 * (R.k - Math.PI)) / Math.PI;
  return R;
}
