// Fig: shear-wave elastography on a block of liver tissue (ML-labb 3, healthcare).
// Drawn with the Anatomy kit. One model drives everything: the tissue's stiffness E gives the
// shear-wave speed c = √(E / 3ρ); the scanner times the wave between two marks 15 mm apart and
// computes E = 3ρc² back. The group's spring constant k is turned into the stiffness of a
// column of liver 1 cm² wide and 4 cm deep: E = k · l / A.
import * as k from '../../vendor/anatomy/iso-kit.mjs';
import * as G from '../../vendor/anatomy/lathe.mjs';
import { tubePieces, tubeSvg } from '../../vendor/anatomy/tube.mjs';
import { ensureCss, basePlate, postWithClamp, loop, clamp, num } from './common.js';

const W = 600, H = 390;
const RHO = 1000;              // kg/m³, soft tissue
const MM = 0.5;                // mm per world unit
const SLOW = 100;              // the wave is shown 100 times slower than in reality
const MARKS = [20, 50];        // tracking marks, 30 units = 15 mm apart

const PLATE = { x: -112, y: -72, w: 276, d: 140, r: 8 };
const TRAY = { x: -84, y: -48, w: 168, d: 96, r: 3 };
const GEL = { x: -76, y: -40, w: 152, d: 84, r: 1.2 };
const Z0 = 5, ZT = 52;                     // gel bottom and top
const FACE = GEL.y + GEL.d;                // the cut face, y = 44
const FOCUS = [0, FACE, 27];
const ROI = { x0: 12, x1: 58, z0: 13, z1: 38 };   // the box the scanner measures in
const PROBE_Y = FACE - 13;
const SC = { x: 102, y: -44, w: 52, d: 46, r: 4 };
const SC_H = 36;
const POST = [0, -60];
const ARM_Z = ZT + 27;

