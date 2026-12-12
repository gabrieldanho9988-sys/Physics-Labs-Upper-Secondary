// Shared look of the machine explorers: a dark photo studio, product materials, glow shaders and geometry helpers.
import * as THREE from 'three';
import { mergeVertices, toCreasedNormals, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export { THREE, mergeGeometries };

// ---------------------------------------------------------------- studio
// A dark room with soft boxes, rendered once into an environment map. The long strip lights give
// the stretched highlights that product photos have on paint, glass and metal.
export function studioEnvironment(renderer) {
  const scene = new THREE.Scene();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const wall = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: 0x0a0e15, side: THREE.BackSide }));
  wall.scale.set(40, 22, 40);
  wall.position.y = 6;
  scene.add(wall);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x07090d }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -4.9;
  scene.add(floor);
  const panel = (w, h, intensity, tint, pos, look) => {
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    m.color.set(tint).multiplyScalar(intensity);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(...pos);
    p.lookAt(...look);
    scene.add(p);
  };
  panel(16, 9, 5.2, 0xf4f6ff, [0, 11, 0], [0, 0, 0]);          // big soft box above
  panel(2.2, 13, 9.0, 0xfff4ea, [-12, 3, 7], [0, 1, 0]);        // tall strip, front left (key)
  panel(2.2, 13, 5.0, 0xeaf3ff, [12.5, 3, 5], [0, 1, 0]);       // tall strip, front right
  panel(22, 1.4, 11, 0xdfeaff, [0, 5.5, -13], [0, 2, 0]);       // long rim strip behind
  panel(9, 5, 1.6, 0x9fc8ff, [4, -1, 13], [0, 0, 0]);           // faint cool fill in front
  panel(5, 5, 2.2, 0xd8c8ff, [-11, -1.5, -9], [0, 0, 0]);       // faint violet kicker
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(scene, 0.035).texture;
  pmrem.dispose();
  scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return tex;
}

// Full-stage background: a dark gradient with a soft light pool behind the machine.
export function backdropTexture(o = {}) {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 512;
  const g = c.getContext('2d');
  const lin = g.createLinearGradient(0, 0, 0, 512);
  lin.addColorStop(0, o.top || '#121a28');
  lin.addColorStop(0.55, o.mid || '#0b111b');
  lin.addColorStop(1, o.bottom || '#05070b');
  g.fillStyle = lin; g.fillRect(0, 0, 32, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A soft round texture (white in the middle, transparent at the edge), for light pools, halos and blob shadows.
export function softTexture(size = 256, inner = 0.0, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(size / 2, size / 2, size * inner * 0.5, size / 2, size / 2, size / 2);
  for (const [o, a] of stops || [[0, 1], [0.35, 0.55], [0.7, 0.14], [1, 0]]) r.addColorStop(o, `rgba(255,255,255,${a})`);
  g.fillStyle = r; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A soft rounded-rectangle shadow (w, h in texture proportions), blurred with the canvas filter.
export function blobTexture(w = 1, h = 1, r = 0.3, blur = 0.12) {
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const k = Math.max(w, h), W = (S * 0.62 * w) / k, H = (S * 0.62 * h) / k;
  g.filter = `blur(${(S * blur).toFixed(1)}px)`;
  g.fillStyle = '#fff';
  const R = Math.min(W, H) * r;
  g.beginPath();
  g.roundRect((S - W) / 2, (S - H) / 2, W, H, R);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- materials
export const mat = {
  paint: (color, o = {}) => new THREE.MeshPhysicalMaterial({
    color, roughness: o.rough ?? 0.32, metalness: o.metal ?? 0.0, clearcoat: 1, clearcoatRoughness: o.coat ?? 0.04,
    envMapIntensity: o.env ?? 1, iridescence: o.pearl ?? 0, iridescenceIOR: 1.4, iridescenceThicknessRange: [180, 420],
  }),
  metal: (color, rough = 0.28, o = {}) => new THREE.MeshPhysicalMaterial({
    color, roughness: rough, metalness: 1, envMapIntensity: o.env ?? 1, clearcoat: o.coat ?? 0, clearcoatRoughness: 0.1,
    anisotropy: o.aniso ?? 0,
  }),
  plastic: (color, rough = 0.5, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, envMapIntensity: o.env ?? 1 }),
  rubber: (color, rough = 0.78) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x667080) }),
  // glossy black glass: reflections only show where the studio lights are mirrored
  blackGlass: (o = {}) => new THREE.MeshPhysicalMaterial({
    color: o.color ?? 0x05070a, roughness: o.rough ?? 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: o.env ?? 1.2,
  }),
  // clear glass that only adds its reflections on top of what is behind it
  clearGlass: (o = {}) => new THREE.MeshPhysicalMaterial({
    color: 0x000000, roughness: o.rough ?? 0.02, metalness: 0, envMapIntensity: o.env ?? 2.2, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, specularIntensity: 1,
  }),
  // a screen behind glass: black and glossy, with the picture as emitted light
  screen: (tex, o = {}) => new THREE.MeshPhysicalMaterial({
    color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: o.bright ?? 1.0,
    roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: o.env ?? 0.9,
  }),
  glow: (color, intensity = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), toneMapped: false }),
  basic: (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o }),
};

