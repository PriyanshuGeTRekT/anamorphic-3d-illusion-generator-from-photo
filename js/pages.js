/* TiltPop pages: turns the layout into printable pages (tiles, marks and the camera sheet). Pure, no DOM. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else root.TiltPages = make(root.TiltEngine);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  const M = E.MARGIN, GREY = '#7d95a8', INK = '#17324d', TAN = '#e0620a', BLUE = '#3b6f96';
  // clip a polyline to a rectangle
  function clip(p, r) {
    const out = []; let cur = null;
    for (let i = 0; i + 1 < p.length; i++) { let [x0, y0] = p[i], [x1, y1] = p[i + 1], a = 0, b = 1; const dx = x1 - x0, dy = y1 - y0; let ok = true;
      for (const [q, d] of [[x0 - r[0], -dx], [r[2] - x0, dx], [y0 - r[1], -dy], [r[3] - y0, dy]]) { if (Math.abs(d) < 1e-9) { if (q < 0) ok = false; } else { const t = q / d; if (d < 0) a = Math.max(a, t); else b = Math.min(b, t); } }
      if (!ok || a > b) { cur = null; continue; }
      const s = [x0 + dx * a, y0 + dy * a], e = [x0 + dx * b, y0 + dy * b]; if (!cur || a > 0) { cur = [s]; out.push(cur); } cur.push(e); if (b < 1) cur = null; }
    return out;
  }
  const name = (c, r) => String.fromCharCode(65 + r) + (c + 1);
  /* pages of the print; marks are in page cm with y up from the bottom edge */
  function tiles(L, p, cut, unit) {
    const s = L.sheet, all = E.marks(L, p, cut, unit), out = [];
    for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
      const x0 = L.left + c * s.cw, top = L.far - r * s.ch, bottom = top - s.ph, rect = [x0 + M, bottom + M, x0 + s.pw - M, top - M], marks = [];
      const to = q => [q[0] - x0, q[1] - bottom];
      for (const m of all) {
        if (m.t === 'text') { if (m.x >= rect[0] - .01 && m.x < rect[2] && m.y >= rect[1] && m.y < rect[3]) marks.push({ ...m, x: m.x - x0, y: m.y - bottom }); }
        else if (m.t === 'poly') { const cx = m.p.reduce((a, q) => a + q[0], 0) / m.p.length; if (cx >= rect[0] - .3 && cx < rect[2] + .3 && m.p[0][1] > bottom) marks.push({ ...m, p: m.p.map(to) }); }
        else for (const q of clip(m.p, rect)) marks.push({ ...m, p: q.map(to) });
      }
      if (s.cols * s.rows > 1) {
        const w = s.pw, h = s.ph, g = (a, b) => marks.push({ t: 'line', p: [a, b], w: .02, c: GREY });
        for (const [x, y, sx, sy] of [[M, M, -1, -1], [w - M, M, 1, -1], [M, h - M, -1, 1], [w - M, h - M, 1, 1]]) { g([x + sx * .1, y], [x + sx * .5, y]); g([x, y + sy * .1], [x, y + sy * .5]); }
        marks.push({ t: 'text', x: w / 2 - 1.2, y: h - M + .2, s: .3, c: GREY, v: `Sheet ${name(c, r)} of ${s.cols} x ${s.rows}` });
        if (c < s.cols - 1) marks.push({ t: 'text', x: w / 2 + 1.7, y: h - M + .2, s: .26, c: GREY, v: 'trim the right edge' });
        if (r > 0) marks.push({ t: 'text', x: M + .7, y: h - M + .2, s: .26, c: GREY, v: 'trim the far edge' });
      }
      out.push({ name: name(c, r), x0, top, w: s.pw, h: s.ph, rect, marks });
    }
    return out;
  }
  function cameraPage(L, p, unit) {
    const c = E.cameraSheet(L, p, unit), m = [], f = v => E.fmtLen(v, unit), w = c.w, h = c.h, x = w / 2, y = h - c.cross, T = (X, Y, s, v, col, b) => m.push({ t: 'text', x: X, y: Y, s, v, c: col || INK, b });
    const ln = (a, b, q, col, t) => m.push({ t: t || 'line', p: [a, b], w: q || .03, c: col || TAN });
    ln([x, h - .7], [x, y + 1.35], .03, TAN, 'dash'); m.push({ t: 'poly', p: [[x - .3, h - 1.2], [x + .3, h - 1.2], [x, h - .7]], c: TAN });
    const ring = r => { const q = []; for (let i = 0; i <= 48; i++) q.push([x + r * Math.cos(i * Math.PI / 24), y + r * Math.sin(i * Math.PI / 24)]); return q; };
    m.push({ t: 'line', p: ring(1.2), w: .05, c: TAN, id: 'cross' }, { t: 'line', p: ring(.5), w: .04, c: TAN }); ln([x - 1.7, y], [x + 1.7, y], .05); ln([x, y - 1.7], [x, y + 1.7], .05);
    const lx = M + .4; let ty = Math.min(h - 2.2, Math.max(y + .3, 8.5));
    T(lx, ty, .62, 'Camera goes here', TAN, 1); T(lx, ty - .75, .38, `Lens ${f(p.H)} straight above`); T(lx, ty - 1.25, .38, 'the cross, looking at the object.');
    const rx = x + 2.4; T(rx, ty, .42, c.gap ? `Leave a gap of ${f(c.gap)}` : 'Push this edge against', INK, 1); T(rx, ty - .55, .38, c.gap ? 'between the print and this page.' : 'the front edge of the print.'); T(rx, ty - 1.05, .34, 'Orange arrows must line up.', GREY);
    // height ruler down the right edge is only useful when it is long enough; always give the numbers too
    const n = Math.floor(Math.min(h - 2.4, 26)), in1 = unit === 'in', u = in1 ? 2.54 : 1, k = Math.floor(n / u), rxx = w - M - .2, by = 1.2;
    m.push({ t: 'line', p: [[rxx, by], [rxx, by + k * u]], w: .03, c: BLUE, id: 'height' });
    for (let i = 0; i <= k * 2; i++) m.push({ t: 'line', p: [[rxx, by + i * u / 2], [rxx - (i % 2 ? .25 : .45), by + i * u / 2]], w: .025, c: BLUE });
    for (let i = in1 ? 1 : 5; i <= k; i += in1 ? 1 : 5) T(rxx - 1.05, by + i * u - .1, .3, i, BLUE);
    const steps = [['1. Print at 100 % (actual size)', 'and check the ruler on the print.'], [`2. Lens ${f(L.paperDist)} from the paper edge`, `and ${f(p.H)} above the table.`], ['3. Close one eye or look through the', 'phone. Two eyes see that it is flat.'], ['4. Move a little until the object stands', 'up straight. Then film it.']], put = top => steps.forEach((q, i) => { const X = lx + (i > 1 ? x - lx + .7 : 0), Y = top - (i % 2) * 1.35; T(X, Y, .34, q[0]); T(X + .43, Y - .47, .34, q[1]); });
    put(y > 8 ? 3.8 : h - 2.2);
    return { name: 'Camera sheet', w, h, marks: m, gap: c.gap, cross: c.cross };
  }
  return { tiles, cameraPage, clip };
});
