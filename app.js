import { TextureLoader } from './lib/three.module.min.js';
import { PetModel, Animator } from './model.js';
import { Brain, SIN, FOOD, WATER } from './brain.js';
import { Yard } from './yard.js';
import { Fx, ZZZ } from './fx.js';

const $ = id => document.getElementById(id), KEY = 'lucy-1', now = () => performance.now() / 1000;
const store = Object.assign({ name: 'Lucy', pace: 1, sound: true, voice: 0, zoom: 1, food: .75, water: .7, energy: .9, joy: .7, time: 0, seen: 0 }, read());
function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
let brain, yard, fx;
function save() {
  if (brain) Object.assign(store, { food: brain.food, water: brain.water, energy: brain.energy, joy: brain.joy, time: Date.now() });
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private mode: she forgets, but still works */ }
}

// ---- her voice: real dogs, CC0 from freesound.org (630648 haulaway, 502655 JovianSounds, 277058 kwahmah_02, 483187 SpaceJoe)
const Voice = {
  ctx: null, buf: [],
  unlock() { // iPhones only allow sound after a touch
    if (!this.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; this.ctx = new A(); }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  },
  async play(i) {
    this.unlock(); if (!this.ctx) return;
    try {
      const b = this.buf[i] || (this.buf[i] = await new Promise(async (ok, no) => this.ctx.decodeAudioData(await (await fetch(`assets/bark_${i + 1}.wav`)).arrayBuffer(), ok, no)));
      if (this.ctx.state !== 'running') return; const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); s.start();
    } catch { /* no sound is better than a stopped dog */ }
  }
};
let needBark = false, needBarkAt = -999, barkedPlay = -1;
function voice() {
  const a = brain.anim; if (a.clip.name !== 'Bark' || a.frame < 8.5 || a.plays === barkedPlay) return; barkedPlay = a.plays;
  if (needBark) { needBark = false; if (now() - needBarkAt < 120) return; needBarkAt = now(); } // asking for food: at most once every two minutes
  if (store.sound) Voice.play(store.voice);
}

// ---- loading, with real progress
const TOTAL = { 'assets/dog.bin': 2834433, 'assets/dog.webp': 405376, 'assets/yard.glb': 300000, 'assets/bowl.glb': 370000, 'assets/bowl.webp': 150000 }, got = {};
async function load(file) {
  const r = await fetch(file); if (!r.ok) throw new Error(file); const parts = [], rd = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got[file] = Math.min(n, TOTAL[file]); progress(); }
  got[file] = TOTAL[file]; progress(); const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
}
function progress() { let a = 0, b = 0; for (const f in TOTAL) { a += got[f] || 0; b += TOTAL[f]; } $('fill').style.transform = `scaleX(${a / b})`; }
async function texture(file) { const url = URL.createObjectURL(new Blob([await load(file)], { type: 'image/webp' })); try { return await new TextureLoader().loadAsync(url); } finally { URL.revokeObjectURL(url); } }

const clock = () => { const d = new Date(), q = new URLSearchParams(location.search).get('hour'); return q === null ? d.getHours() + d.getMinutes() / 60 : +q; };
async function start() {
  $('retry').hidden = true; $('track').hidden = false; $('loadText').textContent = store.name === 'Lucy' ? 'Waking Lucy up' : `Waking ${store.name} up`;
  try { yard = yard || new Yard($('view')); } catch { return failed('This browser has 3D graphics turned off, and she needs them. Try Safari or Chrome.'); }
  try {
    const [bin, coat, bowlTex] = await Promise.all([load('assets/dog.bin'), texture('assets/dog.webp'), texture('assets/bowl.webp'), yard.addProps(load)]);
    const model = new PetModel(bin); yard.addDog(model, coat); yard.bowlTexture(bowlTex); fx = new Fx($('fx'));
    brain = new Brain(new Animator(model), { hour: () => Math.floor(clock()), fx: k => { fx.add(k); if (k === FOOD || k === WATER) needBark = true; } });
  } catch (e) { console.error(e); return failed('She could not be loaded. Check your connection and try again.', true); }
  brain.bounds(-4, -1.35 * SIN, 4, 2 * SIN); brain.x = 0; brain.y = .6 * SIN; brain.pace = store.pace; yard.zoom = store.zoom;
  for (const k of ['food', 'water', 'energy', 'joy']) brain[k] = store[k];
  const away = store.time ? (Date.now() - store.time) / 1000 : 0; brain.catchUp(away); if (away > 1200) brain.greet();
  yard.daylight(clock()); resize(); $('load').hidden = true; $('card').hidden = $('bar').hidden = false; ui(); last = 0; requestAnimationFrame(loop);
  if (!store.seen) { tip('Tap to pet her, or hold to pick her up', 6); store.seen = 1; } save();
}
function failed(text, again) { $('loadText').textContent = text; $('track').hidden = true; $('retry').hidden = !again; }
$('retry').onclick = () => { for (const k in got) delete got[k]; location.reload(); };

