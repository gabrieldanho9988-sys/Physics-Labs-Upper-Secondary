// A modern self-driving electric car, for ML-labb 1. Units: metres; x forward, y up, z to the car's left.
// The reader taps the sensors, switches on X-ray (battery, motor, computer, wiring, wheel-speed sensors) and the
// sensing fields, and drives: the wheel-speed sensors count turns, and the odometer drifts with the group's k.
import { THREE, mat, canvasTexture, smoothstep, softTexture } from './studio.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const D_WHEEL = 0.634, R_WHEEL = D_WHEEL / 2;
const AX_F = 1.36, AX_R = -1.36, TRACK = 0.8, TEETH = 48, ARCH_R = 0.4, ARCH_Y = 0.33, SILL = 0.232;
const LIDAR_X = -0.32, ROAD_W = 7.4;
const fmt = (x, d = 2) => (Math.abs(x) < 1e-9 ? 0 : x).toFixed(d);
const fmtS = (x, d = 2) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- body geometry
// The body and the glass are lofts: rounded cross-sections (superellipses) placed along the car, so the
// surfaces are evenly tessellated and shade smoothly, like paint on a real car.
function spline(pts) {
  // Catmull-Rom through points sorted by x
  return (x) => {
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    let i = 0;
    while (x > pts[i + 1][0]) i++;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const t = (x - p1[0]) / (p2[0] - p1[0]);
    const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0])) * (p2[0] - p1[0]);
    const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0])) * (p2[0] - p1[0]);
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
  };
}
const X0 = -2.17, X1 = 2.245;
const yTop = spline([[-2.17, 1.07], [-2.08, 1.105], [-1.9, 1.112], [-1.0, 1.062], [0.0, 1.012], [1.08, 0.976], [1.5, 0.955], [1.85, 0.905], [2.05, 0.83], [2.17, 0.74], [2.245, 0.66]]);
const yBot0 = spline([[-2.17, 0.33], [-2.06, 0.258], [-1.9, 0.245], [1.9, 0.245], [2.1, 0.272], [2.245, 0.37]]);
const archAt = (x) => {
  let y = -1;
  for (const cx of [AX_F, AX_R]) { const dx = x - cx; if (Math.abs(dx) < ARCH_R) y = Math.max(y, ARCH_Y + Math.sqrt(ARCH_R * ARCH_R - dx * dx)); }
  return y;
};
const yBot = (x) => Math.max(yBot0(x), archAt(x));
const roof = spline([[-2.03, 1.09], [-2.0, 1.22], [-1.82, 1.38], [-1.5, 1.48], [-1.05, 1.57], [-0.45, 1.588], [0.02, 1.535], [0.45, 1.4], [0.85, 1.12], [1.12, 0.955]]);
// plan view: the nose and tail are narrower than the middle
const planW = (x) => 1 - 0.07 * smoothstep(1.3, 2.25, x) ** 1.4 - 0.06 * smoothstep(-1.4, -2.17, x) ** 1.4;
// rounded ends: 1 in the middle, falling to 0 at the very end (a superellipse quarter)
const endRound = (x, x0, x1, r, p) => {
  const u = Math.max(0, (x0 + r - x) / r, (x - (x1 - r)) / r);
  return u <= 0 ? 1 : Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, u), p)), 1 / p);
};

