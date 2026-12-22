// What the dog wants, where she goes and which clip plays. Ported line for line from Home Pup (Brain.java).
// Positions: x is world x, y is world z times SIN, so one body unit is 1 and the app's floor maths still holds.
import { LOOP, ONCE, REVERSE, HOLD } from './model.js';
const TILT = 24 * Math.PI / 180; export const SIN = Math.sin(TILT), COS = Math.cos(TILT), REACH = .86;
export const HEART = 1, FOOD = 2, WATER = 3, PLAY = 4;
const WALK = 0, TROT = 1, RUN = 2;
const S_LOOP = 0, S_ONCE = 1, S_REV = 2, S_GO = 3, S_TURN = 4, S_RUN = 5, S_CHASE = 6;

export class Brain {
  constructor(anim, host, rnd = Math.random) {
    this.anim = anim; this.host = host; this.rnd = rnd; this.jaw = anim.model.bone('jaw');
    this.x = this.y = 0; this.yaw = .6; this.unit = 1; this.minX = this.minY = this.maxX = this.maxY = 0;
    this.food = .8; this.water = .8; this.energy = .9; this.joy = .7;
    this.pace = 1; // 0.5 calm, 1 normal, 1.8 playful
    this.held = this.asleep = false; this.posture = null; // clip that leads into the pose she is in now
    this.sinceUser = 999; this.awakeFor = this.stroke = 0; this.taps = 0; this.tapGap = 9; this.grumpy = 0; this.lastNeed = -60; this.clock = 0;
    this.bowlOn = this.bowlWater = false; this.bowlX = this.bowlY = this.bowlFill = 0; this.bowlSide = 1;
    this.ballOn = this.ballHeld = this.ballCarried = false; this.ballX = this.ballY = this.ballH = this.ballVX = this.ballVY = this.ballVH = this.ballIdle = this.ballSpin = 0;
    this.plan = []; this.cur = null; this.mouth = new Float32Array(2);
  }

  // ---- plan building
  add(kind, clip) { let s = { gait: 0, secs: 0, x: 0, y: 0, speed: 1, t: 0, begun: false }; s.kind = kind; s.clip = clip; this.plan.push(s); return s; }
  loop(c, secs) { this.add(S_LOOP, c).secs = secs; }
  once(c) { this.add(S_ONCE, c); }
  go(gx, gy, gait) { let s = this.add(S_GO, null); s.x = this.cx(gx); s.y = this.cy(gy); s.gait = gait; }
  turn(a) { this.add(S_TURN, null).x = a; }
  then(r) { this.add(S_RUN, null).run = r; }
  pose(c, secs) { this.then(() => this.posture = c); this.once(c); this.loop(c + "_Loop", secs); }
  rise() {
    if (this.posture === null) return;
    let p = this.posture; let s = this.add(S_REV, p); s.speed = 1.35;
    this.then(() => { this.posture = null; this.asleep = false; });
  }
  fresh() { this.plan.length = 0; this.cur = null; this.bowlOn = false; this.ballCarriedDrop(); this.asleep = false; this.rise(); }
  r(a, b) { return a + this.rnd() * (b - a); }
  cx(v) { return Math.max(this.minX, Math.min(this.maxX, v)); }
  cy(v) { return Math.max(this.minY, Math.min(this.maxY, v)); }
  busy() { return this.cur !== null || !!this.plan.length; }

  bounds(x0, y0, x1, y1) {
    this.minX = x0; this.minY = y0; this.maxX = Math.max(x0, x1); this.maxY = Math.max(y0, y1);
    this.x = this.cx(this.x); this.y = this.cy(this.y); this.ballX = this.cx(this.ballX); this.ballY = this.cy(this.ballY);
    if (this.cur !== null && this.cur.kind === S_GO) { this.cur.x = this.cx(this.cur.x); this.cur.y = this.cy(this.cur.y); }
    for (const s of this.plan) if (s.kind === S_GO) { s.x = this.cx(s.x); s.y = this.cy(s.y); }
    if (this.bowlOn) this.lineUp();
  }

