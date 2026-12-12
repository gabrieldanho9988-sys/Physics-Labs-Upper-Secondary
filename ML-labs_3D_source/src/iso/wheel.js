// Fig: a car wheel on a rolling road with its wheel-speed sensor (ML-labb 1, self-driving cars).
// Drawn with the Anatomy kit. Everything the readout says comes from one model:
// the wheel turns N times, the toothed ring gives 48 pulses per turn, and the car computes
// the distance s = N · π · d. With the group's k in place of π the error is N · (k − π) · d.
import * as k from '../../vendor/anatomy/iso-kit.mjs';
import * as G from '../../vendor/anatomy/lathe.mjs';
import { tubePieces, tubeSvg } from '../../vendor/anatomy/tube.mjs';
import { ensureCss, byDepth, loop, follow, clamp, num } from './common.js';

const W = 600, H = 400;
const D_WHEEL = 0.634;   // m, a 205/55 R16 tyre
const TEETH = 48;        // teeth on the toothed ring, one pulse each
const TAU = Math.PI * 2;

// ---- world layout (units about 1 px)
const PLATE = { x: -152, y: -58, w: 300, d: 176, r: 8 };
const PLATE_H = 12, FOOT_H = 5;
const BELT_Z = 21;                    // top of the belt
const R_TREAD = 52, R_BEAD = 33, HALF = 17;
const WC = [0, 0, BELT_Z + R_TREAD];  // wheel centre
const FW = G.frameOf(WC, [0, 1, 0], [1, 0, 0], [0, 0, 1]); // s along +y (towards the viewer)
const SENSOR_T = (20 * Math.PI) / 180;  // where the sensor points at the ring
const RING = { s0: 32, s1: 35.5, rIn: 12, r: 15.5 };
const TOWER = [-120, 27.75];
const ARM_Z = 172;
const ECU = { x: 92, y: 54, w: 48, d: 34, r: 3 };
const ECU_H = 20;
const DRUMS_FIT = 111;

const tyreR = (s) => R_BEAD + (R_TREAD - R_BEAD) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s) / HALF, 4)), 0.25);
const tyreSlope = (s) => {
  const u = Math.min(Math.abs(s) / HALF, 0.9999);
  return -Math.sign(s) * (R_TREAD - R_BEAD) * Math.pow(1 - u ** 4, -0.75) * u ** 3 / HALF;
};