// ---- the loop. Sleeping or sitting still needs fewer pictures, which saves battery.
let last = 0, zTimer = 0, uiAt = 0, saveAt = 0, skyAt = 0;
function loop(t) {
  requestAnimationFrame(loop); t /= 1000; if (!last) last = t; let dt = t - last; const c = brain.anim.clip.name;
  const busy = brain.held || brain.ballOn || brain.stroke > 0 || fx.bits.length, fps = busy && !brain.asleep ? 60 : brain.asleep && !brain.held ? 20 : c === 'Idle' || c.endsWith('_Loop') || c === 'Happy_Pant' ? 30 : 60;
  if (dt < 1 / fps - .004) return; last = t;
  if (dt > 2) { brain.catchUp(dt); if (dt > 1200) brain.greet(); yard.daylight(clock()); dt = .05; }
  if (brain.asleep && (zTimer += dt) > 1.7) { zTimer = 0; fx.add(ZZZ); }
  for (let left = Math.min(dt, .25); left > 1e-6; left -= .05) brain.update(Math.min(left, .05));
  voice(); yard.frame(brain, dt); if (fx.bits.length || fx.dirty) fx.draw(dt, ...yard.headOnScreen(brain));
  if (t - uiAt > .5) { uiAt = t; ui(); } if (t - saveAt > 10) { saveAt = t; save(); } if (t - skyAt > 60) { skyAt = t; yard.daylight(clock()); }
}
function resize() { const w = innerWidth, h = innerHeight; if (!w || !h) return; yard.size(w, h); const d = Math.min(2, devicePixelRatio || 1); $('fx').width = Math.round(w * d); $('fx').height = Math.round(h * d); if (fx) fx.dirty = true; }
addEventListener('resize', () => brain && resize()); addEventListener('orientationchange', () => setTimeout(() => brain && resize(), 300));
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); if (brain && brain.held) brain.drop(0); } }); addEventListener('pagehide', save);
$('view').addEventListener('webglcontextlost', e => { e.preventDefault(); save(); $('load').hidden = false; failed('The picture was lost. Reload to bring her back.', true); });

// ---- fingers on the yard: tap, rub, hold to carry, drag and throw the ball
const V = $('view'); let mode = null, sx = 0, sy = 0, off = [0, 0], trail = [], holdT = 0, shake = 0;
const speed = () => { const e = trail[trail.length - 1], s = trail.find(p => e && e[0] - p[0] < .1); if (!e || !s || e[0] - s[0] < .012) return [0, 0]; return [(e[1] - s[1]) / (e[0] - s[0]), (e[2] - s[2]) / (e[0] - s[0])]; };
V.addEventListener('pointerdown', e => {
  Voice.unlock(); if (!brain || mode) return; const x = e.clientX, y = e.clientY; trail = []; shake = 0; sx = x; sy = y;
  if (yard.hitBall(x, y, brain)) mode = 'ball'; else if (yard.hitDog(x, y, brain)) mode = 'dog'; else return;
  mode = { kind: mode, id: e.pointerId }; try { V.setPointerCapture(e.pointerId); } catch { /* already gone */ }
  if (mode.kind === 'ball') { const p = yard.floor(x, y, .3) || [brain.ballX, brain.ballY / SIN]; off = [brain.ballX - p[0], brain.ballY / SIN - p[1]]; brain.ballGrab(); trail.push([now(), brain.ballX, brain.ballY / SIN]); }
  else holdT = setTimeout(() => { if (!mode || mode.rub) return; const p = yard.floor(sx, sy, .8) || [brain.x, brain.y / SIN]; off = [brain.x - p[0], brain.y / SIN - p[1]]; brain.pick(); if (navigator.vibrate) navigator.vibrate(12); }, 320);
});
V.addEventListener('pointermove', e => {
  if (!mode || e.pointerId !== mode.id) return; const x = e.clientX, y = e.clientY;
  if (mode.kind === 'ball' || brain.held) {
    const p = yard.floor(x, y, brain.held ? .8 : .3); if (!p) return; const gx = p[0] + off[0], gz = p[1] + off[1]; trail.push([now(), gx, gz]); if (trail.length > 40) trail.shift();
    if (brain.held) { brain.drag(gx, gz * SIN); const v = speed(); shake = Math.max(shake * .97, Math.hypot(v[0], v[1] * SIN)); } else brain.ballDrag(gx, gz * SIN);
  } else if (mode.rub || Math.hypot(x - sx, y - sy) > 14) { mode.rub = true; clearTimeout(holdT); brain.rub(); }
  if (!mode.rub && !brain.held) { /* small tremble of a holding finger */ } else { sx = x; sy = y; }
});
function up(e) {
  if (!mode || e.pointerId !== mode.id) return; const m = mode; mode = null; clearTimeout(holdT);
  if (m.kind === 'ball') { const v = trail.length && now() - trail[trail.length - 1][0] < .12 ? speed() : [0, 0]; if (Math.hypot(...v) < .6 || e.type === 'pointercancel') { brain.ballHeld = false; brain.ballIdle = 0; brain.ballH = .35; } else brain.ballThrow(v[0], v[1] * SIN); }
  else if (brain.held) brain.drop(shake); else if (!m.rub && e.type === 'pointerup') brain.tap();
}
V.addEventListener('pointerup', up); V.addEventListener('pointercancel', up); V.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => { if (e.target === V) e.preventDefault(); });

