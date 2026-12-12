// Shared helpers for the isometric cutaway figures (drawn with the Anatomy kit, vendor/anatomy).
import * as k from '../../vendor/anatomy/iso-kit.mjs';

// The kit's styles plus a few rules that fit the plate into the page's sheets.
const PAGE_CSS = `
.isofig { margin: 18px 0 6px; }
.isofig .iso-figure { margin: 0; }
.isofig .iso-plate { padding: 44px 16px 42px; border-radius: 12px; box-shadow: 0 0 0 1px #d9dde3; }
.isofig .iso-plate-corners { inset: 16px 18px; }
.isofig .iso-plate-corner { font-size: 10.5px; }
.isofig .iso-stage { outline: none; touch-action: pan-y; cursor: ew-resize; }
.isofig .iso-stage:focus-visible { box-shadow: 0 0 0 2px #7c5cd6; border-radius: 8px; }
.isofig .iso-legend { font-size: 13.5px; color: #5a6472; margin: 10px 4px 0; }
.isofig .iso-caption { display: block; margin-top: 6px; }
.isofig .wave .iso-line, .isofig .wave path { stroke-width: 1.4px; }
.isofig .tissue-cut { fill: #f4e7e3; stroke: none; }
.isofig .iso-face-text { font-family: 'Fira Sans', var(--anatomy-mono); font-weight: 600; }
@media (max-width: 560px) {
  .isofig .iso-plate { padding: 40px 6px 62px; }
  .isofig .iso-plate-corner[data-corner="readout"] { white-space: normal; max-width: 86%; text-align: right; line-height: 1.35; }
  .isofig .iso-plate-corner[data-corner="hint"] { bottom: 30px; }
  .isofig .iso-svg { width: 112%; margin: 0 -6%; }
  .isofig .iso-plate { overflow: hidden; }
}`;

export function ensureCss() {
  if (document.getElementById('anatomy-css')) return;
  const style = document.createElement('style');
  style.id = 'anatomy-css';
  style.textContent = k.ISO_CSS + PAGE_CSS;
  document.head.appendChild(style);
}

// Back-to-front order of floor points.
export const byDepth = (P, points) => [...points].sort((a, b) => k.depthOf([a[0], a[1], a[2] || 0], P) - k.depthOf([b[0], b[1], b[2] || 0], P));

// A frame loop that runs only while the figure is on screen and something moves.
// step(dt, calm) returns true while it wants more frames.
export function loop(stage, step) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, last = 0, visible = false;
  const tick = (now) => {
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
    last = now;
    const more = step(dt, still.matches);
    frame = visible && more ? requestAnimationFrame(tick) : 0;
  };
  const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
  new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: '120px 0px' }).observe(stage);
  return { run, still };
}

// Exponential easing toward a target.
export const follow = (value, target, dt, seconds, calm) => (calm ? target : value + (target - value) * (1 - Math.exp(-dt / seconds)));

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Number with a decimal point and a thin space before units, for the English sections.
export const num = (v, d = 0) => v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });

// A base plate on four feet with a groove, corner screws, a ruler strip and a label plate.
export function basePlate(P, PLATE, { strip, label, H = 12, foot = 5 } = {}) {
  const S = (paths, style) => k.solidSvg(paths, style);
  const L = (d, style) => k.lineSvg(d, style);
  const at = (p) => k.iso(p, P);
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -H - foot, H, P)}"/>`];
  for (const [x, y] of byDepth(P, k.corners(PLATE, 22))) {
    out.push(S(k.cylinder(x, y, 7, -H - foot, 1.6, P, 28), { tone: 'lo' }));
    out.push(S(k.cylinder(x, y, 5.4, -H - foot + 1.6, foot - 1.6, P, 28), { tone: 'mid' }));
  }
  out.push(S(k.slabOf(PLATE, -H, H, P, 8, 1.6), { tone: 'mid' }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: 'lo' }));
  const screws = k.corners(PLATE, 10);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(''), { tone: 'lo' }));
  out.push(k.dotsSvg(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  if (strip) {
    out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: 'lo', crease: 'none' }));
    const t = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.8, 0.6, [2, 3.6], P);
    out.push(L(t.minor, { tone: 'lo' }), L(t.major, { tone: 'mid' }));
    out.push(k.dotsSvg([at([strip.x + 2, strip.y + 3.5, 0.6]), at([strip.x + strip.w - 2, strip.y + 3.5, 0.6])], { size: 0.45 }));
  }
  if (label) {
    out.push(S(k.slabOf(label, 0, 0.8, P, 4), { tone: 'mid' }));
    out.push(L(k.planOutline(k.insetPlan(label, 1.6), 0.8, P), { tone: 'faint' }));
    [30, 22, 26].forEach((len, i) => out.push(L(k.lineOnTop([label.x + 6, label.y + 4 + i * 2.6], [label.x + 6 + Math.min(len, label.w - 10), label.y + 4 + i * 2.6], 0.8, P), { tone: 'lo', free: true })));
  }
  return out.join('');
}

// A vertical post on a collar with a clamp block and a thumb screw: the stand that holds a probe.
export function postWithClamp(P, [x, y], { top, clampZ, r = 4.2, foot }) {
  const S = (paths, style) => k.solidSvg(paths, style);
  const L = (d, style) => k.lineSvg(d, style);
  const at = (p) => k.iso(p, P);
  const out = [];
  if (foot) {
    out.push(S(k.slabOf(foot, 0, 7, P, 4, 0.6), { tone: 'mid' }));
    out.push(k.dotsSvg(k.corners(foot, 3.4).map(([a, b]) => at([a, b, 7])), { size: 0.45 }));
  }
  const z0 = foot ? 7 : 0;
  out.push(S(k.cylinder(x, y, r + 1.8, z0, 4, P, 28), { tone: 'mid' }));
  out.push(S(k.cylinder(x, y, r, z0 + 4, clampZ - z0 - 4, P, 28), { tone: 'mid', crease: 'none' }));
  out.push(L([0.4, 0.75].map((f) => k.sideArc(x, y, r, z0 + 4 + (clampZ - z0 - 4) * f, P, 16)).join(''), { tone: 'faint' }));
  const clamp = { x: x - r - 3.6, y: y - r - 3.6, w: 2 * r + 7.2, d: 2 * r + 7.2, r: 2.5 };
  out.push(S(k.slabOf(clamp, clampZ, 12, P, 4, 0.6), { tone: 'mid' }));
  out.push(S(k.cylinder(x, y, r, clampZ + 12, top - clampZ - 12, P, 28), { tone: 'mid', crease: 'none' }));
  out.push(S(k.cylinder(x, y, r + 0.6, top, 2, P, 28), { tone: 'mid' }));
  const thumb = [clamp.x + clamp.w / 2, clamp.y + clamp.d + 3];
  out.push(S(k.slabOf({ x: thumb[0] - 1.4, y: clamp.y + clamp.d, w: 2.8, d: 3, r: 0.8 }, clampZ + 4, 4, P, 2), { tone: 'mid', crease: 'none' }));
  out.push(S(k.cylinder(thumb[0], thumb[1] + 1.4, 2.6, clampZ + 3, 6, P, 20), { tone: 'mid' }));
  out.push(L(k.knurl(thumb[0], thumb[1] + 1.4, 2.6, clampZ + 3, clampZ + 9, 18, P), { tone: 'lo' }));
  return out.join('');
}
