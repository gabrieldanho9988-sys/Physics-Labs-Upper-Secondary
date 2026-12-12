// Interactive 3D "machine explorer": a modern machine in a dark photo studio. The reader turns it, taps any
// part (or a glowing point) and gets a card that explains the part and where the lab's own number is used in it.
// Every explorer has its own small WebGL canvas, which only draws while it is on screen.
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { THREE, studioEnvironment, backdropTexture, softTexture, fresnelMaterial, easeInOut, clamp, smoothstep } from './studio.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SEL_COLOR = new THREE.Color(0x69d2ff);
const ICON = {
  hand: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-.5V4.5a1.5 1.5 0 0 1 3 0V10m0-.2V6.5a1.5 1.5 0 0 1 3 0v6.8c0 3.7-2.4 6.7-6.2 6.7-2.4 0-3.9-1-5.3-2.9L4 13.6a1.6 1.6 0 0 1 2.5-1.9L9 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  reset: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M4 3.8v4.4h4.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  tour: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M8 5.5v13l10-6.5z" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/></svg>',
  explode: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 8l8-4 8 4-8 4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M4 12.5l8 4 8-4M4 17l8 4 8-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" opacity=".7"/></svg>',
  xray: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 4v16M4 12h16" stroke="currentColor" stroke-width="1.2" opacity=".55"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/></svg>',
  sense: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 13a1.6 1.6 0 1 0 0-.01M8.5 16.5a5 5 0 0 1 0-7M15.5 9.5a5 5 0 0 1 0 7M5.6 19.4a9 9 0 0 1 0-12.8M18.4 6.6a9 9 0 0 1 0 12.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  wave: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M2 12h3l2-6 3 12 3-9 2 5 2-2h5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  drive: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 3.5v6.3M4.6 16l5.5-3M19.4 16l-5.5-3" stroke="currentColor" stroke-width="1.6"/></svg>',
  push: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 3v9m-3.5-3.5L12 12l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 15.5c2.7 0 2.7 3 5.3 3s2.7-3 5.4-3 2.6 3 5.3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
};

