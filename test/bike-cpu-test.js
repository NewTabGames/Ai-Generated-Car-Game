// CPUs on motorcycles: laps of road courses on their own. They used to run off about once a lap at the tighter corners: steering at a point up
// the road the way a car does, when a bike has to lean first, and braking with nothing left to brake with. Run: node test/bike-cpu-test.js
const W = require('../src/worldgen.js'), V = require('../src/vehicle.js'), C = require('../src/cpu.js'); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'BAD  ') + m); if (!c) bad++; };
function lap(id, op, level, n) {
  const surf = n % 2 ? 'street' : 'prep', def = V.CARS[id].make(op); W.setRoad({ surf, len: 'short', laps: 1, twist: ['flowing', 'mixed', 'technical'][n % 3], width: 'normal', hills: n % 2 ? 'rolling' : 'flat', seed: n * 7 }); W.setMap('road');
  const T = W.track, v = new V.Vehicle({ C: W.C, ground: W.ground, collidersNear: W.collidersNear }, JSON.parse(JSON.stringify(def.spec))), p = n % 2 ? { front: def.spec.frontTire, rear: def.spec.rearTire } : V.DRAG_PKG(def.spec.frontTire, def.spec.rearTire); let rs = 777 + n;
  v.setTransmission('auto'); v.setTires(p.front, p.rear); v.applySpec(); v.tcMode = 1; const d = new C.Driver(W, v, { level, T, Vehicle: V.Vehicle, aLat: def.kbLat, rnd: () => (rs = rs * 16807 % 2147483647) / 2147483647 }), g = C.pointAt(T, -8, {}); d.place(g.x, g.z, g.tx, g.tz); v.selectDrive(); d.go();
  let t = 0, off = 0; for (; t < 150 && d.dist < T.L; t += 1 / 60) if (d.race(1 / 60, null)) off++; return { t, off, done: d.dist >= T.L };
}
for (const [id, op, level] of [['superbike', 'street', 'medium'], ['superbike', 'street', 'hard'], ['superbike', 'track', 'impossible'], ['superbike', 'sc', 'impossible'], ['bike', 'race', 'hard'], ['dragbike', 'street', 'hard'], ['fatbike', 'stock', 'hard'], ['fatbike', 'turbo', 'impossible']]) {
  const R = [1, 3, 4, 6, 7, 8, 11].map((n) => lap(id, op, level, n)), off = R.reduce((a, r) => a + r.off, 0); ok(off <= 1 && R.every((r) => r.done), `${level} on a ${id} (${op}): off the road ${off} times in 7 laps, ${(R.reduce((a, r) => a + r.t, 0) / 7).toFixed(1)} s a lap`);
}
console.log(bad ? bad + ' failed' : 'bikes: all good'); process.exit(bad ? 1 : 0);