  /** Keeps the bowl exactly one reach in front of where he eats, also when his size or the screen changes halfway. */
  lineUp() {
    let walk = this.cur !== null && this.cur.kind === S_GO ? this.cur : null;
    for (const s of this.plan) if (walk === null && s.kind === S_GO) walk = s;
    let reach = REACH * this.unit, lo = this.bowlSide > 0 ? this.minX : this.minX + reach, hi = this.bowlSide > 0 ? this.maxX - reach : this.maxX;
    if (lo > hi) lo = hi = (lo + hi) / 2;                       // too big for the screen: share the overlap
    let at = Math.max(lo, Math.min(hi, walk !== null ? this.bowlX - this.bowlSide * reach : this.x));
    this.bowlY = this.cy(walk !== null ? this.bowlY : this.y); this.bowlX = at + this.bowlSide * reach;
    if (walk !== null) { walk.x = at; walk.y = this.bowlY; } else { this.x = at; this.y = this.bowlY; }
  }

  // ---- needs. Awake: food lasts about 9 h, water 6 h, energy 5 h, mood 7 h.
  needs(dt, sleeping) {
    let k = dt / 3600, slow = sleeping ? .4 : 1;
    this.food = this.c01(this.food - k / 9 * slow); this.water = this.c01(this.water - k / 6 * slow);
    this.energy = this.c01(this.energy + (sleeping ? k / .75 : -k / 5));
    let base = Math.min(this.food, this.water) < .2 ? 1.8 : 1;
    this.joy = this.c01(this.joy - k / 7 * base * slow);
  }
  catchUp(secs) { if (secs > 0) this.needs(Math.min(secs, 86400 * 3), secs > 1800); }
  c01(v) { return Math.max(0, Math.min(1, v)); }
  night() { let h = this.host.hour(); return h >= 22 || h < 7; }

  // ---- main tick
  update(dt) {
    this.clock += dt; this.sinceUser += dt; this.awakeFor -= dt; this.tapGap += dt; this.grumpy -= dt; if (this.tapGap > 2.5) this.taps = 0;
    this.needs(dt, this.asleep);
    this.ball(dt);
    if (this.held) { this.anim.hold("Jump_Up", 22, .18); this.anim.update(dt); return; }
    if (this.stroke > 0) { this.stroke -= dt; this.joy = this.c01(this.joy + dt * .03); }
    let guard = 0;
    while (guard++ < 20) {
        if (this.cur === null) { if (!this.plan.length) this.decide(); this.cur = this.plan.shift(); }
        if (this.cur === null || !this.step(this.cur, dt)) break;
        this.cur = null; dt = 0;
    }
    this.anim.update(dt);
    this.carry();
  }

  step(s, dt) {
    s.t += dt;
    let first = !s.begun; s.begun = true;
    switch (s.kind) {
        case S_RUN: s.run(); return true;
        case S_LOOP:
            if (first) this.anim.play(s.clip, LOOP, 1, s.clip.endsWith("_Loop") ? .15 : .28);
            if (s.clip.startsWith("Sleep")) {
                this.asleep = true;
                if (this.night() ? s.t > 1200 && this.energy > .95 && this.awakeFor > 0 : this.energy > .97 && s.t > s.secs) return true;
                return false;
            }
            if (s.clip === "Eat" || s.clip === "Drink") {
                this.yaw = this.bowlSide * 1.5708; this.bowlX = this.x + this.bowlSide * REACH * this.unit; this.bowlY = this.y; // the bowl belongs to the mouth
                this.bowlFill = Math.max(0, 1 - s.t / s.secs);
                if (s.clip === "Eat") this.food = this.c01(this.food + dt / s.secs * .7); else this.water = this.c01(this.water + dt / s.secs * .8);
            }
            return s.t >= s.secs;
        case S_ONCE: case S_REV:
            if (first) { this.anim.play(s.clip, s.kind === S_ONCE ? ONCE : REVERSE, s.speed, .22); return false; }
            return this.anim.done;
        case S_TURN: {
            let d = this.wrap(s.x - this.yaw);
            if (Math.abs(d) < .04 || s.t > 4) { return true; }
            if (first) this.anim.play("Walk", LOOP, 1.5, .2);
            this.yaw = this.wrap(this.yaw + Math.sign(d) * Math.min(Math.abs(d), 2.6 * dt)); return false;
        }
        case S_GO: return this.walk(s, dt, first, 0);
        case S_CHASE: {
            if (!this.ballOn || this.ballHeld) return s.t > .4;
            let dx = this.ballX - this.x, dz = (this.ballY - this.y) / SIN, d = Math.hypot(dx, dz);
            s.x = this.ballX; s.y = this.ballY;
            s.gait = d > 2.2 * this.unit ? RUN : TROT;
            let slow = Math.hypot(this.ballVX, this.ballVY) < .5 * this.unit;
            if (s.t > 14) return true;
            return this.walk(s, dt, first, REACH) && slow;
        }
    }
    return true;
  }

