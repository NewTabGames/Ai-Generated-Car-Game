/* Hellcat Drive — the computer driver. It drives a real car: the same Vehicle, tyres and ground as yours, worked only through
   the steering, gas, brake and handbrake. Nothing pushes it along and it doesn't speed up or slow down to suit you; the
   levels differ in how much of the grip they dare use, how hard they press the pedals, how quick they are off the line and
   what they get wrong. (One exception: from Easy up its car has more grip and power than the same car in your hands: LEVELS, edge.)
   Driver.race follows a course (its centre line: { n, L, W, x, z, s, tx, tz, R }): it looks ahead for the corners, slows in
   time for them, keeps off the other car and goes round it where there's room. Driver.strip runs a drag strip lane.
   UMD: window.HCCpu in the browser, require() in node (test/cpu-driver-test.js). */
(function (root) {
  'use strict';
  const G = 9.81, clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  // corner: the share of what the car can corner at that it uses; brake: the same, slowing for one; gas: the most it gives it;
  // cap: how fast it dares go over rough ground; line: how far it moves over to the inside of a corner; rt: reaction at the
  // lights, s; red: how often it goes before the green; warm: how well it warmed its tyres for the strip, 0-1.
  // And what it gets wrong - slips: mistakes a minute, of kinds [swerving off the road, braking too late, stopping to reverse,
  // giving up and starting again from the middle of the road] in those proportions; off: how far past the road's edge a
  // swerve takes it, m; wob: how much it wanders about; once: the reverses it's sure to do in a race; sulk: how often a hit
  // makes it give up and reset. foul: how likely it is, each time you're in reach, to have a go at you - getting in your way, or a PIT manoeuvre. edge: that much more grip and power than yours (from Hard up). hold: the most grip its car can have, times yours, and bite: how much of its edge goes into that. less: both of them, the power and the grip, times this. exit: how much of the gas it dares use while still turning. want: how badly it wants to win - what it finds extra, and how much later it brakes, with somebody just ahead to beat (God has its own plans). From Hard up it only reverses or resets when there's no other way to get going again
  const LEVELS = {
    baby: { name: 'Baby', corner: 0.83, brake: 0.55, gas: 0.86, cap: 0.92, line: 0, rt: [0.55, 1.2], red: 0.11, warm: 0, strip: 0.83, slips: 3.7, kinds: [0.46, 0.2, 0.22, 0.12], off: 4, wob: 0.9, once: 0, sulk: 0.28 },
    easy: { name: 'Easy', want: 0.3, edge: 1.02, corner: 0.96, brake: 0.72, gas: 1, cap: 1.04, line: 0.55, rt: [0.21, 0.44], red: 0.02, warm: 0.6, strip: 0.99, slips: 0.9, kinds: [0.5, 0.36, 0.14, 0], off: 1.9, wob: 0.3, once: 0, sulk: 0.05 },
    medium: { name: 'Medium', want: 0.6, foul: 0.4, edge: 1.05, corner: 1.02, brake: 0.79, gas: 1, cap: 1.09, line: 0.85, exit: 1.43, rt: [0.08, 0.2], red: 0.01, warm: 0.95, strip: 1, slips: 0.22, kinds: [0.55, 0.45, 0, 0], off: 0.6, wob: 0.1, once: 1, sulk: 0 },
    hard: { name: 'Hard', path: 0.6, gear: 0.6, tidy: 0.8, want: 0.85, foul: 0.65, drift: 0.6, hold: 1.65, bite: 0.7, corner: 1.06, brake: 0.8, gas: 1, cap: 1.2, line: 0.9, exit: 1.45, edge: 1.1, rt: [0.025, 0.08], red: 0, warm: 1, strip: 1, slips: 0.05, kinds: [0.4, 0.6, 0, 0], off: 0.2, wob: 0, once: 0, sulk: 0 },
    impossible: { name: 'Impossible', path: 1, gear: 0.75, tidy: 0.6, want: 1, foul: 0.8, drift: 0.35, edge: 1.2, hold: 1.9, bite: 0.9, corner: 1.12, brake: 0.8, gas: 1, cap: 1.3, line: 0.9, exit: 1.45, rt: [0.01, 0.03], red: 0, warm: 1, strip: 1, slips: 0, wob: 0, once: 0, sulk: 0 },
    god: { name: 'God', tidy: 0.45, foul: 1, drift: 0.35, edge: 2.2, hold: 2, bite: 0.9, corner: 1.12, brake: 0.8, gas: 1, cap: 1.3, line: 0.9, exit: 1.4, rt: [0.05, 0.12], red: 0, warm: 1, strip: 1, slips: 0, wob: 0, once: 0, sulk: 0 },
  };
  // (what's comfortable over each kind of offroad course for a long-travel truck, m/s; short-travel cars take less of it)
  const BUMPY = 0.25;       // (m of jump in 2 m that's as much as a long-travel truck wants at those speeds)
  const RESET_S = 30, SLIDE = 0.6, LOOSE = 0.7, KICK = 0.5, SEND = 0.6, WANT = 0.5, PRESS = 1.6, GIVE = 0.1, FORM = 0.2, RIM = 4;       // (RIM: how much faster than the road, m/s, it lets its wheels go in the mud: more, and one with a lot of power on two of them only swings from side to side)       // (sideways on purpose: so much more grip, and the back's share of it - it hangs out and stays there. KICK: that share while the handbrake's breaking it loose)
  // (how surely each of them spots a heavy car coming for it)
  const SEES = { baby: 0.1, easy: 0.4, medium: 0.65, hard: 0.85, impossible: 0.95, god: 0.95 };
  const ROUGH = { dunes: 28, forest: 31, desert: 40, mud: 24, mountain: 29 };

  // the place on a course nearest a point, followed along the line from where it was last (it never jumps to another bit
  // of the course that happens to pass close by). st: { i } - i < 0 looks everywhere
  function track(T, st, x, z) {
    const n = T.n, X = T.x, Z = T.z, d2 = (k) => (X[k] - x) * (X[k] - x) + (Z[k] - z) * (Z[k] - z);
    let i = st.i;
    if (!(i >= 0)) { let b = 1e18; for (let k = 0; k < n; k++) { const d = d2(k); if (d < b) { b = d; i = k; } } }
    else {
      let d = d2(i);
      for (let it = 0; it < 20; it++) {
        const a = i + 1 === n ? 0 : i + 1, b = i === 0 ? n - 1 : i - 1, da = d2(a), db = d2(b);
        if (da < d) { i = a; d = da; } else if (db < d) { i = b; d = db; } else break;
      }
    }
    st.i = i;
    let best = 1e18;
    for (const a of [i === 0 ? n - 1 : i - 1, i]) {
      const b = a + 1 === n ? 0 : a + 1, dx = X[b] - X[a], dz = Z[b] - Z[a];
      const t = clamp(((x - X[a]) * dx + (z - Z[a]) * dz) / (dx * dx + dz * dz), 0, 1);
      const px = X[a] + dx * t, pz = Z[a] + dz * t, e = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (e >= best) continue;
      best = e;
      const tx = T.tx[a] * (1 - t) + T.tx[b] * t, tz = T.tz[a] * (1 - t) + T.tz[b] * t, l = Math.hypot(tx, tz) || 1;
      st.px = px; st.pz = pz; st.tx = tx / l; st.tz = tz / l; st.s = T.s[a] + (T.s[a + 1] - T.s[a]) * t;
    }
    st.sd = (x - st.px) * -st.tz + (z - st.pz) * st.tx;      // (+: right of the line)
    return st;
  }
  function pointAt(T, s, o) {
    const f = (((s % T.L) + T.L) % T.L) / T.L * T.n, i = Math.floor(f) % T.n, j = (i + 1) % T.n, u = f - Math.floor(f);
    const tx = T.tx[i] * (1 - u) + T.tx[j] * u, tz = T.tz[i] * (1 - u) + T.tz[j] * u, l = Math.hypot(tx, tz) || 1;
    o.x = T.x[i] + (T.x[j] - T.x[i]) * u; o.z = T.z[i] + (T.z[j] - T.z[i]) * u; o.tx = tx / l; o.tz = tz / l; o.R = T.R[i]; o.i = i;
    return o;
  }

  // the quickest way round a course within its road: the bends opened out as far as the road's edges let them - in from
  // the outside, over to the inside, out wide again (each point moved to where the line through its neighbours bends least,
  // far ones first). Per point: how far off the centre it runs (+ right)
  // and how sharply it bends there, 1/m. share: 0 the centre line .. 1 the whole width
  // Pulled a bit towards the shortest way round too - how much is best depends on the course: a few are tried and the
  // quickest kept
  function racingLine(T, room, share) {
    const key = room.toFixed(2) + '|' + share; if (T.lines && T.lines[key]) return T.lines[key];
    if (room * share < 0.05) return lineOf(T, 0, 0);
    let best = null; for (const e of [0, 0.12, 0.35, 1]) { const l = lineOf(T, room * share, e); l.t = lapOf(T, l.k); if (!best || l.t < best.t) best = l; }
    (T.lines || (T.lines = {}))[key] = best;       // (kept, for the next race on it)
    return best;
  }
  const curveOf = (c, r) => { for (let i = 1; i < c.length; i++) if (r <= c[i][0]) { const [a, b] = [c[i - 1], c[i]]; return a[1] + (b[1] - a[1]) * (r - a[0]) / (b[0] - a[0] || 1); } return c[c.length - 1][1]; };
  // (roughly how long a lap along a line bending like that takes, with 5 m/s^2 of cornering, 4 of brakes, 3 of go)
  function lapOf(T, k) {
    const n = T.n, ds = T.L / n, v = new Float64Array(n); let t = 0;
    for (let i = 0; i < n; i++) v[i] = Math.min(35, Math.sqrt(5 / Math.max(1e-4, Math.abs(k[i]))));
    for (let i = 2 * n - 1; i >= 0; i--) { const a = i % n, b = (i + 1) % n; v[a] = Math.min(v[a], Math.sqrt(v[b] * v[b] + 8 * ds)); }
    for (let i = 0; i < 2 * n; i++) { const a = i % n, b = (i + 1) % n; v[b] = Math.min(v[b], Math.sqrt(v[a] * v[a] + 6 * ds)); }
    for (let i = 0; i < n; i++) t += ds / v[i];
    return t;
  }
  // (how much a line, o[i] to the side of the road's middle, bends at each point)
  function bendOf(T, o) {
    const n = T.n, ds = T.L / n, k = new Float64Array(n), w = Math.max(1, Math.round(5 / ds)), X = (i) => T.x[i] - T.tz[i] * o[i], Z = (i) => T.z[i] + T.tx[i] * o[i];
    for (let i = 0; i < n; i++) {
      const a = (i - w + n) % n, b = (i + w) % n, ax = X(i) - X(a), az = Z(i) - Z(a), bx = X(b) - X(i), bz = Z(b) - Z(i), la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
      k[i] = 2 * (ax * bz - az * bx) / Math.max(1e-6, la * lb * Math.hypot(ax + bx, az + bz));
    }
    return k;
  }
  function lineOf(T, lim, e) {
    const n = T.n, o = new Float64Array(n), ds = T.L / n;
    if (lim > 0.05) for (const m0 of [40, 28, 20, 14, 10, 6]) {
      const m = Math.max(1, Math.round(m0 / ds)), X = (i) => T.x[i] - T.tz[i] * o[i], Z = (i) => T.z[i] + T.tx[i] * o[i];
      for (let it = 0; it < 120; it++) for (let i = 0; i < n; i++) {
        const a = (i - m + n) % n, b = (i + m) % n, c = (i - 2 * m + n) % n, d = (i + 2 * m) % n;
        const mx = (1 - e) * (4 * (X(a) + X(b)) - X(c) - X(d)) / 6 + e * (X(a) + X(b)) / 2, mz = (1 - e) * (4 * (Z(a) + Z(b)) - Z(c) - Z(d)) / 6 + e * (Z(a) + Z(b)) / 2;
        o[i] += (clamp((mx - T.x[i]) * -T.tz[i] + (mz - T.z[i]) * T.tx[i], -lim, lim) - o[i]) * 0.6;
      }
    }
    // (each pass only ties together points a stride apart, which leaves a fine zigzag between them: smoothed out)
    const w = Math.max(1, Math.round(3 / ds)), q = new Float64Array(n);
    if (lim > 0.05) for (let it = 0; it < 2; it++) { for (let i = 0; i < n; i++) { let t = 0; for (let k = -w; k <= w; k++) t += o[(i + k + n) % n]; q[i] = t / (2 * w + 1); } o.set(q); }
    return { o, k: bendOf(T, o) };
  }
  // The quickest way round for one car (Hard and up). The racing line above is the same for everybody; how best to take a corner
  // depends on what's driven: with power to spare it's worth going in deep and getting it straight for the way out, a slow one
  // keeps its speed up. So: how fast this car would go all the way round - what it corners, brakes and pulls at, shared out the way
  // tyres share it - and then the line moved a little here and there, in and out, thousands of times, and every change kept
  // that makes the lap quicker.  q: { lat (one figure a point), brk, p: power over mass, top, af: more grip with speed }
  function madeLine(T, lim, q, key) {
    key = 'made|' + key; if (T.lines && T.lines[key]) return T.lines[key];
    const n = T.n, ds = T.L / n, w = Math.max(1, Math.round(5 / ds)), o = Float64Array.from(racingLine(T, lim, 1).o), k = bendOf(T, o), d = new Float64Array(n), v = new Float64Array(n), nv = new Float64Array(n), W = (i) => (i % n + n) % n;
    const X = (i) => T.x[i] - T.tz[i] * o[i], Z = (i) => T.z[i] + T.tx[i] * o[i];
    const len = (i) => { const j = i + 1 === n ? 0 : i + 1; return Math.hypot(X(j) - X(i), Z(j) - Z(i)); };
    const bend = (i) => { const a = W(i - w), b = W(i + w), xi = X(i), zi = Z(i), xa = X(a), za = Z(a), xb = X(b), zb = Z(b), ax = xi - xa, az = zi - za, bx = xb - xi, bz = zb - zi; return 2 * (ax * bz - az * bx) / Math.max(1e-6, Math.sqrt((ax * ax + az * az) * (bx * bx + bz * bz) * ((ax + bx) ** 2 + (az + bz) ** 2))); };
    const most = (i) => { const c = Math.abs(k[i]) - q.af * q.lat[i]; return c > 1e-5 ? Math.min(q.top, Math.sqrt(q.lat[i] / c)) : q.top; };
    // (from point a to point b, m of them: the corners, then back along the braking, then forward along the going. V: read past the ends of it)
    const run = (V, a, m, ends) => {
      for (let j = 0; j < m; j++) { const i = W(a + j); V[i] = most(i); }
      const left = (i, s) => { const u = Math.min(1, s * Math.abs(k[i]) / (q.lat[i] * (1 + q.af * s))); return Math.sqrt(1 - u * u); };
      let s = ends ? v[W(a + m)] ** 2 : V[W(a + m - 1)] ** 2;
      for (let j = m - 1; j >= 0; j--) { const i = W(a + j); s = Math.min(V[i] * V[i], s + 2 * q.brk * left(i, s) * d[i]); V[i] = Math.sqrt(s); }
      let p = W(a - 1); s = ends ? v[p] ** 2 : V[W(a)] ** 2;
      for (let j = 0; j < m; j++) { const i = W(a + j); s = Math.min(V[i] * V[i], s + 2 * Math.min(q.p / Math.max(6, Math.sqrt(s)), 0.9 * q.brk * left(i, s)) * d[p]); V[i] = Math.sqrt(s); p = i; }
    };
    const all = () => { for (let i = 0; i < n; i++) d[i] = len(i); run(nv, 0, 2 * n, false); v.set(nv); };
    all(); let r = 5; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, so = new Float64Array(n), sk = new Float64Array(n), sd = new Float64Array(n), far = Math.round(170 / ds);
    for (const [wide, by, many] of [[60, 1.2, 0.3], [35, 0.8, 0.45], [22, 0.5, 0.45], [45, 0.4, 0.3]]) {
      for (let it = Math.round(many * T.L); it > 0; it--) {
        const c = Math.floor(rnd() * n), h = Math.min(n >> 2, Math.max(2, Math.round(wide * (0.7 + 0.6 * rnd()) / ds))), a = (rnd() * 2 - 1) * by, m0 = c - h - w - 1, mm = 2 * (h + w + 1) + 1, A = c - h - far, B = Math.min(n - 2, 2 * (h + far));
        for (let j = -h; j <= h; j++) { const i = W(c + j); so[i] = o[i]; o[i] = clamp(o[i] + a * (0.5 + 0.5 * Math.cos(Math.PI * j / h)), -lim, lim); }
        for (let j = 0; j < mm; j++) { const i = W(m0 + j); sk[i] = k[i]; sd[i] = d[i]; k[i] = bend(i); d[i] = len(i); }
        run(nv, A, B, true); let gain = 0; for (let j = 0; j < B; j++) { const i = W(A + j); gain += (j >= far - w - 1 && j <= far + 2 * h + w + 1 ? sd[i] || d[i] : d[i]) / v[i] - d[i] / nv[i]; }
        // (not if it'd have to be going slower before or after than it is: that'd cost more further on)
        if (gain > 1e-5 && nv[W(A)] > v[W(A)] - 0.02 && nv[W(A + B - 1)] > v[W(A + B - 1)] - 0.02) for (let j = 0; j < B; j++) { const i = W(A + j); v[i] = nv[i]; }
        else { for (let j = -h; j <= h; j++) { const i = W(c + j); o[i] = so[i]; } for (let j = 0; j < mm; j++) { const i = W(m0 + j); k[i] = sk[i]; d[i] = sd[i]; } }
      }
      all();
    }
    let t = 0; for (let i = 0; i < n; i++) t += d[i] / v[i]; const L = { o, k: bendOf(T, o), t, v }; (T.lines || (T.lines = {}))[key] = L; return L;
  }

  // what a car can really do on a surface, tried out on a flat pad of it: the hardest it corners (short of leaning right
  // over) and the hardest it stops, m/s^2. Kept, so the same car isn't tried twice
  const tried = new Map(), TIP = 0.72, OVER = 1.05, WIDE = 2.5, BITE = 1.7;
  function measure(Vehicle, v0, surface) {
    const s0 = v0.spec, key = surface + '|' + v0.edge + '|' + v0.edgeG + '|' + v0.low + JSON.stringify(s0), kept = tried.get(key); if (kept) return kept;
    const pad = { C: { WATER_LEVEL: -1e4 }, ground(x, z, o) { o.h = 0; o.nx = 0; o.ny = 1; o.nz = 0; o.surface = surface; return o; }, collidersNear(x, z, r, c, b) { c.length = 0; b.length = 0; } };
    const mk = (spd) => {
      const v = new Vehicle(pad, JSON.parse(JSON.stringify(s0))); v.edge = v0.edge; v.edgeG = v0.edgeG; v.low = v0.low; v.setTires(s0.frontTire, s0.rearTire); v.applySpec(); v.reset(0, 0, 0, 0, -1);
      v.running = true; v.eOmega = s0.idleRpm / 9.549; v.park = false; v.gear = 1; v.tcMode = 1; if (s0.jet) v.jetN = s0.jet.idle; for (const w of v.wheels) w.temp = 45;
      for (let i = 0; i < 20; i++) { v.input.brake = 1; v.step(1 / 60); } v.input.brake = 0;
      // (rolled up to speed, rather than waiting for a slow one to get there)
      v.vz = -spd; for (const w of v.wheels) w.omega = spd / w.radius; return v;
    };
    const over = s0.bike ? s0.bike.maxLean + 0.25 : 0.42, small = s0.wheelRadius < 0.1, spd = small ? 7 : 14; let lat = 0, brk = 0, tip = 1;
    { const v = mk(spd); let a = 0, h0 = null; for (let t = 0; t < 4.5; t += 1 / 60) {
      v.input.steer = Math.min(1, t * 0.2); v.input.throttle = clamp(0.25 + (spd - Math.hypot(v.vx, v.vz)) * 0.35, 0, 1); v.step(1 / 60);
      const roll = Math.abs(Math.asin(clamp(2 * (v.qx * v.qy + v.qz * v.qw), -1, 1))), sp = Math.hypot(v.vx, v.vz); if (roll > over) tip = TIP; if (roll > over || sp < 2) break;      // (it goes over before it slides: well short of that, on a road that isn't flat)
      // (how fast its path bends - not how fast it's turning round: a car that's spinning isn't cornering)
      const hd = Math.atan2(v.vx, v.vz); let dh = h0 === null ? 0 : hd - h0; h0 = hd; if (dh > Math.PI) dh -= 2 * Math.PI; else if (dh < -Math.PI) dh += 2 * Math.PI;
      a += (Math.abs(dh) * 60 * sp - a) * 0.05; const beta = Math.abs(v.forwardSpeed) / sp; if (t > 0.5 && beta > 0.9) lat = Math.max(lat, a);
    } }
    { const v = mk(spd); let t = 0; for (; t < 5 && v.forwardSpeed > spd * 0.3; t += 1 / 60) { v.input.brake = 1; v.input.throttle = 0; v.step(1 / 60); } brk = spd * 0.7 / Math.max(0.1, t); }
    const out = { lat: clamp(lat * tip, 0.8, 25), brk: clamp(brk, 0.8, 25) };
    // (an RC truck: how much less it turns than its steering asks for, the faster it goes - in mud at 25 mph, not half of it. lazy: per (m/s)2)
    if (s0.steerAScale && !s0.uni) { const v = mk(11), st = 0.12; let a = 0, w = 0, n = 0; for (let t = 0; t < 3; t += 1 / 60) { const sp = Math.hypot(v.vx, v.vz); v.input.steer = t < 0.5 ? 0 : st; v.input.throttle = clamp(0.25 + (11 - sp) * 0.35, 0, 1); v.step(1 / 60); if (t > 2) { a += Math.abs(v.wy) * sp; w += sp; n++; } } out.lazy = clamp((st * s0.steerAScale / Math.max(0.05, a / n) - 1) / (w / n) ** 2, 0, 0.03); }
    tried.set(key, out); return out;
  }

  // A race, not a procession: with a whole field of them the one in front has the road to itself, while those behind hold each
  // other up at every corner - and it was half a minute clear by the end, in the same car. Well clear of the rest it takes it a
  // bit easier (but not with you up there: then it's you it's racing), and the ones a long way down push that bit harder.
  // ds: the drivers still racing (no Gods: they've their own plans), front: how far you've come (-Infinity: you're not in it)
  // And one that's still left behind by the others on its own level - a 12 hp ATV, a kart in the woods - has more and more of it till it's
  // back with them (help, 0 to 1: a bit, no more, see juice), and less again once it is: level for level it's a race, whatever they're driving
  function lift(ds, dt) {
    const by = new Map(); for (const d of ds) { const L = by.get(d.lv) || by.set(d.lv, []).get(d.lv); L.push(d); }
    for (const L of by.values()) {
      const pack = L.length > 1 ? L.map((d) => d.dist).sort((a, b) => b - a)[Math.floor(L.length * 0.4)] : -Infinity;
      // (one that's a lot weaker than the rest of them starts out with some)
      if (L.length > 1 && L.some((d) => d.help === undefined)) { const m = L.map((d) => d.weak).sort((a, b) => a - b)[L.length >> 1]; for (const d of L) if (d.help === undefined) d.help = d.v.spec.hover ? 0 : clamp(0.25 * (d.weak - m), 0, d.v.spec.steerAScale ? 1 : 0.8); }
      for (const d of L) { if (d.help === undefined || d.v.spec.hover) continue; const h = clamp(d.help + clamp((pack - d.dist - 25) / 80, -1, 1) * 0.04 * dt, 0, 1); if (Math.abs(h - d.help) > 1e-6) { d.help = h; if (Math.abs(h - d.helpWas) > 0.02 || (!h && d.helpWas)) { d.helpWas = h; d.juice(); } } }
    }
  }
  let liftT = 0;
  function bunch(ds, front, dt) {
    if (dt && ((liftT += dt) >= 0.25 || ds.some((d) => d.help === undefined))) { lift(ds, liftT); liftT = 0; }          // (it changes over tens of seconds: four times a second will do)
    if (ds.length < 2) { for (const d of ds) { d.lope = 1; d.rank = 0; if (d.more) { d.more = 0; d.juice(); } } return; }
    ds.sort((a, b) => b.dist - a.dist); const lead = ds[0].dist, pack = ds[Math.max(1, Math.floor(ds.length * 0.4))].dist;
    ds.forEach((d, i) => { d.rank = 2 * i / (ds.length - 1) - 1; });
    for (const d of ds) {
      d.lope = d.dist > front + 5 ? 1 - 0.13 * clamp((d.dist - pack - 20) / 80, 0, 1) : 1;
      const m = 0.8 * clamp((lead - d.dist - 25) / 120, 0, 1); if (Math.abs(m - d.more) > 0.02 || (!m && d.more)) { d.more = m; d.juice(); }
    }
  }

  class Driver {
    // W: the world ({ ground }), v: its car, o: { level, T: the course, biome, uni: the BMX track, aLat: the car's own limit (m/s^2) }
    constructor(W, v, o) {
      this.W = W; this.v = v; this.o = o; this.lv = LEVELS[o.level] || LEVELS.medium; this.T = o.T || null;
      const s = v.spec;
      // (the grip only as far as it can use it: a tall truck rolls over before it slides, and all the more with extra grip)
      // (stand: the sideways g it goes over at, level. Grip past four fifths of that is only for rolling over with)
      this.stand = s.bike && !s.uni ? Math.max(1.3, 1.6 * Math.tan(s.bike.maxLean)) : s.trackF / 2 / s.cgHeight || 1.3;       // (a motorcycle leans: it's no width that holds it up)
      this.g = {}; this.edge0 = v.edge = this.lv.edge || 1; v.edgeG = 1; this.v = v; const mu0 = this.grip(0);
      this.most = Math.max(1, 0.8 * this.stand / mu0); 
      // (and a better driver gets more out of it than that all the same, a tall or a heavy one too: low - what of it doesn't tip it)
      this.edgeG0 = v.edgeG = Math.min(v.edge, Math.max(this.most, Math.min(this.lv.hold || 1.5, this.most * (1 + (this.lv.bite || 0.5) * (v.edge - 1)))));
      this.low0 = v.low = this.T ? 1 - Math.min(1, this.most / v.edgeG) : 0;
      this.dk = /hellcat|demon|drag pak|challenger/i.test(s.name || '') ? (/hellcat/i.test(s.name) ? 0.6 : 0.15) : /chevelle|hot ?rod|superbird/i.test(s.name || '') ? 1.6 : (s.bike && !s.uni) || /dragster|funny car|couch|razor/i.test(s.name || '') ? 0 : 1;       // (some of them drift better than they race: they keep it straight, most of the time. A bike, a dragster or the couch only ends up backwards, and the Razors Edge, short and light, slides off the far side)
      this.more = 0; this.moreG = 1; this.g = {}; this.help = undefined; this.helpWas = 0;
      // (weak: how short of power it is for its weight, against a car that isn't)
      { let top = 0; for (const [n, t] of s.torqueCurve || []) top = Math.max(top, n * t / 5252); this.weak = s.jet || !top ? 0 : clamp(0.3 * s.mass / (top * (s.torqueScale || 1)) - 1, 0, 5); if (s.steerAScale && !s.uni) this.weak = Math.max(this.weak, 8);          // (an RC truck's strong for its weight, and still flat out at 45: against real cars it needs more help than an ATV does, and it's last for all that)
        // (short: how much taller its gears would have to be for 85 mph)
        const g = s.cvt ? s.cvt.hi : s.autoRatios ? s.autoRatios[s.autoRatios.length - 1] : 0, f = g * (s.autoFinal || 0) * (v.finalK || 1), vt = f > 0 ? (s.limiterRpm || 0) / 9.549 / f * (s.wheelRadiusR || s.wheelRadius) : 0; this.short0 = vt > 0 && !s.tracks ? clamp(38 / vt, 1, 2.2) - 1 : 0; }
      this.acc = 6; this.spd0 = 0; this.lite = 1; this.bk = 1; this.hands = !!o.put;       // (driving somebody else's car - yours, when you'd rather watch: it only works the controls, and whoever's car it is runs it and puts it back on the road)
      this.hw = s.bodyHalfW || s.trackF / 2 + 0.15; this.hl = (s.bodyRear - s.bodyFront) / 2 || s.wheelbase * 0.75;
      this.can = {}; this.nose = (s.cgHeight / s.wheelbase > 0.28 && !s.bike) || (!!s.steerAScale && !s.uni);
      // (a sandcrawler fills the road and more: there's no going round anybody in it, nor getting out of their way. It keeps to the
      // middle and lets them find their own way past - low ones drive under it, between its tracks. top: how tall it is, against that)
      this.fills = !!this.T && !o.uni && this.hw > this.T.W / 2 - 0.6; this.long = this.hl > 7; this.top = s.cgHeight + s.bodyTop;
      this.canFly = !!this.T && !!s.flies && this.lv.foul === 1;       // (see flight)
      // (over whoops: as fast as its springs can follow them - a trophy truck skims them, a scooter gets thrown off)
      this.bumpV = (8 + 45 * ((s.travelUp || 0) + (s.travelDown || 0))) * Math.min(1, 0.55 + 0.25 * s.wheelbase) * (0.7 + 0.3 * this.lv.cap);
      this.travel = (s.travelUp || 0) + (s.travelDown || 0);
      // (jumps: four driven wheels, long springs or a bike can take them flat out; a heavy car that's pushed along from behind some of that, a light one lands sideways)
      this.leap = s.awd || s.bike ? 1 : Math.max(clamp((this.travel - 0.3) / 0.2, 0, 1), s.mass < 3600 && this.travel > 0.05 ? 0.4 * clamp((s.mass - 1650) / 150, 0, 1) : 0);
      // (pushed along from behind only: from Hard up it gets more of its power down than that would, or anything with four driven wheels leaves it standing)
      this.rwd = this.T && this.lv.drift && !s.awd && !s.bike && !s.tracks && v.wheels.length === 4 ? 1.25 : 1;
      this.rnd = o.rnd || Math.random;
      this.nerve = this.lv.foul === 1 ? 1 : this.lv.want || 0;        // (over jumps: God's as brave as they come)
      this.trust = this.tmax = this.can0 = s.cpuTrust || (s.bike && !s.uni ? 0.88 : 0.97); this.resets = 0; this.reverses = 0; this.hits = 0; this.hitV = 0; this.g = {}; this.p = {}; this.surf = 0;
      if (this.T) this.line = racingLine(this.T, Math.max(0, this.T.W / 2 - this.hw - 0.4), this.lv.line);
      this.line0 = this.line; this.ways = []; if (this.T && this.T.kind === 'offroad') this.findWays();
      if (this.T) this.survey();
      if (this.sf) for (const k of new Set(this.sf)) this.limits(k);         // (tried out now, not in the middle of a race)
      if (this.ways.length) { this.limits(2); this.limits(3); }
      this.paved = !!this.T && this.T.biome === 'road';
      if (this.lv.path && this.paved && !this.fills && this.o.Vehicle) this.ownLine();       // (only on asphalt: on dirt they slide wide of a line that fine, and it's no quicker)
      this.clear();
    }
    // the line for what it's driving (madeLine). path: how much of it it finds, 0 to 1
    ownLine() {
      const T = this.T, v = this.v, s = v.spec, lim = Math.max(0, T.W / 2 - this.hw - 0.8); if (lim < 0.4) return;
      let hp = 0; if (s.torqueCurve) for (const [r] of s.torqueCurve) if (r <= (s.limiterRpm || 7000)) hp = Math.max(hp, curveOf(s.torqueCurve, r) * r); const p = clamp(s.jet ? 25 * s.jet.thrust * (s.torqueScale || 1) * v.edge / s.mass : hp * 1.3558 * 0.10472 * 0.8 * (s.torqueScale || 1) * v.edge / s.mass || 150, 20, 700);
      const L = {}, near = (x, by) => Math.max(by, Math.round(x / by) * by); let brk = 0; for (const f of this.sf) { if (!L[f]) { const m = this.limits(f); L[f] = near(m.lat, 0.5); } } brk = near(this.limits(this.sf[0]).brk, 1);
      const af = !this.o.Vehicle ? 0 : 0.8 * 0.5 * (s.rho || 1.2) * ((s.ClA || 0) + (s.wings || []).reduce((t, w) => t + w.ClA, 0)) / (s.mass * G), P = near(p, 20), room = near(lim, 0.1), a = Math.max(0, Math.round(af * 1e5) / 1e5);
      const M = madeLine(T, Math.min(room, lim + 0.05), { lat: Float64Array.from(this.sf, (f) => L[f]), brk, p: P, top: clamp(Math.cbrt(2 * p * s.mass / 1.2 / Math.max(0.3, s.CdA || 0.8)), 20, 100), af: a }, [room, brk, P, a, JSON.stringify(L)].join('|')), h = this.lv.path, o0 = this.line.o;
      const o = M.o.map((x, i) => o0[i] + (x - o0[i]) * h); this.line = this.line0 = h === 1 ? M : { o, k: bendOf(T, o) }; this.survey();
    }
    survey() {
      // (the ground all the way round: what it is at each point of its line, and how rough - whoops and lips, where the tyres
      // are off the ground part of the time, hold it less)
      {
        const W = this.W, T = this.T, n = T.n, o = this.line.o, g = {}, hc = this.hh = new Float32Array(n); this.sf = new Uint8Array(n); this.ease = new Float32Array(n).fill(1); this.whoop = new Uint8Array(n);
        for (const f of T.feats || []) if (f.kind === 'whoops') for (let d = -8; d < (f.len || 70); d += T.L / n) this.whoop[Math.round((f.s + d + T.L) / T.L * n) % n] = 1;
        for (let i = 0; i < n; i++) this.sf[i] = W.ground(T.x[i] - T.tz[i] * o[i], T.z[i] + T.tx[i] * o[i], g).surface, hc[i] = g.h;
        // (one that hovers never touches it: mud and all, it's a road to that)
        if (this.v.spec.hover) this.sf.fill(0);
        // (how broken up it is round each point: how much the height jumps about over a car's length, less the hills themselves)
        this.bumps = new Float32Array(n); { const w = Math.max(1, Math.round(2 / (T.L / n))), m = Math.max(1, Math.round(5 / (T.L / n))), d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = Math.abs(hc[(i + n - w) % n] - 2 * hc[i] + hc[(i + w) % n]) / (w * w * (T.L / n) * (T.L / n)) * 4; for (let i = 0; i < n; i++) { let t = 0; for (let k = -m; k <= m; k++) t += d[(i + k + n) % n]; this.bumps[i] = t / (2 * m + 1); } }
        if (T.feats && !this.o.uni) for (let i = 0; i < n; i++) { const b = Math.abs(hc[(i + n - 2) % n] - 2 * hc[i] + hc[(i + 2) % n]); if (b > 0.18) for (let k = -4; k <= 10; k++) { const j = (i + k + n) % n; this.ease[j] = Math.min(this.ease[j], b > 0.4 ? 0.65 : 0.78); } }
      }
    }
    // is there room for it, off to the side of the road by off (+ right), at point i of the course: firm ground under both
    // its sides, not too steep across, and nothing in the way
    firm(i, off) {
      const T = this.T, W = this.W, g = this.g1 || (this.g1 = {}), h = [], C = this.c1 || (this.c1 = []), B = this.b1 || (this.b1 = []), at = (q) => [T.x[i] - T.tz[i] * q, T.z[i] + T.tx[i] * q];
      for (const q of [off - this.hw - 0.1, off + this.hw + 0.1]) { const [x, z] = at(q); if (W.ground(x, z, g).surface === 4) return false; h.push(g.h); }
      if (Math.abs(h[0] - h[1]) > 0.3 * (2 * this.hw + 0.2)) return false;
      const [x, z] = at(off); W.collidersNear(x, z, this.hw + 2, C, B); return !B.length && !C.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + this.hw + 0.35);
    }
    // (and can it get there from where it is: nothing standing in between - a wall of tyres round the outside of a bend, say)
    open(me, off) {
      const T = this.T, C = this.c1 || (this.c1 = []), B = this.b1 || (this.b1 = []), v = this.v, q = pointAt(T, me.s + 7, this.p7 || (this.p7 = {})), x1 = q.x - q.tz * off, z1 = q.z + q.tx * off, l = Math.hypot(x1 - v.px, z1 - v.pz), n = Math.max(1, Math.ceil(l / 1.5));
      for (let k = 1; k <= n; k++) { const x = v.px + (x1 - v.px) * k / n, z = v.pz + (z1 - v.pz) * k / n; this.W.collidersNear(x, z, this.hw + 1, C, B); if (C.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + this.hw)) return false; }
      return true;
    }
    // The ways round the mud: for each hole across the road, how far off to each side there's firm ground all the way past.
    // It goes straight through like anybody would; a hole it's failed at, it goes round from then on (fail). (The bog's
    // mud everywhere: no way round that, only out to the side when it's stuck)
    findWays() {
      const T = this.T, n = T.n, ds = T.L / n, M = new Uint8Array(n), g = {}; let all = 0; this.ways = []; if (this.v.spec.hover) return;
      for (let i = 0; i < n; i++) all += M[i] = this.W.ground(T.x[i], T.z[i], g).surface === 4 ? 1 : 0;
      if (!all || all > n * 0.4) return;
      const pad = Math.round(5 / ds);
      for (let i = 0; i < n; i++) {
        if (!M[i] || M[(i + n - 1) % n]) continue;
        let len = 1; while (M[(i + len) % n] && len < n) len++;
        const fits = []; for (const sd of [-1, 1]) for (let e = 0.5; e < 4; e += 0.4) {
          const off = sd * (T.W / 2 + this.hw + e); let ok = true;
          for (let j = -pad; ok && j < len + pad; j++) if (!this.firm((i + j + n) % n, off)) ok = false;
          if (ok) { fits.push(off); break; }
        }
        if (fits.length) this.ways.push({ i, len, fits, off: 0 });
      }
    }
    // stuck in the mud: round this hole from now on, on the side it's nearest to
    fail() {
      const T = this.T, n = T.n, ds = T.L / n, me = this.me; let hit = null;
      for (const h of this.ways) { const a = ((me.i - h.i) % n + n) % n; if (a < h.len + 6 / ds || n - a < 45 / ds) hit = h; }
      if (!hit || hit.off) return;
      hit.off = hit.fits.reduce((a, b) => (Math.abs(b - me.sd) < Math.abs(a - me.sd) ? b : a));
      const o = Float64Array.from(this.line0.o), pad = Math.round(5 / ds), ramp = Math.round(80 / ds);
      for (const h of this.ways) if (h.off) for (let j = -pad - ramp; j < h.len + pad + ramp; j++) { const q = (h.i + j + 2 * n) % n, u = j < -pad ? (j + pad + ramp) / ramp : j >= h.len + pad ? 1 - (j - h.len - pad) / ramp : 1, w = u * u * (3 - 2 * u); o[q] = o[q] * (1 - w) + h.off * w; }
      this.line = { o, k: bendOf(T, o) }; this.survey();
    }
    // what it can do on a surface: tried out for real (the ones that lean and steer by themselves: their own limit)
    limits(surface) {
      let c = this.can[surface]; if (c) return c;
      const s = this.v.spec;
      if (this.o.Vehicle && !(s.steerAScale && s.uni)) c = Object.assign({}, measure(this.o.Vehicle, this.v, surface));
      else { const m = this.grip(surface) * G; c = { lat: m * 0.85, brk: m * 0.8 }; }
      if (s.steerAScale) c.lat = s.uni ? s.steerAScale * 0.75 : Math.min(c.lat, s.steerAScale * 0.75);
      return (this.can[surface] = c);
    }
    // (what its car has over yours just now. Sideways it has a bit more again, or every drift would cost it the place)
    juice() {
      const v = this.v, s0 = v.spec, d = this.dr && this.dr.on ? 1 : 0, q = this.soft || 0, Q = this.straight ? 1 : 1.3;
      // (soft: God holding back - its car no better than a good driver's)
      v.edge = (this.edge0 + (Math.min(Q, this.edge0) - this.edge0) * q) * (1 + 0.3 * (this.more + WANT * this.att) + (0.25 + 0.15 * this.weak) * (this.help || 0) + FORM * (this.form || 0)) * (1 + 0.6 * d); this.moreG = (1 + (Math.min(1, Q / this.edgeG0) - 1) * q) * (1 + 0.3 * (this.more + WANT * this.att) + (0.12 + (s0.steerAScale && !s0.uni ? 0.35 : 0)) * (this.help || 0) + FORM * (this.form || 0)); v.edgeG = this.edgeG0 * this.moreG * (1 + SLIDE * d); v.edgeR = this.dr ? (d ? LOOSE : KICK) : this.rwd; v.tall = 1 + this.short0 * (s0.steerAScale && !s0.uni ? 1 : 0.7) * (this.help || 0);
      v.low = this.T && !this.straight ? 1 - Math.min(1, this.most * (d ? 0.8 : 1) / v.edgeG) : 0;             // (corners are where it's won: the extra grip mustn't tip it over)
    }
    // God won't be beaten: gap - how far ahead of it you are, m (- behind). The longer you're ahead, the more its car has; once
    // it's past you and clear, that goes again
    chase(dt, gap, lead, rate) {
      const v = this.v, k = rate || 1; this.straight = k > 5; if (this.more > 0.3) this.trust = Math.max(this.trust, Math.min(0.9, (this.v.spec.cpuTrust || 1) + 0.04)); if (gap > -lead) this.more = Math.min(k > 5 ? 12 : 6, this.more + dt * k * (0.08 + 0.25 * clamp((gap + lead) / 40, 0, 1))); else this.more = Math.max(0, this.more - dt * k * 0.35);
      this.juice();
      // (a straight line, its engine and gears already giving all they've got: a shove in the back)
      if (this.straight && this.more > 1 && v.wheels[2].contact) { const f = Math.min(9, (this.more - 1) * 2) * v.spec.mass * dt, fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)); v.pushAt(fx * f, fz * f, v.px, v.pz); }
    }
    // God on a course: goal { gap: how far ahead of it whoever's leading is (m), v: how fast they're going, left: how far
    // they've still to go; gaps, vs: the same for every one of them, furthest on first }. It always wins, but you wouldn't know it:
    // most of the race it sits third or fourth, right behind whoever that puts it behind, in a car no better than the others'
    // - and it spins, gets stuck and waits for its reset like the others. Then it's second, and it takes the lead near the end.
    // (an elimination race, ko: how many go out each lap - it keeps clear of the last places, and once there are hardly any left it leads)
    // err: how much further back it is than it means to be. Too far back, its car gets better (chase); and only in the run to
    // the line, or with so much to make up that it'd never get there - it may be sitting in a golf cart - it's helped along
    // (fly, 0 to 1: miracle)
    // (helped along or not, the others are as solid to it as they are to anybody: it goes round them. gapFor: the way through
    // whoever's in front of it - where across the road, as near as it can to where it is, that's clear of everybody it'll come up
    // to in the next couple of seconds - and how fast it may go till it's lined up with it. The grass will do)
    gapFor(cars, me, spd, lt) {
      const T = this.T, v = this.v, B = [], ed = T.W / 2 + 2.5 + (this.fills ? 2 * this.hw : 0); let cap = 1e9;
      for (const q of cars) {
        const r = this.rivs.get(q); if (!r || r.i < 0) continue;
        let gap = r.s - me.s; if (gap > T.L / 2) gap -= T.L; else if (gap < -T.L / 2) gap += T.L;
        const len = this.hl + q.hl + 0.6, vr = q.vx * r.tx + q.vz * r.tz, near = gap - len, dv = Math.max(spd, 20) - vr;
        if (gap < -len || near > 90 || (near > 4 && near > dv * 2.6)) continue;
        const need = this.hw + q.hw + 0.55, tt = near > 0 ? near / Math.max(1, dv) : 0, sd = r.sd + clamp(q.vz * r.tx - q.vx * r.tz, -4, 4) * Math.min(tt, 0.6);
        B.push({ a: Math.min(sd, r.sd) - need, b: Math.max(sd, r.sd) + need, near });
        // (still behind it, not beside it: no faster than leaves it room)
        if (near > -0.6 && Math.abs(me.sd - r.sd) < need - 0.25) cap = Math.min(cap, Math.max(0, vr) + Math.max(0, near - 0.5) * 2.2);
      }
      if (!B.length) { this.gapAt = undefined; return { lt, cap }; }
      B.sort((p, q) => p.near - q.near);
      // (clear of all of them if there's such a place; if not, of as many of the nearest as can be)
      for (let n = B.length; n > 0; n--) {
        let best = null, bc = 1e9; const N = B.slice(0, n);
        for (const c of [lt, me.sd, this.gapAt, ...N.flatMap((q) => [q.a - 0.05, q.b + 0.05])]) {
          if (c === undefined || Math.abs(c) > ed || N.some((q) => c > q.a && c < q.b)) continue;
          // (not across the front or through the side of somebody already alongside)
          if (N.some((q) => q.near < 0.3 && (me.sd - (q.a + q.b) / 2) * (c - (q.a + q.b) / 2) < 0)) continue;
          const k = Math.abs(c - me.sd) + 0.25 * Math.abs(c - lt) + 1.5 * Math.max(0, Math.abs(c) - T.W / 2 + this.hw) - (this.gapAt !== undefined && Math.abs(c - this.gapAt) < 1 ? 1.2 : 0); if (k < bc) { bc = k; best = c; }
        }
        if (best !== null) { this.gapAt = best; return { lt: best, cap }; }
      }
      return { lt: me.sd, cap };
    }
    hunt(dt, goal) {
      const P = this.plan || (this.plan = { H: 14 + 14 * this.rnd(), side: this.rnd() < 0.5 ? -1 : 1, vs: 0, a: 3 + (this.rnd() < 0.5 ? 1 : 0), at: 0.35 + 0.3 * this.rnd() });
      this.goal = goal; if (!goal) { this.fly = 0; this.soft = 0; this.easy = false; return; }
      const all = this.o.total || goal.left, left = goal.left, s1 = clamp(0.3 * all, 300, 1100), s2 = 0.42 * s1, lead = goal.gap, L = goal.gaps || [lead], n = L.length;
      P.go = lead > 60 && left < (P.go ? 2.4 : 2) * lead; const ko = goal.ko || 0, wait = left > s2 && !P.go && !(ko && n - ko < 2), last = left < s2;
      // (the place it's after: 3rd or 4th - one of them, then the other - then 2nd. Only so far behind the leader, though)
      const pl = left < 1.35 * s1 ? 2 : (all - left) / Math.max(1, all - 1.35 * s1) < P.at ? P.a : 7 - P.a, k = Math.min(pl, n + 1, ko ? Math.max(2, n - ko) : 99) - 2, far = Math.min(clamp(0.05 * all, 45, 110), 0.16 * left);
      let err, vr = goal.v; if (wait) { err = L[k] - (n < 2 ? P.H * Math.min(1, left / s1) : this.hl + 7); if (goal.vs) vr = goal.vs[k]; if (lead - far > err) { err = lead - far; vr = goal.v; } } else err = lead + (last ? 20 : 14);
      // (about to be one of those who go: cut - m to the line it'd go at. Then it's done sitting back till somebody else is - and well
      // clear of it, room, the more so the further there is to go: in a slow car it was caught again from way back while it coasted)
      const low = ko && n >= ko ? L[n - ko] : -1e9, room = goal.cut < 700 ? clamp(0.35 * goal.cut, 18, 160) : 18,
        // (and how far up they'll be by the time it's at the line, coming as fast as they can: a long way clear, it coasted up to it at 20 mph and was passed at 90)
        sp0 = Math.hypot(this.v.vx, this.v.vz), soon = ko && n >= ko && goal.cut > 0 && goal.cut < 700 ? low + Math.max(0, Math.max(goal.vs ? goal.vs[n - ko] : goal.v, 28) - sp0) * Math.min(10, goal.cut / Math.max(6, sp0)) : -1e9, hot = low > -room || soon > -25, save = wait && goal.cut > 0 && hot && (goal.cut < 700 || low > 25), next = this.canFly && wait && !save && ko && n > ko ? L[n - ko - 1] : -1e9, risk = ko && goal.cut > 0 && hot; if (save) { err = Math.max(low + room + 4, soon + 35); if (goal.vs) vr = goal.vs[n - ko]; goal.v = vr; }
      // (and with only a couple left it's up with the leader, not sitting back - but the line's the line: so much in hand on the last of them
      // as it comes up to it, or the one mistake it makes there is the end of it)
      const firm = !wait && ko && n >= ko && goal.cut > 0 && goal.cut < 500 ? low + 14 + 0.07 * goal.cut : -1e9; if (firm > err) err = firm;
      // (a Sandcrawler does 30 km/h: safe this time, with one of them even slower than it, and the rest gone - a lap up by the next
      // time somebody goes, and nothing to be done about it then. So it's up and after them as soon as they're well away)
      P.up = next > (P.up ? 45 : 220); if (P.up) { err = next + this.hl + 10; if (goal.vs) vr = goal.v = goal.vs[n - ko - 1]; }
      if (P.k !== k) { P.k = k; } P.vs += (vr - P.vs) * Math.min(1, dt / 1.2); goal.err = err; goal.wait = wait && !save && !P.up; goal.last = last; goal.to = risk ? Math.min(left, goal.cut) : left;
      // (and nobody beats it to the line: that close to home, whoever would be there first finds their car's got no more in it
      // than gets them there just after)
      // (but it goes on at the pace they had till then: it isn't to slow down along with them)
      if (left < 300 && goal.ds) {
        P.top = Math.max(P.top || 0, goal.v, 25); P.vs = goal.v = P.top;
        const sp = Math.max(15, Math.hypot(this.v.vx, this.v.vz)), end = goal.ds.reduce((m, d) => Math.max(m, d.dist), -1e9) + left, eta = (end - this.dist) / sp + 0.35;
        for (const d of goal.ds) if (!d.done) d.cede = Math.max(6, Math.min((end - d.dist) / eta, d.dist > this.dist - 8 ? 0.85 * sp : 1e3));
      }
      // (that close to the line it'd go out at, the one it has to beat finds no more either)
      if (risk && goal.cut < 260 && goal.ds) { const sp = Math.max(12, Math.hypot(this.v.vx, this.v.vz)); goal.ds.filter((d) => !d.done).sort((a, b) => a.dist - b.dist).slice(0, ko).forEach((d) => { if (d.dist > this.dist - 14) d.cede = Math.max(6, 0.82 * sp); }); }
      this.soft += clamp((goal.wait ? 1 : 0) - this.soft, -dt, dt); this.easy = goal.wait && err < 0;
      this.chase(dt, err, last ? 8 : 0, last ? 3 : goal.wait ? 0.7 : 1.5); if (goal.wait) this.more = Math.min(this.more, lead > 3 * far ? 4 : 1.5);
      const t = save || P.up || firm > 0 ? clamp(err / 30, 0.2, 1) : wait ? 0 : last ? (err > (left < 120 ? -7 : 0) ? clamp((err + 7) / 25, 0.15, 1) : 0) : clamp((err - 14) / 25, 0, 1); this.fly = goal.wait ? 0 : this.fly + clamp(t - this.fly, -dt * 0.5, dt * 0.7);
      // (and no quicker than it takes: further up than it means to be, it eases off till they've come by)
      this.cap = (vt) => Math.min(vt, Math.max(last ? (err > -4 ? 1 : 0.85) * vt : Math.max(5, (0.35 + 0.25 * clamp((-err - 20) / 60, 0, 1)) * vt), P.vs + 0.3 * err + (last ? 5 : 2)));
    }
    // and on the strip: a length behind till past half way, then by, whatever the other one's running. at: how far down it whoever's
    // ahead is, 0 to 1. Held to where it means to be by a push in the back, as much as the gap and how fast it's opening ask for
    huntStrip(dt, gap, at) {
      const v = this.v, k = clamp((at - 0.35) / 0.4, 0, 1), want = 4 - 10 * k * k * (3 - 2 * k), err = gap - want, open = this.gap0 === undefined || !(dt > 0) ? 0 : (gap - this.gap0) / dt; this.gap0 = gap;
      this.straight = true; this.more = 0; this.soft = 1 - k; this.lift = err < -1.5 ? 0.7 : 1; this.juice();
      const a = Math.min(150, 14 * (3 * err + open)); if (a > 0 && err > -3 && v.wheels.some((w) => w.contact)) { const f = a * v.spec.mass * dt, fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), hit = v.events.impact; v.pushAt(fx * f, fz * f, v.px, v.pz); v.events.impact = hit; }          // (a push, not a crash)
    }
    // carried round the course at the speed it needs, pointing where it's going, wheels on the ground
    miracle(dt, me, spd) {
      const v = this.v, T = this.T, n = T.n, K = this.line.k, hc = this.hh, f = this.fly, go = this.goal, ds = T.L / n, on = v.wheels.filter((w) => w.contact).length;
      const ux = 2 * (v.qx * v.qy - v.qz * v.qw), uz = 2 * (v.qy * v.qz + v.qx * v.qw);
      v.wx += -uz * 30 * f * dt - v.wx * Math.min(1, 6 * f * dt); v.wz += ux * 30 * f * dt - v.wz * Math.min(1, 6 * f * dt);
      if (on < 2) { v.vy -= (10 + 20 * f) * dt; if (!go.last) return; }             // (it doesn't fly: down again, quick)
      const need = Math.max(18, go.v) + clamp((go.err + 12) / Math.max(2, go.wait ? 5 : 0.5 * go.to / Math.max(8, go.v)), 3, go.wait ? 12 : 30), lat = 14 + (go.wait ? 20 : 45) * f, w4 = Math.max(1, Math.round(8 / ds)); let vg = Math.min(105, need, this.gapCap);
      for (let a = 0; a < 12 + spd * 2.2; a += Math.max(ds, 3)) {
        const i = Math.floor((((me.s + a) % T.L) + T.L) % T.L / ds) % n, kv = (hc[(i + n - w4) % n] - 2 * hc[i] + hc[(i + w4) % n]) / Math.pow(w4 * ds, 2);
        let vc = Math.sqrt(lat / Math.max(1e-4, Math.abs(K[i]))); if (kv < -1e-4) vc = Math.min(vc, Math.sqrt(G / -kv)); vg = Math.min(vg, Math.sqrt(vc * vc + 2 * 25 * a));
      }
      const p = pointAt(T, me.s + (this.long ? 10 + spd * 0.7 : Math.max(5, spd * 0.35)), this.p), dx = p.x - p.tz * this.lane - v.px, dz = p.z + p.tx * this.lane - v.pz, l = Math.hypot(dx, dz) || 1, ax = dx / l * vg - v.vx, az = dz / l * vg - v.vz, al = Math.hypot(ax, az), q = Math.min(al, (8 + 100 * f * f) * dt) / (al || 1);
      v.vx += ax * q; v.vz += az * q;
      const fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), he = Math.atan2(fz * dx - fx * dz, fx * dx + fz * dz); v.wy += ((this.long ? clamp(he * 1.6, -0.75, 0.75) : he * 5) - v.wy) * Math.min(1, dt * (this.long ? 5 : 9) * f);          // (something long comes round like something long: slowly, and no further than it has to)
      const vf = v.vx * fx + v.vz * fz; for (const w of v.wheels) w.omega += (vf / w.radius - w.omega) * Math.min(1, f * 0.8);
    }
    // God in a Sandcrawler: it's wider than the road, so with somebody in front of it there's no way past, and it sat behind them all
    // the way to the line. So when it's time to win it takes off: up till its tracks clear the roof of the tallest one near it, over the
    // lot of them - leaning the way it's pulling, like a helicopter - and down again beside the road past the line, or back
    // on it, as soon as there's nobody underneath. up: how high its tracks are off the ground, m
    // (thru: nothing standing by the road is in its way)
    get thru() { return this.aloft || (this.fly > 0.5 && !this.done); }
    flight(dt, me, spd) {
      const v = this.v, T = this.T, s = v.spec, go = this.goal, P = this.plan, on = v.wheels.filter((w) => w.contact).length, gh = (x, z) => this.W.ground(x, z, this.g3 || (this.g3 = {})).h;
      if (!this.aloft) { this.aloft = true; this.alt = 0; this.pull = { x: 0, z: 0 }; this.rev = null; this.dropFoul(); }
      const run = !this.done && go && !go.wait && this.fly > 0, g0 = gh(v.px, v.pz); this.up = Math.max(0, v.py - s.cgHeight - g0);
      // (who's near it, how tall, and is anybody right under it)
      let tall = 3, under = false; for (const q of this.cars || []) {
        const dx = q.x - v.px, dz = q.z - v.pz, d = Math.hypot(dx, dz); if (d < 160) tall = Math.max(tall, q.tall || 3.5);
        if (d < this.hl + q.hl + 12 + (this.up > 1 ? spd * 0.4 : 0)) under = true;
      }
      let left = 1e9; if (this.done) { if (!this.parked) this.park(me); left = this.parked.at - this.dist; if (left < 14 && under) this.parked.at += 14 * dt; }          // (somebody's there already: on a bit)
      const land = !run && !under && (!this.done || left < 14), H = land ? 0 : tall + 3;
      // how fast, and where to
      let vg = 25; if (run) vg = Math.min(105, Math.max(18, go.v) + clamp((go.err + 12) / Math.max(2, 0.5 * go.to / Math.max(8, go.v)), 3, 30)); else if (this.done) vg = Math.min(45, Math.sqrt(2 * 5 * Math.max(0, left))); else if (go) vg = clamp(go.v, 12, 45);
      const n = T.n, ds = T.L / n, K = this.line.k; for (let a = 0; a < 12 + spd * 2.2; a += Math.max(ds, 3)) vg = Math.min(vg, Math.sqrt(38 / Math.max(1e-4, Math.abs(K[Math.floor((((me.s + a) % T.L) + T.L) % T.L / ds) % n])) + 2 * 18 * a));
      const off = this.done ? this.parked.off : 0; this.lane += clamp(off - this.lane, -9 * dt, 9 * dt);
      const p = pointAt(T, me.s + 10 + spd * 0.7, this.p), dx = p.x - p.tz * this.lane - v.px, dz = p.z + p.tx * this.lane - v.pz, l = Math.hypot(dx, dz) || 1, ax = (dx / l * vg - v.vx) * 3, az = (dz / l * vg - v.vz) * 3, m = Math.min(1, 45 / (Math.hypot(ax, az) || 1));
      v.vx += ax * m * dt; v.vz += az * m * dt;
      // up, along and down: over the highest ground there is under it and just ahead, no faster than something its size would
      const g1 = Math.max(g0, gh(v.px + v.vx * 0.5, v.pz + v.vz * 0.5), gh(v.px + v.vx, v.pz + v.vz)), y = (land ? g0 : g1) + s.cgHeight + H, vy = land ? -clamp(0.7 * this.up, 1.2, 7) : clamp((y - v.py) * 1.4, -8, 14);
      v.vy += G * dt + (vy - v.vy) * Math.min(1, dt * 4);
      const k = Math.min(1, dt * 2), pl = this.pull, high = clamp(this.up / 3, 0, 1); pl.x += (ax * m - pl.x) * k; pl.z += (az * m - pl.z) * k;
      const tl = Math.hypot(pl.x, pl.z) || 1, tk = high * Math.min(0.2, tl * 0.008) / tl, tx = pl.x * tk, tz = pl.z * tk, ux = 2 * (v.qx * v.qy - v.qz * v.qw), uy = 1 - 2 * (v.qx * v.qx + v.qz * v.qz), uz = 2 * (v.qy * v.qz + v.qx * v.qw), r = Math.min(1, 6 * dt);
      v.wx += ((uy * tz - uz) * 3 - v.wx) * r; v.wz += ((ux - uy * tx) * 3 - v.wz) * r;
      const fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), tw = this.done && left < 14 ? [me.tx, me.tz] : [dx, dz], he = Math.atan2(fz * tw[0] - fx * tw[1], fx * tw[0] + fz * tw[1]); v.wy += (clamp(he * 1.8, -1.1, 1.1) - v.wy) * Math.min(1, dt * 5);
      const vf = v.vx * fx + v.vz * fz; for (const w of v.wheels) w.omega += (vf / w.radius - w.omega) * Math.min(1, dt * 6);
      v.input.throttle = this.thr = run ? 0.9 : 0.4; v.input.brake = 0; v.input.handbrake = 0; v.input.steer = clamp(he, -0.5, 0.5); this.gapCap = 1e9; this.dr = null; this.escT = 0; this.t = Math.max(this.t, 4.1);
      // (down: its springs see to the rest)
      this.touch = land && on ? (this.touch || 0) + dt : 0; if (this.touch > 0.3) { this.aloft = false; this.up = this.touch = 0; v.vy = Math.max(v.vy, -0.6); }
    }
    // home: off to the side of the road past the line, out of the way of the ones still racing, and that's it
    park(me) {
      const T = this.T, n = T.n, k = this.parkN || 0, out = T.W / 2 + this.hw + 1.2, S = { at: this.dist + 45 + 9 * k + 2 * this.hl + (this.aloft ? 120 : 0), off: 0 }, i = Math.floor((((me.s + S.at - this.dist) % T.L) + T.L) % T.L / T.L * n) % n;
      const side = k % 2 ? -1 : 1; S.off = this.o.uni ? side * (T.W / 2 - 0.5) : this.firm(i, side * out) ? side * out : this.firm(i, -side * out) ? -side * out : side * Math.max(0, T.W / 2 - this.hw); this.parked = S;
    }
    // (whoever it was after isn't being picked on by it any more)
    dropFoul() { const F = this.foul; if (F && F.q.on > 0) F.q.on--; this.foul = null; }
    clear() {
      this.fly = 0; this.aloft = false; this.up = 0; this.goal = null; this.parked = null; this.plan = null; this.cap = null; this.soft = this.lv.foul === 1 ? 1 : 0; this.easy = false; this.lift = 1; this.gap0 = undefined;
      this.more = 0; this.moreG = 1; this.v.edge = this.edge0; this.v.edgeG = this.edgeG0; this.v.edgeR = 1; this.v.low = this.low0; this.short = 0; this.lostT = 0; this.lope = 1; this.bogT = 0; this.escT = 0; this.dr = null; this.drT = 1; this.drN = 0; this.drS = 0; this.tipT = 0;
      this.uniK = this.v.spec.jet ? (this.lv.corner > 0.9 ? 0.78 : 0.88) : this.lv.corner > 0.9 ? 0.9 : 1;      // (at the limit a unicycle's a handful, more so with a jet on it)
      this.me = { i: -1 }; this.rivs = new Map(); this.cars = []; this.dropFoul(); this.v.tall = 1; this.foulT = 0; this.fouls = 0; this.jink = null; this.dodges = 0; this.dv = null; this.lull = 0; this.lullV = 0; this.clk = 0; this.resetAt = -1e9; this.habits(); this.prevS = null; this.dist = 0; this.lane = 0; this.side = 0; this.stuckT = 0; this.overT = 0; this.offT = 0;
      this.ignoreT = 0; this.boxedT = 0; this.wideT = 0; this.t = 0; this.thr = 0; this.done = false; this.far = undefined; this.farT = 0; this.hungT = 0; this.att = 0; this.cede = 0;
      this.slip = null; this.slipT = this.nextSlip(); this.rev = null; this.revT = -99; this.turnT = 0; this.sulkT = 0; this.hitT = 0; this.wobA = this.rnd() * 6; this.onceAt = []; this.spills = 0; this.resets = this.reverses = this.hits = 0; this.trust = this.tmax = this.can0;
      for (let k = 0; k < this.lv.once; k++) this.onceAt.push((this.o.total || (this.T ? this.T.L : 1e3)) * (0.2 + 0.6 * this.rnd()));
    }
    // Nobody drives like a machine, nor like anybody else: each has habits - how much of a corner's grip it trusts, how late
    // it brakes, which side of the road it likes, how it works the gas - and good and bad moments that come and go. The
    // better the driver, the less of all that
    habits() {
      const r = () => this.rnd() * 2 - 1, c = this.lv.corner, k = this.lv.tidy || (c > 0.95 ? 1 : 1.4);
      this.me1 = { k, corner: r(), brake: r(), side: r(), band: 0.5 + 0.5 * r(), ph: 6.3 * this.rnd(), rate: 0.75 + 0.5 * this.rnd() }; this.mood = r() * 0.5; this.pace = 1; this.go1 = true;
    }
    human(dt) {
      const m = this.me1; this.mood += -this.mood * dt / 5 + (this.rnd() * 2 - 1) * Math.sqrt(dt) * 0.75; this.mood = clamp(this.mood, -1, 1);
      this.pace = Math.min(1.012, 1 + m.k * (0.025 * m.corner + 0.035 * this.mood)); this.late = clamp(1 + m.k * (0.07 * m.brake + 0.06 * this.mood), 0.8, 1.12);
      // (and spells: half a lap where everything comes right, the next one not at all. Whoever's been left behind is likelier to
      // find something, whoever's out in front to let it slip - so the order's never settled. rank: -1 in front, 1 last)
      if (!this.lv.want || this.o.uni) return; this.spT = (this.spT || 0) - dt; if (this.spT <= 0) { this.spT = 9 + 13 * this.rnd(); this.spell = clamp(this.rnd() * 2 - 1 + 0.5 * (this.rank || 0), -1, 1); }
      this.form = (this.form || 0) + clamp(this.spell - (this.form || 0), -dt * 0.4, dt * 0.4);
    }
    nextSlip() { return this.lv.slips ? 60 / this.lv.slips * (0.4 + 1.2 * this.rnd()) : 1e9; }
    // put down on its wheels somewhere, the engine running and in gear
    place(x, z, tx, tz) {
      const v = this.v, s = v.spec;
      if (this.hands) { this.o.put(x, this.W.ground(x, z, this.g).h, z, tx, tz); this.me.i = -1; this.stuckT = this.overT = this.offT = 0; return; }
      v.reset(x, this.W.ground(x, z, this.g).h, z, tx, tz);
      v.running = true; v.cranking = false; v.eOmega = Math.max(v.eOmega, s.idleRpm / 9.549);
      if (s.jet) v.jetN = Math.max(v.jetN || 0, s.jet.idle);
      v.input.throttle = 0; v.input.brake = 0; v.input.handbrake = 0; v.input.steer = 0; v.input.clutch = 0; v.input.lineLock = false; v.input.revHold = false;
      if (v.transType === 'auto') { v.park = false; v.gear = 1; } else v.selectDrive();
      this.me.i = -1; this.stuckT = this.overT = this.offT = 0;
    }
    // held where it stands, waiting for the start; rev: 0-1 of gas
    hold(dt, rev) {
      const v = this.v, x = v.px, z = v.pz;
      if (v.spec.jet || v.spec.electric) { v.park = false; if (v.gear < 1) v.selectDrive(); } else if (v.transType === 'auto') v.park = true;
      v.input.steer = 0; v.input.brake = v.spec.electric ? 1 : 0; v.input.handbrake = 0; v.input.throttle = v.spec.electric ? 0 : rev || 0;
      this.still(dt, x, z);
    }
    still(dt, x, z) { if (this.hands) return; const v = this.v; v.step(dt); v.px = x; v.pz = z; v.vx = 0; v.vz = 0; v.wy = 0; }
    // (bogged down, it holds the traction control off: from next to nothing on a loose slope the module sees wheelspin and
    // leaves the engine with nothing, foot flat to the floor. And an engine that's died it starts again)
    step(dt) {
      // (on its roof, waiting for its reset: off the gas - and the brake, which is the gas in reverse. And no help from the air
      // assist, which takes rocking on a roof for a jump, and revs to bring the nose up)
      const flat = this.overT > 0.8 && 1 - 2 * (this.v.qx * this.v.qx + this.v.qz * this.v.qz) < 0.35, v = this.v, aid = v.input.airAssist; if (flat) this.thr = v.input.throttle = v.input.brake = 0;
      if (this.hands) return;
      this.noTc = this.slowT > 0.5 && !this.done ? 1.5 : (this.noTc || 0) - dt; v.tcHold = this.noTc > 0;
      if (!v.running && !v.cranking && !v.spec.electric && !this.done) v.startEngine();
      if (v.nosOn) v.input.nos = v.input.throttle > 0.9;       // (nitrous fitted: armed, like yours)
      this.level(dt); if (flat) v.input.airAssist = false; v.step(dt); v.input.airAssist = aid; v.tcHold = false;
    }
    // in the air: a good driver swings the nose with the gas and the brakes, and comes down level with the ground it lands on
    level(dt) {
      const v = this.v, k = 12 * this.nerve; if (!k || !(dt > 0) || this.o.uni || this.done || !this.T || v.wheels.some((w) => w.contact)) return;
      const g = this.g2 || (this.g2 = {}), W = this.W, X = v.px + v.vx * 0.35, Z = v.pz + v.vz * 0.35, h = (x, z) => W.ground(x, z, g).h, nx = (h(X - 1.5, Z) - h(X + 1.5, Z)) / 3, nz = (h(X, Z - 1.5) - h(X, Z + 1.5)) / 3, l = Math.hypot(nx, 1, nz);
      const ux = 2 * (v.qx * v.qy - v.qz * v.qw), uy = 1 - 2 * (v.qx * v.qx + v.qz * v.qz), uz = 2 * (v.qy * v.qz + v.qx * v.qw); if (uy < 0.4) return;       // (too far over: that's lost)
      const d = Math.min(1, 1.4 * Math.sqrt(k) * dt); v.wx += (uy * nz - uz) / l * k * dt - v.wx * d; v.wz += (ux - uy * nx) / l * k * dt - v.wz * d;
    }
    // and the wheels pointed for the landing: the way it's flying, and a bit towards where the road goes - they bite as they touch
    // and pull it round that way, where straight ahead they'd trip it. It takes the turning out of the car as well, left over from the ramp
    aim(dt, me, spd, s) {
      const v = this.v, T = this.T, fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), rx = 1 - 2 * (v.qy * v.qy + v.qz * v.qz), rz = 2 * (v.qx * v.qz - v.qy * v.qw), vf = v.vx * fx + v.vz * fz, vr = v.vx * rx + v.vz * rz;
      if (vf < 4 || this.done) { v.input.steer = 0; return; }
      const q = pointAt(T, me.s + 6 + spd * 0.7, this.p7 || (this.p7 = {})), dx = q.x - q.tz * this.lane - v.px, dz = q.z + q.tx * this.lane - v.pz, go = Math.atan2(vr, vf), way = go + clamp(0.5 * (Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz) - go), -0.12, 0.12);
      v.input.steer = clamp(way / s.maxSteer, -1, 1);
      if (dt > 0) v.wy += (-3 * way - v.wy) * Math.min(1, 2.5 * this.nerve * dt);
    }
    // on the grid, left seconds from GO (null: nobody's counting yet): it blips the engine, and as the last second and a half
    // runs out holds it up on the launch control, so whatever boost there is to be had is there when it lets go. (Baby
    // doesn't know about that; pedals have nothing to rev, nor has an electric motor)
    grid(dt, left) {
      const v = this.v, s = v.spec, revs = !s.electric && !(this.o.uni && !s.jet);
      if (!revs) { this.hold(dt, 0); return; }
      if (left !== null && left < 1.5 && this.lv.warm > 0 && !s.jet) {
        const x = v.px, z = v.pz; v.input.revHold = false; v.park = false; if (v.gear < 1) v.selectDrive();
        v.input.steer = 0; v.input.brake = 0; v.input.handbrake = 1; v.input.throttle = v.launchHold ? 1 : 0; this.still(dt, x, z); this.held = true; return;
      }
      this.blipT = (this.blipT || 0) - dt;
      if (this.blipT <= 0) { this.blip = this.blip ? 0 : 0.5 + 0.5 * Math.random(); this.blipT = this.blip ? 0.16 + 0.3 * Math.random() : 0.25 + (left === null ? 1.6 : 0.5) * Math.random(); }
      v.input.revHold = v.transType !== 'auto' && !s.jet; this.hold(dt, this.blip || 0.06);
    }
    go() { const v = this.v; v.input.revHold = false; v.input.brake = 0; v.input.handbrake = 0; v.selectDrive(); this.t = 0; if (this.held) this.thr = this.lv.gas; this.held = false; }
    // the grip there is on a surface with these tyres (the weaker end), in g
    grip(surface) {
      const v = this.v, s = v.spec, mu = (ty) => (((surface >= 1 && surface <= 4) || surface === 6) ? ty.loose || ty.muY : ty.muY) * (surface === 5 ? ty.prep || 1 : 1);
      return Math.min(mu(v.wheels[0].tire), mu(v.wheels[2].tire)) * s.surfMu[surface] * (s.gripScale || 1) * v.edgeG;
    }
    steerTo(x, z, la, dt, turn) {
      const v = this.v, s = v.spec, fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), rx = 1 - 2 * (v.qy * v.qy + v.qz * v.qz), rz = 2 * (v.qx * v.qz - v.qy * v.qw);
      const dx = x - v.px, dz = z - v.pz, spd = Math.hypot(v.vx, v.vz); let al = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
      // (spun right round and going nowhere much: where it wants to go is behind it, now over one shoulder, now over the other, and it sawed the wheel from lock
      // to lock and never came round. One way, and all the way: the way it's turning already, or the shorter)
      if (dt && turn === undefined && !s.bike && !s.uni && !s.tracks) {
        if (this.uT && (Math.abs(al) < 1.1 || spd > 12)) this.uT = 0;
        else if (!this.uT && Math.abs(al) > 1.9 && spd < 9) this.uT = Math.abs(v.wy) > 0.5 && Math.abs(al) > 2.4 ? -Math.sign(v.wy) : Math.sign(al);
        if (this.uT && Math.sign(al) !== this.uT) al = this.uT * 1.5;
      }
      let kap = turn !== undefined ? turn : 2 * Math.sin(clamp(al, -1.5, 1.5)) / la;
      const vf = v.vx * fx + v.vz * fz, vr = v.vx * rx + v.vz * rz, beta = vf > 3 ? Math.atan2(vr, vf) : 0; this.beta = beta; if (s.steerAScale && !s.uni && turn === undefined)          // (so light it's always sliding a little: it's where it's going that it steers by, not where it's pointing)
        kap = 2 * Math.sin(clamp(al - clamp(beta, -0.35, 0.35), -1.5, 1.5)) / la;
      if (s.tracks) {      // (tracks: the wheel asks for a rate of turn)
        const st = clamp((kap * spd + al * 0.5) / (s.tracks.dv / s.trackF), -1, 1); v.input.steer = st; return st;
      }
      // (steering at both ends turns it that much more for the same lock)
      const both = s.rearSteerMax ? clamp(1 - (spd - 4) / 11, 0, 1) : 0, wb = Math.min(4, s.wheelbase);
      let d = Math.atan(s.wheelbase * kap / (1 + both * (s.rearSteerMax || 0) / s.maxSteer));
      // it isn't coming round as much as it asked (the tyres slip, more of it on loose ground): more lock, till it does
      if (spd > 3 && !s.steerAScale && dt) {
        const err = kap + v.wy / spd; this.ask = Math.abs(kap);
        // (short: how much of the turn it's asking for it isn't getting - 0: it's coming round fine)
        this.short += ((Math.abs(kap) > 0.004 ? clamp(err * Math.sign(kap) / Math.abs(kap), -1, 1) : 0) - this.short) * Math.min(1, dt * 3);
        this.sI = clamp((this.sI || 0) * (1 - dt * 0.8) + err * dt * 3 * wb, -0.22, 0.22); d += (s.bike && !s.uni ? 0.15 : 1) * (wb * err * (s.wheelbase < 1.45 ? 0.2 : 0.6) + this.sI);       // (a bike leans before it turns: chasing that had it weaving from side to side)
      } else {
        // (an RC truck: turned as far as it takes to get the bend it's after, as it answers on this ground - not what would do it if its tyres didn't slip.
        // Short of it, it was late into every bend in the mud and late out again, from one side of the road to the other)
        if (s.steerAScale && !s.uni && this.sf && this.me) { const c = this.limits(this.sf[this.me.i]), u = Math.min(0.9, Math.abs(kap) * spd * spd / (c.lat * this.moreG)); this.kapW = clamp(kap, -c.lat * this.moreG / Math.max(9, spd * spd), c.lat * this.moreG / Math.max(9, spd * spd)); d *= (1 + (c.lazy || 0) * spd * spd) / Math.pow(1 - Math.pow(u, 2.5), 0.4); }
        this.sI = 0; if (s.steerAScale && !s.uni && spd > 3 && dt) { this.ask = Math.abs(kap); this.short += ((Math.abs(kap) > 0.004 ? clamp((kap + v.wy / spd) * Math.sign(kap) / Math.abs(kap), -1, 1) : 0) - this.short) * Math.min(1, dt * 6); }
      }
      // (sliding: some steering into it. A motorcycle on gravel always goes a bit sideways: a car's share of this stood it up in mid-bend, over and over)
      { const b0 = s.bike && !s.uni ? 0.22 : 0.07; if (Math.abs(beta) > b0) d += (beta - Math.sign(beta) * b0) * (b0 > 0.1 ? 0.3 : 0.8); }
      const f = s.steerAScale ? Math.min(1, Math.atan(s.wheelbase * s.steerAScale / Math.max(0.25, spd * spd)) / s.maxSteer) : 1;
      const st = clamp(d / (s.maxSteer * f), -1, 1);
      v.input.steer = st;
      // (the front tyres hold best a few degrees off the way they're going: cranked round further than that they only plough on, a
      // quarter of their grip gone, and wide it went. st, what it wanted, is what it judges itself by. Not in mud, which is dug through, nor turning in on somebody)
      if (dt && spd > 7 && !s.steerAScale && !s.bike && !s.uni && vf > 3 && !this.foul && !(this.sf && this.me && this.sf[this.me.i] === 4)) { const b = this.bite(d, vr, vf); this.plow = Math.abs(d - b) > 0.05 && d * b > 0; v.input.steer = b / s.maxSteer; } else this.plow = false;
      if (s.rearSteerMax) v.input.rearSteer = -st * both;
      return st;
    }
    // A motorcycle's rider: it has to lean before it turns, half a second or so, so it's no good steering at a point up the road
    // as a car does. Where it'll be by the time a turn it asks for now has come, how far from its line and going which way:
    // the bend there is there, and what brings it back smoothly - never more than its tyres have, and less of it while it's still too fast, so there's some left to
    // slow down with. off: m to one side of the line it wants to be. Returns the bend to ride, 1/m
    ride(dt, me, spd, off, here, quick, vt) {
      const T = this.T, L = this.line, n = T.n, m = T.L / n, at = (A, a) => { const f = ((((me.s + a) % T.L) + T.L) % T.L) / m, i = Math.floor(f) % n, u = f - Math.floor(f); return A[i] * (1 - u) + A[(i + 1) % n] * u; };
      if (this.dv === null || this.dv === undefined) this.dv = me.sd - at(L.o, 0);
      const q = dt * (0.8 + spd * (quick === 2 ? 0.3 : quick ? 0.16 : 0.08)); this.dv += clamp(off - this.dv, -q, q); this.lane = at(L.o, 0) + this.dv;
      const t = 0.4, a = spd * t, w = quick === 2 ? 5 : 1.7,       // (2: something standing in the road - over it goes, now)
         now = -this.v.wy / spd, k = (x) => (at(L.k, x - 4) + at(L.k, x) + at(L.k, x + 4)) / 3;
      const e0 = me.sd - this.lane, e1 = (this.v.vz * me.tx - this.v.vx * me.tz) - (at(L.o, 3) - at(L.o, -3)) / 6 * spd, bend = spd * spd * (now - k(a / 2));
      const e = e0 + e1 * t + bend * t * t / 2, de = e1 + bend * t, max = 1.12 * here * (1 - 0.35 * clamp((spd - vt - 1) / 5, 0, 1)) / (spd * spd);
      return clamp(k(a) - (w * w * e + 1.8 * w * de) / (spd * spd), -max, max);
    }
    /** One frame of racing: sets the pedals and the wheel, runs its car. rival: { x, z, vx, vz, hw, hl }, a list of them (the same objects every frame) or null */
    race(dt, rival) {
      const v = this.v, T = this.T, lv = this.lv, s = v.spec, me = track(T, this.me, v.px, v.pz), p = this.p, uni = this.o.uni;
      this.t += dt;
      if (this.prevS === null) this.dist = me.s > T.L / 2 ? me.s - T.L : me.s;
      else { let ds = me.s - this.prevS; if (ds > T.L / 2) ds -= T.L; else if (ds < -T.L / 2) ds += T.L; this.dist += ds; }
      this.prevS = me.s;
      const spd = Math.hypot(v.vx, v.vz), air = v.wheels.every((w) => !w.contact);
      if (this.rev) return this.backUp(dt, spd);
      this.mistakes(dt, spd);
      if (this.rev) return this.backUp(dt, spd);
      this.human(dt); const slow = uni ? 1 : this.pace, late = uni ? 1 : this.late * (1 + (s.brakeTorqueF ? 0.1 : 0) * this.att);       // (back brakes only - a tractor, a dragster: braking any later just spins it round)
      // (downforce: wings push the tyres into the road, harder the faster it goes - that much more grip per (m/s)^2, a bit less
      // than in proportion. What limits() tried out was at a speed where there's hardly any)
      const fast = s.dfV || 90, aero = uni || !this.o.Vehicle ? 0 : 0.8 * 0.5 * (s.rho || 1.2) * ((s.ClA || 0) + (s.wings || []).reduce((t, w) => t + w.ClA, 0)) / (s.mass * G), push = 1 + aero * Math.min(spd, fast) ** 2;
      const m0 = this.limits(this.sf[me.i]), here = Math.min(s.cpuTip || 99, m0.lat * lv.corner * this.trust * this.moreG * push);
      const aB = Math.max(0.5, m0.brk * this.moreG * lv.brake * late * 0.85); this.lat = m0.lat; let room2 = 0;       // (room2: what the brakes can take off its speed squared on the way there)
      // how fast it can go here: the corners coming (and the time to slow for them), then the brows and the rough
      // (toLine: m to the flag. Near it there's nothing left to save the car for: flat out, and what's on the far side of the
      // line hardly counts)
      const toLine = this.done || !this.o.total || !lv.want ? 1e9 : Math.max(0, this.o.total - this.dist), sprint = toLine < 350;
      let vt = 1e3; const K = this.line.k, n0 = T.n;
      // (how much harder than its wheels only just staying down it takes a jump: by how straight the road is where it comes down)
      if (!uni && this.landK !== K) { this.landK = K; this.land = new Float32Array(n0); const m = T.L / n0; for (let i = 0; i < n0; i++) { let b = 0; for (let q = 0; q < 50; q += 4) b = Math.max(b, Math.abs(K[(i + Math.round(q / m)) % n0])); this.land[i] = clamp((0.02 - b) / 0.012, 0, 1); } }
      // (and once it's gone wrong, less of it)
      const send = uni ? 0 : SEND * this.nerve * this.trust * this.leap * Math.pow(0.6, this.spills || 0);
      const far = 14 + spd * 1.2 + spd * spd / (2 * aB), step = Math.max(T.L / T.n, spd * 0.12), hc = this.hh;
      for (let a = 0; a < far; a += step) {
        pointAt(T, me.s + a, p);
        const R = 1 / Math.max(1e-4, Math.abs(K[p.i])); const m = this.limits(this.sf[p.i]); let ac = m.lat * this.moreG * lv.corner * (s.bike && !uni ? this.sf[p.i] ? 0.86 : 0.95 : 1) * slow * this.trust * this.ease[p.i] * (uni ? this.uniK : 1); if (s.cpuTip && ac > s.cpuTip) ac = s.cpuTip;          // (cpuTip: it lifts its inside wheels there, whatever its tyres can do)
        if (uni) { const b = T.uTurns && T.uTurns.find((q) => p.i >= 0 && T.s[p.i] > q.s0 - 2 && T.s[p.i] < q.s1 + 2); if (b && b.H) ac += G * b.H / T.W * lv.corner * this.uniK; }
        else if (hc) { const gr = (hc[(p.i + 3) % T.n] - hc[p.i]) / (3 * T.L / T.n); if (gr < 0) ac *= Math.max(0.4, 1 + 2 * gr); }
        // (a motorcycle leaves its braking more room: leant over, there's next to nothing left for it - and downhill, that much more. On gravel it takes a bend with something in hand)
        // (over a crest it's lighter, and holds the road less; and what the tyres spend on cornering the brakes can't have)
        const w4 = Math.max(1, Math.round(8 / (T.L / n0))), kv = uni ? 0 : (hc[(p.i + n0 - w4) % n0] - 2 * hc[p.i] + hc[(p.i + w4) % n0]) / Math.pow(w4 * T.L / n0, 2) / (uni ? 1 : Math.pow(1 + send * this.land[p.i], 2));
        const u = Math.min(1, spd * spd / (R * Math.max(0.5, ac * push))); if (a > 1.5 + spd * 0.12) room2 += 2 * step * Math.max(0.4, m.brk * this.moreG * (uni ? Math.min(0.62, lv.brake) : lv.brake * late) * (1 + 0.6 * (push - 1)) * (s.bike && !uni ? 0.7 * Math.sqrt(1 - 0.96 * u * u) : 0.88 * Math.sqrt(1 - 0.85 * u * u)) + (s.bike && !uni && hc ? Math.min(0, G * (hc[(p.i + 3) % T.n] - hc[p.i]) / (3 * T.L / T.n)) : 0));
        let vc = Math.sqrt(ac * R / Math.max(0.45, 1 + (kv < 0 ? -kv * ac * R / G : 0) - aero * Math.min(ac * R, fast * fast))); if (this.whoop[p.i]) vc = Math.min(vc, this.bumpV); if (a > toLine) vc *= 1.35;
        vt = Math.min(vt, Math.sqrt(vc * vc + room2));
      }
      if (this.o.biome) {
        // (only where the ground's really broken up, and as fast as its springs can take it there: smooth ground has no limit)
        const k = 0.5 + 0.5 * clamp((this.travel - 0.05) / 0.45, 0, 1), q = this.bumps; let b = 0;
        for (let a = 0; a < Math.min(toLine + 1, 8 + spd * 0.7); a += 4) b = Math.max(b, q[Math.floor((((me.s + a) % T.L) + T.L) % T.L / T.L * n0) % n0]);
        const over = b / (BUMPY * k); if (over > 0.3) vt = Math.min(vt, (ROUGH[this.o.biome] || 30) * lv.cap * (1 + 0.12 * this.more) * k * this.trust / Math.max(0.3, over));
      }
      if (!uni) {
        for (let a = 6; a < Math.min(toLine, 12 + spd * 1.5); a += 4) {
          const h = (q) => { const f = (((me.s + q) % T.L) + T.L) % T.L / T.L * T.n; return hc[Math.floor(f) % T.n]; };
          const kv = (h(a - 8) - 2 * h(a) + h(a + 8)) / 64;
          if (kv < -1e-4) vt = Math.min(vt, Math.sqrt(G / -kv) * (0.75 + 0.3 * lv.cap + 0.06 * this.more) * (1 + send * this.land[Math.floor((((me.s + a) % T.L) + T.L) % T.L / T.L * n0) % n0]));
        }
      }
      if (T.yumps && T.yumps.length) {
        // (a rally stage's yumps: over them light, not flying)
        for (const y of T.yumps) { let d = y.s - me.s; if (d < -T.L / 2) d += T.L; if (d > -y.hl && d < far) { const vy = Math.sqrt(2 * G * y.hl * y.hl / (y.A * Math.PI * Math.PI)) * (1 + 0.25 * lv.cap); vt = Math.min(vt, Math.sqrt(vy * vy + 2 * aB * Math.max(0, d - y.hl))); } }
      }
      // where across the road: the middle, over to the inside of a corner coming, round the other car
      const room = Math.max(0, T.W / 2 - this.hw - 0.35);
      let la = (uni ? 4 : 3 + s.wheelbase * 0.8) + spd * (uni ? 0.6 : 0.5);
      let lt = this.line.o[pointAt(T, me.s + la, p).i] * (uni ? 0.3 : 1);       // (a BMX track: nearer the middle, so it leaves each jump pointing straight along it)
      if (this.done && this.parked) lt = this.parked.off;
      else if (this.easy && !this.fills && this.goal && this.goal.gap < 3 && !uni) lt = this.plan.side * Math.max(0, T.W / 2 - this.hw - 0.4);       // (over to one side: go on, past)
      const wide = Math.max(room, Math.abs(lt)), out = wide > room;       // (off the road on purpose, round some mud)
      if (!uni && !out) { const h = this.me1; lt = clamp(lt + h.k * (0.3 * h.side + 0.25 * Math.sin(this.t * 0.45 * h.rate + h.ph)), -room, room); }       // (never quite on the perfect line)
      this.ignoreT -= dt;
      // the others round it (one, or a whole field of them): it stays clear of whoever's alongside, and picks a side to pass
      // the nearest one ahead on
      let ahead = 1e9, tail = 1e9, lo = -1e9, hi = 1e9, near = null, prey = null, duck = null, side1 = null, heavy = null; let cars = !rival ? [] : Array.isArray(rival) ? rival : [rival];
      if (cars.some((q) => q.up > this.top)) cars = cars.filter((q) => !(q.up > this.top)); this.cars = cars;       // (one that's flying over it isn't in its way)
      { const V = this.o.Vehicle, w = V && V.slipstream && !uni ? V.slipstream(v, cars, this.o.draft === undefined ? 1 : this.o.draft) : 1; v.draft = (v.draft || 1) + (w - (v.draft || 1)) * Math.min(1, dt * 4); }       // (out of the wind behind somebody)
      if (this.ignoreT <= 0 || (this.fly > 0 && !this.done)) for (const q of cars) {
        if (this.fills && !(this.fly > 0)) break;
        const dx = q.x - v.px, dz = q.z - v.pz; let r = this.rivs.get(q);
        if (dx * dx + dz * dz > 90 * 90) { if (r) r.i = -1; continue; }
        if (!r) this.rivs.set(q, r = { i: -1 });
        if (r.i >= 0 && Math.hypot(T.x[r.i] - q.x, T.z[r.i] - q.z) > T.W + 25) r.i = -1;
        track(T, r, q.x, q.z);
        let gap = r.s - me.s; if (gap > T.L / 2) gap -= T.L; else if (gap < -T.L / 2) gap += T.L;
        if (gap > 0 && gap < ahead) ahead = gap; else if (gap < 0 && gap > -40 && q.vx * r.tx + q.vz * r.tz > 8) tail = Math.min(tail, -gap - this.hl - q.hl);
        const len = this.hl + q.hl, need = this.hw + q.hw + 0.45 - 0.2 * (lv.foul || 0), vr = q.vx * r.tx + q.vz * r.tz;
        if (q.prey && lv.foul && !this.easy && !(q.god && lv.foul === 1) && !(this.fly > 0.3) && Math.abs(r.sd) < T.W / 2 + q.hw + 1 && gap > -52 && gap < 28 && (this.foul ? this.foul.q === q : !prey || Math.abs(gap) * (q.me ? 0.6 : 1) < Math.abs(prey.gap) * (prey.q.me ? 0.6 : 1))) prey = { q, sd: r.sd, gap, len, need, vr };       // (whoever's nearest - and you sooner than another of them)
        // (a much heavier one, up to no good or just in a hurry: see dodge())
        if (q.m > v.spec.mass * 1.6 && lv.foul !== 1 && !uni && !(q.solid && q.hw > 3)) {
          r.over = r.was === undefined ? 0 : (r.over || 0) + (clamp((r.sd - r.was) / Math.max(dt, 1e-4), -8, 8) - (r.over || 0)) * Math.min(1, dt * 6); r.was = r.sd;
          const lat = Math.abs(r.sd - me.sd) - need, shut = vr - spd, at = (me.sd - r.sd) * r.over > 0 && Math.abs(r.over) > 0.7, F = q.drv && q.drv.foul && q.drv.foul.q.drv === this ? q.drv.foul : null; let kind = null;
          if (gap < -len * 0.6 && gap > -len - 24 && shut > 0.8 && lat < 0.3 && (-gap - len) / shut < 1.7) kind = 'behind';
          else if (gap < len * 0.35 && gap > -len * 1.25 && lat < 1.6 && (at || (F && F.k))) kind = 'side';
          else if (F && !F.k && gap > len * 0.6 && gap < len + 14 && lat < 0) kind = 'block';
          if (kind && (!heavy || Math.abs(gap) < Math.abs(heavy.gap))) heavy = { kind, q, gap, len, need, sd: r.sd, vr, over: r.over };
        } else if (r.was !== undefined) r.was = undefined;
        if (Math.abs(r.sd) > T.W / 2 + q.hw + (this.ways.length || q.hw > 2.5 ? 5 : 1) || gap < -len * 0.8 || gap > len + 5 + Math.max(spd * 1.1, spd - vr > 5 ? (spd - vr) * 2.8 : 0) || (spd <= vr - 1 && gap >= len + 2)) continue;
        if (this.foul && this.foul.q === q) continue;
        if (q.solid && q.hw > 3) { const u = this.under(q, me, la, gap, len, spd); if (u) { if (gap > -q.hl) { lt = u.lt; lo = -1e9; hi = 1e9; near = null; duck = u; } if (u.vt < vt) vt = u.vt; continue; } }
        // (behind it and not clear of it yet: no faster than leaves it room)
        // (a light one leaves a heavy one more: leaning on its bumper gets it nowhere. But out beside it and clear, it goes: a few inches short
        // of all the room it'd like, it braked and dropped in behind again)
        const bulk = q.m > v.spec.mass * 1.6 && lv.foul !== 1 && !uni && !(q.solid && q.hw > 3), dare = bulk ? 0 : lv.foul || 0;
        // (one that's stopped, or as good as, just put back on the road: that's one to go round - see below - not to pull up behind)
        const slow = !uni && !this.done && spd - vr > 4 && vr < spd * 0.6;
        const cap = Math.abs(me.sd - r.sd) <= need * (bulk ? 0.88 : 0.85) && gap > len * 0.6 ? Math.max(0, vr) + Math.max(bulk ? -4 : 0, gap - len - (bulk ? 1.6 : 1) + 0.9 * dare) * (0.9 + 0.5 * dare) : 1e9; if (!slow) vt = Math.min(vt, cap);
        if (gap < len * 1.1 && Math.abs(me.sd - r.sd) > need * 0.6) { if (!side1 || Math.abs(gap) < Math.abs(side1.gap)) side1 = { gap, len, sd: r.sd }; if (slow) vt = Math.min(vt, cap); if (me.sd < r.sd) hi = Math.min(hi, r.sd - need); else lo = Math.max(lo, r.sd + need); }
        else if (!near || gap < near.gap) { if (near && near.slow) vt = Math.min(vt, near.cap); near = { gap, len, need, sd: r.sd, q, vr, slow, cap, i: r.i }; } else if (slow) vt = Math.min(vt, cap);
      }
      // (somebody to beat: it's after them, the more so the nearer they are, until it's by)
      { const w = this.done || this.easy || !lv.want ? 0 : lv.want * Math.max(sprint || this.peril ? 0.8 : 0, clamp((75 - ahead) / 45, 0, 1)); this.att += clamp(w - this.att, -dt * 0.7, dt * 0.8); }
      const tow = near && this.tow(dt, near, me, spd, uni, lo > -1e8 || hi < 1e8);
      if (tow) { lt = clamp(near.sd, -room, room); this.side = 0; this.boxedT = 0; this.huge = 0; }
      else if (near) {
        // (something that fills the road: round it on the grass)
        this.huge = near.need > T.W * 0.42 ? near.need - T.W * 0.42 + 2 : 0; const ed = T.W / 2 + 0.6 + this.huge;
        const L = near.sd - near.need, R = near.sd + near.need, okL = L > -ed && L >= lo && this.verge(L), okR = R < ed && R <= hi && this.verge(R);             // (passing on its left, on its right)
        if (!this.side || (this.side < 0 ? !okL : !okR)) this.side = okL && okR ? (this.att > 0.2 && near.gap > near.len ? this.inside(me, spd) : 0) || (Math.abs(L - me.sd) < Math.abs(R - me.sd) ? -1 : 1) : okL ? -1 : okR ? 1 : 0;
        const line0 = lt; if (this.side) lt = this.side < 0 ? Math.min(lt, L) : Math.max(lt, R);
        // (round it: how long it takes to get that far across, against how long there is. Time enough, and it doesn't lift at all; not
        // quite, and it slows by what's missing. Too near to stop for anyway: the tyres are for turning, not for the brakes)
        if (near.slow && this.side) {
          // (the line it drives goes over by as much as it takes to miss it, from now on: at to by the time it's there. pred: where it would be if it did nothing)
          const sd = this.side, to = sd < 0 ? L - 0.3 : R + 0.3, oN = this.line.o[near.i], pred = oN + (me.sd - this.line.o[me.i]) * 0.7, dy = Math.max(0, (to - pred) * sd, Math.abs(me.sd - near.sd) < near.need && near.gap < near.len + spd * 0.8 ? (to - me.sd) * sd : 0), d = Math.max(0, near.gap - near.len - 0.5), c = Math.max(1, spd - near.vr), left = d / c;
          const t = 0.2 + Math.sqrt(2.6 * dy / Math.max(1.5, 0.75 * here)) * (s.bike ? 1.4 : 1), late = d < (spd * spd - near.vr * near.vr) / (2 * aB), add = Math.max(0, (to - oN) * sd) * sd;
          lt = left > 0.9 ? line0 + add : sd < 0 ? Math.min(line0 + add, to) : Math.max(line0 + add, to); near.quick = left < 2 && dy > 0.3;
          if (dy > 0.1) vt = Math.min(vt, Math.max(Math.max(0, near.vr) + d / t, s.bike && left < 2.2 && spd > 9 ? spd + 0.5 : late ? spd - (left < 0.7 * t ? 2.5 : 0.8) : 0));      // (a motorcycle can't lean over with its brakes on)
          if (near.quick && !s.bike) la = Math.max(5 + 0.25 * spd, la * 0.6);
        } else if (near.slow) vt = Math.min(vt, near.cap);
        // (stuck behind something that's stopped in the way: it stops waiting, and nudges past)
        if (near.gap > 0 && spd < 1.5 && this.t > 3) { this.boxedT += dt; if (this.boxedT > (this.sf && this.sf[me.i] === 4 ? 0.5 : 1.5)) { this.boxedT = 0; this.ignoreT = 4; } } else this.boxedT = 0;
      } else { this.side = 0; this.boxedT = 0; this.huge = 0; }
      if (duck) { lt = duck.lt; this.side = 0; this.huge = 0; }
      // (somebody on its bumper, corner after corner: sooner or later it brakes too early or runs a bit wide, and there's the
      // gap. The better the driver, the longer it holds out)
      { const P = this.press || (this.press = { t: 0, on: 0, at: 6 + 8 * this.rnd() }); P.on -= dt;
        if (uni || !lv.want || this.done || this.fly > 0 || sprint || this.escT > 0) P.on = 0;
        else if (tail < 9 && spd > 12) { P.t += dt * PRESS / (0.6 + lv.want); if (P.t > P.at) { P.t = 0; P.at = 6 + 8 * this.rnd(); P.on = 1.3 + 0.9 * this.rnd(); this.slips1 = (this.slips1 || 0) + 1; } } else P.t = Math.max(0, P.t - dt * 0.5);
        if (P.on > 0 && lo < -1e8 && hi > 1e8) { vt *= 0.9; lt += (Math.sign(this.line.o[me.i] || 1)) * -0.9; } }
      // (side by side into a corner: whoever's on the inside has it. The one on the outside gives it up, brakes that bit sooner and
      // tucks in behind; the one inside holds on for longer)
      if (side1 && !uni && lv.want && !this.done && !(this.fly > 0) && spd > 14) { const c = this.inside(me, spd), o = Math.sign(side1.sd - me.sd); if (c && c === o && side1.gap > -0.55 * side1.len) vt *= 1 - GIVE; else if (c && c === -o && side1.gap < 0.8 * side1.len) vt *= 1.04; }
      const dirty = duck ? null : this.sabotage(dt, prey, me, spd, uni);
      if (dirty) { lt = dirty.lt; vt = Math.min(vt, dirty.vt); if (dirty.sharp) la *= 0.4; }
      const jink = duck || dirty ? null : this.dodge(dt, heavy, me, spd); if (jink) { lt = jink.lt; vt = Math.min(vt, jink.vt); }
      const beside = lo > -1e8 || hi < 1e8; if (beside) lt = lo > hi ? me.sd : clamp(lt, lo, hi);
      // (not very steady; and a swerve, off the side of the road)
      if (lv.wob) lt += lv.wob * (Math.sin(this.t * 0.9 + this.wobA) + 0.6 * Math.sin(this.t * 2.3 + 2 * this.wobA));
      if (this.slip && this.slip.k === 0) lt = this.slip.side * (T.W / 2 + lv.off);
      const lim = (this.slip && this.slip.k === 0) || duck ? T.W : lv.wob > 0.3 || this.side || beside || dirty ? Math.max(wide, T.W / 2 + 0.4 + (this.side ? this.huge : 0)) : wide;
      lt = clamp(lt, -lim, lim);
      // (bogged down: for the nearest firm ground, never mind the road)
      if (!uni && this.sf && !air && spd < 2 && this.t > 3 && !this.done && this.W.ground(v.px, v.pz, this.g1 || (this.g1 = {})).surface === 4) this.bogT = (this.bogT || 0) + dt; else if (spd > 4) this.bogT = 0;
      if (this.bogT > 0.6 && !(this.escT > 0)) {
        this.bogT = 0; this.fail(); let best = null; for (const sd of [-1, 1]) for (let e = 0.6; e < 6; e += 0.6) { const off = sd * (T.W / 2 + this.hw + e), i5 = (me.i + Math.round(7 / (T.L / n0))) % n0; if (this.firm(i5, off) && this.open(me, off)) { if (best === null || Math.abs(off - me.sd) < Math.abs(best - me.sd)) best = off; break; } }
        this.esc = best !== null ? best : clamp(me.sd, -T.W / 2, T.W / 2); this.escT = best !== null ? 9 : 4;
      }
      if (this.escT > 0) { this.escT -= dt; lt = this.lane = this.esc; la = Math.max(5, Math.min(la, 7)); if (Math.abs(me.sd - this.esc) < 0.8) this.escT = Math.min(this.escT, 1.5);
        // (and a shove towards it, as somebody at the side of the road would: spinning its wheels it could sit there for ages)
        if (spd < 7 && this.W.ground(v.px, v.pz, this.g1).surface === 4) { const q = pointAt(T, me.s + 6, this.p5 || (this.p5 = {})), ex = q.x - q.tz * this.esc - v.px, ez = q.z + q.tx * this.esc - v.pz, l = Math.hypot(ex, ez) || 1, f = 4.5 * v.spec.mass * dt; v.pushAt(ex / l * f, ez / l * f, v.px, v.pz); }
      }
      // (being helped along, God: through the gap)
      this.gapCap = 1e9; if (this.fly > 0 && !this.done) { const w = this.gapFor(cars, me, spd, lt); lt = w.lt; this.gapCap = w.cap; }
      // (a bike moves across the road gently, looking further up it: every change of lane is a lean one way and then the other)
      { const bk = s.bike && !uni && !(this.fly > 0.5) && !(this.escT > 0), q = dt * (1.2 + spd * (this.fly > 0.5 ? 0.6 : 0.3)) * (bk ? jink || (near && near.quick) ? 0.55 : 0.3 : (jink && jink.quick) || (near && near.quick) ? 1.5 : 1); this.lane += clamp(lt - this.lane, -q, q); if (bk) la *= 1.45; }
      const turn = s.bike && !uni && !air && !(this.fly > 0.5) && !(this.escT > 0) && !this.done && spd > 9 ? this.ride(dt, me, spd, lt - this.line.o[pointAt(T, me.s + la / 1.45, p).i], here, near && near.quick ? 2 : jink, vt) : undefined; if (turn === undefined) this.dv = null;
      pointAt(T, me.s + la, p);
      const st = this.steerTo(p.x - p.tz * this.lane, p.z + p.tx * this.lane, la, dt, turn);
      if (dirty && dirty.push && !air) v.input.steer = clamp(v.input.steer - dirty.push * 0.12, -1, 1);
      if (air && !uni) this.aim(dt, me, spd, s); else if (air) v.input.steer = 0;
      // (a land-speed car in the mud: its front wheels turn some ten degrees, which is no use there, and it only ever went round and round. Somebody
      // at the side of the road leans on its nose, as it were: it comes round to where it's going, gently)
      else if (!uni && !this.done && this.sf && this.sf[me.i] === 4 && (s.maxSteer || 0.5) < 0.3 && !s.bike && !s.tracks && !s.hover && spd > 0.4 && dt > 0) {
        const fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), rx = 1 - 2 * (v.qy * v.qy + v.qz * v.qz), rz = 2 * (v.qx * v.qz - v.qy * v.qw), dx = p.x - p.tz * this.lane - v.px, dz = p.z + p.tx * this.lane - v.pz, al = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
        v.wy += (-clamp(1.3 * al, -0.7, 0.7) - v.wy) * Math.min(1, 3 * clamp((0.3 - s.maxSteer) / 0.1, 0, 1) * clamp((spd - 0.4) / 1.5, 0, 1) * dt);
      }
      // (an RC truck has a gyro that holds it straight: a CPU's is a good one. With the power it's given to keep up, its back swung out and in again faster than anybody steers)
      else if (s.steerAScale && !uni && !this.done && spd > 4 && dt > 0 && v.wheels.filter((w) => w.contact).length > 1 && this.kapW !== undefined) v.wy += (-this.kapW * spd - v.wy) * Math.min(1, 12 * dt);
      // (up on the wheels of one side: it steers the way it's falling and lifts off, which puts it back down)
      const W4 = v.wheels, up2 = (a, b, c, d) => W4[a] && W4[c] && !W4[a].contact && !W4[b].contact && (W4[c].contact || W4[d].contact), lean = 2 * (v.qx * v.qy + v.qz * v.qw);       // (lean: + right side up)
      const tip = uni || s.hover || W4.length < 4 || s.steerAScale ? 0 : up2(0, 2, 1, 3) && lean < -0.06 ? 1 : up2(1, 3, 0, 2) && lean > 0.06 ? -1 : 0;
      if (tip) { this.tipT = 0.35; this.tipS = tip; } else this.tipT -= dt;
      if (tip && spd > 3) v.input.steer = clamp(v.input.steer * 0.3 + tip * (0.25 + 2.2 * Math.abs(lean)), -1, 1);
      const drift = this.drift(dt, me, spd, air, dirty || tip || this.slip, (near && near.gap < near.len + 1.5) || beside, vt); if (this.lv.drift || this.lv.want) this.juice();
      // running wide at full lock: it backs off till the line comes back
      const offLine = Math.min(Math.abs(me.sd - this.lane), Math.abs(me.sd - this.line.o[me.i] * (uni ? 0.3 : 1)));
      this.slid = this.dr ? 1.5 : (this.slid || 0) - dt;       // (sideways on purpose, or just after: nothing to be learnt from being off its line)
      if ((Math.abs(st) > 0.95 || this.plow) && offLine > 1 && spd > 3 && !(this.slid > 0)) this.wideT = Math.min(1, this.wideT + dt * 1.5); else this.wideT = Math.max(0, this.wideT - dt);
      vt *= (1 - 0.35 * this.wideT) * (sprint ? 1 : this.lope);
      if (uni) vt *= clamp(1 - 0.16 * (offLine - 0.7), 0.5, 1);                 // (a unicycle can't lean any harder: wide of its line, it slows until it's back on it)
      // (this car on this ground can't quite do what it thought: a little less from now on)
      if (offLine > 1.5 && this.use > 0.7 && !this.side && !beside && !dirty && !air && !this.slip && !(this.slid > 0) && (s.steerAScale || this.short > 0.15 || Math.abs(st) > 0.6 || Math.abs(this.beta) > 0.16)) this.trust = Math.max(0.5, this.trust - dt * 0.07);
      // (and it finds its feet again: held its line through a corner, going as hard as it dared, it dares a bit more next time)
      else if (offLine < 1 && this.use > 0.55 && !air && !this.slip && this.trust < this.tmax) this.trust = Math.min(this.tmax, this.trust + dt * 0.025);
      // (but it doesn't forget: once it's been off the road, or round, going like that, it never goes quite as hard again)
      const lost = !air && !this.done && !(this.fly > 0) && spd > 6 && (Math.abs(this.beta) > 0.6 && !this.dr || (Math.abs(me.sd) > T.W / 2 + 0.8 && !this.side && !beside && !dirty && !out && !duck && !(this.escT > 0) && !this.slip)); this.lostT -= dt;
      if (lost && this.lostT <= 0) { this.lostT = 4; this.tmax = Math.max(0.72, this.tmax - 0.05); this.trust = Math.min(this.trust, this.tmax); }
      if (this.slip && this.slip.k === 1 && !this.done) vt = Math.max(vt, Math.min(spd + 2, vt * 1.6 + 2));      // (braking too late)
      if (this.goal && this.cap && !this.done) vt = this.cap(vt);
      if (this.aloft || (this.canFly && !this.done && this.fly > 0.15)) { this.flight(dt, me, spd); this.step(dt); return this.trouble(dt, true); }
      if (this.done) {
        if (!this.parked) this.park(me); const left = this.parked.at - this.dist; vt = Math.min(vt, 14 + 0.2 * Math.max(0, left), Math.sqrt(2 * 0.45 * aB * Math.max(0, left)));
        if (left < 1.5 || (left < 12 && spd < 0.6)) { v.input.throttle = 0; v.input.brake = 1; v.input.handbrake = spd < 3 ? 1 : 0; this.thr = 0; this.dr = null; this.step(dt); return null; }
      }
      if (this.cede > 0) { vt = Math.min(vt, this.cede); this.cede = 0; }
      // (bogged down in a queue of them: no use waiting for the one in front, it shoves on)
      if (!uni && !this.done && this.t > 4 && (this.escT > 0 || this.farT > 1.5)) vt = Math.max(vt, 7);
      if (this.lull > 0) vt = Math.min(vt, this.lullV);
      // (out wide of its line in a bend, with the tyres giving all they've got: no more gas till it's come back to it. More speed only takes it further out)
      { const k = K[me.i], o = -Math.sign(k), w = Math.min(o * (me.sd - this.line.o[me.i]), o * (me.sd - this.lane)); if (!uni && !s.bike && !drift && !air && this.sf[me.i] !== 4 && w > 1 && Math.abs(k) > 1 / 350 && this.use > 0.75 && !this.slip && !dirty) vt = Math.min(vt, spd); }
      this.use = Math.abs(v.wy) * spd / Math.max(0.5, here);
      this.pedals(dt, vt, spd, air, uni);
      if (drift) drift(); else if (this.tipT > 0) { v.input.throttle = Math.min(v.input.throttle, 0.15); v.input.brake = Math.min(v.input.brake, 0.3); }
      v.input.airAssist = true;
      // (stuck in mud, traction control cuts the power just when the wheels need to dig - with some cars; others only dig
      // themselves in without it. Getting nowhere one way, it tries the other)
      // (a unicycle's legs only just get it up some of these: a climb coming, it stands on the pedals for a run at it)
      if (uni && (lv.corner > 0.55 || this.push > 0) && !air && vt > spd - 1.5) {
        const nh = (q) => hc[Math.floor((((me.s + q) % T.L) + T.L) % T.L / T.L * T.n) % T.n], up = Math.max(nh(3), nh(7), nh(11)) - nh(0);
        if (up > 0.25 && spd < 7.5) { v.input.throttle = 1; v.input.brake = 0; }
      }
      const tc = this.hands ? (this.tc0 === undefined ? (this.tc0 = v.tcMode) : this.tc0) : v.tcMode, mud = this.sf[me.i] === 4 && lv.corner > 0.55;
      // (a go at it without, 2.5 s of it, and then with it on again: 670 hp and nothing holding it back only polishes the mud. It
      // used to stay off for good, through every hole for the rest of the race)
      this.mudT = mud && spd < 2 && this.t > 3 && !this.uT ? (this.mudT || 0) + dt : 0; if (!mud) this.mudTC = false;
      if (this.mudT > (this.mudTC ? 2.5 : 1.3)) { this.mudT = 0; this.mudTC = !this.mudTC; }
      if (this.dr) v.tcMode = 3; else if (mud && (this.mudTC || (this.sf[(me.i + Math.round(30 / (T.L / n0))) % n0] !== 4 && spd > 4))) v.tcMode = 3; else if (this.hands) v.tcMode = tc;       // (nearly through a hole, with way on: all the drive there is)
      if (this.fly > 0 && !this.done) this.miracle(dt, me, spd);
      if (this.nosed(dt, cars, spd)) { if (!this.hands) v.tcMode = tc; this.reverse(1.3); this.revT = this.t; return null; }
      this.step(dt); if (!this.hands) v.tcMode = tc;
      return this.trouble(dt, true);
    }
    // off the road to get past something that fills it: is there firm ground there, and nothing standing on it, as far as it
    // takes? (on the road itself: always)
    verge(sd) {
      const T = this.T; if (Math.abs(sd) < T.W / 2 + 0.6) return true;
      const c = this.vg || (this.vg = {}), k = sd < 0 ? 0 : 1; if (c[k] && this.t - c[k].t < 0.4 && Math.abs(c[k].sd - sd) < 1) return c[k].ok;
      let ok = true; const ds = T.L / T.n; for (let a = 4; ok && a < 46; a += 5) ok = this.firm((this.me.i + Math.round(a / ds)) % T.n, sd); c[k] = { t: this.t, sd, ok }; return ok;
    }
    // Something standing on tracks with daylight between them, ahead: if it's low enough and narrow enough, straight through under
    // it - lined up with its middle first, then on through quicker than it's going. Where to be across the road and how fast;
    // null: no fit
    under(q, me, la, gap, len, spd) {
      let inn = 1e9; for (const p of q.solid) inn = Math.min(inn, Math.abs(p[0]) - p[2]);
      const free = inn - this.hw - 0.25; if (this.top >= q.clear || free < 0.3 || q.fx === undefined) return null;
      const v = this.v, along = (v.px - q.x) * q.fx + (v.pz - q.z) * q.fz, off = (v.px - q.x) * -q.fz + (v.pz - q.z) * q.fx, T = this.T, p = pointAt(T, me.s + la, this.p6 || (this.p6 = {})), vq = Math.hypot(q.vx, q.vz);
      const a = along + la, x = q.x + q.fx * a, z = q.z + q.fz * a, lt = (x - p.x) * -p.tz + (z - p.z) * p.tx, lined = Math.abs(off) < free;
      return { lt, vt: lined ? vq + 13 : gap > len * 0.6 ? vq + Math.max(0, gap - len - 2) * 0.8 : vq + 3 };
    }
    // the most lock worth having toward d: no further off the way the front wheels are travelling than they bite at
    bite(d, vr, vf) {
      const v = this.v, s = v.spec, w = v.wheels[0], go = Math.atan2(vr - v.wy * s.wheelbase * (1 - (s.frontWeight || 0.5)), Math.max(2, vf)), a = (w.tire.alphaPeak || 0.12) * BITE * (this.sf && this.me && this.sf[this.me.i] ? 1.6 : 1);
      return clamp(clamp(d, go - a, go + a), -s.maxSteer, s.maxSteer);
    }
    // Drifting (Hard and up): into a proper corner it flicks the back out - the handbrake, if turning in isn't enough - and
    // holds it there on the gas, steering into the slide, till the road straightens. More angle on loose ground than on
    // tarmac; nothing tall, nothing that can't turn its front wheels far enough to catch it (a land-speed car: 9 degrees), and it doesn't start one with somebody beside it. Returns what to do with the pedals, or null
    drift(dt, me, spd, air, busy, close, vt) {
      const v = this.v, s = v.spec, T = this.T, n = T.n, K = this.line.k; this.drT -= dt;
      if (!this.lv.drift || this.o.uni || s.tracks || s.steerAScale || s.hover || v.wheels.length !== 4 || (s.maxSteer || 0.5) < 0.3 || this.stand < 1.25 || s.wheelbase < 1.6) return null;
      const at = (a) => K[Math.floor((((me.s + a) % T.L) + T.L) % T.L / T.L * n) % n], loose = this.sf[me.i] !== 0;
      if (!this.dr) {
        if (busy || close || air || this.drT > 0 || this.more > 0.2 || spd < 9 || this.done || this.sf[me.i] === 4 || Math.abs(me.sd) > T.W / 2 - 0.4) return null;
        const a0 = 2 + spd * 0.3, k0 = at(a0); if (Math.abs(k0) < 1 / 110) return null;
        let turn = 0; for (let a = a0; a < a0 + 60; a += 3) { const k = at(a); if (k * k0 <= 0) break; turn += Math.abs(k) * 3; }
        if (turn < 0.36 || spd * spd * Math.abs(k0) < (loose ? 0.22 : 0.3) * this.lat) return null;
        this.drT = 1.2; if (this.rnd() > this.lv.drift * this.dk) { this.drT = 3; return null; }
        this.dr = { dir: Math.sign(k0), t: 0, B: Math.min((loose ? 0.5 : 0.36) * (0.85 + 0.3 * this.rnd()), (s.maxSteer || 0.5) * 0.78), on: false, was: 0 }; this.drN++;
      }
      const D = this.dr; D.t += dt; const slide = -D.dir * this.beta; if (slide > D.B * 0.6) D.on = true; if (slide > 0.15) this.drS += dt;
      // (how fast it's still going round, smoothed: where it'll be in a moment is what counts, not where it is)
      if (dt > 0) { D.go = (D.go || 0) + ((slide - D.was) / dt - (D.go || 0)) * Math.min(1, dt * 12); D.was = slide; } const soon = slide + 0.28 * clamp(D.go || 0, -1, 3);
      const ahead = Math.max(at(3) * D.dir, at(3 + spd * 0.35) * D.dir);
      if (busy || (close && !D.on) || ahead < 1 / 140 || spd < 6 || D.t > 9 || slide > 0.85 || (!D.on && D.t > 0.9) || Math.abs(me.sd + (v.vz * me.tx - v.vx * me.tz) * 0.35) > T.W / 2 + 0.3 || this.sf[me.i] === 4) { this.dr = null; this.drT = 0.5; this.sI = 0; return null; }
      if (air) return null;
      const fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), rx = 1 - 2 * (v.qy * v.qy + v.qz * v.qz), rz = 2 * (v.qx * v.qz - v.qy * v.qw), vf = v.vx * fx + v.vz * fz, vr = v.vx * rx + v.vz * rz, r = -v.wy;
      const la = 4 + spd * 0.55, p = pointAt(T, me.s + la, this.p), dx = p.x - p.tz * this.lane - v.px, dz = p.z + p.tx * this.lane - v.pz, al = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz) - this.beta;
      // (how fast it wants to be turning: round the corner, and a bit more or less than that for the angle it's after)
      const want = 2 * Math.sin(clamp(al, -1.4, 1.4)) / la * spd + 3 * (this.beta + D.dir * D.B);
      const d = Math.atan2(vr + r * s.wheelbase * 0.5, Math.max(2, vf)) + 0.32 * (want - r); v.input.steer = clamp(d / s.maxSteer, -1, 1);
      return () => {
        // (the road left on the outside, where it'll be in a moment: running out of it, it gives up speed, not the angle. It kept its foot in
        // and slid off the far side of the way out)
        const room = T.W / 2 - this.hw + D.dir * (me.sd + (v.vz * me.tx - v.vx * me.tz) * 0.8), e = vt * (loose ? 1.15 : OVER) - spd - clamp(1.2 - room, 0, 3) * WIDE, far = soon - D.B; let x = clamp(0.95 + 0.2 * e - (far > 0 ? 2.6 * far : 0), 0.12, 1);
        let ws = 0; for (const w of v.wheels) if (w.contact) ws = Math.max(ws, Math.abs(w.omega * w.radius)); x *= clamp(1 - (ws - spd * 1.25 - 2) * 0.12, 0.25, 1);       // (spinning them up only burns tyres)
        D.th = D.th === undefined ? x : D.th + clamp(x - D.th, -dt * (far > 0 ? 20 : 9), dt * 9); this.thr = D.th;                 // (squeezed on and off, not flicked)
        v.input.throttle = this.thr; v.input.brake = e < -2.5 ? Math.min(0.5, (-e - 2.5) * 0.12) : 0; v.input.handbrake = !D.on && D.t < 0.12 ? 1 : 0; if (v.input.handbrake) v.input.throttle = 0.3;
      };
    }
    // The slipstream: coming up on somebody on a straight, it doesn't pull out from way back, it tucks in behind them, out of
    // the wind, till it has a run on them - then out, and past. No run, or the straight's nearly done: out for a dive at the
    // brakes. true: stay in behind
    tow(dt, near, me, spd, uni, beside) {
      const R = this.run || (this.run = { q: null, t: 0, in: 0 }), c = spd - near.vr, d = near.gap - near.len; if (R.t > 0) R.t -= dt;
      if (uni || !this.lv.want || this.done || this.easy || this.fills || this.fly > 0 || beside || this.escT > 0 || near.vr < 20 || near.need > 3.2 || d < 0 || d > 60) return false;
      if (R.q === near.q && R.t > 0) return false;           // (out already, on its way by)
      const T = this.T, K = this.line.k; let str = 0; for (; str < 260; str += 10) if (Math.abs(K[pointAt(T, me.s + str, this.p).i]) > 1 / 170) break;
      if (str < 50) return false;
      R.in = R.q === near.q ? R.in + dt : 0; R.q = near.q;
      const pull = 2.5 + 1.1 * Math.max(0, c), last = str < 60 + spd * 1.3 || c > 4;
      if ((d < pull && (c > 1 || R.in > 2.5)) || (last && d < 18)) { R.t = 5; R.in = 0; return false; }
      return true;
    }
    // (which side the next bend's inside is on, for a dive up it: -1 left, 1 right, 0 no bend worth it)
    inside(me, spd) {
      const T = this.T, K = this.line.k, o = this.line.o; let b = 1 / 120, sd = 0;
      for (let a = 8; a < 20 + spd * 2.2; a += 4) { const i = pointAt(T, me.s + a, this.p).i, k = Math.abs(K[i]); if (k > b) { b = k; sd = Math.sign(o[i]); } }
      return sd;
    }
    // (how much there is to playing dirty with that one, 0 to 1: next to nothing for a kart or a motorcycle - it only bounces off,
    // or falls over - all of it for a car on something its own size)
    // (God's own plans need it to win whatever it's in: it goes on as it always has)
    heft(q) { if (this.lv.foul === 1) return 1; const m = this.v.spec.mass; return clamp(clamp((m / (q.m || m) - 0.3) / 0.5, 0, 1) * clamp((m - 250) / 850, 0, 1), 0.04, 1); }
    // The other side of it: a light one looks out for the heavy ones, and gets out of the way. One coming up behind too fast to stop,
    // moving over on it, or drawing up beside its back wheel to turn in: it jinks away across the road while there's room for it, and
    // with none it brakes, so the swing goes by in front of its nose. One dropping back to sit in front of it: round the
    // side it's just left open. Each time it has to spot it first (the better the driver the surer), and that takes a moment
    dodge(dt, h, me, spd) {
      const D = this.jink, u = this.rnd, T = this.T, room = T.W / 2 - this.hw - 0.1;
      if (!h || this.done || this.slip || this.fly > 0.3) { if (D && (D.t -= dt) <= 0) this.jink = null; return D && D.go && !this.done && D.t > 0 ? { lt: D.lt, vt: 1e3 } : null; }
      if (!D || D.q !== h.q) { this.jink = { q: h.q, t: 0.5, wait: 0.12 + 0.3 * u() + (this.lv.wob || 0) * 0.5, sees: u() < (SEES[this.o.level] || SEES.medium), go: false, lt: me.sd }; return null; }
      D.t = 0.5; if (!D.sees || (D.wait -= dt) > 0) return null;
      if (!D.go) { D.go = true; this.dodges = (this.dodges || 0) + 1; }
      const off = me.sd - h.sd, side = Math.abs(off) > 0.25 ? Math.sign(off) : Math.sign(-h.over) || (me.sd > 0 ? -1 : 1), far = h.sd + side * (h.need + 0.9);
      if (h.kind === 'block') { const s = h.over ? -Math.sign(h.over) : side, a = h.sd + s * (h.need + 0.5); D.lt = Math.abs(a) <= room ? a : h.sd - s * (h.need + 0.5); return { lt: clamp(D.lt, -room, room), vt: 1e3 }; }
      if (Math.abs(far) <= room) { D.lt = far; return { lt: far, vt: 1e3, quick: true }; }
      D.lt = side * room;          // (nowhere to go: right to the edge, and on the brakes once it's alongside)
      return { lt: D.lt, vt: h.kind === 'side' ? Math.max(6, h.vr - 6) : 1e3, quick: true };
    }
    // Playing dirty - on you, or on each other. Every few seconds somebody's in reach it thinks about it (foul: how likely it is to go for it): with you
    // coming up behind, it moves over in front of you and stays there, a bit slower than you'd like; with you ahead, it draws
    // up beside your back wheel and turns in - the PIT manoeuvre. Two of them at you at once, at most
    // p: { q: you, sd, gap (+: you're ahead), len, need, vr } or null. Where to be across the road and how fast, or null
    sabotage(dt, p, me, spd, uni) {
      const lv = this.lv, F = this.foul, T = this.T, over = () => { this.dropFoul(); return null; };
      if (!lv.foul || this.fills) return null;
      if (F && (!p || this.done || this.slip || (F.t -= dt) <= 0 || p.vr < 5)) return over();
      if (!F) {
        this.foulT -= dt;
        if (!p || this.done || this.slip || this.t < 4 || this.foulT > 0) return null;
        if (this.o.total && this.dist > this.o.total * 0.8 && p.gap < 0) return null;       // (ahead of you with the flag coming: it goes for the win)
        // (it'll drop back for you; for one of the others only what doesn't cost it the race - a chop across the nose of one
        // right behind, or a tap on one it's fighting for the place)
        const you = p.q.me, block = p.gap < -p.len * 0.7 && p.gap > (you ? -45 : -13) && p.vr > spd - (you ? 9 : 1) && p.vr > 7, pit = !uni && p.gap > -p.len * 0.3 && p.gap < (you ? 20 : 11) && p.vr > 8 && spd > 8 && (you || p.vr > spd - 3);
        if (!block && !pit) return null;
        // (and not one that's at it already: two of them side by side, each dropping back to get at the other's tail, braked each
        // other down to a crawl)
        if (p.q.drv && p.q.drv.foul) return null;
        this.foulT = (6.5 - 4.5 * lv.foul) * (0.7 + 0.6 * this.rnd()) * (you ? 1 : 1.5);
        if ((p.q.on || 0) >= (p.q.me ? 2 : 1) || this.rnd() >= lv.foul * this.heft(p.q)) return null;
        let side = me.sd < p.sd ? -1 : 1; if (Math.abs(p.sd + side * p.need) > T.W / 2 + 0.4) side = -side;
        this.foul = { q: p.q, k: block ? 0 : 1, t: block ? (you ? 7 : 2.5) : you ? 9 : 4, side }; p.q.on = (p.q.on || 0) + 1; this.fouls++;
        return null;
      }
      if (F.k === 0) {
        if (p.gap > -p.len * 0.5 || p.gap < -52) return over();
        if (!p.q.me) return { lt: p.sd, vt: 1e3 };
        return { lt: p.sd, vt: p.gap > -p.len - 7 ? Math.max(6, p.vr * 0.9) : Math.max(7, p.vr * 0.8) };        // (dropping back to you, if you're a way behind)
      }
      if (p.gap > 28 || p.gap < -p.len * 0.6) return over();
      if (F.k === 1) {
        const want = p.len * 0.74, e = p.gap - want;
        if (Math.abs(e) < 1.3 && Math.abs(me.sd - p.sd) < p.need + 0.6 && Math.abs(this.line.k[me.i]) < 0.025) { F.k = 2; F.t = 1.2; }
        return { lt: p.sd + F.side * (e > p.len ? p.need + 0.3 : p.need - 0.1), vt: Math.max(5, p.vr) + clamp(e * 1.4, p.q.me ? -5 : -2, 9) };
      }
      F.push = true; return { lt: p.sd - F.side * p.need * 1.1, vt: p.vr + 7, sharp: true, push: F.side };
    }
    // the things that go wrong by themselves, more of them the worse a driver it is
    mistakes(dt, spd) {
      const lv = this.lv, u = this.rnd;
      if (this.done) { this.slip = null; return; }
      // (a motorcycle doesn't stop dead and back up, hands off the bars: it was off the road before it had. It backs right off for a bit)
      if (this.lull > 0) { this.lull -= dt; return; }
      const stop = (t) => { if (this.v.spec.bike && !this.o.uni) { this.lull = 1.5 + t; this.lullV = Math.max(9, spd * 0.5); } else this.reverse(t); };
      // (at a slow bit, where people do get it wrong - not from 100 mph in the middle of nowhere, nor last with the last one about to go out)
      if (this.onceAt.length && this.t > 3 && !this.peril && this.dist > Math.min(...this.onceAt) && (spd < 17 || this.dist > Math.min(...this.onceAt) + 500)) { this.onceAt = this.onceAt.filter((d) => d > this.dist); stop(1.2 + u()); return; }
      if (this.slip) { this.slip.t -= dt; if (this.slip.t <= 0) this.slip = null; return; }
      this.slipT -= dt;
      if (this.slipT > 0 || this.t < 3 || spd < 2) return;
      this.slipT = this.nextSlip();
      let x = u(), k = 0; for (; k < 3 && x > lv.kinds[k]; k++) x -= lv.kinds[k];
      if (k === 2) stop(1 + 1.8 * u());
      else if (k === 3) this.sulkT = 0.01;
      else this.slip = { k, t: k ? 1.6 + 1.2 * u() : (1 + 0.9 * u()) * (lv.off > 1 ? 1.3 : 0.9), side: u() < 0.5 ? -1 : 1 };
    }
    // up against the back of somebody who's stopped, and getting nowhere: true once it's been that way a second. It used to lean on them for
    // four, any bit of a wriggle counting as getting on, before it backed off to go round. (Not with somebody right behind it)
    nosed(dt, cars, spd) {
      const v = this.v, s = v.spec; let on = false;
      if (cars && spd < 1.6 && this.t > 4 && !this.done && !this.o.uni && !s.noReverse && !(this.fly > 0) && this.t - this.revT > 3) {
        const fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), nose = -(s.bodyFront === undefined ? -2.4 : s.bodyFront), tail = s.bodyRear === undefined ? 2.4 : s.bodyRear;
        for (const q of cars) {
          const dx = q.x - v.px, dz = q.z - v.pz, a = dx * fx + dz * fz, b = Math.abs(dz * fx - dx * fz); if (b > this.hw + q.hw + 0.2) continue;
          if (a > 0 && a - q.hl - nose < 1 && Math.hypot(q.vx, q.vz) < 1) on = q; else if (a < 0 && -a - q.hl - tail < 3) { on = false; break; }
        }
      }
      this.noseT = on ? (this.noseT || 0) + dt : 0; if (this.noseT < 1) return false; this.noseT = 0;
      // (and then round it, by whichever side there's road for, the nearer: straight back in again is what it did)
      const me = this.me, ed = this.T.W / 2 - this.hw, sd = me.sd - (on.x - v.px) * me.tz + (on.z - v.pz) * me.tx, w = on.hw + this.hw + 0.6, c = [sd - w, sd + w].sort((a, b) => Math.max(0, Math.abs(a) - ed) * 9 + Math.abs(a - me.sd) - Math.max(0, Math.abs(b) - ed) * 9 - Math.abs(b - me.sd));
      this.esc = c[0]; this.escT = 5; return true;
    }
    // stop, back up for t seconds, off again
    reverse(t) { if (this.v.spec.noReverse || this.o.uni) return; this.rev = { t, w: 0, st: 0 }; this.reverses++; this.slip = null; }
    backUp(dt, spd) {
      const v = this.v, R = this.rev, vf = v.forwardSpeed; R.w += dt;
      v.input.handbrake = 0; v.input.airAssist = true; this.beta = 0;
      if (R.st === 0) {                    // (stopping)
        // (still steering, and no harder on the brakes than leaves the tyres some for that: it let go of the wheel, and in a bend it went straight off)
        v.input.throttle = 0; v.input.brake = 0.7; if (spd > 4 && this.me) { const p = pointAt(this.T, this.me.s + 4 + spd * 0.5, this.p); v.input.brake = clamp(0.7 - 28 * Math.abs(this.line.k[p.i]), 0.3, 0.7); this.steerTo(p.x - p.tz * this.lane, p.z + p.tx * this.lane, 4 + spd * 0.5, dt); this.beta = 0; } else v.input.steer *= 0.9;
        if (R.w > 16) { this.rev = null; this.revT = this.t; } else if (Math.abs(vf) < 0.7 || (R.w > 6 && Math.abs(vf) < 2.3)) {          // (not before it's all but stopped: it wouldn't go into reverse, and drove off forwards on full lock)
          v.selectReverse(); R.st = 1; R.w = 0; }
      } else if (R.st === 1) {             // (backwards, swinging its nose round towards the road)
        const p = pointAt(this.T, this.me.s + 12 + this.hl, this.p); { const e = this.escT > 0 ? this.esc : 0; this.steerTo(p.x - p.tz * e, p.z + p.tx * e, 8); } v.input.steer = clamp(-v.input.steer * 1.4, -1, 1);
        if (v.spec.rearSteerMax) v.input.rearSteer = 0;
        v.input.throttle = vf > -3.5 ? 0.5 : 0; v.input.brake = 0;
        if (R.w > R.t + 0.6) { R.st = 2; R.w = 0; }
      } else {                             // (stopped again, and into gear)
        v.input.throttle = 0; v.input.brake = 0.8; v.input.steer = 0;
        if (Math.abs(vf) < 0.7 || R.w > 2.5) { v.input.brake = 0; v.selectDrive(); this.rev = null; this.revT = this.t; this.stuckT = 0; this.thr = 0; }
      }
      this.step(dt);
      return this.trouble(dt, false);
    }
    // hits, and getting going again: on its roof or off in the scenery, it's put back on the line where it left it (and is a
    // bit more careful from then on); nose up against something, it backs away first
    trouble(dt, racing) {
      const v = this.v, T = this.T, me = this.me, lv = this.lv, uni = this.o.uni, spd = Math.hypot(v.vx, v.vz), up = 1 - 2 * (v.qx * v.qx + v.qz * v.qz);
      this.hitT -= dt; this.hitV = 0; this.clk += dt;
      // (one reset every 30 s and not one more: on its roof or miles off the course, it waits for it like for anything else. Till then it has to
      // drive, or back, its way out - or lie there. Only God's run for the line, at the very end, doesn't wait)
      const may = this.clk - this.resetAt >= RESET_S || this.fly > 0.3;
      // (a hard landing counts as an impact too, but it isn't hitting anything: that has no place)
      if (v.events.impact > 0.8 && v.events.impactX !== null) {
        this.hitV = v.events.impact; this.bang = Math.max(this.bang || 0, this.hitV);          // (bang: for auto-spectate, which sets it back)
        if (this.hitT <= 0) { this.hits++; if (lv.sulk && this.rnd() < lv.sulk) this.sulkT = 1 + this.rnd(); }
        this.hitT = 1;
      }
      if (!this.hands) { v.events.impact = 0; v.events.impactX = null; }
      if (this.sulkT > 0) { this.sulkT -= dt; if (this.sulkT <= 0 && may) return this.back('gave up'); }
      if (this.aloft) { this.overT = this.stuckT = this.farT = this.hungT = this.turnT = this.offT = 0; this.far = this.dist; return null; }
      const fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy));
      // (rolling about on its side counts as over, whichever way up it happens to be passing: only standing on its wheels again does it start afresh)
      this.overT = up < 0.35 ? this.overT + dt : up > 0.85 && v.wheels.filter((w) => w.contact).length * 2 > v.wheels.length ? 0 : this.overT;
      this.stuckT = racing && spd < 0.6 && this.t > 4 && !this.done && !(this.boxedT > 0) ? this.stuckT + dt : racing ? 0 : this.stuckT;
      // (rolling back down what it can't climb, over and over: no further on than it was, for all its pedalling)
      if (racing && uni && !this.done) { if (this.dist > (this.far === undefined ? -1e9 : this.far) + 1) { this.far = this.dist; this.farT = 0; } else if ((this.farT += dt) > 7 && may) { this.farT = 0; return this.back('stuck'); } }
      // (nor getting any further round, whatever it is that's wrong and however busy it looks - the wheels spinning, rocking to
      // and fro, backing up and driving into the same thing again: one go at backing out of it, and if that's no good, the reset)
      if (!uni && !this.done && this.t > 4 && !(this.boxedT > 0)) {
        if (this.dist > (this.far === undefined ? -1e9 : this.far) + 3 || this.dist < this.far - 40) { this.far = this.dist; this.farT = 0; } else this.farT = (this.farT || 0) + dt;
        // (a motorcycle off in the trees isn't going to back out of them)
        if (this.farT > (v.spec.bike && !uni && Math.abs(this.me.sd) > this.T.W / 2 + 1 ? 2.6 : 6.5) && may) return this.back('stuck');
        // (and some things are plainly hopeless: hung up on its belly with nothing on the wheels that drive it, or propped
        // against something on two of them)
        let F = 0, N = 0; for (let i = v.spec.awd ? 0 : 2; i < v.wheels.length; i++) { F += v.wheels[i].contact ? v.wheels[i].Fz || 0 : 0; N++; }
        const hung = spd < 1 && ((v.bodyContact > 0 && F < 0.3 * v.spec.mass * G * N / v.wheels.length) || up < 0.65);
        this.hungT = hung ? (this.hungT || 0) + dt : Math.max(0, (this.hungT || 0) - 2 * dt);
        if (this.hungT > 1.2 && may) return this.back('stuck');
      }
      this.turnT = fx * me.tx + fz * me.tz < -0.3 ? this.turnT + dt : 0;
      this.offT = Math.abs(me.sd) > T.W / 2 + (uni ? 3.5 : 9) ? this.offT + dt : 0;
      if (up < 0.5 && this.overT > (spd < 2 ? 0.8 : 1.6) && may) return this.back('over');
      // (a long car with next to no steering, most of the way across the road and hardly moving: no turning it round in the width of it. It backs up,
      // swinging its nose round, and goes at it again)
      const cross = racing && !uni && !this.done && !v.spec.bike && !v.spec.tracks && !v.spec.noReverse && (v.spec.maxSteer || 0.5) < 0.3 && spd < 5 && this.t > 4 && fx * me.tx + fz * me.tz < 0.5;
      this.crossT = cross ? (this.crossT || 0) + dt : 0; if (this.crossT > 0.8 && this.t - this.revT > 1.5 && up > 0.6) { this.crossT = 0; this.revT = this.t; this.reverse(2.2); return null; }
      // (and anything turning round in the mud that hasn't got there: back a bit, the nose swinging round the other way, and on again)
      this.uTt = this.uT && racing && spd < 7 && !this.done ? (this.uTt || 0) + dt : 0;
      if (this.uTt > 3.2 && this.t - this.revT > 1.5 && up > 0.6 && !v.spec.noReverse) { this.uTt = 0; this.revT = this.t; this.reverse(2); return null; }
      if (this.offT > 0.8 && may) return this.back('off');
      if (this.turnT > (spd < 3 ? 2.5 : 4) && may) return this.back('turned');
      if (this.stuckT > 1.8 && !(this.fly > 0.3) && this.t - this.revT > (may ? 8 : 3) && !uni && !v.spec.noReverse) { this.revT = this.t; this.reverse(1.6); return null; }
      if (this.stuckT > 4 && may) return this.back('stuck');
      return null;
    }
    // (s till it may have another reset: 0 - it can)
    resetLeft() { return Math.max(0, RESET_S - (this.clk - this.resetAt)); }
    back(why) {
      // (stuck in the same place again: a bit further back each time, for a run at it)
      let s0 = this.me.s; const uni0 = this.o.uni; if (why === 'stuck' && this.ways.length) this.fail();
      this.again = why === 'stuck' && Math.abs(s0 - (this.backS === undefined ? 1e9 : this.backS)) < 60 ? Math.min(6, (this.again || 0) + 1) : 0; if (!this.again) this.backS = s0;
      let run = 15 * Math.min(2, this.again);
      // (and if that's no good either - a mud hole its tyres will never cross - it gets a tow to the other side of it)
      if (this.again > 2) { const n = this.T.n, d = this.T.L / n, sf = this.sf; let k = 0; this.tows = (this.tows || 0) + 1; while (k * d < 200 && (k * d < 25 * this.tows - 12 || sf[(this.me.i + k) % n] === 4)) k++; run = -(k * d + 4); this.again = 0; this.backS = undefined; }
      // (a climb a unicycle couldn't get up: to the top of it)
      if (uni0 && why === 'stuck') { const n = this.T.n, d = this.T.L / n; let k = 0, b = 0; for (; k * d < 14; k++) if (this.hh[(this.me.i + k) % n] > this.hh[(this.me.i + b) % n] + 0.02) b = k; run = -(b * d + (b ? 0.5 : 6)); }
      // (God, behind: put down again further on, most of the way up to them, and on the move)
      const G1 = this.goal && !this.goal.wait && !this.done && this.goal.err > 12 ? this.goal : null; if (G1) run = -Math.min(G1.err - 8, 160);
      // (never on top of somebody: further back till there's room)
      for (let k = 0; k < 15; k++) { const q = pointAt(this.T, s0 - run, this.p); if (!this.cars.some((c) => {
        const dx = q.x - c.x, dz = q.z - c.z, l = Math.hypot(dx, dz), w = Math.hypot(c.vx || 0, c.vz || 0); if (l < this.hl + c.hl + 0.8) return true;
        return w > 8 && l < w * 1.3 && (dx * c.vx + dz * c.vz) > 0.8 * l * w && !(c.up > this.top);          // (nor right in front of somebody on their way there)
      })) break; run += 3; }
      s0 -= run; this.dist -= run; this.far = this.dist; this.farT = 0; this.hungT = 0; this.push = run ? 12 : 0;
      const p = pointAt(this.T, s0, this.p);
      this.resetAt = this.clk; this.resets++; if (why === 'over' || why === 'off') { this.trust = Math.max(0.5, this.trust * 0.92); this.spills = (this.spills || 0) + 1; }
      this.place(p.x, p.z, p.tx, p.tz);
      this.lane = 0; this.prevS = ((s0 % this.T.L) + this.T.L) % this.T.L; this.t = Math.max(this.t, 4.1); this.thr = 0; this.rev = null; this.slip = null; this.sulkT = 0; this.turnT = 0;
      this.v.selectDrive();
      if (G1) { const v = this.v, q = clamp(G1.v, 8, 30); v.vx = p.tx * q; v.vz = p.tz * q; for (const w of v.wheels) w.omega = q / w.radius; this.fly = Math.max(this.fly, 0.5); }
      return why;
    }
    pedals(dt, vt, spd, air, uni) {
      const v = this.v, lv = this.lv, e = vt - spd, mud0 = !!this.sf && this.sf[this.me.i] === 4, mudN = mud0 && lv.corner > 0.55 && Math.abs(this.beta || 0) < 0.3;
      // (going nowhere, up a bank or in a mud hole: more gas, whoever's driving)
      this.slowT = spd < 3 && e > 1 && !air ? Math.min(3, (this.slowT || 0) + dt) : Math.max(0, (this.slowT || 0) - 2 * dt);
      this.push = (this.push || 0) - dt; const gas = this.push > 0 || (uni && lv.gas > 0.7) ? 1 : lv.gas + (1 - lv.gas) * clamp(this.slowT - 1, 0, 1);
      // (its foot's down till it's as fast as it dares, then it lifts, and is back on it as soon as it's lost a bit: nobody
      // holds a car at one speed with a steady half throttle)
      // (es: how much there is to go, steadied - what it dares flickers by a mile an hour from one moment to the next, and its foot flickered with
      // it. Well over, it's believed at once)
      // (nim: a kart, a mower: light and short, round before a slow foot's moved. Theirs stays quick)
      const nim = v.spec.wheelbase < 1.4 && !v.spec.bike;
      this.es = this.es === undefined || e < -1.2 || Math.abs(e - this.es) > 6 ? e : this.es + (e - this.es) * Math.min(1, dt * (nim ? 14 : 5)); const es = this.es;
      if (es < -0.2) this.go1 = false; else if (es > 0.35 + 0.6 * this.me1.band) this.go1 = true;
      // (acc: what flat out does to its speed, m/s2 - the ones with far more power than they weigh are there in a blink, and flat
      // out, then off it, then flat out again only rocks them back and forth: those squeeze it on, by how far there is to go)
      if (!air && spd > 2 && dt > 0) { if (this.thr > 0.3) this.acc += (clamp((spd - this.spd0) / dt / this.thr, 0, 30) - this.acc) * Math.min(1, dt * (nim ? 3 : 1.5)); } this.spd0 = spd;
      v.keen = this.paved && !this.done ? lv.gear || 0 : 0;
      let thr = uni ? clamp(0.25 + e * 0.5, 0, gas) : this.go1 ? gas * clamp(0.15 + (es + 0.3) / (this.acc * 0.5), 0.15, 1) : nim ? 0.1 : clamp(0.45 + (es + 0.2) * 0.5, 0.1, 0.45), brk = 0;
      // (the brakes the same: on once it's properly over, a steady push by how much, and off when it's down to it - not let go and stabbed at
      // again each time what it dares moved by a hair. eb: how much it's over, steadied; far over, it's believed at once)
      this.eb = this.eb === undefined || uni || Math.abs(e - this.eb) > 5 ? e : this.eb + (e - this.eb) * Math.min(1, dt * (e < this.eb ? 18 : nim ? 12 : 7)); const eb = this.eb;
      if (eb < -0.75) this.slowing = true; else if (eb > -0.4 || e > 0.2) this.slowing = false;
      if (uni ? e < -0.8 : this.slowing) brk = Math.min(uni ? 1 : 0.35 + 0.65 * lv.brake, Math.max(0.04, (-eb + 0.1) * (v.spec.bike && !uni ? 0.42 : 0.22)));
      // (no traction control: it feels the driven tyres go and eases off)
      if ((v.spec.noTC || v.tcMode === 3) && this.sf[this.me.i] !== 4 && !(this.noTc > 0)) {
        let rho = 0; for (const w of v.wheels) if (w.contact && Math.abs(w.omega * w.radius) > spd + 1) rho = Math.max(rho, w.rho);
        this.rho = (this.rho || 0) + (rho - (this.rho || 0)) * Math.min(1, dt * 6); if (this.rho > 2.5) thr *= clamp(1 - (this.rho - 2.5) * 0.15, 0.45, 1);
      }
      // (and cornering hard, the tyres haven't the grip left for all the gas as well)
      this.useS = (this.useS || 0) + (this.use - (this.useS || 0)) * Math.min(1, dt * (nim ? 60 : 4));
      if (mudN && spd < 9 && e > 0) thr = gas; else if (this.useS > 0.6 && !uni && spd > 4) thr *= clamp((lv.exit || 1.35) - 0.6 * this.useS, 0.35, 1);
      // (on the gas its front's light, a short one's most of all, and it goes straight on: wanting to turn and not turning, it lets the front down again)
      if (this.nose && !uni && spd > 6) { let F = 0; for (let i = 0; i < 2; i++) F += v.wheels[i].contact ? v.wheels[i].Fz || 0 : 0; const need = clamp((this.ask || 0) * spd * spd / 6, 0, 1), l = this.nl = (this.nl || 0) + (clamp(1 - F / (v.spec.mass * G * 0.3), 0, 1) - (this.nl || 0)) * Math.min(1, dt * 5); thr *= clamp(1 - need * (this.short > 0.25 ? 1.3 * this.short : 0) - need * l, 0.1, 1); }
      if (!uni && !air && spd > 4) {
        // (the front coming up under power: it eases off before it's standing on its back wheels; and sliding or swinging round already, no more gas on top)
        let F = 0; for (let i = 0; i < 2; i++) F += v.wheels[i].contact ? v.wheels[i].Fz || 0 : 0;
        this.lite += (clamp(F / (v.spec.mass * G * (v.spec.frontWeight || 0.5) * 0.4), 0, 1) - this.lite) * Math.min(1, dt * (nim ? 12 : 5)); thr *= 0.3 + 0.7 * this.lite;
        if (spd > 5) thr *= clamp(1 - (Math.abs(this.beta || 0) + 0.25 * Math.abs(v.wy) - 0.35) * 2.5, 0.25, 1);
      }
      // (nothing else to stop the wheels running away then: it feathers the gas - spinning them flat out in mud only swings the back round)
      if (this.noTc > 0 && !uni) { let rim = 0; for (const w of v.wheels) rim = Math.max(rim, Math.abs(w.omega * w.radius)); thr *= clamp(1 - (rim - spd - RIM) * 0.12, 0.12, 1); }
      // (turning round in the mud: gently does it. Spinning, the back wheels have no hold sideways and the front ones just plough straight on)
      if (this.uT && mud0 && !uni) { let rim = 0; for (const w of v.wheels) rim = Math.max(rim, Math.abs(w.omega * w.radius)); thr = Math.min(thr, clamp(0.55 + (4.5 - spd) * 0.3, 0, 1)) * clamp(1 - (rim - spd - 1.2) * 0.35, 0.03, 1); }
      // (and in the mud with the back coming round: only as much wheelspin as leaves it some hold sideways. One that can't turn its front wheels far enough
      // to catch it - a land-speed car's ten degrees - went round and round on the spot)
      if (mud0 && !uni && !air && !v.spec.bike && !v.spec.tracks && spd > 1) {
        const s = v.spec, rx = 1 - 2 * (v.qy * v.qy + v.qz * v.qz), rz = 2 * (v.qx * v.qz - v.qy * v.qw), side = Math.abs(v.vx * rx + v.vz * rz) / Math.max(2, spd), over = clamp((side - 0.06) / 0.2, 0, 1) * clamp((0.45 - (s.maxSteer || 0.5)) / 0.2, 0, 1);
        if (over > 0) { let rim = 0; for (const w of v.wheels) rim = Math.max(rim, Math.abs(w.omega * w.radius)); thr *= clamp(1 - (rim - spd - RIM * (1 - 0.8 * over)) * 0.25 * over, 0.04, 1); }
      }
      if (Math.abs(this.beta) > 0.35 && spd > 5) { thr *= 0.5; brk = Math.min(brk, 0.2); }
      // (leant over, a bike's tyres have only so much left for the brakes: on loose ground by how far over it is right now)
      if (brk > 0 && v.spec.bike && !uni) { const u = Math.max(this.useS, this.sf[this.me.i] ? 0.9 * Math.tan(Math.min(1.3, Math.abs(v.lean || 0))) * G / this.lat : 0); brk *= Math.sqrt(clamp(1 - u * u, 0.04, 1)); }
      // (no ABS: it feels a wheel lock and lets it roll again)
      if (brk > 0 && v.spec.noABS && !uni && spd > 4) {
        let q = 1; for (const w of v.wheels) if (w.contact && w.Fz > 200) q = Math.min(q, Math.abs(w.omega * w.radius) / spd);
        this.bk = clamp(this.bk + (q < 0.85 ? -dt * 7 : dt * 1), 0.08, 1); brk *= this.bk;
      } else this.bk = Math.min(1, this.bk + dt);
      const quick = nim || mudN || this.rho > 2.5 || brk > 0 || e < -0.8 || this.noTc > 0 || this.lite < 0.4 || Math.abs(this.beta || 0) > 0.3 || this.nl > 0.6;
      this.thr += clamp(thr - this.thr, -dt * (quick ? 9 : 2.5), dt * (nim || mudN ? 4 : 3));
      // (off the ground over a bump it keeps its foot in; only a real jump has it ease off, and back on as it lands)
      this.airT = air ? (this.airT || 0) + dt : 0; if (this.airT > (nim ? 0.12 : 0.3)) this.thr = Math.max(Math.min(this.thr, 0.3), this.thr - dt * 4);
      // (a foot: hard on in a fifth of a second, eased off in a third)
      const b0 = air || uni ? brk : this.brk || 0; this.brk = air ? 0 : b0 + clamp(brk - b0, -dt * (v.spec.noABS && this.bk < 0.9 ? 8 : 3), dt * (e < -3 ? 12 : 7));
      v.input.throttle = this.thr; v.input.brake = this.brk; v.input.handbrake = 0;
    }

    // ---- the drag strip (down -z in its lane at x, the start line at z = 0)
    // staged and waiting (ready: the lights are about to go - on the launch control, the engine up)
    stage(dt, ready) {
      const v = this.v, x = v.px, z = v.pz, on = ready && !v.spec.electric;
      v.park = false; if (v.gear < 1) v.selectDrive();
      v.input.steer = 0; v.input.brake = on ? 0 : 1; v.input.handbrake = on ? 1 : 0;
      v.input.throttle = on && (v.launchHold || v.spec.jet) ? this.lv.strip : 0;
      this.still(dt, x, z);
    }
    // down the strip in its lane, and stopped at the far end once it's past the finish
    strip(dt, laneX, finish) {
      const v = this.v, spd = Math.hypot(v.vx, v.vz), la = 12 + spd * 0.7;
      this.steerTo(laneX, v.pz - la, la);
      v.input.handbrake = 0;
      const past = -v.pz > finish + 4;
      if (past) {
        this.thr = 0; v.input.throttle = 0; v.input.brake = spd > 45 && v.spec.chuteCdA ? 0.25 : 0.6;
        if (v.spec.chuteCdA && !v.chuteOut && spd > 40) v.toggleChute();
      } else {
        // (floored, short of lighting the tyres up for good)
        let rho = 0; for (const w of v.wheels) if (!w.front && w.contact) rho = Math.max(rho, w.rho);
        let t = this.lv.strip * (this.lift || 1); if (v.spec.noTC && rho > 2.5) t *= 0.75; if (Math.abs(this.beta) > 0.12) t *= 0.5;
        this.thr = t; v.input.throttle = t; v.input.brake = 0;
      }
      this.step(dt);
    }
    warmTyres() { for (const w of this.v.wheels) { const t = w.tire; w.temp = w.front ? 35 : 32 + Math.max(0, (t.warmT || 55) - 32) * this.lv.warm; } }
    reaction(u) { return this.lv.rt[0] + (this.lv.rt[1] - this.lv.rt[0]) * u; }
  }

  // The Mower Track's oval as a centre line like the others' (points every ~2 m, from the start / finish line on)
  function ovalLine(M) {
    const r = M.R, L = 4 * M.SL + 2 * Math.PI * r, n = Math.round(L / 2), x = new Float64Array(n), z = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      let t = (k * L / n + M.SL) % L;
      if (t < 2 * M.SL) { x[k] = r; z[k] = M.SL - t; }
      else if ((t -= 2 * M.SL) < Math.PI * r) { const a = t / r; x[k] = r * Math.cos(a); z[k] = -M.SL - r * Math.sin(a); }
      else if ((t -= Math.PI * r) < 2 * M.SL) { x[k] = -r; z[k] = -M.SL + t; }
      else { t -= 2 * M.SL; const a = Math.PI + t / r; x[k] = r * Math.cos(a); z[k] = M.SL - r * Math.sin(a); }
    }
    const T = { n, L, W: M.W, x, z, s: new Float64Array(n + 1), tx: new Float64Array(n), tz: new Float64Array(n), R: new Float64Array(n) };
    for (let k = 0; k <= n; k++) T.s[k] = k * L / n;
    for (let k = 0; k < n; k++) {
      const a = (k - 1 + n) % n, b = (k + 1) % n, dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz) || 1;
      T.tx[k] = dx / l; T.tz[k] = dz / l;
      T.R[k] = Math.abs(z[k]) > M.SL + 0.01 ? r : 1e4;         // (+: turning left - it's run anticlockwise)
    }
    return T;
  }

  const API = { Driver, bunch, LEVELS, racingLine, measure, track, pointAt, ovalLine };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.HCCpu = API;
})(typeof self !== 'undefined' ? self : this);
