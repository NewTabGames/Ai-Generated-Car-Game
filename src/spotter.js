/* Hellcat Drive — auto-spectate: who's worth watching. It keeps a score for every car still racing - fights for a place, slides,
   hits, jumps, somebody about to be knocked out, the finish - and moves the camera to the best of them. How long it stays with
   one it makes up its own mind about: a good while on a good fight, not for long on somebody driving round alone, away at once
   for something big somewhere else, and never in the middle of a slide or a jump. (director.js does the filming.) Plain
   numbers in, a car out: nothing in here draws or drives. */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const NEAR = 24, SOFT = 1.2, REST = 30, LEAST = 5, BIG = 1.5;       // (m that still count as a fight; s its scores are smoothed over; s a car it's just left is less of a draw; s with each at the very least; how much better another has to be to go to it at once)

  // one car's score and the biggest reason for it. c: { id, dist (m gone), v (m/s), slip (deg), air, tip, bang (m/s, a hit since last time) }, L: all of
  // those still racing, furthest on first; o: { end: m the whole race is, cut: m the first of them has to the next line that knocks somebody out, out: how many it takes }
  function score(c, L, o, mem) {
    const i = L.indexOf(c), n = L.length, why = [];
    // the fight: whoever's within reach, more for closing in fast
    let f = 0, k = 0, with_ = null, best = 0;
    for (const q of L) { if (q === c) continue; const d = Math.abs(q.dist - c.dist), near = Math.max(0, 1 - d / NEAR); if (near > best) { best = near; with_ = q; } if (near > 0 && k < 3) { f += near * (k ? 0.5 : 1); k++; }
      const shut = (q.dist > c.dist ? c.v - q.v : q.v - c.v); if (d > NEAR * 0.4 && d < 45 && shut > 1.5) f += 0.3 * Math.min(1, shut / 6); }
    f *= 2.1 * clamp(c.v / 8, 0.35, 1); why.push([f, with_ && 'fighting with ', with_]);
    mem.bang = Math.max(clamp((c.bang || 0) / 4, 0, 1), mem.bang); why.push([2 * mem.bang, 'just hit something']);
    why.push([c.v > 6 ? 1.3 * clamp((c.slip - 16) / 30, 0, 1) : 0, 'sideways']); why.push([c.air ? 0.8 : 0, 'in the air']); why.push([c.tip ? 1.5 : 0, 'going over']);
    // at the front it matters more, and most of all with the flag in sight
    const late = o.end ? clamp((c.dist / o.end - 0.85) / 0.1, 0, 1) : 0; why.push([(i === 0 ? 0.5 : i === 1 ? 0.35 : i === 2 ? 0.2 : 0) + late * (i === 0 ? 1.6 : i === 1 ? 1.2 : i === 2 ? 0.6 : 0), late > 0.3 ? 'near the flag' : i === 0 ? 'in the lead' : '']);
    // an elimination: the ones either side of the drop, more the nearer the line is
    if (o.out && n > 1) { const edge = Math.max(1, n - o.out), by = i >= edge ? i - edge : edge - 1 - i; if (by < 2) { const g = i >= edge ? (L[edge - 1] ? L[edge - 1].dist - c.dist : 99) : (L[edge] ? c.dist - L[edge].dist : 99); why.push([(1 - by * 0.4) * clamp(1.2 - Math.max(0, o.cut) / 700, 0.15, 1) * clamp(1.5 - g / 60, 0.2, 1) * 2, i >= edge ? 'about to be knocked out' : 'trying to stay in it']); } }
    let s = 0, top = why[0]; for (const w of why) { s += w[0]; if (w[0] > top[0]) top = w; }
    return [s, top[0] > 0.25 ? top : null];
  }
  class Spotter {
    constructor(rnd) { this.rnd = rnd || Math.random; this.reset(); }
    reset() { this.mem = new Map(); this.on = 0; this.cur = undefined; this.hold = 0; this.why = null; this.mood = 0.5; this.stay = 0; }
    // picked by hand: it stays there for a good while
    byHand(s) { this.on = 0; this.hold = s; }
    // cars: all still racing; cur: the id being watched. The id to go to, or undefined to stay
    update(dt, cars, cur, o) {
      if (cur !== this.cur) { this.cur = cur; this.on = 0; this.mood = this.rnd(); } this.on += dt; this.hold = Math.max(0, this.hold - dt);
      const L = cars.slice().sort((a, b) => b.dist - a.dist); const me = L.find((c) => c.id === cur); let to, top = -1e9, here = -1e9, w = null;
      for (const c of L) {
        let m = this.mem.get(c.id); if (!m) this.mem.set(c.id, (m = { hot: 0, bang: 0, ago: 1e9, dull: 0 }));
        const by = c.id === cur || (me && Math.abs(me.dist - c.dist) < NEAR);           // (whoever's right by it is on screen as well)
        m.bang *= Math.exp(-dt / 2.5); m.ago = by ? 0 : m.ago + dt;
        const [s, why] = score(c, L, o || {}, m); m.hot += (s - m.hot) * (1 - Math.exp(-dt / SOFT));
        m.dull = by ? Math.min(3, m.dull + dt / 25) : Math.max(0, m.dull - dt / 40);          // (the same ones on screen for ages: less and less of a draw, till they've been off for a while)
        if (c.id === cur) { here = m.hot - 0.8 * m.dull; continue; }
        const v = m.hot - 1.1 * Math.max(0, 1 - m.ago / REST) - 0.8 * m.dull; if (v > top) { top = v; to = c.id; w = why; }
      }
      // (as long as it's worth it: some 7 s of a car on its own, up to half a minute of a good scrap)
      this.stay = 6 + 4 * this.mood + 7 * clamp(here, 0, 2.6);
      if (to === undefined || this.on < LEAST || this.hold > 0) return undefined;
      if (me && this.on < this.stay + 4 && (me.air || me.tip || me.slip > 25) && top < here + BIG) return undefined;
      if (this.on < this.stay ? top < here + BIG : top < here - 0.4 && this.on < this.stay * 1.7) return undefined;
      this.why = w; return to;
    }
  }
  const API = { Spotter, score };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.HCSpotter = API;
})(typeof self !== 'undefined' ? self : this);
