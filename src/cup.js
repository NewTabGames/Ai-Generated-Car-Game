/* Hellcat Drive — the sums behind two ways of racing the computer: the championship (a season of races: which courses, how
   the points add up, who's ahead) and the elimination race (whoever's last each lap is out, till there's one left). Nothing
   here draws or drives anything: game.js does that.
   UMD: window.HCCup in the browser, require() in node (test/cup-test.js). */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  // ---- the elimination race. n: how many start, out: how many go each time, warm: laps before the first of them goes
  const elimNorm = (e) => ({ out: [1, 2, 3, 5].includes(e && e.out) ? e.out : 1, warm: [0, 1, 2].includes(e && e.warm) ? e.warm : 0 });
  // (its length: the last one left has gone exactly this many laps - whoever's first across the line then has won)
  const elimLaps = (n, out, warm) => warm + Math.max(1, Math.ceil((n - 1) / out));
  // (who's still in it, furthest on first: two over the line in the same instant, whoever's the further over it)
  const running = (cars) => cars.map((c, i) => ({ i, d: c.dist, f: c.fin || Infinity, out: c.out })).filter((c) => !c.out).sort((a, b) => (a.f !== b.f ? a.f - b.f : b.d - a.d));
  // cars: [{ dist, fin, out }], round: how many times somebody's gone out already, L: a lap, m. Once all but the ones who are
  // going have finished the lap, the rest are out: their places in the list, last one first. null: nothing yet
  function elimCheck(cars, round, L, out, warm) {
    const A = running(cars);
    if (A.length < 2) return null;
    const go = Math.min(out, A.length - 1), safe = A[A.length - go - 1];
    return safe.f < Infinity || safe.d >= (warm + round + 1) * L ? A.slice(-go).reverse().map((c) => c.i) : null;
  }
  // (who'd go if the lap ended now)
  function elimDanger(cars, out) {
    const A = running(cars);
    return A.length < 2 ? [] : A.slice(-Math.min(out, A.length - 1)).map((c) => c.i);
  }
  // (everybody in order: home, by their time; still going, by how far they've got; knocked out, the last to go first)
  const order = (a, b) => (a.out || b.out ? (a.out && b.out ? b.out - a.out : a.out ? 1 : -1) : !a.fin !== !b.fin ? (a.fin ? -1 : 1) : a.fin ? a.fin - b.fin : b.dist - a.dist);

  // ---- the championship
  const POINTS = {
    classic: ['Classic', '25, 18, 15, 12, 10, 8, 6, 4, 2 and 1 for the first ten'],
    all: ['Everyone scores', 'Last place gets 1, the next one up 2, and so on, with 3 extra for the win'],
    podium: ['Top 3 only', '5, 3 and 1: winning is everything'],
  };
  const TABLE = { classic: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], podium: [5, 3, 1] };
  const pointsFor = (sys, pos, n) => (sys === 'all' ? n - pos + (pos === 0 ? 3 : 0) : (TABLE[sys] || TABLE.classic)[pos] || 0);
  // the courses a race can be on: [name, map, what's set for it]. (wild: too small or too tight for most fields - only if you ask for it)
  const COURSES = {
    street: ['Road Course, street', 'road', { surf: 'street' }], prep: ['Road Course, prepped', 'road', { surf: 'prep' }],
    forest: ['Forest', 'offroad', { biome: 'forest' }], desert: ['Desert', 'offroad', { biome: 'desert' }], mountain: ['Mountain', 'offroad', { biome: 'mountain' }],
    dunes: ['Dunes', 'offroad', { biome: 'dunes' }], mud: ['Mud Bog', 'offroad', { biome: 'mud' }],
    rally: ['Rally Stage', 'rally'], rallywind: ['Windy Rally Stage', 'rallywind'],
    mowtrack: ['Mower Track', 'mowtrack', null, 'wild'], mowwind: ['Windy Mower Track', 'mowwind', null, 'wild'],
  };
  const LAPS = [1, 2, 3, 5, 10], LEN = ['short', 'medium', 'long'], TWIST = ['flowing', 'mixed', 'technical'], MOST = 12, LEAST = 2;
  const isMade = (c) => !!(COURSES[c] && COURSES[c][2]);         // (a course that's generated, so it has a length and corners to pick)
  // a race as it's set up in the menu: '' (or 0 laps) - surprise me
  const raceNorm = (r) => ({ c: COURSES[r && r.c] ? r.c : '', laps: LAPS.includes(r && r.laps) ? r.laps : 0, len: LEN.includes(r && r.len) ? r.len : '', twist: TWIST.includes(r && r.twist) ? r.twist : '', kind: r && (r.kind === 'elim' || r.kind === 'laps') ? r.kind : '' });
  function setupNorm(s) {
    const q = Object.assign({ pts: 'classic', cars: 'same', elim: 'none' }, s), R = (Array.isArray(q.races) ? q.races : []).slice(0, MOST).map(raceNorm);
    while (R.length < (q.races ? LEAST : 6)) R.push(raceNorm());
    return { races: R, pts: POINTS[q.pts] ? q.pts : 'classic', cars: q.cars === 'new' ? 'new' : 'same', elim: ['none', 'some', 'all'].includes(q.elim) ? q.elim : 'none', ko: elimNorm(q.ko) };
  }
  // everything left to chance: how many races, where, how long, what kind, what they're worth
  function setupRandom(rnd) {
    const r = rnd || Math.random, of = (a) => a[Math.floor(r() * a.length)];
    return setupNorm({ races: Array.from({ length: 4 + Math.floor(r() * 5) }, () => ({})), pts: of(['classic', 'classic', 'all']), cars: of(['same', 'same', 'new']), elim: of(['none', 'some', 'some']) });
  }
  // the season itself, every surprise settled: [{ c, map, cfg, laps, kind }]. No course twice till they've all been had, nor the
  // same one twice running
  function schedule(setup, rnd) {
    const r = rnd || Math.random, of = (a) => a[Math.floor(r() * a.length)], all = Object.keys(COURSES).filter((k) => !COURSES[k][3]), used = setup.races.map((q) => q.c).filter(Boolean); let bag = all.filter((k) => !used.includes(k)), was = '';
    return setup.races.map((q, i) => {
      let c = q.c;
      if (!c) {
        const next = setup.races[i + 1] ? setup.races[i + 1].c : ''; if (!bag.length) bag = all.slice();
        const ok = bag.filter((k) => k !== was && k !== next); c = of(ok.length ? ok : all.filter((k) => k !== was)); bag = bag.filter((k) => k !== c);
      }
      was = c; const [, map, set] = COURSES[c], kind = q.kind || (setup.elim === 'all' || (setup.elim === 'some' && r() < 0.34) ? 'elim' : 'laps');
      const o = { c, map, kind, laps: q.laps || of(map === 'offroad' || map === 'road' ? [1, 2, 2, 3] : [2, 2, 3]) };
      // (a knockout goes round a lot of times: a short lap, unless you say otherwise)
      if (set) o.cfg = Object.assign({ len: q.len || (kind === 'elim' ? 'short' : of(['short', 'medium', 'medium'])), twist: q.twist || of(TWIST), width: of(['normal', 'normal', 'wide']), laps: o.laps, seed: 1 + Math.floor(r() * 2147483000) }, map === 'road' ? { hills: of(['flat', 'rolling', 'hilly']) } : { jumps: of(['some', 'some', 'lots']), whoops: of(['none', 'some', 'some']) }, set);
      return o;
    });
  }
  // done: the races so far, each the drivers in the order they finished. The table: [{ id, pts, wins, last (points from the last one), best }],
  // first place first - level on points, whoever has more wins, then more second places, and so on; then whoever did better last time
  function standings(done, sys) {
    const T = new Map();
    done.forEach((O, k) => O.forEach((id, pos) => {
      let e = T.get(id); if (!e) T.set(id, e = { id, pts: 0, wins: 0, last: 0, places: [] });
      const p = pointsFor(sys, pos, O.length); e.pts += p; e.places[pos] = (e.places[pos] || 0) + 1; if (!pos) e.wins++; if (k === done.length - 1) { e.last = p; e.lastPos = pos; }
    }));
    const n = Math.max(0, ...[...T.values()].map((e) => e.places.length));
    return [...T.values()].sort((a, b) => { if (a.pts !== b.pts) return b.pts - a.pts; for (let i = 0; i < n; i++) { const d = (b.places[i] || 0) - (a.places[i] || 0); if (d) return d; } return (a.lastPos === undefined ? 99 : a.lastPos) - (b.lastPos === undefined ? 99 : b.lastPos); });
  }
  // (is it settled already: nobody can catch the first of them in the races left)
  function clinched(done, sys, total) {
    const S = standings(done, sys), left = total - done.length; if (S.length < 2 || left <= 0) return S.length > 0 && left <= 0;
    return S[0].pts - S[1].pts > left * pointsFor(sys, 0, S.length);
  }

  const API = { elimNorm, elimLaps, elimCheck, elimDanger, order, POINTS, pointsFor, COURSES, LAPS, LEN, TWIST, MOST, LEAST, isMade, raceNorm, setupNorm, setupRandom, schedule, standings, clinched, clamp };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.HCCup = API;
})(typeof window !== 'undefined' ? window : globalThis);
