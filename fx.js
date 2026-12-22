// Hearts, thought bubbles and z's, drawn on a flat canvas over the yard. Same shapes as Home Pup.
import { HEART, FOOD, WATER } from './brain.js';
const CREAM = '#f6ede0', CHAR = '#2b2624', TONGUE = '#b23a52', TAU = Math.PI * 2; export const ZZZ = 9;
export class Fx {
  constructor(canvas) { this.c = canvas; this.k = canvas.getContext('2d'); this.bits = []; this.dirty = false; }
  add(kind) {
    if (kind === HEART) for (let i = 0; i < 3; i++) this.put(kind, -.18 + i * .18 + (Math.random() - .5) * .1, -i * .16, 1.3);
    else if (kind === ZZZ) this.put(kind, .05, 0, 2.6);
    else { this.bits = this.bits.filter(b => b.kind === HEART); this.put(kind, 0, 0, 6); }
  }
  put(kind, x, t, life) { if (this.bits.length < 15) this.bits.push({ kind, x, t, life }); }
  // hx, hy: top of her head on screen. u: pixels per body unit there.
  draw(dt, hx, hy, u) {
    if (!this.bits.length && !this.dirty) return; const k = this.k, d = this.c.width / this.c.clientWidth;
    k.setTransform(d, 0, 0, d, 0, 0); k.clearRect(0, 0, this.c.clientWidth, this.c.clientHeight); this.dirty = this.bits.length > 0;
    for (const b of this.bits) b.t += dt; this.bits = this.bits.filter(b => b.t < b.life);
    for (const b of this.bits) {
      if (b.t < 0) continue; const f = b.t / b.life, x = hx + b.x * u; k.globalAlpha = Math.max(0, Math.min(1, b.t * 6, (b.life - b.t) * 3));
      if (b.kind === HEART) { k.fillStyle = TONGUE; heart(k, x + Math.sin(f * 7 + b.x * 9) * u * .04, hy - u * (.1 + .75 * f), u * (.07 + .03 * f)); }
      else if (b.kind === ZZZ) { const z = u * (.13 + .13 * f), zx = x + f * u * .25, zy = hy - u * (.05 + .7 * f); k.font = `700 ${z}px ui-rounded,system-ui,sans-serif`; k.lineWidth = z * .18; k.lineJoin = 'round'; k.strokeStyle = CHAR; k.fillStyle = CREAM; k.strokeText('z', zx, zy); k.fillText('z', zx, zy); }
      else bubble(k, b.kind, x - u * .1, hy - u * .62, u * .3);
    }
    k.globalAlpha = 1;
  }
}
function dot(k, x, y, r) { k.beginPath(); k.arc(x, y, r, 0, TAU); k.fill(); }
function heart(k, x, y, r) { k.beginPath(); k.moveTo(x, y + r); k.bezierCurveTo(x - r * 1.9, y - r * .25, x - r * .85, y - r * 1.35, x, y - r * .4); k.bezierCurveTo(x + r * .85, y - r * 1.35, x + r * 1.9, y - r * .25, x, y + r); k.fill(); }
function bubble(k, kind, x, y, r) {
  const o = r * .07, tail = e => { dot(k, x, y, r + e); dot(k, x + r * .3, y + r * 1.3, r * .2 + e); dot(k, x + r * .1, y + r * 1.72, r * .11 + e); };
  k.fillStyle = CHAR; tail(o); k.fillStyle = CREAM; tail(0);
  if (kind === WATER) { k.fillStyle = '#4f88a3'; k.beginPath(); k.moveTo(x, y - r * .6); k.bezierCurveTo(x + r * .2, y - r * .15, x + r * .45, y, x + r * .42, y + r * .2); k.bezierCurveTo(x + r * .4, y + r * .7, x - r * .4, y + r * .7, x - r * .42, y + r * .2); k.bezierCurveTo(x - r * .45, y, x - r * .2, y - r * .15, x, y - r * .6); k.fill(); }
  else if (kind === FOOD) { k.fillStyle = CHAR; k.save(); k.translate(x, y); k.rotate(-.61); k.fillRect(-r * .35, -r * .13, r * .7, r * .26); for (let i = 0; i < 4; i++) dot(k, (i < 2 ? -1 : 1) * r * .4, (i % 2 ? 1 : -1) * r * .15, r * .19); k.restore(); }
  else { k.fillStyle = TONGUE; dot(k, x, y, r * .5); k.fillStyle = CREAM; k.fillRect(x - r * .49, y - r * .1, r * .98, r * .2); }
}
