// Road Course: every length x corners x hills, a few seeds each - how long generating takes, the course's length against the
// target, its tightest corner, how close it comes to itself, the start straight, the grades, what's under the wheels (asphalt or
// prepped all the way, gravel in the traps, grass past them), and that a course code gives the same course again.
// Env: SEEDS (default 3)
const W = require('../src/worldgen.js');
const SEEDS = +(process.env.SEEDS || 3), RMIN = { flowing: 45, mixed: 24, technical: 16 }, GR = { flat: 0.015, rolling: 0.05, hilly: 0.085 };
let bad = 0;
for (const len of ['short', 'medium', 'long']) for (const twist of ['flowing', 'mixed', 'technical']) for (const hills of ['flat', 'rolling', 'hilly']) {
  const rows = [];
  for (let k = 0; k < SEEDS; k++) {
    const surf = k & 1 ? 'prep' : 'street', cfg = { surf, len, twist, hills, laps: 3, width: ['normal', 'wide', 'narrow'][k % 3], seed: 1000 + k * 7919 };
    const code = W.roadCode(cfg), back = W.roadParse(code); if (!back || W.roadCode(back) !== code || JSON.stringify(back) !== JSON.stringify(W.roadNormalize(cfg))) { console.log('CODE ROUND TRIP FAILED', code); bad++; }
    const t0 = Date.now(); W.setRoad(cfg); W.setMap('road'); const T = W.track, ms = Date.now() - t0, n = T.n, ds = T.L / n, hw = T.W / 2, g = {}, why = [];
    let rmin = 1e9, grade = 0, close = 1e9, str = 0, run = 0, corners = 0, wrong = 0, traps = 0, kink = 0;
    for (let i = 0; i < n; i++) {
      const R = Math.abs(T.R[i]); rmin = Math.min(rmin, R); grade = Math.max(grade, Math.abs(T.hc[(i + 1) % n] - T.hc[i]) / ds); if (R < 150 && Math.abs(T.R[(i + n - 1) % n]) >= 150) corners++;
      kink = Math.max(kink, Math.abs(T.hc[(i + 4) % n] - 2 * T.hc[i] + T.hc[(i + n - 4) % n]) / (16 * ds * ds));
      for (const f of [-1, 0, 1]) { const o = f * (hw + 0.8); W.ground(T.x[i] - T.tz[i] * o, T.z[i] + T.tx[i] * o, g); if (g.surface !== (surf === 'prep' ? 5 : 0)) wrong++; }
      if (Math.abs(T.trap[i]) > 0.7) { const o = Math.sign(T.trap[i]) * (hw + 4); W.ground(T.x[i] - T.tz[i] * o, T.z[i] + T.tx[i] * o, g); if (g.surface !== 1) wrong++; traps++; }
    }
    for (let i = 0; i < 2 * n; i++) { run = Math.abs(T.R[i % n]) > 400 ? run + 1 : 0; str = Math.max(str, run * ds); }
    for (let i = 0; i < n; i += 3) for (let j = 0; j < n; j += 3) { let q = Math.abs(T.s[i] - T.s[j]); q = Math.min(q, T.L - q); if (q > 200) close = Math.min(close, Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j])); }
    // (the start: straight from the back of the front rows to past the line, heading -z)
    let sr = 1e9; for (let j = -30; j <= 8; j++) sr = Math.min(sr, Math.abs(T.R[(j + n) % n]));
    const st = W.trackSpawn(); if (Math.hypot(st.x, st.z - 14) > 1.5 || st.tz > -0.98) why.push('START');
    if (ms > 2500) why.push('SLOW'); if (Math.abs(T.L / W.OFF_LEN[len] - 1) > 0.03) why.push('LENGTH'); if (rmin < RMIN[twist] * 0.9) why.push('TOO TIGHT'); if (close < 2 * hw + 12) why.push('TOO CLOSE'); if (str < 150) why.push('NO STRAIGHT'); if (sr < 200) why.push('START BENDS'); if (grade > GR[hills] + 0.02) why.push('GRADE'); if (wrong) why.push('SURFACE x' + wrong); if (corners < 4) why.push('NO CORNERS');
    if (JSON.stringify(W.chunkProps(0, 0).trees.length) === undefined) why.push('PROPS'); if (why.length) bad++;
    rows.push(`${code} ${ms} ms, ${Math.round(T.L)} m, ${corners} corners, tightest ${rmin.toFixed(0)} m, straight ${Math.round(str)} m, itself ${close.toFixed(0)} m, grade ${(grade * 100).toFixed(1)}%, brow ${(1 / Math.max(1e-5, kink)).toFixed(0)} m, traps ${Math.round(traps * ds)} m${T.uStands ? '' : ', no stands'}${why.length ? '   PROBLEM: ' + why.join(', ') : ''}`);
  }
  console.log(`== ${len} ${twist} ${hills}\n  ` + rows.join('\n  '));
}
{ const go = () => { W.setRoad(W.roadParse('ROD-PL2TWH-ABC12')); W.setMap('road'); return Array.from(W.track.x.slice(0, 400)).concat(Array.from(W.track.hc)).join(); }, a = go(); W.setMap('dunes'); delete require.cache[require.resolve('../src/worldgen.js')]; const W2 = require('../src/worldgen.js'); W2.setRoad(W2.roadParse('ROD-PL2TWH-ABC12')); W2.setMap('road'); if (Array.from(W2.track.x.slice(0, 400)).concat(Array.from(W2.track.hc)).join() !== a) { console.log('NOT DETERMINISTIC'); bad++; } }
console.log(bad ? `${bad} PROBLEMS` : 'all ok'); process.exit(bad ? 1 : 0);
