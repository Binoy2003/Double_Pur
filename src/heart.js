import * as THREE from 'three';
import { petalMesh, rand, small } from './petals.js';
import { makeFlower } from './flowers.js';

// A heart of flowers that flies together, a plush bunny inside it, and
// butterflies that circle in front and behind. Heart is about 1 unit in radius.
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeOut = (x) => 1 - (1 - x) ** 4;
const shade = (m) => { m.castShadow = m.receiveShadow = true; return m; };

function heartPoints(n) {
  const raw = [], out = [];
  for (let i = 0; i <= 600; i++) {
    const t = (i / 600) * TAU;
    raw.push(new THREE.Vector2((16 * Math.sin(t) ** 3) / 17, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17));
  }
  const len = [0];
  for (let i = 1; i < raw.length; i++) len.push(len[i - 1] + raw[i].distanceTo(raw[i - 1]));
  for (let i = 0, j = 0; i < n; i++) {
    const want = (i / n) * len[600];
    while (len[j + 1] < want) j++;
    out.push(raw[j].clone().lerp(raw[j + 1], (want - len[j]) / (len[j + 1] - len[j] || 1)));
  }
  return out;
}

function noiseMap() {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 128;
  g.fillStyle = '#777'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2600; i++) {
    const v = Math.floor(rand(i) * 255), x = rand(i + 1e4) * 128, y = rand(i + 2e4) * 128, a = rand(i + 3e4) * TAU;
    g.strokeStyle = `rgba(${v},${v},${v},.6)`; g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 4);
  return t;
}

