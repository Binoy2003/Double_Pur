import * as THREE from 'three';
import { petalMesh, rand, small } from './petals.js';

// Every flower faces +z and is about 1 unit in radius.
const TAU = Math.PI * 2, GOLDEN = 2.39996;
const M = new THREE.Matrix4(), C = new THREE.Color(), O = new THREE.Object3D();
const mix = THREE.MathUtils.lerp;

const ring = (n, o) => Array.from({ length: n }, (_, i) => ({ ang: ((i + (o.off ?? 0)) / n) * TAU, bud: [84, 112], ...o }));
// petals spiral out from the heart, as they do in a real rose
const spiral = (n, f) => Array.from({ length: n }, (_, i) => ({ ang: i * GOLDEN, ...f(i / (n - 1)) }));

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, envMapIntensity: 0.3, ...o });
const stemMat = std({ color: '#47742c' }), sepalSpec = { w: 0.2, a: 0.4, b: 0.9, cup: 0.5, stops: ['#3f6d27', '#6fa046', '#8fbd5c'], midrib: '#a9cf7a88' };
const leafSpec = { w: 0.27, a: 0.6, b: 0.85, cup: 0.45, ruffle: 0.03, stops: ['#28501a', '#386b25', '#5f9340'], midrib: '#b6d98a99', rough: 0.5 };
const bladeSpec = { w: 0.13, a: 0.45, b: 0.8, cup: 0.9, stops: ['#3f6d35', '#35642f', '#628f4b'], midrib: '#b6d98a66', rough: 0.45 };

const shade = (m) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
const ball = new THREE.SphereGeometry(1, 10, 8);

function dots(n, geo, mat, fn) {
  const m = shade(new THREE.InstancedMesh(geo, mat, n));
  for (let i = 0; i < n; i++) { O.rotation.set(0, 0, 0); fn(i, O, C); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, C); }
  return m;
}

function sunflowerHeart() {
  const g = new THREE.Group(), n = small ? 300 : 560, R = 0.43;
  const core = shade(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), std({ color: '#2c1407' })));
  core.scale.set(R, R, 0.1);
  const from = new THREE.Color('#4b3a14'), mid = new THREE.Color('#3a1a08'), to = new THREE.Color('#c97a1c');
  g.add(core, dots(n, new THREE.ConeGeometry(1, 2.4, 6).rotateX(Math.PI / 2), std({ roughness: 0.85 }), (i, o, c) => {
    const t = Math.sqrt((i + 0.5) / n), a = i * GOLDEN, s = mix(0.009, 0.0165, t);
    const lift = 0.1 * Math.sqrt(Math.max(0, 1 - t * t * 0.95)) - 0.045 * Math.exp(-t * t * 14) + (t > 0.72 ? 0.02 : 0);
    o.position.set(Math.cos(a) * t * R, Math.sin(a) * t * R, lift + s);
    o.rotation.set(-Math.sin(a) * t * 0.7, Math.cos(a) * t * 0.7, 0);
    o.scale.set(s, s, s * (t > 0.72 ? 1.7 : 1.1));
    t < 0.5 ? c.copy(from).lerp(mid, t * 2) : c.copy(mid).lerp(to, (t - 0.5) * 2);
    c.multiplyScalar(0.8 + rand(i) * 0.45);
  }));
  return g;
}

function pollen(n, R, h, from, to, size) {
  const a = new THREE.Color(from), b = new THREE.Color(to);
  return dots(n, ball, std(), (i, o, c) => {
    const t = Math.sqrt((i + 0.5) / n), an = i * GOLDEN, s = size * (0.75 + rand(i) * 0.5);
    o.position.set(Math.cos(an) * t * R, Math.sin(an) * t * R, h * Math.sqrt(1 - t * t * 0.8));
    o.scale.set(s, s, s * 1.5);
    c.copy(a).lerp(b, t);
  });
}

