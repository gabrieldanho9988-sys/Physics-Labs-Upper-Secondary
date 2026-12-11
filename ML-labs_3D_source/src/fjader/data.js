// The data of ML-labb 3 and every result, calculated with the same formulas as in the notebook.
// Default: the notebook's example data (lab3.json, exported when the notebook was run).
// A link from the notebook can carry a group's own data after #: At, As, Av, ts, te (part A), m, l, test, g (part B), Ct, Cs, Cv (part C).
import RES from '../../data/lab3.json';
import { sum, mean, polyfit, solve } from '../engine/kit.js';

const nums = (s) => (s || '').split(',').map((x) => Number(x.trim())).filter((x) => isFinite(x));

export function readData() {
  const D = {
    A: { t: RES.A.t, s: RES.A.s, v: RES.A.v, ts: RES.A.t_start, te: RES.A.t_slut },
    B: { m: RES.B.massa, l: RES.B.lage, test: RES.B.test, g: RES.B.g },
    C: { t: RES.C.t, s: RES.C.s, v: RES.C.v },
    personal: { A: false, B: false, C: false },
  };
  try {
    const h = new URLSearchParams(location.hash.slice(1));
    const At = nums(h.get('At')), As = nums(h.get('As')), Av = nums(h.get('Av'));
    const ts = Number(h.get('ts')), te = Number(h.get('te'));
    if (At.length > 10 && At.length === As.length && As.length === Av.length && te > ts) {
      const n = At.filter((t) => t >= ts && t <= te).length;
      if (n >= 5) { D.A = { t: At, s: As, v: Av, ts, te }; D.personal.A = true; }
    }
    const m = nums(h.get('m')), l = nums(h.get('l'));
    if (m.length >= 4 && m.length === l.length && m[0] === 0) {
      let ll = l; if (ll.every((x) => x > 5)) ll = ll.map((x) => x / 100);
      const g = Number(h.get('g')) || 9.82;
      D.B = { m, l: ll, test: nums(h.get('test')), g };
      D.personal.B = true;
    }
    const Ct = nums(h.get('Ct')), Cs = nums(h.get('Cs')), Cv = nums(h.get('Cv'));
    if (Ct.length > 30 && Ct.length === Cs.length && Cs.length === Cv.length) { D.C = { t: Ct, s: Cs, v: Cv }; D.personal.C = true; }
  } catch (e) { /* keep the example data */ }
  const R = { A: partA(D.A), B: partB(D.B), C: partC(D.C), personal: D.personal };
  R.any = D.personal.A || D.personal.B || D.personal.C;
  R.C.discovery = discover(R.C, R.B.k);
  return R;
}

