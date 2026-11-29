// Procedural 3D models of the lab equipment (units follow the PDF figures, roughly cm).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  C, BAND, canvasTex, drawLCD, multimeterFace, buttonLabel, drawPSUPanel, drawBreadboard, ROW,
  cellWrap, resistorTexture, letterDisc, glowTexture,
} from './tex.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

export const plastic = (color, rough = 0.55, extra = {}) =>
  cached(`p|${color}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra }));
export const metal = (color = '#C3CBD3', rough = 0.3) =>
  cached(`m|${color}|${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 1 }));

export function mesh(geo, mat, cast = true, receive = false) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}
const darker = (hex, f = 0.72) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();

// polyline with rounded corners as a curve (for wires, bent leads, cables)
export function roundedPath(points, radius = 0.15) {
  const pts = points.map((p) => (p.isVector3 ? p.clone() : V3(...p)));
  const path = new THREE.CurvePath();
  let prev = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (i < pts.length - 1) {
      const next = pts[i + 1];
      const d1 = p.clone().sub(prev); const l1 = d1.length(); d1.normalize();
      const d2 = next.clone().sub(p); const l2 = d2.length(); d2.normalize();
      const r = Math.min(radius, l1 * 0.5, l2 * 0.5);
      const a = p.clone().addScaledVector(d1, -r);
      const b = p.clone().addScaledVector(d2, r);
      if (prev.distanceTo(a) > 1e-5) path.add(new THREE.LineCurve3(prev.clone(), a));
      if (d1.dot(d2) < 0.9999 && r > 1e-5) path.add(new THREE.QuadraticBezierCurve3(a, p.clone(), b));
      else path.add(new THREE.LineCurve3(a, b));
      prev = b;
    } else path.add(new THREE.LineCurve3(prev.clone(), p.clone()));
  }
  return path;
}
export function tube(curve, radius, material, cast = true) {
  const segs = Math.max(12, Math.round(curve.getLength() * 24));
  return mesh(new THREE.TubeGeometry(curve, segs, radius, 10, false), material, cast, false);
}
export function cable(points, color, radius = 0.05, smooth = true) {
  const pts = points.map((p) => (p.isVector3 ? p.clone() : V3(...p)));
  const curve = smooth ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : roundedPath(pts, 0.25);
  const m = tube(curve, radius, plastic(color, 0.42));
  m.userData.curve = curve;
  return m;
}

