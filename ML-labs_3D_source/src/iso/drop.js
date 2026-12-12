// Fig: a drop test of a watch, with the sensor inside drawn large (ML-labb 3, fall detection).
// Drawn with the Anatomy kit. An accelerometer is a small mass on a spring in a frame: the
// spring stretches in proportion to what the sensor reads. Held still it reads 1 g, in free fall
// the mass floats and it reads about 0 g, and the impact gives a short jolt. A watch looks for
// exactly that pattern. The readings are the group's own: in the hand, in flight and at the catch.
import * as k from '../../vendor/anatomy/iso-kit.mjs';
import * as G from '../../vendor/anatomy/lathe.mjs';
import { tubePieces, tubeSvg } from '../../vendor/anatomy/tube.mjs';
import { ensureCss, basePlate, loop, num } from './common.js';

const W = 520, H = 420;
const TAU = Math.PI * 2;
const PLATE = { x: -100, y: -56, w: 210, d: 120, r: 8 };
const RODS = [-44, 44];
const ROD_R = 3.2;
const TOP = 202;                    // rod tops; crossbar above
const PAD_H = 10;                   // rubber pad the carriage lands on
const CAR = { x: -52, y: -19, w: 104, d: 38, r: 3 };
const CAR_H = 6;
const DROP = 100;                   // fall height in world units (1 unit = 3 mm → 30 cm)
const ZHIGH = PAD_H + DROP;         // carriage bottom when held
const SLOW = 4;                     // motion is shown 4 times slower than in reality
const G_SI = 9.82;
const UNIT_M = 0.003;
// the sensor cell on the carriage
const CELL = { x: 2, y: -14, w: 38, d: 28 };
const CELL_H = 64;
const L0 = 19;                      // spring length at 0 g
const PER_G = 6.6;                  // spring stretch per g
const MASS = { w: 18, d: 15, h: 9 };
const WATCH = [-24, 0];
const BOX = { x: 58, y: 28, w: 40, d: 26, r: 3 };