  /** Moves towards s.x, s.y and stops `stop` body units short of it. */
  walk(s, dt, first, stop) {
    let dx = (s.x - this.x) / this.unit, dz = (s.y - this.y) / (this.unit * SIN), d = Math.hypot(dx, dz) - stop;
    if (d < .05 && d > -.25 && Math.abs(stop === 0 ? 0 : this.wrap(Math.atan2(dx, dz) - this.yaw)) < .25 || s.t > 40) {
        if (stop > 0) this.anim.play("Idle", LOOP, 1, .2);
        return true;
    }
    let gait = s.gait === RUN && d < .8 ? TROT : s.gait;
    let clip = gait === WALK ? "Walk" : gait === TROT ? "Trot" : "Run";
    let rate = gait === WALK ? 1.7 : gait === TROT ? 1.2 : .95, v = (gait === WALK ? .18 : gait === TROT ? .53 : 2.05) * rate;
    this.anim.play(clip, LOOP, rate, .2);
    let want = Math.atan2(dx, dz), diff = this.wrap(want - this.yaw), rateTurn = gait === RUN ? 7 : gait === TROT ? 4.2 : 2.8;
    if (d <= -.25) { // standing on top of it: step back out along the line he is facing
        this.x = this.cx(this.x - Math.sin(this.yaw) * .5 * dt * this.unit); this.y = this.cy(this.y - Math.cos(this.yaw) * .5 * dt * this.unit * SIN);
        if (s.t > 3) return true;
    }
    this.yaw = this.wrap(this.yaw + Math.sign(diff) * Math.min(Math.abs(diff), rateTurn * dt));
    let f = Math.abs(diff) > 1.1 ? 0 : Math.cos(diff);
    let m = Math.min(Math.max(0, d), v * f * dt), l = Math.hypot(dx, dz);
    if (l > 1e-4) { this.x = this.cx(this.x + dx / l * m * this.unit); this.y = this.cy(this.y + dz / l * m * this.unit * SIN); }
    if (stop > 0 && s.t > 9 && d < .5) return true; // ball stuck in a corner
    return false;
  }

  wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

  // ---- free will
  decide() {
    this.rise();
    if (this.posture !== null) { return; }
    let face = ((this.rnd() < .5) ? 1 : -1) * this.r(.35, 1.15);
    if (this.energy < .18 || this.night() && this.awakeFor <= 0) { this.sleep(this.night() || this.energy < .1 ? 1200 : 400); return; }
    let low = Math.min(this.food, this.water);
    if (low < .28 && this.clock - this.lastNeed > 75) {
        this.lastNeed = this.clock; let kind = this.food <= this.water ? FOOD : WATER;
        this.turn(this.r(-.35, .35)); this.then(() => this.host.fx(kind)); this.once("Bark"); this.pose("Sit", 9); return;
    }
    if (this.joy < .3 && this.clock - this.lastNeed > 75) {
        this.lastNeed = this.clock; this.turn(this.r(-.4, .4)); this.then(() => this.host.fx(PLAY)); this.loop("Happy_Pant", 3); this.once("Bark"); return;
    }
    let w = this.rnd() * (6.4 + 1.6 * this.pace);
    if (w < 1.7) { this.turn(face); this.loop("Idle", this.r(8, 22) / this.pace); }
    else if (w < 2.9) { this.turn(face); this.pose("Sit", this.r(12, 35) / this.pace); }
    else if (w < 3.7) { this.turn(face); this.loop("Sniff_Ground", 6.4); this.go(this.x + this.r(-2, 2) * this.unit, this.y + this.r(-.6, .6) * this.unit, WALK); this.loop("Sniff_Ground", 3.2); }
    else if (w < 4.1) { this.loop("Lick", 2.66); this.loop("Idle", this.r(4, 9)); }
    else if (w < 4.6 && this.pace < 1.5) { this.turn(face); this.sleep(this.r(60, 180)); }
    else if (w < 6.2) { let trot = this.rnd() < .55; this.go(this.r(this.minX, this.maxX), this.r(this.minY, this.maxY), trot ? TROT : WALK); this.turn(face); this.loop("Idle", this.r(4, 10) / this.pace); }
    else if (w < 7.0) { this.turn(face); this.loop("Happy_Pant", this.r(4, 8)); }
    else if (w < 7.6 && this.energy > .45) { for (let i = 0; i < 3; i++) this.go(this.r(this.minX, this.maxX), this.r(this.minY, this.maxY), RUN); this.turn(face); this.loop("Happy_Pant", 5); }
    else if (w < 7.9) { this.turn(face); this.once("Jump_Up"); this.loop("Happy_Pant", 3); }
    else this.go(this.r(this.minX, this.maxX), this.y, TROT);
  }