function lilyHeart() {
  const g = new THREE.Group(), thread = std({ color: '#dfe9b4' }), rust = std({ color: '#8f3d12', roughness: 0.95 });
  const add = (a, spread, len, tip, s) => {
    const dir = (k, z) => new THREE.Vector3(Math.cos(a) * k, Math.sin(a) * k, z);
    const curve = new THREE.QuadraticBezierCurve3(dir(0.02, 0.02), dir(spread * 0.3, len * 0.75), dir(spread, len));
    g.add(shade(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.011, 7), thread)));
    const e = shade(new THREE.Mesh(ball, tip));
    e.position.copy(curve.getPoint(1));
    e.scale.set(...s);
    e.rotation.z = a;
    g.add(e);
  };
  for (let i = 0; i < 6; i++) add((i / 6) * TAU + 0.3, 0.27, 0.66 + rand(i) * 0.06, rust, [0.024, 0.07, 0.024]);
  add(1, 0.06, 0.82, std({ color: '#a8c46a' }), [0.035, 0.035, 0.025]);
  return g;
}

const rosy = (n, stops, extra) => ({
  petals: ['', { w: 0.52, a: 0.5, b: 0.28, cup: 0.42, ruffle: 0.05, stops, ...extra }, spiral(n, (t) => ({
    r: 0.02 + 0.1 * t, z: -0.05 * t, len: mix(0.44, 0.92, t ** 0.8), wide: mix(0.8, 1, t), twist: 0.22, order: 1 - t,
    open: [mix(97, 14, t ** 1.15), mix(128, -22, t)], bud: [mix(97, 80, t), mix(128, 116, t)],
  }))],
});

