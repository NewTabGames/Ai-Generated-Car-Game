// The auto-spectate's camera crew (src/director.js), filming real laps: never under the ground or in a tree, the car in sight and in the
// picture, smooth between the cuts, and a good mix of shots. Run: node test/director-test.js
const W = require('../src/worldgen.js'), V = require('../src/vehicle.js'), C = require('../src/cpu.js'), { Director, SHOTS } = require('../src/director.js');
let bad = 0; const ok = (c, t) => { console.log(c ? 'ok  ' : 'BAD ', t); if (!c) bad++; }, G = {}, ground = (x, z) => { W.ground(x, z, G); return G.h; }, _c = [], _b = [], dt = 1 / 60;
const solid = (x, z, r) => { W.collidersNear(x, z, r + 2, _c, _b); return _c.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r) || _b.some((b) => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.c - dz * b.s) < b.hx + r && Math.abs(dx * b.s + dz * b.c) < b.hz + r; }); };
const trunk = (x, z, r) => { W.collidersNear(x, z, r + 2, _c, _b); return _c.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r && W.leaves(c.x, ground(c.x, c.z), c.z, c.x, ground(c.x, c.z) + 9, c.z) > 0); };      // (a tree's: not a bale)
function covered(P, c) {
  const dx = P.tx - P.px, dy = P.ty - P.py, dz = P.tz - P.pz, l = Math.hypot(dx, dy, dz), h = Math.hypot(dx, dz), rx = -dz / h, rz = dx / h, ux = -dx / h * dy / l, uy = h / l, uz = -dz / h * dy / l, a = Math.tan(P.fov / 114.6), D = 0.6 * Math.hypot(c.x - P.px, c.y - P.py, c.z - P.pz); let hit = 0, all = 0;
  for (let i = -5; i <= 5; i++) for (let j = -3; j <= 3; j++) {
    const r = i / 5 * a * 1.6, u = j / 3 * a, vx = dx / l + rx * r + ux * u, vy = dy / l + uy * u, vz = dz / l + rz * r + uz * u, x1 = P.px + vx * D, y1 = P.py + vy * D, z1 = P.pz + vz * D; all++; if (W.leaves(P.px, P.py, P.pz, x1, y1, z1) > 0.15) { hit++; continue; }
    // (the ground at the bottom of the picture is only the ground: a hill's what comes up to where the car is, or higher)
    let m = false; for (let k = 1; k <= 12 && !m; k++) { const s = k / 12, x = P.px + vx * D * s, z = P.pz + vz * D * s, y = P.py + vy * D * s; if ((j >= 0 && ground(x, z) > y) || (D * s < 8 && y < ground(x, z) + 4 && trunk(x, z, 0.02))) m = true; } if (m) hit++;
  }
  return hit / all;
}
for (const [name, set, id, op] of [['forest', () => { W.setOffroad({ biome: 'forest', len: 'short', twist: 'mixed', width: 'normal', jumps: 'some', whoops: 'some', laps: 1, seed: 4242 }); W.setMap('offroad'); }, 'gtr'], ['road course', () => { W.setRoad({ surf: 'street', len: 'short', laps: 1, twist: 'mixed', width: 'normal', hills: 'rolling', seed: 21 }); W.setMap('road'); }, 'superbike', 'street'], ['mountain', () => { W.setOffroad({ biome: 'mountain', len: 'short', twist: 'technical', width: 'normal', jumps: 'some', whoops: 'some', laps: 1, seed: 11 }); W.setMap('offroad'); }, 'diesel', 'built'], ['mower track', () => W.setMap('mowwind'), 'mower', 'fx']]) {
  set(); const T = W.track, F = []; let rs = 5; const rnd = () => (rs = rs * 16807 % 2147483647) / 2147483647, D = new Director(rnd);
  for (const back of [8, 20]) { const Q = V.CARS[id], def = Q.make ? Q.make(op) : Q, v = new V.Vehicle({ C: W.C, ground: W.ground, collidersNear: W.collidersNear }, JSON.parse(JSON.stringify(def.spec))); v.setTransmission('auto'); v.applySpec(); v.tcMode = 1; const d = new C.Driver(W, v, { level: back === 8 ? 'medium' : 'hard', T, Vehicle: V.Vehicle, aLat: def.kbLat, rnd }), g = C.pointAt(T, -back, {}); d.place(g.x, g.z, g.tx, g.tz); v.selectDrive(); d.go(); const s = v.spec; F.push({ v, d, q: { id: back, len: s.bodyRear - s.bodyFront || 4.8, high: s.bodyTop - s.bodyBottom || 1.2, mid: (s.bodyTop + s.bodyBottom) / 2 || 0 } }); }
  const pose = ({ v, d, q }) => { const fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), l = Math.hypot(fx, fz) || 1; return Object.assign(q, { x: v.px, y: v.py, z: v.pz, vx: v.vx, vy: v.vy, vz: v.vz, fx: fx / l, fz: fz / l, s: d.me.s, slip: 0, air: v.wheels.every((w) => !w.contact) }); };
  let P = null, under = 0, hid = 0, inTree = 0, jerk = 0, off = 0, small = 0, n = 0, cuts = 0, far = 0, wideN = 0, near = 0, closeN = 0, run = 0, runs = 0, leaf = 0, lrun = 0, lmax = 0, cov = 0, crun = 0, cmax = 0, looks = 0; const covShot = {}; const shots = {};
  for (let t = 0; t < 75; t += dt) {
    for (const f of F) f.d.race(dt, null); const c = pose(F[0]), o = { ground, solid, trunk, leaves: process.env.NOLEAF ? undefined : W.leaves, path: (s) => C.pointAt(T, s, {}), W: T.W, cars: [pose(F[1])], fov: 60 }, was = P && Object.assign({}, P), wc = [c.x - (F[0].lx || c.x), c.z - (F[0].lz || c.z)]; F[0].lx = c.x; F[0].lz = c.z;
    P = D.update(dt, c, o); n++; if (P.cut) cuts++; shots[P.shot] = (shots[P.shot] || 0) + dt;
    { const l = Math.hypot(P.px - c.x, P.py - c.y, P.pz - c.z), cl = !!SHOTS[P.shot].close; if (cl) { near += l; closeN++; } else { far += l; wideN++; } if (P.cut) { run = cl ? run + 1 : 0; runs = Math.max(runs, run); } } if (P.py < ground(P.px, P.pz) + 0.05) under++; if (P.py < ground(P.px, P.pz) + 5 && solid(P.px, P.pz, 0.05)) inTree++;
    for (let k = 1; k < 9; k++) { const u = k / 9; if (ground(P.px + (c.x - P.px) * u, P.pz + (c.z - P.pz) * u) > P.py + (c.y + c.high * 0.6 - P.py) * u) { hid++; break; } }
    { const e = W.leaves(P.px, P.py, P.pz, c.x, c.y + c.mid, c.z) > 0.25; if (e) { leaf++; lrun += dt; lmax = Math.max(lmax, lrun); } else lrun = 0; }
    // (and the whole picture: how much of it is a hill, a trunk or leaves a lot nearer than the car)
    if (n % 6 === 0) { looks++; const e = covered(P, c) > 0.34; if (e) { cov++; crun += 6 * dt; cmax = Math.max(cmax, crun); covShot[P.shot] = (covShot[P.shot] || 0) + 1; } else crun = 0; }
    // (how far it moved over and above the car's own going along; and how far off the middle of the picture the car is, and how big in it)
    if (was && !P.cut) { const r = D.S && SHOTS[P.shot].ride, m = r ? Math.hypot(P.px - was.px - wc[0], P.pz - was.pz - wc[1]) : Math.hypot(P.px - was.px, P.pz - was.pz); jerk = Math.max(jerk, m, Math.abs(P.py - was.py) - 0.25); }
    const a = [P.tx - P.px, P.ty - P.py, P.tz - P.pz], b = [c.x - P.px, c.y + c.mid - P.py, c.z - P.pz], la = Math.hypot(...a), lb = Math.hypot(...b), an = Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / la / lb)) * 57.3; if (an > P.fov * 0.55) off++; if (c.len / lb / (2 * Math.tan(P.fov / 114.6)) < 0.045) small++;
  }
  console.log('== ' + name + ', ' + id + ': ' + cuts + ' cuts, ' + Object.entries(shots).map(([k, s]) => k + ' ' + s.toFixed(0)).join(', '));
  ok(!under, `never under the ground (${under})`); ok(inTree / n < 0.004, `not in a tree or a wall (${(100 * inTree / n).toFixed(1)}%)`); ok(hid / n < 0.05, `the car in sight (behind a hill ${(100 * hid / n).toFixed(1)}% of the time)`); ok(off / n < 0.01, `and in the picture (${(100 * off / n).toFixed(1)}% out of it)`); ok(small / n < 0.05, `big enough to see (${(100 * small / n).toFixed(1)}% tiny)`);
  ok(leaf / n < 0.06 && lmax < 1.2, `not behind the leaves (${(100 * leaf / n).toFixed(1)}% of the time, ${lmax.toFixed(1)} s at the longest)`);
  ok(cov / looks < 0.03 && cmax < 0.75, `and the picture not half covered (${(100 * cov / looks).toFixed(1)}% of the time, ${cmax.toFixed(1)} s at the longest${cov ? ': ' + Object.keys(covShot).map((k) => k + ' ' + covShot[k]).join(', ') : ''})`);
  ok(far / wideN > 2.8 * F[0].q.len + 6, `the wide ones well back from it, to take in the rest (${(far / wideN).toFixed(0)} m on average)`);
  ok(closeN / n > 0.08 && closeN / n < 0.4 && runs < 2, `close-ups in between, ${(100 * closeN / n).toFixed(0)}% of the time, never two running`); ok(near / closeN < 1.7 * F[0].q.len + 1, `and right by it (${(near / closeN).toFixed(1)} m)`);
  ok(jerk < 0.47, `smooth between cuts (${jerk.toFixed(2)} m in a frame at most)`); ok(Object.keys(shots).length >= 6 && cuts > 8 && cuts < 26, `${Object.keys(shots).length} kinds of shot`);
}
console.log(bad ? bad + ' failed' : 'director: all good'); process.exit(bad ? 1 : 0);
