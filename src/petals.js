import * as THREE from 'three';

// Petal system: one flat, textured petal shape per species, bent into place on
// the GPU. Each instance carries two angles (base and tip), so a bud can
// physically unfurl instead of just scaling up.

export const small = Math.min(innerWidth, innerHeight) < 600;
const SEG = small ? [10, 16] : [16, 28];
const TEX = small ? [128, 256] : [256, 512];

const BEND = /* glsl */ `
attribute vec2 aBend;
vec3 bendPoint(vec3 p) {
  float k = aBend.y - aBend.x;
  k = abs(k) < 1e-3 ? 1e-3 : k;
  float a = aBend.x + k * p.y;
  return vec3(p.x, (sin(a) - sin(aBend.x)) / k - p.z * sin(a), (cos(aBend.x) - cos(a)) / k + p.z * cos(a));
}
`;

function bendVertex(shader) {
  shader.vertexShader = BEND + shader.vertexShader
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      { float a = mix(aBend.x, aBend.y, position.y), s = sin(a), c = cos(a);
        objectNormal = vec3(objectNormal.x, objectNormal.y * c - objectNormal.z * s, objectNormal.y * s + objectNormal.z * c); }`)
    .replace('#include <begin_vertex>', 'vec3 transformed = bendPoint(position);');
}

// Real petals glow when lit from behind and have a soft velvet edge.
function petalShader(shader) {
  bendVertex(shader);
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS > 0
      float through = saturate(dot(-normal, directionalLights[0].direction));
      reflectedLight.directDiffuse += diffuseColor.rgb * diffuseColor.rgb * directionalLights[0].color * through * 0.16;
    #endif
    reflectedLight.indirectDiffuse += diffuseColor.rgb * pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 3.0) * 0.16;`);
}

const depthMat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
depthMat.onBeforeCompile = bendVertex;

const rand = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

let bumpTex;
function veins() {
  if (bumpTex) return bumpTex;
  const [w, h] = TEX, [c, g] = canvas(w, h);
  g.fillStyle = '#888'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    const x = ((i + 0.5) / 46) * w, bow = (x / w - 0.5) * w * 0.1;
    g.strokeStyle = i % 2 ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.5)';
    g.lineWidth = w / 130 * (0.7 + rand(i));
    g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + bow, h * 0.5, x + (rand(i + 9) - 0.5) * w * 0.03, 0); g.stroke();
  }
  bumpTex = new THREE.CanvasTexture(c);
  bumpTex.anisotropy = 8;
  return bumpTex;
}

