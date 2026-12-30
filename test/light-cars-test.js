// Karts, bikes, mowers and the like: they hardly ever try to PIT or block anybody (they weigh nothing), and they see a heavy car coming for
// them and get out of its way. A heavy one that has a go at every chance after a light one, round a road course, with
// the light one looking out for it and not. Run: node test/light-cars-test.js
const W = require('../src/worldgen.js'), V = require('../src/vehicle.js'), C = require('../src/cpu.js'), dt = 1 / 60;
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'BAD  ') + m); if (!c) bad++; };
const mkDef = (id, op) => { const D = V.CARS[id]; return !D ? { spec: V.SPEC } : D.make ? D.make(op) : D; };
W.setRoad({ surf: 'street', len: 'short', laps: 1, twist: 'flowing', width: 'normal', hills: 'flat', seed: 7 }); W.setMap('road');
{ const heft = (a, b) => C.Driver.prototype.heft.call({ lv: {}, v: { spec: mkDef(...a).spec } }, { m: mkDef(...b).spec.mass }), n = (x) => (x * 100).toFixed(0) + '%';
  for (const a of [['kart', 'tag'], ['superbike', 'street'], ['bike', 'stock'], ['mower', 'fx'], ['atv', 'race'], ['scooter', 'ev']]) { const h = heft(a, ['gtr']), s = heft(a, a); ok(h < 0.1 && s < 0.35, `${a[0]}: has a go at a GT-R ${n(h)} as often as a car would, at one of its own ${n(s)}`); }
  ok(heft(['gtr'], ['hellcat']) > 0.95 && heft(['gtr'], ['kart', 'tag']) === 1, 'a car: as often as ever'); }
function chase(small, big, seed, aware) {
  W.setRoad({ surf: 'street', len: 'short', laps: 1, twist: 'flowing', width: 'normal', hills: 'flat', seed }); W.setMap('road'); const T = W.track, F = [];
  const box = (f) => { const v = f.v, q = v.spec, fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), l = Math.hypot(fx, fz) || 1, a = q.bodyFront === undefined ? -2.4 : q.bodyFront, b = q.bodyRear === undefined ? 2.4 : q.bodyRear, zc = (a + b) / 2, hl = (b - a) / 2, h = q.cgHeight + (q.bodyTop || 0.9);
    Object.assign(f.rv, { x: v.px, z: v.pz, vx: v.vx, vz: v.vz, hw: q.bodyHalfW || 1, hl, fx: fx / l, fz: fz / l }); Object.assign(f.box, { x: v.px - fx / l * zc, z: v.pz - fz / l * zc, hx: f.rv.hw, hz: hl, c: fz / l, s: fx / l, vx: v.vx, vz: v.vz, m: q.mass, jx: 0, jz: 0, zc, h }); };
  [small, big].forEach((e, k) => { const def = mkDef(...e), o = { k, rv: { prey: true }, box: { ghost: true } }, w = { C: W.C, ground: W.ground, collidersNear: (x, z, r, c, b) => { W.collidersNear(x, z, r, c, b); if (!k && F[1]) b.push(F[1].box); } }, v = o.v = new V.Vehicle(w, JSON.parse(JSON.stringify(def.spec))); v.setTransmission('auto'); v.applySpec(); v.tcMode = 1; let rs = 7 + k * 31 + seed;
    const d = o.d = new C.Driver(W, v, { level: 'hard', T, Vehicle: V.Vehicle, aLat: def.kbLat, rnd: () => (rs = rs * 16807 % 2147483647) / 2147483647 }), g = C.pointAt(T, -10 - k * 10, {}); d.place(g.x, g.z, g.tx, g.tz); v.selectDrive(); o.rv.drv = d; o.rv.m = v.spec.mass; F.push(o); box(o); d.go(); });
  const [a, b] = F; b.d.heft = () => 9; if (!aware) a.d.dodge = () => null; let shove = 0;
  for (let t = 0; t < 60; t += dt) { b.d.foulT = Math.min(b.d.foulT, 0.4); a.d.race(dt, [b.rv]); if (b.box.jx || b.box.jz) { shove += Math.hypot(b.box.jx, b.box.jz) / a.v.spec.mass; b.v.pushAt(-b.box.jx, -b.box.jz, b.box.cx, b.box.cz); } box(a); b.d.race(dt, [a.rv]); box(b); }
  return shove;
}
// (in parts, side by side: it's a lot of driving)
const { spawn } = require('child_process'), part = (e) => new Promise((r) => { let t = ''; const c = spawn(process.execPath, [__filename], { env: Object.assign({}, process.env, e) }); c.stdout.on('data', (d) => (t += d)); c.stderr.on('data', (d) => (t += d)); c.on('close', (k) => r({ t, k })); });
// (one race is all luck - a single shunt is half the total: so a lot of them)
const SEEDS = [7, 21, 40, 63, 101, 115, 133, 152, 171, 190, 209, 228, 247, 266, 285, 304];
const P = [[['superbike', 'street'], ['ram']], [['kart', 'tag'], ['chevelle']], [['bike', 'race'], ['hellcat']], [['mower', 'fx'], ['diesel']], [['atv', 'race'], ['gtr']], [['golf', 'busa'], ['sixseven']]];
if (process.env.PART !== undefined) {
  let blind = 0, sees = 0; SEEDS.filter((q, i) => i % 4 === +process.env.PART).forEach((q) => P.forEach(([s, b], i) => { blind += chase(s, b, q + i * 7, false); sees += chase(s, b, q + i * 7, true); }));
  console.log('PART ' + JSON.stringify([blind, sees])); process.exit(0);
}
Promise.all([0, 1, 2, 3].map((i) => part({ PART: i }))).then((L) => {
  let blind = 0, sees = 0; for (const q of L) { const m = /PART (.*)/.exec(q.t); if (!m) { console.log(q.t); process.exit(1); } const [a, b] = JSON.parse(m[1]); blind += a; sees += b; }
  ok(sees < blind * 0.75, `a heavy one after them at every chance, ${SEEDS.length * P.length} races: shoved about ${sees.toFixed(0)} m/s in all looking out for it, ${blind.toFixed(0)} not`);
  console.log(bad ? bad + ' failed' : 'light cars: all good'); process.exit(bad ? 1 : 0);
});
