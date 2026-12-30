/* Hellcat Drive — the wish list: 26 vehicles asked for in one go, on one body kit. crushers.js builds them (its materials, helpers
   and wheels, handed over in H); this file has their shapes.
   The kit: a car's skin is a section at every station - under, the side, its shoulder, the deck, and where the cabin stands on the
   deck the side glass, the rail and the roof - from a handful of tables along the car. Everything on it (lamps, grilles, vents,
   stripes, shut lines) is a shape drawn on a flat view - 'top' (x, z), 'side' (z, y), 'front' / 'back' (x, y) - and laid on the skin
   from there. Model space: ground at y 0, forward -z, the wheelbase's middle at z 0; x is given for the right side and mirrored. */
(function (root) {
  'use strict';
  root.HCWishlist = function (H) {
    const { THREE, M, P, body, add, addM, rbox, tubeAB, cylX, cylZ, latheX, mergeGeos, canvasTex, V3, toRoot, clamp, slab, mvG, rodG, bentG, smoothNormals, person, steering, spots, ctbl, zF, zR, RF, RR, trackF, trackR, set, coilover } = H;
    const D2 = { side: THREE.DoubleSide }, TOP = Object.assign({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, D2);
    const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), lerp = (a, b, t) => a + (b - a) * t;
    const T = (t, d) => (typeof t === 'function' ? t : Array.isArray(t) ? ctbl(t) : t === undefined ? () => d : () => t);
    const mat = (c, o) => new THREE.MeshPhysicalMaterial(Object.assign({ color: c, roughness: 0.3, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.08 }, TOP, o));
    const flatM = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, TOP, o));

    // the materials every one of them uses (on top of M's)
    function mats(o) {
      o = o || {}; M.paint.side = THREE.DoubleSide; M.paint.roughness = o.rough || 0.24; M.paint.metalness = o.metal || 0.1;
      M.carb = mat(0x131417, { roughness: 0.36, metalness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 0.7 });
      M.dark = flatM(0x060607, { roughness: 0.85 }); M.linerB = new THREE.MeshStandardMaterial(Object.assign({ color: 0x0b0b0c, roughness: 0.95 }, D2));
      M.trimIn = new THREE.MeshStandardMaterial(Object.assign({ color: 0x18181b, roughness: 0.9 }, D2)); M.seatC = new THREE.MeshStandardMaterial(Object.assign({ color: o.seat === undefined ? 0x26262a : o.seat, roughness: 0.75 }, D2));
      M.seam = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.8 }); M.paintO = Object.assign(M.paint.clone(), TOP); M.paintO.color = M.paint.color; M.acc = mat(o.acc === undefined ? 0x101113 : o.acc);
      M.bowl = mat(0x20252b, { roughness: 0.16, metalness: 0.75 }); M.led = new THREE.MeshStandardMaterial(Object.assign({ color: 0xffffff, emissive: o.led || 0xeaf2ff, emissiveIntensity: 0.9, toneMapped: false }, TOP));
      M.hex = M.mesh.clone(); Object.assign(M.hex, TOP);
      M.tail.side = THREE.DoubleSide; Object.assign(M.tail, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); M.tint.color.setHex(o.tint || 0x12161a); M.glass.color.setHex(o.glass || 0x232a31); M.glass.opacity = 0.5;
      M.caliper = new THREE.MeshStandardMaterial({ color: o.caliper === undefined ? 0xc01818 : o.caliper, roughness: 0.4 });
    }

    // ---- a flat shape cut into small triangles (every edge split at its middle until it is short), then put anywhere by at(a, b)
    const poly = (pts, max) => {
      const v = pts.map((p) => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(v)) v.reverse();
      const out = [], go = (a, b, c, n) => { const e = [[a, b, c], [b, c, a], [c, a, b]].map((q) => [q[0].distanceTo(q[1]), q]).sort((p, q) => q[0] - p[0])[0]; if (e[0] <= max || n > 14) { out.push(a, b, c); return; } const [p, q, r] = e[1], m = p.clone().add(q).multiplyScalar(0.5); go(p, m, r, n + 1); go(m, q, r, n + 1); };
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) go(v[a], v[b], v[c], 0); return out;
    };
    // (a closed or open curve through points, as points: to round a shape off)
    const crv = (pts, n, open) => new THREE.CatmullRomCurve3(pts.map(([a, b]) => V3(a, b, 0)), !open, 'centripetal').getPoints(n || pts.length * 5).map((p) => [p.x, p.y]);
    const geoOf = (pos, ang) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return ang ? smoothNormals(g, ang) : (g.computeVertexNormals(), g); };
    const sheetG = (fn, na, nb) => { const R = [], pos = []; for (let i = 0; i <= na; i++) { const r = []; for (let j = 0; j <= nb; j++) r.push(fn(i / na, j / nb)); R.push(r); }
      for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) for (const q of [R[i][j], R[i + 1][j], R[i][j + 1], R[i][j + 1], R[i + 1][j], R[i + 1][j + 1]]) pos.push(q.x, q.y, q.z); return geoOf(pos, 0.8); };
    const tube = (pts, r, seg) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), Math.max(4, pts.length * 3), r || 0.003, seg || 5, false);
    const plateG = (pts, y0, y1) => { const s = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0); };   // (a flat plan, [x, z])
    const both = (f) => [1, -1].map((s) => f(s));

    // ================================================================ the skin
    // o: ZN / ZT its ends; W half width, yB the sill, yS the shoulder's height, yC the deck's on the centre line; p how far out the
    // deck turns up to the shoulder; r the shoulder's rounding; side(z, y, s) -> metres the flank is drawn in (s 0 sill .. 1
    // shoulder); hood(z, x) -> metres added to the deck; arch: how far the arches stand off the tyres, [front, rear]; flare: their lips
    // cab: H the roof's centre line, b the belt, W its half width there, K the side glass's rise per metre in, bow / bowR the
    // screens' curve in plan, crown the roof's; glass [z0, z1] the windscreen's ends on the centre line (roof from z1), back
    // [z0, z1] the rear window's, side [z0, z1] the side glass's
    function skin(o) {
      const { ZN, ZT } = o, W = T(o.W), yB0 = T(o.yB, 0.13), yS = T(o.yS), yC = T(o.yC), pw = T(o.p, 2.6), rr = T(o.r, 0.07), c = o.cab, side = o.side || ((z, y, s) => 0.05 * Math.max(0, 1 - s / 0.45) ** 2), hood = o.hood || (() => 0);
      const [aF, aR] = o.arch || [0.045, 0.045], RAF = RF + aF, RAR = RR + aR, ax = [[zF, RF, RAF], [zR, RR, RAR]].filter((q, i) => !o.noArch || !o.noArch[i]);
      const yB = (z) => { let y = yB0(z); for (const [zc, r, a] of ax) { const d = Math.abs(z - zc); if (d < a) y = Math.max(y, r + Math.sqrt(a * a - d * d) * 0.985); } return y; };
      const flare = o.flare === undefined ? 0.012 : o.flare, lip = (z, y) => { let f = 0; for (const [zc, r, a] of ax) { const d = Math.hypot(z - zc, y - r) - a; f = Math.max(f, Math.exp(-((d / 0.07) ** 2))); } return flare * f; };
      const sideX = (z, y) => { const y0 = yB0(z), s = clamp((y - y0) / Math.max(0.02, yS(z) - y0), 0, 1); return W(z) - side(z, y, s) + (flare ? lip(z, y) * (1 - s ** 6) : 0); };
      const cache = new Map(), zi = (z) => { const k = Math.round(z * 1e5); let q = cache.get(k); if (q) return q;
        const r = Math.min(rr(z), Math.max(0.01, (yS(z) - yB(z)) * 0.5)), ysr = yS(z) - r, xs = sideX(z, ysr), rx = Math.min(r * 1.25, xs * 0.5), xd = xs - rx; q = { r, ysr, xs, rx, xd, yc: yC(z), ys: yS(z), p: pw(z) }; cache.set(k, q); return q; };
      const deck = (z, x) => { const q = zi(z); return q.yc + (q.ys - q.yc) * Math.min(1.15, x / q.xd) ** q.p + hood(z, x); };
      const cH0 = c && T(c.H), hA = c && c.H[0], hA1 = c && c.H[1], hB = c && c.H[c.H.length - 1], cH = (z) => (z < hA[0] ? hA[1] - (hA[0] - z) * Math.max(0.35, (hA1[1] - hA[1]) / (hA1[0] - hA[0])) : z > hB[0] ? hB[1] - (z - hB[0]) * 0.6 : cH0(z)), op = c && c.open, inOp = (z) => op && z > op[0] && z < op[1], cb = c && T(c.b), cW = c && T(c.W), cK = c && T(c.K, 1.9), bow = c ? (c.bow === undefined ? 0.35 : c.bow) : 0, bowR = c ? (c.bowR === undefined ? 0.2 : c.bowR) : 0, crown = c ? (c.crown === undefined ? 0.12 : c.crown) : 0, zm = c ? c.glass[1] : 0, zn = c ? (c.back ? c.back[0] : zm + 0.9) : 0;
      const wz = (z, x) => { const w = sm(zm, zn, z); return z + (-bow * (1 - w) + bowR * w) * x * x; }, unw = (zz, x) => { let z = zz; for (let i = 0; i < 6; i++) z += zz - wz(z, x); return z; };
      const roofS = (z, x) => cH(wz(z, x)) - crown * x * x, wallS = (z, x) => cb(z) + (cW(z) - x) * cK(z);
      const cabY = (z, x) => { const a = roofS(z, x), b = wallS(z, x), k = c.k || 0.045, h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
      const fc = new Map(), foot = (z) => { if (!c) return [0, 0]; const k = Math.round(z * 1e5); let q = fc.get(k); if (q) return q; let f = 0, r = 0; const xd = zi(z).xd; if (inOp(z)) { q = [Math.min(cW(z), xd), Math.min(cW(z), xd) * 0.98]; fc.set(k, q); return q; }
        if (cabY(z, 0) > deck(z, 0) + 1e-4) { let a = 0, b = xd; for (let x = xd; x > 0; x -= 0.04) if (cabY(z, x) > deck(z, x)) { a = x; b = Math.min(xd, x + 0.04); break; } for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (cabY(z, m) > deck(z, m)) a = m; else b = m; } f = a;
          a = 0; b = f; if (roofS(z, f) > wallS(z, f)) { for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (roofS(z, m) < wallS(z, m)) a = m; else b = m; } r = a; } else r = f * 0.985; }
        q = [f, r]; fc.set(k, q); return q; };
      const top = (z, x) => { x = Math.abs(x); const q = zi(z); if (x > q.xd) { const t = clamp((x - q.xd) / q.rx, 0, 1), yt = deck(z, q.xd); return q.ysr + (yt - q.ysr) * Math.sqrt(Math.max(0, 1 - t * t)); } const d = deck(z, x); return c && !inOp(z) ? (x < foot(z)[0] ? Math.max(d, cabY(z, x)) : d) : d; };
      // (the outermost x at a height: the flank, its shoulder, or the side of the cabin)
      const outX = (z, y) => { const q = zi(z); if (y <= q.ysr) return sideX(z, y); const yt = deck(z, q.xd); if (y < yt) return q.xd + q.rx * Math.sqrt(Math.max(0, 1 - ((y - q.ysr) / Math.max(1e-4, yt - q.ysr)) ** 2)); if (!c) return q.xd; let a = 0, b = foot(z)[0]; if (top(z, b) >= y) return b; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (top(z, m) >= y) a = m; else b = m; } return a; };
      const NS = 11, NR = 5, NDk = o.nd || 8, NG = 5, NT = 9, half = (z) => {
        const q = zi(z), y0 = yB(z), Q = [[0, y0], [q.xs * 0.55, y0], [Math.max(0.01, sideX(z, y0) - 0.11), y0], [Math.max(0.01, sideX(z, y0) - 0.018), y0 + 0.003]], ys = Math.max(q.ysr, y0 + 0.03);
        for (let k = 0; k < NS; k++) { const y = y0 + 0.02 + (ys - y0 - 0.02) * k / (NS - 1); Q.push([sideX(z, y), y]); }
        for (let k = 1; k <= NR; k++) { const x = q.xd + q.rx * Math.cos(k / NR * Math.PI / 2); Q.push([x, Math.max(ys, top(z, x))]); }
        const [f, r] = foot(z); for (let k = 1; k <= NDk; k++) { const x = lerp(q.xd, f, k / NDk); Q.push([x, top(z, x)]); }
        for (let k = 1; k <= NG; k++) { const x = lerp(f, r, k / NG); Q.push([x, top(z, x)]); } for (let k = 1; k <= NT; k++) { const x = r * (1 - k / NT); Q.push([x, top(z, x)]); } return Q; };
      const iD = 3 + NS + NR, iF = iD + NDk, iR = iF + NG, brk = [ZN + 0.004, ZN + 0.012, ZN + 0.026, ZN + 0.045, ZN + 0.07, ZT - 0.004, ZT - 0.012, ZT - 0.026, ZT - 0.05];
      for (const [zc, , a] of ax) for (let k = 0; k <= 18; k++) brk.push(zc + a * Math.cos(k * Math.PI / 18)); for (const b of o.brk || []) brk.push(b);
      if (op) for (const b of op) brk.push(b - 0.0015, b + 0.0015);
      if (c) for (const b of [...c.glass, ...(c.back || []), ...(c.side || [])]) for (const d of [0, 0.012, 0.03, 0.06]) brk.push(b + d);
      let ST = []; for (let z = ZN; z < ZT; z += 0.045) ST.push(z); ST = ST.concat(brk, [ZT]).filter((z) => z >= ZN && z <= ZT).sort((a, b) => a - b); { const hard = new Set(brk.concat([ZN, ZT])); ST = ST.filter((z, i) => (i === 0 || i === ST.length - 1 ? true : hard.has(z) ? z - ST[i - 1] > 1e-4 : z - ST[i - 1] > 0.008 && ST[i + 1] - z > 0.008)); }
      const slot = (i, z) => { if (i <= 2) return 1; if (inOp(z) && i >= iF) return -1; if (!c || i < iF) return o.slot ? o.slot(i < iD ? 'side' : 'deck', z) : 0; if (i < iR) return c.side && z > c.side[0] && z < c.side[1] ? 2 : 0; const zz = wz(z, foot(z)[1] * (1 - (i - iR + 0.5) / NT)); if (zz < c.glass[1] + 0.02) return 3; if (c.back && zz > c.back[0] - 0.02 && zz < c.back[1]) return 3; return o.slot ? o.slot('cab', z) : 0; };
      const rows = ST.map(half), n = rows[0].length, pos = [], bk = []; rows.forEach((r, k) => { for (const s of [1, -1]) for (const [x, y] of r) pos.push(s * x, y, ST[k]); });
      for (let r = 0; r < ST.length - 1; r++) for (let i = 0; i < n - 1; i++) { const m = slot(i, (ST[r] + ST[r + 1]) / 2); if (m < 0) continue; const B = bk[m] || (bk[m] = []); for (const s of [0, 1]) { const a = (r * 2 + s) * n + i, b = a + 1, e = a + 2 * n, d = e + 1; if (s) B.push(a, e, b, b, e, d); else B.push(a, b, e, b, d, e); } }
      for (const [r, f] of [[0, 1], [ST.length - 1, -1]]) { const q = pos.length / 3; for (const s of [1, -1]) for (const [x, y] of rows[r]) pos.push(s * x, y, ST[r]); const ce = pos.length / 3; pos.push(0, (rows[r][0][1] + rows[r][n - 1][1]) / 2, ST[r]); const B = bk[o.capMat ? 1 : 0] || (bk[o.capMat ? 1 : 0] = []); for (const s of [0, 1]) for (let i = 0; i < n - 1; i++) { const a = q + s * n + i; if ((s ? -1 : 1) * f > 0) B.push(ce, a + 1, a); else B.push(ce, a, a + 1); } }
      const g = new THREE.BufferGeometry(), idx = []; let st = 0; bk.forEach((b, m) => { if (!b) return; for (const i of b) idx.push(i); g.addGroup(st, b.length, m); st += b.length; }); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      add(body, o.ang ? smoothNormals(g.toNonIndexed(), o.ang) : g, [M.paint, M.black, M.tint, M.glass, M.acc, M.carb], 0, 0, 0);
      // (an open car: the cockpit's rim, trimmed, and its walls)
      if (op) { const rimP = [], N = 24, fl = c.floor || 0.17, wm = c.wall || M.trimIn; if (c.floor) add(body, sheetG((a, b) => V3((b * 2 - 1) * foot(op[0] + 0.01)[0], fl, lerp(op[0], op[1], a)), 2, 2), wm, 0, 0, 0); for (let i = 0; i <= N; i++) { const z = lerp(op[0] + 0.003, op[1] - 0.003, i / N); rimP.push([foot(z)[0], top(z, foot(z)[0]), z]); }
        for (const s of [1, -1]) { add(body, sheetG((a, b) => { const p = rimP[Math.round(a * N)]; return V3(s * (p[0] - 0.02 * b), p[1] - (p[1] - fl) * b, p[2]); }, N, 4), wm, 0, 0, 0, 0, 0, 0, false); add(body, tube(rimP.map(([x, y, z]) => V3(s * x, y + 0.002, z)), 0.011, 8), M.black, 0, 0, 0); }
        for (const [e, d] of c.noFront ? [[N, -1]] : [[0, 1], [N, -1]]) { const p = rimP[e]; add(body, sheetG((a, b) => { const x = (a * 2 - 1) * p[0], y = deck(p[2], Math.abs(x)); return V3(x, y - (y - fl) * b, p[2]); }, 14, 3), wm, 0, 0, 0, 0, 0, 0, false); add(body, tube(Array.from({ length: 13 }, (_, i) => { const x = (i / 6 - 1) * p[0]; return V3(x, deck(p[2], Math.abs(x)) + 0.002, p[2]); }), 0.011, 8), M.black, 0, 0, 0); } }
      for (const [zc, r, a] of ax) for (const s of [-1, 1]) add(body, new THREE.CylinderGeometry(a + 0.012, a + 0.012, 0.42, 26, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), M.linerB, s * (sideX(zc, r + a) - 0.232), r, zc, 0, 0, 0, false);

      // ---- on the skin, seen from a side
      const inside = (z, x, y) => { x = Math.abs(x); if (y < yB0(z)) return false; const q = zi(z); return x <= q.xs + 0.06 && x <= outMax(z, y) && y <= top(z, Math.min(x, q.xd + q.rx * 0.999)) + (x > q.xd && y <= q.ysr ? 9 : 0); };
      const outMax = (z, y) => { const q = zi(z); return y <= q.ysr ? sideX(z, y) : q.xs; };
      const end = (dir) => (x, y, off) => { const z0 = dir < 0 ? ZN : ZT, d = -dir; let a = 0, b = 0; if (!inside(z0, x, y)) { for (b = 0.06; b < 1.6 && !inside(z0 + d * b, x, y); b += 0.06) a = b; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (inside(z0 + d * m, x, y)) b = m; else a = m; } } return V3(x, y, z0 + d * b + dir * (off === undefined ? 0.004 : off)); };
      const front = end(-1), back = end(1);
      const at = { top: (x, z, off) => V3(x, top(z, x) + (off === undefined ? 0.004 : off), z), side: (z, y, off) => V3(outX(z, y) + (off === undefined ? 0.004 : off), y, z), front, back };
      const place = (view, a, b, off, s) => { const p = at[view](a, b, off); p.x *= s; return p; };
      // a patch: view, its outline, material; off how far off the skin; mid: one across the middle, not a pair
      const patch = (view, pts, m, off, q) => { q = q || {}; if (m === M.paint) m = M.paintO; const pos = [], tr = poly(pts, q.max || 0.055); for (const s of q.mid ? [1] : [1, -1]) for (const v of tr) { const p = place(view, v.x, v.y, off, s); pos.push(p.x, p.y, p.z); } return add(body, geoOf(pos, 0.9), m, 0, 0, 0, 0, 0, 0, false); };
      const seams = [], fine = (pts) => pts.slice(1).reduce((q, b, i) => { const a = pts[i], n1 = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05); for (let k = 1; k <= n1; k++) q.push([lerp(a[0], b[0], k / n1), lerp(a[1], b[1], k / n1)]); return q; }, [pts[0]]);
      const lineG = (view, pts, r, off, s) => tube(fine(pts).map(([a, b]) => place(view, a, b, off === undefined ? 0.003 : off, s)), r);
      const line = (view, pts, m, r, off, mid) => addM(body, (mid ? [1] : [1, -1]).map((s) => lineG(view, pts, r || 0.006, off, s)), m), seam = (view, pts, mid) => { for (const s of mid ? [1] : [1, -1]) seams.push(lineG(view, pts, 0.0032, 0.0022, s)); };
      // an opening: dark, with a rounded edge in edge's material (default none)
      const vent = (view, pts, q) => { q = q || {}; patch(view, pts, q.mat || M.dark, q.off, q); if (q.edge) line(view, pts.concat([pts[0]]), q.edge, q.r || 0.008, 0.004, q.mid); };
      // strips along the cabin: rail(z0, z1, w): over the line where the side glass meets the roof; roof(z0, z1): the roof panel between screens
      const over = (fn, na, nb, m) => add(body, sheetG(fn, na, nb), m, 0, 0, 0, 0, 0, 0, false);
      const rail = (z0, z1, wo, wi, m) => { for (const s of [1, -1]) over((a, b) => { const z = lerp(z0, z1, a), [f, r] = foot(z), x = clamp(lerp(r + wo, r - wi, b), 0, f + 0.004); return V3(s * x, top(z, x) + 0.0045, z); }, 40, 8, m || M.paintO); };
      const roof = (z0, z1, m, off, x1) => over((a, b) => { const zz = lerp(z0, z1, a), u = b * 2 - 1; let x = 0, z = zz; for (let i = 0; i < 6; i++) { x = u * Math.min(foot(z)[1] * 1.0, x1 || 9); z = unw(zz, x); } return V3(x, top(z, x) + (off || 0.004), z); }, Math.max(4, Math.ceil((z1 - z0) / 0.05)), 24, m || M.paintO);
      return { o, W, yB: yB0, yBA: yB, yS, yC, top, outX, sideX, front, back, at, patch, line, vent, seam, rail, roof, foot, ax, unw, over, deck,
        done() { if (seams.length) addM(body, seams, M.seam); } };
    }

    // ================================================================ parts
    // the splitter: a blade o out past the nose and round to z1, t thick at height y
    const splitter = (S, q) => { const y = q.y || 0.09, o = q.o || 0.07, z1 = q.z1 || zF - RF - 0.07, E = [], ZN = S.o.ZN; for (let i = 0; i <= 26; i++) { const z = ZN + (z1 - ZN) * (i / 26) ** 2.2, x = S.sideX(z, S.yB(z) + 0.03); if (!i) for (const k of [0, 0.35, 0.7]) E.push([x * k, ZN - o - (q.v || 0) * (1 - k)]); E.push([x + o * 0.6 * Math.min(1, i / 8), z - o * Math.sqrt(Math.max(0, 1 - i / 22))]); }
      const pts = E.concat(E.slice(1).reverse().map(([x, z]) => [-x, z])); add(body, plateG(pts, y, y + (q.t || 0.016)), q.mat || M.carb, 0, 0, 0); };
    // side skirts, z0 to z1, o out past the sill
    const sills = (S, q) => { const y = q.y || 0.1; for (const s of [1, -1]) addM(body, [sheetG((a, b) => { const z = lerp(q.z0, q.z1, a), x = S.sideX(z, S.yB(z) + 0.03), e = Math.sin(Math.PI * clamp(a * 0.9 + 0.07, 0, 1)) ** 0.4 * (q.o || 0.03); return b < 0.5 ? V3(s * lerp(x - 0.16, x + e, b * 2), y, z) : V3(s * lerp(x + e, x - 0.005, (b - 0.5) * 2), y + (q.h || 0.05) * (b - 0.5) * 2, z); }, 30, 6)], q.mat || M.carb, true); };
    // the diffuser: a floor sweeping up to y1 at the tail, n strakes
    const diffuser = (S, q) => { const z0 = q.z0 || zR + RR * 0.95, w = q.w || 0.62, y1 = q.y1 || 0.3, L = [], zE = (x) => S.back(x, y1 + 0.03, 0).z - 0.01; L.push(sheetG((a, b) => { const x = (b * 2 - 1) * w; return V3(x, 0.11 + (y1 - 0.11) * a ** 1.3, lerp(z0, zE(x), a)); }, 8, 14));
      const n = q.n === undefined ? 5 : q.n; for (let k = 0; k < n; k++) { const x = n > 1 ? (k / (n - 1) * 2 - 1) * w * 0.9 : 0, z = zE(x), s = new THREE.Shape(); s.moveTo(z0, 0.09); s.lineTo(z + (q.out || 0.02), Math.max(0.12, y1 - 0.15)); s.lineTo(z + (q.out || 0.02), y1 + 0.01); s.lineTo(z0, 0.13); s.closePath(); L.push(slab(s, x - 0.006, x + 0.006, 0.002)); } addM(body, L, q.mat || M.carb, true); };
    // an aerofoil c long, w wide (sweep: its tips back; arc: its middle up)
    const foilG = (c, th, cam, w, q) => { q = q || {}; const P0 = [], N = 12; for (const d of [1, -1]) for (let i = 0; i <= N; i++) { const u = d > 0 ? i / N : 1 - i / N, x = (1 - Math.cos(u * Math.PI)) / 2, t = 5 * th * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4); P0.push([x * c, (-cam * 4 * x * (1 - x) + d * t) * c]); }
      const n = q.arc || q.sweep || q.drop ? 26 : 2, at = (a, b) => { const x = (a * 2 - 1), [z, y] = P0[Math.round(b * (P0.length - 1))], k = 1 - (q.taper || 0) * x * x; return V3(x * w / 2, y * k + (q.arc || 0) * (1 - x * x) - (q.drop || 0) * Math.max(0, Math.abs(x) - 0.8) * 5, z * k + (q.sweep || 0) * x * x); };
      const L = [sheetG(at, n, P0.length - 1)]; for (const e of [0, 1]) L.push(sheetG((a, b) => at(e, b).lerp(at(e, 1 - b), a * 0.5), 1, P0.length - 1)); return mergeGeos(L); };
    // a rear wing at (y, z): blades [[chord, dy, dz, tilt]], end plates [h, l, below], stands [x, foot z0, foot z1, top z, foot y, lean]
    const wing = (q) => { const m = q.mat || M.carb, L = (q.blades || [[0.3, 0, 0, -0.1]]).map(([c, dy, dz, rx]) => mvG(foilG(c, q.th || 0.1, 0.05, q.w, q), 0, q.y + dy, q.z + dz, rx, 0, 0)); addM(body, L, m, true);
      if (q.ends) { const [h, l, lo] = q.ends, s = new THREE.Shape(), y1 = q.y + h, y0 = q.y - lo, zs = q.z + (q.sweep || 0) - 0.03; s.moveTo(zs, q.y - lo * 0.5); s.lineTo(zs + 0.03, q.y + h * 0.5); s.lineTo(zs + l, y1); s.lineTo(zs + l + 0.02, y0 + 0.03); s.lineTo(zs + l * 0.7, y0); s.closePath(); addM(body, both((k) => slab(s, k * q.w / 2 - 0.006, k * q.w / 2 + 0.006, 0.002)), q.endMat || m, true); }
      if (q.stands) { const [x, z0, z1, zt, y0, neck] = q.stands; addM(body, both((k) => { const s = new THREE.Shape(), yt = q.y + (neck ? 0.05 : -0.005); s.moveTo(z0, y0); s.quadraticCurveTo(z0 + (zt - z0) * 0.3, lerp(y0, yt, 0.6), zt, yt); s.lineTo(zt + (q.sw || 0.1), yt); s.quadraticCurveTo(z1 + (zt - z0) * 0.4, lerp(y0, yt, 0.5), z1, y0); s.closePath(); return slab(s, k * x - 0.008, k * x + 0.008, 0.003); }), q.standMat || m, true); } };
    // the door mirrors: a pod at (x, y, z) on an arm from (x0, y0, z0)
    const mirrors = (q) => { for (const s of [-1, 1]) { const m = add(body, new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), q.mat || M.paint, s * q.x, q.y, q.z), w = q.w || 0.1, h = q.h || 0.058; m.scale.set(w, h, q.d || 0.12);
      add(body, new THREE.CylinderGeometry(1, 1, 0.01, 24).rotateX(Math.PI / 2).scale(w, h, 1), M.black, s * q.x, q.y, q.z + 0.003); add(body, new THREE.CircleGeometry(1, 24).scale(w * 0.88, h * 0.84, 1), M.chrome, s * q.x, q.y, q.z + 0.0095, 0, 0, 0, false); tubeAB(body, V3(s * q.x0, q.y0, q.z0), V3(s * (q.x - w * 0.5), q.y - h * 0.3, q.z - 0.03), 0.012, q.arm || M.black); } };
    // exhaust tips, facing back: [[x, y, r], ...] ending at z (mirrored unless x is 0)
    const tips = (L, z, m) => { const o = [], i = []; for (const [x, y, r] of L) for (const s of x ? [1, -1] : [1]) { o.push(cylZ(r, r, 0.14, 22, true).translate(s * x, y, z - 0.06), new THREE.TorusGeometry(r, r * 0.11, 8, 24).translate(s * x, y, z + 0.01)); i.push(new THREE.CircleGeometry(r * 0.96, 22).translate(s * x, y, z - 0.03)); P.tips.push(toRoot(V3(s * x, y, z + 0.02))); } const mm = m || M.steelD || (M.steelD = Object.assign(M.steel.clone(), D2)); addM(body, o, mm); addM(body, i, M.dark); };
    // lamp projectors on the nose: [[x, y, r], ...]
    const eyes = (S, L, q) => { q = q || {}; const a = [], b = []; for (const [x, y, r] of L) for (const s of [1, -1]) { const p = S.front(x, y, q.off || 0.012); p.x *= s; a.push(new THREE.SphereGeometry(r * 0.82, 16, 8, 0, Math.PI * 2, 0, 1.1).rotateX(-Math.PI / 2).translate(p.x, p.y, p.z + r * 0.45)); b.push(new THREE.TorusGeometry(r, r * 0.14, 8, 22).translate(p.x, p.y, p.z + 0.004)); } addM(body, a, M.head); addM(body, b, q.ring || M.chrome); };
    const plateB = (y, z, rx) => { const p = H.regPlate(body, H.CAR.slice(0, 3).toUpperCase() + ' ' + (111 + H.CAR.length * 37), 0, y, z, rx || 0, 0); return p; };

    // ---- the cabin: floor, dash, two seats, door cards, the wheel and its display. u: the windscreen's foot; y: the seats' height over
    // the standard; x: the driver's place; w: half width inside; one: a single seat in the middle
    function cabin(q) {
      const u = q.u, dy = q.y || 0, X = q.x === undefined ? -0.36 : q.x, w = q.w || 0.68, dz = u + 0.34, t = [], c = [], k = [], a = [], yD = q.dash || 0.8 + dy, L = q.len || 1.15;
      t.push(rbox(w * 2, 0.02, L + 0.5, 0.006).translate(0, 0.15 + (dy > 0.3 ? dy : Math.min(0, dy)), dz + 0.12), rbox(w * 1.95, 0.5, 0.02, 0.006).translate(0, 0.42 + dy / 2, dz - 0.5), mvG(rbox(w * 1.9, 0.62 + (dy > 0.3 ? 0 : dy), 0.03, 0.01), 0, 0.48 + (dy > 0.3 ? dy : dy / 2), dz + L - 0.27, 0.2, 0, 0));
      t.push(mvG(rbox(w * 1.94, 0.16, 0.34, 0.05), 0, yD - 0.06, dz - 0.18, 0.06, 0, 0)); if (!q.one) t.push(rbox(0.2, 0.26, 1.0, 0.04).translate(0, 0.32 + dy, dz + 0.26));
      if (!q.open) for (const s of [-1, 1]) { const y1 = yD - 0.03, y0 = 0.2 + dy; t.push(rbox(0.03, y1 - y0, L + 0.3, 0.01).translate(s * w, (y0 + y1) / 2, dz + 0.1), rbox(0.12, 0.016, L + 0.2, 0.006).translate(s * (w + 0.05), y1, dz + 0.12)); }
      for (const x of q.one ? [X] : [X, -X]) { const S = (g) => mvG(g, x, 0.58 + dy, dz + 0.61, 0.32, 0, 0); k.push(rbox(0.44, 0.1, 0.48, 0.04).translate(x, 0.24 + dy, dz + 0.34), S(rbox(0.42, 0.6, 0.1, 0.045)), S(rbox(0.24, 0.19, 0.09, 0.04).translate(0, 0.36, 0.01))); for (const d of [-0.18, 0.18]) k.push(rbox(0.08, 0.12, 0.44, 0.035).translate(x + d, 0.29 + dy, dz + 0.34), S(rbox(0.08, 0.44, 0.14, 0.035).translate(d, -0.04, -0.045))); c.push(rbox(0.24, 0.02, 0.38, 0.008).translate(x, 0.29 + dy, dz + 0.32), S(rbox(0.23, 0.42, 0.02, 0.008).translate(0, -0.03, -0.05))); }
      for (const x of [-0.46, -0.38, -0.3]) a.push(mvG(rbox(0.05, 0.07, 0.012, 0.004), X + x + 0.38, 0.27 + dy, dz - 0.4, -0.35, 0, 0)); if (!q.one) { a.push(rodG(V3(0, 0.44 + dy, dz + 0.14), V3(0, 0.55 + dy, dz + 0.12), 0.008, 8), new THREE.SphereGeometry(0.024, 12, 10).translate(0, 0.56 + dy, dz + 0.118)); add(body, new THREE.PlaneGeometry(0.2, 0.11), new THREE.MeshStandardMaterial({ color: 0x0a1c2c, emissive: 0x16324a, emissiveIntensity: 0.6, roughness: 0.15 }), 0, yD - 0.06, dz + 0.002, -0.1, 0, 0, false); }
      k.push(rodG(V3(X, yD - 0.08, dz - 0.12), V3(X, yD - 0.06, dz), 0.026, 12), mvG(rbox(0.3, 0.02, 0.12, 0.008), X, yD + 0.095, dz - 0.09, 0.05, 0, 0));
      addM(body, t, M.trimIn); addM(body, k, M.black); addM(body, c, M.seatC); addM(body, a, M.alu);
      const hy = q.hip === undefined ? 0.25 + dy : q.hip, hip = V3(X, hy, dz + 0.42), wy = yD - 0.055;
      set({ SW: steering(V3(X, wy, dz + 0.02), 0.38, q.wr || 0.172, q.wheel), cluster: { parent: body, pos: V3(X, yD + 0.045, dz - 0.02), rot: -0.25, w: 0.24, h: 0.088 } });
      set({ driver: person({ hip, lean: q.lean || 0.36, hands: [V3(X - 0.14, wy + 0.02, dz + 0.04), V3(X + 0.14, wy + 0.02, dz + 0.04)], knee: { dx: 0.1, y: hy + 0.23, z: dz - 0.04 }, foot: { dx: 0.09, y: hy, z: dz - 0.44 }, helmet: true }) }); P.hideCockpit.push(H.get('driver'));
    }

    // ================================================================ wheels
    // spokes: n of them (twin: in pairs, that far apart), w wide at the hub, w1 at the lip, dish how far the hub sits in; c the color, lip
    // its lip's, ring a colored band round the lip, cap the middle's; bend: how far each is swept round
    const rimS = (q) => (g, R, Wd, rimR) => {
      const fx = Wd * 0.34, m = q.m || (q.m = new THREE.MeshPhysicalMaterial(Object.assign({ color: q.c === undefined ? 0x131417 : q.c, roughness: q.rough || 0.28, metalness: q.metal === undefined ? 0.6 : q.metal, clearcoat: 0.6, clearcoatRoughness: 0.15 }, D2))), lm = q.lip === undefined ? m : q.lm || (q.lm = new THREE.MeshStandardMaterial(Object.assign({ color: q.lip, roughness: 0.25, metalness: q.lipMetal === undefined ? 0.7 : q.lipMetal }, D2))), sp = [], dish = q.dish === undefined ? 0.03 : q.dish, w0 = (q.w || 0.02), w1 = q.w1 || w0;
      const at = (r, a, x) => V3(x, Math.cos(a) * r, Math.sin(a) * r), bar = (a0, a1, r0, r1, wa, wb, x0, x1) => { const sh = [0, 0.5, 1].map((t) => { const r = lerp(r0, r1, t), a = lerp(a0, a1, t), w = lerp(wa, wb, t) / r, x = lerp(x0, x1, t * t); return [at(r, a - w, x - 0.007), at(r, a, x + 0.003), at(r, a + w, x - 0.007), at(r, a + w * 0.85, x - 0.032), at(r, a - w * 0.85, x - 0.032)]; }), pos = []; for (let i = 0; i < 2; i++) for (let j = 0; j < 5; j++) { const k = (j + 1) % 5; for (const v of [sh[i][j], sh[i][k], sh[i + 1][j], sh[i][k], sh[i + 1][k], sh[i + 1][j]]) pos.push(v.x, v.y, v.z); } sp.push(geoOf(pos)); };
      for (let k = 0; k < q.n; k++) { const a = k * 2 * Math.PI / q.n, b = q.bend || 0; if (q.y) { bar(a, a, rimR * 0.18, rimR * 0.6, w0, w0 * 0.8, fx - dish, fx - 0.008); for (const d of [-1, 1]) bar(a, a + d * q.y, rimR * 0.56, rimR * 0.96, w0 * 0.7, w1, fx - 0.01, fx + 0.008); } else for (const d of q.twin ? [-1, 1] : [0]) bar(a + d * (q.twin || 0) * (q.vee === undefined ? 1 : q.vee), a + d * (q.twin || 0) + b, rimR * 0.18, rimR * 0.965, w0, w1, fx - dish, fx + 0.008); }
      if (q.web) sp.push(new THREE.TorusGeometry(rimR * q.web, rimR * 0.03, 6, 36).rotateY(Math.PI / 2).translate(fx - dish * 0.4, 0, 0));
      add(g, mergeGeos(sp), m, 0, 0, 0); add(g, latheX([[rimR, fx + 0.018], [rimR * 0.965, fx + 0.016], [rimR * (q.lipW || 0.94), fx], [rimR * 0.92, fx - 0.05]], 44), lm, 0, 0, 0);
      if (q.ring !== undefined) add(g, latheX([[rimR * 1.0, fx + 0.021], [rimR * (q.ringW || 0.95), fx + 0.021]], 44), q.rm || (q.rm = new THREE.MeshStandardMaterial(Object.assign({ color: q.ring, roughness: 0.4, emissive: q.glow ? q.ring : 0, emissiveIntensity: q.glow || 0 }, D2))), 0, 0, 0, 0, 0, 0, false);
      add(g, latheX([[rimR * 0.27, fx - dish - 0.03], [rimR * 0.25, fx - dish], [rimR * 0.14, fx - dish + 0.008], [0.001, fx - dish + 0.01]], 24), m, 0, 0, 0); const cm = q.cap === undefined ? M.alu : q.cm || (q.cm = new THREE.MeshStandardMaterial({ color: q.cap, roughness: 0.35, metalness: 0.5 }));
      if (q.nut !== false) add(g, cylX(0.024, 0.03, 0.03, 6), cm, fx - dish + 0.02, 0, 0); else for (let j = 0; j < 5; j++) { const a = j * 1.2566 + 0.3; add(g, cylX(0.009, 0.009, 0.016, 6), M.chrome, fx - dish + 0.012, Math.cos(a) * rimR * 0.19, Math.sin(a) * rimR * 0.19); }
    };
    const wheels = (q) => { set({ WF: q.wf, WR: q.wr }); set({ wheelStyle: { duals: q.duals, fn: q.fn || rimS(q), rimR: q.r, rimRR: q.rr, raw: q.raw, tread: q.tread || 'road', brakes: q.brakes !== false, lip: q.lip2 } }); };

    // a turbo at (x, y, z), s its size: the snail, the compressor's bell facing dir, a pipe off it
    const turbo = (x, y, z, s, q) => { q = q || {}; const at = (g) => mvG(g.scale(s, s, s), x, y, z, q.rx || 0, q.ry || 0, 0), al = [], dk = [], bl = [];
      al.push(at(new THREE.TorusGeometry(0.075, 0.042, 12, 28)), at(cylZ(0.085, 0.085, 0.05, 24)), at(cylZ(0.045, 0.055, 0.12, 20).translate(0, 0, 0.09)), at(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 16).rotateZ(Math.PI / 2).translate(0.09, 0.075, 0))); dk.push(at(new THREE.TorusGeometry(0.07, 0.036, 12, 28).translate(0, 0, 0.17)), at(new THREE.CircleGeometry(0.05, 20).rotateY(Math.PI).translate(0, 0, -0.112)));
      bl.push(at(latheX([[0.05, 0.03], [0.054, 0.08], [0.075, 0.115], [0.07, 0.118], [0.045, 0.08]], 28).rotateY(Math.PI / 2))); addM(body, al, M.alu, true); addM(body, dk, M.steel, true); addM(body, bl, q.bell || M.alu, true); };
    // a big V8 lying along z, its crank at (x, y, z), s its size: block, heads, covers in cov, the intake (or blower), headers
    // sweeping out as short stacks. dir: which way its pulleys face
    const v8 = (x, y, z, s, q) => { q = q || {}; const al = [], bl = [], cv = [], ch = [], R = (g) => mvG(g.scale(s, s, s), x, y, z, 0, q.dir > 0 ? Math.PI : 0, 0), n = q.n || 4, L = 0.13 * n + 0.06;
      bl.push(R(rbox(0.34, 0.3, L, 0.03)), R(rbox(0.26, 0.14, L * 0.86, 0.03).translate(0, -0.2, 0)));
      for (const d of [-1, 1]) { const H1 = (g) => R(mvG(g, d * 0.2, 0.2, 0, 0, 0, -d * 0.78)); al.push(H1(rbox(0.17, 0.16, L, 0.02))); cv.push(H1(rbox(0.14, 0.09, L * 0.97, 0.03).translate(0, 0.12, 0))); for (let k = 0; k < 3; k++) ch.push(H1(rbox(0.006, 0.01, L * 0.8, 0.002).translate(-0.04 + k * 0.04, 0.168, 0)));
        for (let k = 0; k < n; k++) { const zz = (k - (n - 1) / 2) * 0.13; if (q.stacks !== false) { const pts = (q.pipe || [[0.3, 0.16, 0], [0.44, 0.14, 0.02], [0.5, 0.24, 0.06], [0.54, 0.42, 0.12]]).map(([a, b, c]) => V3(d * a, b, zz + c)); ch.push(R(bentG(pts, 0.026, 12))); } cv.push(R(cylX(0.012, 0.012, 0.05, 8).translate(d * 0.29, 0.26, zz))); } }
      al.push(R(rbox(0.2, 0.1, L * 0.9, 0.03).translate(0, 0.24, 0))); ch.push(R(cylZ(0.08, 0.08, 0.03, 24).translate(0, -0.05, -L / 2 - 0.04)), R(cylZ(0.05, 0.05, 0.03, 20).translate(0.1, 0.12, -L / 2 - 0.04)), R(cylZ(0.05, 0.05, 0.03, 20).translate(-0.1, 0.12, -L / 2 - 0.04)));
      if (q.blower) { al.push(R(rbox(0.26, 0.2, L * 0.86, 0.05).translate(0, 0.39, 0))); for (let k = 0; k < 9; k++) al.push(R(rbox(0.275, 0.18, 0.012, 0.005).translate(0, 0.39, (k - 4) * L * 0.09))); bl.push(R(rbox(0.07, 0.42, 0.05, 0.02).translate(0, 0.18, -L / 2 - 0.05))); al.push(R(rbox(0.3, 0.05, 0.4, 0.02).translate(0, 0.51, 0)), R(rbox(0.36, 0.13, 0.3, 0.04).translate(0, 0.59, -0.02))); for (const d of [-0.11, 0, 0.11]) { ch.push(R(cylZ(0.056, 0.056, 0.05, 22).translate(d, 0.6, -0.18))); cv.push(R(new THREE.CircleGeometry(0.047, 20).rotateY(Math.PI).translate(d, 0.6, -0.207))); } }
      addM(body, bl, q.block || M.black, true); addM(body, al, M.alu, true); addM(body, cv, q.cov || M.paint, true); addM(body, ch, M.chrome, true); };
    // a fender of its own over a wheel at z: an arc from a0 to a1 (0 level ahead, 90 the top), r above the tyre, w wide, its middle at x
    const fender = (x, zc, R, r, a0, a1, w, m, q) => { q = q || {}; addM(body, both((s) => mergeGeos([0, 1].map((k) => sheetG((a, b) => { const an = lerp(a0, a1, a) * Math.PI / 180, u = b * 2 - 1, rr = R + r - k * 0.012 - (q.crown || 0.03) * u * u + (q.kick || 0) * Math.max(0, a - 0.8) * 5; return V3(s * (x + u * w / 2), R + Math.sin(an) * rr, zc - Math.cos(an) * rr); }, 26, 10)))), m, true); addM(body, both((s) => mergeGeos([-1, 1].map((u) => tube(Array.from({ length: 22 }, (_, i) => { const an = lerp(a0, a1, i / 21) * Math.PI / 180, rr = R + r - (q.crown || 0.03) - 0.006 + (q.kick || 0) * Math.max(0, i / 21 - 0.8) * 5; return V3(s * (x + u * w / 2), R + Math.sin(an) * rr, zc - Math.cos(an) * rr); }), 0.008, 6)))), q.edge || m); };

    // a driver's place out in the open: a seat's person at hip, the wheel (or bars) at sw
    const perch = (hip, sw, q) => { q = q || {}; let SW; if (q.bars) { const colG = new THREE.Group(); colG.position.copy(sw); colG.rotation.x = -(q.tilt || 0.5); H.model.add(colG); const g = new THREE.Group(); colG.add(g); const w = q.bars; addM(g, [bentG([V3(-w, 0.02, 0.2), V3(-w * 0.75, 0.05, 0.1), V3(-w * 0.35, 0.06, 0), V3(w * 0.35, 0.06, 0), V3(w * 0.75, 0.05, 0.1), V3(w, 0.02, 0.2)], 0.013, 10)], M.chrome, true); addM(g, both((s) => rodG(V3(s * w, 0.02, 0.2), V3(s * w * 1.04, 0.005, 0.32), 0.018, 12)), M.black, true); SW = { colG, sw: g }; } else SW = steering(sw, q.tilt || 0.5, q.r || 0.16);
      set({ SW, cluster: { parent: body, pos: sw.clone().add(V3(0, q.dy || 0.13, -0.1)), rot: -0.5, w: 0.15, h: 0.068 } }); const m = rbox(0.17, 0.085, 0.02, 0.008); add(body, mvG(m, sw.x, sw.y + (q.dy || 0.13) - 0.004, sw.z - 0.111, -0.5, 0, 0), M.black, 0, 0, 0); const h = q.bars || 0.14;
      set({ driver: person({ hip, lean: q.lean === undefined ? 0.2 : q.lean, hands: [V3(sw.x - h, sw.y + 0.02, sw.z + 0.05), V3(sw.x + h, sw.y + 0.02, sw.z + 0.05)], knee: { dx: q.kx || 0.14, y: hip.y + 0.2, z: hip.z - 0.42 }, foot: { dx: q.kx || 0.14, y: hip.y - 0.15, z: hip.z - 0.62 }, helmet: true }) }); P.hideCockpit.push(H.get('driver')); };
    // hubless wheels: a hoop, nothing in the middle. band: a colored tread; teeth: how many lugs inside it; bar: a light across the hole
    const hoop = (q) => (g, R, W, r) => { const h = W / 2, ma = q.ma || (q.ma = mat(q.c)), mb = q.mb || (q.mb = mat(q.c2 === undefined ? 0x111214 : q.c2)); add(g, latheX([[R * 0.985, h * 0.98], [R * 0.93, h + 0.012], [r * 1.04, h + 0.012], [r, h * 0.8], [r, -h * 0.8], [r * 1.04, -h - 0.012], [R * 0.93, -h - 0.012], [R * 0.985, -h * 0.98]], 56), ma, 0, 0, 0); add(g, latheX([[r * 1.12, h + 0.0135], [r * 1.0, h * 0.82], [r * 0.93, h * 0.5], [r * 0.93, -h * 0.5], [r * 1.0, -h * 0.82], [r * 1.12, -h - 0.0135]], 56), mb, 0, 0, 0);
      if (q.band !== undefined) { const m = q.mt || (q.mt = new THREE.MeshStandardMaterial({ color: q.band, roughness: 0.75 })); const L = [cylX(R + 0.002, R + 0.002, W * 0.86, 56, true)]; for (let k = 0; k < 40; k++) for (const d of [-1, 1]) L.push(rbox(W * 0.34, 0.006, 0.03, 0.002).translate(d * W * 0.22, R + 0.003, 0).rotateX((k + (d > 0 ? 0.5 : 0)) * Math.PI / 20)); add(g, mergeGeos(L), m, 0, 0, 0); }
      if (q.teeth) { const L = []; for (let k = 0; k < q.teeth; k++) L.push(rbox(W * 0.8, r * 0.14, r * 0.26, 0.01).translate(0, r * 0.89, 0).rotateX(k * 2 * Math.PI / q.teeth)); add(g, mergeGeos(L), mb, 0, 0, 0); } if (q.line) for (const d of [-1, 1]) add(g, new THREE.TorusGeometry(R * 0.86, 0.007, 6, 56).rotateY(Math.PI / 2), M.led, d * (h + 0.013), 0, 0, 0, 0, 0, false);
      if (q.bar && g.parent) { const f = g.parent; add(f, rbox(0.035, 0.035, r * 1.75, 0.012), M.led, 0, 0, 0, 0, 0, 0, false); add(f, rbox(0.05, 0.02, r * 1.8, 0.008), mb, 0, -0.03, 0); } };

    const K = { perch, hoop, turbo, v8, fender, THREE, M, P, H, body, add, addM, rbox, tubeAB, cylX, cylZ, latheX, mergeGeos, canvasTex, V3, toRoot, clamp, slab, mvG, rodG, bentG, smoothNormals, person, steering, spots, zF, zR, RF, RR, trackF, trackR, set, coilover, D2, sm, bell, lerp, T, mat, flatM, mats, poly, crv, geoOf, sheetG, tube, plateG, both, skin, splitter, sills, diffuser, foilG, wing, mirrors, tips, eyes, plateB, cabin, rimS, wheels };
    const B = {}; for (const part of root.HCWishCars || []) part(K, B); return B;
  };
  root.HCWishCars = root.HCWishCars || [];
})(typeof self !== 'undefined' ? self : this);