function loft(xs, sec, M = 80) {
  const pos = [], idx = [];
  const ring = (s) => {
    const out = [];
    for (let j = 0; j < M; j++) {
      const th = (j / M) * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
      const nz = sn < 0 ? s.nLow : s.n, ny = sn < 0 ? s.nLow : s.n;
      let z = s.w * Math.sign(c) * Math.pow(Math.abs(c), 2 / nz);
      const yy = s.h * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / ny);
      const yAbs = s.yc + yy;
      if (s.tumble) z *= 1 - s.tumble(yAbs);
      out.push(z, yAbs);
    }
    return out;
  };
  for (const x of xs) {
    const r = ring(sec(x));
    for (let j = 0; j < M; j++) pos.push(x, r[j * 2 + 1], r[j * 2]);
  }
  const n = xs.length;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < M; j++) {
    const a = i * M + j, b = i * M + ((j + 1) % M), c = (i + 1) * M + j, d = (i + 1) * M + ((j + 1) % M);
    idx.push(a, c, b, b, c, d);
  }
  // end caps (each end shrinks to a small ring; close it with a fan)
  for (const [i, flip] of [[0, true], [n - 1, false]]) {
    let cy = 0, cz = 0;
    for (let j = 0; j < M; j++) { cy += pos[(i * M + j) * 3 + 1]; cz += pos[(i * M + j) * 3 + 2]; }
    const ci = pos.length / 3;
    pos.push(xs[i], cy / M, cz / M);
    for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + ((j + 1) % M); if (flip) idx.push(ci, a, b); else idx.push(ci, b, a); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// x stations: dense near the ends and round the wheel arches, where the shape changes fastest
function stations(x0, x1) {
  const xs = [];
  for (let x = x0; x < x1; ) {
    xs.push(x);
    const nearEnd = Math.min(x - x0, x1 - x) < 0.16;
    const nearArch = [AX_F, AX_R].some((cx) => Math.abs(Math.abs(x - cx) - ARCH_R) < 0.06);
    x += nearEnd ? 0.006 : nearArch ? 0.008 : 0.03;
  }
  xs.push(x1);
  return xs;
}

function bodyGeometry() {
  return loft(stations(X0, X1), (x) => {
    const yt = yTop(x), yb = yBot(x);
    const e = endRound(x, X0, X1, 0.1, 2.4);
    const yc = (yt + yb) / 2, h = Math.max(0.002, ((yt - yb) / 2) * e);
    const w = Math.max(0.002, 0.93 * planW(x) * endRound(x, X0, X1, 0.42, 3.2));
    return { yc, h, w, n: 4.2, nLow: 5, tumble: (y) => 0.06 * smoothstep(0.75, 1.1, y) };
  }, 96);
}

function glassGeometry() {
  const g0 = -2.03, g1 = 1.12;
  return loft(stations(g0, g1), (x) => {
    const yb = yTop(x) - 0.12, yt = Math.max(yb + 0.004, roof(x));
    const yc = (yt + yb) / 2, h = (yt - yb) / 2;
    const w = 0.855 * planW(x);
    return { yc, h, w, n: 7, nLow: 30, tumble: (y) => 0.27 * smoothstep(0.98, 1.6, y) };
  }, 96);
}

// a dark liner inside a wheel arch (the arch is a tunnel through the extruded body)
function archLiner(cx, r, zHalf) {
  const pos = [], idx = [];
  const a0 = Math.asin((SILL - ARCH_Y) / ARCH_R), a1 = Math.PI - a0, n = 40;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n, x = cx + r * Math.cos(a), y = ARCH_Y + r * Math.sin(a);
    pos.push(x, y, -zHalf, x, y, zHalf);
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- surface helpers (decals that follow the body)
function surfaceTools(meshes) {
  const ray = new THREE.Raycaster();
  const hit = (o, d) => {
    ray.set(o, d.clone().normalize());
    const h = ray.intersectObjects(meshes, false)[0];
    if (!h) return null;
    return { p: h.point.clone(), n: h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize() };
  };
  // a strip on the surface: a grid of points, each found by casting a ray from from(u, v) along dir
  const strip = (us, vs, from, dir, off = 0.004) => {
    const pos = [], idx = [], cols = vs.length;
    for (const u of us) for (const v of vs) {
      const h = hit(from(u, v), dir);
      const q = h ? h.p.addScaledVector(h.n, off) : V();
      pos.push(q.x, q.y, q.z);
    }
    // wind the triangles so that they face back along the rays (towards the viewer)
    const P = (k) => V(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
    const n0 = V().crossVectors(P(cols).sub(P(0)), P(1).sub(P(0)));
    const flip = n0.dot(dir) > 0;
    for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
      if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  const range = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  return { hit, strip, range };
}

// a pill-shaped pod: length l (x), width w (z), height h (y), corner radius r
function roundedPod(l, w, h, r) {
  const sh = new THREE.Shape();
  const x0 = -l / 2, x1 = l / 2, z0 = -w / 2, z1 = w / 2;
  r = Math.min(r, l / 2 - 1e-3, w / 2 - 1e-3);
  sh.moveTo(x0 + r, z0); sh.lineTo(x1 - r, z0); sh.absarc(x1 - r, z0 + r, r, -Math.PI / 2, 0, false);
  sh.lineTo(x1, z1 - r); sh.absarc(x1 - r, z1 - r, r, 0, Math.PI / 2, false);
  sh.lineTo(x0 + r, z1); sh.absarc(x0 + r, z1 - r, r, Math.PI / 2, Math.PI, false);
  sh.lineTo(x0, z0 + r); sh.absarc(x0 + r, z0 + r, r, Math.PI, Math.PI * 1.5, false);
  const e = Math.min(h * 0.45, r * 0.9);
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(1e-3, h - 2 * e), bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 5, curveSegments: 16 });
  g.translate(0, 0, -(h - 2 * e) / 2);
  g.rotateX(Math.PI / 2);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-6);
  m.computeVertexNormals();
  return m;
}

// ---------------------------------------------------------------- wheels
function tyreGeometry() {
  const pts = [[0.214, -0.094], [0.236, -0.104], [0.27, -0.107], [0.298, -0.1], [0.312, -0.085], [0.317, -0.06], [0.318, 0], [0.317, 0.06], [0.312, 0.085], [0.298, 0.1], [0.27, 0.107], [0.236, 0.104], [0.214, 0.094]]
    .map(([r, z]) => new THREE.Vector2(r, z));
  const g = new THREE.LatheGeometry(pts, 72);
  g.rotateX(Math.PI / 2);
  return g;
}

function aeroWheel(side) {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.222, 0.212, 0.03, 64), mat.metal(0x23272d, 0.34, { env: 1.1 }));
  face.rotation.x = Math.PI / 2; face.position.z = side * 0.07;
  g.add(face);
  const bladeM = mat.metal(0xc9ced6, 0.22, { env: 1.25 });
  const blade = new THREE.BoxGeometry(0.155, 0.03, 0.014);
  blade.translate(0.118, 0, 0);
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(blade, bladeM);
    b.rotation.z = (i / 6) * Math.PI * 2;
    b.position.z = side * 0.087;
    g.add(b);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.013, 10, 72), bladeM);
  ring.position.z = side * 0.083;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.054, 0.03, 40), mat.metal(0xdfe3e8, 0.18));
  cap.rotation.x = Math.PI / 2; cap.position.z = side * 0.094;
  g.add(ring, cap);
  return g;
}

// the toothed ring that the wheel-speed sensor counts (it turns with the wheel)
function toneRing(side) {
  const g = new THREE.Group();
  const steel = mat.metal(0xdfe4ea, 0.24, { env: 1.5 });
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.011, 8, 60), steel));
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.03, 0.03), steel, TEETH);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < TEETH; i++) {
    const a = (i / TEETH) * Math.PI * 2;
    q.setFromAxisAngle(V(0, 0, 1), a);
    m4.compose(V(Math.cos(a) * 0.122, Math.sin(a) * 0.122, 0), q, V(1, 1, 1));
    inst.setMatrixAt(i, m4);
  }
  g.add(inst);
  g.position.z = -side * 0.135;
  return g;
}