const SPECIES = {
  sunflower: {
    petals: ['', { w: 0.17, a: 0.5, b: 0.62, cup: 0.55, ruffle: 0.03, stops: ['#a84e00', '#f0a400', '#ffd000', '#ffe02e'] }, [
      ...ring(21, { r: 0.36, z: -0.05, len: 0.64, open: [6, -20], order: 0 }),
      ...ring(21, { r: 0.35, z: -0.01, len: 0.58, open: [20, 2], off: 0.5, order: 0.5 }),
      ...ring(17, { r: 0.35, z: 0.02, len: 0.46, open: [36, 22], off: 0.25, order: 1 }),
    ]],
    sepals: ring(18, { r: 0.3, z: -0.1, len: 0.42, open: [-8, -40], bud: [50, 80] }),
    heart: sunflowerHeart, leaves: [leafSpec, [[0.3, -1, 0.95], [0.52, 1, 1.1], [0.76, -1, 1]]], stem: 0.05,
  },
  lily: {
    petals: ['', { w: 0.24, a: 0.62, b: 0.72, cup: 0.4, ruffle: 0.07, stops: ['#e6efb8', '#ffc9da', '#fff3f4', '#ffffff'], stripe: '#e5548a', freckles: '#b3235f' }, [
      ...ring(3, { len: 1.12, wide: 0.78, z: -0.03, open: [66, -58], bud: [86, 96], order: 0.1 }),
      ...ring(3, { len: 1.12, wide: 1.12, open: [68, -48], bud: [86, 96], off: 0.5, order: 0.5 }),
    ]],
    heart: lilyHeart, leaves: [bladeSpec, [[0.24, 1, 0.8], [0.38, -1, 0.95], [0.54, 1, 1], [0.7, -1, 1.05], [0.86, 1, 0.9]]], stem: 0.032,
  },
  tulip: {
    petals: ['', { w: 0.42, a: 0.5, b: 0.42, cup: 0.62, ruffle: 0.02, base: 0.25, stops: ['#f2c94c', '#ee6a5c', '#dd3f66', '#f58f95'], edge: '#ffc4b8', rough: 0.42 }, [
      ...ring(3, { r: 0.05, len: 1.2, twist: 0.14, open: [36, 104], bud: [64, 118], order: 0 }),
      ...ring(3, { r: 0.03, z: 0.02, len: 1.16, twist: 0.14, open: [46, 104], bud: [70, 118], off: 0.5, order: 0.5 }),
    ]],
    heart: () => pollen(12, 0.1, 0.3, '#3a2140', '#6d5a1c', 0.03), leaves: [{ ...bladeSpec, w: 0.17 }, [[0.97, -1, 1.75], [0.95, 1, 1.5]]], stem: 0.04,
  },
  cosmos: {
    petals: ['', { w: 0.33, a: 0.72, b: 0.26, cup: 0.22, ruffle: 0.05, notch: 0.07, stops: ['#a51f63', '#e887b4', '#f6bfd6', '#fbdce8'] }, ring(8, { r: 0.1, len: 0.88, twist: 0.16, open: [16, -12] })],
    heart: () => pollen(90, 0.16, 0.09, '#f4b41c', '#c46f07', 0.021), leaves: [bladeSpec, [[0.4, 1, 0.8], [0.66, -1, 0.9]]], stem: 0.028,
  },
  sakura: {
    petals: ['', { w: 0.44, a: 0.66, b: 0.3, cup: 0.36, ruffle: 0.03, notch: 0.13, stops: ['#e77fa5', '#fbd6e2', '#fff4f6', '#ffffff'] }, ring(5, { r: 0.06, len: 0.92, twist: 0.12, open: [26, -8] })],
    heart: () => pollen(34, 0.17, 0.14, '#f7cf62', '#d8527f', 0.022),
  },
  peony: { ...rosy(small ? 34 : 46, ['#e58aa8', '#f6bccb', '#fde4e6', '#fffaf5'], { ruffle: 0.1, notch: 0.05 }), leaves: [leafSpec, [[0.42, -1, 0.8], [0.6, 1, 0.9]]], stem: 0.04 },
  rose: { ...rosy(small ? 28 : 36, ['#3d0210', '#7d061c', '#ad0c28', '#c9203c'], {}), leaves: [leafSpec, [[0.42, 1, 0.75], [0.62, -1, 0.85]]], stem: 0.038 },
  waterlily: {
    petals: ['', { w: 0.23, a: 0.52, b: 0.72, cup: 0.6, stops: ['#fff3d6', '#fbdcea', '#e39fd8', '#b777cf'], rough: 0.45 }, [
      ...ring(11, { r: 0.1, z: -0.04, len: 0.92, open: [4, 22], order: 0 }),
      ...ring(11, { r: 0.09, len: 0.86, open: [22, 42], off: 0.5, order: 0.3 }),
      ...ring(9, { r: 0.07, z: 0.02, len: 0.76, open: [42, 62], order: 0.6 }),
      ...ring(7, { r: 0.05, z: 0.03, len: 0.62, open: [60, 80], off: 0.5, order: 1 }),
    ]],
    heart: () => petalMesh('stamen', { w: 0.1, a: 0.4, b: 0.5, cup: 0.4, stops: ['#d98a10', '#f7b92a', '#ffe27a'] }, [...ring(18, { r: 0.07, len: 0.3, open: [58, 95], bud: [80, 110] }), ...ring(12, { r: 0.03, len: 0.27, open: [75, 110], bud: [85, 110] })]),
    pad: true,
  },
  // frames the portrait; the tints travel slowly around the ring
  crown: {
    petals: ['', { w: 0.21, a: 0.6, b: 0.46, cup: 0.42, ruffle: 0.04, stops: ['#f2c2c8', '#fbe6e2', '#ffffff', '#ffffff'], edge: '#ffffff' }, [
      ...ring(17, { r: 0.42, z: -0.3, len: 0.58, twist: 0.14, open: [4, -16], order: 0 }),
      ...ring(17, { r: 0.42, z: -0.19, len: 0.49, twist: 0.14, open: [12, -8], off: 0.5, order: 0.45 }),
      ...ring(17, { r: 0.42, z: -0.1, len: 0.38, twist: 0.12, open: [15, 6], off: 0.2, order: 0.9 }),
    ]],
  },
};