// ------------------------------------------------------------------ digital multimeter (front faces +z, top of the meter is +y)
export function multimeter(options = {}) {
  const o = { display: '0.000', unit: 'V', unitPx: 92, mode: 'DC', auto: true, dial: 90, cells: 4, ...options };
  const g = new THREE.Group(); g.name = 'multimeter';
  const D = 2.0, zf = D / 2;
  g.add(mesh(new RoundedBoxGeometry(5.0, 8.62, D, 4, 0.3), plastic(C.mmholster, 0.62)));
  const face = mesh(new THREE.PlaneGeometry(4.3, 7.9), new THREE.MeshStandardMaterial({ map: multimeterFace(), roughness: 0.55, alphaTest: 0.5 }), false, true);
  face.position.z = zf + 0.004; g.add(face);
  const bezel = mesh(new RoundedBoxGeometry(3.7, 1.95, 0.14, 3, 0.1), plastic(C.mmbezel, 0.38));
  bezel.position.set(0, 2.425, zf + 0.07); g.add(bezel);
  const lcd = canvasTex(664, 320, (ctx, w, h) => drawLCD(ctx, w, h, o));
  const glass = mesh(new THREE.PlaneGeometry(3.32, 1.6), new THREE.MeshStandardMaterial({ map: lcd, roughness: 0.28 }), false, false);
  glass.position.set(0, 2.42, zf + 0.142); g.add(glass);
  [[-1.3, 'HOLD'], [0, 'RANGE'], [1.3, 'SELECT']].forEach(([x, t]) => {
    const b = mesh(new RoundedBoxGeometry(1.08, 0.4, 0.16, 3, 0.07), plastic(C.mmbutton, 0.5));
    b.position.set(x, 1.04, zf + 0.08); g.add(b);
    const l = mesh(new THREE.PlaneGeometry(1.0, 0.37), new THREE.MeshBasicMaterial({ map: buttonLabel(t), transparent: true }), false);
    l.position.set(x, 1.04, zf + 0.162); g.add(l);
  });
  // rotary switch
  const knob = new THREE.Group(); knob.position.set(0, -0.95, zf); g.add(knob);
  const kc = mesh(new THREE.CylinderGeometry(1.02, 1.06, 0.34, 64), plastic(C.mmknob, 0.42));
  kc.rotation.x = Math.PI / 2; kc.position.z = 0.17; knob.add(kc);
  const rot = new THREE.Group(); rot.position.z = 0.34; knob.add(rot);
  const grip = mesh(new RoundedBoxGeometry(1.8, 0.48, 0.2, 3, 0.09), plastic('#1E2933', 0.5));
  grip.position.z = 0.08; rot.add(grip);
  const ptr = mesh(new THREE.BoxGeometry(0.44, 0.075, 0.02), plastic('#FFFFFF', 0.4), false);
  ptr.position.set(0.58, 0, 0.191); rot.add(ptr);
  rot.rotation.z = THREE.MathUtils.degToRad(o.dial);
  // input jacks
  const jacks = {};
  [[-1.5, 'A', C.jackred], [-0.5, 'mA', C.jackred], [0.5, 'COM', C.jackblack], [1.5, 'V', C.jackred]].forEach(([x, k, col]) => {
    const ring = mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.12, 40), plastic(col, 0.4));
    ring.rotation.x = Math.PI / 2; ring.position.set(x, -3.35, zf + 0.06); g.add(ring);
    const hole = mesh(new THREE.CircleGeometry(0.15, 32), plastic(C.jackhole, 0.9), false);
    hole.position.set(x, -3.35, zf + 0.1215); g.add(hole);
    jacks[k] = V3(x, -3.35, zf + 0.12);
  });
  const deg = (a, r) => V3(r * Math.cos((a * Math.PI) / 180), -0.95 + r * Math.sin((a * Math.PI) / 180), zf);
  g.userData = {
    jacks,
    display: V3(0, 2.42, zf + 0.15),
    pos: { off: deg(150, 1.62), acv: deg(120, 1.6), dcv: deg(90, 1.57), mv: deg(60, 1.6), ohm: deg(30, 1.6), cont: deg(0, 1.66), diode: deg(-30, 1.62), dca: deg(180, 1.64), aca: deg(210, 1.62) },
    dialGroup: rot,
    options: o,
    setDisplay(next) { Object.assign(o, next); lcd.userData.redraw((ctx, w, h) => drawLCD(ctx, w, h, o)); },
  };
  return g;
}

// banana plug sitting in a jack (meter-local): a short coloured sleeve
export function plugInJack(color) {
  const g = new THREE.Group();
  const s = mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.55, 28), plastic(color, 0.45));
  s.rotation.x = Math.PI / 2; s.position.z = 0.27; g.add(s);
  const c = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 28), plastic(darker(color), 0.45));
  c.rotation.x = Math.PI / 2; c.position.z = 0.05; g.add(c);
  g.userData.top = V3(0, 0, 0.55);
  return g;
}

// ------------------------------------------------------------------ test probe: tip at the origin, handle along +y
export function probe(color = C.leadred) {
  const g = new THREE.Group();
  const tip = mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.46, 12), metal('#CBD2D8', 0.22)); tip.position.y = 0.24; g.add(tip);
  const guard = mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.12, 28), plastic(darker(color), 0.5)); guard.position.y = 0.5; g.add(guard);
  const handle = mesh(new THREE.CylinderGeometry(0.095, 0.095, 1.05, 28), plastic(color, 0.42)); handle.position.y = 1.055; g.add(handle);
  const relief = mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.18, 16), plastic(darker(color, 0.6), 0.5)); relief.position.y = 1.65; g.add(relief);
  g.userData.cable = V3(0, 1.74, 0);
  return g;
}