// ---------------------------------------------------------------- textures and shaders
function roadTexture() {
  const { g, tex } = canvasTexture(512, 1024);
  g.fillStyle = '#20252d'; g.fillRect(0, 0, 512, 1024);
  let s = 3;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(255,255,255,${0.02 + rnd() * 0.05})`; g.fillRect(rnd() * 512, rnd() * 1024, 2, 2); }
  g.fillStyle = 'rgba(236,240,247,.9)'; g.fillRect(250, 0, 12, 460);
  g.fillStyle = 'rgba(236,240,247,.8)'; g.fillRect(10, 0, 9, 1024); g.fillRect(493, 0, 9, 1024);
  tex.wrapS = THREE.ClampToEdgeWrapping; tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function batteryTexture() {
  const { g, tex } = canvasTexture(512, 512);
  g.fillStyle = '#16202c'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) {
    const x = 16 + i * 122, y = 12 + j * 62;
    g.fillStyle = '#34506f'; g.fillRect(x, y, 112, 54);
    g.fillStyle = 'rgba(105,210,255,.6)'; g.fillRect(x + 8, y + 23, 96, 5);
  }
  return tex;
}

// data flowing along a cable: bright pulses moving from the sensor to the computer
function flowMaterial(color = 0x69d2ff) {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, color: { value: new THREE.Color(color) }, alpha: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float time; uniform vec3 color; uniform float alpha; varying vec2 vUv;
      void main(){ float p = fract(vUv.x * 6.0 - time * 1.4); float pulse = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.08, 0.32, p));
        gl_FragColor = vec4(color * (0.22 + 1.6 * pulse) * alpha, 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
}

// lidar returns on the ground: rings of points that light up as the laser sweeps past
function lidarPoints() {
  const pos = [], ang = [];
  for (let i = 0; i < 13; i++) {
    const r = 2.5 + i * 0.5 + i * i * 0.025;
    const n = Math.ceil((2 * Math.PI * r) / 0.055);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2, x = LIDAR_X + Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 2.35 && Math.abs(z) < 1.05) continue;
      pos.push(x, 0.012, z); ang.push(a, r);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('ar', new THREE.Float32BufferAttribute(ang, 2));
  const m = new THREE.ShaderMaterial({
    uniforms: { sweep: { value: 0 }, alpha: { value: 0 }, px: { value: 2 } },
    vertexShader: `attribute vec2 ar; uniform float sweep; uniform float px; varying float vB; varying float vR;
      void main(){ float d = mod(sweep - ar.x, 6.2831853); vB = 0.32 + 0.68 * exp(-d * 2.0); vR = ar.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = px * (8.0 / -mv.z) * (0.6 + 0.6 * vB); }`,
    fragmentShader: `uniform float alpha; varying float vB; varying float vR;
      void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.15, length(c));
        vec3 col = mix(vec3(0.41, 0.82, 1.0), vec3(0.62, 0.48, 1.0), clamp((vR - 2.5) / 7.0, 0.0, 1.0));
        gl_FragColor = vec4(col * vB * a * alpha, 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  return pts;
}

// a camera's view: a pyramid from the lens, with faint faces and brighter edges
function frustum(apex, dir, up, hfov, vfov, len, color, mats) {
  const g = new THREE.Group();
  const f = dir.clone().normalize(), r = new THREE.Vector3().crossVectors(f, up).normalize(), u = new THREE.Vector3().crossVectors(r, f).normalize();
  const th = Math.tan((hfov * Math.PI) / 360) * len, tv = Math.tan((vfov * Math.PI) / 360) * len;
  const c = (sx, sy) => apex.clone().addScaledVector(f, len).addScaledVector(r, sx * th).addScaledVector(u, sy * tv);
  const P = [apex, c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)];
  const geo = new THREE.BufferGeometry().setFromPoints([P[0], P[1], P[2], P[0], P[2], P[3], P[0], P[3], P[4], P[0], P[4], P[1]]);
  geo.computeVertexNormals();
  const fm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const em = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  mats.push([fm, 0.035], [em, 0.24]);
  g.add(new THREE.Mesh(geo, fm), new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([P[0], P[1], P[0], P[2], P[0], P[3], P[0], P[4], P[1], P[2], P[2], P[3], P[3], P[4], P[4], P[1]]), em));
  return g;
}

