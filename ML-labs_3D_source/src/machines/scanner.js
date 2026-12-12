// A modern cart ultrasound scanner with shear-wave elastography, for ML-labb 3. Units: metres; the user stands at +z.
// The monitor shows a live liver scan: a shear wave crosses the measurement box at the speed c that follows
// from the stiffness, E = 3ρc². "Measure stiffness" runs three livers: healthy, the group's spring, and cirrhosis.
import { THREE, mat, slab, canvasTexture, smoothstep } from './studio.js';

const RHO = 1000;
const fmt = (x, d = 2) => (Math.abs(x) < 1e-9 ? 0 : x).toFixed(d);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// stiffness classes used for the liver (kPa)
const cls = (E) => (E < 6 ? ['Normal', '#5fd38a'] : E < 8 ? ['Borderline', '#e8d35a'] : E < 12.5 ? ['Fibrosis range', '#ff9a3c'] : ['Cirrhosis range', '#ff5a5a']);
// elastography colours: soft blue → green → yellow → red, over 0–20 kPa
function stiffColor(E, a = 1) {
  const t = Math.min(1, Math.max(0, E / 20));
  const stops = [[0, [40, 90, 255]], [0.3, [40, 200, 255]], [0.5, [60, 220, 120]], [0.7, [250, 220, 60]], [1, [255, 60, 60]]];
  let i = 0;
  while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
  const [t0, c0] = stops[i], [t1, c1] = stops[i + 1], u = (t - t0) / (t1 - t0);
  const c = c0.map((v, k) => Math.round(v + (c1[k] - v) * u));
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

// ---------------------------------------------------------------- the monitor picture
function makeMonitor() {
  const W = 1024, H = 640;
  const M = canvasTexture(W, H);
  const g = M.g;
  // the B-mode image (speckle in a fan) is drawn once
  const bm = document.createElement('canvas');
  bm.width = W; bm.height = H;
  const b = bm.getContext('2d');
  const ax = 330, ay = 70, r0 = 46, r1 = 540, half = 0.62;
  b.fillStyle = '#000'; b.fillRect(0, 0, W, H);
  b.save();
  b.beginPath(); b.arc(ax, ay, r1, Math.PI / 2 - half, Math.PI / 2 + half); b.arc(ax, ay, r0, Math.PI / 2 + half, Math.PI / 2 - half, true); b.closePath(); b.clip();
  let s = 5;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26000; i++) {
    const r = r0 + rnd() * (r1 - r0), a = Math.PI / 2 + (rnd() * 2 - 1) * half;
    const x = ax + Math.cos(a) * r, y = ay + Math.sin(a) * r;
    const depth = (r - r0) / (r1 - r0);
    const bright = 40 + 120 * Math.exp(-((depth - 0.42) ** 2) / 0.12) * (0.4 + rnd());
    b.fillStyle = `rgba(${bright},${bright},${bright * 1.02},0.55)`;
    b.fillRect(x, y, 2 + rnd() * 3, 1.5 + rnd() * 1.5);
  }
  // capsule of the liver (a bright curved line) and a vessel (a dark circle)
  b.strokeStyle = 'rgba(230,230,235,.75)'; b.lineWidth = 4;
  b.beginPath(); b.arc(ax, ay - 380, 520, Math.PI / 2 - 0.5, Math.PI / 2 + 0.5); b.stroke();
  b.fillStyle = 'rgba(0,0,0,.85)'; b.beginPath(); b.ellipse(ax - 120, 420, 34, 26, 0.2, 0, 7); b.fill();
  b.restore();
  // depth scale
  b.fillStyle = 'rgba(200,210,225,.7)'; b.font = '500 18px "Fira Sans", system-ui, sans-serif';
  for (let cm = 0; cm <= 12; cm += 2) { const y = ay + r0 + ((r1 - r0) * cm) / 12; b.fillRect(ax + 300, y, 12, 2); b.fillText(`${cm}`, ax + 318, y + 6); }
  const font = (w, px) => `${w} ${px}px "Fira Sans", system-ui, sans-serif`;
  const roi = { x: ax - 105, y: ay + 170, w: 210, h: 130 };

  const draw = (st) => {
    g.drawImage(bm, 0, 0);
    // top bar
    g.fillStyle = 'rgba(200,210,225,.75)'; g.font = font(500, 20); g.textAlign = 'left';
    g.fillText('LIVER · SHEAR WAVE ELASTOGRAPHY · C5-1 · 3.5 MHz · D 12 cm', 24, 34);
    // the stiffness map in the box, and the shear wave crossing it
    g.save();
    g.beginPath(); g.rect(roi.x, roi.y, roi.w, roi.h); g.clip();
    for (let i = 0; i < 26; i++) for (let j = 0; j < 16; j++) {
      const e = st.E * (0.86 + 0.28 * Math.abs(Math.sin(i * 1.7 + j * 2.3)));
      g.fillStyle = stiffColor(e, 0.55);
      g.fillRect(roi.x + i * 8.1, roi.y + j * 8.2, 8.2, 8.3);
    }
    if (st.wave >= 0) {
      const x = roi.x + st.wave * roi.w;
      const gr = g.createLinearGradient(x - 46, 0, x + 6, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.85, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(x - 46, roi.y, 52, roi.h);
      g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(x - 2, roi.y, 3, roi.h);
    }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.setLineDash([8, 6]);
    g.strokeRect(roi.x, roi.y, roi.w, roi.h); g.setLineDash([]);
    // push marker: the probe's push pulse along the centre line
    if (st.push > 0) { g.fillStyle = `rgba(255,214,120,${0.7 * st.push})`; g.fillRect(ax - 3, ay + r0, 6, roi.y + roi.h - ay - r0); }
    // results panel
    const px = 720;
    g.fillStyle = 'rgba(16,22,33,.96)'; g.fillRect(px, 0, W - px, H);
    g.fillStyle = 'rgba(105,210,255,.95)'; g.font = font(600, 19); g.fillText('MEASUREMENT', px + 26, 62);
    g.fillStyle = '#fff'; g.font = font(500, 24); g.fillText(st.label, px + 26, 98);
    g.fillStyle = 'rgba(200,210,225,.7)'; g.font = font(500, 18); g.fillText('Shear wave speed  c', px + 26, 152);
    g.fillStyle = '#fff'; g.font = font(600, 50); g.fillText(`${fmt(st.c)} m/s`, px + 26, 204);
    g.fillStyle = 'rgba(200,210,225,.7)'; g.font = font(500, 18); g.fillText('Stiffness  E = 3ρc²', px + 26, 256);
    g.fillStyle = '#fff'; g.font = font(600, 50); g.fillText(`${fmt(st.E, 1)} kPa`, px + 26, 308);
    const [name, col] = cls(st.E);
    g.fillStyle = col; g.font = font(600, 24); g.fillText(name, px + 26, 352);
    // scale 0–20 kPa with the class bands and a marker
    const sx = px + 26, sw = W - px - 52, sy = 386;
    for (const [a, z, c] of [[0, 6, '#5fd38a'], [6, 8, '#e8d35a'], [8, 12.5, '#ff9a3c'], [12.5, 20, '#ff5a5a']]) { g.fillStyle = c; g.fillRect(sx + (a / 20) * sw, sy, ((z - a) / 20) * sw, 12); }
    const mx = sx + (Math.min(20, st.E) / 20) * sw;
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(mx, sy - 4); g.lineTo(mx - 9, sy - 18); g.lineTo(mx + 9, sy - 18); g.fill();
    g.fillStyle = 'rgba(200,210,225,.7)'; g.font = font(500, 16);
    for (const v of [0, 6, 8, 12.5, 20]) { g.textAlign = v === 0 ? 'left' : v === 20 ? 'right' : 'center'; g.fillText(`${v}`, sx + (v / 20) * sw, sy + 34); }
    g.textAlign = 'left';
    g.fillStyle = 'rgba(200,210,225,.55)'; g.font = font(400, 17);
    g.fillText(st.note || 'Wave slowed down 100 times', px + 26, 470);
    g.fillText('ρ = 1000 kg/m³', px + 26, 498);
    // history of the three livers
    (st.hist || []).forEach((h, i) => { g.fillStyle = 'rgba(200,210,225,.75)'; g.fillText(`${h.label}: ${fmt(h.E, 1)} kPa`, px + 26, 552 + i * 26); });
    M.tex.needsUpdate = true;
  };
  return { tex: M.tex, draw, roi, W, H };
}

function makeTouch() {
  const T = canvasTexture(640, 400);
  const g = T.g;
  g.fillStyle = '#070b12'; g.fillRect(0, 0, 640, 400);
  const btn = (x, y, w, h, label, on, col) => {
    g.beginPath(); g.roundRect(x, y, w, h, 14); g.fillStyle = on ? (col || '#1f8fb8') : 'rgba(255,255,255,.08)'; g.fill();
    g.fillStyle = on ? '#fff' : 'rgba(225,232,242,.85)'; g.font = '600 26px "Fira Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, x + w / 2, y + h / 2 + 1);
  };
  const L = [['B-MODE', 0], ['SWE', 1], ['COLOR', 0], ['DEPTH', 0], ['GAIN', 0], ['ZOOM', 0], ['MEASURE', 0], ['AI ASSIST', 2], ['REPORT', 0]];
  L.forEach(([t, on], i) => btn(24 + (i % 3) * 200, 24 + Math.floor(i / 3) * 96, 184, 80, t, !!on, on === 2 ? '#6d4fd0' : null));
  btn(24, 312, 592, 68, 'FREEZE', true, '#2a3446');
  T.tex.needsUpdate = true;
  return T.tex;
}

// ---------------------------------------------------------------- machine
export function scannerMachine(lab = {}, o = {}) {
  const k = lab.k ?? 24.5;
  // the group's spring as a column of liver tissue, 1 cm² and 4 cm deep: E = k · l / A
  const E_you = (k * 0.04) / 1e-4 / 1000;                 // kPa
  const cOf = (E) => Math.sqrt((E * 1000) / (3 * RHO));
  const D = { k, E: E_you, c: cOf(E_you) };
  const cases = [
    { label: 'Healthy liver', E: 5 },
    { label: 'Your spring as a liver', E: E_you },
    { label: 'Liver with cirrhosis', E: 15 },
  ].map((c) => ({ ...c, c: cOf(c.E) }));
  const state = { run: -1, t: 0, idx: 1, hist: [], live: false };
  let mon = null;

  const parts = [
    {
      id: 'monitor', kind: 'Display', title: 'Monitor', anchor: [-0.24, 1.46, -0.075], normal: [0, 0.2, 1],
      what: 'The live picture. Bright grey means strong echoes; the coloured box is the stiffness map.',
      how: ['Every grey dot is an echo. Its depth follows from the time it took to come back: <var>d</var> = <var>v</var> · <var>t</var> / 2, with <var>v</var> ≈ 1540 m/s in soft tissue.'],
      lab: () => ({ label: 'Link to your motion sensor', value: '5 cm deep → 65 µs', text: 'Your motion sensor did the same in air, with 343 m/s: an echo from 1 m away came back after 5.8 ms.' }),
      focus: { center: [0, 1.31, -0.08], radius: 0.36, dir: [0.12, 0.08, 0.99] },
    },
    {
      id: 'map', kind: 'Measurement', title: 'Stiffness map', anchor: [0, 0, 0], normal: [0, 0.2, 1], isolate: false,
      what: 'The probe gives the liver a short push with sound. A shear wave spreads sideways, and the scanner times how fast it crosses the box.',
      how: ['Stiff tissue carries the wave faster. The stiffness follows from <var>E</var> = 3<var>ρ</var><var>c</var>², with the density <var>ρ</var> = 1000 kg/m³.', 'Press <b>Measure stiffness</b> to compare three livers.'],
      lab: (d) => ({ value: `E = ${fmt(d.E, 1)} kPa → c = ${fmt(d.c)} m/s`, text: `A 1 cm² column of liver, 4 cm deep, behaves like a spring with k = E · A / l. Your spring (k = ${fmt(d.k, 1)} N/m) matches E = ${fmt(d.E, 1)} kPa: in the fibrosis range.` }),
      focus: { center: [0, 1.3, -0.08], radius: 0.34, dir: [0.12, 0.08, 0.99] }, tourTime: 9,
    },
    {
      id: 'probe', kind: 'Sensor', title: 'Curved probe', anchor: [0, 0.075, 0.02], normal: [0, 1, 0.3],
      what: 'The part that touches the patient: a row of about 190 tiny piezo crystals behind a curved face.',
      how: ['Each crystal turns an electric pulse into a sound pulse (3–5 MHz) and turns the returning echo back into a voltage. For elastography it also sends a longer, stronger push.'],
      lab: () => ({ label: 'Link to your motion sensor', text: 'Your motion sensor has one such transducer, at 40–50 kHz. This probe has hundreds, so it can aim and focus the sound.' }),
      focus: { dir: [0.7, 0.45, 0.55], zoom: 1.35 },
    },
    {
      id: 'linear', kind: 'Sensor', title: 'Linear probe', anchor: [0, 0.06, 0.02], normal: [0, 1, 0.3], labelLeft: true,
      what: 'A straight probe with higher frequency, for things close to the skin.',
      how: ['Higher frequency means shorter waves and sharper pictures, but the sound does not reach as deep.'],
      lab: () => ({ label: 'Physics link', value: 'λ = v / f = 0.2 mm', text: 'At 7.5 MHz in tissue: λ = 1540 / 7.5·10⁶ m ≈ 0.2 mm. Details smaller than about one wavelength cannot be seen.' }),
      focus: { dir: [-0.7, 0.45, 0.55], zoom: 1.35 },
    },
    {
      id: 'touch', kind: 'Controls', title: 'Touch screen', anchor: [0.14, 0.03, -0.04], normal: [0, 1, 0.25],
      what: 'Chooses the mode (here SWE, shear wave elastography), the depth, the gain and the measurements.',
      how: ['<b>AI assist</b> finds the liver in the picture and places the measurement box where there are no vessels: a neural network trained on scans that experts had marked.'],
      lab: () => ({ label: 'Machine learning link', text: 'Training data, test data and a loss that is made small: the same steps as when you fitted your spring in part B.' }),
      focus: { dir: [0.15, 0.85, 0.5], zoom: 2.0 },
    },
    {
      id: 'trackball', kind: 'Controls', title: 'Trackball and knobs', anchor: [0, 0.03, 0], normal: [0, 1, 0.2],
      what: 'Moves the measurement box, sets the gain at each depth and freezes the picture.',
      how: ['Deep echoes are weaker, so the scanner amplifies them more: the gain grows with depth.'],
      lab: () => ({ label: 'Physics link', text: 'Sound loses energy in tissue (about 0.5 dB per cm per MHz), so a deep echo can be a thousand times weaker than a shallow one.' }),
      focus: { dir: [0.3, 0.8, 0.52], zoom: 2.2 },
    },
    {
      id: 'computer', kind: 'Inside', title: 'Computer and beamformer', anchor: [0.19, 0.56, 0.06], normal: [1, 0, 0.2], reveal: (m, ex) => ex.sel?.id === 'computer', hotOn: true,
      what: 'Turns the echoes from hundreds of crystals into a picture, and tracks the shear wave.',
      how: ['To follow a wave moving at a couple of metres per second, it takes up to 10 000 pictures per second.'],
      lab: (d) => ({ value: `${fmt((d.c / 10000) * 1000, 2)} mm per picture`, text: `At c = ${fmt(d.c)} m/s the wave moves only ${fmt((d.c / 10000) * 1000, 2)} mm between two pictures. Your motion sensor took 30 measurements per second.` }),
      focus: { dir: [0.75, 0.3, 0.6], zoom: 1.3 },
    },
    {
      id: 'cable', kind: 'Connection', title: 'Probe cable', anchor: [0, 0, 0], normal: [0, 0, 1],
      what: 'About two hundred thin wires in one cable, one for each group of crystals.',
      how: ['The scanner fires the crystals a few nanoseconds apart, so that the sound beam can be steered and focused without moving the probe.'],
      lab: () => ({ label: 'Physics link', text: 'A tiny delay difference between neighbours tilts the wave front: the same idea as wave fronts in Huygens’ principle.' }),
      focus: { dir: [0.55, 0.25, 0.8], zoom: 1.6 },
    },
    {
      id: 'gel', kind: 'Accessory', title: 'Ultrasound gel', anchor: [0, 0.07, 0], normal: [0.3, 0.3, 1],
      what: 'The gel removes the air between the probe and the skin.',
      how: ['At a boundary between air and skin almost all the sound is reflected, because the materials carry sound so differently (different acoustic impedance). Without gel there is no picture.'],
      lab: () => ({ label: 'Physics link', text: 'Your motion sensor relied on the opposite: the card reflected the sound back to the sensor almost completely.' }),
      focus: { dir: [0.75, 0.35, 0.56], zoom: 2.2 },
    },
    {
      id: 'base', kind: 'Frame', title: 'Base and wheels', anchor: [0.27, 0.13, 0.25], normal: [0.4, 0.3, 0.85], isolate: false,
      what: 'A heavy base with four braked wheels, so the scanner can be rolled to the bed.',
      how: ['Most of the weight sits low, which keeps the centre of mass low: the scanner does not tip when someone leans on the console.'],
      lab: () => ({ label: 'Physics link', text: 'It tips only if the centre of mass passes outside the wheels. A low, wide base makes that need a large tilt.' }),
      focus: { dir: [0.6, 0.45, 0.66], zoom: 1.1 },
    },
  ];

  const setAnchor = (id, a) => { parts.find((x) => x.id === id).anchor = a; };

  const def = {
    data: D, id: 'scanner', kicker: o.kicker || 'Explore the machine', title: 'Inside an ultrasound scanner',
    hint: 'Drag to turn it · tap any part or glowing point', aspect: 1.45, aspectNarrow: 0.9,
    fov: 30, exposure: 1.0, keyLight: 1.6, keyDir: [-0.45, 1.2, 0.75], hemi: 0.3,
    floor: { y: 0, size: 3.4, shadow: 0.5, tint: 0x33445f },
    home: { center: [0, 0.78, 0], radius: 0.8, box: [[-0.4, 0.02, -0.3], [0.4, 1.52, 0.32]], dir: [0.55, 0.22, 0.81], narrowScale: 1.0 },
    ghost: { color: 0x9fbadf, intensity: 0.3 },
    parts,
    actions: [{ id: 'measure', label: 'Measure stiffness', short: 'Measure', icon: 'push', run: (ctx, btn) => {
      const ex = ctx.explorer;
      if (state.run >= 0) { state.run = -1; btn.setAttribute('aria-pressed', 'false'); btn.querySelector('.lg').textContent = 'Measure stiffness'; btn.querySelector('.sh').textContent = 'Measure'; ctx.live(''); return; }
      state.run = 0; state.t = 0; state.hist = [];
      btn.setAttribute('aria-pressed', 'true');
      for (const sp of btn.querySelectorAll('span')) sp.textContent = 'Stop';
      if (!ex.sel || ex.sel.id !== 'map') ex.select('map');
      ctx.wake(1000);
    } }],
    build(ctx) { buildScanner(ctx, setAnchor, (m) => { mon = m; }); },
    ready(ctx) {
      const st = { ...cases[1], wave: 0.62, push: 0, hist: [], note: 'Frozen picture · press Measure stiffness' };
      const redraw = () => mon.draw(st);
      redraw();
      if (document.fonts && document.fonts.load) document.fonts.load('600 40px "Fira Sans"').then(() => { if (state.run < 0) redraw(); ctx.wake(300); }).catch(() => {});
      ctx.tick((dt) => {
        if (state.run < 0) return false;
        state.t += dt;
        const C = cases[state.run];
        // per liver: a push (0.35 s), the wave crossing the box (slowed 100×), then a pause
        const cross = 0.02 / C.c * 100;             // the box is 2 cm wide
        const tPush = 0.35, tEnd = tPush + cross + 1.6;
        const u = state.t - tPush;
        mon.draw({ ...C, wave: u < 0 ? -1 : Math.min(1, u / cross), push: u < 0 ? 1 - state.t / tPush : 0, hist: state.hist, note: `Wave crosses 2 cm in ${fmt((0.02 / C.c) * 1000, 1)} ms (shown 100× slower)` });
        ctx.live(`<div class="t">${C.label}</div><div class="v">${fmt(C.E, 1)} kPa</div><div class="s">c = ${fmt(C.c)} m/s · ${cls(C.E)[0].toLowerCase()}</div>`);
        if (state.t > tEnd) {
          if (!state.hist.find((h) => h.label === C.label)) state.hist.push({ label: C.label, E: C.E });
          state.run = (state.run + 1) % cases.length; state.t = 0;
        }
        return true;
      });
    },
  };
  return def;
}

// ---------------------------------------------------------------- building the scanner
function buildScanner(ctx, setAnchor, setMon) {
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xf0f2f5, roughness: 0.38, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  const grey = new THREE.MeshPhysicalMaterial({ color: 0xc9cfd8, roughness: 0.45, clearcoat: 0.2 });
  const dark = mat.plastic(0x1b2028, 0.5);
  const black = mat.blackGlass({ env: 1.1 });
  const flat = (w, d, r, t, e) => { const g = slab(w, d, r, t, e); g.rotateX(-Math.PI / 2); return g; };
  const add = (parent, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };

  // ------------------------------------------------ base, wheels and column
  const baseG = ctx.part('base');
  add(baseG, flat(0.64, 0.58, 0.14, 0.1, 0.035), grey, 0, 0.155, 0);
  add(baseG, flat(0.6, 0.54, 0.12, 0.012, 0.005), shell, 0, 0.21, 0);
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const x = sx * 0.25, z = sz * 0.22;
    add(baseG, new THREE.CylinderGeometry(0.028, 0.03, 0.03, 24), dark, x, 0.103, z);
    add(baseG, new THREE.BoxGeometry(0.05, 0.05, 0.022), dark, x, 0.075, z + 0.012);
    const wh = add(baseG, new THREE.CylinderGeometry(0.048, 0.048, 0.034, 32), mat.rubber(0x15171b, 0.7), x, 0.049, z + 0.03);
    wh.rotation.z = Math.PI / 2;
    const hub = add(baseG, new THREE.CylinderGeometry(0.02, 0.02, 0.036, 20), mat.metal(0xb9c0c8, 0.3), x, 0.049, z + 0.03);
    hub.rotation.z = Math.PI / 2;
  }
  const colG = new THREE.Group();
  baseG.add(colG);
  add(colG, slab(0.36, 0.64, 0.08, 0.3, 0.06), shell, 0, 0.53, -0.04);
  // light strip and vents
  add(colG, new THREE.BoxGeometry(0.008, 0.5, 0.012), mat.glow(0x3ee6c4, 1.4), 0.181, 0.53, 0.07).userData.noShadow = true;
  for (let i = 0; i < 9; i++) add(colG, new THREE.BoxGeometry(0.16, 0.006, 0.004), dark, 0, 0.32 + i * 0.022, 0.112);

  // ------------------------------------------------ the computer inside (shown when it is tapped)
  const compG = ctx.part('computer');
  for (let i = 0; i < 4; i++) {
    add(compG, new THREE.BoxGeometry(0.012, 0.42, 0.2), new THREE.MeshStandardMaterial({ color: 0x15402e, roughness: 0.5 }), -0.1 + i * 0.065, 0.52, -0.05);
    for (let j = 0; j < 5; j++) add(compG, new THREE.BoxGeometry(0.016, 0.03, 0.03), mat.metal(0xb7bec7, 0.35), -0.1 + i * 0.065 + 0.012, 0.36 + j * 0.075, -0.02 + (j % 2) * 0.05);
  }
  add(compG, new THREE.BoxGeometry(0.06, 0.02, 0.18), mat.glow(0x69d2ff, 1.6), 0.02, 0.76, -0.05);

  // ------------------------------------------------ console
  const con = new THREE.Group();
  con.position.set(0, 0.9, 0.04);
  con.rotation.x = 0.14;
  ctx.root.add(con);
  baseG.add(con);
  add(con, flat(0.66, 0.46, 0.1, 0.05, 0.02), shell, 0, 0, 0);
  add(con, flat(0.56, 0.36, 0.06, 0.008, 0.003), dark, 0, 0.026, -0.005);
  // handle across the front
  const hc = new THREE.CatmullRomCurve3([V(-0.3, -0.01, 0.2), V(-0.28, 0.0, 0.27), V(0, 0.0, 0.275), V(0.28, 0.0, 0.27), V(0.3, -0.01, 0.2)]);
  add(con, new THREE.TubeGeometry(hc, 60, 0.013, 12, false), grey, 0, 0, 0);
  // touch screen
  const touchG = ctx.part('touch');
  con.add(touchG);
  touchG.position.set(0, 0.032, -0.06);
  const ts = new THREE.Mesh(slab(0.3, 0.19, 0.015, 0.01, 0.003, { uv: true }), mat.screen(makeTouch(), { bright: 0.9 }));
  ts.rotation.x = -Math.PI / 2 + 0.12;
  touchG.add(ts);
  // trackball and knobs
  const tbG = ctx.part('trackball');
  con.add(tbG);
  tbG.position.set(0, 0.03, 0.12);
  add(tbG, new THREE.SphereGeometry(0.024, 32, 20), mat.blackGlass({ color: 0x12304a, env: 1.4 }), 0, 0.006, 0);
  const tr = add(tbG, new THREE.TorusGeometry(0.03, 0.004, 10, 40), mat.glow(0x69d2ff, 1.4), 0, 0.0, 0);
  tr.rotation.x = Math.PI / 2;
  for (const x of [-0.2, -0.14, -0.08, 0.08, 0.14, 0.2]) add(tbG, new THREE.CylinderGeometry(0.012, 0.013, 0.014, 24), mat.metal(0x9aa2ad, 0.3), x, 0.005, 0.0);
  for (const x of [-0.17, -0.11, 0.11, 0.17]) add(tbG, flat(0.04, 0.022, 0.006, 0.008, 0.003), grey, x, 0.004, 0.045);

  // ------------------------------------------------ probes in holders, cables and gel
  const holder = (x) => { const h = add(con, slab(0.07, 0.11, 0.025, 0.06, 0.012), grey, x, -0.035, 0.02); return h; };
  holder(0.37); holder(-0.37);
  // a probe: grip, neck and a head whose face is the transducer (curved for the abdomen, straight for the linear one)
  const probe = (parent, curved) => {
    add(parent, new THREE.CapsuleGeometry(curved ? 0.018 : 0.016, 0.07, 8, 24), shell, 0, 0.012, 0);
    const sh = new THREE.Shape();
    const wTop = curved ? 0.072 : 0.054, wBot = 0.03, hh = 0.046;
    sh.moveTo(-wBot / 2, 0); sh.lineTo(wBot / 2, 0);
    sh.bezierCurveTo(wBot / 2 + 0.006, 0.02, wTop / 2, 0.026, wTop / 2, hh);
    if (curved) sh.absarc(0, hh - 0.052, Math.hypot(wTop / 2, 0.052), Math.atan2(0.052, wTop / 2), Math.PI - Math.atan2(0.052, wTop / 2), false);
    else sh.lineTo(-wTop / 2, hh);
    sh.bezierCurveTo(-wTop / 2, 0.026, -wBot / 2 - 0.006, 0.02, -wBot / 2, 0);
    const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 4, curveSegments: 24 });
    hg.translate(0, 0, -0.01);
    add(parent, hg, shell, 0, 0.05, 0);
    // the transducer face
    const R = Math.hypot(wTop / 2, 0.052), a0 = Math.atan2(0.052, wTop / 2);
    const face = new THREE.Shape();
    if (curved) {
      face.absarc(0, -0.052, R + 0.0045, a0, Math.PI - a0, false);
      face.absarc(0, -0.052, R - 0.0005, Math.PI - a0, a0, true);
    } else {
      face.moveTo(-wTop / 2 + 0.002, -0.0005); face.lineTo(wTop / 2 - 0.002, -0.0005); face.lineTo(wTop / 2 - 0.002, 0.0045); face.lineTo(-wTop / 2 + 0.002, 0.0045);
    }
    const fg = new THREE.ExtrudeGeometry(face, { depth: 0.024, bevelEnabled: false, curveSegments: 32 });
    fg.translate(0, curved ? hh : hh, -0.012);
    add(parent, fg, mat.plastic(0x2a3340, 0.3), 0, 0.05, 0);
  };
  const probeG = ctx.part('probe');
  con.add(probeG);
  probeG.position.set(0.37, 0.0, 0.02);
  probe(probeG, true);
  const linG = ctx.part('linear');
  con.add(linG);
  linG.position.set(-0.37, 0.0, 0.02);
  probe(linG, false);
  setAnchor('probe', [0.02, 0.11, 0.016]);
  setAnchor('linear', [-0.015, 0.105, 0.012]);
  // cables from the probes, down and into the connectors on the front of the column
  const cableG = ctx.part('cable');
  const cableM = mat.plastic(0x2a3039, 0.45);
  for (const [sx, cx] of [[1, 0.09], [-1, -0.09]]) {
    const pts = [V(sx * 0.37, 0.84, 0.04), V(sx * 0.38, 0.7, 0.12), V(sx * 0.3, 0.5, 0.2), V(sx * 0.16, 0.5, 0.2), V(cx, 0.6, 0.13), V(cx, 0.66, 0.115)];
    add(cableG, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 70, 0.0055, 8, false), cableM, 0, 0, 0);
    add(cableG, new THREE.BoxGeometry(0.06, 0.05, 0.03), dark, cx, 0.68, 0.112);
  }
  setAnchor('cable', [0.3, 0.52, 0.2]);
  const gelG = ctx.part('gel');
  con.add(gelG);
  gelG.position.set(0.3, -0.02, -0.16);
  add(gelG, new THREE.CylinderGeometry(0.026, 0.026, 0.12, 32), new THREE.MeshPhysicalMaterial({ color: 0x5fb3ff, roughness: 0.15, transmission: 0, clearcoat: 1, transparent: true, opacity: 0.85 }), 0, 0.03, 0);
  add(gelG, new THREE.CylinderGeometry(0.012, 0.02, 0.03, 24), mat.plastic(0xffffff, 0.4), 0, 0.105, 0);

  // ------------------------------------------------ monitor on its arm
  const armG = new THREE.Group();
  baseG.add(armG);
  add(armG, new THREE.CylinderGeometry(0.025, 0.03, 0.26, 24), grey, 0, 1.06, -0.17);
  add(armG, new THREE.BoxGeometry(0.06, 0.05, 0.12), grey, 0, 1.18, -0.15);
  const monG = ctx.part('monitor');
  monG.position.set(0, 1.31, -0.1);
  monG.rotation.x = -0.08;
  add(monG, slab(0.56, 0.37, 0.022, 0.04, 0.012), black, 0, 0, 0);
  add(monG, slab(0.5, 0.06, 0.02, 0.03, 0.01), grey, 0, -0.205, -0.004);
  const mon = makeMonitor();
  setMon(mon);
  const scr = new THREE.Mesh(slab(0.512, 0.32, 0.006, 0.004, 0.001, { uv: true }), mat.screen(mon.tex, { bright: 1.0 }));
  scr.position.z = 0.019;
  monG.add(scr);
  // the stiffness-map box on the screen is its own part, so it can be tapped
  const mapG = ctx.part('map');
  monG.add(mapG);
  const rx = (mon.roi.x + mon.roi.w / 2) / mon.W, ry = (mon.roi.y + mon.roi.h / 2) / mon.H;
  const mapMesh = new THREE.Mesh(new THREE.PlaneGeometry((0.512 * mon.roi.w) / mon.W, (0.32 * mon.roi.h) / mon.H), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  mapMesh.position.set(-0.256 + 0.512 * rx, 0.16 - 0.32 * ry, 0.0225);
  mapMesh.userData.noShadow = true;
  mapG.add(mapMesh);
  setAnchor('map', [mapMesh.position.x + 0.07, mapMesh.position.y + 0.045, 0.024]);
  void ctx;
}
