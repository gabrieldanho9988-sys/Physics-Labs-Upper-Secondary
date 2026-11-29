// One entry per figure: the same layout and values as the PDF figures, built in 3D.
// 2D figure coordinates (x right, y up) are laid on the table: P(x, y) -> (x, h, -y).
import * as THREE from 'three';
import {
  V3, multimeter, plugInJack, probe, resistor, led, breadboard, jumper, psu, cell, lampholder, copperWire,
  board, resBlock, batteryBlock, meterBlock, dot, terminalRing, slab, roundedPath, tube, cable, plastic, metal, mesh,
} from './models.js';
import { C } from './tex.js';

const P = (x, y, h = 0) => V3(x, h, -y);
const WP = (obj, v) => { obj.updateWorldMatrix(true, true); return obj.localToWorld(v.clone()); };
const wireMat = () => plastic(C.ink, 0.45);
const pinMat = () => metal('#C3CBD3', 0.3);

// schematic wire on a board: 2D points, returns the curve (for current dots)
function bwire(ctx, pts, { h = 0.035, r = 0.035, corner = 0.12, draw = true, gaps = [] } = {}) {
  const curve = roundedPath(pts.map(([x, y]) => P(x, y, h)), corner);
  if (draw && !gaps.length) ctx.root.add(tube(curve, r, wireMat()));
  else if (draw) {
    // the wire stops at the battery plates (the gap between them stays open, as in the symbol)
    const G = gaps.map(([x, y]) => P(x, y, h));
    const n = Math.ceil(curve.getLength() / 0.03);
    let run = [];
    const flush = () => { if (run.length > 1) ctx.root.add(tube(new THREE.CatmullRomCurve3(run), r, wireMat())); run = []; };
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      if (G.some((g) => g.distanceTo(p) < 0.1)) flush(); else run.push(p);
    }
    flush();
  }
  return curve;
}
const route = (pts, h = 0.035, corner = 0.12) => roundedPath(pts.map(([x, y]) => P(x, y, h)), corner);
// thicker insulated wire lying on the table (pictorial figures)
function twire(ctx, pts3, color = C.wire) {
  const curve = roundedPath(pts3, 0.22);
  ctx.root.add(tube(curve, 0.055, plastic(color, 0.5)));
  return curve;
}
function lay(obj, s, pos, rotY = 0) { obj.scale.setScalar(s); obj.position.copy(pos); obj.rotation.set(-Math.PI / 2, 0, rotY, 'YXZ'); return obj; }
// lying multimeter with plugs in the given jacks; returns world positions of the plug tops
function meterOnTable(ctx, s, x, y2d, o, plugs) {
  const m = multimeter(o);
  m.scale.setScalar(s); m.rotation.x = -Math.PI / 2; m.position.copy(P(x, y2d, 1.0 * s));
  ctx.root.add(m);
  const tops = {};
  for (const [jack, color] of plugs) {
    const pl = plugInJack(color); pl.position.copy(m.userData.jacks[jack]); m.add(pl);
    tops[jack] = WP(pl, pl.userData.top);
  }
  return { m, tops, edgeZ: m.position.z + 4.31 * s };
}
// a lead from a plug top, over the meter edge, down to the table and along the given table points
function lead(ctx, top, edgeZ, tablePts, color) {
  const pts = [top, V3(top.x, top.y + 0.18, top.z + 0.25), V3(top.x, Math.max(0.45, top.y * 0.45), edgeZ + 0.25), V3(top.x, 0.06, edgeZ + 0.75), ...tablePts];
  const c = cable(pts, color, 0.055);
  ctx.root.add(c);
  return c.userData.curve;
}
const reversed = (curve) => ({ getLength: () => curve.getLength(), getPointAt: (u, t) => curve.getPointAt(1 - u, t) });
// the blue current arrows of the PDF figures, lying on the board, with the label I
function arrow(ctx, a2, b2, labelAt, h = 0.05) {
  const a = P(a2[0], a2[1], h), b = P(b2[0], b2[1], h);
  const dir = b.clone().sub(a); const L = dir.length(); dir.normalize();
  const mat = plastic(C.accent, 0.45), hl = 0.26;
  const shaft = mesh(new THREE.CylinderGeometry(0.036, 0.036, L - hl, 12), mat);
  shaft.position.copy(a).addScaledVector(dir, (L - hl) / 2);
  shaft.quaternion.setFromUnitVectors(V3(0, 1, 0), dir);
  const head = mesh(new THREE.ConeGeometry(0.105, hl, 24), mat);
  head.position.copy(b).addScaledVector(dir, -hl / 2);
  head.quaternion.setFromUnitVectors(V3(0, 1, 0), dir);
  ctx.root.add(shaft, head);
  if (labelAt) ctx.label(labelAt[2] || '<var>I</var>', P(labelAt[0], labelAt[1], h + 0.05), { cls: 'tag accent strong' });
}
function orientProbe(pr, tip, dir) {
  pr.position.copy(tip);
  pr.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize());
}

