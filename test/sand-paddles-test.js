// Sand paddles against each vehicle's stock tyres, every version, on flat soft sand: how far it gets in 6 s from a standstill, how hard it goes
// round a corner, and whether it ends up on its roof where the stock tyres don't. node test/sand-paddles-test.js [id,id]   (PART=k/n: a share of them)
const V = require('../src/vehicle.js'), { Vehicle, CARS, SAND_PKG, SAND_OK } = V;
const flat = { C: { WATER_LEVEL: -1000 }, ground(x, z, o) { o.surface = 6; o.h = 0; o.nx = 0; o.ny = 1; o.nz = 0; return o; }, collidersNear(x, z, r, c, b) { c.length = 0; b.length = 0; } };
const OPTS = { puller: ['hemi4', 'v12'], kart: ['rental', 'tag', 'kz', 'sc'], mower: ['bp', 'fx', 'rec'], golf: ['std', 'lsv', 'hot', 'busa', 'jet', 'mega'], rally: ['r4', 'r2', 'gb'], mini: ['ev', 'twinair'], scooter: ['ev', 'busa', 'v8'], razor: ['ev', 'ls'],
  trophy: ['spec', 'tt', 'awd'], buggy: ['vw', 'built', 'ls'], bike: ['stock', 'race', 'turbo'], superbike: ['street', 'track', 'sc'], dragbike: ['street', 'turbo', 'pro'], nitrobike: ['gas', 'nitro'], fatbike: ['stock', 'turbo'], ram: ['hemi', 'blown', 'hellcat'], cyber: ['rwd', 'awd', 'beast'], atv: ['sport', 'race', 'turbo'], diesel: ['stock', 'built', 'pull'],
  superbird: ['c440', 'six', 'hemi'], rc: ['brushed', 'bl3s', 'bl6s'], coach: ['stock', 'tuned', 'race'], busderby: ['dt466', 'bigblock', 'blown'] };
const only = process.argv[2] ? process.argv[2].split(',') : null, up = (v) => 1 - 2 * (v.qx * v.qx + v.qz * v.qz), h = 1 / 240; let bad = 0;
function make(def, sand) {
  const s = JSON.parse(JSON.stringify(Object.assign({}, V.SPEC, def.spec))), v = new Vehicle(flat, s); v.setTransmission('auto'); const P = sand ? SAND_PKG(s.frontTire || 'street', s.rearTire || 'street', s) : { front: s.frontTire || 'street', rear: s.rearTire || 'street' };
  v.setTires(P.front, P.rear); v.applySpec(); v.reset(0, 0, 0, 0, -1); v.running = true; v.eOmega = s.idleRpm / 9.549; v.park = false; v.gear = 1; v.tcMode = 1;
  if (s.jet) v.jetN = s.jet.idle; for (let i = 0; i < 120; i++) { v.input.brake = 1; v.step(h); } v.input.brake = 0; return v;
}
function launch(def, sand) { const v = make(def, sand), z = v.pz; let flip = false; for (let t = 0; t < 6; t += h) { v.input.throttle = 1; v.step(h); if (up(v) < 0.4) flip = true; } return { d: z - v.pz, flip }; }
function corner(def, sand) {
  const v = make(def, sand), sp = def.spec.wheelRadius < 0.1 ? 5 : 10; let best = 0, flip = false; const win = [];
  for (let t = 0; t < 12 && v.forwardSpeed < sp; t += h) { v.input.throttle = 0.7; v.step(h); }
  for (let t = 0; t < 6; t += h) { v.input.steer = Math.min(0.8, t * 0.15); v.input.throttle = Math.max(0, Math.min(1, 0.25 + (sp - v.forwardSpeed) * 0.4)); v.step(h); win.push(Math.abs(v.gLat)); if (win.length > 240) win.shift(); if (up(v) < 0.4) { flip = true; break; } if (win.length === 240) best = Math.max(best, win.reduce((a, b) => a + b) / 240); }
  return { g: best, flip };
}
const L = []; for (const id of Object.keys(CARS).concat('hellcat').filter((x, i, a) => a.indexOf(x) === i && SAND_OK(x) && (!only || only.includes(x)))) for (const o of OPTS[id] || [undefined]) L.push([id, o]);
const [pk, pn] = (process.env.PART || '1/1').split('/').map(Number);
L.forEach(([id, o], i) => {
  if (i % pn !== pk - 1) return; const C = CARS[id], def = C && C.make ? C.make(o) : C || { spec: V.SPEC }; if (!def.spec) return;
  const a = launch(def, 0), b = launch(def, 1), p = corner(def, 0), q = corner(def, 1), no = [];
  // (what a jet pushes along gains nothing off the line from its tyres)
  if (b.d < a.d * (def.spec.jet ? 0.9 : 1.0)) no.push('SLOWER IN SAND'); if (b.flip && !a.flip) no.push('FLIPS ON THE LAUNCH'); if (q.flip && !p.flip) no.push('ROLLS IN THE CORNER'); else if (!q.flip && q.g < p.g * 0.9) no.push('LESS GRIP IN THE CORNER');
  bad += no.length; console.log((id + (o ? ':' + o : '')).padEnd(18), `6 s ${a.d.toFixed(0)} > ${b.d.toFixed(0)} m, corner ${p.g.toFixed(2)}${p.flip ? ' ROLLED' : ''} > ${q.g.toFixed(2)}${q.flip ? ' ROLLED' : ''} g`, no.join(', '));
});
if (bad) { console.log('FAIL: ' + bad + ' (see above)'); process.exit(1); } console.log('ok');
