// Canvas textures: multimeter face, LCD digits, power-supply panel, breadboard top, battery wrap, labels.
import * as THREE from 'three';

export const C = {
  ink: '#1F2933', navy: '#16304C', accent: '#2A74B8', accentdark: '#1D5A92', purple: '#7C5CD6',
  teal: '#0D9488', muted: '#5B6B7C', rule: '#D5DEE8', soft: '#F3F6FA',
  leadred: '#D32F2F', leadblack: '#2B3238', wire: '#3C4A57', leadmetal: '#9AA5B1', pinmetal: '#B7C0C9',
  resbody: '#DDBF8C', ledred: '#E53935',
  lcdbg: '#C9D7C3', lcdghost: '#B9C8B3', lcdink: '#1D2A24',
  mmholster: '#0E7C73', mmface: '#E9EEF2', mmbezel: '#25323F', mmbutton: '#4A5B6C', mmring: '#C3CCD5',
  mmknob: '#2F3D4B', mmtext: '#25323F', jackred: '#C62828', jackblack: '#263238', jackhole: '#101418',
  psucase: '#D9E0E7', psupanel: '#2B3A48', ledon: '#FF5446', ledoff: '#4A2B2B', ledwin: '#17110F',
  bbboard: '#F6F6F3', bbhole: '#56616C', railred: '#E0483E', railblue: '#2F6FC9',
  cellbody: '#22384F', cellband: '#0D9488', copper: '#C47F4E', current: '#F2A900',
};
export const BAND = {
  black: '#1B1B1B', brown: '#7A4A26', red: '#D7322E', orange: '#F28C1E', yellow: '#F4C515',
  green: '#3B9A48', blue: '#2F6FC9', violet: '#7D3FB0', grey: '#8E979F', white: '#FFFFFF', gold: '#C9A13A',
};

const FAMILY = '"Fira Sans", system-ui, sans-serif';
export const font = (weight, px) => `${weight} ${px}px ${FAMILY}`;

export function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.redraw = (fn) => { ctx.clearRect(0, 0, w, h); fn(ctx, w, h); t.needsUpdate = true; };
  return t;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ------------------------------------------------------------------ seven-segment digits
// unit cell: digit height 1, width 0.52, pitch 0.80 (same geometry as the PDF figures)
const SEG = {
  a: [[0.020, 1.000], [0.075, 1.055], [0.445, 1.055], [0.500, 1.000], [0.445, 0.945], [0.075, 0.945]],
  b: [[0.520, 0.520], [0.575, 0.575], [0.575, 0.925], [0.520, 0.980], [0.465, 0.925], [0.465, 0.575]],
  c: [[0.520, 0.020], [0.575, 0.075], [0.575, 0.425], [0.520, 0.480], [0.465, 0.425], [0.465, 0.075]],
  d: [[0.020, 0.000], [0.075, 0.055], [0.445, 0.055], [0.500, 0.000], [0.445, -0.055], [0.075, -0.055]],
  e: [[0.000, 0.020], [0.055, 0.075], [0.055, 0.425], [0.000, 0.480], [-0.055, 0.425], [-0.055, 0.075]],
  f: [[0.000, 0.520], [0.055, 0.575], [0.055, 0.925], [0.000, 0.980], [-0.055, 0.925], [-0.055, 0.575]],
  g: [[0.020, 0.500], [0.075, 0.555], [0.445, 0.555], [0.500, 0.500], [0.445, 0.445], [0.075, 0.445]],
};
const DIGIT = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc',
  8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '', O: 'abcdef', L: 'def',
};
const DP = [[0.60, -0.055], [0.69, -0.055], [0.69, 0.035], [0.60, 0.035]];

// draws right-aligned digits; x0 = left of first cell, yb = canvas y of the digit baseline, h = digit height (px)
export function drawSeg(ctx, text, cells, x0, yb, h, slant, lit, ghost) {
  const pitch = 0.8 * h;
  const poly = (cell, pts) => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      const X = x0 + cell * pitch + (px + slant * py) * h, Y = yb - py * h;
      if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
    });
    ctx.closePath(); ctx.fill();
  };
  if (ghost) { ctx.fillStyle = ghost; for (let c = 0; c < cells; c++) for (const s of 'abcdefg') poly(c, SEG[s]); }
  ctx.fillStyle = lit;
  const chars = [...String(text)];
  let cell = cells - chars.filter((c) => c !== '.').length - 1;
  for (const ch of chars) {
    if (ch === '.') { poly(cell, DP); continue; }
    cell += 1;
    for (const s of DIGIT[ch] || '') poly(cell, SEG[s]);
  }
}