// stops: colours from the base of the petal to the tip
function paint({ stops, edge, stripe, freckles, midrib }) {
  const [w, h] = TEX, [c, g] = canvas(w, h);
  const lg = g.createLinearGradient(0, h, 0, 0);
  stops.forEach((s, i) => lg.addColorStop(i / (stops.length - 1), s));
  g.fillStyle = lg; g.fillRect(0, 0, w, h);
  if (edge) {
    const eg = g.createLinearGradient(0, 0, w, 0);
    eg.addColorStop(0, edge); eg.addColorStop(0.28, edge + '00'); eg.addColorStop(0.72, edge + '00'); eg.addColorStop(1, edge);
    g.fillStyle = eg; g.fillRect(0, 0, w, h * 0.85);
  }
  if (stripe) {
    const sg = g.createLinearGradient(w * 0.2, 0, w * 0.8, 0);
    sg.addColorStop(0, stripe + '00'); sg.addColorStop(0.5, stripe); sg.addColorStop(1, stripe + '00');
    g.fillStyle = sg;
    g.beginPath(); g.moveTo(w * 0.2, h); g.quadraticCurveTo(w * 0.22, h * 0.3, w * 0.5, h * 0.06); g.quadraticCurveTo(w * 0.78, h * 0.3, w * 0.8, h); g.fill();
  }
  for (let i = 0; i < 60; i++) {
    const x = rand(i) * w;
    g.strokeStyle = i % 3 ? 'rgba(90,10,40,.05)' : 'rgba(255,255,255,.09)';
    g.lineWidth = w / 160 * (0.6 + rand(i + 3) * 1.4);
    g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (x / w - 0.5) * w * 0.12, h * 0.5, x, h * rand(i + 5) * 0.4); g.stroke();
  }
  if (midrib) { g.strokeStyle = midrib; g.lineWidth = w / 34; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, h * 0.03); g.stroke(); }
  if (freckles) {
    g.fillStyle = freckles;
    for (let i = 0; i < 70; i++) {
      const x = w * (0.5 + (rand(i) - 0.5) * 0.62), y = h * (0.4 + rand(i + 40) * 0.5);
      g.beginPath(); g.ellipse(x, y, w * 0.013 * (0.6 + rand(i + 7)), h * 0.008 * (0.6 + rand(i + 7)), 0, 0, 7); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// a, b shape the outline: widest point at a / (a + b); b >= .8 gives a pointed tip.
function shape({ w, a = 0.6, b = 0.5, cup = 0.3, ruffle = 0, notch = 0, base = 0.05 }, seg = SEG) {
  const g = new THREE.PlaneGeometry(2, 1, ...seg), p = g.attributes.position, uv = g.attributes.uv;
  const peak = (a / (a + b)) ** a * (b / (a + b)) ** b;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = 1 - (1 - (p.getY(i) + 0.5)) ** 1.6;
    const pr = (v ** a * Math.max(0, 1 - v) ** b) / peak + base * (1 - v);
    const fold = Math.sin(u * 9 + v * 5) * ruffle * v ** 3 * Math.abs(u);
    p.setXYZ(i, u * w * pr, v - notch * v ** 7 * Math.exp(-u * u * 9), cup * w * pr * (u * u - 0.25) + fold - 0.035 * Math.exp(-u * u * 30) * Math.sin(Math.PI * v));
    uv.setXY(i, uv.getX(i), v);
  }
  g.computeVertexNormals();
  return g;
}

const cache = new Map();
function kind(key, spec, lite) {
  if (!cache.has(key)) {
    const mat = new THREE.MeshStandardMaterial({ map: paint(spec), bumpMap: veins(), bumpScale: 0.9, side: THREE.DoubleSide, roughness: spec.rough ?? 0.6, envMapIntensity: 0.14 });
    mat.onBeforeCompile = petalShader;
    cache.set(key, { geo: shape(spec), mat });
  }
  const k = cache.get(key);
  // small, repeated flowers share the look but use a lighter mesh
  return lite ? { geo: (k.lite ??= shape(spec, [8, 12])), mat: k.mat } : k;
}

const M = new THREE.Matrix4(), T = new THREE.Matrix4(), C = new THREE.Color();
const RAD = Math.PI / 180;
const backOut = (x) => 1 + 1.9 * (x - 1) ** 3 + 0.9 * (x - 1) ** 2;

// items: { ang, r, z, len, wide, twist, open: [base, tip], bud: [base, tip], order, tint } in degrees
export function petalMesh(key, spec, items, lite = false) {
  const { geo, mat } = kind(key, spec, lite);
  const g = new THREE.BufferGeometry();
  g.index = geo.index;
  for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, geo.attributes[n]);
  const bend = new THREE.InstancedBufferAttribute(new Float32Array(items.length * 2), 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aBend', bend);
  const mesh = new THREE.InstancedMesh(g, mat, items.length);
  mesh.customDepthMaterial = depthMat;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  items.forEach((it, i) => {
    const j = rand(i * 3 + key.length) - 0.5, len = it.len * (1 + j * 0.08);
    M.makeRotationZ(it.ang + j * 0.07);
    M.multiply(T.makeTranslation(0, it.r ?? 0, it.z ?? 0));
    M.multiply(T.makeRotationY((it.twist ?? 0.1) + j * 0.12));
    M.multiply(T.makeScale(len * (it.wide ?? 1), len, len));
    mesh.setMatrixAt(i, M);
    const l = 1 - rand(i + 21) * 0.1;
    mesh.setColorAt(i, it.tint ? C.set(it.tint) : C.setRGB(l, l * (0.98 + j * 0.05), l));
  });
  mesh.userData.bloom = (b, t, wind = 0) => {
    const A = bend.array;
    items.forEach((it, i) => {
      const k = backOut(Math.min(1, Math.max(0, b * 1.55 - 0.55 * (it.order ?? 0))));
      const f = Math.sin(t * 1.25 + i * 1.9) * 1.3 * k + wind * Math.sin(it.ang + 1) * 7;
      A[i * 2] = (it.bud[0] + (it.open[0] - it.bud[0]) * k + f * 0.7) * RAD;
      A[i * 2 + 1] = (it.bud[1] + (it.open[1] - it.bud[1]) * k + f * 2.2) * RAD;
    });
    bend.needsUpdate = true;
  };
  return mesh;
}

export { rand };
