// Mud: a rear-drive car can be steered in it (its front wheels go on turning, they don't stop dead and slide), and a CPU that's come to a
// stop in it is soon on its way again. Run: node test/mud-test.js
const W = require('../src/worldgen.js'), V = require('../src/vehicle.js'), C = require('../src/cpu.js'), dt = 1 / 60; let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'BAD  ') + t); if (!c) bad++; };
const flat = { C: { WATER_LEVEL: -1e4, MUD_K: 0.6 }, ground(x, z, o) { o.h = 0; o.nx = 0; o.ny = 1; o.nz = 0; o.surface = 4; return o; }, collidersNear(x, z, r, c, b) { c.length = b.length = 0; } };
for (const [id, least] of [['sixseven', 40], ['viper', 40], ['chevelle', 45], ['gtr', 60]]) {
  const D = V.CARS[id], d = D.make ? D.make() : D, v = new V.Vehicle(flat, JSON.parse(JSON.stringify(d.spec))); v.setTires('ccKnob', 'ccKnob'); v.setTransmission('auto'); v.tcMode = 1; v.reset(0, 0, 0, 0, -1); v.running = true; v.eOmega = 90; v.park = false; v.gear = 1; for (let i = 0; i < 60; i++) v.step(dt);
  v.vz = -5.4; for (const w of v.wheels) w.omega = 5.4 / w.radius; let turned = 0, roll = 1, was = Math.atan2(v.vx, -v.vz);
  for (let i = 0; i < 240; i++) { const s = Math.hypot(v.vx, v.vz); v.input.steer = 1; v.input.throttle = Math.max(0, Math.min(1, (5.4 - s) * 0.5 + 0.25)); v.step(dt); if (s > 1) { const a = Math.atan2(v.vx, -v.vz); turned += Math.atan2(Math.sin(a - was), Math.cos(a - was)); was = a; if (i > 60) roll = Math.min(roll, v.wheels[0].omega * v.wheels[0].radius / s); } }
  ok(Math.abs(turned) * 57.3 > least && roll > 0.35, `${id}: 12 mph in the mud, full lock for 4 s: comes round ${(Math.abs(turned) * 57.3).toFixed(0)} deg (over ${least}), its front wheels never under ${(100 * roll).toFixed(0)}% of its speed`);
}
for (const id of ['sixseven', 'chevelle', 'gtr']) {
  const L = []; for (const seed of [11, 222]) {
    W.setOffroad({ biome: 'mud', len: 'short', twist: 'mixed', width: 'normal', jumps: 'none', whoops: 'none', laps: 1, seed }); W.setMap('offroad');
    const T = W.track, D = V.CARS[id], def = D.make ? D.make() : D, v = new V.Vehicle({ C: W.C, ground: W.ground, collidersNear: W.collidersNear }, JSON.parse(JSON.stringify(def.spec))); v.setTransmission('auto'); v.setTires('ccKnob', 'ccKnob'); v.applySpec(); v.tcMode = 1; let rs = seed; for (let i = 0; i < 5; i++) rs = rs * 16807 % 2147483647;
    const d = new C.Driver(W, v, { level: 'hard', T, biome: 'mud', Vehicle: V.Vehicle, aLat: def.kbLat, total: 1e9, rnd: () => (rs = rs * 16807 % 2147483647) / 2147483647 }), g = C.pointAt(T, 0, {}), o = {}; d.place(g.x, g.z, g.tx, g.tz); v.selectDrive(); d.go(); let next = 8, m = null;
    for (let t = 0; t < 150; t += dt) { d.race(dt, []); W.ground(v.px, v.pz, o); if (!m && t > next && o.surface === 4) { v.vx *= 0.02; v.vz *= 0.02; for (const w of v.wheels) w.omega *= 0.02; m = { t, s: d.dist }; } if (m && (d.dist - m.s > 25 || t - m.t > 40)) { L.push(t - m.t); m = null; next = t + 4; } }
  }
  L.sort((a, b) => a - b); ok(L[L.length * 0.9 | 0] < 8 && L[L.length - 1] < 15, `${id}: stopped dead in the mud ${L.length} times, 25 m further on in ${L[L.length >> 1].toFixed(1)} s, ${L[L.length - 1].toFixed(1)} at worst`);
}
console.log(bad ? bad + ' failed' : 'mud: all good'); process.exit(bad ? 1 : 0);
