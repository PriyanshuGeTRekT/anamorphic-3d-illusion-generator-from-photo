/* TiltPop tabletop: a small WebGL2 scene of folded paper with real shadows. z is up, centimetres. */
(function () {
  'use strict';
  const V3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, mix: (a, b, t) => a.map((x, i) => x + (b[i] - x) * t) };
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  /* ---- paper models: flat shaded triangles, [x,y,z, nx,ny,nz, r,g,b] ---- */
  function Mesh() { this.v = []; }
  Mesh.prototype = {
    tri(a, b, c, col) { const n = V3.norm(V3.cross(V3.sub(b, a), V3.sub(c, a))); for (const p of [a, b, c]) this.v.push(...p, ...n, ...col); return this; },
    quad(a, b, c, d, col) { return this.tri(a, b, c, col).tri(a, c, d, col); },
    prism(pts, z0, z1, col, side) { const n = pts.length; for (let i = 1; i < n - 1; i++) { this.tri([...pts[0], z1], [...pts[i], z1], [...pts[i + 1], z1], col); this.tri([...pts[0], z0], [...pts[i + 1], z0], [...pts[i], z0], col); } for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; this.quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], side || col); } return this; },
    // pleated cone: a folded paper tree
    tree(x, y, r, h, col, col2, folds = 11) { for (let i = 0; i < folds * 2; i++) { const a = i * Math.PI / folds, b = (i + 1) * Math.PI / folds, ra = i % 2 ? r * .74 : r, rb = i % 2 ? r : r * .74; this.tri([x + ra * Math.cos(a), y + ra * Math.sin(a), 0], [x + rb * Math.cos(b), y + rb * Math.sin(b), 0], [x, y, h], i % 2 ? col : col2); } return this; },
    peak(x, y, r, h, col, turn = 0, n = 4, lean = 0) { const top = [x + lean, y, h]; for (let i = 0; i < n; i++) { const a = turn + i * 2 * Math.PI / n, b = turn + (i + 1) * 2 * Math.PI / n, m = turn + (i + .5) * 2 * Math.PI / n, A = [x + r * Math.cos(a), y + r * Math.sin(a), 0], B = [x + r * Math.cos(b), y + r * Math.sin(b), 0], M = [x + r * .8 * Math.cos(m), y + r * .8 * Math.sin(m), 0]; this.tri(A, M, top, col); this.tri(M, B, top, col.map(c => c * .97)); } return this; },
    // pleated rosette standing on its edge: the paper sun
    sun(x, y, r, yaw, col, col2, folds = 22) { const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, w, d) => [x + u * c - d * s, y + u * s + d * c, r + w]; for (let i = 0; i < folds * 2; i++) { const a = i * Math.PI / folds, b = (i + 1) * Math.PI / folds, da = i % 2 ? .55 : -.25, db = i % 2 ? -.25 : .55, k = .2; const A = P(r * Math.cos(a), r * Math.sin(a), da), B = P(r * Math.cos(b), r * Math.sin(b), db), C = P(r * k * Math.cos(b), r * k * Math.sin(b), db * .5), D = P(r * k * Math.cos(a), r * k * Math.sin(a), da * .5); this.quad(A, B, C, D, i % 2 ? col : col2); }
      for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, b = (i + 1) * Math.PI / 10; this.tri(P(r * .27 * Math.cos(a), r * .27 * Math.sin(a), -.45), P(r * .27 * Math.cos(b), r * .27 * Math.sin(b), -.45), P(0, 0, -.5), [1, .97, .9]); }
      this.quad(P(-r * .5, -r, 1.6), P(r * .5, -r, 1.6), P(r * .25, 0, .5), P(-r * .25, 0, .5), col2); return this; },
    boat(x, y, l, yaw, col, col2) { const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v, z) => [x + u * c - v * s, y + u * s + v * c, z], h = l * .3, w = l * .2; const bow = P(l * .62, 0, h * 1.25), st = P(-l * .62, 0, h * 1.25), kf = P(l * .3, 0, 0), kb = P(-l * .3, 0, 0), m1 = P(0, w, h * .8), m2 = P(0, -w, h * .8);
      for (const m of [m1, m2]) { this.tri(kf, bow, m, col2); this.tri(kb, kf, m, col); this.tri(st, kb, m, col2); } this.tri(m1, bow, m2, [.8, .88, .94]); this.tri(m1, m2, st, [.8, .88, .94]); const top = P(0, 0, l * .82); for (const [a, b] of [[m1, P(l * .3, 0, h * .7)], [P(l * .3, 0, h * .7), m2], [m2, P(-l * .3, 0, h * .7)], [P(-l * .3, 0, h * .7), m1]]) this.tri(a, b, top, col); return this; },
    cloud(x, y, w, yaw, col, d = .5) { const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, z, v) => [x + u * c - v * s, y + u * s + v * c, z], pts = [], blobs = [[-.3, .2, .2], [-.02, .32, .3], [.3, .2, .22]]; for (let i = 0; i <= 60; i++) { const u = -.5 + i / 60; let z = 0; for (const [bx, bz, br] of blobs) { const q = br * br - (u - bx) ** 2; if (q > 0) z = Math.max(z, bz + Math.sqrt(q)); } z = Math.max(z, .16 * Math.sqrt(Math.max(0, 1 - (Math.abs(u) * 2) ** 8))); pts.push([u * w, z * w]); }
      for (let i = 0; i < 60; i++) { const a = pts[i], b = pts[i + 1]; for (const v of [0, d]) this.quad(P(a[0], 0, v), P(b[0], 0, v), P(b[0], b[1], v), P(a[0], a[1], v), col); this.quad(P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], d), P(a[0], a[1], d), col); }
      this.tri(P(-w * .12, 0, d), P(w * .12, 0, d), P(0, w * .3, d), col); this.tri(P(-w * .12, 0, d), P(w * .12, 0, d), P(0, 0, d + w * .3), col); return this; },
    fan(x, y, len, yaw, w, h, n, col, col2) { const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v, z) => [x + u * c - v * s, y + u * s + v * c, z]; for (let i = 0; i < n; i++) { const a = i / n * len, b = (i + 1) / n * len, za = i % 2 ? h : .02, zb = i % 2 ? .02 : h; this.quad(P(a, 0, za), P(b, 0, zb), P(b, w, zb), P(a, w, za), i % 2 ? col : col2); } return this; },
    box(o, ax, ay, az, col, face) { const c = [o, V3.add(o, ax), V3.add(V3.add(o, ax), ay), V3.add(o, ay)], t = c.map(p => V3.add(p, az)); this.quad(c[3], c[2], c[1], c[0], col).quad(t[0], t[1], t[2], t[3], face || col); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(c[i], c[j], t[j], t[i], col); } return this; },
    leg(a, b, r, cols) { const d = V3.norm(V3.sub(b, a)), l = Math.hypot(...V3.sub(b, a)), u = V3.norm(V3.cross(d, [.3, .9, .1])), w = V3.cross(d, u), n = 7, k = Math.max(1, Math.round(l / (r * 7))); for (let q = 0; q < k; q++) { const A = V3.add(a, d, l * q / k), B = V3.add(a, d, l * (q + 1) / k); for (let i = 0; i < n; i++) { const p = i * 2 * Math.PI / n, o = (i + 1) * 2 * Math.PI / n, P = (c, t) => V3.add(V3.add(c, u, r * Math.cos(t)), w, r * Math.sin(t)); this.quad(P(A, p), P(A, o), P(B, o), P(B, p), cols[q % cols.length]); } } return this; }
  };

  const LIGHT = `uniform vec3 uL,uSun,uAmb,uEye;uniform mat4 uLM;uniform highp sampler2D uSM;uniform float uSoft;
  float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
  float lit(vec3 p,vec3 n){vec4 q=uLM*vec4(p+n*.05*uSoft,1.);vec3 s=q.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)return 1.;
    float a=6.2831*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),bl=0.,bn=0.;
    for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.),t=a+float(i)*2.39996;float z=texture(uSM,s.xy+r*.022*vec2(cos(t),sin(t))).r;if(z<s.z-.0012){bl+=z;bn+=1.;}}
    if(bn<.5)return 1.;float w=clamp((s.z-bl/bn)*.13,.0009,.022),v=0.;
    for(int i=0;i<24;i++){float r=sqrt((float(i)+.5)/24.),t=a+float(i)*2.39996;v+=step(s.z-.0012-r*w*.35,texture(uSM,s.xy+r*w*vec2(cos(t),sin(t))).r);}return v/24.;}
  vec3 light(vec3 p,vec3 n,float s){float d=max(dot(n,uL),0.);vec3 a=uAmb*(.86+.14*n.z);return min(a+uSun*d*s,vec3(1.12));}`;
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;\n';
  const SH = {
    depth: [`layout(location=0)in vec3 p;layout(location=3)in vec2 t;uniform mat4 uP,uM;out vec2 vT;void main(){vT=t;gl_Position=uP*uM*vec4(p,1.);}`,
      `in vec2 vT;uniform sampler2D uMask;uniform float uUse;void main(){if(uUse>.5&&texture(uMask,vT).r>.5)discard;}`],
    table: [`layout(location=0)in vec3 p;uniform mat4 uP;out vec3 w;void main(){w=p;gl_Position=uP*vec4(p,1.);}`,
      `in vec3 w;out vec4 o;uniform vec3 uCol,uFar;uniform float uS;uniform vec3 uCross;uniform float uCA;${LIGHT}
      void main(){vec2 q=w.xy/(uS*13.);vec2 g=vec2(q.x*1.1547,q.y+q.x*.57735),c=floor(g),f=fract(g);float t=step(f.x+f.y,1.);float id=h12(c*2.+t);
      float e=min(min(abs(f.x-0.),abs(1.-f.x)),min(min(f.y,1.-f.y),abs(f.x+f.y-1.)*.7071));float cr=smoothstep(.012,.0,e);
      vec3 n=vec3(0,0,1);vec3 col=uCol*(.965+.055*id)+.05*cr*(t-.35);col*=.985+.03*vn(w.xy/uS*3.)*vn(w.xy/uS*17.);
      vec3 c2=light(w,n,lit(w,n))*col;float d=length(w.xy-uEye.xy)/(uS*60.);float r=length(w.xy)/(uS*60.);
      vec2 k=w.xy-uCross.xy;float l=length(k)/uS;float ring=smoothstep(.12,.06,abs(l-1.5))+smoothstep(.12,.06,min(abs(k.x),abs(k.y))/uS)*step(l,2.2);
      ring=max(ring,smoothstep(.12,.06,abs(k.x)/uS)*step(.0,k.y-2.6*uS)*step(w.y,uCross.z)*step(.45,fract(w.y/uS*.5)));
      c2=mix(c2,vec3(1.,.48,.1)*light(w,n,1.),min(1.,ring)*uCA);
      float fg=smoothstep(.55,2.2,max(d*.6,r));o=vec4(mix(c2,uFar,fg*.6),1.-fg);}`],
    sheet: [`layout(location=0)in vec3 p;layout(location=3)in vec2 t;uniform mat4 uP,uM;out vec3 w;out vec2 vT;void main(){vT=t;w=(uM*vec4(p,1.)).xyz;gl_Position=uP*vec4(w,1.);}`,
      `in vec3 w;in vec2 vT;out vec4 o;uniform sampler2D uTex,uMask;uniform float uUse,uInv,uA;uniform vec3 uN;uniform vec4 uGrid;${LIGHT}
      void main(){float m=uUse>.5?texture(uMask,vT).r:0.;float aa=fwidth(m)*.7+.001;float k=smoothstep(.5+aa,.5-aa,m);if(uInv>.5)k=1.-k;if(k<.004)discard;
      vec3 c=texture(uTex,vT).rgb*(.985+.02*vn(w.xy*7.));vec2 g=abs(fract(vT*uGrid.xy-uGrid.zw)-.5);vec2 d=(.5-g)/fwidth(vT*uGrid.xy);vec2 on=step(vec2(1.5),uGrid.xy);float seam=max(on.x*smoothstep(1.4,.2,d.x),on.y*smoothstep(1.4,.2,d.y));
      c*=1.-.16*seam;o=vec4(c*light(w,uN,lit(w,uN)),k*uA);}`],
    paper: [`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;uniform mat4 uP;out vec3 w,vN,vC;void main(){w=p;vN=n;vC=c;gl_Position=uP*vec4(p,1.);}`,
      `in vec3 w,vN,vC;out vec4 o;uniform float uA;${LIGHT}
      void main(){vec3 n=normalize(vN);if(dot(n,uEye-w)<0.)n=-n;float s=dot(n,uL)>0.?lit(w,n):0.;vec3 l=light(w,n,s);float th=max(0.,-dot(n,uL))*.08;float sh=1.-smoothstep(.0,.9,s*max(dot(n,uL),0.)*1.6);l=mix(l,vec3(dot(l,vec3(.3333)))*1.16,sh*.62);o=vec4(vC*(l+th)*(.98+.03*vn((w.xy+w.z)*6./uSoft)),uA);}`],
    flat: [`layout(location=0)in vec3 p;uniform mat4 uP;uniform vec3 uL;uniform float uFl;void main(){vec3 q=p;if(uFl>.5){q.xy-=uL.xy/uL.z*p.z;q.z=.03;}gl_Position=uP*vec4(q,1.);}`, `uniform vec4 uC;out vec4 o;void main(){o=uC;}`],
    card: [`layout(location=0)in vec3 p;layout(location=3)in vec2 t;uniform mat4 uP;out vec2 vT;void main(){vT=t;gl_Position=uP*vec4(p,1.);}`,
      `in vec2 vT;out vec4 o;uniform sampler2D uTex;uniform float uA,uBase;uniform vec3 uBg;void main(){vec4 c=texture(uTex,vT);vec2 e=min(vT,1.-vT)/fwidth(vT);float b=smoothstep(2.6,1.4,min(e.x,e.y))*uBase;o=vec4(mix(uBg,c.rgb,uBase>0.?1.:c.a),uBase>0.?max(c.a*.9,.12):1.);if(uBase>0.)o=mix(o,vec4(1.,.48,.1,1.),b);o.a*=uA;}`],
    sky: [`out vec2 v;void main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;v=p;gl_Position=vec4(p,1,1);}`, `in vec2 v;out vec4 o;uniform vec3 uA1,uB1;void main(){o=vec4(mix(uA1,uB1,smoothstep(-.2,1.,v.y)),1.);}`]
  };

  class Scene {
    constructor(canvas) {
      const g = this.g = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true, preserveDrawingBuffer: true }); this.canvas = canvas;
      if (!g) throw Error('no webgl2'); this.pr = {};
      for (const k in SH) { const p = g.createProgram(); SH[k].forEach((s, i) => { const h = g.createShader(i ? g.FRAGMENT_SHADER : g.VERTEX_SHADER); g.shaderSource(h, HEAD + s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS) && !g.isContextLost()) throw Error(k + ' ' + g.getShaderInfoLog(h)); g.attachShader(p, h); }); g.linkProgram(p); const u = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i); u[a.name] = g.getUniformLocation(p, a.name); } this.pr[k] = { p, u }; }
      this.tex = {}; for (const k of ['sheet', 'mask', 'card', 'screen']) this.tex[k] = this.newTex([255, 255, 255, 255]); this.setTex('mask', null);
      const N = this.N = Math.min(2048, g.getParameter(g.MAX_TEXTURE_SIZE)); this.sm = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.sm); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, N, N); for (const p of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, p, g.NEAREST); for (const p of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, p, g.CLAMP_TO_EDGE);
      this.fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, this.sm, 0); g.drawBuffers([g.NONE]); g.readBuffer(g.NONE); g.bindFramebuffer(g.FRAMEBUFFER, null);
      this.buf = {}; this.night = 0; this.hasMask = false; this.cutT = 1; this.dirty = true;
    }
    newTex(px) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(px)); return t; }
    setTex(k, src, map) { const g = this.g; g.bindTexture(g.TEXTURE_2D, this.tex[k]); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
      if (!src) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      else if (map) g.texImage2D(g.TEXTURE_2D, 0, g.R8, map.w, map.h, 0, g.RED, g.UNSIGNED_BYTE, src); else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src);
      const mip = src && !map; if (mip) g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); for (const p of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, p, g.CLAMP_TO_EDGE);
      if (mip) { const e = this.an || (this.an = g.getExtension('EXT_texture_filter_anisotropic') || { none: 1 }); if (!e.none) g.texParameterf(g.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); } this.dirty = true; }
    put(k, data, kind) { const g = this.g; let b = this.buf[k]; if (!b) { b = this.buf[k] = { vao: g.createVertexArray(), vbo: g.createBuffer() }; } g.bindVertexArray(b.vao); g.bindBuffer(g.ARRAY_BUFFER, b.vbo); g.bufferData(g.ARRAY_BUFFER, new Float32Array(data), g.STATIC_DRAW);
      const S = kind === 'mesh' ? 36 : kind === 'uv' ? 20 : 12; g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, S, 0); if (kind === 'mesh') { g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 3, g.FLOAT, false, S, 12); g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 3, g.FLOAT, false, S, 24); } if (kind === 'uv') { g.enableVertexAttribArray(3); g.vertexAttribPointer(3, 2, g.FLOAT, false, S, 12); } b.n = data.length / (S / 4); g.bindVertexArray(null); }
    uvQuad(a, b, c, d) { return [...a, 0, 1, ...b, 1, 1, ...c, 1, 0, ...a, 0, 1, ...c, 1, 0, ...d, 0, 0]; } // a = bottom left ... d = top left

    // new layout: sheet, scenery, phone, rays
    setLayout(L, aspect) {
      this.L = L; const s = L.sheet, w = s.w / 2, S = this.S = Math.sqrt(s.w * s.h) / 25, f = L.far, n = -L.front, c = L.cam; this.aspect = aspect;
      this.put('sheet', this.uvQuad([-w, n, .06], [w, n, .06], [w, f, .06], [-w, f, .06]), 'uv');
      const R = 60 * S * 2.6; this.put('table', [[-R, -R, 0], [R, -R, 0], [R, R, 0], [-R, -R, 0], [R, R, 0], [-R, R, 0]].flat());
      const m = new Mesh(), W1 = [.99, 1, 1], W2 = [.9, .95, .98], B1 = [.42, .74, .93], B2 = [.33, .66, .88], T1 = [1, .5, .12], T2 = [.97, .42, .06], P = [.74, .89, .97], x = w / S, y1 = f / S, y0 = n / S, k = this.scen = new Mesh();
      m.sun(x + 8.4, y1 - 4.5, 4.8, .45, T1, T2); m.tree(-x - 5.6, y1 - 5.5, 2.9, 10.5, W1, W2); m.tree(-x - 11.4, y1 - .5, 3.6, 14, B1, B2); m.tree(-x - 10.6, y1 - 9.6, 2.2, 6.6, P, W1, 9); m.tree(x + 15.4, y1 + 3, 3.3, 12, W1, W2); m.tree(x + 15.4, y1 - .5, 2.1, 6.4, B1, B2, 9);
      m.peak(-6, y1 + 15, 8.5, 12, W1, .3); m.peak(4.5, y1 + 17, 7, 8.6, P, .9); m.peak(13, y1 + 21, 9, 13, B1, .5); m.peak(-19, y1 + 18, 9, 11, B2, .1); m.peak(-31, y1 + 10, 8, 9, W1, .7); m.peak(29, y1 + 14, 9, 11, W1, .4);
      m.cloud(-3.5, y1 + 6.4, 9, .12, W1); m.cloud(8, y1 + 9.6, 6.5, -.15, W2);
      m.boat(x + 6.8, y0 + 7.5, 6.6, .75, W1, B1); m.fan(-x - 8.4, y0 + 3.4, 12, 1.2, 3, 1.1, 14, T1, [1, .72, .42]); m.peak(-x - 14.5, y0 + 13, 2.4, 3.2, W1, .5); m.boat(x + 14.5, y0 + 17, 4.2, 2.4, T1, T2); m.peak(x + 17, y0 + 4, 3, 3.6, B1, .2, 3);
      for (let i = 0; i < m.v.length; i += 9) for (let j = 0; j < 3; j++) m.v[i + j] *= S; this.put('paper', m.v, 'mesh');
      // phone on a paper tripod: the lens is exactly at the camera position
      const lens = [0, -c.D, c.H], fw = [0, c.ca, -c.sa], up = [0, c.sa, c.ca], q = this.pS = Math.min(2.6, Math.max(.8, S)), p = new Mesh(), at = (u, v, d) => V3.add(V3.add(V3.add(lens, [u * q, 0, 0]), up, v * q), fw, d * q);
      const o = at(-3.6, -13.2, -.75); p.box(o, [7.2 * q, 0, 0], V3.sub(at(0, 1.5, 0), at(0, -13.2, 0)), V3.sub(at(0, 0, 0), at(0, 0, -.7)), [.16, .27, .38]); p.box(at(-1, -.9, -.06), [2 * q, 0, 0], V3.sub(at(0, .9, 0), at(0, -.9, 0)), V3.sub(at(0, 0, .22), at(0, 0, 0)), [1, .5, .12]);
      const hub = at(0, -8.5, .35); hub[2] = Math.max(2, hub[2]); const rr = Math.max(4, hub[2] * .34); for (const a of [.55, 2.6, 4.71]) p.leg(hub, [hub[0] + rr * Math.cos(a), hub[1] + rr * Math.sin(a), 0], .34 * q, [[1, .5, .12], [.99, 1, 1]]); this.put('phone', p.v, 'mesh');
      this.put('screen', this.uvQuad(at(-3.25, -12.7, -.8), at(3.25, -12.7, -.8), at(3.25, 1, -.8), at(-3.25, 1, -.8)), 'uv');
      this.phonePts = [at(-3.6, 1.5, 0), at(3.6, 1.5, 0), at(-3.6, -13.2, -.7), at(3.6, -13.2, -.7), [rr, -c.D - 2, 0], [-rr, -c.D - 2, 0]];
      // sight lines through the imaginary card (which stands with its feet on the table) down to the ink
      const E = window.TiltEngine, cor = [[-aspect, -1], [aspect, -1], [aspect, 1], [-aspect, 1]], fl = cor.map(a => [...E.toFloor(c, a[0], a[1]), .1]), d0 = Math.hypot(c.D, c.H) * Math.cos(c.half), cd = cor.map(a => V3.add(V3.add(V3.add(lens, fw, d0), [1, 0, 0], d0 * c.tb * a[0]), up, d0 * c.tb * a[1])); this.put('card', this.uvQuad(...cd), 'uv'); this.cardTop = cd[2];
      const fr = [], ry = []; for (let i = 0; i < 4; i++) fr.push(...lens, ...fl[i], ...fl[(i + 1) % 4]); this.put('frustum', fr); const lm = new Mesh(); for (const e of fl) lm.leg(lens, e, .07 * S, [[1, .48, .1]]); this.put('rays', lm.v, 'mesh');
      this.dirty = true;
    }
    setPicture(canvas, screen) { this.setTex('card', canvas); this.setTex('screen', screen); }

    /* eye position for a view; e = elevation in radians, z = azimuth. (sweet elevation, 0) is exactly the lens */
    eye(e, z, wide = 0) { const c = this.L.cam, dist = c.D / c.ca, G0 = [0, 0, c.H - c.D * Math.tan(c.axis)], G1 = [0, (this.L.far - this.L.front) / 2, 0], a = Math.acos(Math.min(1, Math.sin(e) * c.sa + Math.cos(e) * c.ca * Math.cos(z))), t = Math.min(1, a / .8), k = t * t * (3 - 2 * t), G = V3.add(V3.mix(G0, G1, k), [0, -c.D * .55 - G1[1] * .3, 0], wide), d = [-Math.sin(z) * Math.cos(e), Math.cos(z) * Math.cos(e), -Math.sin(e)], far = dist * (1 + k * .25 + wide * 2.1);
      return { p: V3.add(G, d, -far), f: d, r: [Math.cos(z), Math.sin(z), 0], away: a }; }

    render(v) { // v = {e, z, zoom, wide, rays, free:[x,y,w,h] in 0..1, night, cutT}
      const g = this.g, L = this.L; if (!L || g.isContextLost()) return; const C = this.canvas, W = C.width, H = C.height, S = this.S, u = this.pr, E = this.eye(v.e, v.z, v.wide), r = E.r, f = E.f, up = V3.cross(r, f), s = L.sheet, w = s.w / 2; this.last = E;
      const box = pts => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of pts) { const q = V3.sub(p, E.p), z = Math.max(S * 3, V3.dot(q, f)), x = V3.dot(q, r) / z, y = V3.dot(q, up) / z; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } return [a, b, c, d]; };
      const base = [[-w, -L.front, 0], [w, -L.front, 0], [w, L.far, 0], [-w, L.far, 0]]; let b = box(base); if (v.wide > 0) { const q = box([...base, ...this.phonePts, this.cardTop]); b = b.map((x, i) => x + (q[i] - x) * v.wide); }
      const pad = v.pad || .1, fr = v.free, fx = fr[2] * W, fy = fr[3] * H, k = Math.min(fx / (b[1] - b[0]), fy / (b[3] - b[2])) * (1 - 2 * pad) * (v.zoom || 1), cx = (fr[0] + fr[2] / 2) * W, cy = H - (fr[1] + fr[3] / 2) * H, bx = (b[0] + b[1]) / 2, by = (b[2] + b[3]) / 2, zn = S * 1.2, zf = S * 420, pz = (zf + zn) / (zf - zn), pw = -2 * zf * zn / (zf - zn);
      const R0 = V3.add(r.map(x => x * 2 * k / W), f, (cx - bx * k) * 2 / W - 1), R1 = V3.add(up.map(x => x * 2 * k / H), f, (cy - by * k) * 2 / H - 1), P = new Float32Array([R0[0], R1[0], f[0] * pz, f[0], R0[1], R1[1], f[1] * pz, f[1], R0[2], R1[2], f[2] * pz, f[2], -V3.dot(R0, E.p), -V3.dot(R1, E.p), -V3.dot(f, E.p) * pz + pw, -V3.dot(f, E.p)]); this.P = P;
      // sun
      const l = L.light, len = Math.hypot(l.x, l.y), lx = l.x, ly = l.y, Ld = V3.norm([-lx, -ly, 1]), Rr = 34 * S, su = V3.norm(V3.cross([0, 1, 0], Ld)), sv = V3.cross(Ld, su), cen = [0, L.far * .55, 0], n = v.night || 0;
      const M = (a, k) => [a[0] * k, a[1] * k, a[2] * k], mx = M(su, 1 / Rr), my = M(sv, 1 / Rr), mz = M(Ld, -1 / (Rr * 1.6)), LM = new Float32Array([mx[0], my[0], mz[0], 0, mx[1], my[1], mz[1], 0, mx[2], my[2], mz[2], 0, -V3.dot(mx, cen), -V3.dot(my, cen), -V3.dot(mz, cen), 1]);
      const amb = V3.mix([.56, .66, .78], [.40, .45, .62], n), full = V3.mix([1, .995, .975], [1, .955, .875], n), sun = [0, 1, 2].map(i => (full[i] - amb[i]) / Ld[2]);
      const use = (k, extra) => { const q = u[k]; g.useProgram(q.p); if (q.u.uP) g.uniformMatrix4fv(q.u.uP, false, P); if (q.u.uM) g.uniformMatrix4fv(q.u.uM, false, ID); if (q.u.uL) g.uniform3fv(q.u.uL, Ld); if (q.u.uSun) { g.uniform3fv(q.u.uSun, sun); g.uniform3fv(q.u.uAmb, amb); g.uniform3fv(q.u.uEye, E.p); g.uniformMatrix4fv(q.u.uLM, false, LM); g.uniform1f(q.u.uSoft, S); g.activeTexture(g.TEXTURE3); g.bindTexture(g.TEXTURE_2D, this.sm); g.uniform1i(q.u.uSM, 3); } for (const e in extra) if (q.u[e]) { const x = extra[e]; typeof x === 'number' ? g.uniform1f(q.u[e], x) : x.length === 3 ? g.uniform3fv(q.u[e], x) : x.length === 4 ? g.uniform4fv(q.u[e], x) : g.uniformMatrix4fv(q.u[e], false, x); } return q; };
      const bind = (q, name, unit, t) => { g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, this.tex[t]); g.uniform1i(q.u[name], unit); }, draw = k => { const b = this.buf[k]; g.bindVertexArray(b.vao); g.drawArrays(g.TRIANGLES, 0, b.n); };
      const cut = this.hasMask ? 1 : 0, ct = v.cutT == null ? 1 : v.cutT;
      g.enable(g.DEPTH_TEST); g.disable(g.BLEND); g.disable(g.CULL_FACE);
      // shadow pass
      const key = LM.join() + cut; if (this.dirty || key !== this.smKey) { this.smKey = key; this.dirty = false; g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.viewport(0, 0, this.N, this.N); g.clear(g.DEPTH_BUFFER_BIT); let q = use('depth', { uP: LM, uUse: 0 }); bind(q, 'uMask', 1, 'mask'); draw('paper'); g.uniform1f(q.u.uUse, cut); draw('sheet'); g.bindFramebuffer(g.FRAMEBUFFER, null); }
      g.viewport(0, 0, W, H); const sky = V3.mix([.80, .92, .985], [.10, .19, .31], n), top = V3.mix([.97, .99, 1], [.05, .10, .19], n);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT | g.STENCIL_BUFFER_BIT); g.disable(g.DEPTH_TEST); use('sky', { uA1: sky, uB1: top }); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.DEPTH_TEST);
      const ph = Math.min(1, Math.max(0, (E.away - .1) / .22)) * (v.phone == null ? 1 : v.phone);
      use('table', { uCol: V3.mix([.61, .84, .955], [.20, .36, .53], n), uFar: sky, uS: S, uCross: [0, -L.cam.D, -L.front - .8 * S], uCA: .92 * Math.max(.0, ph) }); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); draw('table'); g.disable(g.BLEND);
      let q = use('sheet', { uUse: cut, uInv: 0, uA: 1, uN: [0, 0, 1], uGrid: [s.cols, s.rows, .5, .5] }); bind(q, 'uTex', 0, 'sheet'); bind(q, 'uMask', 1, 'mask'); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); draw('sheet'); g.disable(g.BLEND);
      use('paper', { uA: 1 }); draw('paper');
      if (cut && ct < 1) { const t = ct * ct * (3 - 2 * ct), a = t * .5, c = Math.cos(a), sn = Math.sin(a), y = L.cutY, Mm = new Float32Array([1, 0, 0, 0, 0, c, sn, 0, 0, -sn, c, 0, 0, y - y * c + t * 11 * S, -y * sn + Math.sin(t * Math.PI) * 5 * S + .05, 1]); q = use('sheet', { uUse: 1, uInv: 1, uA: 1 - t * t, uN: [0, -sn, c], uM: Mm, uGrid: [1, 1, 0, 0] }); bind(q, 'uTex', 0, 'sheet'); bind(q, 'uMask', 1, 'mask'); g.enable(g.BLEND); draw('sheet'); g.disable(g.BLEND); }
      g.enable(g.BLEND);
      if (ph > .01) { // the phone's shadow is flattened on to the table, once per pixel
        g.enable(g.STENCIL_TEST); g.stencilFunc(g.EQUAL, 0, 255); g.stencilOp(g.KEEP, g.KEEP, g.INCR); g.depthMask(false); use('flat', { uFl: 1, uC: [.06, .2, .34, .3 * ph] }); draw('phone'); g.disable(g.STENCIL_TEST); g.depthMask(true);
        use('paper', { uA: ph }); draw('phone'); q = use('card', { uA: ph, uBase: 0, uBg: [1, 1, 1] }); bind(q, 'uTex', 0, 'screen'); draw('screen'); }
      const ra = (v.rays || 0) * ph; if (ra > .01) { g.depthMask(false); use('flat', { uFl: 0, uC: [1, .55, .15, .10 * ra] }); draw('frustum'); q = use('card', { uA: ra, uBase: 1, uBg: [1, 1, 1] }); bind(q, 'uTex', 0, 'card'); draw('card'); use('flat', { uFl: 0, uC: [1, .45, .08, .95 * ra] }); draw('rays'); g.depthMask(true); }
      g.disable(g.BLEND); g.bindVertexArray(null);
    }
    // table point (cm) -> css-independent canvas fraction (0..1), for labels and tests
    project(p) { const P = this.P, c = [0, 1, 3].map(i => P[i] * p[0] + P[4 + i] * p[1] + P[8 + i] * p[2] + P[12 + i]); return [(c[0] / c[2] + 1) / 2, (1 - c[1] / c[2]) / 2]; }
  }
  window.TiltScene = Scene;
})();