const GRADE = ['#f7b7c4', '#ffcfae', '#ffe9b8', '#f9d3dc', '#d9c4f2', '#bcd0f5', '#e8bfe6'].map((c) => new THREE.Color(c));
const grade = (x, out) => { x = (((x % 1) + 1) % 1) * GRADE.length; const i = Math.floor(x); return out.copy(GRADE[i]).lerp(GRADE[(i + 1) % GRADE.length], x - i); };

let padMat;
function padMaterial() {
  const c = document.createElement('canvas'), g = c.getContext('2d'), R = 256;
  c.width = c.height = R * 2;
  const rg = g.createRadialGradient(R, R, 8, R, R, R);
  rg.addColorStop(0, '#7f9f4e'); rg.addColorStop(0.35, '#4b7d3f'); rg.addColorStop(0.86, '#2f6238'); rg.addColorStop(1, '#6b5a3c');
  g.fillStyle = rg; g.fillRect(0, 0, R * 2, R * 2);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU + rand(i) * 0.1, x = R + Math.cos(a) * R * 0.62, y = R + Math.sin(a) * R * 0.62;
    g.strokeStyle = 'rgba(190,214,140,.5)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(R, R); g.lineTo(x, y); g.stroke();
    g.lineWidth = 1.6;
    for (const s of [-0.13, 0.13]) { g.beginPath(); g.moveTo(x, y); g.lineTo(R + Math.cos(a + s) * R * 0.96, R + Math.sin(a + s) * R * 0.96); g.stroke(); }
  }
  for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? 'rgba(20,50,25,.1)' : 'rgba(210,230,160,.09)'; g.beginPath(); g.arc(rand(i) * R * 2, rand(i + 700) * R * 2, 3 + rand(i + 3) * 12, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.repeat.setScalar(1 / 2.4); t.offset.setScalar(0.5);
  return new THREE.MeshPhysicalMaterial({ map: t, bumpMap: t, bumpScale: 1.2, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.4 });
}
function lilyPad() {
  const s = new THREE.Shape();
  s.moveTo(0, 0).absarc(0, 0, 1.17, 0.25, TAU - 0.1).lineTo(0, 0);
  const m = shade(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 60 }), (padMat ??= padMaterial())));
  m.position.z = -0.17;
  m.rotation.z = -1.1;
  return m;
}

export function makeFlower(name, hasStem) {
  const s = SPECIES[name], root = new THREE.Group(), head = new THREE.Group(), live = [];
  root.add(head);
  const main = petalMesh(name, s.petals[1], s.petals[2]);
  head.add(main); live.push(main);
  if (s.sepals) { const m = petalMesh('sepal', sepalSpec, s.sepals); head.add(m); live.push(m); }
  const heart = s.heart?.();
  if (heart) { head.add(heart); if (heart.userData.bloom) live.push(heart); }
  if (s.pad) head.add(lilyPad());

  let stalk, leaves, tube, old = -1;
  if (hasStem && s.leaves) { stalk = new THREE.Group(); stalk.position.z = name === 'tulip' ? -0.02 : -0.13; root.add(stalk); }
  return {
    root, head,
    setStem(len) {
      if (!stalk || Math.abs(len - old) < 0.02) return;
      old = len;
      if (tube) { stalk.remove(tube); tube.geometry.dispose(); }
      if (leaves) { stalk.remove(leaves); live.splice(live.indexOf(leaves), 1); leaves.geometry.dispose(); leaves.dispose(); }
      const curve = new THREE.CatmullRomCurve3([[0, 0.02, 0.02], [0.02, -len * 0.3, -0.04], [-0.05, -len * 0.65, -0.02], [0, -len, 0]].map((p) => new THREE.Vector3(...p)));
      tube = shade(new THREE.Mesh(new THREE.TubeGeometry(curve, 26, s.stem, 10), stemMat));
      stalk.add(tube);
      const [spec, list] = s.leaves, scale = Math.min(1, len / 2.6);
      leaves = petalMesh('leaf' + spec.w, spec, list.map(([, side, l]) => ({ ang: 0, len: l * scale, open: [12, -48], bud: [30, 40], order: 0, twist: side * 0.3 })));
      list.forEach(([at, side, l], i) => {
        const p = curve.getPoint(at), k = l * scale;
        M.makeRotationFromEuler(new THREE.Euler(0.1, side * 0.45, side * (name === 'tulip' ? -0.32 : -1.02))).scale(new THREE.Vector3(k, k, k)).setPosition(p.x, p.y, p.z);
        leaves.setMatrixAt(i, M);
      });
      live.push(leaves);
      stalk.add(leaves);
    },
    bloom(b, t, wind) {
      for (const m of live) m.userData.bloom(b, t, wind);
      if (heart && !heart.userData.bloom) heart.scale.setScalar(name === 'sunflower' ? mix(0.8, 1, b) : mix(0.35, 1, b));
      if (name === 'crown') {
        for (let i = 0; i < main.count; i++) main.setColorAt(i, grade((i % 17) / 17 + Math.floor(i / 17) * 0.13 + t * 0.025, C));
        main.instanceColor.needsUpdate = true;
      }
    },
  };
}