function makeBunny() {
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), fuzz = noiseMap();
  const plush = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.95, bumpMap: fuzz, bumpScale: 1.5, sheen: 1, sheenRoughness: 0.5, sheenColor: '#ffe9ee', envMapIntensity: 0.25 });
  const fur = plush('#f6e3dc'), blush = plush('#f0a3b4'), cream = plush('#fff7f0');
  const gloss = new THREE.MeshPhysicalMaterial({ color: '#2a1420', roughness: 0.05, clearcoat: 1, envMapIntensity: 1 });
  const white = new THREE.MeshBasicMaterial({ color: '#fff' });
  const orb = new THREE.SphereGeometry(1, small ? 24 : 40, small ? 18 : 30);
  const put = (parent, mat, p, s, r = [0, 0, 0]) => {
    const m = shade(new THREE.Mesh(orb, mat));
    m.position.set(...p); m.scale.set(...s); m.rotation.set(...r);
    parent.add(m);
    return m;
  };
  root.add(body);
  put(body, fur, [0, -0.5, 0], [0.47, 0.5, 0.42]);
  put(body, cream, [0, -0.5, 0.13], [0.33, 0.38, 0.33]);
  put(body, cream, [0, -0.72, -0.42], [0.15, 0.15, 0.15]);
  for (const s of [-1, 1]) {
    put(body, fur, [s * 0.27, -0.93, 0.24], [0.18, 0.12, 0.27], [0, s * 0.25, 0]);
    put(body, blush, [s * 0.29, -0.92, 0.47], [0.085, 0.07, 0.05]);
  }
  head.position.set(0, -0.12, 0.02);
  body.add(head);
  put(head, fur, [0, 0.42, 0], [0.56, 0.5, 0.48]);
  put(head, cream, [0, 0.29, 0.38], [0.2, 0.14, 0.13]);
  put(head, blush, [0, 0.36, 0.5], [0.052, 0.036, 0.035]);
  const eyes = [], ears = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * 0.225, 0.45, 0.415);
    put(eye, gloss, [0, 0, 0], [0.07, 0.085, 0.05]);
    put(eye, white, [-0.02, 0.035, 0.046], [0.021, 0.023, 0.01]).castShadow = false;
    head.add(eye); eyes.push(eye);
    put(head, blush, [s * 0.35, 0.29, 0.31], [0.1, 0.062, 0.06], [0, s * 0.75, 0]);
    const ear = new THREE.Group();
    ear.position.set(s * 0.22, 0.8, -0.03);
    put(ear, fur, [0, 0.36, 0], [0.14, 0.44, 0.09]);
    put(ear, blush, [0, 0.36, 0.05], [0.08, 0.33, 0.055]);
    head.add(ear); ears.push({ ear, s, a: 0, v: 0 });
  }
  const smile = shade(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.009, 8, 20, Math.PI), gloss));
  smile.position.set(0, 0.285, 0.505); smile.rotation.z = Math.PI;
  head.add(smile);
  // paws holding one rose
  const gift = new THREE.Group(), rose = makeFlower('rose', true);
  gift.position.set(0, -0.33, 0.5);
  rose.root.scale.setScalar(0.23); rose.setStem(2.1); rose.head.rotation.x = -0.25;
  gift.add(rose.root);
  body.add(gift);
  for (const s of [-1, 1]) put(gift, fur, [s * 0.14, -0.23, 0.01], [0.12, 0.11, 0.13], [0, 0, s * 0.5]);

  let jump = 9, lift = 0;
  return {
    root,
    hop() { jump = 0; },
    update(t, dt, mouse, wind, k) {
      jump += dt;
      const j = jump < 1.5 ? Math.abs(Math.sin(jump * Math.PI / 0.5)) * (1 - jump / 1.5) : 0;
      const idle = Math.sin(t * 2.1) * 0.012, up = j * 0.55, vel = (up - lift) / Math.max(dt, 0.008);
      lift = up;
      root.position.y = root.userData.y + up * 0.36;
      const land = clamp(vel * 0.05, -0.12, 0.12);
      body.scale.set(1 - land * 0.6 - idle, 1 + land + idle, 1 - land * 0.6);
      head.rotation.set(mouse.y * 0.5 + Math.sin(t * 0.9) * 0.04, mouse.x * 0.8 + Math.sin(t * 0.55) * 0.16, Math.sin(t * 1.05) * 0.07);
      const c = t % 3.7, blink = c < 0.16 ? Math.abs(c - 0.08) / 0.08 : 1;
      eyes.forEach((e) => { e.scale.y = Math.max(0.08, blink); });
      ears.forEach((e, i) => {
        const goal = Math.sin(t * 1.4 + i * 2) * 0.05 - vel * 0.09 + wind * 0.5;
        e.v += ((goal - e.a) * 90 - e.v * 8) * Math.min(dt, 0.03); e.a += e.v * Math.min(dt, 0.03);
        e.ear.rotation.set(-0.08 + e.a * 0.5, 0, -e.s * (0.16 + e.a * 0.6));
      });
      gift.rotation.z = Math.sin(t * 1.6) * 0.07;
      rose.bloom(k, t, wind);
    },
  };
}

