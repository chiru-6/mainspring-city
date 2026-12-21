// Buildings on plots. Each is modelled flat-fronted in metres, then bent round its street.
import { Kit, P, L, G, paint, tint, rng, TAU, PI, lerp } from './kit.js';
import { PLATES, plotsOf } from './plan.js';
const trim = paint(0xf0ebdf, L.plain, { rough: .7 });
// a window facing +z at (x, y): surround, sill and glass
function win(k, x, y, z, w, h, o = {}) {
  const t = .11, d = .1; k.use(o.trim || trim);
  k.box(x, y + h, z + d / 2, w + t * 2.6, t * 1.3, d * 1.5, 'z').box(x, y - t, z + d * .8, w + t * 3, t, d * 2.2, 'z');
  k.box(x - w / 2 - t / 2, y, z + d / 2, t, h, d, 'zyY').box(x + w / 2 + t / 2, y, z + d / 2, t, h, d, 'zyY');
  k.rnd = o.r ? o.r() : .5; k.use(P.glass).quad([x - w / 2, y, z + .015], [x + w / 2, y, z + .015], [x + w / 2, y + h, z + .015], [x - w / 2, y + h, z + .015]);
  k.use(o.trim || trim).box(x, y, z + .03, .05, h, .04, 'zyY').box(x, y + h * .6, z + .03, w, .05, .04, 'zxX');
  if (o.shut) { k.use(o.shut); for (const s of [-1, 1]) k.box(x + s * (w / 2 + t + .2), y, z + .04, .36, h, .06, 'zy'); }
}
function door(k, x, z, c, arch) { k.use(trim).box(x, 0, z + .09, 1.42, 2.55, .18, 'zy').use(c).box(x, 0, z + .12, 1.02, 2.2, .18, 'zy'); k.use(P.brass).ball(x + .36, 1.05, z + .23, .06, 6, 4); k.rnd = .3; k.use(P.glass).box(x, 2.25, z + .13, .9, .2, .12, 'zy'); k.use(P.paving).box(x, 0, z + .32, 1.5, .16, .5, 'zy'); }
const hang = (k, x, y, z) => { k.use(P.iron).box(x, y + .5, z + .3, .05, .05, .6, ''); k.box(x, y + .28, z + .58, .04, .24, .04, ''); k.use(P.lamp).box(x, y, z + .58, .2, .28, .2, ''); k.use(P.iron).box(x, y + .28, z + .58, .28, .06, .28, ''); };
function chimney(k, x, y, z, h) { k.use(P.brick).box(x, y, z, .7, h, .55).use(trim).box(x, y + h, z, .86, .12, .7, '').use(tint(P.brick, 0xb8694a)); for (const s of [-.17, .17]) k.cyl(x + s, y + h + .12, z, .1, .08, .38, 6); }
function dormer(k, x, y, z, roof, r) { k.use(trim).box(x, y, z - .7, 1.25, 1.25, 1.6); win(k, x, y + .2, z + .1, .7, .85, { r }); k.use(roof).quad([x - .8, y + 1.2, z + .3], [x, y + 1.75, z + .3], [x, y + 1.75, z - 1.9], [x - .8, y + 1.2, z - 1.9]).quad([x, y + 1.75, z + .3], [x + .8, y + 1.2, z + .3], [x + .8, y + 1.2, z - 1.9], [x, y + 1.75, z - 1.9]); k.use(trim).quad([x - .7, y + 1.22, z + .12], [x + .7, y + 1.22, z + .12], [x, y + 1.7, z + .12], [x, y + 1.7, z + .12]); }
function shell(k, W, D, H, wall, r, o = {}) {
  const base = tint(P.stone, 0xb9b0a0); k.use(wall).box(0, 0, -D / 2, W, H, D, 'yY'); k.use(base).box(0, 0, -D / 2, W - .01, .55, D + .14, 'yxX');
  k.use(trim).box(0, H - .16, -D / 2, W - .01, .3, D + .42, 'xX');
  if (o.quoin) { k.use(trim); for (const s of [-1, 1]) for (let y = .6; y < H - .4; y += .72) k.box(s * (W / 2 - .24), y, .03, .46, .4, .08, 'zy'); }
}
function gable(k, W, D, H, rh, roof, wall, ov = .4) { // ridge runs along the street
  const z0 = ov, z1 = -D - ov, zm = -D / 2, x = W / 2 + .01, y0 = H - rh * ov / (D / 2) + .14, t = .16;
  k.use(roof).quad([-x, y0, z0], [x, y0, z0], [x, H + rh, zm], [-x, H + rh, zm], 0, 0).quad([x, y0, z1], [-x, y0, z1], [-x, H + rh, zm], [x, H + rh, zm]);
  k.use(trim).quad([-x, y0 - t, z0], [x, y0 - t, z0], [x, y0, z0], [-x, y0, z0]).quad([x, y0 - t, z1], [-x, y0 - t, z1], [-x, y0, z1], [x, y0, z1]);
  k.use(wall); for (const s of [1, -1]) s > 0 ? k.quad([x, H, 0], [x, H, -D], [x, H + rh, zm], [x, H + rh, zm]) : k.quad([-x, H, -D], [-x, H, 0], [-x, H + rh, zm], [-x, H + rh, zm]);
  k.use(tint(roof, 0x6f5a4c)).box(0, H + rh - .06, zm, W + .02, .16, .3, 'xX');
}
function mansard(k, W, D, H, roof, r) {
  const h1 = 2.1, i = .75, x = W / 2 + .01; k.use(roof).quad([-x, H, .22], [x, H, .22], [x, H + h1, -i], [-x, H + h1, -i]).quad([x, H, -D - .22], [-x, H, -D - .22], [-x, H + h1, -D + i], [x, H + h1, -D + i]);
  k.use(P.verdigris).quad([-x, H + h1, -i], [x, H + h1, -i], [x, H + h1 + .5, -D / 2], [-x, H + h1 + .5, -D / 2]).quad([x, H + h1, -D + i], [-x, H + h1, -D + i], [-x, H + h1 + .5, -D / 2], [x, H + h1 + .5, -D / 2]);
  k.use(P.stone); for (const s of [1, -1]) { const p = [[s * x, H, .22], [s * x, H, -D - .22], [s * x, H + h1, -D + i], [s * x, H + h1, -i]]; k.quad(...(s > 0 ? p : [p[1], p[0], p[3], p[2]])); }
  const n = Math.max(1, Math.floor(W / 2.6)); for (let q = 0; q < n; q++) dormer(k, (q + .5) / n * W - W / 2, H + .25, 0, roof, r);
}
function facade(k, W, D, floors, fh, r, o) {
  const n = Math.max(2, Math.round(W / 2.5)), dx = W / n;
  for (let f = 0; f < floors; f++) for (let q = 0; q < n; q++) {
    const x = (q + .5) * dx - W / 2, y = f * fh + (f ? .85 : 1);
    if (!(f === 0 && (o.shop || q === o.door))) win(k, x, y, 0, .95, f ? 1.45 : 1.4, { r, shut: f && o.shut });
    k.push().at(0, 0, -D, PI); if (q % 2 === 0) win(k, x, y, 0, .8, 1.2, { r }); k.pop();
  }
  return { n, dx };
}
function awning(k, W, y, c) { const n = Math.round(W / .5), w = W / n; for (let i = 0; i < n; i++) { const x = -W / 2 + i * w; k.use(paint(i % 2 ? 0xf4efe4 : c, L.stucco)).quad([x, y - .5, 1.35], [x + w, y - .5, 1.35], [x + w, y, .1], [x, y, .1]).quad([x + w, y - .5, 1.34], [x, y - .5, 1.34], [x, y, .09], [x + w, y, .09]).quad([x, y - .72, 1.35], [x + w, y - .72, 1.35], [x + w, y - .5, 1.35], [x, y - .5, 1.35]); } }
export function tree(k, x, y, z, h, r, c = 0x5c8a3c) { k.use(P.dark).cyl(x, y, z, .13, .08, h * .5, 6, false); for (let i = 0; i < 4; i++) { const a = r() * TAU, q = i ? h * .16 : 0; k.use(paint(c, L.leaf, { ao: .75 + r() * .25, s: .9 })).ball(x + Math.cos(a) * q, y + h * (.62 + i * .1), z + Math.sin(a) * q, h * (.27 - i * .03), 8, 5, .9); } }
const clothes = [0xc2183c, 0xf2c14e, 0x3d7ea6, 0xf4f1e8, 0x5b8c5a];

