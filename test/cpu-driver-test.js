// The computer driver (src/cpu.js) on the full physics, headless: laps of the race courses, and drag strip runs, in any
// vehicle at any level. Reports lap time and average speed, how often it had to be put back on the course (rolled, stuck,
// off), and strip times. Fails if it can't finish a lap, or needs more than MAXR resets on one.
// node test/cpu-driver-test.js   Env: CARS (id[:version],.. or all), MAPS (forest,desert,dunes,mud,mountain,rally,rallywind,
// mowwind,mowtrack,uni,road,roadprep,drag,dirtdrag), LEVELS, PART=k/n (every n-th job, to run several at once), MAXR, SEED, DT, DEBUG
const W = require('../src/worldgen.js'), V = require('../src/vehicle.js'), { Driver, ovalLine, LEVELS } = require('../src/cpu.js');
for (const k of Object.keys(process.env)) if (/^LV_/.test(k)) { const [, l, f] = k.split('_'); LEVELS[l.toLowerCase()][f.toLowerCase()] = +process.env[k]; }      // (LV_GOD_CORNER=0.9: try other figures)
const MPH = 2.23694, DT = +(process.env.DT || 1 / 60), MAXR = +(process.env.MAXR || 2);
const BIO = ['forest', 'desert', 'dunes', 'mud', 'mountain'];
const ALL = Object.keys(V.CARS).concat(V.CARS.hellcat ? [] : ['hellcat']);
const cars = !process.env.CARS ? ['rally', 'trophy', 'hellcat'] : process.env.CARS === 'all' ? ALL : process.env.CARS.split(',');
const maps = (process.env.MAPS || 'forest,rally,mowtrack,drag').split(','), levels = (process.env.LEVELS || 'medium').split(',');
const defOf = (id, o) => { const C = V.CARS[id]; return !C ? { spec: V.SPEC } : C.make ? C.make(o || undefined) : C; };
let cur = '', rs = 1; const rnd = () => { rs = (rs * 16807) % 2147483647; return rs / 2147483647; };
function setup(map, o) {
  // (a BMX track is built for the unicycle that rides it)
  if (map + (map === 'uni' ? o : '') === cur) return; cur = map + (map === 'uni' ? o : '');
  if (BIO.includes(map)) { W.setOffroad({ biome: map, len: 'short', twist: process.env.TWIST || 'mixed', width: 'normal', jumps: 'some', whoops: 'some', laps: 1, seed: +(process.env.SEED || 4242) }); W.setMap('offroad'); }
  else if (map === 'uni') { W.setUni({ ver: o || 'pedal', size: 'bmx', len: 'medium', laps: 1, jumps: process.env.JUMPS || 'medium', rhythm: 'some', bank: 'banked', turns: 'windy', seed: +(process.env.SEED || 777) }); W.setMap('uni'); }
  else if (/^road/.test(map)) { W.setRoad({ surf: map === 'roadprep' ? 'prep' : 'street', len: process.env.LEN || 'short', laps: 1, twist: process.env.TWIST || 'mixed', width: 'normal', hills: process.env.HILLS || 'rolling', seed: +(process.env.SEED || 4242) }); W.setMap('road'); }
  else W.setMap(map);
}
function car(id, o) {
  const def = defOf(id, o), v = new V.Vehicle({ C: W.C, ground: W.ground, collidersNear: W.collidersNear }, JSON.parse(JSON.stringify(def.spec)));
  // (prepped road: on drag wheels, the way the game puts them on)
  const f = v.spec.frontTire || 'street', r = v.spec.rearTire || 'street', D = cur === 'roadprep' && V.DRAG_OK(id) ? V.DRAG_PKG(f, r) : { front: f, rear: r };
  v.setTires(D.front, D.rear); if (cur === 'roadprep') v.applySpec(); v.tcMode = 1; return { v, def };
}
function lap(id, o, map, level) {
  setup(map, o); rs = 1 + (+process.env.RND || 12345);
  const T = W.track || ovalLine(W.MOWT), { v, def } = car(id, o), d = new Driver(W, v, { level, T, biome: BIO.includes(map) ? map : null, uni: map === 'uni', Vehicle: V.Vehicle, rnd });
  const n = T.n, k = n - Math.max(1, Math.round((map === 'uni' ? 2 : 10) / (T.L / n))); d.place(T.x[k], T.z[k], T.tx[k], T.tz[k]);
  for (let t = 0; t < 1; t += DT) d.hold(DT, 0.1); d.go();
  let t = 0, sum = 0; const why = [], lim = T.L / 1.2 + 90, MR = level === 'baby' ? 40 : level === 'easy' ? 12 : MAXR;
  for (; t < lim && d.dist < T.L; t += DT) { const r = d.race(DT, null); if (r) { why.push(r + '@' + Math.round(d.me.s)); if (why.length > 60) break; } sum += Math.hypot(v.vx, v.vz) * DT; if (process.env.DEBUG && Math.round(t / DT) % 60 === 0) console.log(`  ${t.toFixed(0)} s ${d.me.s.toFixed(0)} sd ${d.me.sd.toFixed(1)} v ${(v.forwardSpeed * MPH).toFixed(0)} mph thr ${v.input.throttle.toFixed(2)} brk ${v.input.brake.toFixed(2)} st ${v.input.steer.toFixed(2)} lat ${d.lat.toFixed(1)} gear ${v.gearLabel()} rpm ${Math.round(v.rpm())}`); }
  if (process.env.LIM) console.log(JSON.stringify(d.can));
  const ok = d.dist >= T.L, bad = !ok || why.length > MR || !isFinite(v.px);
  return [bad, `${ok ? 'lap ' + t.toFixed(1) + ' s, avg ' + (T.L / t * MPH).toFixed(0) + ' mph' + ` · hits ${d.hits} reversed ${d.reverses}` : 'NO LAP (' + Math.round(d.dist) + ' of ' + Math.round(T.L) + ' m in ' + t.toFixed(0) + ' s)'}${why.length ? ' · put back ' + why.length + ': ' + why.slice(0, 6).join(' ') : ''}`];
}
function strip(id, o, map, level) {
  setup(map, o);
  const { v, def } = car(id, o), d = new Driver(W, v, { level, Vehicle: V.Vehicle, rnd }), fin = def.finishFt === 1000 ? 304.8 : 402.336, X = -W.DRAG.LANE;
  v.tcMode = 2; d.place(X, v.spec.cgToFront + 0.1, 0, -1); d.warmTyres();
  for (let t = 0; t < 1; t += DT) d.stage(DT, false); for (let t = 0; t < (v.spec.jet ? 3.5 : 1.4); t += DT) d.stage(DT, true); d.go();
  let t = 0, et = null, mph = 0, wide = 0; for (; t < 200; t += DT) { d.strip(DT, X, fin); wide = Math.max(wide, Math.abs(v.px - X)); if (et === null && -(v.pz - v.spec.cgToFront) > fin) { et = t; mph = v.forwardSpeed * MPH; } if (et !== null && v.forwardSpeed < 2) break; if (t > 6 && et === null && v.forwardSpeed < 0.3) break; }
  const up = 1 - 2 * (v.qx * v.qx + v.qz * v.qz), bad = et === null || up < 0.5 || wide > 2.6;
  return [bad, `${et === null ? 'NO TIME (at ' + Math.round(-v.pz) + ' m)' : et.toFixed(2) + ' s @ ' + mph.toFixed(0) + ' mph'} · ${wide.toFixed(1)} m off its line${up < 0.5 ? ' ROLLED' : ''} · stopped at ${Math.round(-v.pz)} m`];
}
let jobs = []; for (const m of maps) for (const c of cars) for (const l of levels) jobs.push([m, c, l]);
if (process.env.PART) { const [k, n] = process.env.PART.split('/').map(Number); jobs = jobs.filter((_, i) => i % n === k); }
let bad = 0; for (const [m, c, l] of jobs) { const [id, o] = c.split(':'); let r; try { r = (m === 'drag' || m === 'dirtdrag' ? strip : lap)(id, o, m, l); } catch (e) { r = [true, 'ERROR ' + (e.stack || e).slice(0, 300)]; } if (r[0]) bad++; console.log((r[0] ? 'BAD ' : 'ok  ') + m.padEnd(10) + c.padEnd(14) + l.padEnd(7) + r[1]); }
if (bad) { console.log(bad + ' of ' + jobs.length + ' BAD'); process.exitCode = 1; }
