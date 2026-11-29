// Renders every 3D figure of the lab through one shared WebGL canvas (scissor rendering per figure).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SCENES } from './scenes.js';
import { Flow } from './models.js';
import { initGraph } from './graph.js';
import { initForms } from './forms.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const DEG = Math.PI / 180;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const info = (window.__info = { built: 0, frames: 0, errors: [], fits: {} });
const ALIGN = {
  center: 'translate(-50%,-50%)', left: 'translate(0,-50%)', right: 'translate(-100%,-50%)',
  below: 'translate(-50%,0)', above: 'translate(-50%,-100%)',
};
const RESET_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M4 3.8v4.4h4.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const LIGHT_DIR = V3(-0.42, 1.0, 0.62).normalize();
const SHADOW = 2048;

let renderer, wrap, envTex, key, hemi, docEl;
const views = [];
const buildQueue = [];
let wakeUntil = 0;
const wake = (ms = 600) => { wakeUntil = Math.max(wakeUntil, performance.now() + ms); };

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

class View {
  constructor(el) {
    this.el = el;
    this.name = el.dataset.scene;
    this.def = SCENES[this.name];
    this.built = false;
    this.w = 0; this.h = 0;
    this.labels = []; this.callouts = []; this.hots = []; this.ticks = [];
    this.anim = false;
    this.phase = 0; this.turnGain = 1; this.lastInteract = -1e9; this.dragging = false;
    this.labelFits = 0;
    this.extraEls = [];
    this.baseAr = el.style.getPropertyValue('--ar');
    el.__view = this;
  }

  modeFor() { const c = this.def && this.def.compact; return !!(c && this.el.parentElement.clientWidth < c.below); }

