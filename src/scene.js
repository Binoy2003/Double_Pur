import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { small, rand } from './petals.js';
import { makeFlower, makeBalloon, loosePetals } from './flowers.js';
import { makeBangles } from './churi.js';
import { makeHeart } from './heart.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x) => x * x * (3 - 2 * x);

// One world unit is one CSS pixel on the z = 0 plane, so 3D objects can be
// pinned to ordinary elements and follow the responsive layout.
export function createScene(canvas, photos, still) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 50, 8000);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
  pm.dispose();

  scene.add(new THREE.HemisphereLight('#fffaf6', '#d79aab', 0.95));
  const key = new THREE.DirectionalLight('#fff4e4', 2.35);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  key.shadow.normalBias = 1.2;
  key.shadow.bias = -0.0006;
  key.shadow.radius = 5;
  key.position.set(-620, 900, 1300);
  const fill = new THREE.DirectionalLight('#dccdf7', 0.55);
  fill.position.set(1, -0.1, 0.8);
  scene.add(key, key.target, fill);

  // Soft shadows that fall on the page itself, behind everything.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ color: '#6b2c4c', opacity: 0.12, depthWrite: false }));
  wall.position.z = -62;
  wall.receiveShadow = true;
  scene.add(wall);

  const items = [...document.querySelectorAll('.f')].map((el, i) => {
    const d = el.dataset, f = d.f === 'balloon' ? makeBalloon() : makeFlower(d.f, 'stem' in d);
    scene.add(f.root);
    return { ...f, el, i, kind: d.f, stem: 'stem' in d, now: 'now' in d, rx: +(d.rx ?? 0), ry: +(d.ry ?? 0), z: +(d.z ?? 0), delay: +(d.delay ?? 0), b: still ? 1 : 0, wait: 0 };
  });

  // Stand-ins for the photos: they write only depth, so flowers pass behind the
  // HTML pictures, and a second layer lets real shadows land on them.
  const occMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const shadeMat = new THREE.ShadowMaterial({ color: '#2a0716', opacity: 0.38, depthWrite: false });
  const occ = photos.map((ph) => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), occMat), veil = new THREE.Mesh(mesh.geometry, shadeMat);
    mesh.renderOrder = -1;
    mesh.castShadow = true;
    veil.position.z = 1.5;
    veil.receiveShadow = true;
    mesh.add(veil);
    scene.add(mesh);
    return { ph, mesh, veil };
  });
  const bangleBox = document.querySelector('[data-bangles]');
  const bangles = makeBangles();
  scene.add(bangles.root);
  if (still) bangles.settle();

  const heartBox = document.getElementById('bunny'), heart = makeHeart();
  scene.add(heart.root);
  let heartSeen = false;

  const N = still ? 0 : small ? 16 : 34, BN = still ? 0 : small ? 50 : 90;
  const dummy = new THREE.Object3D();
  const drift = Array.from({ length: N }, (_, i) => ({ x: rand(i), y: rand(i + 40), z: -140 + rand(i + 80) * 330, s: 15 + rand(i + 3) * 17, v: 22 + rand(i + 6) * 30, a: rand(i + 9) * 6.3, r: 0.35 + rand(i + 12) * 0.8 }));
  const petals = N ? loosePetals(N) : null, burst = BN ? loosePetals(BN) : null;
  if (petals) { petals.castShadow = false; scene.add(petals); }
  if (burst) { burst.visible = false; scene.add(burst); }
  let sparks = null;

  let W = 0, H = 0, dist = 1, quality = 1;
  function outline(kind, w, h) {
    if (kind === 'circle') return new THREE.CircleGeometry(w / 2, 96);
    const s = new THREE.Shape(), x = w / 2, y = h / 2, b = 34, t = kind === 'arch' ? x : b;
    s.moveTo(-x + b, -y).lineTo(x - b, -y).absarc(x - b, -y + b, b, -Math.PI / 2, 0).lineTo(x, y - t).absarc(x - t, y - t, t, 0, Math.PI / 2)
      .lineTo(-x + t, y).absarc(-x + t, y - t, t, Math.PI / 2, Math.PI).lineTo(-x, -y + b).absarc(-x + b, -y + b, b, Math.PI, Math.PI * 1.5);
    return new THREE.ShapeGeometry(s, 24);
  }
  function setRatio() {
    // Sharp on every screen, up to the pixel count of a 4K display.
    const want = clamp(devicePixelRatio, small ? 1 : 1.5, small ? 2 : 2.5);
    renderer.setPixelRatio(Math.min(want, Math.sqrt(8.3e6 / (W * H))) * quality);
    renderer.setSize(W, H, false);
  }
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    dist = H / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.aspect = W / H;
    camera.position.z = dist;
    camera.near = dist * 0.1;
    camera.far = dist + 2500;
    camera.updateProjectionMatrix();
    setRatio();
    wall.scale.set(W * 1.5, H * 1.5, 1);
    const c = key.shadow.camera;
    c.left = -W * 0.62; c.right = W * 0.62; c.top = H * 0.72; c.bottom = -H * 0.72; c.near = 400; c.far = 3200;
    c.updateProjectionMatrix();
    for (const o of occ) {
      o.mesh.geometry.dispose();
      o.mesh.geometry = o.veil.geometry = outline(o.ph.shape, o.ph.el.offsetWidth, o.ph.el.offsetHeight);
    }
    for (const f of items) {
      if (!f.stem) continue;
      // stems are planted in the edge of their section, or just above their caption
      const r = f.el.getBoundingClientRect(), text = f.el.parentElement.querySelector('.t');
      const li = f.el.closest('li'), t = li && text.getBoundingClientRect();
      const ground = !li ? f.el.closest('section, footer').getBoundingClientRect().bottom - 10 : t.left > r.left + r.width / 2 ? li.getBoundingClientRect().bottom - 18 : t.top - 12;
      f.setStem((ground - r.top - r.height / 2) / (r.width / 2 || 1));
    }
  }
  resize();
  new ResizeObserver(resize).observe(document.body);
  addEventListener('resize', resize);
  document.fonts?.ready.then(resize);

  const place = (o, r, z = 0) => o.position.set(r.left + r.width / 2 - W / 2, H / 2 - r.top - r.height / 2, z);
  let lastY = scrollY, wind = 0, frames = 0, slow = 0;

  // build every shader up front so nothing stutters on first scroll
  renderer.compileAsync?.(scene, camera);

  return {
    surprise(r) {
      heart.tap();
      this.celebrate({ left: r.left, width: r.width, top: r.top + r.height * 0.55 });
    },
    celebrate(r) {
      if (!burst) return;
      const x = r.left + r.width / 2 - W / 2, y = H / 2 - r.top;
      sparks = Array.from({ length: BN }, (_, i) => {
        const a = rand(i + performance.now() % 97) * Math.PI * 2, v = 180 + rand(i + 5) * 520;
        return { x, y, z: 30, vx: Math.cos(a) * v * 0.8, vy: 420 + rand(i + 2) * 620, vz: (rand(i + 7) - 0.4) * 380, s: 14 + rand(i) * 16, a, life: 0 };
      });
      burst.visible = true;
    },
    update(t, rawDt, mouse) {
      const dt = rawDt || 0.016;
      if (still) t = 0;
      // Drop resolution only when the device cannot keep up.
      if (!still && rawDt < 0.049) {
        frames++; slow += rawDt;
        if (frames === 80) { if (slow / 80 > 0.024 && quality > 0.5) { quality *= 0.82; setRatio(); } frames = slow = 0; }
      }
      const vh = innerHeight, dy = scrollY - lastY;
      lastY = scrollY;
      wind += (clamp(dy / 60, -1, 1) - wind) * (1 - Math.exp(-dt * 6));

      for (const f of items) {
        const r = f.el.getBoundingClientRect(), reach = f.stem ? 560 : 140;
        const on = r.top < vh + reach && r.bottom > -reach && r.width > 0;
        f.root.visible = on;
        if (!on) continue;
        const seen = f.now || r.top + r.height * 0.4 < vh * 0.92;
        f.wait = seen ? f.wait + dt : 0;
        const target = seen && (still || f.wait > f.delay) ? 1 : f.b > 0.5 && r.top < vh ? 1 : 0;
        f.b += (target - f.b) * (still ? 1 : 1 - Math.exp(-dt * (target ? 1.35 : 4)));
        f.bloom(f.b, t + f.i, wind);
        place(f.root, r, f.z);
        // measured size is at z = 0, so undo the perspective growth
        f.root.scale.setScalar((r.width / 2) * (1 - f.z / dist));
        const s1 = Math.sin(t * 0.8 + f.i * 1.7), s2 = Math.cos(t * 0.63 + f.i);
        const mx = mouse.x * 0.35, my = mouse.y * 0.25;
        if (f.kind === 'crown') {
          f.head.rotation.set(my + s2 * 0.035, mx + s1 * 0.05, t * 0.035 + scrollY * 0.0006);
          f.head.scale.setScalar(0.75 + 0.25 * f.b);
        } else if (f.kind === 'balloon') {
          const rise = still ? 1 : smooth(clamp((vh * 1.15 - r.top) / (vh * 0.8)));
          f.root.position.y += s1 * r.width * 0.09 - (1 - rise) * vh * 0.7;
          f.head.rotation.set(s2 * 0.06 + wind * 0.2, t * 0.12 + f.i, s1 * 0.07 + wind * 0.12);
        } else {
          f.head.scale.setScalar(0.62 + 0.38 * f.b);
          f.head.rotation.set(f.rx + s1 * 0.06 + my + wind * 0.22, f.ry + s2 * 0.08 + mx, f.stem ? s1 * 0.04 : f.i + s2 * 0.05 + (1 - f.b) * 1.2);
          if (f.stem) f.root.rotation.z = s1 * 0.02 + wind * 0.05;
        }
      }

      for (const { ph, mesh } of occ) {
        const r = (ph.fixed ? ph.el : ph.box).getBoundingClientRect();
        mesh.visible = r.top < vh + 200 && r.bottom > -200;
        if (!mesh.visible) continue;
        mesh.position.set(r.left + r.width / 2 - W / 2, H / 2 - r.top - ph.el.offsetHeight / 2, 0);
        mesh.rotation.set(ph.rx, ph.ry, 0);
      }

      const r = bangleBox.getBoundingClientRect(), g = bangles.root;
      g.visible = r.top < vh + 100 && r.bottom > -300;
      if (g.visible) {
        const h = bangleBox.firstElementChild.offsetHeight;
        g.position.set(r.left + r.width / 2 - W / 2, H / 2 - r.top - h * 0.8, 0);
        g.scale.setScalar(r.width * 0.55);
        g.rotation.set(0.24 + mouse.y * 0.12, 0, -0.05 + mouse.x * 0.1);
        if (!still) bangles.update(smooth(clamp((vh * 0.98 - r.top - h * 0.35) / (vh * 0.42))), t, dt, clamp(dy / 40, -1, 1));
      }

      const hr = heartBox.getBoundingClientRect();
      heart.root.visible = hr.top < vh + 200 && hr.bottom > -200;
      if (heart.root.visible) {
        // gather once it is well in view, scatter again only after it leaves
        heartSeen = heartSeen || hr.top + hr.height * 0.35 < vh;
        place(heart.root, hr);
        heart.root.position.y += hr.width * 0.055;
        heart.root.scale.setScalar(hr.width * 0.41);
        heart.update(heartSeen, t, dt, mouse, wind, still);
      } else heartSeen = false;

      if (petals) {
        drift.forEach((d, i) => {
          const near = dist / (dist - d.z), span = (H / near) * 1.2;
          d.y += (d.v * dt - dy * 0.35) / span;
          d.y -= Math.floor(d.y);
          dummy.position.set((d.x - 0.5) * (W / near) * 1.15 + Math.sin(t * 0.6 + d.a) * 50, (0.5 - d.y) * span, d.z);
          dummy.rotation.set(Math.sin(t * d.r + d.a) * 1.3, t * d.r * 0.8, d.a + Math.sin(t * d.r) * 0.8);
          dummy.scale.setScalar(d.s);
          dummy.updateMatrix();
          petals.setMatrixAt(i, dummy.matrix);
        });
        petals.instanceMatrix.needsUpdate = true;
      }
      if (sparks) {
        sparks.forEach((p, i) => {
          const drag = Math.exp(-dt * 1.7);
          p.life += dt;
          p.vx = p.vx * drag + Math.sin(t * 2 + p.a) * 3; p.vz *= drag;
          p.vy = Math.max(-150, p.vy - 620 * dt);
          p.x += p.vx * dt; p.y += p.vy * dt + dy; p.z += p.vz * dt;
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.a + t * 2.2, p.a * 2 + t * 1.6, p.a);
          dummy.scale.setScalar(p.s * clamp((7 - p.life) * 1.5));
          dummy.updateMatrix();
          burst.setMatrixAt(i, dummy.matrix);
        });
        burst.instanceMatrix.needsUpdate = true;
        if (sparks[0].life > 7) { sparks = null; burst.visible = false; }
      }
      renderer.render(scene, camera);
    },
  };
}
