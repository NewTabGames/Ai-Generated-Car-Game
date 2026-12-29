// Whole elimination races without the game, as it runs them: one left at the end, and with a God in it, whatever it's driving,
// that's the one. And two that used to throw themselves off road courses: the Couch Car and the Blue Bird. Env: PART=k/n
// Run: node test/cpu-knockout-test.js
const W = require('../src/worldgen.js'), V = require('../src/vehicle.js'), C = require('../src/cpu.js'), CUP = require('../src/cup.js');
let bad = 0; const ok = (c, t) => { console.log(c ? 'ok  ' : 'BAD ', t); if (!c) bad++; }, DT = 1 / 60;
const road = (seed, twist, surf) => { W.setRoad({ surf: surf || 'street', len: 'short', laps: 1, twist: twist || 'mixed', width: 'normal', hills: 'rolling', seed }); W.setMap('road'); };
const defOf = (id) => { const D = V.CARS[id]; return !D ? { spec: V.SPEC } : D.make ? D.make() : D; };
function field(list, end) {
  const F = [], T = W.track; let s = -10;
  list.forEach(([id, level], k) => {
    const def = defOf(id), o = { k, id, level, fin: 0, out: 0, rv: { prey: true, god: level === 'god' } }; let rs = 7 + k * 31; for (let i = 0; i < 5; i++) rs = rs * 16807 % 2147483647;
    const v = o.v = new V.Vehicle({ C: W.C, ground: W.ground, collidersNear: (x, z, r, c, b) => { if (o.d && o.d.thru) c.length = b.length = 0; else W.collidersNear(x, z, r, c, b); for (const f of F) if (f.k > o.k && !f.out && f.box && !(f.box.up > o.box.h || o.box.up > f.box.h) && Math.hypot(f.box.x - x, f.box.z - z) < r + 8) b.push(f.box); } }, JSON.parse(JSON.stringify(def.spec)));
    v.setTransmission('auto'); v.setTires(def.spec.frontTire || V.SPEC.frontTire, def.spec.rearTire || V.SPEC.rearTire); v.applySpec(); v.tcMode = 1;
    const d = o.d = new C.Driver(W, v, { level, T, Vehicle: V.Vehicle, total: end, aLat: def.kbLat, rnd: () => (rs = rs * 16807 % 2147483647) / 2147483647 }); o.rv.drv = d;
    const lat = k & 1 ? 2 : -2, g = C.pointAt(T, s, {}); d.place(g.x - g.tz * lat, g.z + g.tx * lat, g.tx, g.tz); if (k & 1) s -= 11; v.selectDrive(); F.push(o); box(o); d.go();
  });
  return F;
}
function box(f) {
  const v = f.v, q = v.spec, fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), l = Math.hypot(fx, fz) || 1, zc = (q.bodyFront + q.bodyRear) / 2, hl = (q.bodyRear - q.bodyFront) / 2;
  Object.assign(f.rv, { up: (f.d && f.d.up) || 0, tall: q.cgHeight + q.bodyTop, solid: q.solid, clear: q.clear, fx: fx / l, fz: fz / l, x: v.px, z: v.pz, vx: v.vx, vz: v.vz, hw: q.bodyHalfW, hl, cda: V.Vehicle.cdaOf(q) });
  Object.assign(f.box || (f.box = { ghost: true }), { x: v.px - fx / l * zc, z: v.pz - fz / l * zc, up: f.rv.up, solid: q.solid, clear: q.clear, hx: q.bodyHalfW, hz: hl, c: fz / l, s: fx / l, vx: v.vx, vz: v.vz, m: q.mass, jx: 0, jz: 0, zc, h: q.cgHeight + q.bodyTop });
}
function knockout(list, out) {
  const T = W.track, laps = CUP.elimLaps(list.length, out, 0), end = laps * T.L, F = field(list, end); let round = 0, seq = 0, t = 0;
  for (; t < 420 && F.filter((f) => !f.out).length > 1; t += DT) {
    const A = F.filter((f) => !f.out); C.bunch(A.filter((f) => f.level !== 'god' && !f.fin).map((f) => f.d), -Infinity);
    for (const f of A) {
      if (f.level === 'god') { const O = A.filter((q) => q !== f && q.level !== 'god' && !q.fin).sort((a, b) => b.d.dist - a.d.dist), my = f.d.dist; f.d.hunt(DT, f.fin || !O.length ? null : { ko: out, cut: (round + 1) * T.L - my, gap: O[0].d.dist - my, v: Math.hypot(O[0].v.vx, O[0].v.vz), left: Math.max(1, end - O[0].d.dist), gaps: O.map((q) => q.d.dist - my), vs: O.map((q) => Math.hypot(q.v.vx, q.v.vz)), ds: O.map((q) => q.d) }); }
      f.d.race(DT, A.filter((q) => q !== f).map((q) => q.rv)); for (const q of A) if (q.k > f.k && (q.box.jx || q.box.jz)) { q.v.pushAt(-q.box.jx, -q.box.jz, q.box.cx, q.box.cz); q.v.events.impact = 0; q.box.jx = q.box.jz = 0; } box(f);
      if (!f.fin && f.d.dist >= end) { f.fin = t; f.d.done = true; }
    }
    const go = CUP.elimCheck(F.map((f) => ({ dist: f.d.dist, fin: f.fin, out: f.out })), round, T.L, out, 0); if (go) { round++; for (const i of go) F[i].out = ++seq; }
  }
  return { t, left: F.filter((f) => !f.out), F: F.slice().sort((a, b) => a.out - b.out) };
}
const J = [
  ...[['golf', 1, 'mixed'], ['prius', 2, 'flowing'], ['mower', 3, 'technical'], ['sandcrawler', 4, 'mixed']].map(([id, seed, tw]) => () => { road(seed * 41, tw); const R = knockout([['hellcat', 'hard'], ['gtr', 'impossible'], [id, 'god'], ['ram', 'hard'], ['chevelle', 'medium']], 1); ok(R.left.length === 1 && R.left[0].id === id, `God in a ${id} against four: last one left after ${R.t.toFixed(0)} s (out: ${R.F.filter((f) => f.out).map((f) => f.id).join(', ')})`); }),
  () => { road(777, 'flowing'); const R = knockout([['hellcat', 'hard'], ['gtr', 'hard'], ['viper', 'hard'], ['demon', 'hard'], ['ram', 'medium']], 2); ok(R.left.length === 1 && R.t < 200, `no God, two at a time: ${R.left.map((f) => f.id)} left after ${R.t.toFixed(0)} s`); },
  ...['couch', 'bluebird'].map((id) => () => { let n = 0, txt = []; for (const [seed, tw] of [[4242, 'mixed'], [11, 'flowing'], [77, 'technical']]) for (const l of ['hard', 'impossible']) { road(seed, tw); const F = field([[id, l]], W.track.L), f = F[0]; let t = 0; for (; t < 150 && f.d.dist < W.track.L; t += DT) f.d.race(DT, null); n += f.d.resets; txt.push(t.toFixed(0) + ' s'); } ok(n <= 1, `the ${id} round six laps of road courses: ${n} resets (${txt.join(', ')})`); }),
];
const [k, n] = (process.env.PART || '0/1').split('/').map(Number); J.forEach((f, i) => { if (i % n === k) f(); });
console.log(bad ? bad + ' failed' : 'knockouts: all good'); process.exit(bad ? 1 : 0);