// DC symbol (solid line over three dashes) at x, y = top of the symbol
export function drawDC(ctx, x, y, w, color) {
  const t = Math.max(1.5, w * 0.12);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, t);
  const d = (w - 2 * (w * 0.14)) / 3;
  for (let i = 0; i < 3; i++) ctx.fillRect(x + i * (d + w * 0.14), y + w * 0.36, d, t);
}

// ------------------------------------------------------------------ multimeter LCD (3.32 x 1.60 units, 200 px/unit)
export function drawLCD(ctx, w, h, o) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#D2DFCC'); g.addColorStop(1, '#C2D1BC');
  ctx.fillStyle = g;
  roundRect(ctx, 0, 0, w, h, 16); ctx.fill();
  const on = o.display !== null && o.display !== undefined;
  drawSeg(ctx, on ? o.display : '', o.cells || 4, 38, 260, 168, 0.08, C.lcdink, C.lcdghost);
  if (!on) return;
  ctx.fillStyle = C.lcdink;
  ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
  ctx.font = font(600, o.unitPx || 92);
  ctx.fillText(o.unit || '', 648, 286);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.font = font(600, 34);
  if (o.mode) ctx.fillText(o.mode, 28, 18);
  if (o.auto) ctx.fillText('AUTO', 128, 18);
}

