// The 3D figures of the summary of ML-labb 3. All values come from data.js (the notebook's formulas).
import {
  THREE, V3, plastic, metal, glassy, flat, mesh, rod, setRod, ball, tube, lines, rbox, surface, ramp,
  axis, niceTicks, clamp, smooth, lerp, canvasTex, FONT, polyval,
} from '../engine/kit.js';
import { T, fmt, fmtS, TEN, fmtEN, fmtSEN } from '../engine/i18n.js';
import { TERMS } from './data.js';

// the notebook's colours
const BLA = '#2563EB', TURK = '#0F8C80', ROD = '#DC2626', ORANGE = '#F59E0B', GRA = '#94A3B8', INK = '#0F172A', LILA = '#7C3AED';

// ------------------------------------------------------------------ shared models
function sensor() {
  const g = new THREE.Group();
  const body = rbox(0.12, 0.04, 0.08, plastic('#334155', 0.5), 0.008); body.position.y = 0.02; g.add(body);
  const foil = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 40), new THREE.MeshStandardMaterial({
    map: canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = '#B8923A'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(80,55,10,.55)'; c.lineWidth = 2.2;
      for (let r = 6; r < 64; r += 7) { c.beginPath(); c.arc(64, 64, r, 0, Math.PI * 2); c.stroke(); }
    }), roughness: 0.35, metalness: 0.5,
  }));
  foil.position.set(-0.015, 0.042, 0); g.add(foil);
  const ringM = mesh(new THREE.TorusGeometry(0.028, 0.004, 10, 40), plastic('#1E293B', 0.5)); ringM.rotation.x = Math.PI / 2; ringM.position.set(-0.015, 0.043, 0); g.add(ringM);
  const led = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 12), flat('#22C55E')); led.position.set(0.04, 0.042, 0.02); g.add(led);
  return g;
}
function basket(r = 0.13) {
  const m = mesh(new THREE.SphereGeometry(r, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#64748B', wireframe: true, transparent: true, opacity: 0.55 }), false);
  return m;
}
function basketball(r = 0.12) {
  const tex = canvasTex(512, 256, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#E8742A'); grd.addColorStop(1, '#C95A17');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(90,40,10,.12)'; for (let i = 0; i < 2600; i++) c.fillRect(Math.random() * w, Math.random() * h, 1.4, 1.4);
    c.strokeStyle = '#2B1A10'; c.lineWidth = 5;
    for (const x of [0, w / 4, w / 2, (3 * w) / 4, w]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
    for (const x0 of [w / 8, (5 * w) / 8]) { c.beginPath(); for (let y = 0; y <= h; y += 4) { const x = x0 + 34 * Math.sin((y / h) * Math.PI); y ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  });
  return mesh(new THREE.SphereGeometry(r, 40, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
}
// helix with unit length (from y = 0 down to y = -1); scale.y sets the length
function helix(turns = 16, radius = 0.018, wire = 0.0019, color = '#94A3B8') {
  const pts = [];
  const N = turns * 22;
  for (let i = 0; i <= N; i++) { const a = (i / N) * turns * Math.PI * 2; pts.push(V3(radius * Math.cos(a), -i / N, radius * Math.sin(a))); }
  const m = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N * 2, wire, 6, false), metal(color, 0.35));
  return m;
}
function stand(armX = 0.25, top = 0.95) {
  const g = new THREE.Group();
  const base = rbox(0.36, 0.02, 0.22, plastic('#1F2937', 0.6), 0.006); base.position.set(-0.05, 0.01, -0.06); g.add(base);
  g.add(rod(V3(-0.12, 0.02, -0.1), V3(-0.12, top + 0.04, -0.1), 0.007, metal('#B8C0CA', 0.3), 12));
  g.add(rod(V3(-0.13, top, -0.1), V3(armX + 0.03, top, -0.1), 0.006, metal('#B8C0CA', 0.3), 12));
  g.add(rod(V3(armX, top, -0.1), V3(armX, top, 0), 0.005, metal('#B8C0CA', 0.3), 10));
  const clamp_ = rbox(0.03, 0.03, 0.03, plastic('#334155', 0.5), 0.004); clamp_.position.set(-0.12, top, -0.1); g.add(clamp_);
  return g;
}
// hanger with slotted masses; returns { group, setCount }
function hanger() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.TorusGeometry(0.008, 0.0016, 8, 20, Math.PI * 1.6), metal('#9CA3AF', 0.3)));
  g.children[0].position.y = -0.004; g.children[0].rotation.z = Math.PI * 0.2;
  g.add(rod(V3(0, -0.012, 0), V3(0, -0.085, 0), 0.0025, metal('#9CA3AF', 0.3), 8));
  const plate = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.004, 30), metal('#9CA3AF', 0.3)); plate.position.y = -0.087; g.add(plate);
  const card = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.002, 44), plastic('#D6C3A1', 0.85)); card.position.y = -0.09; g.add(card);
  const discs = [];
  for (let i = 0; i < 8; i++) {
    const d = mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.0095, 30), metal('#C9A44C', 0.3));
    d.position.y = -0.0845 + 0.0048 + i * 0.0102; d.visible = false; g.add(d); discs.push(d);
  }
  return { group: g, setCount: (n) => discs.forEach((d, i) => { d.visible = i < n; }) };
}

