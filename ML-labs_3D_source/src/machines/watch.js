// A modern smartwatch with fall detection, for ML-labb 3. Units: millimetres.
// The reader can open it up, tap every part, and run a fall: the screen, the magnified accelerometer chip and
// the readout all follow the lab's own accelerometer values (in the hand, in free fall, at the impact).
import { THREE, mat, slab, knurled, planarUV, canvasTexture, smooth, clamp, smoothstep } from './studio.js';

const W = 36, H = 42.5, R = 10.5, T = 8.6;   // case
const LIFT = 28.6;                            // case centre above the floor
const f2 = (x) => x.toFixed(2);
const fmt = (x, d = 2) => (Math.abs(x) < 1e-9 ? 0 : x).toFixed(d);

// sweep a closed cross-section along a path in the y-z plane (a strap)
function sweep(pts, section) {
  const n = pts.length, m = section.length;
  const pos = new Float32Array(n * m * 3);
  const B = new THREE.Vector3(1, 0, 0), Tn = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    Tn.subVectors(b, a).normalize();
    N.crossVectors(Tn, B).normalize();
    for (let j = 0; j < m; j++) {
      const [u, v] = section[j], k = (i * m + j) * 3;
      pos[k] = pts[i].x + u * B.x + v * N.x; pos[k + 1] = pts[i].y + u * B.y + v * N.y; pos[k + 2] = pts[i].z + u * B.z + v * N.z;
    }
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) {
    const a = i * m + j, d = i * m + ((j + 1) % m), b = (i + 1) * m + j, c = (i + 1) * m + ((j + 1) % m);
    idx.push(a, d, b, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function roundRectSection(w, t, r, seg = 5) {
  const out = [];
  const cs = [[w / 2 - r, t / 2 - r, 0], [-w / 2 + r, t / 2 - r, Math.PI / 2], [-w / 2 + r, -t / 2 + r, Math.PI], [w / 2 - r, -t / 2 + r, Math.PI * 1.5]];
  for (const [cx, cy, a0] of cs) for (let s = 0; s <= seg; s++) { const a = a0 + (s / seg) * (Math.PI / 2); out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return out;
}

function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// ---------------------------------------------------------------- textures
function pcbTexture() {
  const { c, g, tex } = canvasTexture(512, 512);
  g.fillStyle = '#0d1a15'; g.fillRect(0, 0, 512, 512);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    let x = rnd() * 512, y = rnd() * 512;
    g.strokeStyle = rnd() < 0.85 ? 'rgba(52,96,74,.75)' : 'rgba(190,150,70,.6)';
    g.lineWidth = rnd() < 0.7 ? 1.6 : 3;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      if (rnd() < 0.5) x += (rnd() - 0.5) * 160; else y += (rnd() - 0.5) * 160;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(205,165,80,.85)'; const x = rnd() * 512, y = rnd() * 512; g.beginPath(); g.arc(x, y, 2.2 + rnd() * 2, 0, 7); g.fill(); }
  return tex;
}

function chipTexture(lines, o = {}) {
  const { g, tex } = canvasTexture(256, 256);
  g.fillStyle = o.bg || '#111317'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(255,255,255,.05)';
  for (let i = 0; i < 256; i += 4) g.fillRect(0, i, 256, 1);
  g.fillStyle = o.ink || 'rgba(214,222,232,.78)';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((t, i) => { g.font = `${i === 0 ? 600 : 400} ${i === 0 ? o.big || 38 : o.small || 24}px "Fira Sans", system-ui, sans-serif`; g.fillText(t, 128, 128 + (i - (lines.length - 1) / 2) * (o.gap || 40)); });
  g.beginPath(); g.arc(30, 30, 9, 0, 7); g.fillStyle = 'rgba(255,255,255,.22)'; g.fill();
  return tex;
}

function batteryTexture() {
  const { g, tex } = canvasTexture(512, 512);
  g.fillStyle = '#b9c0c9'; g.fillRect(0, 0, 512, 512);
  rr(g, 60, 70, 392, 372, 26); g.fillStyle = '#16202c'; g.fill();
  g.fillStyle = '#e9eef5'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = '600 46px "Fira Sans", system-ui, sans-serif'; g.fillText('Li-ion polymer', 92, 160);
  g.font = '400 34px "Fira Sans", system-ui, sans-serif';
  g.fillText('3.85 V · 308 mAh', 92, 220); g.fillText('1.19 Wh', 92, 270);
  g.fillStyle = 'rgba(233,238,245,.45)'; g.font = '400 26px "Fira Sans", system-ui, sans-serif';
  g.fillText('Do not puncture · recycle', 92, 400);
  g.strokeStyle = '#69d2ff'; g.lineWidth = 6; rr(g, 380, 120, 40, 70, 8); g.stroke(); g.fillStyle = '#69d2ff'; g.fillRect(392, 104, 16, 16);
  return tex;
}

function sensorTextures() {
  const base = canvasTexture(512, 512), glow = canvasTexture(512, 512);
  const g = base.g, e = glow.g;
  g.fillStyle = '#0a0b0e'; g.fillRect(0, 0, 512, 512);
  e.fillStyle = '#000'; e.fillRect(0, 0, 512, 512);
  for (let r = 70; r < 250; r += 22) { g.beginPath(); g.arc(256, 256, r, 0, 7); g.strokeStyle = `rgba(150,160,180,${0.05 + (r % 44 === 0 ? 0.05 : 0)})`; g.lineWidth = 2; g.stroke(); }
  // four photodiode windows
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2, x = 256 + Math.cos(a) * 128, y = 256 + Math.sin(a) * 128;
    g.save(); g.translate(x, y); g.rotate(a); rr(g, -34, -24, 68, 48, 10); g.fillStyle = '#1f2433'; g.fill();
    g.strokeStyle = 'rgba(140,120,200,.45)'; g.lineWidth = 3; g.stroke(); g.restore();
  }
  // green and infrared LEDs in the middle
  for (const [x, y, col] of [[226, 256, '#38e07b'], [286, 256, '#38e07b'], [256, 222, '#ff5a5a'], [256, 290, '#5a5aff']]) {
    g.beginPath(); g.arc(x, y, 13, 0, 7); g.fillStyle = '#1a1d24'; g.fill();
    e.beginPath(); e.arc(x, y, 11, 0, 7); e.fillStyle = col; e.fill();
  }
  const halo = e.createRadialGradient(256, 256, 10, 256, 256, 90);
  halo.addColorStop(0, 'rgba(56,224,123,.55)'); halo.addColorStop(1, 'rgba(56,224,123,0)');
  e.fillStyle = halo; e.beginPath(); e.arc(256, 256, 90, 0, 7); e.fill();
  return { map: base.tex, glow: glow.tex };
}

// ---------------------------------------------------------------- the watch screen
function makeScreen(D) {
  const S = canvasTexture(420, 512);
  const { g, c } = S;
  const font = (w, px) => `${w} ${px}px "Fira Sans", system-ui, sans-serif`;
  const draw = (st) => {
    const Wc = c.width, Hc = c.height;
    g.fillStyle = '#000'; g.fillRect(0, 0, Wc, Hc);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (st.mode === 'face') {
      g.fillStyle = '#69d2ff'; g.font = font(600, 26); g.fillText('WED 12', Wc / 2, 92);
      g.fillStyle = '#fff'; g.font = font(600, 128); g.fillText('10:09', Wc / 2, 222);
      // three small complications
      const cx = [92, 210, 328], cy = 360;
      const ring = (x, col, f) => { g.lineWidth = 11; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.09)'; g.beginPath(); g.arc(x, cy, 44, 0, 7); g.stroke(); g.strokeStyle = col; g.beginPath(); g.arc(x, cy, 44, -Math.PI / 2, -Math.PI / 2 + f * 2 * Math.PI); g.stroke(); };
      ring(cx[0], '#ff5a7a', 0.72); ring(cx[1], '#7cff6b', 0.48); ring(cx[2], '#69d2ff', 1);
      g.font = font(600, 28); g.fillStyle = '#fff';
      g.fillText('72', cx[0], cy + 10); g.fillText('6.1k', cx[1], cy + 10);
      g.font = font(600, 22); g.fillText('ON', cx[2], cy + 8);
      g.font = font(500, 19); g.fillStyle = 'rgba(255,255,255,.6)';
      g.fillText('BPM', cx[0], cy + 76); g.fillText('STEPS', cx[1], cy + 76); g.fillText('FALL DET.', cx[2], cy + 76);
    } else if (st.mode === 'trace') {
      const col = st.phase === 'fall' ? '#69d2ff' : st.phase === 'impact' ? '#ff9a3c' : '#ffffff';
      g.fillStyle = 'rgba(255,255,255,.62)'; g.font = font(600, 21); g.fillText('ACCELEROMETER', Wc / 2, 70);
      g.fillStyle = col; g.font = font(600, 74); g.fillText(`${fmt(st.g)} g`, Wc / 2, 148);
      g.fillStyle = 'rgba(255,255,255,.75)'; g.font = font(500, 24); g.fillText(st.label, Wc / 2, 184);
      // graph: the last 2.6 s, 0 to 4 g
      const x0 = 36, x1 = Wc - 30, y0 = 452, y1 = 222, gy = (v) => y0 - (clamp(v, 0, 4) / 4) * (y0 - y1);
      g.lineWidth = 1.5;
      for (const v of [0, 1, 2, 3, 4]) { g.strokeStyle = v === 1 ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.09)'; g.setLineDash(v === 1 ? [6, 6] : []); g.beginPath(); g.moveTo(x0, gy(v)); g.lineTo(x1, gy(v)); g.stroke(); }
      g.setLineDash([]);
      g.fillStyle = 'rgba(255,255,255,.45)'; g.font = font(500, 17); g.textAlign = 'left';
      for (const v of [0, 1, 2, 3, 4]) g.fillText(`${v}`, 10, gy(v) + 6);
      const hist = st.hist, n = hist.length;
      if (n > 1) {
        const span = 2.6, tEnd = hist[n - 1][0];
        g.lineJoin = 'round'; g.lineCap = 'round';
        for (const [lw, a] of [[10, 0.16], [4, 1]]) {
          g.lineWidth = lw; g.beginPath();
          let first = true;
          for (const [t, v] of hist) {
            if (t < tEnd - span) continue;
            const x = x1 - ((tEnd - t) / span) * (x1 - x0);
            if (first) { g.moveTo(x, gy(v)); first = false; } else g.lineTo(x, gy(v));
          }
          g.strokeStyle = a < 1 ? 'rgba(105,210,255,.35)' : '#69d2ff'; g.globalAlpha = a < 1 ? 1 : 1; g.stroke();
        }
      }
      g.textAlign = 'center';
    } else if (st.mode === 'alert') {
      const k = st.k;   // 0..1 countdown progress
      g.fillStyle = 'rgba(255,154,60,.14)'; g.beginPath(); g.arc(Wc / 2, 118, 62, 0, 7); g.fill();
      g.strokeStyle = '#ff9a3c'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.arc(Wc / 2, 118, 62, -Math.PI / 2, -Math.PI / 2 + (1 - k) * 2 * Math.PI); g.stroke();
      g.fillStyle = '#ff9a3c'; g.font = font(700, 70); g.fillText('!', Wc / 2, 143);
      g.fillStyle = '#fff'; g.font = font(600, 40); g.fillText('Fall detected', Wc / 2, 236);
      g.fillStyle = 'rgba(255,255,255,.75)'; g.font = font(400, 25); g.fillText('Are you OK?', Wc / 2, 274);
      g.fillText(`Calling for help in ${Math.max(0, Math.ceil(30 * (1 - k)))} s`, Wc / 2, 308);
      rr(g, 34, 340, Wc - 68, 62, 31); g.fillStyle = 'rgba(255,255,255,.14)'; g.fill();
      g.fillStyle = '#fff'; g.font = font(600, 27); g.fillText("I'm OK", Wc / 2, 381);
      rr(g, 34, 414, Wc - 68, 62, 31); g.fillStyle = '#e5484d'; g.fill();
      g.fillStyle = '#fff'; g.fillText('Call for help', Wc / 2, 455);
    }
    S.tex.needsUpdate = true;
  };
  return { tex: S.tex, draw };
}

// ---------------------------------------------------------------- the fall, as the accelerometer feels it
// t in seconds from the start: held still, free fall (0.45 s, a drop of about 1 m), impact, stillness, alert
function fallSignal(t, D) {
  const tFall = 1.4, tHit = tFall + 0.45, tStill = tHit + 0.35, tAlert = tStill + 1.5;
  if (t < tFall) return { g: D.hand + 0.015 * Math.sin(t * 23) + 0.01 * Math.sin(t * 57), phase: 'hand', label: 'held in the hand' };
  if (t < tHit) { const u = smoothstep(tFall, tFall + 0.06, t); return { g: D.hand + (D.flight - D.hand) * u, phase: 'fall', label: 'free fall' }; }
  if (t < tStill) {
    const u = t - tHit;
    const v = 1 + (D.peak - 1) * Math.exp(-u / 0.035) * Math.cos(u * 60) + 0.35 * Math.exp(-u / 0.09) * Math.sin(u * 95);
    return { g: Math.max(0, u < 0.012 ? D.flight + (D.peak - D.flight) * (u / 0.012) : v), phase: 'impact', label: 'impact' };
  }
  if (t < tAlert) return { g: 1.0, phase: 'still', label: 'no movement…' };
  return { g: 1.0, phase: 'alert', label: 'fall detected', k: clamp((t - tAlert) / 5.5, 0, 1) };
}
const FALL_END = 1.4 + 0.45 + 0.35 + 1.5 + 5.5;

// ---------------------------------------------------------------- the machine
export function watchMachine(lab = {}, o = {}) {
  const D = {
    hand: lab.accHand ?? 1.0, flight: lab.accFlight ?? 0.04, peak: lab.accPeak ?? 3.4,
    k: lab.k ?? 24.5, g: lab.g ?? 9.82, m: 0.2,
  };
  const Tlab = 2 * Math.PI * Math.sqrt(D.m / D.k);
  const kHap = (2 * Math.PI * 170) ** 2 * 0.0012;   // a 1.2 g mass that resonates at 170 Hz
  const state = { sim: -1, memsOn: false, hist: [], g: D.hand, d: 0 };
  const P = (x, y, z) => [x, y + LIFT, z];          // watch-local to world
  const memsAt = [-62, 2, 6];
  const MEMS_PARTS = ['imu', 'mems', 'mass', 'spring', 'comb'];
  const open = (m) => !!m.explode;
  const memsShown = (m, ex) => state.sim >= 0 || (ex.sel && MEMS_PARTS.includes(ex.sel.id));
  const explodeView = { center: P(0, -1, 1), radius: 44, dir: [0.76, 0.46, 0.46], narrowScale: 1.12 };
  const simView = { center: P(-33, 0, 3), radius: 30, hw: 66, hh: 26, dir: [0.16, 0.3, 0.94], narrowScale: 1.05 };
  const memsView = { center: P(-62, 1, 6), radius: 29, dir: [0.12, 0.3, 0.95], narrowScale: 1.1 };

  const parts = [
    {
      id: 'glass', kind: 'Cover', title: 'Cover glass', anchor: [12, 15.5, 5.45], normal: [0, 0, 1], explode: [0, 12, 27],
      what: 'A sheet of sapphire or hardened glass that is also the touch sensor.',
      how: ['Your finger changes the electric field above a grid of transparent electrodes, and the chip measures where the <b>capacitance</b> changed.'],
      lab: () => ({ label: 'Physics link', text: 'After a fall the screen has to be read in a hurry, so the glass reflects as little light as possible: each coating is about a quarter of a wavelength thick.' }),
      focus: { dir: [0.25, 0.2, 0.95], zoom: 1.15 },
    },
    {
      id: 'display', kind: 'Screen', title: 'OLED display', anchor: [-12.3, -15.6, 5.1], normal: [0, 0, 1], explode: [0, 8, 18], labelLeft: true,
      what: 'Every pixel is a tiny light-emitting diode that makes its own light.',
      how: ['Black pixels are simply switched off, so a dark watch face uses almost no energy. When a fall is detected, this is where the watch asks: <b>Are you OK?</b>'],
      lab: () => ({ label: 'Try it', text: 'Press <b>Simulate a fall</b> below: the screen plots what the accelerometer measures, second by second.' }),
      focus: { dir: [-0.2, 0.15, 0.97], zoom: 1.15 },
    },
    {
      id: 'case', kind: 'Body', title: 'Aluminium case', anchor: [16.4, -15, 1.5], normal: [0.75, -0.3, 0.55], isolate: false,
      what: 'The case holds everything together, and part of it works as the radio antenna.',
      how: ['After a fall it is the antenna that calls for help, through the phone or the mobile network, if you do not answer within 30 seconds.'],
      lab: () => ({ label: 'Physics link', text: 'Aluminium is light (2.7 g/cm³), so the case adds little mass. A light watch follows the arm closely, which makes its readings cleaner.' }),
      focus: { center: P(4, -4, 0), radius: 30, dir: [0.75, 0.1, 0.65] },
    },
    {
      id: 'crown', kind: 'Control', title: 'Rotating crown', anchor: [21.2, 8, 0], normal: [1, 0, 0.15],
      what: 'You turn it to scroll. Inside, a sensor counts fine marks as the crown turns.',
      how: ['Counting marks to measure a turn is exactly what a car does with the teeth on its wheel: the topic of <b>ML lab 1</b>.'],
      lab: () => ({ label: 'Link to lab 1', text: 'Turns × circumference = distance. With <var>s</var> = <var>N</var> · π · <var>d</var> a car turns wheel counts into metres.' }),
      focus: { center: P(17, 6, 0), radius: 16, dir: [0.92, 0.18, 0.35] },
    },
    {
      id: 'board', kind: 'Electronics', title: 'Main board', anchor: [-10, 9, 0.6], normal: [0, 0, 1], explode: [0, 4, 9], needs: ['explode'],
      hotWhen: open,
      what: 'A tiny circuit board packed with chips: processor, memory, radios and sensors.',
      how: ['The chips that matter for fall detection are the <b>accelerometer</b>, the <b>barometer</b> and the <b>processor</b>. Tap them.'],
      lab: () => ({ label: 'Scale', text: 'Everything on it fits in about 30 × 34 mm: smaller than a stamp, with a computer that is faster than a desktop PC from 2005.' }),
      focus: { dir: [0.42, 0.42, 0.8], zoom: 1.3 },
    },
    {
      id: 'imu', parent: 'board', kind: 'Sensor', title: 'Accelerometer', anchor: [0, 0, 1.6], normal: [0, 0, 1], needs: ['explode'], hotWhen: open,
      what: 'A chip with a tiny silicon mass hanging on silicon springs: your spring experiment, a million times smaller.',
      how: ['The chip measures how far the springs are stretched. In the hand they hold the mass up against gravity and the chip reads <b>1 g</b>. In free fall the mass falls together with the chip, the springs relax and the reading drops to <b>about 0 g</b>.', 'Look at the magnified chip on the left: it moves like the real one.'],
      lab: (d) => ({ value: `${fmt(d.flight)} g in free fall`, text: `Calculated from your position data for the ball: ${fmt(d.hand)} g in the hand, ${fmt(d.flight)} g in the air and a peak of ${fmt(d.peak, 1)} g at the throw or the catch.` }),
      focus: simView, tourTime: 9, keep: ['mems', 'mass', 'spring', 'comb'],
    },
    {
      id: 'cpu', parent: 'board', kind: 'Chip', title: 'Processor', anchor: [0, 0, 1.9], normal: [0, 0, 1], needs: ['explode'], hotWhen: open,
      what: 'Runs the fall-detection model: it looks for a pattern, not just a big number.',
      how: ['The pattern is <b>free fall → impact → stillness</b>. Clapping, a jump or a dropped arm can each give one of the three, but rarely all three in that order.', 'Models like this are trained with machine learning on recordings of real falls and of everyday movements, then tested on new people: training and test data, as in part B of the lab.'],
      lab: (d) => ({ value: `1 → ${fmt(d.flight)} → ${fmt(d.peak, 1)} g`, text: 'Your ball went through the same pattern: hand, free flight, catch. Press <b>Simulate a fall</b> to see the watch recognise it.' }),
      focus: { dir: [0.35, 0.45, 0.82], zoom: 2.6 },
    },
    {
      id: 'baro', parent: 'board', kind: 'Sensor', title: 'Barometer', anchor: [0, 0, 1.5], normal: [0, 0, 1], needs: ['explode'], hotWhen: open,
      what: 'Measures the air pressure, which tells the watch how high above the floor it is.',
      how: ['Air pressure grows by Δ<var>p</var> = <var>ρ</var> · <var>g</var> · Δ<var>h</var> when you go down. A fall from standing lowers the wrist by about a metre.'],
      lab: (d) => ({ value: `Δp = ${fmt(1.2 * d.g * 1.0, 1)} Pa per metre`, text: `With air density 1.2 kg/m³ and your g = ${fmt(d.g)} m/s². A small change, but the sensor can feel it.` }),
      focus: { dir: [0.4, 0.45, 0.8], zoom: 3.5 },
    },
    {
      id: 'battery', kind: 'Energy', title: 'Battery', anchor: [-7, 9, -3.6], normal: [-0.4, 0.2, -0.9], explode: [0, -8, -13], needs: ['explode'], hotWhen: open,
      what: 'A flat lithium-ion battery that lasts about a day and a half.',
      how: ['It stores <var>E</var> = <var>Q</var> · <var>U</var> = 0.308 Ah × 3600 s/h × 3.85 V ≈ 4300 J.'],
      lab: (d) => ({ label: 'Physics link', value: `${Math.round(4269 / d.g)} m`, text: `That energy could lift a 1 kg bag ${Math.round(4269 / d.g)} m up (<var>E</var> = <var>m</var> · <var>g</var> · <var>h</var>, with your g = ${fmt(d.g)} m/s²).` }),
      focus: { dir: [0.7, 0.35, -0.62], zoom: 1.5 },
    },
    {
      id: 'haptic', kind: 'Actuator', title: 'Haptic motor', anchor: [4, -14.6, -3.75], normal: [0.2, -0.3, -0.9], explode: [0, -9, -13.5], needs: ['explode'], hotWhen: open,
      what: 'A small mass on a spring that is shaken at its resonance frequency, so you feel a tap on the wrist.',
      how: ['After a fall it taps your wrist hard, in case you did not see the screen.', 'A mass on a spring swings with the period <var>T</var> = 2π√(<var>m</var>/<var>k</var>), the same formula as in part C of the lab.'],
      lab: (d) => ({ value: `k ≈ ${Math.round(kHap / d.k)} × your spring`, text: `Your spring (k = ${fmt(d.k, 1)} N/m) with 200 g swings with T = ${fmt(Tlab)} s. The haptic motor needs about 170 swings per second, so its spring must be about ${Math.round(kHap)} N/m with a mass of about 1 g.` }),
      focus: { dir: [0.75, 0.2, -0.63], zoom: 1.9 },
    },
    {
      id: 'sensor', kind: 'Sensor', title: 'Heart sensor', anchor: [0, 0, -6.3], normal: [0, 0, -1], explode: [0, -15, -24],
      what: 'Green lights and light sensors on the back measure your pulse through the skin.',
      how: ['Blood absorbs green light. With every heartbeat there is a little more blood under the skin, so a little less light comes back.', 'After a fall the watch also checks whether you are moving at all.'],
      lab: () => ({ label: 'Physics link', text: 'The sensor measures the light that is reflected back, like the motion sensor in the lab measured the echo of sound.' }),
      focus: { dir: [0.45, 0.25, -0.86], zoom: 1.3 },
      tick: (dt, t, ctx) => { sensorGlow && (sensorGlow.emissiveIntensity = ctx.explorer.sel?.id === 'sensor' ? 0.8 + 0.6 * Math.max(0, Math.sin(t * 7.5)) ** 8 : 0.35); },
    },
    {
      id: 'band', kind: 'Strap', title: 'Band', anchor: [0, 27.4, -19], normal: [0, 1, 0.2], isolate: false,
      reveal: (m) => !m.explode,
      what: 'A stretchy loop that keeps the watch tight on the wrist.',
      how: ['A loose watch rattles and swings on its own, and then the accelerometer measures the watch instead of the arm. Tight means <b>watch and arm move together</b>: one body, one acceleration.'],
      lab: () => ({ label: 'Physics link', text: 'In the lab the sensor was fixed in the stand for the same reason: it must not move on its own.' }),
      focus: { center: P(0, 0, -20), radius: 34, dir: [0.95, 0.2, -0.2] },
    },
    // the magnified accelerometer (shown with the accelerometer and during the fall)
    {
      id: 'mems', kind: 'Inside the chip', title: 'Silicon frame', anchor: [-19, 13, 1.7], normal: [0, 0, 1], reveal: memsShown, noTour: true, keep: ['mems', 'mass', 'spring', 'comb'],
      what: 'The chip magnified about 2000 times. Everything you see is cut out of one piece of silicon.',
      how: ['The frame is glued to the watch, so it moves exactly as the arm moves. Only the mass in the middle can lag behind.'],
      lab: () => ({ label: 'Size', text: 'The real structure is about 0.02 mm wide, thinner than a hair.' }),
      focus: memsView,
    },
    {
      id: 'mass', parent: 'mems', kind: 'Inside the chip', title: 'Proof mass', anchor: [3.6, 2.7, 2.1], normal: [0, 0, 1], reveal: memsShown, noTour: true, keep: ['mems', 'mass', 'spring', 'comb'],
      what: 'A tiny silicon block that is free to move up and down.',
      how: ['Gravity pulls it down, the springs hold it up. Their stretch <var>x</var> is what the chip measures, through <var>F</var> = <var>k</var> · <var>x</var>. The orange pointer shows it on the scale.', 'In free fall nothing needs to hold the mass up, so <var>x</var> = 0 and the pointer goes to 0 g.'],
      lab: (d) => ({ value: `${fmt(d.flight)} g`, text: `Your measurement: the ball's accelerometer would have shown ${fmt(d.flight)} g during the flight, almost exactly 0.` }),
      focus: memsView,
    },
    {
      id: 'spring', parent: 'mems', kind: 'Inside the chip', title: 'Silicon springs', anchor: [3.0, 9.3, 1.9], normal: [0, 0, 1], reveal: memsShown, noTour: true, keep: ['mems', 'mass', 'spring', 'comb'],
      what: 'Thin folded silicon beams. They obey Hooke’s law exactly like your spring.',
      how: ['Stiffer springs give a smaller stretch for the same acceleration; the chip is designed so that 1 g gives a stretch it can measure precisely.'],
      lab: (d) => ({ value: `F = k · x`, text: `Your spring: k = ${fmt(d.k, 1)} N/m, the same law you fitted with least squares in part B.` }),
      focus: memsView,
    },
    {
      id: 'comb', parent: 'mems', kind: 'Inside the chip', title: 'Comb capacitor', anchor: [-14, -7, 1.9], normal: [0, 0, 1], reveal: memsShown, noTour: true, keep: ['mems', 'mass', 'spring', 'comb'], labelLeft: true,
      what: 'Fingers on the mass slide between fixed fingers. When the mass moves down, the lower fingers overlap more and the upper ones less.',
      how: ['More overlap gives a larger capacitance, <var>C</var> = <var>ε</var> · <var>A</var> / <var>d</var>. The chip compares the upper and lower capacitances thousands of times per second and turns the difference into g.'],
      lab: () => ({ label: 'Physics link', text: 'So the accelerometer is really a ruler for a spring, read electrically. Your motion sensor was a ruler too, read with sound.' }),
      focus: memsView,
    },
  ];

  let sensorGlow = null;
  let screen = null;
  let mems = null;

  const def = {
    data: D,
    id: 'watch', kicker: o.kicker || 'Explore the machine', title: 'Inside a smartwatch that detects falls',
    hint: 'Drag to turn it · tap any part or glowing point', aspect: 1.72, aspectNarrow: 0.92,
    fov: 30, exposure: 1.05, envIntensity: 1.0, keyLight: 1.5, keyDir: [-0.45, 1.25, 0.6],
    floor: { y: 0, size: 130, shadow: 0.42, tint: 0x30405c },
    home: { center: P(0, -3, -14), radius: 41, dir: [0.56, 0.3, 0.77], narrowScale: 1.22 },
    ghost: { color: 0x9fbadf, intensity: 0.38, level: 1 },
    parts,
    modes: [{ id: 'explode', label: 'Open it up', short: 'Open', icon: 'explode', view: explodeView, set: (on, ctx) => {
      const ex = ctx.explorer;
      ex.explodeTarget = on ? 1 : 0;
      ctx.tween({ from: ex.explodeE || 0, to: on ? 1 : 0, dur: 1.3, update: (v) => { ex.explodeE = v; } });
    } }],
    actions: [{ id: 'fall', label: 'Simulate a fall', short: 'Fall', icon: 'wave', run: (ctx, btn) => {
      const ex = ctx.explorer;
      if (state.sim >= 0) { stopSim(ctx); return; }
      if (ex.sel && !MEMS_PARTS.includes(ex.sel.id)) ex.select(null, { keepView: true });
      state.sim = 0; state.hist = []; ex.hideHots = true;
      btn.setAttribute('aria-pressed', 'true');
      for (const sp of btn.querySelectorAll('span')) sp.textContent = 'Stop';
      if (!ex.sel) ex.flyTo(simView);
      ctx.wake(1000);
    } }],
    build(ctx) {
      const root = ctx.root;
      root.position.y = LIFT;
      const alu = mat.metal(0xd5dae1, 0.26, { env: 1.15 });
      const steel = mat.metal(0xb8bec7, 0.2);
      // ------------------------------------------------ case and crown
      const caseG = ctx.part('case');
      caseG.add(new THREE.Mesh(slab(W, H, R, T, 2.2, { bevelSeg: 8, curveSeg: 28 }), alu));
      const btnMesh = new THREE.Mesh(slab(2.2, 10.5, 1.1, 2.4, 0.9), alu);
      btnMesh.rotation.y = Math.PI / 2; btnMesh.position.set(W / 2 + 0.05, -6, -0.2);
      caseG.add(btnMesh);
      // a thin dark seam between the case and the back
      const seam = new THREE.Mesh(slab(W - 2.2, H - 2.2, R - 1.1, 0.5, 0.2), mat.plastic(0x14171c, 0.6));
      seam.position.z = -T / 2 - 0.05;
      caseG.add(seam);
      // black border under the glass
      const mask = new THREE.Mesh(slab(W - 2.4, H - 2.4, R - 1.2, 0.4, 0.15), mat.plastic(0x050608, 0.35));
      mask.position.z = T / 2 - 0.05;
      ctx.part('display').add(mask);

      const crownG = ctx.part('crown');
      const crown = new THREE.Mesh(knurled(3.7, 3.6, 46, 0.045), steel);
      crown.rotation.z = Math.PI / 2; crown.position.set(W / 2 + 2.0, 8, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.25, 0.5, 48), mat.metal(0x8b929c, 0.18));
      cap.rotation.z = Math.PI / 2; cap.position.set(W / 2 + 3.85, 8, 0);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.6, 24), steel);
      shaft.rotation.z = Math.PI / 2; shaft.position.set(W / 2 - 0.2, 8, 0);
      crownG.add(crown, cap, shaft);

      // ------------------------------------------------ glass and display
      const glass = new THREE.Mesh(slab(W - 2.4, H - 2.4, R - 1.2, 1.6, 0.8, { bevelSeg: 8, curveSeg: 28 }), mat.clearGlass({ env: 2.6 }));
      glass.position.z = T / 2 + 0.38;
      glass.userData.noShadow = true;
      ctx.part('glass').add(glass);
      screen = makeScreen(D);
      const disp = new THREE.Mesh(slab(W - 5.6, H - 5.6, R - 2.6, 0.5, 0.15, { uv: true }), mat.screen(screen.tex, { bright: 1.0 }));
      disp.position.z = T / 2 + 0.25;
      ctx.part('display').add(disp);
      const draw = () => screen.draw({ mode: 'face' });
      draw();
      if (document.fonts && document.fonts.load) document.fonts.load('600 40px "Fira Sans"').then(() => { if (state.sim < 0) draw(); ctx.wake(300); }).catch(() => {});

      // ------------------------------------------------ main board and chips
      const boardG = ctx.part('board');
      boardG.position.z = 1.0;
      const pcb = new THREE.Mesh(slab(29, 33, 7, 1.0, 0.25, { uv: true }), new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: pcbTexture(), roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 }));
      boardG.add(pcb);
      // a metal shield can (radios) and memory
      const can = new THREE.Mesh(slab(11, 9, 1.0, 1.3, 0.25), mat.metal(0xc3c8cf, 0.32));
      can.position.set(-6.5, -7.5, 1.05);
      const mem = new THREE.Mesh(slab(7.5, 6, 0.6, 1.0, 0.15, { uv: true }), new THREE.MeshPhysicalMaterial({ map: chipTexture(['MEM', '1 GB']), roughness: 0.4, clearcoat: 0.5 }));
      mem.position.set(5.5, -0.8, 0.95);
      boardG.add(can, mem);
      // small parts: capacitors and resistors
      const smd = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.5, 0.45), mat.plastic(0x8c6a4a, 0.5), 60);
      const m4 = new THREE.Matrix4();
      let s = 11;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 60; i++) {
        let x, y;
        do { x = (rnd() - 0.5) * 24; y = (rnd() - 0.5) * 28; } while ((Math.abs(x + 4.5) < 6.5 && Math.abs(y - 3.5) < 6.5) || (Math.abs(x + 6.5) < 6.5 && Math.abs(y + 7.5) < 5.5) || (Math.abs(x - 7.5) < 3.4 && Math.abs(y + 6.5) < 3) || (Math.abs(x - 5.5) < 4.5 && Math.abs(y + 0.8) < 3.8) || (Math.abs(x - 8.5) < 2.4 && Math.abs(y - 6.5) < 2.4) || Math.hypot(x, y) > 15);
        m4.makeRotationZ(rnd() < 0.5 ? 0 : Math.PI / 2).setPosition(x, y, 0.72);
        smd.setMatrixAt(i, m4);
      }
      smd.castShadow = true;
      boardG.add(smd);
      const cpu = new THREE.Mesh(slab(10, 10, 1.2, 1.4, 0.3, { uv: true }), new THREE.MeshPhysicalMaterial({ map: chipTexture(['S-CHIP', 'dual-core · NPU'], { big: 44 }), roughness: 0.35, clearcoat: 0.7 }));
      cpu.position.set(0, 0, 1.15);
      const cpuG = ctx.part('cpu'); cpuG.position.set(-4.5, 3.5, 0); cpuG.add(cpu);
      const imu = new THREE.Mesh(slab(4.6, 4.0, 0.5, 1.1, 0.2, { uv: true }), new THREE.MeshPhysicalMaterial({ map: chipTexture(['IMU', '6-axis'], { big: 64, small: 38, gap: 60 }), roughness: 0.4, clearcoat: 0.6 }));
      imu.position.set(0, 0, 1.0);
      const imuG = ctx.part('imu'); imuG.position.set(7.5, -6.5, 0); imuG.add(imu);
      const baro = new THREE.Mesh(slab(3.4, 3.4, 0.4, 1.0, 0.2), mat.metal(0xc8cdd4, 0.25));
      baro.position.set(0, 0, 0.95);
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 16), mat.plastic(0x050505, 0.8));
      hole.rotation.x = Math.PI / 2; hole.position.set(0.6, 0.6, 1.47);
      const baroG = ctx.part('baro'); baroG.position.set(8.5, 6.5, 0); baroG.add(baro, hole);

      // ------------------------------------------------ battery and haptic motor
      const bat = new THREE.Mesh(slab(26, 22, 5, 3.4, 0.9, { uv: true }), new THREE.MeshPhysicalMaterial({ map: batteryTexture(), roughness: 0.35, metalness: 0.55, clearcoat: 0.3 }));
      bat.rotation.y = Math.PI;      // the label faces the back, where the reader sees it when the watch is open
      bat.position.set(0, 4.5, -1.9);
      ctx.part('battery').add(bat);
      const hapG = ctx.part('haptic');
      const hap = new THREE.Mesh(slab(21, 6.4, 2.6, 3.6, 1.0), mat.metal(0x7b838e, 0.3));
      hap.position.set(0, -14.6, -1.9);
      const hapEnd = new THREE.Mesh(slab(5, 5.2, 1.4, 3.7, 0.8), mat.metal(0xb88a4a, 0.35));
      hapEnd.position.set(9.2, -14.6, -1.9);
      hapG.add(hap, hapEnd);

      // ------------------------------------------------ back sensor
      const prof = [[14.8, 0], [14.4, 0.25], [13.2, 0.66], [11, 1.12], [8, 1.48], [4, 1.7], [0.001, 1.75]].map(([r, h]) => new THREE.Vector2(r, h));
      const dome = new THREE.LatheGeometry(prof, 72);
      dome.rotateX(-Math.PI / 2);
      planarUV(dome);
      const st = sensorTextures();
      const domeMat = new THREE.MeshPhysicalMaterial({ map: st.map, emissive: 0xffffff, emissiveMap: st.glow, emissiveIntensity: 0.35, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02 });
      const back = new THREE.Mesh(dome, domeMat);
      back.position.z = -T / 2 - 0.2;
      ctx.part('sensor').add(back);

      // ------------------------------------------------ band (a stretchy one-piece loop)
      const Rb = 27, zc = -1.5 - Math.sqrt(Rb * Rb - 20.5 * 20.5);
      const a1 = Math.atan2(20.5, -1.5 - zc), a2 = 2 * Math.PI - a1;
      const pts = [];
      for (let i = 0; i <= 160; i++) {
        const a = a1 + ((a2 - a1) * i) / 160;
        pts.push(new THREE.Vector3(0, Rb * Math.sin(a), zc + Rb * Math.cos(a)));
      }
      // run the ends a little into the case
      const ext = (p, q) => p.clone().add(p.clone().sub(q).setLength(2.2));
      pts.unshift(ext(pts[0], pts[1])); pts.push(ext(pts[pts.length - 1], pts[pts.length - 2]));
      const bandMat = mat.rubber(o.band ?? 0xf0643c, 0.72);
      const band = new THREE.Mesh(sweep(pts, roundRectSection(22, 2.9, 1.3)), bandMat);
      const bandG = ctx.part('band');
      bandG.add(band);

      // ------------------------------------------------ magnified accelerometer
      mems = buildMems(ctx, memsAt);
      sensorGlow = back.material;
    },
    ready(ctx) {
      sensorGlow = ctx.explorer.byId.sensor.meshes[0].material;
      mems.after(ctx);
      ctx.tick((dt, t) => simTick(dt, t, ctx));
    },
  };

  function stopSim(ctx) {
    state.sim = -1; ctx.explorer.hideHots = false;
    const btn = ctx.explorer.el.querySelector('[data-act="fall"]');
    if (btn) { btn.setAttribute('aria-pressed', 'false'); btn.querySelector('.lg').textContent = 'Simulate a fall'; btn.querySelector('.sh').textContent = 'Fall'; }
    screen.draw({ mode: 'face' });
    ctx.live('');
    if (!ctx.explorer.sel) ctx.explorer.flyHome();
  }

  function simTick(dt, t, ctx) {
    const ex = ctx.explorer;
    const showMems = memsShown(ex.modes, ex);
    let gNow = D.hand;
    if (state.sim >= 0) {
      state.sim += dt;
      const s = fallSignal(state.sim, D);
      gNow = s.g;
      state.hist.push([state.sim, s.g]);
      if (state.hist.length > 400) state.hist.splice(0, state.hist.length - 400);
      if (s.phase === 'alert') screen.draw({ mode: 'alert', k: s.k });
      else screen.draw({ mode: 'trace', g: s.g, phase: s.phase, label: s.label, hist: state.hist });
      ctx.live(`<div class="t">Accelerometer</div><div class="v">${fmt(s.g)} g</div><div class="s">${s.label}</div>`);
      if (state.sim > FALL_END) stopSim(ctx);
    } else if (showMems) {
      // without a fall: the chip at rest in the hand, with a little hand tremor
      gNow = D.hand + 0.02 * Math.sin(t * 2.1) * Math.sin(t * 0.7);
    }
    state.g += (gNow - state.g) * (ex.reduce ? 1 : 1 - Math.exp(-dt / 0.012));
    mems.set(state.g, ctx);
    return state.sim >= 0 || showMems;
  }

  return def;
}

