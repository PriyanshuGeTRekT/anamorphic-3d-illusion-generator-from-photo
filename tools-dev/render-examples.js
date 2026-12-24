// Renders the built-in example objects (signed distance fields, all shapes written here) and packs them into js/examples.js.
// node tools-dev/render-examples.js <folder with playwright-core> <output folder for the pngs>
const fs = require('fs'), path = require('path'), { chromium } = require(process.argv[2]), out = process.argv[3];
const COMMON = `#version 300 es
precision highp float; out vec4 O; uniform vec2 R; uniform int BG;
float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-4);}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,c=b-a;return length(q-c*clamp(dot(q,c)/dot(c,c),0.,1.))-r;}
float cone(vec3 p,vec3 a,vec3 b,float r,float s){vec3 q=p-a,c=b-a;float h=clamp(dot(q,c)/dot(c,c),0.,1.);return length(q-c*h)-mix(r,s,h);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cyl(vec3 p,float r,float h,float e){vec2 d=vec2(length(p.xy)-r,abs(p.z)-h)+e;return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
float tor(vec3 p,float a,float b){return length(vec2(length(p.xz)-a,p.y))-b;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float hash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
`;
const OBJ = {
duck: { aim: 4.6, half: 6.4, map: `vec2 map(vec3 p){p.xy*=rot(.72);
 float b=ell(p-vec3(-.3,0,2.9),vec3(4.5,3.4,2.95)); b=sm(b,ell(p-vec3(-3.9,0,4.6),vec3(1.7,1.35,1.2)),1.6);
 b=sm(b,length(p-vec3(2.,0,7.2))-2.45,.9); b=max(b,-p.z+.05);
 vec3 w=p;w.y=abs(w.y);w-=vec3(-.7,3.05,3.3);w.xz*=rot(.25);float wi=ell(w,vec3(2.3,.75,1.45));b=sm(b,wi,.18);
 vec3 k=p-vec3(4.65,0,6.75);k.xz*=rot(-.12);float bk=min(ell(k-vec3(0,0,.22),vec3(1.35,1.15,.34)),ell(k+vec3(.15,0,.22),vec3(1.05,.95,.3)));
 vec3 e=p;e.y=abs(e.y);float ey=length(e-vec3(3.72,1.42,7.95))-.46;
 vec2 r=U(vec2(b,1.),vec2(bk,2.));return U(r,vec2(ey,3.));}`,
 mat: `vec4 mat(float m,vec3 p,vec3 n){if(m<1.5)return vec4(.96,.68,.05,.7);if(m<2.5)return vec4(1.,.33,.04,.6);return vec4(.03,.03,.05,1.);}` },
cactus: { aim: 6.3, half: 7.4, map: `float rib(vec3 p,float r,float n){return .16*r*cos(atan(p.y,p.x)*n);}
 vec2 map(vec3 p){p.xy*=rot(.35);
 float t=clamp((p.z)/4.6,0.,1.);float pot=max(length(p.xy)-mix(2.25,2.95,t),max(-p.z,p.z-4.6));pot=max(pot*.96,0.)+min(pot,0.)-.12;
 float rim=cyl(p-vec3(0,0,4.5),3.35,.62,.2);pot=min(pot,rim);pot=max(pot,-cyl(p-vec3(0,0,5.6),2.75,1.,.1));
 float so=cyl(p-vec3(0,0,4.5),2.8,.2,.1)-.12*noise(p*4.);
 float st=cap(p,vec3(0,0,4.6),vec3(0,0,11.),1.55)+rib(p,1.,11.);
 vec3 a=p;float l=sm(cap(a,vec3(1.,0,7.),vec3(3.,0,7.3),.72),cap(a,vec3(3.05,0,7.4),vec3(3.1,0,9.8),.82)+rib(a-vec3(3.08,0,0),.5,8.),.5);
 float l2=sm(cap(a,vec3(-1.,0,8.4),vec3(-2.7,0,8.6),.62),cap(a,vec3(-2.75,0,8.7),vec3(-2.8,0,10.6),.7)+rib(a+vec3(2.78,0,0),.45,8.),.5);
 st=sm(st,min(l,l2),.25);
 vec3 f=p-vec3(0,0,12.55);float an=atan(f.y,f.x);float fl=1e3;for(int i=0;i<7;i++){vec3 g=f;g.xy*=rot(float(i)*.8976);g-=vec3(.62,0,.12);g.xz*=rot(.55);fl=min(fl,ell(g,vec3(.72,.34,.13)));}
 float c=length(f-vec3(0,0,.12))-.34;
 vec2 r=U(vec2(pot*.8,1.),vec2(st*.7,2.));r=U(r,vec2(so,3.));r=U(r,vec2(fl*.8,4.));return U(r,vec2(c,5.));}`,
 mat: `vec4 mat(float m,vec3 p,vec3 n){if(m<1.5)return vec4(.9,.36,.17,.12);if(m<2.5){p.xy*=rot(.35);float s=.5+.5*cos(atan(p.y,p.x)*11.);vec3 g=mix(vec3(.16,.55,.3),vec3(.05,.32,.2),smoothstep(.2,1.,s)*step(abs(p.x),1.9));return vec4(g,.18);}if(m<3.5)return vec4(.16,.09,.06,0.);if(m<4.5)return vec4(1.,.24,.45,.2);return vec4(1.,.8,.2,.1);}` },
rocket: { aim: 6.3, half: 7.3, map: `vec2 map(vec3 p){p.xy*=rot(.5);float z=p.z-2.1;float r=length(p.xy);
 float pr=2.15*pow(max(0.,1.-pow(clamp((z-3.2)/7.8,-.6,1.),2.)),.62);float b=max((r-pr)*.62,max(-z,z-11.));b-=.0;
 float ba=cyl(p-vec3(0,0,1.75),1.5,.42,.12);
 float fi=1e3;for(int i=0;i<4;i++){vec3 q=p;q.xy*=rot(float(i)*1.5708);q.x-=2.55;q.z-=2.1;float s=box(q,vec3(1.3,.2,2.1),.14);float cut=dot(q.xz-vec2(.35,1.25),normalize(vec2(.85,1.)));float cut2=dot(q.xz-vec2(-.5,-1.55),normalize(vec2(-.6,-1.)));s=max(s,max(cut,cut2));fi=min(fi,s);}
 vec3 w=p-vec3(0,-2.05,7.6);float ring=tor(w,.86,.2);float gl=ell(w-vec3(0,.12,0),vec3(.8,.3,.8));
 vec2 o=U(vec2(b,1.),vec2(fi*.9,2.));o=U(o,vec2(ba,3.));o=U(o,vec2(ring,3.));return U(o,vec2(gl,4.));}`,
 mat: `vec4 mat(float m,vec3 p,vec3 n){if(m<1.5){if(p.z>10.1)return vec4(.93,.13,.1,.7);if(abs(p.z-4.5)<.32)return vec4(1.,.45,.05,.7);return vec4(.93,.95,.97,.7);}if(m<2.5)return vec4(.93,.13,.1,.7);if(m<3.5)return vec4(.32,.4,.5,.8);return vec4(.05,.42,.75,1.);}` },
cat: { aim: 5.7, half: 6.9, map: `vec2 map(vec3 p){p.xy*=rot(1.02);vec3 s=vec3(p.x,abs(p.y),p.z);
 float b=ell(p-vec3(-.9,0,3.),vec3(2.9,2.5,3.1));b=sm(b,ell(p-vec3(.35,0,5.),vec3(1.75,1.75,2.7)),1.4);
 b=sm(b,ell(s-vec3(-.7,1.75,1.7),vec3(2.1,1.15,1.7)),.5);
 b=sm(b,cap(s,vec3(1.5,.82,4.2),vec3(2.05,.85,.7),.62),.5);b=sm(b,ell(s-vec3(2.45,.88,.5),vec3(.95,.66,.52)),.3);b=sm(b,ell(s-vec3(1.1,2.1,.5),vec3(1.2,.6,.5)),.3);
 float h=ell(p-vec3(1.15,0,8.9),vec3(2.05,2.35,1.95));vec3 mz=s-vec3(2.85,.42,8.3);h=sm(h,length(mz)-.62,.5);h=sm(h,ell(s-vec3(1.6,1.2,8.2),vec3(1.4,1.2,1.)),.5);
 vec3 e=s-vec3(.75,1.42,10.7);e.yz*=rot(.28);float ea=max(max(abs(e.x)*1.1+e.z*.36-.42,abs(e.y)+e.z*.52-.82),-e.z-1.3)*.8-.08;h=sm(h,ea,.3);
 b=sm(b,h,.55);
 float t=1e3;for(int i=0;i<9;i++){float a0=2.7+float(i)*.36,a1=a0+.36;vec3 A=vec3(-.5+3.3*cos(a0),3.15*sin(a0),.62),B=vec3(-.5+3.3*cos(a1),3.15*sin(a1),.62);t=min(t,cap(p,A,B,.6));}
 b=sm(b,t,.35);b=max(b,-p.z+.02);
 float ey=ell(s-vec3(2.62,1.,9.2),vec3(.42,.46,.52));float no=ell(p-vec3(3.42,0,8.62),vec3(.2,.27,.18));
 return U(U(vec2(b*.9,1.),vec2(ey,2.)),vec2(no,3.));}`,
 mat: `vec4 mat(float m,vec3 q,vec3 n){vec3 p=q;p.xy*=rot(1.02);if(m<1.5){vec3 o=vec3(.95,.45,.12);float st=sin(p.z*3.1+noise(p*1.1)*2.6+abs(p.y)*.9);vec3 c=mix(o,vec3(.66,.24,.05),smoothstep(.45,.8,st)*smoothstep(3.1,1.6,p.x-(p.z>7.?-.9:.8)));
  float w=smoothstep(.5,-.3,length((p-vec3(3.1,0,8.05))/vec3(1.5,1.35,.95))-1.);w=max(w,smoothstep(.35,-.2,length((p-vec3(2.1,0,5.3))/vec3(1.2,1.25,2.3))-1.));w=max(w,smoothstep(1.15,.8,p.z)*step(1.35,p.x));
  vec3 e=vec3(p.x,abs(p.y),p.z)-vec3(1.2,1.42,10.85);c=mix(c,vec3(1.,.95,.88),w);if(length(e/vec3(.35,.42,.7))<1.)c=vec3(.98,.6,.55);return vec4(c*(.93+.1*noise(p*9.)),.06);}
  if(m<2.5){vec3 e=vec3(p.x,abs(p.y),p.z)-vec3(3.,1.02,9.2);float pu=length(vec2((abs(p.y)-1.02)*2.3,p.z-9.2));return vec4(pu<.36?vec3(.02):vec3(.35,.72,.25),1.);}return vec4(.95,.4,.4,.5);}` },
blocks: { aim: 5.6, half: 7.3, map: `vec2 map(vec3 p){p.xy*=rot(.52);
 vec3 a=p-vec3(-2.5,0,1.5);a.xy*=rot(.1);vec2 r=vec2(box(a,vec3(1.5),.16),1.);
 vec3 b=p-vec3(2.3,.1,1.5);b.xy*=rot(-.12);r=U(r,vec2(box(b,vec3(1.5),.16),2.));
 vec3 c=p-vec3(-.1,0,3.95);c.xy*=rot(.03);float ar=box(c,vec3(4.,1.45,.93),.14);r=U(r,vec2(ar,3.));
 vec3 d=p-vec3(-1.5,0,6.4);d.xy*=rot(.3);r=U(r,vec2(cyl(d,1.45,1.5,.14),4.));
 vec3 e=p-vec3(2.,0,6.4);e.xy*=rot(-.2);r=U(r,vec2(box(e,vec3(1.35,1.35,1.5),.16),5.));
 vec3 f=p-vec3(.1,0,8.4);float ro=max(box(f-vec3(0,0,.75),vec3(4.,1.45,1.3),.1),dot(vec2(abs(f.x),f.z),normalize(vec2(.62,1.)))-1.95);r=U(r,vec2(ro*.95,6.));return r;}`,
 mat: `vec4 mat(float m,vec3 p,vec3 n){float g=.94+.1*noise(vec3(p.x*1.2,p.y*1.2,p.z*7.));vec3 c=m<1.5?vec3(.12,.5,.85):m<2.5?vec3(1.,.74,.12):m<3.5?vec3(.86,.62,.38):m<4.5?vec3(.2,.66,.42):m<5.5?vec3(.95,.93,.88):vec3(.95,.3,.1);if(m>4.9&&m<5.5){}return vec4(c*g,.22);}` },
mug: { aim: 4.8, half: 6.6, map: `vec2 map(vec3 p){p.xy*=rot(-.45);float r=length(p.xy);float o=cyl(p-vec3(0,0,4.7),3.7,4.7,.4);o=max(o,-cyl(p-vec3(0,0,5.6),3.3,4.7,.5));o-=.03;
 vec3 h=p-vec3(4.1,0,4.8);h.z*=.86;float ha=length(vec2(length(h.xz)-2.05,h.y*.8))-.52;ha=max(ha,-(r-3.5));
 float co=cyl(p-vec3(0,0,7.2),3.35,.35,.05);vec2 a=vec2(sm(o,ha,.35)*.85,1.);return U(a,vec2(co,2.));}`,
 mat: `vec4 mat(float m,vec3 q,vec3 n){vec3 p=q;p.xy*=rot(-.45);if(m>1.5){float f=noise(p*1.3+vec3(0,0,3))*.5+.5*noise(p*3.);float e=smoothstep(2.9,3.3,length(p.xy));return vec4(mix(mix(vec3(.3,.13,.05),vec3(.8,.55,.32),smoothstep(.55,.62,f)*.7),vec3(.75,.48,.26),e),.5);}
  float r=length(p.xy);if(r>3.55&&r<4.2){float a=atan(p.y,p.x);float z=p.z;float w=abs(mod(a*2.55+1.,2.)-1.);float zz=z-3.2-w*1.5;if(abs(zz)<.42)return vec4(1.,.42,.06,.7);if(abs(zz-1.7)<.42)return vec4(.97,.98,1.,.7);}return vec4(.5,.78,.95,.75);}` },
};
const MAIN = `
vec3 nrm(vec3 p){vec2 e=vec2(.004,0);return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));}
float march(vec3 o,vec3 d,float t,float T){for(int i=0;i<220;i++){float h=map(o+d*t).x;if(h<.0015*max(1.,t*.02))return t;t+=h*.8;if(t>T)break;}return -1.;}
float shad(vec3 o,vec3 d){float r=1.,t=.12;for(int i=0;i<70;i++){float h=map(o+d*t).x;r=min(r,7.*h/t);t+=clamp(h,.05,.6);if(r<.005||t>24.)break;}r=clamp(r,0.,1.);return r*r*(3.-2.*r);}
float ao(vec3 p,vec3 n){float a=0.,s=1.;for(int i=1;i<7;i++){float h=.18*float(i)*float(i)*.4+.05;vec3 q=p+n*h;a+=(h-min(map(q).x,q.z))*s;s*=.72;}return clamp(1.-.42*a,0.,1.);}
vec3 env(vec3 d){vec3 c=mix(vec3(.95,.97,1.),vec3(.45,.7,.95),smoothstep(-.1,.9,d.z));c+=1.6*smoothstep(.86,.93,dot(d,normalize(vec3(-.6,-.35,.75))))+.5*smoothstep(.8,.84,d.x)*smoothstep(.0,.2,d.z);return d.z<0.?vec3(.8,.84,.88):c;}
vec4 shade(vec2 uv){float el=radians(40.);vec3 ta=vec3(0,0,AIM);vec3 ro=ta+58.*vec3(0,-cos(el),sin(el));vec3 f=normalize(ta-ro),r=vec3(1,0,0),u=cross(r,f);
 vec3 rd=normalize(f*(58./HALF)+r*uv.x+u*uv.y);float t=march(ro,rd,40.,86.);
 vec3 L=normalize(vec3(-.68,-.5,.82));
 if(t<0.){ if(BG==0)return vec4(0);
   float g=-ro.z/rd.z;vec3 p=ro+rd*g;vec3 c=mix(vec3(.62,.8,.86),vec3(.7,.86,.9),clamp(uv.y*.5+.5,0.,1.))*(1.-.12*dot(uv,uv));
   float s=shad(p+vec3(0,0,.02),L),a=1.;for(int i=1;i<6;i++)a-=.09*max(0.,float(i)*.5-map(p+vec3(0,0,float(i)*.5)).x);c*=mix(.9,1.,s)*clamp(a,.55,1.);return vec4(c+.012*(hash(vec3(uv*431.,1.))-.5),1.);}
 vec3 p=ro+rd*t,n=nrm(p);float m=map(p).y;vec4 a=mat(m,p,n);vec3 col=pow(a.rgb,vec3(2.2));
 float s=shad(p+n*.03,L),o=ao(p,n),df=max(dot(n,L),0.);float wrap=max((dot(n,L)+.3)/1.3,0.);
 vec3 c=col*(vec3(2.35,2.2,1.95)*df*s+vec3(.5,.62,.8)*(.55+.45*n.z)*o+vec3(.3)*o*max(-n.z,0.)+col*.35*wrap*o);
 vec3 rf=reflect(rd,n);float fr=.04+.96*pow(1.-max(dot(n,-rd),0.),5.);c+=env(rf)*fr*a.a*mix(.3,1.,o)*.9;
 vec3 hv=normalize(L-rd);c+=a.a*s*vec3(1.5)*pow(max(dot(n,hv),0.),160.)*1.1+a.a*s*.16*pow(max(dot(n,hv),0.),18.);
 c=c/(1.+.16*c);c=mix(c,vec3(1.)-exp(-c*1.5),.35);return vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}
void main(){vec4 s=vec4(0);for(int j=0;j<4;j++)for(int i=0;i<4;i++){vec2 q=(gl_FragCoord.xy+(vec2(i,j)+.5)/4.-.5+.0)/R*2.-1.;q.x*=R.x/R.y;vec4 c=shade(q);s+=vec4(c.rgb*c.a,c.a);}O=s/16.;}`;
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] });
  const p = await b.newPage(); p.on('console', m => console.log(m.text())); await p.setContent('<canvas></canvas>');
  const only = (process.argv[4] || '').split(',').filter(Boolean), N = 1100;
  const store = path.join(out, 'packed.json'), packed = fs.existsSync(store) ? JSON.parse(fs.readFileSync(store)) : {};
  const jobs = Object.keys(OBJ).map(k => [k, k, 0]).concat([['photo', 'duck', 1]]);
  for (const [name, key, bg] of jobs) {
    if (only.length && !only.includes(name)) continue; const o = OBJ[key];
    const src = COMMON + `#define AIM ${o.aim.toFixed(2)}\n#define HALF ${(o.half * (bg ? 1.18 : 1)).toFixed(2)}\n` + o.map + o.mat + MAIN;
    const r = await p.evaluate(async ([src, N, bg]) => {
      const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
      const mk = (t, s) => { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(h)); return h; };
      const pr = g.createProgram(); g.attachShader(pr, mk(g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(p,0,1);}')); g.attachShader(pr, mk(g.FRAGMENT_SHADER, src)); g.linkProgram(pr); g.useProgram(pr);
      g.uniform2f(g.getUniformLocation(pr, 'R'), N, N); g.uniform1i(g.getUniformLocation(pr, 'BG'), bg); g.enable(g.SCISSOR_TEST);
      const T = 100; for (let y = 0; y < N; y += T) for (let x = 0; x < N; x += T) { g.scissor(x, y, T, T); g.viewport(0, 0, N, N); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); await new Promise(r => setTimeout(r, 4)); }
      const t = document.createElement('canvas'), x = t.getContext('2d'); t.width = t.height = N; x.drawImage(c, 0, 0);
      const d = x.getImageData(0, 0, N, N).data; let l = N, r = 0, to = N, bo = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (d[(j * N + i) * 4 + 3] > 8) { l = Math.min(l, i); r = Math.max(r, i); to = Math.min(to, j); bo = Math.max(bo, j); }
      const w = r - l + 1, h = bo - to + 1, k = bg ? 760 / N : Math.min(1, 900 / Math.max(w, h)), q = document.createElement('canvas'); q.width = Math.round(w * k); q.height = Math.round(h * k);
      const y = q.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(t, l, to, w, h, 0, 0, q.width, q.height);
      return { box: [l, to, r, bo], png: q.toDataURL('image/png'), web: q.toDataURL(bg ? 'image/jpeg' : 'image/webp', bg ? .88 : .86) };
    }, [src, N, bg]);
    fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.png.split(',')[1], 'base64')); packed[name] = r.web; console.log(name, r.box.join(' '), Math.round(r.web.length / 1024) + ' KB');
  }
  fs.writeFileSync(store, JSON.stringify(packed));
  fs.writeFileSync(path.join(__dirname, '../js/examples.js'), '/* Example objects, rendered with tools-dev/render-examples.js. Embedded so the page also works when it is opened as a file. */\nwindow.TiltExamples = ' + JSON.stringify(packed, null, 0) + ';\n');
  await b.close();
})();
