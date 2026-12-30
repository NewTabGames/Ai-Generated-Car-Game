/* Hellcat Drive — your ghost: your best lap of a course, driven again beside you by a see-through copy of the car you did it in.
   Here: writing a lap down (Rec), keeping it small enough to save (pack / unpack), playing it back (Play: where the car was, and how far
   ahead or behind it you are), the list of saved ones (Store) and the see-through car itself (body). When a lap starts and ends
   is game.js's business.
   UMD: window.HCGhost in the browser, require() in node (test/ghost-test.js). */
(function (root) {
  'use strict';
  const STEP = 0.1, N = 9, MM = 1000, QS = 32000;          // (s between two points; numbers a point: x y z, the four of its turn, the front wheels' angle, how far round)
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  // a lap being driven: add() every frame, t in s since it began. dist: how far round the lap it is, m (a bit below 0 on the grid)
  class Rec {
    constructor() { this.a = []; this.next = 0; this.last = null; }
    add(t, p, q, steer, dist) {
      const now = [p.x, p.y, p.z, q.x, q.y, q.z, q.w, steer, dist], was = this.last; this.last = { t, now };
      // (the points are STEP apart to the dot, whatever the frames did: worked out between the two frames either side)
      while (t >= this.next) {
        const u = was && t > was.t ? clamp((this.next - was.t) / (t - was.t), 0, 1) : 1, w = was ? was.now : now, far = Math.hypot(now[0] - w[0], now[2] - w[2]) > Math.max(8, was ? 500 * (t - was.t) : 0);       // (far: put back on the track by a reset)
        const s = w[3] * now[3] + w[4] * now[4] + w[5] * now[5] + w[6] * now[6] < 0 ? -1 : 1; for (let k = 0; k < N; k++) { const b = k > 2 && k < 7 ? now[k] * s : now[k]; this.a.push(far ? b : w[k] + (b - w[k]) * u); }
        this.next += STEP;
      }
    }
    get n() { return this.a.length / N; }
  }

  // ---- small: each point as how far it's moved from the last, in mm, in 16 bits. A jump too big for that is written down by itself
  const b64 = (u8) => { if (typeof Buffer !== 'undefined') return Buffer.from(u8.buffer, u8.byteOffset, u8.length).toString('base64'); let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  const un64 = (t) => { if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(t, 'base64')); const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  function pack(rec) {
    const n = rec.n, a = rec.a, o = new Int16Array(n * N), at = [0, 0, 0], jumps = [];
    for (let i = 0; i < n; i++) {
      const j = i * N, d = [0, 1, 2].map((k) => Math.round((a[j + k] - at[k]) * MM));
      if (d.some((x) => Math.abs(x) > 32000)) { const p = [0, 1, 2].map((k) => Math.round(a[j + k] * MM) / MM); jumps.push([i].concat(p)); for (let k = 0; k < 3; k++) at[k] = p[k]; }
      else for (let k = 0; k < 3; k++) { o[j + k] = d[k]; at[k] += d[k] / MM; }
      for (let k = 3; k < 7; k++) o[j + k] = Math.round(clamp(a[j + k], -1, 1) * QS);
      o[j + 7] = Math.round(clamp(a[j + 7], -3, 3) * 1e4); o[j + 8] = clamp(Math.round(a[j + 8] * 4) - 32000, -32768, 32767);
    }
    return { n, j: jumps, b: b64(new Uint8Array(o.buffer)) };
  }
  function unpack(e) {
    const u8 = un64(e.b); if (u8.byteLength !== e.n * N * 2) return null;
    const o = new Int16Array(u8.buffer), n = e.n, a = new Float64Array(n * N), at = [0, 0, 0], J = new Map((e.j || []).map((q) => [q[0], q]));
    for (let i = 0; i < n; i++) {
      const j = i * N, q = J.get(i);
      for (let k = 0; k < 3; k++) { at[k] = q ? q[k + 1] : at[k] + o[j + k] / MM; a[j + k] = at[k]; }
      for (let k = 3; k < 7; k++) a[j + k] = o[j + k] / QS;
      a[j + 7] = o[j + 7] / 1e4; a[j + 8] = (o[j + 8] + 32000) / 4;
    }
    return { n, a };
  }

  // a lap played back
  class Play {
    constructor(e) { const u = unpack(e); this.a = u ? u.a : new Float64Array(0); this.n = u ? u.n : 0; this.t = e.t; this.i = 0; }
    // where it was t s into the lap: out { x, y, z, qx.., steer, v }. false: it's home
    at(t, out) {
      const n = this.n, a = this.a; if (n < 2 || t > this.t + 0.05) return false;
      const f = clamp(t / STEP, 0, n - 1.0001), i = Math.floor(f), u = f - i, j = i * N, k = j + N, p = i > 0 ? j - N : j, q = i + 2 < n ? k + N : k, gap = (x, y) => Math.hypot(a[y] - a[x], a[y + 2] - a[x + 2]);
      // (put back by a reset: a leap quite unlike the steps either side of it. Just going fast, they're all as long)
      const g0 = gap(p, j), g1 = gap(j, k), g2 = gap(k, q), leap = (g, a, b) => g > 14 && g > 1.5 * Math.max(a, b), cut = leap(g1, g0, g2), ends = !cut && !leap(g0, g1, g1) && !leap(g2, g1, g1);
      const w = cut ? 0 : u, C = (m) => { const b = a[j + m], c = a[k + m]; if (!ends) return b + (c - b) * w; const x = a[p + m], d = a[q + m]; return b + 0.5 * w * (c - x + w * (2 * x - 5 * b + 4 * c - d + w * (3 * (b - c) + d - x))); };       // (a smooth curve through the points, not a straight line from each to the next)
      out.x = C(0); out.y = C(1); out.z = C(2); out.steer = a[j + 7] + (a[k + 7] - a[j + 7]) * w; out.v = cut ? 0 : g1 / STEP;
      const s = a[j + 3] * a[k + 3] + a[j + 4] * a[k + 4] + a[j + 5] * a[k + 5] + a[j + 6] * a[k + 6] < 0 ? -1 : 1, Q = [3, 4, 5, 6].map((m) => a[j + m] + (a[k + m] * s - a[j + m]) * w), l = Math.hypot(...Q) || 1;
      out.qx = Q[0] / l; out.qy = Q[1] / l; out.qz = Q[2] / l; out.qw = Q[3] / l; return true;
    }
    // when it was as far round as dist, s into the lap (null: nowhere near)
    when(dist) {
      const n = this.n, a = this.a, D = (i) => a[i * N + 8]; if (n < 2) return null; let i = clamp(this.i, 0, n - 2);
      while (i < n - 2 && D(i + 1) < dist) i++; while (i > 0 && D(i) > dist) i--; this.i = i;
      if (dist < D(0)) return 0; if (dist > D(n - 1)) { const v = (D(n - 1) - D(n - 2)) / STEP; return Math.min(this.t, (n - 1) * STEP + (v > 1 ? (dist - D(n - 1)) / v : 0)); }
      const g = D(i + 1) - D(i); return (i + (g > 1e-6 ? clamp((dist - D(i)) / g, 0, 1) : 0)) * STEP;
    }
  }

  // the saved ones: your best standing lap (s) and flying lap (f) of each course in each car. Only so many, the oldest go first
  class Store {
    constructor(box, max, size) { this.box = box; this.max = max || 60; this.size = size || 1.8e6; this.L = {}; try { const q = JSON.parse(box.getItem('hc_ghosts') || 'null'); if (q && q.v === 1 && q.L) this.L = q.L; } catch (e) { /* unreadable: starts afresh */ } }
    // (this car's if it has one, or your quickest in anything)
    best(course, kind, car) {
      const own = this.L[course + '|' + kind + '|' + car]; if (own) return own; let b = null;
      for (const k in this.L) if (k.startsWith(course + '|' + kind + '|') && (!b || this.L[k].t < b.t)) b = this.L[k]; return b;
    }
    own(course, kind, car) { return this.L[course + '|' + kind + '|' + car] || null; }
    put(course, kind, car, e) { this.L[course + '|' + kind + '|' + car] = e; }
    save() {
      const K = Object.keys(this.L).sort((a, b) => this.L[a].d - this.L[b].d); let size = K.reduce((s, k) => s + this.L[k].b.length + 200, 0);
      while (K.length > 1 && (K.length > this.max || size > this.size)) { const k = K.shift(); size -= this.L[k].b.length + 200; delete this.L[k]; }
      for (;;) { try { this.box.setItem('hc_ghosts', JSON.stringify({ v: 1, L: this.L })); return true; } catch (e) { if (K.length < 2) return false; delete this.L[K.shift()]; } }          // (no room left in the browser: fewer of them)
    }
    clear() { this.L = {}; try { this.box.removeItem('hc_ghosts'); } catch (e) { /* nothing to do */ } }
  }

  // ---- the see-through car: every solid part of a model that shows, run together on the body and on each wheel, in one pale
  // glassy material - brightest at its edges, only its nearest surface drawn
  const MAT = {};
  function mats(THREE) {
    if (MAT.a) return MAT; MAT.u = { k: { value: 1 }, col: { value: new THREE.Color(0.42, 0.78, 1) } };
    MAT.a = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    MAT.b = new THREE.ShaderMaterial({ uniforms: MAT.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vN; varying vec3 vP;\nvoid main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vP = p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float k; uniform vec3 col; varying vec3 vN; varying vec3 vP;\nvoid main() { float e = 1.0 - abs(dot(normalize(vN), normalize(vP))); gl_FragColor = vec4(col * (0.55 + 0.9 * e * e), k * (0.2 + 0.6 * e * e));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    return MAT;
  }
  function body(THREE, model) {
    const M = mats(THREE), src = model.root, out = new THREE.Group(), wheels = [], at = new Map([[src, out]]);
    src.updateMatrixWorld(true);
    (model.wheels || []).forEach((w, i) => {
      if (!w || !w.corner) return; const c = new THREE.Group(), s = new THREE.Group(); c.position.copy(w.corner.position); c.scale.copy(w.corner.scale); out.add(c);
      // (a left wheel is a right one turned round, by something between the two)
      let h = c; if (w.spin && w.spin.parent && w.spin.parent !== w.corner) { h = new THREE.Group(); new THREE.Matrix4().copy(w.corner.matrixWorld).invert().multiply(w.spin.parent.matrixWorld).decompose(h.position, h.quaternion, h.scale); c.add(h); }
      h.add(s); if (w.spin) { s.position.copy(w.spin.position); s.scale.copy(w.spin.scale); at.set(w.spin, s); } at.set(w.corner, c); wheels[i] = { corner: c, spin: s, left: w.left };
    });
    const bags = new Map(), inv = new Map(); for (const a of at.keys()) inv.set(a, new THREE.Matrix4().copy(a.matrixWorld).invert());
    src.traverse((o) => {
      const g = o.geometry, m = Array.isArray(o.material) ? o.material.find((q) => q && !q.transparent) : o.material; if (!o.isMesh || o.isSkinnedMesh || !g || !g.attributes.position || !g.attributes.normal || !m || m.transparent || m.isShaderMaterial || m.colorWrite === false || (o.userData.batch && o.userData.batch.shade)) return;
      let p = o, a = null; for (; p; p = p.parent) { if (!p.visible) return; if (!a && at.has(p)) a = p; if (p === src) break; } if (!a) return;
      if (!g.boundingSphere) g.computeBoundingSphere(); const W = new THREE.Matrix4().multiplyMatrices(inv.get(a), o.matrixWorld); if (g.boundingSphere.radius * W.getMaxScaleOnAxis() < 0.05 && !o.isInstancedMesh) return;
      const L = bags.get(a) || bags.set(a, []).get(a); if (!o.isInstancedMesh) L.push([g, W]); else for (let i = 0; i < Math.min(o.count, 80); i++) { const I = new THREE.Matrix4(); o.getMatrixAt(i, I); L.push([g, I.premultiply(W)]); }
    });
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const [a, L] of bags) {
      let nv = 0, ni = 0; for (const [g] of L) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), I = new Uint32Array(ni); let c = 0, k = 0;
      for (const [g, m] of L) {
        const p = g.attributes.position, h = g.attributes.normal; nm.getNormalMatrix(m);
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, (c + i) * 3); v.fromBufferAttribute(h, i).applyMatrix3(nm).normalize().toArray(Q, (c + i) * 3); }
        const n = g.index ? g.index.count : p.count; for (let i = 0; i < n; i++) I[k++] = c + (g.index ? g.index.getX(i) : i); c += p.count;
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); geo.setIndex(new THREE.BufferAttribute(I, 1));
      // (first only how near it is, then the color where it's the nearest: you don't see the engine through the hood)
      [M.a, M.b].forEach((mt, i) => { const x = new THREE.Mesh(geo, mt); x.renderOrder = 6 + i; x.castShadow = x.receiveShadow = false; x.userData.shaded = true; at.get(a).add(x); });
    }
    out.visible = false; return { root: out, wheels, fade: (x) => { M.u.k.value = x; }, dispose: () => out.traverse((o) => { if (o.geometry) o.geometry.dispose(); }) };
  }

  const API = { STEP, Rec, Play, Store, pack, unpack, body };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HCGhost = API;
})(typeof window !== 'undefined' ? window : globalThis);
