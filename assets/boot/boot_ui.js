// Warstwa DOM animacji startowej: renderer, napisy, pomijanie, przejście rdzenia na pulpit i jego dalsze życie (reakcja na stan AI).
import * as THREE from 'three';
import { Stage, clamp, lerp, defaultParams } from './stage.js';
import { Director } from './director.js';

export function glowTexture(doc) {
  const c = doc.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); if (!g) return null;
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.2, 'rgba(255,255,255,.6)'); gr.addColorStop(.55, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}

export function mountCore(opts = {}) {
  const win = opts.win || window, doc = win.document, $ = s => doc.querySelector(s);
  const raf = opts.raf || (f => win.requestAnimationFrame(f)), now = opts.now || (() => win.performance.now());
  const canvas = $('#stage3d'), boot = $('#boot'), body = doc.body;
  const mobile = win.innerWidth < 760, hc = win.navigator.hardwareConcurrency || 8, quality = mobile ? 0 : hc <= 4 ? 1 : 2;
  const reduced = !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let mode = opts.mode || 'full'; if (reduced && mode === 'full') mode = 'short';
  const finishDom = () => { boot.style.display = 'none'; body.classList.remove('booting'); body.classList.add('app-in'); canvas.classList.add('post'); try { win.sessionStorage.setItem('booted', '1'); } catch (e) {} };

  let renderer;
  try { renderer = opts.createRenderer ? opts.createRenderer(canvas) : new THREE.WebGLRenderer({ canvas, alpha: true, antialias: quality > 1, powerPreference: 'high-performance' }); }
  catch (e) {  // brak WebGL: bez animacji 3D, spokojny zamiennik CSS
    finishDom(); $('#coreSlot')?.classList.add('nogl'); return { setState() {}, setLevel() {}, feed() {}, skip() {}, replay() {}, fallback: true };
  }
  let dpr = Math.min(win.devicePixelRatio || 1, quality === 2 ? 1.75 : 1.25);
  renderer.autoClear = false; renderer.setPixelRatio(dpr); renderer.setSize(win.innerWidth, win.innerHeight, false);
  const stage = new Stage({ quality, glow: opts.glow !== undefined ? opts.glow : glowTexture(doc) });
  let director = null, booting = false, last = now(), frames = 0, slow = 0, acc = 0, visibleDrawn = false, shown = {};

  const lineBox = $('#bLines'), rows = {};
  const row = key => { if (rows[key]) return rows[key]; const d = doc.createElement('div'); d.className = 'bline'; d.innerHTML = '<i></i><span class="bl"></span><b class="bw"></b><small class="bd"></small>'; lineBox.appendChild(d); return rows[key] = d; };
  const set = (el, prop, val) => { const k = el.id + prop + el.className; if (shown[k] !== val) { shown[k] = val; el[prop] = val; } };
  function paint(ui) {
    ui.lines.forEach(l => { const d = row(l.key); d.className = 'bline ' + l.state; d.querySelector('.bl').textContent = l.label + ':'; d.querySelector('.bw').textContent = l.word; d.querySelector('.bd').textContent = l.detail; });
    const s = row('sync'); s.className = 'bline ' + (ui.sync.show ? (ui.sync.pct >= 100 ? 'ok' : 'pending') : 'hidden'); s.querySelector('.bl').textContent = 'SYSTEM SYNCHRONIZATION:'; s.querySelector('.bw').textContent = ui.sync.pct + '%'; s.querySelector('.bd').textContent = '';
    const title = $('#bTitle'), sub = $('#bSub'), greet = $('#bGreet');
    if (!title.dataset.split) { title.dataset.split = '1'; title.setAttribute('aria-label', 'Jarvis'); title.innerHTML = [...'JARVIS'].map(c => '<span aria-hidden="true">' + c + '</span>').join(''); }
    title.style.opacity = ui.title > 0 ? 1 : 0;
    [...title.children].forEach((l, i) => { const a = Math.min(1, Math.max(0, ui.title * 2.1 - i * .2)), e = 1 - Math.pow(1 - a, 3); l.style.opacity = Math.min(e, ui.title * 1.4); l.style.transform = `perspective(500px) translateY(${(1 - e) * 46}px) rotateX(${(1 - e) * -85}deg)`; });
    sub.style.opacity = ui.sub.a; sub.textContent = ui.sub.text; sub.classList.toggle('bad', ui.sub.bad);
    greet.style.opacity = ui.greet.a; greet.textContent = ui.greet.text;
    $('#bLines').style.opacity = Math.min(1, ui.uiA) * (ui.title > .5 ? Math.max(0, 1 - (ui.title - .5) * 2) * .9 + .1 : 1);
    $('#bootui').style.opacity = ui.uiA; $('#bootbg').style.opacity = ui.bgA; $('#bHint').style.display = ui.hint ? 'block' : 'none';
    if (ui.rectK > 0 && body.classList.contains('booting')) { body.classList.remove('booting'); body.classList.add('app-in'); }
  }
  const slotRect = () => { const s = $('#coreSlot'); if (!s) return null; const r = s.getBoundingClientRect(); if (!r.width || !r.height) return null; const box = s.closest('.dash')?.getBoundingClientRect() || r;
    const x = Math.max(r.left, box.left), y = Math.max(r.top, box.top), x2 = Math.min(r.right, box.right), y2 = Math.min(r.bottom, box.bottom);
    return { x: r.left, y: r.top, w: r.width, h: r.height, clip: { x, y, w: x2 - x, h: y2 - y } }; };
  const active = () => !doc.hidden && $('#v-chat')?.classList.contains('on') && !body.classList.contains('drawer');

  function frame() {
    raf(frame); const t = now(), dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t; frames++;
    if (booting) {
      if (frames < 90 && dt > 1 / 33) slow++; if (frames === 90 && slow > 30 && dpr > 1) { dpr = 1; renderer.setPixelRatio(1); renderer.setSize(win.innerWidth, win.innerHeight, false); }
      const { params, ui } = director.update(dt); stage.apply(params); stage.update(dt); paint(ui);
      const W = win.innerWidth, H = win.innerHeight, r = (ui.rectK > 0 && slotRect()) || { x: 0, y: 0, w: W, h: H }, k = ui.rectK;
      stage.render(renderer, lerp(0, r.x, k), lerp(0, r.y, k), lerp(W, r.w, k), lerp(H, r.h, k), H);
      if (ui.done) { booting = false; finishDom(); stage.apply(defaultParams()); opts.onDone?.(); win.dispatchEvent(new win.Event('jarvis-boot-done')); }
      return;
    }
    acc += dt; if (acc < 1 / 30) return; const step = acc; acc = 0;  // po starcie 30 kl./s wystarcza
    const r = active() ? slotRect() : null;
    if (!r) { if (visibleDrawn) { renderer.setScissorTest(false); renderer.clear(); visibleDrawn = false; } return; }
    stage.update(step); stage.render(renderer, r.x, r.y, r.w, r.h, win.innerHeight, r.clip); visibleDrawn = true;
  }

  const api = {
    stage, get booting() { return booting; },
    setState(s) { stage.setState(s); }, setLevel(v) { stage.setLevel(v); },
    feed(key, status, detail) { api.log.push([key, status, detail]); director?.feed(key, status, detail); },
    skip() { director?.skip(); }, log: [],
    replay(m = 'full') { canvas.classList.remove('post'); boot.style.display = ''; body.classList.add('booting'); body.classList.remove('app-in'); start(m); }
  };
  function start(m) {
    director = new Director({ mode: m, reduced }); api.log.forEach(([k, s, d]) => director.feed(k, s, d)); booting = true; frames = 0; slow = 0; shown = {}; stage.apply({ bootMode: true });
  }
  win.addEventListener('resize', () => renderer.setSize(win.innerWidth, win.innerHeight, false));
  doc.addEventListener('keydown', e => { if (booting && (e.key === 'Escape' || e.key === ' ')) { e.preventDefault(); api.skip(); } }, true);
  $('#bSkip').addEventListener('click', () => api.skip());
  if (mode === 'off') { finishDom(); stage.apply(defaultParams()); } else start(mode);
  raf(frame); return api;
}
