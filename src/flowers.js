import * as THREE from 'three';

// Every flower is modelled facing +z with an outer radius of about 1.
const lerp = THREE.MathUtils.lerp;
const M = new THREE.Matrix4(), R = new THREE.Matrix4(), S = new THREE.Matrix4();

const petalMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62, envMapIntensity: 0.07 });
const seedMat = new THREE.MeshStandardMaterial({ roughness: 0.7, envMapIntensity: 0.07 });
const green = new THREE.MeshStandardMaterial({ color: '#4f9a3d', roughness: 0.7, envMapIntensity: 0.07 });

// A petal lying along +y, unit length, cupped across and curled along its length.
export function petalGeo({ w = 0.3, cup = 0.2, curl = 0, point = 0.7, notch = 0, a, b }) {
  const g = new THREE.PlaneGeometry(2, 1, 8, 12);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  const A = new THREE.Color(a), B = new THREE.Color(b), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i) + 0.5;
    const prof = Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * Math.pow(v, 1 / (0.45 + point)))), 0.62);
    const y = v - notch * v ** 6 * (1 - Math.abs(u)) - 0.1 * v ** 5 * u * u;
    p.setXYZ(i, u * w * prof, y, cup * u * u * prof * w * 2 + curl * v * v - 0.05 * (1 - Math.abs(u)) * Math.sin(Math.PI * v));
    // soft vein shading keeps flat petals from looking like plastic
    c.copy(A).lerp(B, Math.pow(v, 0.8)).multiplyScalar(1 - 0.13 * Math.exp(-u * u * 40) - 0.05 * Math.cos(u * 14) ** 2);
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const ring = (n, len, r, open, petal, off = 0, z = 0) => ({ n, len, r, open, geo: petalGeo(petal), off, z });
const layered = (a, b) => [
  ring(7, 0.86, 0.12, 0.12, { w: 0.42, cup: 0.5, point: 1, notch: 0.06, a, b }, 0, -0.06),
  ring(6, 0.76, 0.1, 0.45, { w: 0.4, cup: 0.6, point: 1, notch: 0.06, a, b }, 0.4),
  ring(6, 0.62, 0.08, 0.78, { w: 0.36, cup: 0.7, point: 1, a, b }, 0.15, 0.03),
  ring(5, 0.5, 0.06, 1.05, { w: 0.32, cup: 0.8, point: 1, a, b }, 0.7, 0.05),
  ring(4, 0.4, 0.03, 1.3, { w: 0.27, cup: 1, point: 1, a, b }, 0.2, 0.06),
];

const SPECIES = {
  sunflower: {
    rings: [
      ring(19, 0.64, 0.36, 0.08, { w: 0.135, cup: 0.5, curl: -0.08, point: 0.5, a: '#f07f00', b: '#ffb700' }, 0, -0.05),
      ring(19, 0.56, 0.35, 0.3, { w: 0.125, cup: 0.5, curl: -0.1, point: 0.5, a: '#f58a00', b: '#ffc81f' }, 0.165),
    ],
    disc: { r: 0.42, n: 230, dome: 0.12, size: 0.026, base: '#3d1a0a', from: '#5d3512', to: '#b8661a' },
  },
  cosmos: {
    rings: [ring(8, 0.86, 0.12, 0.16, { w: 0.31, cup: 0.25, curl: -0.12, point: 0.95, notch: 0.09, a: '#c4175f', b: '#ff86b4' })],
    disc: { r: 0.17, n: 60, dome: 0.1, size: 0.026, base: '#d98200', from: '#ffd23a', to: '#ff9d0a' },
  },
  sakura: {
    rings: [ring(5, 0.9, 0.08, 0.22, { w: 0.42, cup: 0.35, curl: -0.08, point: 0.9, notch: 0.16, a: '#ff6fa6', b: '#ffeaf2' })],
    disc: { r: 0.12, n: 26, dome: 0.12, size: 0.03, base: '#e0457f', from: '#ffd86b', to: '#ffb52e' },
  },
  peony: { rings: layered('#d92a72', '#ffa3c6') },
  rose: { rings: layered('#7d0318', '#e8193c') },
  // the big flower that frames the portrait: no centre, the photo is the centre
  crown: {
    rings: [
      ring(13, 0.56, 0.45, 0.02, { w: 0.2, cup: 0.3, curl: -0.1, point: 0.95, notch: 0.06, a: '#b80f52', b: '#ff5c9b' }, 0, -0.2),
      ring(13, 0.44, 0.45, 0.24, { w: 0.165, cup: 0.4, curl: -0.1, point: 0.95, notch: 0.06, a: '#ec3a82', b: '#ffbcd5' }, 0.242, -0.11),
    ],
  },
};

const ball = new THREE.SphereGeometry(1, 8, 6);
const dome = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
const leafGeo = petalGeo({ w: 0.3, cup: 0.5, curl: -0.25, point: 0.6, a: '#3c8230', b: '#7cc255' });