const WINGS = [['#ffd9e6', '#ef86ae', '#7a2b56'], ['#e6dcff', '#a78be0', '#43307e'], ['#fff0c4', '#f7b45e', '#7d4310'], ['#d9f0ff', '#7db7e8', '#234f7d'], ['#ffe0d2', '#f0907c', '#7a2c2c']];
function wingShape(lower) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  if (lower) s.bezierCurveTo(0.35, 0.08, 0.72, -0.1, 0.66, -0.42).bezierCurveTo(0.6, -0.72, 0.36, -0.78, 0.27, -0.62).bezierCurveTo(0.18, -0.46, 0.05, -0.25, 0, 0);
  else s.bezierCurveTo(0.12, 0.42, 0.52, 0.86, 0.88, 0.78).bezierCurveTo(1.1, 0.72, 0.98, 0.36, 0.84, 0.16).bezierCurveTo(0.66, -0.06, 0.3, -0.06, 0, 0);
  const g = new THREE.ShapeGeometry(s, 18), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    uv.setXY(i, x / 1.1, (y + 0.85) / 1.7);
    p.setZ(i, Math.sin(x * 2.6) * 0.06);
  }
  g.computeVertexNormals();
  return { g, s };
}
const upper = wingShape(false), lower = wingShape(true);
function wingTexture([light, mid, dark]) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), N = 256;
  c.width = c.height = N;
  const X = (x) => (x / 1.1) * N, Y = (y) => N - ((y + 0.85) / 1.7) * N;
  const rg = g.createRadialGradient(X(0), Y(0), 6, X(0), Y(0), N);
  rg.addColorStop(0, light); rg.addColorStop(0.55, mid); rg.addColorStop(1, dark);
  g.fillStyle = rg; g.fillRect(0, 0, N, N);
  g.lineJoin = 'round';
  for (const { s } of [upper, lower]) {
    const pts = s.getPoints(18), path = () => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p.x), Y(p.y))); g.closePath(); };
    g.save(); path(); g.clip();
    g.strokeStyle = dark; g.globalAlpha = 0.5; g.lineWidth = 1.6;
    for (let i = 4; i < pts.length - 4; i += 5) { g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(pts[i].x), Y(pts[i].y)); g.stroke(); }
    g.globalAlpha = 1; g.lineWidth = 24; path(); g.stroke();
    g.fillStyle = '#fff';
    for (let i = 5; i < pts.length - 5; i += 4) { g.beginPath(); g.arc(X(pts[i].x * 0.95), Y(pts[i].y * 0.95), 2.6, 0, 7); g.fill(); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function makeButterfly(i) {
  const root = new THREE.Group(), mat = new THREE.MeshPhysicalMaterial({ map: wingTexture(WINGS[i % WINGS.length]), side: THREE.DoubleSide, roughness: 0.45, iridescence: 0.5, iridescenceIOR: 1.4, envMapIntensity: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: '#3b2230', roughness: 0.8 });
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(), a = shade(new THREE.Mesh(upper.g, mat)), b = shade(new THREE.Mesh(lower.g, mat));
    b.position.z = -0.02;
    w.add(a, b); w.scale.x = s; w.userData.s = s;
    root.add(w);
    return w;
  });
  root.add(shade(new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.5, 6, 12), dark)));
  for (const s of [-1, 1]) {
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.28, 0), new THREE.Vector3(s * 0.08, 0.5, 0.05), new THREE.Vector3(s * 0.22, 0.6, 0.08));
    root.add(shade(new THREE.Mesh(new THREE.TubeGeometry(c, 10, 0.011, 5), dark)));
  }
  const pos = (t, v) => { const a = t * (0.42 + i * 0.05) * (i % 2 ? -1 : 1) + i * 1.9; return v.set(Math.cos(a) * (1.02 + 0.12 * Math.sin(t * 0.7 + i)), 0.12 + Math.sin(a * 1.6 + i) * 0.62, Math.sin(a) * 0.62); };
  const next = new THREE.Vector3();
  return {
    root,
    update(t, k) {
      pos(t, root.position); pos(t + 0.06, next);
      const dx = next.x - root.position.x, dy = next.y - root.position.y;
      root.position.multiplyScalar(1 + (1 - k) * 1.4);
      root.position.y += Math.sin(t * 5 + i) * 0.02;
      const flap = 0.2 + (Math.sin(t * (11 + i)) * 0.5 + 0.5) * 1.15;
      wings.forEach((w) => { w.rotation.y = -w.userData.s * flap; });
      root.rotation.set(-0.55, clamp(dx * 9, -0.6, 0.6), clamp(-dx * 14, -0.9, 0.9) + clamp(dy * 4, -0.2, 0.2));
      root.scale.setScalar(0.17 * (0.3 + 0.7 * k));
    },
  };
}

