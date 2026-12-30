import * as THREE from 'three';
import { small, rand } from './petals.js';

// Reshmi churi: silk-thread and glass bangles, with Kashmiri kadas that carry
// stones, pearls and little hanging jhumkis. Axis along y, radius 1.

const SEG = small ? 110 : 220;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();

function tile(draw, rx, ry, color) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// diagonal wrap of silk threads, seamless at the tile edge
const threads = (light, dark) => (g) => {
  g.fillStyle = light; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = dark; g.lineWidth = 7;
  for (let x = -64; x < 128; x += 16) { g.beginPath(); g.moveTo(x, 70); g.lineTo(x + 70, 0); g.stroke(); }
};
const silkBump = tile(threads('#fff', '#222'), 120, 1), silkMap = tile(threads('#fff', '#8d8089'), 120, 1, true);
const glitter = tile((g) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 3 ? '#ffd98a' : '#fff'; g.beginPath(); g.arc(rand(i) * 60 + 2, rand(i + 50) * 60 + 2, 0.8 + rand(i + 9) * 1.5, 0, 7); g.fill(); }
}, 40, 1, true);

const gold = new THREE.MeshStandardMaterial({ color: '#d99322', metalness: 1, roughness: 0.24, envMapIntensity: 1.35 });
const pearl = new THREE.MeshPhysicalMaterial({ color: '#fff3ea', roughness: 0.22, clearcoat: 0.8, envMapIntensity: 0.7 });
const silk = (c) => new THREE.MeshPhysicalMaterial({ color: c, map: silkMap, bumpMap: silkBump, bumpScale: 1.6, roughness: 0.42, sheen: 0.7, sheenRoughness: 0.35, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#fff'), 0.25), envMapIntensity: 0.55 });
const glass = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03, emissive: '#ffffff', emissiveMap: glitter, emissiveIntensity: 0.55, envMapIntensity: 0.85 });
const gem = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.04, metalness: 0.25, clearcoat: 1, envMapIntensity: 1.6, flatShading: true });

const ball = new THREE.SphereGeometry(1, 14, 10), cut = new THREE.IcosahedronGeometry(1, 0);
const bell = new THREE.LatheGeometry([[0.05, 1], [0.35, 0.95], [0.62, 0.72], [0.78, 0.36], [0.92, 0.06], [1, 0], [0.9, -0.05], [0.7, 0.05]].map((p) => new THREE.Vector2(...p)), 18);

const torus = (t, mat, flat = 1) => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, t, small ? 10 : 16, SEG).rotateX(Math.PI / 2), mat);
  m.scale.y = flat;
  return shadowed(m);
};
const shadowed = (m) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };

function around(geo, mat, n, r, y, size, off = 0) {
  const m = shadowed(new THREE.InstancedMesh(geo, mat, n));
  for (let i = 0; i < n; i++) {
    const a = ((i + off) / n) * Math.PI * 2;
    M.compose(P.set(Math.cos(a) * r, y, Math.sin(a) * r), Q.setFromEuler(E.set(0, -a, 0)), S.set(...size));
    m.setMatrixAt(i, M);
  }
  return m;
}

// a broad gold kada: rope edges, faceted stones between pearls
function kada(stone) {
  const g = new THREE.Group();
  g.add(torus(0.03, gold, 1.7));
  for (const y of [-0.052, 0.052]) g.add(torus(0.014, gold).translateY(y), around(ball, gold, small ? 84 : 120, 1.018, y, [0.014, 0.014, 0.014]));
  g.add(around(cut, gem(stone), 30, 1.03, 0, [0.022, 0.034, 0.034]), around(ball, pearl, 30, 1.032, 0, [0.015, 0.015, 0.015], 0.5));
  return { g, h: 0.066 };
}

