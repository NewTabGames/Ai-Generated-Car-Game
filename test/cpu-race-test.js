// The CPUs racing each other, whole races without the graphics: nobody's hopeless in what they drive (the Challengers, the
// motorcycles, the diesels, the scooter all keep up), the field stays together, the Sandcrawler's passed, and God sits in
// the pack without any help and still wins, whatever it's in.
const W = require('../src/worldgen.js'), V = require('../src/vehicle.js'), C = require('../src/cpu.js');
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
W.setOffroad({ biome: 'forest', len: 'short', twist: 'mixed', width: 'normal', jumps: 'some', whoops: 'some', laps: 1, seed: 4242 }); W.setMap('offroad');
const T = W.track, dt = 1 / 60;
// (how deep two footprints are in each other, m; less than 0: apart)
const corners = (b) => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([i, j]) => [b.x + i * b.hx * b.c + j * b.hz * b.s, b.z - i * b.hx * b.s + j * b.hz * b.c]);
function inside(a, b) { let m = 1e9; for (const q of [a, b]) for (const [x, z] of [[q.c, -q.s], [q.s, q.c]]) { const A = corners(a).map((k) => k[0] * x + k[1] * z), B = corners(b).map((k) => k[0] * x + k[1] * z); m = Math.min(m, Math.min(Math.max(...A), Math.max(...B)) - Math.max(Math.min(...A), Math.min(...B))); } return m; }
function race(list, tmax) {
  const F = [], end = T.L; let s = -10;
  list.forEach((e, k) => {
    const [id, op, l] = e, D = V.CARS[id], def = !D ? { spec: V.SPEC } : D.make ? D.make(op) : D, o = { k, id, l, fin: 0, fly: 0, off: 0, place: {} };
    const w = { C: W.C, ground: W.ground, collidersNear: (x, z, r, c, b) => { if (o.d && o.d.thru) c.length = b.length = 0; else W.collidersNear(x, z, r, c, b); for (const f of F) if (f.k > k && !(f.box.up > o.box.h || o.box.up > f.box.h) && Math.hypot(f.box.x - x, f.box.z - z) < r + 8 + Math.max(0, f.box.hz - 4)) b.push(f.box); } };
    const v = o.v = new V.Vehicle(w, JSON.parse(JSON.stringify(def.spec))); v.setTransmission('auto'); const c = id === 'sandcrawler' ? null : V.OFFROAD_PKG(id, def.cls, null); if (c && V.TIRES[c.front] && V.TIRES[c.rear]) v.setTires(c.front, c.rear); v.applySpec(); v.tcMode = 1;
    let rs = 7 + k * 31; for (let i = 0; i < 5; i++) rs = rs * 16807 % 2147483647;
    o.d = new C.Driver(W, v, { level: l, T, biome: 'forest', Vehicle: V.Vehicle, aLat: def.kbLat, total: end, rnd: () => (rs = rs * 16807 % 2147483647) / 2147483647 });
    const q = v.spec; if (k) s -= 9 + (q.bodyRear - q.bodyFront) / 2 + (F[k - 1].v.spec.bodyRear || 2.4); const g = C.pointAt(T, s, {}); o.d.place(g.x, g.z, g.tx, g.tz); v.selectDrive(); o.rv = { prey: true, god: l === 'god' }; o.box = { ghost: true }; F.push(o); box(o);
  });
  function box(f) {
    const v = f.v, q = v.spec, fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), l = Math.hypot(fx, fz) || 1, a = q.bodyFront === undefined ? -2.4 : q.bodyFront, b = q.bodyRear === undefined ? 2.4 : q.bodyRear, zc = (a + b) / 2, hl = (b - a) / 2, sh = { solid: q.solid, clear: q.clear, h: q.cgHeight + (q.bodyTop || 0.9) };
    f.rv.up = f.box.up = (f.d && f.d.up) || 0; f.rv.tall = sh.h; Object.assign(f.rv, { x: v.px, z: v.pz, vx: v.vx, vz: v.vz, hw: q.bodyHalfW || 1, hl, fx: fx / l, fz: fz / l }, sh); Object.assign(f.box, { x: v.px - fx / l * zc, z: v.pz - fz / l * zc, hx: f.rv.hw, hz: hl, c: fz / l, s: fx / l, vx: v.vx, vz: v.vz, m: q.mass, jx: 0, jz: 0, zc }, sh);
  }
  F.forEach((f) => { f.d.go(); f.others = F.filter((q) => q !== f).map((q) => q.rv); });
  for (let t = 0; t < tmax && !F.every((f) => f.fin); t += dt) {
    C.bunch(F.filter((f) => f.l !== 'god' && !f.fin).map((f) => f.d), -Infinity);
    for (const f of F) {
      if (f.l === 'god') { const O = F.filter((q) => q.l !== 'god' && !q.fin).sort((a, b) => b.d.dist - a.d.dist), vs = O.map((q) => Math.hypot(q.v.vx, q.v.vz)); f.d.hunt(dt, f.fin || !O.length ? null : { gap: O[0].d.dist - f.d.dist, v: vs[0], left: Math.max(1, end - O[0].d.dist), gaps: O.map((q) => q.d.dist - f.d.dist), vs, ds: O.map((q) => q.d) }); if (t > 3 && !f.fin) { const p = 1 + F.filter((q) => q !== f && (q.fin || q.d.dist > f.d.dist)).length; f.place[p] = (f.place[p] || 0) + dt; if (f.d.dist < end * 0.4) f.early = Math.max(f.early || 0, f.d.fly); } }
      f.d.race(dt, f.others); for (const q of F) if (q.k > f.k && (q.box.jx || q.box.jz)) { q.v.pushAt(-q.box.jx, -q.box.jz, q.box.cx, q.box.cz); q.v.events.impact = 0; q.box.jx = q.box.jz = 0; } box(f);
      f.hi = Math.max(f.hi || 0, f.d.up || 0); if (f.l === 'god' && t > 3) for (const q of F) if (q !== f && !q.fin && Math.abs(q.v.py - f.v.py) < 1.2) f.deep = Math.max(f.deep || 0, inside(f.box, q.box));
      if (Math.abs(f.d.me.sd) > T.W / 2 + 1) f.off += dt; if (!f.fin && f.d.dist >= end) { f.fin = t; f.d.done = true; f.d.parkN = F.filter((q) => q.fin).length - 1; }
    }
  }
  return F;
}
const R = 'impossible', solo = {};
for (const [id, op, most] of [['gtr', , 78], ['hellcat', , 79], ['demon', , 79], ['dragpak', , 80], ['bike', , 82], ['bike', 'turbo', 84], ['diesel', , 95], ['diesel', 'pull', 84], ['scooter', , 100], ['rally', , 84]]) {
  const f = race([[id, op, R]], 200)[0]; solo[id + (op || '')] = f.fin; ok(f.fin && f.fin < most && f.d.resets < 2, (id + ' ' + (op || '')).padEnd(14) + ' alone round the forest in ' + (f.fin || 999).toFixed(1) + ' s (under ' + most + '), ' + f.d.resets + ' resets, ' + f.off.toFixed(0) + ' s off the road');
}
{ const F = race(Array.from({ length: 8 }, () => ['gtr', , 'hard']), 160), t = F.map((f) => f.fin || 999).sort((a, b) => a - b); ok(t[4] - t[0] < 9, 'eight of the same car: the middle of them ' + (t[4] - t[0]).toFixed(1) + ' s behind the first'); }
{ const F = race([['sandcrawler', , 'hard'], ['gtr', , 'hard'], ['monster', , 'hard'], ['coach', , 'hard']], 190); ok(F.slice(1).every((f) => f.fin && f.fin < 185), 'behind the Sandcrawler: past it and home in ' + F.slice(1).map((f) => f.id + ' ' + (f.fin || 999).toFixed(0)).join(', ') + ' s'); }
for (const [id, op] of [['gtr'], ['coach'], ['golf'], ['sandcrawler']]) {
  const F = race([[id, op, 'god'], ['gtr', , R], ['ram', , 'hard'], ['chevelle', , 'hard'], ['rally', , 'hard']], 200), g = F[0], n = Object.values(g.place).reduce((a, b) => a + b, 0);
  ok(g.fin && F.every((f) => f === g || !f.fin || f.fin > g.fin), 'God in a ' + id + ' wins'); ok(((g.place[1] || 0) + 0) / n < 0.25, '  and led for only ' + (100 * (g.place[1] || 0) / n).toFixed(0) + '% of it'); if (id === 'gtr') ok(!(g.early > 0), '  with no help in the first part of the race');
  if (id === 'sandcrawler') ok(g.hi > 5, '  taking off to get past them: ' + g.hi.toFixed(0) + ' m up'); else ok(g.hi === 0, '  wheels on the ground'); if (id !== 'sandcrawler') ok((g.deep || 0) < 0.6, '  going round the others, not through them (' + (g.deep || 0).toFixed(2) + ' m into one at worst)');
}
console.log(bad ? bad + ' FAILED' : 'all good'); process.exit(bad ? 1 : 0);
