// Everything you see: Lucy, her yard, the bowl, the ball, the sky and the camera.
import * as THREE from './lib/three.module.min.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { SIN } from './brain.js';
const U = .52, BALL_R = .15; // one bowl width in body units
const C = (h) => new THREE.Color(h), mix = (a, b, t) => a.clone().lerp(b, t);

// hour, sky top, sky at the horizon, sunlight, sun strength, soft light, soft light strength
const SKY = [[0, '#141a33', '#2c3558', '#9fb2ea', .8, '#7f90c8', 1.3], [5.5, '#1d2444', '#4a4b6e', '#a9b4e2', .8, '#8a96c8', 1.3], [7, '#7fa3c8', '#f3cfae', '#ffd2a1', 1.7, '#e6d6d0', 1.5],
  [9.5, '#6fb0dc', '#dcecef', '#fff1d8', 2.2, '#eaf0f2', 1.75], [16.5, '#6fb0dc', '#dcecef', '#fff1d8', 2.2, '#eaf0f2', 1.75], [19, '#6d83b5', '#f4b98f', '#ffbd84', 1.7, '#e3cbcd', 1.4], [21, '#1d2444', '#4a4b6e', '#a9b4e2', .8, '#8a96c8', 1.3], [24, '#141a33', '#2c3558', '#9fb2ea', .8, '#7f90c8', 1.3]];