// ---------------------------------------------------------------- the machine
export function carMachine(lab = {}, o = {}) {
  const k = lab.k ?? 3.1454;
  const D = { k, sk: lab.sk ?? 0.012, odo: lab.odoPerKm ?? (1000 * (k - Math.PI)) / Math.PI };
  const C_PI = Math.PI * D_WHEEL, C_K = D.k * D_WHEEL;
  const state = { driveOn: false, drive: 0, s: 0, theta: 0, sweep: 0, fields: 0, xray: 0 };
  const X = {};
  const xray = (m) => !!m.xray;
  const shownInside = (id) => (m, ex) => !!m.xray || ex.sel?.id === id;
  const sensorsView = { box: [[-4.2, 0, -4.4], [6.4, 1.8, 4.4]], dir: [0.42, 0.78, 0.46] };

  const parts = [
    {
      id: 'lidar', kind: 'Sensor', title: 'Lidar on the roof', anchor: [0.06, 0.16, 0.12], normal: [0.3, 0.5, 0.8],
      what: 'Spins ten times a second and measures the distance to everything around the car with laser pulses.',
      how: ['Each pulse comes back as an echo, and the distance is <var>s</var> = <var>c</var> · <var>t</var> / 2. A wall 10 m away answers after only 67 nanoseconds.', 'The car compares the point cloud with its map. That check removes the slow drift of the wheel count.'],
      lab: () => ({ label: 'Physics link', text: 'The same echo idea as the motion sensor in ML lab 3, but with light (3·10⁸ m/s) instead of sound (343 m/s).' }),
      focus: { dir: [0.55, 0.5, 0.67], zoom: 1.5 },
    },
    {
      id: 'cams', kind: 'Sensor', title: 'Cameras', anchor: [0, 0, 0], normal: [1, 0.2, 0.25],
      what: 'Eight cameras see colours, traffic lights, signs and lane markings: things a lidar cannot read.',
      how: ['A neural network finds cars, cyclists and people in every picture, thirty times a second.', 'It learned from millions of pictures where people had marked what is what: training data. It is checked on pictures it has never seen: test data.'],
      lab: () => ({ label: 'Machine learning link', text: 'Training means making a loss as small as possible, the way you found the k that made Σ(C − k·d)² smallest. A network just has millions of k’s.' }),
      focus: { dir: [0.75, 0.35, 0.56], zoom: 1.5 },
    },
    {
      id: 'radar', kind: 'Sensor', title: 'Radar', anchor: [0, 0, 0], normal: [1, 0, 0.1],
      what: 'Radio waves that see through rain, fog and darkness.',
      how: ['The echo time gives the distance. The frequency shift of the echo (the Doppler effect) gives how fast the car in front is moving, directly.'],
      lab: () => ({ label: 'Physics link', text: 'Waves that bounce back, as in the echo sounder: <var>s</var> = <var>v</var> · <var>t</var> / 2, here with <var>v</var> = 3·10⁸ m/s.' }),
      focus: { dir: [0.85, 0.25, 0.46], zoom: 2.4 },
    },
    {
      id: 'ultra', kind: 'Sensor', title: 'Parking sensors', anchor: [0, 0, 0], normal: [1, 0, -0.5], labelLeft: true,
      what: 'Small ultrasound speakers in the bumpers that listen for echoes when the car parks.',
      how: ['They measure up to about 5 m, with sound at 343 m/s: an echo from 1 m away comes back after 5.8 ms.'],
      lab: () => ({ label: 'Link to ML lab 3', text: 'Exactly the principle of the motion sensor that measured the ball and the spring: <var>s</var> = <var>v</var> · <var>t</var> / 2.' }),
      focus: { dir: [0.9, 0.3, -0.3], zoom: 0.9 },
    },
    {
      id: 'gnss', kind: 'Sensor', title: 'Satellite antenna', anchor: [0, 0, 0], normal: [0, 1, 0],
      what: 'Receives satellite positioning (GPS, Galileo). It tells roughly where the car is on Earth.',
      how: ['Ordinary satellite positioning is a few metres off, and in tunnels and between tall buildings it may drop out completely.'],
      lab: () => ({ label: 'Uncertainty link', value: `${Math.round((3 / 0.3) ** 2)} ×`, text: 'The car weights each sensor by 1/σ². Satellites (σ ≈ 3 m) against the wheel count over a short stretch (σ ≈ 0.3 m): the wheels count 100 times more, until their drift has grown.' }),
      focus: { dir: [-0.45, 0.62, 0.64], zoom: 2.0 },
    },
    {
      id: 'wheel', kind: 'Wheel', title: 'Tyre', anchor: [AX_F + 0.02, R_WHEEL + 0.2, 0.912], normal: [0, 0, 1], ghostWhen: xray,
      what: `The tyre is ${D_WHEEL} m in diameter. One turn moves the car one circumference: <var>C</var> = π · <var>d</var>.`,
      how: [`π · ${D_WHEEL} m = <b>${fmt(C_PI, 3)} m</b> per turn, so about ${Math.round(1000 / C_PI)} turns per kilometre.`, 'A worn tyre is up to about 2 % smaller, and one with too little air rolls on a smaller radius: both make the car think it has gone further than it has.'],
      lab: (d) => ({ value: `k · d = ${fmt(C_K, 3)} m`, text: `With your k = ${fmt(d.k, 4)} instead of π the car would think one turn is ${fmt(C_K, 3)} m, ${fmt(Math.abs(C_K - C_PI) * 1000, 1)} mm ${C_K > C_PI ? 'too long' : 'too short'}.` }),
      focus: { center: [AX_F, R_WHEEL, 0.8], radius: 0.75, dir: [0.45, 0.2, 0.87] },
    },
    {
      id: 'wss', kind: 'Sensor', title: 'Wheel-speed sensor', anchor: [AX_F, R_WHEEL + 0.23, TRACK - 0.135], normal: null, reveal: shownInside('wss'), needs: ['xray'],
      what: `A toothed ring turns with the wheel. A magnetic sensor next to it gives one pulse for every tooth: ${TEETH} pulses per turn.`,
      how: [`The computer counts the pulses: <var>N</var> = pulses / ${TEETH} turns, and the distance is <var>s</var> = <var>N</var> · π · <var>d</var>. This is <b>wheel odometry</b>.`, 'Press <b>Drive</b> to watch the count and the distance run.'],
      lab: (d) => ({ value: `${fmt(Math.abs(d.odo), 2)} m per km`, text: `If the car used your k = ${fmt(d.k, 4)} instead of π it would think it is ${fmt(Math.abs(d.odo), 2)} m ${d.odo > 0 ? 'further on' : 'further back'} than it really is after every kilometre: a systematic error that grows with the distance.` }),
      focus: { center: [AX_F, R_WHEEL + 0.05, 0.66], radius: 0.46, dir: [0.62, 0.46, 0.64] }, tourTime: 9,
    },
    {
      id: 'imu', kind: 'Sensor', title: 'Motion sensor (IMU)', anchor: [0.15, 0.43, 0], normal: null, reveal: shownInside('imu'), needs: ['xray'],
      what: 'Accelerometers and gyroscopes that feel every acceleration and every turn of the car.',
      how: ['Between the other measurements, and in tunnels, the car works out where it is from the accelerations alone (dead reckoning). The error grows quickly, so it is only trusted for a few seconds.'],
      lab: () => ({ label: 'Link to ML lab 3', text: 'The same kind of accelerometer as in a smartwatch: a tiny mass on silicon springs.' }),
      focus: { dir: [0.5, 0.65, 0.58], zoom: 2.2 },
    },
    {
      id: 'computer', kind: 'Computer', title: 'Driving computer', anchor: [-1.72, 0.82, 0.1], normal: null, reveal: shownInside('computer'), needs: ['xray'],
      what: 'Receives everything the sensors measure (the glowing cables) and works out where the car is and what it should do.',
      how: ['It <b>calibrates</b> the wheels with least squares: it compares turn counts <var>N</var> with distances it knows from the map and finds <var>C</var> = Σ<var>N</var>·<var>s</var> / Σ<var>N</var>², the same formula as your <var>k</var> = Σ<var>d</var>·<var>C</var> / Σ<var>d</var>².', 'Then it <b>weights</b> the sensors: the smaller a sensor’s uncertainty σ, the more it counts (weight 1/σ²).'],
      lab: (d) => ({ value: `k = ${fmt(d.k, 4)} ± ${fmt(d.sk, 3)}`, text: 'Your result with its uncertainty: exactly the kind of number the computer needs, because the ± decides how much to trust it.' }),
      focus: { dir: [-0.62, 0.55, 0.56], zoom: 2.4 },
    },
    {
      id: 'battery', kind: 'Energy', title: 'Battery pack', anchor: [-0.3, 0.36, 0.45], normal: null, reveal: shownInside('battery'), needs: ['xray'],
      what: 'About 4000 lithium-ion cells under the floor, together about 75 kWh.',
      how: ['75 kWh = 270 MJ: enough for about 500 km. The sensors and the computer use roughly 1–2 kW of that all the time.'],
      lab: () => ({ label: 'Physics link', text: '270 MJ could lift the whole car (about 2 tonnes) almost 14 km straight up: <var>E</var> = <var>m</var> · <var>g</var> · <var>h</var>.' }),
      focus: { dir: [0.5, 0.75, 0.43], zoom: 1.2 },
    },
    {
      id: 'motor', kind: 'Drive', title: 'Electric motor', anchor: [AX_R + 0.18, 0.5, 0.05], normal: null, reveal: shownInside('motor'), needs: ['xray'],
      what: 'Drives the rear wheels. It also has its own sensor that measures the angle of the rotor.',
      how: ['That angle sensor counts turns too, through the gearbox: a second, independent way to measure the distance.'],
      lab: () => ({ label: 'Residual link', text: 'Two independent counts that disagree reveal a problem, like a spinning wheel on ice: the residuals show a pattern, as in part 7 of the lab.' }),
      focus: { dir: [-0.55, 0.6, 0.58], zoom: 2.2 },
    },
    {
      id: 'lights', kind: 'Signals', title: 'Light bars', anchor: [0, 0, 0], normal: [1, 0.1, -0.2], ghostWhen: xray,
      what: 'Full-width LED lights front and back.',
      how: ['A car without a driver must also show people what it is about to do: that it has seen them, and when it will start.'],
      lab: () => ({ label: 'Physics link', text: 'LEDs turn about half of the electric energy into light. An old light bulb managed about 5 %.' }),
      focus: { dir: [0.92, 0.25, -0.3], zoom: 0.55 },
    },
    {
      id: 'body', kind: 'Body', title: 'Body', anchor: [-0.75, 0.62, 0.932], normal: [0, 0, 1], isolate: false, ghostWhen: xray,
      what: 'A smooth, closed shape, because air resistance grows with the square of the speed.',
      how: ['At motorway speed more than half of the energy goes to pushing air away. Every bump and gap costs range.'],
      lab: () => ({ label: 'Try it', text: 'Press <b>X-ray</b> to look inside, and <b>Sensors</b> to see what the car sees.' }),
      focus: { dir: [0.3, 0.3, 0.9] },
    },
  ];
  const setAnchor = (id, a, n) => { const p = parts.find((x) => x.id === id); p.anchor = a; if (n) p.normal = n; };

  const def = {
    data: D, id: 'car', kicker: o.kicker || 'Explore the machine', title: 'Inside a self-driving car',
    hint: 'Drag to turn it · tap any part or glowing point', aspect: 1.72, aspectNarrow: 0.95,
    fov: 30, exposure: 1.0, keyLight: 1.75, keyDir: [-0.4, 1.2, 0.7], hemi: 0.3,
    floor: { y: 0, size: 14, shadow: 0.55, tint: 0x33445f },
    home: { center: [0.02, 0.8, 0], radius: 2.4, box: [[-2.2, 0, -0.95], [2.25, 1.85, 0.95]], dir: [0.76, 0.3, 0.58], narrowScale: 1.12 },
    ghost: { color: 0x6fcfff, intensity: 0.3, lines: 36 },
    parts,
    modes: [
      { id: 'xray', label: 'X-ray', icon: 'xray', set: (on, ctx) => { ctx.tween({ from: state.xray, to: on ? 1 : 0, dur: 0.6, update: (v) => { state.xray = v; } }); } },
      { id: 'fields', label: 'Sensors', icon: 'sense', view: sensorsView, set: (on, ctx) => { ctx.tween({ from: state.fields, to: on ? 1 : 0, dur: 0.8, update: (v) => { state.fields = v; } }); } },
    ],
    actions: [{ id: 'drive', label: 'Drive', icon: 'drive', run: (ctx, btn) => {
      state.driveOn = !state.driveOn;
      btn.setAttribute('aria-pressed', String(state.driveOn));
      for (const sp of btn.querySelectorAll('span')) sp.textContent = state.driveOn ? 'Stop' : 'Drive';
      if (state.driveOn) state.s = 0; else ctx.live('');
      ctx.wake(1200);
    } }],
    build(ctx) { buildCar(ctx, D, state, X, setAnchor); },
    ready(ctx) { X.ready(ctx); },
  };
  return def;
}

