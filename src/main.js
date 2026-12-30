import '@fontsource/leckerli-one/latin-400.css';
import '@fontsource/tiro-bangla/latin-400.css';
import '@fontsource-variable/baloo-da-2/index.css';
import 'lenis/dist/lenis.css';
import './style.css';
import Lenis from 'lenis';

const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => 1 - (1 - x) ** 3;

const start = new Date(2025, 1, 22), now = new Date();
const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - start) / 864e5);
if (days > 0) document.getElementById('days').textContent = days.toLocaleString('en');

// Countdown to 21 July, counted in Bangladesh time (UTC+6, no daylight saving).
const DHAKA = 6 * 36e5;
const cells = Object.fromEntries($$('[data-u]').map((el) => [el.dataset.u, el]));
const bdayLine = document.getElementById('bday-line'), bdayText = bdayLine.textContent;
function countdown() {
  const local = new Date(Date.now() + DHAKA), y = local.getUTCFullYear();
  const today = local.getUTCMonth() === 6 && local.getUTCDate() === 21;
  let next = Date.UTC(y, 6, 21) - DHAKA;
  if (next < Date.now()) next = Date.UTC(y + 1, 6, 21) - DHAKA;
  const s = today ? 0 : Math.floor((next - Date.now()) / 1000);
  const v = { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
  for (const k in v) { const n = k === 'days' ? String(v[k]) : String(v[k]).padStart(2, '0'); if (cells[k].textContent !== n) cells[k].textContent = n; }
  const line = today ? 'It is today. Happy birthday, Mehuli!' : bdayText;
  if (bdayLine.textContent !== line) bdayLine.textContent = line;
}
countdown();
setInterval(countdown, 1000);
document.getElementById('wish').addEventListener('click', (e) => {
  e.currentTarget.textContent = 'Wish sent';
  scene?.celebrate(e.currentTarget.getBoundingClientRect());
});

document.getElementById('bunny').addEventListener('click', (e) => scene?.surprise(e.currentTarget.getBoundingClientRect()));

const lenis = still ? null : new Lenis({ lerp: 0.1, anchors: true });

// Words rise into place as each quote scrolls up the screen.
const quotes = still ? [] : $$('[data-words]').map((el) => {
  const words = el.textContent.trim().split(/\s+/);
  el.replaceChildren(...words.flatMap((w, i) => {
    const s = document.createElement('span');
    s.className = 'w';
    s.textContent = w;
    return i ? [' ', s] : [s];
  }));
  return { el, words: [...el.children], last: -1 };
});

const photos = $$('[data-occ]').map((el, i) => ({ el, box: el.parentElement, shape: el.dataset.occ, dir: el.closest('.flip') ? -1 : 1, fixed: el.dataset.occ === 'circle', rx: 0, ry: 0 }));

const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
if (matchMedia('(hover: hover)').matches) {
  addEventListener('pointermove', (e) => { mouse.tx = e.clientX / innerWidth - 0.5; mouse.ty = e.clientY / innerHeight - 0.5; }, { passive: true });
}

function updatePage() {
  const H = innerHeight;
  mouse.x += (mouse.tx - mouse.x) * 0.06;
  mouse.y += (mouse.ty - mouse.y) * 0.06;
  for (const q of quotes) {
    const r = q.el.getBoundingClientRect();
    if (r.bottom < -200 || r.top > H + 200) continue;
    const p = clamp((H * 0.96 - r.top) / (H * 0.42 + r.height * 0.5));
    if (p === q.last) continue;
    q.last = p;
    q.words.forEach((w, i) => {
      const k = ease(clamp(p * (1 + q.words.length * 0.14) - i * 0.14));
      w.style.opacity = 0.12 + 0.88 * k;
      w.style.transform = k === 1 ? 'none' : `perspective(600px) translateY(${(1 - k) * 34}px) rotateX(${(k - 1) * 70}deg)`;
    });
  }
  if (still) return;
  for (const ph of photos) {
    if (ph.fixed) continue;
    const r = ph.box.getBoundingClientRect();
    if (r.bottom < -200 || r.top > H + 200) continue;
    const enter = ease(clamp((H - r.top) / (H * 0.8)));
    const mid = (r.top + r.height / 2) / H - 0.5;
    ph.ry = ph.dir * (1 - enter) * 0.6 + mouse.x * 0.16;
    ph.rx = clamp(mid, -1, 1) * 0.16 - mouse.y * 0.1;
    ph.el.style.transform = `perspective(1400px) rotateX(${-ph.rx}rad) rotateY(${ph.ry}rad)`;
  }
}

let scene = null;
let prev = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (t - prev) / 1000);
  prev = t;
  lenis?.raf(t);
  updatePage();
  scene?.update(t / 1000, dt, mouse);
}
requestAnimationFrame(frame);

// The page is complete without the 3D layer, so a missing WebGL only loses the flowers.
import('./scene.js')
  .then(({ createScene }) => { scene = createScene(document.getElementById('scene'), photos, still); })
  .catch((e) => console.warn('3D layer unavailable:', e));