const CSS = `
.mx { --mx-acc: #69d2ff; --mx-ink: #e9eef6; --mx-dim: rgba(233,238,246,.7); position: relative; margin: 16px 0 6px; border-radius: 18px; overflow: hidden;
  background: #070b12; color: var(--mx-ink); isolation: isolate; box-shadow: 0 0 0 1px rgba(16,36,60,.12), 0 18px 44px -18px rgba(8,18,34,.55); }
.mx-stage { position: relative; aspect-ratio: var(--ar, 1.7); touch-action: pan-y; cursor: grab; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
.mx-stage:active { cursor: grabbing; }
.mx-stage.pick { cursor: pointer; }
.mx-gl { position: absolute; inset: 0; width: 100%; height: 100%; display: block; outline: none; }
.mx-head { position: absolute; left: 20px; top: 16px; right: 40%; pointer-events: none; z-index: 3; }
.mx-kick { font-size: 10.5px; letter-spacing: .16em; text-transform: uppercase; color: var(--mx-acc); font-weight: 600; }
.mx-title { font-size: 20px; font-weight: 600; line-height: 1.2; margin-top: 3px; color: #fff; letter-spacing: -.005em; }
.mx-hint { display: flex; align-items: center; gap: 6px; margin-top: 6px; font-size: 12.5px; color: var(--mx-dim); }
.mx-hint svg { flex: none; color: var(--mx-acc); }
.mx-live { position: absolute; right: 18px; top: 16px; z-index: 3; text-align: right; pointer-events: none; transition: opacity .3s; font-variant-numeric: tabular-nums; }
.mx-live:empty { display: none; }
.mx-live .t { font-size: 10.5px; letter-spacing: .14em; text-transform: uppercase; color: var(--mx-dim); font-weight: 600; }
.mx-live .v { font-size: 24px; font-weight: 600; color: #fff; line-height: 1.15; }
.mx-live .s { font-size: 12px; color: var(--mx-dim); }
.mx.carded:not(.narrow) .mx-live { opacity: 0; }
.mx-hots { position: absolute; inset: 0; pointer-events: none; z-index: 2; }
.mx-hot { position: absolute; left: 0; top: 0; width: 30px; height: 30px; margin: -15px 0 0 -15px; padding: 0; border: 0; border-radius: 50%;
  background: transparent; cursor: pointer; pointer-events: auto; transition: opacity .25s; will-change: transform; }
.mx-hot::before { content: ""; position: absolute; inset: 10px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 2px rgba(105,210,255,.95), 0 0 14px 2px rgba(105,210,255,.75); transition: transform .2s; }
.mx-hot::after { content: ""; position: absolute; inset: 1px; border-radius: 50%; border: 1.5px solid rgba(105,210,255,.85); animation: mxPulse 2.4s ease-out infinite; }
.mx-hot:hover::before, .mx-hot:focus-visible::before { transform: scale(1.25); }
.mx-hot:focus-visible { outline: 2px solid var(--mx-acc); outline-offset: 2px; }
.mx-hot.sel::before { background: var(--mx-acc); box-shadow: 0 0 0 2px #fff, 0 0 18px 4px rgba(105,210,255,.9); }
.mx-hot.sel::after { animation-duration: 1.4s; }
.mx-hot.off { opacity: 0; pointer-events: none; }
.mx-hot .l { position: absolute; left: 26px; top: 50%; transform: translateY(-50%); white-space: nowrap; font-size: 12px; font-weight: 500; color: #fff;
  background: rgba(9,14,23,.78); border: 1px solid rgba(255,255,255,.1); padding: 3px 9px; border-radius: 7px; opacity: 0; transition: opacity .18s; pointer-events: none; }
.mx-hot.left .l { left: auto; right: 26px; }
.mx-hot:hover .l, .mx-hot:focus-visible .l, .mx-hot.sel .l, .mx.labels .mx-hot .l { opacity: 1; }
@keyframes mxPulse { 0% { transform: scale(.4); opacity: .95; } 100% { transform: scale(1.18); opacity: 0; } }
.mx-tip { position: absolute; left: 0; top: 0; z-index: 4; pointer-events: none; font-size: 12px; font-weight: 500; color: #fff; background: rgba(9,14,23,.82);
  border: 1px solid rgba(255,255,255,.12); padding: 3px 9px; border-radius: 7px; opacity: 0; transition: opacity .15s; white-space: nowrap; }
.mx-tip.on { opacity: 1; }
.mx-bar { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 5; display: flex; gap: 4px; padding: 5px; max-width: calc(100% - 24px);
  border-radius: 999px; background: rgba(18,26,39,.62); border: 1px solid rgba(255,255,255,.09); -webkit-backdrop-filter: blur(14px) saturate(1.3); backdrop-filter: blur(14px) saturate(1.3);
  overflow-x: auto; scrollbar-width: none; }
.mx-bar::-webkit-scrollbar { display: none; }
.mx-btn { flex: none; display: inline-flex; align-items: center; gap: 6px; font: inherit; font-size: 13px; font-weight: 500; color: var(--mx-ink); background: transparent;
  border: 0; border-radius: 999px; padding: 7px 13px; cursor: pointer; white-space: nowrap; transition: background .18s, color .18s; }
.mx-btn:hover { background: rgba(255,255,255,.09); }
.mx-btn:focus-visible { outline: 2px solid var(--mx-acc); outline-offset: 1px; }
.mx-btn[aria-pressed="true"] { background: var(--mx-ink); color: #0a111c; }
.mx-btn.icon { padding: 7px 9px; }
.mx-btn .sh { display: none; }
.mx.narrow .mx-btn .lg { display: none; }
.mx.narrow .mx-btn .sh { display: inline; }
.mx-btn.go { background: linear-gradient(135deg, #7c5cd6, #2a74b8); color: #fff; }
.mx-btn.go:hover { filter: brightness(1.12); }
.mx-btn.go[aria-pressed="true"] { background: #fff; color: #2a1d63; }
.mx-card { position: absolute; z-index: 6; right: 14px; top: 14px; bottom: 66px; width: min(340px, 41%); overflow-y: auto; padding: 16px 18px 14px; border-radius: 15px;
  background: rgba(13,19,30,.74); border: 1px solid rgba(255,255,255,.1); -webkit-backdrop-filter: blur(18px) saturate(1.25); backdrop-filter: blur(18px) saturate(1.25);
  opacity: 0; transform: translateX(18px); pointer-events: none; transition: opacity .3s, transform .35s cubic-bezier(.2,.7,.2,1); scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.2) transparent; }
.mx-card.on { opacity: 1; transform: none; pointer-events: auto; }
.mx-card-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.mx-card-k { font-size: 10.5px; letter-spacing: .14em; text-transform: uppercase; color: var(--mx-acc); font-weight: 600; }
.mx-card-nav { display: flex; gap: 5px; }
.mx-x { flex: none; width: 28px; height: 28px; border-radius: 50%; border: 0; background: rgba(255,255,255,.08); color: var(--mx-ink); font: inherit; font-size: 17px; line-height: 1; cursor: pointer; }
.mx-x:hover { background: rgba(255,255,255,.16); }
.mx-card h4 { font-size: 19px; font-weight: 600; color: #fff; margin: 5px 0 6px; line-height: 1.25; }
.mx-card p { font-size: 13.6px; line-height: 1.52; color: rgba(233,238,246,.84); margin: 0 0 8px; }
.mx-card p.what { color: #fff; font-size: 14.2px; }
.mx-card var { font-style: italic; }
.mx-card b { color: #fff; font-weight: 600; }
.mx-lab { margin: 10px 0 4px; padding: 10px 12px 9px; border-radius: 11px; background: linear-gradient(135deg, rgba(124,92,214,.34), rgba(42,116,184,.26)); border: 1px solid rgba(170,150,255,.3); }
.mx-lab .t { font-size: 10px; letter-spacing: .14em; text-transform: uppercase; color: #cdbfff; font-weight: 600; }
.mx-lab .v { font-size: 21px; font-weight: 600; color: #fff; margin: 1px 0 2px; font-variant-numeric: tabular-nums; }
.mx-lab p { margin: 0; font-size: 13px; }
.mx-nav { display: flex; justify-content: space-between; gap: 8px; margin-top: 12px; }
.mx-nav button { font: inherit; font-size: 12.5px; color: var(--mx-ink); background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.08); border-radius: 999px; padding: 5px 12px; cursor: pointer; }
.mx-nav button:hover { background: rgba(255,255,255,.14); }
.mx-load { position: absolute; inset: 0; display: grid; place-items: center; z-index: 1; color: var(--mx-dim); font-size: 13px; letter-spacing: .04em; transition: opacity .5s; pointer-events: none; }
.mx.ready .mx-load { opacity: 0; }
.mx.nogl .mx-load { opacity: 1; padding: 30px; text-align: center; }
.mx-foot { display: none; }
.mx.narrow .mx-head { left: 14px; top: 12px; right: 14px; }
.mx.narrow .mx-title { font-size: 16.5px; }
.mx.narrow .mx-hint { font-size: 11.8px; margin-top: 3px; }
.mx.narrow .mx-live { top: auto; bottom: 62px; right: 14px; }
.mx.narrow .mx-live .v { font-size: 19px; }
.mx.narrow .mx-bar { left: 8px; right: 8px; transform: none; bottom: 10px; max-width: none; justify-content: flex-start; }
.mx.narrow .mx-btn { font-size: 12.5px; padding: 7px 11px; }
.mx.narrow .mx-hot .l { display: none; }
.mx.narrow .mx-hot.sel .l { display: block; }
.mx.narrow .mx-card { position: relative; right: auto; top: auto; bottom: auto; width: auto; max-height: 0; padding: 0 16px; margin: 0; border-radius: 0; border: 0;
  border-top: 1px solid rgba(255,255,255,.08); background: #0b111b; opacity: 1; transform: none; overflow: hidden; transition: max-height .4s cubic-bezier(.2,.7,.2,1), padding .3s; }
.mx.narrow .mx-card.on { max-height: 760px; padding: 14px 16px 16px; }
`;

