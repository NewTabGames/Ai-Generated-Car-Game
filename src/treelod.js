/* Hellcat Drive - which trees are drawn in full. Only the few that are near, and in plain sight: one that's mostly hidden
   behind others is drawn simply however near it is, as nobody can tell. Every tree on its own, not a block of land at a time.
   pick(list, eye, R, max) -> those of the list to draw in full, nearest first. In the list: { x, y, z (its foot), r (how wide, from its
   middle), h (how tall), k (how far off it's still drawn in full, as a share of R), fine (it's drawn in full now) } */
(function (root) {
  'use strict';
  const N = 180, STEP = 2 * Math.PI / N, sky = new Float64Array(N), CLOSE = 45;
  function pick(list, eye, R, max) {
    const near = [];
    for (const t of list) {
      const dx = t.x - eye.x, dz = t.z - eye.z, dy = t.y + t.h * 0.6 - eye.y, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      // (a bit further to go back to simple than to be drawn in full, so none flickers between the two on the line)
      if (d < R * t.k * (t.fine ? 1.12 : 1)) { t.d = d; t.a = Math.atan2(dz, dx); t.g = Math.max(0.5, Math.sqrt(dx * dx + dz * dz)); near.push(t); }
    }
    near.sort((a, b) => a.d - b.d);
    // all round you, how high up what's nearer reaches: nearest first, each is looked for over the top of those before it
    sky.fill(-1e9); const out = [];
    for (const t of near) {
      const top = (t.y + t.h - eye.y) / t.g, half = Math.atan(t.r / t.g), i0 = Math.floor((t.a - half) / STEP), i1 = Math.floor((t.a + half) / STEP); let hid = 0;
      for (let i = i0; i <= i1; i++) if (sky[((i % N) + N) % N] >= top) hid++;
      if (out.length < max && (t.d < CLOSE || hid / (i1 - i0 + 1) < (t.fine ? 0.97 : 0.9))) out.push(t);
      const c = Math.atan(0.8 * t.r / t.g), j1 = Math.floor((t.a + c) / STEP);        // (its edges are ragged: you see past them)
      for (let i = Math.ceil((t.a - c) / STEP); i <= j1; i++) { const q = ((i % N) + N) % N; if (top > sky[q]) sky[q] = top; }
    }
    return out;
  }
  // how much nearer a long lens brings things (1: a 60 degree view)
  const zoom = (fov) => Math.min(2.2, Math.max(0.75, Math.tan(Math.PI / 6) / Math.tan(fov * Math.PI / 360)));
  root.HCTreeLod = { pick, zoom };
})(typeof module !== 'undefined' && module.exports ? module.exports : (typeof self !== 'undefined' ? self : this));
