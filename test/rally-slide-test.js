// Group B holds the road: full gas out of a corner steps the tail out a bit, it doesn't throw the car round. Traction control Off, the worst case.
// Run: node test/rally-slide-test.js
const V = require('../src/vehicle.js'); let bad = 0; const ok = (c, t) => { console.log(c ? 'ok  ' : 'BAD ', t); if (!c) bad++; };
const flat = (sf) => ({ C: { WATER_LEVEL: -1e4 }, ground(x, z, o) { o.h = 0; o.nx = 0; o.ny = 1; o.nz = 0; o.surface = sf; return o; }, collidersNear(x, z, r, c, b) { c.length = 0; b.length = 0; } });
// (how far it points away from where it's going, degrees)
const slip = (v) => { const a = 1 - 2 * (v.qy * v.qy + v.qz * v.qz), b = 2 * (v.qx * v.qz - v.qy * v.qw); return Math.abs(Math.atan2(v.vx * a + v.vz * b, v.forwardSpeed)) * 57.3; };
function worst(sf, v0, hand, id, op) {
  const def = V.CARS[id || 'rally'].make(op || 'gb'), s = JSON.parse(JSON.stringify(def.spec)), P = id && V.OFFROAD_PKG(id, def.cls, null); if (P) { s.frontTire = P.front; s.rearTire = P.rear; }
  const v = new V.Vehicle(flat(sf), s), dt = 1 / 120;
  v.setTransmission('auto'); v.setTires(s.frontTire, s.rearTire); v.applySpec(); v.reset(0, 0, 0, 0, -1); v.running = true; v.eOmega = 200; v.park = false; v.gear = 1; v.tcMode = 3; for (const w of v.wheels) w.temp = 45;
  for (let i = 0; i < 4000 && v.forwardSpeed < v0; i++) { v.input.throttle = 0.7; v.step(dt); }
  const st = Math.min(1, (sf === 0 ? 5 : 3.4) / (v0 * v0) * s.wheelbase / s.maxSteer * 1.3); let most = 0;
  for (let t = 0; t < 4; t += dt) {
    const hold = Math.max(0, Math.min(1, 0.2 + (v0 - v.forwardSpeed) * 0.3));
    if (hand) { const on = t > 1 && t < 1.35; v.input.steer = t < 2 ? st * 1.3 : 0; v.input.handbrake = on ? 1 : 0; v.input.throttle = on ? 0 : hold; }
    else { v.input.steer = st * Math.min(1, t * 4); v.input.throttle = t > 1.2 ? 1 : hold; }
    v.step(dt); if (Math.hypot(v.vx, v.vz) > 4) most = Math.max(most, slip(v));
  }
  return most;
}
for (const [sf, name, v0, lim] of [[1, 'gravel', 12, 20], [1, 'gravel', 20, 12], [0, 'asphalt', 12, 40], [0, 'asphalt', 20, 20]]) { const a = worst(sf, v0); ok(a < lim, `flat out from ${Math.round(v0 * 2.237)} mph in a corner, ${name}: ${a.toFixed(0)} degrees sideways (under ${lim})`); }
for (const v0 of [12, 20]) { const a = worst(1, v0, true); ok(a < 25, `a tug on the handbrake at ${Math.round(v0 * 2.237)} mph, gravel: ${a.toFixed(0)} degrees (under 25)`); }
// on its off-road tyres, on everything an offroad course is made of (the wide rear ones were never being fitted); and the racing mowers
ok(V.OFFROAD_PKG('rally', V.CARS.rally.make('gb').cls, null).rear === 'rallyKnobW', 'Group B gets its own wide rear off-road tyres');
for (const [sf, name] of [[1, 'gravel'], [2, 'grass'], [3, 'mud'], [6, 'sand']]) { const a = worst(sf, 12, false, 'rally', 'gb'); ok(a < 25, `off-road tyres, flat out from 27 mph in a corner, ${name}: ${a.toFixed(0)} degrees (under 25)`); }
console.log(bad ? bad + ' failed' : 'rally slide: all good'); process.exit(bad ? 1 : 0);
