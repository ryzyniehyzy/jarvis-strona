// Scena 3D: rdzeń J.A.R.V.I.S. i elementy sekwencji startowej. Tylko linie, punkty i sprite'y - lekkie dla GPU.
import * as THREE from 'three';
import { BALL, logoPoints } from './logo_points.js';

// Rój cząstek: galaktyka spiralna -> logo -> kula. Całość liczy karta graficzna.
const SWARM_V = `
attribute vec3 aLogo; attribute vec3 aOrb; attribute vec4 aR;
uniform float uT, uLogo, uOrb, uBurst, uSize, uWarp; varying vec3 vC; varying float vA;
uniform vec3 uA, uB, uCc; uniform vec3 uBall;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
void main() {
  vec3 g = position; float r = length(g.xz); g.xz = rot(uT * (.55 / (.6 + r * .22)) + uWarp * 2.) * g.xz; g.yz = rot(1.02) * g.yz; g.xy = rot(-.28) * g.xy;
  float k = smoothstep(aR.x * .55, aR.x * .55 + .45, uLogo);
  vec3 l = aLogo + vec3(0., 0., sin(uT * 1.6 + aR.y * 6.28) * .035);
  vec3 p = mix(g, l, k); float mid = k * (1. - k) * 4.;
  p.xy = rot(mid * (1.1 + aR.y * .9)) * p.xy; p.z += mid * (aR.z - .5) * 2.4;
  float o = smoothstep(aR.y * .5, aR.y * .5 + .5, uOrb);
  vec3 q = aOrb; q.xz = rot(uT * .32) * q.xz; q *= 1. + .035 * sin(uT * 2. + aR.x * 20.);
  vec3 toward = mix(p, uBall, smoothstep(0., .5, o)); p = mix(toward, q, smoothstep(.45, 1., o));
  p += normalize(aOrb + .001) * uBurst * (1.5 + aR.z * 7.5);
  float h = clamp(mix(r / 7.5, .5 - p.y * .42 + p.x * .1, k), 0., 1.);
  vC = h < .5 ? mix(uA, uB, h * 2.) : mix(uB, uCc, h * 2. - 1.);
  vA = (.42 + .58 * aR.w) * (1. - uBurst * uBurst) * mix(1., .38, k) * mix(1., 1.5, o);
  vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (.8 + aR.w * 1.9) * mix(1., .62, k) * mix(1., .8, o) / max(.6, -mv.z);
}`;
const SWARM_F = `
precision mediump float; varying vec3 vC; varying float vA; uniform float uAlpha;
void main() { float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., 0., d); gl_FragColor = vec4(mix(vC, vec3(1.), a * a * .55), pow(a, 1.5) * vA * uAlpha); }`;
// Szklana kula z płynącą plazmą
const ORB_V = `varying vec3 vN, vP, vO; void main() { vO = position; vN = normalize(normalMatrix * normal); vec4 m = modelViewMatrix * vec4(position, 1.); vP = m.xyz; gl_Position = projectionMatrix * m; }`;
const ORB_F = `
precision highp float; varying vec3 vN, vP, vO; uniform float uT, uAlpha, uEnergy, uIgnite; uniform vec3 uA, uB, uCc;
float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return noise(p) * .55 + noise(p * 2.1 + 3.) * .3 + noise(p * 4.3 + 7.) * .15; }
void main() {
  vec3 n = normalize(vN), v = normalize(-vP); float nv = max(dot(n, v), 0.), rim = pow(1. - nv, 2.4);
  vec3 q = vO * .85 + vec3(0., uT * .1, uT * .06); float a = fbm(q), w = fbm(q + vec3(a * 2.2, a * 1.4 - uT * .05, a));
  float fold = .5 + .5 * sin(w * 15. + a * 5. + uT * .55), silk = pow(fold, 5.);  // jedwabne, płynne smugi
  float g = clamp(.5 - n.y * .62 + n.x * .3 + (w - .5) * .7, 0., 1.);
  vec3 c = g < .5 ? mix(uA, uB, g * 2.) : mix(uB, uCc, g * 2. - 1.);
  float shade = .34 + .66 * max(dot(n, normalize(vec3(-.35, .6, .72))), 0.);
  c *= shade * (.72 + .4 * fold); c += mix(c, uA, .5) * silk * (.4 + uEnergy) * nv;
  c += uA * rim * 1.1; vec3 l = normalize(vec3(-.55, .75, .65)); float s = max(dot(reflect(-l, n), v), 0.);
  c += vec3(1.) * (pow(s, 46.) * .85 + pow(s, 7.) * .12); c = mix(c, vec3(1.), uIgnite);
  gl_FragColor = vec4(c, uAlpha * clamp(.78 + rim * .4, 0., 1.));
}`;

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
export const lerp = (a, b, k) => a + (b - a) * k;
export const STATES = {
  idle: { color: 0x5aa9ff, spin: .25, pulse: .5, orbit: .2, wave: .025 },
  listening: { color: 0x63d8e8, spin: .45, pulse: 1.2, orbit: .35, wave: .06 },
  thinking: { color: 0x9db8ff, spin: 1.4, pulse: 1.8, orbit: 1.3, wave: .045 },
  working: { color: 0x5fd3a2, spin: 1.0, pulse: 1.1, orbit: .9, wave: .035 },
  speaking: { color: 0x86c5ff, spin: .5, pulse: 2.4, orbit: .4, wave: .09 },
  error: { color: 0xff6b7d, spin: .2, pulse: 3, orbit: .15, wave: .05 }
};
export const defaultParams = () => ({ bootMode: false, dustA: 0, sweepT: 0, sweepOut: 1, seed: 0, marksA: 0, tickA: 0, ringsA: 0, ringsSpeed: .3, ringsOut: 0, modulesA: 0, formation: 0,
  netReveal: 0, netA: 0, pulsesA: 0, build: 1, coreA: 1, glow: .45, flash: 0, burst: 0, freeze: 0, pulseHz: .5, pulseAmp: .03, camZ: 4.3, camSway: 0, fit: 1.62, galaxy: 0, logo: 1, orb: 1, orbA: 1, wire: .16, ignite: 0, sync: 0, syncA: 0, warp: 0, roll: 0 });