export const SCENES = {
  // ============================================================ page 1: equipment cards
  'eq-psu': {
    view: { elev: 14, azim: -14, fov: 24, margin: 1.12, turntable: true },
    build(ctx) { ctx.root.add(psu({ volt: '9.00', amp: '0.00' })); },
  },
  'eq-dmm': {
    view: { elev: 16, azim: -10, fov: 24, margin: 1.08, turntable: true },
    build(ctx) {
      const s = 0.5;
      const m = multimeter({ display: '0.000', unit: 'V', dial: 90, auto: false });
      m.scale.setScalar(s); m.rotation.x = -0.2; m.position.set(-0.9, 4.31 * s * Math.cos(0.2) + 0.05, 0);
      ctx.root.add(m);
      const tops = {};
      for (const [jack, col] of [['V', C.leadred], ['COM', C.leadblack]]) {
        const pl = plugInJack(col); pl.position.copy(m.userData.jacks[jack]); m.add(pl); tops[jack] = WP(pl, pl.userData.top);
      }
      const pr = probe(C.leadred); pr.scale.setScalar(0.9); ctx.root.add(pr);
      orientProbe(pr, V3(1.35, 0.09, 1.75), V3(0.45, 0.02, -1));
      const pb = probe(C.leadblack); pb.scale.setScalar(0.9); ctx.root.add(pb);
      orientProbe(pb, V3(2.05, 0.09, 1.95), V3(0.55, 0.02, -1));
      const ce = (p) => WP(p, p.userData.cable);
      ctx.root.add(cable([tops.V, V3(tops.V.x + 0.05, tops.V.y - 0.2, tops.V.z + 0.45), V3(tops.V.x + 0.4, 0.06, 1.35), V3(1.5, 0.06, 0.9), V3(1.75, 0.08, 0.35), ce(pr)], C.leadred, 0.05));
      ctx.root.add(cable([tops.COM, V3(tops.COM.x + 0.05, tops.COM.y - 0.2, tops.COM.z + 0.5), V3(tops.COM.x + 0.2, 0.06, 1.6), V3(1.3, 0.06, 1.25), V3(2.4, 0.08, 0.6), ce(pb)], C.leadblack, 0.05));
    },
  },
  'eq-leads': {
    view: { elev: 46, azim: 0, fov: 24, margin: 1.1, turntable: true },
    build(ctx) {
      const plugAt = (p, toward, color) => {
        const g = new THREE.Group();
        const body = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.48, 20), plastic(color, 0.42)); body.position.y = 0.24; g.add(body);
        const collar = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 20), plastic('#' + new THREE.Color(color).multiplyScalar(0.75).getHexString(), 0.45)); collar.position.y = 0.5; g.add(collar);
        const pin = mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.32, 12), metal('#C9D0D6', 0.25)); pin.position.y = 0.72; g.add(pin);
        g.position.copy(p); g.quaternion.setFromUnitVectors(V3(0, 1, 0), toward.clone().normalize());
        ctx.root.add(g);
      };
      const lay2 = (pts, color) => {
        const p3 = pts.map(([x, y]) => P(x, y, 0.1));
        const c = cable(p3, color, 0.06); ctx.root.add(c);
        const crv = c.userData.curve;
        plugAt(crv.getPointAt(0), crv.getTangentAt(0).negate(), color);
        plugAt(crv.getPointAt(1), crv.getTangentAt(1), color);
      };
      lay2([[-1.45, 0.45], [-0.7, 0.85], [0.1, 0.2], [0.8, 0.0], [1.3, 0.25]], C.leadred);
      lay2([[-1.45, -0.3], [-0.6, -0.05], [0.25, -0.7], [1.3, -0.55]], C.leadblack);
    },
  },
  'eq-bb': {
    view: { elev: 52, azim: 0, fov: 24, margin: 1.06, turntable: true, turnAmp: 0.32 },
    build(ctx) {
      const bb = breadboard({ cols: 10, half: true }); bb.position.set(-bb.userData.W / 2, 0.32, -1.48); ctx.root.add(bb);
      bb.userData.strip(4); bb.userData.rail(1, 5, 'P');
    },
  },
  'eq-res': {
    view: { elev: 66, azim: 0, fov: 24, margin: 1.08, turntable: true, turnAmp: 0.22 },
    build(ctx) {
      [[-0.84, ['red', 'red', 'brown', 'gold'], '220 Ω'], [-0.28, ['orange', 'orange', 'brown', 'gold'], '330 Ω'],
        [0.28, ['yellow', 'violet', 'brown', 'gold'], '470 Ω'], [0.84, ['yellow', 'violet', 'brown', 'gold'], '470 Ω']].forEach(([z, bands, val]) => {
        const r = resistor({ bands, lead: 0.42 }); r.scale.setScalar(0.74); r.position.set(-0.55, 0.2, z); ctx.root.add(r);
        ctx.label(val, V3(0.75, 0.2, z), { cls: 'tag strong', align: 'left' });
      });
    },
  },
  'eq-led': {
    view: { elev: 8, azim: 0, fov: 24, margin: 1.1, turntable: true, turnAmp: 0.38 },
    build(ctx) {
      const l = led({ icon: true, legs: 1.1, cshort: 0.32, lit: true }); l.position.set(-0.75, 1.12, 0); ctx.root.add(l);
      ctx.label('+', WP(l, l.userData.anode).add(V3(-0.18, 0.05, 0)), { cls: 'tag plus strong' });
      ctx.label('−', WP(l, l.userData.cathode).add(V3(0.18, 0.05, 0)), { cls: 'tag strong' });
      ctx.label('<b>Anod (+)</b><br>långt ben', V3(-0.05, 1.7, 0), { cls: 'tag', align: 'left' });
      ctx.label('<b>Katod (−)</b><br>kort ben', V3(-0.05, 0.85, 0), { cls: 'tag', align: 'left' });
      // circuit symbol of the LED, as in the PDF card
      ctx.label(`<svg class="ledsym" viewBox="0 0 64 40" aria-label="Kretssymbol för lysdiod">
        <path d="M2 20H62" stroke="#1F2933" stroke-width="2.2" fill="none"/><path d="M24 11V29L38 20Z" fill="#1F2933"/>
        <path d="M38 11V29" stroke="#1F2933" stroke-width="2.4"/>
        <path d="M31 9L38 2M36 11L43 4" stroke="#1F2933" stroke-width="1.6"/><path d="M38 2l-4.6 1.2 3.4 3.4zM43 4l-4.6 1.2 3.4 3.4z" fill="#1F2933"/>
        <text x="4" y="37" fill="#D32F2F" font-size="11" font-weight="600">+</text><text x="54" y="37" fill="#1F2933" font-size="11" font-weight="600">−</text></svg>`,
      V3(2.0, 1.25, 0), { cls: 'sym' });
    },
  },

  // ============================================================ figure 1: measuring a resistor
  'measure-r': {
    view: { elev: 50, azim: 0, fov: 28, margin: 1.04 },
    build(ctx) {
      const { m, tops, edgeZ } = meterOnTable(ctx, 0.6, 0, 0, { display: '218.6', unit: 'Ω', dial: 30, mode: '' }, [['V', C.leadred], ['COM', C.leadblack]]);
      const r = resistor({ bands: ['red', 'red', 'brown', 'gold'], lead: 0.8 }); r.scale.setScalar(1.3); r.position.copy(P(5.35, -0.55, 0.34)); ctx.root.add(r);
      const pb = probe(C.leadblack); pb.scale.setScalar(0.85); ctx.root.add(pb);
      orientProbe(pb, P(3.62, -0.55, 0.34), V3(-0.7, -0.17, 0.7));
      const pr = probe(C.leadred); pr.scale.setScalar(0.85); ctx.root.add(pr);
      orientProbe(pr, P(7.08, -0.55, 0.34), V3(0.7, -0.17, 0.7));
      const eb = WP(pb, pb.userData.cable), er = WP(pr, pr.userData.cable);
      lead(ctx, tops.COM, edgeZ, [V3(0.9, 0.06, 3.35), V3(1.9, 0.06, 2.85), V3(eb.x - 0.35, 0.07, eb.z + 0.35), eb], C.leadblack);
      lead(ctx, tops.V, edgeZ, [V3(1.6, 0.06, 3.65), V3(5.4, 0.06, 3.75), V3(er.x + 0.45, 0.07, er.z + 0.55), er], C.leadred);
      ctx.label('<var>R</var><sub>1</sub> = 220 Ω', P(5.35, -0.55, 0.9).add(V3(0, 0, -0.35)), { cls: 'tag strong' });
      ctx.label('röd – röd – brun – guld', P(5.35, -0.55, 0.05).add(V3(0, 0, 0.75)), { cls: 'note' });
      ctx.callout('Display: uppmätt resistans', WP(m, V3(1.72, 2.42, 1.15)), P(2.45, 1.45, 1.2), 'right');
      ctx.callout('Vridomkopplaren i läge Ω', WP(m, m.userData.pos.ohm), P(2.45, 0.62, 1.2), 'right', { via: [P(1.85, 0.62, 1.2)] });
    },
  },

  // ============================================================ figure 2: ammeter and voltmeter, inside
  'meters-internal': {
    view: { elev: 62, azim: 0, fov: 24, margin: 1.03 },
    compact: { below: 600, ar: 0.92, maxWidth: 470 },
    build(ctx) {
      // b) sits beside a) on wide screens and below it on phones
      const ox = ctx.compact ? 0.1 : 8.0, oy = ctx.compact ? -4.75 : 0;
      const sh = (pts) => pts.map(([x, y]) => [x + ox, y + oy]);
      const Pb = (x, y, h = 0) => P(x + ox, y + oy, h);
      ctx.root.add(board(7.2, 4.3, -0.7, -2.55));
      ctx.root.add(board(7.0, 4.3, ox - 0.6, -2.55 - oy));
      // a) ammeter: galvanometer with a small shunt in parallel
      ctx.root.add(slab(1.05, -2.05, 4.75, 0.95, C.accent, 0.28));
      const a1 = bwire(ctx, [[-0.2, 0], [1.35, 0]]);
      const a2 = bwire(ctx, [[1.35, 0], [4.45, 0]]);
      const a3 = bwire(ctx, [[1.35, 0], [1.35, 1.1], [4.45, 1.1], [4.45, 0]]);
      const a4 = bwire(ctx, [[4.45, 0], [6.0, 0]]);
      ctx.root.add(resBlock(P(2.3, 0), P(3.5, 0)));
      ctx.root.add(meterBlock(P(2.9, 1.1), 'G'));
      ctx.root.add(dot(P(1.35, 0, 0.04)), dot(P(4.45, 0, 0.04)));
      ctx.flow([{ curve: a1, current: 1 }, { curve: a2, current: 0.85 }, { curve: a3, current: 0.15 }, { curve: a4, current: 1 }], { k: 1.1 });
      arrow(ctx, [-0.1, 0.28], [0.75, 0.28], [0.33, 0.56]);
      arrow(ctx, [5.05, 0.28], [5.9, 0.28], [5.48, 0.56]);
      ctx.label('Amperemeter', P(1.2, 1.72, 0.05), { cls: 'tag strong accent', align: 'left' });
      ctx.label('<var>R</var><sub>sh</sub>', P(2.9, -0.55, 0.2), { cls: 'tag' });
      ctx.label('<var>a</var>', P(1.15, -0.32, 0.05), { cls: 'tag' });
      ctx.label('<var>b</var>', P(4.65, -0.32, 0.05), { cls: 'tag' });
      ctx.label('a)', P(-0.45, 1.75, 0.05), { cls: 'title' });
      // b) voltmeter: galvanometer with a large series resistor
      ctx.root.add(slab(ox + 0.85, -2.05 - oy, ox + 4.65, -0.62 - oy, C.purple, 0.26));
      const b1 = bwire(ctx, sh([[-0.2, 0], [5.8, 0]]));
      const b2 = bwire(ctx, sh([[1.2, 0], [1.2, 1.12], [4.3, 1.12], [4.3, 0]]));
      ctx.root.add(resBlock(Pb(2.05, 0), Pb(3.45, 0), { len: 1.4 }));
      ctx.root.add(resBlock(Pb(1.55, 1.12), Pb(2.55, 1.12), { len: 1.0 }));
      ctx.root.add(meterBlock(Pb(3.55, 1.12), 'G'));
      ctx.root.add(dot(Pb(1.2, 0, 0.04)), dot(Pb(4.3, 0, 0.04)));
      ctx.flow([{ curve: b1, current: 1 }, { curve: b2, current: 0.04 }], { k: 1.1 });
      arrow(ctx, ...sh([[-0.1, 0.28], [0.75, 0.28], [0.33, 0.56]]));
      arrow(ctx, ...sh([[4.85, 0.28], [5.7, 0.28], [5.28, 0.56]]));
      ctx.label('Voltmeter', Pb(4.55, 1.76, 0.05), { cls: 'tag strong purple', align: 'right' });
      ctx.label('<var>R</var><sub>s</sub>', Pb(2.05, 1.62, 0.2), { cls: 'tag' });
      ctx.label('Komponent', Pb(2.75, -0.55, 0.2), { cls: 'tag' });
      ctx.label('<var>V</var><sub>a</sub>', Pb(0.95, -0.35, 0.05), { cls: 'tag' });
      ctx.label('<var>V</var><sub>b</sub>', Pb(4.6, -0.35, 0.05), { cls: 'tag' });
      ctx.label('b)', Pb(-0.45, 1.75, 0.05), { cls: 'title' });
    },
  },

  // ============================================================ figure 3: series, schematic
  'series-schem': {
    view: { elev: 60, azim: 0, fov: 24, margin: 1.04 },
    compact: { below: 600, ar: 1.2, maxWidth: 520 },
    build(ctx) {
      // b) beside a) on wide screens, below it on phones
      const ox = ctx.compact ? 0.4 : 6.3, oy = ctx.compact ? -3.75 : 0;
      const sh = (pts) => pts.map(([x, y]) => [x + ox, y + oy]);
      const Pb = (x, y, h = 0) => P(x + ox, y + oy, h);
      ctx.root.add(board(4.9, 2.3, -0.35, -1.6));
      ctx.root.add(board(6.0, 3.3, ox - 0.7, -2.75 - oy));
      const ya = 0.55;
      bwire(ctx, [[0, ya], [4.2, ya]]);
      ctx.root.add(resBlock(P(0.6, ya), P(1.8, ya)), resBlock(P(2.4, ya), P(3.6, ya)));
      ctx.root.add(terminalRing(P(0, ya, 0.0)), terminalRing(P(4.2, ya, 0.0)));
      ctx.label('<var>R</var><sub><var>A</var></sub>', P(1.2, ya + 0.5, 0.2), { cls: 'tag' });
      ctx.label('<var>R</var><sub><var>B</var></sub>', P(3.0, ya + 0.5, 0.2), { cls: 'tag' });
      const by = ya - 0.44;
      const brace = roundedPath([[0, by + 0.1], [0.1, by], [1.98, by], [2.1, by - 0.12], [2.22, by], [4.1, by], [4.2, by + 0.1]].map(([x, y]) => P(x, y, 0.02)), 0.08);
      ctx.root.add(tube(brace, 0.018, plastic(C.muted, 0.6)));
      ctx.label('<var>R</var><sub>serie</sub> = <var>R</var><sub><var>A</var></sub> + <var>R</var><sub><var>B</var></sub>', P(2.1, by - 0.5, 0.05), { cls: 'tag' });
      ctx.label('a)', P(-0.1, 1.45, 0.05), { cls: 'title' });
      const loop = bwire(ctx, sh([[0, 1.1], [0, 2.2], [4.4, 2.2], [4.4, 0], [0, 0], [0, 1.1]]), { gaps: sh([[0, 1.1]]) });
      ctx.root.add(batteryBlock(Pb(0, 1.1), V3(0, 0, -1)));
      ctx.root.add(resBlock(Pb(1.0, 2.2), Pb(2.2, 2.2)), resBlock(Pb(2.7, 2.2), Pb(3.9, 2.2)));
      const l = led({ lit: true, legs: 0.55, cshort: 0.1 }); l.rotation.y = -Math.PI / 2; l.position.copy(Pb(4.4, 1.1, 0.55)); ctx.root.add(l);
      ctx.flow([{ curve: loop, current: 1 }], { k: 1.0 });
      arrow(ctx, ...sh([[4.05, 1.55], [4.05, 0.75], [3.78, 1.15]]));
      ctx.label('<var>R</var><sub><var>A</var></sub>', Pb(1.6, 2.7, 0.2), { cls: 'tag' });
      ctx.label('<var>R</var><sub><var>B</var></sub>', Pb(3.3, 2.7, 0.2), { cls: 'tag' });
      ctx.label('9 V', Pb(-0.68, 1.1, 0.1), { cls: 'tag' });
      ctx.label('+', Pb(0.35, 1.45, 0.25), { cls: 'tag plus strong' });
      ctx.label('−', Pb(0.35, 0.72, 0.25), { cls: 'tag strong' });
      ctx.label('LED', Pb(5.0, 1.1, 0.9), { cls: 'tag' });
      ctx.label('b)', Pb(-0.45, 2.6, 0.05), { cls: 'title' });
    },
  },

  // ============================================================ figure 4: series, breadboard
  'series-bb': {
    view: { elev: 50, azim: 0, fov: 26, margin: 1.03 },
    build(ctx) {
      const bb = breadboard({ cols: 18 }); bb.position.set(0, 0.32, 0); ctx.root.add(bb);
      const U = bb.userData; const h = (c, r) => U.hole(c, r);
      [3, 8, 13, 14].forEach((c) => U.strip(c)); U.rail(1, 3, 'P'); U.rail(1, 14, 'N');
      const placeR = (c1, c2, row, bands) => {
        const span = (h(c2, row).x - h(c1, row).x) / 0.5;
        const r = resistor({ bands, bend: { span, drop: 0.34 }, leadRadius: 0.035 });
        r.scale.setScalar(0.5); r.position.set((h(c1, row).x + h(c2, row).x) / 2, 0.135, h(c1, row).z); bb.add(r);
      };
      placeR(3, 8, 'b', ['red', 'red', 'brown', 'gold']);
      placeR(8, 13, 'd', ['orange', 'orange', 'brown', 'gold']);
      const l = led({ lit: true, legs: 0.72, cshort: 0.22 }); l.position.set((h(13, 'b').x + h(14, 'b').x) / 2, 0.67, h(13, 'b').z); bb.add(l);
      bb.add(jumper([h(3, 'P'), h(3, 'a')], C.leadred));
      bb.add(jumper([h(14, 'e'), V3(h(15, 'e').x + 0.15, 0, h(14, 'e').z), V3(h(15, 'e').x + 0.15, 0, h(14, 'N').z), h(14, 'N')], C.leadblack));
      const p = psu({ volt: '9.00', amp: '0.01' }); p.scale.setScalar(0.6); p.position.set(-2.15, 0, 1.85); ctx.root.add(p);
      const toRail = (anchor, hole, color) => {
        const a = WP(p, anchor), e = WP(bb, hole);
        ctx.root.add(cable([a, V3(a.x, a.y - 0.1, a.z + 0.4), V3(a.x + 0.2, 0.06, a.z + 0.95), V3(-0.35, 0.06, e.z + 0.9), V3(-0.12, 0.25, e.z + 0.3), V3(e.x - 0.25, 0.42, e.z), V3(e.x, 0.33, e.z)], color, 0.05));
      };
      toRail(p.userData.plus, h(1, 'P'), C.leadred);
      toRail(p.userData.minus, h(1, 'N'), C.leadblack);
      ctx.label('<var>R</var><sub><var>A</var></sub>', WP(bb, V3((h(3, 'b').x + h(8, 'b').x) / 2, 0.35, h(3, 'b').z - 0.28)), { cls: 'tag strong' });
      ctx.label('<var>R</var><sub><var>B</var></sub>', WP(bb, V3((h(8, 'd').x + h(13, 'd').x) / 2, 0.35, h(8, 'd').z + 0.32)), { cls: 'tag strong' });
      ctx.label('LED', WP(bb, V3(h(14, 'b').x + 0.55, 1.4, h(13, 'b').z)), { cls: 'tag strong', align: 'left' });
      ctx.label('Spänningsaggregat<br>9 V', V3(-2.85, 0, 3.15), { cls: 'note', align: 'below' });
    },
  },

  // ============================================================ figure 5: series, example with meters
  'series-example': {
    view: { elev: 60, azim: 0, fov: 24, margin: 1.06 },
    build(ctx) {
      ctx.root.add(board(9.7, 5.4, -0.95, -4.45));
      const loop = bwire(ctx, [[0, 1.2], [0, 2.4], [8.0, 2.4], [8.0, 0], [0, 0], [0, 1.2]], { gaps: [[0, 1.2]] });
      ctx.root.add(batteryBlock(P(0, 1.2), V3(0, 0, -1)));
      ctx.root.add(meterBlock(P(1.2, 2.4), 'A'));
      ctx.root.add(resBlock(P(2.6, 2.4), P(3.9, 2.4), { len: 1.3 }), resBlock(P(5.6, 2.4), P(6.9, 2.4), { len: 1.3 }));
      for (const [xa, xb] of [[2.3, 4.2], [5.3, 7.2]]) {
        bwire(ctx, [[xa, 2.4], [xa, 3.55], [xb, 3.55], [xb, 2.4]]);
        ctx.root.add(dot(P(xa, 2.4, 0.04)), dot(P(xb, 2.4, 0.04)));
        ctx.root.add(meterBlock(P((xa + xb) / 2, 3.55), 'V'));
        ctx.label('4,50 V', P((xa + xb) / 2, 4.2, 0.25), { cls: 'reading' });
      }
      ctx.flow([{ curve: loop, current: 0.45 }], { k: 2.0 });
      ctx.label('0,45 A', P(1.2, 1.78, 0.25), { cls: 'reading' });
      ctx.label('<var>R</var><sub>1</sub> = 10,0 Ω', P(3.25, 1.88, 0.2), { cls: 'tag' });
      ctx.label('<var>R</var><sub>2</sub> = 10,0 Ω', P(6.25, 1.88, 0.2), { cls: 'tag' });
      ctx.label('9,0 V', P(-0.72, 1.2, 0.1), { cls: 'tag' });
      ctx.label('+', P(0.34, 1.55, 0.25), { cls: 'tag plus strong' });
      ctx.label('−', P(0.34, 0.85, 0.25), { cls: 'tag strong' });
      arrow(ctx, [2.55, 0.35], [5.45, 0.35], [4.0, 0.68, '<var>I</var> = 0,45 A i hela kretsen']);
    },
  },

  // ============================================================ figure 6: parallel, schematic
  'parallel-schem': {
    view: { elev: 58, azim: 0, fov: 24, margin: 1.06, labelScale: 0.036 },
    build(ctx) {
      ctx.root.add(board(5.2, 2.8, -0.4, -2.05));
      const w1 = bwire(ctx, [[0, 0.65], [0.8, 0.65]]);
      const w2 = bwire(ctx, [[0.8, 0.65], [0.8, 1.3], [3.6, 1.3], [3.6, 0.65]]);
      const w3 = bwire(ctx, [[0.8, 0.65], [0.8, 0], [3.6, 0], [3.6, 0.65]]);
      const w4 = bwire(ctx, [[3.6, 0.65], [4.4, 0.65]]);
      ctx.root.add(resBlock(P(1.6, 1.3), P(2.8, 1.3)), resBlock(P(1.6, 0), P(2.8, 0)));
      ctx.root.add(terminalRing(P(0, 0.65)), terminalRing(P(4.4, 0.65)), dot(P(0.8, 0.65, 0.04)), dot(P(3.6, 0.65, 0.04)));
      ctx.flow([{ curve: w1, current: 1 }, { curve: w2, current: 0.5 }, { curve: w3, current: 0.5 }, { curve: w4, current: 1 }], { k: 1.0 });
      ctx.label('<var>R</var><sub><var>A</var></sub>', P(2.2, 1.8, 0.2), { cls: 'tag' });
      ctx.label('<var>R</var><sub><var>B</var></sub>', P(2.2, -0.5, 0.2), { cls: 'tag' });
    },
  },

  // ============================================================ figure 7: parallel, breadboard
  'parallel-bb': {
    view: { elev: 50, azim: 0, fov: 26, margin: 1.03 },
    build(ctx) {
      const bb = breadboard({ cols: 18 }); bb.position.set(0, 0.32, 0); ctx.root.add(bb);
      const U = bb.userData; const h = (c, r) => U.hole(c, r);
      [5, 11].forEach((c) => U.strip(c)); U.rail(1, 5, 'P'); U.rail(1, 11, 'N');
      for (const row of ['b', 'd']) {
        const span = (h(11, row).x - h(5, row).x) / 0.5;
        const r = resistor({ bands: ['yellow', 'violet', 'brown', 'gold'], bend: { span, drop: 0.34 }, leadRadius: 0.035 });
        r.scale.setScalar(0.5); r.position.set((h(5, row).x + h(11, row).x) / 2, 0.135, h(5, row).z); bb.add(r);
      }
      bb.add(jumper([h(5, 'P'), h(5, 'a')], C.leadred));
      bb.add(jumper([h(11, 'e'), V3(h(12, 'e').x + 0.15, 0, h(11, 'e').z), V3(h(12, 'e').x + 0.15, 0, h(11, 'N').z), h(11, 'N')], C.leadblack));
      const p = psu({ volt: '9.00', amp: '0.04' }); p.scale.setScalar(0.6); p.position.set(-2.15, 0, 1.85); ctx.root.add(p);
      const toRail = (anchor, hole, color) => {
        const a = WP(p, anchor), e = WP(bb, hole);
        ctx.root.add(cable([a, V3(a.x, a.y - 0.1, a.z + 0.4), V3(a.x + 0.2, 0.06, a.z + 0.95), V3(-0.35, 0.06, e.z + 0.9), V3(-0.12, 0.25, e.z + 0.3), V3(e.x - 0.25, 0.42, e.z), V3(e.x, 0.33, e.z)], color, 0.05));
      };
      toRail(p.userData.plus, h(1, 'P'), C.leadred);
      toRail(p.userData.minus, h(1, 'N'), C.leadblack);
      ctx.label('<var>R</var><sub><var>A</var></sub>', WP(bb, V3((h(5, 'b').x + h(11, 'b').x) / 2, 0.35, h(5, 'b').z - 0.28)), { cls: 'tag strong' });
      ctx.label('<var>R</var><sub><var>B</var></sub>', WP(bb, V3((h(5, 'd').x + h(11, 'd').x) / 2, 0.2, h(5, 'd').z + 0.34)), { cls: 'tag strong' });
      ctx.label('Spänningsaggregat<br>9 V', V3(-2.85, 0, 3.15), { cls: 'note', align: 'below' });
    },
  },

  // ============================================================ figure 8: parallel, example with meters
  'parallel-example': {
    view: { elev: 58, azim: 0, fov: 24, margin: 1.06 },
    build(ctx) {
      ctx.root.add(board(10.9, 5.2, -0.95, -4.2));
      const main = bwire(ctx, [[0, 0], [0, 3.2], [3.4, 3.2]], { gaps: [[0, 1.6]] });
      const br1 = bwire(ctx, [[3.4, 3.2], [3.4, 0]]);
      const br2 = bwire(ctx, [[3.4, 3.2], [7.4, 3.2], [7.4, 0], [3.4, 0]]);
      const back = bwire(ctx, [[3.4, 0], [0, 0]]);
      ctx.root.add(batteryBlock(P(0, 1.6), V3(0, 0, -1)));
      ctx.root.add(meterBlock(P(1.55, 3.2), 'A'));
      ctx.label('1,80 A', P(1.55, 3.85, 0.25), { cls: 'reading' });
      for (const [x, n] of [[3.4, 1], [7.4, 2]]) {
        ctx.root.add(resBlock(P(x, 1.9), P(x, 0.6), { len: 1.3 }));
        ctx.root.add(meterBlock(P(x, 2.55), 'A'));
        ctx.label('0,90 A', P(x - 0.95, 2.55, 0.25), { cls: 'reading' });
        bwire(ctx, [[x, 1.9], [x + 1.2, 1.9], [x + 1.2, 0.6], [x, 0.6]]);
        ctx.root.add(dot(P(x, 1.9, 0.04)), dot(P(x, 0.6, 0.04)));
        ctx.root.add(meterBlock(P(x + 1.2, 1.25), 'V'));
        ctx.label('9,00 V', P(x + 2.05, 1.25, 0.25), { cls: 'reading' });
        ctx.label(`<var>R</var><sub>${n}</sub>`, P(x - 0.45, 1.25, 0.2), { cls: 'tag' });
      }
      ctx.root.add(dot(P(3.4, 3.2, 0.04)), dot(P(3.4, 0, 0.04)));
      ctx.flow([{ curve: main, current: 1.8 }, { curve: br1, current: 0.9 }, { curve: br2, current: 0.9 }, { curve: back, current: 1.8 }], { k: 0.7 });
      ctx.label('9,0 V', P(-0.72, 1.6, 0.1), { cls: 'tag' });
      ctx.label('+', P(0.34, 1.95, 0.25), { cls: 'tag plus strong' });
      ctx.label('−', P(0.34, 1.25, 0.25), { cls: 'tag strong' });
      ctx.label('<var>R</var><sub>1</sub> = <var>R</var><sub>2</sub> = 10,0 Ω', P(0.9, -0.55, 0.05), { cls: 'note', align: 'left' });
    },
  },

  // ============================================================ figure 10: Ohm's law, ammeter in the circuit (interactive)
  'ohm-setup': {
    view: { elev: 55, azim: 0, fov: 26, margin: 1.05 },
    build(ctx) {
      const { m, tops, edgeZ } = meterOnTable(ctx, 0.5, 0, 0, { display: '13.04', unit: 'mA', unitPx: 63, dial: 180 }, [['mA', C.leadred], ['COM', C.leadblack]]);
      ctx.root.add(board(4.9, 4.2, 2.4, -2.1));
      const top = bwire(ctx, [[2.75, 1.5], [6.7, 1.5], [6.7, 0]], { gaps: [[6.7, 0]] });
      const bot = bwire(ctx, [[6.7, 0], [6.7, -1.5], [2.75, -1.5]], { gaps: [[6.7, 0]] });
      ctx.root.add(resBlock(P(3.6, 1.5), P(4.8, 1.5)), resBlock(P(3.6, -1.5), P(4.8, -1.5)));
      ctx.root.add(batteryBlock(P(6.7, 0), V3(0, 0, 1)));
      ctx.root.add(terminalRing(P(2.75, 1.5)), terminalRing(P(2.75, -1.5)));
      const black = lead(ctx, tops.COM, edgeZ, [V3(0.5, 0.06, edgeZ + 0.75), V3(1.65, 0.06, edgeZ + 0.75), V3(1.65, 0.06, -1.5), V3(2.65, 0.05, -1.5)], C.leadblack);
      const red = lead(ctx, tops.mA, edgeZ, [V3(-0.1, 0.06, edgeZ + 1.2), V3(2.2, 0.06, edgeZ + 1.2), V3(2.2, 0.06, 1.5), V3(2.65, 0.05, 1.5)], C.leadred);
      const fl = ctx.flow([{ curve: bot, current: 1 }, { curve: reversed(red), current: 1 }, { curve: black, current: 1 }, { curve: top, current: 1 }], { k: 1.0, size: 0.068, spacing: 0.5 });
      arrow(ctx, [5.9, -1.1], [5.0, -1.1], [5.45, -0.84]);
      const lU = ctx.label('9 V', P(7.48, 0, 0.1), { cls: 'tag' });
      ctx.label('+', P(6.35, -0.62, 0.25), { cls: 'tag plus strong' });
      ctx.label('−', P(6.35, 0.62, 0.25), { cls: 'tag strong' });
      const lA = ctx.label('<var>R</var><sub><var>A</var></sub>', P(4.2, 2.0, 0.2), { cls: 'tag' });
      const lB = ctx.label('<var>R</var><sub><var>B</var></sub>', P(4.2, -2.0, 0.2), { cls: 'tag' });
      ctx.callout('Läge A<span class="dc"></span><br><small>(likström)</small>', WP(m, m.userData.pos.dca), P(-1.7, -0.475, 1.0), 'left');
      ctx.callout('Röd sladd<br>i uttaget mA', WP(m, m.userData.jacks.mA), P(-1.7, -2.1, 1.0), 'left', { via: [P(-0.9, -2.1, 1.0)] });
      ctx.callout('Visar strömmen i mA', WP(m, V3(1.12, 3.02, 1.15)), P(1.4, 2.45, 1.0), 'right', { via: [P(1.0, 2.45, 1.0)] });
      // controls: supply voltage and the two resistors
      ctx.controls(`
        <label class="ctl"><span>Spänning <var>U</var></span><input type="range" min="0" max="9" step="0.1" value="9" data-k="u"><output data-o="u">9,0 V</output></label>
        <label class="ctl"><span><var>R</var><sub><var>A</var></sub></span><span class="sel"><select data-k="ra"><option>220</option><option>330</option><option>470</option></select> Ω</span><span></span></label>
        <label class="ctl"><span><var>R</var><sub><var>B</var></sub></span><span class="sel"><select data-k="rb"><option>220</option><option>330</option><option selected>470</option></select> Ω</span><span></span></label>
        <p class="ctl-result" data-o="i"></p>`, (el) => {
        const q = (s) => el.querySelector(s);
        const upd = () => {
          const u = +q('[data-k=u]').value, ra = +q('[data-k=ra]').value, rb = +q('[data-k=rb]').value;
          const iA = u / (ra + rb), mA = iA * 1000;
          m.userData.setDisplay({ display: mA.toFixed(2) });
          q('[data-o=u]').textContent = `${u.toFixed(1).replace('.', ',')} V`;
          q('[data-o=i]').innerHTML = `<var>I</var> = <var>U</var> / (<var>R</var><sub><var>A</var></sub> + <var>R</var><sub><var>B</var></sub>) = ${u.toFixed(1).replace('.', ',')} V / ${ra + rb} Ω = <b>${mA.toFixed(2).replace('.', ',')} mA</b>`;
          lU.set(`${u.toFixed(1).replace('.', ',').replace(',0', '')} V`);
          lA.set(`<var>R</var><sub><var>A</var></sub> = ${ra} Ω`); lB.set(`<var>R</var><sub><var>B</var></sub> = ${rb} Ω`);
          for (let i = 0; i < 4; i++) fl.setCurrent(i, mA / 13.04);
        };
        el.addEventListener('input', upd); upd();
      });
    },
  },

  // ============================================================ figure 11: resistance of a wire (interactive)
  wire: {
    view: { elev: 40, azim: 0, fov: 26, margin: 1.04, fixedBox: [[-0.75, 0, -1.55], [5.6, 1.2, 3.95]] },
    build(ctx) {
      const A = copperWire(2.5, 0.9, 11); A.position.set(0.25, 0.45, 0); ctx.root.add(A);
      const B = copperWire(4.72, 0.55, 29); B.position.set(0.25, 0.275, 2.95); ctx.root.add(B);
      const tA = ctx.label('Tråd A', V3(0.25, 1.4, -0.45), { cls: 'title', align: 'left' });
      const tB = ctx.label('Tråd B', V3(0.25, 1.1, 2.68), { cls: 'title', align: 'left' });
      const dimA = ctx.label('<var>L</var> = 10,00 cm', V3(1.5, 0.02, 0.95), { cls: 'tag', align: 'below' });
      const dimB = ctx.label('<var>L</var> = 18,86 cm', V3(2.6, 0.02, 3.6), { cls: 'tag', align: 'below' });
      const coA = ctx.callout('<var>A</var>', V3(0.25, 0.7, -0.1), V3(-0.25, 1.3, -0.6), 'above');
      const coB = ctx.callout('<var>A</var>', V3(0.25, 0.45, 2.9), V3(-0.25, 0.95, 2.45), 'above');
      // dimension lines |<->| under the wires
      const dimLine = () => {
        const m = plastic(C.muted, 0.6);
        const bar = mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 8), m, false); bar.rotation.z = Math.PI / 2;
        const t0 = mesh(new THREE.BoxGeometry(0.022, 0.022, 0.2), m, false), t1 = t0.clone();
        ctx.root.add(bar, t0, t1);
        return (Lc, z) => { bar.scale.y = Lc; bar.position.set(0.25 + Lc / 2, 0.012, z); t0.position.set(0.25, 0.012, z); t1.position.set(0.25 + Lc, 0.012, z); };
      };
      const dlA = dimLine(), dlB = dimLine();
      const fmt = (x, d = 2) => x.toFixed(d).replace('.', ',');
      ctx.controls(`
        <div class="wire-cards">
          <div class="wcard"><h4>Tråd A</h4><p><var>ρ</var> = 0,50 Ω·cm</p>
            <label class="ctl"><span><var>L</var></span><input type="range" min="2" max="20" step="0.01" value="10" data-k="la"><output data-o="la"></output></label>
            <label class="ctl"><span><var>A</var></span><input type="range" min="1" max="10" step="0.01" value="7.5" data-k="aa"><output data-o="aa"></output></label>
            <p class="r">resistans <b data-o="ra"></b></p></div>
          <div class="wcard"><h4>Tråd B</h4><p><var>ρ</var> = 0,50 Ω·cm</p>
            <label class="ctl"><span><var>L</var></span><input type="range" min="2" max="20" step="0.01" value="18.86" data-k="lb"><output data-o="lb"></output></label>
            <label class="ctl"><span><var>A</var></span><input type="range" min="1" max="10" step="0.01" value="2.76" data-k="ab"><output data-o="ab"></output></label>
            <p class="r">resistans <b data-o="rb"></b></p></div>
        </div>
        <button type="button" class="btn-reset" data-k="reset">Återställ värdena</button>`, (el) => {
        const q = (s) => el.querySelector(s);
        const upd = () => {
          for (const [k, obj, dim, dl, co, tl, z0] of [['a', A, dimA, dlA, coA, tA, 0], ['b', B, dimB, dlB, coB, tB, 2.95]]) {
            const L = +q(`[data-k=l${k}]`).value, Ar = +q(`[data-k=a${k}]`).value, R = 0.5 * L / Ar;
            const Lc = 0.25 * L, dc = 0.33 * Math.sqrt(Ar);
            obj.userData.set(Lc, dc); obj.position.y = dc / 2;
            q(`[data-o=l${k}]`).textContent = `${fmt(L)} cm`;
            q(`[data-o=a${k}]`).innerHTML = `${fmt(Ar)} cm²`;
            q(`[data-o=r${k}]`).textContent = `${R < 1 ? fmt(R, 3) : fmt(R, 2)} Ω`;
            dim.set(`<var>L</var> = ${fmt(L)} cm`);
            dl(Lc, z0 + dc / 2 + 0.3);
            dim.pos.set(0.25 + Lc / 2, 0.012, z0 + dc / 2 + 0.36);
            co.anchor.set(0.25, dc * 0.84, z0 - dc * 0.16);
            co.end.set(-0.35, dc + 0.12, z0 - dc * 0.5);
            tl.pos.set(0.25, dc + 0.55, z0 - dc * 0.5);
          }
        };
        el.addEventListener('input', upd);
        q('[data-k=reset]').addEventListener('click', () => {
          q('[data-k=la]').value = 10; q('[data-k=aa]').value = 7.5; q('[data-k=lb]').value = 18.86; q('[data-k=ab]').value = 2.76; upd();
        });
        upd();
      });
    },
  },

  // ============================================================ figure 12: the multimeter's parts and functions (clickable)
  'dmm-functions': {
    view: { elev: 6, azim: 0, fov: 22, margin: 1.0, fixedBox: [[-7.4, -1.75, -1], [7.4, 8.9, 1]], compactBox: [[-3.55, -0.95, -1], [3.55, 8.9, 1]], limits: { azim: 24, up: 10, down: 14 } },
    compact: { below: 770, ar: 0.78, legend: true, maxWidth: 440 },
    build(ctx) {
      const m = multimeter({ display: '1.500', unit: 'V', dial: 90 });
      m.position.set(0, 4.36, 0); ctx.root.add(m);
      const L = (v) => WP(m, v);
      const S = (x, y) => WP(m, V3(x, y, 1.0));
      const pos = m.userData.pos;
      const dc = '<span class="dc"></span>';
      const left = [
        [V3(-1.66, 2.42, 1.15), -1.66, 2.42, '<b>Display</b> – visar mätvärde och enhet'],
        [V3(-1.84, 1.04, 1.16), -1.84, 1.3, '<b>HOLD</b> – låser mätvärdet'],
        [pos.acv, -2.0, 0.62, '<b>V~</b> – växelspänning (AC)'],
        [pos.off, -2.0, -0.1, '<b>OFF</b> – avstängd'],
        [pos.dca, -2.0, -0.82, `<b>A${dc}</b> – likström (DC)`],
        [pos.aca, -2.0, -1.54, '<b>A~</b> – växelström (AC)'],
        [V3(-0.62, -1.7, 1.34), -2.0, -2.26, '<b>Vridomkopplare</b> – välj storhet'],
      ];
      const right = [
        [V3(1.84, 1.04, 1.16), 1.84, 1.3, '<b>RANGE / SELECT</b> – mätområde / funktion'],
        [pos.dcv, 2.0, 0.62, `<b>V${dc}</b> – likspänning (DC)`],
        [pos.mv, 2.0, 0.1, '<b>mV</b> – små spänningar'],
        [pos.ohm, 2.0, -0.42, '<b>Ω</b> – resistans'],
        [pos.cont, 2.0, -0.95, '<b>)))</b> – genomgångstest (pip)'],
        [pos.diode, 2.0, -1.48, '<svg class="dio" viewBox="0 0 14 12" aria-label="diod"><path d="M1 1v10l9-5z" fill="currentColor"/><path d="M11 1v10" stroke="currentColor" stroke-width="2"/></svg> – diodtest'],
      ];
      for (const [a, , ly, html] of left) ctx.callout(html, L(a), S(-2.95, ly), 'left', { wide: true });
      for (const [a, , ly, html] of right) ctx.callout(html, L(a), S(2.95, ly), 'right', { wide: true });
      const jx = ctx.compact ? [-2.9, -1.0, 1.0, 2.9] : [-5.15, -1.85, 1.85, 5.15];
      const jacks = [
        ['A', jx[0], '<b>10A</b><br>stor ström (max 10 A)<br><span class="red">röd sladd</span>'],
        ['mA', jx[1], '<b>mA µA</b><br>liten ström<br><span class="red">röd sladd</span>'],
        ['COM', jx[2], '<b>COM</b><br>gemensam anslutning<br>svart sladd'],
        ['V', jx[3], '<b>V Ω</b><br>spänning och resistans<br><span class="red">röd sladd</span>'],
      ];
      for (const [j, lx, html] of jacks) {
        const jx = m.userData.jacks[j].x, ey = j === 'A' || j === 'V' ? -4.62 : -4.48;
        ctx.callout(html, L(m.userData.jacks[j]), S(lx, -4.9), 'below', { via: [S(jx, ey), S(lx, ey)] });
      }
      // clickable rotary switch
      const MODES = {
        off: [150, { display: null }, 'OFF – avstängd'],
        acv: [120, { display: '230.0', unit: 'V', unitPx: 92, mode: 'AC' }, 'V~ – växelspänning (AC), t.ex. vägguttagets spänning'],
        dcv: [90, { display: '1.500', unit: 'V', unitPx: 92, mode: 'DC' }, 'V⎓ – likspänning (DC), här ett batteri på 1,5 V'],
        mv: [60, { display: '125.4', unit: 'mV', unitPx: 63, mode: 'DC' }, 'mV – små spänningar i millivolt'],
        ohm: [30, { display: '218.6', unit: 'Ω', unitPx: 92, mode: '' }, 'Ω – resistans, här motståndet <var>R</var><sub>1</sub> på 220 Ω'],
        cont: [0, { display: '0.4', unit: 'Ω', unitPx: 92, mode: '' }, '))) – genomgångstest: mätaren piper när kretsen är sluten'],
        diode: [-30, { display: '0.582', unit: 'V', unitPx: 92, mode: '' }, 'Diodtest – visar diodens framspänning'],
        dca: [180, { display: '1.50', unit: 'A', unitPx: 92, mode: 'DC' }, 'A⎓ – likström (DC); sladden i 10A eller mA'],
        aca: [210, { display: '0.00', unit: 'A', unitPx: 92, mode: 'AC' }, 'A~ – växelström (AC)'],
      };
      const dial = m.userData.dialGroup;
      let target = dial.rotation.z;
      ctx.tick((dt) => { dial.rotation.z += (target - dial.rotation.z) * Math.min(1, dt * 9); });
      const readout = ctx.controls('<p class="dmm-readout" aria-live="polite">Klicka på ett läge på vridomkopplaren för att vrida den.</p>');
      for (const [k, [deg, disp, text]] of Object.entries(MODES)) {
        ctx.hotspot(L(pos[k]), text.split(' – ')[0], () => {
          let d = THREE.MathUtils.degToRad(deg);
          while (d - target > Math.PI) d -= Math.PI * 2;
          while (target - d > Math.PI) d += Math.PI * 2;
          target = d;
          m.userData.setDisplay({ auto: disp.display !== null, ...disp });
          readout.querySelector('.dmm-readout').innerHTML = text;
        });
      }
    },
  },

  // ============================================================ figure 13: ammeter in series (pictorial)
  'ammeter-series': {
    view: { elev: 56, azim: 0, fov: 26, margin: 1.05 },
    build(ctx) {
      const b = cell(); b.rotation.y = Math.PI / 2; b.position.copy(P(0.6, 1.65, 0.42)); ctx.root.add(b);
      const lh = lampholder({ lit: true }); lh.position.copy(P(6.0, 1.08)); ctx.root.add(lh);
      const bp = WP(b, b.userData.plus), bm = WP(b, b.userData.minus), lr = WP(lh, lh.userData.r), ll = WP(lh, lh.userData.l);
      const w1 = twire(ctx, [bp, V3(bp.x, 0.06, bp.z - 0.45), P(0.6, 4.1, 0.06), P(2.3, 4.1, 0.06)]);
      const w2 = twire(ctx, [P(3.9, 4.1, 0.06), P(7.1, 4.1, 0.06), P(7.1, 1.06, 0.06), V3(lr.x + 0.3, 0.06, lr.z), lr]);
      const w3 = twire(ctx, [ll, V3(ll.x - 0.3, 0.06, ll.z), P(5.0, 1.06, 0.06), P(5.0, -0.45, 0.06), P(0.6, -0.45, 0.06), V3(bm.x, 0.06, bm.z + 0.45), bm]);
      const inBat = roundedPath([bm, bp], 0.01);
      const inLamp = roundedPath([lr, V3(lr.x, 0.8, lr.z), V3(ll.x, 0.8, ll.z), ll], 0.2);
      const { tops, edgeZ } = meterOnTable(ctx, 0.4, 3.1, 1.8, { display: '1.50', unit: 'A', dial: 180 }, [['A', C.leadred], ['COM', C.leadblack]]);
      const red = lead(ctx, tops.A, edgeZ, [P(1.7, 0.1, 0.06), P(1.7, 3.8, 0.06), P(2.3, 3.8, 0.06), P(2.3, 4.08, 0.07)], C.leadred);
      const black = lead(ctx, tops.COM, edgeZ, [P(4.5, 0.1, 0.06), P(4.5, 3.8, 0.06), P(3.9, 3.8, 0.06), P(3.9, 4.08, 0.07)], C.leadblack);
      for (const p of [P(2.3, 4.1, 0.08), P(3.9, 4.1, 0.08)]) { const c = mesh(new THREE.SphereGeometry(0.11, 20, 12), metal('#C3CBD3', 0.3)); c.position.copy(p); ctx.root.add(c); }
      ctx.flow([{ curve: inBat, current: 1.5 }, { curve: w1, current: 1.5 }, { curve: reversed(red), current: 1.5 }, { curve: black, current: 1.5 }, { curve: w2, current: 1.5 }, { curve: inLamp, current: 1.5 }, { curve: w3, current: 1.5 }], { k: 0.8, size: 0.078, spacing: 0.6 });
      arrow(ctx, [5.3, 4.38], [6.4, 4.38], [5.85, 4.64], 0.1);
      ctx.label('1 Ω', P(6.95, 2.3, 0.4), { cls: 'tag strong', align: 'left' });
    },
  },

  // ============================================================ figure 14: voltmeters in parallel (pictorial)
  'voltmeter-parallel': {
    view: { elev: 56, azim: 0, fov: 26, margin: 1.05 },
    build(ctx) {
      const b = cell(); b.rotation.y = Math.PI / 2; b.position.copy(P(2.9, 1.65, 0.42)); ctx.root.add(b);
      const lh = lampholder({ lit: true }); lh.position.copy(P(7.3, 1.08)); ctx.root.add(lh);
      const bp = WP(b, b.userData.plus), bm = WP(b, b.userData.minus), lr = WP(lh, lh.userData.r), ll = WP(lh, lh.userData.l);
      const w1 = twire(ctx, [bp, V3(bp.x, 0.06, bp.z - 0.45), P(2.9, 4.1, 0.06), P(8.4, 4.1, 0.06), P(8.4, 1.06, 0.06), V3(lr.x + 0.3, 0.06, lr.z), lr]);
      const w2 = twire(ctx, [ll, V3(ll.x - 0.3, 0.06, ll.z), P(6.3, 1.06, 0.06), P(6.3, -0.55, 0.06), P(2.9, -0.55, 0.06), V3(bm.x, 0.06, bm.z + 0.45), bm]);
      const inBat = roundedPath([bm, bp], 0.01);
      const inLamp = roundedPath([lr, V3(lr.x, 0.8, lr.z), V3(ll.x, 0.8, ll.z), ll], 0.2);
      const vb = meterOnTable(ctx, 0.4, 0.9, 1.95, { display: '1.50', unit: 'V', dial: 90 }, [['V', C.leadred], ['COM', C.leadblack]]);
      lead(ctx, vb.tops.V, vb.edgeZ, [P(1.5, 0.3, 0.06), P(2.12, 0.3, 0.06), P(2.12, 3.45, 0.06), P(2.82, 3.45, 0.07)], C.leadred);
      lead(ctx, vb.tops.COM, vb.edgeZ, [P(1.1, -0.05, 0.06), P(2.82, -0.05, 0.07)], C.leadblack);
      const vl = meterOnTable(ctx, 0.4, 4.75, 1.95, { display: '1.50', unit: 'V', dial: 90 }, [['V', C.leadred], ['COM', C.leadblack]]);
      lead(ctx, vl.tops.V, vl.edgeZ, [P(5.35, 0.3, 0.06), P(5.92, 0.3, 0.06), P(5.92, 4.02, 0.07)], C.leadred);
      lead(ctx, vl.tops.COM, vl.edgeZ, [P(4.95, -0.05, 0.06), P(6.22, -0.05, 0.07)], C.leadblack);
      for (const p of [P(2.9, 3.45, 0.08), P(2.9, -0.05, 0.08), P(5.92, 4.1, 0.08), P(6.3, -0.05, 0.08)]) { const c = mesh(new THREE.SphereGeometry(0.11, 20, 12), metal('#C3CBD3', 0.3)); c.position.copy(p); ctx.root.add(c); }
      ctx.flow([{ curve: inBat, current: 1.5 }, { curve: w1, current: 1.5 }, { curve: inLamp, current: 1.5 }, { curve: w2, current: 1.5 }], { k: 0.8, size: 0.078, spacing: 0.6 });
      ctx.label('över batteriet', P(0.9, -1.0, 0.05), { cls: 'note' });
      ctx.label('över lampan', P(4.75, -1.0, 0.05), { cls: 'note' });
    },
  },
};