export function makeFlower(name, stem) {
  const spec = SPECIES[name], root = new THREE.Group(), head = new THREE.Group();
  root.add(head);
  const rings = spec.rings.map((r) => {
    const m = new THREE.InstancedMesh(r.geo, petalMat, r.n);
    m.frustumCulled = false;
    head.add(m);
    return m;
  });
  if (spec.disc) {
    const d = spec.disc, base = new THREE.Mesh(dome, seedMat.clone());
    base.material.color.set(d.base);
    base.scale.set(d.r, d.r, d.dome);
    const seeds = new THREE.InstancedMesh(ball, seedMat, d.n);
    seeds.frustumCulled = false;
    const a = new THREE.Color(d.from), b = new THREE.Color(d.to), c = new THREE.Color();
    for (let i = 0; i < d.n; i++) {
      const t = Math.sqrt((i + 0.5) / d.n), an = i * 2.39996, rr = t * d.r;
      const s = d.size * (0.7 + 0.5 * t);
      M.makeScale(s, s, s * 1.5).setPosition(Math.cos(an) * rr, Math.sin(an) * rr, d.dome * Math.sqrt(1 - t * t * 0.96));
      seeds.setMatrixAt(i, M);
      seeds.setColorAt(i, c.copy(a).lerp(b, t));
    }
    head.add(base, seeds);
  }
  let stalk;
  if (stem) {
    stalk = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1, 10).translate(0, -0.5, 0), green);
    stalk.add(tube);
    stalk.userData.leaves = [-1, 1].map((s, i) => {
      const l = new THREE.Mesh(leafGeo, petalMat);
      l.rotation.set(0.35, 0, s * -1.05);
      l.scale.setScalar(0.62);
      l.userData.at = 0.45 + i * 0.16;
      stalk.add(l);
      return l;
    });
    stalk.userData.tube = tube;
    stalk.position.z = -0.16;
    root.add(stalk);
  }
  let last = -1;
  return {
    root, head,
    setStem(len) {
      if (!stalk) return;
      stalk.userData.tube.scale.y = len;
      stalk.userData.leaves.forEach((l) => { l.position.y = -Math.max(0.9, len * l.userData.at); l.visible = len > 1.1; });
    },
    // 0 = closed bud, 1 = fully open
    bloom(b) {
      if (Math.abs(b - last) < 0.002) return;
      last = b;
      spec.rings.forEach((r, k) => {
        for (let i = 0; i < r.n; i++) {
          const wob = Math.sin(i * 12.9898 + k * 4.1);
          const late = Math.min(1, Math.max(0, b * 1.25 - 0.25 * (i / r.n)));
          const open = lerp(1.5, r.open + wob * 0.07, late), len = r.len * lerp(0.6, 1 + wob * 0.035, late);
          M.makeRotationZ((i / r.n) * Math.PI * 2 + r.off + wob * 0.03);
          M.multiply(R.makeTranslation(0, r.r * lerp(0.55, 1, late), r.z));
          M.multiply(R.makeRotationX(open));
          M.multiply(R.makeRotationY(0.16)); // each petal tucks under its neighbour
          M.multiply(S.makeScale(lerp(0.75, 1, late), len, len));
          rings[k].setMatrixAt(i, M);
        }
        rings[k].instanceMatrix.needsUpdate = true;
      });
    },
  };
}

// Bengali churi: a stack of glass and gold bangles, axis along y, radius 1.
export function makeBangles() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: '#ffb52b', metalness: 1, roughness: 0.2, envMapIntensity: 1.5 });
  const glass = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.12, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 });
  const set = [
    [gold, 0.032, true], [glass('#d1003f'), 0.026], [glass('#0b8a4b'), 0.026], [glass('#ff4f98'), 0.026], [gold, 0.02],
    [glass('#f3e3cf'), 0.03], [gold, 0.02], [glass('#d1003f'), 0.026], [glass('#ff9d00'), 0.026], [gold, 0.032, true],
  ];
  let y = 0;
  set.forEach(([mat, t, beads]) => {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(new THREE.TorusGeometry(1, t, 14, 120).rotateX(Math.PI / 2), mat));
    if (beads) {
      const n = 72, im = new THREE.InstancedMesh(ball, mat, n);
      im.frustumCulled = false;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        M.makeScale(0.024, 0.024, 0.024).setPosition(Math.cos(a) * 1.034, 0, Math.sin(a) * 1.034);
        im.setMatrixAt(i, M);
      }
      b.add(im);
    }
    y -= t;
    b.userData.y = y;
    y -= t + 0.006;
    g.add(b);
  });
  return g;
}

export function makePetals(n) {
  const m = new THREE.InstancedMesh(petalGeo({ w: 0.42, cup: 0.7, curl: 0.25, point: 0.9, notch: 0.12, a: '#ff5d9a', b: '#ffd3e3' }), petalMat.clone(), n);
  m.frustumCulled = false;
  return m;
}
