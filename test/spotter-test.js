// Auto-spectate (src/spotter.js): it goes where the action is, but never sooner than it's been told to, and it leaves one you picked alone.
// Run: node test/spotter-test.js
const { Spotter } = require('../src/spotter.js'); let bad = 0; const ok = (c, t) => { console.log(c ? 'ok  ' : 'BAD ', t); if (!c) bad++; };
const DT = 1 / 60, car = (id, dist, q) => Object.assign({ id, dist, v: 30, slip: 0, air: false, tip: false, bang: 0 }, q);
// run it: at(t) gives the cars; returns [seconds, car] for each switch
function run(at, secs, least, o, start) { const S = new Spotter(), out = []; let cur = start; for (let t = 0; t < secs; t += DT) { const L = at(t); if (!L.some((c) => c.id === cur)) cur = L[0].id; const to = S.update(DT, L, cur, least, typeof o === 'function' ? o(t) : o); if (to !== undefined) { out.push([t, to, S.why && S.why[1]]); cur = to; } } return out; }
{ const R = run(() => [car(0, 900), car(1, 500), car(2, 494)], 12, 8, {}, 0); ok(R.length === 1 && [1, 2].includes(R[0][1]) && /fighting/.test(R[0][2]), 'off a car all on its own, to the two fighting: ' + JSON.stringify(R)); ok(R[0][0] >= 7.9, `not before 8 s: ${R[0][0].toFixed(1)}`); }
{ const R = run((t) => [car(0, 900), car(1, 700, { bang: Math.abs(t % 2) < DT ? 6 : 0 }), car(2, 500, { slip: t % 3 < 1.5 ? 60 : 0 }), car(3, 300, { air: t % 2 < 1 }), car(4, 296), car(5, 100, { tip: t % 5 < 1 })], 120, 6, {}, 0);
  const gaps = R.map((r, i) => r[0] - (i ? R[i - 1][0] : 0)); ok(Math.min(...gaps) > 5.9, `a lot going on everywhere: ${R.length} switches in 2 minutes, never under 6 s apart (least ${Math.min(...gaps).toFixed(1)})`); ok(R.length > 3 && R.length < 20 && new Set(R.map((r) => r[1])).size > 2, 'and it gets round to several of them: ' + R.map((r) => r[1]).join(' ')); }
{ const R = run(() => [car(0, 900), car(1, 700), car(2, 500)], 60, 8, {}, 0); ok(R.length < 5, `nothing going on: it doesn't flick about (${R.length} switches in a minute)`); }
{ const R = run(() => [car(0, 900), car(1, 700), car(2, 500), car(3, 480)], 20, 5, () => ({ out: 1, cut: 100 }), 0); ok(R.length && [2, 3].includes(R[0][1]), 'an elimination line coming up: to the ones either side of the drop'); }
{ const S = new Spotter(); S.byHand(20); let t = 0, at = null; const L = [car(0, 900), car(1, 500), car(2, 494)]; for (; t < 40 && at === null; t += DT) if (S.update(DT, L, 0, 6, {}) !== undefined) at = t; ok(at > 19.9, `one picked by hand is left on: ${at.toFixed(1)} s`); }
console.log(bad ? bad + ' failed' : 'spotter: all good'); process.exit(bad ? 1 : 0);
