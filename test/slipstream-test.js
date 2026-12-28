// The slipstream (vehicle.js: slipstream): how much drag is left right behind a car, further back, off to the side, behind big and
// small ones - and what it's worth: top speed and passing speed on the full physics. Run: node test/slipstream-test.js
const V = require('../src/vehicle.js'), W = require('../src/worldgen.js'), S = V.Vehicle.slipstream, cda = V.Vehicle.cdaOf;
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } };
const mk = (id, o) => { const D = id === 'hellcat' ? { spec: V.SPEC } : V.CARS[id].make ? V.CARS[id].make(o) : V.CARS[id]; return new V.Vehicle({ C: W.C, ground: (x, z, g) => { g.h = 0; g.nx = 0; g.ny = 1; g.nz = 0; g.surface = 0; return g; }, collidersNear: (x, z, r, c, b) => { c.length = b.length = 0; } }, JSON.parse(JSON.stringify(D.spec))); };
const v = mk('hellcat'), hl = (v.spec.bodyRear - v.spec.bodyFront) / 2; v.vz = -60; v.px = v.pz = 0;
const other = (gap, off, id, sp) => { const s = mk(id || 'hellcat').spec, l = (s.bodyRear - s.bodyFront) / 2; return { x: off || 0, z: -(gap + hl + l), vx: 0, vz: -(sp || 60), hw: s.bodyHalfW, hl: l, cda: cda(s) }; };
const at = (...a) => S(v, [other(...a)], 1), near = at(2), mid = at(15), far = at(40);
console.log('drag left behind a Hellcat at 2 / 15 / 40 m:', near.toFixed(2), mid.toFixed(2), far.toFixed(2));
ok(near > 0.5 && near < 0.68, 'a good 40% less on its bumper'); ok(mid > near && mid < 0.85, 'less of it 15 m back'); ok(far > 0.92 && far < 1, 'hardly any 40 m back'); ok(at(70) === 1, 'none past 65 m');
ok(at(8, 4) === 1 && at(8, 1) > at(8, 0), 'only behind it, not beside'); ok(S(v, [{ ...other(5), z: 20 }], 1) === 1, 'not in front of it'); ok(at(5, 0, 'hellcat', 5) === 1, 'not behind a parked one');
ok(at(5, 0, 'coach') < at(5) && at(5, 0, 'kart') > at(5), 'more behind a coach, less behind a kart'); { const T = S(v, [other(4), other(14)], 1); ok(T < at(4) && T >= 0.35, 'behind two: a bit less again'); } ok(S(v, [other(2)], 0) === 1, 'switched off: none');
// flat out down an endless straight, alone and 5 m behind another
const top = (d) => { const c = mk('hellcat'); c.reset(0, 0, 0, 0, -1); c.setTransmission('auto'); c.startEngine(); c.selectDrive(); c.draft = d; let t150 = 0; for (let t = 0; t < 70; t += 1 / 60) { c.input.throttle = t > 1 ? 1 : 0; c.step(1 / 60); const s = c.forwardSpeed * 2.23694; if (!t150 && s > 150) t150 = t; } return [c.forwardSpeed * 2.23694, t150]; };
const A = top(1), B = top(at(5)); console.log(`Hellcat: ${A[0].toFixed(0)} mph alone, ${B[0].toFixed(0)} in the slipstream · 0-150 in ${A[1].toFixed(1)} / ${B[1].toFixed(1)} s`); ok(B[0] > A[0] + 8 || B[1] < A[1] - 0.4, 'worth something');
console.log(bad ? bad + ' failed' : 'slipstream: all good'); process.exit(bad ? 1 : 0);
