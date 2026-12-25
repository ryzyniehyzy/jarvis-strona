// Reżyser sekwencji startowej: oś czasu + prawdziwe statusy komponentów z serwera (nic nie jest udawane).
import { clamp, ease, lerp } from './stage.js';

export const FULL = { power: [0, 1.5], hw: [1.5, 3.5], net: [3.5, 5.5], asm: [5.5, 7.4], sync: [7.4, 9.0], awake: [9.0, 10.4], trans: [10.4, 11.8] };
export const KEYS = ['cpu', 'ollama', 'memory', 'audio', 'engine'];
const LABEL = { cpu: 'CPU MODULES', ollama: 'NEURAL NETWORK', memory: 'MEMORY CORE', audio: 'AUDIO SYSTEM', engine: 'LOCAL AI ENGINE' };
const GOOD = { cpu: 'ONLINE', ollama: 'CONNECTED', memory: 'INITIALIZED', audio: 'READY', engine: 'CONNECTED' };
const BAD = { cpu: 'UNAVAILABLE', ollama: 'OFFLINE', memory: 'ERROR', audio: 'UNAVAILABLE', engine: 'NOT CONNECTED' };

export class Director {
  constructor({ mode = 'full', reduced = false, hour = new Date().getHours() } = {}) {
    const k = mode === 'short' ? .55 : 1; this.k = k; this.reduced = reduced; this.hour = hour;
    this.s = Object.fromEntries(Object.entries(FULL).map(([n, [a, b]]) => [n, [a * k, b * k]]));
    this.t = 0; this.real = {}; this.ready = false; this.readyAt = null; this.released = false; this.held = 0; this.skipT = null; this.pct = 0;
  }
  feed(key, status, detail = '') { if (key === 'ready') this.ready = true; else if (KEYS.includes(key)) this.real[key] = { status, detail }; }
  skip() { if (this.skipT === null && this.t < this.s.trans[0]) this.skipT = this.t; }
  update(dt) {
    const s = this.s, resolved = KEYS.filter(k => this.real[k] && this.real[k].status !== 'pending').length;
    if (this.skipT !== null) { this.t = Math.max(this.t, s.trans[0]); this.released = true; }
    let next = this.t + dt;
    if (!this.released) {
      if (resolved === KEYS.length) { if (this.readyAt === null) this.readyAt = this.held; if ((this.ready || this.held - this.readyAt >= 2.5 || this.t < s.sync[1]) && this.t >= s.sync[0] + 1.5 * this.k) this.released = true; }
      if (!this.released && next > s.sync[1]) { next = s.sync[1]; this.held += dt; }
    }
    this.t = next;
    return { params: this._params(), ui: this._ui(resolved) };
  }
  _p(n) { const [a, b] = this.s[n]; return clamp((this.t - a) / (b - a)); }
  _params() {
    const P = this._p('power'), H = this._p('hw'), N = this._p('net'), A = this._p('asm'), Y = this._p('sync'), W = this._p('awake'), T = this._p('trans'), out = ease(T), sway = this.reduced ? 0 : 1;
    const freeze = W > 0 && W < .3 ? 1 : 0, flash = W >= .3 ? Math.max(0, 1 - (W - .3) / .35) : 0;
    return {
      bootMode: T < .6, galaxy: ease((this.t / this.k - .7) / 1.6) * (W >= .3 ? 1 - .3 * T : 1), warp: 1 - ease(P), logo: ease(A * 1.02), orb: ease((W - .02) / .3), orbA: ease((W - .1) / .22), wire: .32 * ease((W - .4) / .4), ignite: W > .12 ? Math.max(0, W < .32 ? (W - .12) / .2 : 1 - (W - .32) / .4) * (this.reduced ? .3 : .85) : 0,
      sync: this.pct / 100, syncA: ease(Y * 5) * (1 - ease(W * 5)), roll: this.reduced ? 0 : -.35 * (1 - ease((this.t / this.k) / 5)) + .1 * Math.sin(Math.PI * ease(A)),
      seed: clamp(P * 3) * (1 - clamp(H * 3)), sweepT: clamp((this.t / this.k - .4) / 1.4), sweepOut: clamp((this.t / this.k - 1.7) / .5),
      dustA: (.15 + .5 * clamp(P)) * (1 - out), marksA: 0, tickA: ease(Y * 3) * (1 - ease(W * 4)) * .5,
      ringsA: ease((W - .3) / .3) * (1 - out) * .8, ringsSpeed: .25 + A * .9 + Y * .4, ringsOut: out, modulesA: ease(H * 1.6) * (1 - ease(A * 2)) * .28,
      formation: ease(clamp((this.t - (this.s.hw[0] + .5 * this.k)) / (1.6 * this.k))) + ease(A), netReveal: ease(N), netA: ease(N * 2) * (1 - ease(A * 2)) * .35,
      pulsesA: ease(N * 1.5) * (1 - ease((A - .3) * 1.6)), build: A, coreA: ease((W - .25) / .3), glow: lerp(.05 + .85 * ease((W - .1) / .3), .45, out),
      flash: flash * (this.reduced ? .25 : .7), burst: W >= .3 ? clamp((W - .3) / .7) : 0, freeze, pulseHz: .6 + Y, pulseAmp: .02 + .02 * A,
      camZ: lerp(17 - 7.2 * ease(this.t / this.s.asm[1]) - .9 * ease(Y), 4.3, out) + 1.6 * Math.sin(Math.PI * out) * sway - 2.6 * ease((W - .2) / .35) * (1 - out), camSway: .35 * sway * (1 - out), fit: lerp(7.4, 1.8, out)
    };
  }
  _ui(resolved) {
    const s = this.s, t = this.t, at = { cpu: s.hw[0] + .4, ollama: s.net[0] + .5, memory: s.asm[0] + .3, audio: s.asm[0] + 1.1 * this.k, engine: s.sync[0] + .2 };
    const lines = KEYS.map(key => {
      const r = this.real[key], on = t >= at[key];
      let state = !on ? 'hidden' : !r || r.status === 'pending' ? 'pending' : r.status === 'ok' ? 'ok' : r.status === 'warn' ? 'warn' : 'bad';
      const word = state === 'ok' ? GOOD[key] : state === 'warn' ? 'LIMITED' : state === 'bad' ? BAD[key] : 'CHECKING';
      return { key, label: LABEL[key], state, word, detail: r?.detail || '' };
    });
    const Y = this._p('sync'), W = this._p('awake'), T = this._p('trans');
    const real = Math.round(resolved / KEYS.length * 100);
    if (t >= s.sync[0]) this.pct = Math.min(real, Math.max(this.pct, Math.round(ease(Y * 1.1) * 100)));
    const bad = KEYS.some(k => this.real[k] && this.real[k].status === 'bad');
    const complete = resolved === KEYS.length;
    const hi = this.hour < 5 ? 'GOOD EVENING.' : this.hour < 12 ? 'GOOD MORNING.' : this.hour < 18 ? 'GOOD AFTERNOON.' : 'GOOD EVENING.';
    const fade = 1 - ease(T * 2.2);
    return {
      stage: Object.keys(s).filter(n => t >= s[n][0]).pop(), lines, sync: { show: t >= s.sync[0], pct: this.pct, target: real },
      title: ease((W - .3) / .3) * fade,
      sub: { a: ease((W - .5) / .2) * fade, text: bad ? 'SOME SYSTEMS NEED ATTENTION' : complete ? 'ALL SYSTEMS OPERATIONAL' : 'SYSTEMS STILL STARTING', bad: bad || !complete },
      greet: { a: ease((W - .72) / .2) * fade, text: hi + (bad ? ' PARTIAL START. DETAILS IN THE APP.' : complete ? ' SYSTEM IS READY.' : ' FINISHING IN THE BACKGROUND.'), bad },
      uiA: clamp(t * 1.5) * (1 - ease(T * 1.6)), bgA: 1 - ease((T - .15) / .75), rectK: ease(T), hint: this.held > 18 && !this.released, holding: !this.released && t >= s.sync[1], done: T >= 1
    };
  }
}
const s_ = s => s.trans[0] || 1;