function jhumkis() {
  const n = 30, g = new THREE.Group();
  const bells = shadowed(new THREE.InstancedMesh(bell, gold, n)), beads = shadowed(new THREE.InstancedMesh(ball, pearl, n * 4));
  g.add(bells, beads);
  const O = new THREE.Matrix4(), L = new THREE.Matrix4();
  const swing = (t, kick) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, s = 0.1 + Math.min(0.7, Math.abs(kick) * 1.4);
      O.compose(P.set(Math.cos(a) * 1.02, -0.06, Math.sin(a) * 1.02), Q.setFromEuler(E.set(Math.sin(t * 3.1 + i * 1.3) * s, -a, Math.cos(t * 2.6 + i * 2.1) * s, 'YXZ')), S.set(1, 1, 1));
      bells.setMatrixAt(i, L.makeScale(0.042, 0.055, 0.042).setPosition(0, -0.07, 0).premultiply(O));
      beads.setMatrixAt(i * 4, L.makeScale(0.013, 0.013, 0.013).setPosition(0, -0.002, 0).premultiply(O));
      for (let k = 0; k < 3; k++) {
        const b = (k / 3) * 6.283;
        beads.setMatrixAt(i * 4 + k + 1, L.makeScale(0.013, 0.016, 0.013).setPosition(Math.cos(b) * 0.032, -0.09, Math.sin(b) * 0.032).premultiply(O));
      }
    }
    bells.instanceMatrix.needsUpdate = beads.instanceMatrix.needsUpdate = true;
  };
  return { g, swing };
}

export function makeBangles() {
  const root = new THREE.Group(), parts = [], drops = jhumkis();
  const thin = (mat, t = 0.0165) => { const g = new THREE.Group(); g.add(torus(t, mat)); return { g, h: t }; };
  const pink = silk('#e23a80'), wine = silk('#7c0a2e'), teal = silk('#07625d'), cream = silk('#ecc89c'), lilac = silk('#8a52b8');
  const ruby = glass('#a80430'), green = glass('#0a7d47'), rose = glass('#f0508c');
  const last = kada('#0b8f5a');
  last.g.add(drops.g);
  const list = [kada('#d3103f'), thin(ruby), thin(pink, 0.022), thin(gold, 0.01), thin(green), thin(cream, 0.022), thin(gold, 0.01), thin(rose), thin(wine, 0.022), thin(ruby), thin(gold, 0.01), thin(teal, 0.022), thin(rose), thin(lilac, 0.022), thin(gold, 0.01), thin(green), last];
  let y = 0;
  list.forEach(({ g, h }, i) => {
    y -= h;
    parts.push({ g, home: y, y: y - 1, vy: 0, rx: 0, vx: 0, rz: 0, vz: 0, i });
    y -= h + 0.003;
    root.add(g);
  });
  return {
    root,
    // p: 0 scattered below, 1 stacked; kick: scroll speed. Each bangle is its own spring.
    update(p, t, dt, kick) {
      const steps = 2, h = Math.min(dt, 0.034) / steps;
      for (const b of parts) {
        const q = Math.min(1, Math.max(0, p * 1.5 - (b.i / parts.length) * 0.5)), loose = 1 - q;
        const ty = b.home - loose * (0.25 + b.i * 0.13);
        const tx = Math.sin(b.i * 2.1 + t * 1.2) * (0.006 + loose * 0.34), tz = Math.cos(b.i * 1.7 + t) * (0.006 + loose * 0.34);
        for (let s = 0; s < steps; s++) {
          b.vy += ((ty - b.y) * 130 - b.vy * 11 + kick * 3 * (0.4 + rand(b.i))) * h; b.y += b.vy * h;
          b.vx += ((tx - b.rx) * 150 - b.vx * 8 + kick * 5 * (rand(b.i + 5) - 0.5)) * h; b.rx += b.vx * h;
          b.vz += ((tz - b.rz) * 150 - b.vz * 8 + kick * 5 * (rand(b.i + 8) - 0.5)) * h; b.rz += b.vz * h;
        }
        b.g.position.y = b.y;
        b.g.rotation.set(b.rx, t * 0.1 * (b.i % 2 ? 1 : -1) + p * 2.4 + b.i, b.rz);
      }
      drops.swing(t, kick);
    },
    settle() { for (const b of parts) { b.g.position.y = b.home; b.g.rotation.set(0, b.i, 0); } drops.swing(0, 0); },
  };
}