  sleep(secs) { this.pose((this.rnd() < .5) ? "Sleep" : "Sleep_Curled", secs); }

  // ---- the user
  user() { this.sinceUser = 0; this.awakeFor = Math.max(this.awakeFor, 180); }

  tap() {
    this.user(); if (this.grumpy > 0) return;
    this.taps++; this.tapGap = 0;
    if (this.taps >= 7) { this.taps = 0; this.grumpy = 3; this.joy = this.c01(this.joy - .06); this.fresh(); this.turn(0); this.loop("Growl", 3.2); return; }
    this.joy = this.c01(this.joy + .02);
    if (this.asleep) { if (this.taps >= 2) { this.fresh(); this.turn(this.r(-.4, .4)); this.loop("Lick", 1.33); this.loop("Idle", 5); } else this.host.fx(HEART); return; }
    if (this.cur !== null && this.cur.kind <= S_REV && this.taps > 1 && this.plan.length > 0) { this.host.fx(HEART); return; }
    this.host.fx(HEART); this.fresh(); this.turn(this.r(-.3, .3));
    let k = Math.floor(this.rnd() * 4);
    if (k === 0) this.once("Bark"); else if (k === 1) this.loop("Lick", 2.66);
    this.loop("Happy_Pant", 3.5);
  }

  /** Finger rubbing along him. Called for every move. */
  rub() {
    this.user();
    if (this.stroke <= 0) {
        this.host.fx(HEART);
        if (!this.asleep && this.posture !== "Sit") { this.fresh(); this.turn(this.r(-.3, .3)); this.loop("Happy_Pant", 4.5); }
    }
    this.stroke = .9;
  }

  pick() { this.user(); this.plan.length = 0; this.cur = null; this.bowlOn = false; this.ballCarriedDrop(); this.held = true; this.asleep = false; this.posture = null; }
  drag(nx, ny) { this.x = this.cx(nx); this.y = this.cy(ny); }
  drop(speed) {
    this.user(); this.held = false;
    this.anim.play("Jump_Up", ONCE, 1, .05); this.anim.frame = 26;
    let s = { gait: 0, secs: 0, x: 0, y: 0, speed: 1, t: 0, begun: false }; s.kind = S_ONCE; s.begun = true; s.clip = "Jump_Up"; this.cur = s;
    if (speed > 14) { this.joy = this.c01(this.joy - .05); this.loop("Scared", 4); } else this.loop("Happy_Pant", 2.5);
  }

  serve(isWater) {
    this.user(); this.fresh();
    let dir = this.x < (this.minX + this.maxX) / 2 ? 1 : -1;
    this.bowlOn = true; this.bowlWater = isWater; this.bowlFill = 1; this.bowlX = this.cx(this.x + dir * 2.2 * this.unit); this.bowlY = this.cy(this.y + .02 * this.unit);
    if (Math.abs(this.bowlX - this.x) < 1.1 * this.unit) dir = this.bowlX > (this.minX + this.maxX) / 2 ? 1 : -1;
    let d = dir; this.bowlSide = d;
    this.go(this.bowlX - d * REACH * this.unit, this.bowlY, TROT); this.lineUp(); this.turn(d * 1.5708);
    this.loop(isWater ? "Drink" : "Eat", isWater ? 6.4 : 8);
    this.then(() => { this.bowlOn = false; this.joy = this.c01(this.joy + .06); this.host.fx(HEART); });
    this.loop("Lick", 2.66); this.turn(d * .5); this.loop("Happy_Pant", 3);
  }

  /** The user has been away a while: run over and say hello. */
  greet() {
    if (this.night() || this.energy < .2) return;
    this.user(); this.fresh(); this.go((this.minX + this.maxX) / 2, this.y, RUN); this.turn(this.r(-.3, .3)); this.once("Bark"); this.loop("Happy_Pant", 5);
  }

