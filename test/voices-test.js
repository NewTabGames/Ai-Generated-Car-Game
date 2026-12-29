// Telling the engines apart (src/audio.js, voice): several of the same car must not sound the same, each kind still sounds as loud as it
// did, big ones run slower than small ones, and the first of a kind is the engine as it is. Run: node test/voices-test.js
const A = require('../src/audio.js').HCAudio, CS = new Function(A.SYNTH_SRC + '\nreturn CarSynth;')(), sr = 48000;
let bad = 0; const ok = (c, t) => { console.log(c ? 'ok  ' : 'BAD ', t); if (!c) bad++; }, F = []; for (let f = 40; f < 9000; f *= 1.26) F.push(f);
// (third-octave levels, dB, of a second of it)
function spec(p, seed) {
  const s = new CS(sr), n = 256, L = new Float32Array(n), R = new Float32Array(n), x = []; s.seed = seed; for (let i = 0; i < 1.5 * sr / n; i++) { s.set(p); s.render(L, R, n); if (i > 0.5 * sr / n) for (const v of L) x.push(v); }
  let r = 0, nan = false; for (const v of x) { r += v * v; if (!Number.isFinite(v)) nan = true; }
  return { nan, db: 10 * Math.log10(r / x.length), e: F.map((f) => { const o = s.bp(f, 4); let q = 0; for (const v of x) { const y = s.run(o, v); q += y * y; } return 10 * Math.log10(q / x.length + 1e-12); }) };
}
const apart = (a, b) => { const m = a.e.map((v, i) => v - b.e[i]), u = m.reduce((x, y) => x + y) / m.length; return Math.sqrt(m.reduce((s, v) => s + (v - u) ** 2, 0) / m.length); };
const T = { superbike: [{ cyl: 4, fmul: 1.6, loud: 0.75, open: 1, whine: 0, rpmRef: 14000, race: 0.9, rough: 0.08 }, 300, 11500], hellcat: [{ cyl: 8, fmul: 1, boost: 9, rpmRef: 6200 }, 2050, 5200], diesel: [{ cyl: 6, fmul: 0.9, deep: 0.4, loud: 0.5, open: 1, rpmRef: 3200, race: 0.4, rough: 0.2, diesel: 0.9, turbo: 1, tsz: 1.4, boost: 9 }, 3300, 2800], bagger: [{ cyl: 2, vt: 45, fmul: 0.95, deep: 0.3, loud: 0.4, open: 1, whine: 0, rpmRef: 5500, race: 0.5, rough: 0.3 }, 420, 3800], kart: [{ cyl: 2, fmul: 2.2, loud: 0.45, open: 1, whine: 0, rpmRef: 13500, race: 1, rough: 0.15, pipe: 0.8 }, 180, 11500] };
for (const [k, [q, mass, rpm]] of Object.entries(T)) {
  const base = () => ({ run: 1, vol: 0.8, engVol: 1, fxVol: 1, load: 0.95, thr: 1, rpm, ...q }), plain = spec(base(), 5), O = [0, 1, 2].map((slot) => A.voice(base(), { mass, slot })), V = O.map((o, i) => spec(o, 5 + i)); let least = 99;
  for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) least = Math.min(least, apart(V[i], V[j])); const sp = O.map((o) => o.rpm / rpm);
  ok(least > 2, `three of the same ${k}: ${least.toFixed(1)} dB apart at the least (they were under 1)`); ok(Math.max(...sp) / Math.min(...sp) > 1.35, `  running at different speeds (${sp.map((x) => x.toFixed(2)).join(', ')})`);
  ok(V.every((v) => !v.nan && Math.abs(v.db - plain.db) < 3.5), `  and none much louder than another (${V.map((v) => v.db.toFixed(0)).join(', ')} dB; as it was ${plain.db.toFixed(0)})`);
}
const speed = (o, mass) => A.voice(Object.assign({ rpm: 1, rpmRef: 1, fmul: 1 }, o), { mass, slot: 0 }).rpm, R = [speed({ cyl: 2 }, 180), speed({ cyl: 4 }, 300), speed({ cyl: 6 }, 1750), speed({ cyl: 8 }, 2050), speed({ cyl: 8 }, 4500), speed({ cyl: 8, diesel: 0.9 }, 14000)];
ok(R.every((v, i) => !i || v < R[i - 1] + 1e-9), `the bigger and heavier the slower: kart, superbike, GT-R, Hellcat, monster truck, coach ${R.map((v) => v.toFixed(2)).join(', ')}`);
ok(speed({ ev: 1 }, 500) === 1 && A.family({ cyl: 4 }) !== A.family({ cyl: 8 }) && A.family({ cyl: 2 }) !== A.family({ cyl: 2, vt: 45 }), 'electric motors as they are, and a kind is a kind');
console.log(bad ? bad + ' failed' : 'voices: all good'); process.exit(bad ? 1 : 0);