// ------------------------------------------------------------------ axial resistor with colour bands (axis along x, centred)
const RES_PROFILE = [[0, -0.75], [0.17, -0.748], [0.235, -0.725], [0.258, -0.68], [0.262, -0.62], [0.26, -0.55], [0.24, -0.49], [0.215, -0.45],
  [0.202, -0.41], [0.2, -0.38], [0.2, 0.38], [0.202, 0.41], [0.215, 0.45], [0.24, 0.49], [0.26, 0.55], [0.262, 0.62], [0.258, 0.68], [0.235, 0.725], [0.17, 0.748], [0, 0.75]];
const vAt = (y) => {
  for (let j = 0; j < RES_PROFILE.length - 1; j++) {
    const [, y0] = RES_PROFILE[j], [, y1] = RES_PROFILE[j + 1];
    if (y >= y0 && y <= y1) return (j + (y - y0) / (y1 - y0)) / (RES_PROFILE.length - 1);
  }
  return y < 0 ? 0 : 1;
};
const BAND_X = [-0.56, -0.345, -0.13, 0.5];
export function resistor({ bands = ['red', 'red', 'brown', 'gold'], lead = 0.6, bend = null, leadRadius = 0.022 } = {}) {
  const g = new THREE.Group();
  const key = bands.join('-');
  const tex = cached(`rtex|${key}`, () => resistorTexture(bands.map((b, i) => [vAt(BAND_X[i] - 0.055), vAt(BAND_X[i] + 0.055), BAND[b]])));
  const mat = cached(`rmat|${key}`, () => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
  const body = mesh(cached('rgeo', () => new THREE.LatheGeometry(RES_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 48)), mat);
  body.rotation.z = -Math.PI / 2;
  g.add(body);
  const lm = metal('#B9C1C9', 0.3);
  if (bend) {
    // bent down into breadboard holes: bend = { span, drop }
    for (const s of [-1, 1]) g.add(tube(roundedPath([[s * 0.74, 0, 0], [s * bend.span / 2, 0, 0], [s * bend.span / 2, -bend.drop, 0]], 0.07), leadRadius, lm));
    g.userData.ends = [V3(-bend.span / 2, -bend.drop, 0), V3(bend.span / 2, -bend.drop, 0)];
  } else {
    for (const s of [-1, 1]) {
      const l = mesh(new THREE.CylinderGeometry(leadRadius, leadRadius, lead, 10), lm);
      l.rotation.z = Math.PI / 2; l.position.x = s * (0.74 + lead / 2); g.add(l);
    }
    g.userData.ends = [V3(-0.74 - lead, 0, 0), V3(0.74 + lead, 0, 0)];
  }
  return g;
}

// ------------------------------------------------------------------ 5 mm LED, standing on its legs (origin = underside of flange)
export function led({ lit = true, legs = 1.4, icon = false, cshort = 0.25, legSpread = 0.15 } = {}) {
  const g = new THREE.Group();
  const red = new THREE.MeshPhysicalMaterial({
    color: C.ledred, roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.9,
    emissive: lit ? new THREE.Color('#FF2A1A') : new THREE.Color('#000000'), emissiveIntensity: lit ? 1.6 : 0,
  });
  const flange = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.13, 40), plastic(darker(C.ledred, 0.7), 0.35)); flange.position.y = 0.065; g.add(flange);
  const body = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.53, 40, 1, true), red); body.position.y = 0.395; g.add(body);
  const dome = mesh(new THREE.SphereGeometry(0.3, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), red); dome.position.y = 0.66; g.add(dome);
  const inner = plastic('#3a0d0b', 0.6);
  const post = mesh(new THREE.BoxGeometry(0.06, 0.37, 0.04), inner); post.position.set(-0.11, 0.31, 0); g.add(post);
  const anvil = mesh(new THREE.BoxGeometry(0.14, 0.33, 0.05), inner); anvil.position.set(0.12, 0.29, 0); g.add(anvil);
  const lm = metal('#B9C1C9', 0.3);
  const r = 0.025;
  if (icon) {
    g.add(tube(roundedPath([[-0.11, 0, 0], [-0.11, -legs, 0]], 0.05), r, lm));
    g.add(tube(roundedPath([[0.11, 0, 0], [0.11, -legs + cshort, 0]], 0.05), r, lm));
    g.userData.anode = V3(-0.11, -legs, 0); g.userData.cathode = V3(0.11, -legs + cshort, 0);
  } else {
    g.add(tube(roundedPath([[-0.11, 0, 0], [-0.11, -0.28, 0], [-legSpread, -0.4, 0], [-legSpread, -legs, 0]], 0.04), r, lm));
    g.add(tube(roundedPath([[0.11, 0, 0], [0.11, -legs + cshort, 0], [legSpread, -legs + cshort - 0.1, 0], [legSpread, -legs, 0]], 0.04), r, lm));
    g.userData.anode = V3(-legSpread, -legs, 0); g.userData.cathode = V3(legSpread, -legs, 0);
  }
  if (lit) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: cached('ledglow', () => glowTexture('rgba(255,90,70,0.95)', 'rgba(255,40,30,0.35)')), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow.scale.set(1.9, 1.9, 1); glow.position.y = 0.6; g.add(glow);
  }
  g.userData.top = V3(0, 0.96, 0);
  return g;
}

