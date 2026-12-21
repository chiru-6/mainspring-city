// The plan of the city: seven gears that really mesh, the streets on them, and the plots.
import { TAU, PI, clamp, lerp, rng, wrapA } from './kit.js';
export const MODULE = 2;                       // metres of pitch diameter per tooth
export const SUN_Z = 60;
const mk = (name, blurb, z, extra) => ({ name, blurb, z, R: z * MODULE / 2, ...extra });
export const PLATES = [
  mk('Regulator Square', 'The clock tower and the market', SUN_Z, { land: 'tower', roofs: [0x5fa190, 0x4f8f86, 0x7a4a3a], walls: [0xe6dfd0, 0xd9c9a8, 0xcfd6d3, 0xe3c3a6], spokes: 6 }),
  mk('Mainspring Works', 'The spring that drives the city', 36, { land: 'spring', roofs: [0x44505f, 0x55616e], walls: [0xb9705a, 0xc98a6a, 0xd6c4ae], spokes: 5 }),
  mk('Glasshouse', 'Farms under glass', 40, { land: 'glass', roofs: [0x8c5a3c, 0xa56a45], walls: [0xefe9da, 0xdfe5cf, 0xe9d9a9], spokes: 5 }),
  mk('Windlass', 'Mills and grain', 34, { land: 'mill', roofs: [0x9c4b38, 0xb35a40], walls: [0xf0ebe0, 0xe8dcc6, 0xcfdbe2], spokes: 5 }),
  mk('Observatory', 'Schools, books and stars', 38, { land: 'dome', roofs: [0x3f5575, 0x4b6488], walls: [0xdfe0e4, 0xe8e0d2, 0xc7ccd8], spokes: 5 }),
  mk('Lantern Row', 'Homes round the long table', 42, { land: 'hall', roofs: [0xb4533c, 0xc26a42, 0x9d4437], walls: [0xf1c98c, 0xe99f86, 0xa9c7c9, 0xf0e4cc, 0xd8a2a0], spokes: 6 }),
  mk('Foundry', 'Where the parts are cast', 36, { land: 'forge', roofs: [0x4a4c52, 0x5b4a44], walls: [0x9b5443, 0xae6a52, 0xb9a894], spokes: 5 }),
];
PLATES.forEach((p, i) => {
  p.i = i; p.a = i ? (i - 1) * TAU / 6 + .26 : 0; const d = i ? PLATES[0].R + p.R : 0; p.x = Math.cos(p.a) * d; p.z0 = p.z; p.cx = p.x; p.cz = Math.sin(p.a) * d;
  // rings people walk on: [indoor walkway, plaza, (middle street), promenade]
  p.rings = i ? [[0, 8.1, 5.9, 4.5, 6.9, 7.2, 7.4][i], 13, p.R - 4.6] : [5.2, 18, 40, 54.6];
  p.core = i ? 11 : 15.2; p.spokeA = Array.from({ length: p.spokes }, (_, k) => (k + .5) / p.spokes * TAU); p.door = 0;
  p.spokeW = i ? 4.4 : 5.4;
  const mid = i ? (15.4 + p.R - 7) / 2 : 0;
  p.rows = i ? [[15.4, mid - .1, -1], [mid + .1, p.R - 7, 1]] : [[21.4, 29.6, -1], [29.9, 37.4, 1], [42.8, 51.4, 1]];
  p.lamps = i ? [[11.6, 8], [p.R - 2.7, Math.round(p.z / 2)], [0, 0]] : [[20.6, 14], [42.2, 26], [p.R - 2.8, 30]];
});
// Angle of a planet's gear for a given angle of the sun gear, so a tooth always meets a gap.
export function meshAngle(i, phi0) { const p = PLATES[i]; return TAU / p.z * (.5 - (p.a + phi0) * SUN_Z / TAU) - p.a - PI; }
export const toWorld = (i, phi, x, z, o = {}) => { const p = PLATES[i], c = Math.cos(phi), s = Math.sin(phi); o.x = p.cx + c * x + s * z; o.z = p.cz - s * x + c * z; return o; };
export const toLocal = (i, phi, X, Z, o = {}) => { const p = PLATES[i], c = Math.cos(phi), s = Math.sin(phi), x = X - p.cx, z = Z - p.cz; o.x = c * x - s * z; o.z = s * x + c * z; return o; };
// The pitch point between the sun gear and planet i: the one spot where both rims move together.
export const gate = i => { const p = PLATES[i], R = PLATES[0].R; return { x: Math.cos(p.a) * R, z: Math.sin(p.a) * R, a: p.a }; };
// local angle on plate `on` that currently faces the gate to plate i
export const gateAngle = (on, i, phi) => (on === 0 ? PLATES[i].a : PLATES[on].a + PI) + phi;

