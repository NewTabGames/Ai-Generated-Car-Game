// A CPU's one reset every 30 s: turned over with it still to come, it lies there, off the gas, till it's due - and then it goes. Run: node test/cpu-reset-test.js
const W = require('../src/worldgen.js'), V = require('../src/vehicle.js'), C = require('../src/cpu.js'), dt = 1 / 60; let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'BAD  ') + t); if (!c) bad++; };
W.setOffroad({ biome: 'desert', len: 'short', twist: 'mixed', width: 'normal', jumps: 'none', whoops: 'none', laps: 1, seed: 11 }); W.setMap('offroad'); const T = W.track;
for (const [id, off] of [['hellcat', 0], ['avenger', 0], ['superbike', 0], ['gtr', 60]]) {
  const D = V.CARS[id] || { spec: {} }, def = D.make ? D.make() : D, v = new V.Vehicle({ C: W.C, ground: W.ground, collidersNear: W.collidersNear }, JSON.parse(JSON.stringify(def.spec || {}))); v.setTransmission('auto'); v.applySpec(); v.tcMode = 1; let rs = 7;
  const d = new C.Driver(W, v, { level: 'hard', T, biome: 'desert', Vehicle: V.Vehicle, aLat: def.kbLat, total: 1e9, rnd: () => (rs = rs * 16807 % 2147483647) / 2147483647 }), g = C.pointAt(T, 0, {}); d.place(g.x, g.z, g.tx, g.tz); v.selectDrive(); d.go();
  for (let t = 0; t < 8; t += dt) d.race(dt, []);
  // (its reset just used; then on its roof, or miles off the course on its wheels, kept from driving back)
  d.back('stuck'); const at = d.clk; let gas = 0, n = 0, why = null; const flip = () => { const p = C.pointAt(T, d.me.s, {}), x = p.x + p.tz * off, z = p.z - p.tx * off, h = W.ground(x, z, {}).h; v.px = x; v.pz = z; v.py = h + 0.9; v.vx = v.vy = v.vz = v.wx = v.wy = v.wz = 0; if (!off) { v.qx = 0; v.qy = 0; v.qz = 1; v.qw = 0; } };
  flip(); for (let t = 0; t < 45 && !why; t += dt) { if (off ? Math.floor(t) !== Math.floor(t - dt) : 1 - 2 * (v.qx * v.qx + v.qz * v.qz) > 0) flip(); why = d.race(dt, []); if (t > 2 && !why && d.overT > 1 && 1 - 2 * (v.qx * v.qx + v.qz * v.qz) < 0.3) { gas += v.input.throttle + v.input.brake; n++; } }
  const w = d.clk - at; ok(why && w > 29.9 && w < 40 && (off || gas / Math.max(1, n) < 0.05), `${id}, ${off ? off + ' m off the course' : 'on its roof'}: put back (${why}) ${w.toFixed(1)} s after its last one${off ? '' : ', off the gas till then'}`);
}
console.log(bad ? bad + ' failed' : 'cpu resets: all good'); process.exit(bad ? 1 : 0);
