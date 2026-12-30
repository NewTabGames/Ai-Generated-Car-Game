/* Hellcat Drive — the auto-spectate's camera crew. Whoever's being watched, it films them the way a race is filmed: a man at the
   side of the road panning and zooming as they come by, one down in the grass, a helicopter, a crane coming down behind, a
   car alongside, one ahead looking back, a slow turn round it, both cars of a fight in one frame. Each shot's picked by what's
   going on, lasts a few seconds, moves all the while, and is cut short if a hill, a tree or another car gets in the way.
   Plain numbers in, plain numbers out (where the camera is, what it looks at, how wide): game.js puts it on the screen.
   c: the car { id, x, y, z, vx, vz, vy, fx, fz (the way it's pointing), len, high (m), mid (its middle above y), slip (deg), air, tip, s (m along the course) }
   o: { ground(x, z), leaves(x0, y0, z0, x1, y1, z1): how much of that line is in leaves, m, trunk(x, z, r): a tree's trunk there, solid(x, z, r): something standing within r, wall(x0, z0, x1, z1), path(s): { x, z, tx, tz }, W: road width, cars: [the others: { x, z, y, high, len }], fov } */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, DEG = 180 / Math.PI;
  const FIGHT = 24, CROWD = 60, BACK = 1.18;                                // (m apart that's a fight worth having both in the picture; m round it that the rest of them count as being there; how far back all the moving shots are: 1 is close enough to fill the picture)

  // the shots. T: how long, s; want(q): how much it suits what's going on; start: where it begins; at: where it is, p: 0 to 1 through it.
  // yaw is round the car from straight behind it, + to its right; d, h: how far off and how high, in lengths of the car (U); m: and metres on top
  const RIDE = (k) => Object.assign({ ride: true }, k);        // (one that goes along with the car)
  const SHOTS = {
    // (well back from it, all of them: the road, and whoever else is about, matter as much as the car. ahead, behind: how many there
    // are within CROWD m of it, in front and at its back; crowd: both)
    chase: RIDE({ T: [5, 7.5], want: (q) => 1 + 0.5 * Math.min(3, q.ahead), start: (S) => { S.a = 0.3 * S.side; }, at: (S, p) => ({ yaw: mix(S.a, -S.a, smooth(p)), d: mix(3, 2.7, p), m: 1.8, h: mix(0.85, 0.65, p), fov: 4 }) }),
    low: RIDE({ T: [4, 6], want: (q) => (q.slip > 14 ? 1.6 : q.v > 14 ? 0.7 : 0.4), start: (S) => { S.a = 0.55 * S.side; }, at: (S, p) => ({ yaw: mix(S.a, S.a * 1.7, p), d: 2.3, m: 1, h: 0.24, fov: 8 }) }),
    orbit: RIDE({ T: [6, 9], want: (q) => (q.v < 5 ? 4 : q.slip > 14 ? 1.6 : 1.1), start: (S) => { S.a = 0.5 * S.side; S.b = S.a + S.side * (1.5 + S.r * 1.1); }, at: (S, p) => ({ yaw: mix(S.a, S.b, p), d: mix(3.4, 2.9, smooth(p)), m: 1.6, h: mix(1.15, 0.6, smooth(p)), fov: 0 }) }),
    side: RIDE({ T: [4.5, 6.5], want: (q) => (q.v < 8 ? 0.3 : q.near && Math.abs(q.gap) < 9 ? 1.8 : 0.9), start: (S) => {}, at: (S, p) => ({ yaw: S.side * mix(1.15, 1.95, p), d: 2.8, m: 2, h: 0.5, fov: 2 }) }),
    front: RIDE({ T: [4.5, 6.5], want: (q) => (q.v < 6 ? 0.4 : 0.6 + 0.8 * Math.min(3, q.behind)), start: (S) => { S.a = Math.PI - 0.42 * S.side; }, at: (S, p) => ({ yaw: mix(S.a, Math.PI + 0.1 * S.side, smooth(p)), d: mix(3.3, 2.8, p), m: 2, h: 0.65, fov: 0 }) }),
    heli: RIDE({ slow: true, T: [6, 9], want: (q) => 1.4 + 0.35 * Math.min(4, q.crowd), start: (S) => { S.a = (0.4 + 0.8 * S.r) * S.side; }, at: (S, p) => ({ yaw: S.a + 0.55 * S.side * p, d: 2.1, m: 8, h: 0, up: mix(14.5, 11, smooth(p)), fov: 0, ahead: 5 }) }),
    // (high up behind, looking on up the course: the whole pack, and where it's off to)
    sky: RIDE({ slow: true, T: [6, 9], want: (q) => (q.v < 5 ? 0.6 : 1.5 + 0.45 * Math.min(4, q.crowd)), start: (S) => { S.a = 0.45 * S.side; }, at: (S, p) => ({ yaw: S.a * (1 - 1.5 * smooth(p)), d: 2.6, m: 13, h: 0, up: mix(19, 15, smooth(p)), fov: 4, ahead: 12 }) }),
    crane: RIDE({ T: [5.5, 7], want: (q) => (q.fresh ? 2.2 : 0.9), start: (S) => { S.a = 0.75 * S.side; }, at: (S, p) => ({ yaw: S.a * (1 - smooth(p)), d: 2.9, m: mix(8, 1.8, smooth(p * 1.15)), h: 0.65, up: mix(11, 0, smooth(p * 1.15)), fov: 0 }) }),
    duo: RIDE({ T: [4.5, 7], want: (q) => (q.near ? 2.6 : 0), pair: true, at: (S, p) => ({ yaw: S.side * mix(1.15, 1.9, p), d: 2.7, m: 2.4, h: 0.7, fov: 0 }) }),
    // Close up: right by it, on it and nothing else - its nose, its tail, along its side at the height of the wheels, a slow turn round
    // it. One of these every two or three of the others. (along: how far up the car the camera is, and what it looks at)
    nose: RIDE({ close: true, T: [3, 4.5], want: () => 1, start: (S) => { S.a = Math.PI - 0.7 * S.side; }, at: (S, p) => ({ yaw: mix(S.a, Math.PI - 0.25 * S.side, smooth(p)), d: mix(1.3, 1.2, p), m: 0, h: 0.12, fov: -8 }) }),
    tail: RIDE({ close: true, T: [3, 4.5], want: () => 1, start: (S) => { S.a = 0.75 * S.side; }, at: (S, p) => ({ yaw: mix(S.a, 0.3 * S.side, smooth(p)), d: 1.2, m: 0, h: 0.14, fov: -6 }) }),
    wheels: RIDE({ close: true, T: [3.5, 5], want: (q) => (q.v < 6 ? 0.2 : 1.1), at: (S, p) => ({ yaw: S.side * mix(1.2, 1.75, p), d: 0.8, m: 0, h: 0.02, along: mix(-0.24, 0.24, smooth(p)), fov: 0 }) }),
    round: RIDE({ close: true, T: [4, 5.5], want: (q) => (q.slip > 14 ? 1.6 : 1), start: (S) => { S.a = 0.7 * S.side; }, at: (S, p) => ({ yaw: mix(S.a, S.a + 1.3 * S.side, p), d: 1.3, m: 0, h: mix(0.42, 0.22, smooth(p)), fov: -4 }) }),
    // the ones standing still: so many seconds up the road from where it is now, by the edge, on whichever side has the room
    road: { T: [5, 9], want: (q) => (q.v < 11 ? 0 : 2), lead: 2.8, out: [5, 9], up: [2.6, 4.6], lens: 5.4, tight: 26 },
    grass: { T: [4, 7], want: (q) => (q.v < 13 ? 0 : 1), lead: 2.1, out: [3, 5], up: [0.7, 1.3], lens: 8.4, tight: 38 },
    hill: { T: [6, 10], want: (q) => (q.v < 11 ? 0 : 1.6), lead: 3.2, out: [13, 22], up: [9, 15], lens: 7.5, tight: 24 },
  };

  class Director {
    constructor(rnd) { this.rnd = rnd || Math.random; this.reset(); }
    reset() { this.S = null; this.id = undefined; this.last = []; this.f = null; this.out = { px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0, fov: 60, cut: true, shot: '' }; this.t = 0; this.bad = 0; }
    get age() { return this.S ? this.S.t : 0; }
    // where a moving shot has the camera, and what it looks at
    pose(S, c, o, p) {
      const K = SHOTS[S.k], g = K.at(S, p), U = S.U, f = this.f;
      if (K.close) {
        const u = S.U0, D = Math.max(g.d * u, 0.55 * u + 0.35), dx = f.x * Math.cos(g.yaw) - f.z * Math.sin(g.yaw), dz = f.z * Math.cos(g.yaw) + f.x * Math.sin(g.yaw), l = (g.along || 0) * u;
        return { px: c.x + f.x * l - dx * D, pz: c.z + f.z * l - dz * D, py: f.y + c.mid + g.h * u, tx: c.x + f.x * l, ty: f.y + c.mid * 0.92, tz: c.z + f.z * l, fov: o.fov + g.fov };
      }
      let x = c.x + (K.pair ? 0 : f.gx), z = c.z + (K.pair ? 0 : f.gz), y = f.y, D = (g.d * U + g.m * S.size) * BACK;
      if (K.pair && S.mate) { const m = S.mate, w = f.pair * smooth((FIGHT * 1.5 - Math.hypot(m.x - c.x, m.z - c.z)) / (FIGHT * 0.5)); x += (m.x - c.x) * 0.42 * w; z += (m.z - c.z) * 0.42 * w; y += (m.y - c.y) * 0.42 * w; D += 0.65 * Math.hypot(m.x - c.x, m.z - c.z) * w; }
      else D += f.gr * Math.min(1, S.U0 / 3);          // (room for the rest of them: over towards them a bit, and further back the more spread out they are. Not for an RC truck: it'd be a speck)
      // (looking on up the road from up high - not so far up it that something small drops out of the bottom of the picture)
      const on = g.ahead ? g.ahead * Math.min(1, S.size * 1.5) : 0.1 * U;
      const a = g.yaw, X = K.slow ? f.sx : f.x, Z = K.slow ? f.sz : f.z, dx = X * Math.cos(a) - Z * Math.sin(a), dz = Z * Math.cos(a) + X * Math.sin(a), h = (g.h * U + (g.up || 0) * Math.max(0.2, S.size)) * BACK;
      return { px: x - dx * D, pz: z - dz * D, py: y + c.mid + h, tx: x + X * on, ty: y + c.mid + 0.05 * U, tz: z + Z * on, fov: o.fov + g.fov };
    }
    // is the camera somewhere it can see it from? (0: yes; more: how badly it's in the way)
    blocked(P, S, o) {
      // (close up, another car where the camera is would be all there is to see)
      if (SHOTS[S.k].close) for (const q of o.cars || []) if (Math.hypot(q.x - P.px, q.z - P.pz) < q.len * 0.5 + 0.7) return 2;
      if (o.solid(P.px, P.pz, SHOTS[S.k].ride ? 0.7 : 0.4) && P.py < o.ground(P.px, P.pz) + 9) return 2;
      for (let k = 1; k < 7; k++) { const t = k / 7, x = mix(P.px, P.tx, t), z = mix(P.pz, P.tz, t); if (o.ground(x, z) + 0.05 > mix(P.py, P.ty, t)) return 1; }
      return o.wall && o.wall(P.px, P.pz, P.tx, P.tz) ? 1 : this.leafy(P, S, o);
    }
    // half of it hidden? 2: it's in among the leaves; 1: most of the car's behind them or a rise in the ground, or what's near - a
    // bank, a trunk, leaves, any of them together - takes up a third of the picture
    leafy(P, S, o) {
      if (!o.leaves) return 0;
      const dx = P.tx - P.px, dy = P.ty - P.py, dz = P.tz - P.pz, l = Math.hypot(dx, dy, dz) || 1, h = Math.hypot(dx, dz) || 1, rx = -dz / h, rz = dx / h, w = 0.38 * S.U0; let n = 0;
      if (o.leaves(P.px, P.py, P.pz, P.px + dx / l * 0.8, P.py + dy / l * 0.8, P.pz + dz / l * 0.8) > 0) return 2;
      for (const k of [-w, 0, w]) if (o.leaves(P.px, P.py, P.pz, P.tx + rx * k, P.ty, P.tz + rz * k) > 0.25 || this.bank(P, o, P.tx + rx * k, P.ty - 0.1 * S.U0, P.tz + rz * k)) n++; if (n > 1) return 1;
      const a = Math.tan((P.fov || 60) / 2 / DEG) * 0.6, D = Math.min(l, 14) / l; n = 0;
      for (let i = -2; i < 3; i++) for (const j of [-1, 0, 1]) { const r = i * 0.8 * a * l, u = j * a * l; if (o.leaves(P.px, P.py, P.pz, P.px + (dx + rx * r) * D, P.py + (dy + u) * D, P.pz + (dz + rz * r) * D) > 0.2 || (j >= 0 && this.bank(P, o, P.px + (dx + rx * r) * 0.6, P.py + (dy + u) * 0.6, P.pz + (dz + rz * r) * 0.6)) || this.post(P, o, (dx + rx * r) / l, (dy + u) / l, (dz + rz * r) / l, Math.min(6, 0.6 * l))) n++; }
      return n > 4 ? 1 : 0;
    }
    // (the ground coming up between the camera and there; a trunk or a post right in front of it)
    bank(P, o, x, y, z) { for (let k = 1; k < 7; k++) { const t = k / 7; if (o.ground(mix(P.px, x, t), mix(P.pz, z, t)) > mix(P.py, y, t)) return true; } return false; }
    post(P, o, x, y, z, far) { if (!o.trunk) return false; for (let d = 0.6; d < far; d += 0.9) { const a = P.px + x * d, b = P.pz + z * d; if (o.trunk(a, b, 0.05) && P.py + y * d < o.ground(a, b) + 4) return true; } return false; }
    // how much of a moving shot would have something in the way, if the car carries on along the course: 0 to 5 looks at it (the first one counts double)
    scout(S, c, o, v) {
      const f = this.f, K = SHOTS[S.k], go = o.path && c.s !== undefined && v > 4, p0 = go && Object.assign({}, o.path(c.s)); let bad = 0;
      for (const p of [0, 0.2, 0.4, 0.65, 0.9]) {
        let C = c; const T = p * S.T;
        if (go && p) { const q = o.path(c.s + v * T), k = Math.max(0, 1 - T / 2), x = q.x + (c.x - p0.x) * k, z = q.z + (c.z - p0.z) * k; C = Object.assign({}, c, { x, z, y: c.y + o.ground(x, z) - o.ground(c.x, c.z) }); this.f = Object.assign({}, f, { x: q.tx, z: q.tz, sx: q.tx, sz: q.tz, y: C.y }); }
        if (this.blocked(this.lift(this.pose(S, C, o, p), o, S), S, o)) bad += p ? 1 : 2; this.f = f;
      }
      return bad;
    }
    // a place to stand by the road up ahead, or null
    stand(S, K, c, o, v) {
      if (!o.path || c.s === undefined) return false;
      for (let n = 0; n < 6; n++) {
        const lead = clamp(v * K.lead * (0.8 + 0.4 * this.rnd()), 16, 95), q = o.path(c.s + lead), sd = (n & 1 ? -1 : 1) * S.side, w = o.W / 2 + mix(K.out[0], K.out[1], this.rnd()), x = q.x - q.tz * sd * w, z = q.z + q.tx * sd * w;
        if (o.solid(x, z, 2.6)) continue;
        const g = o.ground(x, z), y = Math.max(g, K.up[0] > 1 ? o.ground(q.x, q.z) - 0.5 : g) + mix(K.up[0], K.up[1], this.rnd()) * (S.size < 0.5 ? 0.5 : 1); let ok = true;
        // (it has to see the road as it comes up to it, and a bit of the way on past)
        for (const back of [0.75, 0.45, 0.15, -0.2]) { const r = o.path(c.s + lead * (1 - back)); if (this.blocked({ px: x, py: y, pz: z, tx: r.x, ty: o.ground(r.x, r.z) + c.mid + 0.4, tz: r.z }, S, o)) { ok = false; break; } }
        if (ok) { S.px = x; S.py = y; S.pz = z; S.wx = q.tx; S.wz = q.tz; return true; }
      }
      return false;
    }
    // the next shot: whichever suits what's going on, with some luck in it, and not one it's only just used
    next(c, o, q) {
      const L = Object.keys(SHOTS).map((k) => { const i = this.last.lastIndexOf(k), ago = i < 0 ? 9 : this.last.length - i; return [k, SHOTS[k].want(q) * (0.35 + this.rnd()) * (ago < 2 ? 0 : ago < 3 ? 0.25 : ago < 5 ? 0.65 : 1) * (this.was && !!SHOTS[this.was].ride === !!SHOTS[k].ride ? 0.8 : 1.15)]; }).filter((e) => e[1] > 0).sort((a, b) => b[1] - a[1]);
      // (time for a close one? Not of something as big as a house: that fills the picture anyway)
      const close = (this.wide || 0) >= (this.due === undefined ? 1 : this.due) && c.len < 9 && !q.fresh; L.sort((a, b) => (close ? !!SHOTS[b[0]].close - !!SHOTS[a[0]].close : 0)); if (!close) for (let i = L.length; i--;) if (SHOTS[L[i][0]].close) L.splice(i, 1);
      const U0 = Math.max(c.len, 1.5 * c.high, 0.6), U = U0 > 8 ? 8 + (U0 - 8) * 0.55 : U0 + Math.max(0, 4.5 - U0) * 0.45 * clamp((U0 - 0.6) / 1.2, 0, 1), size = clamp(U0 / 4.7, 0.16, 2.2); let S = null;
      let best = null, least = 9; for (const [k] of L.concat([['chase'], ['orbit']])) {
        const K = SHOTS[k]; S = { k, t: 0, T: mix(K.T[0], K.T[1], this.rnd()), side: this.rnd() < 0.5 ? -1 : 1, r: this.rnd(), U, U0, size, mate: K.pair ? q.near : null, n: this.rnd() * 50 }; const keep = () => { const b = this.scout(S, c, o, q.v); if (b < least) { least = b; best = Object.assign({}, S); } return !b; };
        if (!K.ride) { if (this.stand(S, K, c, o, q.v)) break; S = null; continue; }
        if (K.start) K.start(S); this.f.pair = 1;
        if (keep()) break; S.side *= -1; if (K.start) K.start(S); if (keep()) break; S = null;
      }
      if (!S) S = best;            // (nowhere's clear all the way: the clearest there was)
      this.S = S || { k: 'chase', t: 0, T: 4, side: 1, a: 0.2, r: 0, U, U0, size, n: 0 }; this.last.push(this.S.k); if (SHOTS[this.S.k].close) { this.wide = 0; this.due = 2 + (this.rnd() < 0.45 ? 1 : 0); } else this.wide = (this.wide || 0) + 1; if (this.last.length > 8) this.last.shift(); this.was = this.S.k; this.bad = 0;
    }
    // off the ground, and up over any car that's where it wants to be
    lift(P, o, S) {
      let y = o.ground(P.px, P.pz) + 0.32 * clamp(S.size, 0.45, 1);
      for (const q of o.cars || []) { const d = Math.hypot(q.x - P.px, q.z - P.pz), r = q.len * 0.5 + 0.5; if (d < r + 2) y = Math.max(y, q.y + (q.high + 0.7) * smooth((r + 2 - d) / 2)); }
      P.low = y; if (P.py < y) P.py = y; return P;
    }
    update(dt, c, o) {
      const O = this.out, v = Math.hypot(c.vx, c.vz); O.cut = false; this.t += dt;
      // (the way it's going - not the way it's pointing: a slide has to look like one)
      const w = clamp((v - 3) / 5, 0, 1), sp = Math.max(v, 0.1); let hx = mix(c.fx, c.vx / sp, w), hz = mix(c.fz, c.vz / sp, w); const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl;
      const fresh = c.id !== this.id; if (fresh || !this.f) { this.id = c.id; this.f = { x: hx, z: hz, y: c.y, vy: c.vy || 0, pair: 1, sx: hx, sz: hz, gx: 0, gz: 0, gr: 0 }; this.S = null; }
      // (put back on the road after going off: a new shot, not a leap across to it)
      else if (Math.hypot(c.x - this.f.cx, c.z - this.f.cz) > v * dt * 3 + 1.2) { this.S = null; Object.assign(this.f, { x: c.fx, z: c.fz, sx: c.fx, sz: c.fz, y: c.y, vy: 0 }); }
      this.f.cx = c.x; this.f.cz = c.z;
      const f = this.f, kf = 1 - Math.exp(-dt * 3); { const two = this.S && SHOTS[this.S.k].pair, most = clamp((two ? 11 : 18) / (Math.hypot(O.px - c.x, O.pz - c.z) || 1), two ? 0.6 : 0.95, 1.6) * dt, a = clamp(Math.atan2(f.x * hz - f.z * hx, f.x * hx + f.z * hz) * kf, -most, most), x = f.x, s = Math.sin(a), k = Math.cos(a); f.x = x * k - f.z * s; f.z = f.z * k + x * s; }     // (no whipping round when it spins: the further off, the slower)
      // (and slower for the ones a long way up: out there, following it round a corner would be a dash)
      { const k = 1 - Math.exp(-dt * 0.9); f.sx += (f.x - f.sx) * k; f.sz += (f.z - f.sz) * k; const l = Math.hypot(f.sx, f.sz); if (l < 0.05) { f.sx = f.x; f.sz = f.z; } else { f.sx /= l; f.sz /= l; } }
      f.vy += ((c.vy || 0) - f.vy) * (1 - Math.exp(-dt * 9)); f.y += f.vy * dt + (c.y - f.y) * (1 - Math.exp(-dt * 4.5));
      // who's it fighting? gap: + they're ahead
      let near = null, best = FIGHT * clamp(c.len / 3.6, 0.45, 1); for (const q of o.cars || []) { const d = Math.hypot(q.x - c.x, q.z - c.z); if (d < best) { best = d; near = q; } }
      let ahead = 0, behind = 0, gx = 0, gz = 0, gr = 0, gw = 0.6; for (const q of o.cars || []) { const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz); if (d > CROWD) continue; if (dx * f.x + dz * f.z > 0) ahead++; else behind++; const w = smooth((CROWD - d) / CROWD); gx += dx * w; gz += dz * w; gr += d * w; gw += w; }
      { const l = Math.hypot(gx, gz) / gw, m = 0.22 * Math.min(1, 16 / Math.max(l, 1e-6)) / gw * Math.min(1, c.len / 3), k = fresh ? 1 : 1 - Math.exp(-dt * 0.9); f.gx += (gx * m - f.gx) * k; f.gz += (gz * m - f.gz) * k; f.gr += (Math.min(6, 0.22 * gr / gw) - f.gr) * k; }
      const q = { v, ahead, behind, crowd: ahead + behind, slip: c.slip || 0, near, gap: near ? (near.x - c.x) * f.x + (near.z - c.z) * f.z : 0, fresh };
      let S = this.S; if (S) S.t += dt;
      const busy = c.air || c.tip || q.slip > 25;              // (never away from it in the middle of something, for a while)
      if (!S || S.t > S.T + (busy ? 2.5 : 0) || (this.bad > 0.35 && S.t > 0.4)) { this.next(c, o, q); S = this.S; O.cut = true; }
      let K = SHOTS[S.k], P;
      if (!K.ride) {
        // (gone by, and well off up the road: that's that)
        const d = Math.hypot(c.x - S.px, c.z - S.pz), past = (c.x - S.px) * S.wx + (c.z - S.pz) * S.wz > 0; if (S.t > 1.2 && ((past && d > 26 + v * 1.1) || (v < 4 && S.t > 3) || d > 170)) { this.next(c, o, Object.assign(q, { fresh: false })); S = this.S; O.cut = true; K = SHOTS[S.k]; }
      }
      if (K.ride) {
        if (K.pair) { const m = S.mate && (o.cars || []).includes(S.mate) && Math.hypot(S.mate.x - c.x, S.mate.z - c.z) < FIGHT * 1.5; f.pair += ((m ? 1 : 0) - f.pair) * (1 - Math.exp(-dt * 1.2)); if (O.cut) f.pair = 1; }
        P = this.lift(this.pose(S, c, o, clamp(S.t / S.T, 0, 1)), o, S);
        // (over a bump in the ground it rises and sinks, it doesn't jump)
        if (O.cut || S.low === undefined) S.low = P.low; S.low += (P.low - S.low) * (1 - Math.exp(-dt * (P.low > S.low ? 14 : 3))); P.py = Math.max(P.py === P.low ? S.low : P.py, S.low, P.low - 0.08);
      } else {
        const U = S.U, d = Math.hypot(c.x - S.px, c.y - S.py, c.z - S.pz); P = { px: S.px, py: S.py, pz: S.pz, tx: c.x + c.vx * 0.04, ty: c.y + c.mid, tz: c.z + c.vz * 0.04, fov: clamp(2 * Math.atan(U * K.lens * 0.5 / Math.max(d, 1)) * DEG, K.tight * clamp(S.size * 1.6, 0.5, 1), o.fov + 4) };
        // (it shakes as it goes by, close)
        const j = 0.006 * clamp(v / 40, 0, 1) * clamp(1 - (d - 3) / 12, 0, 1) * d; P.ty += j * Math.sin(this.t * 61 + S.n); P.tx += j * Math.sin(this.t * 53);
      }
      // (held, not bolted down)
      const e = 0.003 * Math.hypot(P.tx - P.px, P.tz - P.pz) * clamp(P.fov / 55, 0.25, 1), n = S.n + this.t; P.tx += e * (Math.sin(n * 0.9) + 0.5 * Math.sin(n * 2.3)); P.ty += e * (Math.sin(n * 1.1 + 2) + 0.4 * Math.sin(n * 2.9)); P.tz += e * Math.sin(n * 0.7 + 4);
      const no = this.blocked(P, S, o); this.bad = no ? this.bad + dt * (no > 1 ? 4 : 1) : Math.max(0, this.bad - dt * 2);
      O.px = P.px; O.py = P.py; O.pz = P.pz; O.tx = P.tx; O.ty = P.ty; O.tz = P.tz; O.shot = S.k; O.fov = O.cut ? P.fov : O.fov + (P.fov - O.fov) * (1 - Math.exp(-dt * (K.ride ? 3 : 7))); return O;
    }
  }
  const API = { Director, SHOTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.HCDirector = API;
})(typeof self !== 'undefined' ? self : this);