const pct = (arr, p) => { const a = arr.slice().sort((x, y) => x - y); const i = (a.length - 1) * p; const lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
export function robust(y, marginal = 0.25) {
  const lo = pct(y, 0.02), hi = pct(y, 0.98); const d = hi - lo || 0.1;
  return [lo - marginal * d, hi + marginal * d];
}
function medfilt5(y) {
  return y.map((_, i) => { const w = []; for (let k = -2; k <= 2; k++) w.push(y[Math.min(y.length - 1, Math.max(0, i + k))]); return w.sort((a, b) => a - b)[2]; });
}

function partA({ t, s, v, ts, te }) {
  const R = { t, s, v, ts, te };
  R.sel = t.map((x) => x >= ts && x <= te);
  const tu = t.filter((_, i) => R.sel[i]), su = s.filter((_, i) => R.sel[i]), vu = v.filter((_, i) => R.sel[i]);
  R.n = tu.length;
  [R.a, R.v0] = polyfit(tu, vu, 1);
  [R.c2, R.c1, R.c0] = polyfit(tu, su, 2);
  R.g_v = Math.abs(R.a); R.g_s = Math.abs(2 * R.c2);
  // part A, question A8: the same fit with 0.15 s more at each end, when the ball is still in the hands
  const wide = t.map((x, i) => x >= ts - 0.15 && x <= te + 0.15 && s[i] >= robust(s)[0] && s[i] <= robust(s)[1]);
  const [aw] = polyfit(t.filter((_, i) => wide[i]), v.filter((_, i) => wide[i]), 1);
  R.g_wide = Math.abs(aw);
  // third estimate: energy, v^2 = v_top^2 - 2 g (s - s_top): the shadow "position against velocity" is a parabola
  const [slope] = polyfit(su, vu.map((x) => x * x), 1);
  R.g_e = Math.abs(slope / 2);
  R.sRange = robust(s); R.vRange = robust(v);
  R.bad = t.map((_, i) => s[i] < R.sRange[0] || s[i] > R.sRange[1] || v[i] < R.vRange[0] || v[i] > R.vRange[1]);
  R.nbad = R.bad.filter(Boolean).length;
  // what an accelerometer inside the ball would show (in g): a + g, from the second derivative of the position
  const dt = (t[t.length - 1] - t[0]) / (t.length - 1);
  const sm = medfilt5(s);
  const c = [5, 0, -3, -4, -3, 0, 5];
  R.acc = t.map((_, i) => {
    let a = 0; for (let k = -3; k <= 3; k++) a += c[k + 3] * sm[Math.min(t.length - 1, Math.max(0, i + k))];
    return (a / (42 * dt * dt) + 9.82) / 9.82;
  });
  R.accFlight = mean(R.acc.filter((_, i) => R.sel[i]));
  R.accHand = mean(R.acc.filter((_, i) => t[i] < Math.max(t[0] + 0.3, ts - 0.35)));
  R.accPeak = Math.max(...R.acc);
  return R;
}

function partB({ m, l, test, g }) {
  const R = { m, l, test, g };
  R.F = m.map((x) => (x / 1000) * g);
  R.dl = l.map((x) => l[0] - x);
  if (mean(R.dl.slice(1)) < 0) R.dl = R.dl.map((x) => -x);
  R.isTest = m.map((x) => test.some((q) => Math.abs(q - x) < 1e-9));
  R.isTrain = m.map((x, i) => !R.isTest[i] && x > 0);
  const tr = m.map((_, i) => i).filter((i) => R.isTrain[i]), te = m.map((_, i) => i).filter((i) => R.isTest[i]);
  R.train = tr; R.testIdx = te;
  R.loss = (k) => mean(tr.map((i) => (k * R.dl[i] - R.F[i]) ** 2));
  R.k = sum(tr.map((i) => R.F[i] * R.dl[i])) / sum(tr.map((i) => R.dl[i] * R.dl[i]));
  R.L = R.loss(R.k);
  R.k_gissning = 20; R.L_gissning = R.loss(20);
  R.pred = te.map((i) => R.F[i] / R.k);
  R.testfel = te.length ? mean(te.map((i, j) => Math.abs(R.pred[j] - R.dl[i]))) * 1000 : NaN;
  return R;
}

function partC({ t, s, v }) {
  const R = { t, s, v };
  const i0 = v.findIndex((x) => Math.abs(x) > 0.08);
  R.t_fran = i0 >= 0 ? t[Math.max(i0 - 2, 0)] : t[0];
  const idx = t.map((_, i) => i).filter((i) => t[i] >= R.t_fran);
  R.medel = mean(idx.map((i) => s[i]));
  const vs = idx.map((i, j) => { const w = []; for (let k = -1; k <= 1; k++) { const q = idx[j + k]; if (q !== undefined) w.push(v[q]); } return mean(w); });
  R.t_noll = [];
  for (let j = 0; j < vs.length - 1; j++) if ((vs[j] < 0) !== (vs[j + 1] < 0) && Math.abs(vs[j] - vs[j + 1]) > 1e-12) R.t_noll.push((t[idx[j]] + t[idx[j + 1]]) / 2);
  R.T = R.t_noll.length > 2 ? (2 * (R.t_noll[R.t_noll.length - 1] - R.t_noll[0])) / (R.t_noll.length - 1) : NaN;
  return R;
}

// Equation discovery (in the spirit of SINDy, Brunton et al. 2016), weak form so that no derivative of noisy data is needed:
// the acceleration is a combination of candidate terms 1, x, v, x^2, x v, x^3; every combination is tried and the
// simplest one whose error is within 10 % of the best is chosen.
export const TERMS = ['1', 'x', 'v', 'x²', 'x·v', 'x³'];
function discover(C, kB) {
  const t = [], x = [];
  const t0 = C.t_fran + 0.05;
  for (let i = 0; i < C.t.length; i++) if (C.t[i] >= t0) { t.push(C.t[i]); x.push(C.s[i]); }
  if (t.length < 40) return null;
  const xm = mean(x); for (let i = 0; i < x.length; i++) x[i] -= xm;
  const h = 0.3, p = 4;
  const rows = [], ys = [];
  const trap = (f, tt) => { let s = 0; for (let i = 1; i < tt.length; i++) s += 0.5 * (f[i] + f[i - 1]) * (tt[i] - tt[i - 1]); return s; };
  for (let c = 0; c < t.length; c++) {
    const tc = t[c];
    if (tc - h < t[0] || tc + h > t[t.length - 1]) continue;
    const tt = [], xx = [];
    for (let i = 0; i < t.length; i++) if (t[i] >= tc - h && t[i] <= tc + h) { tt.push(t[i]); xx.push(x[i]); }
    const u = tt.map((q) => (q - tc) / h);
    const phi = u.map((q) => (1 - q * q) ** p);
    const dphi = u.map((q) => (p * (1 - q * q) ** (p - 1) * (-2 * q)) / h);
    const ddphi = u.map((q) => (p * (p - 1) * (1 - q * q) ** (p - 2) * 4 * q * q + p * (1 - q * q) ** (p - 1) * -2) / (h * h));
    rows.push([
      trap(phi, tt), trap(phi.map((f, i) => f * xx[i]), tt), -trap(dphi.map((f, i) => f * xx[i]), tt),
      trap(phi.map((f, i) => f * xx[i] ** 2), tt), -trap(dphi.map((f, i) => (f * xx[i] ** 2) / 2), tt), trap(phi.map((f, i) => f * xx[i] ** 3), tt),
    ]);
    ys.push(trap(ddphi.map((f, i) => f * xx[i]), tt));
  }
  const fit = (cols) => {
    const A = cols.map((a) => cols.map((b) => sum(rows.map((r) => r[a] * r[b]))));
    const b = cols.map((a) => sum(rows.map((r, i) => r[a] * ys[i])));
    const c = solve(A, b);
    const rss = sum(rows.map((r, i) => (ys[i] - cols.reduce((s, col, j) => s + c[j] * r[col], 0)) ** 2));
    return { cols, c, rss };
  };
  const ym = mean(ys), tss = sum(ys.map((y) => (y - ym) ** 2));
  const best = [];
  for (let mask = 1; mask < 64; mask++) {
    const cols = [0, 1, 2, 3, 4, 5].filter((j) => mask & (1 << j));
    const f = fit(cols);
    if (!isFinite(f.rss)) continue;
    const r = cols.length;
    if (!best[r] || f.rss < best[r].rss) best[r] = f;
  }
  const minRss = Math.min(...best.filter(Boolean).map((f) => f.rss));
  const chosen = best.find((f) => f && (f.rss - minRss) / minRss < 0.1);
  const full = best[6];
  const coef = (f, j) => { const q = f.cols.indexOf(j); return q < 0 ? 0 : f.c[q]; };
  const norms = [0, 1, 2, 3, 4, 5].map((j) => Math.sqrt(sum(rows.map((r) => r[j] * r[j]))));
  const D = {
    pareto: best.map((f, r) => (f ? { r, terms: f.cols.map((j) => TERMS[j]), r2: 1 - f.rss / tss } : null)).filter(Boolean),
    chosen: chosen.cols, r2: 1 - chosen.rss / tss,
    coef: [0, 1, 2, 3, 4, 5].map((j) => coef(chosen, j)),
    fullNorm: [0, 1, 2, 3, 4, 5].map((j) => Math.abs(coef(full, j) * norms[j])),
    chosenNorm: [0, 1, 2, 3, 4, 5].map((j) => Math.abs(coef(chosen, j) * norms[j])),
  };
  D.w0sq = -D.coef[1]; D.gamma = -D.coef[2] / 2;
  D.ok = D.w0sq > 0 && D.r2 > 0.95 && chosen.cols.includes(1);
  D.T0 = (2 * Math.PI) / Math.sqrt(D.w0sq);
  D.mass = kB / D.w0sq;
  D.hidden = D.mass - 0.2;
  return D;
}
