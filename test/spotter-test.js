// Auto-spectate (src/spotter.js): it goes where the action is, but never sooner than it's been told to, and it leaves one you picked alone.
// Run: node test/spotter-test.js
const { Spotter } = require('../src/spotter.js'); let bad = 0; const ok = (c, t) => { console.log(c ? 'ok  ' : 'BAD ', t); if (!c) bad++; };
const DT = 1 / 60, car = (id, dist, q) => Object.assign({ id, dist, v: 30, slip: 0, air: false, tip: false, bang: 0 }, q);
let rs = 11; const rnd = () => (rs = rs * 16807 % 2147483647) / 2147483647;
// run it: at(t) gives the cars; returns [seconds, car] for each switch
function run(at, secs, o, start) { const S = new Spotter(rnd), out = []; let cur = start; for (let t = 0; t < secs; t += DT) { const L = at(t); if (!L.some((c) => c.id === cur)) cur = L[0].id; const to = S.update(DT, L, cur, typeof o === 'function' ? o(t) : o); if (to !== undefined) { out.push([t, to, S.why && S.why[1]]); cur = to; } } return out; }
const gaps = (R) => R.map((r, i) => r[0] - (i ? R[i - 1][0] : 0)), show = (R) => R.map((r) => r[1] + '@' + r[0].toFixed(0)).join(' ');
{ const R = run(() => [car(0, 900), car(1, 500), car(2, 494)], 14, {}, 0); ok(R.length === 1 && [1, 2].includes(R[0][1]) && /fighting/.test(R[0][2]), 'off a car all on its own, to the two fighting: ' + show(R)); ok(R[0][0] >= 4.9, `not at once: ${R[0][0].toFixed(1)} s`); }
{ const R = run((t) => [car(0, 900), car(1, 700, { bang: Math.abs(t % 2) < DT ? 6 : 0 }), car(2, 500, { slip: t % 3 < 1.5 ? 60 : 0 }), car(3, 300, { air: t % 2 < 1 }), car(4, 296), car(5, 100, { tip: t % 5 < 1 })], 180, {}, 0), g = gaps(R);
  ok(Math.min(...g) > 4.9 && Math.max(...g) < 45, `a lot going on everywhere: ${R.length} switches in 3 minutes, ${Math.min(...g).toFixed(0)} to ${Math.max(...g).toFixed(0)} s on each`); ok(Math.max(...g) - Math.min(...g) > 4, 'as long as each of them is worth, not by the clock'); ok(R.length > 6 && R.length < 25 && new Set(R.map((r) => r[1])).size > 2, 'and it gets round to several of them: ' + show(R)); }
{ const R = run(() => [car(0, 900), car(1, 700), car(2, 500)], 60, {}, 0); ok(R.length >= 2 && R.length < 9, `nothing going on: round them all, without flicking about (${show(R)})`); }
{ const duel = run(() => [car(0, 900), car(1, 894), car(2, 500)], 60, {}, 0), solo = run(() => [car(0, 900), car(1, 700), car(2, 500)], 60, {}, 0), first = (R) => (R.length ? R[0][0] : 60); ok(first(duel) > first(solo) + 5, `longer on a fight for the lead (${first(duel).toFixed(0)} s) than on a car on its own (${first(solo).toFixed(0)} s)`); }
{ const R = run((t) => [car(0, 900), car(1, 894), car(2, 500), car(3, 497, { bang: t > 9 && t < 9 + DT ? 9 : 0, tip: t > 9 && t < 14 })], 16, {}, 0); ok(R.length && [2, 3].includes(R[0][1]) && R[0][0] < 13, `a big one somewhere else: there within ${(R[0][0] - 9).toFixed(1)} s`); }
{ const R = run((t) => [car(0, 900, { slip: t < 11.5 ? 50 : 0 }), car(1, 700), car(2, 500)], 30, {}, 0); ok(!R.length || R[0][0] > 11.4, 'never away from one in the middle of a slide'); }
{ const R = run(() => [car(0, 900), car(1, 700), car(2, 500), car(3, 480)], 20, () => ({ out: 1, cut: 100 }), 0); ok(R.length && [2, 3].includes(R[0][1]), 'an elimination line coming up: to the ones either side of the drop'); }
{ const S = new Spotter(rnd); S.byHand(20); let t = 0, at = null; const L = [car(0, 900), car(1, 500), car(2, 494)]; for (; t < 40 && at === null; t += DT) if (S.update(DT, L, 0, {}) !== undefined) at = t; ok(at > 19.9, `one picked by hand is left on: ${at.toFixed(1)} s`); }
console.log(bad ? bad + ' failed' : 'spotter: all good'); process.exit(bad ? 1 : 0);