// ------------------------------------------------------------------ multimeter face plate (4.3 x 7.9 units, 120 px/unit)
let faceTex = null;
export function multimeterFace() {
  if (faceTex) return faceTex;
  const S = 120, W = Math.round(4.3 * S), H = Math.round(7.9 * S);
  const X = (x) => (x + 2.15) * S, Y = (y) => (3.95 - y) * S;
  faceTex = canvasTex(W, H, (ctx) => {
    ctx.fillStyle = C.mmface;
    roundRect(ctx, 0, 0, W, H, 0.34 * S); ctx.fill();
    ctx.fillStyle = 'rgba(37,50,63,0.75)';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = font(600, 21);
    ctx.fillText('DIGITAL MULTIMETER', X(0), Y(3.68));
    // rotary switch ring with ticks
    ctx.fillStyle = C.mmring;
    ctx.beginPath(); ctx.arc(X(0), Y(-0.95), 1.30 * S, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = C.mmtext; ctx.lineWidth = 3;
    for (const a of [150, 120, 90, 60, 30, 0, -30, 180, 210]) {
      const r = (a * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(X(1.16 * Math.cos(r)), Y(-0.95 + 1.16 * Math.sin(r)));
      ctx.lineTo(X(1.29 * Math.cos(r)), Y(-0.95 + 1.29 * Math.sin(r)));
      ctx.stroke();
    }
    // switch positions
    ctx.fillStyle = C.mmtext;
    ctx.font = font(600, 28);
    const at = (deg, r) => [X(r * Math.cos((deg * Math.PI) / 180)), Y(-0.95 + r * Math.sin((deg * Math.PI) / 180))];
    const txt = (s, deg, r) => { const [x, y] = at(deg, r); ctx.fillText(s, x, y); };
    txt('OFF', 150, 1.62);
    txt('mV', 60, 1.60);
    txt('Ω', 30, 1.60);
    txt(')))', 0, 1.66);
    const vdc = at(90, 1.57); ctx.fillText('V', vdc[0] - 9, vdc[1]); drawDC(ctx, vdc[0] + 4, vdc[1] - 9, 18, C.mmtext);
    const vac = at(120, 1.60); ctx.fillText('V~', vac[0], vac[1]);
    const adc = at(180, 1.64); ctx.fillText('A', adc[0] - 9, adc[1]); drawDC(ctx, adc[0] + 4, adc[1] - 9, 18, C.mmtext);
    const aac = at(210, 1.62); ctx.fillText('A~', aac[0], aac[1]);
    const [dx, dy] = at(-30, 1.62);
    ctx.beginPath(); ctx.moveTo(dx - 15, dy - 12); ctx.lineTo(dx - 15, dy + 12); ctx.lineTo(dx + 6, dy); ctx.closePath(); ctx.fill();
    ctx.fillRect(dx + 8, dy - 13, 4, 26);
    // jack labels
    ctx.font = font(600, 20);
    [[-1.5, '10A'], [-0.5, 'mA µA'], [0.5, 'COM'], [1.5, 'V Ω']].forEach(([x, s]) => ctx.fillText(s, X(x), Y(-2.86)));
  });
  return faceTex;
}

export function buttonLabel(text) {
  return canvasTex(216, 80, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = font(600, 30); ctx.fillText(text, w / 2, h / 2 + 1);
  });
}

// ------------------------------------------------------------------ power supply front panel (3.5 x 2.02 units, 200 px/unit)
export function drawPSUPanel(ctx, w, h, o) {
  const S = 200, X = (x) => (x + 1.75) * S, Y = (y) => (1.02 - y) * S;
  ctx.fillStyle = C.psupanel; roundRect(ctx, 0, 0, w, h, 16); ctx.fill();
  [[-1.62, o.volt, 'V'], [0.12, o.amp, 'A']].forEach(([wx, val, unit]) => {
    ctx.fillStyle = C.ledwin; roundRect(ctx, X(wx), Y(0.88), 1.5 * S, 0.68 * S, 10); ctx.fill();
    drawSeg(ctx, val, 3, X(wx + 0.13), Y(0.32), 0.44 * S, 0.06, C.ledon, C.ledoff);
    ctx.fillStyle = '#ffffff'; ctx.font = font(600, 22); ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(unit, X(wx + 1.44), Y(0.26));
  });
  ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = font(600, 20);
  ctx.fillText('VOLT', X(-1.15), Y(-0.90)); ctx.fillText('AMP', X(-0.35), Y(-0.90));
  ctx.font = font(700, 30);
  ctx.fillText('+', X(0.62), Y(-0.86)); ctx.fillText('–', X(1.32), Y(-0.86));
}

// ------------------------------------------------------------------ breadboard top (board units, 160 px/unit)
export const ROW = {
  P: -0.40, N: -0.70, a: -1.30, b: -1.60, c: -1.90, d: -2.20, e: -2.50,
  f: -3.10, g: -3.40, h: -3.70, i: -4.00, j: -4.30, Q: -4.90, M: -5.20,
};
export function drawBreadboard(ctx, cols, D, S) {
  const W = 0.3 * (cols + 3);
  const X = (x) => x * S, Z = (z) => z * S;
  ctx.fillStyle = C.bbboard; ctx.fillRect(0, 0, X(W), Z(D));
  ctx.fillStyle = '#E4E7EA'; ctx.fillRect(X(0.05), Z(2.68), X(W - 0.1), Z(0.24));
  const rail = (z, color) => { ctx.fillStyle = color; ctx.fillRect(X(0.45), Z(z) - 2, X(W - 0.9), 4); };
  rail(0.17, C.railred); rail(0.93, C.railblue); rail(4.67, C.railred); rail(5.43, C.railblue);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = font(700, 26);
  for (const [z, s, col] of [[0.40, '+', C.railred], [0.70, '–', C.railblue], [4.90, '+', C.railred], [5.20, '–', C.railblue]]) {
    ctx.fillStyle = col; ctx.fillText(s, X(0.24), Z(z)); ctx.fillText(s, X(W - 0.24), Z(z));
  }
  const hole = (x, z) => {
    ctx.fillStyle = C.bbhole; ctx.fillRect(X(x - 0.055), Z(z - 0.055), X(0.11), Z(0.11));
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(X(x - 0.055), Z(z - 0.055), X(0.11), Z(0.03));
  };
  for (let c = 1; c <= cols; c++) {
    const x = 0.3 * (c + 1);
    if (c % 6 !== 0) for (const r of ['P', 'N', 'Q', 'M']) hole(x, -ROW[r]);
    for (const r of 'abcdefghij') hole(x, -ROW[r]);
  }
  ctx.fillStyle = C.muted; ctx.font = font(500, 18);
  for (const r of 'abcdefghij') { ctx.fillText(r, X(0.27), Z(-ROW[r])); ctx.fillText(r, X(W - 0.27), Z(-ROW[r])); }
  ctx.font = font(500, 17);
  for (const c of [1, 5, 10, 15, 20, 25, 30]) if (c <= cols) { ctx.fillText(String(c), X(0.3 * c + 0.3), Z(1.06)); ctx.fillText(String(c), X(0.3 * c + 0.3), Z(4.54)); }
}

// ------------------------------------------------------------------ battery wrap (u around, v along the axis; + end at v = 1)
export function cellWrap(label) {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = C.cellbody; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = C.cellband; ctx.fillRect(0, 0, w, h * 0.29);
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w * 0.5, h * 0.62); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = font(600, 64); ctx.fillText(label, 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(w * 0.5, h * 0.145); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#ffffff'; ctx.font = font(700, 76); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('+', 0, 0);
    ctx.restore();
  });
}

// ------------------------------------------------------------------ resistor colour bands along the lathe profile
export function resistorTexture(bandsV) {
  return canvasTex(16, 1024, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#D9BA86'); g.addColorStop(0.5, '#E1C595'); g.addColorStop(1, '#D9BA86');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (const [v0, v1, col] of bandsV) { ctx.fillStyle = col; ctx.fillRect(0, (1 - v1) * h, w, (v1 - v0) * h); }
  });
}

export function letterDisc(letter) {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = font(600, 132); ctx.fillText(letter, w / 2, h / 2 + 6);
  });
}

export function glowTexture(inner, outer) {
  return canvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, inner); g.addColorStop(0.35, outer); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}
