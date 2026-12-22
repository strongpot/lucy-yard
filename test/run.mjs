// node test/run.mjs skin|options|fuzz|life [seed]  (same checks as Home Pup's Java tests)
import fs from 'fs'; import { PetModel, Animator } from '../model.js'; import { Brain, SIN, REACH, HEART, FOOD, WATER } from '../brain.js';
const f = fs.readFileSync(new URL('../assets/dog.bin', import.meta.url)), m = new PetModel(f.buffer.slice(f.byteOffset, f.byteOffset + f.length)), what = process.argv[2];
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const box = b => b.bounds(-4, -1.35 * SIN, 4, 2 * SIN); let fails = 0; const ok = (n, y, got) => { console.log((y ? 'PASS ' : 'FAIL ') + n + (y ? '' : '  got ' + got)); if (!y) fails++; };
if (what === 'skin') {
  const a = new Animator(m), v = new DataView(m.vertices); let worst = 0, n = 0;
  for (const l of fs.readFileSync(new URL('ref.txt', import.meta.url), 'utf8').trim().split('\n')) { const s = l.split(' '), o = +s[2] * 28; m.sample(m.clips[s[0]], +s[1], a.pose); m.matrices(a.pose, a.global, a.skin); const p = [0, 4, 8].map(k => v.getFloat32(o + k, true)); n++;
    for (let r = 0; r < 3; r++) { let q = 0; for (let k = 0; k < 4; k++) { const b = v.getUint8(o + 20 + k) * 12 + r * 4; q += v.getUint8(o + 24 + k) / 255 * (a.skin[b] * p[0] + a.skin[b + 1] * p[1] + a.skin[b + 2] * p[2] + a.skin[b + 3]); } worst = Math.max(worst, Math.abs(q - s[3 + r])); } }
  ok(`skinning: ${n} points, worst error ${worst.toFixed(5)}`, worst < .004, worst); ok('all 23 clips', Object.keys(m.clips).length === 23, Object.keys(m.clips).length);
}
let hour = 12, fx = []; const dog = () => { fx = []; const b = new Brain(new Animator(m), { hour: () => hour, fx: k => fx.push(k) }, rng(3)); box(b); return b; };
const run = (b, s) => { const c = new Set(); for (let t = 0; t < s; t += .033) { b.update(.033); c.add(b.anim.clip.name); } return c; };
if (what === 'options') {
  let b, s; b = dog(); b.food = .2; b.serve(false); s = run(b, 25); ok('Feed', s.has('Eat') && b.food > .85 && !b.bowlOn, b.food); b = dog(); b.water = .1; b.serve(true); s = run(b, 25); ok('Water', s.has('Drink') && b.water > .85 && !b.bowlOn, b.water);
  for (const [t, c] of [['Sit', 'Sit_Loop'], ['Jump_Up', 'Jump_Up'], ['Bark', 'Bark'], ['Play_Dead', 'Play_Dead_Loop'], ['Sleep', 'Sleep']]) { b = dog(); b.trick(t); s = [...run(b, 12)]; ok('Trick ' + t, s.some(q => q.startsWith(c)) && (t !== 'Sleep' || b.asleep), s); }
  b = dog(); b.ballOut(); ok('Ball out', b.ballOn); b.ballGrab(); b.ballDrag(-1, .2); b.ballThrow(6, -2); let c = false; for (let i = 0; i < 900; i++) { b.update(.033); c ||= b.ballCarried; } ok('Ball fetched and brought back', c && !b.ballCarried && b.ballOn, c); b.ballAway(); ok('Ball away', !b.ballOn);
  b = dog(); b.tap(); s = run(b, 3); ok('Tap', fx.includes(HEART) && s.has('Happy_Pant'), [...s]); b = dog(); b.rub(); s = run(b, 3); ok('Rub', fx.includes(HEART) && s.has('Happy_Pant'), [...s]);
  b = dog(); b.pick(); b.drag(2, .3); run(b, .5); ok('Hold', b.held && b.x === 2 && b.y === .3, b.x); b.drop(0); run(b, 1); ok('Let go', !b.held && Math.abs(b.x - 2) < .03, b.x); b = dog(); b.pick(); run(b, .3); b.drop(30); ok('Shaken', run(b, 4).has('Scared'));
  b = dog(); b.trick('Sleep'); run(b, 6); b.tap(); b.tap(); run(b, 5); ok('Two taps wake her', !b.asleep); b = dog(); for (let i = 0; i < 8; i++) b.tap(); ok('Growl when poked', run(b, 4).has('Growl'));
  for (const k of [FOOD, WATER]) { b = dog(); if (k === FOOD) b.food = .15; else b.water = .15; let y = false; for (let i = 0; i < 9000 && !y; i++) { b.update(.033); y = fx.includes(k) && b.anim.clip.name === 'Bark' && b.anim.frame >= 8.5; } ok((k === FOOD ? 'Hungry' : 'Thirsty') + ' bark', y); }
  b = dog(); b.food = b.water = .9; run(b, 900); ok('Fed: quiet', !fx.includes(FOOD) && !fx.includes(WATER)); hour = 23; b = dog(); run(b, 60); ok('Night: sleeps', b.asleep); hour = 12; b = dog(); b.catchUp(5 * 3600); ok('Five hours away: hungrier', b.food < .75 && b.food > .4, b.food);
  b = dog(); b.greet(); s = run(b, 12); ok('Greets you', s.has('Bark') && s.has('Happy_Pant'), [...s]);
}
const act = (b, r) => { const k = Math.floor(r() * 13); if (k < 3) b.serve(false); else if (k === 3) b.serve(true); else if (k === 4) b.tap(); else if (k === 5) { b.tap(); b.tap(); } else if (k === 6) for (let q = 0; q < 9; q++) b.rub(); else if (k === 7) { b.pick(); b.drag(r() * 12 - 6, r() * 3 - 1.5); } else if (k === 8) b.ballOut(); else if (k === 9) { b.ballOn = true; b.ballThrow(r() * 24 - 12, r() * 12 - 6); } else if (k === 10) b.trick(['Sit', 'Play_Dead', 'Jump_Up', 'Bark', 'Sleep'][Math.floor(r() * 5)]); else if (k === 11) b.greet(); else b.ballAway(); };
if (what === 'fuzz') {
  let meals = 0, bad = 0, out = 0; const s0 = +process.argv[3] || 0;
  for (let n = s0; n < s0 + 80; n++) { const r = rng(n + 99), b = new Brain(new Animator(m), { hour: () => 12, fx() {} }, rng(n)); box(b); let pc = '';
    for (let i = 0; i < 9000; i++) { if (r() < 1 / 110) act(b, r); if (b.held && r() < .05) b.drop(r() * 20); b.update(.033); const c = b.anim.clip.name;
      if (b.bowlOn && /^(Eat|Drink)$/.test(c)) { if (pc !== c) meals++; if (Math.abs(b.bowlX - b.x - b.bowlSide * REACH) + Math.abs(b.bowlY - b.y) + Math.abs(b.yaw - b.bowlSide * 1.5708) > .02) bad++; } pc = c;
      if (!(b.x >= -4.01 && b.x <= 4.01 && b.y >= -1.36 * SIN && b.y <= 2.01 * SIN) || !Number.isFinite(b.yaw + b.food + b.ballX + b.anim.pose[5])) out++; } }
  ok(`fuzz ${s0}: ${meals} meals, bowl misplaced ${bad}, out of the yard or broken numbers ${out}`, meals > 200 && !bad && !out);
}
if (what === 'life') {
  const seed = +process.argv[3] || 1, r = rng(seed), use = {}; let t = 0, next = 60, asleep = 0, jump = 0, fetched = 0, was = false; const b = new Brain(new Animator(m), { hour: () => Math.floor(9 + t / 3600) % 24, fx() {} }, rng(seed * 7)); b.pace = [.5, 1, 1.8][seed % 3]; box(b);
  while (t < 26 * 3600) { const x = b.x, y = b.y; let tele = b.held; if (t > next) { next += r() < .2 ? 1500 + r() * 4000 : 3 + r() * 60; act(b, r); tele = true; } if (b.held && r() < .025) b.drop(r() * 25); b.update(.05); t += .05; if (b.asleep) asleep += .05; if (!tele) jump = Math.max(jump, Math.hypot(b.x - x, (b.y - y) / SIN)); if (b.ballCarried && !was) fetched++; was = b.ballCarried; const c = b.anim.clip.name; use[c] = (use[c] || 0) + .05; }
  ok(`life ${seed} (26 h): asleep ${(asleep / 3600).toFixed(1)} h, fetched ${fetched}, biggest step ${jump.toFixed(2)}, clips seen ${Object.keys(use).length}`, asleep > 5 * 3600 && jump < .2 && fetched > 0, jump);
}
process.exit(fails ? 1 : 0);