  build() {
    if (this.built || !this.def) return;
    this.built = true;
    const el = this.el, def = this.def, view = def.view;
    this.compact = this.modeFor();
    if (def.compact) {
      el.style.setProperty('--ar', this.compact ? String(def.compact.ar) : this.baseAr);
      el.style.maxWidth = this.compact && def.compact.maxWidth ? `${def.compact.maxWidth}px` : '';
    }
    const scene = (this.scene = new THREE.Scene());
    scene.environment = envTex;
    scene.environmentIntensity = 0.8;
    const root = (this.root = new THREE.Group());
    scene.add(root);

    this.svg = document.createElementNS(SVGNS, 'svg');
    this.svg.setAttribute('class', 'callouts'); this.svg.setAttribute('aria-hidden', 'true');
    this.layer = document.createElement('div'); this.layer.className = 'labels';
    el.append(this.svg, this.layer);

    const anchors = [];
    const ctx = {
      root, scene, compact: this.compact,
      label: (html, pos, o = {}) => { anchors.push(pos.clone()); return this.addLabel(html, pos, o); },
      callout: (html, anchor, end, side = 'right', o = {}) => { anchors.push(anchor.clone(), end.clone()); return this.addCallout(html, anchor, end, side, o); },
      hotspot: (pos, title, onClick) => this.addHot(pos, title, onClick),
      controls: (html, init) => this.addControls(html, init),
      tick: (fn) => { this.ticks.push(fn); },
      flow: (routes, o) => {
        const f = new Flow(root, routes, o);
        if (!reduceMotion) { this.ticks.push((dt) => f.update(dt)); this.anim = true; }
        return f;
      },
    };
    try { def.build(ctx); } catch (e) { info.errors.push(`${this.name}: ${e.message}`); console.error(e); }
    if (view.turntable && !reduceMotion) this.anim = true;
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (mats.every((m) => m.isMeshStandardMaterial && !m.transparent)) o.receiveShadow = true;
    });

    const geomBox = new THREE.Box3().setFromObject(root);
    let box;
    const pts = [];
    const corners = (bx) => { for (const x of [bx.min.x, bx.max.x]) for (const y of [bx.min.y, bx.max.y]) for (const z of [bx.min.z, bx.max.z]) pts.push(V3(x, y, z)); };
    const fixed = (this.compact && view.compactBox) || view.fixedBox;
    if (fixed) {
      box = new THREE.Box3(V3(...fixed[0]), V3(...fixed[1]));
      corners(box);
    } else {
      // framing points: tube centre lines and the corners of every other part's own box (much tighter than one big box)
      const bx = new THREE.Box3();
      root.traverse((o) => {
        if (o.isInstancedMesh || !(o.isMesh || o.isLine) || !o.geometry) return;
        const g = o.geometry;
        if (g.type === 'TubeGeometry') {
          const r = g.parameters.radius;
          for (let i = 0; i <= 40; i++) {
            const c = g.parameters.path.getPointAt(i / 40).applyMatrix4(o.matrixWorld);
            pts.push(c.clone().addScalar(r), c.addScalar(-r));
          }
          return;
        }
        if (!g.boundingBox) g.computeBoundingBox();
        corners(bx.copy(g.boundingBox).applyMatrix4(o.matrixWorld));
      });
      for (const a of anchors) pts.push(a);
      box = new THREE.Box3().setFromPoints(pts);
    }
    this.box = box;
    this.fitPts = pts;
    this.center = box.getCenter(V3());
    this.R = Math.max(0.6, box.getSize(V3()).length() / 2);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(this.R * 8, this.R * 8),
      new THREE.ShadowMaterial({ color: 0x14212e, opacity: view.shadow ?? 0.16, depthWrite: false }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(this.center.x, geomBox.min.y - 0.003, this.center.z);
    ground.receiveShadow = true;
    scene.add(ground);

    const cam = (this.camera = new THREE.PerspectiveCamera(view.fov || 26, 1, 0.05, 1000));
    const controls = (this.controls = new OrbitControls(cam, el));
    controls.enableZoom = false; controls.enablePan = false;
    controls.enableDamping = true; controls.dampingFactor = 0.09; controls.rotateSpeed = 0.62;
    const lim = view.limits || {};
    const baseAz = (view.azim || 0) * DEG, polar = (90 - (view.elev ?? 50)) * DEG;
    controls.minAzimuthAngle = baseAz - (lim.azim ?? 40) * DEG;
    controls.maxAzimuthAngle = baseAz + (lim.azim ?? 40) * DEG;
    controls.minPolarAngle = Math.max(3 * DEG, polar - (lim.up ?? 32) * DEG);
    controls.maxPolarAngle = Math.min(86 * DEG, polar + (lim.down ?? 24) * DEG);
    el.style.touchAction = 'pan-y';
    controls.addEventListener('start', () => { this.dragging = true; this.lastInteract = performance.now(); el.classList.add('touched'); wake(); });
    controls.addEventListener('end', () => { this.dragging = false; this.lastInteract = performance.now(); wake(1500); });
    controls.addEventListener('change', () => wake(250));

    if (!el.closest('.eqcard')) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'reset'; btn.title = 'Återställ vyn'; btn.setAttribute('aria-label', 'Återställ vyn');
      btn.innerHTML = RESET_SVG;
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', () => this.resetView());
      const hint = document.createElement('span');
      hint.className = 'hint'; hint.textContent = '3D · dra för att vrida';
      el.append(btn, hint);
      this.extraEls.push(btn, hint);
    }
    el.classList.add('ready');
    info.built++;
  }

  addLabel(html, pos, o = {}) {
    const el = document.createElement('div');
    el.className = `lbl ${o.cls || 'tag'}`;
    el.innerHTML = html;
    this.layer.append(el);
    const L = {
      el, html, pos: pos.clone(), align: o.align || 'center', shown: false, sx: 0, sy: 0,
      set: (h) => { if (h !== L.html) { L.html = h; el.innerHTML = h; } },
    };
    this.labels.push(L);
    return L;
  }

  addCallout(html, anchor, end, side, o = {}) {
    const el = document.createElement('div');
    el.className = `lbl co side-${side}`;
    el.innerHTML = html;
    if (this.compact && this.def.compact.legend) {
      if (!this.legend) {
        this.legend = document.createElement('ol');
        this.legend.className = 'legend';
        this.el.insertAdjacentElement('afterend', this.legend);
        this.extraEls.push(this.legend);
      }
      const li = document.createElement('li');
      li.innerHTML = html.replace('<br>', ' – ').replace(/<br>/g, ', ');
      this.legend.append(li);
      el.className = `lbl co num side-${side}`;
      el.textContent = String(this.callouts.length + 1);
    }
    this.layer.append(el);
    const line = document.createElementNS(SVGNS, 'polyline'); line.setAttribute('class', 'co-line');
    const dot = document.createElementNS(SVGNS, 'circle'); dot.setAttribute('class', 'co-dot'); dot.setAttribute('r', '2.6');
    this.svg.append(line, dot);
    const c = { el, line, dot, anchor: anchor.clone(), end: end.clone(), via: (o.via || []).map((v) => v.clone()), side, shown: false, ex: 0, ey: 0 };
    this.callouts.push(c);
    return c;
  }

  addHot(pos, title, onClick) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'hot'; b.title = title; b.setAttribute('aria-label', title);
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', () => { onClick(); wake(1400); });
    this.layer.append(b);
    const h = { el: b, pos: pos.clone() };
    this.hots.push(h);
    return h;
  }

  addControls(html, init) {
    const div = document.createElement('div');
    div.className = 'fig-controls';
    div.innerHTML = html;
    this.el.insertAdjacentElement('afterend', div);
    this.extraEls.push(div);
    try { if (init) init(div); } catch (e) { info.errors.push(`${this.name} controls: ${e.message}`); console.error(e); }
    div.addEventListener('input', () => wake(900));
    div.addEventListener('click', () => wake(900));
    return div;
  }

  // camera placement: the box fills the stage for the given elevation/azimuth
  fit() {
    const view = this.def.view, cam = this.camera;
    const elev = (view.elev ?? 50) * DEG, az = (view.azim || 0) * DEG;
    const margin = view.margin || 1.05;
    cam.fov = view.fov || 26; cam.aspect = this.w / this.h;
    const dir = V3(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * Math.cos(az));
    const fwd = dir.clone().negate();
    const right = V3().crossVectors(fwd, V3(0, 1, 0)).normalize();
    const up = V3().crossVectors(right, fwd).normalize();
    const tanV = Math.tan((cam.fov * DEG) / 2), tanH = tanV * cam.aspect;
    const corners = this.fitPts;
    const target = this.box.getCenter(V3());
    const q = V3();
    const dist = () => {
      let D = 0;
      for (const p of corners) {
        q.subVectors(p, target);
        const z = q.dot(dir);
        D = Math.max(D, z + (Math.abs(q.dot(right)) * margin) / tanH, z + (Math.abs(q.dot(up)) * margin) / tanV);
      }
      return D;
    };
    for (let it = 0; it < 4; it++) {
      const D = dist();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of corners) {
        q.subVectors(p, target);
        const depth = D - q.dot(dir);
        const sx = q.dot(right) / depth, sy = q.dot(up) / depth;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      target.addScaledVector(right, ((x0 + x1) / 2) * D).addScaledVector(up, ((y0 + y1) / 2) * D);
    }
    const D = dist();
    cam.near = Math.max(0.02, D * 0.03); cam.far = D * 10;
    cam.position.copy(target).addScaledVector(dir, D);
    cam.up.set(0, 1, 0); cam.lookAt(target); cam.updateProjectionMatrix();
    this.controls.target.copy(target);
    this.controls.update();
    this.home = { p: cam.position.clone(), t: target.clone() };
    this.labelFits = 0;
    info.fits[this.name] = { w: Math.round(this.w), h: Math.round(this.h), D: +D.toFixed(2) };
  }

  zoomOut(k) {
    const cam = this.camera, t = this.controls.target;
    cam.position.sub(t).multiplyScalar(k).add(t);
    cam.far *= k;
    cam.updateProjectionMatrix();
    this.controls.update();
    this.home = { p: cam.position.clone(), t: t.clone() };
  }

  // after the labels are placed: back the camera off if any label sticks out of the stage
  fitLabels() {
    const W = this.w, H = this.h, pad = 3;
    const hw = W / 2 - pad, hh = H / 2 - pad;
    const sr = this.el.getBoundingClientRect();
    let k = 1;
    const check = (ax, ay, r) => {
      const X = ax - W / 2, Y = ay - H / 2;
      const l = r.left - sr.left - ax, rr = r.right - sr.left - ax, t = r.top - sr.top - ay, bb = r.bottom - sr.top - ay;
      if (X > 0 && X + rr > hw && hw - rr > 10) k = Math.max(k, X / (hw - rr));
      if (X < 0 && X + l < -hw && hw + l > 10) k = Math.max(k, -X / (hw + l));
      if (Y > 0 && Y + bb > hh && hh - bb > 10) k = Math.max(k, Y / (hh - bb));
      if (Y < 0 && Y + t < -hh && hh + t > 10) k = Math.max(k, -Y / (hh + t));
    };
    for (const L of this.labels) if (L.shown && L.html) check(L.sx, L.sy, L.el.getBoundingClientRect());
    for (const c of this.callouts) if (c.shown) check(c.ex, c.ey, c.el.getBoundingClientRect());
    k = Math.min(k, 1.6);
    if (k > 1.005) this.zoomOut(k * 1.01);
    this.labelFits++;
  }

  rebuild() {
    for (const e of this.extraEls) e.remove();
    this.extraEls = []; this.legend = null;
    this.svg.remove(); this.layer.remove();
    this.controls.dispose();
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.labels = []; this.callouts = []; this.hots = []; this.ticks = [];
    this.anim = false; this.resetAnim = null; this.w = 0; this.h = 0;
    this.el.classList.remove('ready', 'touched');
    this.built = false;
    this.build();
    wake(600);
  }

  resetView() {
    this.resetAnim = { t: 0, p: this.camera.position.clone(), tg: this.controls.target.clone() };
    this.el.classList.remove('touched');
    wake(900);
  }

  placeLight() {
    const c = this.center, R = this.R;
    this.scene.add(key, key.target, hemi);
    key.position.copy(c).addScaledVector(LIGHT_DIR, R * 3);
    key.target.position.copy(c);
    const s = key.shadow.camera;
    s.left = -R * 1.15; s.right = R * 1.15; s.top = R * 1.15; s.bottom = -R * 1.15;
    s.near = R * 0.4; s.far = R * 6;
    s.updateProjectionMatrix();
    key.shadow.normalBias = ((2.3 * R) / SHADOW) * 1.1;
  }

  updateOverlay() {
    const w = this.w, h = this.h, cam = this.camera, M = this.root.matrixWorld;
    const p = this._p || (this._p = V3());
    const proj = (v) => { p.copy(v).applyMatrix4(M).project(cam); return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h, p.z < 1]; };
    for (const L of this.labels) {
      const [x, y, ok] = proj(L.pos);
      L.sx = x; L.sy = y; L.shown = ok;
      L.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) ${ALIGN[L.align]}`;
    }
    for (const c of this.callouts) {
      const [ax, ay] = proj(c.anchor);
      const [ex, ey, ok] = proj(c.end);
      c.ex = ex; c.ey = ey; c.shown = ok;
      const pts = [[ax, ay]];
      for (const v of c.via) { const [vx, vy] = proj(v); pts.push([vx, vy]); }
      if (!c.via.length && (c.side === 'left' || c.side === 'right')) {
        const s = c.side === 'right' ? -1 : 1;
        if (Math.abs(ex - ax) > 18) pts.push([ex + s * 12, ey]);
      }
      pts.push([ex, ey]);
      c.line.setAttribute('points', pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '));
      c.dot.setAttribute('cx', ax.toFixed(1)); c.dot.setAttribute('cy', ay.toFixed(1));
      const off = c.side === 'right' ? `translate(${(ex + 4).toFixed(1)}px,${ey.toFixed(1)}px) translate(0,-50%)`
        : c.side === 'left' ? `translate(${(ex - 4).toFixed(1)}px,${ey.toFixed(1)}px) translate(-100%,-50%)`
          : c.side === 'below' ? `translate(${ex.toFixed(1)}px,${(ey + 2).toFixed(1)}px) translate(-50%,0)`
            : `translate(${ex.toFixed(1)}px,${(ey - 2).toFixed(1)}px) translate(-50%,-100%)`;
      c.el.style.transform = off;
    }
    for (const hs of this.hots) {
      const [x, y] = proj(hs.pos);
      hs.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
    }
  }

  // rect: the stage's client rect, read before any writes this frame
  render(rect, dt, now, canvasH) {
    if (rect.width < 2 || rect.height < 2) return;
    if (this.def.compact && this.modeFor() !== this.compact) { this.rebuild(); return; }
    if (Math.abs(rect.width - this.w) > 0.5 || Math.abs(rect.height - this.h) > 0.5) {
      this.w = rect.width; this.h = rect.height;
      this.el.style.setProperty('--lf', `${Math.max(9, Math.min(12.5, this.w * (this.def.view.labelScale || 0.03))).toFixed(2)}px`);
      this.svg.setAttribute('width', this.w); this.svg.setAttribute('height', this.h);
      this.fit();
    }
    for (const f of this.ticks) f(dt, now);
    const view = this.def.view;
    if (view.turntable && !reduceMotion) {
      const idle = !this.dragging && now - this.lastInteract > 3500;
      this.turnGain += ((idle ? 1 : 0) - this.turnGain) * Math.min(1, dt * 1.5);
      this.phase += dt * this.turnGain * ((Math.PI * 2) / 11);
      this.root.rotation.y = (view.turnAmp ?? 0.42) * Math.sin(this.phase);
      this.root.updateMatrixWorld(true);
    }
    if (this.resetAnim) {
      const a = this.resetAnim;
      a.t = Math.min(1, a.t + dt / 0.55);
      const e = a.t * a.t * (3 - 2 * a.t);
      this.controls.target.lerpVectors(a.tg, this.home.t, e);
      this.camera.position.lerpVectors(a.p, this.home.p, e);
      if (this.controls._sphericalDelta) this.controls._sphericalDelta.set(0, 0, 0);
      if (a.t >= 1) this.resetAnim = null;
    }
    this.controls.update();
    this.placeLight();
    const x = rect.left, y = canvasH - rect.bottom;
    renderer.setViewport(x, y, rect.width, rect.height);
    renderer.setScissor(x, y, rect.width, rect.height);
    renderer.render(this.scene, this.camera);
    this.updateOverlay();
    if (this.labelFits < 2 && (this.labels.length || this.callouts.length) && document.fonts.status === 'loaded') { this.fitLabels(); wake(200); }
  }
}

function start() {
  docEl = document.querySelector('main.doc');
  const stages = [...document.querySelectorAll('[data-scene]')];
  const canvas = document.createElement('canvas');
  canvas.id = 'gl';
  wrap = document.createElement('div');
  wrap.id = 'gl-wrap';
  wrap.append(canvas);
  docEl.append(wrap);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  const pmrem = new THREE.PMREMGenerator(renderer);
  envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  key = new THREE.DirectionalLight(0xffffff, 1.75);
  key.castShadow = true;
  key.shadow.mapSize.set(SHADOW, SHADOW);
  key.shadow.bias = -0.0003;
  hemi = new THREE.HemisphereLight(0xffffff, 0xd9e1ea, 0.45);

  for (const el of stages) if (SCENES[el.dataset.scene]) views.push(new View(el));
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target.__view;
      if (e.isIntersecting && v && !v.built && !buildQueue.includes(v)) buildQueue.push(v);
    }
  }, { rootMargin: '1000px 0px' });
  for (const v of views) io.observe(v.el);

  let cw = 0, ch = 0, lastScroll = -1, last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // build queued scenes (the ones in view first), a little per frame
    if (buildQueue.length) {
      const t0 = performance.now();
      buildQueue.sort((a, b) => Math.abs(a.el.getBoundingClientRect().top) - Math.abs(b.el.getBoundingClientRect().top));
      while (buildQueue.length && performance.now() - t0 < 14) buildQueue.shift().build();
      wake(300);
    }
    const W = document.documentElement.clientWidth, H = window.innerHeight;
    if (W !== cw || H !== ch) { cw = W; ch = H; renderer.setSize(W, H, true); wake(); }
    const docRect = docEl.getBoundingClientRect();
    const scroll = Math.round(docRect.top * 10) / 10;
    // reads first
    const active = [];
    let animating = false;
    for (const v of views) {
      if (!v.built) continue;
      const r = v.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
      active.push([v, r]);
      if (v.anim || v.resetAnim) animating = true;
    }
    if (!animating && scroll === lastScroll && now > wakeUntil) return;
    lastScroll = scroll;
    wrap.firstChild.style.transform = `translate(${(-docRect.left).toFixed(1)}px,${(-docRect.top).toFixed(1)}px)`;
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    for (const [v, r] of active) v.render(r, dt, now, H);
    info.frames++;
  };
  requestAnimationFrame(frame);
  window.addEventListener('resize', () => wake(800));
  document.addEventListener('visibilitychange', () => wake(400));
}

function boot() {
  initForms();
  initGraph(document.querySelector('[data-graph="iu"]'));
  if (!webglAvailable()) { document.documentElement.classList.add('nogl'); return; }
  const fonts = document.fonts
    ? Promise.all(['400', '500', '600', '700'].map((w) => document.fonts.load(`${w} 16px "Fira Sans"`))).catch(() => {})
    : Promise.resolve();
  const timeout = new Promise((r) => setTimeout(r, 2500));
  Promise.race([fonts, timeout]).then(() => {
    try { start(); } catch (e) { info.errors.push(`start: ${e.message}`); console.error(e); document.documentElement.classList.add('nogl'); }
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