// ---------------------------------------------------------------- MEMS accelerometer, magnified
// A proof mass on two folded springs, with comb fingers that slide into fixed combs as it moves, and a
// pointer against a scale: a spring balance for acceleration. 1 g moves the mass PER_G millimetres.
const PER_G = 1.6;
function buildMems(ctx, at) {
  const root = ctx.part('mems');
  root.position.set(...at);
  const si = new THREE.MeshPhysicalMaterial({ color: 0xc4cfde, roughness: 0.4, metalness: 0.2, clearcoat: 0.45, clearcoatRoughness: 0.25 });
  const siMass = new THREE.MeshPhysicalMaterial({ color: 0xe4eaf3, roughness: 0.32, metalness: 0.2, clearcoat: 0.55, clearcoatRoughness: 0.18 });
  const sub = new THREE.MeshPhysicalMaterial({ color: 0x1a2232, roughness: 0.6, metalness: 0.1 });
  const gold = mat.metal(0xd9b45c, 0.28);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const add = (parent, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  // substrate with a raised rim and bond pads
  add(root, slab(50, 36, 2.6, 1.6, 0.4), sub, 0, 0, -0.8);
  for (const [w, h, x, y] of [[50, 1.4, 0, 17.3], [50, 1.4, 0, -17.3], [1.4, 36, 24.3, 0], [1.4, 36, -24.3, 0]]) add(root, box(w, h, 1.4), si, x, y, 0.7);
  for (const [x, y] of [[-21.6, 14.6], [21.6, 14.6], [-21.6, -14.6], [21.6, -14.6]]) add(root, box(2, 2, 0.3), gold, x, y, 1.55);
  // anchors that hold the springs
  for (const y of [14.4, -14.4]) add(root, box(7, 2.2, 2.2), si, 0, y, 1.1);
  // scale beside the pointer: 0, 1, 2 and 3 g
  const tickM = mat.glow(0x69d2ff, 1.0);
  for (let k = 0; k <= 3; k++) add(root, box(2.0, 0.3, 0.12), tickM, 19.6, -k * PER_G, 0.08).userData.noShadow = true;
  for (let k = 1; k < 34; k++) if (k % 10) add(root, box(0.8, 0.12, 0.1), mat.basic(0x5a7894), 20.2, -k * PER_G * 0.1, 0.07).userData.noShadow = true;
  add(root, box(0.16, 3.6 * PER_G, 0.1), mat.basic(0x5a7894), 20.6, -1.7 * PER_G, 0.07).userData.noShadow = true;
  const lab = canvasTexture(128, 512);
  {
    const g = lab.g;
    g.clearRect(0, 0, 128, 512);
    g.fillStyle = '#8fdcff'; g.font = '600 52px "Fira Sans", system-ui, sans-serif'; g.textBaseline = 'middle';
    // the plane spans y from +1.5 to -6.5 (8 mm over 512 px)
    for (let k = 0; k <= 3; k++) g.fillText(`${k} g`, 8, ((1.5 + k * PER_G) / 8) * 512);
    lab.tex.needsUpdate = true;
  }
  const labels = add(root, new THREE.PlaneGeometry(2.6, 8), new THREE.MeshBasicMaterial({ map: lab.tex, transparent: true, depthWrite: false, toneMapped: false }), 22.2, -2.5, 0.1);
  labels.userData.noShadow = true; labels.userData.noFx = true;
  // fixed combs: a bar above and below each wing, with fingers pointing towards the wing
  const combG = ctx.part('comb');
  const FX = [9.6, 11.8, 14.0, 16.2], MX = [10.7, 12.9, 15.1];
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    add(combG, box(8.4, 1.1, 1.6), si, sx * 12.9, sy * 13.2, 1.0);
    add(combG, box(7.3, 1.1, 1.6), si, sx * 20.4, sy * 13.2, 1.0);
    for (const x of FX) add(combG, box(0.6, 9.05, 1.6), si, sx * x, sy * 8.125, 1.0);
  }
  // the proof mass, its wings with moving fingers, and a pointer
  const massG = ctx.part('mass');
  add(massG, slab(16, 9, 0.6, 1.6, 0.15), siMass, 0, 0, 1.15);
  const holes = new THREE.InstancedMesh(box(0.85, 0.85, 0.2), mat.plastic(0x0d1118, 0.7), 32);
  const m4 = new THREE.Matrix4();
  let n = 0;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { m4.makeTranslation(-6.3 + i * 1.8, -2.7 + j * 1.8, 1.98); holes.setMatrixAt(n++, m4); }
  holes.userData.noFx = true;
  massG.add(holes);
  for (const sx of [1, -1]) {
    add(massG, box(8.4, 1.2, 1.6), siMass, sx * 12.2, 0, 1.15);
    for (const x of MX) add(massG, box(0.6, 13.2, 1.6), siMass, sx * x, 0, 1.15);
  }
  add(massG, box(2.0, 0.5, 1.0), siMass, 17.3, 0, 1.15);
  const tip = add(massG, new THREE.ConeGeometry(0.75, 1.7, 3), mat.glow(0xffb454, 1.6), 18.6, 0, 1.15);
  tip.rotation.z = -Math.PI / 2;
  // two folded springs, drawn as beams that are re-spaced as the mass moves
  const springG = ctx.part('spring');
  const unit = box(1, 1, 1);
  const beams = [];
  for (let i = 0; i < 22; i++) { const b = new THREE.Mesh(unit, si); springG.add(b); beams.push(b); }
  // a magnifier: lines from the chip in the watch to the corners of the magnified frame
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x69d2ff, transparent: true, opacity: 0.55, depthWrite: false }));
  lines.userData.noPick = true; lines.frustumCulled = false;
  ctx.root.add(lines);
  const fanGeo = new THREE.BufferGeometry();
  fanGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 3), 3));
  const fan = new THREE.Mesh(fanGeo, new THREE.MeshBasicMaterial({ color: 0x69d2ff, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  fan.userData.noPick = true; fan.frustumCulled = false;
  ctx.root.add(fan);

  const placeSpring = (list, ya, yb) => {
    // 11 beams: lead-in, 5 folds, 4 links, lead-out, from y = ya to y = yb
    const N = 5, L = yb - ya, wBeam = 6.6, t = 0.55, h = 1.4, z = 1.15;
    const yAt = (j) => ya + ((j + 0.5) / N) * L;
    let i = 0;
    const set = (cx, cy, sx, sy) => { const b = list[i++]; b.position.set(cx, cy, z); b.scale.set(Math.max(0.01, sx), Math.max(0.01, Math.abs(sy)), h); };
    set(0, (ya + yAt(0)) / 2, t, yAt(0) - ya);
    for (let j = 0; j < N; j++) set(0, yAt(j), wBeam, t);
    for (let j = 0; j < N - 1; j++) set((j % 2 ? -1 : 1) * (wBeam / 2 - t / 2), (yAt(j) + yAt(j + 1)) / 2, t, yAt(j + 1) - yAt(j));
    set(0, (yAt(N - 1) + yb) / 2, t, yb - yAt(N - 1));
  };
  const chipW = new THREE.Vector3(), corner = new THREE.Vector3(), c2 = new THREE.Vector3();
  const cs = [[-25, 18], [25, 18], [25, -18], [-25, -18]];
  const api = {
    set(gReading, c) {
      const d = -PER_G * gReading;
      massG.position.y = d;
      placeSpring(beams.slice(0, 11), 4.5 + d, 13.3);
      placeSpring(beams.slice(11), -13.3, -4.5 + d);
      const ex = c.explorer;
      const vis = ex.byId ? ex.byId.mems.vis : 0;
      lines.visible = fan.visible = vis > 0.02;
      if (!lines.visible) return;
      lines.material.opacity = 0.5 * vis; fan.material.opacity = 0.05 * vis;
      ex.byId.imu.group.updateWorldMatrix(true, false);
      chipW.set(0, 0, 1.2).applyMatrix4(ex.byId.imu.group.matrixWorld);
      c.root.worldToLocal(chipW);
      const pa = lines.geometry.attributes.position, pf = fan.geometry.attributes.position;
      root.updateWorldMatrix(true, false);
      cs.forEach(([x, y], i) => {
        corner.set(x, y, 0.8).applyMatrix4(root.matrixWorld); c.root.worldToLocal(corner);
        const nx = cs[(i + 1) % 4];
        c2.set(nx[0], nx[1], 0.8).applyMatrix4(root.matrixWorld); c.root.worldToLocal(c2);
        pa.setXYZ(i * 2, chipW.x, chipW.y, chipW.z); pa.setXYZ(i * 2 + 1, corner.x, corner.y, corner.z);
        pf.setXYZ(i * 3, chipW.x, chipW.y, chipW.z); pf.setXYZ(i * 3 + 1, corner.x, corner.y, corner.z); pf.setXYZ(i * 3 + 2, c2.x, c2.y, c2.z);
      });
      pa.needsUpdate = true; pf.needsUpdate = true;
    },
    after(c) { api.set(1, c); },
  };
  api.set(1, ctx);
  return api;
}
