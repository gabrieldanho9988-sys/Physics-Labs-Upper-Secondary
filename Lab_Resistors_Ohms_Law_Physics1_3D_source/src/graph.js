// Figure 9: the I–U graph as an interactive SVG (same curves and labels as the PDF figure).
const NS = 'http://www.w3.org/2000/svg';
const fmt = (x, d) => x.toFixed(d).replace('.', ',');

export function initGraph(host) {
  if (!host) return;
  const UMAX = 3.2, IMAX = 25;
  const iR = (u) => (u / 220) * 1000;
  const iL = (u) => 20 * Math.exp((u - 2.0) / 0.075);
  const uAt25 = 2.0 + 0.075 * Math.log(25 / 20);
  let u = 2.0, W = 0, geo = null;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'iu-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'I–U-graf: resistorns ström ökar linjärt med spänningen, lysdioden leder nästan ingen ström under ca 1,7 V.');
  host.append(svg);

  const ctl = document.createElement('div');
  ctl.className = 'fig-controls iu-ctl';
  ctl.innerHTML = `<label class="ctl"><span>Spänning <var>U</var></span><input type="range" min="0" max="3.2" step="0.01" value="2" aria-label="Spänning U i volt"><output>2,00 V</output></label>
    <p class="iu-read"><span class="r-res"></span><span class="r-led"></span></p>`;
  host.after(ctl);
  const range = ctl.querySelector('input'), out = ctl.querySelector('output');
  const rr = ctl.querySelector('.r-res'), rl = ctl.querySelector('.r-led');

  // narrow screens get a smaller drawing area so the text stays readable
  const draw = (width) => {
    W = width;
    const H = Math.round(W * 0.6 + 26);
    const x0 = 58, x1 = W - 70, y0 = H - 50, y1 = 46;
    const X = (v) => x0 + (v / UMAX) * (x1 - x0);
    const Y = (i) => y0 - (i / IMAX) * (y0 - y1);
    geo = { X, Y, x0, x1, y0, y1 };
    let s = `<defs><clipPath id="iu-clip"><rect x="${x0}" y="${y1}" width="${x1 - x0}" height="${y0 - y1}"/></clipPath>
      <marker id="iu-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 L3,5 z" fill="#1F2933"/></marker></defs>`;
    for (let k = 1; k <= 6; k++) s += `<line class="g" x1="${X(k * 0.5)}" y1="${y0}" x2="${X(k * 0.5)}" y2="${y1}"/>`;
    for (let i = 5; i <= 20; i += 5) s += `<line class="g" x1="${x0}" y1="${Y(i)}" x2="${x1}" y2="${Y(i)}"/>`;
    for (let k = 0; k < 6; k++) s += `<line class="tk" x1="${X(0.25 + k * 0.5)}" y1="${y0}" x2="${X(0.25 + k * 0.5)}" y2="${y0 - 3}"/>`;
    for (let k = 0; k <= 6; k++) s += `<text class="tl" x="${X(k * 0.5)}" y="${y0 + 18}" text-anchor="middle">${fmt(k * 0.5, k % 2 ? 1 : 0)}</text>`;
    for (let i = 0; i <= 20; i += 5) s += `<text class="tl" x="${x0 - 8}" y="${Y(i) + 4.5}" text-anchor="end">${i}</text>`;
    s += `<line class="ax" x1="${x0}" y1="${y0}" x2="${x1 + 16}" y2="${y0}" marker-end="url(#iu-arr)"/>`;
    s += `<line class="ax" x1="${x0}" y1="${y0}" x2="${x0}" y2="${y1 - 16}" marker-end="url(#iu-arr)"/>`;
    s += `<text class="al" x="${(x0 + x1) / 2}" y="${y0 + 42}" text-anchor="middle">Spänning <tspan class="v">U</tspan> (V)</text>`;
    s += `<text class="al" x="${x0}" y="${y1 - 24}" text-anchor="middle">Ström <tspan class="v">I</tspan> (mA)</text>`;
    let led = '';
    for (let k = 0; k <= 240; k++) {
      const v = (uAt25 * k) / 240;
      led += `${k ? 'L' : 'M'}${X(v).toFixed(2)} ${Y(Math.min(IMAX, iL(v))).toFixed(2)}`;
    }
    s += `<g clip-path="url(#iu-clip)"><path class="c-res" d="M${X(0)} ${Y(0)} L${X(UMAX)} ${Y(iR(UMAX))}"/><path class="c-led" d="${led}"/></g>`;
    s += `<path class="tri" d="M${X(2.3)} ${Y(iR(2.3))} H${X(2.9)} V${Y(iR(2.9))}"/>`;
    s += `<text class="tri-t" x="${X(2.6)}" y="${Y(iR(2.3)) + 15}" text-anchor="middle">Δ<tspan class="v">U</tspan></text>`;
    s += `<text class="tri-t" x="${X(2.9) + 5}" y="${Y(iR(2.6)) + 4}">Δ<tspan class="v">I</tspan></text>`;
    s += `<line class="knee" x1="${X(1.72)}" y1="${Y(0)}" x2="${X(1.72)}" y2="${Y(7.5)}"/>`;
    s += `<rect x="${X(1.42) - 27}" y="${Y(7.6) - 17}" width="54" height="15" fill="#fff"/><text class="knee-t" x="${X(1.42)}" y="${Y(7.6) - 5}" text-anchor="middle">ca 1,7 V</text>`;
    s += `<text class="lab-res" x="${X(2.3)}" y="${Y(3.6)}"><tspan font-weight="600">Resistor 220 Ω</tspan><tspan x="${X(2.3)}" dy="15">rät linje: ohmsk</tspan></text>`;
    s += `<text class="lab-led" x="${X(1.84)}" y="${Y(21.2)}" text-anchor="end"><tspan font-weight="600">Röd lysdiod</tspan><tspan x="${X(1.84)}" dy="15">kurva: icke-ohmsk</tspan></text>`;
    s += `<g class="mk"><line class="mk-line" y1="${y0}" y2="${y1}"/><circle class="mk-res" r="5.5"/><circle class="mk-led" r="5.5"/></g>`;
    s += `<rect class="hit" x="${x0}" y="${y1}" width="${x1 - x0}" height="${y0 - y1}" fill="transparent"/>`;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = s;
    bindHit();
    set(u);
  };

  const set = (v) => {
    u = Math.max(0, Math.min(UMAX, v));
    range.value = u.toFixed(2);
    out.textContent = `${fmt(u, 2)} V`;
    const { X, Y } = geo;
    const line = svg.querySelector('.mk-line'), cr = svg.querySelector('.mk-res'), cl = svg.querySelector('.mk-led');
    line.setAttribute('x1', X(u)); line.setAttribute('x2', X(u));
    const a = iR(u), b = iL(u);
    cr.setAttribute('cx', X(u)); cr.setAttribute('cy', Y(a));
    cl.setAttribute('cx', X(u)); cl.setAttribute('cy', Y(Math.min(IMAX, b)));
    cl.style.display = b > IMAX ? 'none' : '';
    rr.innerHTML = `Resistor 220 Ω: <var>I</var> = <var>U</var>/<var>R</var> = <b>${fmt(a, 2)} mA</b>`;
    rl.innerHTML = b > IMAX ? 'Röd lysdiod: <b>över 25 mA</b>' : `Röd lysdiod: <var>I</var> ≈ <b>${fmt(b, b < 0.1 ? 3 : b < 10 ? 2 : 1)} mA</b>`;
  };

  function bindHit() {
    const hit = svg.querySelector('.hit');
    const fromEvent = (e) => {
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      set(((p.x - geo.x0) / (geo.x1 - geo.x0)) * UMAX);
    };
    let down = false;
    hit.addEventListener('pointerdown', (e) => { down = true; hit.setPointerCapture(e.pointerId); fromEvent(e); });
    hit.addEventListener('pointermove', (e) => { if (down) fromEvent(e); });
    hit.addEventListener('pointerup', () => { down = false; });
    hit.addEventListener('pointercancel', () => { down = false; });
  }

  range.addEventListener('input', () => set(+range.value));
  const pick = () => (host.clientWidth && host.clientWidth < 470 ? 430 : 560);
  draw(pick());
  if (window.ResizeObserver) new ResizeObserver(() => { const w = pick(); if (w !== W) draw(w); }).observe(host);
}