export function makeScenes(R) {
  const A = R.A, B = R.B, C = R.C, D = C.discovery;

  return {
    // ================================================================ figure 1: the ball over the motion sensor
    throw: {
      view: { elev: 12, azim: -20, fov: 26, margin: 1.05, limits: { azim: 45, up: 30, down: 10 }, shadow: 0.16, labelScale: 0.024 },
      build(ctx) {
        const [sLo, sHi] = A.sRange;
        const t0 = A.t[0], t1 = A.t[A.t.length - 1];
        const gx0 = 0.45, gw = 2.35, gy = (s) => clamp(s, 0, 1.75);
        const X = (t) => gx0 + ((t - t0) / (t1 - t0)) * gw;
        ctx.root.add(sensor());
        const bk = basket(); ctx.root.add(bk);
        const bb = basketball(); ctx.root.add(bb);
        // the graph wall behind: the vertical axis is the real height above the sensor
        const wall = mesh(new THREE.PlaneGeometry(gw + 0.3, 1.85), plastic('#FFFFFF', 0.9), false, true);
        wall.position.set(gx0 + gw / 2, 0.9, -0.42); ctx.root.add(wall);
        const gl = [];
        for (let s = 0; s <= 1.75; s += 0.25) gl.push([V3(gx0, s, -0.415), V3(gx0 + gw, s, -0.415)]);
        for (let t = Math.ceil(t0 * 2) / 2; t <= t1 + 1e-9; t += 0.5) gl.push([V3(X(t), 0, -0.415), V3(X(t), 1.75, -0.415)]);
        ctx.root.add(lines(gl, '#CBD5E1'));
        axis(ctx, V3(gx0, 0, -0.41), V3(gx0 + gw + 0.15, 0, -0.41), { ticks: niceTicks(t0, t1, 6).ticks.map((t) => ({ at: V3(X(t), 0, -0.41), text: fmt(t, 1) })), title: T('tid <var>t</var> (s)', 'time <var>t</var> (s)'), titleAt: V3(gx0 + gw * 0.55, -0.3, -0.41) });
        axis(ctx, V3(gx0, 0, -0.41), V3(gx0, 1.85, -0.41), { tickDir: V3(-1, 0, 0), ticks: [0, 0.5, 1, 1.5].map((s) => ({ at: V3(gx0, s, -0.41), text: fmt(s, 1), align: 'right' })), title: T('läge <var>s</var> (m)', 'position <var>s</var> (m)'), titleAt: V3(gx0 + 0.05, 1.95, -0.41) });
        // the selected interval (free fall) as a band on the wall
        const band = mesh(new THREE.PlaneGeometry(X(A.te) - X(A.ts), 1.75), glassy(ORANGE, 0.14)); band.position.set((X(A.ts) + X(A.te)) / 2, 0.875, -0.412); ctx.root.add(band);
        ctx.label(T('fritt fall', 'free fall'), V3((X(A.ts) + X(A.te)) / 2, 1.8, -0.41), { cls: 'orange', align: 'above' });
        // data points appear as the time runs
        const mats = { sel: plastic(BLA, 0.4), off: plastic(GRA, 0.5), bad: plastic(ROD, 0.4) };
        const dots = A.t.map((t, i) => {
          const m = ball(V3(X(t), gy(A.s[i]), -0.4), 0.016, A.bad[i] ? mats.bad : A.sel[i] ? mats.sel : mats.off, 10);
          m.visible = false; ctx.root.add(m); return m;
        });
        const badIdx = A.bad.findIndex((b, i) => b && A.s[i] > sHi);
        if (badIdx >= 0) ctx.label(T('felmätning', 'bad reading'), V3(X(A.t[badIdx]) + 0.04, gy(A.s[badIdx]), -0.4), { cls: 'red', align: 'left' });
        const cur = ball(V3(), 0.026, plastic(BLA, 0.3), 16); ctx.root.add(cur);
        const link = rod(V3(), V3(1, 0, 0), 0.0035, flat('#64748B', 0.7), 6, false); link.userData.noFit = true; ctx.root.add(link);
        // ultrasound pulses (slowed down a lot) and their echoes
        const pulses = [];
        for (let i = 0; i < 10; i++) { const m = mesh(new THREE.TorusGeometry(1, 0.004, 6, 48), flat('#0EA5E9', 0.6), false); m.rotation.x = Math.PI / 2; m.visible = false; m.userData.noFit = true; ctx.root.add(m); pulses.push({ m, y: 0, up: true, on: false }); }
        ctx.label(T('rörelsesensor (ultraljud)', 'motion sensor (ultrasound)'), V3(0.02, 0.02, 0.12), { cls: 'strong', align: 'below' });
        const sLab = ctx.label('', V3(), { cls: 'chip', align: 'left' });
        const st = ctx.state; st.t = t0; st.emit = 0; st.speed = 0.7;
        const sAt = (t) => { const i = clamp(Math.floor(((t - t0) / (t1 - t0)) * (A.t.length - 1)), 0, A.t.length - 2); const f = (t - A.t[i]) / (A.t[i + 1] - A.t[i]); const a = A.bad[i] ? A.s[i + 1] : A.s[i], b = A.bad[i + 1] ? a : A.s[i + 1]; return lerp(a, b, clamp(f, 0, 1)); };
        const place = () => {
          const s = clamp(sAt(st.t), 0.1, 1.7);
          bb.position.set(-0.015, s + 0.12, 0); bb.rotation.z = st.t * 2.2;
          const i = clamp(Math.round(((st.t - t0) / (t1 - t0)) * (A.t.length - 1)), 0, A.t.length - 1);
          dots.forEach((d, j) => { d.visible = j <= i; });
          cur.position.set(X(st.t), gy(s), -0.38);
          setRod(link, V3(0.12, s + 0.12, 0), V3(X(st.t), gy(s), -0.38));
          sLab.pos.set(X(st.t) + 0.05, gy(s) + 0.07, -0.38);
          sLab.set(`<var>t</var> = ${fmt(st.t, 2)} s · <var>s</var> = ${fmt(s, 2)} m`);
          return s;
        };
        place();
        ctx.tick((dt) => {
          st.t += dt * st.speed;
          if (st.t > t1) { st.t = t0; for (const p of pulses) { p.on = false; p.m.visible = false; } }
          const s = place();
          st.emit -= dt;
          if (st.emit <= 0) { st.emit = 0.32; const p = pulses.find((q) => !q.on); if (p) { p.on = true; p.up = true; p.y = 0.05; } }
          for (const p of pulses) {
            if (!p.on) continue;
            p.y += (p.up ? 1 : -1) * dt * 1.3;
            if (p.up && p.y >= s) p.up = false;
            if (!p.up && p.y <= 0.045) { p.on = false; p.m.visible = false; continue; }
            const r = 0.03 + p.y * 0.16;
            p.m.visible = true; p.m.position.set(-0.015, p.y, 0); p.m.scale.set(r, r, 1);
            p.m.material = flat(p.up ? '#0EA5E9' : '#F97316', 0.55);
          }
        });
        ctx.onShow(() => ctx.anim(true));
      },
    },

    // ================================================================ figure 2: the throw in 3D, three ways to find g
    graph3d: {
      view: { elev: 22, azim: 32, fov: 26, margin: 1.06, limits: { azim: 55, up: 40, down: 18 }, shadow: 0.08, labelScale: 0.024, noGround: true },
      build(ctx) {
        const [sLo, sHi] = A.sRange, [vLo, vHi] = A.vRange;
        const tLo = Math.max(A.t[0], A.ts - 0.4), tHi = Math.min(A.t[A.t.length - 1], A.te + 0.4);
        const Lx = 3.0, Ly = 1.9, Lz = 1.9;
        const X = (t) => ((t - tLo) / (tHi - tLo)) * Lx, Y = (s) => ((s - sLo) / (sHi - sLo)) * Ly, Z = (v) => ((v - vLo) / (vHi - vLo)) * Lz;
        // three walls: back (s–t), floor (v–t), left (s–v)
        const wallMat = new THREE.MeshBasicMaterial({ color: '#F8FAFC', side: THREE.DoubleSide });
        const back = mesh(new THREE.PlaneGeometry(Lx, Ly), wallMat, false, true); back.position.set(Lx / 2, Ly / 2, 0); ctx.root.add(back);
        const floor = mesh(new THREE.PlaneGeometry(Lx, Lz), wallMat, false, true); floor.rotation.x = -Math.PI / 2; floor.position.set(Lx / 2, 0, Lz / 2); ctx.root.add(floor);
        const left = mesh(new THREE.PlaneGeometry(Lz, Ly), wallMat, false, true); left.rotation.y = Math.PI / 2; left.position.set(0, Ly / 2, Lz / 2); ctx.root.add(left);
        const tt = niceTicks(tLo, tHi, 5), stk = niceTicks(sLo, sHi, 4), vt = niceTicks(vLo, vHi, 4);
        const gl = [];
        for (const t of tt.ticks) { gl.push([V3(X(t), 0, 0.002), V3(X(t), Ly, 0.002)]); gl.push([V3(X(t), 0.002, 0), V3(X(t), 0.002, Lz)]); }
        for (const s of stk.ticks) { gl.push([V3(0, Y(s), 0.002), V3(Lx, Y(s), 0.002)]); gl.push([V3(0.002, Y(s), 0), V3(0.002, Y(s), Lz)]); }
        for (const v of vt.ticks) { gl.push([V3(0, 0.002, Z(v)), V3(Lx, 0.002, Z(v))]); gl.push([V3(0.002, 0, Z(v)), V3(0.002, Ly, Z(v))]); }
        ctx.root.add(lines(gl, '#D7DEE8'));
        for (const t of tt.ticks) ctx.label(fmt(t, 1), V3(X(t), -0.02, Lz + 0.08), { cls: 'tick', align: 'below' });
        for (const s of stk.ticks) ctx.label(fmt(s, 1), V3(Lx + 0.06, Y(s), 0), { cls: 'tick', align: 'left' });
        for (const v of vt.ticks) ctx.label(fmt(v, 0), V3(Lx + 0.06, 0, Z(v)), { cls: 'tick', align: 'left' });
        ctx.label(T('tid <var>t</var> (s)', 'time <var>t</var> (s)'), V3(Lx / 2, -0.2, Lz + 0.2), { cls: 'axis', align: 'below' });
        ctx.label(T('läge <var>s</var> (m)', 'position <var>s</var> (m)'), V3(Lx + 0.1, Ly + 0.12, 0), { cls: 'axis', align: 'left' });
        ctx.label(T('hastighet <var>v</var> (m/s)', 'velocity <var>v</var> (m/s)'), V3(Lx + 0.3, 0, Lz / 2), { cls: 'axis', align: 'left' });
        // the points and the model
        A.t.forEach((t, i) => {
          if (A.bad[i] || t < tLo || t > tHi) return;
          ctx.root.add(ball(V3(X(t), Y(A.s[i]), Z(A.v[i])), A.sel[i] ? 0.032 : 0.02, plastic(A.sel[i] ? BLA : GRA, 0.4), 12));
        });
        const mp = []; for (let i = 0; i <= 80; i++) { const t = A.ts + ((A.te - A.ts) * i) / 80; mp.push([t, polyval([A.c2, A.c1, A.c0], t), A.v0 + A.a * t]); }
        ctx.root.add(tube(mp.map(([t, s, v]) => V3(X(t), Y(s), Z(v))), 0.016, plastic(ORANGE, 0.4), { segs: 160 }));
        ctx.root.add(tube(mp.map(([t, s]) => V3(X(t), Y(s), 0.01)), 0.012, plastic(INK, 0.5), { segs: 120 }));
        ctx.root.add(tube(mp.map(([t, , v]) => V3(X(t), 0.01, Z(v))), 0.012, plastic(BLA, 0.5), { segs: 120 }));
        ctx.root.add(tube(mp.map(([, s, v]) => V3(0.01, Y(s), Z(v))), 0.012, plastic(LILA, 0.5), { segs: 120 }));
        const mid = mp[40];
        ctx.callout(`<b>${T('s–t: en parabel', 's–t: a parabola')}</b><br><var>g</var> = ${fmt(A.g_s, 2)} m/s²`, V3(X(mid[0]), Y(mid[1]), 0.01), V3(X(mid[0]) + 0.5, Ly + 0.15, 0.01), 'right');
        ctx.callout(`<b>${T('v–t: lutningen', 'v–t: the slope')}</b><br><var>g</var> = ${fmt(A.g_v, 2)} m/s²`, V3(X(mp[60][0]), 0.01, Z(mp[60][2])), V3(X(mp[60][0]) + 0.6, 0.01, Lz + 0.35), 'right');
        ctx.callout(`<b>${T('s–v: energin', 's–v: energy')}</b><br><var>g</var> = ${fmt(A.g_e, 2)} m/s²`, V3(0.01, Y(mp[20][1]), Z(mp[20][2])), V3(0.01, Ly + 0.25, Z(mp[20][2]) + 0.2), 'left');
      },
    },

    // ================================================================ figure 3: the spring with slotted masses
    spring: {
      view: { elev: 10, azim: -24, fov: 24, margin: 1.06, limits: { azim: 60, up: 30, down: 10 }, shadow: 0.16, labelScale: 0.026 },
      build(ctx) {
        const top = 0.95, ax = 0.25, hang = 0.09;
        ctx.root.add(stand(ax, top));
        const sp = helix(); sp.position.set(ax, top - 0.005, 0); ctx.root.add(sp);
        const hg = hanger(); ctx.root.add(hg.group);
        const sn = sensor(); sn.position.set(ax + 0.015, 0, 0); ctx.root.add(sn);
        const ref = B.l[0];
        ctx.root.add(rod(V3(ax - 0.09, ref, 0), V3(ax + 0.09, ref, 0), 0.0015, flat('#64748B', 0.8), 6, false));
        ctx.label(T('referensläge', 'reference'), V3(ax - 0.1, ref, 0), { cls: 'muted', align: 'right' });
        const dim = rod(V3(), V3(0, 1, 0), 0.003, plastic(ROD, 0.4), 8, false); dim.userData.noFit = true; ctx.root.add(dim);
        const dimLab = ctx.label('', V3(), { cls: 'red', align: 'left' });
        const info = ctx.label('', V3(ax + 0.12, top - 0.05, 0), { cls: 'chip', align: 'left' });
        const frame = (p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.001, 0.001), flat('#fff')); m.visible = false; m.position.copy(p); ctx.root.add(m); };
        frame(V3(ax + 0.42, top, 0)); frame(V3(ax + 0.42, 0, 0));
        const st = ctx.state; st.m = 0; st.y = ref; st.y0 = ref; st.target = ref; st.tt = 10;
        const heightFor = (m) => { const i = B.m.findIndex((q) => Math.abs(q - m) < 1e-9); return i >= 0 ? B.l[i] : ref - ((m / 1000) * B.g) / B.k; };
        const setMass = (m) => { st.m = m; st.y0 = st.y; st.target = heightFor(m); st.tt = 0; hg.setCount(Math.round(m / 50)); ctx.anim(true); text(); };
        const text = () => {
          const i = B.m.findIndex((q) => Math.abs(q - st.m) < 1e-9);
          const F = (st.m / 1000) * B.g, dlm = ref - st.target;
          const kind = i < 0 ? T('inte mätt: modellens förutsägelse', 'not measured: the model’s prediction') : st.m === 0 ? T('referensläget', 'the reference') : B.isTest[i] ? T('testdata', 'test data') : T('träningsdata', 'training data');
          info.set(`<b>${fmt(st.m, 0)} g</b> · <var>F</var> = ${fmt(F, 2)} N<br><span class="${i < 0 ? 'orange' : B.isTest[i] ? 'orange' : ''}">${kind}</span>`);
          if (st.hud) st.hud.innerHTML = `<span><var>F</var> = <var>m</var> · <var>g</var> = <b>${fmt(F, 3)} N</b></span><span>${T('förlängning', 'extension')} Δ<var>l</var> = <b>${fmt(dlm * 100, 1)} cm</b></span><span>${T('modellen', 'the model')} <var>F</var>/<var>k</var> = <b>${fmt((F / B.k) * 100, 1)} cm</b></span>`;
        };
        const apply = () => {
          const y = st.y;
          hg.group.position.set(ax, y + hang, 0);
          const len = top - 0.005 - (y + hang);
          sp.scale.set(1, Math.max(0.05, len), 1);
          const dl = ref - y;
          dim.visible = dl > 0.002;
          setRod(dim, V3(ax + 0.075, ref, 0.02), V3(ax + 0.075, y, 0.02));
          dimLab.pos.set(ax + 0.085, (ref + y) / 2, 0.02); dimLab.set(dl > 0.002 ? `Δ<var>l</var> = ${fmt(dl * 100, 1)} cm` : '');
        };
        apply(); text();
        ctx.tick((dt) => {
          st.tt += dt;
          // a damped oscillation towards the new rest position, as in part C
          const e = Math.exp(-2.4 * st.tt) * Math.cos(9.7 * st.tt);
          st.y = st.target + (st.y0 - st.target) * e;
          apply();
          if (st.tt > 3) { st.y = st.target; apply(); ctx.anim(false); }
        });
        const masses = [0, 50, 100, 150, 200, 250, 300, 350, 400];
        ctx.controls(`<label class="ctl"><span>${T('Pålagd massa', 'Added mass')}</span><input type="range" min="0" max="${masses.length - 1}" step="1" value="0"><output>0 g</output></label><div class="hud"></div>`,
          (div) => {
            st.hud = div.querySelector('.hud');
            const s = div.querySelector('input'), o = div.querySelector('output');
            s.oninput = () => { const m = masses[Number(s.value)]; o.textContent = `${m} g`; setMass(m); };
          });
        text();
        ctx.onShow(() => { if (!ctx.reduceMotion) setTimeout(() => { const s = ctx.el.parentElement.querySelector('input'); if (s && st.m === 0) { s.value = '4'; s.dispatchEvent(new Event('input')); } }, 800); });
      },
    },

    // ================================================================ figure 4: training, testing and the loss curve
    fdl: {
      view: { elev: 14, azim: -12, fov: 24, margin: 1.05, limits: { azim: 45, up: 30, down: 12 }, shadow: 0.08, labelScale: 0.024, noGround: true },
      build(ctx) {
        const dlMax = Math.max(0.14, Math.max(...B.dl) * 1.15), FMax = Math.max(3.5, Math.max(...B.F) * 1.2);
        const W = 2.6, H = 2.0, gap = 3.5;
        const X = (dl) => (dl / dlMax) * W, Y = (F) => (F / FMax) * H;
        const panel = (x0, w, h) => { const m = mesh(new THREE.PlaneGeometry(w + 0.2, h + 0.2), plastic('#FFFFFF', 0.9), false, true); m.position.set(x0 + w / 2, h / 2, -0.03); ctx.root.add(m); };
        panel(0, W, H); panel(gap, W, H);
        const tx = niceTicks(0, dlMax, 5), ty = niceTicks(0, FMax, 5);
        const gl = [];
        for (const t of tx.ticks) gl.push([V3(X(t), 0, -0.02), V3(X(t), H, -0.02)]);
        for (const t of ty.ticks) gl.push([V3(0, Y(t), -0.02), V3(W, Y(t), -0.02)]);
        axis(ctx, V3(0, 0, 0), V3(W + 0.15, 0, 0), { ticks: tx.ticks.map((t) => ({ at: V3(X(t), 0, 0), text: fmt(t * 100, 0) })), title: T('förlängning Δ<var>l</var> (cm)', 'extension Δ<var>l</var> (cm)'), titleAt: V3(W / 2, -0.32, 0) });
        axis(ctx, V3(0, 0, 0), V3(0, H + 0.15, 0), { tickDir: V3(-1, 0, 0), ticks: ty.ticks.map((t) => ({ at: V3(0, Y(t), 0), text: fmt(t, 1), align: 'right' })), title: T('kraft <var>F</var> (N)', 'force <var>F</var> (N)'), titleAt: V3(0.1, H + 0.3, 0) });
        // loss curve panel
        const k0 = 5, k1 = 45;
        const Lmax = Math.max(B.loss(k0), B.loss(k1));
        const KX = (k) => gap + ((k - k0) / (k1 - k0)) * W, LY = (L) => (L / Lmax) * H;
        const kt = niceTicks(k0, k1, 5), lt = niceTicks(0, Lmax, 4);
        for (const t of kt.ticks) gl.push([V3(KX(t), 0, -0.02), V3(KX(t), H, -0.02)]);
        for (const t of lt.ticks) gl.push([V3(gap, LY(t), -0.02), V3(gap + W, LY(t), -0.02)]);
        ctx.root.add(lines(gl, '#D7DEE8'));
        axis(ctx, V3(gap, 0, 0), V3(gap + W + 0.15, 0, 0), { ticks: kt.ticks.map((t) => ({ at: V3(KX(t), 0, 0), text: fmt(t, 0) })), title: T('fjäderkonstant <var>k</var> (N/m)', 'spring constant <var>k</var> (N/m)'), titleAt: V3(gap + W / 2, -0.32, 0) });
        axis(ctx, V3(gap, 0, 0), V3(gap, H + 0.15, 0), { tickDir: V3(-1, 0, 0), ticks: lt.ticks.map((t) => ({ at: V3(gap, LY(t), 0), text: fmt(t, 2), align: 'right' })), title: T('förlust (N²)', 'loss (N²)'), titleAt: V3(gap + 0.1, H + 0.3, 0) });
        const lc = []; for (let i = 0; i <= 120; i++) { const k = k0 + ((k1 - k0) * i) / 120; lc.push(V3(KX(k), LY(B.loss(k)), 0.01)); }
        ctx.root.add(tube(lc, 0.014, plastic(INK, 0.5), { segs: 240 }));
        ctx.root.add(ball(V3(KX(B.k), LY(B.L), 0.02), 0.045, plastic(BLA, 0.35), 16));
        ctx.label(`${T('minimum', 'minimum')} <var>k</var> = ${fmt(B.k, 1)} N/m`, V3(KX(B.k), LY(B.L) + 0.12, 0.02), { cls: 'blue', align: 'above' });
        // data: training (spheres), test measured (hollow boxes), test predicted (crosses)
        B.m.forEach((m, i) => {
          if (m === 0) return;
          if (B.isTrain[i]) ctx.root.add(ball(V3(X(B.dl[i]), Y(B.F[i]), 0.02), 0.042, plastic(TURK, 0.35), 16));
          if (B.isTest[i]) {
            const bx = mesh(new THREE.BoxGeometry(0.085, 0.085, 0.085), new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.4, wireframe: false, transparent: true, opacity: 0.35 }));
            bx.position.set(X(B.dl[i]), Y(B.F[i]), 0.02); ctx.root.add(bx);
            ctx.root.add(new THREE.LineSegments(new THREE.EdgesGeometry(bx.geometry), new THREE.LineBasicMaterial({ color: ORANGE })).translateX(X(B.dl[i])).translateY(Y(B.F[i])).translateZ(0.02));
          }
        });
        const crosses = B.testIdx.map(() => { const g = new THREE.Group(); for (const a of [Math.PI / 4, -Math.PI / 4]) { const b = mesh(new THREE.BoxGeometry(0.11, 0.018, 0.018), plastic(ROD, 0.4)); b.rotation.z = a; g.add(b); } ctx.root.add(g); return g; });
        const st = ctx.state; st.k = 20;
        const line = rod(V3(), V3(1, 0, 0), 0.012, plastic(ORANGE, 0.4), 10); line.userData.noFit = true; ctx.root.add(line);
        const errs = B.train.map(() => { const m = rod(V3(), V3(0, 1, 0), 0.007, plastic(ROD, 0.45), 6); m.userData.noFit = true; ctx.root.add(m); return m; });
        const kb = ball(V3(), 0.055, plastic(ORANGE, 0.35), 18); ctx.root.add(kb);
        const lineLab = ctx.label('', V3(), { cls: 'orange', align: 'left' });
        const legend = ctx.label(`<span style="color:${TURK}">●</span> ${T('träningsdata', 'training data')} &nbsp; <span style="color:${ORANGE}">□</span> ${T('testdata', 'test data')} &nbsp; <span style="color:${ROD}">✕</span> ${T('förutsagd', 'predicted')}`, V3(0.05, H + 0.02, 0), { cls: 'chip', align: 'left' });
        void legend;
        const apply = () => {
          const k = st.k;
          const end = Math.min(dlMax, (FMax * 0.98) / k);
          setRod(line, V3(0, 0, 0.012), V3(X(end), Y(k * end), 0.012));
          lineLab.pos.set(X(end) + 0.04, Y(k * end), 0.012); lineLab.set(`<var>F</var> = ${fmt(k, 1)} · Δ<var>l</var>`);
          B.train.forEach((i, j) => { setRod(errs[j], V3(X(B.dl[i]), Y(B.F[i]), 0.015), V3(X(B.dl[i]), Y(k * B.dl[i]), 0.015)); errs[j].visible = Math.abs(B.F[i] - k * B.dl[i]) / FMax * H > 0.004; });
          B.testIdx.forEach((i, j) => crosses[j].position.set(X(B.F[i] / k), Y(B.F[i]), 0.03));
          const L = B.loss(k);
          kb.position.set(KX(k), LY(L), 0.05);
          const tf = B.testIdx.length ? B.testIdx.reduce((s, i) => s + Math.abs(B.F[i] / k - B.dl[i]), 0) / B.testIdx.length : NaN;
          if (st.hud) st.hud.innerHTML = `<span><var>k</var> = <b>${fmt(k, 1)} N/m</b></span><span>${T('förlust', 'loss')} = <b>${fmt(L, L < 0.01 ? 6 : 3)} N²</b></span><span>${T('testfel', 'test error')} = <b>${fmt(tf * 1000, 1)} mm</b></span>`;
          if (st.out) st.out.textContent = `${fmt(k, 1)} N/m`;
        };
        ctx.controls(`<label class="ctl"><span>${T('Gissa <var>k</var>', 'Guess <var>k</var>')}</span><input type="range" min="5" max="45" step="0.1" value="20"><output></output></label><div class="hud"></div>
          <div class="btnrow"><button class="btn" data-a="g">${T('Gissningen 20 N/m (B5)', 'The guess 20 N/m (B5)')}</button><button class="btn" data-a="b">${T('Minimum (B6)', 'Minimum (B6)')}</button></div>`,
        (div) => {
          st.hud = div.querySelector('.hud'); st.out = div.querySelector('output');
          const s = div.querySelector('input');
          s.oninput = () => { st.k = Number(s.value); apply(); };
          div.querySelector('[data-a=g]').onclick = () => { st.k = 20; s.value = '20'; apply(); };
          div.querySelector('[data-a=b]').onclick = () => { st.k = B.k; s.value = String(B.k); apply(); };
        });
        apply();
      },
    },

    // ================================================================ figure 5: the oscillation and its spiral
    osc: {
      view: { elev: 16, azim: -26, fov: 26, margin: 1.05, limits: { azim: 50, up: 30, down: 14 }, shadow: 0.12, labelScale: 0.024 },
      build(ctx) {
        const top = 0.9, ax = 0.0, hang = 0.09;
        const sg = stand(ax, top); ctx.root.add(sg);
        const sp = helix(); sp.position.set(ax, top - 0.005, 0); ctx.root.add(sp);
        const hg = hanger(); hg.setCount(4); ctx.root.add(hg.group);
        const sn = sensor(); sn.position.set(ax + 0.015, 0, 0); ctx.root.add(sn);
        ctx.root.add(rod(V3(ax - 0.08, C.medel, 0), V3(ax + 0.08, C.medel, 0), 0.0015, flat(TURK, 0.9), 6, false));
        ctx.label(T('mittläge', 'centre'), V3(ax - 0.09, C.medel, 0), { cls: 'lab', align: 'right' });
        // the spiral: time to the right, velocity in depth, position (from the centre, in cm) up
        const t0 = C.t_fran, t1 = C.t[C.t.length - 1];
        const idx = C.t.map((_, i) => i).filter((i) => C.t[i] >= t0);
        const sMax = Math.max(...idx.map((i) => Math.abs(C.s[i] - C.medel))) * 1.15, vMax = Math.max(...idx.map((i) => Math.abs(C.v[i]))) * 1.15;
        const gx0 = 0.3, Lx = 1.6, Hh = 0.3, Dz = 0.3, yc = 0.55;
        const X = (t) => gx0 + ((t - t0) / (t1 - t0)) * Lx, Y = (s) => yc + ((s - C.medel) / sMax) * Hh, Z = (v) => (v / vMax) * Dz;
        const back = mesh(new THREE.PlaneGeometry(Lx, 2 * Hh), plastic('#FFFFFF', 0.9), false, true); back.position.set(gx0 + Lx / 2, yc, -Dz); ctx.root.add(back);
        const fl = mesh(new THREE.PlaneGeometry(Lx, 2 * Dz), plastic('#FFFFFF', 0.9), false, true); fl.rotation.x = -Math.PI / 2; fl.position.set(gx0 + Lx / 2, yc - Hh, 0); ctx.root.add(fl);
        const pts = idx.map((i) => V3(X(C.t[i]), Y(C.s[i]), Z(C.v[i])));
        const spiral = tube(pts, 0.006, plastic(TURK, 0.4), { segs: pts.length * 3 }); ctx.root.add(spiral);
        ctx.root.add(tube(idx.map((i) => V3(X(C.t[i]), Y(C.s[i]), -Dz + 0.004)), 0.0035, plastic(INK, 0.5), { segs: pts.length * 3 }));
        ctx.root.add(tube(idx.map((i) => V3(X(C.t[i]), yc - Hh + 0.004, Z(C.v[i]))), 0.0035, plastic(BLA, 0.5), { segs: pts.length * 3 }));
        const geo = spiral.geometry; const total = geo.index.count;
        ctx.label(T('tid <var>t</var>', 'time <var>t</var>'), V3(gx0 + Lx + 0.05, yc - Hh, 0), { cls: 'axis', align: 'left' });
        ctx.label(T('läge', 'position'), V3(gx0 - 0.02, yc + Hh, -Dz), { cls: 'axis', align: 'right' });
        ctx.label(T('hastighet', 'velocity'), V3(gx0 - 0.02, yc - Hh, Dz), { cls: 'axis', align: 'right' });
        ctx.label(T('skugga: <var>s</var>–<var>t</var>-grafen', 'shadow: the <var>s</var>–<var>t</var> graph'), V3(gx0 + Lx * 0.7, yc + Hh + 0.04, -Dz), { cls: 'muted', align: 'above' });
        ctx.label(T('skugga: <var>v</var>–<var>t</var>-grafen', 'shadow: the <var>v</var>–<var>t</var> graph'), V3(gx0 + Lx * 0.7, yc - Hh, Dz + 0.03), { cls: 'blue', align: 'below' });
        const dot = ball(V3(), 0.014, plastic(ORANGE, 0.3), 14); ctx.root.add(dot);
        const st = ctx.state; st.t = t0;
        const sAt = (t) => { let i = idx.findIndex((q) => C.t[q] > t); if (i <= 0) i = 1; const a = idx[i - 1], b = idx[i]; const f = clamp((t - C.t[a]) / (C.t[b] - C.t[a]), 0, 1); return [lerp(C.s[a], C.s[b], f), lerp(C.v[a], C.v[b], f), i]; };
        ctx.tick((dt) => {
          st.t += dt * 0.8; if (st.t > t1) st.t = t0;
          const [s, v, i] = sAt(st.t);
          hg.group.position.set(ax, s + hang, 0);
          sp.scale.set(1, top - 0.005 - (s + hang), 1);
          dot.position.set(X(st.t), Y(s), Z(v));
          geo.setDrawRange(0, Math.max(6, Math.floor((total * i) / idx.length / 6) * 6));
        });
        ctx.onShow(() => ctx.anim(true));
        if (ctx.reduceMotion) geo.setDrawRange(0, total);
      },
    },

    // ================================================================ figure 6: elastography (tissue stiffness)
    tissue: {
      view: { elev: 26, azim: -26, fov: 26, margin: 1.06, limits: { azim: 50, up: 30, down: 18 }, shadow: 0.14, labelScale: 0.024 },
      build(ctx) {
        const T = TEN, fmt = fmtEN, fmtS = fmtSEN; // this figure sits in an English-only section
        // units: cm. Block 12 x 5 x 8 cm, a stiffer lump inside.
        const W = 12, H = 5, Dp = 8, rho = 1000;
        const inc = { x: 1.6, y: 2.3, z: 0, r: 1.15 };
        const st = ctx.state; st.E = 5; st.t = 0; st.ai = false;
        const box = mesh(new THREE.BoxGeometry(W, H, Dp), glassy('#F4A6A6', 0.16, 0.4), false); box.position.y = H / 2; ctx.root.add(box);
        ctx.root.add(new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), new THREE.LineBasicMaterial({ color: '#E7898A', transparent: true, opacity: 0.6 })).translateY(H / 2));
        const lump = ball(V3(inc.x, inc.y, inc.z), inc.r, plastic('#9F1239', 0.55), 28); ctx.root.add(lump);
        // top surface (deforms) and front face (strain picture)
        const topG = new THREE.PlaneGeometry(W, Dp, 72, 48); topG.rotateX(-Math.PI / 2); topG.translate(0, H, 0);
        const top = mesh(topG, new THREE.MeshStandardMaterial({ color: '#F8C4C4', roughness: 0.55, transparent: true, opacity: 0.9, side: THREE.DoubleSide }), false, true);
        ctx.root.add(top);
        const base = Float32Array.from(topG.attributes.position.array);
        const front = new THREE.PlaneGeometry(W, H, 96, 40); front.translate(0, H / 2, Dp / 2 + 0.01);
        const colors = new Float32Array(front.attributes.position.count * 3); front.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const frontM = mesh(front, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92 }), false); ctx.root.add(frontM);
        const ring = mesh(new THREE.TorusGeometry(inc.r * 1.25, 0.06, 8, 48), flat('#FACC15'), false); ring.position.set(inc.x, inc.y, Dp / 2 + 0.05); ring.visible = false; ctx.root.add(ring);
        const aiLab = ctx.label(T('AI: styvt område', 'AI: stiff region'), V3(inc.x + inc.r * 1.35, inc.y + inc.r, Dp / 2 + 0.05), { cls: 'gold', align: 'left' }); aiLab.show(false);
        // the probe
        const probe = new THREE.Group();
        const head = rbox(3.2, 0.9, 1.6, plastic('#E2E8F0', 0.35), 0.35); head.position.y = 0.45; probe.add(head);
        const lens = rbox(3.0, 0.12, 1.3, plastic('#1E293B', 0.5), 0.05); lens.position.y = 0.04; probe.add(lens);
        const handle = rbox(1.7, 3.2, 1.2, plastic('#CBD5E1', 0.4), 0.5); handle.position.y = 2.3; probe.add(handle);
        probe.add(tube([V3(0, 3.8, 0), V3(0, 5.0, 0), V3(-1.5, 6.0, 0), V3(-4, 6.4, 0)], 0.18, plastic('#475569', 0.5), { segs: 30 }));
        ctx.root.add(probe);
        ctx.label(T('ultraljudsprob', 'ultrasound probe'), V3(1.1, H + 3.4, 0), { cls: 'strong', align: 'left' });
        ctx.label(T('styv knöl', 'stiff lump'), V3(inc.x, inc.y - inc.r - 0.3, Dp / 2), { cls: 'strong', align: 'below' });
        const col = ramp([[0, '#1E3A8A'], [0.25, '#2563EB'], [0.5, '#22C55E'], [0.75, '#FACC15'], [1, '#DC2626']]);
        const c = new THREE.Color();
        const inLump = (x, y, z = 0) => Math.exp(-((x - inc.x) ** 2 + (y - inc.y) ** 2 + (z - inc.z) ** 2) / (inc.r * inc.r));
        const paintFront = (press) => {
          const p = front.attributes.position;
          for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), y = p.getY(i);
            const depth = H - y;
            let strain = Math.exp(-(x * x) / 18) * Math.exp(-depth / 3.4); // spreads from the probe
            strain *= 1 - 0.8 * inLump(x, y);
            c.copy(col(c, clamp(strain * press * 1.1, 0, 1)));
            colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
          }
          front.attributes.color.needsUpdate = true;
        };
        const apply = (dt) => {
          st.t += dt;
          const cyc = (st.t % 2.6) / 2.6; // press, hold, release
          const press = cyc < 0.2 ? smooth(cyc / 0.2) : cyc < 0.72 ? 1 : cyc < 0.88 ? 1 - smooth((cyc - 0.72) / 0.16) : 0;
          const depth = (2.2 / st.E) * press; // softer tissue gives more
          const cs = Math.sqrt((st.E * 1000) / (3 * rho)); // shear-wave speed (m/s)
          const vis = cs * 2.2; // shown 45 times slower (cm/s on screen)
          const tw = ((st.t % 2.6) - 0.15);
          const pos = topG.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const x = base[i * 3], z = base[i * 3 + 2];
            const r2 = x * x + z * z, r = Math.sqrt(r2);
            let dy = -depth * Math.exp(-r2 / 5) * (1 - 0.55 * Math.exp(-((x - inc.x) ** 2 + (z - inc.z) ** 2) / 2.2));
            if (tw > 0) { const front_ = vis * tw; dy += 0.16 * Math.sin((r - front_) * 2.6) * Math.exp(-((r - front_) ** 2) / 0.9) * Math.exp(-tw * 0.5); }
            pos.setY(i, H + dy);
          }
          pos.needsUpdate = true; topG.computeVertexNormals();
          probe.position.set(0, H - depth * 0.92, 0);
          paintFront(press);
        };
        apply(0);
        ctx.tick((dt) => apply(dt));
        const update = () => {
          const cs = Math.sqrt((st.E * 1000) / (3 * rho));
          const kcol = (st.E * 1000 * 1e-4) / 0.04;
          const cat = st.E < 6 ? T('normal (under 6 kPa)', 'normal (below 6 kPa)') : st.E < 8 ? T('förhöjd styvhet', 'raised stiffness') : st.E < 12.5 ? T('avancerad fibros, ärrvävnad (från 8 kPa)', 'advanced fibrosis, scar tissue (from 8 kPa)') : T('skrumplever, cirros (från 12,5 kPa)', 'cirrhosis (from 12.5 kPa)');
          if (st.hud) st.hud.innerHTML = `<span>${T('skjuvvågens fart', 'shear-wave speed')} <var>c</var> = <b>${fmt(cs, 2)} m/s</b></span><span>${T('som fjäder (1 cm² × 4 cm)', 'as a spring (1 cm² × 4 cm)')}: <var>k</var> = <b>${fmt(kcol, 1)} N/m</b></span><span>${T('om det vore en lever', 'if it were a liver')}: <b>${cat}</b></span>`;
          ring.visible = st.ai; aiLab.show(st.ai);
        };
        ctx.controls(`<label class="ctl"><span>${T('Vävnadens styvhet <var>E</var>', 'Tissue stiffness <var>E</var>')}</span><input type="range" min="2" max="25" step="0.5" value="5"><output>5 kPa</output></label><div class="hud"></div>
          <div class="btnrow"><button class="btn" data-a="ai" aria-pressed="false">${T('Låt AI markera det styva området', 'Let AI mark the stiff region')}</button></div>`,
        (div) => {
          st.hud = div.querySelector('.hud');
          const s = div.querySelector('input'), o = div.querySelector('output');
          s.oninput = () => { st.E = Number(s.value); o.textContent = `${fmt(st.E, 1)} kPa`; update(); };
          const b = div.querySelector('[data-a=ai]'); b.onclick = () => { st.ai = !st.ai; b.setAttribute('aria-pressed', String(st.ai)); update(); };
        });
        update();
        ctx.onShow(() => ctx.anim(true));
      },
    },

    // ================================================================ figure 7: what an accelerometer in the ball felt
    fall: {
      view: { elev: 16, azim: -18, fov: 26, margin: 1.05, limits: { azim: 45, up: 30, down: 12 }, shadow: 0.1, labelScale: 0.024 },
      build(ctx) {
        const T = TEN, fmt = fmtEN, fmtS = fmtSEN; // this figure sits in an English-only section
        const t0 = A.t[0], t1 = A.t[A.t.length - 1];
        const Lx = 3.6, Hy = 0.6, X = (t) => ((t - t0) / (t1 - t0)) * Lx, Y = (g) => clamp(g, -0.2, 3.6) * Hy;
        const phase = (i) => (A.sel[i] ? 'fly' : A.acc[i] > 1.35 ? 'hit' : 'hand');
        const colOf = { fly: BLA, hit: ORANGE, hand: GRA };
        const bw = (Lx / A.t.length) * 0.78;
        A.t.forEach((t, i) => {
          const h = Math.max(0.006, Y(A.acc[i]));
          const b = mesh(new THREE.BoxGeometry(bw, h, 0.22), plastic(colOf[phase(i)], 0.45));
          b.position.set(X(t), h / 2, 0); ctx.root.add(b);
        });
        ctx.root.add(rbox(Lx + 0.2, 0.02, 0.5, plastic('#F1F4F8', 0.7), 0.01)); ctx.root.children[ctx.root.children.length - 1].position.set(Lx / 2, -0.012, 0);
        for (const g of [0, 1, 2, 3]) {
          ctx.root.add(lines([[V3(-0.05, Y(g), -0.15), V3(Lx + 0.05, Y(g), -0.15)]], '#94A3B8'));
          ctx.label(`${fmt(g, 0)} g`, V3(-0.08, Y(g), -0.15), { cls: 'tick', align: 'right' });
        }
        const fly = A.t.map((t, i) => (A.sel[i] ? t : null)).filter((x) => x !== null);
        ctx.label(T('i handen ≈ 1 g', 'in the hand ≈ 1 g'), V3(X(t0 + 0.25), Y(1) + 0.12, 0), { cls: 'muted', align: 'above' });
        ctx.label(T(`fritt fall ≈ ${fmt(A.accFlight, 1)} g`, `free fall ≈ ${fmt(A.accFlight, 1)} g`), V3(X((fly[0] + fly[fly.length - 1]) / 2), Y(0.4) + 0.05, 0), { cls: 'blue', align: 'above' });
        const pk = A.acc.indexOf(A.accPeak);
        ctx.label(T(`stöt ≈ ${fmt(A.accPeak, 1)} g`, `jolt ≈ ${fmt(A.accPeak, 1)} g`), V3(X(A.t[pk]), Y(A.accPeak) + 0.06, 0), { cls: 'orange', align: 'above' });
        // the watch
        const watch = new THREE.Group(); watch.position.set(Lx + 0.75, 0.8, 0.1); ctx.root.add(watch);
        watch.add(rbox(0.5, 0.58, 0.14, plastic('#1F2937', 0.35), 0.12));
        const scr = canvasTex(256, 300, () => {});
        const screen = mesh(new THREE.PlaneGeometry(0.42, 0.5), new THREE.MeshBasicMaterial({ map: scr }), false); screen.position.z = 0.072; watch.add(screen);
        for (const s of [1, -1]) { const band = rbox(0.34, 0.5, 0.05, plastic('#334155', 0.7), 0.04); band.position.set(0, s * 0.5, -0.02); watch.add(band); }
        const crown = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 16), metal('#9CA3AF', 0.3)); crown.rotation.z = Math.PI / 2; crown.position.set(0.27, 0.06, 0); watch.add(crown);
        const cursor = mesh(new THREE.BoxGeometry(0.012, 2.2, 0.012), flat('#0F172A', 0.5), false); cursor.userData.noFit = true; ctx.root.add(cursor);
        const draw = (t, g, ph) => {
          const cx = scr.userData.ctx, w = 256, h = 300;
          cx.fillStyle = '#05070B'; cx.fillRect(0, 0, w, h);
          cx.fillStyle = '#94A3B8'; cx.font = `500 26px ${FONT}`; cx.textAlign = 'center'; cx.fillText(T('accelerometer', 'accelerometer'), w / 2, 46);
          cx.fillStyle = ph === 'fly' ? '#60A5FA' : ph === 'hit' ? '#FBBF24' : '#E2E8F0'; cx.font = `700 70px ${FONT}`;
          cx.fillText(`${fmt(g, 1)} g`, w / 2, 150);
          cx.font = `600 30px ${FONT}`;
          cx.fillText(ph === 'fly' ? T('fritt fall!', 'free fall!') : ph === 'hit' ? T('stöt!', 'jolt!') : T('i handen', 'in the hand'), w / 2, 215);
          cx.fillStyle = '#334155'; cx.fillRect(28, 250, 200, 8); cx.fillStyle = '#22C55E'; cx.fillRect(28, 250, 200 * ((t - t0) / (t1 - t0)), 8);
          scr.needsUpdate = true;
        };
        const st = ctx.state; st.t = t0;
        ctx.tick((dt) => {
          st.t += dt * 0.55; if (st.t > t1) st.t = t0;
          const i = clamp(Math.round(((st.t - t0) / (t1 - t0)) * (A.t.length - 1)), 0, A.t.length - 1);
          cursor.position.set(X(st.t), 1.05, 0.14);
          draw(st.t, A.acc[i], phase(i));
          watch.rotation.y = -0.35 + 0.12 * Math.sin(st.t * 1.3);
        });
        draw(t0, A.acc[0], 'hand');
        ctx.onShow(() => ctx.anim(true));
      },
    },

    // ================================================================ figure 8: the computer finds the equation
    sindy: {
      view: { elev: 18, azim: -10, fov: 24, margin: 1.06, limits: { azim: 50, up: 30, down: 16 }, shadow: 0.12, labelScale: 0.024 },
      build(ctx) {
        const T = TEN, fmt = fmtEN, fmtS = fmtSEN; // this figure sits in an English-only section
        if (!D) { ctx.label(T('För lite data för att hitta en ekvation.', 'Too little data to find an equation.'), V3(0, 0.5, 0), { cls: 'strong' }); ctx.root.add(rbox(3, 0.05, 1, plastic('#F1F4F8', 0.7))); return; }
        const gap = 0.62, n = TERMS.length, x0 = -2.75;
        const fmax = Math.max(...D.fullNorm), cmax = Math.max(...D.fullNorm);
        const hOf = (v, m) => 0.08 + 1.35 * Math.sqrt(v / m);
        const colors = ['#64748B', BLA, LILA, '#0EA5E9', '#14B8A6', '#F97316'];
        const tiles = TERMS.map((term, j) => {
          const m = rbox(0.46, 1, 0.46, plastic(colors[j], 0.4), 0.05);
          const x = x0 + j * gap;
          ctx.root.add(m);
          ctx.label(`<b>${term}</b>`, V3(x, -0.04, 0.3), { cls: 'big', align: 'below' });
          const val = ctx.label('', V3(x, 0.2, 0), { cls: 'chip', align: 'above' });
          return { m, x, h0: hOf(D.fullNorm[j], fmax), h1: D.chosen.includes(j) ? hOf(D.chosenNorm[j], cmax) : 0.02, j, val };
        });
        const plat = rbox(n * gap + 0.25, 0.04, 0.85, plastic('#F1F4F8', 0.7), 0.01); plat.position.set(x0 + ((n - 1) * gap) / 2, -0.02, 0); ctx.root.add(plat);
        ctx.label(T('termer att välja mellan', 'terms to choose from'), V3(x0 + ((n - 1) * gap) / 2, 1.6, 0), { cls: 'muted', align: 'above' });
        // the Pareto front: the error of the best equation with 1, 2, ... 6 terms
        const errs = D.pareto.map((p) => 1 - p.r2), emax = Math.max(...errs);
        const px0 = 1.15, pg = 0.42;
        D.pareto.forEach((p, q) => {
          const h = 0.06 + 1.2 * (errs[q] / emax);
          const chosen = p.r === D.chosen.length;
          const b = rbox(0.28, h, 0.28, plastic(chosen ? '#16A34A' : '#CBD5E1', 0.45), 0.03);
          b.position.set(px0 + q * pg, h / 2, 0); ctx.root.add(b);
          ctx.label(String(p.r), V3(px0 + q * pg, -0.04, 0.25), { cls: 'tick', align: 'below' });
        });
        const plat2 = rbox(D.pareto.length * pg + 0.15, 0.03, 0.6, plastic('#F1F4F8', 0.7), 0.01); plat2.position.set(px0 + ((D.pareto.length - 1) * pg) / 2, -0.015, 0); ctx.root.add(plat2);
        ctx.label(T('fel mot antal termer', 'error against number of terms'), V3(px0 + ((D.pareto.length - 1) * pg) / 2, 1.42, 0), { cls: 'muted', align: 'above' });
        const st = ctx.state; st.u = 0; st.target = 0;
        const apply = () => {
          const e = smooth(st.u);
          for (const tl of tiles) {
            const h = lerp(tl.h0, tl.h1, e);
            tl.m.scale.set(1, h, 1); tl.m.position.set(tl.x, h / 2, 0);
            const keep = D.chosen.includes(tl.j);
            tl.m.material = !keep && e > 0.5 ? plastic('#E2E8F0', 0.6) : plastic(colors[tl.j], 0.4);
            tl.val.pos.set(tl.x, h + 0.04, 0);
            tl.val.set(e > 0.99 && keep ? fmt(D.coef[tl.j], tl.j === 1 ? 1 : 2) : '');
            tl.val.show(e > 0.99 && keep);
          }
          if (st.hud) st.hud.innerHTML = e > 0.99
            ? `<span>${T('Datorn valde', 'The computer chose')} <b>${D.chosen.length} ${T('av 6 termer', 'of 6 terms')}</b></span><span><var>R</var>² = <b>${fmt(D.r2, 4)}</b></span>`
            : `<span>${T('Alla 6 termer, 63 kombinationer att pröva', 'All 6 terms, 63 combinations to try')}</span>`;
        };
        apply();
        ctx.tick((dt) => {
          if (st.u === st.target) return;
          st.u = st.target > st.u ? Math.min(st.target, st.u + dt / 1.6) : Math.max(st.target, st.u - dt / 0.8);
          apply();
          if (st.u === st.target) ctx.anim(false);
        });
        ctx.controls(`<div class="btnrow"><button class="btn" data-a="go">▶ ${T('Låt datorn välja termer', 'Let the computer choose terms')}</button><button class="btn" data-a="back">↺ ${T('Alla termer', 'All terms')}</button></div><div class="hud"></div>`,
          (div) => { st.hud = div.querySelector('.hud'); div.querySelector('[data-a=go]').onclick = () => { st.target = 1; ctx.anim(true); }; div.querySelector('[data-a=back]').onclick = () => { st.target = 0; ctx.anim(true); }; apply(); });
        ctx.onShow(() => { if (ctx.reduceMotion) { st.u = st.target = 1; apply(); } else setTimeout(() => { st.target = 1; ctx.anim(true); }, 1200); });
      },
    },
  };
}