// ------------------------------------------------------------------ breadboard: origin = top-left corner of the top surface, +x right, +z towards the viewer
export function breadboard({ cols = 18, half = false } = {}) {
  const W = 0.3 * (cols + 3), D = half ? 2.95 : 5.6, H = 0.32, S = 160;
  const g = new THREE.Group();
  const top = canvasTex(Math.round(W * S), Math.round(D * S), (ctx) => drawBreadboard(ctx, cols, D, S));
  const side = plastic('#E7E8E3', 0.78);
  const topMat = new THREE.MeshStandardMaterial({ map: top, roughness: 0.72 });
  const box = mesh(new THREE.BoxGeometry(W, H, D), [side, side, topMat, side, side, side], true, true);
  box.position.set(W / 2, -H / 2, D / 2); g.add(box);
  const hole = (c, r) => V3(0.3 * (c + 1), 0, -ROW[r]);
  const hlMat = cached('hl', () => new THREE.MeshBasicMaterial({ color: C.teal, transparent: true, opacity: 0.28, depthWrite: false }));
  const highlight = (x0, z0, x1, z1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), hlMat);
    m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.004, (z0 + z1) / 2); g.add(m);
  };
  g.userData = {
    W, D, hole,
    strip: (c) => { const x = 0.3 * (c + 1); highlight(x - 0.13, -ROW.a - 0.15, x + 0.13, -ROW.e + 0.15); },
    rail: (c0, c1, r) => highlight(0.3 * (c0 + 1) - 0.15, -ROW[r] - 0.14, 0.3 * (c1 + 1) + 0.15, -ROW[r] + 0.14),
  };
  return g;
}

// jumper wire on the breadboard between holes, hopping above the board
export function jumper(points, color) {
  const g = new THREE.Group();
  const pts = points.map((p) => (p.isVector3 ? p.clone() : V3(...p)));
  const lifted = [pts[0].clone().setY(-0.1), ...pts.map((p, i) => p.clone().setY(i === 0 || i === pts.length - 1 ? 0.16 : 0.16)), pts[pts.length - 1].clone().setY(-0.1)];
  g.add(tube(roundedPath(lifted, 0.09), 0.045, plastic(color, 0.45)));
  for (const p of [pts[0], pts[pts.length - 1]]) {
    const pin = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), metal('#C3CBD3', 0.3)); pin.position.set(p.x, 0.05, p.z); g.add(pin);
  }
  return g;
}

