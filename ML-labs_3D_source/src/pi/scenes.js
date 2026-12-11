// The 3D figures of the summary of ML-labb 1. All values come from data.js (the notebook's formulas).
import {
  THREE, V3, plastic, metal, glassy, flat, mesh, rod, setRod, arrow, ball, tube, lines, rbox, surface, ramp,
  axis, niceTicks, clamp, smooth, lerp, canvasTex, FONT,
} from '../engine/kit.js';
import { T, fmt, fmtS, TEN, fmtEN, fmtSEN } from '../engine/i18n.js';

// the notebook's colours
const TEAL = '#15605A', TEAL2 = '#4F9D93', TEAL3 = '#A7D3CC', RED = '#C00000', NAVY = '#1F3864', GOLD = '#D19A1C', ORANGE = '#F59E0B', SLATE = '#64748B';

export function makeScenes(R) {
  const names = (i) => R.name(i); // the object's name in the current language
  const sortedBy = (arr) => arr.map((_, i) => i).sort((a, b) => arr[a] - arr[b]);

  return {
    // ================================================================ figure 1: every object rolls one turn
    roll: {
      view: { elev: 30, azim: -8, fov: 24, margin: 1.06, limits: { azim: 45, up: 30, down: 22 }, shadow: 0.16, labelScale: 0.022 },
      build(ctx) {
        const S = 0.04; // world units per cm
        const order = sortedBy(R.d); // the smallest object nearest the camera
        const n = order.length, laneZ = 0.42;
        const objs = [];
        const framePt = (p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.001, 0.001), flat('#fff')); m.visible = false; m.position.copy(p); ctx.root.add(m); };
        ctx.root.add(rod(V3(0, 0.004, -0.25), V3(0, 0.004, (n - 1) * laneZ + 0.25), 0.008, plastic(NAVY, 0.5), 8, false));
        order.forEach((i, j) => {
          const d = R.d[i], C = R.C[i], r = (d / 2) * S, z = (n - 1 - j) * laneZ;
          const tubeR = Math.max(0.012, Math.min(0.045, r * 0.1));
          const holder = new THREE.Group(); holder.position.set(0, r, z); ctx.root.add(holder);
          const spin = new THREE.Group(); holder.add(spin);
          spin.add(mesh(new THREE.TorusGeometry(r, tubeR, 14, 72), plastic(TEAL, 0.42)));
          spin.add(ball(V3(0, -r, 0), tubeR * 1.5, plastic(RED, 0.4), 14));
          // the diameter at the start (it stays behind when the ring rolls away)
          ctx.root.add(rod(V3(0, 0.002, z), V3(0, 2 * r, z), Math.max(0.006, tubeR * 0.45), plastic(NAVY, 0.5), 8));
          // the track: pieces as long as the diameter, the last (shorter) piece in gold
          const segs = [];
          let start = 0, k = 0;
          while (start < C - 1e-9) {
            const len = Math.min(d, C - start);
            const col = len < d - 1e-9 ? GOLD : k % 2 ? TEAL3 : TEAL2;
            const m = mesh(new THREE.BoxGeometry(1, 0.012, 0.075), plastic(col, 0.6), false, true);
            m.visible = false; ctx.root.add(m);
            segs.push({ m, start: start * S, len: len * S });
            start += len; k++;
          }
          const lab = ctx.label(names(i), V3(r + 0.05, r, z), { cls: 'strong', align: 'left' });
          framePt(V3(-r, 0, z)); framePt(V3(-r, 2 * r, z)); framePt(V3(C * S + r, 0, z)); framePt(V3(C * S + r, 2 * r, z)); framePt(V3(C * S + r + 1.45, r, z));
          objs.push({ i, d, C, r, z, holder, spin, segs, lab });
        });
        const st = ctx.state; st.u = 0; st.target = 0;
        const apply = () => {
          const u = st.u;
          for (const o of objs) {
            const x = u * o.C * S;
            o.spin.rotation.z = -u * Math.PI * 2;
            o.holder.position.x = x;
            for (const sg of o.segs) {
              const vis = clamp(x - sg.start, 0, sg.len);
              sg.m.visible = vis > 1e-4;
              sg.m.scale.x = Math.max(vis, 1e-4);
              sg.m.position.set(sg.start + vis / 2, 0.006, o.z);
            }
            o.lab.pos.set(x + o.r + 0.05, o.r, o.z);
            o.lab.set(u > 0.999 ? `${names(o.i)} <span class="muted">·</span> <var>C</var>/<var>d</var> = ${fmt(o.C / o.d, 3)}` : names(o.i));
          }
          if (st.out) st.out.textContent = `${Math.round(u * 100)} %`;
          if (st.slider && document.activeElement !== st.slider) st.slider.value = String(u);
        };
        apply();
        ctx.tick((dt) => {
          if (st.u === st.target) return;
          const step = dt / 3.2;
          st.u = st.target > st.u ? Math.min(st.target, st.u + step) : Math.max(st.target, st.u - step * 1.6);
          apply();
          if (st.u === st.target) ctx.anim(false);
        });
        const go = (t) => { st.target = t; ctx.anim(true); };
        ctx.controls(`
          <div class="btnrow"><button class="btn" data-a="play">▶ ${T('Rulla ett varv', 'Roll one turn')}</button>
          <button class="btn" data-a="back">↺ ${T('Tillbaka', 'Back')}</button></div>
          <label class="ctl"><span>${T('Hur långt', 'How far')}</span><input type="range" min="0" max="1" step="0.001" value="0"><output>0 %</output></label>`,
        (div) => {
          st.slider = div.querySelector('input'); st.out = div.querySelector('output');
          div.querySelector('[data-a=play]').onclick = () => go(1);
          div.querySelector('[data-a=back]').onclick = () => go(0);
          st.slider.oninput = () => { st.u = st.target = Number(st.slider.value); apply(); ctx.wake(300); };
        });
        ctx.onShow(() => { if (ctx.reduceMotion) { st.u = st.target = 1; apply(); } else setTimeout(() => go(1), 700); });
      },
    },

    // ================================================================ figure 2: the weighted vote (a balance)
    balance: {
      view: { elev: 18, azim: -14, fov: 24, margin: 1.06, limits: { azim: 50, up: 30, down: 16 }, shadow: 0.13, labelScale: 0.024 },
      build(ctx) {
        const vals = [...R.ratio, Math.PI, R.k, R.meanRatio];
        let lo = Math.floor((Math.min(...vals) - 0.006) * 100) / 100, hi = Math.ceil((Math.max(...vals) + 0.006) * 100) / 100;
        const W = 4.6, X = (v) => ((v - lo) / (hi - lo) - 0.5) * W;
        const beamY = 0.62;
        const beam = new THREE.Group(); ctx.root.add(beam); beam.position.y = beamY;
        beam.add(rbox(W + 0.3, 0.09, 0.62, plastic('#E8DCC4', 0.62), 0.02));
        const { ticks, step } = niceTicks(lo, hi, 7);
        for (let v = lo; v <= hi + 1e-9; v += step / (step >= 0.02 ? 4 : 2)) {
          const major = ticks.some((t) => Math.abs(t - v) < 1e-9);
          beam.add(mesh(new THREE.BoxGeometry(0.012, 0.005, major ? 0.16 : 0.08), plastic('#6B5B3E', 0.6), false));
          beam.children[beam.children.length - 1].position.set(X(v), 0.047, 0.31 - (major ? 0.08 : 0.04));
        }
        for (const t of ticks) ctx.label(fmt(t, 2), V3(X(t), beamY - 0.02, 0.36), { cls: 'tick', align: 'below' });
        // fulcrum (a triangular prism) on a base plate
        const tri = new THREE.Shape(); tri.moveTo(-0.22, 0); tri.lineTo(0.22, 0); tri.lineTo(0, beamY - 0.045); tri.closePath();
        const prism = mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.42, bevelEnabled: false }), plastic(NAVY, 0.45));
        prism.position.z = -0.21;
        const fulcrum = new THREE.Group(); fulcrum.add(prism); ctx.root.add(fulcrum);
        ctx.root.add(rbox(W + 0.6, 0.04, 1.1, plastic('#F1F4F8', 0.7), 0.015));
        ctx.root.children[ctx.root.children.length - 1].position.y = -0.02;
        // pi as a gold flag
        const px = X(Math.PI);
        beam.add(rod(V3(px, 0.045, -0.24), V3(px, 0.75, -0.24), 0.012, plastic(GOLD, 0.4), 10));
        const flag = mesh(new THREE.BoxGeometry(0.26, 0.15, 0.01), plastic(GOLD, 0.45)); flag.position.set(px + 0.13, 0.67, -0.24); beam.add(flag);
        ctx.label(`π = ${fmt(Math.PI, 4)}`, V3(px + 0.3, beamY + 0.88, -0.24), { cls: 'gold', align: 'center' });
        // weights: volume proportional to d^2, standing on each object's own ratio C/d
        const wmax = Math.max(...R.weight);
        const pucks = R.d.map((_, i) => {
          const r0 = 0.07 + 0.28 * Math.sqrt(R.weight[i] / wmax);
          const m = mesh(new THREE.CylinderGeometry(1, 1, 1, 40), plastic(i === R.largest ? TEAL : TEAL2, 0.45));
          beam.add(m);
          const lab = ctx.label(`${names(i)} <span class="muted">${fmt(100 * R.weight[i], R.weight[i] < 0.01 ? 1 : 0)} %</span>`, V3(), { cls: 'strong', align: 'above' });
          return { i, m, r0, r: r0, x: X(R.ratio[i]), y: 0, a: 1, lab };
        });
        const byW = R.weight.map((w, i) => i).sort((a, b) => R.weight[b] - R.weight[a]);
        const labelled = new Set(byW.slice(0, 3));
        const H = 0.11;
        const st = ctx.state;
        st.mode = 'ls';
        const layout = () => {
          // stack the weights so that they do not overlap
          const placed = [];
          const vis = pucks.filter((p) => p.a > 0.01).sort((a, b) => b.r - a.r);
          for (const p of vis) {
            let level = 0;
            while (placed.some((q) => q.level === level && Math.abs(q.x - p.x) < q.r + p.r + 0.02)) level++;
            p.level = level; placed.push(p);
          }
          for (const p of pucks) {
            const y = 0.045 + (p.level || 0) * (H + 0.012) + H / 2;
            p.m.scale.set(p.r, H, p.r); p.m.position.set(p.x, y + (1 - p.a) * 0.6, 0);
            p.m.visible = p.a > 0.01;
            const covered = (p.level || 0) === 0 && pucks.some((q) => q !== p && q.a > 0.01 && (q.level || 0) > 0 && Math.abs(q.x - p.x) < q.r + p.r + 0.02);
            if ((p.level || 0) > 0) { p.lab.align = 'left'; p.lab.pos.set(p.x + p.r + 0.05, beamY + y + 0.02 + (1 - p.a) * 0.6, 0); }
            else if (covered) { p.lab.align = 'right'; p.lab.pos.set(p.x - p.r - 0.05, beamY + y + (1 - p.a) * 0.6, 0.1); }
            else { p.lab.align = 'above'; p.lab.pos.set(p.x, beamY + y + H / 2 + 0.03 + (1 - p.a) * 0.6, 0); }
            p.lab.show(p.a > 0.5 && labelled.has(p.i));
          }
        };
        const target = () => {
          const ws = R.d.map((d, i) => (st.mode === 'equal' ? 1 : st.mode === 'nolargest' && i === R.largest ? 0 : d * d));
          const k = ws.reduce((s, w, i) => s + w * R.ratio[i], 0) / ws.reduce((s, w) => s + w, 0);
          return { k, ws };
        };
        const kLab = ctx.callout('', V3(X(R.k), 0.22, 0.22), V3(X(R.k) + 0.9, 0.12, 0.85), 'right');
        st.fx = X(R.k); st.k = R.k;
        const setLabel = () => {
          const t = { ls: T('minsta kvadratmetoden', 'least squares'), equal: T('lika vikter', 'equal weights'), nolargest: T('utan det största föremålet', 'without the largest object') }[st.mode];
          kLab.set(`${T('balanspunkt', 'balance point')} <b>k = ${fmt(st.k, 4)}</b><br><span class="small">${t}</span>`);
        };
        const apply = () => {
          fulcrum.position.x = st.fx;
          kLab.anchor.set(st.fx, 0.22, 0.22); kLab.end.set(st.fx + 0.9, 0.12, 0.85);
          layout();
        };
        setLabel(); apply();
        st.anim = null;
        const change = (mode) => {
          st.mode = mode;
          const { k, ws } = target();
          st.anim = { t: 0, fx0: st.fx, fx1: X(k), k0: st.k, k1: k, r0: pucks.map((p) => p.r), r1: pucks.map((p, i) => (ws[i] === 0 ? p.r : mode === 'equal' ? 0.17 : p.r0)), a0: pucks.map((p) => p.a), a1: ws.map((w) => (w === 0 ? 0 : 1)) };
          ctx.anim(true);
          for (const b of st.btns) b.setAttribute('aria-pressed', String(b.dataset.m === mode));
        };
        ctx.tick((dt) => {
          const a = st.anim; if (!a) return;
          a.t = Math.min(1, a.t + dt / 1.1); const e = smooth(a.t);
          st.fx = lerp(a.fx0, a.fx1, e); st.k = lerp(a.k0, a.k1, e);
          pucks.forEach((p, i) => { p.r = lerp(a.r0[i], a.r1[i], e); p.a = lerp(a.a0[i], a.a1[i], e); });
          // the beam tips a little while the balance point is moving
          beam.rotation.z = Math.sin(a.t * Math.PI) * 0.05 * Math.sign(a.fx0 - a.fx1);
          setLabel(); apply();
          if (a.t >= 1) { st.anim = null; beam.rotation.z = 0; ctx.anim(false); }
        });
        ctx.controls(`<div class="btnrow">
          <button class="btn" data-m="ls" aria-pressed="true">${T('Vikt ∝ d² (minsta kvadratmetoden)', 'Weight ∝ d² (least squares)')}</button>
          <button class="btn" data-m="equal">${T('Lika vikt för alla', 'Equal weights')}</button>
          <button class="btn" data-m="nolargest">${T('Utan det största föremålet', 'Without the largest object')}</button></div>`,
        (div) => { st.btns = [...div.querySelectorAll('[data-m]')]; for (const b of st.btns) b.onclick = () => change(b.dataset.m); });
      },
    },

    // ================================================================ figure 3: the model, the errors and the squares
    fit: {
      view: { elev: 12, azim: -24, fov: 24, margin: 1.05, limits: { azim: 45, up: 30, down: 10 }, shadow: 0.1, labelScale: 0.024, groundY: -0.01 },
      build(ctx) {
        const dMax = Math.max(40, Math.ceil((Math.max(...R.d) * 1.15) / 5) * 5);
        const cMax = Math.max(120, Math.ceil((Math.max(...R.C) * 1.15) / 20) * 20);
        const sx = 3.6 / dMax, sy = 3.0 / cMax;
        const P = (d, C, z = 0) => V3(d * sx, C * sy, z);
        // back wall with a grid
        const wall = mesh(new THREE.PlaneGeometry(dMax * sx, cMax * sy), plastic('#FFFFFF', 0.9), false, true);
        wall.position.set((dMax * sx) / 2, (cMax * sy) / 2, -0.03); ctx.root.add(wall);
        const gl = [];
        const tx = niceTicks(0, dMax, 8), ty = niceTicks(0, cMax, 6);
        for (const t of tx.ticks) gl.push([P(t, 0, -0.025), P(t, cMax, -0.025)]);
        for (const t of ty.ticks) gl.push([P(0, t, -0.025), P(dMax, t, -0.025)]);
        ctx.root.add(lines(gl, '#CBD5E1'));
        axis(ctx, P(0, 0), P(dMax + 2, 0), { ticks: tx.ticks.map((t) => ({ at: P(t, 0), text: fmt(t, 0) })), title: T('diameter <var>d</var> (cm)', 'diameter <var>d</var> (cm)'), titleAt: P(dMax * 0.55, -cMax * 0.13) });
        axis(ctx, P(0, 0), P(0, cMax + 4), { tickDir: V3(-1, 0, 0), ticks: ty.ticks.map((t) => ({ at: P(0, t), text: fmt(t, 0), align: 'right' })), title: T('omkrets <var>C</var> (cm)', 'circumference <var>C</var> (cm)'), titleAt: P(dMax * 0.02, cMax + 10), titleCls: 'axis' });
        // pillars and points
        const pts = R.d.map((d, i) => {
          ctx.root.add(rod(P(d, 0, 0), P(d, R.C[i], 0), 0.012, plastic(TEAL3, 0.6), 8));
          ctx.root.add(ball(P(d, R.C[i], 0), 0.045, plastic(TEAL, 0.35), 18));
          return P(d, R.C[i], 0);
        });
        const st = ctx.state; st.k = 3.0; st.mag = 1; st.showPi = false;
        const line = rod(P(0, 0, 0.005), P(dMax, dMax * st.k, 0.005), 0.016, plastic(RED, 0.4), 10); ctx.root.add(line);
        const piLine = rod(P(0, 0, 0.012), P(dMax, dMax * Math.PI, 0.012), 0.01, plastic(NAVY, 0.4), 8); ctx.root.add(piLine); piLine.visible = false;
        const piLab = ctx.label(`π`, P(dMax * 0.97, dMax * Math.PI * 0.97 + cMax * 0.03, 0), { cls: 'navy', align: 'right' }); piLab.show(false);
        const lineLab = ctx.label('', P(dMax * 0.98, 0, 0.02), { cls: 'red', align: 'left' });
        const errs = R.d.map(() => { const m = rod(V3(), V3(0, 0.1, 0), 0.007, plastic(RED, 0.5), 6); ctx.root.add(m); return m; });
        const sqMat = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.6, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
        const sqs = R.d.map(() => { const m = mesh(new THREE.PlaneGeometry(1, 1), sqMat, false); ctx.root.add(m); return m; });
        const magLab = ctx.label(T('felen 10 gånger större', 'errors 10 times larger'), P(dMax * 0.04, cMax * 0.93, 0), { cls: 'chip', align: 'left' });
        const apply = () => {
          const k = st.k;
          const end = Math.min(dMax, (cMax * 0.98) / k);
          setRod(line, P(0, 0, 0.005), P(end, end * k, 0.005));
          lineLab.pos.copy(P(end, end * k, 0.02)); lineLab.set(`<var>C</var> = ${fmt(k, 3)} · <var>d</var>`);
          let L = 0;
          R.d.forEach((d, i) => {
            const r = R.C[i] - k * d; L += r * r;
            const top = pts[i], onLine = P(d, k * d, 0.008);
            setRod(errs[i], top.clone().setZ(0.008), onLine);
            errs[i].visible = Math.abs(r) * sy > 0.002;
            const side = Math.abs(r) * sy * st.mag;
            sqs[i].scale.set(Math.max(side, 1e-4), Math.max(side, 1e-4), 1);
            sqs[i].position.set(top.x + side / 2, top.y - Math.sign(r) * side / 2, 0.02);
            sqs[i].visible = side > 0.003;
          });
          magLab.show(st.mag > 1);
          piLine.visible = st.showPi; piLab.show(st.showPi);
          if (st.hud) st.hud.innerHTML = `<span><var>k</var> = <b>${fmt(k, 3)}</b></span><span>${T('felsumma', 'loss')} <var>L</var>(<var>k</var>) = <b>${fmt(L, 2)}</b> cm²</span><span class="muted">${T('bästa', 'best')}: <var>k</var> = ${fmt(R.k, 4)}, <var>L</var> = ${fmt(R.L_min, 2)} cm²</span>`;
          if (st.out) st.out.textContent = fmt(k, 3);
        };
        ctx.controls(`<label class="ctl"><span>${T('Gissa <var>k</var>', 'Guess <var>k</var>')}</span><input type="range" min="2.5" max="3.8" step="0.001" value="3"><output></output></label>
          <div class="hud"></div>
          <div class="btnrow"><button class="btn" data-a="g">${T('Gissningen 3,0', 'The guess 3.0')}</button><button class="btn" data-a="best">${T('Bästa <var>k</var>', 'Best <var>k</var>')}</button>
          <button class="btn" data-a="mag" aria-pressed="false">${T('Felen 10× större', 'Errors 10× larger')}</button><button class="btn" data-a="pi" aria-pressed="false">${T('Visa π-linjen', 'Show the π line')}</button></div>`,
        (div) => {
          st.hud = div.querySelector('.hud'); st.out = div.querySelector('output');
          const s = div.querySelector('input');
          s.oninput = () => { st.k = Number(s.value); apply(); };
          div.querySelector('[data-a=g]').onclick = () => { st.k = 3; s.value = '3'; apply(); };
          div.querySelector('[data-a=best]').onclick = () => { st.k = R.k; s.value = String(R.k); apply(); };
          const mb = div.querySelector('[data-a=mag]'); mb.onclick = () => { st.mag = st.mag > 1 ? 1 : 10; mb.setAttribute('aria-pressed', String(st.mag > 1)); apply(); };
          const pb = div.querySelector('[data-a=pi]'); pb.onclick = () => { st.showPi = !st.showPi; pb.setAttribute('aria-pressed', String(st.showPi)); apply(); };
        });
        apply();
      },
    },

    // ================================================================ figure 4: the valley becomes a bowl
    bowl: {
      view: { elev: 50, azim: -28, fov: 26, margin: 1.1, limits: { azim: 60, up: 30, down: 22 }, shadow: 0.1, labelScale: 0.024 },
      build(ctx) {
        const [k0, k1] = R.kGrid, [m0, m1] = R.mGrid;
        const W = 1.7;
        const X = (k) => ((k - k0) / (k1 - k0) - 0.5) * 2 * W;
        const Z = (m) => -((m - m0) / (m1 - m0) - 0.5) * 2 * W;
        let Lmax = 0;
        for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) Lmax = Math.max(Lmax, R.L(k0 + ((k1 - k0) * i) / 40, m0 + ((m1 - m0) * j) / 40));
        const HY = 1.35, Y = (L) => (L / Lmax) * HY;
        const kOf = (x) => k0 + (x / (2 * W) + 0.5) * (k1 - k0), mOf = (z) => m0 + (-z / (2 * W) + 0.5) * (m1 - m0);
        const col = ramp([[0, '#0E3F3A'], [0.06, TEAL], [0.3, '#6FA8A0'], [1, '#EEF6F4']]);
        ctx.root.add(surface((x, z) => Y(R.L(kOf(x), mOf(z))), [-W, W], [-W, W], 64, 64, (c, x, y) => col(c, y / HY)));
        // the valley from Del 4 (m = 0)
        if (m0 < 0 && m1 > 0) {
          const vp = []; for (let i = 0; i <= 80; i++) { const k = k0 + ((k1 - k0) * i) / 80; vp.push(V3(X(k), Y(R.L(k, 0)) + 0.012, Z(0))); }
          ctx.root.add(tube(vp, 0.014, plastic(NAVY, 0.4), { segs: 160 }));
          ctx.label(T('er dal från Del 4 (<var>m</var> = 0)', 'your valley from part 4 (<var>m</var> = 0)'), V3(X(k1) + 0.05, Y(R.L(k1, 0)) + 0.1, Z(0)), { cls: 'navy', align: 'left' });
        }
        // the bottom (two parameters) and the one-parameter answer
        const flagAt = (k, m, color, h) => { const b = V3(X(k), Y(R.L(k, m)), Z(m)); ctx.root.add(rod(b, b.clone().setY(b.y + h), 0.012, plastic(color, 0.45), 8)); ctx.root.add(ball(b.clone().setY(b.y + h), 0.045, plastic(color, 0.4), 16)); return b.clone().setY(b.y + h); };
        const top2 = flagAt(R.k2, R.m2, RED, 0.75);
        ctx.label(`${T('botten', 'bottom')}: <var>k</var> = ${fmt(R.k2, 4)}, <var>m</var> = ${fmt(R.m2, 2)} cm`, top2.clone().add(V3(0, 0.12, 0)), { cls: 'red', align: 'above' });
        if (m0 < 0 && m1 > 0) ctx.root.add(ball(V3(X(R.k), Y(R.L(R.k, 0)) + 0.03, Z(0)), 0.045, plastic(NAVY, 0.35), 16));
        // axes along the edges
        const kt = niceTicks(k0, k1, 5), mt = niceTicks(m0, m1, 5);
        axis(ctx, V3(-W, 0, W + 0.12), V3(W + 0.25, 0, W + 0.12), { ticks: kt.ticks.map((t) => ({ at: V3(X(t), 0, W + 0.12), text: fmt(t, 2) })), title: '<var>k</var>', titleAt: V3(W + 0.42, 0, W + 0.12) });
        axis(ctx, V3(-W - 0.12, 0, W), V3(-W - 0.12, 0, -W - 0.25), { tickDir: V3(-1, 0, 0), ticks: mt.ticks.map((t) => ({ at: V3(-W - 0.12, 0, Z(t)), text: fmt(t, 0), align: 'right' })), title: '<var>m</var> (cm)', titleAt: V3(-W - 0.12, 0, -W - 0.45) });
        axis(ctx, V3(W + 0.12, 0, -W - 0.12), V3(W + 0.12, HY + 0.3, -W - 0.12), { tickDir: V3(1, 0, 0), ticks: niceTicks(0, Lmax, 4).ticks.map((t) => ({ at: V3(W + 0.12, Y(t), -W - 0.12), text: fmt(t, 0), align: 'left' })), title: T('felsumma <var>L</var>', 'loss <var>L</var>'), titleAt: V3(W + 0.12, HY + 0.48, -W - 0.12) });
        // the ball: gradient descent
        const path = R.gd.map(([k, m]) => V3(X(k), Y(R.L(k, m)) + 0.06, Z(m))).filter((p) => Math.abs(p.x) <= W + 1e-6 && Math.abs(p.z) <= W + 1e-6);
        const bl = ball(path[0], 0.06, plastic(ORANGE, 0.35), 20); ctx.root.add(bl);
        const trail = path.map((p) => { const m = ball(p.clone().setY(p.y - 0.035), 0.018, plastic(ORANGE, 0.45), 8); m.visible = false; ctx.root.add(m); return m; });
        // the computer's search: tested values of k along the valley
        const tested = [];
        for (let i = 0; i <= 1300; i += 5) { const k = 2.5 + (1.3 * i) / 1300; if (k >= k0 && k <= k1) tested.push(k); }
        const dotMat = plastic('#94A3B8', 0.5), hotMat = plastic(RED, 0.4);
        const dots = tested.map((k) => { const m = ball(V3(X(k), Y(R.L(k, 0)) + 0.035, Z(0)), 0.02, dotMat, 8); m.visible = false; ctx.root.add(m); return { k, m }; });
        const st = ctx.state; st.gd = -1; st.scan = -1; st.t = 0;
        const scanLab = ctx.label('', V3(X(R.k_bast), Y(R.L(R.k_bast, 0)) + 0.32, Z(0)), { cls: 'chip', align: 'above' }); scanLab.show(false);
        const hud = () => { if (st.hud) st.hud.innerHTML = st.scan >= 0 ? `<span>${T('Datorn har testat', 'The computer has tested')} <b>${Math.min(1301, Math.round((st.scan / dots.length) * 1301))}</b> ${T('värden på', 'values of')} <var>k</var></span>` : st.gd >= 0 ? `<span>${T('Steg', 'Step')} <b>${Math.min(st.gd, path.length - 1)}</b> ${T('av', 'of')} ${path.length - 1}</span><span><var>k</var> = <b>${fmt(R.gd[Math.min(st.gd, path.length - 1)][0], 4)}</b>, <var>m</var> = <b>${fmt(R.gd[Math.min(st.gd, path.length - 1)][1], 2)}</b> cm</span>` : ''; };
        ctx.tick((dt) => {
          st.t += dt;
          if (st.gd >= 0 && st.gd < path.length - 1) {
            const f = st.t / 0.13; const i = Math.min(path.length - 1, Math.floor(f));
            if (i !== st.gd) { st.gd = i; trail[i].visible = true; hud(); }
            const e = smooth(f - Math.floor(f));
            bl.position.lerpVectors(path[Math.min(i, path.length - 1)], path[Math.min(i + 1, path.length - 1)], e);
            if (st.gd >= path.length - 1) { bl.position.copy(path[path.length - 1]); ctx.anim(false); }
          }
          if (st.scan >= 0 && st.scan < dots.length) {
            const i = Math.min(dots.length, Math.floor(st.t / 0.012));
            for (let j = st.scan; j < i; j++) dots[j].m.visible = true;
            st.scan = i; hud();
            if (i >= dots.length) {
              let b = dots[0]; for (const d of dots) if (R.L(d.k, 0) < R.L(b.k, 0)) b = d;
              b.m.material = hotMat; b.m.scale.setScalar(2.2);
              scanLab.set(`${T('minst felsumma', 'smallest loss')}: <b><var>k</var> = ${fmt(R.k_bast, 3)}</b>`); scanLab.show(true);
              ctx.anim(false);
            }
          }
        });
        const runGD = () => { st.scan = -1; st.gd = 0; st.t = 0; for (const t of trail) t.visible = false; trail[0].visible = true; bl.position.copy(path[0]); hud(); ctx.anim(true); };
        const runScan = () => { st.gd = -1; st.scan = 0; st.t = 0; for (const d of dots) { d.m.visible = false; d.m.material = dotMat; d.m.scale.setScalar(1); } scanLab.show(false); hud(); ctx.anim(true); };
        ctx.controls(`<div class="btnrow"><button class="btn" data-a="gd">▶ ${T('Släpp kulan (gradient descent)', 'Drop the ball (gradient descent)')}</button><button class="btn" data-a="scan">▶ ${T('Testa alla <var>k</var> (Del 4)', 'Test every <var>k</var> (part 4)')}</button></div><div class="hud"></div>`,
          (div) => { st.hud = div.querySelector('.hud'); div.querySelector('[data-a=gd]').onclick = runGD; div.querySelector('[data-a=scan]').onclick = runScan; });
        ctx.onShow(() => { if (ctx.reduceMotion) { st.gd = path.length - 1; bl.position.copy(path[path.length - 1]); for (const t of trail) t.visible = true; } else setTimeout(runGD, 600); });
      },
    },

    // ================================================================ figure 5: accuracy, uncertainty and precision on a ruler
    ruler: {
      view: { elev: 24, azim: -10, fov: 24, margin: 1.05, limits: { azim: 50, up: 30, down: 20 }, shadow: 0.13, labelScale: 0.024 },
      build(ctx) {
        const vals = [...R.klass, Math.PI, R.k - R.sk, R.k + R.sk, R.medel - R.spridning, R.medel + R.spridning];
        const lo = Math.floor((Math.min(...vals) - 0.008) * 100) / 100, hi = Math.ceil((Math.max(...vals) + 0.008) * 100) / 100;
        const W = 5.0, X = (v) => ((v - lo) / (hi - lo) - 0.5) * W;
        ctx.root.add(rbox(W + 0.25, 0.08, 1.0, plastic('#F7F3EA', 0.65), 0.02));
        ctx.root.children[ctx.root.children.length - 1].position.y = 0.04;
        const { ticks, step } = niceTicks(lo, hi, 8);
        const minor = step / 2;
        for (let v = Math.ceil(lo / minor) * minor; v <= hi + 1e-9; v += minor) {
          const major = ticks.some((t) => Math.abs(t - v) < 1e-9);
          const m = mesh(new THREE.BoxGeometry(0.012, 0.004, major ? 0.2 : 0.1), plastic('#475569', 0.6), false);
          m.position.set(X(v), 0.082, 0.5 - (major ? 0.1 : 0.05)); ctx.root.add(m);
        }
        for (const t of ticks) ctx.label(fmt(t, 2), V3(X(t), 0.0, 0.56), { cls: 'tick', align: 'below' });
        // pi
        const px = X(Math.PI);
        ctx.root.add(rod(V3(px, 0.08, -0.38), V3(px, 1.55, -0.38), 0.014, plastic(GOLD, 0.4), 10));
        const fl = mesh(new THREE.BoxGeometry(0.3, 0.17, 0.012), plastic(GOLD, 0.45)); fl.position.set(px + 0.15, 1.46, -0.38); ctx.root.add(fl);
        ctx.label(`π = ${fmt(Math.PI, 4)}`, V3(px, 1.62, -0.38), { cls: 'gold', align: 'above' });
        // our value with its uncertainty: a teal band
        const band = mesh(new THREE.BoxGeometry(Math.max(0.01, X(R.k + R.sk) - X(R.k - R.sk)), 0.5, 0.06), glassy(TEAL, 0.32));
        band.position.set((X(R.k + R.sk) + X(R.k - R.sk)) / 2, 0.36, -0.2); ctx.root.add(band);
        ctx.root.add(rod(V3(X(R.k), 0.08, -0.2), V3(X(R.k), 0.95, -0.2), 0.01, plastic(TEAL, 0.4), 8));
        ctx.root.add(ball(V3(X(R.k), 0.95, -0.2), 0.05, plastic(TEAL, 0.35), 18));
        ctx.callout(`${T('vårt', 'our')} <var>k</var> = <b>${fmt(Number(R.k.toFixed(R.places)), R.places)} ± ${fmt(Number(R.sk.toFixed(R.places)), R.places)}</b>`, V3(X(R.k), 0.95, -0.2), V3(X(R.k) - 0.7, 1.22, -0.2), 'left');
        // the class: darts, their mean and spread
        const xs = R.klass.map((k) => X(k));
        const sorted = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]);
        const zs = new Array(xs.length).fill(0.04);
        for (let j = 1; j < sorted.length; j++) if (Math.abs(sorted[j][0] - sorted[j - 1][0]) < 0.08) zs[sorted[j][1]] = zs[sorted[j - 1][1]] + 0.1;
        const dart = (x, z, color, s = 1) => {
          const g = new THREE.Group();
          g.add(mesh(new THREE.ConeGeometry(0.03 * s, 0.14 * s, 14), metal('#9AA5B1', 0.3)));
          g.children[0].rotation.x = Math.PI; g.children[0].position.y = 0.07 * s;
          g.add(rod(V3(0, 0.14 * s, 0), V3(0, 0.5 * s, 0), 0.022 * s, plastic(color, 0.45), 12));
          for (let a = 0; a < 3; a++) {
            const fin = mesh(new THREE.BoxGeometry(0.11 * s, 0.13 * s, 0.006), plastic(color, 0.5));
            fin.position.set(0, 0.47 * s, 0); fin.rotation.y = (a * Math.PI) / 3; g.add(fin);
          }
          g.position.set(x, 0.04, z); ctx.root.add(g); return g;
        };
        xs.forEach((x, i) => dart(x, zs[i], SLATE));
        const mband = mesh(new THREE.BoxGeometry(X(R.medel + R.spridning) - X(R.medel - R.spridning), 0.05, 0.45), glassy(RED, 0.22));
        mband.position.set((X(R.medel + R.spridning) + X(R.medel - R.spridning)) / 2, 0.105, 0.25); ctx.root.add(mband);
        dart(X(R.medel), 0.36, RED, 1.25);
        ctx.callout(`${T('klassens medelvärde', 'class mean')} <b>${fmt(R.medel, 4)}</b><br>${T('spridning', 'spread')} ±${fmt(R.spridning, 3)}`, V3(X(R.medel), 0.66, 0.36), V3(X(R.medel) + 1.0, 0.95, 0.7), 'right');
      },
    },

    // ================================================================ figure 6: the self-driving car counts wheel turns
    car: {
      view: { elev: 21, azim: -38, fov: 26, margin: 1.02, limits: { azim: 40, up: 26, down: 14 }, shadow: 0.2, labelScale: 0.024, noGround: false, fixedBox: [[-8.5, 0, -4.8], [8.5, 2.9, 3.6]], narrowBox: [[-6, 0, -4.6], [6, 2.9, 3.4]], narrowBelow: 560 },
      build(ctx) {
        const T = TEN, fmt = fmtEN, fmtS = fmtSEN; // this figure sits in an English-only section
        const st = ctx.state;
        const D0 = 0.632; // the car's own idea of the wheel diameter (m), e.g. a 205/55 R16 tyre
        st.delta = -0.01; st.useK = false; st.calib = false; st.s = 0; st.speed = 38; st.fixS = 0; st.fixN = 0; st.Cest = null; st.pairs = [];
        // ground, road and markings
        const g = mesh(new THREE.PlaneGeometry(160, 120), plastic('#E3EADF', 0.95), false, true); g.rotation.x = -Math.PI / 2; g.position.y = -0.005; ctx.root.add(g);
        g.userData.noFit = true;
        const road = mesh(new THREE.BoxGeometry(160, 0.04, 7.4), plastic('#4B5563', 0.9), false, true); road.position.y = 0.0; ctx.root.add(road); road.userData.noFit = true;
        for (const z of [-3.45, 3.45]) { const e = mesh(new THREE.BoxGeometry(160, 0.01, 0.12), flat('#F8FAFC'), false); e.position.set(0, 0.026, z); ctx.root.add(e); e.userData.noFit = true; }
        const dashes = [];
        for (let i = 0; i < 8; i++) { const m = mesh(new THREE.BoxGeometry(3, 0.012, 0.12), flat('#F8FAFC'), false); m.position.set(0, 0.027, 0); ctx.root.add(m); m.userData.noFit = true; dashes.push(m); }
        // landmarks every 50 m: poles with signs that the camera and the lidar recognise
        const signs = [];
        for (let i = 0; i < 4; i++) {
          const grp = new THREE.Group();
          grp.add(rod(V3(0, 0, 0), V3(0, 2.4, 0), 0.05, metal('#94A3B8', 0.4), 10));
          const sg = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 40), plastic('#DC2626', 0.45)); sg.rotation.x = Math.PI / 2; sg.position.set(0, 2.45, 0); grp.add(sg);
          const face = mesh(new THREE.CircleGeometry(0.33, 40), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h); c.fillStyle = '#111827'; c.font = `700 62px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('70', w / 2, h / 2 + 3); }) }), false);
          face.position.set(0, 2.45, 0.028); grp.add(face);
          grp.position.set(0, 0, -4.6); grp.userData.noFit = true; ctx.root.add(grp); signs.push(grp);
        }
        // the car
        const car = (ghost) => {
          const c = new THREE.Group();
          const body = ghost ? glassy('#7C5CD6', 0.28) : plastic('#F8FAFC', 0.32);
          const lower = rbox(4.4, 0.62, 1.8, body, 0.22); lower.position.y = 0.62; c.add(lower);
          const cabin = rbox(2.3, 0.58, 1.6, ghost ? glassy('#7C5CD6', 0.22) : glassy('#1E293B', 0.78, 0.1), 0.22); cabin.position.set(-0.2, 1.18, 0); c.add(cabin);
          if (!ghost) {
            const stripe = mesh(new THREE.BoxGeometry(4.42, 0.08, 1.82), plastic('#15605A', 0.4)); stripe.position.y = 0.78; c.add(stripe);
            const lidar = new THREE.Group(); lidar.position.set(-0.2, 1.5, 0);
            lidar.add(mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.2, 28), plastic('#111827', 0.35)));
            const win = mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.06, 28), glassy('#38BDF8', 0.6)); win.position.y = 0.02; lidar.add(win);
            c.add(lidar); c.userData.lidar = lidar;
            for (const z of [-0.6, 0.6]) { const l = mesh(new THREE.BoxGeometry(0.05, 0.12, 0.35), flat('#FDE68A'), false); l.position.set(2.2, 0.72, z); c.add(l); }
          }
          const wheels = [];
          for (const x of [-1.35, 1.35]) for (const z of [-0.82, 0.82]) {
            const w = new THREE.Group(); w.position.set(x, D0 / 2, z);
            const tyre = mesh(new THREE.CylinderGeometry(D0 / 2, D0 / 2, 0.22, 32), ghost ? glassy('#7C5CD6', 0.3) : plastic('#1F2937', 0.8)); tyre.rotation.x = Math.PI / 2; w.add(tyre);
            if (!ghost) {
              const rim = mesh(new THREE.CylinderGeometry(D0 / 3.4, D0 / 3.4, 0.235, 24), metal('#CBD5E1', 0.3)); rim.rotation.x = Math.PI / 2; w.add(rim);
              const spoke = mesh(new THREE.BoxGeometry(D0 * 0.55, 0.05, 0.24), metal('#94A3B8', 0.35)); w.add(spoke);
              const spoke2 = spoke.clone(); spoke2.rotation.z = Math.PI / 2; w.add(spoke2);
            }
            c.add(w); wheels.push(w);
          }
          c.userData.wheels = wheels;
          return c;
        };
        const me = car(false); me.position.set(0, 0, 1.75); ctx.root.add(me);
        const ghost = car(true); ghost.position.set(0, 0, 1.75); ctx.root.add(ghost);
        ghost.traverse((o) => { o.castShadow = false; });
        // lidar beams
        const beams = [];
        for (let i = 0; i < 10; i++) { const b = rod(V3(), V3(1, 0, 0), 0.012, flat('#38BDF8', 0.55), 6, false); b.visible = false; ctx.root.add(b); beams.push(b); }
        const ghostLab = ctx.label(T('här tror bilen att den är', 'where the car thinks it is'), V3(0, 2.2, 1.75), { cls: 'purple', align: 'above', free: true });
        const offLab = ctx.label('', V3(7.9, 2.0, 1.75), { cls: 'chip', align: 'center', free: true }); offLab.show(false);
        const fixLab = ctx.label('', V3(0, 3.1, -4.6), { cls: 'chip', align: 'above', free: true }); fixLab.show(false);
        const Ctrue = () => Math.PI * D0 * (1 + st.delta);
        const Cbelief = () => (st.calib && st.Cest ? st.Cest : (st.useK ? R.k : Math.PI) * D0);
        let lastSign = 0;
        const frame = (dt) => {
          st.s += st.speed * dt;
          const N = st.s / Ctrue();
          // odometry since the last fix (with calibration the car restarts from each landmark)
          const est = st.calib ? st.fixS + (N - st.fixN) * Cbelief() : N * Cbelief();
          const err = est - st.s;
          // wheels and lidar
          for (const w of me.userData.wheels) w.rotation.z = -(st.s / (Ctrue() / Math.PI)) * 2;
          for (const w of ghost.userData.wheels) w.rotation.z = -(st.s / (Ctrue() / Math.PI)) * 2;
          me.userData.lidar.rotation.y += dt * 9;
          // road markings and signs move backwards
          dashes.forEach((m, i) => { m.position.x = (((i * 12 - st.s) % 96) + 96) % 96 - 48; });
          signs.forEach((sg, i) => { sg.position.x = (((((i + 1) * 50 - st.s + 30) % 200) + 200) % 200) - 30; });
          // a landmark passes: the car gets an exact position
          const signNo = Math.floor(st.s / 50);
          if (signNo > lastSign) {
            lastSign = signNo;
            const sMark = signNo * 50;
            const Nmark = sMark / Ctrue();
            st.pairs.push([Nmark, sMark + (Math.random() - 0.5) * 0.3]);
            if (st.pairs.length > 40) st.pairs.shift();
            if (st.calib) {
              let sNs = 0, sNN = 0; for (const [n, s] of st.pairs) { sNs += n * s; sNN += n * n; }
              st.Cest = sNs / sNN; st.fixS = sMark; st.fixN = Nmark;
              fixLab.set(T(`landmärke ${sMark} m: ny skattning <b>C = ${fmt(st.Cest, 4)} m</b>`, `landmark ${sMark} m: new estimate <b>C = ${fmt(st.Cest, 4)} m</b>`));
              fixLab.show(true); st.fixT = 1.2;
            }
            for (const b of beams) b.visible = true; st.beamT = 0.35;
          }
          if (st.beamT > 0) {
            st.beamT -= dt;
            const sx = signs.reduce((best, sg) => (Math.abs(sg.position.x) < Math.abs(best) ? sg.position.x : best), 999);
            beams.forEach((b, i) => setRod(b, V3(-0.2, 1.52, 1.75), V3(sx + (i - 5) * 0.06, 2.45 + ((i % 3) - 1) * 0.15, -4.6)));
            if (st.beamT <= 0) for (const b of beams) b.visible = false;
          }
          if (st.fixT > 0) { st.fixT -= dt; fixLab.pos.set(0, 3.1, -4.6); if (st.fixT <= 0) fixLab.show(false); }
          const shown = clamp(err, -7.5, 7.5);
          ghost.position.x = shown;
          ghostLab.pos.set(shown, 2.2, 1.75);
          offLab.show(Math.abs(err) > 7.5); offLab.pos.set(Math.sign(err) * 7.9, 2.0, 1.75);
          offLab.set(`${err > 0 ? '→' : '←'} ${fmtS(err, 1)} m`);
          if (st.hud) {
            const bad = Math.abs(err) > 0.1;
            st.hud.innerHTML = `<span>${T('Kört', 'Driven')}: <b>${fmt(st.s, 0)} m</b></span><span>${T('Hjulvarv', 'Wheel turns')} <var>N</var>: <b>${fmt(N, 1)}</b></span><span>${T('Bilen tror', 'The car thinks')}: <b>${fmt(est, 1)} m</b></span><span class="${bad ? 'bad' : 'good'}">${T('Fel', 'Error')}: <b>${fmtS(err, 2)} m</b></span>`;
          }
          if (st.s > 3000) reset();
        };
        const reset = () => { st.s = 0; st.fixS = 0; st.fixN = 0; st.Cest = null; st.pairs = []; lastSign = 0; fixLab.show(false); };
        ctx.tick((dt) => frame(dt));
        ctx.controls(`<label class="ctl"><span>${T('Däckets verkliga diameter', 'Real tyre diameter')}</span><input type="range" min="-3" max="3" step="0.1" value="-1"><output></output></label>
          <div class="btnrow"><button class="btn" data-a="k" aria-pressed="false">${T('Räkna med ert <var>k</var> i stället för π', 'Use your <var>k</var> instead of π')}</button>
          <button class="btn" data-a="cal" aria-pressed="false">${T('Kalibrera mot landmärken', 'Calibrate on landmarks')}</button><button class="btn" data-a="r">↺ ${T('Börja om', 'Restart')}</button></div><div class="hud"></div>`,
        (div) => {
          st.hud = div.querySelector('.hud');
          const s = div.querySelector('input'), o = div.querySelector('output');
          const show = () => { o.textContent = `${fmtS(st.delta * 100, 1)} %`; };
          s.oninput = () => { st.delta = Number(s.value) / 100; show(); reset(); };
          show();
          const kb = div.querySelector('[data-a=k]'); kb.onclick = () => { st.useK = !st.useK; kb.setAttribute('aria-pressed', String(st.useK)); reset(); };
          const cb = div.querySelector('[data-a=cal]'); cb.onclick = () => { st.calib = !st.calib; cb.setAttribute('aria-pressed', String(st.calib)); reset(); };
          div.querySelector('[data-a=r]').onclick = reset;
        });
        ctx.anim(true);
        if (ctx.reduceMotion) { st.speed = 0; st.s = 1000; frame(0); }
      },
    },

    // ================================================================ figure 7: the landscape grows
    grow: {
      view: { elev: 38, azim: -14, fov: 24, margin: 1.04, limits: { azim: 40, up: 30, down: 20 }, shadow: 0.1, labelScale: 0.024, narrowBox: [[-1.4, -2.9, -1.2], [1.4, 3.4, 1.2]], narrowBelow: 560 },
      build(ctx) {
        const T = TEN, fmt = fmtEN, fmtS = fmtSEN; // this figure sits in an English-only section
        // on a phone the three landscapes are stacked; on a wide screen they stand side by side
        const narrow = ctx.el.clientWidth < 560;
        const gap = 3.3;
        const off = (i) => (narrow ? V3(0, (1 - i) * 2.25, 0) : V3((i - 1) * gap, 0, 0));
        // 1 parameter: a curve
        const c1 = (x) => 0.32 * x * x + 0.1;
        const cp = []; for (let i = 0; i <= 60; i++) { const x = -1.25 + (2.5 * i) / 60; cp.push(V3(x, c1(x), 0).add(off(0))); }
        ctx.root.add(tube(cp, 0.03, plastic(TEAL, 0.4), { segs: 120 }));
        // 2 parameters: a bowl
        const f2 = (x, z) => 0.36 * x * x + 0.5 * z * z + 0.08 * x * z + 0.05;
        const col = ramp([[0, '#0E3F3A'], [0.15, TEAL], [0.5, '#6FA8A0'], [1, '#EEF6F4']]);
        const s2 = surface(f2, [-1.25, 1.25], [-1.1, 1.1], 40, 36, (c, x, y) => col(c, y / 1.1)); s2.position.copy(off(1)); ctx.root.add(s2);
        // millions of parameters: a rugged landscape (only a sketch)
        const bumps = [[0.6, 0.5, 0.34, 0.28], [-0.55, -0.4, 0.3, 0.3], [0.2, -0.65, -0.22, 0.26], [-0.7, 0.55, -0.18, 0.22], [0.75, -0.2, -0.2, 0.2], [-0.1, 0.25, 0.26, 0.24]];
        const f3 = (x, z) => 0.16 * (x * x + z * z) + 0.25 + bumps.reduce((s, [bx, bz, a, w]) => s + a * Math.exp(-((x - bx) ** 2 + (z - bz) ** 2) / (2 * w * w)), 0);
        const col3 = ramp([[0, '#3B1D6E'], [0.25, '#7C5CD6'], [0.6, '#C4B5FD'], [1, '#F3F0FF']]);
        const s3 = surface((x, z) => f3(x, z), [-1.25, 1.25], [-1.1, 1.1], 60, 54, (c, x, y) => col3(c, (y - 0.05) / 0.9));
        s3.position.copy(off(2)); ctx.root.add(s3);
        ctx.label(T('1 parameter: en kurva', '1 parameter: a curve'), V3(0, 0.95, 0).add(off(0)), { cls: 'strong', align: 'above' });
        ctx.label(T('2 parametrar: en skål', '2 parameters: a bowl'), V3(0, 1.25, 0).add(off(1)), { cls: 'strong', align: 'above' });
        ctx.label(T('miljontals parametrar', 'millions of parameters'), V3(0, 1.25, 0).add(off(2)), { cls: 'purple', align: 'above' });
        ctx.label(T('(går inte att rita – det här är bara en skiss)', '(cannot be drawn – this is only a sketch)'), V3(0, -0.15, 1.25).add(off(2)), { cls: 'muted', align: 'below' });
        // balls that roll downhill
        const b1 = ball(V3(), 0.07, plastic(ORANGE, 0.35), 18), b2 = ball(V3(), 0.07, plastic(ORANGE, 0.35), 18);
        const b3s = [[-1.0, -0.85], [1.05, 0.9], [0.95, -0.95]].map(() => ball(V3(), 0.065, plastic(ORANGE, 0.35), 18));
        ctx.root.add(b1, b2, ...b3s);
        const grad = (f, x, z) => { const h = 1e-3; return [(f(x + h, z) - f(x - h, z)) / (2 * h), (f(x, z + h) - f(x, z - h)) / (2 * h)]; };
        const st = ctx.state; st.t = 0;
        const sim = () => {
          // precompute the paths (gradient descent)
          const p1 = []; let x = -1.15; for (let i = 0; i < 90; i++) { p1.push([x, 0]); x -= 0.08 * 2 * 0.32 * x; }
          const p2 = []; let a = 1.1, b = 0.9; for (let i = 0; i < 90; i++) { p2.push([a, b]); const [gx, gz] = grad(f2, a, b); a -= 0.35 * gx; b -= 0.35 * gz; }
          const p3 = [[-1.0, -0.85], [1.05, 0.9], [0.95, -0.95]].map(([x0, z0]) => { const p = []; let x1 = x0, z1 = z0; for (let i = 0; i < 90; i++) { p.push([x1, z1]); const [gx, gz] = grad(f3, x1, z1); x1 -= 0.25 * gx; z1 -= 0.25 * gz; x1 = clamp(x1, -1.2, 1.2); z1 = clamp(z1, -1.05, 1.05); } return p; });
          return { p1, p2, p3 };
        };
        const P = sim();
        const place = (i) => {
          const [x1] = P.p1[i]; b1.position.set(x1, c1(x1) + 0.08, 0).add(off(0));
          const [x2, z2] = P.p2[i]; b2.position.set(x2, f2(x2, z2) + 0.07, z2).add(off(1));
          P.p3.forEach((p, j) => { const [x3, z3] = p[i]; b3s[j].position.set(x3, f3(x3, z3) + 0.065, z3).add(off(2)); });
        };
        place(0);
        ctx.tick((dt) => { st.t += dt; const i = Math.floor((st.t / 0.05) % 130); place(Math.min(i, 89)); });
        ctx.onShow(() => ctx.anim(true));
        if (ctx.reduceMotion) place(89);
      },
    },
  };
}
