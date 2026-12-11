// Small toolkit for building the figures: materials, tubes, arrows, axes, surfaces, canvas textures.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export { THREE, RoundedBoxGeometry };
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

export const plastic = (color, rough = 0.5, extra = {}) =>
  cached(`p|${color}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra }));
export const metal = (color = '#C3CBD3', rough = 0.32) =>
  cached(`m|${color}|${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 1 }));
export const glassy = (color, opacity = 0.35, rough = 0.2) =>
  cached(`g|${color}|${opacity}|${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, transparent: true, opacity, depthWrite: false }));
export const flat = (color, opacity = 1) =>
  cached(`f|${color}|${opacity}`, () => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }));
export const lineMat = (color, opacity = 1) =>
  cached(`l|${color}|${opacity}`, () => new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));

export function mesh(geo, mat, cast = true, receive = false) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}
export const toV = (p) => (p.isVector3 ? p.clone() : V3(...p));

// cylinder from a to b
const UP = V3(0, 1, 0);
export function rod(a, b, r, mat, seg = 14, cast = true) {
  a = toV(a); b = toV(b);
  const d = b.clone().sub(a); const L = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, Math.max(L, 1e-6), seg, 1), mat, cast);
  m.position.copy(a).addScaledVector(d, 0.5);
  if (L > 1e-9) m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}
// move/stretch an existing rod (made with rod()) so that it goes from a to b
export function setRod(m, a, b) {
  a = toV(a); b = toV(b);
  const d = b.clone().sub(a); const L = Math.max(d.length(), 1e-6);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(1, L / m.geometry.parameters.height, 1);
  if (d.lengthSq() > 1e-12) m.quaternion.setFromUnitVectors(UP, d.normalize());
}
export function arrow(a, b, r, mat, headLen = null, headR = null) {
  a = toV(a); b = toV(b);
  const g = new THREE.Group();
  const dir = b.clone().sub(a); const L = dir.length(); dir.normalize();
  const hl = headLen ?? Math.min(L * 0.35, r * 7);
  g.add(rod(a, a.clone().addScaledVector(dir, L - hl * 0.9), r, mat));
  const head = mesh(new THREE.ConeGeometry(headR ?? r * 2.6, hl, 20), mat);
  head.position.copy(b).addScaledVector(dir, -hl / 2);
  head.quaternion.setFromUnitVectors(UP, dir);
  g.add(head);
  return g;
}
export function ball(p, r, mat, seg = 24) {
  const m = mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.66)), mat);
  m.position.copy(toV(p));
  return m;
}
// a smooth tube along points (Catmull-Rom) or a polyline with straight pieces
export function tube(points, r, mat, { smooth = true, segs = null, radial = 10, closed = false } = {}) {
  const pts = points.map(toV);
  const curve = smooth ? new THREE.CatmullRomCurve3(pts, closed, 'centripetal') : polyCurve(pts);
  const n = segs ?? Math.max(16, Math.round(pts.length * 3));
  const m = mesh(new THREE.TubeGeometry(curve, n, r, radial, closed), mat);
  m.userData.curve = curve;
  return m;
}
export function polyCurve(pts) {
  const path = new THREE.CurvePath();
  for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i - 1].clone(), pts[i].clone()));
  return path;
}
// thin 1 px lines (for grids)
export function lines(segments, color, opacity = 1) {
  const pos = [];
  for (const [a, b] of segments) { const A = toV(a), B = toV(b); pos.push(A.x, A.y, A.z, B.x, B.y, B.z); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const l = new THREE.LineSegments(g, lineMat(color, opacity));
  l.userData.noFit = true;
  return l;
}
export function rbox(w, h, d, mat, r = 0.04, seg = 3) { return mesh(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2)), mat); }

// surface y = f(x, z) on a grid, with vertex colours from colorAt(x, y, z)
export function surface(f, [x0, x1], [z0, z1], nx, nz, colorAt, mat = null) {
  const g = new THREE.BufferGeometry();
  const pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz;
      const y = f(x, z);
      pos.push(x, y, z);
      colorAt(c, x, y, z); col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  g.setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = mesh(g, mat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, side: THREE.DoubleSide }), true, true);
  m.userData.grid = { nx, nz, x0, x1, z0, z1 };
  return m;
}
// colour ramp through a list of stops [[t, '#hex'], ...]
export function ramp(stops) {
  const cs = stops.map(([t, h]) => [t, new THREE.Color(h)]);
  return (out, t) => {
    t = Math.min(1, Math.max(0, t));
    for (let i = 1; i < cs.length; i++) {
      if (t <= cs[i][0]) {
        const [ta, ca] = cs[i - 1], [tb, cb] = cs[i];
        return out.copy(ca).lerp(cb, (t - ta) / (tb - ta || 1));
      }
    }
    return out.copy(cs[cs.length - 1][1]);
  };
}

export function canvasTex(w, h, draw, { srgb = true, aniso = 4 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.userData.canvas = c; t.userData.ctx = ctx;
  return t;
}
export const FONT = '"Fira Sans", system-ui, sans-serif';

// 3D graph axes: origin o, three axis ends; ticks [{at: Vector3, text}] get labels; returns the group
export function axis(ctx, from, to, { r = 0.012, color = '#334155', ticks = [], title = null, titleAt = null, titleCls = 'axis', tickLen = 0.06, tickDir = V3(0, -1, 0), arrowHead = true } = {}) {
  const g = new THREE.Group();
  const mat = plastic(color, 0.5);
  if (arrowHead) g.add(arrow(from, to, r, mat, r * 9, r * 3.2)); else g.add(rod(from, to, r, mat));
  for (const t of ticks) {
    const p = toV(t.at);
    g.add(rod(p, p.clone().addScaledVector(tickDir, tickLen), r * 0.7, mat, 8, false));
    if (t.text !== undefined && t.text !== null) ctx.label(t.text, p.clone().addScaledVector(tickDir, tickLen * 2.6 + (t.pad || 0)), { cls: 'tick', align: t.align || 'center' });
  }
  if (title) ctx.label(title, toV(titleAt || to), { cls: titleCls, align: 'center' });
  ctx.root.add(g);
  return g;
}

// nice tick values between a and b
export function niceTicks(a, b, n = 5) {
  const span = b - a; const raw = span / n;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => span / s <= n) || p * 10;
  const out = [];
  for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + 1e-9; v += step) out.push(Number(v.toFixed(10)));
  return { ticks: out, step };
}

// least squares helpers
export const sum = (a) => a.reduce((s, x) => s + x, 0);
export const mean = (a) => sum(a) / a.length;
export function polyfit(x, y, deg) {
  // normal equations with centring for stability; returns coefficients highest power first (like numpy)
  const n = deg + 1;
  const xm = mean(x);
  const A = Array.from({ length: n }, () => new Array(n).fill(0));
  const b = new Array(n).fill(0);
  for (let i = 0; i < x.length; i++) {
    const u = x[i] - xm;
    const pw = []; for (let k = 0; k < 2 * n; k++) pw.push(Math.pow(u, k));
    for (let r = 0; r < n; r++) { b[r] += pw[r] * y[i]; for (let c = 0; c < n; c++) A[r][c] += pw[r + c]; }
  }
  const cu = solve(A, b); // coefficients in powers of u (ascending)
  // expand back to powers of x: sum cu[k] (x - xm)^k
  const cx = new Array(n).fill(0);
  for (let k = 0; k < n; k++) {
    for (let j = 0; j <= k; j++) cx[j] += cu[k] * binom(k, j) * Math.pow(-xm, k - j);
  }
  return cx.reverse();
}
function binom(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; }
export function solve(A, b) {
  const n = b.length; const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}
export const polyval = (p, x) => p.reduce((s, c) => s * x + c, 0);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (t) => t * t * (3 - 2 * t);
export const lerp = (a, b, t) => a + (b - a) * t;
