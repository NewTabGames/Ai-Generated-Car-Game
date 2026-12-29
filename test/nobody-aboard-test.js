// Nobody on the vehicles: every figure a model still builds is marked (userData.person), and the game takes the marked ones out of whatever it
// builds. A new vehicle with a driver in it and no mark fails here. Run: node test/nobody-aboard-test.js
const fs = require('fs'), dir = __dirname + '/../src/'; let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'BAD  ') + m); if (!c) bad++; };
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'game.js')) { const s = fs.readFileSync(dir + f, 'utf8'), made = (s.match(/\b(rider|driver|cmdr) = new THREE\.Group\(\)/g) || []).length + (/function (person|makeDriver)\(/.test(s) ? 1 : 0), marked = (s.match(/userData\.person = true/g) || []).length; if (made || /M\.helmet =/.test(s)) ok(made > 0 && marked >= made, `${f}: ${made} made, ${marked} marked`); }
const g = fs.readFileSync(dir + 'game.js', 'utf8'); ok(/nobody\(buildModelOf\(/.test(g) && (g.match(/buildModelOf\(/g) || []).length === 2, 'the game takes them out of every model it builds');
console.log(bad ? bad + ' failed' : 'nobody aboard: all good'); process.exit(bad ? 1 : 0);