export function mountWheel(el, data) {
  ensureCss();
  const P = k.fitProjection(
    [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [TOWER[0], TOWER[1], ARM_Z + 14], [10, 36, ARM_Z + 8], [0, -HALF, WC[2] + R_TREAD], [ECU.x + ECU.w, ECU.y + ECU.d, 0], [DRUMS_FIT, -57, 0]],
    W, H, { pad: 26, azimuth: 52 });
  const at = (p) => k.iso(p, P);
  const S = (paths, style) => k.solidSvg(paths, style);
  const L = (d, style) => k.lineSvg(d, style);
  const Dt = (points, style) => k.dotsSvg(points, style);

  // ---------------------------------------------------------------- base plate
  function base() {
    const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
    for (const [x, y] of byDepth(P, k.corners(PLATE, 22))) {
      out.push(S(k.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: 'lo' }));
      out.push(S(k.cylinder(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: 'mid' }));
    }
    out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: 'mid' }));
    out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: 'lo' }));
    const screws = k.corners(PLATE, 10);
    out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(''), { tone: 'lo' }));
    out.push(Dt(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
    // ruler strip along the near edge: metres of belt
    const strip = { x: -126, y: PLATE.y + PLATE.d - 15, w: 180, d: 7, r: 1 };
    out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: 'lo', crease: 'none' }));
    const t = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.8, 0.6, [2, 3.6], P);
    out.push(L(t.minor, { tone: 'lo' }), L(t.major, { tone: 'mid' }));
    out.push(Dt([at([strip.x + 2, strip.y + 3.5, 0.6]), at([strip.x + strip.w - 2, strip.y + 3.5, 0.6])], { size: 0.45 }));
    // label plate
    const label = { x: 70, y: PLATE.y + PLATE.d - 22, w: 40, d: 13, r: 1.2 };
    out.push(S(k.slabOf(label, 0, 0.8, P, 4), { tone: 'mid' }));
    out.push(L(k.planOutline(k.insetPlan(label, 1.6), 0.8, P), { tone: 'faint' }));
    [[6, 30], [6, 22], [6, 26]].forEach(([dx, len], i) => out.push(L(k.lineOnTop([label.x + dx, label.y + 4 + i * 2.6], [label.x + dx + len, label.y + 4 + i * 2.6], 0.8, P), { tone: 'lo', free: true })));
    return out.join('');
  }

  // ---------------------------------------------------------------- tower and arm (holds the strut)
  function towerLow() {
    const [x, y] = TOWER;
    const out = [];
    out.push(S(k.slabOf({ x: x - 12, y: y - 12, w: 24, d: 24, r: 3 }, 0, 6, P, 4, 0.6), { tone: 'mid' }));
    out.push(Dt(k.corners({ x: x - 12, y: y - 12, w: 24, d: 24 }, 3.4).map(([a, b]) => at([a, b, 6])), { size: 0.45 }));
    out.push(S(k.cylinder(x, y, 8, 6, 4, P, 32), { tone: 'mid' }));
    out.push(S(k.cylinder(x, y, 6, 10, ARM_Z - 14, P, 32), { tone: 'mid', crease: 'none' }));
    out.push(L([48, 96, 144].map((z) => k.sideArc(x, y, 6, z, P, 18)).join(''), { tone: 'faint' }));
    out.push(S(k.slabOf({ x: x - 9, y: y - 9, w: 18, d: 18, r: 2.5 }, ARM_Z - 4, 16, P, 4, 0.6), { tone: 'mid' }));
    // thumb screw on the clamp
    const thumb = [x - 2, y + 9 + 3];
    out.push(S(k.slabOf({ x: thumb[0] - 1.4, y: y + 9, w: 2.8, d: 3, r: 0.8 }, ARM_Z + 3, 4, P, 2), { tone: 'mid', crease: 'none' }));
    out.push(S(k.cylinder(thumb[0], thumb[1] + 1.4, 2.6, ARM_Z + 2, 6, P, 20), { tone: 'mid' }));
    out.push(L(k.knurl(thumb[0], thumb[1] + 1.4, 2.6, ARM_Z + 2, ARM_Z + 8, 18, P), { tone: 'lo' }));
    return out.join('');
  }
  function arm() {
    const plan = { x: TOWER[0] + 9, y: TOWER[1] - 6, w: -TOWER[0] + 2, d: 12, r: 2 };
    const out = [S(k.slabOf(plan, ARM_Z, 8, P, 4, 0.6), { tone: 'mid' })];
    out.push(Dt([plan.x + 6, plan.x + plan.w - 6].map((x) => at([x, TOWER[1], ARM_Z + 8])), { size: 0.45 }));
    return out.join('');
  }

  // ---------------------------------------------------------------- rolling road: rails, drums, belt
  const RAILS = [{ x: -114, y: -37, w: 228, d: 6, r: 1.5 }, { x: -114, y: 31, w: 228, d: 6, r: 1.5 }];
  const DRUMS = [-100, 100];
  const FD = (x) => G.frameOf([x, -30, 12], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  function railBack() {
    return S(k.slabOf(RAILS[0], 0, 16, P, 3, 0.5), { tone: 'mid' }) + Dt([-104, -60, 0, 60, 104].map((x) => at([x, -34, 16])), { size: 0.42 });
  }
  function drums() {
    return byDepth(P, DRUMS.map((x) => [x, 0])).map(([x]) => S(G.disc(0, 60, 9, FD(x), P), { tone: 'mid' })).join('');
  }
  const BELT = { x: -100, y: -30, w: 200, d: 60, r: 1 };
  function belt() {
    return S(k.slabOf(BELT, BELT_Z - 2.4, 2.4, P, 2), { tone: 'mid', crease: 'lo' });
  }
  const beltLines = (offset) => {
    const lines = [];
    const gap = 12;
    for (let x = BELT.x + (((offset % gap) + gap) % gap); x < BELT.x + BELT.w; x += gap) lines.push(k.lineOnTop([x, BELT.y], [x, BELT.y + BELT.d], BELT_Z, P));
    return lines.join('');
  };
  function railFront() {
    const out = [S(k.slabOf(RAILS[1], 0, 16, P, 3, 0.5), { tone: 'mid' })];
    for (const x of DRUMS) {
      const F = G.frameOf([x, 37, 12], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
      out.push(S(G.disc(0, 2.2, 6.5, F, P), { tone: 'mid' }));
      out.push(Dt(G.dotsOf(F, 2.2, 4.4, 4, P, { all: true, phase: 0.4 }), { size: 0.4 }));
    }
    out.push(Dt([-60, 0, 60].map((x) => at([x, 34, 16])), { size: 0.42 }));
    return out.join('');
  }

  // ---------------------------------------------------------------- the wheel corner
  const TYRE = Array.from({ length: 27 }, (_, i) => {
    const s = -HALF + (2 * HALF * i) / 26;
    return i === 0 || i === 26 ? [s, R_BEAD] : [s, tyreR(s), 1];
  });
  const tyre = () => {
    const grooves = [-5.5, 5.5].map((s) => G.arcOf(FW, s, tyreR(s), P, { slope: tyreSlope(s) })).join('');
    const wall = G.arcOf(FW, 15.9, tyreR(15.9), P, { slope: tyreSlope(15.9) });
    return S(G.solidOf(TYRE, FW, P, { smooth: { slope: tyreSlope } }), { tone: 'hi', crease: 'lo', inner: L(grooves, { tone: 'lo' }) + L(wall, { tone: 'faint' }) });
  };
  const tread = (phase) => {
    const ribs = G.ribsOf(FW, -11, 11, tyreR(11), 64, P, { phase, fade: [0.05, 0.5], seams: true });
    return k.fadedSvg(ribs, { tone: 'lo' });
  };
  const rim = () => S(G.ringBand(HALF, HALF + 1.2, 29.5, R_BEAD + 0.2, FW, P), { tone: 'hi' }) + L(G.circleOf(FW, HALF + 1.2, 29.5, P), { tone: 'lo' });
  const brakeDisc = () => S(G.disc(HALF + 1.2, 22, 26, FW, P), { tone: 'mid' }) + L(G.circleOf(FW, 22, 15, P), { tone: 'faint' });
  const brakeSlots = (phase) => L(G.spokesOf(FW, 22, 15, 26, 12, P, { phase, sweep: 0.22 }), { tone: 'faint' });
  // the caliper straddles the disc at the upper back
  const CAL = [125, 168].flatMap((deg) => [17, 29].map((r) => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)]));
  const caliper = () => S(G.prismOf(FW, G.hullOf(CAL), 16.2, 24.2, P), { tone: 'mid' });
  const hub = () => S(G.disc(22, 24.5, 11, FW, P), { tone: 'hi' });
  const KNUCKLE = [[-15, -11], [23, -11], [25, -2], [9, 40], [-8, 40], [-17, 4]];
  const knuckle = () => {
    const out = [S(G.prismOf(FW, KNUCKLE, 24.5, 31, P), { tone: 'mid' })];
    out.push(Dt([[-10, -6], [18, -6], [0, 33]].map(([x, z]) => at([x, 31, WC[2] + z])), { size: 0.5 }));
    return out.join('');
  };
  const cvRace = () => S(G.disc(31, 32, RING.rIn, FW, P), { tone: 'mid' });
  const toneRing = () => S(G.ringBand(RING.s0, RING.s1, RING.rIn, RING.r, FW, P), { tone: 'hi', crease: 'lo' });
  const teeth = (phase) =>
    k.fadedSvg(G.ribsOf(FW, RING.s0, RING.s1, RING.r, TEETH, P, { phase, fade: [0.05, 0.45] }), { tone: 'mid' }) +
    L(G.spokesOf(FW, RING.s1, RING.rIn + 1.2, RING.r, TEETH, P, { phase }), { tone: 'lo' });
  // the hub bearing: a cap and nut in the middle of the ring
  const hubCap = () => S(G.disc(31, 36.6, 8.6, FW, P), { tone: 'mid' }) + S(G.disc(36.6, 38.4, 4.2, FW, P), { tone: 'hi' });
  const nut = (phase) => Dt(G.dotsOf(FW, 38.4, 2.6, 6, P, { all: true, phase }), { size: 0.38, tone: 'mid' });

  // the sensor: a short rod aimed at the ring, on a bracket bolted to the knuckle
  const sensorAxis = G.radialOf(FW, SENSOR_T);                  // from the ring outwards
  const SENS_S = 34.4;
  const sensorTip = G.pointOf(FW, SENS_S, RING.r + 1.3, SENSOR_T);
  const FS = G.frameAlong(sensorTip, sensorAxis);
  const sensor = (lit) => {
    const out = [];
    // bracket: a plate on the knuckle face under the sensor body
    const bracket = [[18.4, 1.4], [30.2, 5.6], [29, 9.2], [17.2, 5.2]];
    out.push(S(G.prismOf(FW, bracket, 31, 31.9, P), { tone: 'mid' }));
    out.push(S(G.solidOf([[0, 2.4], [7, 2.4], [7, 3.4], [12.5, 3.4], [12.5, 2.2], [15, 2.2]], FS, P), { tone: 'hi', lit, crease: 'lo' }));
    out.push(L(G.arcOf(FS, 9.6, 3.4, P), { tone: 'faint' }));
    return out.join('');
  };
  const sensorEnd = G.pointOf(FS, 15, 0, 0);

  // cable from the sensor to the ECU
  const cableRoute = G.fillet([sensorEnd, G.add3(sensorEnd, G.mul3(sensorAxis, 6)), [48, 40, 74], [70, 52, 40], [116, 66, ECU_H + 16], [116, 66, ECU_H + 3]], 7, 7, { P, tube: 1.1 });
  const cable = () => tubePieces(cableRoute, 1.1, P, { maxLength: 18 }).map((piece) => tubeSvg(piece, { tone: 'mid' })).join('');

  // strut: damper, spring, rod and top mount
  const FT = G.frameOf([0, 27.75, WC[2] + 40], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
  const helix = (s0, s1, r, turns) => {
    const back = [], front = [];
    const V = G.viewOf(P);
    let run = [], side = null;
    const n = Math.round(turns * 48);
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * turns * TAU;
      const s = s0 + ((s1 - s0) * i) / n;
      const facing = G.dot3(G.radialOf(FT, t), V) > 0;
      const p = k.iso(G.pointOf(FT, s, r, t), P);
      if (side !== null && facing !== side) { (side ? front : back).push(run); run = [run[run.length - 1]]; }
      side = facing;
      run.push(p);
    }
    (side ? front : back).push(run);
    const d = (runs) => runs.filter((r2) => r2.length > 1).map((r2) => 'M' + r2.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')).join('');
    return { back: d(back), front: d(front) };
  };
  const spring = helix(9, 37, 9, 5.5);
  const strut = () => {
    const out = [];
    out.push(S(G.disc(4, 9, 11, FT, P), { tone: 'mid' }));                // lower seat
    out.push(L(spring.back, { tone: 'lo' }));
    out.push(S(G.solidOf([[0, 6], [44, 6]], FT, P), { tone: 'mid' }));     // damper
    out.push(S(G.solidOf([[44, 2.4], [ARM_Z - WC[2] - 40 - 5, 2.4]], FT, P), { tone: 'hi', crease: 'none' })); // rod
    out.push(L(spring.front, { tone: 'mid' }));
    out.push(S(G.disc(37, 40, 11, FT, P), { tone: 'mid' }));               // upper seat
    out.push(S(G.disc(ARM_Z - WC[2] - 40 - 5, ARM_Z - WC[2] - 40, 9, FT, P), { tone: 'mid' })); // top mount
    return out.join('');
  };

  // the motor that drives the rolling road, on the far rail
  const FM = G.frameOf([DRUMS[1], -37, 12], [0, -1, 0], [1, 0, 0], [0, 0, 1]);
  const motor = () => {
    const out = [];
    out.push(S(k.slabOf({ x: DRUMS[1] - 11, y: -57, w: 22, d: 19, r: 2 }, 0, 3, P, 3, 0.4), { tone: 'mid' }));
    out.push(Dt([[DRUMS[1] - 8, -54], [DRUMS[1] + 8, -54]].map(([x, y]) => at([x, y, 3])), { size: 0.42 }));
    out.push(S(G.disc(0, 2.4, 6.5, FM, P), { tone: 'mid' }));
    out.push(S(G.solidOf([[2.4, 9], [17, 9]], FM, P), { tone: 'mid', inner: k.fadedSvg(G.ribsOf(FM, 4, 15.5, 9, 26, P, { fade: [0.1, 0.55], seams: true }), { tone: 'faint' }) }));
    out.push(S(G.disc(17, 19, 9.6, FM, P), { tone: 'mid' }));
    return out.join('');
  };

  // the ECU that counts pulses, with a small display on top
  const FACE_Y = ECU.y + ECU.d;
  const DISPLAY = { x: ECU.x + 6, y: FACE_Y, w: 30, d: 0.8, r: 0.6 };
  const ecu = () => {
    const out = [`<path class="iso-halo" d="${k.haloOf(k.insetPlan(ECU, 2), 0, 1, P)}" style="filter:blur(4px)"/>`];
    out.push(S(k.slabOf(ECU, 0, ECU_H, P, 4, 0.8), { tone: 'mid', inner: L(k.sideSeam(ECU, 4, P, 4), { tone: 'faint' }) }));
    out.push(S(k.slabOf(DISPLAY, 6.5, 9.5, P, 2), { tone: 'lo', crease: 'none' }));
    out.push(Dt(k.corners(ECU, 3).map(([x, y]) => at([x, y, ECU_H])), { size: 0.45 }));
    out.push(S(k.cylinder(116, 66, 4, ECU_H, 3, P, 24), { tone: 'mid' }));
    out.push(L(k.ring(ECU.x + 40, ECU.y + 26, 1.6, ECU_H, P, 16), { tone: 'mid' }));
    return out.join('');
  };
  const LED_AT = at([ECU.x + 40, ECU.y + 26, ECU_H]);

  // ---------------------------------------------------------------- assemble
  const svg = k.figureSvg({
    width: W, height: H,
    label: 'A car wheel on a rolling road. A toothed ring with 48 teeth turns with the wheel; a wheel-speed sensor on a bracket points at the teeth and sends one pulse per tooth along a cable to a small computer that counts them.',
    body: [
      base(), towerLow(), railBack(), drums(), belt(),
      `<g data-part="belt">${L(beltLines(0), { tone: 'lo' })}</g>`,
      railFront(),
      tyre(), `<g data-part="tread"></g>`, rim(), brakeDisc(), `<g data-part="slots"></g>`, caliper(), hub(), knuckle(),
      cvRace(), toneRing(), `<g data-part="teeth"></g>`, hubCap(), `<g data-part="nut"></g>`, sensor(true),
      `<g data-part="pulse"></g>`,
      strut(), motor(), ecu(), cable(),
      `<g data-part="screen"></g>`, `<g data-part="led"></g>`,
      arm(),
    ],
  });

  const kNum = data.k;
  const body = k.plateHtml({
    fig: data.fig || 'Fig 6',
    title: 'Wheel-speed sensor',
    hint: 'Hover or tap to set the speed',
    readout: '0.0 turns · 0.0 m',
    keys: [
      { mark: 'lit', label: 'Wheel-speed sensor: one pulse each time a tooth passes' },
      { mark: 'raised', label: `Toothed ring, ${TEETH} teeth` },
    ],
    caption: `A car wheel on a rolling road. The toothed ring turns with the wheel, and the sensor sends ${TEETH} pulses per turn to the car's computer, which turns them into distance: s = N · π · d, with d = 0.634 m. With your k = ${num(kNum, 4)} instead of π, every turn adds ${num(Math.abs(kNum - Math.PI) * D_WHEEL * 1000, 1)} mm of error: ${num(Math.abs(data.odoPerKm), 2)} m per kilometre.`,
    body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Wheel-speed sensor: arrow keys change the speed" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">${svg}</div>`,
  });
  el.classList.add('iso', 'isofig');
  el.dataset.theme = 'light';
  el.innerHTML = body;

  // ---------------------------------------------------------------- live
  const stage = el.querySelector('.iso-stage');
  const part = (name) => el.querySelector(`[data-part="${name}"]`);
  const ui = { tread: part('tread'), slots: part('slots'), teeth: part('teeth'), nut: part('nut'), belt: part('belt'), pulse: part('pulse'), screen: part('screen'), led: part('led') };
  const readout = el.querySelector('[data-readout]');
  const pulseAt = at(G.pointOf(FS, 15.6, 0, 0));
  let turns = 0, speed = 0, target = 0.3, touring = true, idle = 0, lastText = '', lastCount = -1;

  const draw = () => {
    const phase = -turns * TAU;
    ui.tread.innerHTML = tread(phase);
    ui.slots.innerHTML = brakeSlots(phase);
    ui.teeth.innerHTML = teeth(phase);
    ui.nut.innerHTML = nut(phase);
    ui.belt.innerHTML = L(beltLines(turns * TAU * R_TREAD), { tone: 'lo' });
    // a tooth under the sensor lights the sensor's pulse dot
    const rel = ((SENSOR_T - phase) / (TAU / TEETH)) % 1;
    const near = Math.abs(((rel + 1) % 1) - 0.5) * 2;      // 1 when a tooth is centred under the sensor
    const on = speed > 0.01 && near > 0.55;
    ui.pulse.innerHTML = on ? Dt([pulseAt], { size: 1.3, tone: 'hi' }) : '';
    ui.led.innerHTML = on ? Dt([LED_AT], { size: 1.1, tone: 'hi' }) : '';
    const count = Math.floor(turns * TEETH);
    if (count !== lastCount) {
      lastCount = count;
      ui.screen.innerHTML = k.faceTextSvg(k.sideMatrix([DISPLAY.x + DISPLAY.w / 2, FACE_Y + DISPLAY.d], 8.3, P, 'left'), String(count).padStart(5, '0'), { size: 6, tone: 'hi', anchor: 'middle' });
    }
    const metres = turns * Math.PI * D_WHEEL;
    const err = turns * (kNum - Math.PI) * D_WHEEL * 100;
    const text = `${num(turns, 1)} turns · ${num(metres, 1)} m · with k ${err >= 0 ? '+' : '−'}${num(Math.abs(err), 1)} cm`;
    if (text !== lastText) {
      lastText = text;
      readout.textContent = text;
      stage.setAttribute('aria-valuetext', text);
      stage.setAttribute('aria-valuenow', String(Math.round(speed * 100)));
    }
  };

  const L0 = loop(stage, (dt, calm) => {
    if (calm && touring) { turns = 1000 / (Math.PI * D_WHEEL); speed = 0; draw(); return false; }   // still: show one kilometre
    if (touring) target = 0.3;
    speed = follow(speed, target, dt, 0.6, calm);
    turns += speed * dt;
    if (turns > 520) turns = 0;
    idle += dt;
    if (!touring && idle > 4) touring = true;
    draw();
    return !calm || speed > 0.001;
  });
  const steer = (s) => { touring = false; idle = 0; target = clamp(s, 0, 3); L0.run(); };
  const byPointer = (e) => {
    const box = stage.getBoundingClientRect();
    steer(clamp((e.clientX - box.left) / box.width, 0, 1) * 3);
  };
  stage.addEventListener('pointermove', byPointer);
  stage.addEventListener('pointerdown', byPointer);
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') steer(target + 0.3);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') steer(target - 0.3);
    else return;
    e.preventDefault();
  });
  draw();
}