export function mountDrop(el, data) {
  ensureCss();
  const acc = { hand: data.accHand, flight: data.accFlight, peak: data.accPeak };
  const P = k.fitProjection([...k.boxCorners(PLATE, -17, 0), [RODS[0], 0, TOP + 12], [RODS[1], 0, TOP + 12], [RODS[0] - 21, 8, 0], [CAR.x, CAR.y + CAR.d, ZHIGH]], W, H, { pad: 24, azimuth: 52 });
  const at = (p) => k.iso(p, P);
  const S = (paths, style) => k.solidSvg(paths, style);
  const L = (d, style) => k.lineSvg(d, style);
  const Dt = (points, style) => k.dotsSvg(points, style);

  // ---------------------------------------------------------------- static frame
  function pad() {
    const plan = { x: -30, y: -20, w: 60, d: 40, r: 4 };
    const out = [S(k.slabOf(plan, 0, PAD_H, P, 6, 1.2), { tone: 'lo', crease: 'lo' })];
    out.push(Dt(k.dotGrid(plan.x + 6, plan.y + 6, 9, 5, 6, PAD_H, P), { size: 0.45, tone: 'lo' }));
    return out.join('');
  }
  function rodFeet() {
    return RODS.map((x) => S(k.slabOf({ x: x - 9, y: -9, w: 18, d: 18, r: 2.5 }, 0, 8, P, 4, 0.6), { tone: 'mid' }) +
      Dt(k.corners({ x: x - 9, y: -9, w: 18, d: 18 }, 3).map(([a, b]) => at([a, b, 8])), { size: 0.45 }) +
      S(k.cylinder(x, 0, ROD_R + 2, 8, 4, P, 24), { tone: 'mid' })).join('');
  }
  // a height ruler standing beside the left rod, one tick per 3 cm
  function ruler() {
    const x0 = RODS[0] - 19, y0 = 4;
    const strip = { x: x0, y: y0, w: 4.4, d: 1.4, r: 0.4 };
    const out = [S(k.slabOf({ x: x0 - 2, y: y0 - 3, w: 8.4, d: 7, r: 1.2 }, 0, 4, P, 3, 0.4), { tone: 'mid' })];
    out.push(S(k.slabOf(strip, 4, ZHIGH + 2 - 4, P, 2), { tone: 'lo', crease: 'none' }));
    const ticks = [];
    for (let z = PAD_H; z <= ZHIGH + 0.01; z += 10) ticks.push(k.segment([x0, y0 + 1.4, z], [x0 + ((z - PAD_H) % 50 === 0 ? 4.4 : 2.4), y0 + 1.4, z], P));
    out.push(L(ticks.join(''), { tone: 'mid' }));
    return out.join('');
  }
  const rod = (x, z0, z1) => (z1 - z0 > 0.5 ? S(k.cylinder(x, 0, ROD_R, z0, z1 - z0, P, 24), { tone: 'mid', crease: 'none' }) : '');
  function crossbar() {
    const plan = { x: RODS[0] - 8, y: -8, w: RODS[1] - RODS[0] + 16, d: 16, r: 3 };
    const out = RODS.map((x) => S(k.cylinder(x, 0, ROD_R + 2, TOP - 4, 4, P, 24), { tone: 'mid' }));
    out.push(S(k.slabOf(plan, TOP, 10, P, 4, 0.8), { tone: 'mid' }));
    out.push(Dt([RODS[0], 0, RODS[1]].map((x) => at([x, 0, TOP + 10])), { size: 0.5 }));
    // pulley for the hoist line
    out.push(S(k.cylinder(0, 0, 5, TOP - 6, 6, P, 28), { tone: 'mid' }));
    return out.join('');
  }
  // the release latch on the right rod: holds the carriage's bushing until the drop
  const LATCH_Z = ZHIGH + CAR_H + 6;
  function latch() {
    const x = RODS[1];
    const out = [S(k.cylinder(x, 0, ROD_R + 3.2, LATCH_Z, 9, P, 28), { tone: 'mid' })];
    out.push(S(k.slabOf({ x: x + 3, y: -4, w: 9, d: 8, r: 1.5 }, LATCH_Z + 1, 7, P, 3, 0.5), { tone: 'mid' }));
    out.push(Dt([at([x + 11, 0, LATCH_Z + 8])], { size: 0.45 }));
    return out.join('');
  }
  // control box with the release button, cabled to the latch
  function box() {
    const out = [`<path class="iso-halo" d="${k.haloOf(k.insetPlan(BOX, 2), 0, 1, P)}" style="filter:blur(4px)"/>`];
    out.push(S(k.slabOf(BOX, 0, 14, P, 4, 0.8), { tone: 'mid', inner: L(k.sideSeam(BOX, 3.5, P, 4), { tone: 'faint' }) }));
    out.push(S(k.cylinder(BOX.x + 12, BOX.y + 13, 5.5, 14, 2, P, 28), { tone: 'mid' }));
    out.push(Dt(k.corners(BOX, 3).map(([x, y]) => at([x, y, 14])), { size: 0.45 }));
    out.push(S(k.cylinder(BOX.x + 30, BOX.y + 8, 3.4, 14, 2.5, P, 20), { tone: 'mid' }));
    return out.join('');
  }
  const BUTTON = [BOX.x + 12, BOX.y + 13, 16];
  const cableRoute = G.fillet([[BOX.x + 30, BOX.y + 8, 16.5], [BOX.x + 30, BOX.y + 8, 40], [RODS[1] + 13, 6, 90], [RODS[1] + 13, 4, LATCH_Z - 6], [RODS[1] + 10, 0, LATCH_Z + 1.5]], 8, 7, { P, tube: 1 });
  const cable = () => tubePieces(cableRoute, 1, P, { maxLength: 18 }).map((piece) => tubeSvg(piece, { tone: 'mid' })).join('');

  // ---------------------------------------------------------------- the carriage (built at z = 0, moved as a group)
  function carriageBase() {
    const out = [`<path class="iso-halo" d="${k.haloOf(k.insetPlan(CAR, 4), 0, 0.1, P)}" style="filter:blur(4px)"/>`];
    out.push(S(k.slabOf(CAR, 0, CAR_H, P, 4, 0.8), { tone: 'mid' }));
    out.push(Dt([-30, -12, 12, 30].map((x) => at([x, CAR.y + CAR.d - 2.6, CAR_H])), { size: 0.4, tone: 'lo' }));
    return out.join('');
  }
  const bushings = () => RODS.map((x) => S(k.cylinder(x, 0, ROD_R + 3, -2, CAR_H + 6, P, 28, 0.5), { tone: 'mid', inner: L(k.sideArc(x, 0, ROD_R + 3, CAR_H, P, 18), { tone: 'faint' }) })).join('');
  // eye for the hoist line
  const eye = () => S(k.cylinder(0, 0, 3, CAR_H, 4, P, 20), { tone: 'mid' });

  // the watch, strapped down on the carriage
  function watchBack() {
    const [x, y] = WATCH;
    return S(k.slabOf({ x: x - 8, y: CAR.y + 2, w: 16, d: y - 10 - CAR.y - 2, r: 2 }, CAR_H, 2, P, 3), { tone: 'lo' });
  }
  function watchFront() {
    const [x, y] = WATCH;
    const out = [S(k.slabOf({ x: x - 8, y: y + 10, w: 16, d: CAR.y + CAR.d - 2 - y - 10, r: 2 }, CAR_H, 2, P, 3), { tone: 'lo' })];
    out.push(Dt([at([x, CAR.y + CAR.d - 6, CAR_H + 2])], { size: 0.5, tone: 'mid' }));
    out.push(S(k.cylinder(x, y, 13, CAR_H, 5.5, P, 48, 0.6), { tone: 'hi', crease: 'lo', inner: L(k.knurl(x, y, 13, CAR_H + 3.8, CAR_H + 5.5, 64, P, 0.3), { tone: 'faint' }) }));
    out.push(L(k.ring(x, y, 11, CAR_H + 5.5, P, 48), { tone: 'lo' }));
    const ticks = k.radialTicks(x, y, 10.8, 12, 3, CAR_H + 5.5, [0.9, 1.8], P);
    out.push(L(ticks.minor, { tone: 'lo' }), L(ticks.major, { tone: 'mid' }));
    // crown
    out.push(S(k.slabOf({ x: x + 12.6, y: y - 1.6, w: 2.6, d: 3.2, r: 0.8 }, CAR_H + 1.6, 2.4, P, 2), { tone: 'mid', crease: 'none' }));
    return out.join('');
  }
  const WATCH_TEXT = [WATCH[0], WATCH[1] + 1.4];

  // the accelerometer cell: a frame with a mass on a spring and a scale in g
  const FC = G.frameOf([CELL.x + CELL.w / 2, 0, CAR_H + CELL_H - 2.5], [0, 0, -1], [1, 0, 0], [0, 1, 0]); // s down from the top bar
  function cellBack() {
    const out = [];
    out.push(S(k.slabOf({ x: CELL.x, y: CELL.y, w: CELL.w, d: CELL.d, r: 1.5 }, CAR_H, 2.5, P, 3, 0.4), { tone: 'mid' }));
    out.push(S(k.slabOf({ x: CELL.x, y: CELL.y, w: CELL.w, d: 3, r: 0.8 }, CAR_H + 2.5, CELL_H - 2.5, P, 2, 0.4), { tone: 'mid' }));   // back wall
    out.push(S(k.slabOf({ x: CELL.x, y: CELL.y + 3, w: 3, d: CELL.d - 3, r: 0.8 }, CAR_H + 2.5, CELL_H - 2.5, P, 2, 0.4), { tone: 'mid' })); // left post
    return out.join('');
  }
  function cellFront() {
    const out = [];
    const post = { x: CELL.x + CELL.w - 3, y: CELL.y + 3, w: 3, d: CELL.d - 3, r: 0.8 };
    out.push(S(k.slabOf(post, CAR_H + 2.5, CELL_H - 2.5, P, 2, 0.4), { tone: 'mid' }));
    out.push(S(k.slabOf({ x: CELL.x, y: CELL.y, w: CELL.w, d: CELL.d, r: 1.5 }, CAR_H + CELL_H, 3, P, 3, 0.5), { tone: 'mid' })); // top bar
    out.push(Dt(k.corners({ x: CELL.x, y: CELL.y, w: CELL.w, d: CELL.d }, 2.4).map(([a, b]) => at([a, b, CAR_H + CELL_H + 3])), { size: 0.4 }));
    // scale strip on the front of the right post: 0 g at the top, one mark per g
    const yF = post.y + post.d;
    const strip = { x: post.x - 2.2, y: yF, w: 5.2, d: 0.6, r: 0.3 };
    const zOf = (g) => massTopAt(g) - MASS.h / 2;
    out.push(S(k.slabOf(strip, zOf(4.4), zOf(-0.4) - zOf(4.4), P, 2), { tone: 'lo', crease: 'none' }));
    const ticks = [];
    for (let g = 0; g <= 4.001; g += 0.5) {
      const z = zOf(g);
      ticks.push(k.segment([strip.x, yF + 0.6, z], [strip.x + (g % 1 === 0 ? 3.4 : 1.8), yF + 0.6, z], P));
    }
    out.push(L(ticks.join(''), { tone: 'mid' }));
    return out.join('');
  }
  const massTopAt = (g) => CAR_H + CELL_H - L0 - PER_G * g;
  // spring from the top bar to the mass; drawn back half, mass, front half
  const spring = (len) => {
    const back = [], front = [];
    const V = G.viewOf(P);
    let run = [], side = null;
    const turns = 4.5, n = 180;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * turns * TAU;
      const s = (i / n) * len;
      const facing = G.dot3(G.radialOf(FC, t), V) > 0;
      const p = k.iso(G.pointOf(FC, s, 4.6, t), P);
      if (side !== null && facing !== side) { (side ? front : back).push(run); run = [run[run.length - 1]]; }
      side = facing;
      run.push(p);
    }
    (side ? front : back).push(run);
    const d = (runs) => runs.filter((r) => r.length > 1).map((r) => 'M' + r.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')).join('');
    return { back: d(back), front: d(front) };
  };
  const massSvg = (top) => {
    const plan = { x: CELL.x + (CELL.w - MASS.w) / 2, y: -MASS.d / 2, w: MASS.w, d: MASS.d, r: 1.2 };
    const out = [S(k.slabOf(plan, top - MASS.h, MASS.h, P, 3, 0.6), { tone: 'hi', lit: true })];
    // pointer from the mass to the scale
    const yF = CELL.y + CELL.d;
    out.push(S(k.slabOf({ x: plan.x + plan.w, y: 3, w: CELL.x + CELL.w - 3 - plan.x - plan.w - 2.4, d: 1.6, r: 0.4 }, top - MASS.h / 2 - 0.6, 1.2, P, 2), { tone: 'hi', lit: true }));
    out.push(L(k.segment([CELL.x + CELL.w - 5.4, yF + 0.6, top - MASS.h / 2], [CELL.x + CELL.w - 3, yF + 0.6, top - MASS.h / 2], P), { tone: 'lit' }));
    return out.join('');
  };

  const carriageStatic = [carriageBase(), eye(), watchBack(), watchFront(), `<g data-part="screen"></g>`, cellBack(), `<g data-part="mass"></g>`, cellFront()];

  const svg = k.figureSvg({
    width: W, height: H,
    label: 'A drop tower: a carriage slides down two rods onto a rubber pad. It carries a watch and, beside it, the sensor inside a watch drawn large: a mass hanging on a spring in a frame, with a scale in g. Held still the mass reads 1 g; while the carriage falls it rises to about 0 g; at the impact it jolts down to about 3 g.',
    body: [
      basePlate(P, PLATE, { label: { x: PLATE.x + 8, y: PLATE.y + PLATE.d - 20, w: 40, d: 13, r: 1.2 } }),
      pad(), rodFeet(), ruler(),
      `<g data-part="rodsLow"></g>`,
      `<g data-part="hoist"></g>`,
      `<g data-part="carriage">${carriageStatic.slice(0, 1).join('')}${bushings()}${carriageStatic.slice(1).join('')}</g>`,
      `<g data-part="rodsHigh"></g>`,
      latch(), crossbar(), box(), cable(),
      `<g data-part="button"></g>`,
    ],
  });

  el.classList.add('iso', 'isofig');
  el.dataset.theme = 'light';
  el.innerHTML = k.plateHtml({
    fig: data.fig || 'Fig 8',
    title: 'Drop test of a fall sensor',
    hint: 'Click or tap to drop',
    readout: '',
    keys: [
      { mark: 'lit', label: 'Mass on a spring: the sensor inside the watch, drawn large' },
      { mark: 'raised', label: 'Carriage with a watch, dropped onto a rubber pad' },
    ],
    caption: `A watch is dropped 30 cm onto a rubber pad, shown 4 times slower. Beside it is what senses the fall: a small mass on a spring. Held still, the spring carries the mass and the sensor reads ${num(acc.hand, 2)} g. In free fall the mass floats and the reading drops to ${num(acc.flight, 2)} g; at the impact it jolts to about ${num(acc.peak, 1)} g. These are the readings from your own throw: in the hand, in flight and at the catch. The watch reports a fall when it sees that pattern.`,
    body: `<div class="iso-stage" tabindex="0" role="button" aria-label="Drop test: press Enter or click to drop the carriage">${svg}</div>`,
  });

  // ---------------------------------------------------------------- live
  const stage = el.querySelector('.iso-stage');
  const part = (name) => el.querySelector(`[data-part="${name}"]`);
  const ui = { rodsLow: part('rodsLow'), rodsHigh: part('rodsHigh'), carriage: part('carriage'), mass: part('mass'), screen: part('screen'), hoist: part('hoist'), button: part('button') };
  const readout = el.querySelector('[data-readout]');

  // the real drop, then slowed down: fall time √(2h/g)
  const hM = DROP * UNIT_M;
  const tFall = Math.sqrt((2 * hM) / G_SI) * SLOW;
  const T = { hold: 1.4, fall: tFall, hit: 0.11 * SLOW, ring: 1.6, show: 1.6, lift: 2.4 };
  const total = T.hold + T.fall + T.hit + T.ring + T.show + T.lift;
  let t = 0, auto = true, lastText = '', lastScreen = '';

  function model(time) {
    // returns carriage height, the sensor's true reading and a phase name
    let u = time;
    if (u < T.hold) return { z: ZHIGH, g: acc.hand, phase: 'held' };
    u -= T.hold;
    if (u < T.fall) {
      const s = u / SLOW;                                       // real seconds
      return { z: ZHIGH - (0.5 * G_SI * s * s) / UNIT_M, g: acc.flight, phase: 'free fall' };
    }
    u -= T.fall;
    if (u < T.hit) {
      const f = Math.sin((u / T.hit) * Math.PI);
      return { z: PAD_H - 3 * f, g: acc.hand + (acc.peak - acc.hand) * f, phase: 'impact' };
    }
    u -= T.hit;
    if (u < T.ring) {
      const decay = Math.exp((-u / T.ring) * 4);
      return { z: PAD_H, g: acc.hand + (acc.peak - acc.hand) * 0.35 * decay * Math.sin((u / T.ring) * TAU * 3), phase: 'fall detected' };
    }
    u -= T.ring;
    if (u < T.show) return { z: PAD_H, g: acc.hand, phase: 'fall detected' };
    u -= T.show;
    const f = Math.min(1, u / T.lift);
    return { z: PAD_H + (ZHIGH - PAD_H) * (0.5 - 0.5 * Math.cos(f * Math.PI)), g: acc.hand, phase: 'lifted back' };
  }

  function draw(state) {
    const z = state.z;
    ui.carriage.setAttribute('transform', k.translateAlong(P, [0, 0, z]));
    ui.rodsLow.innerHTML = RODS.map((x) => rod(x, 12, z - 2)).join('');
    ui.rodsHigh.innerHTML = RODS.map((x) => rod(x, z + CAR_H + 4, TOP - 4)).join('');
    // hoist line from the pulley to the carriage eye, only while lifting
    ui.hoist.innerHTML = state.phase === 'lifted back' || state.phase === 'held'
      ? L(k.segment([0, 0, z + CAR_H + 4], [0, 0, TOP - 6], P), { tone: 'mid' }) : '';
    const top = massTopAt(state.g);
    const sp = spring(CAR_H + CELL_H - 2.5 - top + 0.01);
    ui.mass.innerHTML = L(sp.back, { tone: 'lo' }) + massSvg(top) + L(sp.front, { tone: 'mid' });
    ui.button.innerHTML = state.phase === 'held' ? '' : Dt([at(BUTTON)], { size: 1, tone: 'mid' });
    const screen = state.phase === 'fall detected' ? 'FALL' : `${num(state.g, 1)} g`;
    if (screen !== lastScreen) {
      lastScreen = screen;
      ui.screen.innerHTML = k.faceTextSvg(k.topMatrix(WATCH_TEXT, CAR_H + 5.6, P, 'x'), screen, { size: 5.4, tone: state.phase === 'fall detected' ? 'hi' : 'mid', anchor: 'middle' });
    }
    const text = `${state.phase} · sensor reads ${num(Math.max(0, state.g), 2)} g`;
    if (text !== lastText) { lastText = text; readout.textContent = text; stage.setAttribute('aria-label', `Drop test: ${text}. Press Enter or click to drop the carriage`); }
  }

  const L0p = loop(stage, (dt, calm) => {
    if (calm) { draw({ z: ZHIGH, g: acc.flight, phase: 'free fall' }); return false; }
    t += dt;
    if (t > total) { t = 0; if (!auto) { draw(model(0)); return false; } }
    draw(model(t));
    return true;
  });
  const drop = () => { auto = false; if (t < T.hold) t = T.hold - 0.05; else if (t > T.hold + T.fall) t = 0; L0p.run(); };
  stage.addEventListener('pointerdown', drop);
  stage.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drop(); } });
  draw(model(0));
}