// ------------------------------------------------------------------ bench power supply (front faces +z, bottom at y = 0)
export function psu({ volt = '9.00', amp = '0.00' } = {}) {
  const g = new THREE.Group();
  const H = 2.33, Dp = 2.6, zf = Dp / 2;
  const box = mesh(new RoundedBoxGeometry(3.8, H, Dp, 4, 0.14), plastic(C.psucase, 0.5), true, true); box.position.y = H / 2; g.add(box);
  const panelTex = canvasTex(700, 404, (ctx, w, h) => drawPSUPanel(ctx, w, h, { volt, amp }));
  const panel = mesh(new THREE.PlaneGeometry(3.5, 2.02), new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.45 }), false);
  panel.position.set(0, H / 2 + 0.0, zf + 0.003); g.add(panel);
  const yc = H / 2;
  for (const kx of [-1.15, -0.35]) {
    const k = mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.26, 40), plastic('#C8D0D8', 0.4)); k.rotation.x = Math.PI / 2; k.position.set(kx, yc - 0.47, zf + 0.13); g.add(k);
    const mark = mesh(new THREE.BoxGeometry(0.04, 0.2, 0.02), plastic('#FFFFFF', 0.5), false); mark.position.set(kx + 0.06, yc - 0.47 + 0.08, zf + 0.27); mark.rotation.z = -0.35; g.add(mark);
  }
  const anchors = {};
  [[0.62, C.jackred, 'plus'], [1.32, C.jackblack, 'minus']].forEach(([x, col, k]) => {
    const post = mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.3, 32), plastic(col, 0.4)); post.rotation.x = Math.PI / 2; post.position.set(x, yc - 0.46, zf + 0.15); g.add(post);
    const stud = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.18, 16), metal()); stud.rotation.x = Math.PI / 2; stud.position.set(x, yc - 0.46, zf + 0.38); g.add(stud);
    anchors[k] = V3(x, yc - 0.46, zf + 0.45);
  });
  for (const [x, z] of [[-1.6, -1.0], [1.6, -1.0], [-1.6, 1.0], [1.6, 1.0]]) {
    const f = mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.06, 16), plastic('#2B3238', 0.8)); f.position.set(x, 0.03, z); g.add(f);
  }
  g.userData = anchors;
  return g;
}

// ------------------------------------------------------------------ AA cell, axis along x, + at +x
export function cell({ label = '1,5 V' } = {}) {
  const g = new THREE.Group();
  const holder = new THREE.Group(); holder.rotation.z = -Math.PI / 2; holder.position.x = -0.04; g.add(holder);
  const body = mesh(new THREE.CylinderGeometry(0.42, 0.42, 2.02, 48), [
    new THREE.MeshStandardMaterial({ map: cached(`cw|${label}`, () => cellWrap(label)), roughness: 0.35 }),
    metal('#AEB8C2', 0.35), metal('#AEB8C2', 0.35)]);
  body.rotation.y = Math.PI; holder.add(body);
  const nub = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.14, 24), metal('#C3CBD3', 0.25)); nub.rotation.z = -Math.PI / 2; nub.position.x = 1.03; g.add(nub);
  g.userData = { plus: V3(1.1, 0, 0), minus: V3(-1.06, 0, 0) };
  return g;
}

// ------------------------------------------------------------------ lamp in a holder with screw terminals left/right
export function lampholder({ lit = true } = {}) {
  const g = new THREE.Group();
  const base = mesh(new RoundedBoxGeometry(1.6, 0.36, 0.9, 3, 0.06), plastic(C.mmknob, 0.5), true, true); base.position.y = 0.18; g.add(base);
  for (const x of [-0.56, 0.56]) {
    const s = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 24), metal()); s.position.set(x, 0.4, 0); g.add(s);
    const slot = mesh(new THREE.BoxGeometry(0.15, 0.02, 0.03), plastic('#333b44', 0.6), false); slot.position.set(x, 0.445, 0); g.add(slot);
  }
  const collar = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 32), metal('#B3BCC5', 0.35)); collar.position.y = 0.47; g.add(collar);
  const bulb = new THREE.Group(); bulb.position.y = 0.44; g.add(bulb);
  const screw = mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.46, 32), metal('#C2CAD2', 0.3)); screw.position.y = 0.39; bulb.add(screw);
  for (const y of [0.26, 0.38, 0.5]) { const ring = mesh(new THREE.TorusGeometry(0.27, 0.025, 8, 32), metal('#9AA4AE', 0.35)); ring.rotation.x = Math.PI / 2; ring.position.y = y; bulb.add(ring); }
  const prof = [[0.27, 0.62], [0.29, 0.72], [0.4, 0.86], [0.53, 1.0], [0.6, 1.15], [0.62, 1.3], [0.6, 1.46], [0.53, 1.62], [0.4, 1.75], [0.22, 1.86], [0.0, 1.92]];
  const glass = mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 48),
    new THREE.MeshPhysicalMaterial({ color: '#FFF9E6', transparent: true, opacity: lit ? 0.42 : 0.25, roughness: 0.05, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false,
      emissive: lit ? new THREE.Color('#FFE7A0') : new THREE.Color('#000'), emissiveIntensity: lit ? 0.35 : 0 }), false);
  bulb.add(glass);
  const wm = metal('#9AA5B1', 0.4);
  bulb.add(tube(roundedPath([[-0.1, 0.62, 0], [-0.2, 1.22, 0]]), 0.012, wm));
  bulb.add(tube(roundedPath([[0.1, 0.62, 0], [0.2, 1.22, 0]]), 0.012, wm));
  const coil = []; for (let i = 0; i <= 80; i++) { const t = i / 80; coil.push(V3(-0.2 + 0.4 * t, 1.24 + 0.05 * Math.sin(t * Math.PI * 16), 0.05 * Math.cos(t * Math.PI * 16))); }
  bulb.add(tube(new THREE.CatmullRomCurve3(coil), 0.014, new THREE.MeshStandardMaterial({ color: '#E07A10', emissive: lit ? '#FFB347' : '#000', emissiveIntensity: lit ? 3 : 0 }), false));
  if (lit) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: cached('lampglow', () => glowTexture('rgba(255,236,170,0.95)', 'rgba(255,210,110,0.35)')), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow.scale.set(2.6, 2.6, 1); glow.position.y = 1.28; bulb.add(glow);
  }
  g.userData = { l: V3(-0.56, 0.42, 0), r: V3(0.56, 0.42, 0) };
  return g;
}

