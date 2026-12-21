// The seven buildings you can go inside. Each returns static shapes, moving parts, glass,
// collision solids, floors to stand on and lamps. Doors face local angle 0 (+x).
import { Kit, P, L, G, paint, tint, inside, rng, TAU, PI, lerp, clamp, smooth, wrapA } from './kit.js';
import { tree } from './houses.js';
const C = Math.cos, S = Math.sin, HP = PI / 2;
const cream = paint(0xf1ebdd, L.stucco), plaster = inside(cream, .5), floorW = inside(paint(0xa9764a, L.wood), .5), floorS = inside(paint(0xcfc6b4, L.paving), .5), inBrick = inside(P.brick, .5), inStone = inside(P.stone, .5), trim = paint(0xf0ebdf, L.plain, { rough: .7 });
const IN = o => { const q = {}; for (const k in o) q[k] = inside(o[k], .55); return q; };
const I = IN(P);
// A wall between an outer outline ro(angle) and an inner one, with real openings (doors and windows).
export function wall(k, ro, ri, y0, y1, gaps, seg, po, pi) {
  const fo = typeof ro === 'function' ? ro : () => ro, fi = typeof ri === 'function' ? ri : () => ri, cut = new Set(); for (let i = 0; i < seg; i++) cut.add(+(i / seg * TAU - PI / 8).toFixed(6));
  const norm = a => { a = (a + PI / 8) % TAU; if (a < 0) a += TAU; return a - PI / 8; }; for (const g of gaps) { cut.add(norm(g.a - g.h)); cut.add(norm(g.a + g.h)); }
  const A = [...cut].sort((a, b) => a - b).filter((a, i, q) => !i || a - q[i - 1] > 1e-4), pt = (f, a, y) => { const r = f(a); return [C(a) * r, y, S(a) * r]; };
  for (let i = 0; i < A.length; i++) {
    const a = A[i], b = i + 1 < A.length ? A[i + 1] : A[0] + TAU, m = (a + b) / 2, open = gaps.filter(g => Math.abs(wrapA(m - g.a)) < g.h).sort((p, q) => p.y0 - q.y0); let y = y0;
    const solid = (u, v) => { if (v - u < .001) return; k.use(po).quad(pt(fo, b, u), pt(fo, a, u), pt(fo, a, v), pt(fo, b, v)); if (pi) k.use(pi).quad(pt(fi, a, u), pt(fi, b, u), pt(fi, b, v), pt(fi, a, v)); };
    for (const g of open) { const g0 = Math.max(y0, g.y0), g1 = Math.min(y1, g.y1); if (g1 <= y0 || g0 >= y1) continue; solid(y, g0); k.use(trim); if (g0 > y0) k.quad(pt(fo, b, g0), pt(fo, a, g0), pt(fi, a, g0), pt(fi, b, g0)); if (g1 < y1) k.quad(pt(fi, b, g1), pt(fi, a, g1), pt(fo, a, g1), pt(fo, b, g1)); y = g1; }
    solid(y, y1);
  }
  k.use(trim); for (const g of gaps) { const u = Math.max(y0, g.y0), v = Math.min(y1, g.y1); if (v <= u) continue; const a = g.a - g.h, b = g.a + g.h; k.quad(pt(fo, a, u), pt(fi, a, u), pt(fi, a, v), pt(fo, a, v)); k.quad(pt(fi, b, u), pt(fo, b, u), pt(fo, b, v), pt(fi, b, v)); }
}
const octo = ap => a => ap / C(((a + PI / 8) % (PI / 4) + PI / 4) % (PI / 4) - PI / 8);
const doorGap = (r, w = 2.4, h = 3) => ({ a: 0, h: w / 2 / r, y0: 0, y1: h });
const ringWall = (r0, r1, y0, y1, gaps = []) => ({ t: 'r', r0, r1, y0, y1, gaps });
const disc = (x, z, r, y0 = 0, y1 = 3) => ({ t: 'c', x, z, r, y0, y1 });
const box = (x, z, w, d, a = 0, y0 = 0, y1 = 3) => ({ t: 'b', x, z, w, d, a, y0, y1 });
function rail(k, r, y, a0, a1, h = 1.05, p = P.brass) { const n = Math.max(2, Math.ceil((a1 - a0) * r / .8)); for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); k.use(I.iron).box(C(a) * r, y, S(a) * r, .05, h, .05); } k.use(p).lathe([[r - .04, y + h], [r + .04, y + h], [r + .04, y + h + .07], [r - .04, y + h + .07], [r - .04, y + h]], n * 2, { a0, a1 }); k.use(I.iron).lathe([[r + .015, y + h * .5], [r + .015, y + h * .5 + .03], [r - .015, y + h * .5 + .03]], n * 2, { a0, a1 }); }
const lampHang = (k, x, y, z, len = 1) => { k.use(P.iron).cyl(x, y + .35, z, .02, .02, len, 4, false); k.use(P.brass).cyl(x, y + .22, z, .26, .05, .16, 10); k.rnd = .5; k.use(paint(0xffe2a8, 0, { glow: G.dial })).ball(x, y + .12, z, .15, 12, 8); };
const mv = (build, update, o = {}) => ({ build, update, ...o });
const spin = f => (o, s) => { o.rotation.y = f(s); };

