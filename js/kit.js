// Geometry kit: every solid in the city is written through this class into one vertex format,
// so a whole district (streets, houses, props) is a single draw call.
import * as T from 'three';
export const TAU = Math.PI * 2, PI = Math.PI;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const wrapA = a => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; };
export function rng(seed) {
  let s = seed >>> 0;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.pick = a => a[Math.floor(f() * a.length)]; f.range = (a, b) => a + (b - a) * f();
  return f;
}
// texture layers in the detail array (see material.js)
export const L = { plain: 0, ashlar: 1, brick: 2, tiles: 3, cobble: 4, wood: 5, plate: 6, stucco: 7, slate: 8, leaf: 9, paving: 10, fine: 11 };
// glow codes read by the shader
export const G = { none: 0, window: 1, lamp: 2, fire: 3, dial: 4, jewel: 5 };
const hex = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const paint = (c, layer = 0, o = {}) => ({ c: hex(c), layer, metal: 0, rough: .86, ao: 1, glow: 0, s: .5, ...o });
export const P = {
  brass: paint(0xc79a4b, L.fine, { metal: .92, rough: .34 }), bronze: paint(0x8a5f3a, L.plate, { metal: .85, rough: .46 }),
  steel: paint(0x8d99a6, L.fine, { metal: .9, rough: .36 }), iron: paint(0x3b4048, L.plate, { metal: .7, rough: .55 }),
  blued: paint(0x27427f, L.fine, { metal: .85, rough: .28 }), copper: paint(0xb8663f, L.fine, { metal: .9, rough: .36 }),
  verdigris: paint(0x5fa190, L.plate, { metal: .25, rough: .62 }), stone: paint(0xd9d0be, L.ashlar), pale: paint(0xe9e4d8, L.stucco),
  cobble: paint(0xa39c90, L.cobble), paving: paint(0xc4bcae, L.paving), brick: paint(0xa95b45, L.brick), wood: paint(0x8a5d3b, L.wood),
  dark: paint(0x4b3427, L.wood), leaf: paint(0x5c8a3c, L.leaf), white: paint(0xf2f1ec, L.plain, { rough: .5 }), ruby: paint(0xc2183c, L.plain, { rough: .2, metal: .1 }),
  glass: paint(0x2b3b48, L.plain, { rough: .12, metal: .35, glow: G.window }), lamp: paint(0xffe2a8, L.plain, { glow: G.lamp }), fire: paint(0x3a0d02, L.plain, { glow: G.fire }),
};
export const tint = (p, c, o = {}) => ({ ...p, c: hex(c), ...o });
export const inside = (p, ao = .45) => ({ ...p, ao });