// ---------------------------------------------------------------- building the car
function buildCar(ctx, D, state, X, setAnchor) {
  const { root } = ctx;
  const paint = mat.paint(0xf2f4f7, { rough: 0.3, coat: 0.03, pearl: 0.2 });
  const trim = mat.plastic(0x0c0e12, 0.55);
  const gloss = mat.blackGlass({ env: 1.25 });
  // ------------------------------------------------ body and glass
  const bodyG = ctx.part('body');
  const body = new THREE.Mesh(bodyGeometry(), paint);
  bodyG.add(body);
  for (const cx of [AX_F, AX_R]) bodyG.add(new THREE.Mesh(archLiner(cx, 0.398, 0.8), new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.92, side: THREE.DoubleSide })));
  const glass = new THREE.Mesh(glassGeometry(), gloss);
  bodyG.add(glass);
  body.updateMatrixWorld(true); glass.updateMatrixWorld(true);
  const S = surfaceTools([body]);
  const SG = surfaceTools([body, glass]);

  // lower cladding: a dark band along the sills and round the bumpers, and trims round the arches
  for (const side of [1, -1]) {
    bodyG.add(new THREE.Mesh(S.strip(S.range(-0.93, 0.93, 26), S.range(0.25, 0.37, 6), (u, v) => V(u, v, side * 3), V(0, 0, -side)), trim));
    for (const cx of [AX_F, AX_R]) {
      const a0 = Math.asin((SILL - ARCH_Y) / ARCH_R);
      bodyG.add(new THREE.Mesh(S.strip(S.range(a0 + 0.02, Math.PI - a0 - 0.02, 40), [ARCH_R + 0.004, ARCH_R + 0.05], (a, r) => V(cx + r * Math.cos(a), ARCH_Y + r * Math.sin(a), side * 3), V(0, 0, -side)), trim));
    }
  }
  bodyG.add(new THREE.Mesh(S.strip(S.range(-0.86, 0.86, 30), S.range(0.27, 0.39, 5), (u, v) => V(4, v, u), V(-1, 0, 0)), trim));
  bodyG.add(new THREE.Mesh(S.strip(S.range(-0.86, 0.86, 30), S.range(0.27, 0.36, 5), (u, v) => V(-4, v, u), V(1, 0, 0)), trim));
  // panel gaps and flush door handles
  const gapM = mat.plastic(0x2a2f37, 0.6);
  for (const side of [1, -1]) {
    for (const [x, y0, y1] of [[0.92, 0.42, 0.97], [-0.3, 0.3, 1.0], [-1.22, 0.76, 1.06]]) {
      bodyG.add(new THREE.Mesh(S.strip(S.range(y0, y1, 12), [x - 0.003, x + 0.003], (v, u) => V(u, v, side * 3), V(0, 0, -side), 0.002), gapM));
    }
    for (const x of [0.32, -0.82]) bodyG.add(new THREE.Mesh(S.strip(S.range(x - 0.1, x + 0.1, 8), S.range(0.88, 0.905, 3), (u, v) => V(u, v, side * 3), V(0, 0, -side), 0.0025), trim));
  }

  // ------------------------------------------------ light bars
  const lightsG = ctx.part('lights');
  const bar = (xFrom, y, dir, color, inten) => {
    const pts = [];
    for (const z of S.range(-0.78, 0.78, 33)) { const h = S.hit(V(xFrom, y, z), dir); if (h) pts.push(h.p.addScaledVector(h.n, 0.005)); }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.011, 8, false), mat.glow(color, inten));
    m.userData.noShadow = true;
    lightsG.add(m);
    return pts;
  };
  lightsG.add(new THREE.Mesh(S.strip(S.range(-0.8, 0.8, 34), S.range(0.665, 0.75, 4), (u, v) => V(4, v, u), V(-1, 0, 0), 0.003), gloss));
  lightsG.add(new THREE.Mesh(S.strip(S.range(-0.8, 0.8, 34), S.range(0.83, 0.93, 4), (u, v) => V(-4, v, u), V(1, 0, 0), 0.003), gloss));
  const fl = bar(4, 0.708, V(-1, 0, 0), 0xe8f6ff, 2.6);
  bar(-4, 0.88, V(1, 0, 0), 0xff2a3a, 2.2);
  setAnchor('lights', fl[10].toArray());

  // ------------------------------------------------ sensor crown, lidar and cameras on the roof
  const roofH = SG.hit(V(LIDAR_X, 4, 0), V(0, -1, 0)).p.y;
  const camsG = ctx.part('cams');
  const crown = new THREE.Group();
  crown.position.set(LIDAR_X, roofH, 0);
  const pod = new THREE.Mesh(roundedPod(0.7, 1.06, 0.075, 0.2), gloss);
  pod.position.y = 0.025;
  crown.add(pod);
  camsG.add(crown);
  const lidarG = ctx.part('lidar');
  lidarG.position.copy(crown.position);
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.135, 0.15, 64), gloss);
  dome.position.y = 0.14;
  const domeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.125, 0.025, 64), mat.metal(0x2c3138, 0.3));
  domeCap.position.y = 0.227;
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.131, 0.006, 8, 64), mat.glow(0x69d2ff, 1.8));
  baseRing.rotation.x = Math.PI / 2; baseRing.position.y = 0.075;
  const scanner = new THREE.Group();
  scanner.position.y = 0.14;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.03), mat.glow(0x9fe6ff, 2.2));
  stripe.position.x = 0.128;
  stripe.userData.noShadow = true;
  scanner.add(stripe);
  lidarG.add(dome, domeCap, baseRing, scanner);
  X.scanner = scanner;
  const lens = (pos, dir, s = 1) => {
    const g = new THREE.Group();
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.03, 32), mat.metal(0x1c2026, 0.3));
    housing.rotation.x = Math.PI / 2;
    const glassL = new THREE.Mesh(new THREE.CircleGeometry(0.02, 32), mat.blackGlass({ env: 1.5 }));
    glassL.position.z = 0.0155;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0022, 6, 32), mat.glow(0x4f8cff, 1.2));
    ring.position.z = 0.0158;
    g.add(housing, glassL, ring);
    g.scale.setScalar(s);
    g.position.copy(pos);
    g.lookAt(pos.clone().add(dir));
    return g;
  };
  const cy = 0.035;
  crown.add(lens(V(0.352, cy, 0.17), V(1, 0, 0)), lens(V(0.352, cy, -0.17), V(1, 0, 0)), lens(V(-0.05, cy, 0.533), V(0, 0, 1)), lens(V(-0.05, cy, -0.533), V(0, 0, -1)), lens(V(-0.352, cy, 0), V(-1, 0, 0)));
  setAnchor('cams', [LIDAR_X + 0.37, roofH + 0.035, -0.17], [1, 0.25, -0.2]);
  for (const side of [1, -1]) {
    const h = S.hit(V(0.8, 0.95, side * 3), V(0, 0, -side));
    const podS = new THREE.Mesh(roundedPod(0.17, 0.07, 0.075, 0.03), gloss);
    podS.position.copy(h.p).add(V(0, 0.02, side * 0.04));
    camsG.add(podS, lens(podS.position.clone().add(V(0.085, 0, 0)), V(1, 0, 0), 0.8));
  }

  // ------------------------------------------------ radar, parking sensors and the satellite antenna
  {
    const h = S.hit(V(4, 0.45, 0), V(-1, 0, 0));
    const r = new THREE.Mesh(roundedPod(0.03, 0.26, 0.12, 0.02), mat.plastic(0x1a1e25, 0.42));
    r.position.copy(h.p).addScaledVector(h.n, 0.006);
    r.quaternion.setFromUnitVectors(V(1, 0, 0), h.n);
    ctx.part('radar').add(r);
    setAnchor('radar', h.p.clone().addScaledVector(h.n, 0.03).add(V(0, 0, 0.09)).toArray(), h.n.toArray());
  }
  const ultraG = ctx.part('ultra');
  const dot = new THREE.CylinderGeometry(0.021, 0.021, 0.008, 24);
  dot.rotateZ(Math.PI / 2);
  for (const [xs, y] of [[4, 0.53], [-4, 0.55]]) for (const z of [-0.62, -0.24, 0.24, 0.62]) {
    const h = S.hit(V(xs, y, z), V(-Math.sign(xs), 0, 0));
    if (!h) continue;
    const u = new THREE.Mesh(dot, mat.paint(0xd9dde3, { rough: 0.4 }));
    u.position.copy(h.p).addScaledVector(h.n, 0.002);
    u.quaternion.setFromUnitVectors(V(1, 0, 0), h.n);
    ultraG.add(u);
    if (xs > 0 && z === -0.62) setAnchor('ultra', h.p.clone().addScaledVector(h.n, 0.03).toArray(), h.n.toArray());
  }
  {
    const h = SG.hit(V(-1.4, 4, 0), V(0, -1, 0));
    const fin = new THREE.Shape();
    fin.moveTo(0.11, 0); fin.bezierCurveTo(0.05, 0.02, -0.02, 0.06, -0.06, 0.085); fin.bezierCurveTo(-0.085, 0.09, -0.1, 0.05, -0.11, 0); fin.lineTo(0.11, 0);
    const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 4, curveSegments: 20 });
    fg.translate(0, 0, -0.02);
    const f = new THREE.Mesh(fg, gloss);
    f.position.copy(h.p).add(V(0, -0.006, 0));
    ctx.part('gnss').add(f);
    setAnchor('gnss', h.p.clone().add(V(-0.04, 0.1, 0)).toArray(), [0, 1, 0]);
  }

  // ------------------------------------------------ wheels with tone rings and wheel-speed sensors
  const wheelG = ctx.part('wheel'), wssG = ctx.part('wss');
  const tyreGeo = tyreGeometry();
  const rubber = mat.rubber(0x16181c, 0.84);
  const spinners = [], rings = [], leds = [];
  for (const x of [AX_F, AX_R]) for (const side of [1, -1]) {
    const w = new THREE.Group();
    w.position.set(x, R_WHEEL, side * TRACK);
    const spin = new THREE.Group();
    spin.add(new THREE.Mesh(tyreGeo, rubber), aeroWheel(side));
    w.add(spin);
    wheelG.add(w);
    spinners.push(spin);
    const ws = new THREE.Group();
    ws.position.copy(w.position);
    const ringSpin = new THREE.Group();
    ringSpin.add(toneRing(side));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 32), mat.metal(0x4a515b, 0.4));
    hub.rotation.x = Math.PI / 2; hub.position.z = -side * 0.08;
    const sensor = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.08, 20), mat.plastic(0x23272e, 0.5));
    sensor.position.set(0, 0.18, -side * 0.135);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 16, 12), mat.glow(0xffb454, 2.4));
    led.position.set(0, 0.228, -side * 0.135);
    ws.add(ringSpin, hub, sensor, led);
    wssG.add(ws);
    rings.push(ringSpin); leds.push(led);
  }

  // ------------------------------------------------ inside: battery, motor, computer, motion sensor
  {
    const side = mat.metal(0x6b7583, 0.4);
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.11, 1.36), [side, side, new THREE.MeshStandardMaterial({ map: batteryTexture(), roughness: 0.5, metalness: 0.3 }), mat.metal(0x3a4250, 0.4), side, side]);
    b.position.set(-0.03, 0.3, 0);
    ctx.part('battery').add(b);
  }
  {
    const motorG = ctx.part('motor');
    const alu = mat.metal(0xb6bcc5, 0.3);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.34, 48), alu);
    m.rotation.x = Math.PI / 2; m.position.set(AX_R + 0.18, 0.36, 0.05);
    const copper = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.06, 48), mat.metal(0xc87b45, 0.32));
    copper.rotation.x = Math.PI / 2; copper.position.copy(m.position);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.2), alu);
    box.position.set(AX_R, R_WHEEL + 0.02, -0.2);
    motorG.add(m, copper, box);
    for (const side of [1, -1]) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 16), mat.metal(0x6c737d, 0.35));
      sh.rotation.x = Math.PI / 2; sh.position.set(AX_R, R_WHEEL, side * 0.42);
      motorG.add(sh);
    }
  }
  {
    const compG = ctx.part('computer');
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.58), mat.metal(0x8c95a2, 0.32));
    c.position.set(-1.72, 0.72, 0);
    compG.add(c);
    const finG = new THREE.BoxGeometry(0.4, 0.05, 0.008), finM = mat.metal(0x9aa3b0, 0.3);
    for (let i = 0; i < 16; i++) { const f = new THREE.Mesh(finG, finM); f.position.set(-1.72, 0.795, -0.26 + i * 0.0347); compG.add(f); }
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 0.4), mat.glow(0x69d2ff, 2));
    strip.position.set(-1.497, 0.72, 0);
    compG.add(strip);
  }
  {
    const imuG = ctx.part('imu');
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.12), mat.metal(0x3a6fb0, 0.35));
    c.position.set(0.15, 0.39, 0);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.01, 12, 8), mat.glow(0x7cff9b, 2));
    l.position.set(0.15, 0.425, 0.04);
    imuG.add(c, l);
  }

  // ------------------------------------------------ cables from every sensor to the computer (shown in X-ray)
  const comp = V(-1.72, 0.74, 0);
  const routes = [
    [V(LIDAR_X, roofH + 0.06, 0), V(LIDAR_X - 0.25, roofH - 0.02, 0.55), V(-0.6, 1.0, 0.78), V(-0.9, 0.5, 0.7), V(-1.5, 0.55, 0.3), comp],
    [V(LIDAR_X + 0.35, roofH + 0.04, 0.17), V(LIDAR_X, roofH - 0.02, -0.5), V(-0.5, 1.0, -0.78), V(-0.9, 0.5, -0.7), V(-1.5, 0.55, -0.3), comp],
    [V(2.18, 0.45, 0), V(1.7, 0.45, 0.05), V(0.9, 0.42, 0.2), V(-0.5, 0.42, 0.25), V(-1.4, 0.6, 0.12), comp],
    [V(0.15, 0.4, 0), V(-0.6, 0.42, -0.05), V(-1.4, 0.6, -0.05), comp],
    [V(-1.4, roofH - 0.02, 0), V(-1.6, 1.3, 0.1), V(-1.72, 1.0, 0.1), comp],
  ];
  for (const x of [AX_F, AX_R]) for (const side of [1, -1]) routes.push([V(x, R_WHEEL + 0.2, side * 0.665), V(x - 0.25 * Math.sign(x), 0.62, side * 0.55), V(-0.6, 0.45, side * 0.6), V(-1.4, 0.58, side * 0.35), comp]);
  const flowM = flowMaterial();
  const harness = new THREE.Group();
  for (const r of routes) {
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r, false, 'centripetal'), 80, 0.007, 6, false), flowM);
    t.renderOrder = 6;
    harness.add(t);
  }
  harness.visible = false;
  root.add(harness);

  // ------------------------------------------------ what the sensors see (Sensors mode)
  const fields = new THREE.Group();
  const fieldMats = [];
  const pts = lidarPoints();
  fields.add(pts);
  const NB = 16;
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NB * 2 * 3), 3));
  const beams = new THREE.LineSegments(beamGeo, new THREE.LineBasicMaterial({ color: 0x8fe0ff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  beams.frustumCulled = false;
  fields.add(beams);
  fieldMats.push([beams.material, 0.45]);
  const camC = 0x9a7cff;
  fields.add(frustum(V(LIDAR_X + 0.37, roofH + 0.06, 0), V(1, -0.2, 0), V(0, 1, 0), 50, 28, 3.8, camC, fieldMats));
  fields.add(frustum(V(LIDAR_X - 0.05, roofH + 0.06, 0.56), V(0.15, -0.35, 1), V(0, 1, 0), 72, 40, 2.0, camC, fieldMats));
  fields.add(frustum(V(LIDAR_X - 0.05, roofH + 0.06, -0.56), V(0.15, -0.35, -1), V(0, 1, 0), 72, 40, 2.0, camC, fieldMats));
  {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.absarc(0, 0, 7.5, -0.42, 0.42, false); sh.lineTo(0, 0);
    const g = new THREE.ShapeGeometry(sh, 40);
    const uv = g.getAttribute('uv'), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + (Math.hypot(p.getX(i), p.getY(i)) / 7.5) * 0.5, 0.5);
    g.rotateX(-Math.PI / 2);
    const fm = new THREE.MeshBasicMaterial({ color: 0xffa45c, map: softTexture(256, 0, [[0, 0.9], [0.5, 0.35], [1, 0]]), transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const fan = new THREE.Mesh(g, fm);
    fan.position.set(2.22, 0.45, 0);
    fields.add(fan);
    fieldMats.push([fm, 0.22]);
  }
  for (const xs of [2.2, -2.15]) for (const z of [-0.45, 0.45]) {
    const bm = new THREE.MeshBasicMaterial({ color: 0x7cffb0, transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 16, xs > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI, 0, Math.PI / 2), bm);
    b.position.set(xs, 0.0, z);
    fields.add(b);
    fieldMats.push([bm, 0.08]);
  }
  fields.visible = false;
  root.add(fields);

  // ------------------------------------------------ the road (Drive)
  const roadTex = roadTexture();
  roadTex.repeat.set(1, 8);
  const alphaC = canvasTexture(4, 256);
  { const g = alphaC.g; const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#000'); gr.addColorStop(0.22, '#fff'); gr.addColorStop(0.78, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); alphaC.tex.needsUpdate = true; }
  alphaC.tex.colorSpace = THREE.NoColorSpace;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 34), new THREE.MeshStandardMaterial({ map: roadTex, alphaMap: alphaC.tex, transparent: true, opacity: 0, roughness: 0.92, depthWrite: false }));
  road.rotation.x = -Math.PI / 2; road.rotation.z = Math.PI / 2;
  road.position.set(0, 0.002, ROAD_W / 4);
  road.receiveShadow = true; road.renderOrder = -1;
  road.visible = false;
  root.add(road);

  // ------------------------------------------------ animation
  X.ready = (c) => {
    const ex = c.explorer;
    c.tick((dt, t) => {
      // driving: the wheels turn, the road moves, the sensors count
      const want = state.driveOn ? 1 : 0;
      state.drive += (want - state.drive) * (ex.reduce ? 1 : 1 - Math.exp(-dt / 0.6));
      if (Math.abs(state.drive - want) < 0.002) state.drive = want;
      const v = 3.2 * state.drive;                       // m/s on screen (slow motion)
      state.theta -= (v / R_WHEEL) * dt;
      for (const s of spinners) s.rotation.z = state.theta;
      for (const r of rings) r.rotation.z = state.theta;
      const tooth = (((-state.theta / (2 * Math.PI)) * TEETH) % 1 + 1) % 1;
      for (const l of leds) l.visible = state.drive < 0.05 || tooth < 0.5;
      roadTex.offset.y = (((roadTex.offset.y - (v * dt) / (34 / 8)) % 1) + 1) % 1;
      road.material.opacity = state.drive;
      road.visible = state.drive > 0.01;
      if (state.driveOn) {
        state.s += (50 / 3.6) * 20 * dt;                  // the counters run 20 times faster than real time
        const N = state.s / (Math.PI * D_WHEEL), err = (state.s / 1000) * D.odo;
        c.live(`<div class="t">Wheel odometry · 20× speed</div><div class="v">${fmt(state.s / 1000, 2)} km</div><div class="s">${Math.round(N)} turns · ${Math.round(N * TEETH)} pulses</div><div class="s">with your k: ${fmtS(err, 2)} m off</div>`);
      }
      // lidar and the sensing fields
      const spinning = state.fields > 0.01 || state.drive > 0.01;
      if (spinning && !ex.reduce) state.sweep = (state.sweep + dt * 2 * Math.PI * 1.1) % (2 * Math.PI);
      X.scanner.rotation.y = -state.sweep;
      fields.visible = state.fields > 0.01;
      if (fields.visible) {
        pts.material.uniforms.sweep.value = state.sweep;
        pts.material.uniforms.alpha.value = state.fields;
        pts.material.uniforms.px.value = c.renderer.getPixelRatio() * 2.0;
        const pa = beamGeo.attributes.position;
        const o = V(LIDAR_X, roofH + 0.14, 0);
        for (let i = 0; i < NB; i++) {
          const ring = 2.5 + (i % 8) * 0.55, a = state.sweep + (i < 8 ? 0 : 0.06);
          pa.setXYZ(i * 2, o.x, o.y, o.z);
          pa.setXYZ(i * 2 + 1, LIDAR_X + Math.cos(a) * ring, 0.01, Math.sin(a) * ring);
        }
        pa.needsUpdate = true;
        for (const [m, a] of fieldMats) m.opacity = a * state.fields;
      }
      // cables
      harness.visible = state.xray > 0.02;
      flowM.uniforms.time.value = t;
      flowM.uniforms.alpha.value = state.xray;
      return state.driveOn || state.drive > 0.01 || spinning || state.xray > 0.01;
    });
  };
}
