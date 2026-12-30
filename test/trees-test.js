// Which trees are drawn in full (src/treelod.js): the near ones in plain sight, not the ones hidden behind them. Run: node test/trees-test.js
const { pick, zoom } = require('../src/treelod.js').HCTreeLod; let bad = 0; const ok = (c, t) => { console.log(c ? 'ok  ' : 'BAD ', t); if (!c) bad++; };
const tree = (x, z, o) => Object.assign({ x, y: 0, z, r: 2.6, h: 6.6, k: 1, fine: false }, o), eye = { x: 0, y: 1.5, z: 0 }, has = (L, e, R) => pick(L, e || eye, R || 55, 220);
{ const a = tree(20, 0), b = tree(70, 0); ok(has([a, b]).join() === [a].join() && has([a, b]).length === 1, 'near in full, far simple'); }
{ const a = tree(25, 0), b = tree(40, 0), c = tree(40, 30), d = tree(50, 0), L = has([c, d, a]); ok(L.includes(a) && !L.includes(d) && L.includes(c) && has([a, b]).length === 2, 'one right behind another, 50 m off: simple, but not 40; the one beside it: in full');
  ok(has([a, b], { x: 0, y: 40, z: 0 }).includes(b), '  from up high it is in plain sight, and in full'); ok(has([a, tree(40, 0, { h: 16 })]).length === 2, '  so is one that stands well above it'); }
{ const a = tree(9, 0), b = tree(13, 0); ok(has([a, b]).length === 2, 'right beside you: always in full'); }
{ const t = tree(58, 0); ok(!has([t]).length && has([Object.assign(t, { fine: true })]).length === 1, 'no flickering on the line'); }
{ const t = tree(80, 0); ok(!has([t]).length && has([t], eye, 55 * zoom(30)).length === 1, `a long lens brings them nearer (x${zoom(30).toFixed(2)})`); }
{ let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, L = []; for (let i = 0; i < 6000; i++) L.push(tree((r() - 0.5) * 512, (r() - 0.5) * 512));
  const near = L.filter((t) => Math.hypot(t.x, t.z) < 55).length, n = has(L).length; ok(n > 8 && n < near * 0.8, `deep in a forest: ${n} in full of the ${near} within reach (6000 about)`);
  // walking through: how many change, and what it costs
  let now = new Set(has(L)), ch = 0; const t0 = performance.now(); for (let k = 1; k <= 60; k++) { for (const t of L) t.fine = now.has(t); const w = new Set(has(L, { x: k * 3.5 - 100, y: 1.5, z: 0 })); if (k > 1) for (const t of w) if (!now.has(t)) ch++; now = w; }
  const ms = (performance.now() - t0) / 60; ok(ms < 4, `picking takes ${ms.toFixed(2)} ms, every few metres; ${(ch / 59).toFixed(1)} change each time`); }
console.log(bad ? bad + ' failed' : 'trees: all good'); process.exit(bad ? 1 : 0);