let SEED = 7;
const rnd = () => (SEED = (SEED * 16807) % 2147483647) / 2147483647;
const rand = (a, b) => a + (b - a) * rnd();

export class Stage {
  constructor({ quality = 2, glow = null } = {}) {
    SEED = 7;
    this.q = quality; this.p = defaultParams(); this.t = 0; this.state = 'idle'; this.level = 0;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(50, 1, .1, 100); this.scene.add(this.camera);
    this.tint = new THREE.Color(STATES.idle.color); this.base = new THREE.Color(0x3f8cff); this.mats = []; this.glowTex = glow;
    this._dust(); this._sweeps(); this._marks(); this._rings(); this._modules(); this._network(); this._core(); this._swarm(); this._haze(); this._orb(); this._fx();
  }
  _mat(kind, group, alpha = 1, extra = {}) {
    const Cls = kind === 'p' ? THREE.PointsMaterial : kind === 's' ? THREE.SpriteMaterial : THREE.LineBasicMaterial;
    const m = new Cls({ color: 0x3f8cff, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, ...extra });
    this.mats.push({ m, group, alpha }); return m;
  }
  _geo(pts) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return g; }
  _circle(r, n = 96, z = 0) { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; p.push(Math.cos(a) * r, Math.sin(a) * r, z); } return p; }
  _arcs(r, n, gap) { const p = [], k = Math.round(72 / n); for (let i = 0; i < n; i++) { const a0 = i / n * TAU, len = TAU / n * (1 - gap); for (let j = 0; j < k; j++) { const a = a0 + len * j / k, b = a0 + len * (j + 1) / k; p.push(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * r, Math.sin(b) * r, 0); } } return p; }
  _dust() {
    const n = [260, 450, 700][this.q], p = []; for (let i = 0; i < n; i++) p.push(rand(-11, 11), rand(-7, 7), rand(-9, 3));
    this.dust = new THREE.Points(this._geo(p), this._mat('p', 'dust', .55, { size: .035, map: this.glowTex })); this.scene.add(this.dust);
  }
  _sweeps() {
    this.sweeps = [];
    const ns = [26, 44, 64][this.q]; for (let i = 0; i < ns; i++) { const a = i / ns * TAU + rand(-.2, .2); const l = new THREE.Line(this._geo([0, 0, 0, 1, 0, 0]), this._mat('l', 'sweep', .8)); l.userData = { a, d: rand(0, .5), z: rand(-1, 1) }; this.scene.add(l); this.sweeps.push(l); }
  }
  _marks() {
    this.marks = new THREE.Group(); const p = [];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(x * 3.1, y * 2.1, 0, x * 2.7, y * 2.1, 0, x * 3.1, y * 2.1, 0, x * 3.1, y * 1.7, 0);
    this.marks.add(new THREE.LineSegments(this._geo(p), this._mat('l', 'marks', .5)));
    const t = []; for (let i = 0; i < 120; i++) { const a = i / 120 * TAU, r0 = 2.62, r1 = i % 10 ? 2.68 : 2.76; t.push(Math.cos(a) * r0, Math.sin(a) * r0, 0, Math.cos(a) * r1, Math.sin(a) * r1, 0); }
    this.tick = new THREE.LineSegments(this._geo(t), this._mat('l', 'tick', .45)); this.marks.add(this.tick);
    this.marks.position.z = -7; this.camera.add(this.marks);
  }
  _rings() {
    this.rings = [];
    [[1.55, 6, .25, .2, .1], [1.8, 3, .45, 1.15, .2], [2.05, 12, .35, -.9, .5], [2.3, 2, .2, .5, -.7], [2.55, 24, .5, .08, 0]].forEach(([r, n, gap, rx, ry], i) => {
      const g = new THREE.Group(); g.rotation.set(rx, ry, 0); const s = new THREE.LineSegments(this._geo(this._arcs(r, n, gap)), this._mat('l', 'rings', .55 - i * .05)); g.add(s);
      g.userData = { s, v: (i % 2 ? -1 : 1) * (.35 + i * .08), r }; this.scene.add(g); this.rings.push(g);
    });
  }
  _modules() {
    const n = [14, 22, 30][this.q]; this.modules = [];
    for (let i = 0; i < n; i++) {
      const type = ['cpu', 'chip', 'ring'][i % 3], p = [], s = rand(.14, .28);
      const sq = (r) => p.push(-r, -r, 0, r, -r, 0, r, -r, 0, r, r, 0, r, r, 0, -r, r, 0, -r, r, 0, -r, -r, 0);
      if (type === 'ring') { const c = this._circle(s, 20); for (let j = 0; j + 3 < c.length; j += 3) p.push(...c.slice(j, j + 6)); sq(s * .35); }
      else { sq(s); sq(s * (type === 'cpu' ? .55 : .75)); for (let k = -2; k <= 2; k++) { const u = k * s * .36; p.push(u, s, 0, u, s * 1.35, 0, u, -s, 0, u, -s * 1.35, 0, s, u, 0, s * 1.35, u, 0, -s, u, 0, -s * 1.35, u, 0); } }
      const o = new THREE.LineSegments(this._geo(p), this._mat('l', 'modules', .75));
      const a = i / n * TAU + rand(-.2, .2), home = new THREE.Vector3(Math.cos(a) * rand(3.6, 5.6), Math.sin(a) * rand(2.2, 3.4), rand(-2.5, 1.5));
      const u = 1 - 2 * (i + .5) / n, ph = i * 2.39996, mid = new THREE.Vector3(Math.cos(ph) * Math.sqrt(1 - u * u), u, Math.sin(ph) * Math.sqrt(1 - u * u)).multiplyScalar(2.1);
      o.userData = { home, mid, tilt: rand(-.6, .6), type }; this.scene.add(o); this.modules.push(o);
    }
  }
  _network() {
    const extra = [40, 80, 140][this.q], nodes = this.modules.map(m => m.userData.mid.clone());
    for (let i = 0; i < extra; i++) nodes.push(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(1.6, 3.2)));
    const edges = [], seen = new Set();
    nodes.forEach((a, i) => nodes.map((b, j) => [a.distanceTo(b), j]).filter(x => x[1] !== i).sort((x, y) => x[0] - y[0]).slice(0, 3).forEach(([, j]) => { const k = Math.min(i, j) + ':' + Math.max(i, j); if (!seen.has(k)) { seen.add(k); edges.push([a, nodes[j]]); } }));
    edges.sort((x, y) => (x[0].length() + x[1].length()) - (y[0].length() + y[1].length()));
    this.edges = edges; this.net = new THREE.Group();
    const pts = []; edges.forEach(([a, b]) => pts.push(a.x, a.y, a.z, b.x, b.y, b.z));
    this.netLines = new THREE.LineSegments(this._geo(pts), this._mat('l', 'net', .28)); this.net.add(this.netLines);
    this.net.add(new THREE.Points(this._geo(nodes.slice(this.modules.length).flatMap(v => [v.x, v.y, v.z])), this._mat('p', 'net', .8, { size: .07, map: this.glowTex })));
    const np = [60, 110, 170][this.q]; this.pulses = []; for (let i = 0; i < np; i++) this.pulses.push({ e: Math.floor(rnd() * edges.length), t: rnd(), v: rand(.4, 1.3) });
    this.pulseGeo = this._geo(new Array(np * 3).fill(0)); this.net.add(new THREE.Points(this.pulseGeo, this._mat('p', 'pulses', 1, { size: .11, map: this.glowTex }))); this.scene.add(this.net);
  }
  _core() {
    this.core = new THREE.Group(); this.layers = [];
    const add = (obj, at, v, alpha, mat) => { obj.material = mat || obj.material; obj.userData = { at, v, alpha }; this.core.add(obj); this.layers.push(obj); return obj; };
    const wire = (geo, at, v, alpha) => { const e = new THREE.EdgesGeometry(geo); geo.dispose(); return add(new THREE.LineSegments(e, this._mat('l', 'core', alpha)), at, v, alpha); };
    wire(new THREE.IcosahedronGeometry(.34, 0), .05, [.6, .9, 0], 1);
    wire(new THREE.OctahedronGeometry(.52, 0), .2, [-.5, .4, .3], .85);
    wire(new THREE.DodecahedronGeometry(.74, 0), .4, [.2, -.35, .15], .6);
    wire(new THREE.IcosahedronGeometry(1.08, 1), .65, [-.08, .14, 0], .32);
    const np = []; for (let i = 0; i < 90; i++) { const v = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(.55, 1)); np.push(v.x, v.y, v.z); }
    add(new THREE.Points(this._geo(np), this._mat('p', 'core', .9, { size: .06, map: this.glowTex })), .5, [.1, .25, 0], .9);
    const bl = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = a + TAU / 10 * .6; for (const r of [1.14, 1.3]) bl.push(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * r, Math.sin(b) * r, 0); bl.push(Math.cos(a) * 1.14, Math.sin(a) * 1.14, 0, Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0, Math.cos(b) * 1.14, Math.sin(b) * 1.14, 0, Math.cos(b) * 1.3, Math.sin(b) * 1.3, 0, Math.cos(a) * .45, Math.sin(a) * .45, 0, Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0); }
    this.reactor = add(new THREE.LineSegments(this._geo(bl), this._mat('l', 'core', .7)), .75, [0, 0, -.3], .7);
    this.waveN = 128; this.waveGeo = this._geo(this._circle(1.42, this.waveN)); add(new THREE.Line(this.waveGeo, this._mat('l', 'core', .75)), .85, [0, 0, 0], .75);
    [[.9, .3, 0], [1.2, -.4, .5], [1.36, 1.2, -.3]].forEach(([r, rx, ry], i) => { const l = add(new THREE.Line(this._geo(this._circle(r)), this._mat('l', 'core', .45)), .3 + i * .2, [(i - 1) * .3, .3, .2], .45); l.rotation.set(rx, ry, 0); });
    this.glows = [[.9, 1], [2.2, .42], [4.2, .14]].map(([s, a]) => { const sp = new THREE.Sprite(this._mat('s', 'glow', a, { map: this.glowTex })); sp.scale.set(s, s, 1); sp.userData = { s }; this.core.add(sp); return sp; });
    this.scene.add(this.core);
  }
  _swarm() {
    const n = [4500, 9000, 14000][this.q], logo = logoPoints(), P = [], L = [], O = [], R = [];
    for (let i = 0; i < n; i++) {
      const arm = i % 3, u = Math.pow(rnd(), .62), r = .35 + u * 7.4, a = arm / 3 * TAU + r * .62 + (rnd() + rnd() - 1) * (.75 - u * .35), th = (rnd() + rnd() - 1) * (.7 - u * .45);
      P.push(Math.cos(a) * r, th, Math.sin(a) * r);
      const [x, y] = logo[Math.floor(rnd() * logo.length)]; L.push(x * 1.75, y * 1.75, (rnd() - .5) * .26);
      const w = 1 - 2 * (i + .5) / n, ph = i * 2.39996, s = Math.sqrt(1 - w * w), k = rnd() < .8 ? rand(1.16, 1.24) : rand(1.24, 1.55); O.push(Math.cos(ph) * s * k, w * k, Math.sin(ph) * s * k);
      R.push(rnd(), rnd(), rnd(), Math.pow(rnd(), 2));
    }
    const g = this._geo(P); g.setAttribute('aLogo', new THREE.Float32BufferAttribute(L, 3)); g.setAttribute('aOrb', new THREE.Float32BufferAttribute(O, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 4));
    this.pal = { a: new THREE.Color(0x19dcff), b: new THREE.Color(0x2a78ff), c: new THREE.Color(0x7d5cff) };
    this.swU = { uT: { value: 0 }, uLogo: { value: 0 }, uOrb: { value: 0 }, uBurst: { value: 0 }, uSize: { value: 60 }, uWarp: { value: 0 }, uAlpha: { value: 0 }, uA: { value: this.pal.a }, uB: { value: this.pal.b }, uCc: { value: this.pal.c }, uBall: { value: new THREE.Vector3(BALL[0] * 1.75, BALL[1] * 1.75, 0) } };
    this.swarm = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: SWARM_V, fragmentShader: SWARM_F, uniforms: this.swU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); this.swarm.frustumCulled = false; this.scene.add(this.swarm);
    this.syncGeo = this._geo(this._circle(2.35, 160)); this.syncLine = new THREE.Line(this.syncGeo, this._mat('l', 'sync', 1)); this.syncLine.rotation.z = Math.PI / 2; this.syncLine.scale.x = -1;
    for (const k of [1.006, 1.012]) { const l = new THREE.Line(this.syncGeo, this.syncLine.material); l.rotation.copy(this.syncLine.rotation); l.scale.set(-k, k, 1); this.scene.add(l); }
    this.syncBase = new THREE.Line(this._geo(this._circle(2.35, 160)), this._mat('l', 'sync', .16)); this.scene.add(this.syncLine, this.syncBase);
  }
  _haze() {  // poświata jądra galaktyki
    this.haze = [[3.2, .55, 0x19dcff], [7.5, .3, 0x2a78ff], [13, .2, 0x7d5cff]].map(([s, a, c]) => { const m = new THREE.SpriteMaterial({ color: c, map: this.glowTex, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }), sp = new THREE.Sprite(m); sp.scale.set(s, s * .62, 1); sp.userData = { a }; this.scene.add(sp); return sp; });
  }
  _orb() {
    this.orbU = { uT: { value: 0 }, uAlpha: { value: 0 }, uEnergy: { value: 0 }, uIgnite: { value: 0 }, uA: { value: this.pal.a }, uB: { value: this.pal.b }, uCc: { value: this.pal.c } };
    this.orb = new THREE.Mesh(new THREE.SphereGeometry(1, [40, 56, 72][this.q], [28, 40, 52][this.q]), new THREE.ShaderMaterial({ vertexShader: ORB_V, fragmentShader: ORB_F, uniforms: this.orbU, transparent: true, depthWrite: false })); this.orb.renderOrder = -1; this.scene.add(this.orb);
  }
  _fx() {
    this.shock = new THREE.Line(this._geo(this._circle(1, 128)), this._mat('l', 'shock', .9)); this.scene.add(this.shock);
    this.flash = new THREE.Sprite(this._mat('s', 'flash', .9, { map: this.glowTex })); this.scene.add(this.flash);
    this.seed = new THREE.Sprite(this._mat('s', 'seed', 1, { map: this.glowTex })); this.scene.add(this.seed);
  }
  setState(s) { this.state = STATES[s] ? s : 'idle'; }
  setLevel(v) { this.level = clamp((v || 0) * 30); }
  apply(params) { Object.assign(this.p, params); }
  update(dt) {
    const p = this.p, s = STATES[this.state], live = 1 - clamp(p.freeze);
    this.t += dt * live;
    const t = this.t, speak = this.state === 'speaking' ? .5 + .5 * Math.sin(this.t * 11) * Math.sin(this.t * 4.3) : 0, amp = this.state === 'listening' ? this.level : speak;
    this.tint.lerp(p.bootMode ? this.base : new THREE.Color(s.color), Math.min(1, dt * 4));
    const build = clamp(p.build), beat = Math.sin(this.t * TAU * (p.bootMode ? p.pulseHz : s.pulse * .5));
    const T1 = this.tint, hsl = {}; T1.getHSL(hsl);  // paleta: turkus, błękit, fiolet; po starcie przesuwa się z kolorem stanu
    const pa0 = p.bootMode ? [0x19dcff, 0x2a78ff, 0x7d5cff] : this.state === 'idle' ? [0x8fd0f5, 0x2f6fb5, 0x17305c].map(h => new THREE.Color(h)) : [-.06, 0, .1].map(d => new THREE.Color().setHSL((hsl.h + d + 1) % 1, Math.min(.62, Math.max(.45, hsl.s)), [.68, .44, .2][Math.round((d + .06) / .08)]));
    ['a', 'b', 'c'].forEach((k, i) => this.pal[k].lerp(pa0[i], Math.min(1, dt * 3)));
    const S = this.swU, orbK = clamp(p.orb); S.uT.value = this.t; S.uLogo.value = clamp(p.logo); S.uOrb.value = orbK; S.uWarp.value = p.warp; S.uBurst.value = p.bootMode ? ease(p.burst) * (p.burst < 1 ? 1 : 0) : 0; S.uAlpha.value = p.bootMode ? Math.max(clamp(p.galaxy), 0) : .5;
    const O = this.orbU, live2 = p.bootMode ? .6 : s.spin; O.uT.value += dt * live * (.6 + live2 * 1.6); O.uEnergy.value = amp * .9 + (p.bootMode ? p.ignite : 0); O.uIgnite.value = p.ignite; O.uAlpha.value = clamp(p.orbA);
    this.orb.visible = p.orbA > .003; this.orb.scale.setScalar(Math.max(.01, (.16 + .84 * ease(p.orbA)) * (1 + beat * p.pulseAmp + amp * .07)));
    this.orb.position.set(lerp(BALL[0] * 1.75, 0, ease(orbK)), lerp(BALL[1] * 1.75, 0, ease(orbK)), 0); this.orb.rotation.y += dt * .25;
    this.haze.forEach(h => { h.material.opacity = p.bootMode ? h.userData.a * clamp(p.galaxy) * (1 - ease(p.logo * 1.3)) : 0; h.visible = h.material.opacity > .002; });
    this.syncGeo.setDrawRange(0, Math.round(161 * clamp(p.sync)));
    const groups = { dust: p.dustA, sweep: (1 - clamp(p.sweepOut)), marks: p.marksA, tick: p.tickA, rings: p.ringsA, modules: p.modulesA, net: p.netA, pulses: p.pulsesA, core: p.coreA * p.wire, sync: p.syncA, glow: clamp(p.glow), shock: p.burst > 0 && p.burst < 1 ? 1 - p.burst : 0, flash: p.flash, seed: p.seed };
    this.mats.forEach(({ m, group, alpha }) => { m.opacity = clamp(groups[group] * alpha); m.color.copy(this.tint); });
    this.layers.forEach(l => { const u = l.userData, k = ease((build - u.at) / .15); l.material.opacity = clamp(p.coreA * p.wire * u.alpha * k); l.visible = k > 0;
      const spin = (p.bootMode ? 1 : s.spin * 2) * dt * live; l.rotation.x += u.v[0] * spin; l.rotation.y += u.v[1] * spin; l.rotation.z += u.v[2] * spin; l.scale.setScalar(.6 + .4 * k); });
    this.core.scale.setScalar(1 + beat * p.pulseAmp + amp * .08);
    this.glows.forEach((g, i) => g.scale.setScalar(g.userData.s * (.75 + .25 * clamp(p.glow)) * (1 + beat * .06 + amp * .25 * (i ? .5 : 1))));
    const w = this.waveGeo.attributes.position, wa = p.bootMode ? .012 : s.wave * (.35 + amp);
    for (let i = 0; i <= this.waveN; i++) { const a = i / this.waveN * TAU, r = 1.42 + wa * (Math.sin(a * 9 + t * 6) + .6 * Math.sin(a * 5 - t * 4)); w.setXY(i, Math.cos(a) * r, Math.sin(a) * r); }
    w.needsUpdate = true;
    this.rings.forEach((g, i) => { g.userData.s.rotation.z += g.userData.v * (p.bootMode ? p.ringsSpeed : s.orbit) * dt * live * 2; g.scale.setScalar(1 + p.ringsOut * (1.4 + i * .2)); });
    const f = clamp(p.formation, 0, 2), o = new THREE.Vector3();
    this.modules.forEach(m => { const u = m.userData; if (f < 1) m.position.lerpVectors(u.home, u.mid, ease(f)); else m.position.lerpVectors(u.mid, o, ease(f - 1));
      m.rotation.z = u.tilt * (1 - clamp(f)) + Math.sin(t * .7 + u.tilt * 9) * .06; m.scale.setScalar(1 - .7 * ease(f - 1)); m.visible = p.modulesA > .001; });
    this.netLines.geometry.setDrawRange(0, Math.floor(clamp(p.netReveal) * this.edges.length) * 2);
    const pa = this.pulseGeo.attributes.position, shown = Math.max(1, Math.floor(clamp(p.netReveal) * this.edges.length));
    this.pulses.forEach((u, i) => { u.t += dt * u.v * live; if (u.t > 1) { u.t -= 1; u.e = (u.e + 17 + i) % shown; } const [a, b] = this.edges[u.e % shown]; pa.setXYZ(i, lerp(a.x, b.x, u.t), lerp(a.y, b.y, u.t), lerp(a.z, b.z, u.t)); });
    pa.needsUpdate = true; this.net.visible = p.netA > .001; this.net.rotation.y = Math.sin(t * .18) * .25;
    this.sweeps.forEach(l => { const u = l.userData, k = ease((p.sweepT - u.d) / .6), a = l.geometry.attributes.position, c = Math.cos(u.a), sn = Math.sin(u.a), r1 = 9 * (1 - k) + .25, r0 = r1 + 2.2 * Math.sin(Math.PI * k); a.setXYZ(0, c * r0, sn * r0, u.z * (1 - k)); a.setXYZ(1, c * r1, sn * r1, u.z * (1 - k)); a.needsUpdate = true; l.visible = k > 0 && k < 1; });
    this.marks.visible = p.marksA > .001 || p.tickA > .001; this.tick.rotation.z = t * .06;
    this.shock.scale.setScalar(.5 + ease(p.burst) * 7); this.flash.scale.setScalar(1 + p.flash * 8);
    this.seed.scale.setScalar(.18 + .1 * Math.sin(this.t * 9) + p.seed * .25);
    this.dust.rotation.y = Math.sin(t * .05) * .12; this.dust.rotation.z = t * .004;
  }
  render(renderer, x, y, w, h, H, clip) {
    if (w < 2 || h < 2) return;
    renderer.setScissorTest(false); renderer.clear();
    renderer.setViewport(x, H - y - h, w, h); const c = clip || { x, y, w, h };
    renderer.setScissor(c.x, H - c.y - c.h, Math.max(0, c.w), Math.max(0, c.h)); renderer.setScissorTest(true);
    const cam = this.camera, aspect = w / h; cam.aspect = aspect; cam.updateProjectionMatrix();
    const z = Math.max(this.p.camZ, this.p.fit / (Math.tan(25 * Math.PI / 180) * aspect));
    cam.position.set(Math.sin(this.t * .25) * this.p.camSway, Math.cos(this.t * .2) * this.p.camSway * .5, z); cam.lookAt(0, 0, 0); cam.rotateZ(this.p.roll || 0);
    if (this.swU) this.swU.uSize.value = Math.max(16, h * .085) * Math.min(2, renderer.getPixelRatio ? renderer.getPixelRatio() : 1) * (this.p.bootMode ? 1 : .8);
    if (!this.p.bootMode && this.swU) this.swU.uAlpha.value = h < 140 ? .22 : .5;  // mała kula: mniej cząstek, czytelniejszy kształt
    renderer.render(this.scene, cam);
  }
}
