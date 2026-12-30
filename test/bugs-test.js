// Bugs that were found and fixed, so they stay fixed: the drag strip's walls stop a car, an RC truck in deep water isn't flung out of it,
// a front-wheel drive car's traction control works, and no part of a cockpit is left out behind a comment.
// Run: node test/bugs-test.js
const fs = require('fs'), path = require('path'), W = require('../src/worldgen.js'), V = require('../src/vehicle.js');
let bad = 0; const ok = (c, t) => { console.log(c ? 'ok  ' : 'BAD ', t); if (!c) bad++; };
const car = (id, world, op) => { const D = V.CARS[id], def = !D ? { spec: V.SPEC } : D.make ? D.make(op) : D, v = new V.Vehicle(world, JSON.parse(JSON.stringify(def.spec))); v.setTransmission('auto'); v.applySpec(); v.tcMode = 1; return v; };
const flat = { C: { WATER_LEVEL: -1e4 }, ground(x, z, o) { o.h = 0; o.nx = 0; o.ny = 1; o.nz = 0; o.surface = 0; return o; }, collidersNear(x, z, r, c, b) { c.length = 0; b.length = 0; } };
{ W.setMap('drag'); const v = car('hellcat', { C: W.C, ground: W.ground, collidersNear: W.collidersNear }); let far = 0;
  for (const z of [-60, -180, -320]) { v.reset(4, 0.6, z, 0.94, -0.34); v.vx = 23; v.vz = -8; for (let i = 0; i < 120; i++) { v.step(1 / 60); far = Math.max(far, Math.abs(v.px)); } }
  ok(far < 8.5, `the drag strip's walls stop a car at 55 mph (it got ${far.toFixed(1)} m out)`); }
{ const wet = Object.assign({}, flat, { C: { WATER_LEVEL: 0 }, ground(x, z, o) { o.h = -1.2; o.nx = 0; o.ny = 1; o.nz = 0; o.surface = 4; return o; } }), v = car('rc', wet); v.reset(0, -1.1, 0, 0, -1); let hi = -9; for (let i = 0; i < 300; i++) { v.step(1 / 60); hi = Math.max(hi, v.py); }
  ok(hi < 0.5 && Number.isFinite(v.py), `the RC truck stays in deep water (${hi.toFixed(1)} m at the highest)`); }
{ const v = car('prius', flat); v.reset(0, 0.6, 0, 0, -1); v.running = true; v.selectDrive ? v.selectDrive() : (v.park = false, v.gear = 1); v.input.throttle = 1; let slip = 0; for (let i = 0; i < 240; i++) { v.step(1 / 60); if (i > 60) for (const w of v.wheels) slip = Math.max(slip, Math.abs(w.omega * w.radius) - Math.abs(v.forwardSpeed)); }
  ok(slip < 5, `the Prius's traction control watches the wheels that drive it (${slip.toFixed(1)} m/s of spin)`); }
{ const s = fs.readFileSync(path.join(__dirname, '../src/crushers.js'), 'utf8'), c = fs.readFileSync(path.join(__dirname, '../src/carmodel.js'), 'utf8'); ok(!/\/\/[^\n]*trim\(new THREE/.test(c) && s.length > 0, 'no parts of the cockpit left behind a comment'); }
if (bad) { console.log(bad + ' failed'); process.exitCode = 1; } else console.log('bugs: all good');
