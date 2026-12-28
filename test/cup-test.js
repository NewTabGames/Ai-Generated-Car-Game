// The championship's and the elimination race's sums (src/cup.js): who goes out and when, points, ties, the season's courses.
// Run: node test/cup-test.js
const C = require('../src/cup.js'), W = require('../src/worldgen.js');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } };
const rng = (s) => () => (s = s * 16807 % 2147483647) / 2147483647;

// ---- elimination: random races, every size of field: exactly the right number of laps, one left, nobody out twice, the slowest first
for (const n of [2, 3, 5, 8, 11, 30, 61]) for (const out of [1, 2, 3, 5]) for (const warm of [0, 1, 2]) {
  const r = rng(n * 97 + out * 13 + warm + 1), laps = C.elimLaps(n, out, warm), L = 1000, cars = Array.from({ length: n }, (_, i) => ({ id: i, v: 40 + 0.4 * i, dist: -10 * i, fin: 0, out: 0 })); let round = 0, seq = 0, t = 0, guard = 0;
  while (!cars.some((c) => c.fin) && guard++ < 1e6) {
    t += 0.1; for (const c of cars) if (!c.out) { c.dist += c.v * 0.1 * (0.9 + 0.2 * r()); if (c.dist >= laps * L) c.fin = t; }
    const g = C.elimCheck(cars, round, L, out, warm);
    if (g) {
      const alive = cars.filter((c) => !c.out), worst = alive.slice().sort((a, b) => a.dist - b.dist).slice(0, g.length).map((c) => c.id);
      ok(g.join() === worst.join(), `the last ones go, last first (${n}/${out}/${warm})`); ok(g.length === Math.min(out, alive.length - 1), 'as many as should');
      ok(Math.max(...alive.map((c) => c.dist)) >= (warm + round + 1) * L - 1e-6, 'not before the lap is done'); round++; for (const i of g) { ok(!cars[i].out, 'out once'); cars[i].out = ++seq; }
    }
  }
  const last = C.elimCheck(cars, round, L, out, warm); if (last) for (const i of last) cars[i].out = ++seq;
  ok(cars.filter((c) => !c.out).length === 1, `one left (${n}/${out}/${warm}): ${cars.filter((c) => !c.out).length}`);
  const O = cars.slice().sort(C.order); ok(O[0].fin > 0 && !O[0].out, 'the winner first'); ok(O.slice(1).every((c, i, a) => !i || a[i - 1].out > c.out), 'then the last to go out'); ok(seq === n - 1, 'everyone else went');
}
ok(C.elimCheck([{ dist: 999 }, { dist: 500 }], 0, 1000, 1, 0) === null, 'nobody goes early');
ok(C.elimCheck([{ dist: 1000 }, { dist: 500 }, { dist: 1200 }], 0, 1000, 1, 1) === null, 'nor on the warm-up lap');
ok(C.elimDanger([{ dist: 9 }, { dist: 5 }, { dist: 7 }, { dist: 1, out: 1 }], 1).join() === '1', 'who is in danger');

// ---- points and the table
ok(C.pointsFor('classic', 0, 8) === 25 && C.pointsFor('classic', 10, 20) === 0 && C.pointsFor('all', 7, 8) === 1 && C.pointsFor('all', 0, 8) === 11 && C.pointsFor('podium', 2, 8) === 1, 'points');
{ const S = C.standings([['a', 'b', 'c'], ['b', 'a', 'c']], 'classic'); ok(S.map((e) => e.id).join() === 'b,a,c' && S[0].pts === 43 && S[1].pts === 43, 'level on everything: the last race decides'); }
{ const S = C.standings([['a', 'b', 'c', 'd'], ['c', 'd', 'b', 'a'], ['b', 'c', 'd', 'a']], 'podium'); ok(S.reduce((t, e) => t + e.pts, 0) === 27, 'every point given out'); ok(S[0].id === 'b' && S[0].wins === 1, 'the table'); }
ok(C.clinched([['a', 'b'], ['a', 'b'], ['a', 'b'], ['a', 'b']], 'classic', 5) === true && C.clinched([['a', 'b']], 'classic', 3) === false && C.clinched([], 'classic', 3) === false, 'settled early');

// ---- the season: every setting kept, every surprise settled, no course twice running, all of them real courses
for (let s = 1; s < 400; s++) {
  const r = rng(s), q = s % 3 ? C.setupRandom(r) : C.setupNorm({ races: [{ c: 'mud', laps: 5, kind: 'elim' }, {}, { c: 'mowwind' }, { len: 'long', twist: 'flowing', c: 'prep' }, {}], elim: 'none', pts: 'nonsense', cars: 7 }), P = C.schedule(q, r);
  ok(P.length === q.races.length && P.length >= 2 && P.length <= C.MOST, 'as many races');
  P.forEach((e, i) => {
    ok(C.COURSES[e.c] && C.COURSES[e.c][1] === e.map && (e.kind === 'elim' || e.kind === 'laps') && C.LAPS.includes(e.laps), 'a whole race'); ok(!i || P[i - 1].c !== e.c, 'not the same one twice running');
    if (e.cfg) { const N = (e.map === 'road' ? W.roadNormalize : W.offNormalize)(e.cfg); ok(Object.keys(e.cfg).every((k) => N[k] === e.cfg[k]), 'settings the course generator knows: ' + JSON.stringify(e.cfg)); }
    if (q.races[i].c) ok(e.c === q.races[i].c, 'where you said');
  });
  if (!(s % 3)) { ok(P[0].laps === 5 && P[0].kind === 'elim' && P[3].cfg.len === 'long' && P[3].cfg.twist === 'flowing' && P[3].cfg.surf === 'prep' && q.pts === 'classic' && q.cars === 'same', 'custom settings kept'); }
  else { const c = P.map((e) => e.c); ok(P.length > 9 || new Set(c).size === c.length, 'no course twice till they have all been had'); }
}
console.log(bad ? bad + ' failed' : 'championship and elimination: all good'); process.exit(bad ? 1 : 0);