  trick(name) {
    this.user(); this.fresh();
    this.turn(this.r(-.45, .45));
    if (name === "Sleep") this.sleep(300);
    else if (name === "Sit") this.pose("Sit", 20);
    else if (name === "Play_Dead") this.pose("Play_Dead", 9);
    else this.once(name);
    if (name !== "Sleep") { this.joy = this.c01(this.joy + .03); if (name !== "Sit") this.then(() => this.host.fx(HEART)); }
  }

  // ---- ball
  ballOut() {
    this.user(); this.ballOn = true; this.ballHeld = this.ballCarried = false; this.ballVX = this.ballVY = this.ballVH = this.ballH = 0; this.ballIdle = 0;
    this.ballX = this.cx(this.x + (this.x < (this.minX + this.maxX) / 2 ? 1.4 : -1.4) * this.unit); this.ballY = this.cy(this.y + .25 * this.unit);
    this.fresh(); this.turn(Math.atan2(this.ballX - this.x, (this.ballY - this.y) / SIN)); this.loop("Happy_Pant", 6);
  }
  ballAway() { this.ballOn = false; this.ballCarried = this.ballHeld = false; }
  ballGrab() { this.user(); this.ballHeld = true; this.ballCarried = false; this.ballVX = this.ballVY = 0; this.ballH = 0; }
  ballDrag(nx, ny) { this.ballX = this.cx(nx); this.ballY = this.cy(ny); }
  ballThrow(vx, vy) {
    this.user(); this.ballHeld = false; this.ballIdle = 0;
    let max = 11 * this.unit, l = Math.hypot(vx, vy); if (l > max) { vx *= max / l; vy *= max / l; }
    this.ballVX = vx; this.ballVY = vy * .7; this.ballVH = Math.min(3.2, l / this.unit * .35);
    let hx = this.x, hy = this.y;
    this.fresh(); this.add(S_CHASE, null);
    if (Math.floor(this.rnd() * 3) === 0) this.once("Attack");
    this.loop("Sniff_Ground", .7);
    this.then(() => this.ballCarried = this.ballOn && !this.ballHeld && Math.hypot(this.ballX - this.x, (this.ballY - this.y) / SIN) < 1.6 * this.unit);
    this.go(hx, hy, TROT); this.turn(this.r(-.3, .3)); this.then(() => this.ballCarriedDrop());
    this.then(() => { this.joy = this.c01(this.joy + .08); this.energy = this.c01(this.energy - .01); this.host.fx(HEART); }); this.loop("Happy_Pant", 6);
  }
  ballCarriedDrop() { if (this.ballCarried) { this.ballCarried = false; this.ballY = this.cy(this.y + Math.cos(this.yaw) * .9 * this.unit * SIN); this.ballX = this.cx(this.ballX); this.ballH = .35; this.ballVX = this.ballVY = this.ballVH = 0; } }

  ball(dt) {
    if (!this.ballOn || this.ballHeld || this.ballCarried) return;
    this.ballIdle += dt; if (this.ballIdle > 90) { this.ballAway(); return; }
    this.ballX += this.ballVX * dt; this.ballY += this.ballVY * dt; this.ballSpin += this.ballVX * dt;
    if (this.ballX < this.minX || this.ballX > this.maxX) { this.ballX = this.cx(this.ballX); this.ballVX *= -.6; }
    if (this.ballY < this.minY || this.ballY > this.maxY) { this.ballY = this.cy(this.ballY); this.ballVY *= -.6; }
    let k = Math.exp(-1.25 * dt); this.ballVX *= k; this.ballVY *= k;
    this.ballVH -= 9 * dt; this.ballH += this.ballVH * dt; if (this.ballH < 0) { this.ballH = 0; this.ballVH = this.ballVH < -1 ? -this.ballVH * .5 : 0; }
  }

  /** Where a point given in model space lands on screen. */
  project(mx, my, mz, out) {
    let s = Math.sin(this.yaw), c = Math.cos(this.yaw), wx = mx * c + mz * s, wz = -mx * s + mz * c;
    out[0] = this.x + wx * this.unit; out[1] = this.y - (my * COS - wz * SIN) * this.unit;
  }
  carry() {
    let k = this.anim.skin; let o = this.jaw * 12; let my = .655, mz = .86;
    this.project(k[o + 1] * my + k[o + 2] * mz + k[o + 3], k[o + 5] * my + k[o + 6] * mz + k[o + 7], k[o + 9] * my + k[o + 10] * mz + k[o + 11], this.mouth);
    if (this.ballCarried) { this.ballX = this.mouth[0]; this.ballY = this.mouth[1]; this.ballH = 0; }
  }
}
