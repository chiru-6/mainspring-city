// The life of the city, with no graphics in it: energy, food, parts, mood, people and trains.
// One real second at normal speed is one city minute. test/sim.mjs runs this file on its own.
import { TAU, PI, clamp, lerp, rng, wrapA, smooth } from './kit.js';
import { PLATES, PLOTS, TYPES, SUN_Z, meshAngle, gateAngle, toWorld, toLocal, doorOf } from './plan.js';
const FIRST = 'Ada Bram Cleo Dov Edda Finn Greta Hugo Ilse Jory Kaya Leif Mira Nils Odile Piet Quill Rosa Sven Tova Ugo Vera Wim Xenia Yann Zora Anouk Basil Cato Dilys Emil Fleur Gus Hana Ivo June Kit Lotte Marek Nell Otto Pia Rafe Saskia Tomas Una Viggo Willa'.split(' ');
const LAST = 'Arbor Bezel Balance Cooper Detent Dial Escott Fusee Gimbal Harker Index Jewell Keyes Lantern Mainwaring Nettle Orrin Pallet Pinion Quarrel Ratchet Sprocket Tarn Underhill Verge Wheeler Yarrow'.split(' ');
export const MAXP = 260, PLATE_SPEED = .35;            // rim speed in metres a second
const LANDJOB = { tower: ['Clockkeeper', 6], spring: ['Spring-winder', 8], glass: ['Gardener', 10], mill: ['Miller', 6], dome: ['Astronomer', 6], hall: ['Cook', 7], forge: ['Founder', 10] };
const JOB = { shop: 'Machinist', cafe: 'Café-keeper', garden: 'Gardener', windmill: 'Millwright', library: 'Librarian' };
export class Sim {
  constructor(seed = 11) {
    this.r = rng(seed); this.t = 0; this.min = 8.4 * 60; this.day = 1; this.phi0 = 0; this.phis = PLATES.map((p, i) => i ? meshAngle(i, 0) : 0); this.off = PLATES.map(() => 0); this.drop = PLATES.map(() => 0); this.geared = PLATES.map(() => true);
    this.energy = 620; this.cap = 1000; this.food = 260; this.parts = 120; this.mood = .7; this.wind = .5; this.windDir = .8; this.storm = .1; this.stormT = .1; this.rain = 0; this.wet = 0; this.auto = true; this.log = []; this.people = []; this.flow = { in: 0, out: 0, food: 0, parts: 0 }; this.rate = 1; this.wind_ = 0; this.sail = 0; this.hammer = 0; this.crop = .4; this.next = 0;
    this.trains = [0, 1, 2].map(i => ({ a: PLATES[1].a + i * TAU / 3 + .3, v: 0, wait: 0, st: 0 })); this.count(); for (let i = 0; i < 180; i++) this.arrive(true); for (const p of this.people) { this.decide(p); this.teleport(p); }
  }
  get hour() { return (this.min / 60) % 24; }
  say(t) { this.log.unshift({ t, day: this.day, min: Math.floor(this.min) }); if (this.log.length > 30) this.log.pop(); this.onLog?.(t); }
  count() { const c = this.c = { beds: 0, jobs: 0 }; for (const k in TYPES) c[k] = 0; for (const p of PLOTS) { c[p.type]++; c.beds += TYPES[p.type].beds || 0; c.jobs += TYPES[p.type].jobs || 0; } }
  load(kind, id) { let n = 0; for (const p of this.people) if (p[kind] === id) n++; return n; }
  findJob(near) { // nearest open job, counted by how many gates away it is
    let best = null, bd = 1e9; const taken = new Map(); for (const p of this.people) if (p.jobKey) taken.set(p.jobKey, (taken.get(p.jobKey) || 0) + 1); const d = i => i === near ? 0 : near === 0 || i === 0 ? 1 : 2;
    for (const p of PLATES) { const [n, m] = LANDJOB[p.land], k = 'L' + p.i; if ((taken.get(k) || 0) < m) { const q = d(p.i) + this.r() * 2.4; if (q < bd) { bd = q; best = { key: k, name: n, plate: p.i }; } } }
    for (const p of PLOTS) if (JOB[p.type] && (taken.get('P' + p.id) || 0) < TYPES[p.type].jobs) { const q = d(p.plate) + this.r() * 2.4; if (q < bd) { bd = q; best = { key: 'P' + p.id, name: JOB[p.type], plate: p.plate, plot: p.id }; } }
    return best;
  }
  arrive(quiet) {
    if (this.people.length >= MAXP) return false; const load = new Map(); for (const p of this.people) load.set(p.home, (load.get(p.home) || 0) + 1); const free = PLOTS.filter(p => p.type === 'home' && (load.get(p.id) || 0) < 4); if (!free.length) return false;
    const h = this.r.pick(free), p = { id: this.next++, name: this.r.pick(FIRST) + ' ' + this.r.pick(LAST), home: h.id, plate: h.plate, r: doorOf(h).r, a: h.a, ring: h.street, ang: 0, sp: this.r.range(1.6, 2.4), lane: this.r.range(-.9, .9), shift: this.r.range(-.7, .7), state: 'in', goal: null, vis: 0, wait: 0, moving: false, child: this.r() < .16, look: Math.floor(this.r() * 1e6), mood: .7 };
    this.job(p, p.child ? null : this.findJob(h.plate)); this.people.push(p); if (!quiet) { this.decide(p); this.say(p.name + ' moved in to ' + PLATES[h.plate].name); } return true;
  }
  job(p, j) { p.jobKey = j?.key || null; p.jobName = j ? j.name : p.child ? 'Pupil' : 'Looking for work'; p.jobPlate = j ? j.plate : p.child ? 4 : null; p.jobPlot = j?.plot ?? null; if (p.child) p.jobKey = null; }
  // choose where to be for the hour
  decide(p) {
    const h = this.hour + p.shift, plot = i => { const q = PLOTS[i]; return { plate: q.plate, r: doorOf(q).r, a: q.a, ring: q.street, inside: true, plot: i }; }, land = (i, k) => ({ plate: i, r: PLATES[i].rings[0], a: .62 + ((p.look * .618 + k) % 1) * (TAU - 1.24), ring: 0, land: true });
    let g, act; const home = () => { g = plot(p.home); act = 'At home'; };
    if (h < 6.6 || h >= 22.6) { home(); act = 'Asleep'; } else if (h < 7.6) { home(); act = 'Having breakfast'; }
    else if (h < 16.6 && (h < 12 || h > 13) && p.jobPlate != null) { if (p.jobPlot != null) g = plot(p.jobPlot); else g = land(p.jobPlate, 0); act = p.child ? 'At school' : 'Working as ' + (/^[AEIOU]/.test(p.jobName) ? 'an ' : 'a ') + p.jobName.toLowerCase(); }
    else { const k = Math.floor(this.min / 100) + p.id, q = ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1, wet = this.rain > .3; const near = t => { const a = PLOTS.filter(x => x.type === t && (x.plate === p.plate || x.plate === 0 || p.plate === 0)); return a.length ? a[Math.floor(q * 977) % a.length].id : null; };
      if (q < .3 || wet && q < .55) { g = land(5, q * 7); act = 'At the Long Table'; if (p.plate !== 5 && p.plate !== 0 && q > .15) { const c = near('cafe'); if (c != null) { g = plot(c); act = 'At a café'; } } } else if (q < .5) { const c = near('cafe'); if (c != null) { g = plot(c); act = 'At a café'; } } else if (q < .6) { const c = near('library'); if (c != null) { g = plot(c); act = 'Reading at the library'; } }
      if (!g) { if (wet || h > 21.5) home(); else { const i = this.r() < .5 ? 0 : PLOTS[p.home].plate, n = PLATES[i].rings.length, ring = this.r() < .6 ? 1 : n - 1; g = { plate: i, r: PLATES[i].rings[ring], a: q * 61 % TAU, ring, stroll: true }; act = 'Out for a walk'; } } }
    if (p.child && act === 'At school') g = land(4, .3); p.goal = g; p.act = act; p.state = 'go'; p.until = this.min + 100 + (p.id * 7) % 40;
  }
  teleport(p) { const g = p.goal; p.plate = g.plate; p.r = g.r; p.a = g.a; p.ring = g.ring; p.state = 'there'; p.vis = g.inside ? 0 : 1; }
  link(pl, i) { return i === 0 ? [PLATES[pl].door] : PLATES[pl].spokeA; }   // angles at which ring i joins ring i+1
  step(p, dt) {
    const g = p.goal; if (p.state === 'there') { p.vis = Math.max(0, Math.min(1, p.vis + (g.inside ? -dt : dt) * 1.5)); p.moving = false; if (g.stroll && this.min > (p.idle || 0)) { p.idle = this.min + 6 + (p.id % 9); g.a += (p.id % 2 ? 1 : -1) * 8 / g.r; p.state = 'go'; } return; }
    p.vis = Math.min(1, p.vis + dt * 1.5); const P0 = PLATES[p.plate], n = P0.rings.length; let v = p.sp * (this.rain > .25 ? 1.35 : 1) * dt, guard = 0; p.moving = true;
    const arc = (to, tol) => { const d = wrapA(to - p.a), m = v / Math.max(2, p.r); p.ang = d > 0 ? 1 : -1; p.dir = 'a'; if (Math.abs(d) <= Math.max(m, tol)) { v -= Math.abs(d) * p.r; if (Math.abs(d) <= m) p.a = to; return true; } p.a += Math.sign(d) * m; v = 0; return false; };
    const rad = to => { const d = to - p.r; p.ang = d > 0 ? 1 : -1; p.dir = 'r'; if (Math.abs(d) <= v) { p.r = to; v -= Math.abs(d); return true; } p.r += Math.sign(d) * v; v = 0; return false; };
    while (v > 1e-4 && guard++ < 8) {
      if (p.cross) { // stepping over the meshing teeth
        const c = p.cross, P1 = PLATES[p.plate]; if (!c.over) { if (rad(P1.R)) { const w = toWorld(p.plate, this.phis[p.plate], Math.cos(p.a) * p.r, Math.sin(p.a) * p.r), l = toLocal(c.to, this.phis[c.to], w.x, w.z); p.plate = c.to; p.r = Math.hypot(l.x, l.z); p.a = Math.atan2(l.z, l.x); c.over = true; } else return; }
        const n2 = PLATES[p.plate].rings.length; if (rad(PLATES[p.plate].rings[n2 - 1])) { p.ring = n2 - 1; p.cross = null; } else return; continue;
      }
      const away = p.plate !== g.plate, target = away ? PLATES[p.plate].rings.length - 1 : g.ring;
      if (p.to != null) { if (rad(PLATES[p.plate].rings[p.to])) { p.ring = p.to; p.to = null; } else return; continue; }
      if (p.ring !== target) { const lo = Math.min(p.ring, p.ring + Math.sign(target - p.ring)), A = this.link(p.plate, lo); let b = A[0], bd = 9; const bias = away ? gateAngle(p.plate, p.plate === 0 ? g.plate : p.plate, this.phis[p.plate]) : g.a; for (const x of A) { const d = Math.abs(wrapA(x - p.a)) + Math.abs(wrapA(x - bias)) * .6; if (d < bd) { bd = d; b = x; } } if (arc(b, 0)) p.to = p.ring + Math.sign(target - p.ring); else return; continue; }
      if (away) { const via = p.plate === 0 ? g.plate : 0, pl = p.plate === 0 ? g.plate : p.plate; if (!this.geared[pl] || this.drop[pl] > .02) { p.moving = false; p.wait += dt; if (p.wait > 60 && p.plate !== 0) { p.wait = 0; } return; } if (arc(gateAngle(p.plate, pl, this.phis[p.plate]), 1.6 / p.r)) p.cross = { to: via, over: false }; else return; continue; }
      if (arc(g.a, 0)) { p.state = 'there'; return; } else return;
    }
  }
  setGear(i, on) { if (!i || this.geared[i] === on) return; this.geared[i] = on; this.say(PLATES[i].name + (on ? ' is back in gear' : ' was let out of gear')); }
  // move all the machinery on by dt seconds of city time
  turn(dt) {
    const w = PLATE_SPEED / PLATES[0].R * this.rate; this.phi0 += w * dt; this.phis[0] = this.phi0;
    for (let i = 1; i < 7; i++) { const p = PLATES[i], pitch = TAU / p.z, ideal = meshAngle(i, this.phi0); if (this.geared[i]) { const near = Math.round(this.off[i] / pitch) * pitch; if (this.drop[i] > .001) { this.off[i] += clamp(near - this.off[i], -dt * .02, dt * .02); if (Math.abs(near - this.off[i]) < 1e-4) { this.off[i] = near; this.drop[i] = Math.max(0, this.drop[i] - dt * .16); } } else { this.off[i] = 0; this.drop[i] = 0; } this.phis[i] = ideal + this.off[i]; } else { this.drop[i] = Math.min(1, this.drop[i] + dt * .16); if (this.drop[i] < .45) this.phis[i] = ideal + this.off[i]; else this.off[i] = this.phis[i] - ideal; } }
    for (const q of this.trains) { // three trains keep their distance and stop at all six gates
      let best = 9, st = 0; for (let i = 1; i < 7; i++) { let d = (PLATES[i].a - q.a) % TAU; if (d < 0) d += TAU; if (d < best && !(q.st === i && d < .02 + (q.left ? 0 : 1))) { best = d; st = i; } } let gap = 9; for (const o of this.trains) if (o !== q) { let d = (o.a - q.a) % TAU; if (d < 0) d += TAU; gap = Math.min(gap, d); }
      if (q.wait > 0) { q.wait -= dt; q.v = 0; if (q.wait <= 0) { q.left = false; } continue; } const D = best * 60, vmax = Math.min(8 * this.rate, Math.max(0, (gap * 60 - 26) * .4)), want = Math.min(vmax, Math.sqrt(2 * 1.1 * Math.max(0, D)) + .05); q.v += clamp(want - q.v, -1.6 * dt, .9 * dt); q.v = Math.max(0, q.v); const m = q.v * dt; if (D <= Math.max(.06, m)) { q.a = PLATES[st].a; q.wait = 11; q.v = 0; q.st = st; q.left = false; } else { q.a = (q.a + m / 60) % TAU; let d = Math.abs(wrapA(q.a - PLATES[q.st || 1].a)); if (d > .1) q.left = true; }
    }
    this.sail += dt * this.wind * .75; this.hammer += dt * .55 * this.rate * (this.working ? 1 : .0);
  }
  tick(dt) { // dt in seconds of city time (= city minutes); callers keep it under about half a minute
    this.t += dt; this.min += dt; if (this.min >= 1440) { this.min -= 1440; this.day++; for (const p of this.people) p.until = Math.min(p.until, 0); this.say('Day ' + this.day + ' begins'); } const h = this.hour, H = dt / 60, c = this.c, day = smooth(5.5, 8, h) * (1 - smooth(17.5, 20, h)), f = this.flow; this.working = h > 7.4 && h < 17 && this.rate > .3;
    if (this.auto) { const T = this.min + this.day * 1440; this.stormT = clamp(.5 * Math.sin(T * .0021 + 1.9) + .42 * Math.sin(T * .0057 + .6) + .02); } this.storm += clamp(this.stormT - this.storm, -H * .5, H * .5) * 1; this.windDir += H * .12 * Math.sin(this.t * .003); const gust = .5 + .22 * Math.sin(this.t * .021) + .12 * Math.sin(this.t * .057); this.wind = clamp(gust * .75 + this.storm * .7, .05, 1.5); this.rain = smooth(.5, .8, this.storm); this.wet = clamp(this.wet + H * (this.rain > .1 ? 3.2 * this.rain : -.55));
    // energy, in turns an hour
    const night = 1 - day, geared = this.geared.reduce((a, b, i) => a + (i && b ? 1 : 0), 0); f.in = 34 + this.wind * (26 + c.windmill * 3.1) + this.rain * 14; const need = 14 + geared * 5.5 + 9 + (this.working ? 14 + c.shop * .62 : 0) + night * (7 + c.lantern * 1.2); f.out = need * Math.max(.12, this.rate);
    this.energy = clamp(this.energy + (f.in - f.out) * H, 0, this.cap); const was = this.rate; this.rate = clamp(this.energy / 90, .0, 1); if (was >= .5 && this.rate < .5) this.say('The spring is running down and the city is slowing'); if (was < .98 && this.rate >= .98 && this.slow) { this.say('The city is back to full speed'); } this.slow = this.rate < .98; this.wind_ = this.energy / this.cap;
    const staff = clamp(this.people.length / 190, .2, 1); f.food = day * (this.geared[2] ? 13 : 7) + day * c.garden * .52 * (1 - this.storm * .3) - this.people.length * .052; this.food = clamp(this.food + f.food * H, 0, 600 + c.garden * 10); f.parts = this.working ? (4 + c.shop * .16) * staff * this.rate : 0; this.parts = Math.min(999, this.parts + f.parts * H); this.crop += H * .022 * day;
    const mood = clamp(.24 + .2 * Math.min(1, this.food / 60) + .16 * this.rate + Math.min(.16, c.cafe * .007) + Math.min(.12, c.library * .018) + Math.min(.08, c.garden * .0025) + Math.min(.08, c.lantern * .016) - this.storm * .1 - (this.food <= 0 ? .25 : 0)); this.mood += (mood - this.mood) * clamp(H * .5);
    this.pop_ = (this.pop_ || 0) + H; if (this.pop_ > 1) { this.pop_ = 0; if (this.mood > .62 && this.people.length < Math.min(MAXP, c.beds)) this.arrive(); else if (this.mood < .38 && this.people.length > 20) { const p = this.people.splice(Math.floor(this.r() * this.people.length), 1)[0]; this.say(p.name + ' left the city'); } for (const p of this.people) if (!p.jobKey && !p.child) { this.job(p, this.findJob(p.plate)); break; } }
    this.turn(dt); for (const p of this.people) { if (this.min > p.until && this.min - p.until < 1300 && !p.cross && p.to == null) this.decide(p); this.step(p, dt); }
  }
  change(id, type, free) { // build on a plot; anyone who lived or worked there finds somewhere else
    const q = PLOTS[id]; if (!free && this.parts < TYPES[type].cost) return false; if (!free) this.parts -= TYPES[type].cost; q.type = type; this.count();
    for (const p of [...this.people]) { if (p.home === id && type !== 'home') { const load = new Map(); for (const x of this.people) load.set(x.home, (load.get(x.home) || 0) + 1); const n = PLOTS.filter(x => x.type === 'home' && (load.get(x.id) || 0) < 4)[0]; if (n) p.home = n.id; else { this.people.splice(this.people.indexOf(p), 1); this.say(p.name + ' left: no bed'); continue; } } if (p.jobPlot === id) { this.job(p, this.findJob(p.plate)); } if (p.goal?.plot === id && !p.cross && p.to == null) this.decide(p); } return true;
  }
  save() { return { v: 1, min: this.min, day: this.day, phi0: this.phi0, off: this.off, geared: this.geared, energy: this.energy, food: this.food, parts: this.parts, mood: this.mood, stormT: this.stormT, auto: this.auto, plots: PLOTS.map(p => p.type), seeds: PLOTS.map(p => p.seed), n: this.people.length }; }
  restore(s) { if (s?.v !== 1 || s.plots?.length !== PLOTS.length || !s.plots.every(t => TYPES[t])) return false; s.plots.forEach((t, i) => { PLOTS[i].type = t; if (Number.isFinite(s.seeds?.[i])) PLOTS[i].seed = s.seeds[i]; }); for (const k of ['min', 'day', 'phi0', 'energy', 'food', 'parts', 'mood', 'stormT']) if (Number.isFinite(s[k])) this[k] = s[k]; this.auto = s.auto !== false; if (s.geared?.length === 7) this.geared = s.geared.map(Boolean); if (s.off?.length === 7) this.off = s.off.map(Number); this.drop = this.geared.map(g => g ? 0 : 1); this.storm = this.stormT; this.count(); this.people = []; for (let i = 0; i < clamp(s.n | 0, 10, MAXP); i++) this.arrive(true); this.phis[0] = this.phi0; for (let i = 1; i < 7; i++) this.phis[i] = meshAngle(i, this.phi0) + this.off[i]; for (const p of this.people) { this.decide(p); this.teleport(p); } return true; }
}