// ------------------------------------------------------------------ copper wire (axis along x, from 0 to L) with atoms inside
export function copperWire(L, d, seed = 7) {
  const g = new THREE.Group();
  const cyl = mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 64, 1, true), new THREE.MeshPhysicalMaterial({ color: C.copper, metalness: 0.55, roughness: 0.28, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }), false);
  cyl.rotation.z = -Math.PI / 2; g.add(cyl);
  const capMat = new THREE.MeshStandardMaterial({ color: '#E2A77A', metalness: 0.5, roughness: 0.35 });
  const cap = mesh(new THREE.CircleGeometry(0.5, 64), capMat, false); cap.rotation.y = -Math.PI / 2; g.add(cap);
  const atoms = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), plastic('#6B3A1E', 0.5), 400);
  g.add(atoms);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pts = Array.from({ length: 400 }, () => { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.42; return [rnd(), Math.cos(a) * r, Math.sin(a) * r]; });
  const m4 = new THREE.Matrix4();
  g.userData.set = (Lc, dc) => {
    cyl.scale.set(dc, Lc, dc); cyl.position.x = Lc / 2;
    cap.scale.set(dc, dc, 1); cap.position.x = 0.001;
    const count = Math.min(400, Math.round(Lc * dc * dc * 26 + 6));
    atoms.count = count;
    for (let i = 0; i < count; i++) {
      const [u, y, z] = pts[i];
      m4.makeScale(0.03, 0.03, 0.03).setPosition(0.05 + u * (Lc - 0.1), y * dc, z * dc);
      atoms.setMatrixAt(i, m4);
    }
    atoms.instanceMatrix.needsUpdate = true;
  };
  g.userData.set(L, d);
  return g;
}

