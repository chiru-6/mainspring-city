// First-person movement. The walker lives in the moving frame of whichever gear they stand on.
import { PLATES, PLOTS, toWorld, toLocal, gateAngle } from './plan.js';
import { clamp, wrapA, TAU, PI } from './kit.js';
import { helixAng } from './landmarks.js';
const byPlate = PLATES.map(p => PLOTS.filter(q => q.plate === p.i)), BODY = .32;
export class Walker {
  constructor(sim, city) { this.sim = sim; this.city = city; this.plate = 0; this.x = 0; this.z = 56; this.y = 0; this.yaw = 0; this.pitch = 0; this.bob = 0; this.speed = 0; this.auto = null; }
  place(plate, r, a, look) { this.plate = plate; this.x = Math.cos(a) * r; this.z = Math.sin(a) * r; this.y = 0; this.pitch = 0; this.auto = null; if (look != null) this.face(look); }
  face(a) { this.yaw = Math.atan2(-Math.cos(a), -Math.sin(a)); }                 // look along local angle a
  floor(pl, x, z, y) { const lm = this.city.plates[pl].lm, r = Math.hypot(x, z); return r < lm.R + 1.6 ? Math.max(lm.floor(x, z, y), -1e8) : 0; }
  // is this local point free to stand on?
  free(pl, x, z, y) {
    const p = PLATES[pl], r = Math.hypot(x, z), a = Math.atan2(z, x), sim = this.sim;
    if (r > p.R - 2.9) { let ok = false; for (let i = 1; i < 7; i++) if ((pl === 0 || pl === i) && sim.geared[i] && sim.drop[i] < .01 && Math.abs(wrapA(a - gateAngle(pl, i, sim.phis[pl]))) * p.R < 3.4) ok = true; if (!ok) return false; }
    if (y < 8) for (const q of byPlate[pl]) if (r > q.r0 - BODY && r < q.r1 + BODY && Math.abs(wrapA(a - q.a)) < q.h + BODY / r) return false;
    if (r < 16) for (const s of this.city.plates[pl].lm.solids) { if (y + 1.6 < s.y0 || y + .3 > s.y1) continue;
      if (s.t === 'c') { if (Math.hypot(x - s.x, z - s.z) < s.r + BODY) return false; } else if (s.t === 'b') { const c = Math.cos(s.a), n = Math.sin(s.a), dx = x - s.x, dz = z - s.z; if (Math.abs(c * dx - n * dz) < s.w / 2 + BODY && Math.abs(n * dx + c * dz) < s.d / 2 + BODY) return false; }
      else if (r > s.r0 - BODY && r < s.r1 + BODY && !s.gaps.some(g => (g.y1 == null || y + 1.7 < g.y1) && Math.abs(wrapA(a - g.a)) < g.h - BODY * .8 / r)) return false; }
    const f = this.floor(pl, x, z, y); return f > y - .85 && f < y + .56;
  }
  tryMove(dx, dz) {
    const go = (x, z) => { if (!this.free(this.plate, x, z, this.y)) return false; this.x = x; this.z = z; return true; }; if (go(this.x + dx, this.z + dz)) return 1;
    const r = Math.hypot(this.x, this.z) || 1, ux = this.x / r, uz = this.z / r, dr = dx * ux + dz * uz, dt = -dx * uz + dz * ux; // slide round, then in or out
    const m = Math.abs(dt) >= Math.abs(dr) ? [[0, dt], [dr, 0]] : [[dr, 0], [0, dt]]; for (const [a, b] of m) if (Math.abs(a) + Math.abs(b) > 1e-5 && go(this.x + ux * a - uz * b, this.z + uz * a + ux * b)) return .6;
    if (Math.abs(dx) > 1e-5 && go(this.x + dx, this.z)) return .6; if (Math.abs(dz) > 1e-5 && go(this.x, this.z + dz)) return .6; return 0;
  }
  climb() { const a = Math.atan2(this.z, this.x); this.auto = { h: Math.max(.05, this.y < 39 ? this.y : 40), up: this.y < 20 }; }
  update(dt, fx, fz, run) {
    if (this.auto) { const A = this.auto, a0 = helixAng(A.h), tx = Math.cos(a0) * 6.95, tz = Math.sin(a0) * 6.95, d = Math.hypot(tx - this.x, tz - this.z); if (Math.abs(fx) + Math.abs(fz) > .3) this.auto = null; else {
      if (!A.on && d > .3) { const k = Math.min(1, dt * 3.2 / d); if (Math.hypot(this.x, this.z) > 8.3) { this.x -= Math.sign(this.x - 7) * Math.min(Math.abs(this.x - 7), dt * 3.2); this.z *= 1 - Math.min(1, dt * 2); } else { this.x += (tx - this.x) * k; this.z += (tz - this.z) * k; } } else { A.on = true; A.h += (A.up ? 1 : -1) * dt * .82; if (A.h > 40 || A.h < 0) { this.auto = null; return; } this.x = tx; this.z = tz; this.y = A.h; const want = Math.atan2(-Math.cos(a0 + (A.up ? 1.75 : -1.75)), -Math.sin(a0 + (A.up ? 1.75 : -1.75))); this.yaw += wrapA(want - this.yaw) * Math.min(1, dt * 2.4); this.bob += dt * 7; } this.speed = 2; return; } }
    const l = Math.hypot(fx, fz), v = (run ? 6.2 : 3.4) * Math.min(1, l); this.speed += (v - this.speed) * Math.min(1, dt * 9); if (l > .05) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), nx = fx / l, nz = fz / l, dx = (c * nx + s * nz), dz = (-s * nx + c * nz), n = Math.max(1, Math.ceil(this.speed * dt / .2)); for (let i = 0; i < n; i++) this.tryMove(dx * this.speed * dt / n, dz * this.speed * dt / n); this.bob += dt * this.speed * 2.1; }
    const f = this.floor(this.plate, this.x, this.z, this.y); if (f > -100) this.y += (f - this.y) * Math.min(1, dt * 12);
    // step over the meshing teeth at a gate
    const p = PLATES[this.plate]; if (Math.hypot(this.x, this.z) > p.R) { const S = this.sim, w = toWorld(this.plate, S.phis[this.plate], this.x, this.z); let to = 0; if (this.plate === 0) { let b = 9; for (let i = 1; i < 7; i++) { const d = Math.abs(wrapA(Math.atan2(w.z, w.x) - PLATES[i].a)); if (d < b) { b = d; to = i; } } } const l2 = toLocal(to, S.phis[to], w.x, w.z); this.yaw += S.phis[this.plate] - S.phis[to]; this.plate = to; this.x = l2.x; this.z = l2.z; const r = Math.hypot(l2.x, l2.z), R = PLATES[to].R; if (r > R - .02) { this.x *= (R - .02) / r; this.z *= (R - .02) / r; } this.crossed = to; }
  }
  where() { const r = Math.hypot(this.x, this.z), lm = this.city.plates[this.plate].lm; if (r < lm.inR + .3 || this.y > 10) { let n = ''; for (const [y, t] of lm.rooms) if (this.y >= y) n = t; return n; } return PLATES[this.plate].name; }
  // nearest gate, with distance in metres
  gate() { const S = this.sim, r = Math.hypot(this.x, this.z), a = Math.atan2(this.z, this.x); let b = { i: 0, d: 1e9 }; for (let i = 1; i < 7; i++) if (this.plate === 0 || this.plate === i) { const g = gateAngle(this.plate, i, S.phis[this.plate]), R = PLATES[this.plate].R, d = Math.hypot(Math.cos(g) * R - this.x, Math.sin(g) * R - this.z); if (d < b.d) b = { i, d }; } return b; }
}