export class Yard {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog('#dcecef', 14, 52);
    this.cam = new THREE.PerspectiveCamera(50, 1, .5, 90); this.zoom = 1; this.at = new THREE.Vector3(0, 0, 0);
    this.sun = new THREE.DirectionalLight('#fff', 2); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -.0012; this.sun.shadow.normalBias = .02;
    const s = this.sun.shadow.camera; s.left = -6; s.right = 6; s.top = 6; s.bottom = -6; s.near = 1; s.far = 26;
    this.soft = new THREE.HemisphereLight('#fff', '#9fae84', 1.6); this.scene.add(this.sun, this.sun.target, this.soft);
    this.skyCv = document.createElement('canvas'); this.skyCv.width = 2; this.skyCv.height = 256; this.sky = new THREE.CanvasTexture(this.skyCv); this.sky.colorSpace = THREE.SRGBColorSpace; this.scene.background = this.sky;
    this.ray = new THREE.Raycaster(); this.v = new THREE.Vector3(); this.v2 = new THREE.Vector3(); this.lift = 0; this.ground();
  }

  ground() {
    const n = 30, g = new THREE.PlaneGeometry(90, 90, n * 3, n * 3).rotateX(-Math.PI / 2).toNonIndexed(), p = g.attributes.position, col = new Float32Array(p.count * 3);
    const near = [C('#86ad5b'), C('#7da556'), C('#8fb563')], far = C('#93b878'), h = (x, z) => { const q = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return q - Math.floor(q); };
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), j = .55; p.setX(i, x + (h(x, z) - .5) * j); p.setZ(i, z + (h(z, x) - .5) * j); }
    for (let i = 0; i < p.count; i += 3) {
      const x = p.getX(i), z = p.getZ(i), c = mix(near[Math.floor(h(x, z) * 3)], far, Math.min(1, Math.max(0, (Math.hypot(x, z) - 8) / 20)));
      for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; this.scene.add(m);
  }

  addDog(model, tex) {
    const n = model.vertexCount, d = new DataView(model.vertices), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Uint16Array(n * 2), ji = new Uint8Array(n * 4), wi = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const o = i * 28; for (let k = 0; k < 3; k++) pos[i * 3 + k] = d.getFloat32(o + k * 4, true);
      for (let k = 0; k < 4; k++) { nor[i * 4 + k] = d.getInt8(o + 12 + k); ji[i * 4 + k] = d.getUint8(o + 20 + k); wi[i * 4 + k] = d.getUint8(o + 24 + k); }
      uv[i * 2] = d.getUint16(o + 16, true); uv[i * 2 + 1] = d.getUint16(o + 18, true);
    }
    const g = new THREE.BufferGeometry(), a = (name, arr, s, norm) => g.setAttribute(name, new THREE.BufferAttribute(arr, s, norm));
    a('position', pos, 3); a('normal', nor, 4, true); a('uv', uv, 2, true); a('skinIndex', ji, 4); a('skinWeight', wi, 4, true); g.setIndex(new THREE.BufferAttribute(model.indices, 1));
    tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4;
    const m = this.dog = new THREE.SkinnedMesh(g, new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: '#000', side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }));
    const bones = []; for (let i = 0; i < model.bones; i++) bones.push(new THREE.Bone());
    const sk = new THREE.Skeleton(bones); m.bind(sk, new THREE.Matrix4()); m.bindMode = THREE.DetachedBindMode; m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
    sk.update = () => { // our own player already made the skinning matrices
      const s = this.skin, b = sk.boneMatrices; if (!s) return;
      for (let i = 0; i < model.bones; i++) { const o = i * 12, q = i * 16; for (let c = 0; c < 4; c++) { b[q + c * 4] = s[o + c]; b[q + c * 4 + 1] = s[o + 4 + c]; b[q + c * 4 + 2] = s[o + 8 + c]; b[q + c * 4 + 3] = c === 3 ? 1 : 0; } }
      if (sk.boneTexture) sk.boneTexture.needsUpdate = true;
    };
    this.scene.add(m); this.head = model.bone('head'); this.jaw = model.bone('jaw');
    this.touch = [['hips', .3], ['spine_02', .32], ['neck_01', .28], ['head', .3], ['nose', .18], ['front_lower_L', .16], ['front_lower_R', .16], ['hind_shin_L', .18], ['hind_shin_R', .18]].map(([b, r]) => [model.bone(b), r]);
  }

  async addProps(load) {
    const L = new GLTFLoader(), parse = async f => (await L.parseAsync(await load(f), '')).scene;
    const [yard, bowl] = await Promise.all([parse('assets/yard.glb'), parse('assets/bowl.glb')]), done = new Map();
    yard.traverse(o => {
      if (!o.isMesh) return; const m = o.material, id = m.name; if (!done.has(id)) done.set(id, new THREE.MeshLambertMaterial({ color: m.color }));
      o.material = done.get(id); const back = o.name.startsWith('hills') || o.name.startsWith('far'); o.receiveShadow = !back; o.castShadow = !back && !/stones|stems/.test(o.name);
    });
    this.scene.add(yard);
    const g = this.bowl = new THREE.Group(); this.bowlMat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); this.kibble = [];
    const list = []; bowl.traverse(o => { if (o.isMesh) list.push(o); });
    for (const o of list) { o.material = this.bowlMat; o.castShadow = o.name === 'SM_Bowl'; o.receiveShadow = true; g.add(o); if (o.name.startsWith('Kibble')) { o.geometry.computeBoundingSphere(); o.userData.c = o.geometry.boundingSphere.center.clone(); this.kibble.push(o); } else if (o.name === 'SM_Pizza') this.pizza = o; }
    this.kibble.sort((a, b) => a.name < b.name ? -1 : 1);
    this.pool = new THREE.Mesh(new THREE.CircleGeometry(.4 * U, 12).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#4a90b8' })); this.pool.receiveShadow = true;
    const glint = new THREE.Mesh(new THREE.CircleGeometry(.075 * U, 7).scale(1.5, .55, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#b9dfee' })); glint.position.set(-.13 * U, .003, .16 * U); this.pool.add(glint); g.add(this.pool);
    g.visible = false; this.scene.add(g);
    const b = new THREE.SphereGeometry(BALL_R, 16, 11).toNonIndexed(), p = b.attributes.position, col = new Float32Array(p.count * 3), pink = C('#b23a52'), cream = C('#f6ede0');
    for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; for (let k = 0; k < 3; k++) (Math.abs(y) < BALL_R * .13 ? cream : pink).toArray(col, (i + k) * 3); }
    b.setAttribute('color', new THREE.BufferAttribute(col, 3)); b.computeVertexNormals(); this.ball = new THREE.Mesh(b, new THREE.MeshLambertMaterial({ vertexColors: true })); this.ball.castShadow = true; this.ball.visible = false; this.scene.add(this.ball);
  }
  bowlTexture(t) { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; this.bowlMat.map = t; this.bowlMat.needsUpdate = true; }

  daylight(hour) {
    let i = 0; while (i < SKY.length - 2 && hour >= SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], t = Math.min(1, Math.max(0, (hour - a[0]) / (b[0] - a[0])));
    const c = k => mix(C(a[k]), C(b[k]), t), n = k => a[k] + (b[k] - a[k]) * t, k = this.skyCv.getContext('2d'), g = k.createLinearGradient(0, 0, 0, 256), low = c(2);
    g.addColorStop(0, '#' + c(1).getHexString()); g.addColorStop(.5, '#' + low.getHexString()); g.addColorStop(1, '#' + low.getHexString()); k.fillStyle = g; k.fillRect(0, 0, 2, 256); this.sky.needsUpdate = true;
    this.scene.fog.color.copy(low); this.sun.color.copy(c(3)); this.sun.intensity = n(4); this.soft.color.copy(c(5)); this.soft.intensity = n(6);
    const dark = Math.min(1, Math.max(0, (2.2 - n(4)) / 1.4)); if (this.dog) this.dog.material.emissive.setRGB(.10 * dark, .11 * dark, .15 * dark); // a little light of her own, so her face reads at night
    const day = Math.min(1, Math.max(0, (hour - 6) / 14)), night = hour < 6 || hour > 20; this.sunDir = new THREE.Vector3(night ? -.45 : .75 - 1.5 * day, night ? 1 : .55 + .6 * Math.sin(Math.PI * day), .55).normalize();
  }

  size(w, h) { this.w = w; this.h = h; this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.aim(0, null, true); }

  // Stands in front of the fence line and turns with her; a narrow screen looks through a taller lens so she always fits.
  aim(dt, b, now) {
    this.near = now ? 1 : (this.near || 1) + ((b && b.asleep ? 1.3 : 1) - (this.near || 1)) * (1 - Math.exp(-1.2 * dt)); const zoom = this.zoom * this.near, dist = 8.2 / zoom, wide = 3.15 / this.cam.aspect; this.cam.fov = Math.min(58, Math.max(34, 2 * Math.atan(wide / 2 / 8.2) * 180 / Math.PI));
    if (b) { const bx = b.bowlOn ? (b.x * 3 + b.bowlX) / 4 : b.ballOn && !b.ballCarried ? (b.x * 2 + b.ballX) / 3 : b.x; this.goal = [bx * .92, b.y / SIN * .55]; }
    const g = this.goal || [0, 0], k = now ? 1 : 1 - Math.exp(-2.6 * dt); this.at.x += (g[0] - this.at.x) * k; this.at.z += (g[1] - this.at.z) * k;
    const tall = this.cam.aspect < 1; this.cam.position.set(this.at.x * .93, (tall ? 3.4 : 2.7) / Math.sqrt(zoom), this.at.z + dist); this.cam.lookAt(this.at.x, tall ? 1.45 : .95, this.at.z); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }

  world(k, i, mx, my, mz, out) { const o = i * 12; return out.set(k[o] * mx + k[o + 1] * my + k[o + 2] * mz + k[o + 3], k[o + 4] * mx + k[o + 5] * my + k[o + 6] * mz + k[o + 7], k[o + 8] * mx + k[o + 9] * my + k[o + 10] * mz + k[o + 11]).applyMatrix4(this.dog.matrixWorld); }
  screen(p) { const q = this.v2.copy(p).project(this.cam); return [(q.x + 1) / 2 * this.w, (1 - q.y) / 2 * this.h]; }

  frame(b, dt) {
    const d = this.dog, z = b.y / SIN; this.skin = b.anim.skin; this.lift += ((b.held ? .4 : 0) - this.lift) * (1 - Math.exp(-14 * dt)); d.position.set(b.x, this.lift, z); d.rotation.y = b.yaw; d.updateMatrixWorld();
    this.bowl.visible = b.bowlOn;
    if (b.bowlOn) {
      this.bowl.position.set(b.bowlX, 0, b.bowlY / SIN); const e = 1 - b.bowlFill, q = Math.max(0, (e * 7 - 1) / 6), gone = Math.round(this.kibble.length * q), w = b.bowlWater;
      this.pizza.visible = !w && e < .1; this.kibble.forEach((o, i) => { o.visible = !w && i >= gone; if (o.visible) o.position.set(-o.userData.c.x * .12 * q, -.135 * U * q, -o.userData.c.z * .12 * q); });
      this.pool.visible = w && b.bowlFill > .02; this.pool.position.y = .021 + (.165 - .021) * b.bowlFill;
    }
    const s = this.ball; s.visible = b.ballOn;
    if (b.ballOn) {
      s.scale.setScalar(b.ballCarried ? .78 : 1);
      if (b.ballCarried) this.world(b.anim.skin, this.jaw, 0, .605, .93, s.position);
      else { s.position.set(b.ballX, BALL_R + b.ballH + (b.ballHeld ? .35 : 0), b.ballY / SIN); const vx = b.ballVX, vz = b.ballVY / SIN, v = Math.hypot(vx, vz); if (v > .01 && !b.ballHeld) s.rotateOnWorldAxis(this.v.set(vz / v, 0, -vx / v), v * dt / BALL_R); }
    }
    this.aim(dt, b); this.sun.target.position.set(this.at.x, 0, this.at.z - 1); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 13);
    this.r.render(this.scene, this.cam);
  }
  headOnScreen(b) { const p = this.world(b.anim.global, this.head, 0, 0, 0, this.v); p.y += .3; const a = this.screen(p); p.y += 1; const c = this.screen(p); return [a[0], a[1], Math.abs(a[1] - c[1])]; }

  aimRay(x, y) { this.ray.setFromCamera({ x: x / this.w * 2 - 1, y: 1 - y / this.h * 2 }, this.cam); return this.ray.ray; }
  // The finger on the ground, as [x, z]; null when it points above the horizon.
  floor(x, y, up = 0) { const r = this.aimRay(x, y); if (r.direction.y > -.02) return null; const t = (up - r.origin.y) / r.direction.y; return [r.origin.x + r.direction.x * t, r.origin.z + r.direction.z * t]; }
  hitDog(x, y, b) { const r = this.aimRay(x, y); return this.touch.some(([i, s]) => r.distanceSqToPoint(this.world(b.anim.global, i, 0, 0, 0, this.v)) < s * s); }
  hitBall(x, y, b) { return b.ballOn && !b.ballCarried && this.aimRay(x, y).distanceSqToPoint(this.ball.position) < .34 * .34; }
}