// ---- card and buttons
const rows = ['Food', 'Water', 'Energy', 'Mood'].map(n => { const li = document.createElement('li'); li.innerHTML = `<span>${n}</span><i><b></b></i>`; li.setAttribute('aria-label', n); $('needs').append(li); return li; });
function mood() {
  const b = brain; if (b.asleep) return 'Asleep'; if (b.water < .28 && b.water <= b.food) return 'Thirsty'; if (b.food < .28) return 'Hungry';
  return b.energy < .25 ? 'Sleepy' : b.joy < .3 ? 'Wants to play' : b.joy > .75 ? 'Very happy' : 'Content';
}
function put(id, text) { const e = $(id); if (e.textContent !== text) e.textContent = text; }
function ui() {
  [brain.food, brain.water, brain.energy, brain.joy].forEach((v, i) => { rows[i].classList.toggle('low', v < .28); rows[i].querySelector('b').style.transform = `scaleX(${Math.max(.04, v)})`; rows[i].setAttribute('aria-label', `${['Food', 'Water', 'Energy', 'Mood'][i]} ${Math.round(v * 100)} percent`); });
  put('mood', mood()); put('name', store.name); put('ball', brain.ballOn ? 'Tidy ball' : 'Ball');
}
let tipT = 0; function tip(text, secs = 3.5) { put('tip', text); $('tip').hidden = false; clearTimeout(tipT); tipT = setTimeout(() => { $('tip').hidden = true; }, secs * 1000); }
const press = (id, f) => $(id).addEventListener('click', () => { Voice.unlock(); if (brain) { f(); ui(); } });
press('feed', () => brain.serve(false)); press('water', () => brain.serve(true));
press('ball', () => { if (brain.ballOn) brain.ballAway(); else { brain.ballOut(); if (store.seen < 2) { store.seen = 2; tip('Flick the ball to throw it'); } } });
press('tricksBtn', () => $('tricks').showModal());
press('setBtn', () => {
  $('nameIn').value = store.name; $('zoom').value = store.zoom; $('sound').checked = store.sound; pick('pace', store.pace); pick('voice', store.voice); $('voices').disabled = false;
  const alone = navigator.standalone || matchMedia('(display-mode: standalone)').matches, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  $('install').hidden = alone; $('install').textContent = ios ? 'To give her an icon: tap Share in Safari, then Add to Home Screen. Open her from there, so she remembers you.' : 'To give her an icon: open the browser menu, then Add to Home screen.'; $('settings').showModal();
});
function pick(name, v) { for (const r of document.getElementsByName(name)) r.checked = +r.value === v; }
for (const b of document.querySelectorAll('[data-trick]')) b.onclick = () => { $('tricks').close(); brain.trick(b.dataset.trick); };
for (const d of document.querySelectorAll('dialog')) { d.addEventListener('click', e => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) d.close(); } }); d.querySelector('.close').onclick = () => d.close(); d.addEventListener('close', save); }
$('nameIn').oninput = () => { store.name = $('nameIn').value.trim() || 'Lucy'; ui(); }; $('nameIn').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('zoom').oninput = () => { store.zoom = yard.zoom = +$('zoom').value; }; $('sound').onchange = () => { store.sound = $('sound').checked; };
for (const r of document.getElementsByName('pace')) r.onchange = () => { store.pace = brain.pace = +r.value; };
for (const r of document.getElementsByName('voice')) r.onclick = () => { store.voice = +r.value; Voice.play(store.voice); };

if ('serviceWorker' in navigator && (location.protocol === 'https:')) navigator.serviceWorker.register('sw.js').catch(() => {});
start().then(() => { window.lucy = { get brain() { return brain; }, get yard() { return yard; }, store, Voice }; });
