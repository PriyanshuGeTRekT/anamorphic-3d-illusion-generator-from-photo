/* TiltPop engine: the perspective maths. No DOM, runs in the browser and in node.
 *
 * All lengths are centimetres. The table is the plane z = 0, x goes right, y goes away from the viewer.
 * The object's feet sit on the line y = 0. The lens is at (0, -D, H).
 *
 * The picture is placed so that the camera sees it exactly undistorted, with its bottom edge at y = 0 and its
 * top edge where the top of a real object of height h would be. A picture point (u, v) with v in -1..1 (up) and
 * u in -a..a (a = width / height) lies on the ray
 *     forward + tan(b) * (u * right + v * up)
 * and the ink goes to the place where that ray hits the table.
 */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.TiltEngine = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const PAPERS = { a4: { name: 'A4', w: 21, h: 29.7 }, letter: { name: 'Letter', w: 21.59, h: 27.94 } };
  const MARGIN = 0.9;      // white edge most printers cannot print on
  const STRIP = 1.7;       // front strip for the check ruler and the camera arrow
  const GAP = 0.35;

  function view(D, H, h) {
    const a0 = Math.atan2(H, D), a1 = Math.atan2(H - h, D);
    const axis = (a0 + a1) / 2, half = (a0 - a1) / 2;
    return { D, H, h, axis, tb: Math.tan(half), half, ca: Math.cos(axis), sa: Math.sin(axis) };
  }
  // picture (u, v) -> table (x, y)
  function toFloor(c, u, v) {
    const down = c.sa - c.tb * v * c.ca;
    const t = c.H / down;
    return [t * c.tb * u, -c.D + t * (c.ca + c.tb * v * c.sa)];
  }
  // table (x, y) -> picture (u, v); w <= 0 means behind the lens
  function toPicture(c, x, y) {
    const w = (y + c.D) * c.ca + c.H * c.sa;
    const up = (y + c.D) * c.sa - c.H * c.ca;
    return [x / w / c.tb, up / w / c.tb, w];
  }
  const printLength = (D, H, h) => D * h / (H - h);

  // widest |u| of the silhouette in every row band, so that "does it fit" follows the real outline
  function profileOf(alpha, w, h, bands) {
    bands = bands || 48;
    const out = new Array(bands).fill(0), a = w / h;
    for (let y = 0; y < h; y++) {
      const b = Math.min(bands - 1, Math.floor((1 - (y + .5) / h) * bands));
      let l = 0, r = w - 1, o = y * w;
      while (l < w && alpha[o + l] < 24) l++;
      if (l === w) continue;
      while (r > l && alpha[o + r] < 24) r--;
      const m = Math.max(Math.abs((l / w) * 2 - 1), Math.abs(((r + 1) / w) * 2 - 1)) * a;
      if (m > out[b]) out[b] = m;
    }
    return out;
  }
  function sheetSize(p) {
    const base = PAPERS[p.paper] || PAPERS.a4;
    const pw = p.landscape ? base.h : base.w, ph = p.landscape ? base.w : base.h;
    const cols = p.cols || 1, rows = p.rows || 1;
    return { pw, ph, cols, rows, cw: pw - 2 * MARGIN, ch: ph - 2 * MARGIN,
      w: cols * (pw - 2 * MARGIN) + 2 * MARGIN, h: rows * (ph - 2 * MARGIN) + 2 * MARGIN };
  }
  const FRONT = MARGIN + STRIP + GAP;

  // half width the drawing needs on the table
  function halfWidth(c, profile, aspect) {
    if (!profile) return Math.max(Math.abs(toFloor(c, aspect, 1)[0]), Math.abs(toFloor(c, aspect, -1)[0]));
    let m = 0; const n = profile.length;
    for (let i = 0; i < n; i++) if (profile[i]) m = Math.max(m, toFloor(c, profile[i], (i + 1) / n * 2 - 1)[0]);
    return m;
  }
  function fits(D, H, h, sheet, profile, aspect) {
    if (h >= H * .93) return false;
    const c = view(D, H, h);
    return printLength(D, H, h) <= sheet.h - FRONT - MARGIN + 1e-6 && halfWidth(c, profile, aspect) <= sheet.w / 2 - MARGIN + 1e-6;
  }
  function maxHeight(D, H, sheet, profile, aspect) {
    let lo = 0, hi = H * .93;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (fits(D, H, m, sheet, profile, aspect)) lo = m; else hi = m; }
    return lo;
  }
  // smallest number of sheets (cols x rows, up to max each way) on which height h fits
  function sheetsFor(p, h, profile, aspect, max) {
    let best = null;
    for (let landscape = 0; landscape < 2; landscape++) for (let cols = 1; cols <= (max || 6); cols++) for (let rows = 1; rows <= (max || 6); rows++) {
      const s = sheetSize({ paper: p.paper, landscape: !!landscape, cols, rows });
      if (!fits(p.D, p.H, h, s, profile, aspect)) continue;
      const cost = cols * rows + (landscape === (p.landscape ? 1 : 0) ? 0 : .1) + (cols + rows) * .001;
      if (!best || cost < best.cost) best = { cost, cols, rows, landscape: !!landscape };
    }
    return best;
  }

  // the tallest object up to `want` for which more sheets help, and how many it takes
  function biggerPrint(p, want, profile, aspect, max) {
    max = max || 6; const now = sheetSize(p), top = Math.max(...[false, true].map(landscape => maxHeight(p.D, p.H, sheetSize({ paper: p.paper, landscape, cols: max, rows: max }), profile, aspect)));
    const goal = Math.min(want, p.H * .9), h = goal <= top ? goal : Math.floor(top * 2) / 2, s = h > 0 && sheetsFor(p, h, profile, aspect, max);
    return s && s.cols * s.rows > now.cols * now.rows && h > maxHeight(p.D, p.H, now, profile, aspect) * 1.05 ? { ...s, h } : null;
  }

  /* Everything that follows from the settings:
   * p = { D, H, want, paper, landscape, cols, rows, cut, over, sun, slen } ; pic = { aspect, profile, foot } */
  function layout(p, pic) {
    const sheet = sheetSize(p);
    const max = maxHeight(p.D, p.H, sheet, pic.profile, pic.aspect);
    const h = Math.max(.5, Math.min(p.want, max));
    const cam = view(p.D, p.H, h), len = printLength(p.D, p.H, h);
    const free = Math.max(0, sheet.h - FRONT - MARGIN - len);
    const front = FRONT + Math.min(free * .32, Math.max(0, p.D - 9 - FRONT)); // paper in front of the feet, but never under the camera
    const far = sheet.h - front;
    // cut line: `over` = share of the visible object that sticks out over the paper edge
    const cutY = p.cut ? toFloor(cam, 0, 1 - 2 * Math.min(.7, Math.max(.05, p.over)))[1] : null;
    const phi = (p.sun || 0) * Math.PI / 180, sl = p.slen == null ? .9 : p.slen;
    return { sheet, max, limited: p.want > max + .05, h, cam, len, front, far, cutY,
      left: -sheet.w / 2, light: { x: sl * Math.sin(phi), y: sl * Math.cos(phi) },
      paperDist: p.D - front, elevation: Math.atan2(p.H, p.D) * 180 / Math.PI,
      stretch: len / (h * Math.cos(Math.atan2(p.H, p.D))) };
  }

  /* How wrong the print looks from another eye position: project a grid of picture points from the table into that
   * eye, take the best fitting undistorted copy (move, turn, resize) and return the remaining error, 0 = perfect. */
  function distortion(c, eye, aspect, yOff) {
    const pts = [], src = [];
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const u = i / 2 * aspect, v = j / 2, f = toFloor(c, u, v); src.push([u, v]); pts.push([f[0], f[1], 0]);
    }
    let m = [0, 0, 0]; const mid = toFloor(c, 0, 0); m = [mid[0], mid[1], 0];
    let f = [m[0] - eye[0], m[1] - eye[1], m[2] - eye[2]]; let l = Math.hypot(...f); f = f.map(x => x / l);
    let r = [f[1], -f[0], 0]; l = Math.hypot(...r); r = l < 1e-6 ? [1, 0, 0] : r.map(x => x / l);
    const up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const im = pts.map(p => { const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
      const w = Math.max(1e-3, d[0] * f[0] + d[1] * f[1] + d[2] * f[2]);
      return [(d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / w, (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / w]; });
    return misfit(src, im);
  }
  function misfit(src, im) {
    const n = src.length, mean = a => [a.reduce((s, p) => s + p[0], 0) / n, a.reduce((s, p) => s + p[1], 0) / n];
    const ms = mean(src), mi = mean(im); let a = 0, b = 0, ss = 0, ii = 0;
    for (let k = 0; k < n; k++) {
      const x = src[k][0] - ms[0], y = src[k][1] - ms[1], X = im[k][0] - mi[0], Y = im[k][1] - mi[1];
      a += x * X + y * Y; b += x * Y - y * X; ss += x * x + y * y; ii += X * X + Y * Y;
    }
    return Math.sqrt(Math.max(0, 1 - (a * a + b * b) / (ss * ii)));
  }

  /* ---------- pixels ---------- */
  // rgba (straight alpha) -> premultiplied float mip levels
  function mips(rgba, w, h) {
    let d = new Float32Array(w * h * 4);
    for (let i = 0; i < w * h; i++) { const a = rgba[i * 4 + 3] / 255; d[i * 4] = rgba[i * 4] * a; d[i * 4 + 1] = rgba[i * 4 + 1] * a; d[i * 4 + 2] = rgba[i * 4 + 2] * a; d[i * 4 + 3] = a; }
    const out = [{ d, w, h }];
    while (w > 8 && h > 8) {
      const W = w >> 1, HH = h >> 1, n = new Float32Array(W * HH * 4);
      for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++)
        n[(y * W + x) * 4 + c] = (d[(y * 2 * w + x * 2) * 4 + c] + d[(y * 2 * w + x * 2 + 1) * 4 + c] + d[((y * 2 + 1) * w + x * 2) * 4 + c] + d[((y * 2 + 1) * w + x * 2 + 1) * 4 + c]) / 4;
      d = n; w = W; h = HH; out.push({ d, w, h });
    }
    return out;
  }
  function sample(l, s, t, o) { // s,t in 0..1, premultiplied result in o
    const x = s * l.w - .5, y = t * l.h - .5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    o[0] = o[1] = o[2] = o[3] = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const X = x0 + i, Y = y0 + j; if (X < 0 || Y < 0 || X >= l.w || Y >= l.h) continue;
      const k = (i ? fx : 1 - fx) * (j ? fy : 1 - fy), q = (Y * l.w + X) * 4, d = l.d;
      o[0] += d[q] * k; o[1] += d[q + 1] * k; o[2] += d[q + 2] * k; o[3] += d[q + 3] * k;
    }
  }
  function boxBlur(a, w, h, r, n) {
    r = Math.max(0, Math.round(r)); if (!r) return a; let s = a; const k = 1 / (2 * r + 1);
    for (let p = 0; p < (n || 2); p++) {
      const t = new Float32Array(w * h), o = new Float32Array(w * h);
      for (let y = 0; y < h; y++) { let q = 0; for (let x = -r; x <= r; x++) q += x >= 0 && x < w ? s[y * w + x] : 0;
        for (let x = 0; x < w; x++) { t[y * w + x] = q * k; q += (x + r + 1 < w ? s[y * w + x + r + 1] : 0) - (x - r >= 0 ? s[y * w + x - r] : 0); } }
      for (let x = 0; x < w; x++) { let q = 0; for (let y = -r; y <= r; y++) q += y >= 0 && y < h ? t[y * w + x] : 0;
        for (let y = 0; y < h; y++) { o[y * w + x] = q * k; q += (y + r + 1 < h ? t[(y + r + 1) * w + x] : 0) - (y - r >= 0 ? t[(y - r) * w + x] : 0); } }
      s = o;
    }
    return s;
  }
  // where the object touches the floor: centre and half width (in u) of the lowest part of the outline
  function footOf(alpha, w, h) {
    let l = w, r = -1; const a = w / h;
    for (let y = Math.floor(h * .86); y < h; y++) for (let x = 0; x < w; x++) if (alpha[y * w + x] > 90) { if (x < l) l = x; if (x > r) r = x; }
    if (r < l) return { u: 0, r: a * .5 };
    return { u: ((l + r + 1) / w - 1) * a, r: (r + 1 - l) / w * a };
  }

  /* Shadow on the table as a low resolution darkness map (0..1). The outline is stood up as a card on the floor and
   * sheared along the light, sharper at the feet and softer further away, plus a dark contact patch. */
  function shadowMap(L, pic, res) {
    const s = L.sheet, W = Math.ceil(s.w * res), Hh = Math.ceil(s.h * res), out = new Float32Array(W * Hh), soft = new Float32Array(W * Hh);
    const c = L.cam, unit = toFloor(c, 1, -1)[0], fx = pic.foot.u * unit, rx = pic.foot.r * unit, ry = rx * .42;
    const lv = pic.mips[Math.max(0, Math.min(pic.mips.length - 1, Math.floor(Math.log2(pic.mips[0].h / (L.h * res)))))];
    const lx = L.light.x, ly = Math.max(.12, L.light.y), px = [0, 0, 0, 0], y0 = ry * .75;
    for (let j = 0; j < Hh; j++) { const Y = L.far - (j + .5) / res, z = (Y - y0) / ly; if (z < -L.h * .02 || z > L.h) continue;
      for (let i = 0; i < W; i++) { const X = L.left + (i + .5) / res - z * lx, u = X / unit; if (u < -pic.aspect || u > pic.aspect) continue;
        sample(lv, (u / pic.aspect + 1) / 2, Math.min(.995, 1 - z / L.h), px); out[j * W + i] = px[3]; } }
    const near = boxBlur(out, W, Hh, L.h * res * .012 + .6, 2), farB = boxBlur(out, W, Hh, L.h * res * .055 + 1, 3);
    for (let j = 0; j < Hh; j++) { const Y = L.far - (j + .5) / res, z = Math.max(0, Math.min(1, (Y - y0) / ly / L.h)), k = Math.min(1, z * 1.5);
      for (let i = 0; i < W; i++) { const q = j * W + i, X = L.left + (i + .5) / res;
        const e = Math.hypot((X - fx) / (rx * 1.12 + .05), (Y - ry * .9) / (ry * 1.2 + .05));
        const contact = Math.max(0, Math.min(1, (1.25 - e) / .55)); const cs = contact * contact * (3 - 2 * contact) * .85;
        const sh = (near[q] * (1 - k) + farB[q] * k) * (1 - .45 * z);
        soft[q] = 1 - (1 - sh) * (1 - cs * .6); } }
    return { d: soft, w: W, h: Hh, res };
  }

  /* The part of the sheet that is cut away (1 = gone): everything beyond the cut line except the object itself.
   * Holes inside the object stay paper. Returns the map and the outline to cut along as polylines in cm. */
  function cutMap(L, pic, res) {
    const s = L.sheet, W = Math.ceil(s.w * res), Hh = Math.ceil(s.h * res), solid = new Uint8Array(W * Hh);
    const px = [0, 0, 0, 0], lv = pic.mips[Math.min(pic.mips.length - 1, 2)], grow = Math.max(1, Math.round(.09 * res));
    const row = Math.max(0, Math.min(Hh - 1, Math.round((L.far - L.cutY) * res)));
    const obj = new Float32Array(W * Hh);
    for (let j = 0; j <= Math.min(Hh - 1, row + 2); j++) for (let i = 0; i < W; i++) {
      const p = toPicture(L.cam, L.left + (i + .5) / res, L.far - (j + .5) / res);
      if (p[1] < -1 || p[1] > 1 || Math.abs(p[0]) > pic.aspect) continue;
      sample(lv, (p[0] / pic.aspect + 1) / 2, (1 - p[1]) / 2, px); obj[j * W + i] = px[3];
    }
    const g = boxBlur(obj, W, Hh, grow, 1);
    for (let i = 0; i < W * Hh; i++) solid[i] = g[i] > .22 || i >= row * W ? 1 : 0;
    // keep only what still hangs on the sheet
    const keep = flood(solid, W, Hh, 1, i => i >= (Hh - 1) * W);
    const gone = flood(keep, W, Hh, 0, i => i < W || i % W === 0 || i % W === W - 1);   // not the holes
    const f = new Float32Array(W * Hh); for (let i = 0; i < f.length; i++) f[i] = gone[i];
    const sm = boxBlur(f, W, Hh, Math.max(1, res * .05), 2);
    const e = Math.max(1, Math.round(res * .05)) * 2 + 1; // the blur is wrong next to the border: copy the values from just inside
    for (let j = 0; j < Hh; j++) for (let i = 0; i < e; i++) { sm[j * W + i] = sm[j * W + e]; sm[j * W + W - 1 - i] = sm[j * W + W - 1 - e]; }
    for (let j = 0; j < e; j++) for (let i = 0; i < W; i++) sm[j * W + i] = sm[e * W + i];
    const lines = contour(sm, W, Hh, .5).map(l => simplify(l, .35).map(p => [L.left + p[0] / res, L.far - p[1] / res]));
    return { d: sm, w: W, h: Hh, res, lines: lines.filter(l => l.length > 3) };
  }
  function flood(map, w, h, val, seed) {
    const out = new Uint8Array(w * h), st = [];
    for (let i = 0; i < w * h; i++) if (map[i] === val && seed(i)) { out[i] = 1; st.push(i); }
    while (st.length) { const i = st.pop(), x = i % w;
      if (x > 0 && map[i - 1] === val && !out[i - 1]) { out[i - 1] = 1; st.push(i - 1); }
      if (x < w - 1 && map[i + 1] === val && !out[i + 1]) { out[i + 1] = 1; st.push(i + 1); }
      if (i >= w && map[i - w] === val && !out[i - w]) { out[i - w] = 1; st.push(i - w); }
      if (i < w * h - w && map[i + w] === val && !out[i + w]) { out[i + w] = 1; st.push(i + w); } }
    return out;
  }
  function contour(f, w, h, t) { // marching squares, joined; pixel centres at +.5
    const seg = new Map(), key = p => Math.round(p[0] * 64) + ',' + Math.round(p[1] * 64), add = (a, b) => { const k = key(a); if (!seg.has(k)) seg.set(k, []); seg.get(k).push([a, b]); };
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const a = f[y * w + x], b = f[y * w + x + 1], c = f[(y + 1) * w + x + 1], d = f[(y + 1) * w + x];
      const m = (a > t ? 8 : 0) | (b > t ? 4 : 0) | (c > t ? 2 : 0) | (d > t ? 1 : 0); if (!m || m === 15) continue;
      const X = x + .5, Y = y + .5, q = (p, r) => (t - p) / (r - p);
      const T = () => [X + q(a, b), Y], R = () => [X + 1, Y + q(b, c)], B = () => [X + q(d, c), Y + 1], Lf = () => [X, Y + q(a, d)];
      switch (m) { case 1: add(B(), Lf()); break; case 2: add(R(), B()); break; case 3: add(R(), Lf()); break; case 4: add(T(), R()); break;
        case 5: add(T(), Lf()); add(B(), R()); break; case 6: add(T(), B()); break; case 7: add(T(), Lf()); break; case 8: add(Lf(), T()); break;
        case 9: add(B(), T()); break; case 10: add(R(), T()); add(Lf(), B()); break; case 11: add(R(), T()); break; case 12: add(Lf(), R()); break;
        case 13: add(B(), R()); break; case 14: add(Lf(), B()); break; }
    }
    const lines = [], ends = new Map(); // chain forward; start from points nobody points at first
    for (const v of seg.values()) for (const s of v) { const k = key(s[1]); ends.set(k, (ends.get(k) || 0) + 1); }
    const walk = k => { let l = null; while (seg.has(k) && seg.get(k).length) { const s = seg.get(k).pop(); if (!l) l = [s[0]]; l.push(s[1]); k = key(s[1]); } if (l) lines.push(l); };
    for (const k of [...seg.keys()]) if (!ends.get(k)) walk(k);
    for (const k of [...seg.keys()]) while (seg.get(k).length) walk(k);
    return lines;
  }
  function simplify(p, e) {
    if (p.length < 3) return p; const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]];
    while (st.length) { const [a, b] = st.pop(); let m = 0, k = -1; const dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], l = Math.hypot(dx, dy);
      for (let i = a + 1; i < b; i++) { const d = l < 1e-6 ? Math.hypot(p[i][0] - p[a][0], p[i][1] - p[a][1]) : Math.abs(dx * (p[i][1] - p[a][1]) - dy * (p[i][0] - p[a][0])) / l; if (d > m) { m = d; k = i; } }
      if (m > e) { keep[k] = 1; st.push([a, k], [k, b]); } }
    return p.filter((_, i) => keep[i]);
  }

  const PATTERNS = {
    plain: null,
    squares: (x, y, w) => { const a = Math.abs(((x * 2 + .5) % 1 + 1) % 1 - .5) / 2, b = Math.abs(((y * 2 + .5) % 1 + 1) % 1 - .5) / 2; const d = Math.min(a, b); return Math.max(0, Math.min(1, (w - d) / w + .15)) * .55; },
    dots: (x, y) => { const a = ((x * 2 + .5) % 1 + 1) % 1 - .5, b = ((y * 2 + .5) % 1 + 1) % 1 - .5; const d = Math.hypot(a, b) / 2; return Math.max(0, Math.min(1, (.045 - d) / .012)) * .9; }
  };
  /* Draw a rectangle of the sheet (x0, yTop, in cm; `dpc` = dots per cm) into rgba: paper, pattern, shadow, object. */
  function paint(rgba, W, Hh, x0, yTop, dpc, L, pic, o) {
    o = o || {}; const px = [0, 0, 0, 0], c = L.cam, sh = o.shadow, pat = PATTERNS[o.pattern] || null, dark = o.strength == null ? .55 : o.strength;
    const a = pic.aspect, xl = L.left + MARGIN, xr = -xl, yt = L.far - MARGIN, yb = -L.front + MARGIN, lw = Math.max(.02, .6 / dpc), clip = o.clip !== false;
    const S = 1 / dpc;
    for (let j = 0; j < Hh; j++) { const Y = yTop - (j + .5) * S;
      // choose the mip level from how much this row is stretched
      const p0 = toPicture(c, 0, Y), p1 = toPicture(c, S, Y), p2 = toPicture(c, 0, Y + S);
      const inRow = p0[2] > 0 && p0[1] >= -1.02 && p0[1] <= 1.02;
      const step = Math.max(Math.abs(p1[0] - p0[0]), Math.abs(p2[1] - p0[1])) * pic.mips[0].h / 2;
      const lv = pic.mips[Math.max(0, Math.min(pic.mips.length - 1, Math.floor(Math.log2(Math.max(1, step)))))];
      const iw = 1 / p0[2] / c.tb, tv = (1 - p0[1]) / 2;
      for (let i = 0; i < W; i++) { const X = x0 + (i + .5) * S, q = (j * W + i) * 4; let r = 255, g = 255, b = 255;
        const inside = !clip || (X >= xl && X <= xr && Y <= yt && Y >= yb);
        if (inside) {
          if (pat) { const k = pat(X, Y, lw); r -= k * 92; g -= k * 48; b -= k * 20; }
          if (sh) { const sx = (X - L.left) * sh.res - .5, sy = (L.far - Y) * sh.res - .5, ix = Math.floor(sx), iy = Math.floor(sy);
            if (ix >= 0 && iy >= 0 && ix < sh.w - 1 && iy < sh.h - 1) { const u = sx - ix, v = sy - iy, m = iy * sh.w + ix;
              let k = ((sh.d[m] * (1 - u) + sh.d[m + 1] * u) * (1 - v) + (sh.d[m + sh.w] * (1 - u) + sh.d[m + sh.w + 1] * u) * v) * dark;
              if (clip) k *= Math.min(1, Math.max(0, Math.min(X - xl, xr - X, yt - Y, Y - yb) / .5)); // fade out before the unprintable edge
              r *= 1 - k * .86; g *= 1 - k * .74; b *= 1 - k * .58; } }
          if (inRow) { const u = X * iw; if (u >= -a * 1.01 && u <= a * 1.01) { sample(lv, (u / a + 1) / 2, tv, px); const k = 1 - px[3]; r = r * k + px[0]; g = g * k + px[1]; b = b * k + px[2]; } }
        }
        rgba[q] = r; rgba[q + 1] = g; rgba[q + 2] = b; rgba[q + 3] = 255;
      } }
    return rgba;
  }

  /* Ruler, camera arrow, cut line and page marks as a small display list in cm, used by the screen, the printer and
   * the PDF alike. scale = measured / 10 when the printer changed the size. */
  function marks(L, p, cut, unit) {
    const m = [], xl = L.left + MARGIN, xr = -xl, y0 = -L.front + MARGIN, blue = '#3b6f96', inch = unit === 'in';
    const n = inch ? 4 : 10, u = inch ? 2.54 : 1, sub = inch ? 8 : 10, x0 = xl + .1, y = y0 + .45, fmt = v => fmtLen(v, unit);
    m.push({ t: 'line', p: [[x0, y], [x0 + n * u, y]], w: .03, c: blue, id: 'ruler' });
    for (let i = 0; i <= n * sub; i++) { const big = i % sub === 0, mid = i % (sub / 2) === 0, X = x0 + i * u / sub;
      m.push({ t: 'line', p: [[X, y], [X, y + (big ? .42 : mid ? .3 : .18)]], w: big ? .03 : .018, c: blue }); }
    m.push({ t: 'text', x: x0, y: y0 + 1.12, s: .3, c: blue, v: `Check: this ruler must measure ${inch ? '4 inches' : '10 cm'}` });
    // camera arrow on the centre line, pointing at the viewer
    m.push({ t: 'line', p: [[0, y0 + 1.68], [0, y0 + 1.3]], w: .05, c: '#e0620a', id: 'centre' });
    m.push({ t: 'poly', p: [[-.2, y0 + 1.36], [.2, y0 + 1.36], [0, y0 + 1.02]], c: '#e0620a' });
    const ax = Math.max(1.1, x0 + n * u + .55);
    m.push({ t: 'text', x: ax, y: y0 + .82, s: .3, c: '#c2530a', v: 'Camera: straight back from the arrow,', b: 1 });
    m.push({ t: 'text', x: ax, y: y0 + .4, s: .3, c: '#c2530a', v: `${fmt(L.paperDist)} from this paper edge, lens ${fmt(p.H)} up.` });
    if (cut) for (const l of cut.lines) m.push({ t: 'dash', p: l, w: .035, c: '#e0620a', id: 'cut' });
    return m;
  }
  function fmtLen(cm, unit) {
    if (unit === 'in') return (cm / 2.54).toFixed(1) + ' in';
    return cm.toFixed(1).replace(/\.0$/, '') + ' cm';
  }
  /* The camera sheet: where its cross lies when the page is put in front of the print with a whole-number gap */
  function cameraSheet(L, p, unit) {
    const base = PAPERS[p.paper] || PAPERS.a4, u = unit === 'in' ? 2.54 : 1, low = 9, high = base.h - 5.5;
    let gap = 0; if (L.paperDist > high) gap = Math.ceil((L.paperDist - high) / u) * u;
    let cross = L.paperDist - gap; // distance of the cross from the top edge of the camera sheet
    return { w: base.w, h: base.h, gap, cross, ok: cross >= low * .2 && cross <= high + .01 };
  }
  // lens position when the printer changed the size: everything scales together
  const rescale = (p, measured, nominal) => ({ D: p.D * measured / nominal, H: p.H * measured / nominal, k: measured / nominal });

  return { PAPERS, MARGIN, STRIP, FRONT, view, toFloor, toPicture, printLength, profileOf, footOf, sheetSize, fits, maxHeight, sheetsFor, biggerPrint, layout, distortion, misfit,
    mips, sample, boxBlur, shadowMap, cutMap, paint, marks, fmtLen, cameraSheet, rescale, flood };
});
