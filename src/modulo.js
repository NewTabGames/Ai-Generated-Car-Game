/* Hellcat Drive — Preview Design (v2 Exact Reference Rebuild):
   1970 Ferrari 512 S Modulo (Pininfarina / Paolo Martin)
   Standalone game-compatible model module matching HCCrushers.build(THREE, opts).
   Model space: origin on ground under wheelbase centre (y = 0), +X right, +Y up, forward = -Z.
   Dimensions: 4.48 m L x 2.048 m W x 0.935 m H, 2.40 m wheelbase, 900 kg, 5.0 L 60-deg V12 (550 hp @ 8500 rpm). */
(function (root) {
  'use strict';

  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  const DEF_PAINT = 0xf4f3ee; // Pearl White (Pininfarina Concept White)

  const SPEC = {
    id: 'modulo',
    name: 'Ferrari 512 S Modulo',
    short: '512 S Modulo',
    car: '5.0 L V12 CONCEPT',
    hp: 550,
    tq: 380,
    mass: 900,
    wheelbase: 2.34,
    frontWeight: 0.45,
    cgHeight: 0.34,
    trackF: 1.34,
    trackR: 1.52,
    wheelRadiusF: 0.255,
    wheelRadiusR: 0.295,
    tireWidthF: 0.205,
    tireWidthR: 0.270,
    bodyFront: -2.28,
    bodyRear: 2.20,
    bodyHalfW: 1.03,
    bodyHeight: 0.935,
    CdA: 0.44,
    redlineRpm: 9000,
    peakHpRpm: 8500,
    peakTqRpm: 6500,
    topSpeedMph: 220,
    gears: [2.78, 1.94, 1.46, 1.15, 0.92],
    finalDrive: 3.70,
    drivetrain: 'RWD 5-Speed',
    shutIn: true,
  };

  // True C1/C2 Fritsch-Carlson monotone cubic Hermite spline (eliminates all knot kinks & ripples!)
  function ctbl(T) {
    const n = T.length;
    const xs = T.map((p) => p[0]);
    const ys = T.map((p) => p[1]);
    const h = new Array(n - 1), d = new Array(n - 1);
    for (let i = 0; i < n - 1; i++) {
      h[i] = xs[i + 1] - xs[i];
      d[i] = (ys[i + 1] - ys[i]) / h[i];
    }
    const m = new Array(n);
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) m[i] = 0;
      else {
        const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
        m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
      }
    }
    // Fritsch-Carlson monotonicity clamp (zero overshoot, liquid-smooth tangents)
    for (let i = 0; i < n - 1; i++) {
      if (Math.abs(d[i]) < 1e-9) { m[i] = 0; m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i];
      const s = a * a + b * b;
      if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
    }
    return (x) => {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] <= x) lo = mid; else hi = mid; }
      const hi_ = h[lo], t = (x - xs[lo]) / hi_, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[lo] + (t3 - 2 * t2 + t) * hi_ * m[lo] +
             (-2 * t3 + 3 * t2) * ys[lo + 1] + (t3 - t2) * hi_ * m[lo + 1];
    };
  }

  function build(THREE, opts) {
    opts = opts || {};
    const cgH = opts.cgHeight !== undefined ? opts.cgHeight : SPEC.cgHeight;
    const L = opts.wheelbase || SPEC.wheelbase;
    const fw = opts.frontWeight !== undefined ? opts.frontWeight : SPEC.frontWeight;
    const zOff = opts.zOff !== undefined ? opts.zOff : L * (0.5 - fw);
    const Z_SHIFT = -0.11;
    const zF = -1.06, zR = 1.28;
    const zFront = opts.cgToFront !== undefined ? -opts.cgToFront : -L * 0.5 + zOff;
    const zRear = opts.cgToRear !== undefined ? opts.cgToRear : L * 0.5 + zOff;
    const RF = opts.wheelRadiusF || SPEC.wheelRadiusF;
    const RR = opts.wheelRadiusR || SPEC.wheelRadiusR;
    const trackF = opts.trackF || SPEC.trackF;
    const trackR = opts.trackR || SPEC.trackR;

    const PAINTS = Object.assign({
      'Pearl White': 0xf4f3ee,
      'Concept White': 0xf4f5f2,
      'Rosso Corsa': 0xc81018,
      'TorRed': 0xb3121a,
      'Giallo Fly': 0xf2c81b,
      'Argento Nurburgring': 0xbcc2c8,
      'Pitch Black': 0x0c0d10,
      'Blu Tour de France': 0x1b3c7a,
      'Verde Pino': 0x1e4230,
      'Go Mango': 0xf2570f,
    }, (root.HCCarModel && root.HCCarModel.PAINTS) || {});

    const paintHex = opts.paint && PAINTS[opts.paint] !== undefined
      ? PAINTS[opts.paint]
      : (typeof opts.paintHex === 'number' ? opts.paintHex : DEF_PAINT);

    const rootG = new THREE.Group();
    rootG.name = 'modulo';
    const model = new THREE.Group();
    model.position.set(0, -cgH, zOff);
    rootG.add(model);
    const chassis = new THREE.Group();
    chassis.position.z = Z_SHIFT;
    model.add(chassis);

    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const toRoot = (v) => v.clone().add(V3(0, -cgH, zOff + Z_SHIFT));

    // ---------------------------------------------------------------- helpers
    function canvasTex(w, h, draw) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      draw(g, w, h);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    }

    const add = (parent, geo, mat, x, y, z, rx, ry, rz, cast) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      m.castShadow = cast !== false;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    function rbox(w, h, d, r) {
      r = Math.max(0.002, Math.min(r || 0.01, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
      const s = new THREE.Shape();
      const x0 = -w / 2 + r, y0 = -h / 2 + r, x1 = w / 2 - r, y1 = h / 2 - r;
      s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: Math.max(1e-3, d - 2 * r),
        bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 4
      });
      g.translate(0, 0, -(d - 2 * r) / 2);
      return g;
    }

    const tubeAB = (parent, a, b, r, mat, seg, cast) => {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      if (len < 1e-5) return null;
      const m = add(parent, new THREE.CylinderGeometry(r, r, len, seg || 10), mat,
        (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, 0, 0, 0, cast);
      m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
      return m;
    };

    const cylX = (r0, r1, len, seg, open) => {
      const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24, 1, !!open);
      g.rotateZ(Math.PI / 2);
      return g;
    };
    const cylZ = (r0, r1, len, seg, open) => {
      const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24, 1, !!open);
      g.rotateX(Math.PI / 2);
      return g;
    };

    // Crease-aware smooth vertex normals (eliminates flat faceted banding while keeping sharp body creases!)
    function smoothNormals(geo, creaseRad) {
      const pos = geo.attributes.position;
      const count = pos.count;
      const cosLim = Math.cos(creaseRad === undefined ? 0.65 : creaseRad);
      const faceN = new Float32Array(count * 3);
      const buckets = new Map();

      for (let i = 0; i < count; i += 3) {
        const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
        const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1);
        const cx = pos.getX(i + 2), cy = pos.getY(i + 2), cz = pos.getZ(i + 2);
        const ux = bx - ax, uy = by - ay, uz = bz - az;
        const vx = cx - ax, vy = cy - ay, vz = cz - az;
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz);
        if (len > 1e-9) { nx /= len; ny /= len; nz /= len; } else { nx = 0; ny = 1; nz = 0; }
        for (let k = 0; k < 3; k++) {
          const idx = i + k;
          faceN[idx * 3] = nx; faceN[idx * 3 + 1] = ny; faceN[idx * 3 + 2] = nz;
          const key = `${Math.round(pos.getX(idx) * 2000)},${Math.round(pos.getY(idx) * 2000)},${Math.round(pos.getZ(idx) * 2000)}`;
          let b = buckets.get(key);
          if (!b) { b = []; buckets.set(key, b); }
          b.push(idx);
        }
      }

      const outN = new Float32Array(count * 3);
      for (const b of buckets.values()) {
        for (let a = 0; a < b.length; a++) {
          const i = b[a];
          const nx0 = faceN[i * 3], ny0 = faceN[i * 3 + 1], nz0 = faceN[i * 3 + 2];
          let sx = 0, sy = 0, sz = 0;
          for (let c = 0; c < b.length; c++) {
            const j = b[c];
            const nx1 = faceN[j * 3], ny1 = faceN[j * 3 + 1], nz1 = faceN[j * 3 + 2];
            if (nx0 * nx1 + ny0 * ny1 + nz0 * nz1 >= cosLim) {
              sx += nx1; sy += ny1; sz += nz1;
            }
          }
          const l = Math.hypot(sx, sy, sz);
          if (l > 1e-6) {
            outN[i * 3] = sx / l; outN[i * 3 + 1] = sy / l; outN[i * 3 + 2] = sz / l;
          } else {
            outN[i * 3] = nx0; outN[i * 3 + 1] = ny0; outN[i * 3 + 2] = nz0;
          }
        }
      }
      geo.setAttribute('normal', new THREE.BufferAttribute(outN, 3));
      return geo;
    }

    function computeSafeNormals(geo) {
      geo.computeVertexNormals();
      const n = geo.attributes.normal;
      if (n) {
        for (let i = 0; i < n.count; i++) {
          const x = n.getX(i), y = n.getY(i), z = n.getZ(i);
          if (!(Math.hypot(x, y, z) > 1e-6)) n.setXYZ(i, 0, 1, 0);
        }
        n.needsUpdate = true;
      }
      return geo;
    }

    // Solid closed end-cap helper (seals front ZN and rear ZT across full width so shells are NEVER hollow!)
    function addEndCap(z, topFn, botFn, xMax, mat, facePlusZ) {
      const N = 36;
      const pos = [];
      const pushTri = (a, b, c) => {
        const arr = facePlusZ ? [a, b, c] : [a, c, b];
        for (const p of arr) pos.push(p[0], p[1], p[2]);
      };
      for (let i = 0; i < N; i++) {
        const x0 = lerp(-xMax, xMax, i / N);
        const x1 = lerp(-xMax, xMax, (i + 1) / N);
        const yt0 = topFn(Math.abs(x0)), yb0 = botFn(Math.abs(x0));
        const yt1 = topFn(Math.abs(x1)), yb1 = botFn(Math.abs(x1));
        const a = [x0, yb0, z], b = [x1, yb1, z], c = [x1, yt1, z], d = [x0, yt0, z];
        pushTri(a, b, c);
        pushTri(a, c, d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      computeSafeNormals(g);
      return add(body, g, mat, 0, 0, 0);
    }

    // Triangle-splitting helper along signed-distance functions f(u, v) = 0
    // Enables razor-sharp curved windshield edges, massive swept side windows, and real rounded wheel cutouts!
    function splitTris2D(tris, sdfFn) {
      const out = [];
      for (const t of tris) {
        const d = t.map((p) => { const q = sdfFn(p[0], p[1]); return Math.abs(q) < 1e-5 ? 0 : q; });
        if (!(d.some((q) => q > 0) && d.some((q) => q < 0))) {
          out.push(t);
          continue;
        }
        const posSide = [], negSide = [];
        for (let k = 0; k < 3; k++) {
          const a = t[k], b = t[(k + 1) % 3], da = d[k], db = d[(k + 1) % 3];
          if (da >= 0) posSide.push(a);
          if (da <= 0) negSide.push(a);
          if (da * db < 0) {
            // Bisect for exact curved boundary!
            let lo = 0, hi = 1, u = da / (da - db);
            for (let it = 0; it < 10; it++) {
              const q = sdfFn(lerp(a[0], b[0], u), lerp(a[1], b[1], u));
              if (q * da > 0) lo = u; else hi = u;
              u = (lo + hi) * 0.5;
            }
            const m = [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
            posSide.push(m);
            negSide.push(m);
          }
        }
        for (const poly of [posSide, negSide]) {
          for (let k = 1; k + 1 < poly.length; k++) {
            out.push([poly[0], poly[k], poly[k + 1]]);
          }
        }
      }
      return out;
    }

    // Build a multi-material parametric half-surface with EXACT ANALYTICAL SURFACE NORMALS
    // (eliminates 100% of diagonal split-triangle shading wrinkles on glossy clearcoat bodywork!)
    function buildSculptedSurface(uGrid, vGrid, evalPt, splitFns, classify, mats, flipOutward, creaseV) {
      const bucketsPos = [];
      const bucketsNor = [];
      const uMin = uGrid[0], uMax = uGrid[uGrid.length - 1];
      const vMin = vGrid[0], vMax = vGrid[vGrid.length - 1];

      // Exact analytical outward normal on the +X half, respecting an optional sharp crease at v = creaseV
      function evalAnalyticNormal(u, v, vc) {
        const eu = 1e-4, ev = 1e-4;
        const ua = Math.max(uMin, u - eu), ub = Math.min(uMax, u + eu);
        let va, vb;
        if (creaseV !== undefined) {
          if (vc < creaseV) { va = Math.max(vMin, v - ev); vb = Math.min(creaseV - 1e-6, v + ev); }
          else { va = Math.max(creaseV + 1e-6, v - ev); vb = Math.min(vMax, v + ev); }
        } else {
          va = Math.max(vMin, v - ev); vb = Math.min(vMax, v + ev);
        }
        if (vb - va < 1e-7) { va = Math.max(vMin, v - ev); vb = Math.min(vMax, v + ev); }
        const pu0 = evalPt(ua, v), pu1 = evalPt(ub, v);
        const pv0 = evalPt(u, va), pv1 = evalPt(u, vb);
        const du = ub - ua || 1e-4, dv = vb - va || 1e-4;
        const ux = (pu1[0] - pu0[0]) / du, uy = (pu1[1] - pu0[1]) / du, uz = (pu1[2] - pu0[2]) / du;
        const vx = (pv1[0] - pv0[0]) / dv, vy = (pv1[1] - pv0[1]) / dv, vz = (pv1[2] - pv0[2]) / dv;
        // Outward normal on +X half: dP/dv × dP/du
        let nx = vy * uz - vz * uy;
        let ny = vz * ux - vx * uz;
        let nz = vx * uy - vy * ux;
        const len = Math.hypot(nx, ny, nz);
        if (len > 1e-9) return [nx / len, ny / len, nz / len];
        return [0, 1, 0];
      }

      const pushTri3D = (m, p0, p1, p2, n0, n1, n2) => {
        const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
        const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
        const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
        if (cx * cx + cy * cy + cz * cz < 1e-12) return;
        const BP = bucketsPos[m] || (bucketsPos[m] = []);
        const BN = bucketsNor[m] || (bucketsNor[m] = []);
        // Ensure geometric triangle winding agrees with analytical outward normal (zero DoubleSide flip!)
        const dot = cx * n0[0] + cy * n0[1] + cz * n0[2];
        if (dot >= 0) {
          BP.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
          BN.push(n0[0], n0[1], n0[2], n1[0], n1[1], n1[2], n2[0], n2[1], n2[2]);
        } else {
          BP.push(p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p1[0], p1[1], p1[2]);
          BN.push(n0[0], n0[1], n0[2], n2[0], n2[1], n2[2], n1[0], n1[1], n1[2]);
        }
      };

      for (let i = 0; i < uGrid.length - 1; i++) {
        const u0 = uGrid[i], u1 = uGrid[i + 1];
        for (let j = 0; j < vGrid.length - 1; j++) {
          const v0 = vGrid[j], v1 = vGrid[j + 1];
          let tris = [
            [[u0, v0], [u0, v1], [u1, v0]],
            [[u0, v1], [u1, v1], [u1, v0]]
          ];
          if (splitFns && splitFns.length) {
            for (const fn of splitFns) tris = splitTris2D(tris, fn);
          }
          for (const t of tris) {
            const uc = (t[0][0] + t[1][0] + t[2][0]) / 3;
            const vc = (t[0][1] + t[1][1] + t[2][1]) / 3;
            const m = classify(uc, vc);
            if (m < 0) continue;
            const p0 = evalPt(t[0][0], t[0][1]);
            const p1 = evalPt(t[1][0], t[1][1]);
            const p2 = evalPt(t[2][0], t[2][1]);
            const n0 = evalAnalyticNormal(t[0][0], t[0][1], vc);
            const n1 = evalAnalyticNormal(t[1][0], t[1][1], vc);
            const n2 = evalAnalyticNormal(t[2][0], t[2][1], vc);
            // Right side (+X)
            pushTri3D(m, p0, p1, p2, n0, n1, n2);
            // Left side (-X, mirrored X and mirrored normal X)
            pushTri3D(
              m,
              [-p0[0], p0[1], p0[2]], [-p2[0], p2[1], p2[2]], [-p1[0], p1[1], p1[2]],
              [-n0[0], n0[1], n0[2]], [-n2[0], n2[1], n2[2]], [-n1[0], n1[1], n1[2]]
            );
          }
        }
      }

      const g = new THREE.BufferGeometry();
      const pos = [], nor = [];
      let start = 0;
      bucketsPos.forEach((bp, m) => {
        if (!bp || !bp.length) return;
        const bn = bucketsNor[m];
        for (let k = 0; k < bp.length; k++) { pos.push(bp[k]); nor.push(bn[k]); }
        g.addGroup(start, bp.length / 3, m);
        start += bp.length / 3;
      });
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      return add(body, g, mats, 0, 0, 0);
    }

    // Standard multi-material loft for lower hull & perimeter groove
    function buildLoft(secs, slotFn, capFrontMat, capRearMat, mats) {
      const pos = [];
      const buckets = [];
      const nP = secs[0].P.length;
      const vid = (r, i, side) => r * nP * 2 + (side > 0 ? i : nP + i);
      for (const s of secs) {
        for (const [x, y] of s.P) pos.push(x, y, s.z);
        for (const [x, y] of s.P) pos.push(-x, y, s.z);
      }
      for (let r = 0; r < secs.length - 1; r++) {
        const zm = (secs[r].z + secs[r + 1].z) / 2;
        for (let i = 0; i < nP - 1; i++) {
          const m = slotFn ? slotFn(i, zm, r) : 0;
          if (m < 0) continue;
          const B = buckets[m] || (buckets[m] = []);
          for (const sd of [1, -1]) {
            const a = vid(r, i, sd), b = vid(r, i + 1, sd);
            const c = vid(r + 1, i, sd), d = vid(r + 1, i + 1, sd);
            if (sd > 0) B.push(a, b, c, b, d, c);
            else B.push(a, c, b, b, c, d);
          }
        }
      }
      for (const [r, f, cm] of [[0, -1, capFrontMat], [secs.length - 1, 1, capRearMat]]) {
        if (cm === null || cm < 0) continue;
        const s = secs[r];
        const ci = pos.length / 3;
        pos.push(0, (s.P[0][1] + s.P[nP - 1][1]) * 0.5, s.z);
        const B = buckets[cm] || (buckets[cm] = []);
        for (const sd of [1, -1]) {
          for (let i = 0; i < nP - 1; i++) {
            const a = vid(r, i, sd), b = vid(r, i + 1, sd);
            if (f * sd > 0) B.push(ci, a, b);
            else B.push(ci, b, a);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      const idx = [];
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      let start = 0;
      buckets.forEach((b, m) => {
        if (!b || !b.length) return;
        for (let k = 0; k < b.length; k++) idx.push(b[k]);
        g.addGroup(start, b.length, m);
        start += b.length;
      });
      g.setIndex(idx);
      computeSafeNormals(g);
      return add(body, g, mats, 0, 0, 0);
    }

    // ---------------------------------------------------------------- materials
    const M = {};
    M.paint = new THREE.MeshPhysicalMaterial({
      color: paintHex,
      metalness: 0.06,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.08,
      side: THREE.DoubleSide,
    });
    // Bold glossy Pininfarina crimson red perimeter stripe (directly visible in all 3 photos!)
    M.stripe = new THREE.MeshPhysicalMaterial({
      color: 0xa40d15,
      metalness: 0.10,
      roughness: 0.20,
      clearcoat: 0.95,
      clearcoatRoughness: 0.06,
    });
    M.black = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.56, metalness: 0.14 });
    M.undercut = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.72, metalness: 0.12, side: THREE.DoubleSide });
    M.dark = new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.88, metalness: 0.08, side: THREE.DoubleSide });
    M.trimIn = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide });
    M.seam = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    M.rubber = new THREE.MeshStandardMaterial({ color: 0x161719, roughness: 0.90, metalness: 0.03 });
    M.chrome = new THREE.MeshStandardMaterial({ color: 0xe8eaee, roughness: 0.07, metalness: 0.98 });
    M.alu = new THREE.MeshStandardMaterial({ color: 0xc2c8ce, roughness: 0.24, metalness: 0.88 });
    M.steel = new THREE.MeshStandardMaterial({ color: 0x565a62, roughness: 0.45, metalness: 0.72 });
    M.crinkleRed = new THREE.MeshStandardMaterial({ color: 0xa61418, roughness: 0.65, metalness: 0.18 });
    M.seatDark = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.78 });
    M.seatRed = new THREE.MeshStandardMaterial({ color: 0x9c161c, roughness: 0.72 });
    M.caliper = new THREE.MeshStandardMaterial({ color: 0xc8161a, roughness: 0.35, metalness: 0.3 });
    M.knobTire = new THREE.MeshStandardMaterial({ color: 0x191b1e, roughness: 0.94, metalness: 0.04 });

    M.glass = new THREE.MeshPhysicalMaterial({
      color: 0x18222a,
      roughness: 0.03,
      metalness: 0.16,
      transparent: true,
      opacity: 0.50,
      side: THREE.DoubleSide,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.5,
    });
    M.tint = new THREE.MeshPhysicalMaterial({
      color: 0x090d11,
      roughness: 0.02,
      metalness: 0.28,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
      clearcoat: 1.0,
      envMapIntensity: 1.5,
    });
    M.lampGlass = new THREE.MeshPhysicalMaterial({
      color: 0x9aa6b2,
      roughness: 0.04,
      metalness: 0.24,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      clearcoat: 1.0,
      envMapIntensity: 1.5,
    });
    M.cornerLens = new THREE.MeshPhysicalMaterial({
      color: 0xc2cbd2,
      roughness: 0.10,
      metalness: 0.22,
      transparent: true,
      opacity: 0.78,
      clearcoat: 0.9,
    });
    M.head = new THREE.MeshStandardMaterial({ color: 0x8e969e, emissive: 0xfff8ea, emissiveIntensity: 0.0, roughness: 0.16, metalness: 0.78, toneMapped: false });
    M.amber = new THREE.MeshStandardMaterial({ color: 0xb86820, emissive: 0xff941a, emissiveIntensity: 0.18, roughness: 0.24, toneMapped: false });
    M.tail = new THREE.MeshStandardMaterial({ color: 0x700c0c, emissive: 0xff1a12, emissiveIntensity: 0.55, roughness: 0.22, toneMapped: false });
    M.rev = new THREE.MeshStandardMaterial({ color: 0xe4e8ec, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.2, toneMapped: false });

    // Subtle treaded tire texture so the exposed top of the front tire in the fender cutout looks realistic!
    const treadTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#18191b'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#0c0d0e'; g.lineWidth = 6;
      for (let x = 28; x < w; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      g.strokeStyle = '#242629'; g.lineWidth = 3;
      for (let y = 0; y < h; y += 18) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 8); g.stroke(); }
    });
    treadTex.wrapS = treadTex.wrapT = THREE.RepeatWrapping;
    treadTex.repeat.set(1, 6);
    M.tireTread = new THREE.MeshStandardMaterial({ map: treadTex, roughness: 0.88, metalness: 0.04 });

    // Fine front nose intake grille texture
    M.grilleMesh = new THREE.MeshStandardMaterial({
      map: canvasTex(128, 64, (g, w, h) => {
        g.fillStyle = '#08090b'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#2a2d32'; g.lineWidth = 2;
        for (let y = 6; y < h; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      }),
      roughness: 0.65, metalness: 0.35, side: THREE.DoubleSide
    });

    // Yellow Ferrari Prancing Horse shield texture for front hood
    const badgeTex = canvasTex(128, 160, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.save();
      g.beginPath();
      g.moveTo(14, 10); g.lineTo(w - 14, 10);
      g.quadraticCurveTo(w - 10, h * 0.58, w / 2, h - 10);
      g.quadraticCurveTo(10, h * 0.58, 14, 10);
      g.closePath();
      g.fillStyle = '#f5cc14'; g.fill();
      g.lineWidth = 5; g.strokeStyle = '#181818'; g.stroke();
      g.clip();
      g.fillStyle = '#128a3a'; g.fillRect(0, 10, w, 9);
      g.fillStyle = '#f6f6f4'; g.fillRect(0, 19, w, 8);
      g.fillStyle = '#cc181e'; g.fillRect(0, 27, w, 9);
      g.fillStyle = '#111214';
      g.beginPath();
      g.moveTo(54, 128); g.lineTo(48, 106); g.lineTo(36, 98); g.lineTo(44, 86);
      g.lineTo(54, 72); g.lineTo(44, 62); g.lineTo(56, 52); g.lineTo(66, 44);
      g.lineTo(74, 48); g.lineTo(72, 60); g.lineTo(84, 66); g.lineTo(80, 78);
      g.lineTo(72, 92); g.lineTo(80, 118); g.lineTo(70, 126); g.lineTo(62, 108);
      g.closePath(); g.fill();
      g.font = 'bold 20px serif'; g.textAlign = 'center';
      g.fillText('S', 34, 122); g.fillText('F', 94, 122);
      g.restore();
    });
    const M_badge = new THREE.MeshStandardMaterial({
      map: badgeTex, transparent: true, roughness: 0.22, metalness: 0.15,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6
    });

    // Rear MODULO emblem
    const moduloTex = canvasTex(512, 96, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#e8ecf0';
      g.font = 'italic bold 54px "Segoe UI", Arial, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('M O D U L O', w / 2, h / 2 + 2);
    });
    const M_moduloBadge = new THREE.MeshStandardMaterial({
      map: moduloTex, transparent: true, roughness: 0.2, metalness: 0.85,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4
    });

    // Lower right windshield inspection sticker (visible in Photo 2!)
    const stickerTex = canvasTex(64, 80, (g, w, h) => {
      g.fillStyle = '#eae6dc'; g.fillRect(2, 2, w - 4, h - 4);
      g.strokeStyle = '#334'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#1b5a2e'; g.fillRect(8, 10, w - 16, 16);
      g.fillStyle = '#222'; g.font = 'bold 16px monospace'; g.textAlign = 'center';
      g.fillText('70', w / 2, 48); g.fillText('TO', w / 2, 66);
    });
    const M_sticker = new THREE.MeshBasicMaterial({ map: stickerTex, side: THREE.DoubleSide });

    const body = new THREE.Group();
    chassis.add(body);
    const P = { tips: [], spots: [] };

    // ================================================================
    // 1. EXACT MODULO PROFILE CURVES (MATCHING ALL 3 REFERENCE PHOTOS)
    // ================================================================
    const ZN = -2.28, ZT = 2.20;

    // Perimeter beltline half-width W(z) (smoothly tapering front nose corners, 2.05 m waist)
    const W = ctbl([
      [ZN, 0.895], [-2.22, 0.928], [-2.05, 0.970], [-1.70, 1.008],
      [-1.15, 1.024], [0.00, 1.024], [0.85, 1.026], [1.35, 1.030],
      [1.85, 1.016], [ZT, 0.985]
    ]);

    // Perimeter beltline centerline height (nose slot -> crimson side stripe -> rear tail bar)
    const yG = ctbl([
      [ZN, 0.312], [-1.85, 0.326], [-1.15, 0.348], [0.00, 0.386],
      [0.95, 0.422], [1.65, 0.448], [ZT, 0.464]
    ]);

    // ONE continuous upper centerline height:
    // Flat-sloped wedge hood (-2.28..-1.20) -> seamless curved windshield & arch roof (-1.20..+0.68) -> flat sunken rear engine deck (+0.74..+2.20)
    const yCenter = ctbl([
      [ZN, 0.348], [-2.20, 0.368], [-1.95, 0.432], [-1.62, 0.514],
      [-1.24, 0.610], [-1.00, 0.700], [-0.72, 0.815], [-0.42, 0.902],
      [-0.14, 0.935], [0.16, 0.924], [0.42, 0.865], [0.60, 0.748],
      [0.72, 0.625], [0.82, 0.602], [1.45, 0.598], [2.05, 0.590], [ZT, 0.585]
    ]);

    // Ridge/shoulder half-width xRidge(z):
    // Along front hood (-2.28..-1.18): crisp crease at x = 0.60..0.63 separating flat hood from sloped fender cheeks!
    // Along cabin (-1.18..+0.65): sleek curved roof arch rail tapering smoothly to 0.55 m!
    // Behind cabin (+0.65..+2.20): outer edge of sunken 24-hole engine deck (x = 0.505 m)!
    const xRidge = ctbl([
      [ZN, 0.575], [-1.90, 0.605], [-1.24, 0.632], [-0.85, 0.618],
      [-0.40, 0.582], [-0.10, 0.562], [0.25, 0.548], [0.55, 0.540],
      [0.75, 0.512], [1.50, 0.505], [ZT, 0.505]
    ]);

    // Outer rear wheel-arch haunch bulge (C1/C2 smooth full-arch dome clearing all 5 tire types + full +7cm bump!)
    function rearHaunchBoost(z, sCheek) {
      const zEnv = sm(0.58, 0.96, z) * (1 - 0.42 * sm(1.66, ZT, z));
      if (zEnv <= 1e-6) return 0;
      const u = Math.sin(clamp(sCheek, 0, 1) * Math.PI);
      const dome = 1 - Math.pow(1 - u * u, 4.0);
      return 0.255 * zEnv * dome;
    }

    // Unified Upper Shell evaluation (100% C1/C2 smooth across cheek and crown, zero fractional-power kinks!)
    function evalUpper(z, v) {
      const w = W(z);
      const yBelt = yG(z) + 0.028;
      const xR = xRidge(z);
      const yC = yCenter(z);
      const cabEnv = sm(-1.32, -0.92, z) * (1 - sm(0.44, 0.76, z));
      const crown = 0.006 + 0.052 * cabEnv;
      const yR = yC - crown;

      if (v <= 0.60) {
        const s = v / 0.60;
        const sinS = Math.sin(s * Math.PI);
        const bulgeOut = (0.022 + 0.032 * cabEnv) * sinS;
        const x = lerp(w, xR, s) + bulgeOut * (1 - 0.3 * sm(0.6, 1.0, z));
        // Smooth C2 front fender crown over front axle (zF = -1.06) clearing all 5 tire types at full ±32° steer & +7cm bump!
        const frontArch = 0.095 * Math.exp(-(((z + 1.06) / 0.44) ** 2)) * (1 - Math.pow(1 - sinS * sinS, 2.2));
        const yBase = lerp(yBelt, yR, s) + 0.018 * cabEnv * sinS + frontArch;
        const y = yBase + rearHaunchBoost(z, s);
        return [x, y, z];
      } else {
        const t = (v - 0.60) / 0.40;
        const x = xR * (1 - t);
        // Parabolic crown 1-(1-t)^2 has exact zero slope at centerline t=1 (zero roof/hood centerline ridge!)
        const y = yR + crown * (1 - (1 - t) * (1 - t));
        return [x, y, z];
      }
    }

    // ================================================================
    // 2. SCULPTED UNIFIED UPPER SHELL WITH EXACT CURVED GLASS & OPEN WHEEL CUTOUTS!
    // ================================================================
    // Signed-distance functions in (z, v) space (negative = inside region):

    // A) Flush Curved U-Shaped Windshield (Photo 2!)
    // Bottom edge curves forward at center (v=1 -> z=-1.24) and sweeps back toward A-pillars (v=0.6 -> z=-0.92)
    function sdfWindshieldFront(z, v) {
      const frac = clamp((1 - v) / 0.40, 0, 1); // 0 at center, 1 at A-pillar edge (v=0.6)
      const zBot = -1.235 + 0.32 * frac * frac;
      return zBot - z; // < 0 when z > zBot (behind bottom of windshield)
    }
    function sdfWindshieldTop(z, v) {
      const frac = clamp((1 - v) / 0.40, 0, 1);
      const zTop = -0.36 - 0.14 * frac * frac; // gently arched top edge of glass
      return z - zTop; // < 0 when z < zTop
    }

    // B) Massive Swept-Downward Curved Side Window (Photos 1 & 3!)
    // Spans from near the roof rail (v = 0.57) ALL THE WAY DOWN to just above the red beltline (v = 0.11)!
    // Front diagonal edge is the bold white A-pillar beam sloping down-and-back from (z = -0.82, v = 0.57) to (z = -0.22, v = 0.11)!
    // Rear edge sweeps cleanly down-and-forward from (z = +0.46, v = 0.56) to (z = +0.34, v = 0.11)!
    function sdfSideWindow(z, v) {
      // Normalized v within cheek [0.10 .. 0.57]
      const vn = (v - 0.10) / 0.47;
      // Front A-pillar diagonal line z_front(vn)
      const zFront = lerp(-0.18, -0.84, Math.pow(clamp(vn, 0, 1), 0.85)) - 0.08 * Math.sin(clamp(vn, 0, 1) * Math.PI);
      // Rear C-pillar sweeping line z_rear(vn)
      const zRear = lerp(0.32, 0.46, clamp(vn, 0, 1)) + 0.10 * Math.sin(clamp(vn, 0, 1) * Math.PI);
      // Smooth rounded box/lozenge SDF in (z, v)
      const dzF = zFront - z;
      const dzR = z - zRear;
      const dvB = 0.10 - v;
      const dvT = v - 0.565;
      // Smooth max for rounded corners (exact teardrop glass look in Photos 1 & 3!)
      const k = 0.04;
      const mx = (a, b) => {
        const h = Math.max(k - Math.abs(a - b), 0) / k;
        return Math.max(a, b) + h * h * k * 0.25;
      };
      return mx(mx(dzF, dzR), mx(dvB * 1.4, dvT * 1.4));
    }

    // C) REAL Open Rounded-Triangular Front Wheel Cutout in Sloped Fender Cheek (Photos 1 & 3!)
    // Aligned directly over front axle (zF = -1.06), ahead of the diagonal white A-pillar!
    function sdfFrontTireCutout(z, v) {
      const dvBot = 0.21 - v;
      const zLeft = -1.24 + 0.44 * (v - 0.21);
      const zRight = -0.88 - 0.14 * (v - 0.21);
      const dvTop = v - 0.47;
      const k = 0.048;
      const mx = (a, b) => {
        const h = Math.max(k - Math.abs(a - b), 0) / k;
        return Math.max(a, b) + h * h * k * 0.25;
      };
      return mx(mx(zLeft - z, z - zRight), mx(dvBot * 1.35, dvTop * 1.35));
    }

    // D) REAL Open Curved Rear Wheel-Arch Cutout on Rear Fender Haunch (Photos 1 & 3!)
    // Aligned directly over rear axle (zR = +1.28)
    function sdfRearTireCutout(z, v) {
      const dz = (z - 1.28) / 0.25;
      const dv = (v - 0.26) / 0.14;
      return Math.sqrt(dz * dz + dv * dv) - 1.0;
    }

    // Build high-resolution smooth U/V grids for Class-A automotive silhouettes
    const uGrid = [];
    for (let z = ZN; z <= ZT + 1e-4; z += 0.036) uGrid.push(clamp(+z.toFixed(4), ZN, ZT));
    for (const zb of [ZN, -2.24, -1.35, -1.24, -0.90, -0.36, 0.46, 0.58, 0.66, 0.85, 1.24, 1.60, 1.84, 2.14, ZT]) {
      if (!uGrid.some((q) => Math.abs(q - zb) < 0.01)) uGrid.push(zb);
    }
    uGrid.sort((a, b) => a - b);

    const vGrid = [];
    for (let k = 0; k <= 24; k++) vGrid.push(+(0.60 * k / 24).toFixed(4)); // cheek: 0.00..0.60
    for (let k = 1; k <= 14; k++) vGrid.push(+(0.60 + 0.40 * k / 14).toFixed(4)); // top: 0.60..1.00

    // Material slots: 0 = white paint, 1 = front windshield glass, 2 = dark curved side glass
    // Both front and rear wheel arches are smoothly covered in continuous painted bodywork!
    buildSculptedSurface(
      uGrid, vGrid, evalUpper,
      [sdfWindshieldFront, sdfWindshieldTop, sdfSideWindow],
      (z, v) => {
        // Open 24-hole V12 rear engine bay slot (replaced by real 24-hole perforated plate!)
        if (v > 0.60 && z > 0.60 && z < 1.84) return -1;
        // Flush curved windshield (Photo 2!)
        if (v >= 0.60 && sdfWindshieldFront(z, v) < 0 && sdfWindshieldTop(z, v) < 0) return 1;
        // Massive swept curved side window (Photos 1 & 3!)
        if (v < 0.60 && z > -0.95 && z < 0.62 && sdfSideWindow(z, v) < 0) return 2;
        return 0;
      },
      [M.paint, M.glass, M.tint],
      true,
      0.60
    );

    // Crisp black rubber trim edge embedded flush along the curved U-shaped windshield base
    {
      const wsBase = [];
      for (let k = -16; k <= 16; k++) {
        const u = k / 16;
        const v = 1.0 - 0.40 * Math.abs(u);
        const frac = Math.abs(u);
        const z = -1.235 + 0.32 * frac * frac;
        const p = evalUpper(z, v);
        wsBase.push(V3(Math.sign(u || 1) * (u === 0 ? 0 : p[0]), p[1] - 0.002, p[2]));
      }
      add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wsBase), 40, 0.005, 6, false), M.black, 0, 0, 0, 0, 0, 0, false);

      // Crisp hood shut seam lines along the exact ridge crease (v = 0.60) from nose (-2.26) to windshield corner (-0.94)
      for (const sx of [-1, 1]) {
        const seamPts = [];
        for (let k = 0; k <= 16; k++) {
          const z = lerp(-2.26, -0.94, k / 16);
          const p = evalUpper(z, 0.60);
          seamPts.push(V3(sx * p[0], p[1] + 0.003, p[2]));
        }
        add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPts), 28, 0.0035, 5, false), M.seam, 0, 0, 0, 0, 0, 0, false);
      }
    }

    // Interior dark headliner directly beneath the white roof arch (-0.36..+0.64)
    {
      const linU = [];
      for (let z = -0.36; z <= 0.64; z += 0.05) linU.push(+z.toFixed(3));
      const linV = [];
      for (let k = 0; k <= 8; k++) linV.push(+(0.62 + 0.38 * k / 8).toFixed(3));
      buildSculptedSurface(
        linU, linV,
        (z, v) => { const p = evalUpper(z, v); return [p[0] * 0.96, p[1] - 0.018, p[2]]; },
        [], () => 0, [M.trimIn], false
      );
    }

    // ================================================================
    // 3. BOLD GLOSSY CRIMSON PERIMETER BELTLINE STRIPE + RAZOR NOSE & TAIL LIPS
    // ================================================================
    const lowStations = [];
    for (let z = ZN; z <= ZT + 1e-4; z += 0.06) lowStations.push(clamp(+z.toFixed(4), ZN, ZT));
    for (const zb of [ZN, -2.24, -2.02, -1.75, -1.20, -0.82, -0.66, 0.66, 0.82, 1.20, 1.75, 2.08, ZT]) {
      if (!lowStations.some((q) => Math.abs(q - zb) < 0.012)) lowStations.push(zb);
    }
    lowStations.sort((a, b) => a - b);

    // Bold glossy crimson beltline band sitting proud & crisp directly under the white upper wedge overhang!
    // Outer 6.5 cm perimeter channel ONLY (never spans across x=0 through the cabin interior!)
    const stripeSecs = lowStations.map((z) => {
      const w = W(z);
      const y0 = yG(z) - 0.028, y1 = yG(z) + 0.028;
      // Front nose is recessed slightly inward to house the grille & corner glass; sides sit crisp & bold!
      const recess = 0.014 + 0.025 * sm(-2.05, ZN, z);
      const wx = w - recess;
      const wxIn = Math.max(0.05, wx - 0.065);
      return {
        z,
        P: [
          [wxIn, y0],
          [wx, y0],
          [wx + 0.004, lerp(y0, y1, 0.14)],
          [wx + 0.004, lerp(y0, y1, 0.86)],
          [wx, y1],
          [wxIn, y1],
          [wxIn, y0],
        ]
      };
    });
    buildLoft(stripeSecs, (i, zm) => {
      // Bold glossy crimson red stripe meeting the front clear corner lens seamlessly (-2.06..+2.14)!
      if (i === 2 && zm > -2.06 && zm < 2.14) return 1;
      return 0;
    }, 0, 0, [M.black, M.stripe]);

    // ================================================================
    // 4. SCULPTED LOWER HULL: WHITE FRONT & REAR WHEEL SPATS + MATTE-BLACK MID-BODY UNDERCUT!
    //    Uses exact SDF triangle-splitting for RAZOR-SMOOTH diagonal white-to-black spat edges!
    // ================================================================
    const yLowerBot = ctbl([
      [ZN, 0.256], [-2.22, 0.232], [-2.02, 0.192], [-1.72, 0.155],
      [-1.06, 0.146], [-0.66, 0.150], [0.00, 0.148], [0.68, 0.150],
      [1.28, 0.148], [1.75, 0.158], [2.04, 0.192], [ZT, 0.222]
    ]);

    function evalLower(z, v) {
      // v in [0, 0.25]: flat dark underbody floor from x=0 to wb
      // v in [0.25, 1.0]: curved outer lower shell from (wb, yb) up to (w-0.014, yg)
      const w = W(z);
      const yg = yG(z) - 0.028;
      const yb = yLowerBot(z);
      const midCut = sm(-0.84, -0.50, z) * (1 - sm(0.56, 0.90, z));
      const tuckBot = 0.085 + 0.175 * midCut + 0.045 * sm(-2.0, ZN, z) + 0.045 * sm(1.85, ZT, z);
      const wb = Math.max(0.28, w - tuckBot);
      if (v <= 0.25) {
        const t = v / 0.25;
        return [wb * t, yb + 0.004 * t * t, z];
      }
      const s = (v - 0.25) / 0.75; // 0 = sill edge, 1 = under red stripe
      const x = lerp(wb, w - 0.012, Math.pow(s, 0.88)) + 0.012 * Math.sin(s * Math.PI) * (1 - midCut);
      const y = lerp(yb + 0.004, yg, s);
      return [x, y, z];
    }

    // Smooth diagonal boundaries between white wheel spats and matte-black mid-body undercut!
    const sdfMidFront = (z, v) => z - (-0.82 + clamp((v - 0.25) / 0.75, 0, 1) * 0.24);
    const sdfMidRear  = (z, v) => (0.90 - clamp((v - 0.25) / 0.75, 0, 1) * 0.22) - z;
    const lowVGrid = [0, 0.12, 0.25, 0.35, 0.48, 0.62, 0.75, 0.88, 1.0];
    buildSculptedSurface(
      lowStations, lowVGrid, evalLower,
      [sdfMidFront, sdfMidRear],
      (z, v) => {
        if (v < 0.25) return 1; // dark underbody floor
        if (sdfMidFront(z, v) > 0 && sdfMidRear(z, v) > 0) return 2; // smooth matte-black mid-body undercut!
        return 0; // smooth glossy white front & rear wheel spats!
      },
      [M.paint, M.black, M.undercut],
      false,
      0.25
    );

    // ================================================================
    // 5. FRONT NOSE SLOT (DARK CENTRAL GRILLE + CLEAR CORNER MARKER LENSES)
    //    & FLUSH GLASS HOOD HEADLAMP COVERS WITH TWIN CHROME REFLECTORS!
    //    (EXACT MATCH TO PHOTOS 1, 2 & 3!)
    // ================================================================
    {
      const yBar = yG(ZN);
      // Central dark recessed radiator air intake grille (|x| <= 0.56)
      add(body, new THREE.BoxGeometry(1.12, 0.046, 0.018), M.grilleMesh, 0, yBar, ZN + 0.016, 0, 0, 0, false);
      // Outer clear/frosted glass corner marker & amber turn-signal lenses wrapping to the red side stripe!
      for (const sx of [-1, 1]) {
        // Vertical dark/chrome divider mullion between center intake and outer corner lamp
        add(body, new THREE.BoxGeometry(0.016, 0.052, 0.032), M.black, sx * 0.565, yBar, ZN + 0.008, 0, 0, 0, false);
        add(body, new THREE.BoxGeometry(0.012, 0.050, 0.028), M.alu, sx * 0.78, yBar, ZN + 0.014, 0, sx * -0.15, 0, false);
        // Internal corner lamp backing + amber bulb
        add(body, new THREE.BoxGeometry(0.32, 0.034, 0.014), M.alu, sx * 0.73, yBar, ZN + 0.024, 0, sx * -0.10, 0, false);
        add(body, new THREE.BoxGeometry(0.11, 0.026, 0.014), M.amber, sx * 0.84, yBar, ZN + 0.024, 0, sx * -0.20, 0, false);
        // Clear outer corner glass cover
        add(body, new THREE.BoxGeometry(0.35, 0.046, 0.008), M.cornerLens, sx * 0.74, yBar, ZN + 0.010, 0, sx * -0.11, 0, false);
      }
      // Dark recessed lower chin intake scoop under the nose overhang (visible in Photos 2 & 3!)
      add(body, rbox(1.36, 0.064, 0.14, 0.014), M.dark, 0, 0.198, -2.14, 0, 0, 0, false);
      add(body, new THREE.BoxGeometry(1.32, 0.012, 0.045), M.black, 0, 0.198, -2.20, 0, 0, 0, false);
    }

    // Twin Flush Clear-Glass Hood Headlamp Covers with Twin Rectangular Chrome Reflectors (Photos 1, 2 & 3!)
    {
      const z0 = -2.02, z1 = -1.78;
      const y0 = yCenter(z0), y1 = yCenter(z1);
      const hoodPitch = Math.atan2(y1 - y0, z1 - z0);
      const zc = (z0 + z1) * 0.5, yc = (y0 + y1) * 0.5;
      for (const sx of [-1, 1]) {
        const hg = new THREE.Group();
        hg.position.set(sx * 0.32, yc - 0.002, zc);
        hg.rotation.x = -hoodPitch;
        body.add(hg);
        // Thin flush dark perimeter border
        add(hg, new THREE.BoxGeometry(0.415, 0.006, 0.235), M.black, 0, 0.001, 0, 0, 0, 0, false);
        // Twin sunken rectangular metallic reflector housings (flush with white hood!)
        for (const rx of [-0.098, 0.098]) {
          add(hg, new THREE.BoxGeometry(0.184, 0.005, 0.175), M.steel, rx, 0.0025, -0.015, 0, 0, 0, false);
          add(hg, new THREE.BoxGeometry(0.156, 0.004, 0.140), M.head, rx, 0.0042, -0.015, 0, 0, 0, false);
          add(hg, new THREE.BoxGeometry(0.158, 0.002, 0.006), M.chrome, rx, 0.0060, -0.015, 0, 0, 0, false);
        }
        // Thin dark horizontal air-slit right along rear edge of each cover (visible in Photos 1 & 3!)
        add(hg, new THREE.BoxGeometry(0.395, 0.006, 0.020), M.dark, 0, 0.0035, 0.098, 0, 0, 0, false);
        // Flush clear glossy glass cover catching sky reflections
        add(hg, new THREE.PlaneGeometry(0.40, 0.185).rotateX(-Math.PI / 2), M.lampGlass, 0, 0.0072, -0.015, 0, 0, 0, false);
      }
      // Yellow Ferrari Prancing Horse shield badge centered between the two flush glass headlamps
      const bg = new THREE.PlaneGeometry(0.068, 0.088);
      bg.rotateX(-Math.PI / 2);
      add(body, bg, M_badge, 0, yc + 0.004, zc + 0.005, -hoodPitch, 0, 0, false);
    }

    // ================================================================
    // 6. WINDSHIELD WIPER, INSPECTION STICKER & TEARDROP SIDE MIRRORS (PHOTOS 2 & 3!)
    // ================================================================
    {
      const wz = -1.21, wy = yCenter(wz) + 0.016;
      add(body, new THREE.CylinderGeometry(0.013, 0.015, 0.018, 12), M.black, 0.04, wy - 0.002, wz, 0.3, 0, 0, false);
      // Wide low-profile twin-bar pantograph black wiper sitting flat at windshield base
      tubeAB(body, V3(0.04, wy + 0.005, wz), V3(-0.34, wy + 0.016, wz + 0.032), 0.0065, M.black, 6, false);
      tubeAB(body, V3(-0.36, wy + 0.010, wz + 0.024), V3(0.34, wy + 0.010, wz + 0.024), 0.0085, M.rubber, 6, false);
      tubeAB(body, V3(-0.32, wy + 0.024, wz + 0.048), V3(0.30, wy + 0.024, wz + 0.048), 0.006, M.black, 6, false);
      // Inspection sticker on lower right (+X passenger) windshield corner (Photo 2!)
      add(body, new THREE.PlaneGeometry(0.052, 0.068), M_sticker, 0.50, wy + 0.052, wz + 0.11, -0.92, 0.16, 0.08, false);
    }

    // Sleek Pininfarina aerodynamic side mirrors anchored firmly onto the A-pillar fender shoulders (with REAL LIVE mirror glass!)
    const mirrors = [];
    for (const sx of [-1, 1]) {
      const mp = evalUpper(-0.78, 0.44);
      const mg = new THREE.Group();
      mg.position.set(sx * mp[0], mp[1] - 0.005, -0.78);
      body.add(mg);
      // Tapered matte-black pedestal rising cleanly out of the painted fender shoulder
      add(mg, new THREE.CylinderGeometry(0.011, 0.020, 0.075, 14).scale(1, 1, 1.45), M.black, sx * 0.026, 0.024, 0, 0, 0, -sx * 0.72, false);
      // Sculpted bevelled aerodynamic mirror shell (rounded nose forward, flat bezel facing driver)
      const hW = 0.132, hH = 0.070, hr = 0.024;
      const hs = new THREE.Shape();
      hs.moveTo(-hW / 2 + hr, -hH / 2); hs.lineTo(hW / 2 - hr, -hH / 2); hs.quadraticCurveTo(hW / 2, -hH / 2, hW / 2, -hH / 2 + hr);
      hs.lineTo(hW / 2, hH / 2 - hr); hs.quadraticCurveTo(hW / 2, hH / 2, hW / 2 - hr, hH / 2); hs.lineTo(-hW / 2 + hr, hH / 2);
      hs.quadraticCurveTo(-hW / 2, hH / 2, -hW / 2, hH / 2 - hr); hs.lineTo(-hW / 2, -hH / 2 + hr); hs.quadraticCurveTo(-hW / 2, -hH / 2, -hW / 2 + hr, -hH / 2);
      const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.044, bevelEnabled: true, bevelThickness: 0.024, bevelSize: 0.008, bevelSegments: 4, curveSegments: 6 });
      hg.translate(0, 0, -0.044);
      const hx = sx * 0.078, hy = 0.056, hz = 0.016;
      const headG = new THREE.Group();
      headG.position.set(hx, hy, hz);
      headG.rotation.y = sx * -0.14;
      mg.add(headG);
      add(headG, hg, M.black, 0, 0, 0);
      add(headG, new THREE.PlaneGeometry(hW - 0.010, hH - 0.010), M.dark, 0, 0, 0.0245, 0, 0, 0, false);
      const smRT = new THREE.WebGLRenderTarget(256, 144);
      smRT.texture.repeat.x = -1; smRT.texture.offset.x = 1;
      const smMesh = add(headG, new THREE.PlaneGeometry(hW - 0.020, hH - 0.020), new THREE.MeshBasicMaterial({ map: smRT.texture }), 0, 0, 0.0255, 0, 0, 0, false);
      const smCam = new THREE.PerspectiveCamera(22, (hW - 0.020) / (hH - 0.020), 0.2, 650);
      smCam.position.set(sx * (mp[0] + 0.095), mp[1] + 0.055, -0.74);
      smCam.rotation.set(-0.02, Math.PI + sx * 0.18, 0);
      body.add(smCam);
      mirrors.push({ mesh: smMesh, cam: smCam, rt: smRT });
    }

    // ================================================================
    // 7. ICONIC 24-HOLE PERFORATED REAR ENGINE COVER + FERRARI 512 S V12
    // ================================================================
    {
      const deckW = 1.04, deckL = 1.32; // x: -0.52..+0.52, z: +0.56..+1.88 (tucks cleanly under rear haunches!)
      const shape = new THREE.Shape();
      shape.moveTo(-deckW / 2, -deckL / 2);
      shape.lineTo(deckW / 2, -deckL / 2);
      shape.lineTo(deckW / 2, deckL / 2);
      shape.lineTo(-deckW / 2, deckL / 2);
      shape.closePath();

      const holeR = 0.045;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 6; c++) {
          const hx = -0.375 + c * 0.150;
          const hy = -0.405 + r * 0.27;
          const hole = new THREE.Path();
          hole.absarc(hx, hy, holeR, 0, Math.PI * 2, true);
          shape.holes.push(hole);
        }
      }
      const perfGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.015,
        bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0025, bevelSegments: 2, curveSegments: 20
      });
      perfGeo.rotateX(Math.PI / 2);
      const deckSlope = Math.atan2(yCenter(1.84) - yCenter(0.60), 1.84 - 0.60);
      add(body, perfGeo, M.paint, 0, yCenter(1.22) + 0.006, 1.22, -deckSlope, 0, 0);

      // Recessed dark engine bay strictly below the white perforated deck (top at y=0.48, never pokes through!)
      add(body, new THREE.BoxGeometry(0.98, 0.02, 1.24), M.dark, 0, 0.26, 1.22, 0, 0, 0, false);
      for (const sx of [-1, 1]) add(body, new THREE.BoxGeometry(0.02, 0.22, 1.24), M.dark, sx * 0.495, 0.37, 1.22, 0, 0, 0, false);
      add(body, new THREE.BoxGeometry(0.98, 0.22, 0.02), M.dark, 0, 0.37, 0.605, 0, 0, 0, false);
      add(body, new THREE.BoxGeometry(0.98, 0.22, 0.02), M.dark, 0, 0.37, 1.835, 0, 0, 0, false);

      // Ferrari 512 S 5.0 L 60-degree V12 engine visible cleanly THROUGH the 24 circular holes (never pokes through deck!)
      const engG = new THREE.Group();
      engG.position.set(0, 0.29, 1.20);
      body.add(engG);
      add(engG, rbox(0.32, 0.16, 0.84, 0.02), M.alu, 0, 0.02, 0, 0, 0, 0, false);
      add(engG, rbox(0.24, 0.14, 0.28, 0.02), M.steel, 0, 0.01, 0.48, 0, 0, 0, false);
      for (const sx of [-1, 1]) {
        add(engG, rbox(0.14, 0.07, 0.72, 0.015), M.crinkleRed, sx * 0.24, 0.12, -0.02, 0, 0, sx * -0.45, false);
        add(engG, cylZ(0.014, 0.014, 0.68, 10), M.chrome, sx * 0.12, 0.16, -0.02, 0, 0, 0, false);
        for (let k = 0; k < 6; k++) {
          const tz = -0.28 + k * 0.112;
          add(engG, new THREE.CylinderGeometry(0.024, 0.016, 0.095, 14, 1, true), M.chrome, sx * 0.095, 0.155, tz, 0, 0, sx * 0.18, false);
          add(engG, new THREE.TorusGeometry(0.024, 0.0038, 6, 16), M.chrome, sx * 0.085, 0.200, tz, Math.PI / 2, sx * 0.18, 0, false);
        }
      }
    }

    // ================================================================
    // 7B. SOLID CLOSED FRONT & REAR END-CAPS + ROOF-TO-DECK REAR BULKHEAD
    //     (100% seals hollow rear fender haunches, lower spats, front nose & cabin tail!)
    // ================================================================
    {
      // Helper to sample evalUpper(z, v) height at any |x|
      const upperYAt = (z, xAbs) => {
        let lo = 0, hi = 1;
        for (let it = 0; it < 14; it++) {
          const mid = (lo + hi) * 0.5;
          if (evalUpper(z, mid)[0] > xAbs) lo = mid; else hi = mid;
        }
        return evalUpper(z, (lo + hi) * 0.5)[1];
      };
      // Helper to sample evalLower(z, v) bottom height at any |x|
      const lowerYAt = (z, xAbs) => {
        const w = W(z), yg = yG(z) - 0.028, yb = yLowerBot(z);
        const wb = Math.max(0.28, w - 0.13);
        if (xAbs <= wb) return yb;
        const t = clamp((xAbs - wb) / Math.max(0.01, w - 0.012 - wb), 0, 1);
        return lerp(yb, yg, t);
      };

      // 1) Solid rear upper transom sealing twin rear haunches & center deck (z = ZT = +2.20)
      addEndCap(ZT - 0.004, (xa) => upperYAt(ZT, xa), () => yG(ZT) + 0.024, W(ZT) - 0.004, M.black, true);
      // 2) Solid rear lower valance sealing left & right lower wheel spats completely (z = ZT = +2.20)
      addEndCap(ZT - 0.004, () => yG(ZT) - 0.024, (xa) => lowerYAt(ZT, xa), W(ZT) - 0.010, M.black, true);
      // 3) Solid front upper & lower nose backing sealing front shell edges behind grille (z = ZN = -2.28)
      addEndCap(ZN + 0.022, (xa) => upperYAt(ZN, xa), () => yG(ZN) + 0.024, W(ZN) - 0.015, M.black, false);
      addEndCap(ZN + 0.022, () => yG(ZN) - 0.024, (xa) => lowerYAt(ZN, xa), W(ZN) - 0.015, M.black, false);

      // 4) Solid sloped rear cabin bulkhead tucked cleanly INSIDE the roof tail (seals from behind, invisible from above!)
      add(body, new THREE.BoxGeometry(1.12, 0.20, 0.03), M.black, 0, 0.62, 0.61, -0.45, 0, 0, false);
    }

    // ================================================================
    // 8. REAR FASCIA (FULL-WIDTH TAIL LIGHT BAR, REVERSE LAMPS, MODULO BADGE, QUAD EXHAUST)
    // ================================================================
    {
      const yRear = yG(ZT);
      add(body, new THREE.BoxGeometry(1.94, 0.056, 0.036), M.dark, 0, yRear, ZT - 0.012, 0, 0, 0, false);
      add(body, new THREE.BoxGeometry(1.88, 0.036, 0.018), M.tail, 0, yRear, ZT + 0.004, 0, 0, 0, false);
      for (const sx of [-1, 1]) {
        add(body, new THREE.BoxGeometry(0.16, 0.024, 0.020), M.rev, sx * 0.52, yRear, ZT + 0.006, 0, 0, 0, false);
      }
      add(body, rbox(1.00, 0.088, 0.024, 0.008), M.grilleMesh, 0, 0.558, ZT - 0.006, 0, 0, 0, false);
      add(body, new THREE.PlaneGeometry(0.46, 0.085), M_moduloBadge, 0, 0.558, ZT + 0.008, 0, 0, 0, false);
      add(body, rbox(1.52, 0.14, 0.14, 0.012), M.black, 0, 0.255, ZT - 0.065, 0, 0, 0, false);
      for (const dx of [-0.56, -0.18, 0.18, 0.56]) {
        add(body, new THREE.BoxGeometry(0.016, 0.12, 0.16), M.black, dx, 0.23, ZT - 0.07, 0, 0, 0, false);
      }
      for (const ex of [-0.40, -0.26, 0.26, 0.40]) {
        add(body, cylZ(0.034, 0.034, 0.14, 18, true), M.chrome, ex, 0.235, ZT - 0.02);
        add(body, cylZ(0.028, 0.028, 0.12, 16), M.dark, ex, 0.235, ZT - 0.035, 0, 0, 0, false);
        add(body, new THREE.TorusGeometry(0.033, 0.0045, 6, 18), M.chrome, ex, 0.235, ZT + 0.048, 0, 0, 0, false);
        P.tips.push(toRoot(V3(ex, 0.235, ZT + 0.055)));
      }
    }

    // ================================================================
    // 9. MUSEUM-AUTHENTIC 1970 PININFARINA CONCEPT INTERIOR & COCKPIT
    // ================================================================
    const M_suede = M.suedeIn = new THREE.MeshStandardMaterial({ color: 0x16171b, roughness: 0.92, metalness: 0.04 });
    const M_redSuede = M.redSeatIn = new THREE.MeshStandardMaterial({ color: 0xa6151c, roughness: 0.84, metalness: 0.05 });
    const M_jewelGreen = M.ledGreen = new THREE.MeshStandardMaterial({ color: 0x22cc55, emissive: 0x22ff66, emissiveIntensity: 0.9, toneMapped: false });
    const M_jewelAmber = M.ledAmber = new THREE.MeshStandardMaterial({ color: 0xee9911, emissive: 0xffaa22, emissiveIntensity: 0.9, toneMapped: false });
    const M_jewelRed = M.ledRed = new THREE.MeshStandardMaterial({ color: 0xdd2222, emissive: 0xff2222, emissiveIntensity: 1.0, toneMapped: false });

    // Pininfarina 512 S Modulo passenger dash plaque
    const plaqueTex = canvasTex(256, 64, (g, w, h) => {
      g.fillStyle = '#181a1e'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c8ced4'; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6);
      g.fillStyle = '#e6eaee'; g.font = 'italic bold 22px Georgia, serif'; g.textAlign = 'center';
      g.fillText('Pininfarina', w / 2, 26);
      g.fillStyle = '#c83030'; g.font = 'bold 14px Arial, sans-serif';
      g.fillText('512 S MODULO · 1970', w / 2, 49);
    });
    const M_plaque = M.plaqueIn = new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.3, metalness: 0.6 });

    // Authentic Ferrari 5-speed slotted aluminum H-gate plate
    const gateTex = canvasTex(128, 160, (g, w, h) => {
      g.fillStyle = '#c4cacf'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#8a9096'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8);
      // Slotted H-gate channels (R-1-2-3-4-5)
      g.fillStyle = '#111214';
      g.fillRect(24, 24, 12, 112); g.fillRect(58, 24, 12, 112); g.fillRect(92, 24, 12, 112);
      g.fillRect(24, 74, 80, 12);
      // Gear numbers
      g.fillStyle = '#222'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center';
      g.fillText('R', 30, 18); g.fillText('2', 64, 18); g.fillText('4', 98, 18);
      g.fillText('1', 30, 152); g.fillText('3', 64, 152); g.fillText('5', 98, 152);
    });
    const M_gate = M.gateIn = new THREE.MeshStandardMaterial({ map: gateTex, roughness: 0.25, metalness: 0.85 });

    // Auxiliary Veglia Borletti triple racing gauge strip (Oil Press, Water Temp, Fuel)
    const auxTex = canvasTex(384, 128, (g, w, h) => {
      g.fillStyle = '#101215'; g.fillRect(0, 0, w, h);
      const labels = ['OIL PSI', 'WATER °C', 'FUEL'];
      const vals = [0.68, 0.48, 0.82];
      for (let i = 0; i < 3; i++) {
        const cx = 64 + i * 128, cy = 64, r = 50;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = '#08090b'; g.fill();
        g.lineWidth = 4; g.strokeStyle = '#cfd4da'; g.stroke();
        g.strokeStyle = '#e8ecef'; g.lineWidth = 2;
        for (let k = 0; k <= 8; k++) {
          const a = Math.PI * 0.78 + (k / 8) * Math.PI * 1.44;
          g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 11), cy + Math.sin(a) * (r - 11));
          g.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4)); g.stroke();
        }
        const na = Math.PI * 0.78 + vals[i] * Math.PI * 1.44;
        g.strokeStyle = '#ff4418'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(na) * (r - 10), cy + Math.sin(na) * (r - 10)); g.stroke();
        g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fillStyle = '#ccc'; g.fill();
        g.fillStyle = '#9aa6b2'; g.font = 'bold 13px Arial'; g.textAlign = 'center';
        g.fillText(labels[i], cx, cy + 32);
      }
    });
    const M_aux = M.auxGauge = new THREE.MeshBasicMaterial({ map: auxTex, toneMapped: false });

    // 1) Sealed Sculpted Inner Cabin Tub (floor, firewall, rear bulkhead, sleek lower door-sill trim!)
    add(body, new THREE.BoxGeometry(1.56, 0.025, 1.58), M_suede, 0, 0.165, -0.28, 0, 0, 0, false);
    add(body, new THREE.BoxGeometry(1.42, 0.44, 0.03), M_suede, 0, 0.38, -1.07, 0, 0, 0, false);
    add(body, new THREE.BoxGeometry(1.44, 0.48, 0.03), M_suede, 0, 0.41, 0.50, 0, 0, 0, false);
    for (const sx of [-1, 1]) {
      // Sleek sculpted inner lower door-sill bolsters hugging the cabin flanks with flush red accent stripe
      add(body, rbox(0.12, 0.19, 1.34, 0.03), M_suede, sx * 0.77, 0.265, -0.14, 0, 0, 0, false);
      add(body, rbox(0.022, 0.016, 1.28, 0.005), M_redSuede, sx * 0.725, 0.362, -0.14, 0, 0, 0, false);
    }

    // Drilled aluminum Ferrari racing pedals (clutch, brake, throttle) + dead pedal
    for (const [px, pw, ph] of [[-0.49, 0.055, 0.11], [-0.39, 0.062, 0.10], [-0.30, 0.062, 0.10], [-0.21, 0.052, 0.13]]) {
      add(body, rbox(pw, ph, 0.012, 0.004), M.alu, px, 0.26, -1.02, -0.32, 0, 0, false);
      tubeAB(body, V3(px, 0.29, -1.02), V3(px, 0.44, -1.05), 0.007, M.steel, 6, false);
    }

    // Center interior rearview mirror suspended cleanly from top windshield header (with REAL LIVE rear view!)
    {
      tubeAB(body, V3(0, 0.905, -0.54), V3(0, 0.865, -0.56), 0.007, M.black, 8, false);
      add(body, new THREE.BoxGeometry(0.038, 0.012, 0.032), M.black, 0, 0.902, -0.54, -0.35, 0, 0, false);
      const rvm = new THREE.Group();
      rvm.position.set(0, 0.855, -0.56);
      rvm.rotation.set(0.08, -0.16, 0);
      body.add(rvm);
      const rw = 0.175, rh = 0.048, rr = 0.016, rsh = new THREE.Shape();
      rsh.moveTo(-rw / 2 + rr, -rh / 2); rsh.lineTo(rw / 2 - rr, -rh / 2); rsh.quadraticCurveTo(rw / 2, -rh / 2, rw / 2, -rh / 2 + rr);
      rsh.lineTo(rw / 2, rh / 2 - rr); rsh.quadraticCurveTo(rw / 2, rh / 2, rw / 2 - rr, rh / 2); rsh.lineTo(-rw / 2 + rr, rh / 2);
      rsh.quadraticCurveTo(-rw / 2, rh / 2, -rw / 2, rh / 2 - rr); rsh.lineTo(-rw / 2, -rh / 2 + rr); rsh.quadraticCurveTo(-rw / 2, -rh / 2, -rw / 2 + rr, -rh / 2);
      const rg = new THREE.ExtrudeGeometry(rsh, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.004, bevelSegments: 2, curveSegments: 6 });
      rg.translate(0, 0, -0.016);
      add(rvm, rg, M.black, 0, 0, 0, 0, 0, 0, false);
      const rvRT = new THREE.WebGLRenderTarget(384, 108);
      rvRT.texture.repeat.x = -1; rvRT.texture.offset.x = 1;
      const rvMesh = add(rvm, new THREE.PlaneGeometry(rw - 0.014, rh - 0.010), new THREE.MeshBasicMaterial({ map: rvRT.texture }), 0, 0, 0.007, 0, 0, 0, false);
      const rvCam = new THREE.PerspectiveCamera(14, (rw - 0.014) / (rh - 0.010), 0.3, 650);
      rvCam.position.set(0, 0.96, 0.55);
      rvCam.rotation.set(-0.04, Math.PI, 0);
      body.add(rvCam);
      mirrors.push({ mesh: rvMesh, cam: rvCam, rt: rvRT });
    }

    // 2) Sculpted Center Spine Console, Exposed Ferrari Gated 5-Speed Shifter, Handbrake & Auxiliary Gauges
    add(body, rbox(0.24, 0.17, 1.34, 0.035), M_suede, 0, 0.245, -0.26, 0, 0, 0, false);
    add(body, rbox(0.22, 0.022, 1.28, 0.008), M.black, 0, 0.33, -0.26, 0, 0, 0, false);
    // Slotted brushed-aluminum 5-speed H-gate plate + chrome shift rod + black ball knob
    add(body, rbox(0.125, 0.014, 0.155, 0.004), M.alu, 0, 0.342, -0.44, 0, 0, 0, false);
    add(body, new THREE.PlaneGeometry(0.11, 0.14).rotateX(-Math.PI / 2), M_gate, 0, 0.350, -0.44, 0, 0, 0, false);
    tubeAB(body, V3(0, 0.345, -0.44), V3(0, 0.475, -0.40), 0.0065, M.chrome, 8, false);
    add(body, new THREE.SphereGeometry(0.022, 16, 12), M.black, 0, 0.486, -0.396, 0, 0, 0, false);
    // Racing handbrake lever
    tubeAB(body, V3(0.06, 0.34, -0.18), V3(0.06, 0.395, -0.32), 0.009, M.alu, 8, false);
    add(body, cylZ(0.013, 0.013, 0.07, 12), M.black, 0.06, 0.395, -0.32, -0.35, 0, 0, false);
    // 3 chrome-bezeled auxiliary gauges angled toward driver on center bridge
    add(body, rbox(0.21, 0.078, 0.04, 0.01), M.black, 0.01, 0.43, -0.78, -0.35, -0.18, 0, false);
    add(body, new THREE.PlaneGeometry(0.19, 0.064), M_aux, 0.012, 0.432, -0.758, -0.35, -0.18, 0, false);

    // 3) Twin Avant-Garde 1970 Pininfarina Contoured Lounge Bucket Seats (ribbed Rosso red suede bolsters!)
    for (const sx of [-1, 1]) {
      const sg = new THREE.Group();
      sg.position.set(sx * 0.34, 0.185, 0.08);
      body.add(sg);
      // Sculpted dark charcoal outer shell & side bolsters
      add(sg, rbox(0.42, 0.072, 0.50, 0.03), M_suede, 0, 0.038, -0.14, 0.14, 0, 0, false);
      add(sg, rbox(0.42, 0.52, 0.072, 0.03), M_suede, 0, 0.235, 0.16, -0.64, 0, 0, false);
      for (const bx of [-0.185, 0.185]) {
        add(sg, rbox(0.055, 0.095, 0.46, 0.022), M_suede, bx, 0.075, -0.14, 0.14, 0, 0, false);
        add(sg, rbox(0.055, 0.46, 0.095, 0.022), M_suede, bx, 0.24, 0.14, -0.64, 0, 0, false);
      }
      // 6 sculpted horizontal ribbed Ferrari-red suede cushion ribs
      for (let k = 0; k < 6; k++) {
        add(sg, rbox(0.28, 0.030, 0.062, 0.014), M_redSuede, 0, 0.074 + k * 0.009, -0.33 + k * 0.072, 0.14, 0, 0, false);
      }
      // 7 sculpted horizontal ribbed Ferrari-red suede backrest ribs
      for (let k = 0; k < 7; k++) {
        const t = k / 6;
        add(sg, rbox(0.28, 0.058, 0.032, 0.014), M_redSuede, 0, 0.11 + t * 0.27, 0.025 + t * 0.215, -0.64, 0, 0, false);
      }
      // Contoured integrated red suede headrest
      add(sg, rbox(0.24, 0.135, 0.072, 0.03), M_redSuede, 0, 0.455, 0.305, -0.46, 0, 0, false);
    }

    // 4) Sculpted Matte-Black Wraparound Pininfarina Dashboard + Seamless Forward Cowl + Brushed Aluminum Trim & Plaque
    add(body, rbox(1.42, 0.145, 0.30, 0.042), M_suede, 0, 0.510, -0.92, 0, 0, 0, false);
    add(body, rbox(1.38, 0.028, 0.44, 0.014), M.black, 0, 0.578, -1.01, 0, 0, 0, false);
    // Brushed-aluminum horizontal accent trim + subtle red piping across passenger fascia
    add(body, rbox(0.56, 0.024, 0.018, 0.006), M.alu, 0.30, 0.530, -0.77, 0, 0, 0, false);
    add(body, rbox(0.56, 0.008, 0.014, 0.003), M_redSuede, 0.30, 0.513, -0.772, 0, 0, 0, false);
    add(body, new THREE.PlaneGeometry(0.18, 0.045), M_plaque, 0.34, 0.530, -0.758, 0, 0, 0, false);

    // 5) ICONIC TWIN SPHERICAL PININFARINA CONTROL PODS (Paolo Martin's bowling-ball spheres!)
    for (let pi = 0; pi < 2; pi++) {
      const dx = pi === 0 ? -0.555 : -0.125;
      const podG = new THREE.Group();
      podG.position.set(dx, 0.535, -0.768);
      podG.rotation.y = pi === 0 ? 0.16 : -0.16;
      body.add(podG);
      // Sculpted matte pedestal stalk
      tubeAB(podG, V3(0, -0.075, -0.03), V3(0, -0.01, 0), 0.022, M.black, 12, false);
      // Main rotating matte-black sphere (r = 0.070 m)
      add(podG, new THREE.SphereGeometry(0.070, 24, 16), M.black, 0, 0, 0, 0, 0, 0, false);
      // Machined aluminum equatorial trim ring + subtle red groove accent
      add(podG, new THREE.TorusGeometry(0.071, 0.0045, 8, 28), M.alu, 0, 0, 0, Math.PI / 2, 0, 0, false);
      add(podG, new THREE.TorusGeometry(0.0705, 0.0025, 6, 28), M_redSuede, 0, -0.007, 0, Math.PI / 2, 0, 0, false);
      // Orientable circular air-vent louver ring on upper-front hemisphere
      add(podG, new THREE.TorusGeometry(0.030, 0.0035, 6, 18), M.alu, 0, 0.028, 0.058, -0.35, 0, 0, false);
      for (let lv = -1; lv <= 1; lv++) {
        add(podG, new THREE.BoxGeometry(0.048, 0.004, 0.008), M.steel, 0, 0.028 + lv * 0.010, 0.062, -0.35, 0, 0, false);
      }
      // Chrome & red toggle switches + glowing indicator jewels on lower driver-facing hemisphere
      for (let swi = -1; swi <= 1; swi++) {
        add(podG, new THREE.CylinderGeometry(0.0035, 0.0045, 0.020, 8), swi === 0 ? M_redSuede : M.chrome, swi * 0.022, -0.022, 0.068, 1.3, 0, 0, false);
        add(podG, new THREE.SphereGeometry(0.0045, 8, 6), swi === -1 ? M_jewelGreen : swi === 0 ? M_jewelRed : M_jewelAmber, swi * 0.022, -0.004, 0.069, 0, 0, 0, false);
      }
    }

    // 6) Integrated Contoured Veglia Borletti Instrument Cowl & Live 512x256 `drawCluster` Display
    const clusterCanvas = document.createElement('canvas');
    clusterCanvas.width = 512; clusterCanvas.height = 256;
    const clusterTex = new THREE.CanvasTexture(clusterCanvas);
    clusterTex.colorSpace = THREE.SRGBColorSpace;
    const M_cluster = M.clusterScreen = new THREE.MeshBasicMaterial({ map: clusterTex, toneMapped: false });
    add(body, rbox(0.30, 0.118, 0.13, 0.032), M_suede, -0.34, 0.622, -0.895, -0.12, 0, 0, false);
    add(body, new THREE.PlaneGeometry(0.244, 0.102), M_cluster, -0.34, 0.622, -0.826, -0.12, 0, 0, false);

    // 7) Authentic 3-Spoke Deep-Dish Drilled Ferrari Racing Steering Wheel
    const colG = new THREE.Group();
    colG.position.set(-0.34, 0.495, -0.635);
    colG.rotation.x = -0.30;
    chassis.add(colG);
    const sw = new THREE.Group();
    colG.add(sw);
    add(sw, new THREE.TorusGeometry(0.132, 0.014, 12, 36), M_suede, 0, 0, 0, 0, 0, 0, false);
    // Red 12-o'clock suede center stripe
    add(sw, new THREE.TorusGeometry(0.132, 0.0146, 10, 10, 0.16), M_redSuede, 0, 0, 0, 0, 0, Math.PI / 2 - 0.08, false);
    for (let k = 0; k < 3; k++) {
      const ang = k * 2.094 + Math.PI;
      const spG = new THREE.Group();
      spG.rotation.z = ang;
      sw.add(spG);
      const sp = new THREE.BoxGeometry(0.022, 0.120, 0.007);
      sp.translate(0, 0.061, 0);
      add(spG, sp, M.alu, 0, 0, 0.007, 0, 0, 0, false);
      // Iconic Ferrari weight-reduction drilled spoke holes!
      for (const hy of [0.055, 0.082, 0.104]) {
        add(spG, cylZ(0.0065, 0.0065, 0.009, 10), M.dark, 0, hy, 0.007, 0, 0, 0, false);
      }
    }
    add(sw, new THREE.CylinderGeometry(0.034, 0.034, 0.026, 20), M.black, 0, 0, 0.012, Math.PI / 2, 0, 0, false);
    // 6 chrome steering-hub bolts
    for (let bk = 0; bk < 6; bk++) {
      const ba = (bk / 6) * Math.PI * 2;
      add(sw, cylZ(0.003, 0.003, 0.006, 6), M.chrome, Math.cos(ba) * 0.026, Math.sin(ba) * 0.026, 0.025, 0, 0, 0, false);
    }
    add(sw, new THREE.CircleGeometry(0.019, 18), M_badge, 0, 0, 0.026, 0, 0, 0, false);
    tubeAB(chassis, V3(-0.34, 0.484, -0.665), V3(-0.34, 0.428, -0.865), 0.018, M.black, 12, false);

    // No occupant figure aboard (shows off the sculpted Pininfarina interior cleanly from outside!)
    const eye = V3(-0.34, 0.775, -0.04);

    // ================================================================
    // 10. HEADLIGHT SPOTLIGHTS (PROJECTING FROM FLUSH HOOD HEADLAMPS!)
    // ================================================================
    for (const sx of [-1, 1]) {
      const sl = new THREE.SpotLight(0xf6f6ff, 0, 95, 0.45, 0.55, 1.5);
      sl.position.copy(toRoot(V3(sx * 0.32, yCenter(-1.88) + 0.04, -1.96)));
      sl.target.position.copy(toRoot(V3(sx * 0.45, 0, -34)));
      sl.visible = false;
      rootG.add(sl);
      rootG.add(sl.target);
      P.spots.push(sl);
    }

    // ================================================================
    // 11. FOUR WHEELS (15" FERRARI 512 S RACING WHEELS — TOPS VISIBLE THROUGH FENDER CUTOUTS!)
    // ================================================================
    const wheels = [];
    function buildWheel(front, left) {
      const R = front ? RF : RR;
      const wT = front ? SPEC.tireWidthF : SPEC.tireWidthR;
      const rimR = front ? 0.180 : 0.195;
      const sx = left ? -1 : 1;
      const xPos = sx * (front ? trackF : trackR) * 0.5;
      const zPos = front ? zF : zR;

      // Clean inboard wheel-well backing panel strictly inside the body (zero sky bleed-through, zero poke!)
      add(body, new THREE.BoxGeometry(0.02, 0.36, R * 1.9), M.dark, sx * ((front ? trackF : trackR) * 0.5 - wT * 0.62), 0.35, zPos, 0, 0, 0, false);

      const corner = new THREE.Group();
      corner.position.set(xPos, R - cgH, front ? zFront : zRear);
      rootG.add(corner);

      const flip = new THREE.Group();
      if (left) flip.rotation.y = Math.PI;
      corner.add(flip);

      const cal = add(flip, rbox(0.055, 0.11, 0.075, 0.012), M.caliper, -0.02, 0.03, -rimR * 0.62, 0, 0, 0, false);
      cal.userData.caliper = true;

      const spin = new THREE.Group();
      flip.add(spin);

      // Stock grooved 15" Ferrari racing tire carcass (strictly non-decreasing Y -> outward normals!)
      const hw = wT * 0.5;
      const prof = [
        [rimR, -hw * 0.88],
        [rimR + (R - rimR) * 0.48, -hw * 0.99],
        [R - 0.018, -hw],
        [R, -hw * 0.82],
        [R, hw * 0.82],
        [R - 0.018, hw],
        [rimR + (R - rimR) * 0.48, hw * 0.99],
        [rimR, hw * 0.88],
      ];
      const tireGeo = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 36);
      tireGeo.rotateZ(-Math.PI / 2);
      const stock = [add(spin, tireGeo, M.tireTread, 0, 0, 0)];

      // Off-road knobby tire package (w.pkg, hidden initially so HCDragWheels.measure() reads exact stock size!)
      const Rk = R + 0.004, hwk = wT * 0.47;
      const kProf = [
        [rimR, -hwk * 0.88],
        [rimR + (Rk - rimR) * 0.50, -hwk * 0.99],
        [Rk - 0.015, -hwk],
        [Rk, -hwk * 0.84],
        [Rk, hwk * 0.84],
        [Rk - 0.015, hwk],
        [rimR + (Rk - rimR) * 0.50, hwk * 0.99],
        [rimR, hwk * 0.88],
      ];
      const knobCarcassGeo = new THREE.LatheGeometry(kProf.map(([r, y]) => new THREE.Vector2(r, y)), 32);
      knobCarcassGeo.rotateZ(-Math.PI / 2);
      const knobCarcass = add(spin, knobCarcassGeo, M.knobTire, -0.008, 0, 0);
      knobCarcass.visible = false;

      const lugPos = [], lugNor = [];
      const lugBase = new THREE.BoxGeometry(hwk * 0.72, 0.014, 0.048).toNonIndexed();
      const lp = lugBase.attributes.position, ln = lugBase.attributes.normal;
      const m4 = new THREE.Matrix4(), m3 = new THREE.Matrix3(), vv = new THREE.Vector3(), vn = new THREE.Vector3();
      const N_LUGS = 18;
      for (let row = 0; row < 2; row++) {
        const lxOff = -0.008 + (row === 0 ? -hwk * 0.44 : hwk * 0.44);
        for (let k = 0; k < N_LUGS; k++) {
          const a = ((k + (row ? 0.5 : 0)) / N_LUGS) * Math.PI * 2;
          const rMid = Rk + 0.002;
          m4.makeRotationX(a);
          m4.setPosition(lxOff, Math.cos(a) * rMid, Math.sin(a) * rMid);
          m3.getNormalMatrix(m4);
          for (let i = 0; i < lp.count; i++) {
            vv.fromBufferAttribute(lp, i).applyMatrix4(m4);
            vn.fromBufferAttribute(ln, i).applyMatrix3(m3).normalize();
            lugPos.push(vv.x, vv.y, vv.z);
            lugNor.push(vn.x, vn.y, vn.z);
          }
        }
      }
      const lugGeo = new THREE.BufferGeometry();
      lugGeo.setAttribute('position', new THREE.Float32BufferAttribute(lugPos, 3));
      lugGeo.setAttribute('normal', new THREE.Float32BufferAttribute(lugNor, 3));
      const knobLugs = add(spin, lugGeo, M.knobTire, 0, 0, 0);
      knobLugs.visible = false;
      const pkg = [knobCarcass, knobLugs];

      // 15" 5-spoke Ferrari racing rim + knock-off spinner
      add(spin, cylX(rimR, rimR, wT * 0.84, 28, true), M.alu, 0, 0, 0);
      add(spin, new THREE.TorusGeometry(rimR * 0.96, 0.010, 8, 28), M.chrome, hw * 0.72, 0, 0, 0, Math.PI / 2, 0);
      add(spin, cylX(rimR * 0.78, rimR * 0.78, 0.018, 24), M.steel, -0.02, 0, 0, 0, 0, 0, false);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const sg = new THREE.BoxGeometry(0.016, rimR * 0.82, 0.036);
        sg.translate(0, rimR * 0.42, 0);
        add(spin, sg, M.alu, hw * 0.46, 0, 0, a, 0, 0, false);
      }
      add(spin, cylX(0.048, 0.032, 0.055, 16), M.chrome, hw * 0.56, 0, 0);
      add(spin, rbox(0.022, 0.095, 0.018, 0.005), M.chrome, hw * 0.70, 0, 0, 0, 0, 0, false);

      return { corner, flip, spin, stock, pkg, front, left, side: sx };
    }

    wheels.push(
      buildWheel(true, true),
      buildWheel(true, false),
      buildWheel(false, true),
      buildWheel(false, false)
    );

    // ================================================================
    // 12. GAME INTERFACE METHODS
    // ================================================================
    const cgx = clusterCanvas.getContext('2d', { willReadFrequently: true });
    function drawCluster(t) {
      t = t || {};
      const g = cgx, w = 512, h = 256;
      g.fillStyle = '#090b0e'; g.fillRect(0, 0, w, h);

      // Top shift-light bar
      const rpm = t.rpm || 0, red = t.redline || SPEC.redlineRpm, rFrac = clamp(rpm / red, 0, 1.1);
      for (let k = 0; k < 10; k++) {
        g.fillStyle = rFrac > 0.48 + k * 0.052 ? (k < 5 ? '#29ff5a' : k < 8 ? '#ffd21a' : '#ff2a1a') : '#1c2024';
        g.fillRect(76 + k * 36, 10, 28, 12);
      }

      // Authentic 1970 Ferrari Veglia Borletti dual round analog dials (Tach left, Speedo right)
      function drawDial(cx, cy, r, frac, maxVal, step, label, redStart) {
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
        g.fillStyle = '#0e1014'; g.fill();
        g.lineWidth = 5; g.strokeStyle = '#c8ced4'; g.stroke();
        const a0 = Math.PI * 0.76, aSpan = Math.PI * 1.48;
        for (let v = 0; v <= maxVal; v += step) {
          const f = v / maxVal, a = a0 + f * aSpan;
          const isRed = redStart && v >= redStart;
          g.strokeStyle = isRed ? '#ff2a1a' : '#e6ebf0';
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(cx + Math.cos(a) * (r - 16), cy + Math.sin(a) * (r - 16));
          g.lineTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
          g.stroke();
          g.fillStyle = isRed ? '#ff4030' : '#dce2e8';
          g.font = 'bold 15px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(String(v), cx + Math.cos(a) * (r - 28), cy + Math.sin(a) * (r - 28));
        }
        g.fillStyle = '#8d98a4'; g.font = 'bold 13px Arial'; g.textAlign = 'center';
        g.fillText(label, cx, cy + 36);
        g.fillStyle = '#c83030'; g.font = 'italic bold 11px Georgia, serif';
        g.fillText('VEGLIA', cx, cy + 52);
        // Orange Ferrari racing needle
        const na = a0 + clamp(frac, 0, 1.05) * aSpan;
        g.strokeStyle = '#ff4814'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(cx - Math.cos(na) * 14, cy - Math.sin(na) * 14);
        g.lineTo(cx + Math.cos(na) * (r - 12), cy + Math.sin(na) * (r - 12)); g.stroke();
        g.beginPath(); g.arc(cx, cy, 9, 0, Math.PI * 2); g.fillStyle = '#22262b'; g.fill();
        g.lineWidth = 2; g.strokeStyle = '#c8ced4'; g.stroke();
      }

      drawDial(108, 140, 88, rpm / 10000, 10, 1, 'RPM x1000', 9);
      drawDial(404, 140, 88, (t.speedMph || 0) / 220, 220, 20, 'MPH', 200);

      // Crisp center digital gear + speed readout
      g.fillStyle = '#14171c'; g.fillRect(212, 64, 88, 150);
      g.strokeStyle = '#383e46'; g.lineWidth = 2; g.strokeRect(212, 64, 88, 150);
      g.fillStyle = '#ffffff'; g.font = 'bold 68px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(t.gear || 'N').replace(/^[DM](?=\d)/, '') || 'N', 256, 114);
      g.fillStyle = '#ffd21a'; g.font = 'bold 34px Arial';
      g.fillText(String(Math.round(t.speedMph || 0)), 256, 174);
      g.fillStyle = '#9aa6b2'; g.font = 'bold 14px Arial';
      g.fillText('MPH', 256, 200);

      clusterTex.needsUpdate = true;
    }

    function updateStripeForPaint(hex) {
      const r = ((hex >> 16) & 255) / 255;
      const g = ((hex >> 8) & 255) / 255;
      const b = (hex & 255) / 255;
      const isRed = r > 0.55 && g < 0.30 && b < 0.30;
      M.stripe.color.setHex(isRed ? 0xd8dce0 : 0xa40d15);
    }
    updateStripeForPaint(paintHex);

    function setPaint(nameOrHex) {
      const c = typeof nameOrHex === 'number' ? nameOrHex : PAINTS[nameOrHex];
      if (c === undefined) return;
      M.paint.color.setHex(c);
      updateStripeForPaint(c);
    }

    function setLights(o) {
      o = o || {};
      M.tail.emissiveIntensity = o.brake ? 4.2 : (o.headlights ? 1.5 : 0.55);
      M.rev.emissiveIntensity = o.reverse ? 2.8 : 0;
      M.head.emissiveIntensity = o.headlights ? 4.0 : 0.12;
      M.amber.emissiveIntensity = o.headlights ? 1.4 : 0.18;
      for (const s of P.spots) {
        s.visible = !!o.headlights;
        s.intensity = o.headlights ? 120 : 0;
      }
    }

    function setInteriorVisible(v, cockpit) {
      M.glass.opacity = cockpit ? 0.10 : 0.50;
      M.tint.opacity = cockpit ? 0.12 : 0.82;
    }

    const isKnob = (t) => t === 'carKnob' || t === 'ccKnob' || t === 'truckMud' || t === 'semiMud' || t === 'offroad';
    function setTires(front, rear) {
      for (const w of wheels) {
        const k = isKnob(w.front ? front : rear);
        for (const m of w.stock) m.visible = !k;
        for (const m of w.pkg) m.visible = k;
      }
    }
    function setTransmission() {}
    function drawScreen() {}
    function setChute() {}

    rootG.traverse((o) => {
      if (o.isMesh && o.material && o.material.transparent) o.castShadow = false;
    });

    drawCluster({ rpm: 1200, speedMph: 0, gear: 'N', redline: SPEC.redlineRpm });

    // Automated tire-vs-closed-bodywork clearance verifier (tests 0 deg, ±20 deg, and full ±32 deg steering lock!)
    function checkTireClearance() {
      let pokeCount = 0;
      const invY = (z, xAbs) => {
        // Find upper surface height y(z, xAbs) and corresponding v on the sloped cheek
        let lo = 0, hi = 1;
        for (let it = 0; it < 14; it++) {
          const mid = (lo + hi) * 0.5;
          const p = evalUpper(z, mid);
          if (p[0] > xAbs) lo = mid; else hi = mid;
        }
        const v = (lo + hi) * 0.5;
        return { v, y: evalUpper(z, v)[1] };
      };
      const tmp = new THREE.Vector3();
      for (const steerAng of [0, 0.35, -0.35, 0.56, -0.56]) {
        for (const w of wheels) if (w.front) w.corner.rotation.y = steerAng;
        rootG.updateMatrixWorld(true);
        for (const w of wheels) {
          const mesh = w.stock[0];
          const pos = mesh.geometry.attributes.position;
          for (let i = 0; i < pos.count; i += 4) {
            tmp.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
            // Convert back to body local space (ground y=0, body-local z)
            const mx = Math.abs(tmp.x);
            const my = tmp.y + cgH - rootG.position.y;
            const mz = tmp.z - zOff - Z_SHIFT;
            if (my < yG(mz) + 0.03) continue; // below beltline (inside wheel spat/open bottom)
            const surf = invY(mz, mx);
            if (my > surf.y - 0.002) pokeCount++;
          }
        }
      }
      for (const w of wheels) if (w.front) w.corner.rotation.y = 0;
      rootG.updateMatrixWorld(true);
      return pokeCount;
    }

    return {
      root: rootG,
      model,
      exterior: model,
      interior: model,
      wheels,
      steerWheel: sw,
      eye: toRoot(eye),
      exhaustTips: P.tips,
      sootTips: null,
      materials: M,
      headlights: P.spots,
      tailLens: [],
      mirrors,
      setPaint,
      setLights,
      setTires,
      setInteriorVisible,
      setTransmission,
      drawCluster,
      drawScreen,
      setChute,
      checkTireClearance,
      variant: 'cc',
      cls: 'modulo',
      shutIn: true,
    };
  }

  root.HCModulo = { build, SPEC, DEF_PAINT };
})(typeof self !== 'undefined' ? self : this);
