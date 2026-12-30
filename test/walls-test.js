// A race's invisible walls (wallsOf in src/worldgen.js): no way over to another bit of the course, far off where there's nothing to gain. Run: node test/walls-test.js
const W = require('../src/worldgen.js'); let bad = 0; const ok = (c, t) => { console.log(c ? 'ok  ' : 'BAD ', t); if (!c) bad++; };
const runs = [['rally', 10], ['rallywind', 10], ['mowwind', 6], ['road', 12, () => W.setRoad(W.roadParse('ROD-PL2TWH-ABC12'))], ['offroad', 12, () => W.setOffroad(W.offParse('DES-M3TW21-ABC12'))]];
for (const [map, past, set] of runs) {
  if (set) set(); W.setMap(map); const T = W.track, n = T.n, d = T.L / n, base = T.W / 2 + past, A = W.wallsOf(T, base, 60); let over = 0, wide = 0, step = 0, near = 1e9;
  for (const [a, side] of [[A.r, 1], [A.l, -1]]) for (let i = 0; i < n; i++) {
    const w = a[i], x = T.x[i] - T.tz[i] * side * w, z = T.z[i] + T.tx[i] * side * w; near = Math.min(near, w); if (w > base + 5) wide++; step = Math.max(step, Math.abs(a[(i + 1) % n] - w) / d);
    // further out than it used to be: never nearer to another bit of the course than to its own
    if (w > base + 0.01) for (let k = 0; k < n; k++) if (Math.hypot(T.x[k] - x, T.z[k] - z) < w - 0.5) { over++; break; }
  }
  ok(!over && near >= T.W / 2 + 1.4 && step < 0.36 && wide > 0.3 * 2 * n, `${map}: ${Math.round(50 * wide / n)}% well out, the nearest ${near.toFixed(1)} m (the road's edge ${(T.W / 2).toFixed(1)}), ${over} reaching another stretch, closing in ${step.toFixed(2)} m a metre at most`);
}
console.log(bad ? bad + ' failed' : 'walls: all good'); process.exit(bad ? 1 : 0);