export const TYPES = {
  empty: { name: 'Empty plot', cost: 0 },
  home: { name: 'House', cost: 20, beds: 4, note: 'Beds for 4' },
  shop: { name: 'Workshop', cost: 30, jobs: 3, note: 'Makes parts, uses power' },
  cafe: { name: 'Café', cost: 26, jobs: 2, note: 'Lifts the mood nearby' },
  garden: { name: 'Garden', cost: 14, jobs: 1, note: 'Grows food by day' },
  windmill: { name: 'Windmill', cost: 34, jobs: 1, note: 'Winds the spring when it blows' },
  library: { name: 'Library', cost: 44, jobs: 2, note: 'A big lift in mood' },
  lantern: { name: 'Lantern tower', cost: 18, jobs: 0, note: 'Lights the streets, lifts the mood at night' },
};
export const PLOTS = [];
{
  const mix = [ // what each district starts with, by weight
    { home: 5, cafe: 2, shop: 2, library: .5, garden: .6, empty: 1.2 }, { home: 3, shop: 5, windmill: 1, empty: 1.4 }, { home: 3, garden: 5, cafe: .6, empty: 1.4 },
    { home: 4, windmill: 3, garden: 2, empty: 1.4 }, { home: 4, library: 1.6, cafe: 1.4, garden: 1, empty: 1.4 }, { home: 9, cafe: 1.4, garden: 1, lantern: .5, empty: 1.2 }, { home: 3, shop: 5, cafe: .5, empty: 1.4 }];
  for (const p of PLATES) {
    const r = rng(701 + p.i * 97), w = Object.entries(mix[p.i]), sum = w.reduce((a, b) => a + b[1], 0);
    p.rows.forEach(([r0, r1, face], row) => p.spokeA.forEach((a, k) => {
      const half = (p.spokeW / 2 + .15) / r0, b0 = a + half, b1 = a + TAU / p.spokes - half, len = (b1 - b0) * (face > 0 ? r1 : r0), n = Math.max(1, Math.round(len / (p.i ? 8 : 8.6)));
      for (let q = 0; q < n; q++) {
        let t = r() * sum, type = 'home'; for (const [k2, v] of w) { if ((t -= v) < 0) { type = k2; break; } }
        PLOTS.push({ id: PLOTS.length, plate: p.i, row, r0, r1, face, a: lerp(b0, b1, (q + .5) / n), h: (b1 - b0) / n / 2, type, seed: Math.floor(r() * 1e9), street: face > 0 ? (p.i ? 2 : row === 1 ? 2 : 3) : 1 });
      }
    }));
  }
}
export const plotsOf = i => PLOTS.filter(p => p.plate === i);
// front-door position of a plot, in plate polar coordinates
export const doorOf = p => ({ r: PLATES[p.plate].rings[p.street], a: p.a });
export function plotAt(plate, r, a) { for (const p of PLOTS) if (p.plate === plate && r >= p.r0 && r <= p.r1 && Math.abs(wrapA(a - p.a)) <= p.h) return p; return null; }
