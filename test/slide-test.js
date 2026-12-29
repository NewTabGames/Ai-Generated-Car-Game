// Rear-drive cars with a lot of power, driven by the CPU on their own: they drift, and catch it, and stay on the road. The 67 used to
// keep its foot in till it slid off the far side of the way out, cranked its wheels round past where they bite, and went further
// sideways than its steering could bring back: 7 s off the road in two laps, and left behind. Run: node test/slide-test.js
const W = require('../src/worldgen.js'), V = require('../src/vehicle.js'), C = require('../src/cpu.js'), dt = 1 / 60; let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'BAD  ') + m); if (!c) bad++; };
for (const [id, map, offMost, slideMost] of [['sixseven', 'road', 4, 4], ['sixseven', 'forest', 3, 3], ['hotrod', 'road', 5, 8]]) {
  let off = 0, drifts = 0, slides = 0, spins = 0, n = 0, done = true, T0 = 0;
  for (const seed of [11, 222, 3333, 57]) for (const level of ['hard', 'impossible']) {
    if (map === 'road') { W.setRoad({ surf: 'street', len: 'short', laps: 1, twist: 'mixed', width: 'normal', hills: 'rolling', seed }); W.setMap('road'); } else { W.setOffroad({ biome: map, len: 'short', twist: 'mixed', width: 'normal', jumps: 'some', whoops: 'some', laps: 1, seed }); W.setMap('offroad'); }
    const T = W.track, def = V.CARS[id].make ? V.CARS[id].make() : V.CARS[id], v = new V.Vehicle({ C: W.C, ground: W.ground, collidersNear: W.collidersNear }, JSON.parse(JSON.stringify(def.spec))); let rs = seed; for (let i = 0; i < 5; i++) rs = rs * 16807 % 2147483647;
    v.setTransmission('auto'); if (map !== 'road') { const k = V.OFFROAD_PKG(id, def.cls, null); v.setTires(k.front, k.rear); } v.applySpec(); v.tcMode = 1;
    const d = new C.Driver(W, v, { level, T, biome: map === 'road' ? null : map, Vehicle: V.Vehicle, aLat: def.kbLat, total: T.L * 2, rnd: () => (rs = rs * 16807 % 2147483647) / 2147483647 }), g = C.pointAt(T, -8, {}); d.place(g.x, g.z, g.tx, g.tz); v.selectDrive(); d.go();
    let was = false, st = 0, t = 0; for (; t < 300 && d.dist < T.L * 2; t += dt) { d.race(dt, []); const b = Math.abs(d.beta || 0) * 57.3, s = Math.hypot(v.vx, v.vz); if (d.dr && !was) drifts++; was = !!d.dr; if (s > 4 && b > 35 && !st) { st = 1; slides++; } if (st === 1 && s > 3 && b > 90) { st = 2; spins++; } if (st && b < 12) st = 0; if (Math.abs(d.me.sd) > T.W / 2 + 1) off += dt; }
    if (d.dist < T.L * 2) done = false; T0 += t; n++;
  }
  ok(done && spins === 0 && off / n < offMost && slides <= slideMost && drifts / n > 2, `${id}, ${map}: ${(T0 / n).toFixed(1)} s for two laps, ${(drifts / n).toFixed(1)} drifts, off the road ${(off / n).toFixed(1)} s; in all ${n} races ${slides} slides too far round, ${spins} spins`);
}
console.log(bad ? bad + ' failed' : 'slides: all good'); process.exit(bad ? 1 : 0);