// ---------------------------------------------------------------- glow shaders
// Rim light that is strongest where the surface turns away from the viewer (Fresnel). Used for the
// selection glow and for the X-ray look. Additive, so it never darkens anything.
const FRESNEL_VS = `
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec4 mv = viewMatrix * wp;
  vW = wp.xyz;
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FRESNEL_FS = `
uniform vec3 color; uniform float power; uniform float base; uniform float intensity; uniform float time; uniform float lines;
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main() {
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), power);
  float s = lines > 0.0 ? 0.78 + 0.22 * sin(vW.y * lines - time * 2.6) : 1.0;
  gl_FragColor = vec4(color * (base + f) * intensity * s, 1.0);
  #include <colorspace_fragment>
}`;

export function fresnelMaterial(color = 0x7fd8ff, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(color) }, power: { value: o.power ?? 2.4 }, base: { value: o.base ?? 0.05 },
      intensity: { value: o.intensity ?? 1 }, time: { value: 0 }, lines: { value: o.lines ?? 0 },
    },
    vertexShader: FRESNEL_VS, fragmentShader: FRESNEL_FS,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: o.side ?? THREE.FrontSide,
    polygonOffset: !!o.overlay, polygonOffsetFactor: o.overlay ? -2 : 0, polygonOffsetUnits: o.overlay ? -2 : 0,
    toneMapped: false,
  });
}

// ---------------------------------------------------------------- geometry
export function roundedRectShape(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

// Smooth shading for any geometry: weld the vertices, then average the normals (keeping creases sharper than `crease`).
export function smooth(geo, crease) {
  geo.deleteAttribute('normal');
  const uv = geo.getAttribute('uv');
  if (uv) geo.deleteAttribute('uv');
  let g = mergeVertices(geo, 1e-4);
  g.computeVertexNormals();
  if (crease) g = toCreasedNormals(g, crease);
  return g;
}

// Planar UVs from x and y (for screens and labels on the front of a flat part).
export function planarUV(geo, axes = 'xy') {
  geo.computeBoundingBox();
  const b = geo.boundingBox, p = geo.getAttribute('position');
  const [a, c] = [axes[0], axes[1]];
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const v = { x: p.getX(i), y: p.getY(i), z: p.getZ(i) };
    uv[i * 2] = (v[a] - b.min[a]) / (b.max[a] - b.min[a]);
    uv[i * 2 + 1] = (v[c] - b.min[c]) / (b.max[c] - b.min[c]);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// A rounded slab: rounded rectangle w x h (in x, y), thickness t along z (centred), edges rounded with radius e.
export function slab(w, h, r, t, e = 0.5, o = {}) {
  e = Math.min(e, t / 2 - 1e-3, r - 1e-3);
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w, h, r), {
    depth: Math.max(1e-3, t - 2 * e), bevelEnabled: e > 0, bevelThickness: e, bevelSize: e, bevelOffset: -e,
    bevelSegments: o.bevelSeg ?? 6, curveSegments: o.curveSeg ?? 18,
  });
  geo.translate(0, 0, -(t - 2 * e) / 2);
  const g = smooth(geo, o.crease);
  if (o.uv) planarUV(g);
  return g;
}

// A strap with a rounded-rectangle cross-section (width w, thickness t) swept along a curve.
export function strap(curve, w, t, steps = 140, r) {
  const sh = roundedRectShape(t, w, r ?? t * 0.48);
  const geo = new THREE.ExtrudeGeometry(sh, { steps, bevelEnabled: false, extrudePath: curve, curveSegments: 6 });
  return smooth(geo);
}

// A cylinder whose side is knurled (for a crown or a knob): n ridges of relative depth d.
export function knurled(r, h, n = 48, d = 0.035, seg = 192) {
  const geo = new THREE.CylinderGeometry(r, r, h, seg, 4, false);
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const rr = Math.hypot(x, z);
    if (rr < r * 0.999 || Math.abs(y) > h / 2 - h * 0.12) continue;
    const a = Math.atan2(z, x), k = 1 - d * (0.5 + 0.5 * Math.cos(n * a));
    p.setXYZ(i, x * k, y, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

// A tube through points (a cable), with rounded ends.
export function cable(points, radius, o = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), false, 'centripetal', 0.5);
  const geo = new THREE.TubeGeometry(curve, o.seg ?? 96, radius, o.radial ?? 14, false);
  return { geo, curve };
}

// Rotate/translate helper for geometry built along y that should point along a direction.
export function orient(obj, from, to) {
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(...from).normalize(), new THREE.Vector3(...to).normalize());
  return obj;
}

// Canvas helper: a crisp canvas texture of size w x h that can be redrawn.
export function canvasTexture(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { c, g, tex };
}

export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
