// A car put back on the road (or stopped on it) right in front of a CPU: it goes round it, it doesn't pull up behind it. One is put
// down 20, 35 or 60 m ahead, in its way, every few seconds of a lap. Run: node test/cpu-dodge-test.js
// (in parts, side by side: it's a lot of driving)
const { spawn } = require('child_process'), part = (e) => new Promise((r) => { let t = ''; const c = spawn(process.execPath, [__filename], { env: Object.assign({}, process.env, e) }); c.stdout.on('data', (d) => (t += d)); c.stderr.on('data', (d) => (t += d)); c.on('close', (k) => r({ t, k })); });
if (process.env.PART === undefined) { Promise.all([0, 1, 2, 3].map((i) => part({ PART: i }))).then((L) => { const n = L.filter((q) => q.k !== 0).length; for (const q of L) process.stdout.write(q.t); console.log(n ? n + ' failed' : 'dodge: all good'); process.exit(n ? 1 : 0); }); return; }
const W = require('../src/worldgen.js'), V = require('../src/vehicle.js'), C = require(process.env.CPU || '../src/cpu.js'), dt = 1 / 60;
let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'BAD  ') + t); if (!c) bad++; };
const MAPS = { forest: () => { W.setOffroad({ biome: 'forest', len: 'short', twist: 'mixed', width: 'normal', jumps: 'none', whoops: 'none', laps: 1, seed: 4242 }); W.setMap('offroad'); }, 'road course': () => { W.setRoad({ surf: 'street', len: 'short', laps: 1, twist: 'mixed', width: 'normal', hills: 'rolling', seed: 31 }); W.setMap('road'); } };
for (const [map, id, op] of [['forest', 'gtr'], ['forest', 'superbike'], ['road course', 'hellcat'], ['road course', 'superbike']].slice(+process.env.PART, +process.env.PART + 1)) {
  // (eight drives each, counted together: in one, a single fall can be the lot)
  const res = { 20: [], 35: [], 60: [] }, gaps = [20, 35, 60], SEEDS = process.env.SEED ? [+process.env.SEED] : [77, 101, 555, 1234, 9001, 42, 777, 31415]; let spills = 0;
  for (const seed of SEEDS) { MAPS[map](); const T = W.track, D = V.CARS[id], def = !D ? { spec: V.SPEC } : D.make ? D.make(op) : D; let box = null;
  const w = { C: W.C, ground: W.ground, collidersNear: (x, z, r, c, b) => { W.collidersNear(x, z, r, c, b); if (box) b.push(box); } }, v = new V.Vehicle(w, JSON.parse(JSON.stringify(def.spec))); v.setTransmission('auto');
  if (map === 'forest') { const k = V.OFFROAD_PKG(id, def.cls, null); if (V.TIRES[k.front]) v.setTires(k.front, k.rear); } v.applySpec(); v.tcMode = 1; let rs = seed; const rnd = () => (rs = rs * 16807 % 2147483647) / 2147483647;
  const d = new C.Driver(W, v, { level: 'hard', T, biome: 'forest', Vehicle: V.Vehicle, aLat: def.kbLat, total: 1e9, rnd }), g = C.pointAt(T, 0, {}); d.place(g.x, g.z, g.tx, g.tz); v.selectDrive(); d.go();
  const hw = 1, hl = 2.4; let ob = null, next = 6, n = 0, was = 0;
  for (let t = 0; t < +(process.env.T || 330); t += dt) {
    const s = Math.hypot(v.vx, v.vz); if (d.race(dt, ob ? [ob] : [])) { if (ob && ob.m0 !== 20) spills++; ob = box = null; next = t + 5; }
    if (!ob && t > next && s > 13 && !d.dr) { const m = gaps[n++ % 3], q = C.pointAt(T, d.me.s + m, {}), sd = Math.max(-T.W / 2 + 1.2, Math.min(T.W / 2 - 1.2, d.line.o[q.i])), x = q.x - q.tz * sd, z = q.z + q.tx * sd; ob = { x, z, vx: 0, vz: 0, hw, hl, fx: q.tx, fz: q.tz, m: 1800, up: 0, h: 1.4, s: d.me.s + m, m0: m, v0: s, lo: s, hit: 0, t }; box = { x, z, hx: hw, hz: hl, c: q.tz, s: q.tx, m: 1800, ghost: true, vx: 0, vz: 0 }; }
    // (hit, it's shoved along, as a car would be)
    if (ob) { ob.vx -= (box.jx || 0) / ob.m; ob.vz -= (box.jz || 0) / ob.m; box.jx = box.jz = 0; const w = Math.hypot(ob.vx, ob.vz), k = w > 0 ? Math.max(0, 1 - 6 * dt / w) : 0; ob.vx *= k; ob.vz *= k; box.vx = ob.vx; box.vz = ob.vz; box.x = ob.x += ob.vx * dt; box.z = ob.z += ob.vz * dt; }
    if (ob) { ob.lo = Math.min(ob.lo, s); if (Math.hypot(v.px - ob.x, v.pz - ob.z) < 6 && was - s > 1.2) ob.hit = Math.max(ob.hit, was - s); const past = d.me.s - ob.s; if ((past > 6 && past < 60) || t - ob.t > 8) { res[ob.m0].push([ob.lo / ob.v0, ob.hit, t - ob.t > 8]); ob = box = null; next = t + 2.5; } } was = s;
  }
  }
  const kept = (L) => L.length ? L.reduce((a, e) => a + e[0], 0) / L.length : 1;
  console.log(`== ${map}, ${id}: ` + gaps.map((k) => `${k} m ahead: keeps ${(100 * kept(res[k])).toFixed(0)}% of its speed (worst ${(100 * Math.min(1, ...res[k].map((e) => e[0]))).toFixed(0)}), ${res[k].filter((e) => e[1]).length} of ${res[k].length} hit`).join(' | ') + ` | ${spills} resets`);
  const hits = (k) => res[k].filter((e) => e[1]).length, L = res[60];
  ok(L.length > 8 * SEEDS.length && kept(L) > 0.6 && hits(60) <= L.length * 0.2, 'time enough: round it, without slowing much or touching it'); ok(hits(35) <= res[35].length * 0.6, 'a second off: more often than not'); ok(L.filter((e) => e[2]).length < 2 * SEEDS.length, 'and not stuck behind it'); ok(spills < 5 * SEEDS.length, 'nor in a ditch');
}
process.exit(bad ? 1 : 0);
