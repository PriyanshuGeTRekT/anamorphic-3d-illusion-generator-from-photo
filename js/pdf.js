/* A very small PDF writer: one JPEG per page plus lines and text at true size (1 cm = 28.3465 pt). */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.TiltPdf = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const K = 72 / 2.54, f = v => (Math.round(v * 1000) / 1000).toString();
  const rgb = c => [1, 3, 5].map(i => f(parseInt(c.slice(i, i + 2), 16) / 255)).join(' ');
  const esc = s => String(s).replace(/[\u2013\u2014]/g, '-').replace(/\u00d7/g, 'x').replace(/[^\x20-\x7e]/g, '?').replace(/([\\()])/g, '\\$1');
  /* page = { w, h (cm), jpeg: Uint8Array|null, iw, ih, marks: [...] } ; marks in page cm, y up from the bottom edge */
  function build(pages, title) {
    const parts = [], off = []; let len = 0; const enc = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
    const put = x => { const u = typeof x === 'string' ? enc(x) : x; parts.push(u); len += u.length; };
    const obj = (n, body) => { off[n] = len; put(n + ' 0 obj\n'); body(); put('\nendobj\n'); };
    put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); const N = pages.length, id = i => 6 + i * 3;
    obj(1, () => put('<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>'));
    obj(2, () => put(`<< /Type /Pages /Count ${N} /Kids [${pages.map((_, i) => id(i) + ' 0 R').join(' ')}] >>`));
    obj(3, () => put('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'));
    obj(4, () => put('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'));
    obj(5, () => put(`<< /Title (${esc(title || 'TiltPop print')}) /Producer (TiltPop) >>`));
    pages.forEach((p, i) => {
      const n = id(i); let s = '';
      if (p.jpeg) s += `q ${f(p.w * K)} 0 0 ${f(p.h * K)} 0 0 cm /Im Do Q\n`;
      for (const m of p.marks || []) {
        if (m.t === 'text') s += `BT /${m.b ? 'FB' : 'F'} ${f(m.s * K)} Tf ${rgb(m.c)} rg 1 0 0 1 ${f(m.x * K)} ${f(m.y * K)} Tm (${esc(m.v)}) Tj ET\n`;
        else { const path = m.p.map((q, j) => `${f(q[0] * K)} ${f(q[1] * K)} ${j ? 'l' : 'm'}`).join(' ');
          if (m.t === 'poly') s += `${rgb(m.c)} rg ${path} h f\n`;
          else s += `q ${rgb(m.c)} RG ${f(m.w * K)} w 1 j ${m.t === 'dash' ? `[${f(.28 * K)} ${f(.16 * K)}] 0 d` : ''} ${path} S Q\n`; }
      }
      obj(n, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(p.w * K)} ${f(p.h * K)}] /Contents ${n + 1} 0 R /Resources << /Font << /F 3 0 R /FB 4 0 R >> ${p.jpeg ? `/XObject << /Im ${n + 2} 0 R >>` : ''} >> >>`));
      obj(n + 1, () => { put(`<< /Length ${s.length} >>\nstream\n`); put(s); put('\nendstream'); });
      obj(n + 2, () => { if (!p.jpeg) return put('null'); put(`<< /Type /XObject /Subtype /Image /Width ${p.iw} /Height ${p.ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`); put(p.jpeg); put('\nendstream'); });
    });
    const start = len, total = 6 + N * 3; put(`xref\n0 ${total}\n0000000000 65535 f \n`); for (let i = 1; i < total; i++) put(String(off[i]).padStart(10, '0') + ' 00000 n \n');
    put(`trailer\n<< /Size ${total} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${start}\n%%EOF\n`);
    const out = new Uint8Array(len); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
  }
  return { build, K };
});
