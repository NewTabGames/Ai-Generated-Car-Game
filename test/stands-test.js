// Every vehicle, every version of it: put down on flat ground it stands on its own wheels (not on its belly, its casters or its
// wheelie bar), and with the gas down on dirt it drives off. (The Hayabusa scooter once stood on its stabilisers and went nowhere.)
//   node test/stands-test.js
const V = require('../src/vehicle.js'), C = V.CARS;
const world = (surface) => ({ C: { WATER_LEVEL: -1e4 }, ground: (x, z, o) => { o = o || {}; o.h = 0; o.nx = 0; o.ny = 1; o.nz = 0; o.surface = surface; return o; }, collidersNear: (x, z, r, c, b) => { c.length = 0; b.length = 0; } });
const SKIP = new Set(['unicycle', 'landspeeder', 'tank', 'sandcrawler']);       // (one wheel, none, tracks)
let bad = 0, n = 0;
for (const id of Object.keys(C)) {
  const D = C[id]; if (SKIP.has(id)) continue;
  const keys = D.classes ? Object.keys(D.classes) : D.engines ? ['', ...Object.keys(D.engines)] : [''];
  for (const k of keys) {
    let def; try { def = D.make ? D.make(k || undefined) : D; } catch (e) { continue; }
    if (!def || !def.spec) continue;
    const s = def.spec, run = (surface) => { const v = new V.Vehicle(world(surface), JSON.parse(JSON.stringify(s))); v.setTires(v.spec.frontTire, v.spec.rearTire); v.reset(0, 0, 0, 0, -1); v.setTransmission('auto'); v.running = true; v.eOmega = v.spec.idleRpm / 9.549; if (v.spec.jet) v.jetN = v.spec.jet.idle; v.park = false; v.input.brake = 1; for (let i = 0; i < 180; i++) v.step(1 / 60); v.input.brake = 0; return v; };
    const v = run(0), F = v.wheels.reduce((a, w) => a + (w.contact ? w.Fz : 0), 0), share = F / (v.spec.mass * 9.81), off = v.wheels.filter((w) => !w.contact).length;
    const u = run(2); u.selectDrive(); for (let i = 0; i < 480; i++) { u.input.throttle = 1; u.step(1 / 60); }
    const far = Math.hypot(u.vx, u.vz), ok = share > 0.9 && !off && far > 3; n++;
    if (!ok) { bad++; console.log('BAD  ' + id + (k ? ':' + k : '') + ': wheels carry ' + (share * 100).toFixed(0) + ' % of it, ' + off + ' off the ground, ' + far.toFixed(1) + ' m/s after 8 s flat out on dirt'); }
  }
}
console.log(bad ? 'FAIL: ' + bad + ' of ' + n : 'PASS: all ' + n + ' stand on their wheels and drive off');
process.exit(bad ? 1 : 0);