const V = new T.Vector3(), N = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), M = new T.Matrix4(), EU = new T.Euler();
export class Kit {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.mat = []; this.idx = []; this.m = new T.Matrix4(); this.st = []; this.warp = null; this.ground = false; this.p = P.stone; this.rnd = 0; }
  get tris() { return this.idx.length / 3; }
  use(p) { this.p = p; return this; }
  push() { this.st.push(this.m.clone()); return this; }
  pop() { this.m = this.st.pop(); return this; }
  at(x, y, z, ry = 0, rx = 0, rz = 0, s = 1) { this.m.multiply(M.compose(V.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz, 'YXZ')), S.set(s, s, s))); return this; }
  // run f in a moved frame
  in(x, y, z, ry, f, rx = 0, rz = 0) { this.push().at(x, y, z, ry, rx, rz); f(this); return this.pop(); }
  v(x, y, z, nx, ny, nz, u, w, ao = 1) {
    V.set(x, y, z).applyMatrix4(this.m); N.set(nx, ny, nz).transformDirection(this.m);
    if (this.warp) this.warp(V, N);
    const p = this.p, g = this.ground ? .58 + .42 * smooth(-.2, 2.6, V.y) : 1;
    this.pos.push(V.x, V.y, V.z); this.nor.push(N.x, N.y, N.z); this.uv.push(u * p.s, w * p.s);
    this.col.push(p.c[0], p.c[1], p.c[2], p.glow ? this.rnd * 255 : clamp(p.ao * ao * g) * 255); this.mat.push(p.layer, p.metal * 255, p.rough * 255, p.glow);
    return this.pos.length / 3 - 1;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  // quad from four corners, counter-clockwise seen from the front
  quad(a, b, c, d, w = 0, h = 0, ao) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    w = w || Math.hypot(ux, uy, uz); h = h || Math.hypot(vx, vy, vz);
    const i = this.v(...a, nx, ny, nz, 0, 0, ao); this.v(...b, nx, ny, nz, w, 0, ao); this.v(...c, nx, ny, nz, w, h, ao); this.v(...d, nx, ny, nz, 0, h, ao);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  // box standing on y, centred in x and z; skip is a string of faces to leave out from "xXyYzZ"
  box(x, y, z, w, h, d, skip = 'y') {
    const a = x - w / 2, b = x + w / 2, c = y, e = y + h, f = z - d / 2, g = z + d / 2;
    if (!skip.includes('Z')) this.quad([a, c, g], [b, c, g], [b, e, g], [a, e, g]);
    if (!skip.includes('z')) this.quad([b, c, f], [a, c, f], [a, e, f], [b, e, f]);
    if (!skip.includes('X')) this.quad([b, c, g], [b, c, f], [b, e, f], [b, e, g]);
    if (!skip.includes('x')) this.quad([a, c, f], [a, c, g], [a, e, g], [a, e, f]);
    if (!skip.includes('Y')) this.quad([a, e, g], [b, e, g], [b, e, f], [a, e, f]);
    if (!skip.includes('y')) this.quad([a, c, f], [b, c, f], [b, c, g], [a, c, g]);
    return this;
  }
  // revolve [r, y] points round y. sharp = flat bands, a0/a1 limit the sweep, flip = seen from inside
  lathe(pts, seg = 16, { sharp = true, a0 = 0, a1 = TAU, flip = false, facet = false, ao } = {}) {
    let run = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      const [r0, y0] = pts[k], [r1, y1] = pts[k + 1], len = Math.hypot(r1 - r0, y1 - y0); if (len < 1e-6) continue;
      const nr = (y1 - y0) / len, ny = -(r1 - r0) / len, s = flip ? -1 : 1; let row = [];
      const nrm = j => { if (sharp) return [nr, ny]; let a = 0, b = 0; for (const q of [j - 1, j]) if (q >= 0 && q < pts.length - 1) { const l = Math.hypot(pts[q + 1][0] - pts[q][0], pts[q + 1][1] - pts[q][1]) || 1; a += (pts[q + 1][1] - pts[q][1]) / l; b -= (pts[q + 1][0] - pts[q][0]) / l; } const m = Math.hypot(a, b) || 1; return [a / m, b / m]; };
      const n0 = nrm(k), n1 = nrm(k + 1), rr = Math.max(r0, r1, .3);
      for (let i = 0; i < seg; i++) {
        const A = lerp(a0, a1, i / seg), B = lerp(a0, a1, (i + 1) / seg), m = (A + B) / 2, ca = Math.cos(A), sa = Math.sin(A), cb = Math.cos(B), sb = Math.sin(B);
        const ea = facet ? m : A, eb = facet ? m : B;
        const u0 = A * rr, u1 = B * rr;
        const q = [this.v(r0 * ca, y0, r0 * sa, s * n0[0] * Math.cos(ea), s * n0[1], s * n0[0] * Math.sin(ea), u0, run, ao), this.v(r0 * cb, y0, r0 * sb, s * n0[0] * Math.cos(eb), s * n0[1], s * n0[0] * Math.sin(eb), u1, run, ao),
          this.v(r1 * cb, y1, r1 * sb, s * n1[0] * Math.cos(eb), s * n1[1], s * n1[0] * Math.sin(eb), u1, run + len, ao), this.v(r1 * ca, y1, r1 * sa, s * n1[0] * Math.cos(ea), s * n1[1], s * n1[0] * Math.sin(ea), u0, run + len, ao)];
        if (flip) this.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else this.idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
      }
      run += len;
    }
    return this;
  }
  cyl(x, y, z, r0, r1, h, seg = 10, cap = true) { this.push().at(x, y, z); this.lathe(cap ? [[r0, 0], [r1, h], [0, h]] : [[r0, 0], [r1, h]], seg); return this.pop(); }
  // cylinder between two points
  rod(a, b, r, seg = 6, r2 = r) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); this.push();
    this.m.multiply(new T.Matrix4().compose(new T.Vector3(...a), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1)));
    this.lathe([[0, 0], [r, 0], [r2, len], [0, len]], seg); return this.pop();
  }
  ball(x, y, z, r, seg = 10, ring = 6, sy = 1) { const p = []; for (let i = 0; i <= ring; i++) { const a = -PI / 2 + PI * i / ring; p.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * sy]); } this.push().at(x, y, z); this.lathe(p, seg, { sharp: false }); return this.pop(); }
  // flat ring, facing up, with radial metres as v and arc metres as u
  annulus(r0, r1, y, seg = 48, a0 = 0, a1 = TAU, up = true) { return this.lathe(up ? [[r1, y], [r0, y]] : [[r0, y], [r1, y]], seg, { a0, a1 }); }
  // extrude a closed [x, z] outline (counter-clockwise seen from above) between y0 and y1; the caps are fanned from centre c
  prism(o, y0, y1, c = [0, 0], cap = 'both') {
    const n = o.length; let run = 0;
    for (let i = 0; i < n; i++) { const a = o[i], b = o[(i + 1) % n], w = Math.hypot(b[0] - a[0], b[1] - a[1]); if (w > 1e-5) { this.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]); run += w; } }
    for (const [y, s] of [[y1, 1], [y0, -1]]) { if (cap !== 'both' && cap !== (s > 0 ? 'top' : 'bottom')) continue; const k = this.v(c[0], y, c[1], 0, s, 0, c[0], c[1]), f = this.pos.length / 3; for (const q of o) this.v(q[0], y, q[1], 0, s, 0, q[0], q[1]); for (let i = 0; i < n; i++) s > 0 ? this.idx.push(k, f + (i + 1) % n, f + i) : this.idx.push(k, f + i, f + (i + 1) % n); }
    return this;
  }
  // a gear lying flat: true involute teeth on the rim, a web with spokes, a hub
  gear(z, mod, y0, y1, { spokes = 0, hub = .18, rim = .14, bore = 0, web = .3, solid = false } = {}) {
    const o = gearOutline(z, mod), Rr = (z / 2 - 1.25) * mod, ri = solid ? 0 : Rr * (1 - rim), n = o.length;
    for (let i = 0; i < n; i++) { const a = o[i], b = o[(i + 1) % n]; this.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]); }
    for (const [y, s] of [[y1, 1], [y0, -1]]) {
      const f = this.pos.length / 3;
      for (const q of o) { const l = Math.hypot(q[0], q[1]); this.v(q[0], y, q[1], 0, s, 0, q[0], q[1]); this.v(q[0] / l * ri, y, q[1] / l * ri, 0, s, 0, q[0] / l * ri, q[1] / l * ri); }
      for (let i = 0; i < n; i++) { const a = f + i * 2, b = f + ((i + 1) % n) * 2; s > 0 ? this.idx.push(a, a + 1, b, b, a + 1, b + 1) : this.idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    if (solid) return this;
    this.lathe([[ri, y0], [ri, y1]], Math.min(48, z), { flip: true });
    if (!hub) return this;
    const rh = Math.max(Rr * hub, bore * 1.6), ym = (y0 + y1) / 2, t = (y1 - y0) * web;
    this.lathe([[rh, y0 - t * .3], [rh, y1 + t * .3], [bore, y1 + t * .3]], 14); this.lathe([[bore, y0 - t * .3], [rh, y0 - t * .3]], 14);
    const w = Rr * .11; for (let i = 0; i < spokes; i++) this.in(0, 0, 0, i / spokes * TAU, k => k.box((ri + rh) / 2 , ym - t, 0, ri - rh + .02 * Rr, t * 2, w, ''));
    return this;
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aCol', new T.BufferAttribute(new Uint8Array(this.col), 4, true)); g.setAttribute('aMat', new T.BufferAttribute(new Uint8Array(this.mat), 4, false));
    g.setIndex(this.pos.length / 3 > 65535 ? new T.Uint32BufferAttribute(this.idx, 1) : new T.Uint16BufferAttribute(this.idx, 1)); return g;
  }
}
// Involute gear outline, tooth 0 centred on angle 0. Pressure angle 20 degrees, a hair of backlash.
const cache = new Map();
export function gearOutline(z, m, steps = 4) {
  const key = z + '/' + m; if (cache.has(key)) return cache.get(key);
  const pa = 20 * PI / 180, r = z * m / 2, rb = r * Math.cos(pa), ra = r + m, rf = r - 1.25 * m, inv = a => Math.tan(a) - a, half = PI / (2 * z) - .02 * m / r / 2, out = [];
  const at = q => half + inv(pa) - inv(Math.acos(Math.min(1, rb / q)));       // half-thickness angle at radius q
  const start = Math.max(rb, rf), fl = []; for (let i = 0; i <= steps; i++) { const q = lerp(start, ra, i / steps); fl.push([q, Math.max(.0005, at(q))]); }
  for (let k = 0; k < z; k++) {
    const c = k / z * TAU, p = (q, a) => out.push([Math.cos(c + a) * q, Math.sin(c + a) * q]);
    p(rf, -Math.max(fl[0][1], .0005) - .002); for (const [q, a] of fl) p(q, -a); for (const [q, a] of [...fl].reverse()) p(q, a); p(rf, fl[0][1] + .002);
  }
  cache.set(key, out); return out;
}