// ------------------------------------------------------------------ 3D circuit-board parts (schematic in 3D; the board is the x–z plane, y up)
export function board(w, d, x0 = 0, z0 = 0) {
  const b = mesh(new RoundedBoxGeometry(w, 0.14, d, 3, 0.07), plastic('#FBFCFD', 0.65), false, true);
  b.position.set(x0 + w / 2, -0.07, z0 + d / 2);
  return b;
}
// IEC resistor block between two points on the board (axis along the segment)
export function resBlock(a, b, { len = 1.1, wid = 0.38, fill = '#FFFFFF' } = {}) {
  const g = new THREE.Group();
  const dir = b.clone().sub(a); const mid = a.clone().add(b).multiplyScalar(0.5);
  const dark = mesh(new RoundedBoxGeometry(len, 0.2, wid, 2, 0.03), plastic(C.ink, 0.5)); dark.position.y = 0.1; g.add(dark);
  const top = mesh(new RoundedBoxGeometry(len - 0.08, 0.21, wid - 0.08, 2, 0.02), plastic(fill, 0.55)); top.position.y = 0.1; g.add(top);
  g.position.copy(mid);
  g.rotation.y = -Math.atan2(dir.z, dir.x);
  return g;
}
// IEC cell symbol: long thin plate (+) and short thick plate (-) across the wire; dir = unit vector from - to +
export function batteryBlock(center, dir) {
  const g = new THREE.Group();
  const ink = plastic(C.ink, 0.5);
  const longP = mesh(new THREE.BoxGeometry(0.07, 0.13, 0.95), ink); longP.position.set(0.09, 0.065, 0); g.add(longP);
  const shortP = mesh(new THREE.BoxGeometry(0.17, 0.13, 0.5), ink); shortP.position.set(-0.11, 0.065, 0); g.add(shortP);
  g.position.copy(center);
  g.rotation.y = -Math.atan2(dir.z, dir.x);
  return g;
}
export function meterBlock(center, letter) {
  const g = new THREE.Group();
  const top = new THREE.MeshStandardMaterial({ map: cached(`ld|${letter}`, () => letterDisc(letter)), roughness: 0.5 });
  const disc = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.16, 48), [plastic('#FFFFFF', 0.5), top, plastic('#FFFFFF', 0.5)]); disc.position.y = 0.08; disc.rotation.y = Math.PI / 2; g.add(disc);
  const rim = mesh(new THREE.TorusGeometry(0.4, 0.04, 10, 48), plastic(C.ink, 0.5)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.16; g.add(rim);
  g.position.copy(center);
  return g;
}
export function dot(p, r = 0.085) { const m = mesh(new THREE.SphereGeometry(r, 20, 12), plastic(C.ink, 0.45)); m.position.copy(p); return m; }
export function terminalRing(p) {
  const g = new THREE.Group();
  const t = mesh(new THREE.TorusGeometry(0.1, 0.035, 10, 32), plastic(C.ink, 0.45)); t.rotation.x = Math.PI / 2; g.add(t);
  const c = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 24), plastic('#FFFFFF', 0.5)); g.add(c);
  g.position.copy(p).setY(p.y + 0.035);
  return g;
}
export function slab(x0, z0, x1, z1, color, opacity = 0.35) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new RoundedBoxGeometry(x1 - x0, 0.02, z1 - z0, 2, 0.01), new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.8, depthWrite: false }));
  m.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2); g.add(m);
  const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]].map(([x, z]) => V3(x, 0.03, z));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color, dashSize: 0.12, gapSize: 0.08 }));
  line.computeLineDistances(); g.add(line);
  return g;
}

// ------------------------------------------------------------------ current: dots moving along curves, speed proportional to the current
export class Flow {
  constructor(parent, routes, { spacing = 0.46, k = 1.6, size = 0.052, color = C.current } = {}) {
    this.k = k; this.items = [];
    let total = 0;
    for (const r of routes) {
      const L = r.curve.getLength(); const n = Math.max(1, Math.floor(L / spacing));
      this.items.push({ curve: r.curve, L, n, step: L / n, speed: k * r.current, off: 0 });
      total += n;
    }
    this.mesh = new THREE.InstancedMesh(cached(`fs|${size}`, () => new THREE.SphereGeometry(size, 14, 10)), new THREE.MeshBasicMaterial({ color }), Math.max(1, total));
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
    this.m = new THREE.Matrix4(); this.v = new THREE.Vector3();
    this.update(0);
  }
  setCurrent(i, current) { this.items[i].speed = this.k * current; }
  update(dt) {
    let idx = 0;
    for (const it of this.items) {
      it.off = (it.off + it.speed * dt) % it.step;
      for (let j = 0; j < it.n; j++) {
        const s = (it.off + j * it.step) / it.L;
        it.curve.getPointAt(Math.min(0.99999, s), this.v);
        this.m.makeTranslation(this.v.x, this.v.y, this.v.z);
        this.mesh.setMatrixAt(idx++, this.m);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export { V3 };
