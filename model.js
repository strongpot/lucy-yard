// Lucy's mesh, skeleton and clips (assets/dog.bin) and the player that blends between them. Ported from Home Pup.
export const TRS = 10;

export class PetModel {
  constructor(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf); let p = 0;
    const i32 = () => { p += 4; return v.getInt32(p - 4, true); }, i16 = () => { p += 2; return v.getInt16(p - 2, true); };
    const str = () => { const n = u8[p++]; let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[p + i]); p += n; return s; };
    this.vertexCount = i32(); this.indexCount = i32(); this.bones = i32(); const clips = i32();
    this.vertices = buf.slice(p, p += this.vertexCount * 28);
    this.indices = new Uint16Array(buf.slice(p, p += this.indexCount * 2)); if (this.indexCount % 2) p += 2;
    this.boneName = []; this.parent = []; this.inverseBind = new Float32Array(this.bones * 16);
    for (let i = 0; i < this.bones; i++) {
      this.boneName.push(str()); this.parent.push(i16());
      for (let k = 0; k < 16; k++, p += 4) this.inverseBind[i * 16 + k] = v.getFloat32(p, true);
    }
    this.clips = {};
    for (let i = 0; i < clips; i++) {
      const name = str(), loop = u8[p++] !== 0, frames = i16(), n = frames * this.bones * TRS;
      this.clips[name] = { name, loop, frames, data: new Int16Array(buf.slice(p, p += n * 2)) };
    }
  }
  bone(n) { const i = this.boneName.indexOf(n); if (i < 0) throw new Error(n); return i; }

  sample(c, frame, out) {
    frame = Math.max(0, Math.min(c.frames - 1, frame));
    const f = Math.floor(frame), g = Math.min(f + 1, c.frames - 1), t = frame - f, w = this.bones * TRS, a = f * w, b = g * w, d = c.data;
    for (let i = 0; i < w; i++) { const k = i % TRS, s = k < 3 ? 1 / 16383 : k < 7 ? 1 / 32767 : 1 / 8191; out[i] = (d[a + i] + (d[b + i] - d[a + i]) * t) * s; }
    for (let i = 3; i < w; i += TRS) norm(out, i);
  }

  // Local TRS to global 3x4 rows (g) and skinning 3x4 rows (skin).
  matrices(q, g, skin) {
    const m = this._m || (this._m = new Float32Array(12)), ib = this.inverseBind;
    for (let i = 0; i < this.bones; i++) {
      const o = i * TRS, x = q[o + 3], y = q[o + 4], z = q[o + 5], w = q[o + 6], sx = q[o + 7], sy = q[o + 8], sz = q[o + 9];
      m[0] = (1 - 2 * (y * y + z * z)) * sx; m[1] = 2 * (x * y - z * w) * sy; m[2] = 2 * (x * z + y * w) * sz; m[3] = q[o];
      m[4] = 2 * (x * y + z * w) * sx; m[5] = (1 - 2 * (x * x + z * z)) * sy; m[6] = 2 * (y * z - x * w) * sz; m[7] = q[o + 1];
      m[8] = 2 * (x * z - y * w) * sx; m[9] = 2 * (y * z + x * w) * sy; m[10] = (1 - 2 * (x * x + y * y)) * sz; m[11] = q[o + 2];
      const p = this.parent[i] * 12, h = i * 12, b = i * 16;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++)
        g[h + r * 4 + c] = p < 0 ? m[r * 4 + c] : g[p + r * 4] * m[c] + g[p + r * 4 + 1] * m[4 + c] + g[p + r * 4 + 2] * m[8 + c] + (c === 3 ? g[p + r * 4 + 3] : 0);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++)
        skin[h + r * 4 + c] = g[h + r * 4] * ib[b + c * 4] + g[h + r * 4 + 1] * ib[b + c * 4 + 1] + g[h + r * 4 + 2] * ib[b + c * 4 + 2] + g[h + r * 4 + 3] * ib[b + c * 4 + 3];
    }
  }
}

function norm(q, i) {
  const l = Math.hypot(q[i], q[i + 1], q[i + 2], q[i + 3]); if (l < 1e-6) { q[i + 3] = 1; return; }
  q[i] /= l; q[i + 1] /= l; q[i + 2] /= l; q[i + 3] /= l;
}
function blend(from, to, t) {
  for (let i = 0; i < to.length; i += TRS) {
    let d = 0; for (let k = 3; k < 7; k++) d += from[i + k] * to[i + k]; const s = d < 0 ? -1 : 1;
    for (let k = 0; k < TRS; k++) { const a = from[i + k] * (k >= 3 && k < 7 ? s : 1); to[i + k] = a + (to[i + k] - a) * t; }
    norm(to, i + 3);
  }
}

export const LOOP = 0, ONCE = 1, REVERSE = 2, HOLD = 3;
export class Animator {
  constructor(model) {
    this.model = model; const n = model.bones; this.pose = new Float32Array(n * TRS); this.from = new Float32Array(n * TRS);
    this.global = new Float32Array(n * 12); this.skin = new Float32Array(n * 12); this.clip = null; this.plays = 0;
    this.play('Idle', LOOP, 1, 0); this.update(0);
  }
  play(name, mode, speed, fade) {
    const c = this.model.clips[name]; if (!c) throw new Error('no clip ' + name);
    if (c === this.clip && mode === LOOP && this.mode === LOOP) { this.speed = speed; return; }
    this.from.set(this.pose); this.clip = c; this.mode = mode; this.speed = speed; this.fade = fade; this.fadeT = 0; this.done = false; this.plays++;
    this.frame = mode === REVERSE ? c.frames - 1 : 0;
  }
  hold(name, at, fade) { if (this.mode === HOLD && this.clip.name === name) return; this.play(name, HOLD, 0, fade); this.frame = at; }
  update(dt) {
    const last = this.clip.frames - 1, step = dt * 30 * this.speed;
    if (this.mode === LOOP) { this.frame += step; if (this.frame >= last) this.frame %= last; }
    else if (this.mode === ONCE) { this.frame += step; if (this.frame >= last) { this.frame = last; this.done = true; } }
    else if (this.mode === REVERSE) { this.frame -= step; if (this.frame <= 0) { this.frame = 0; this.done = true; } }
    this.model.sample(this.clip, this.frame, this.pose); this.fadeT += dt;
    if (this.fadeT < this.fade) { const t = this.fadeT / this.fade; blend(this.from, this.pose, t * t * (3 - 2 * t)); }
    this.model.matrices(this.pose, this.global, this.skin);
  }
}
