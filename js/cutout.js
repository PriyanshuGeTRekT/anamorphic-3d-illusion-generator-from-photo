/* TiltPop cut-out: removes a plain background by colour. Works on plain RGBA arrays, runs in the browser and in node. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else root.TiltCutout = make(root.TiltEngine);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  // brightness counts less than colour, so soft shadows on the background go too
  const ycc = (r, g, b) => { const y = .299 * r + .587 * g + .114 * b; return [y * .55, (b - y) * .9, (r - y) * 1.15]; };

  // the most common colour along the border, and how much of the border has it
  function border(rgba, w, h) {
    const bins = new Map(), pts = []; const add = i => { i *= 4; if (rgba[i + 3] < 200) { pts.push(null); return; } const c = [rgba[i], rgba[i + 1], rgba[i + 2]]; pts.push(c); const k = (c[0] >> 5) << 6 | (c[1] >> 5) << 3 | (c[2] >> 5); const b = bins.get(k) || [0, 0, 0, 0]; b[0]++; b[1] += c[0]; b[2] += c[1]; b[3] += c[2]; bins.set(k, b); };
    const st = Math.max(1, Math.round((w + h) / 800));
    for (let x = 0; x < w; x += st) { add(x); add((h - 1) * w + x); } for (let y = 0; y < h; y += st) { add(y * w); add(y * w + w - 1); }
    const clear = pts.filter(p => !p).length / pts.length; if (!bins.size) return { color: [255, 255, 255], share: 1, clear };
    const b = [...bins.values()].sort((p, q) => q[0] - p[0])[0], color = [1, 2, 3].map(i => Math.round(b[i] / b[0])), c = ycc(...color);
    const share = pts.filter(p => { if (!p) return true; const q = ycc(...p); return Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) < 34; }).length / pts.length;
    return { color, share, clear };
  }

  /* o = { color:[r,g,b], strength:0..100, inner:bool (also holes inside), paint:Int8Array -100 (erase) .. 100 (keep) }
   * returns a new RGBA array of the same size */
  function remove(rgba, w, h, o) {
    const n = w * h, out = new Uint8ClampedArray(rgba), al = new Float32Array(n), T = 6 + (o.strength == null ? 40 : o.strength) * .62;
    const off = o.off || border(rgba, w, h).clear > .2;    // picture already has a see-through background
    if (off) for (let i = 0; i < n; i++) al[i] = rgba[i * 4 + 3] / 255;
    else {
      const f = new Float32Array(n * 3), c = ycc(...o.color);
      for (let i = 0; i < n; i++) { const q = ycc(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]); f[i * 3] = q[0]; f[i * 3 + 1] = q[1]; f[i * 3 + 2] = q[2]; }
      const d = i => Math.hypot(f[i * 3] - c[0], f[i * 3 + 1] - c[1], f[i * 3 + 2] - c[2]);
      const near = (i, j) => Math.hypot(f[i * 3] - f[j * 3], f[i * 3 + 1] - f[j * 3 + 1], f[i * 3 + 2] - f[j * 3 + 2]);
      // a shadow is the background colour times a factor; on grey backgrounds only light shadows count, or grey objects would go too
      const [R, G, B] = o.color, cc = R * R + G * G + B * B + 1, mx = Math.max(R, G, B, 1), sat = (mx - Math.min(R, G, B)) / mx, kMin = sat > .12 ? .3 : .74;
      const shadow = (from, i) => { const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2], k = (r * R + g * G + b * B) / cc; return k > kMin && k < 1.15 && (k > .62 || near(from, i) < 5) && Math.hypot(r - k * R, g - k * G, b - k * B) < T * .5 * (.45 + .55 * k); };
      const bg = new Uint8Array(n), st = [], push = i => { bg[i] = 1; st.push(i); };
      const go = (from, i) => { if (bg[i]) return; const q = d(i); if (q < T || shadow(from, i) || (q < T * 1.9 && near(from, i) < 2.6)) push(i); }; // follow soft gradients a bit further
      const spread = () => { while (st.length) { const i = st.pop(), x = i % w; if (x > 0) go(i, i - 1); if (x < w - 1) go(i, i + 1); if (i >= w) go(i, i - w); if (i < n - w) go(i, i + w); } };
      for (let x = 0; x < w; x++) for (const i of [x, n - w + x]) if (!bg[i] && d(i) < T * 1.5) push(i);
      for (let y = 0; y < h; y++) for (const i of [y * w, y * w + w - 1]) if (!bg[i] && d(i) < T * 1.5) push(i);
      spread();
      if (o.inner) { for (let i = 0; i < n; i++) if (!bg[i] && d(i) < T * .6) push(i); spread(); }
      // drop dust: islands much smaller than the biggest one
      const seen = new Uint8Array(n), parts = [];
      for (let s = 0; s < n; s++) { if (bg[s] || seen[s]) continue; const part = [s]; seen[s] = 1; for (let k = 0; k < part.length; k++) { const i = part[k], x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !bg[j] && !seen[j]) { seen[j] = 1; part.push(j); } } parts.push(part); }
      const big = parts.reduce((m, p) => Math.max(m, p.length), 0); for (const p of parts) if (p.length < Math.max(12, big * .004)) for (const i of p) bg[i] = 1;
      const m = new Float32Array(n); for (let i = 0; i < n; i++) m[i] = bg[i] ? 0 : 1;
      const s = E.boxBlur(m, w, h, 1, 2);
      for (let i = 0; i < n; i++) { const t = Math.max(0, Math.min(1, (s[i] - .42) / .46)); al[i] = t * t * (3 - 2 * t); }
      // edge pixels still contain background colour: take the colour from just inside
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (al[i] <= 0 || al[i] >= .995) continue; let r = 0, g = 0, b = 0, k = 0;
        for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (s[j] < .999) continue; const q = 1 / (1 + u * u + v * v); r += rgba[j * 4] * q; g += rgba[j * 4 + 1] * q; b += rgba[j * 4 + 2] * q; k += q; }
        if (k) { out[i * 4] = r / k; out[i * 4 + 1] = g / k; out[i * 4 + 2] = b / k; } }
    }
    for (let i = 0; i < n; i++) out[i * 4 + 3] = Math.round(al[i] * 255);
    return o.paint ? blend(new Uint8ClampedArray(out), out, rgba, o.paint, w, 0, 0, w, h) : out;
  }
  // lay the brush strokes over the automatic result, for a rectangle of the picture
  function blend(out, auto, src, paint, w, x0, y0, x1, y1) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * w + x, q = i * 4, k = paint[i] / 100; let a = auto[q + 3] / 255, c = auto;
      if (k > 0) { if (k > .5 && a < .5) c = src; a = Math.max(a, k * src[q + 3] / 255); } else if (k < 0) a *= 1 + k;
      out[q] = c[q]; out[q + 1] = c[q + 1]; out[q + 2] = c[q + 2]; out[q + 3] = Math.round(a * 255); }
    return out;
  }
  function bounds(rgba, w, h, t) {
    let l = w, r = -1, a = h, b = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3] > (t || 24)) { if (x < l) l = x; if (x > r) r = x; if (y < a) a = y; if (y > b) b = y; }
    return r < l ? null : { x: l, y: a, w: r - l + 1, h: b - a + 1 };
  }
  function dab(paint, w, h, x, y, r, v) { // soft round brush, v = -100 or 100
    for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(h - 1, Math.ceil(y + r)); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(w - 1, Math.ceil(x + r)); i++) {
      const d = Math.hypot(i - x, j - y); if (d > r) continue; const k = Math.min(1, (r - d) / Math.max(1, r * .25)), q = j * w + i; paint[q] = Math.round(paint[q] * (1 - k) + v * k); }
  }
  return { border, remove, blend, bounds, dab, ycc };
});
