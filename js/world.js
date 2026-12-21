// Everything that does not turn: sky, mountains, lake, waterfalls, rain, gate arches, railway and the shafts below.
import * as T from 'three';
import { Kit, P, L, G, paint, tint, rng, TAU, PI, lerp, clamp, smooth } from './kit.js';
import { PLATES, gate } from './plan.js';
import { U, cityMaterial } from './material.js';
const C = Math.cos, S = Math.sin, col = h => new T.Color(h);
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);} float fbm(vec2 p){return ns(p)*.5+ns(p*2.03)*.26+ns(p*4.1)*.14+ns(p*8.2)*.08;}`;
// sky colours by sun height: [sun elevation, zenith, horizon, sunlight, strength]
const KEYS = [[-.35, 0x101d4a, 0x2f4478, 0x9db6f0, 1.15], [-.12, 0x1a2c62, 0x54507c, 0xa9baf0, .95], [-.02, 0x2f4684, 0xdb8468, 0xff8a55, .8], [.09, 0x4a74b4, 0xf6bd84, 0xffa65c, 3.4], [.34, 0x4389d6, 0xe3e0cf, 0xffcf94, 4.9], [.62, 0x3585d8, 0xc4def0, 0xffe6c4, 4.2], [1, 0x2f7ccb, 0xb4d8ee, 0xfff0d8, 4]];
export function skyAt(e, storm, o) { let i = 0; while (i < KEYS.length - 2 && e > KEYS[i + 1][0]) i++; const a = KEYS[i], b = KEYS[i + 1], t = clamp((e - a[0]) / (b[0] - a[0])); o.zen.copy(col(a[1])).lerp(col(b[1]), t); o.hor.copy(col(a[2])).lerp(col(b[2]), t); o.sun.copy(col(a[3])).lerp(col(b[3]), t); o.k = lerp(a[4], b[4], t) * (1 - storm * .78); const day = smooth(-.15, .25, e), g = new T.Color().setRGB(lerp(.03, .42, day), lerp(.04, .47, day), lerp(.07, .53, day)); o.zen.lerp(g, storm * .85); o.hor.lerp(g.clone().multiplyScalar(1.25), storm * .8); return o; }
export class World {
  constructor(scene, renderer) {
    this.scene = scene; this.r = renderer; this.o = { zen: new T.Color(), hor: new T.Color(), sun: new T.Color(), k: 1 }; this.sunDir = new T.Vector3(); this.moonDir = new T.Vector3();
    const u = this.u = { zen: { value: this.o.zen }, hor: { value: this.o.hor }, sunC: { value: this.o.sun }, sd: { value: this.sunDir }, md: { value: this.moonDir }, t: { value: 0 }, storm: { value: 0 }, night: { value: 0 }, flash: { value: 0 }, plain: { value: 0 } };
    const skyM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
      fragmentShader: NOISE + `varying vec3 d;uniform vec3 zen,hor,sunC,sd,md;uniform float t,storm,night,flash,plain;void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,sd),0.);vec3 c=mix(hor,zen,pow(smoothstep(0.,.75,y),.62));c+=sunC*(pow(s,6.)*.12+pow(s,60.)*.25)*(1.-storm*.8)*smoothstep(-.12,.05,sd.y);
      c+=vec3(1.,.93,.8)*smoothstep(.9994,.9997,s)*9.*(1.-storm)*step(-.03,sd.y)*(1.-plain); float m=dot(v,md);vec3 mc=vec3(.95,.95,.86)*(.82+.18*ns(v.xy*60.));c=mix(c,mc,smoothstep(.99955,.9997,m)*(1.-storm)*step(0.,v.y));c+=vec3(.5,.6,.9)*pow(max(m,0.),220.)*.22*night*(1.-storm);
      if(plain<.5){vec2 q=v.xz/(v.y+.08);vec3 g=floor(v*190.);float st=step(.9965,h21(g.xy+g.z*7.1))*night*(1.-storm)*smoothstep(.02,.3,v.y);c+=st*(.5+.5*sin(t*2.+g.x))*.8;
      float n=fbm(q*1.1+t*.006),dn=fbm(q*1.1+sd.xz*.12+t*.006),cv=smoothstep(.62-storm*.42,.86-storm*.3,n)*smoothstep(0.,.16,v.y);vec3 lit=mix(hor*.75+zen*.15,hor*.9+sunC*.42*(1.-storm),clamp((n-dn)*4.+.55,0.,1.));c=mix(c,lit,cv*.86);}
      c+=flash*vec3(.5,.55,.7);if(v.y<0.)c=mix(c,hor*.72,smoothstep(0.,-.12,v.y));gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    this.sky = new T.Mesh(new T.SphereGeometry(1800, 32, 20), skyM); this.sky.frustumCulled = false; this.sky.renderOrder = -1; scene.add(this.sky);
    this.envScene = new T.Scene(); this.envSky = new T.Mesh(this.sky.geometry, skyM); this.envScene.add(this.envSky); this.pm = new T.PMREMGenerator(renderer); this.envH = -99;
    this.fog = scene.fog = new T.FogExp2(0xffffff, .0011);
    this.sun = new T.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -.0004; s.normalBias = .06; scene.add(this.sun, this.sun.target); this.hemi = new T.HemisphereLight(0xffffff, 0x7a6d5a, .5); scene.add(this.hemi);
    this.fixed = cityMaterial(); this.terrain(); this.lake(); this.structure(); this.rain();
  }
  height(x, z) { const r = Math.hypot(x, z), a = Math.atan2(z, x), n = this.n; const ridge = 1 - Math.abs(n(C(a) * 3 + r * .004, S(a) * 3 + 9) * 2 - 1); const f = n(x * .012, z * .012) * .55 + n(x * .03, z * .03) * .28 + n(x * .08, z * .08) * .17, up = smooth(215, 620, r); return -44 + smooth(205, 262, r) * 14 + up * (120 + 190 * ridge) * (.45 + f * .95) + f * 26 * smooth(225, 330, r) - 90 * smooth(760, 1200, r); }
  terrain() {
    const r0 = rng(31), lat = new Float32Array(4096).map(() => r0()); this.n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), q = (a, b) => lat[((b & 63) << 6) | (a & 63)]; return lerp(lerp(q(i, j), q(i + 1, j), u), lerp(q(i, j + 1), q(i + 1, j + 1), u), v); };
    const NA = 220, NR = 54, pos = [], c = [], idx = []; for (let j = 0; j <= NR; j++) { const r = 200 + Math.pow(j / NR, 1.6) * 1000; for (let i = 0; i <= NA; i++) { const a = i / NA * TAU, x = C(a) * r, z = S(a) * r; pos.push(x, this.height(x, z), z); } }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, d = a + NA + 1; idx.push(a, b, d, b, d + 1, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal; const A = new T.Color(), gr = col(0x5f7f45), pine = col(0x35583c), rock = col(0x94836f), snow = col(0xf3f6fa), sand = col(0xb5a585);
    for (let i = 0; i < N.count; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], ny = N.getY(i), n = this.n(x * .05, z * .05); A.copy(gr).lerp(pine, smooth(.25, .7, n)); A.lerp(sand, smooth(-26, -33, y)); A.lerp(rock, Math.max(smooth(.84, .66, ny), smooth(60, 110, y + n * 30) * .7)); A.lerp(snow, smooth(112, 142, y + n * 46) * smooth(.45, .68, ny)); c.push(A.r, A.g, A.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 })); m.receiveShadow = false; this.scene.add(m); this.land = m;
    const k = new Kit(); const cone = new T.BufferGeometry(), v = [], f = []; for (let q = 0; q < 3; q++) { const o = v.length / 3, y = 2.2 + q * 2.7, rr = 2.6 - q * .7; for (let i = 0; i < 6; i++) v.push(C(i / 6 * TAU) * rr, y, S(i / 6 * TAU) * rr); v.push(0, y + 4.4, 0); for (let i = 0; i < 6; i++) f.push(o + 6, o + (i + 1) % 6, o + i); } cone.setAttribute('position', new T.Float32BufferAttribute(v, 3)); cone.setIndex(f); const cg = cone.toNonIndexed(); cg.computeVertexNormals();
    const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), Z = new T.Vector3(), list = [], r = rng(8); for (let i = 0; i < 9000 && list.length < 2600; i++) { const a = r() * TAU, d = 236 + Math.pow(r(), 1.5) * 430, x = C(a) * d, z = S(a) * d, y = this.height(x, z); if (y < -29 || y > 95 || this.n(x * .02 + 5, z * .02) < .36) continue; const e = 4, sl = Math.hypot(this.height(x + e, z) - y, this.height(x, z + e) - y) / e; if (sl > 1.05) continue; list.push([x, y - .8, z, .9 + r() * 1.1, r() * TAU, r()]); }
    const im = new T.InstancedMesh(cg, new T.MeshStandardMaterial({ roughness: .95 }), list.length); list.forEach((q, i) => { im.setMatrixAt(i, M.compose(V.set(q[0], q[1], q[2]), Q.setFromAxisAngle(Z.set(0, 1, 0), q[4]), Z.set(q[3], q[3] * 1.15, q[3]).clone())); im.setColorAt(i, col(0x2f5a3c).lerp(col(0x5f8a45), q[5] * .8)); }); im.frustumCulled = false; this.scene.add(im); this.trees = im;
  }
  lake() {
    const m = new T.ShaderMaterial({ uniforms: { ...this.u, fogD: { value: .0011 }, lamp: { value: 0 } }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: NOISE + `varying vec3 w;uniform vec3 zen,hor,sunC,sd,md;uniform float t,storm,night,fogD;void main(){vec3 v=normalize(cameraPosition-w);float D=length(cameraPosition-w),k=1./(1.+D*.006);vec2 p=w.xz*.09;float e=.35;vec2 a=vec2(t*.12,t*.09);float n0=fbm(p+a)+fbm(p*2.7-a*1.4)*.5,nx=fbm(p+vec2(e,0.)+a)+fbm((p+vec2(e,0.))*2.7-a*1.4)*.5,nz=fbm(p+vec2(0.,e)+a)+fbm((p+vec2(0.,e))*2.7-a*1.4)*.5;
      vec3 n=normalize(vec3((n0-nx)*(1.+storm*1.6)*k,1.,(n0-nz)*(1.+storm*1.6)*k));float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n);r.y=abs(r.y);vec3 sk=mix(hor,zen,pow(smoothstep(0.,.75,r.y),.62));float day=1.-night*.86;vec3 deep=mix(vec3(.012,.1,.12),vec3(.03,.24,.25),smoothstep(170.,235.,length(w.xz)))*day;
      float sh=smoothstep(118.,66.,length(w.xz));deep*=1.-.55*sh;sk*=1.-.55*sh;vec3 c=mix(deep,sk,f);vec3 h=normalize(v+sd);c+=sunC*pow(max(dot(n,h),0.),420.)*5.*(1.-storm)*step(0.,sd.y);h=normalize(v+md);c+=vec3(.7,.8,1.)*pow(max(dot(n,h),0.),260.)*1.1*night*(1.-storm);
      float foam=smoothstep(236.,247.,length(w.xz)+n0*9.)*.4;c=mix(c,vec3(.85,.93,.93)*(day*.8+.05),foam);c=mix(c,hor,1.-exp(-fogD*fogD*D*D));gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    const g = new T.RingGeometry(1, 330, 72, 10); g.rotateX(-PI / 2); const q = new T.Mesh(g, m); q.position.y = -35; this.scene.add(q); this.water = q;
    const fm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: this.u, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: NOISE + `varying vec2 q;uniform float t,night;uniform vec3 hor;void main(){float n=fbm(vec2(q.x*16.,q.y*5.+t*1.5)),m=ns(vec2(q.x*44.,q.y*9.+t*2.6));float a=smoothstep(0.,.16,q.x)*smoothstep(1.,.84,q.x)*(.45+n*.7)*smoothstep(1.,.96,q.y);gl_FragColor=vec4(mix(vec3(.55,.74,.8),vec3(1.),n*.6+m*.5)*(1.-night*.8)+hor*.06,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    for (const [a, w] of [[2.1, 17], [2.22, 7], [4.75, 13]]) { const g = new T.PlaneGeometry(w, 1, 6, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) + .5, x = p.getX(i), r = 239 + v * v * 84, X = C(a) * r - S(a) * x, Z = S(a) * r + C(a) * x; p.setXYZ(i, X, Math.max(-35, this.height(C(a) * r, S(a) * r) + 2.4 + (1 - Math.abs(x) / w * 2) * 1.5), Z); } this.scene.add(new T.Mesh(g, fm)); }
  }
  structure() {
    const k = new Kit(), st = tint(P.stone, 0xcfc4ae), R0 = PLATES[0].R, TR = 60, TY = 12.6; this.TR = TR; this.TY = TY; k.use(P.bronze);
    // the railway beam
    k.use(P.verdigris).lathe([[TR - .7, TY - .9], [TR + .7, TY - .9], [TR + .9, TY - .1], [TR + .9, TY], [TR - .9, TY], [TR - .9, TY - .1], [TR - .7, TY - .9]], 180); k.use(P.steel).lathe([[TR + .5, TY], [TR + .5, TY + .12], [TR + .35, TY + .12]], 180).lathe([[TR - .35, TY + .12], [TR - .5, TY + .12], [TR - .5, TY]], 180);
    const pylon = (x, z, ry, top, w = 1.3) => k.in(x, 0, z, ry, q => { q.use(st).box(0, -40, 0, w * 2.6, 9, w * 2.6); q.box(0, -31, 0, w * 1.9, 24, w * 1.9).box(0, -7.4, 0, w * 2.3, .8, w * 2.3, ''); q.use(P.verdigris).box(0, -6.6, 0, w * 1.1, top + 6.6, w * 1.1); q.use(P.brass).box(0, -6.6, 0, w * 1.4, .5, w * 1.4, '').box(0, top, 0, w * 1.5, .4, w * 1.5, '').ball(0, top + .95, 0, .5, 10, 7); });
    this.gates = [];
    for (let i = 1; i < 7; i++) {
      const p = PLATES[i], a = p.a; k.push().at(0, 0, 0, -a); // now +x points out through the gate
      const X = 60.95; for (const s of [-1, 1]) pylon(X, s * 22, 0, 13.4);
      const arch = t => [X, 13 + 8.6 * (1 - (t / 22) ** 2), t]; for (let j = 0; j < 24; j++) { const t0 = -22 + j * 44 / 24, t1 = t0 + 44 / 24; k.use(P.verdigris).rod(arch(t0), arch(t1), .34, 7); const u = arch(t0), v = arch(t1); k.use(P.brass).rod([u[0], u[1] - 1.1 * (1 - (t0 / 22) ** 4), u[2]], [v[0], v[1] - 1.1 * (1 - (t1 / 22) ** 4), v[2]], .12, 5); if (j % 2) k.use(P.verdigris).rod([u[0], u[1] - 1.1, u[2]], v, .07, 4); if (j % 3 === 0 && Math.abs(t0) < 15) { const x = Math.sqrt(TR * TR - t0 * t0); k.use(P.steel).rod([u[0], u[1] - .8, t0], [x + (x < X ? 1.7 : 1.7), TY + 4.6, t0], .035, 4); } }
      // name roundel and signal lamp over the crossing
      k.push().at(X, 19.4, 0, PI / 2, PI / 2); k.use(P.white).cyl(0, -.2, 0, 1.5, 1.5, .4, 28); k.use(P.brass).lathe([[1.5, -.26], [1.72, -.26], [1.72, .26], [1.5, .26]], 28); k.pop();
      // platform on the outer side of the line
      const A = 9.5 / 63; for (const [r0, r1, y, h, pt] of [[61.3, 65.2, TY + .2, .4, P.paving], [61.2, 65.4, TY - .2, .35, P.bronze]]) k.use(pt).lathe([[r0, y], [r1, y], [r1, y + h], [r0, y + h], [r0, y]], 14, { a0: -A, a1: A }); k.use(P.brass); for (let j = 0; j <= 14; j++) { const b = lerp(-A, A, j / 14); k.box(C(b) * 65.1, TY + .6, S(b) * 65.1, .06, 1, .06); } k.lathe([[65.05, TY + 1.6], [65.15, TY + 1.6], [65.15, TY + 1.7], [65.05, TY + 1.7]], 14, { a0: -A, a1: A });
      for (const b of [-.11, 0, .11]) { k.use(P.verdigris).rod([C(b) * 64.6, TY + .6, S(b) * 64.6], [C(b) * 64.6, TY + 4, S(b) * 64.6], .1, 6); k.rod([C(b) * 64.6, TY + 3.2, S(b) * 64.6], [C(b) * 62.6, TY + 4.05, S(b) * 62.6], .06, 5); k.use(P.lamp).ball(C(b) * 63.2, TY + 3.6, S(b) * 63.2, .16, 8, 5); } k.use(tint(P.verdigris, 0x4f8f86)).lathe([[61.9, TY + 4.05], [65.7, TY + 4.3], [65.7, TY + 4.4], [61.9, TY + 4.15]], 14, { a0: -A * .85, a1: A * .85 }); k.lathe([[65.7, TY + 4.3], [61.9, TY + 4.05]], 14, { a0: -A * .85, a1: A * .85 });
      for (const s of [-1, 1]) k.use(P.verdigris).rod([64.6, 9.6, s * 21.4], [C(A) * 64.4, TY - .2, S(A * s) * 64.4], .22, 6);
      // the hanging stair: it stops a hand's width above the moving street
      k.push().at(64.3, 0, 8.6); k.use(P.verdigris).cyl(0, .14, 0, .13, .13, TY + 1.2, 8); for (let j = 0; j < 62; j++) { const b = j * .3, y = .14 + j * .2; k.use(P.steel).lathe([[.1, y], [1.25, y], [1.25, y + .06], [.1, y + .06]], 1, { a0: b, a1: b + .34 }); k.use(P.brass).rod([C(b) * 1.22, y + 1, S(b) * 1.22], [C(b + .3) * 1.22, y + 1.2, S(b + .3) * 1.22], .025, 4); if (j % 2) k.rod([C(b) * 1.22, y, S(b) * 1.22], [C(b) * 1.22, y + 1, S(b) * 1.22], .018, 4); } k.pop();
      k.pop();
      const m = a + PI / 6, b = k; k.push().at(0, 0, 0, -m); pylon(65.6, 0, 0, TY - 1.2, 1.1); k.use(P.verdigris).rod([65.6, TY - 4.4, 0], [60, TY - .9, 0], .28, 6).box(62.9, TY - 1.5, 0, 6.4, .6, .7, ''); k.pop();
      // bearing tower under each district
      k.push().at(p.cx, 0, p.cz); k.use(st).lathe([[7, -40], [7, -33], [5.2, -31], [4.6, -19], [5.6, -18.4], [5.6, -17.2], [3.4, -17.2]], 20); k.use(P.brass).lathe([[4.9, -17.2], [4.9, -16.5], [3.3, -16.5]], 28); k.pop();
    }
    // the main bearing and the frame for the two turbines
    k.use(st).lathe([[16, -40], [16, -33.4], [13, -32]], 32).annulus(8, 13, -32, 32).lathe([[8.8, -32], [8.8, -18], [10, -17], [10, -15.6], [6.4, -15.6]], 28);
    this.mesh = new T.Mesh(k.geometry(), this.fixed); this.mesh.castShadow = this.mesh.receiveShadow = true; this.scene.add(this.mesh);
    // two turbines in the lake drive a crown wheel on the main shaft
    this.turb = [0, 1].map(j => { const q = new Kit(); q.use(P.steel).cyl(0, -36, 0, .7, .7, 13.4, 12); q.push().at(0, -25.2, 0).use(P.bronze).gear(18, .5, 0, 1.6, { spokes: 0, solid: true }); q.pop(); q.use(P.dark); for (let i = 0; i < 12; i++) q.in(0, -36.2, 0, i / 12 * TAU, w => w.box(4.4, 0, 0, 7.4, 2.8, .22, '')); q.use(P.iron).lathe([[8.1, -34], [8.1, -33.6], [7.7, -33.6], [7.7, -34]], 32); const a = 1.1 + j * PI, o = new T.Mesh(q.geometry(), this.fixed); o.position.set(C(a) * 21.5, 0, S(a) * 21.5); o.userData.a = a; o.castShadow = true; this.scene.add(o); return o; });
  }
  rain() { const n = 2600, p = new Float32Array(n * 6), e = new Float32Array(n * 2), r = rng(2); for (let i = 0; i < n; i++) { const x = r(), y = r(), z = r(); p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('e', new T.BufferAttribute(e, 1));
    this.rainM = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.u.t, c: { value: new T.Vector3() }, a: { value: 0 }, w: { value: new T.Vector2() }, hor: this.u.hor }, vertexShader: 'attribute float e;uniform float t;uniform vec3 c;uniform vec2 w;varying float f;void main(){vec3 B=vec3(44.,30.,44.);vec3 v=vec3(w.x,-17.,w.y);vec3 p=position*B+v*t;p=mod(p-c,B)-B*.5+c;p-=v*e*.035;f=1.-e*.8;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float f;uniform float a;uniform vec3 hor;void main(){gl_FragColor=vec4(hor*.6+.32,f*a*.42);}' });
    this.rainO = new T.LineSegments(g, this.rainM); this.rainO.frustumCulled = false; this.scene.add(this.rainO); }
  // hour 0..24, storm 0..1; focus = point the shadows should cover, span = half size
  update(s, focus, span, cam, dt) {
    const a = (s.hour - 6) / 24 * TAU, e = S(a) * .93; this.sunDir.set(C(a), S(a) * .93, .42).normalize(); this.moonDir.set(-C(a) * .9, -S(a) * .8 + .12, .5).normalize(); const o = skyAt(this.sunDir.y, s.storm, this.o), u = this.u, night = 1 - smooth(-.1, .12, this.sunDir.y);
    u.t.value = s.real; u.storm.value = s.storm; u.night.value = night; u.flash.value = s.flash; U.uTime.value = s.real; U.uNight.value = Math.max(night, s.storm * .45); U.uWet.value = s.wet; this.night = night; this.fog.color.copy(o.hor); this.fog.density = lerp(.0008, .0036, s.storm * s.storm) * s.fogK; this.water.material.uniforms.fogD.value = this.fog.density;
    const d = this.sunDir.y > -.03 ? this.sunDir : this.moonDir; this.sun.color.copy(o.sun); this.sun.intensity = o.k + s.flash * 2; const q = span * 2 / 2048, f = this.sf || (this.sf = new T.Vector3()); f.set(Math.round(focus.x / q / 4) * q * 4, Math.round(focus.y / q / 4) * q * 4, Math.round(focus.z / q / 4) * q * 4); this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(d, 260); const c = this.sun.shadow.camera; if (c.right !== span) { c.left = c.bottom = -span; c.right = c.top = span; c.near = 20; c.far = 520; c.updateProjectionMatrix(); }
    this.hemi.color.copy(o.zen).lerp(o.hor, .5); this.hemi.intensity = lerp(.3, .9, night); this.scene.environmentIntensity = lerp(1.05, 1.5, night); this.rainO.visible = s.rain > .02; this.rainM.uniforms.a.value = s.rain; this.rainM.uniforms.c.value.copy(cam); this.rainM.uniforms.w.value.set(C(s.windDir) * s.wind * 9, S(s.windDir) * s.wind * 9);
    const key = this.sunDir.y * 6 + s.storm * 3; this.envT = (this.envT || 0) - dt; if (Math.abs(key - this.envH) > .22 && this.envT <= 0) { this.envH = key; this.envT = 1.2; u.plain.value = 1; const old = this.rt; this.rt = this.pm.fromScene(this.envScene, 0, 1, 3000); u.plain.value = 0; this.scene.environment = this.rt.texture; old?.dispose(); }
  }
}
