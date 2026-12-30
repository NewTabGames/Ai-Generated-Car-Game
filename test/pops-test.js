// Overrun pops after a lift off full throttle, whatever the release: a keyboard key (1 to 0 in one frame), a pedal eased
// off over 0.15 s, a trigger over 0.4 s - at 40-50 mph in the Hellcat, the Superbird and the hot rod. (Before: only the key.)
const { Vehicle, CARS } = require('../src/vehicle.js');
const MPH = 2.23694;
const flat = { C: { WATER_LEVEL: -1e4 }, ground(x, z, o) { o.h = 0; o.nx = 0; o.ny = 1; o.nz = 0; o.surface = 0; return o; }, collidersNear(x, z, r, c, b) { c.length = 0; b.length = 0; } };
let bad = 0;
for (const id of ['hellcat', 'superbird', 'hotrod']) {
  const row = [];
  for (const rel of [0, 0.15, 0.4]) {
    const def = CARS[id], sp = JSON.parse(JSON.stringify(def.spec)), v = new Vehicle(flat, sp);
    v.setTires(v.spec.frontTire, v.spec.rearTire); v.reset(0, 0, 0, 0, -1); v.running = true; v.eOmega = v.spec.idleRpm / 9.549; v.park = false; v.gear = 1; v.tcMode = 1;
    const fr = 1 / 60;
    for (let i = 0; i < 60 * 30 && v.forwardSpeed * MPH < 40; i++) { v.input.throttle = 0.35; v.step(fr); }
    for (let i = 0; i < 60; i++) { v.input.throttle = 1; v.step(fr); }                    // a second flat out
    const b0 = v.events.backfire, rpm = Math.round(v.rpm());
    for (let t = 0; t < 2; t += fr) { v.input.throttle = rel ? Math.max(0, 1 - t / rel) : 0; v.step(fr); }
    const pops = v.events.backfire - b0;
    if (!pops) bad++;
    row.push(`release ${rel ? rel + ' s' : 'instant'}: ${pops} pops (${rpm} rpm, ${(v.forwardSpeed * MPH).toFixed(0)} mph)`);
  }
  console.log(`== ${id}\n  ` + row.join('\n  '));
}
if (bad) { console.log('FAIL: a lift with no pops'); process.exit(1); }

// A tap of the throttle pops once, now and then twice; held a good while at high revs it crackles. Every vehicle with an engine that pops
const many = [];
for (const id of Object.keys(CARS)) {
  const def = CARS[id]; if (!def || !def.spec) continue;
  const sp = JSON.parse(JSON.stringify(def.spec)); if (sp.electric || !((sp.popScale === undefined ? 1 : sp.popScale) >= 1)) continue;
  const run = (hold, n) => { const out = []; for (let k = 0; k < n; k++) {
    const v = new Vehicle(flat, JSON.parse(JSON.stringify(sp))), fr = 1 / 60; v.setTires(v.spec.frontTire, v.spec.rearTire); v.reset(0, 0, 0, 0, -1); v.running = true; v.gear = 0; v.eOmega = v.spec.idleRpm / 9.549;
    const red = v.spec.redlineRpm || 6000; let top = 0, held = 0;
    // (out of gear: up to 60 % of the redline and straight off it, or kept up near the top)
    for (let i = 0; i < 240 && (hold ? held < hold : v.rpm() < 0.6 * red); i++) { v.input.throttle = v.rpm() > 0.93 * red ? 0.62 : 1; v.step(fr); if (v.rpm() > 0.6 * red) held += fr; top = Math.max(top, v.rpm() / red); }
    const b0 = v.events.backfire; for (let t = 0; t < 2.5; t += fr) { v.input.throttle = 0; v.step(fr); }
    if (top > 0.55) out.push(v.events.backfire - b0); } return out; };
  const tap = run(0, 12), long = run(3, 5), avg = (a) => a.reduce((x, y) => x + y, 0) / a.length; if (!tap.length || !long.length) { console.log('  ' + id + ': does not rev out of gear'); continue; }
  const ok = Math.max(...tap) <= 2 && avg(tap) >= 0.8 && avg(long) >= 3 && avg(long) > 2 * avg(tap); if (!ok) many.push(id);
  console.log(`${ok ? 'ok  ' : 'BAD '} ${id}: a tap ${tap.join('')} | held 3 s ${long.join(' ')}`);
}
if (many.length) { console.log('FAIL: ' + many.join(', ')); process.exit(1); }
