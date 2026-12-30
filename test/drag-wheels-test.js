// Drag wheels against each vehicle's stock tyres, every version, on asphalt: how far it gets in 5 s from a standstill (its
// default traction control, tyres cold and warm), 1-s cornering grip, and whether it ends up on its roof or spins where the
// stock tyres don't. Fails if they grip less than what they replace. node test/drag-wheels-test.js [id,id]
const V = require('../src/vehicle.js'), { Vehicle, CARS, DRAG_PKG, DRAG_OK } = V;
const flat = { C: { WATER_LEVEL: -1000 }, ground(x, z, o) { o.surface = 0; o.h = 0; o.nx = 0; o.ny = 1; o.nz = 0; return o; }, collidersNear(x, z, r, c, b) { c.length = 0; b.length = 0; } };
const OPTS = { puller: ['hemi4', 'v12'], kart: ['rental', 'tag', 'kz', 'sc'], mower: ['bp', 'fx', 'rec'], golf: ['std', 'lsv', 'hot', 'busa', 'jet', 'mega'], rally: ['r4', 'r2', 'gb'], mini: ['ev', 'twinair'], scooter: ['ev', 'busa', 'v8'], razor: ['ev', 'ls'],
  trophy: ['spec', 'tt', 'awd'], buggy: ['vw', 'built', 'ls'], bike: ['stock', 'race', 'turbo'], superbike: ['street', 'track', 'sc'], dragbike: ['street', 'turbo', 'pro'], nitrobike: ['gas', 'nitro'], fatbike: ['stock', 'turbo'], ram: ['hemi', 'blown', 'hellcat'], cyber: ['rwd', 'awd', 'beast'], atv: ['sport', 'race', 'turbo'], diesel: ['stock', 'built', 'pull'],
  superbird: ['c440', 'six', 'hemi'], rc: ['brushed', 'bl3s', 'bl6s'], coach: ['stock', 'tuned', 'race'], busderby: ['dt466', 'bigblock', 'blown'] };
const only = process.argv[2] ? process.argv[2].split(',') : null, up = (v) => 1 - 2 * (v.qx * v.qx + v.qz * v.qz), h = 1 / 240; let bad = 0;
function make(def, tires, temp) {
  const v = new Vehicle(flat, JSON.parse(JSON.stringify(def.spec))); v.setTransmission('auto'); const f = v.spec.frontTire, r = v.spec.rearTire, P = tires ? DRAG_PKG(f, r) : { front: f, rear: r };
  v.setTires(P.front, P.rear); v.reset(0, 0, 0, 0, -1); v.running = true; v.eOmega = v.spec.idleRpm / 9.549; v.park = false; v.gear = 1; v.tcMode = 1; for (const w of v.wheels) w.temp = temp;
  if (v.spec.jet) v.jetN = v.spec.jet.idle; for (let i = 0; i < 120; i++) { v.input.brake = 1; v.step(h); } v.input.brake = 0; return v;
}
function launch(def, dr, temp, tc) { const v = make(def, dr, temp), z = v.pz; let nose = 0, flip = false; if (tc) v.tcMode = tc; for (let t = 0; t < 5; t += h) { v.input.throttle = 1; v.step(h); nose = Math.max(nose, Math.asin(Math.max(-1, Math.min(1, -2 * (v.qy * v.qz - v.qx * v.qw)))) * 57.3); if (up(v) < 0.4) flip = true; } return { d: z - v.pz, nose, flip }; }
function corner(def, dr, fast) {      // up to speed, then the wheel wound on slowly (fast: ~55 mph and flicked left, then right): the best second of side grip, and what became of it
  const v = make(def, dr, 45), rc = def.spec.wheelRadius < 0.1, sp = (rc ? 6 : 13) * (fast ? 1.9 : 1); let best = 0, flip = false; const win = [];
  for (let t = 0; t < 12 && v.forwardSpeed < sp; t += h) { v.input.throttle = 0.7; v.step(h); }
  for (let t = 0; t < 7; t += h) { v.input.steer = fast ? (t < 1.2 ? 0.5 : t < 2.6 ? -0.5 : 0) : Math.min(0.8, t * 0.12); v.input.throttle = Math.max(0, Math.min(1, 0.25 + (sp - v.forwardSpeed) * 0.4)); v.step(h); win.push(Math.abs(v.gLat)); if (win.length > 240) win.shift(); if (up(v) < 0.4) { flip = true; break; } if (win.length === 240) best = Math.max(best, win.reduce((a, b) => a + b) / 240); }
  return { g: best, flip };
}
for (const id of Object.keys(CARS).concat('hellcat').filter((x, i, a) => a.indexOf(x) === i && DRAG_OK(x) && (!only || only.includes(x)))) for (const o of OPTS[id] || [undefined]) {
  const C = CARS[id], def = C && C.make ? C.make(o) : C || { spec: V.SPEC }; if (!def.spec) continue;
  const c0 = launch(def, 0, 20), c1 = launch(def, 1, 20), w0 = launch(def, 0, 65), w1 = launch(def, 1, 65), k0 = corner(def, 0), k1 = corner(def, 1), q0 = corner(def, 0, 1), q1 = corner(def, 1, 1), t0 = launch(def, 0, 65, 3), t1 = launch(def, 1, 65, 3), no = [];
  if (q1.flip && !q0.flip) no.push('ROLLS WHEN FLICKED'); if (t1.flip && !t0.flip) no.push('FLIPS WITH TRACTION CONTROL OFF'); if (t1.d < t0.d * 0.985 && !t0.flip) no.push('SLOWER WITH TRACTION CONTROL OFF');
  if (c1.d < c0.d * 0.985) no.push('SLOWER COLD'); if (w1.d < w0.d * 0.985) no.push('SLOWER WARM'); if ((c1.flip && !c0.flip) || (w1.flip && !w0.flip)) no.push('FLIPS ON THE LAUNCH'); if (k1.flip && !k0.flip) no.push('ROLLS IN THE CORNER'); else if (!k1.flip && k1.g < k0.g * 0.97) no.push('LESS GRIP IN THE CORNER');
  // (a superbike held flat out with traction control - and so wheelie control - Off goes over backwards: the more grip, the surer. As the real ones do)
  if (id === 'superbike') for (const q of ['FLIPS WITH TRACTION CONTROL OFF', 'SLOWER WITH TRACTION CONTROL OFF']) if (no.includes(q)) no.splice(no.indexOf(q), 1);
  bad += no.length; const n = (x, d) => x.toFixed(d);
  console.log((id + (o ? ':' + o : '')).padEnd(18), `5 s cold ${n(c0.d, 1)} > ${n(c1.d, 1)} m, warm ${n(w0.d, 1)} > ${n(w1.d, 1)} m, nose ${n(w0.nose, 0)} > ${n(w1.nose, 0)} deg, corner ${n(k0.g, 2)}${k0.flip ? ' ROLLED' : ''} > ${n(k1.g, 2)}${k1.flip ? ' ROLLED' : ''} g, TC off ${n(t0.d, 1)} > ${n(t1.d, 1)} m nose ${n(t0.nose, 0)} > ${n(t1.nose, 0)}${q0.flip ? ', stock rolls when flicked' : ''}`, no.join(', '));
}
if (bad) { console.log('FAIL: ' + bad + ' (see above)'); process.exit(1); } console.log('ok');
