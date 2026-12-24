/* TiltPop: the page. Settings -> layout (engine) -> sheet picture -> 3D table, side view, pages. */
(function () {
  'use strict';
  const E = window.TiltEngine, C = window.TiltCutout, Pdf = window.TiltPdf, Pages = window.TiltPages, $ = id => document.getElementById(id), root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, KEY = 'tiltpop', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const us = /^en-US|^es-US|^en-CA/.test(navigator.language || '');
  const PRESETS = {
    hand: { name: 'Phone in hand', icon: 'phone', D: 40, H: 36, want: 12 }, low: { name: 'Low and close', icon: 'low', D: 32, H: 21, want: 9 }, stand: { name: 'Standing up', icon: 'stand', D: 55, H: 70, want: 16 },
    far: { name: 'Across the table', icon: 'far', D: 95, H: 75, want: 14 }, floor: { name: 'Floor poster', icon: 'floor', D: 150, H: 150, want: 55, tiles: true } };
  const DEF = { D: 40, H: 36, want: 12, paper: us ? 'letter' : 'a4', landscape: false, cols: 1, rows: 1, shadow: true, sun: 48, slen: .95, dark: .55, cut: false, over: .32, pattern: 'squares', campage: true, unit: us ? 'in' : 'cm', preset: 'hand' };
  const EX = [['cat', 'Toy cat'], ['duck', 'Bath duck'], ['cactus', 'Cactus'], ['rocket', 'Rocket'], ['blocks', 'Block house'], ['mug', 'Cocoa mug'], ['grid', 'Test square'], ['photo', 'Photo to clean up']];
  let S = { ...DEF }, theme = root.dataset.theme, pic = null, L = null, cut = null, scene = null, history = [], tab = 1;
  const unitLen = v => S.unit === 'in' ? v / 2.54 : v, fmt = v => E.fmtLen(v, S.unit);

  /* ---------- pictures ---------- */
  function prepare(p) { // p = {key,name,own,src:canvas (cut out),orig,edit}
    const c = p.canvas, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, al = new Uint8Array(c.width * c.height); for (let i = 0; i < al.length; i++) al[i] = d[i * 4 + 3];
    p.aspect = c.width / c.height; p.profile = E.profileOf(al, c.width, c.height); p.foot = E.footOf(al, c.width, c.height); p.mips = E.mips(d, c.width, c.height); return p;
  }
  const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  function toCanvas(img, max) { const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, max / Math.max(w, h)), c = mk(w * k, h * k), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return c; }
  function testSquare() { const N = 840, c = mk(N, N), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const e = (i === 0 || i === 7) && (j === 0 || j === 7); x.fillStyle = e ? '#ff7a1a' : (i + j) % 2 ? '#8fcdf0' : '#fff'; x.fillRect(i * N / 8, j * N / 8, N / 8, N / 8); } x.strokeStyle = '#17324d'; x.lineWidth = 4; for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(i * N / 8, 0); x.lineTo(i * N / 8, N); x.moveTo(0, i * N / 8); x.lineTo(N, i * N / 8); x.stroke(); } x.lineWidth = 20; x.strokeRect(10, 10, N - 20, N - 20); x.beginPath(); x.arc(N / 2, N / 2, N * .25, 0, 7); x.lineWidth = 10; x.stroke(); return c; }
  const exCache = {};
  async function example(key) { if (exCache[key]) return exCache[key]; const c = key === 'grid' ? testSquare() : toCanvas(await image(window.TiltExamples[key]), 1100); return exCache[key] = c; }
  async function pickExample(key, quiet) {
    if (key === 'photo') { const o = await example('photo'); openEditor({ key: 'photo', name: 'Bath duck, cleaned up', orig: o, own: false }); return; }
    const c = await example(key), name = EX.find(e => e[0] === key)[1]; if (!quiet) push(); setPic(prepare({ key, name, own: false, canvas: c }));
  }
  function setPic(p) { pic = p; $('nowname').textContent = p.name; $('nowtag').textContent = p.own ? 'Your picture' : 'Example'; $('nowtag').classList.toggle('own', !!p.own); $('nowtxt').textContent = p.own ? 'Kept in this browser only.' : p.key === 'grid' ? 'From the sweet spot every box must look square. Good for a test print.' : 'A sample to play with. Put your own picture on the table next.'; $('edit').hidden = !p.orig;
    fitInto($('nowpic'), p.canvas, .08); for (const b of $('examples').children) b.setAttribute('aria-pressed', String(b.dataset.k === p.key)); if (S.preset === 'floor') tilesForWant(); if (scene) scene.setPicture(cardCanvas(p.canvas, 512), phoneScreen(p.canvas)); update(); save(); }
  function fitInto(cv, src, pad) { const x = cv.getContext('2d'), k = Math.min(cv.width / src.width, cv.height / src.height) * (1 - 2 * pad); x.clearRect(0, 0, cv.width, cv.height); x.imageSmoothingQuality = 'high'; x.drawImage(src, (cv.width - src.width * k) / 2, (cv.height - src.height * k) / 2, src.width * k, src.height * k); }
  function cardCanvas(src, m) { const k = m / Math.max(src.width, src.height), c = mk(src.width * k, src.height * k), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c; }
  function phoneScreen(src) { const c = mk(320, 674), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 674); g.addColorStop(0, '#9fd6f2'); g.addColorStop(1, '#d9f0fb'); x.fillStyle = g; x.fillRect(0, 0, 320, 674); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(62, 200); x.lineTo(258, 200); x.lineTo(306, 560); x.lineTo(14, 560); x.fill(); const k = Math.min(210 / src.width, 290 / src.height); x.fillStyle = 'rgba(23,50,77,.25)'; x.beginPath(); x.ellipse(180, 486, 84, 18, -.1, 0, 7); x.fill(); x.drawImage(src, 160 - src.width * k / 2, 500 - src.height * k, src.width * k, src.height * k); x.fillStyle = '#17324d'; x.fillRect(0, 610, 320, 64); x.fillStyle = '#fff'; x.beginPath(); x.arc(160, 642, 21, 0, 7); x.fill(); x.fillStyle = '#ff7a1a'; x.beginPath(); x.arc(160, 642, 15, 0, 7); x.fill(); return c; }

  /* ---------- sheet ---------- */
  function drawMarks(x, marks, k, h, ox, oy) { // ox, oy = cm coordinates of the left and bottom edge
    for (const m of marks) { const X = q => (q - ox) * k, Y = q => h - (q - oy) * k; x.setLineDash([]);
      if (m.t === 'text') { x.fillStyle = m.c; x.font = `${m.b ? 700 : 400} ${m.s * k}px Helvetica, Arial, sans-serif`; x.textBaseline = 'alphabetic'; x.fillText(m.v, X(m.x), Y(m.y)); continue; }
      x.beginPath(); m.p.forEach((p, i) => i ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1])));
      if (m.t === 'poly') { x.closePath(); x.fillStyle = m.c; x.fill(); } else { x.strokeStyle = m.c; x.lineWidth = Math.max(.7, m.w * k); x.lineJoin = 'round'; if (m.t === 'dash') x.setLineDash([.28 * k, .16 * k]); x.stroke(); } } x.setLineDash([]); }
  function paintRect(x0, top, w, h, dpc, shadow, now) { const { S, L, pic } = now || job(); const c = mk(w * dpc, h * dpc), x = c.getContext('2d', { willReadFrequently: true }), id = x.createImageData(c.width, c.height); E.paint(id.data, c.width, c.height, x0, top, dpc, L, pic, { shadow, strength: S.dark, pattern: S.pattern }); x.putImageData(id, 0, 0); return c; }
  const job = () => ({ S: { ...S }, L, pic }); // everything one print needs, frozen, so that changes during a long export cannot mix two prints
  const shadowFor = (res, now) => { const { S, L, pic } = now || job(); return S.shadow ? E.shadowMap(L, pic, res) : null; };
  let sheetC = null, hiT = 0, small = false;
  function repaint(lo) {
    const s = L.sheet, big = innerWidth < 900 ? 1250 : 1750, dpc = (lo ? 520 : big) / Math.max(s.w, s.h), base = paintRect(L.left, L.far, s.w, s.h, dpc, shadowFor((lo ? 110 : 190) / Math.max(s.w, s.h)));
    cut = S.cut ? E.cutMap(L, pic, (lo ? 160 : 360) / Math.max(s.w, s.h)) : cut && cutT > 0 ? cut : null; if (!S.cut && cutT <= 0) cut = null;
    const x = base.getContext('2d'); drawMarks(x, E.marks(L, S, null, S.unit), dpc, base.height, L.left, -L.front); sheetC = base; small = lo;
    if (scene) { scene.setTex('sheet', base); if (cut) { const u = new Uint8Array(cut.d.length); for (let i = 0; i < u.length; i++) u[i] = cut.d[i] * 255; scene.setTex('mask', u, cut); } scene.hasMask = !!cut; }
    const f = $('flat'), k = 300 / Math.max(s.w, s.h); f.width = s.w * k; f.height = s.h * k; const y = f.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(base, 0, 0, f.width, f.height); if (S.cut && cut) drawMarks(y, cut.lines.map(p => ({ t: 'dash', p, w: .12, c: '#e0620a' })), k, f.height, L.left, -L.front);
    y.strokeStyle = 'rgba(59,111,150,.55)'; y.lineWidth = 1; for (let i = 1; i < s.cols; i++) { const q = (E.MARGIN + i * s.cw) * k; y.beginPath(); y.moveTo(q, 0); y.lineTo(q, f.height); y.stroke(); } for (let i = 1; i < s.rows; i++) { const q = (E.MARGIN + i * s.ch) * k; y.beginPath(); y.moveTo(0, q); y.lineTo(f.width, q); y.stroke(); }
    wake();
  }
  function update(drag) {
    if (!pic) return; L = E.layout(S, pic); if (scene) scene.setLayout(L, pic.aspect);
    repaint(!!drag); clearTimeout(hiT); if (drag) hiT = setTimeout(() => repaint(false), 170); paintUi();
  }

  /* ---------- 3D view ---------- */
  const v = { e: 1.5, z: 0, zoom: 1, wide: 0, rays: 0, night: theme === 'night' ? 1 : 0, phone: 1 }; let cutT = 0, anim = null, raf = 0, last = 0, mode = 'free', settleT = 0;
  const sweet = () => L.cam.axis, ABOVE = 1.52, ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  function go(to, ms, then) { if (calm) ms = 0; anim = { from: { ...v }, to, t0: performance.now(), ms: ms || 1, then }; wake(); }
  function setMode(m, ms) { mode = m; $('vsetup').setAttribute('aria-pressed', String(m === 'setup')); $('vsweet').classList.toggle('go', m !== 'setup'); if (m === 'sweet') go({ e: 'sweet', z: 0, zoom: 1, wide: 0, rays: 0 }, ms || 1500); else if (m === 'above') go({ e: ABOVE, z: 0, zoom: 1, wide: 0, rays: 0 }, ms || 1300); else if (m === 'setup') go({ e: .42, z: .84, zoom: 1, wide: 1, rays: 1 }, ms || 1600); }
  function freeRect() { const c = $('scene'), W = c.clientWidth, H = c.clientHeight; if (innerWidth < 900) return [.02, 84 / H, .96, 1 - (84 + 148) / H]; const p = innerWidth < 1181 ? 384 : 424, r = innerWidth < 1181 ? 10 : 60; return [p / W, 84 / H, 1 - (p + r) / W, 1 - (84 + 138) / H]; }
  function frame(now) {
    raf = 0; const dt = clamp(now - last, 0, 34); last = now; let more = false;
    if (anim) { const t = clamp((now - anim.t0) / anim.ms, 0, 1), k = ease(t); for (const q in anim.to) { const to = anim.to[q] === 'sweet' ? sweet() : anim.to[q]; v[q] = anim.from[q] + (to - anim.from[q]) * k; } if (t < 1) more = true; else { const f = anim.then; anim = null; if (f) f(); } } else if (mode === 'sweet' && !drag) v.e = sweet();
    const ct = S.cut ? 1 : 0; if (cutT !== ct) { cutT = calm ? ct : clamp(cutT + (ct ? 1 : -1) * dt / 950, 0, 1); if (cutT === 0 && cut) { cut = null; if (scene) scene.hasMask = false; } more = true; }
    const nt = theme === 'night' ? 1 : 0; if (Math.abs(v.night - nt) > .001) { v.night = calm ? nt : clamp(v.night + (nt ? 1 : -1) * dt / 500, 0, 1); more = true; }
    draw(); clearTimeout(settleT); if (more) wake(); else settleT = setTimeout(draw, 150); // one late frame, some browsers drop the last one
  }
  function draw() {
    if (!L) return; if (scene) { const c = $('scene'), r = Math.min(devicePixelRatio || 1, 2), W = Math.round(c.clientWidth * r), H = Math.round(c.clientHeight * r); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } scene.render({ ...v, free: freeRect(), cutT, pad: innerWidth < 900 ? .03 : .05 }); }
    const e = eyeNow(), d = E.distortion(L.cam, e.p, pic.aspect), sw = e.away < .012, pct = sw ? 0 : Math.max(1, Math.round(d * 100)); $('mnum').textContent = pct + ' %'; $('mtxt').textContent = sw ? 'distorted: it stands up!' : 'distorted from here'; $('meter').classList.toggle('sweet', sw);
    const sl = $('swing'); if (document.activeElement !== sl || anim) { sl.value = Math.round(clamp((ABOVE - v.e) / (ABOVE - sweet()), 0, 1) * 1000); } fill(sl);
    root.style.setProperty('--tilt', (Math.sin(v.z) * 5).toFixed(2)); root.style.setProperty('--tip', ((v.e - sweet()) * -2.4).toFixed(2));
  }
  function eyeNow() { if (scene) return scene.eye(v.e, v.z, v.wide); return window.TiltScene.prototype.eye.call({ L }, v.e, v.z, v.wide); }
  let drag = null; const touches = new Map();
  function bindScene() { const c = $('scene');
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); anim = null; if (touches.size === 1) drag = { x: e.clientX, y: e.clientY, e: v.e, z: v.z, moved: 0 }; else { const p = [...touches.values()]; drag = { pinch: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), zoom: v.zoom }; } });
    c.addEventListener('pointermove', e => { if (!drag || !touches.has(e.pointerId)) return; touches.set(e.pointerId, [e.clientX, e.clientY]); if (drag.pinch) { const p = [...touches.values()]; if (p.length > 1) v.zoom = clamp(drag.zoom * Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) / drag.pinch, .6, 3); } else { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 5 && mode !== 'free') { if (mode !== 'setup') mode = 'free'; } v.z = drag.z - dx * .0062; v.e = clamp(drag.e + dy * .0052, .2, ABOVE); } wake(); });
    const up = e => { if (!touches.delete(e.pointerId)) return; if (drag && !drag.pinch && L) { v.z = ((v.z + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; if (eyeNow().away < .085 && mode !== 'setup') { mode = 'sweet'; go({ e: 'sweet', z: 0 }, 260); } } drag = null; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); v.zoom = clamp(v.zoom * Math.exp(-e.deltaY * .004), .6, 3); wake(); }, { passive: false });
    c.addEventListener('keydown', e => { const k = { ArrowLeft: [.09, 0], ArrowRight: [-.09, 0], ArrowUp: [0, .06], ArrowDown: [0, -.06] }[e.key]; if (k) { mode = mode === 'setup' ? mode : 'free'; anim = null; v.z += k[0]; v.e = clamp(v.e + k[1], .2, ABOVE); } else if (e.key === 'Home') setMode('sweet'); else if (e.key === 'End') setMode('above'); else if (e.key === '+' || e.key === '=') v.zoom = clamp(v.zoom * 1.12, .6, 3); else if (e.key === '-') v.zoom = clamp(v.zoom / 1.12, .6, 3); else return; e.preventDefault(); wake(); });
    c.addEventListener('webglcontextlost', e => { e.preventDefault(); }); c.addEventListener('webglcontextrestored', () => { try { scene = new window.TiltScene(c); scene.setPicture(cardCanvas(pic.canvas, 512), phoneScreen(pic.canvas)); update(); } catch (x) { scene = null; $('nogl').hidden = false; } });
    $('swing').addEventListener('input', e => { anim = null; mode = 'free'; $('vsetup').setAttribute('aria-pressed', 'false'); $('vsweet').classList.add('go'); const t = e.target.value / 1000; v.e = ABOVE + (sweet() - ABOVE) * t; v.z *= .8; if (Math.abs(v.z) < .03) v.z = 0; v.wide = 0; v.rays = 0; if (t > .985) { mode = 'sweet'; v.z = 0; } wake(); });
    $('swing').addEventListener('change', () => { if (v.z) go({ z: 0 }, 250); });
    $('vsweet').onclick = () => setMode('sweet'); $('vabove').onclick = () => setMode('above'); $('vsetup').onclick = () => setMode(mode === 'setup' ? 'sweet' : 'setup');
  }

  /* ---------- controls ---------- */
  const fill = r => r.style.setProperty('--v', ((r.value - r.min) / (r.max - r.min) * 100).toFixed(1) + '%');
  const RANGE = { want: [2, 120], H: [10, 250], D: [12, 300] }, toPos = (k, x) => Math.round(1000 * Math.log(x / RANGE[k][0]) / Math.log(RANGE[k][1] / RANGE[k][0])), fromPos = (k, p) => RANGE[k][0] * Math.pow(RANGE[k][1] / RANGE[k][0], p / 1000);
  const nice = x => S.unit === 'in' ? Math.round(x / 2.54 * 10) / 10 * 2.54 : x < 30 ? Math.round(x * 2) / 2 : Math.round(x);
  const VIEW = ['theme'];
  function snap() { return { S: { ...S }, pic }; }
  function push() { history.push(snap()); if (history.length > 60) history.shift(); $('undo').disabled = false; }
  let grp = 0; const pushDrag = () => { const n = Date.now(); if (n - grp > 700) push(); grp = n; };
  function undo() { const h = history.pop(); if (!h) return; const u = S.unit; S = { ...h.S, unit: u }; $('undo').disabled = !history.length; if (h.pic !== pic) setPic(h.pic); else update(); save(); toast('Undone'); }
  function set(o, dragging) { Object.assign(S, o); update(dragging); save(); }
  function tilesForWant() { const t = E.sheetsFor(S, S.want, pic.profile, pic.aspect, 6); if (t) { S.cols = t.cols; S.rows = t.rows; S.landscape = t.landscape; } return t; }
  function preset(k) { push(); const p = PRESETS[k]; Object.assign(S, { D: p.D, H: p.H, want: p.want, preset: k }); if (p.tiles) tilesForWant(); else if (S.cols * S.rows > 1) { S.cols = S.rows = 1; S.landscape = false; } update(); save(); if (mode === 'setup') setMode('setup', 900); }
  function paintUi() {
    for (const k of ['want', 'H', 'D']) { const x = k === 'want' ? L.h : S[k], r = $('r-' + k), n = $('n-' + k); r.min = 0; r.max = 1000; if (document.activeElement !== r || k === 'want') r.value = toPos(k, x); fill(r); if (document.activeElement !== n) n.value = String(+unitLen(x).toFixed(1)); n.nextElementSibling.textContent = S.unit; }
    for (const [k, t] of [['sun', Math.abs(S.sun) < 4 ? 'back' : S.sun > 0 ? 'right' : 'left'], ['slen', Math.round(S.slen * 100) + ' %'], ['dark', Math.round(S.dark * 100) + ' %'], ['over', Math.round(S.over * 100) + ' %']]) { const r = $('r-' + k); r.value = k === 'sun' ? S.sun : S[k] * 100; fill(r); $('o-' + k).textContent = t; }
    $('shadow').checked = S.shadow; $('cut').checked = S.cut; $('campage').checked = S.campage; $('g-shadow').classList.toggle('off', !S.shadow); $('g-cut').classList.toggle('off', !S.cut); for (const i of $('g-shadow').querySelectorAll('input')) i.disabled = !S.shadow; $('r-over').disabled = !S.cut;
    seg('pattern', S.pattern); seg('paper', S.paper); seg('dir', S.landscape ? '1' : '0'); $('cols').textContent = S.cols; $('rows').textContent = S.rows; for (const b of document.querySelectorAll('.steps button')) { const n = S[b.dataset.t] + +b.dataset.d; b.disabled = n < 1 || n > 6; }
    for (const b of $('presets').children) b.setAttribute('aria-pressed', String(b.dataset.k === S.preset)); $('unit').firstChild.textContent = S.unit === 'in' ? 'inch' : 'cm'; $('nominal').textContent = S.unit === 'in' ? '4 inch' : '10 cm'; $('meas').placeholder = S.unit === 'in' ? '4' : '10'; $('meas').nextElementSibling.textContent = S.unit;
    const s = L.sheet, n = s.cols * s.rows, note = $('fitnote'); note.textContent = ''; note.classList.remove('warn'); const add = t => note.append(t), btn = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.onclick = f; note.append(' ', b); };
    if (L.limited) { note.classList.add('warn'); add(`Shown ${fmt(L.h)} tall: the most that fits on ${n === 1 ? 'one sheet' : n + ' sheets'} from here.`); const t = E.biggerPrint(S, S.want, pic.profile, pic.aspect, 6); if (t) btn(`Use ${t.cols * t.rows} sheets for ${fmt(t.h)}`, () => { push(); set({ cols: t.cols, rows: t.rows, landscape: t.landscape }); }); else { add(' For a taller one, raise the lens or move it closer.'); btn('Keep this height', () => { push(); set({ want: L.h }); }); } }
    else if (L.elevation < 24) { note.classList.add('warn'); add('Very low camera: strong effect, but the smallest move of the phone shows.'); } else if (L.elevation > 62) { note.classList.add('warn'); add('Very high camera: easy to hit, but the object looks less upright.'); }
    else if (S.D > 80) add('Far away works best: even two eyes are fooled a little more easily.'); else add(`Fits. The print is ${fmt(L.len)} long for an object ${fmt(L.h)} tall.`);
    const f = $('facts'); f.textContent = ''; for (const [a, b] of [['Object looks', fmt(L.h) + ' tall'], ['Lens above the table', fmt(S.H)], ['Lens to the paper edge', fmt(L.paperDist)], ['Pages', n + (n > 1 ? ` sheets (${s.cols} x ${s.rows})` : ' sheet') + (S.campage ? ' + camera sheet' : '')]]) { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; f.append(t, d); }
    $('insetinfo').textContent = n > 1 ? `${n} sheets, ${S.paper === 'a4' ? 'A4' : 'Letter'}` : `${S.paper === 'a4' ? 'A4' : 'Letter'}, ${fmt(L.len)} long`; measured(); side();
    const len = Math.hypot(L.light.x, L.light.y) || 1; root.style.setProperty('--sx', (L.light.x / len).toFixed(2)); root.style.setProperty('--sy', Math.max(.45, L.light.y / len).toFixed(2));
  }
  function seg(id, val) { for (const b of $(id).children) { const on = b.dataset.v === val; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } }
  function segBind(id, f) { $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) f(b.dataset.v); }); $(id).addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = [...$(id).children], n = l[(l.indexOf(document.activeElement) + d + l.length) % l.length]; f(n.dataset.v); n.focus(); }); }
  function measured() { const o = $('measout'), t = $('meas').value.replace(',', '.').trim(), nom = S.unit === 'in' ? 4 : 10; o.classList.remove('err'); if (!t) { o.textContent = ''; return; } const m = +t; if (!(m > nom * .5 && m < nom * 1.5)) { o.classList.add('err'); o.textContent = `That cannot be the ${nom === 4 ? '4 inch' : '10 cm'} ruler. Type what your own ruler shows next to it.`; return; } const r = E.rescale(S, m, nom); o.textContent = Math.abs(r.k - 1) < .004 ? 'Perfect. The camera mark is right.' : `Then put the lens ${fmt(r.H)} above the table and ${fmt(L.paperDist * r.k)} from the paper edge.`; }

  /* ---------- side view ---------- */
  let sideScale = null, sideDrag = null;
  function side() {
    const svg = $('side'), W = 320, H = 176, gy = 150; const need = Math.min((W - 44) / (S.D + Math.max(L.len, L.far) + 2), (gy - 24) / (S.H + 2)); if (!sideScale || !sideDrag) sideScale = need; else sideScale = Math.min(sideScale, need * 1.02);
    const k = sideScale, x0 = 26 + S.D * k + (W - 44 - (S.D + Math.max(L.len, L.far)) * k) / 2, X = y => x0 + y * k, Y = z => gy - z * k, px = X(-S.D), py = Y(S.H), a = L.cam.axis * 180 / Math.PI, ow = Math.max(7, L.h * k * Math.min(.9, pic.aspect));
    // the two lengths under the table line: next to each other, inside the drawing
    const ta = fmt(S.D), tb = fmt(L.len) + ' print', wa = ta.length * 5.6, wb = tb.length * 5.6, apart = (wa + wb) / 2 + 9; let tx = clamp((px + X(0)) / 2, wa / 2 + 4, W - wa / 2 - 4), ux = clamp(X(L.len / 2) + 8, wb / 2 + 4, W - wb / 2 - 5); if (ux - tx < apart) { ux = Math.min(W - wb / 2 - 5, tx + apart); tx = Math.min(tx, ux - apart); }
    svg.innerHTML = `<path d="M0 ${gy}H${W}V${H}H0z" fill="var(--paper)"/><path d="M${X(-L.front)} ${gy}H${X(L.far)}" stroke="var(--ink)" stroke-width="4"/><path d="M${X(0)} ${gy}H${X(L.len)}" stroke="var(--tan)" stroke-width="4"/>
      <path d="M${px} ${py}L${X(L.len)} ${gy}L${X(0)} ${gy}z" fill="var(--tan)" opacity=".16"/><path d="M${px} ${py}L${X(L.len)} ${gy}M${px} ${py}L${X(0)} ${gy}" stroke="var(--tan)" stroke-width="1.6" stroke-dasharray="5 4"/>
      <g class="grab" id="g-obj"><path d="M${X(0)} ${gy - 2}V${Y(L.h)}h${ow}V${gy - 2}z" fill="var(--paper)" stroke="var(--tan)" stroke-width="2" stroke-dasharray="3 3"/><path d="M${X(0) + ow / 2 - 9} ${Y(L.h)}l9 -10l9 10z" fill="var(--tan)"/><rect x="${X(0) - 14}" y="${Y(L.h) - 22}" width="${ow + 28}" height="${Math.max(30, L.h * k + 20)}" fill="transparent"/></g>
      <path d="M${px} ${gy}V${py}" stroke="var(--ink)" stroke-dasharray="2 4" opacity=".55"/>
      <g class="grab" id="g-cam" transform="translate(${px} ${py})"><circle r="26" fill="transparent"/><g transform="rotate(${a})"><rect x="-5" y="-4" width="5" height="28" fill="var(--ink)"/><path d="M0 -3h4v6h-4z" fill="var(--tan)"/></g></g>
      <text x="${Math.max(4, px - 4)}" y="${Math.max(12, py - 13)}">${fmt(S.H)} up</text><text x="${tx}" y="${gy + 16}" text-anchor="middle">${ta}</text><text x="${ux}" y="${gy + 16}" text-anchor="middle" style="fill:var(--tan2)">${tb}</text>`;
    svg._X = y => (y - x0) / k; svg._Y = z => (gy - z) / k;
  }
  function bindSide() { const svg = $('side'), at = e => { const r = svg.getBoundingClientRect(); return [svg._X((e.clientX - r.left) / r.width * 320), svg._Y((e.clientY - r.top) / r.height * 176)]; };
    svg.addEventListener('pointerdown', e => { const p = at(e), dc = Math.hypot(p[0] + S.D, p[1] - S.H), dO = Math.abs(p[1] - L.h) + Math.max(0, Math.abs(p[0] - 2) - 4); sideDrag = dc < dO ? 'cam' : 'obj'; svg.setPointerCapture(e.pointerId); push(); svg._o = [-S.D - p[0], (sideDrag === 'cam' ? S.H : L.h) - p[1]]; e.preventDefault(); });
    svg.addEventListener('pointermove', e => { if (!sideDrag) return; const p = at(e); if (sideDrag === 'cam') set({ D: nice(clamp(-(p[0] + svg._o[0]), ...RANGE.D)), H: nice(clamp(p[1] + svg._o[1], ...RANGE.H)), preset: '' }, true); else set({ want: nice(clamp(p[1] + svg._o[1], ...RANGE.want)), preset: '' }, true); });
    const up = () => { if (sideDrag) { sideDrag = null; side(); } }; svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up); }

  /* ---------- background editor ---------- */
  let ed = null;
  async function loadFile(f) {
    if (!f) return; if (!/^image\//.test(f.type) && !/\.(png|jpe?g|webp|gif|bmp|avif|heic)$/i.test(f.name || '')) { toast('That is not a picture. Use a JPG, PNG or WebP file.'); return; }
    const u = URL.createObjectURL(f); try { const c = toCanvas(await image(u), 1100); if (c.width < 24 || c.height < 24) return toast('This picture is too small to print. Use one with at least a few hundred pixels.'); openEditor({ key: 'own', name: 'My picture', orig: c, own: true }); } catch (e) { toast(/heic/i.test(f.name) ? 'This browser cannot open HEIC photos. Save the photo as JPG first.' : 'This picture could not be opened. Try a JPG or PNG file.'); } finally { URL.revokeObjectURL(u); }
  }
  function openEditor(p) {
    const c = p.orig, w = c.width, h = c.height, src = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, b = C.border(src, w, h), old = p.edit;
    ed = { p, w, h, src, b, color: old ? old.color : b.color, strength: old ? old.strength : 40, inner: old ? old.inner : false, paint: old ? Int8Array.from(old.paint) : new Int8Array(w * h), undo: [], tool: 'erase' };
    $('edc').width = w; $('edc').height = h; $('strength').value = ed.strength; $('inner').checked = ed.inner; $('bsize').value = 26; tool(b.clear > .2 ? 'erase' : 'pick'); $('editor').showModal(); auto(); brushRing();
  }
  function auto() { const w = ed.w, h = ed.h; ed.auto = C.remove(ed.src, w, h, { color: ed.color, strength: ed.strength, inner: ed.inner }); ed.out = new Uint8ClampedArray(ed.w * ed.h * 4); C.blend(ed.out, ed.auto, ed.src, ed.paint, w, 0, 0, w, h); show(0, 0, w, h); $('swatch').style.background = `rgb(${ed.color})`; $('o-str').textContent = ed.strength; fill($('strength')); fill($('bsize')); $('o-size').textContent = $('bsize').value; check(); }
  function show(x, y, x1, y1) { const w = x1 - x, h = y1 - y; if (w <= 0 || h <= 0) return; const id = new ImageData(w, h); for (let j = 0; j < h; j++) id.data.set(ed.out.subarray(((y + j) * ed.w + x) * 4, ((y + j) * ed.w + x + w) * 4), j * w * 4); $('edc').getContext('2d').putImageData(id, x, y); }
  function check() { const b = C.bounds(ed.out, ed.w, ed.h, 60), n = $('edwarn'); let left = 0; for (let i = 3; i < ed.out.length; i += 40) if (ed.out[i] > 128) left++; const share = left / (ed.out.length / 40); let t = ''; if (!b || share < .004) t = 'Nothing is left. Lower the strength or pick another background colour.'; else if (ed.b.share < .6 && ed.b.clear < .2) t = 'This background is not one plain colour. Remove the rest with the eraser, or take the photo again on a plain sheet.'; else if (b.w > ed.w - 3 && b.h > ed.h - 3 && ed.b.clear < .2) t = 'The object touches the edge of the picture, or some background is still there. Raise the strength.'; n.textContent = t; n.hidden = !t; n.classList.add('warn'); $('edok').disabled = !b || share < .004; }
  function tool(t) { ed.tool = t; seg('tool', t); $('toolhint').textContent = { pick: 'Tap the background in the picture to choose its colour.', erase: 'Paint over anything that should disappear.', keep: 'Paint over parts of the object that went missing.' }[t]; $('c-size').hidden = t === 'pick'; $('brushring').hidden = true; }
  function brushRing(e) { const r = $('brushring'); if (!ed || ed.tool === 'pick' || !e || e.pointerType === 'touch') { r.hidden = true; return; } const c = $('edc').getBoundingClientRect(), o = $('edwrap').getBoundingClientRect(), s = $('bsize').value * c.width / ed.w * brushK(); r.hidden = false; r.style.width = r.style.height = s + 'px'; r.style.transform = `translate(${e.clientX - o.left - s / 2 - 2}px,${e.clientY - o.top - s / 2 - 2}px)`; }
  const brushK = () => Math.max(ed.w, ed.h) / 700;
  function bindEditor() { const c = $('edc'); let on = null; const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * ed.w, (e.clientY - r.top) / r.height * ed.h]; };
    const stroke = (a, b) => { const r = $('bsize').value * brushK() / 2, n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(1, r * .4))); for (let i = 1; i <= n; i++) C.dab(ed.paint, ed.w, ed.h, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, r, ed.tool === 'erase' ? -100 : 100); const x0 = clamp(Math.floor(Math.min(a[0], b[0]) - r - 1), 0, ed.w), y0 = clamp(Math.floor(Math.min(a[1], b[1]) - r - 1), 0, ed.h), x1 = clamp(Math.ceil(Math.max(a[0], b[0]) + r + 1), 0, ed.w), y1 = clamp(Math.ceil(Math.max(a[1], b[1]) + r + 1), 0, ed.h); C.blend(ed.out, ed.auto, ed.src, ed.paint, ed.w, x0, y0, x1, y1); show(x0, y0, x1, y1); };
    c.addEventListener('pointerdown', e => { const p = at(e); if (ed.tool === 'pick') { const x = clamp(Math.floor(p[0]), 0, ed.w - 1), y = clamp(Math.floor(p[1]), 0, ed.h - 1); let r = 0, g = 0, b = 0, n = 0; for (let j = Math.max(0, y - 2); j <= Math.min(ed.h - 1, y + 2); j++) for (let i = Math.max(0, x - 2); i <= Math.min(ed.w - 1, x + 2); i++) { const q = (j * ed.w + i) * 4; r += ed.src[q]; g += ed.src[q + 1]; b += ed.src[q + 2]; n++; } ed.color = [r, g, b].map(q => Math.round(q / n)); auto(); return; } c.setPointerCapture(e.pointerId); ed.undo.push(ed.paint.slice()); if (ed.undo.length > 20) ed.undo.shift(); $('edundo').disabled = false; on = p; stroke(p, p); });
    c.addEventListener('pointermove', e => { brushRing(e); if (!on) return; const p = at(e); stroke(on, p); on = p; }); const up = () => { if (on) { on = null; check(); } }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', () => { if (!on) $('brushring').hidden = true; });
    let t = 0; $('strength').addEventListener('input', e => { ed.strength = +e.target.value; $('o-str').textContent = ed.strength; fill(e.target); clearTimeout(t); t = setTimeout(auto, 60); }); $('bsize').addEventListener('input', e => { fill(e.target); $('o-size').textContent = e.target.value; }); $('inner').addEventListener('change', e => { ed.inner = e.target.checked; auto(); }); segBind('tool', tool);
    const un = () => { const p = ed.undo.pop(); if (!p) return; ed.paint = p; $('edundo').disabled = !ed.undo.length; auto(); }; $('edundo').onclick = un; $('edreset').onclick = () => { ed.undo.push(ed.paint.slice()); $('edundo').disabled = false; ed.paint = new Int8Array(ed.w * ed.h); ed.color = ed.b.color; ed.strength = 40; $('strength').value = 40; ed.inner = $('inner').checked = false; auto(); };
    $('editor').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); un(); } }); $('edx').onclick = () => $('editor').close(); $('editor').addEventListener('close', () => { ed = null; });
    $('edok').onclick = () => { const b = C.bounds(ed.out, ed.w, ed.h, 24); if (!b) return; const k = mk(b.w, b.h), id = new ImageData(b.w, b.h); for (let j = 0; j < b.h; j++) id.data.set(ed.out.subarray(((b.y + j) * ed.w + b.x) * 4, ((b.y + j) * ed.w + b.x + b.w) * 4), j * b.w * 4); k.getContext('2d', { willReadFrequently: true }).putImageData(id, 0, 0); const p = prepare({ ...ed.p, canvas: k, edit: { color: ed.color, strength: ed.strength, inner: ed.inner, paint: ed.paint } }); push(); $('editor').close(); v.e = ABOVE; v.z = 0; v.wide = v.rays = 0; setPic(p); setMode('sweet', 2200); if (innerWidth < 900) scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); };
  }

  /* ---------- pages, PDF, print ---------- */
  const pause = () => new Promise(r => setTimeout(r, 0));
  async function makePages(dpc, tick, now) { const { S, L, pic } = now = now || job(), s = L.sheet, cm = S.cut ? E.cutMap(L, pic, 360 / Math.max(s.w, s.h)) : null, sh = shadowFor(Math.min(9, 420 / Math.max(s.w, s.h)), now), t = Pages.tiles(L, S, cm, S.unit), out = [];
    for (let i = 0; i < t.length; i++) { if (tick) tick(i + 1, t.length); await pause(); const c = paintRect(t[i].x0, t[i].top, t[i].w, t[i].h, dpc, sh, now), x = c.getContext('2d'); if (t.length > 1) { const m = E.MARGIN * dpc; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, m); x.fillRect(0, c.height - m, c.width, m); x.fillRect(0, 0, m, c.height); x.fillRect(c.width - m, 0, m, c.height); } out.push({ ...t[i], canvas: c }); }
    if (S.campage) out.push(Pages.cameraPage(L, S, S.unit)); return out; }
  const dpcFor = () => (L.sheet.cols * L.sheet.rows > 4 ? 150 : 220) / 2.54;
  function pageCanvas(p, dpc) { const c = p.canvas || mk(p.w * dpc, p.h * dpc), x = c.getContext('2d'); if (!p.canvas) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } drawMarks(x, p.marks, dpc, c.height, 0, 0); return c; }
  const jpeg = c => new Promise(r => c.toBlob(async b => r(new Uint8Array(await b.arrayBuffer())), 'image/jpeg', .93));
  const saveBlob = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  async function busy(b, f) { const old = b.textContent, info = $('jobinfo'), t = info.textContent; b.disabled = true; try { await f((i, n) => { b.textContent = n > 1 ? `Sheet ${i} of ${n}` : 'Drawing'; }); } catch (e) { console.error(e); toast('That did not work. Try fewer sheets or close other tabs.'); } b.textContent = old; b.disabled = false; info.textContent = t; }
  const fileName = (e, { L, pic } = job()) => `tiltpop-${(pic.own ? 'picture' : pic.key)}-${Math.round(L.h)}cm.${e}`;
  async function buildPdf(tick, now) { const d = dpcFor(), pg = await makePages(d, tick, now), out = []; for (const p of pg) out.push({ w: p.w, h: p.h, marks: p.marks, jpeg: p.canvas ? await jpeg(p.canvas) : null, iw: p.canvas && p.canvas.width, ih: p.canvas && p.canvas.height }); return Pdf.build(out, 'TiltPop print'); }
  function bindPrint() {
    $('pdf').onclick = e => busy(e.currentTarget, async t => { const now = job(), u = await buildPdf(t, now); saveBlob(new Blob([u], { type: 'application/pdf' }), fileName('pdf', now)); toast('PDF saved. Print it at 100 %.'); });
    $('print').onclick = e => busy(e.currentTarget, async t => { const d = dpcFor(), pg = await makePages(d, t), r = $('printroot'); r.textContent = ''; const st = document.createElement('style'), f = pg[0]; st.textContent = `@page{margin:0;size:${f.w}cm ${f.h}cm}@page tile{margin:0;size:${f.w}cm ${f.h}cm}@page cam{margin:0;size:${pg[pg.length - 1].w}cm ${pg[pg.length - 1].h}cm}`; r.append(st); for (const p of pg) { const i = new Image(), c = pageCanvas(p, d); i.className = p.canvas ? 'pt' : 'pc'; i.style.cssText = `width:${p.w}cm;height:${p.h - .02}cm`; i.src = URL.createObjectURL(await new Promise(q => c.toBlob(q, 'image/jpeg', .93))); await i.decode().catch(() => { }); r.append(i); } window.print(); });
    $('png').onclick = () => { if (!scene) return toast('The 3D picture needs WebGL. The PDF still works.'); draw(); scene.render({ ...v, free: [.03, .05, .94, .9], cutT, pad: .03 }); $('scene').toBlob(b => { saveBlob(b, fileName('png')); toast('Picture of the table saved.'); }); wake(); }; // in the saved picture the sheet is in the middle, there are no panels
    let look = 0; $('openflat').onclick = $('seepages').onclick = async () => { const box = $('pages'), me = ++look; box.textContent = ''; $('flatdlg').showModal(); const n = L.sheet.cols * L.sheet.rows, pg = await makePages(n > 4 ? 14 : 34); if (me !== look) return; for (const p of pg) { const k = n > 4 ? 14 : 34, c = pageCanvas(p, k), f = document.createElement('figure'), q = document.createElement('figcaption'); const h = Math.min(innerHeight * .66, 620) * (n > 1 ? .55 : 1); c.style.height = h + 'px'; c.style.maxWidth = '84vw'; if (innerWidth < 900) { c.style.height = 'auto'; c.style.width = n > 1 ? '40vw' : '80vw'; } q.textContent = p.canvas ? (n > 1 ? 'Sheet ' + p.name : 'The print') : p.name; f.append(c, q); box.append(f); } }; $('flx').onclick = () => $('flatdlg').close();
    for (const d of [$('flatdlg'), $('editor')]) d.addEventListener('click', e => { if (e.target === d) d.close(); });
  }

  /* ---------- memory ---------- */
  let sT = 0; function save() { clearTimeout(sT); sT = setTimeout(store, 350); }
  function store() { clearTimeout(sT); sT = 0; if (!pic) return; const o = { v: 1, S, theme, pic: { key: pic.key, name: pic.name, own: pic.own } }; try { if (pic.key === 'own' || pic.key === 'photo') { if (!pic.url) pic.url = cardCanvas(pic.canvas, Math.min(1000, Math.max(pic.canvas.width, pic.canvas.height))).toDataURL('image/webp', .86); o.pic.url = pic.url; } localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { try { delete o.pic.url; o.pic = { key: 'cat' }; localStorage.setItem(KEY, JSON.stringify(o)); } catch (x) { } } }
  function read() { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!o || !o.S) return null; const n = { ...DEF }; for (const k in DEF) if (typeof o.S[k] === typeof DEF[k]) n[k] = o.S[k]; for (const k of ['want', 'H', 'D']) n[k] = clamp(n[k], ...RANGE[k]) || DEF[k]; if (!E.PAPERS[n.paper]) n.paper = 'a4'; n.cols = clamp(n.cols | 0, 1, 6); n.rows = clamp(n.rows | 0, 1, 6); n.sun = clamp(n.sun, -75, 75); n.slen = clamp(n.slen, .3, 1.6); n.dark = clamp(n.dark, .15, .9); n.over = clamp(n.over, .08, .65); if (!['squares', 'dots', 'plain'].includes(n.pattern)) n.pattern = DEF.pattern; if (n.unit !== 'in') n.unit = 'cm'; return { S: n, pic: o.pic || {} }; } catch (e) { return null; } }
  let tT = 0; function toast(t, f) { const e = $('toast'); e.firstChild.textContent = t; const b = e.lastChild; b.hidden = !f; b.onclick = () => { e.hidden = true; f(); }; e.hidden = false; clearTimeout(tT); tT = setTimeout(() => { e.hidden = true; }, 4200); }

  /* ---------- start ---------- */
  function showTab(n, focus) { tab = n; for (let i = 1; i <= 4; i++) { const t = $('t' + i), on = i === n; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; $('p' + i).hidden = !on; if (on && focus) t.focus(); } document.querySelector('.sheetbody').scrollTop = 0; const nx = $('next'); nx.parentNode.hidden = false; nx.textContent = ['Next: camera', 'Next: shadow and cut', 'Next: print', 'See it stand up'][n - 1]; }
  function bind() {
    for (const [k, p] of Object.entries(PRESETS)) { const b = document.createElement('button'); b.dataset.k = k; b.innerHTML = `<svg aria-hidden="true"><use href="#i-${p.icon}"/></svg>${p.name}`; b.onclick = () => preset(k); $('presets').append(b); }
    for (const [k, n] of EX) { const b = document.createElement('button'), c = mk(132, 132); b.dataset.k = k; b.append(c, n); b.onclick = () => { pickExample(k); if (innerWidth < 900 && k !== 'photo') scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); if (k !== 'photo' && mode !== 'setup' && mode !== 'sweet') setMode('sweet', 1100); }; $('examples').append(b); example(k).then(i => fitInto(c, i, k === 'photo' ? 0 : .1)); }
    for (const k of ['want', 'H', 'D']) { const f = (x, d) => { pushDrag(); set({ [k]: x, preset: '' }, d); }; $('r-' + k).addEventListener('input', e => f(nice(fromPos(k, +e.target.value)), true)); const n = $('n-' + k), done = () => { const x = +n.value.replace(',', '.') * (S.unit === 'in' ? 2.54 : 1); if (x > 0) { const c = clamp(x, ...RANGE[k]); if (Math.abs(c - (k === 'want' ? L.h : S[k])) > .02) f(c); } paintUi(); }; n.addEventListener('change', done); n.addEventListener('blur', () => paintUi()); n.addEventListener('keydown', e => { if (e.key === 'Enter') n.blur(); }); }
    for (const k of ['sun', 'slen', 'dark', 'over']) $('r-' + k).addEventListener('input', e => { pushDrag(); set({ [k]: k === 'sun' ? +e.target.value : e.target.value / 100 }, true); });
    for (const k of ['shadow', 'cut', 'campage']) $(k).addEventListener('change', e => { push(); set({ [k]: e.target.checked }); });
    segBind('pattern', x => { push(); set({ pattern: x }); }); segBind('paper', x => { push(); set({ paper: x }); }); segBind('dir', x => { push(); set({ landscape: x === '1' }); });
    for (const b of document.querySelectorAll('.steps button')) b.onclick = () => { push(); set({ [b.dataset.t]: clamp(S[b.dataset.t] + +b.dataset.d, 1, 6) }); };
    for (let i = 1; i <= 4; i++) { $('t' + i).onclick = () => showTab(i); $('t' + i).addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) showTab((i - 1 + d + 4) % 4 + 1, true); }); }
    $('next').onclick = () => { if (tab < 4) showTab(tab + 1); else { v.e = ABOVE; v.z = 0; setMode('sweet', 2200); if (innerWidth < 900) scrollTo({ top: 0, behavior: 'smooth' }); } };
    $('pick').onclick = () => $('file').click(); $('file').onchange = e => { loadFile(e.target.files[0]); e.target.value = ''; }; $('edit').onclick = () => openEditor(pic); $('undo').onclick = undo; $('meas').addEventListener('input', measured);
    $('unit').onclick = () => { S.unit = S.unit === 'cm' ? 'in' : 'cm'; $('meas').value = ''; update(); save(); }; $('theme').onclick = () => { theme = theme === 'night' ? 'day' : 'night'; root.dataset.theme = theme; wake(); save(); };
    addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !$('editor').open && !/^(text|)$/.test(document.activeElement.type || 'x')) { e.preventDefault(); undo(); } });
    addEventListener('paste', e => { const f = [...(e.clipboardData || {}).files || []].find(x => /^image\//.test(x.type)); if (f) loadFile(f); });
    let n = 0; addEventListener('dragenter', e => { if ([...e.dataTransfer.types].includes('Files')) { n++; $('drop').hidden = false; } }); addEventListener('dragleave', () => { if (--n <= 0) { n = 0; $('drop').hidden = true; } }); addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); n = 0; $('drop').hidden = true; loadFile(e.dataTransfer.files[0]); });
    addEventListener('pagehide', () => { if (sT) store(); }); // a quick reload must not lose the last change
    const body = document.querySelector('.sheetbody'), more = () => body.classList.toggle('more', body.scrollHeight - body.scrollTop - body.clientHeight > 12); body.addEventListener('scroll', more, { passive: true }); const ro = new ResizeObserver(more); ro.observe(body); for (const p of body.children) ro.observe(p);
    new ResizeObserver(() => wake()).observe($('scene'));
  }
  async function start() {
    const m = read(); if (m) S = m.S; bind(); bindSide(); bindEditor(); bindPrint();
    try { scene = new window.TiltScene($('scene')); } catch (e) { scene = null; $('nogl').hidden = false; $('scene').hidden = true; document.body.classList.add('flat'); } bindScene(); cutT = S.cut ? 1 : 0; showTab(1);
    let done = false; if (m && m.pic.url) { try { const c = toCanvas(await image(m.pic.url), 1100); setPic(prepare({ key: m.pic.key, name: String(m.pic.name || 'My picture'), own: !!m.pic.own, canvas: c, orig: c })); done = true; } catch (e) { } } if (!done) { const k = m && EX.some(e => e[0] === m.pic.key) && m.pic.key !== 'photo' ? m.pic.key : 'cat'; await pickExample(k, true); }
    v.e = ABOVE; if (calm) setMode('sweet'); else setTimeout(() => { if (mode === 'free' && !anim && !drag && v.e === ABOVE) setMode('sweet', 2600); }, 700);
  }
  window.TiltApp = { get S() { return S; }, get L() { return L; }, get pic() { return pic; }, get scene() { return scene; }, v, setMode, set, buildPdf, makePages, pageCanvas, showTab, preset, pickExample, loadFile, get busy() { return !!anim || !!raf; }, ready: null };
  window.TiltApp.ready = start();
})();
