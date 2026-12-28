// Your ghost (src/ghost.js): a lap written down, squeezed, saved and played back is the lap that was driven, and the gap to it's right.
// Run: node test/ghost-test.js
const H = require('../src/ghost.js'); let bad = 0; const ok = (c, t) => { console.log(c ? 'ok  ' : 'BAD ', t); if (!c) bad++; };
// a lap of a circle, 60 s of it, over hills, at uneven frame times, with a reset at 30 s (thrown back 20 m)
const R = 300, V = 2 * Math.PI * R / 60, where = (t) => { const s = t * V - (t >= 30 ? 20 : 0), a = s / R; return { s, x: 4000 + R * Math.cos(a), y: 50 + 4 * Math.sin(3 * a), z: -3000 + R * Math.sin(a), h: -a }; }, quat = (h) => ({ x: 0, y: Math.sin(h / 2), z: 0, w: Math.cos(h / 2) });
const rec = new H.Rec(); let t = 0, r = 7; const T = 60 + 20 / V; for (; t < T; t += 0.004 + 0.02 * ((r = r * 16807 % 2147483647) / 2147483647)) { const p = where(t); rec.add(t, p, quat(p.h), 0.2 * Math.sin(t), p.s - 10); }
const e = Object.assign(H.pack(rec), { t: T, d: 1 }), P = new H.Play(JSON.parse(JSON.stringify(e))), o = {}; let worst = 0, turn = 0, gap = 0;
for (let u = 0.2; u < T - 0.3; u += 0.0137) { if (Math.abs(u - 30) < 0.25) continue; const p = where(u); P.at(u, o); worst = Math.max(worst, Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z)); const q = quat(p.h); turn = Math.max(turn, 1 - Math.abs(q.y * o.qy + q.w * o.qw)); if (u < 29 || u > 32) gap = Math.max(gap, Math.abs(P.when(p.s - 10) - u)); }
ok(worst < 0.06, `played back within ${(worst * 100).toFixed(1)} cm of where it was`); ok(turn < 1e-4, 'and pointing the same way'); ok(gap < 0.03, `the gap to it's right within ${gap.toFixed(3)} s`);
ok(P.at(T + 1, o) === false, 'it goes when its lap is over'); ok(e.b.length < 60 * 260, `a minute's lap takes ${(e.b.length / 1024).toFixed(0)} KB`);
{ const box = { m: {}, getItem(k) { return this.m[k] || null; }, setItem(k, v) { if (v.length > 60000) throw new Error('full'); this.m[k] = v; }, removeItem(k) { delete this.m[k]; } }, S = new H.Store(box, 5);
  S.put('A', 'f', 'viper', Object.assign({}, e, { t: 50, d: 1 })); S.put('A', 'f', 'kart', Object.assign({}, e, { t: 44, d: 2 })); S.put('A', 's', 'viper', Object.assign({}, e, { t: 55, d: 3 }));
  ok(S.best('A', 'f', 'viper').t === 50 && S.best('A', 'f', 'gtr').t === 44 && S.best('A', 's', 'gtr').t === 55 && !S.best('B', 'f', 'viper'), 'this car\'s own lap first, or your quickest in anything; standing and flying laps apart');
  ok(S.save(), 'saves'); const Q = new H.Store(box, 5); ok(Q.best('A', 's', 'viper').b === e.b, 'and reads back'); for (let i = 0; i < 9; i++) Q.put('C' + i, 'f', 'x', Object.assign({}, e, { d: 10 + i })); ok(Q.save() && Object.keys(Q.L).length <= 5 && Q.best('C8', 'f', 'x'), `with no room for them all the oldest go (${Object.keys(Q.L).length} left)`); }
console.log(bad ? bad + ' failed' : 'ghost: all good'); process.exit(bad ? 1 : 0);
