import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeFlower, makeBangles, makePetals } from './flowers.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x) => x * x * (3 - 2 * x);

// One world unit is one CSS pixel on the z = 0 plane, so 3D objects can be
// pinned to ordinary elements and follow the responsive layout.
export function createScene(canvas, photos, still) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 50, 8000);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  scene.add(new THREE.HemisphereLight('#fff4f8', '#c9588a', 1.05));
  const key = new THREE.DirectionalLight('#fff0dc', 1.75);
  key.position.set(-0.6, 0.9, 1);
  scene.add(key);

  const flowers = [...document.querySelectorAll('.f')].map((el, i) => {
    const d = el.dataset, f = makeFlower(d.f, 'stem' in d);
    scene.add(f.root);
    return { ...f, el, i, stem: 'stem' in d, now: 'now' in d, crown: d.f === 'crown', max: +(d.max ?? 1), rx: +(d.rx ?? 0), ry: +(d.ry ?? 0), z: +(d.z ?? 0), b: still ? 1 : 0 };
  });

  // Invisible stand-ins for the photos: they only write depth, so flowers and
  // bangles really pass behind the HTML pictures.
  const occMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const occ = photos.map((ph) => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), occMat);
    mesh.renderOrder = -1;
    scene.add(mesh);
    return { ph, mesh };
  });
  const bangleBox = document.querySelector('[data-bangles]');
  const bangles = makeBangles();
  scene.add(bangles);

  const small = Math.min(innerWidth, innerHeight) < 600;
  const N = still ? 0 : small ? 26 : 60;
  const petals = makePetals(Math.max(1, N));
  petals.visible = N > 0;
  scene.add(petals);
  const drift = Array.from({ length: N }, () => ({ x: Math.random(), y: Math.random(), z: -500 + Math.random() * 750, s: 13 + Math.random() * 17, v: 26 + Math.random() * 36, a: Math.random() * 6.3, r: 0.4 + Math.random() }));
  const dummy = new THREE.Object3D();

  let W = 0, H = 0, dist = 1;
  function outline(kind, w, h) {
    if (kind === 'circle') return new THREE.CircleGeometry(w / 2, 64);
    const s = new THREE.Shape(), x = w / 2, y = h / 2, b = 34, t = kind === 'arch' ? x : b;
    s.moveTo(-x + b, -y).lineTo(x - b, -y).absarc(x - b, -y + b, b, -Math.PI / 2, 0).lineTo(x, y - t).absarc(x - t, y - t, t, 0, Math.PI / 2)
      .lineTo(-x + t, y).absarc(-x + t, y - t, t, Math.PI / 2, Math.PI).lineTo(-x, -y + b).absarc(-x + b, -y + b, b, Math.PI, Math.PI * 1.5);
    return new THREE.ShapeGeometry(s, 24);
  }
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
    renderer.setSize(W, H, false);
    dist = H / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.aspect = W / H;
    camera.position.z = dist;
    camera.near = dist * 0.1;
    camera.far = dist + 3000;
    camera.updateProjectionMatrix();
    for (const o of occ) {
      o.mesh.geometry.dispose();
      o.mesh.geometry = outline(o.ph.shape, o.ph.el.offsetWidth, o.ph.el.offsetHeight);
    }
    for (const f of flowers) {
      if (!f.stem) continue;
      // garden stems are planted in the bottom edge of their section
      const plot = f.el.closest('.c3, footer'), r = f.el.getBoundingClientRect();
      const len = plot ? plot.getBoundingClientRect().bottom - 12 - r.top - r.height / 2 : parseFloat(getComputedStyle(f.el).getPropertyValue('--stem')) || 0;
      f.setStem(len / (r.width / 2 || 1));
    }
  }
  resize();
  new ResizeObserver(resize).observe(document.body);
  addEventListener('resize', resize);

  const place = (o, r, z = 0) => o.position.set(r.left + r.width / 2 - W / 2, H / 2 - r.top - r.height / 2, z);
  let lastY = scrollY;
  const darks = [...document.querySelectorAll('.c5, .note')], dusk = new THREE.Color('#8a3a5c'), day = new THREE.Color('#fff');

  return {
    update(t, dt, mouse) {
      if (still) t = 0;
      const vh = innerHeight, dy = scrollY - lastY;
      lastY = scrollY;

      for (const f of flowers) {
        const r = f.el.getBoundingClientRect();
        const reach = f.stem ? 700 : 260;
        const on = r.top < vh + reach && r.bottom > -reach;
        f.root.visible = on;
        if (!on) continue;
        const enter = f.now ? 1 : clamp((vh * 1.02 - r.top) / (vh * 0.42));
        const target = still ? f.max : f.max * smooth(enter);
        f.b += (target - f.b) * (still ? 1 : 1 - Math.exp(-dt * (f.now ? 1.7 : 5)));
        f.bloom(f.b);
        place(f.root, r, f.crown ? -18 : f.z);
        // measured size is at z = 0, so undo the perspective growth
        f.root.scale.setScalar((r.width / 2) * (1 - f.z / dist));
        const sway = Math.sin(t * 0.9 + f.i * 1.7), sway2 = Math.cos(t * 0.7 + f.i);
        if (f.crown) {
          f.head.rotation.set(mouse.y * 0.25 + sway2 * 0.03, mouse.x * 0.3 + sway * 0.04, t * 0.05 + scrollY * 0.0009);
        } else {
          f.head.rotation.set(f.rx + sway * 0.08 + mouse.y * 0.3, f.ry + sway2 * 0.1 + mouse.x * 0.4, f.stem ? sway * 0.05 : scrollY * 0.0012 * (f.i % 2 ? 1 : -1) + f.i);
          if (f.stem) f.root.rotation.z = sway * 0.022;
        }
      }

      for (const { ph, mesh } of occ) {
        const r = (ph.hero ? ph.el : ph.box).getBoundingClientRect();
        mesh.visible = r.top < vh + 200 && r.bottom > -200;
        if (!mesh.visible) continue;
        const h = ph.el.offsetHeight;
        mesh.position.set(r.left + r.width / 2 - W / 2, H / 2 - r.top - h / 2, 0);
        mesh.rotation.set(ph.rx, ph.ry, 0);
      }

      {
        const r = bangleBox.getBoundingClientRect();
        bangles.visible = r.top < vh + 200 && r.bottom > -400;
        if (bangles.visible) {
          const h = bangleBox.firstElementChild.offsetHeight, R = r.width * 0.565;
          const p = still ? 1 : smooth(clamp((vh * 0.95 - r.top - h * 0.4) / (vh * 0.42)));
          bangles.position.set(r.left + r.width / 2 - W / 2, H / 2 - r.top - h * 0.86, 0);
          bangles.scale.setScalar(R);
          bangles.rotation.set(0.2 + mouse.y * 0.15, 0, -0.05 + mouse.x * 0.12);
          bangles.children.forEach((b, i) => {
            const loose = 1 - p;
            b.position.y = b.userData.y - loose * (0.25 + i * 0.2);
            b.rotation.set(Math.sin(i * 2.1 + t * 1.3) * (0.012 + loose * 0.3), t * 0.25 * (i % 2 ? 1 : -1) + p * 3, Math.cos(i * 1.7 + t * 1.1) * (0.012 + loose * 0.3));
          });
        }
      }

      if (N) {
        // dim the drifting petals over dark sections so pale text stays readable
        const night = darks.some((d) => { const r = d.getBoundingClientRect(); return r.top < vh * 0.5 && r.bottom > vh * 0.5; });
        petals.material.color.lerp(night ? dusk : day, 0.08);
        drift.forEach((d, i) => {
          const near = dist / (dist - d.z), span = (H / near) * 1.2;
          d.y += (d.v * dt - dy * 0.35) / span;
          d.y -= Math.floor(d.y);
          dummy.position.set((d.x - 0.5) * (W / near) * 1.15 + Math.sin(t * 0.6 + d.a) * 46, (0.5 - d.y) * span, d.z);
          dummy.rotation.set(t * d.r + d.a, t * d.r * 0.7, d.a + t * 0.3);
          dummy.scale.setScalar(d.s);
          dummy.updateMatrix();
          petals.setMatrixAt(i, dummy.matrix);
        });
        petals.instanceMatrix.needsUpdate = true;
      }
      renderer.render(scene, camera);
    },
  };
}