export function makeHeart() {
  const root = new THREE.Group(), N = small ? 25 : 30, order = ['rose', 'sakura', 'peony', 'cosmos', 'sakura'];
  const flowers = heartPoints(N).map((p, i) => {
    const f = makeFlower(order[i % 5], false, true);
    const size = { rose: 0.165, peony: 0.175, cosmos: 0.16, sakura: 0.135 }[order[i % 5]] * (small ? 1.12 : 1);
    root.add(f.root);
    return { ...f, p, i, size, z: { sakura: -0.03, cosmos: 0.03, peony: 0.1, rose: 0.17 }[order[i % 5]], a: Math.atan2(p.y, p.x), far: 1.7 + rand(i + 4) * 0.9, late: (Math.min(i, N - i) / (N / 2)) * 0.45 };
  });
  const pts = heartPoints(small ? 34 : 46);
  const leaves = petalMesh('leaf0.27', { w: 0.27, a: 0.6, b: 0.85, cup: 0.45, ruffle: 0.03, stops: ['#28501a', '#386b25', '#5f9340'], midrib: '#b6d98a99', rough: 0.5 },
    pts.map((p, i) => ({ ang: 0, len: 1, open: [22 + rand(i) * 14, -18], bud: [86, 100], order: rand(i + 2) })), true);
  const M = new THREE.Matrix4(), S = new THREE.Matrix4();
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], out = Math.atan2(q.y - p.y, q.x - p.x) + (i % 3 ? 0 : Math.PI) + (rand(i + 6) - 0.5) * 0.9;
    M.makeTranslation(p.x, p.y, -0.06).multiply(S.makeRotationZ(out)).multiply(S.makeScale(0.25, 0.25, 0.25));
    leaves.setMatrixAt(i, M);
  });
  root.add(leaves);
  const bunny = makeBunny();
  bunny.root.scale.setScalar(0.39);
  bunny.root.position.set(0, -0.36, 0.34);
  bunny.root.userData.y = -0.36;
  root.add(bunny.root);
  const flies = Array.from({ length: small ? 3 : 5 }, (_, i) => makeButterfly(i));
  flies.forEach((b) => root.add(b.root));

  let g = 0, tap = 9;
  return {
    root,
    tap() { tap = 0; bunny.hop(); },
    update(seen, t, dt, mouse, wind, still) {
      g = still ? 1 : clamp(g + (seen ? dt / 3 : -dt / 1.2));
      tap += dt;
      const beat = still ? 0 : Math.exp(-((t * 0.9) % 1) * 7) * 0.035 + Math.exp(-(((t * 0.9) % 1 + 0.78) % 1) * 9) * 0.02;
      for (const f of flowers) {
        const k = easeOut(clamp(g * 1.6 - f.late)), away = 1 - k;
        const wave = Math.max(0, Math.cos(f.a * 1 - t * 1.1)) ** 6 * k, pop = tap < 1.6 ? Math.sin(clamp(tap * 2.2 - f.late) * Math.PI) : 0;
        // each flower spirals in from its own distance
        const r = 1 + away * f.far + (beat + pop * 0.1), a = away * 2.6, c = Math.cos(a), s = Math.sin(a);
        f.root.position.set((f.p.x * c - f.p.y * s) * r, (f.p.x * s + f.p.y * c) * r, f.z + wave * 0.1 + pop * 0.16 + away * Math.sin(f.i * 2.4) * 0.9);
        f.root.scale.setScalar(f.size * (0.35 + 0.65 * k) * (1 + wave * 0.13 + pop * 0.2));
        f.head.rotation.set(-f.p.y * 0.3 + away * 3 + Math.sin(t + f.i) * 0.06, f.p.x * 0.35 + away * 2, f.i + t * 0.06 * (f.i % 2 ? 1 : -1) + away * 4);
        f.bloom(clamp(k * 1.5 - 0.5), t + f.i, wind);
      }
      leaves.userData.bloom(clamp(g * 1.8 - 0.8), t, wind);
      leaves.visible = g > 0.4;
      const b = easeOut(clamp(g * 2.2 - 1));
      bunny.root.visible = b > 0.01;
      bunny.root.scale.setScalar(0.39 * (b + Math.sin(b * Math.PI) * 0.12));
      bunny.update(t, dt, mouse, wind, clamp(g * 2.5 - 1.5));
      flies.forEach((f) => f.update(t, easeOut(clamp(g * 1.5 - 0.4))));
      root.rotation.set(mouse.y * 0.25 + Math.sin(t * 0.5) * 0.05, mouse.x * 0.45 + Math.sin(t * 0.42) * 0.2, wind * 0.05);
    },
  };
}