function ensureCss() {
  if (document.getElementById('mx-css')) return;
  const s = document.createElement('style');
  s.id = 'mx-css';
  s.textContent = CSS;
  document.head.appendChild(s);
}

function webgl() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

export function mountMachine(el, def, data = {}) { return new Explorer(el, def, data); }

class Explorer {
  constructor(el, def, data) {
    this.el = el; this.def = def; this.data = def.data || data;
    this.test = /[?&]mxtest/.test(location.search) || !!window.__MX_TEST;
    this.reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.parts = []; this.byId = {}; this.ticks = []; this.tweens = [];
    this.modes = {}; this.sel = null; this.hover = null; this.time = 0;
    this.lastInteract = -1e9; this.flight = null; this.tour = null; this.busyUntil = 0;
    ensureCss();
    this.dom();
    (window.__mx || (window.__mx = {}))[def.id] = this;
    if (!webgl()) { el.classList.add('nogl'); this.q('.mx-load').textContent = 'This 3D model needs WebGL, which is turned off in this browser.'; return; }
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        this.visible = e.isIntersecting;
        if (this.visible && !this.built) this.init();
        if (this.visible) this.wake(800);
      }
    }, { rootMargin: '400px 0px' });
    io.observe(this.stage);
  }

  q(s) { return this.el.querySelector(s); }

  dom() {
    const d = this.def, el = this.el;
    el.classList.add('mx');
    const btns = [];
    const lbl = (l, sh) => `<span class="lg">${l}</span><span class="sh">${sh || l}</span>`;
    for (const m of d.modes || []) btns.push(`<button type="button" class="mx-btn" data-mode="${m.id}" aria-pressed="false" aria-label="${m.label}">${ICON[m.icon] || ''}${lbl(m.label, m.short)}</button>`);
    for (const a of d.actions || []) btns.push(`<button type="button" class="mx-btn go" data-act="${a.id}" aria-pressed="false" aria-label="${a.label}">${ICON[a.icon] || ICON.tour}${lbl(a.label, a.short)}</button>`);
    btns.push(`<button type="button" class="mx-btn" data-tour aria-pressed="false" aria-label="Guided tour">${ICON.tour}${lbl('Guided tour', 'Tour')}</button>`);
    btns.push(`<button type="button" class="mx-btn icon" data-reset title="Reset the view" aria-label="Reset the view">${ICON.reset}</button>`);
    el.innerHTML = `<div class="mx-stage" style="--ar:${d.aspect || 1.7}">
      <canvas class="mx-gl" tabindex="-1"></canvas>
      <div class="mx-hots"></div><div class="mx-tip" aria-hidden="true"></div>
      <div class="mx-head"><div class="mx-kick">${d.kicker}</div><div class="mx-title">${d.title}</div><div class="mx-hint">${ICON.hand}<span>${d.hint || 'Drag to turn it · tap any part'}</span></div></div>
      <div class="mx-live" aria-live="off"></div>
      <div class="mx-bar" role="toolbar" aria-label="Controls">${btns.join('')}</div>
      <div class="mx-load">Loading the 3D model…</div>
    </div><aside class="mx-card" aria-live="polite"></aside>`;
    this.stage = this.q('.mx-stage');
    this.canvas = this.q('.mx-gl');
    this.hotLayer = this.q('.mx-hots');
    this.tip = this.q('.mx-tip');
    this.card = this.q('.mx-card');
    this.liveEl = this.q('.mx-live');
    // on wide stages the card floats over the right side; on narrow ones it opens under the stage
    this.stage.appendChild(this.card);
    const sizeClass = () => {
      const narrow = el.clientWidth < 640;
      el.classList.toggle('narrow', narrow);
      this.stage.style.setProperty('--ar', narrow ? (d.aspectNarrow || 1.0) : (d.aspect || 1.7));
      if (narrow && this.card.parentNode === this.stage) el.appendChild(this.card);
      if (!narrow && this.card.parentNode !== this.stage) this.stage.appendChild(this.card);
    };
    sizeClass();
    this.sizeClass = sizeClass;
    for (const b of this.el.querySelectorAll('[data-mode]')) b.addEventListener('click', () => { this.stopTour(); this.setMode(b.dataset.mode, !this.modes[b.dataset.mode]); });
    for (const b of this.el.querySelectorAll('[data-act]')) b.addEventListener('click', () => { this.stopTour(); this.runAction(b.dataset.act); });
    this.q('[data-tour]').addEventListener('click', () => (this.tour ? this.stopTour() : this.startTour()));
    this.q('[data-reset]').addEventListener('click', () => { this.stopTour(); this.select(null); this.home(); });
    this.card.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      this.stopTour();
      if (b.dataset.close !== undefined) this.select(null);
      if (b.dataset.step) this.step(+b.dataset.step);
    });
  }

  // ------------------------------------------------------------------ setup
  init() {
    this.built = true;
    const d = this.def;
    const renderer = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = d.exposure ?? 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = (this.scene = new THREE.Scene());
    scene.background = backdropTexture(d.backdrop);
    scene.environment = studioEnvironment(renderer);
    scene.environmentIntensity = d.envIntensity ?? 1;
    const root = (this.root = new THREE.Group());
    scene.add(root);

    const key = (this.key = new THREE.DirectionalLight(0xffffff, d.keyLight ?? 1.6));
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    key.shadow.radius = 4;
    scene.add(key, key.target);
    scene.add(new THREE.HemisphereLight(0xdde8ff, 0x0b0d12, d.hemi ?? 0.25));

    // floor: a soft pool of light, a shadow catcher and a contact shadow
    const F = d.floor || { y: 0, size: 10 };
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(F.size * 1.8, F.size * 1.8),
      new THREE.MeshBasicMaterial({ map: softTexture(256, 0, [[0, 0.5], [0.4, 0.22], [0.75, 0.05], [1, 0]]), color: F.tint ?? 0x3a4a66, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pool.rotation.x = -Math.PI / 2; pool.position.y = F.y - 0.001 * F.size; pool.renderOrder = -2;
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(F.size * 3, F.size * 3), new THREE.ShadowMaterial({ color: 0x000000, opacity: F.shadow ?? 0.55, depthWrite: false }));
    catcher.rotation.x = -Math.PI / 2; catcher.position.y = F.y; catcher.receiveShadow = true; catcher.renderOrder = -1;
    scene.add(pool, catcher);
    this.floor = { pool, catcher, y: F.y, size: F.size };

    const cam = (this.camera = new THREE.PerspectiveCamera(d.fov || 30, 1, d.home.radius * 0.04, d.home.radius * 60));
    const ctl = (this.controls = new OrbitControls(cam, this.canvas));
    ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.rotateSpeed = 0.7; ctl.enablePan = false;
    ctl.zoomSpeed = 0.8; ctl.minDistance = d.home.radius * 0.45; ctl.maxDistance = d.home.radius * 6;
    ctl.minPolarAngle = (d.polar?.[0] ?? 8) * Math.PI / 180;
    ctl.maxPolarAngle = (d.polar?.[1] ?? 86) * Math.PI / 180;
    ctl.autoRotateSpeed = d.spin ?? 0.55;
    this.canvas.style.touchAction = 'pan-y';
    ctl.addEventListener('start', () => { this.dragging = true; this.flight = null; this.interact(); });
    ctl.addEventListener('end', () => { this.dragging = false; this.interact(); });
    // the mouse wheel scrolls the page; ctrl + wheel (and pinch on a trackpad or a phone) zooms
    this.stage.addEventListener('wheel', (e) => { if (!e.ctrlKey) e.stopPropagation(); else this.interact(); }, { capture: true, passive: true });

    // the machine itself
    const ctx = this.ctx = {
      THREE, scene, root, data: this.data, camera: cam, renderer, explorer: this,
      part: (id) => this.byId[id].group,
      tick: (fn) => this.ticks.push(fn),
      live: (html) => { if (this.liveEl.innerHTML !== html) this.liveEl.innerHTML = html; },
      tween: (o) => this.tween(o),
      wake: (ms) => this.wake(ms),
      modes: this.modes, reduce: this.reduce,
    };
    for (const spec of d.parts) {
      const g = new THREE.Group();
      g.name = spec.id;
      const p = { spec, id: spec.id, group: g, meshes: [], vis: spec.reveal ? 0 : 1, ghost: 0, glow: 0, hov: 0, base: V3(), explode: V3(...(spec.explode || [0, 0, 0])), hot: null };
      this.parts.push(p); this.byId[spec.id] = p;
    }
    for (const p of this.parts) (p.spec.parent ? this.byId[p.spec.parent].group : root).add(p.group);
    try { d.build(ctx); } catch (e) { console.error(e); (window.__info || (window.__info = { errors: [] })).errors?.push(`${d.id}: ${e.message}`); }
    for (const p of this.parts) p.base.copy(p.group.position);
    root.updateMatrixWorld(true);
    // collect the meshes of every part (a mesh belongs to the nearest part group above it); each part gets its
    // own copies of its materials so that it can fade on its own
    for (const p of this.parts) { p.group.userData.partId = p.id; p.own = new Map(); p.mats = []; p.overlays = []; }
    root.traverse((o) => {
      if (!o.isMesh || o.userData.noPick) return;
      let x = o;
      while (x && !x.userData.partId) x = x.parent;
      if (!x) return;
      const p = this.byId[x.userData.partId];
      o.userData.part = p.id;
      if (o.userData.noShadow !== true && !o.material.transparent) o.castShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const out = mats.map((m) => {
        if (!p.own.has(m)) { const c = m.clone(); c.userData.o = { opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite }; p.own.set(m, c); p.mats.push(c); }
        return p.own.get(m);
      });
      o.material = Array.isArray(o.material) ? out : out[0];
      p.meshes.push(o);
    });
    for (const p of this.parts) p.fx = fresnelMaterial(0x69d2ff, { overlay: true, power: 2.0, base: 0.06, intensity: 0 });
    this.pickables = this.parts.flatMap((p) => p.meshes);
    this.makeHotspots();
    this.bindPointer();
    this.resize();
    new ResizeObserver(() => { this.sizeClass(); this.resize(); this.wake(300); }).observe(this.el);
    this.home(true);
    this.applyParts(1);
    this.el.classList.add('ready');
    if (d.ready) d.ready(ctx);
    if (!this.test) this.loopStart();
  }

  // ------------------------------------------------------------------ hotspots
  makeHotspots() {
    for (const p of this.parts) {
      if (!p.spec.anchor) continue;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'mx-hot off' + (p.spec.labelLeft ? ' left' : ''); b.tabIndex = -1;
      b.setAttribute('aria-label', p.spec.title);
      b.innerHTML = `<span class="l">${p.spec.title}</span>`;
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', (e) => { e.stopPropagation(); this.stopTour(); this.select(p.id === this.sel?.id ? null : p.id); });
      this.hotLayer.appendChild(b);
      p.hot = { el: b, anchor: V3(...p.spec.anchor), normal: p.spec.normal ? V3(...p.spec.normal).normalize() : null, x: 0, y: 0, a: 1, off: true };
    }
  }

  placeHotspots() {
    const cam = this.camera, w = this.w, h = this.h;
    const pw = V3(), nw = V3(), toCam = V3();
    for (const p of this.parts) {
      const H = p.hot;
      if (!H) continue;
      pw.copy(H.anchor).applyMatrix4(p.group.matrixWorld);
      let a = p.spec.hotOn ? 1 : p.vis;
      if (p.spec.hotWhen && !p.spec.hotWhen(this.modes, this)) a = 0;
      if (H.normal) {
        nw.copy(H.normal).transformDirection(p.group.matrixWorld);
        toCam.copy(cam.position).sub(pw).normalize();
        a *= smoothstep(-0.12, 0.22, nw.dot(toCam));
      }
      if (this.sel && this.sel !== p && this.sel.spec.hideOtherHots) a = 0;
      if (this.hideHots && this.sel !== p) a = 0;
      pw.project(cam);
      if (pw.z > 1) a = 0;
      const x = ((pw.x + 1) / 2) * w, y = ((1 - pw.y) / 2) * h;
      if (x < 8 || y < 8 || x > w - 8 || y > h - 8) a = 0;
      H.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      const off = a < 0.35;
      if (off !== H.off) { H.off = off; H.el.classList.toggle('off', off); H.el.tabIndex = off ? -1 : 0; }
      H.el.classList.toggle('sel', this.sel === p);
    }
  }

  // ------------------------------------------------------------------ pointer
  bindPointer() {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let down = null, lastMove = 0;
    const pick = (e) => {
      const r = this.canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, this.camera);
      const hits = ray.intersectObjects(this.pickables, false);
      let ghostHit = null;
      for (const h of hits) {
        const p = this.byId[h.object.userData.part];
        if (!p || p.vis < 0.5 || !h.object.visible || !this.shown(h.object)) continue;
        if (p.ghost > 0.5 || p.spec.pickLast) { ghostHit = ghostHit || p; continue; }
        return p;
      }
      return ghostHit;
    };
    this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; this.interact(); });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t;
      down = null;
      if (moved > 7 || dt > 600) return;
      this.stopTour();
      const p = pick(e);
      if (p) this.select(p === this.sel ? null : p.id);
      else if (this.sel) this.select(null);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || down) return;
      const now = performance.now();
      if (now - lastMove < 45) return;
      lastMove = now;
      const p = pick(e);
      this.setHover(p, e);
    });
    this.canvas.addEventListener('pointerleave', () => this.setHover(null));
  }

  shown(o) { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; }

  setHover(p, e) {
    if (p !== this.hover) { this.hover = p; this.wake(400); }
    this.stage.classList.toggle('pick', !!p);
    if (p && e) {
      const r = this.stage.getBoundingClientRect();
      this.tip.textContent = p.spec.title;
      this.tip.style.transform = `translate(${(e.clientX - r.left + 14).toFixed(0)}px,${(e.clientY - r.top + 12).toFixed(0)}px)`;
      this.tip.classList.add('on');
    } else this.tip.classList.remove('on');
  }

  // ------------------------------------------------------------------ selection and the card
  select(id, o = {}) {
    const p = id ? this.byId[id] : null;
    if (p && p.spec.needs) for (const m of p.spec.needs) if (!this.modes[m]) this.setMode(m, true, { quiet: true });
    const prev = this.sel;
    this.sel = p;
    if (prev && prev.spec.onLeave) prev.spec.onLeave(this.ctx);
    this.el.classList.toggle('carded', !!p);
    if (!p) {
      this.card.classList.remove('on');
      if (!o.keepView && prev) this.flyHome();
      this.wake(900);
      return;
    }
    this.fillCard(p);
    this.card.classList.add('on');
    if (p.spec.onSelect) p.spec.onSelect(this.ctx);
    this.flyTo(this.focusFor(p));
    this.wake(1200);
  }

  fillCard(p) {
    const s = p.spec, list = this.parts.filter((x) => !x.spec.noCard);
    const i = list.indexOf(p);
    const lab = s.lab ? s.lab(this.data) : null;
    this.card.innerHTML = `<div class="mx-card-top"><span class="mx-card-k">${i + 1} / ${list.length}${s.kind ? ` · ${s.kind}` : ''}</span><span class="mx-card-nav"><button type="button" class="mx-x" data-step="-1" aria-label="Previous part">‹</button><button type="button" class="mx-x" data-step="1" aria-label="Next part">›</button><button type="button" class="mx-x" data-close aria-label="Close">×</button></span></div>
      <h4>${s.title}</h4>${s.what ? `<p class="what">${s.what}</p>` : ''}${(s.how || []).map((t) => `<p>${t}</p>`).join('')}
      ${lab ? `<div class="mx-lab"><div class="t">${lab.label || 'From your lab'}</div>${lab.value ? `<div class="v">${lab.value}</div>` : ''}<p>${lab.text}</p></div>` : ''}`;
    this.card.scrollTop = 0;
  }

  step(k) {
    const list = this.parts.filter((x) => !x.spec.noCard);
    const i = this.sel ? list.indexOf(this.sel) : -1;
    const n = list[(i + k + list.length) % list.length];
    this.select(n.id);
  }

  startTour() {
    this.tour = { i: -1, t: 0 };
    this.q('[data-tour]').setAttribute('aria-pressed', 'true');
    this.q('[data-tour]').innerHTML = `${ICON.stop}<span class="lg">Stop tour</span><span class="sh">Stop</span>`;
    this.tourNext();
  }
  tourNext() {
    const list = this.parts.filter((x) => !x.spec.noCard && !x.spec.noTour);
    this.tour.i = (this.tour.i + 1) % list.length;
    this.tour.t = 0;
    this.select(list[this.tour.i].id);
  }
  stopTour() {
    if (!this.tour) return;
    this.tour = null;
    const b = this.q('[data-tour]');
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `${ICON.tour}<span class="lg">Guided tour</span><span class="sh">Tour</span>`;
  }

  // ------------------------------------------------------------------ modes and actions
  setMode(id, on, o = {}) {
    const m = (this.def.modes || []).find((x) => x.id === id);
    if (!m || !!this.modes[id] === !!on) return;
    if (on && m.excludes) for (const x of m.excludes) if (this.modes[x]) this.setMode(x, false, { quiet: true });
    this.modes[id] = !!on;
    const b = this.el.querySelector(`[data-mode="${id}"]`);
    if (b) b.setAttribute('aria-pressed', String(!!on));
    if (m.set) m.set(!!on, this.ctx);
    if (!on && this.sel && this.sel.spec.needs?.includes(id)) this.select(null, { keepView: true });
    if (!o.quiet && m.view && on && !this.sel) this.flyTo(m.view);
    if (!o.quiet && m.view && !on && !this.sel) this.flyHome();
    this.wake(1600);
  }

  runAction(id) {
    const a = (this.def.actions || []).find((x) => x.id === id);
    if (a && a.run) a.run(this.ctx, this.el.querySelector(`[data-act="${id}"]`));
    this.wake(1500);
  }

  // ------------------------------------------------------------------ camera
  // camera distance that fits a sphere of this radius, or a box of half-width hw and half-height hh, in the free space
  fitDistance(radius, hw, hh) {
    const cam = this.camera;
    const vf = (cam.fov * Math.PI) / 180;
    const wEff = Math.max(40, this.w - this.cardOffset());
    const hEff = Math.max(40, this.h - 110);
    const tv = Math.tan(vf / 2) * (hEff / this.h), th = Math.tan(vf / 2) * (wEff / this.h);
    if (hw && hh) return Math.max(hw / th, hh / tv) + radius * 0.35;
    return radius / Math.sin(Math.min(Math.atan(tv), Math.atan(th)));
  }

  // where to look at a part: its own focus, or its bounding sphere where it will be once the model has opened
  focusFor(p) {
    const f = typeof p.spec.focus === 'function' ? p.spec.focus(this.modes, this) : (p.spec.focus || {});
    if (f.center) return f;
    const box = new THREE.Box3();
    this.root.updateMatrixWorld(true);
    for (const m of p.meshes) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); }
    const shift = V3();
    const de = (this.explodeTarget ?? this.explodeE ?? 0) - (this.explodeE || 0);
    for (let x = p; x; x = x.spec.parent ? this.byId[x.spec.parent] : null) shift.addScaledVector(x.explode, de);
    const c = box.getCenter(V3()).add(shift);
    const r = Math.max(box.getSize(V3()).length() / 2, this.def.home.radius * 0.18) * (f.zoom ?? 1.9);
    return { center: c.toArray(), radius: r, dir: f.dir, narrowScale: f.narrowScale ?? 1.1 };
  }

  cardOffset() { return this.sel && !this.el.classList.contains('narrow') ? Math.min(340, this.w * 0.41) + 14 : 0; }

  view(spec) {
    const d = this.def.home;
    const dir = spec.dir ? V3(...spec.dir).normalize() : this.camera.position.clone().sub(this.controls.target).normalize();
    const narrow = this.el.classList.contains('narrow');
    const k = narrow ? (spec.narrowScale ?? d.narrowScale ?? 1) : 1;
    if (spec.box) return this.fitBox(spec.box, dir, k);
    const c = V3(...(spec.center || d.center));
    const r = spec.radius || d.radius;
    const dist = this.fitDistance(r * k, spec.hw && spec.hw * k, spec.hh && spec.hh * k);
    return { target: c, pos: c.clone().addScaledVector(dir, dist) };
  }

  // the camera position that shows every corner of a box, seen along dir, in the free part of the stage
  fitBox(box, dir, k = 1) {
    const cam = this.camera;
    const b0 = V3(...box[0]), b1 = V3(...box[1]);
    const pts = [];
    for (const x of [b0.x, b1.x]) for (const y of [b0.y, b1.y]) for (const z of [b0.z, b1.z]) pts.push(V3(x, y, z));
    const fwd = dir.clone().negate();
    const right = V3().crossVectors(fwd, V3(0, 1, 0)).normalize();
    const up = V3().crossVectors(right, fwd).normalize();
    const t = Math.tan((cam.fov * Math.PI) / 360);
    const tanV = (t * Math.max(40, this.h - 150)) / this.h / k, tanH = (t * Math.max(40, this.w - this.cardOffset() - 40)) / this.h / k;
    const target = b0.clone().add(b1).multiplyScalar(0.5), q = V3();
    const dist = () => {
      let D = 0;
      for (const p of pts) {
        q.subVectors(p, target);
        const z = q.dot(dir);
        D = Math.max(D, z + Math.abs(q.dot(right)) / tanH, z + Math.abs(q.dot(up)) / tanV);
      }
      return D;
    };
    for (let it = 0; it < 4; it++) {
      const D = dist();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) {
        q.subVectors(p, target);
        const depth = D - q.dot(dir);
        const sx = q.dot(right) / depth, sy = q.dot(up) / depth;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      target.addScaledVector(right, ((x0 + x1) / 2) * D).addScaledVector(up, ((y0 + y1) / 2) * D);
    }
    return { target, pos: target.clone().addScaledVector(dir, dist()) };
  }

  home(instant) { this.flyTo(this.def.home, instant); }
  flyHome() { this.flyTo({ ...this.def.home, ...(this.modeView() || {}) }); }
  modeView() { for (const m of this.def.modes || []) if (this.modes[m.id] && m.view) return m.view; return null; }

  flyTo(spec, instant) {
    const v = this.view(spec);
    const cam = this.camera, t = this.controls.target;
    if (instant || this.reduce) {
      t.copy(v.target); cam.position.copy(v.pos); cam.lookAt(t); this.controls.update(); this.flight = null; this.wake(200); return;
    }
    const s0 = new THREE.Spherical().setFromVector3(cam.position.clone().sub(t));
    const s1 = new THREE.Spherical().setFromVector3(v.pos.clone().sub(v.target));
    let dth = s1.theta - s0.theta;
    while (dth > Math.PI) dth -= 2 * Math.PI;
    while (dth < -Math.PI) dth += 2 * Math.PI;
    this.flight = { t: 0, dur: spec.dur || 1.1, t0: t.clone(), t1: v.target, s0, s1, dth };
    this.wake(1400);
  }

  stepFlight(dt) {
    const f = this.flight;
    if (!f) return;
    f.t = Math.min(1, f.t + dt / f.dur);
    const e = easeInOut(f.t);
    const tg = f.t0.clone().lerp(f.t1, e);
    const s = new THREE.Spherical(f.s0.radius + (f.s1.radius - f.s0.radius) * e, f.s0.phi + (f.s1.phi - f.s0.phi) * e, f.s0.theta + f.dth * e);
    this.controls.target.copy(tg);
    this.camera.position.setFromSpherical(s).add(tg);
    if (this.controls._sphericalDelta) this.controls._sphericalDelta.set(0, 0, 0);
    if (f.t >= 1) this.flight = null;
  }

  // ------------------------------------------------------------------ part looks
  // vis: shown (1) or hidden (0); ghost: faint outline only; glow: selected; hov: under the mouse
  applyParts(dt) {
    const k = this.reduce ? 1 : 1 - Math.exp(-dt / 0.16);
    const time = this.time;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
    const G = this.def.ghost || {};
    const anySel = !!this.sel;
    for (const p of this.parts) {
      const s = p.spec;
      const want = {
        vis: s.reveal ? (s.reveal(this.modes, this) ? 1 : 0) : 1,
        ghost: (anySel && this.sel !== p && this.sel.spec.isolate !== false && !this.sel.spec.keep?.includes(p.id) ? (G.level ?? 1) : 0)
          || (s.ghostWhen && s.ghostWhen(this.modes, this) ? 1 : 0),
        glow: this.sel === p ? 1 : 0,
        hov: this.hover === p && this.sel !== p ? 1 : 0,
      };
      for (const key of ['vis', 'ghost', 'glow', 'hov']) p[key] += (want[key] - p[key]) * k;
      // explode offsets
      if (p.explode.lengthSq() > 0) p.group.position.copy(p.base).addScaledVector(p.explode, this.explodeE || 0);
      // the part's own materials fade out while its outline fades in
      const solid = p.vis * (1 - p.ghost);
      p.group.visible = p.vis > 0.01;
      const opaque = solid >= 0.995;
      for (const m of p.mats) {
        const o = m.userData.o;
        const want = opaque ? o.transparent : true;
        if (m.transparent !== want) { m.transparent = want; m.needsUpdate = true; }
        m.opacity = o.opacity * (opaque ? 1 : solid);
        m.depthWrite = opaque ? o.depthWrite : false;
        m.visible = solid > 0.004;
      }
      // outline: ghost (faint) and selection (bright, pulsing)
      const gI = (G.intensity ?? 0.3) * p.ghost * p.vis * (s.ghostScale ?? 1);
      const sI = (0.34 + 0.24 * pulse) * p.glow + 0.28 * p.hov;
      const I = gI + sI;
      const fx = p.fx.uniforms;
      const mixSel = sI / Math.max(1e-4, I);
      fx.intensity.value = I;
      fx.color.value.copy(this.ghostColor || (this.ghostColor = new THREE.Color(G.color ?? 0x9fbadf))).lerp(SEL_COLOR, mixSel);
      fx.base.value = 0.0 + 0.07 * mixSel;
      fx.power.value = 3.0 - 1.0 * mixSel;
      fx.lines.value = mixSel < 0.5 ? (G.lines ?? 0) : 0;
      fx.time.value = time;
      const needFx = I > 0.004;
      if (needFx && !p.overlays.length) {
        for (const o of p.meshes) {
          if (o.isInstancedMesh || o.isSkinnedMesh || o.userData.noFx) continue;
          const ov = new THREE.Mesh(o.geometry, p.fx);
          ov.userData.noPick = true; ov.renderOrder = 5; ov.raycast = () => {};
          o.add(ov); p.overlays.push(ov);
        }
      }
      for (const ov of p.overlays) ov.visible = needFx && p.vis > 0.01;
    }
  }

  tween(o) { // { from, to, dur, update(v), done() }
    const tw = { t: 0, ...o };
    if (this.reduce || this.test && o.instantInTest) { o.update(o.to); if (o.done) o.done(); return; }
    this.tweens.push(tw);
    this.wake((o.dur || 1) * 1000 + 300);
  }

  // ------------------------------------------------------------------ frame loop
  interact() { this.lastInteract = performance.now(); this.wake(1500); }
  wake(ms = 600) { this.busyUntil = Math.max(this.busyUntil, performance.now() + ms); if (!this.raf && this.visible && this.loopFn && !this.test) this.raf = requestAnimationFrame(this.loopFn); }

  loopStart() {
    let last = performance.now();
    this.loopFn = (now) => {
      this.raf = 0;
      if (!this.visible) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const busy = this.update(dt);
      this.render();
      if (busy || now < this.busyUntil) this.raf = requestAnimationFrame(this.loopFn);
    };
    this.wake(1000);
  }

  // advance the model by dt seconds; returns true while something still moves
  update(dt) {
    this.time += dt;
    const now = performance.now();
    if (this.tour) {
      this.tour.t += dt;
      if (this.tour.t > (this.sel?.spec.tourTime || 7)) this.tourNext();
    }
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.t = Math.min(1, tw.t + dt / (tw.dur || 1));
      const e = (tw.ease || easeInOut)(tw.t);
      tw.update(tw.from + (tw.to - tw.from) * e);
      if (tw.t >= 1) { this.tweens.splice(i, 1); if (tw.done) tw.done(); }
    }
    let moving = false;
    for (const f of this.ticks) if (f(dt, this.time, this.ctx)) moving = true;
    const idle = !this.dragging && !this.sel && !this.tour && now - this.lastInteract > 7000;
    this.controls.autoRotate = idle && !this.reduce && !this.def.noSpin;
    const want = this.cardOffset();
    this.off = this.reduce ? want : (this.off || 0) + (want - (this.off || 0)) * (1 - Math.exp(-dt / 0.14));
    if (Math.abs(this.off - want) < 0.5) this.off = want;
    this.stepFlight(dt);
    this.controls.update(dt);
    this.applyParts(dt);
    for (const p of this.parts) if (p.spec.tick) p.spec.tick(dt, this.time, this.ctx);
    const settling = Math.abs((this.off || 0) - this.cardOffset()) > 0.5 || this.parts.some((p) => Math.abs(p.ghost - Math.round(p.ghost)) > 0.003 || Math.abs(p.vis - Math.round(p.vis)) > 0.003 || Math.abs(p.glow - Math.round(p.glow)) > 0.003);
    return moving || settling || !!this.flight || !!this.sel || !!this.tour || this.tweens.length > 0 || this.controls.autoRotate || this.dragging;
  }

  resize() {
    const r = this.stage.getBoundingClientRect();
    const w = Math.max(2, Math.round(r.width)), h = Math.max(2, Math.round(r.height));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    if (!this.renderer) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (!this.sel && !this.flight) this.flyTo({ ...this.def.home, ...(this.modeView() || {}) }, true);
  }

  render() {
    if (!this.renderer) return;
    const cam = this.camera, w = this.w, h = this.h;
    // with the card open on the right, the picture's centre moves to the middle of the free space
    if (this.off > 0.5) cam.setViewOffset(w + this.off, h, this.off, 0, w, h);
    else cam.clearViewOffset();
    cam.aspect = (w + this.off) / h;
    cam.updateProjectionMatrix();
    // the shadow camera follows the machine
    const k = this.key, F = this.floor, c = V3(...this.def.home.center);
    k.position.copy(c).add(V3(...(this.def.keyDir || [-0.5, 1.1, 0.55])).normalize().multiplyScalar(F.size * 1.4));
    k.target.position.copy(c);
    const sc = k.shadow.camera, R = F.size * 0.55;
    if (sc.right !== R) { sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = F.size * 0.2; sc.far = F.size * 4; sc.updateProjectionMatrix(); }
    this.root.updateMatrixWorld(true);
    this.renderer.render(this.scene, cam);
    this.placeHotspots();
    this.frames = (this.frames || 0) + 1;
  }

  // test helper: advance n seconds in small steps, then draw one frame
  advance(sec = 0, step = 1 / 30) {
    for (let t = 0; t < sec - 1e-6; t += step) this.update(step);
    this.update(0.0001);
    this.render();
    return this.frames;
  }
}

export { ICON };
