const E = require('../js/engine.js'), C = require('../js/cutout.js'), Pages = require('../js/pages.js'), Pdf = require('../js/pdf.js');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a} should be ${b}`);
const grid = N => { const d = new Uint8ClampedArray(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = (y * N + x) * 4, k = N / 8, line = x % k < 3 || y % k < 3 || x > N - 4 || y > N - 4; d[q] = d[q + 1] = d[q + 2] = line ? 0 : 200; d[q + 3] = 255; } return d; };
const picOf = (d, w, h) => { const al = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) al[i] = d[i * 4 + 3]; return { aspect: w / h, profile: E.profileOf(al, w, h), foot: E.footOf(al, w, h), mips: E.mips(d, w, h) }; };
const base = { D: 40, H: 36, want: 12, paper: 'a4', landscape: false, cols: 1, rows: 1, cut: false, over: .35, sun: 50, slen: .9 };

// 1. there and back again
for (const [D, H, h] of [[40, 36, 12], [30, 20, 8], [150, 150, 60], [60, 75, 20]]) { const c = E.view(D, H, h);
  for (const [u, v] of [[0, -1], [.7, 1], [-.4, .2], [.5, -1]]) { const p = E.toPicture(c, ...E.toFloor(c, u, v)); near(p[0], u, 1e-9, 'u'); near(p[1], v, 1e-9, 'v'); }
  near(E.toFloor(c, 0, -1)[1], 0, 1e-9, 'feet on the base line'); near(E.toFloor(c, 0, 1)[1], E.printLength(D, H, h), 1e-9, 'print length');
  // the top of the print lies on the ray through the top of a real object of height h
  const top = E.toFloor(c, 0, 1)[1]; near(H * (1 - D / (D + top)), h, 1e-9, 'same height as a real object');
  ok(E.distortion(c, [0, -D, H], .8) < 1e-6, 'no distortion at the camera'); ok(E.distortion(c, [0, top / 2, H * 2], .8) > .05, 'distorted from above'); }

// 2. the promise: print a square grid, look at the printed pixels from the camera position, measure the square
for (const cfg of [base, { ...base, D: 30, H: 20, want: 8 }, { ...base, D: 60, H: 75, want: 16, paper: 'letter' }, { ...base, D: 130, H: 150, want: 50, cols: 4, rows: 4 }]) {
  const N = 512, pic = picOf(grid(N), N, N), L = E.layout(cfg, pic), dpc = Math.min(60, 1800 / L.sheet.h), W = Math.round(L.sheet.w * dpc), H = Math.round(L.sheet.h * dpc);
  const px = E.paint(new Uint8ClampedArray(W * H * 4), W, H, L.left, L.far, dpc, L, pic, {});
  const c = L.cam, S = 700, F = S * .36 / c.tb, look = (X, Y) => { // pixel of a pinhole photo aimed at the object, taken at the camera mark
    const dx = (X - S / 2) / F, dy = (S / 2 - Y) / F, d = [dx, c.ca + dy * c.sa, -c.sa + dy * c.ca], t = -c.H / d[2]; if (d[2] >= 0) return 255;
    const x = t * d[0], y = -c.D + t * d[1], i = Math.floor((x - L.left) * dpc), j = Math.floor((L.far - y) * dpc); return i < 0 || j < 0 || i >= W || j >= H ? 255 : px[(j * W + i) * 4]; };
  const edge = (x, y, dx, dy) => { for (let k = 0; k < S; k++) if (look(x + dx * k, y + dy * k) < 235) return k; return NaN; };
  const side = [.2, .5, .8].map(f => { const p = S * (.14 + .72 * f); return { l: edge(0, p, 1, 0), r: S - edge(S, p, -1, 0), t: edge(p, 0, 0, 1), b: S - edge(p, S, 0, -1) }; });
  const ws = side.map(s => s.r - s.l), hs = side.map(s => s.b - s.t), all = [...ws, ...hs], mean = all.reduce((a, b) => a + b) / 6, worst = Math.max(...all.map(v => Math.abs(v / mean - 1)));
  ok(worst < .02, `square within 2 %: ${(worst * 100).toFixed(2)} %`); console.log(`camera ${cfg.D} / ${cfg.H} cm: seen square ${mean.toFixed(1)} px, largest side error ${(worst * 100).toFixed(2)} %`);
}
// 3. always on the paper
{ const pic = picOf(grid(128), 128, 128); for (const paper of ['a4', 'letter']) for (const landscape of [false, true]) for (const D of [20, 40, 90, 200]) for (const H of [12, 36, 80, 180]) for (const want of [3, 12, 40]) {
  const L = E.layout({ ...base, paper, landscape, D, H, want }, pic); ok(L.front >= E.FRONT - 1e-6 && L.len + E.MARGIN <= L.far + 1e-6, `length fits ${paper} ${D} ${H} ${want}`);
  ok(E.toFloor(L.cam, 1, 1)[0] <= L.sheet.w / 2 - E.MARGIN + 1e-3 || L.h <= .5, `width fits ${paper} ${D} ${H} ${want}`); }
  const s = E.sheetsFor({ ...base, D: 130, H: 150 }, 40, pic.profile, 1, 6); ok(s && E.fits(130, 150, 40, E.sheetSize({ paper: 'a4', ...s }), pic.profile, 1), 'suggested sheets fit'); }
// 3b. the camera never ends up over the paper, and the page only offers sheets that really help
{ const pic = picOf(grid(128), 128, 128); for (const D of [12, 14, 40, 150, 300]) for (const H of [10, 36, 250]) for (const rows of [1, 3, 6]) { const p = { ...base, D, H, rows }, L = E.layout(p, pic); ok(L.paperDist > 8.9, `lens in front of the paper ${D} ${H} ${rows}: ${L.paperDist}`); ok(L.len + E.MARGIN <= L.far + 1e-6, `still fits ${D} ${H} ${rows}`); }
  for (const [D, H, want] of [[300, 250, 120], [40, 36, 20], [14, 14, 14]]) { const p = { ...base, D, H, want }, now = E.layout(p, pic).h, b = E.biggerPrint(p, want, pic.profile, 1, 6); ok(b && b.h > now, `more sheets offered ${D} ${H}`); if (b) near(E.layout({ ...p, ...b, want: b.h }, pic).h, b.h, .01, 'offered height is reached'); }
  ok(E.biggerPrint({ ...base, D: 130, H: 150, cols: 6, rows: 6 }, 500, pic.profile, 1, 6) === null, 'nothing offered beyond 6 x 6'); }
// 4. rulers and camera mark
{ const pic = picOf(grid(128), 128, 128), L = E.layout(base, pic); for (const [unit, len] of [['cm', 10], ['in', 10.16]]) { const r = E.marks(L, base, null, unit).find(m => m.id === 'ruler'); near(r.p[1][0] - r.p[0][0], len, 1e-9, 'ruler ' + unit); }
  for (const D of [30, 40, 60, 130]) { const p = { ...base, D }, l = E.layout(p, pic), cp = Pages.cameraPage(l, p, 'cm'), ring = cp.marks.find(m => m.id === 'cross').p, y = (Math.max(...ring.map(q => q[1])) + Math.min(...ring.map(q => q[1]))) / 2;
    near(l.front + cp.gap + (cp.h - y), D, 1e-6, 'feet -> paper edge -> gap -> cross is the camera distance'); ok(Number.isInteger(+cp.gap.toFixed(6)), 'whole number gap'); }
  const r = E.rescale({ D: 40, H: 36 }, 9.6, 10); near(r.D, 38.4, 1e-9, 'smaller print, closer camera');
  const pdf = Buffer.from(Pdf.build(Pages.tiles(L, base, null, 'cm').map(t => ({ ...t, jpeg: null })), 'x')).toString('latin1'); ok(/MediaBox \[0 0 595\.276 841\.89\]/.test(pdf), 'A4 page size'); const m = pdf.match(/q 0\.231 0\.435 0\.588 RG 0\.85 w 1 j\s+([\d.]+) ([\d.]+) m ([\d.]+) ([\d.]+) l S/); ok(m, 'ruler in the PDF'); if (m) near(m[3] - m[1], 283.465, .01, '10 cm = 283.465 pt');
  const xref = +pdf.match(/startxref\n(\d+)/)[1]; ok(pdf.slice(xref, xref + 4) === 'xref', 'xref offset'); }
// 5. tiles join without a gap
{ const pic = picOf(grid(128), 128, 128), p = { ...base, D: 130, H: 150, want: 45, cols: 3, rows: 4 }, L = E.layout(p, pic), t = Pages.tiles(L, p, null, 'cm'); ok(t.length === 12, '12 sheets'); near(t[0].rect[2], t[1].rect[0], 1e-9, 'columns touch'); near(t[0].rect[1], t[3].rect[3], 1e-9, 'rows touch'); near(t[2].rect[2], L.sheet.w / 2 - E.MARGIN, 1e-9, 'right edge'); }
// 6. cut line: object stays, the rest behind the line goes, one closed way from edge to edge
{ const N = 200, d = new Uint8ClampedArray(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot(x - 100, y - 100) < 98 && Math.hypot(x - 100, y - 60) > 20) d.set([200, 80, 20, 255], (y * N + x) * 4);
  const pic = picOf(d, N, N), p = { ...base, cut: true, over: .5 }, L = E.layout(p, pic), res = 12, c = E.cutMap(L, pic, res), at = (u, v) => { const f = E.toFloor(L.cam, u, v); return c.d[Math.floor((L.far - f[1]) * res) * c.w + Math.floor((f[0] - L.left) * res)]; };
  ok(at(0, .85) < .1, 'object stays'); ok(at(0, .4) < .1, 'hole in the object stays paper'); ok(at(.98, .8) > .9, 'corner is cut away'); ok(at(0, -.5) < .1, 'front of the sheet stays');
  const big = c.lines.sort((a, b) => b.length - a.length)[0], xs = big.map(q => q[0]); ok(c.lines.length === 1 && Math.min(...xs) < L.left + .3 && Math.max(...xs) > -L.left - .3, `one cut from edge to edge (${c.lines.length})`); }
// 7. background removal
{ const w = 240, h = 200, d = new Uint8ClampedArray(w * h * 4); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = (y * w + x) * 4, k = 12 * rnd() + y * .15, sh = Math.exp(-(((x - 150) / 40) ** 2) - ((y - 150) / 14) ** 2) * 60, o = Math.hypot(x - 120, y - 100) < 50; d.set(o ? [230, 120 + k, 30, 255] : [190 + k - sh, 215 + k - sh, 225 + k - sh, 255], q); }
  const b = C.border(d, w, h); ok(b.share > .95, 'plain background recognised'); const r = C.remove(d, w, h, { color: b.color, strength: 40 }); let wrong = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const R = Math.hypot(x - 120, y - 100), a = r[(y * w + x) * 4 + 3]; if ((R < 48 && a < 250) || (R > 52 && a > 5)) wrong++; } ok(wrong < w * h * .002, `cut-out wrong pixels: ${wrong}`);
  const bb = C.bounds(r, w, h); near(bb.w, 99, 3, 'cropped width'); const P = new Int8Array(w * h); C.dab(P, w, h, 120, 100, 10, -100); C.dab(P, w, h, 20, 20, 10, 100); const q = C.remove(d, w, h, { color: b.color, strength: 40, paint: P }); ok(q[(100 * w + 120) * 4 + 3] === 0, 'brush erases'); ok(q[(20 * w + 20) * 4 + 3] === 255, 'brush brings back'); }
console.log(bad ? `${bad} of ${n} checks failed` : `all ${n} checks passed`); process.exit(bad ? 1 : 0);