export function mountElasto(el, data) {
  ensureCss();
  const tissues = [
    { key: 'healthy', label: 'healthy liver', E: 5000 },
    { key: 'yours', label: 'your spring', E: (data.k * 0.04) / 1e-4 },
    { key: 'cirrhosis', label: 'cirrhosis', E: 15000 },
  ].map((t) => ({ ...t, c: Math.sqrt(t.E / (3 * RHO)) }));
  const classOf = (E) => (E < 6000 ? 'normal' : E < 8000 ? 'borderline' : E < 12500 ? 'fibrosis range' : 'cirrhosis range');

  const P = k.fitProjection([...k.boxCorners(PLATE, -17, 0), [POST[0], POST[1], ARM_Z + 20], [0, PROBE_Y, ZT + 62], [SC.x + SC.w, SC.y + SC.d, SC_H + 6]], W, H, { pad: 26, azimuth: 50 });
  const at = (p) => k.iso(p, P);
  const S = (paths, style) => k.solidSvg(paths, style);
  const L = (d, style) => k.lineSvg(d, style);
  const Dt = (points, style) => k.dotsSvg(points, style);
  const onFace = (x, z) => at([x, FACE, z]);
  const faceLine = (x0, z0, x1, z1) => k.segment([x0, FACE, z0], [x1, FACE, z1], P);

  // ---------------------------------------------------------------- tray and tissue block
  function tray() {
    const out = [S(k.slabOf(TRAY, 0, Z0, P, 4, 0.8), { tone: 'mid' })];
    // the far wall and the right wall hold the block; the near side is cut open
    out.push(S(k.slabOf({ x: TRAY.x, y: TRAY.y, w: TRAY.w, d: 6, r: 1.5 }, Z0, 36, P, 3, 0.5), { tone: 'mid' }));
    out.push(S(k.slabOf({ x: TRAY.x, y: TRAY.y, w: 6, d: TRAY.d - 8, r: 1.5 }, Z0, 36, P, 3, 0.5), { tone: 'mid' }));
    return out.join('');
  }
  function gel() {
    // tissue layers (skin, fat and the liver's capsule) run round the block as seams
    // the cut face is tissue: a warm tint below the fat layer, under the layer seams
    const cut = [onFace(GEL.x, Z0), onFace(GEL.x + GEL.w, Z0), onFace(GEL.x + GEL.w, ZT - 9), onFace(GEL.x, ZT - 9)];
    const tint = `<path class="tissue-cut" d="M${cut.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z"/>`;
    const layers = L(k.sideSeam(GEL, ZT - 3, P, 2), { tone: 'mid' }) + L(k.sideSeam(GEL, ZT - 9, P, 2), { tone: 'lo' }) + L(k.sideSeam(GEL, ZT - 10.4, P, 2), { tone: 'faint' });
    const out = [S(k.slabOf(GEL, Z0, ZT - Z0, P, 2, 0.6), { tone: 'hi', crease: 'lo', inner: tint + layers })];
    out.push(L(k.planOutline(k.insetPlan(GEL, 4), ZT, P, 2), { tone: 'faint' }));
    // vessels in the liver
    out.push(L(k.sideRing([-52, FACE, 24], 3.4, 'y', P) + k.sideRing([-30, FACE, 12], 2.2, 'y', P) + k.sideRing([66, FACE, 16], 2.6, 'y', P), { tone: 'lo' }));
    // the box the scanner measures in
    out.push(L(faceLine(ROI.x0, ROI.z0, ROI.x1, ROI.z0) + faceLine(ROI.x1, ROI.z0, ROI.x1, ROI.z1) + faceLine(ROI.x1, ROI.z1, ROI.x0, ROI.z1) + faceLine(ROI.x0, ROI.z1, ROI.x0, ROI.z0), { tone: 'mid', dashed: true }));
    // tracking lines: where the scanner times the wave, from the top edge into the box
    out.push(L(MARKS.map((x) => faceLine(x, ZT, x, ROI.z1)).join(''), { tone: 'faint' }));
    out.push(L(faceLine(0, ZT, 0, ZT - 3), { tone: 'lo' }));
    return out.join('');
  }
  // the right wall in front of the block's right face
  function trayRight() {
    const wall = { x: TRAY.x + TRAY.w - 6, y: TRAY.y, w: 6, d: TRAY.d, r: 1.5 };
    return S(k.slabOf(wall, Z0, 36, P, 3, 0.5), { tone: 'mid' }) + Dt([-34, 0, 34].map((y) => at([wall.x + 3, y, Z0 + 36])), { size: 0.45 });
  }
  // a scale hanging from the near edge of the tray, in mm
  function scale() {
    const t = k.sideTicks(GEL.x + 6, GEL.x + GEL.w - 6, 2, 5, TRAY.y + TRAY.d, Z0, [1.2, 2.4], P);
    return L(t.minor, { tone: 'lo' }) + L(t.major, { tone: 'mid' });
  }

  // ---------------------------------------------------------------- probe on its stand
  function stand() {
    return postWithClamp(P, POST, { top: ARM_Z + 16, clampZ: ARM_Z - 3, foot: { x: POST[0] - 12, y: POST[1] - 8, w: 24, d: 16, r: 3 } });
  }
  function arm() {
    const plan = { x: -4, y: POST[1] + 6, w: 8, d: PROBE_Y - 2 - POST[1] - 6, r: 2 };
    return S(k.slabOf(plan, ARM_Z, 6, P, 3, 0.5), { tone: 'mid' }) + Dt([plan.y + 8, plan.y + plan.d - 6].map((y) => at([0, y, ARM_Z + 6])), { size: 0.45 });
  }
  function probe(dip) {
    const out = [];
    const z = ZT - dip;
    out.push(S(k.slabOf({ x: -15, y: PROBE_Y + 1, w: 30, d: 12, r: 1.5 }, z, 3, P, 3), { tone: 'lo' }));                      // lens
    out.push(S(k.slabOf({ x: -16.5, y: PROBE_Y, w: 33, d: 14, r: 3.5 }, z + 3, 17, P, 6, 0.6), { tone: 'hi', crease: 'lo', inner: L(k.sideSeam({ x: -16.5, y: PROBE_Y, w: 33, d: 14, r: 3.5 }, z + 7, P, 6), { tone: 'faint' }) }));
    out.push(Dt([at([-11.5, PROBE_Y + 14, z + 16])], { size: 0.7, tone: 'hi' }));                                                  // orientation mark
    out.push(S(k.slabOf({ x: -10, y: PROBE_Y + 3, w: 20, d: 8, r: 3 }, z + 20, 6, P, 6, 0.5), { tone: 'mid', crease: 'none' }));  // neck below the collar
    out.push(S(k.slabOf({ x: -13, y: PROBE_Y + 0.5, w: 26, d: 13, r: 3.5 }, z + 26, 7, P, 6, 0.6), { tone: 'mid' }));        // collar
    out.push(Dt([at([-9, PROBE_Y + 13.5, z + 29.5]), at([9, PROBE_Y + 13.5, z + 29.5])], { size: 0.45 }));
    out.push(S(k.slabOf({ x: -10, y: PROBE_Y + 3, w: 20, d: 8, r: 3 }, z + 33, 5, P, 6, 0.5), { tone: 'mid', crease: 'none' }));   // neck above the collar
    out.push(S(k.cylinder(0, PROBE_Y + 7, 3.6, z + 38, 9, P, 24), { tone: 'mid', inner: L(k.sideArc(0, PROBE_Y + 7, 3.6, z + 42, P, 16), { tone: 'faint' }) }));
    return out.join('');
  }
  const cableRoute = G.fillet([[0, PROBE_Y + 7, ZT + 47], [0, PROBE_Y + 7, ZT + 60], [60, 0, 96], [118, -18, SC_H + 22], [140, -22, SC_H + 3]], 9, 7, { P, tube: 1.3 });
  const cable = () => tubePieces(cableRoute, 1.3, P, { maxLength: 18 }).map((piece) => tubeSvg(piece, { tone: 'mid' })).join('');

  // ---------------------------------------------------------------- scanner with a display on its near face
  const DISP = { x: SC.x + 6, y: SC.y + SC.d, w: 40, d: 0.8, r: 0.6 };
  function scanner() {
    const out = [`<path class="iso-halo" d="${k.haloOf(k.insetPlan(SC, 2), 0, 1, P)}" style="filter:blur(4px)"/>`];
    out.push(S(k.slabOf(SC, 0, SC_H, P, 6, 0.8), { tone: 'mid', inner: L(k.sideSeam(SC, 6, P, 6), { tone: 'faint' }) }));
    out.push(S(k.slabOf(DISP, 12, 18, P, 2), { tone: 'lo', crease: 'none' }));
    // knob and keys on top
    out.push(S(k.cylinder(SC.x + 14, SC.y + 14, 6, SC_H, 4, P, 32), { tone: 'mid' }));
    out.push(L(k.knurl(SC.x + 14, SC.y + 14, 6, SC_H, SC_H + 4, 36, P), { tone: 'lo' }));
    out.push(L(k.lineOnTop([SC.x + 14, SC.y + 14], [SC.x + 18.5, SC.y + 14], SC_H + 4, P), { tone: 'hi' }));
    [[28, 10], [36, 10], [44, 10]].forEach(([dx, dy]) => out.push(S(k.slabOf({ x: SC.x + dx - 3, y: SC.y + dy, w: 6, d: 4, r: 1 }, SC_H, 1.6, P, 2), { tone: 'mid' })));
    out.push(S(k.cylinder(140, -22, 4.4, SC_H, 3, P, 24), { tone: 'mid' }));
    out.push(Dt(k.corners(SC, 3).map(([x, y]) => at([x, y, SC_H])), { size: 0.45 }));
    return out.join('');
  }

  const svg = k.figureSvg({
    width: W, height: H,
    label: 'An ultrasound probe held by a stand on a block of liver tissue, seen from its cut front. The probe pushes deep in the tissue; a shear wave runs sideways across the cut face past two tracking marks, and a scanner shows the stiffness it works out.',
    body: [
      basePlate(P, PLATE, { label: { x: PLATE.x + PLATE.w - 52, y: PLATE.y + PLATE.d - 20, w: 40, d: 13, r: 1.2 } }),
      stand(), tray(), gel(),
      `<g data-part="beam"></g>`, `<g data-part="waves"></g>`, `<g data-part="marks"></g>`,
      trayRight(), scale(), arm(),
      `<g data-part="probe">${probe(0)}</g>`,
      scanner(), cable(), `<g data-part="screen"></g>`,
    ],
  });

  const yours = tissues[1];
  el.classList.add('iso', 'isofig');
  el.dataset.theme = 'light';
  el.innerHTML = k.plateHtml({
    fig: data.fig || 'Fig 6',
    title: 'Shear-wave elastography',
    hint: 'Hover or tap to change the tissue',
    readout: '',
    keys: [
      { mark: 'lit', label: `Shear wave, shown ${SLOW} times slower` },
      { mark: 'raised', label: 'Block of liver tissue, cut open at the front' },
    ],
    caption: `An ultrasound probe on a block of liver tissue. The probe pushes deep in the tissue, and a shear wave runs sideways across the cut face. The scanner times it between two marks 15 mm apart and works out the stiffness from E = 3ρc². Three cases: a healthy liver (5 kPa), tissue as stiff as your spring (k = ${num(data.k, 1)} N/m on a column of liver 1 cm² wide and 4 cm deep gives E = k · l / A = ${num(yours.E / 1000, 1)} kPa) and cirrhosis (15 kPa).`,
    body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Elastography: arrow keys change the tissue" aria-valuemin="0" aria-valuemax="2" aria-valuenow="1">${svg}</div>`,
  });

  // ---------------------------------------------------------------- live
  const stage = el.querySelector('.iso-stage');
  const part = (name) => el.querySelector(`[data-part="${name}"]`);
  const ui = { beam: part('beam'), waves: part('waves'), marks: part('marks'), probe: part('probe'), screen: part('screen') };
  const readout = el.querySelector('[data-readout]');
  const screenAt = [DISP.x + DISP.w / 2, DISP.y + DISP.d];
  let pick = 1, t = 0, touring = true, idle = 0, lastText = '', shown = null;
  const PUSH = 0.35, HOLD = 1.6;
  const reach = GEL.w / 2;                                    // units from the centre to the side
  const unitsPerSecond = (c) => (c * 1000) / MM / SLOW;       // c in m/s → units per (slowed) second

  const fronts = (x, alpha) => {
    const lines = [];
    for (const side of [-1, 1]) for (const [dx, a] of [[0, 1], [-5, 0.55], [-10, 0.25]]) {
      const xx = side * (x + dx);
      if (x + dx < 2 || Math.abs(xx) > reach - 1) continue;
      lines.push(`<g opacity="${(alpha * a).toFixed(2)}">${k.fadeLineSvg([onFace(xx, Z0 + 3), onFace(xx, ZT - 12)], { fade: [6, 6], tone: 'lit', stops: 6 })}</g>`);
    }
    return `<g class="wave">${lines.join('')}</g>`;
  };

  function draw(calm) {
    const tissue = tissues[pick];
    const v = unitsPerSecond(tissue.c);
    const travel = calm ? reach : Math.max(0, t - PUSH) * v;
    const pushing = !calm && t < PUSH;
    const done = travel >= MARKS[1];
    ui.probe.innerHTML = probe(pushing ? 0.8 * Math.sin((t / PUSH) * Math.PI) : 0);
    ui.beam.innerHTML = pushing
      ? L(faceLine(-12, ZT, 0, FOCUS[2]) + faceLine(12, ZT, 0, FOCUS[2]), { tone: 'lit' }) + L(k.sideRing(FOCUS, 2.2, 'y', P), { tone: 'lit' })
      : L(k.sideRing(FOCUS, 2.2, 'y', P), { tone: 'lo' });
    ui.waves.innerHTML = !pushing && travel < reach ? fronts(travel, Math.max(0.25, 1 - travel / reach)) : '';
    ui.marks.innerHTML = L(MARKS.filter((x) => travel >= x).map((x) => faceLine(x, ZT, x, ROI.z1)).join(''), { tone: 'hi' }) + Dt(MARKS.filter((x) => travel >= x).map((x) => onFace(x, ZT)), { size: 1.1, tone: 'hi' });
    const ms = ((MARKS[1] - MARKS[0]) * MM) / tissue.c;      // mm / (m/s) = ms
    const E = 3 * RHO * tissue.c ** 2;
    const text = done
      ? `${tissue.label} · c = ${num(tissue.c, 2)} m/s → E = ${num(E / 1000, 1)} kPa`
      : pushing ? `${tissue.label} · push` : `${tissue.label} · shear wave travelling`;
    if (text !== lastText) {
      lastText = text;
      readout.textContent = text;
      stage.setAttribute('aria-valuetext', text);
      stage.setAttribute('aria-valuenow', String(pick));
    }
    const screen = done ? `${num(E / 1000, 1)} kPa` : '-- kPa';
    if (screen !== shown) {
      shown = screen;
      ui.screen.innerHTML = k.faceTextSvg(k.sideMatrix(screenAt, 17.2, P, 'left'), screen, { size: 6.4, tone: 'hi', anchor: 'middle' }) +
        (done ? k.faceTextSvg(k.sideMatrix(screenAt, 26.6, P, 'left'), classOf(E), { size: 4.2, tone: 'mid', anchor: 'middle' }) : '');
    }
  }

  const cycle = () => PUSH + reach / unitsPerSecond(tissues[pick].c) + HOLD;
  const L0 = loop(stage, (dt, calm) => {
    if (calm) { draw(true); return false; }
    t += dt;
    if (t > cycle()) {
      t = 0;
      if (touring) pick = (pick + 1) % 3;
    }
    idle += dt;
    if (!touring && idle > 6) touring = true;
    draw(false);
    return true;
  });
  const choose = (i) => { touring = false; idle = 0; if (i !== pick) { pick = i; t = 0; } L0.run(); };
  const byPointer = (e) => {
    const box = stage.getBoundingClientRect();
    choose(clamp(Math.floor(((e.clientX - box.left) / box.width) * 3), 0, 2));
  };
  stage.addEventListener('pointermove', byPointer);
  stage.addEventListener('pointerdown', byPointer);
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') choose(Math.min(2, pick + 1));
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') choose(Math.max(0, pick - 1));
    else return;
    e.preventDefault();
  });
  draw(false);
}