export const BUILD = {
  empty(k, W, D, r) {
    k.use(paint(0x9a8f78, L.leaf, { s: .3 })).quad([-W / 2, .04, 0], [W / 2, .04, 0], [W / 2, .04, -D], [-W / 2, .04, -D]);
    k.use(P.wood); for (const s of [-1, 1]) k.box(s * (W / 2 - .2), 0, -.2, .12, 1, .12).box(s * (W / 2 - .2), 0, -D + .2, .12, 1, .12); k.box(0, .7, -.2, W - .4, .12, .05, '').box(0, .7, -D + .2, W - .4, .12, .05, '');
    k.box(-.6, 0, -D * .45, 1.6, .5, 1); k.use(P.stone).box(1.1, 0, -D * .6, 1, .55, .8); k.use(P.wood).box(0, 0, -.22, .1, 1.7, .1).use(P.white).box(0, 1.15, -.14, 1.2, .6, .06, '').use(P.ruby).box(0, 1.37, -.1, .8, .14, .02, 'z');
  },
  home(k, W, D, r, p) {
    const fl = 2 + (r() < .45 ? 1 : 0), fh = 3, H = fl * fh + .3, wall = paint(r.pick(p.walls), r() < .25 ? L.brick : L.stucco), roof = paint(r.pick(p.roofs), r() < .7 ? L.tiles : L.slate, { rough: .8 }), n = Math.max(2, Math.round(W / 2.5)), q = Math.floor(r() * n), shut = r() < .6 ? paint(r.pick([0x3e6a6d, 0x5a7a4a, 0x7a3b36, 0x3a5480, 0xb98a3c]), L.wood) : null;
    shell(k, W, D, H, wall, r, { quoin: r() < .5 }); facade(k, W, D, fl, fh, r, { door: q, shut }); const x = (q + .5) * W / n - W / 2; door(k, x, 0, paint(r.pick([0x3e6a6d, 0x7a2f33, 0x2f4a72, 0x9a6a2d]), L.wood)); hang(k, x + .95, 2, 0);
    r() < .62 ? gable(k, W, D, H, D * r.range(.42, .56), roof, wall) : mansard(k, W, D, H, roof, r);
    chimney(k, (r() - .5) * W * .6, H + .6, -D * .62, 2.6);
    if (fl > 2 && r() < .6) { k.use(P.paving).box(0, fh * 2 + .55, .5, W * .5, .14, 1, '').use(P.iron); for (let i = 0; i <= 8; i++) k.box(lerp(-W * .25, W * .25, i / 8), fh * 2 + .69, .97, .04, .8, .04); k.box(0, fh * 2 + 1.46, .97, W * .5 + .05, .06, .07, ''); for (let i = 0; i < 3; i++) k.use(paint(r.pick([0xd9486b, 0xf2c14e, 0xe9e4d8]), L.leaf)).ball(lerp(-W * .18, W * .18, i / 2), fh * 2 + .85, .75, .2, 6, 4); }
    if (r() < .5) { k.use(P.wood).box(x > 0 ? -W / 4 : W / 4, 0, .3, 1.1, .4, .35).use(P.leaf).ball(x > 0 ? -W / 4 : W / 4, .5, .3, .34, 7, 4, .7); }
  },
  shop(k, W, D, r, p) {
    const H = 6.4, wall = paint(r.pick(p.walls), L.brick), roof = paint(r.pick(p.roofs), L.plate, { metal: .4, rough: .5 }); shell(k, W, D, H, wall, r); facade(k, W, D, 2, 3.2, r, { shop: true });
    k.use(P.dark).box(W * .18, 0, .06, W * .42, 2.9, .12, 'zy'); k.use(P.iron); for (let i = 0; i < 3; i++) k.box(W * .18 + (i - 1) * W * .14, .1, .14, .08, 2.7, .05, 'z'); win(k, -W * .28, .95, 0, 1.5, 1.6, { r });
    const n = 3, w = W / n; for (let i = 0; i < n; i++) { const x0 = -W / 2 + i * w, x1 = x0 + w; k.use(roof).quad([x1, H, -D], [x1, H, 0], [x0, H + 1.9, 0], [x0, H + 1.9, -D]); k.rnd = r(); k.use(P.glass).quad([x0 + .02, H, -D], [x0 + .02, H, 0], [x0 + .02, H + 1.8, 0], [x0 + .02, H + 1.8, -D]); k.use(wall).quad([x0, H, 0], [x1, H, 0], [x0, H + 1.9, 0], [x0, H + 1.9, 0]).quad([x1, H, -D], [x0, H, -D], [x0, H + 1.9, -D], [x0, H + 1.9, -D]); }
    k.use(P.brick).cyl(W * .3, H, -D * .75, .62, .46, 5, 10); k.use(trim).cyl(W * .3, H + 5, -D * .75, .58, .58, .22, 10);
    k.use(P.iron).box(-W * .28, 3.35, .5, .08, .08, 1, ''); k.push().at(-W * .28, 2.75, .95, 0, PI / 2); k.use(P.brass).gear(12, .085, -.05, .05, { bore: .06, spokes: 4 }); k.pop(); hang(k, W * .44, 2.3, 0);
  },
  cafe(k, W, D, r, p) {
    const H = 6.6, c = r.pick([0xc2183c, 0x2f6f6b, 0x27427f, 0xb8662f]), wall = paint(r.pick(p.walls), L.stucco); shell(k, W, D, H, wall, r, { quoin: true }); facade(k, W, D, 2, 3.3, r, { shop: true, shut: paint(c, L.wood) });
    k.use(paint(c, L.wood)).box(0, 0, .05, W * .9, 2.75, .1, 'zy'); for (const s of [-1, 1]) { k.rnd = .05; k.use(P.glass).box(s * W * .27, .7, .1, W * .3, 1.7, .08, 'zy'); } door(k, 0, .06, paint(c, L.wood)); awning(k, W * .92, 3.15, c); mansard(k, W, D, H, paint(r.pick(p.roofs), L.slate), r); chimney(k, W * .3, H + 1.8, -D * .6, 1.6);
    for (const s of [-1, 1]) { const x = s * W * .3; k.use(P.white).cyl(x, .72, 1.25, .42, .42, .05, 10); k.use(P.iron).cyl(x, 0, 1.25, .05, .05, .72, 5, false).cyl(x, 0, 1.25, .25, .2, .04, 8); for (const t of [-1, 1]) { k.use(P.wood).cyl(x + t * .65, .42, 1.25, .2, .2, .05, 8).use(P.iron).cyl(x + t * .65, 0, 1.25, .04, .04, .42, 5, false); } }
  },
  garden(k, W, D, r) {
    k.use(P.stone).box(0, 0, -D + .15, W, .7, .3).box(-W / 2 + .15, 0, -D / 2, .3, .7, D).box(W / 2 - .15, 0, -D / 2, .3, .7, D).box(-W * .32, 0, -.15, W * .36, .7, .3).box(W * .32, 0, -.15, W * .36, .7, .3);
    k.use(paint(0x7f9a55, L.leaf, { s: .4 })).quad([-W / 2, .05, 0], [W / 2, .05, 0], [W / 2, .05, -D], [-W / 2, .05, -D]); k.use(P.paving).box(0, .02, -D / 2, 1.1, .08, D - .4);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = -1 - i * (D - 1.4) / 3, w = W / 2 - 1.3; k.use(P.wood).box(s * (w / 2 + .8), 0, z - .5, w, .34, 1).use(paint(0x4a3324, L.leaf)).box(s * (w / 2 + .8), .3, z - .5, w - .14, .06, .86); const c = r.pick([0x6fa33f, 0x4d8b4a, 0xa9b84a, 0x7e9c3a]), fr = r.pick([0xd8432f, 0xf0a42a, 0x8b4a8f, 0xf0ead2]); for (let q = 0; q < 5; q++) { const x = s * (.95 + (q + .5) * (w - .3) / 5); k.use(paint(c, L.leaf, { s: 1 })).ball(x, .52, z - .5 + (r() - .5) * .3, .22 + r() * .08, 6, 4, 1.1); if (q % 2) k.use(paint(fr, L.plain)).ball(x + .08, .72, z - .32, .08, 5, 3); } }
    tree(k, -W / 2 + 1.1, 0, -D + 1.2, 4.4, r, r.pick([0x6f9a3d, 0xc97f3c, 0xd98fa0]));
  },
  windmill(k, W, D, r, p) {
    const x = 0, z = -D / 2; k.use(P.cobble).quad([-W / 2, .04, 0], [W / 2, .04, 0], [W / 2, .04, -D], [-W / 2, .04, -D]); k.push().at(x, 0, z);
    const R = Math.min(W, D) * .36; k.use(paint(0xe9e1cf, L.ashlar)).lathe([[R, 0], [R * .7, 9]], 8, { facet: true }); k.use(trim).lathe([[R * .7, 9], [R * .86, 9.1], [R * .86, 9.35], [R * .7, 9.35]], 8, { facet: true }); k.use(paint(r.pick(p.roofs), L.tiles)).lathe([[R * .9, 9.35], [.12, 12]], 8, { facet: true }); k.use(P.brass).ball(0, 12.1, 0, .2, 8, 5);
    k.in(0, 0, R * .92, 0, q => { door(q, 0, 0, P.dark); }); for (const y of [4, 6.6]) win(k, 0, y, R * (1 - .3 * y / 9) - .12, .7, 1.1, { r });
    k.use(P.iron).rod([0, 9.9, 0], [0, 9.9, R + 1.1], .14, 6); k.pop();
  },
  library(k, W, D, r, p) {
    const H = 6.8; shell(k, W, D, H, tint(P.stone, 0xe4dfd4), r, { quoin: false }); k.use(tint(P.stone, 0xeeeae0)); const n = 6; for (let i = 0; i < n; i++) if (i !== 2 || 1) { const x = lerp(-W * .44, W * .44, i / (n - 1)); k.cyl(x, .5, .55, .27, .23, 5.4, 9, false).box(x, .0, .55, .7, .5, .7).box(x, 5.9, .55, .66, .22, .66, ''); }
    k.box(0, 6.1, .45, W * .98, .7, 1.1, ''); k.quad([-W * .49, 6.8, .95], [W * .49, 6.8, .95], [0, 8.7, .95], [0, 8.7, .95]); k.use(P.verdigris).quad([W * .5, 6.8, 1.05], [W * .5, 6.8, -D], [0, 8.8, -D], [0, 8.8, 1.05]).quad([-W * .5, 6.8, -D], [-W * .5, 6.8, 1.05], [0, 8.8, 1.05], [0, 8.8, -D]);
    door(k, 0, 0, P.dark); for (const s of [-1, 1]) win(k, s * W * .27, 1.2, 0, 1.2, 3.2, { r }); k.push().at(0, 7.5, .97, 0, PI / 2); k.use(P.brass).cyl(0, 0, 0, .42, .42, .08, 14); k.pop(); k.push().at(0, 0, -D, PI); for (const s of [-1, 0, 1]) win(k, s * W * .3, 1.4, 0, 1, 2.8, { r }); k.pop();
  },
  lantern(k, W, D, r) {
    k.use(P.paving).quad([-W / 2, .04, 0], [W / 2, .04, 0], [W / 2, .04, -D], [-W / 2, .04, -D]); k.push().at(0, 0, -D / 2); k.use(P.stone).lathe([[1.5, 0], [1.5, .8], [1.1, 1], [1, 3], [.5, 3.3]], 8, { facet: true }); k.use(P.verdigris).lathe([[.42, 3.2], [.3, 10]], 8); k.use(P.brass).lathe([[.3, 10], [1.2, 10.7], [1.2, 10.9], [0, 10.9]], 12);
    k.use(P.lamp).lathe([[.95, 10.9], [1.05, 12.5]], 8, { facet: true }); k.use(P.brass); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.box(Math.cos(a) * 1.05, 10.9, Math.sin(a) * 1.05, .08, 1.7, .08); } k.use(P.verdigris).lathe([[1.4, 12.5], [.5, 13.5], [.1, 14.4]], 12, { sharp: false }); k.use(P.brass).ball(0, 14.5, 0, .16, 6, 4); k.pop();
    for (const s of [-1, 1]) { tree(k, s * W * .34, 0, -D * .72, 3.6, r); k.use(P.wood).box(s * W * .3, .4, -.7, 1.7, .08, .45, '').box(s * W * .3 - .7, 0, -.7, .1, .4, .4).box(s * W * .3 + .7, 0, -.7, .1, .4, .4); }
  },
};
// bend a flat-fronted building round its street
export function placePlot(k, q, type = q.type) {
  const rf = q.face > 0 ? q.r1 : q.r0, W = 2 * q.h * rf, D = q.r1 - q.r0; k.ground = true;
  k.warp = (v, n) => { const a = q.a - q.face * v.x / rf, r = rf + q.face * v.z, c = Math.cos(a), s = Math.sin(a), f = q.face, nx = n.x * f * s + n.z * f * c, nz = -n.x * f * c + n.z * f * s; v.x = c * r; v.z = s * r; n.x = nx; n.z = nz; };
  BUILD[type](k, W - (type === 'home' || type === 'shop' || type === 'cafe' || type === 'library' ? .04 : 0), D, rng(q.seed), PLATES[q.plate]); k.warp = null; k.ground = false;
}
// sails and other moving parts that sit on plots
export function plotRotors(plate) { return plotsOf(plate).filter(q => q.type === 'windmill').map(q => { const D = q.r1 - q.r0, W = 2 * q.h * (q.face > 0 ? q.r1 : q.r0), rm = (q.r0 + q.r1) / 2, off = Math.min(W, D) * .36 + .95, r = rm + q.face * off; return { x: Math.cos(q.a) * r, z: Math.sin(q.a) * r, y: 9.9, ry: q.face > 0 ? PI / 2 - q.a : -PI / 2 - q.a, R: 5.2 }; }); }
export function sails(k, R, n = 6) { k.use(P.brass).push().at(0, 0, 0, 0, PI / 2).cyl(0, -.2, 0, .35, .3, .5, 10); k.pop(); for (let i = 0; i < n; i++) k.in(0, 0, 0, 0, q => { q.use(P.dark).box(0, 0, .1, .14, R, .1, ''); q.use(paint(0xf3ead6, L.stucco)); q.quad([.08, R * .22, .1], [R * .2, R * .22, -.12], [R * .2, R * .97, .02], [.08, R * .97, .1]).quad([R * .2, R * .22, -.13], [.08, R * .22, .09], [.08, R * .97, .09], [R * .2, R * .97, .01]); q.use(P.dark); for (let j = 1; j < 6; j++) q.box(R * .1, lerp(.22, .97, j / 6) * R, .1, R * .2, .05, .05, ''); }, 0, i / n * TAU); }