const BALLOON = ['#f3b6c6', '#f7d9a8', '#cdbbec', '#fbe9e4', '#a9cfe6', '#eda0a6'];
let balloonNo = 0;
export function makeBalloon() {
  const root = new THREE.Group(), head = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 48, 36), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y < 0 ? 1 - 0.2 * y * y : 1; p.setXYZ(i, p.getX(i) * 0.84 * k, y * (y < 0 ? 1.12 : 1), p.getZ(i) * 0.84 * k); }
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ color: BALLOON[balloonNo++ % BALLOON.length], roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, metalness: 0.12, sheen: 0.4, envMapIntensity: 0.65 });
  const knot = shade(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.12, 14), mat));
  knot.position.y = -1.16;
  const line = new THREE.CatmullRomCurve3([[0, -1.2, 0], [0.09, -1.8, 0.05], [-0.08, -2.4, 0], [0.05, -3.1, 0.04]].map((v) => new THREE.Vector3(...v)));
  head.add(shade(new THREE.Mesh(geo, mat)), knot, shade(new THREE.Mesh(new THREE.TubeGeometry(line, 30, 0.009, 6), std({ color: '#b99a72' }))));
  root.add(head);
  return { root, head, setStem() {}, bloom() {} };
}

export function makePin() {
  const root = new THREE.Group(), head = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: '#cf3d5e', roughness: 0.18, clearcoat: 1, envMapIntensity: 0.8 });
  const pts = [[0, 1.5], [0.5, 1.48], [0.62, 1.36], [0.56, 1.22], [0.34, 1.05], [0.3, 0.62], [0.42, 0.42], [0.8, 0.3], [0.86, 0.18], [0.78, 0.08], [0, 0.06]].map((v) => new THREE.Vector2(...v));
  head.add(shade(new THREE.Mesh(new THREE.LatheGeometry(pts, 40).rotateX(Math.PI / 2), mat)));
  root.add(head);
  return { root, head, setStem() {}, bloom() {} };
}

export function loosePetals(n) {
  const m = petalMesh('loose', { w: 0.4, a: 0.62, b: 0.34, cup: 0.5, notch: 0.08, ruffle: 0.04, stops: ['#eb9db4', '#f9d3dc', '#fff3f0'] }, Array.from({ length: n }, () => ({ ang: 0, len: 1, open: [-25, 45], bud: [-25, 45] })));
  for (let i = 0; i < n; i++) m.setColorAt(i, grade(rand(i), C).lerp(new THREE.Color('#fff'), 0.35));
  m.userData.bloom(1, 0);
  return m;
}