// --- Regulator tower ------------------------------------------------------------------------------------
const TW = { th0: .5, pitch: 8, top: 40, floors: [14, 28] }, bodyR = octo(8.7);
const helixY = a => { let t = (a - TW.th0) % TAU; if (t < 0) t += TAU; return t / TAU * TW.pitch; };
export const helixAng = y => TW.th0 + y / TW.pitch * TAU;
export const PENDULUM = 7.2;                                  // seconds, the real period of a 12.9 m pendulum
export function beat(t) { const h = PENDULUM / 2, q = t / h + .5, n = Math.floor(q), f = (q - n) * h; return { n, swing: Math.sin(t / PENDULUM * TAU), step: (n + smooth(0, .22, f) - 1) * TAU / 60, tick: f }; }
function tower() {
  const k = new Kit(), glass = new Kit(), gaps = [doorGap(8.7, 2.6, 3.4)];
  for (let j = 0; j < 4; j++) gaps.push({ a: j * HP, h: .37, y0: 30.1, y1: 36.9 });
  for (const [a, y] of [[1.2, 4], [2.75, 6], [-1.95, 8.4], [-.4, 10.4], [1.2, 17], [2.75, 19], [-1.95, 21.4], [-.4, 23.4], [2.36, 15.6], [-.785, 16.4]]) gaps.push({ a, h: .07, y0: y, y1: y + 2.6 });
  wall(k, bodyR, 7.9, 0, 40, gaps, 40, tint(P.stone, 0xe2d8c4), plaster);
  k.use(tint(P.stone, 0xb9ae9c)); for (const [y, h, e] of [[0, 1, .35], [13.2, .7, .4], [27.2, .7, .4], [38.6, .5, .5]]) for (let i = 0; i < 40; i++) { const a = i / 40 * TAU - PI / 8, b = a + TAU / 40, m = (a + b) / 2; if (y < 2 && Math.abs(wrapA(m)) < .17) continue; const r0 = bodyR(a + 1e-4) + e, r1 = bodyR(b - 1e-4) + e, i0 = bodyR(a + 1e-4), i1 = bodyR(b - 1e-4), p = (r, q, z) => [C(q) * r, z, S(q) * r]; k.quad(p(r1, b, y), p(r0, a, y), p(r0, a, y + h), p(r1, b, y + h)); k.quad(p(r1, b, y + h), p(r0, a, y + h), p(i0, a, y + h), p(i1, b, y + h)); if (y) k.quad(p(i1, b, y), p(i0, a, y), p(r0, a, y), p(r1, b, y)); }
  for (let i = 0; i < 8; i++) { const a = (i + .5) * PI / 4; k.use(tint(P.stone, 0xcabfa9)).in(C(a) * 9.35, 0, S(a) * 9.35, -a, q => q.box(0, 0, 0, .9, 40, .9)); }
  k.use(P.dark).in(8.72, 0, 0, HP, q => { for (const s of [-1, 1]) q.box(s * 1.98, 0, .06, 1.2, 3.1, .12, 'zy'); }); k.use(P.paving).box(9.9, 0, 0, 1.6, .16, 4);
  // dial surrounds: a square with a round hole
  for (let j = 0; j < 4; j++) k.in(0, 33.5, 0, -j * HP + HP, q => { const n = 48, R = 3.05, H = 3.5, z = 8.86, sq = a => { const m = Math.max(Math.abs(C(a)), Math.abs(S(a))); return [C(a) / m * H, S(a) / m * H]; }; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, A = sq(a), B = sq(b); q.use(tint(P.stone, 0xeae2d0)).quad([C(a) * R, S(a) * R, z], [A[0], A[1], z], [B[0], B[1], z], [C(b) * R, S(b) * R, z]); q.use(P.brass).quad([C(a) * R, S(a) * R, z + .1], [C(a) * (R + .25), S(a) * (R + .25), z + .1], [C(b) * (R + .25), S(b) * (R + .25), z + .1], [C(b) * R, S(b) * R, z + .1]).quad([C(b) * R, S(b) * R, z - .5], [C(a) * R, S(a) * R, z - .5], [C(a) * R, S(a) * R, z + .1], [C(b) * R, S(b) * R, z + .1]); }
    for (const [x, y, w, h] of [[0, 3.5, 7.3, .35], [0, -3.8, 7.3, .35]]) q.use(trim).box(x, y, z + .1, w, h, .5, ''); q.use(tint(P.stone, 0xe2d8c4)); for (const s of [-1, 1]) q.box(s * 3.5, -3.5, z - .3, .3, 7, .62, 'yY');
    q.use(paint(0xfaf6ea, 0, { glow: G.dial, rough: .4 })).quad([-R, -R, z - .3], [R, -R, z - .3], [R, R, z - .3], [-R, R, z - .3]).quad([R, -R, z - .34], [-R, -R, z - .34], [-R, R, z - .34], [R, R, z - .34]);
    for (let i = 0; i < 60; i++) { const big = i % 5 === 0; q.push().at(0, 0, z - .27, 0, 0, -i / 60 * TAU); q.use(paint(big ? 0x1c2f5c : 0x51618a)); q.quad([-(big ? .11 : .03), big ? 2.05 : 2.72, 0], [big ? .11 : .03, big ? 2.05 : 2.72, 0], [big ? .15 : .03, 2.9, 0], [-(big ? .15 : .03), 2.9, 0]); q.pop(); } });
  // floors
  const slab = (y, r0, r1, p = floorW) => { k.use(p).annulus(r0, r1, y, 40); k.use(inside(P.dark, .4)).annulus(r0, r1, y - .3, 40, 0, TAU, false); k.use(inside(P.dark, .5)).lathe([[r1, y - .3], [r1, y]], 40).lathe([[r0, y - .3], [r0, y]], 24, { flip: true }); };
  k.use(floorS).annulus(0, 7.95, .03, 40); slab(14, .5, 6); slab(28, 1.25, 6); slab(40, .4, 6);
  // the stair: 200 steps in one long helix
  const n = 200; for (let i = 0; i < n; i++) { const a = TW.th0 + i / n * 10 * PI, b = a + 10 * PI / n, y = (i + 1) / n * TW.top, r0 = 6.02, r1 = 7.88, p = (r, q, z) => [C(q) * r, z, S(q) * r]; k.use(inside(P.paving, .55)).quad(p(r1, b, y), p(r1, a, y), p(r0, a, y), p(r0, b, y), .55, 1.8); k.use(inside(P.stone, .5)).quad(p(r1, a, y - .2), p(r0, a, y - .2), p(r0, a, y), p(r1, a, y)); k.use(inside(P.dark, .4)).quad(p(r0, b, y - .28), p(r0, a, y - .28), p(r1, a, y - .28), p(r1, b, y - .28)).quad(p(r0, a, y - .28), p(r0, b, y - .28), p(r0, b, y), p(r0, a, y));
    const near = TW.floors.some(f => Math.abs(y - f) < .62); if (!near && y < 39.6) { k.use(I.iron).box(C(a) * 6.08, y, S(a) * 6.08, .045, 1, .045); k.use(P.brass).rod([C(a) * 6.08, y + 1, S(a) * 6.08], [C(b) * 6.08, y + 1.2, S(b) * 6.08], .035, 5); } }
  for (const f of TW.floors) rail(k, 5.86, f, helixAng(f) + .62, helixAng(f) - .62 + TAU);
  const land1 = TW.th0 + TAU * .66; k.use(floorW).annulus(6, 7.95, 40, 28, TW.th0, land1); k.use(inside(P.dark, .4)).annulus(6, 7.95, 39.72, 28, TW.th0, land1, false); rail(k, 5.9, 40, land1, TW.th0 + TAU); k.in(0, 40, 0, -land1, q => { q.use(P.brass).box(6.95, 1, 0, 1.9, .07, .07, ''); for (let i = 0; i < 4; i++) q.use(I.iron).box(6.1 + i * .55, 0, 0, .05, 1, .05); });
  // ground hall: benches, a model of the city, banners
  k.use(I.dark).cyl(0, 0, 0, 1.5, 1.5, .85, 24); k.use(P.brass).cyl(0, .85, 0, 1.7, 1.7, .08, 32);
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; if (Math.abs(wrapA(a)) > .4) k.in(C(a) * 4.2, 0, S(a) * 4.2, -a + HP, q => { q.use(I.wood).box(0, .4, 0, 1.8, .08, .5, '').box(0, .5, -.24, 1.8, .5, .06, ''); for (const s of [-.8, .8]) q.box(s, 0, 0, .08, .4, .45); }); }
  // pendulum room: brass ring in the floor with degree marks, workbench, spare gears
  k.use(P.brass).annulus(1.9, 2, 14.02, 48); for (let i = 0; i < 36; i++) k.in(0, 14.02, 0, i / 36 * TAU, q => q.use(P.brass).quad([2, 0, .02], [2.25, 0, .02], [2.25, 0, -.02], [2, 0, -.02]));
  k.in(-3.9, 14, 0, HP, q => { q.use(I.wood).box(0, .85, 0, 2.6, .09, .85, ''); for (const x of [-1.2, 1.2]) q.box(x, 0, 0, .1, .85, .7); q.use(P.brass); q.push().at(-.6, .96, 0); q.gear(20, .03, 0, .05, { spokes: 5, bore: .03 }); q.pop().push().at(.3, .96, .12); q.gear(14, .03, 0, .05, { spokes: 4, bore: .03 }); q.pop(); q.use(P.steel).box(.9, .94, 0, .5, .3, .3, ''); });
  // clock room: cast frame round the movement
  for (const x of [-1.05, 1.05]) { k.use(P.verdigris); for (const z of [-2.35, 2.35]) k.box(x, 28, z, .2, 5.6, .28).box(x, 28, z, .5, .2, .6); k.box(x, 33.3, 0, .2, .32, 5, '').box(x, 31.7, 0, .16, .3, 4.7, '').box(x, 29.3, 0, .16, .26, 4.7, ''); } for (const z of [-2.35, 2.35]) k.box(0, 33.3, z, 2.2, .3, .24, '').box(0, 28.3, z, 2.2, .2, .2, '');
  rail(k, 3.2, 28, 0, TAU);
  // belfry: eight piers, arches, spire
  const arches = [0, 1, 2, 3].map(j => ({ a: j * HP, h: .27, y0: 40, y1: 44.6 })).concat([0, 1, 2, 3].map(j => ({ a: (j + .5) * HP, h: .2, y0: 41.2, y1: 44.2 }))); wall(k, bodyR, 7.95, 40, 47, arches, 40, tint(P.stone, 0xe9dfcb), plaster);
  k.use(P.paving).lathe([[8.6, 38.9], [11.1, 39.7], [11.1, 40], [7.9, 40]], 32); k.use(trim); for (let i = 0; i < 24; i++) k.in(0, 38.6, 0, i / 24 * TAU, q => q.box(9.8, 0, 0, 2, .7, .3, '')); rail(k, 10.85, 40, 0, TAU);
  k.use(trim).lathe([[8.9, 47], [9.7, 47.3], [9.7, 47.8], [8.6, 47.8]], 8, { a0: PI / 8, a1: TAU + PI / 8, facet: true }); k.use(inside(P.dark, .3)).annulus(0, 8.5, 46.9, 24, 0, TAU, false);
  k.use(P.verdigris).lathe([[9, 47.8], [6.2, 51], [4.6, 52.4]], 8, { a0: PI / 8, a1: TAU + PI / 8, facet: true }); k.use(trim).lathe([[4.3, 52.4], [4.3, 56], [4.9, 56.2], [4.9, 56.7]], 8, { a0: PI / 8, a1: TAU + PI / 8, facet: true }); for (let i = 0; i < 8; i++) { k.rnd = .01; k.in(0, 53, 0, -i * PI / 4 + HP, q => q.use(P.glass).box(0, 0, 3.99, 1.4, 2.4, .06, 'zy')); }
  k.use(P.verdigris).lathe([[4.8, 56.7], [3, 59], [1.4, 64], [.22, 71]], 8, { a0: PI / 8, a1: TAU + PI / 8, facet: true }); k.use(P.brass).ball(0, 71.6, 0, .75, 14, 9).cyl(0, 72.2, 0, .09, .03, 3, 6);
  for (const a of [.785, 2.356, -.785, -2.356]) { lampHang(k, C(a) * 4, 11, S(a) * 4, 2.6); lampHang(k, C(a) * 4, 25, S(a) * 4, 2.6); lampHang(k, C(a) * 4.6, 37, S(a) * 4.6, 2.6); }
  // vertical shaft for the four dials
  const escO = []; for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, d = TAU / 30; escO.push([C(a - d * .5) * 1.3, S(a - d * .5) * 1.3], [C(a - d * .12) * 1.36, S(a - d * .12) * 1.36], [C(a) * 1.6, S(a) * 1.6], [C(a + .012) * 1.6, S(a + .012) * 1.6], [C(a + d * .1) * 1.3, S(a + d * .1) * 1.3]); }
  const side = q => q.at(0, 0, 0, 0, 0, HP); // lay a flat gear on its side, axis along x
  const parts = [
    mv(k => { k.use(P.brass); side(k); k.push(); const y0 = -.07, y1 = .07; k.prism(escO, y0, y1); k.pop(); k.use(P.steel).cyl(0, -1.2, 0, .1, .1, 2.4, 10); k.push().at(0, .62, 0); k.use(P.brass).gear(36, .06, -.07, .07, { spokes: 6, bore: .1 }); k.pop(); k.use(P.ruby).cyl(0, 1.02, 0, .2, .2, .06, 12).cyl(0, -1.08, 0, .2, .2, .06, 12); }, (o, s) => { o.position.set(0, 29.64, 0); o.rotation.x = s.beat.step; }),
    mv(k => { side(k); k.use(P.steel).cyl(0, -1.2, 0, .07, .07, 2.4, 8); k.push().at(0, .62, 0); k.gear(10, .06, -.1, .1, { solid: true }); k.pop(); k.push().at(0, -.62, 0); k.gear(10, .09, -.12, .12, { solid: true }); k.pop(); }, (o, s) => { o.position.set(0, 29.64 + S(.5) * 1.38, C(.5) * 1.38); o.rotation.x = -(s.beat.step) * 3.6 + .1; }),
    mv(k => { side(k); k.push().at(0, -.62, 0); k.use(P.brass).gear(48, .09, -.09, .09, { spokes: 6, bore: .1 }); k.pop(); k.use(P.dark).cyl(0, -.4, 0, .75, .75, .9, 18); k.use(tint(P.wood, 0xd9c08a, { s: 3 })).cyl(0, -.36, 0, .8, .8, .82, 18, false); k.use(P.steel).cyl(0, -1.2, 0, .1, .1, 2.4, 8); }, (o, s) => { o.position.set(0, 29.64 + S(.5) * 1.38 + S(.75) * 2.61, C(.5) * 1.38 - C(.75) * 2.61); o.rotation.x = s.beat.step * .75; }),
    mv(k => { // anchor, with the pendulum rod and bob
      k.use(P.blued); for (const s of [-1, 1]) k.rod([0, 0, 0], [0, -1.02, s * 1.19], .1, 6, .07).box(0, -1.2, s * 1.19, .3, .2, .12, ''); k.use(P.ruby); for (const s of [-1, 1]) k.box(0, -1.24, s * 1.14, .26, .09, .08, '');
      k.use(P.steel); side(k.push()); k.cyl(0, -1.2, 0, .08, .08, 2.4, 8); k.pop(); k.use(P.wood).box(.4, -12.4, 0, .1, 12.4, .2, ''); k.push().at(.4, -12.9, 0, 0, 0, HP); k.use(P.brass).lathe([[0, -.34], [.75, -.2], [1.05, 0], [.75, .2], [0, .34]], 32, { sharp: false }); k.pop(); k.use(P.steel).cyl(.4, -14.4, 0, .02, .07, .6, 8);
    }, (o, s) => { o.position.set(0, 31.9, 0); o.rotation.x = s.beat.swing * .062; }),
    mv(k => { k.use(P.bronze).lathe([[0, 2.2], [.5, 2.15], [.75, 1.8], [.85, 1], [1.15, .35], [1.5, 0], [1.38, 0], [.95, .5], [.6, 1.7]], 28, { sharp: false }); k.use(P.iron).ball(0, .1, 0, .22, 8, 6).cyl(0, .1, 0, .04, .04, 1.7, 5, false); k.use(P.dark).box(0, 2.15, 0, 3, .4, .4, ''); }, (o, s) => { o.position.set(0, 43.2, 0); o.rotation.z = S(s.bell * 9) * .5 * Math.exp(-s.bell * .5); }),
    mv(k => { k.use(P.brass).push().at(0, .95, 0).gear(60, .013, 0, .05, { spokes: 6, bore: .03 }); k.pop(); }, spin(s => s.phi0)),
  ];
  // the six districts of the model, turning exactly as the real ones do
  for (let i = 1; i < 7; i++) parts.push(mv(k => k.use(i % 2 ? P.copper : P.brass).gear(s.PL[i].z, .013, 0, .05, { spokes: 5, bore: .03 }), (o, s) => { const p = s.PL[i], q = .013 / 2; o.position.set(p.cx * q, .95, p.cz * q); o.rotation.y = s.phis[i]; }));
  for (let j = 0; j < 4; j++) for (const [h, len, w, z] of [[0, 2.75, .13, .14], [1, 1.8, .2, .08]]) parts.push(mv(k => { k.use(tint(P.blued, 0x1c2f5c, { metal: .2, rough: .5 })); k.quad([-w, -.5, 0], [w, -.5, 0], [w * .9, len * .8, 0], [-w * .9, len * .8, 0]).quad([-w * 1.6, len * .74, 0], [w * 1.6, len * .74, 0], [0, len, 0], [0, len, 0]); k.push().at(0, 0, -.05, 0, HP).cyl(0, 0, 0, .28, .28, .08, 16); k.pop(); }, (o, s) => { o.rotation.order = 'YXZ'; const a = j * HP; o.position.set(C(a) * (8.62 + z), 33.5, -S(a) * (8.62 + z)); o.rotation.y = HP + a; const m = s.dial; o.rotation.z = -(h ? m / 12 : m) * TAU; }, { cast: false }));
  // leading-off rods from the movement to each dial
  for (let j = 0; j < 4; j++) parts.push(mv(k => { side(k); k.use(P.steel).cyl(0, 1.2, 0, .05, .05, 7.2, 6); k.push().at(0, 8, 0).use(P.brass).gear(24, .04, 0, .08, { spokes: 4, bore: .05 }); k.pop(); }, (o, s) => { o.rotation.order = 'YXZ'; o.position.y = 33.5; o.rotation.y = j * HP + PI; o.rotation.x = s.dial * TAU; }));
  const s = { PL: null };
  return { k, glass, parts, ref: s, R: 9.6, solids: [ringWall(7.6, 9.4, 0, 40, [{ a: 0, h: .15, y1: 3.4 }]), ringWall(7.6, 8.8, 40, 47, [0, 1, 2, 3].map(j => ({ a: j * HP, h: .23, y1: 45 }))), ringWall(10.55, 13, 39, 47), disc(0, 0, 1.9, 0, 3), disc(0, 0, 3.4, 28, 33), disc(0, 0, 1, 42, 45), box(-3.9, 0, 1, 2.7, 0, 14, 16)],
    floor(x, z, y) { const r = Math.hypot(x, z), a = Math.atan2(z, x), c = []; if (r < 9.7 || y < 10) c.push(0); if (r <= 6.03) c.push(14, 28, 40); else if (r < 8) { const h = helixY(a); for (let i = 0; i < 5; i++) c.push(h + i * TW.pitch); let t = (a - TW.th0) % TAU; if (t < 0) t += TAU; if (t < TAU * .66) c.push(40); } if (r >= 7.8 && r < 11) c.push(40); let b = -1e9; for (const f of c) if (f <= y + .55 && f > b) b = f; return b; },
    lights: [[0, 9, 3.4, 26], [0, 24, 3.4, 26], [0, 36.6, 0, 30], [0, 45, 0, 14]], rooms: [[0, 'Ground hall'], [13.4, 'Pendulum room'], [27.4, 'Clock room'], [39.4, 'Belfry']], inR: 7.8 };
}
// --- Mainspring hall -------------------------------------------------------------------------------------
export function springRibbon(f, geo, turns = 11) { // real mainspring behaviour: wound coils pack on the arbor, the rest lie against the barrel
  const N = 720, t = .16, r0 = .95, R = 6.2, Ltot = turns * TAU * 4.2, p = geo.attributes.position, nn = geo.attributes.normal; let a = 0, r, i = 0; const Lw = Ltot * clamp(f, .03, .97), ro = Math.sqrt(r0 * r0 + Lw * t * 1.25 / PI), ri = Math.sqrt(R * R - (Ltot - Lw) * t * 1.25 / PI), nIn = (ro - r0) / (t * 1.25), nOut = (R - ri) / (t * 1.25), bridge = 1.1, tot = nIn + bridge + nOut;
  const rad = u => u < nIn ? r0 + u * t * 1.25 : u < nIn + bridge ? lerp(ro, ri, smooth(0, 1, (u - nIn) / bridge)) : ri + (u - nIn - bridge) * t * 1.25;
  for (i = 0; i <= N; i++) { const u = i / N * tot; a = (u - tot) * TAU; r = rad(u); const c = C(a), s = S(a); for (let q = 0; q < 4; q++) { const o = i * 4 + q, rr = r + (q < 2 ? t / 2 : -t / 2), y = q % 2 ? -.35 : -3; p.setXYZ(o, c * rr, y, s * rr); nn.setXYZ(o, q < 2 ? c : -c, 0, q < 2 ? s : -s); } }
  p.needsUpdate = nn.needsUpdate = true;
}
function spring() {
  const k = new Kit(), glass = new Kit(), gaps = [doorGap(10.2, 2.8, 3.4)]; for (let i = 1; i < 12; i++) gaps.push({ a: i / 12 * TAU, h: .1, y0: 1.6, y1: 6.2 });
  wall(k, 10.4, 9.7, 0, 8, gaps, 48, tint(P.brick, 0xb0634b), inBrick); k.use(P.stone).lathe([[10.8, 7.6], [10.8, 8.2], [9.7, 8.2]], 48).annulus(9.7, 10.8, 7.6, 48, 0, TAU, false); k.use(P.stone); for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU; k.in(C(a) * 10.55, 0, S(a) * 10.55, -a, q => q.box(0, 0, 0, .6, 7.6, .9)); }
  k.use(P.copper).lathe([[10.6, 8.2], [9.4, 10.6], [7, 12.4], [4, 13.4]], 32, { sharp: false }); k.use(inside(paint(0xd9c7a8, L.stucco), .5)).lathe([[9.7, 8], [9, 10.3], [6.8, 12], [4, 13]], 32, { sharp: false, flip: true }); k.use(P.iron).lathe([[4.1, 13.3], [4.1, 14.4], [3.8, 14.4], [3.8, 13]], 24); glass.use(P.glass).lathe([[4, 14.4], [2.6, 15.6], [0, 16.1]], 24, { sharp: false }); k.use(P.brass).ball(0, 16.5, 0, .5, 10, 6);
  k.use(floorS).annulus(6.75, 9.75, .03, 48); k.use(I.iron).lathe([[6.55, -3.4], [6.55, .02]], 48, { flip: true }); k.use(P.brass).lathe([[6.55, .02], [6.55, .12], [6.85, .12], [6.85, .02]].reverse(), 48); k.use(I.iron).annulus(0, 6.6, -3.35, 40); rail(k, 6.95, 0, 0, TAU);
  for (let i = 0; i < 4; i++) { const a = (i + .5) * HP; k.use(I.verdigris).rod([C(a) * 9.4, 6.6, S(a) * 9.4], [C(a) * 1.1, 6.9, S(a) * 1.1], .16, 8); } k.use(P.brass).lathe([[.7, 6.6], [1.2, 6.7], [1.2, 7.2], [.7, 7.3]], 20);
  k.in(-8.9, 0, 0, HP, q => { q.use(I.dark).box(0, 0, 0, 3, 2.6, .7); q.use(P.white).push().at(0, 1.7, .38, 0, HP).cyl(0, 0, 0, .62, .62, .03, 28); q.pop(); for (const s of [-1, 1]) { q.use(P.brass).push().at(s * 1.05, 1.7, .36, 0, HP).cyl(0, 0, 0, .3, .3, .05, 18); q.pop(); q.use(P.steel).box(s * 1.05, .7, .5, .07, .8, .07, '').use(P.ruby).ball(s * 1.05, 1.55, .5, .09, 8, 5); } });
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; lampHang(k, C(a) * 8.3, 4.4, S(a) * 8.3, 3.2); }
  const m = .3, zc = 30, zp = 10, d = (zc + zp) / 2 * m;
  const parts = [
    { ribbon: true }, mv(k => { k.use(P.steel).cyl(0, -3.3, 0, .9, .9, 3.2, 20).cyl(0, -.1, 0, .34, .34, 8.6, 14); k.push().at(0, 4.6, 0).use(P.brass).gear(zc, m, 0, .35, { spokes: 6, bore: .34 }); k.pop(); k.use(P.ruby).cyl(0, 7.35, 0, .45, .45, .12, 14); }, spin(s => s.wind)),
    ...[1, 3, 5].map(j => mv(k => { k.use(P.steel).cyl(0, 3.4, 0, .16, .16, 5.6, 10); k.push().at(0, 4.52, 0).gear(zp, m, 0, .5, { solid: true }); k.pop(); k.push().at(0, 3.7, 0).use(P.copper).gear(26, .11, 0, .22, { spokes: 5, bore: .16 }); k.pop(); }, (o, s) => { const a = j * TAU / 6 + .4; o.position.set(C(a) * d, 0, S(a) * d); const u0 = (a + s.wind) * zc / TAU; o.rotation.y = TAU / zp * (.5 - u0) - a - PI; })),
    mv(k => k.use(P.ruby).box(0, 0, 0, .05, .5, .03, ''), (o, s) => { o.rotation.order = 'YXZ'; o.position.set(-8.47, 1.7, 0); o.rotation.y = HP; o.rotation.z = lerp(2.2, -2.2, s.energy); }),
  ];
  return { k, glass, parts, R: 10.6, solids: [ringWall(9.45, 10.7, 0, 9, [{ a: 0, h: .125, y1: 3.4 }]), box(-8.9, 0, .8, 3.1)], floor: (x, z) => Math.hypot(x, z) < 6.8 ? -3.35 : 0, lights: [[0, 5.4, 0, 40]], rooms: [[-9, 'Mainspring hall']], inR: 9.7 };
}
// --- Glasshouse --------------------------------------------------------------------------------------------
function glasshouse() {
  const k = new Kit(), glass = new Kit(), R = 10, prof = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * HP; prof.push([C(a) * R, 1.1 + S(a) * 8.4]); }
  wall(k, 10.3, 9.8, 0, 1.1, [{ a: 0, h: .14, y0: 0, y1: 2 }], 40, P.stone, inStone); k.use(P.stone).annulus(9.7, 10.4, 1.12, 40, .14, TAU - .14);
  k.use(P.verdigris); for (let i = 0; i < 20; i++) { const a = (i + .5) / 20 * TAU; for (let j = 0; j < 8; j++) { const p = prof[j], q = prof[j + 1]; k.rod([C(a) * p[0], p[1], S(a) * p[0]], [C(a) * q[0], q[1], S(a) * q[0]], .07, 4); } } for (const j of [2, 4, 6]) k.lathe([[prof[j][0] - .06, prof[j][1]], [prof[j][0] + .06, prof[j][1] - .04], [prof[j][0] + .06, prof[j][1] + .06], [prof[j][0] - .06, prof[j][1] + .08]], 40);
  k.lathe([[1.3, 9.4], [1.3, 10.6], [1.6, 10.7], [.2, 11.8]], 16); k.use(P.brass).ball(0, 12, 0, .28, 8, 5);
  const g = paint(0xcfe9e4, 0, { rough: .06, metal: .1 }); glass.use(g).lathe(prof, 40, { sharp: false, a0: .14, a1: TAU - .14 }); glass.lathe(prof.slice(3), 6, { sharp: false, a0: -.14, a1: .14 });
  k.in(R, 0, 0, HP, q => { q.use(P.verdigris).box(-1.5, 0, -.1, .16, 3.3, .3).box(1.5, 0, -.1, .16, 3.3, .3).box(0, 3.2, -.1, 3.2, .2, .3, ''); });
  k.use(tint(P.paving, 0xc9bfa9)).annulus(0, 9.8, .03, 40); const r = rng(9), beds = [[2.9, 5.1], [6.7, 9.2]];
  for (const [a, b] of beds) for (let q = 0; q < 6; q++) { const w = 1 / ((a + b) / 2), a0 = q / 6 * TAU + .75 * w, a1 = (q + 1) / 6 * TAU - .75 * w; k.use(P.wood).lathe([[b, 0], [b, .5], [b - .12, .5]], 8, { a0, a1 }).lathe([[a + .12, .5], [a, .5], [a, 0]], 8, { a0, a1 }); k.use(paint(0x4a3324, L.leaf)).annulus(a + .1, b - .1, .44, 8, a0, a1); for (const [e, s] of [[a0, 1], [a1, -1]]) { const p = (q2, y) => [C(e) * q2, y, S(e) * q2]; k.use(P.wood); s > 0 ? k.quad(p(b, 0), p(a, 0), p(a, .5), p(b, .5)) : k.quad(p(a, 0), p(b, 0), p(b, .5), p(a, .5)); } }
  k.use(P.stone).lathe([[2.1, 0], [2.1, .55], [1.8, .55]], 24); k.use(paint(0x4a3324, L.leaf)).annulus(0, 1.85, .5, 20); k.use(P.dark).cyl(0, .4, 0, .34, .2, 3.6, 9, false); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = i ? 1 + (i % 3) * .35 : 0; k.use(paint([0x4f8a3a, 0x5f9a42, 0x3f7a38][i % 3], L.leaf, { ao: .8 })).ball(C(a) * q, 4.1 + (i % 4) * .5, S(a) * q, 1.05, 9, 6, .85); if (i) for (let j = 0; j < 3; j++) k.use(paint(0xf08a24)).ball(C(a + j * .4) * (q + .75), 3.7 + (i % 4) * .5 + j * .15, S(a + j * .4) * (q + .75), .13, 6, 4); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .52; lampHang(k, C(a) * 5.9, 4.4, S(a) * 5.9, 1.6); k.use(P.copper).rod([C(a) * 5.9, 6, S(a) * 5.9], [C(a + TAU / 6) * 5.9, 6, S(a + TAU / 6) * 5.9], .05, 5); }
  const crops = []; const cols = [[0x6fa33f, 0xd8432f], [0x8fae3d, 0xf0c02a], [0x3f7f45, 0x7a3f8f], [0xa3b94c, 0xf4efe0], [0x5b9440, 0xf07a2a], [0x4c8a52, 0xe8d9a0]];
  beds.forEach(([a, b], bi) => { for (let q = 0; q < 6; q++) crops.push(mv(k => { const c = cols[(q + bi * 2) % 6], n = bi ? 13 : 6; for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const w = 1 / ((a + b) / 2), an = q / 6 * TAU + 1.05 * w + (TAU / 6 - 2.1 * w) * i / (n - 1), rr = a + .6 + j * (b - a - 1.2), h = .5 + r() * .35; k.use(paint(c[0], L.leaf, { ao: .8, s: 1 })).ball(C(an) * rr, h * .5, S(an) * rr, .3 + r() * .1, 7, 5, 1.5); for (let m = 0; m < 2; m++) k.use(paint(c[1])).ball(C(an) * rr + (r() - .5) * .5, h * .5 + r() * .4, S(an) * rr + (r() - .5) * .5, .085, 5, 3); } }, (o, s) => { const g = .3 + .7 * ((s.crop + q / 6 + bi * .37) % 1); o.position.y = .42; o.scale.y = g; })); });
  return { k, glass, parts: [...crops, mv(k => { k.use(P.brass).cyl(0, 0, 0, .1, .1, .3, 8); for (let i = 0; i < 2; i++) k.rod([0, .1, 0], [i ? -2.4 : 2.4, .1, 0], .035, 5); }, (o, s) => { o.position.y = 7.6; o.rotation.y = s.t * .3; })], R: 10.4, solids: [ringWall(9.6, 10.6, 0, 9, [{ a: 0, h: .11 }]), disc(0, 0, 2.2), ...beds.map(([a, b]) => ringWall(a, b, 0, 3, Array.from({ length: 6 }, (_, q) => ({ a: q / 6 * TAU, h: .62 / ((a + b) / 2) }))))], floor: () => 0, lights: [[0, 6, 0, 26]], rooms: [[-9, 'Glasshouse']], inR: 9.8 };
}
// --- Windmill ------------------------------------------------------------------------------------------------
function mill() {
  const k = new Kit(), glass = new Kit(), ro = octo(6.4), gaps = [doorGap(6.6, 2.3, 2.9), { a: HP, h: .1, y0: 1.4, y1: 3 }, { a: -HP, h: .1, y0: 1.4, y1: 3 }, { a: PI, h: .1, y0: 1.4, y1: 3 }];
  wall(k, ro, 5.9, 0, 5, gaps, 32, tint(P.stone, 0xece4d2), plaster); const f = { a0: PI / 8, a1: TAU + PI / 8, facet: true }; const c8 = 1 / C(PI / 8);
  k.use(trim).lathe([[6.4 * c8, 5], [8.2 * c8, 5.1], [8.2 * c8, 5.35], [6 * c8, 5.35]], 8, f); for (let i = 0; i < 16; i++) k.in(0, 4.2, 0, i / 16 * TAU, q => q.use(P.dark).box(7, 0, 0, 1.6, .9, .14, '')); rail(k, 7.9, 5.35, 0, TAU);
  k.use(paint(0xf0e9da, L.ashlar)).lathe([[6 * c8, 5.35], [3.9 * c8, 18]], 8, f); k.use(trim).lathe([[3.9 * c8, 18], [4.5 * c8, 18.2], [4.5 * c8, 18.6], [3.6, 18.6]], 8, f); for (const [y, a] of [[8, 0], [8, HP], [8, PI], [8, -HP], [13, 0], [13, HP], [13, PI], [13, -HP]]) { const R = lerp(6, 3.9, (y + .7 - 5.35) / 12.65); k.rnd = .2; k.in(C(a) * R, y, S(a) * R, HP - a, q => { q.use(trim).box(0, -.12, .02, 1.2, 1.9, .16, ''); q.use(P.glass).box(0, 0, .08, .9, 1.6, .06, 'z'); }); }
  k.use(floorS).annulus(0, 6, .03, 32); k.use(inside(P.dark, .4)).annulus(0, 5.9, 5, 32, 0, TAU, false); for (let i = -2; i <= 2; i++) k.use(I.dark).box(i * 2, 4.65, 0, .3, .35, 2 * Math.sqrt(34 - i * i * 4), '');
  const m = .13, zs = 48, zn = 12, d = (zs + zn) / 2 * m, st = [HP, HP + TAU / 3, HP + 2 * TAU / 3];
  for (const a of st) { const x = C(a) * d * .72, z = S(a) * d * .72; k.use(I.wood).cyl(C(a) * d, 0, S(a) * d, .98, .98, .55, 18); k.use(I.stone).cyl(C(a) * d, .55, S(a) * d, .85, .85, .25, 24); } k.use(I.stone).cyl(0, 0, 0, .7, .6, .4, 12);
  const r = rng(4); for (let i = 0; i < 9; i++) { const a = PI + (i - 4) * .16, y = i % 3 === 1 ? .52 : 0; k.use(inside(paint(0xd9c59a, L.stucco), .6)).ball(C(a) * 5.2, .3 + y, S(a) * 5.2, .42, 8, 6, .8); } for (const a of [HP + .75, -HP - .75]) k.use(I.wood).cyl(C(a) * 5.1, 0, S(a) * 5.1, .5, .5, 1.1, 12); lampHang(k, 3, 3.5, 2.6, 1); lampHang(k, 3, 3.5, -2.6, 1);
  const cap = q => { const cx = s => wrapA(s.windDir - s.phi); return cx; };
  const parts = [
    mv(k => { k.use(P.dark).cyl(0, .4, 0, .26, .26, 18, 10); k.push().at(0, 3.5, 0).use(I.wood).gear(zs, m, 0, .28, { spokes: 6, bore: .26 }); k.pop(); }, spin(s => s.sail * 1.6)),
    ...st.map(a => mv(k => { k.use(P.steel).cyl(0, 1, 0, .09, .09, 3.4, 8); k.push().at(0, 3.42, 0).use(P.iron).gear(zn, m, 0, .44, { solid: true }); k.pop(); k.use(I.stone).cyl(0, .82, 0, .82, .82, .26, 24); k.use(P.iron).box(0, 1.08, 0, 1.4, .06, .12, ''); }, (o, s) => { o.position.set(C(a) * d, 0, S(a) * d); o.rotation.y = TAU / zn * (.5 - (a + s.sail * 1.6) * zs / TAU) - a - PI; })),
    mv(k => { k.use(paint(0x9c4b38, L.tiles)).lathe([[4.7, 18.6], [4.2, 20.4], [2.6, 22], [.1, 22.8]], 16, { sharp: false }); k.use(P.dark).box(3.6, 19.3, 0, 3.4, .9, .9, ''); k.box(-6, 18.9, 0, 5, .24, .24, ''); k.use(P.white).box(-8.4, 18, 0, 1.8, 2.4, .08, ''); k.use(P.brass).ball(0, 22.9, 0, .2, 7, 5); }, spin(s => wrapA(s.windDir - s.phi))),
    { sails: true, R: 11, y: 19.8, r: 5.6, dir: s => wrapA(s.windDir - s.phi), rot: s => s.sail },
  ];
  return { k, glass, parts, R: 7, solids: [ringWall(5.65, 7, 0, 5, [{ a: 0, h: .19 }]), ...st.map(a => disc(C(a) * d, S(a) * d, 1.05)), disc(0, 0, .75), disc(-5, 0, 1)], floor: () => 0, lights: [[0, 3.9, 0, 18]], rooms: [[-9, 'Grinding floor']], inR: 5.9 };
}
// --- Observatory ------------------------------------------------------------------------------------------------
export const ORRERY = [['Mercury', .24, .1, 0xa99a88], ['Venus', .62, .16, 0xe6c88a], ['Earth', 1, .17, 0x3d7ea6], ['Mars', 1.88, .13, 0xc0523a], ['Jupiter', 11.86, .4, 0xd2a679], ['Saturn', 29.46, .34, 0xe0c890]];
function dome() {
  const k = new Kit(), glass = new Kit(), gaps = [doorGap(8.9, 2.5, 3.2)]; for (let i = 1; i < 10; i++) gaps.push({ a: i / 10 * TAU, h: .075, y0: 1.5, y1: 4.4 });
  wall(k, 8.9, 8.35, 0, 6.6, gaps, 40, tint(P.stone, 0xe0dfe0), plaster); k.use(trim).lathe([[9.3, 6.1], [9.4, 6.7], [8.3, 6.7]], 40).annulus(8.9, 9.3, 6.1, 40, 0, TAU, false); for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU; k.use(trim).cyl(C(a) * 9.1, 0, S(a) * 9.1, .3, .26, 6.1, 9, false); }
  k.use(inside(paint(0x3d4f74, L.paving), .55)).annulus(0, 8.4, .03, 40); k.use(P.brass); for (const r of [2.6, 3.4, 4.3, 5.2, 6]) k.annulus(r, r + .05, .045, 56);
  k.use(I.stone).lathe([[1.5, 0], [1.5, .5], [.9, .8], [.75, 6.4]], 16);
  for (let i = 1; i < 10; i++) { const a = (i + .5) / 10 * TAU; k.in(C(a) * 7.95, 0, S(a) * 7.95, -a - HP, q => { q.use(I.dark).box(0, 0, 0, 2.6, 3.6, .1).box(-1.3, 0, .2, .1, 3.6, .5).box(1.3, 0, .2, .1, 3.6, .5); const r = rng(i * 7); for (let s = 0; s < 6; s++) { q.use(I.dark).box(0, s * .7, .2, 2.6, .06, .5, ''); if (s < 5) for (let x = -1.2; x < 1.15;) { const w = .07 + r() * .08, h = .4 + r() * .18; q.use(inside(paint([0x7a2f33, 0x2f4a72, 0x3f6b4a, 0xb98a3c, 0x5b3a5a, 0x8a5d3b][Math.floor(r() * 6)], 0), .6)).box(x + w / 2, s * .7 + .06, .22, w * .92, h, .36, 'yz'); x += w; } } }); }
  for (let i = 0; i < 4; i++) { const a = (i + .5) * HP; lampHang(k, C(a) * 6.7, 4, S(a) * 6.7, 2); }
  const pr = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * HP; pr.push([C(a) * 8.6, 6.75 + S(a) * 8.2]); } const pi = pr.map(([r, y]) => [Math.max(0, r - .25), y - .1]);
  const parts = [
    mv(k => { k.use(P.verdigris).lathe(pr, 40, { sharp: false, a0: .16, a1: TAU - .16 }); k.use(inside(paint(0x55678f, L.plate), .4)).lathe(pi, 40, { sharp: false, a0: .16, a1: TAU - .16, flip: true }); k.use(P.brass); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const p = pr[i], q = pr[i + 1], a = s * .16; k.rod([C(a) * p[0], p[1], S(a) * p[0]], [C(a) * q[0], q[1], S(a) * q[0]], .13, 5); } for (let i = 1; i < 12; i++) { const a = .16 + i / 12 * (TAU - .32); for (let j = 0; j < 8; j++) k.use(tint(P.verdigris, 0x4f8f80)).rod([C(a) * pr[j][0], pr[j][1], S(a) * pr[j][0]], [C(a) * pr[j + 1][0], pr[j + 1][1], S(a) * pr[j + 1][0]], .06, 4); } }, spin(s => -s.aimA)),
    mv(k => { k.use(P.iron); for (const s of [-1, 1]) k.box(0, 6.4, s * .85, .5, 2.2, .24, ''); k.box(0, 6.3, 0, 1.4, .3, 2, ''); }, spin(s => -s.aimA)),
    mv(k => { k.push().at(0, 0, 0, 0, 0, -HP); k.use(P.brass).lathe([[.3, -3.1], [.34, -3.1], [.34, -2], [.55, -1.8], [.6, 1], [.7, 1.1], [.7, 4.6], [.82, 4.7], [.82, 5.1], [.7, 5.1]], 20); k.use(tint(P.glass, 0x6f93c4, { glow: 0, rough: .05, metal: .8 })).cyl(0, 4.95, 0, .7, .7, .02, 20); k.use(P.blued).lathe([[.72, 0], [.72, .3]], 20).lathe([[.82, 3], [.82, 3.3]], 20); k.use(P.copper).rod([0, -1.5, .75], [0, 1.6, .75], .1, 8); k.pop(); }, (o, s) => { o.rotation.order = 'YZX'; o.position.y = 8.3; o.rotation.y = -s.aimA; o.rotation.z = s.aimE; }),
    mv(k => { k.use(P.brass).ball(0, 3, 0, .8, 20, 12); }, () => {}, { fixed: true }),
    ...ORRERY.map(([n, T, r, c], i) => mv(k => { const R = 1.75 + i * .82; k.use(P.brass).rod([.7, 3.3 + i * .07, 0], [R, 3.3 + i * .07, 0], .03, 5).cyl(R, 2.9, 0, .02, .02, .45 + i * .07, 5, false); k.use(paint(c, 0, { rough: .5 })).ball(R, 2.8, 0, r, 14, 9); if (n === 'Saturn') k.use(P.brass).annulus(.45, .68, 0, 24); if (n === 'Earth') k.use(P.white).ball(R + .3, 2.85, 0, .05, 6, 4); }, spin(s => -s.days / T * .5 - i * 1.3), n === 'Saturn' ? {} : {})),
  ];
  return { k, glass, parts, R: 9.3, solids: [ringWall(7.6, 9.4, 0, 8, [{ a: 0, h: .15 }]), disc(0, 0, 1.6)], floor: () => 0, lights: [[0, 5.2, 0, 22]], rooms: [[-9, 'Observatory']], inR: 8.3 };
}
// --- The long table (tavern) ----------------------------------------------------------------------------------------
function hall() {
  const k = new Kit(), glass = new Kit(), ro = octo(9.5), gaps = [doorGap(9.6, 2.6, 3)]; for (let i = 1; i < 8; i++) for (const s of [-.17, .17]) gaps.push({ a: i * PI / 4 + s, h: .085, y0: 1.2, y1: 3.2 });
  wall(k, ro, octo(9.1), 0, 4.6, gaps, 40, paint(0xf1c98c, L.stucco), inside(paint(0xe9c79a, L.stucco), .55)); const c8 = 1 / C(PI / 8), f = { a0: PI / 8, a1: TAU + PI / 8, facet: true };
  k.use(P.dark); for (let i = 0; i < 8; i++) { const a = (i + .5) * PI / 4; k.in(C(a) * 9.5 * c8, 0, S(a) * 9.5 * c8, -a, q => q.box(-.1, 0, 0, .4, 4.6, .4)); }
  k.use(paint(0xb4533c, L.tiles)).lathe([[10.9 * c8, 4.2], [3.2 * c8, 9.4]], 8, f); k.use(inside(P.wood, .35)).lathe([[10.8 * c8, 4.1], [3.2 * c8, 9.2]], 8, { ...f, flip: true }); k.use(P.dark).lathe([[10.9 * c8, 4.02], [10.9 * c8, 4.22]], 8, f);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4; k.use(I.dark).rod([C(a) * 9.2, 4.6, S(a) * 9.2], [C(a) * 3, 8.8, S(a) * 3], .13, 5); } k.use(I.dark).lathe([[3.1 * c8, 9.1], [3.1 * c8, 10.6]], 8, f); glass.use(P.glass).lathe([[3 * c8, 9.4], [3 * c8, 10.4]], 8, f); k.use(P.verdigris).lathe([[3.8 * c8, 10.6], [1, 12.4], [1, 13.6], [1.3, 13.7]], 8, f);
  k.use(floorW).annulus(0, 9.8, .03, 32); k.use(I.stone).lathe([[1.9, 0], [1.9, .5], [1.4, .55], [1.3, .3]], 20); k.use(I.iron).annulus(0, 1.35, .3, 16); for (let i = 0; i < 6; i++) k.use(I.dark).rod([C(i * 1.05) * .9, .35, S(i * 1.05) * .9], [C(i * 1.05 + 3) * .2, .8, S(i * 1.05 + 3) * .2], .1, 6); k.use(P.fire); for (let i = 0; i < 5; i++) k.lathe([[.3 - i * .03, .35], [.18, .8 + i * .08], [0, 1.25 + i * .1]].map(([a, b]) => [a, b]), 5); k.use(P.copper).lathe([[2, 2.7], [.7, 4.4], [.55, 12.5]], 20); k.use(P.brass).lathe([[2, 2.62], [2.06, 2.7], [2, 2.78]], 20);
  // one curved table with a gap opposite the bar
  const t0 = .5, t1 = TAU - .5; k.use(I.wood).lathe([[5.5, .78], [5.5, .88], [4.3, .88], [4.3, .78], [5.5, .78]], 40, { a0: t0, a1: t1 }); for (let i = 0; i < 9; i++) { const a = lerp(t0 + .1, t1 - .1, i / 8); k.use(I.dark).box(C(a) * 4.9, 0, S(a) * 4.9, .16, .8, .16); }
  const r = rng(12); for (let i = 0; i < 26; i++) { const a = lerp(t0 + .1, t1 - .1, i / 25); k.use(I.wood).cyl(C(a) * 6.05, .46, S(a) * 6.05, .2, .2, .06, 8); k.use(I.iron).cyl(C(a) * 6.05, 0, S(a) * 6.05, .05, .05, .46, 5, false); k.use(P.white).cyl(C(a) * 5.2, .885, S(a) * 5.2, .17, .19, .02, 12); k.use(i % 2 ? P.copper : paint(0xc98a3a)).cyl(C(a + .06) * 5, .88, S(a + .06) * 5, .05, .06, .15, 8); if (i % 4 === 0) k.use(paint(0xc68b4a, L.leaf)).ball(C(a) * 4.7, .95, S(a) * 4.7, .16, 7, 4, .6); if (i % 5 === 2) k.use(P.lamp).cyl(C(a) * 4.7, .88, S(a) * 4.7, .03, .03, .2, 5); }
  k.in(-8.2, 0, 0, HP, q => { q.use(I.dark).box(0, 0, 0, 3.4, 1.1, .5).use(I.wood).box(0, 1.1, 0, 3.6, .08, .7, ''); for (let i = 0; i < 4; i++) q.use(I.copper).cyl(-1.2 + i * .8, 1.18, 0, .09, .09, .3, 8); }); for (let i = 0; i < 8; i++) lampHang(k, C((i + .5) * PI / 4) * 5, 3.4, S((i + .5) * PI / 4) * 5, 3);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const a = PI + s * (.42 + i * .16); k.push().at(C(a) * 8.3, .55, S(a) * 8.3, -a, 0, HP); k.use(I.wood).lathe([[.4, -.55], [.52, 0], [.4, .55], [0, .55]], 14, { sharp: false }); k.pop(); }
  return { k, glass, parts: [], R: 9.8, solids: [ringWall(8.7, 10.6, 0, 6, [{ a: 0, h: .14 }]), disc(0, 0, 2.05), ringWall(4.2, 5.6, 0, 3, [{ a: 0, h: .5 }]), box(-8.2, 0, .9, 3.6)], floor: () => 0, lights: [[0, 2.2, 0, 34, 0xff8a3c]], rooms: [[-9, 'The Long Table']], inR: 9 };
}
// --- Foundry -----------------------------------------------------------------------------------------------------
function forge() {
  const k = new Kit(), glass = new Kit(), gaps = [doorGap(10, 3.2, 3.8)]; for (let i = 1; i < 10; i++) gaps.push({ a: i / 10 * TAU, h: .11, y0: 3.4, y1: 6 });
  wall(k, 10.2, 9.6, 0, 7, gaps, 40, tint(P.brick, 0x9b5443), inBrick); k.use(P.iron).lathe([[10.6, 6.7], [10.6, 7.1], [9.6, 7.1]], 40).annulus(9.6, 10.6, 6.7, 40, 0, TAU, false).lathe([[10.5, 7.1], [5, 10.2]], 24); k.use(inside(P.iron, .35)).lathe([[10.3, 7], [5, 10]], 24, { flip: true }); k.use(P.iron).lathe([[4.9, 10], [4.9, 11.4]], 20); k.lathe([[5.6, 11.4], [1.6, 13]], 20); k.use(P.fire).lathe([[4.7, 10.2], [4.7, 11.3]], 20, { flip: true });
  for (const a of [2.2, 3.14, 4.08]) { const x = C(a) * 7.8, z = S(a) * 7.8; k.use(tint(P.brick, 0x8f4a3b)).cyl(x, 0, z, 1.35, .85, 20, 14); k.use(P.stone).lathe([]); k.cyl(x, 19.6, z, 1.1, 1.15, .7, 14); k.use(P.iron); for (const y of [9, 13, 17]) k.cyl(x, y, z, 1.32 - y * .022, 1.32 - y * .022, .18, 14, false); }
  k.use(inside(P.plate || P.iron, .5)); k.use(inside(paint(0x6a625a, L.plate, { rough: .8 }), .5)).annulus(0, 9.7, .03, 40);
  k.use(I.brick).lathe([[2.6, 0], [2.6, 3], [1.9, 4.6], [1.2, 5.6], [1.1, 10]], 20); k.use(P.iron); for (const y of [.6, 1.9, 3]) k.lathe([[2.66, y], [2.66, y + .16]], 20); for (const a of [0, HP, PI, -HP]) k.in(0, 0, 0, HP - a, q => { q.use(P.iron).box(0, .75, 2.58, 1.5, 1.35, .16, 'z'); q.use(P.fire).box(0, .95, 2.68, 1.05, .9, .04, 'z'); });
  k.use(P.fire).box(4.1, .05, 0, 2.9, .06, .34, ''); k.use(I.iron).box(4.1, 0, .26, 2.9, .2, .16).box(4.1, 0, -.26, 2.9, .2, .16); // the runner of molten bronze, into a gear mould
  k.push().at(6.4, 0, 0); k.use(I.iron).cyl(0, 0, 0, 1.15, 1.15, .24, 24, false).annulus(.92, 1.15, .24, 24); k.use(P.fire).push().at(0, .13, 0).gear(16, .1, 0, .08, { spokes: 4, bore: .08 }); k.pop().pop();
  const am = [1.15, 1.75, 4.53, 5.13]; for (const a of am) { const x = C(a) * 5.6, z = S(a) * 5.6; k.use(I.dark).cyl(x, 0, z, .5, .55, .55, 10); k.use(I.steel).box(x, .55, z, .9, .32, .42, ''); k.use(P.fire).box(x, .87, z, .3, .07, .3, ''); }
  for (let i = 0; i < 7; i++) { const a = 1 + i * .72; if (Math.abs(wrapA(a - PI)) < .3) continue; k.in(C(a) * 9.5, 2.1, S(a) * 9.5, -a - HP, q => { q.push().at(0, 0, .1, 0, HP); q.use(i % 2 ? P.brass : P.bronze).gear(14 + i * 3, .1, -.06, .06, { spokes: 5, bore: .1 }); q.pop(); }); } for (let i = 0; i < 4; i++) { const a = (i + .5) * HP; lampHang(k, C(a) * 7.4, 4.6, S(a) * 7.4, 2.6); }
  const drive = s => s.hammer, lift = (s, i) => { const p = ((drive(s) / TAU * 3 + i * .5) % 1 + 1) % 1; return p < .8 ? smooth(0, .8, p) : 1 - ((p - .8) / .2) ** 2; };
  const parts = am.map((a, i) => mv(k => { k.use(P.wood).box(-1.5, 0, 0, 3.4, .22, .24, ''); k.use(P.steel).box(0, -.45, 0, .5, .85, .5, ''); k.use(P.iron).box(-1.9, -.1, 0, .22, .42, .4, ''); }, (o, s) => { o.rotation.order = 'YZX'; o.position.set(C(a) * 5.6, 1.4, S(a) * 5.6); const t = lift(s, i); o.rotation.y = -a + PI; o.rotation.z = -t * .28; o.position.y = 1.4 + t * .5; }));
  parts.push(mv(k => { k.use(P.iron).box(0, 0, 0, 9, .34, .4, ''); k.box(3, -1, 0, .5, 1, .5, '').box(3, -.1, 0, .9, .3, .9, ''); k.use(P.iron).cyl(3, -3.2, 0, .02, .02, 2.2, 4, false); k.use(P.iron).lathe([]); k.push().at(3, -4.3, 0).lathe([[.42, 0], [.62, 1.05], [.55, 1.05]], 14); k.use(P.fire).annulus(0, .57, .95, 14); k.pop(); }, (o, s) => { o.position.y = 6.3; o.rotation.y = .5 + S(s.t * .13) * .35; }));
  return { k, glass, parts, R: 10.5, solids: [ringWall(9.35, 10.8, 0, 9, [{ a: 0, h: .15 }]), disc(0, 0, 2.8), disc(6.4, 0, 1.25), box(4.1, 0, 3, .8), ...am.map(a => disc(C(a) * 5.6, S(a) * 5.6, .8)), ...[2.2, 3.14, 4.08].map(a => disc(C(a) * 7.8, S(a) * 7.8, 1.4))], floor: () => 0, lights: [[0, 3.4, 0, 44, 0xff6a2a], [4.5, 1.6, 0, 16, 0xff6a2a]], rooms: [[-9, 'Foundry floor']], inR: 9.6, smoke: [2.2, 3.14, 4.08].map(a => [C(a) * 7.8, 20.6, S(a) * 7.8]) };
}
export const LANDMARKS = { tower, spring, glass: glasshouse, mill, dome, hall, forge };
