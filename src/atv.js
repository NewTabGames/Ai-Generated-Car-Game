/* Hellcat Drive — procedural sport quad (ATV), no badges: a black tube frame under red plastics - the pointed nose with
   its angular headlamp and black vents, front fenders sweeping back into the footwells, silver side panels, rear fenders
   - a long black seat, a tube front bumper and a rear rack (the 200), double A-arms and red coil-overs at the front, a
   swingarm with one shock on the solid rear axle, the chain on the left, the air-cooled single under the tank and a
   silver muffler out the back on the right, silver split-spoke alloys on knobbies; the rider astride it, who hangs off
   the inside of a turn (the physics' riderShift). The 450 race quad: a wider stance, nerf bars, no rack; the turbo drag
   quad: the 450 with a turbo, a swingarm stretched 10 in, a wheelie bar and drag slicks.
   Model space: origin on the ground under the wheelbase centre, +X right, +Y up, forward = -Z.
   Returns the same interface as HCCarModel.build, plus afterWheels() and setRider(speed, vehicle). */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  function build(THREE, opts) {
    opts = opts || {};
    const VER = opts.engine || 'sport', SPORT = VER === 'sport', TURBO = VER === 'turbo', RACE = !SPORT;
    const cgH = opts.cgHeight || 0.6, zOff = opts.zOff || 0;
    const cgToFront = opts.cgToFront || 0.69, cgToRear = opts.cgToRear || 0.49;
    const L = cgToFront + cgToRear, zF = -L / 2, zR = L / 2;
    // (the frame's own wheelbase: the turbo quad's rear axle sits 10 in further back on its stretched swingarm)
    const Lb = SPORT ? 1.18 : 1.27, zRb = zF + Lb;
    const RF = opts.wheelRadiusF || 0.267, RR = opts.wheelRadiusR || 0.279;
    const HXF = (opts.trackF || 0.94) / 2, HXR = (opts.trackR || 0.88) / 2;
    const WF = 0.178, WRr = TURBO ? 0.28 : 0.254;
    const PAINTS = (root.HCCarModel && root.HCCarModel.PAINTS) || {};
    const rootG = new THREE.Group(); rootG.name = 'atv';
    const model = new THREE.Group(); model.position.set(0, -cgH, zOff); rootG.add(model);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const toRoot = (v) => v.clone().add(V3(0, -cgH, zOff));
    const wide = RACE ? 0.05 : 0;          // (the race quads' wider stance: the fenders and footwells move out with it)

    // ---------------------------------------------------------------- helpers
    const add = (parent, geo, mat, x, y, z, rx, ry, rz, cast) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      m.castShadow = cast !== false; m.receiveShadow = true;
      parent.add(m); return m;
    };
    function rbox(w, h, d, r) {
      r = Math.max(0.002, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
      const s = new THREE.Shape(), x0 = -w / 2 + r, y0 = -h / 2 + r, x1 = w / 2 - r, y1 = h / 2 - r;
      s.moveTo(x0, -h / 2 + r); s.lineTo(x0, y1); s.lineTo(x1, y1); s.lineTo(x1, y0); s.lineTo(x0, y0);
      const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-3, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 4 });
      g.translate(0, 0, -(d - 2 * r) / 2); return g;
    }
    const tubeAB = (parent, a, b, r, mat, seg) => {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      const m = add(parent, new THREE.CylinderGeometry(r, r, len, seg || 10), mat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      return m;
    };
    // (a bent tube through points, a ball at each bend)
    const tubes = (parent, pts, r, mat) => { for (let i = 1; i < pts.length; i++) tubeAB(parent, pts[i - 1], pts[i], r, mat); for (let i = 1; i < pts.length - 1; i++) add(parent, new THREE.SphereGeometry(r, 10, 8), mat, pts[i].x, pts[i].y, pts[i].z); };
    // (the same as loose geometry, to be merged with its neighbours)
    const tubesG = (pts, r) => { const g = []; for (let i = 1; i < pts.length; i++) { const d = pts[i].clone().sub(pts[i - 1]), c = new THREE.CylinderGeometry(r, r, d.length(), 10).toNonIndexed(); c.applyMatrix4(new THREE.Matrix4().compose(pts[i].clone().add(pts[i - 1]).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1))); g.push(c); if (i < pts.length - 1) g.push(new THREE.SphereGeometry(r, 10, 8).translate(pts[i].x, pts[i].y, pts[i].z).toNonIndexed()); } return g; };
    const pipe = (parent, pts, r, mat, seg) => add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 12, r, seg || 12, false), mat, 0, 0, 0);
    const cylX = (r0, r1, len, seg, open) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24, 1, !!open); g.rotateZ(Math.PI / 2); return g; };
    const cylZ = (r0, r1, len, seg) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24); g.rotateX(Math.PI / 2); return g; };
    function latheX(pts, seg) { const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg || 48); g.rotateZ(-Math.PI / 2); return g; }
    function mergeGeos(list) {
      const gs = list.map((g0) => { const g = g0.index ? g0.toNonIndexed() : g0; if (!g0.userData.sm) g.computeVertexNormals(); return g; });
      let n = 0; for (const g of gs) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
      for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
      const m = new THREE.BufferGeometry();
      m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      return m;
    }
    // (a cheaper rounded box for the small merged parts: one chamfer, no curve)
    const bx = (w, h, d, r) => { r = Math.max(0.0015, Math.min(r, w / 2 - 5e-4, h / 2 - 5e-4, d / 2 - 5e-4)); const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(-a, b); s.lineTo(a, b); s.lineTo(a, -b); s.lineTo(-a, -b); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-3, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -(d - 2 * r) / 2); return g; };
    // (small parts laid out one by one, then drawn as one mesh: geo at x, y, z, turned rx, ry, rz)
    const put = (geo, x, y, z, rx, ry, rz) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.userData.sm = true; g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(1, 1, 1))); return g; };
    // (the same along a normal: the part's own +y stood up on the surface at p)
    const putN = (geo, p, n, off) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.userData.sm = true; g.applyMatrix4(new THREE.Matrix4().compose(p.clone().addScaledVector(n, off || 0), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n), new THREE.Vector3(1, 1, 1))); return g; };
    const wire = (pts, r, seg) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(6, pts.length * 5), r, seg || 6, false);
    // (a line across a loft's own skin at z, from angle a0 to a1 round its section: seams and straps that lie on it)
    function loftLine(secs, z, a0, a1, off, n) {
      let i = 0; while (i < secs.length - 2 && secs[i + 1].z < z) i++; const A = secs[i], B = secs[i + 1], t = clamp((z - A.z) / (B.z - A.z), 0, 1), q = (k) => A[k] + (B[k] - A[k]) * t;
      const w = q('w'), yb = q('yb'), yt = q('yt'), e = 2 / q('n'), out = []; n = n || 20;
      for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n, c = Math.cos(a), sn = Math.sin(a); out.push(V3((w + off) * Math.sign(c) * Math.pow(Math.abs(c), e), (yb + yt) / 2 + ((yt - yb) / 2 + off) * Math.sign(sn) * Math.pow(Math.abs(sn), e), z)); }
      return out;
    }
    // a body from sections along z (superellipse, n: 2 round, 4+ boxy), half-width w, from yb to yt, centred on xc
    function loft(secs, seg) {
      const N = seg || 28, pos = [], idx = [];
      for (const s of secs) {
        const e = 2 / (s.n || 2.5), yc = (s.yb + s.yt) / 2, hh = (s.yt - s.yb) / 2;
        for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); pos.push((s.xc || 0) + s.w * Math.sign(c) * Math.pow(Math.abs(c), e), yc + hh * Math.sign(sn) * Math.pow(Math.abs(sn), e), s.z); }
      }
      for (let r = 0; r < secs.length - 1; r++) for (let k = 0; k < N; k++) { const a = r * N + k, b = r * N + (k + 1) % N, c = a + N, d = b + N; idx.push(a, b, c, b, d, c); }
      const c0 = pos.length / 3; pos.push(secs[0].xc || 0, (secs[0].yb + secs[0].yt) / 2, secs[0].z);
      const c1 = pos.length / 3; const S = secs[secs.length - 1]; pos.push(S.xc || 0, (S.yb + S.yt) / 2, S.z);
      for (let k = 0; k < N; k++) { idx.push(c0, (k + 1) % N, k); idx.push(c1, (secs.length - 1) * N + k, (secs.length - 1) * N + (k + 1) % N); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    // a fender: a thick, smooth molded-plastic 3D shell swept along a side-view path [[z, y], ...], from xIn to xOut
    // across, smoothly crowned and rolled down along the outer lip (drop) with real wall thickness (th) and rounded edges
    function fender(path, xIn, xOut, drop, sx, crown, th) {
      const curve = new THREE.CatmullRomCurve3(path.map(([z, y]) => V3(0, y, z)), false, 'centripetal');
      const NU = 52, NV = 16, T = th === undefined ? 0.018 : th;
      const P = curve.getSpacedPoints(NU);
      const top = [], bot = [], nrm = [];
      for (let i = 0; i <= NU; i++) {
        const u = i / NU;
        // Smooth continuous outer-lip depth envelope (no jagged curvature notches)
        const env = Math.sin(Math.PI * Math.pow(u, 0.88));
        const dEdge = drop * (0.28 + 0.72 * Math.pow(Math.max(0, env), 0.72));
        const tan = curve.getTangentAt(Math.min(1, u)), ny = tan.z, nz = -tan.y, nl = Math.hypot(ny, nz) || 1;
        const row = [];
        for (let j = 0; j <= NV; j++) {
          const v = j / NV, x = xIn + (xOut - xIn) * v;
          const roll = Math.max(0, (v - 0.72) / 0.28);
          const dy = (crown || 0.02) * Math.sin(Math.PI * Math.min(1, v / 0.8)) - dEdge * (roll * roll * (2 - roll));
          const dx = -0.016 * roll * roll;
          row.push(V3(sx * (x + dx), P[i].y + dy * ny / nl, P[i].z + dy * nz / nl));
        }
        top.push(row);
      }
      for (let i = 0; i <= NU; i++) {
        const brow = [], nrow = [];
        for (let j = 0; j <= NV; j++) {
          const tu = top[Math.min(i + 1, NU)][j].clone().sub(top[Math.max(i - 1, 0)][j]);
          const tv = top[i][Math.min(j + 1, NV)].clone().sub(top[i][Math.max(j - 1, 0)]);
          const n = (sx > 0 ? tu.cross(tv) : tv.cross(tu)).normalize();
          nrow.push(n);
          brow.push(top[i][j].clone().addScaledVector(n, -T));
        }
        nrm.push(nrow); bot.push(brow);
      }
      const pos = [], idx = [];
      const addV = (p) => { const k = pos.length / 3; pos.push(p.x, p.y, p.z); return k; };
      const topI = top.map((r) => r.map(addV));
      const botI = bot.map((r) => r.map(addV));
      for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
        const a = topI[i][j], b = topI[i][j + 1], c = topI[i + 1][j], d = topI[i + 1][j + 1];
        if (sx > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
        const A = botI[i][j], B = botI[i][j + 1], C = botI[i + 1][j], D = botI[i + 1][j + 1];
        if (sx > 0) idx.push(A, B, C, B, D, C); else idx.push(A, C, B, B, C, D);
      }
      // Smooth rounded perimeter walls around all 4 edges of the molded shell
      const addWall = (ptsT, ptsB, ptsOut, flip) => {
        const n = ptsT.length, r0 = [], r1 = [], r2 = [];
        for (let k = 0; k < n; k++) {
          const mid = ptsT[k].clone().lerp(ptsB[k], 0.5).addScaledVector(ptsOut[k], T * 0.36);
          r0.push(addV(ptsT[k])); r1.push(addV(mid)); r2.push(addV(ptsB[k]));
        }
        for (let k = 0; k < n - 1; k++) {
          for (const [A, B] of [[r0, r1], [r1, r2]]) {
            const a = A[k], b = A[k + 1], c = B[k], d = B[k + 1];
            if (!flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
          }
        }
      };
      const oT = [], oB = [], oD = [], iT = [], iB = [], iD = [];
      for (let i = 0; i <= NU; i++) {
        oT.push(top[i][NV]); oB.push(bot[i][NV]); oD.push(top[i][NV].clone().sub(top[i][NV - 1]).normalize());
        iT.push(top[i][0]); iB.push(bot[i][0]); iD.push(top[i][0].clone().sub(top[i][1]).normalize());
      }
      addWall(oT, oB, oD, sx > 0);
      addWall(iT, iB, iD, sx < 0);
      const fT = [], fB = [], fD = [], rT = [], rB = [], rD = [];
      for (let j = 0; j <= NV; j++) {
        fT.push(top[0][j]); fB.push(bot[0][j]); fD.push(top[0][j].clone().sub(top[1][j]).normalize());
        rT.push(top[NU][j]); rB.push(bot[NU][j]); rD.push(top[NU][j].clone().sub(top[NU - 1][j]).normalize());
      }
      addWall(fT, fB, fD, sx > 0);
      addWall(rT, rB, rD, sx < 0);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    // a flat plate from a side-view outline [[z, y], ...], t thick, at x (its inner face)
    function plate(outline, t, x) {
      const s = new THREE.Shape(); s.moveTo(outline[0][0], outline[0][1]); for (let i = 1; i < outline.length; i++) s.lineTo(outline[i][0], outline[i][1]); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 8 });
      g.rotateY(-Math.PI / 2); g.translate(x + t, 0, 0); g.computeVertexNormals(); return g;
    }
    // a two-bone limb from a to c, the joint bent toward pole
    function limb(parent, a, c, l1, l2, pole, r0, r1, r2, mat) {
      const d = c.clone().sub(a), len = Math.min(d.length(), l1 + l2 - 1e-3), dir = d.normalize();
      const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
      const pp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
      const j = a.clone().add(dir.clone().multiplyScalar(x)).add(pp.multiplyScalar(h)), e = a.clone().add(dir.multiplyScalar(len));
      const seg = (p, q, ra, rb) => { const v = q.clone().sub(p), m = add(parent, new THREE.CylinderGeometry(rb, ra, v.length(), 14), mat, (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); m.quaternion.setFromUnitVectors(V3(0, 1, 0), v.normalize()); };
      seg(a, j, r0, r1); seg(j, e, r1, r2);
      add(parent, new THREE.SphereGeometry(r1, 12, 10), mat, j.x, j.y, j.z);
      return e;
    }

    // ---------------------------------------------------------------- materials
    const paintHex = PAINTS[opts.paint] !== undefined ? PAINTS[opts.paint] : 0xb01020;
    const M = {};
    M.paint = new THREE.MeshPhysicalMaterial({ color: paintHex, metalness: 0.05, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.08 });
    M.under = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.7, metalness: 0.05, side: THREE.BackSide });
    M.silver = new THREE.MeshPhysicalMaterial({ color: 0xc9ccd0, metalness: 0.55, roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide });
    M.black = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.55, metalness: 0.25 });
    M.plastic = new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide });
    M.gloss = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.2, metalness: 0.3, clearcoat: 1 });
    M.frame = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.42, metalness: 0.55 });
    M.chrome = new THREE.MeshStandardMaterial({ color: 0xdadde0, roughness: 0.08, metalness: 1 });
    M.muffler = new THREE.MeshStandardMaterial({ color: 0xc4c8cc, roughness: 0.22, metalness: 0.95 });
    M.alu = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.28, metalness: 0.9 });
    M.engine = new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.5, metalness: 0.6 });
    M.fins = new THREE.MeshStandardMaterial({ color: 0x8e9196, roughness: 0.4, metalness: 0.7 });
    M.spring = new THREE.MeshStandardMaterial({ color: 0xc8141c, roughness: 0.35, metalness: 0.5 });
    M.rubber = new THREE.MeshStandardMaterial({ color: 0x1a1918, roughness: 0.93 });
    M.seat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.78 });
    M.rim = new THREE.MeshStandardMaterial({ color: 0xc6cacf, roughness: 0.2, metalness: 0.9 });
    M.rimDark = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.4, metalness: 0.5 });
    M.head = new THREE.MeshStandardMaterial({ color: 0xe8eef4, emissive: 0xf4f8ff, emissiveIntensity: 0.25, roughness: 0.15, metalness: 0.5 });
    M.lens = new THREE.MeshPhysicalMaterial({ color: 0x20262c, roughness: 0.05, metalness: 0.6, clearcoat: 1 });
    M.tail = new THREE.MeshStandardMaterial({ color: 0x5a0808, emissive: 0xff1a10, emissiveIntensity: 0.4, roughness: 0.3 });
    M.amber = new THREE.MeshStandardMaterial({ color: 0x8a4a06, emissive: 0xff8a10, emissiveIntensity: 0.3, roughness: 0.25 });
    M.red = new THREE.MeshStandardMaterial({ color: 0x8a0a0c, emissive: 0xd01010, emissiveIntensity: 0.15, roughness: 0.3 });
    M.jacket = new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.75 });
    M.pants = new THREE.MeshStandardMaterial({ color: 0x2c3442, roughness: 0.85 });
    M.helmet = new THREE.MeshPhysicalMaterial({ color: 0xf0f0ee, roughness: 0.25, clearcoat: 1 });
    M.visor = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.05, metalness: 0.8 });
    M.boot = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.6 });
    const body = new THREE.Group(); model.add(body);
    const tips = [], spots = [], rods = [], shocks = [];

    // per-frame links (A-arms, shocks): ends fixed to the frame (model space) or riding on a wheel (off its hub)
    const tubeUnit = new THREE.CylinderGeometry(1, 1, 1, 12);
    const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
    function placeRod(m, a, b) {
      _d.subVectors(b, a); const len = _d.length();
      m.position.addVectors(a, b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(_up, _d.multiplyScalar(1 / Math.max(len, 1e-6)));
      m.scale.set(m.userData.r, len, m.userData.r);
    }
    const dyn = new THREE.Group(); rootG.add(dyn);
    // (the coil-over's spring: seven turns of wire, unit length and radius like the rods so it squeezes with the travel)
    const coilUnit = (() => { const rr = 0.036, ln = 0.24, n = 7, pts = []; for (let k = 0; k <= n * 12; k++) { const a = k / 12 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * (rr - 0.0045), (k / (n * 12) - 0.5) * (ln - 0.01), Math.sin(a) * (rr - 0.0045))); }
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 16, 0.0048, 6, false); g.scale(1 / rr, 1 / ln, 1 / rr); return g; })();
    function mkRod(mat, r) { const m = new THREE.Mesh(tubeUnit, mat); m.userData.r = r; m.castShadow = true; dyn.add(m); return m; }
    function link(mat, r, A, B) { const m = mkRod(mat, r); rods.push({ m, A, B }); return m; }
    function endPos(e, out) {
      if (e.isVector3) return out.copy(e).add(V3(0, -cgH, zOff));
      if (Array.isArray(e.w)) { const a = wheels[e.w[0]].corner.position, b = wheels[e.w[1]].corner.position; return out.copy(a).lerp(b, e.t).add(e.o); }
      return out.copy(wheels[e.w].corner.position).add(e.o);
    }
    function shock(top, bot, coil, rBody) {
      const s = { body: mkRod(M.alu, rBody || 0.022), shaft: mkRod(M.chrome, 0.009), coil: coil ? mkRod(M.spring, (rBody || 0.022) + 0.014) : null, top, bot };
      if (s.coil) s.coil.geometry = coilUnit;
      shocks.push(s); return s;
    }

    // ---------------------------------------------------------------- the frame (black tube)
    const fz = (d) => zF + d;                 // (frame stations: metres back from the front axle)
    for (const sx of [-1, 1]) {
      // lower rails, the upper rails up to the steering head and back under the seat, the rear subframe
      tubes(body, [V3(sx * 0.12, 0.26, fz(-0.3)), V3(sx * 0.13, 0.22, fz(0.1)), V3(sx * 0.15, 0.22, fz(0.62)), V3(sx * 0.15, 0.34, fz(0.78))], 0.016, M.frame);
      tubes(body, [V3(sx * 0.1, 0.5, fz(-0.3)), V3(sx * 0.08, 0.7, fz(0.08)), V3(sx * 0.11, 0.66, fz(0.45)), V3(sx * 0.14, 0.66, fz(Lb + 0.1))], 0.016, M.frame);
      tubeAB(body, V3(sx * 0.12, 0.26, fz(-0.3)), V3(sx * 0.1, 0.5, fz(-0.3)), 0.016, M.frame);
      tubeAB(body, V3(sx * 0.13, 0.22, fz(0.1)), V3(sx * 0.08, 0.7, fz(0.08)), 0.015, M.frame);
      tubeAB(body, V3(sx * 0.15, 0.34, fz(0.78)), V3(sx * 0.13, 0.66, fz(0.62)), 0.015, M.frame);
      tubeAB(body, V3(sx * 0.15, 0.34, fz(0.78)), V3(sx * 0.14, 0.62, fz(Lb + 0.1)), 0.014, M.frame);
    }
    for (const d of [-0.3, 0.1, 0.62]) tubeAB(body, V3(-0.13, 0.23, fz(d)), V3(0.13, 0.23, fz(d)), 0.013, M.frame);
    // skid plate
    add(body, rbox(0.3, 0.012, 0.75, 0.005), M.alu, 0, 0.2, fz(0.22));

    // ---------------------------------------------------------------- the engine: an air-cooled single, its cylinder
    // leaning forward with the fins, the carb and the airbox behind it
    const eng = new THREE.Group(); eng.position.set(0, 0, fz(0.32)); body.add(eng);
    add(eng, rbox(0.26, 0.24, 0.36, 0.05), M.engine, 0, 0.36, 0.05);                                                // crankcase
    add(eng, cylX(0.11, 0.11, 0.06, 28), M.engine, -0.15, 0.36, 0.06);                                             // (the magneto cover, left)
    add(eng, cylX(0.09, 0.09, 0.05, 28), M.alu, 0.15, 0.37, 0.0);                                                  // (the clutch cover, right)
    { const cyl = new THREE.Group(); cyl.position.set(0, 0.46, -0.08); cyl.rotation.x = -0.45; eng.add(cyl);
      add(cyl, new THREE.CylinderGeometry(0.055, 0.06, 0.2, 20), M.engine, 0, 0.1, 0);
      for (let k = 0; k < 8; k++) add(cyl, rbox(0.17, 0.008, 0.15, 0.003), M.fins, 0, 0.03 + k * 0.022, 0);
      add(cyl, rbox(0.15, 0.06, 0.13, 0.02), M.engine, 0, 0.22, 0);
      add(cyl, rbox(0.13, 0.03, 0.11, 0.012), M.alu, 0, 0.265, 0); }
    add(eng, cylZ(0.035, 0.03, 0.09, 14), M.alu, 0, 0.56, 0.1, -0.2, 0, 0);                                        // carb
    add(eng, rbox(0.2, 0.14, 0.18, 0.04), M.black, 0, 0.6, 0.26);                                                   // airbox
    if (TURBO) {
      // the turbo hung off the header on the right, its intercooler pipe up to the throttle body
      add(eng, new THREE.SphereGeometry(0.06, 16, 12), M.alu, 0.2, 0.52, -0.14);
      add(eng, cylX(0.045, 0.045, 0.07, 18), M.alu, 0.25, 0.52, -0.14);
      pipe(eng, [V3(0.22, 0.56, -0.14), V3(0.24, 0.66, -0.02), V3(0.12, 0.66, 0.1), V3(0.03, 0.6, 0.12)], 0.022, M.alu);
      add(eng, rbox(0.14, 0.1, 0.03, 0.01), M.black, 0.16, 0.48, 0.12);
    }
    // the exhaust: out of the head, back along the right side inside the frame, into a rear-exit polished canister tucked
    // cleanly under the right rear fender so the hollow tip exits past the tail into open air (never shoots into the body)
    { const hp = V3(0.04, 0.6, -0.27);
      const mz0 = zRb - 0.02, mz1 = zRb + 0.42, mr = 0.048, my = 0.555, mx = 0.235, tilt = 0.05, ml = mz1 - mz0;
      const lift = (dz) => Math.sin(tilt) * dz;
      pipe(body, [hp.clone().add(V3(0, 0, fz(0.32))), V3(0.11, 0.52, fz(0.14)), V3(0.14, 0.5, fz(0.45)), V3(0.16, 0.51, zRb - 0.32), V3(0.2, 0.525, mz0 - 0.1), V3(mx, my + lift(-ml / 2), mz0 + 0.02)], 0.021, M.chrome);
      const mf = new THREE.Group(); mf.position.set(mx, my, (mz0 + mz1) / 2); mf.rotation.x = -tilt; body.add(mf);
      add(mf, cylZ(mr, mr, ml, 28), M.muffler, 0, 0, 0);
      add(mf, cylZ(mr + 0.004, mr + 0.004, 0.024, 28), M.alu, 0, 0, -ml / 2);
      add(mf, cylZ(mr + 0.004, mr + 0.004, 0.032, 28), M.engine, 0, 0, ml / 2);
      // Hollow beveled exhaust tip extending cleanly past the rear tail
      add(mf, new THREE.CylinderGeometry(0.025, 0.025, 0.06, 20, 1, true).rotateX(Math.PI / 2), M.chrome, 0, -0.006, ml / 2 + 0.032);
      add(mf, new THREE.TorusGeometry(0.024, 0.003, 8, 20), M.chrome, 0, -0.006, ml / 2 + 0.062, 0, 0, 0, false);
      add(mf, new THREE.CircleGeometry(0.022, 18), new THREE.MeshBasicMaterial({ color: 0x050507 }), 0, -0.006, ml / 2 + 0.056, 0, 0, 0, false);
      // (two straps & hanger brackets to the rear subframe)
      for (const dz of [-0.12, 0.12]) {
        add(mf, new THREE.TorusGeometry(mr + 0.003, 0.005, 6, 28), M.frame, 0, 0, dz, 0, 0, 0);
        tubeAB(body, V3(0.145, my + lift(dz) + 0.06, (mz0 + mz1) / 2 + dz), V3(mx - mr * 0.65, my + lift(dz) + mr * 0.75, (mz0 + mz1) / 2 + dz), 0.008, M.frame);
      }
      const tp = V3(mx, my + lift(ml / 2) - 0.006, mz1 + 0.068); tips.push(toRoot(tp)); }

    // ---------------------------------------------------------------- the plastics
    // the nose, tank and continuous sculpted central body shell (fuller, smoother molded bodywork from nose to tail)
    const nose = [
      { z: fz(-0.44), w: 0.125, yb: 0.48, yt: 0.605, n: 3.2 }, { z: fz(-0.37), w: 0.165, yb: 0.44, yt: 0.638, n: 3.2 }, { z: fz(-0.26), w: 0.2, yb: 0.42, yt: 0.672, n: 3.2 },
      { z: fz(-0.10), w: 0.22, yb: 0.42, yt: 0.708, n: 3.2 }, { z: fz(0.06), w: 0.215, yb: 0.455, yt: 0.742, n: 3.0 }, { z: fz(0.24), w: 0.21, yb: 0.495, yt: 0.79, n: 2.8 },
      { z: fz(0.40), w: 0.21, yb: 0.52, yt: 0.822, n: 2.8 }, { z: fz(0.54), w: 0.185, yb: 0.56, yt: 0.78, n: 2.8 },
    ];
    add(body, loft(nose, 48), M.paint, 0, 0, 0);
    // Sculpted continuous under-seat body & tail cowling bridging tank to rear fenders (fills the skeletal midsection)
    const midBody = [
      { z: fz(0.44), w: 0.19, yb: 0.575, yt: 0.745, n: 3.0 },
      { z: fz(0.68), w: 0.195, yb: 0.59, yt: 0.735, n: 3.2 },
      { z: fz(0.95), w: 0.195, yb: 0.605, yt: 0.73, n: 3.2 },
      { z: zRb + 0.08, w: 0.19, yb: 0.615, yt: 0.735, n: 3.2 },
      { z: zRb + 0.30, w: 0.18, yb: 0.605, yt: 0.715, n: 3.2 },
      { z: zRb + 0.41, w: 0.16, yb: 0.575, yt: 0.675, n: 3.2 },
    ];
    add(body, loft(midBody, 40), M.paint, 0, 0, 0);
    // Molded matte-black lower tank shroud / under-body belly fairing framing the engine bay cleanly
    const lowerMid = [
      { z: fz(0.02), w: 0.195, yb: 0.44, yt: 0.535, n: 3.0 },
      { z: fz(0.28), w: 0.198, yb: 0.455, yt: 0.565, n: 3.0 },
      { z: fz(0.52), w: 0.182, yb: 0.505, yt: 0.60, n: 3.0 },
      { z: fz(0.76), w: 0.168, yb: 0.56, yt: 0.635, n: 3.0 },
    ];
    add(body, loft(lowerMid, 32), M.plastic, 0, 0, 0);
    // (its vents: a black grille across the nose's top, two slots each side of it)
    { const vg = add(body, rbox(0.22, 0.012, 0.16, 0.005), M.gloss, 0, 0.684, fz(-0.2), -0.18, 0, 0);
      for (let k = 0; k < 4; k++) add(body, rbox(0.2, 0.006, 0.012, 0.002), M.plastic, 0, 0.694 - k * 0.0065, fz(-0.26) + k * 0.034, -0.18, 0, 0, false);
      void vg;
      for (const sx of [-1, 1]) add(body, rbox(0.014, 0.055, 0.15, 0.005), M.plastic, sx * 0.192, 0.625, fz(-0.12), 0, 0, -sx * 0.28); }
    // the headlamp: an angular cluster in the nose's face - a black housing, a lit lens each side of the point, the
    // amber markers on the corners
    const hzc = fz(-0.45);
    add(body, rbox(0.22, 0.088, 0.045, 0.02), M.gloss, 0, 0.545, hzc + 0.012);
    for (const sx of [-1, 1]) {
      const h = new THREE.Group(); h.position.set(sx * 0.055, 0.548, hzc - 0.008); h.rotation.set(0, -sx * 0.3, sx * 0.12); body.add(h);
      add(h, rbox(0.102, 0.052, 0.014, 0.012), M.head, 0, 0, 0, 0, 0, 0, false);
      add(h, new THREE.CircleGeometry(0.018, 18), M.lens, sx * 0.018, 0.0, -0.0075, 0, Math.PI, 0, false);
      add(h, new THREE.TorusGeometry(0.019, 0.003, 6, 18), M.chrome, sx * 0.018, 0.0, -0.008, 0, 0, 0, false);
    }
    add(body, rbox(0.05, 0.032, 0.014, 0.008), M.gloss, 0, 0.51, hzc - 0.006);            // (the point between them)
    // Contoured silver tank shrouds & painted mid-side thigh fairings smoothly bridging tank, seat and rear fenders
    for (const sx of [-1, 1]) {
      const shroud = [
        { z: fz(-0.02), xc: sx * 0.205, w: 0.026, yb: 0.555, yt: 0.675, n: 2.6 },
        { z: fz(0.14), xc: sx * 0.212, w: 0.028, yb: 0.55, yt: 0.74, n: 2.6 },
        { z: fz(0.32), xc: sx * 0.212, w: 0.026, yb: 0.565, yt: 0.775, n: 2.6 },
        { z: fz(0.46), xc: sx * 0.198, w: 0.022, yb: 0.585, yt: 0.745, n: 2.6 },
      ];
      add(body, loft(shroud, 24), M.silver, 0, 0, 0);
      // Sculpted side number-plate / thigh fairing under the seat leading smoothly into the rear fender
      const sideFairing = [
        { z: fz(0.46), xc: sx * 0.192, w: 0.024, yb: 0.58, yt: 0.73, n: 2.8 },
        { z: fz(0.70), xc: sx * 0.198, w: 0.026, yb: 0.59, yt: 0.725, n: 2.8 },
        { z: zRb - 0.24, xc: sx * 0.205, w: 0.028, yb: 0.615, yt: 0.725, n: 2.8 },
        { z: zRb - 0.08, xc: sx * 0.20, w: 0.024, yb: 0.64, yt: 0.73, n: 2.8 },
      ];
      add(body, loft(sideFairing, 24), M.paint, 0, 0, 0);
    }
    // the front fenders: thick, smooth molded shells sweeping from the nose over the wheel and down into the footwell
    const fx0 = 0.155, fx1 = HXF + WF / 2 + 0.045 + wide * 0.4;
    const fPath = [[zF - 0.41, 0.505], [zF - 0.26, 0.635], [zF - 0.06, 0.688], [zF + 0.14, 0.672], [zF + 0.27, 0.565], [zF + 0.34, 0.365], [zF + 0.35, 0.30]];
    for (const sx of [-1, 1]) {
      const fg = fender(fPath, fx0, fx1, 0.072, sx, 0.022, 0.018);
      add(body, fg, M.paint, 0, 0, 0);
      // Smooth contoured silver aero flash along the front fender's flank
      add(body, fender([[zF + 0.03, 0.682], [zF + 0.18, 0.64], [zF + 0.27, 0.555]], fx1 - 0.085, fx1 - 0.018, 0.025, sx, 0.008, 0.006).translate(0, 0.004, 0), M.silver, 0, 0, 0, 0, 0, 0, false);
    }
    // the rear fenders: thick, smooth, continuous molded shells sweeping cleanly over the rear tyres (clears rear-exit muffler)
    const rx1 = HXR + WRr / 2 + 0.045 + wide * 0.4;
    const rPath = [[zRb - 0.31, 0.655], [zRb - 0.20, 0.708], [zRb - 0.04, 0.738], [zRb + 0.14, 0.738], [zRb + 0.31, 0.718], [zRb + 0.41, 0.682], [zRb + 0.45, 0.642]];
    for (const sx of [-1, 1]) {
      const rg = fender(rPath, 0.15, rx1, 0.068, sx, 0.022, 0.018);
      add(body, rg, M.paint, 0, 0, 0);
    }
    add(body, rbox(0.35, 0.2, 0.06, 0.022), M.plastic, 0, 0.595, zRb + 0.395);
    // (the tray between them, from under the seat to the tail: closed, with three ribs along it)
    { const T = [[zRb - 0.24, 0.672], [zRb - 0.1, 0.702], [zRb + 0.06, 0.712], [zRb + 0.3, 0.697], [zRb + 0.4, 0.672]]; add(body, plate([...T, ...T.slice().reverse().map(([z, y]) => [z, y - 0.014])], 0.344, -0.172), M.plastic, 0, 0, 0); for (const x of [-0.09, 0, 0.09]) add(body, plate([...T.map(([z, y]) => [z, y + 0.006]), ...T.slice().reverse().map(([z, y]) => [z, y - 0.004])], 0.012, x - 0.006), M.black, 0, 0, 0); }
    for (const sx of [-1, 1]) {
      add(body, rbox(0.07, 0.035, 0.02, 0.008), M.tail, sx * 0.1, 0.66, zRb + 0.43, 0, 0, 0, false);
      add(body, rbox(0.028, 0.028, 0.01, 0.006), M.red, sx * 0.14, 0.58, zRb + 0.43, 0, 0, 0, false);
    }
    add(body, rbox(0.13, 0.08, 0.008, 0.004), new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.5 }), 0, 0.55, zRb + 0.435, -0.1, 0, 0);   // plate
    // footwells: a black floor each side from the front fender back to the rear one, a lip up the outside
    for (const sx of [-1, 1]) {
      const x0 = 0.17, x1 = 0.44 + wide, z0 = zF + 0.3, z1 = zRb - 0.34;
      add(body, rbox(x1 - x0, 0.016, z1 - z0, 0.006), M.plastic, sx * (x0 + x1) / 2, 0.29, (z0 + z1) / 2);
      for (let k = 0; k < 5; k++) add(body, rbox(x1 - x0 - 0.04, 0.008, 0.012, 0.003), M.black, sx * (x0 + x1) / 2, 0.3, z0 + 0.06 + k * (z1 - z0 - 0.12) / 4);   // (the grip ribs)
      add(body, rbox(0.012, 0.05, z1 - z0, 0.004), M.plastic, sx * x1, 0.31, (z0 + z1) / 2);
      add(body, rbox(0.1, 0.022, 0.05, 0.008), M.alu, sx * (x0 + 0.08), 0.315, fz(0.62));              // (the footpeg)
      // (the heel guard: a black plate standing up at the footwell's back end, slots through it)
      add(body, rbox(x1 - x0 - 0.02, 0.2, 0.012, 0.004), M.plastic, sx * ((x0 + x1) / 2 + 0.01), 0.4, z1 + 0.005, 0.12, 0, 0);
      for (let k = 0; k < 3; k++) add(body, rbox(0.035, 0.11, 0.004, 0.0015), M.black, sx * (x0 + 0.06 + k * (x1 - x0 - 0.1) / 2), 0.41, z1 - 0.004, 0.12, 0, 0, false);
      // the race quads' nerf bars: a tube loop outside each footwell, front fender to rear
      if (RACE) add(body, mergeGeos(tubesG([V3(sx * 0.3, 0.42, z0 - 0.02), V3(sx * (x1 + 0.06), 0.36, z0 + 0.06), V3(sx * (x1 + 0.06), 0.36, z1 - 0.06), V3(sx * 0.3, 0.42, z1 + 0.02)], 0.014)), M.frame, 0, 0, 0);
    }
    // the seat: long and black, from the tank back over the rear fenders
    const seatS = [{ z: fz(0.42), w: 0.1, yb: 0.74, yt: 0.8, n: 3 }, { z: fz(0.52), w: 0.15, yb: 0.72, yt: 0.83, n: 3.2 }, { z: fz(0.75), w: 0.16, yb: 0.7, yt: 0.86, n: 3.4 },
      { z: fz(1.0), w: 0.16, yb: 0.7, yt: 0.86, n: 3.4 }, { z: fz(Lb + 0.12), w: 0.15, yb: 0.7, yt: 0.85, n: 3.2 }, { z: fz(Lb + 0.2), w: 0.11, yb: 0.72, yt: 0.82, n: 3 }];
    add(body, loft(seatS, 32), M.seat, 0, 0, 0);
    add(body, rbox(0.33, 0.012, 0.5, 0.005), M.black, 0, 0.705, fz(0.85));
    // the front bumper (the 200): a tube guard round the nose with its uprights, the round marker lamps on its ends;
    // the race quads: a small grab bar
    if (SPORT) {
      const bz = zF - 0.52;
      tubes(body, [V3(-0.24, 0.3, zF - 0.3), V3(-0.24, 0.32, bz + 0.04), V3(-0.2, 0.32, bz), V3(0.2, 0.32, bz), V3(0.24, 0.32, bz + 0.04), V3(0.24, 0.3, zF - 0.3)], 0.017, M.frame);
      tubes(body, [V3(-0.2, 0.32, bz), V3(-0.2, 0.6, bz + 0.03), V3(-0.13, 0.65, bz + 0.05), V3(0.13, 0.65, bz + 0.05), V3(0.2, 0.6, bz + 0.03), V3(0.2, 0.32, bz)], 0.016, M.frame);
      for (const sx of [-1, 1]) { tubeAB(body, V3(sx * 0.12, 0.32, bz), V3(sx * 0.12, 0.64, bz + 0.05), 0.012, M.frame); tubeAB(body, V3(sx * 0.2, 0.47, bz + 0.015), V3(sx * 0.12, 0.42, zF - 0.33), 0.012, M.frame); }
      for (const sx of [-1, 1]) {
        add(body, cylZ(0.024, 0.024, 0.03, 16), M.black, sx * 0.24, 0.42, bz + 0.03);
        add(body, new THREE.CircleGeometry(0.019, 16), sx < 0 ? M.red : M.amber, sx * 0.24, 0.42, bz + 0.014, 0, Math.PI, 0, false);
      }
    } else add(body, mergeGeos(tubesG([V3(-0.11, 0.4, zF - 0.3), V3(-0.16, 0.42, zF - 0.4), V3(-0.12, 0.38, zF - 0.5), V3(0.12, 0.38, zF - 0.5), V3(0.16, 0.42, zF - 0.4), V3(0.11, 0.4, zF - 0.3)], 0.016)), M.frame, 0, 0, 0);
    // the rear rack (the 200): a tube grid over the back with a raised rail at its tail; the race quads: a grab bar
    if (SPORT) {
      const y = 0.88, z0 = zRb - 0.12, z1 = zRb + 0.4, hw = 0.29;
      tubes(body, [V3(-hw, y, z0), V3(-hw, y, z1), V3(hw, y, z1), V3(hw, y, z0), V3(-hw, y, z0)], 0.012, M.frame);
      for (const x of [-0.18, -0.06, 0.06, 0.18]) tubeAB(body, V3(x, y, z0), V3(x, y, z1), 0.008, M.frame);
      tubes(body, [V3(-hw, y, z1 - 0.15), V3(-hw, y + 0.08, z1 - 0.1), V3(-hw + 0.02, y + 0.09, z1), V3(hw - 0.02, y + 0.09, z1), V3(hw, y + 0.08, z1 - 0.1), V3(hw, y, z1 - 0.15)], 0.011, M.frame);
      for (const sx of [-1, 1]) { tubeAB(body, V3(sx * hw, y, z0 + 0.05), V3(sx * 0.14, 0.66, z0 + 0.02), 0.011, M.frame); tubeAB(body, V3(sx * hw, y, z1 - 0.02), V3(sx * 0.15, 0.62, zRb + 0.22), 0.011, M.frame); }
    } else tubes(body, [V3(-0.14, 0.74, zRb + 0.3), V3(-0.12, 0.8, zRb + 0.42), V3(0.12, 0.8, zRb + 0.42), V3(0.14, 0.74, zRb + 0.3)], 0.014, M.frame);

    // ---------------------------------------------------------------- the handlebars: turn about the raked column with the
    // front wheels - the riser clamp, the bar, grips, levers and the thumb throttle, the dash pod in the middle
    const RAKE = 0.42, headP = V3(0, 0.74, fz(0.06));
    const axis = V3(0, Math.cos(RAKE), Math.sin(RAKE));
    const bars = new THREE.Group(); bars.position.copy(headP); body.add(bars);
    const at = (x, y, z) => V3(x - headP.x, y - headP.y, z - headP.z);
    const clampP = at(0, 0.97, fz(0.16)), gripP = (sx) => at(sx * 0.4, 1.0, fz(0.24));
    tubeAB(bars, at(0, 0.8, fz(0.1)), clampP, 0.018, M.frame);
    add(bars, rbox(0.07, 0.03, 0.07, 0.012), M.black, ...at(0, 0.79, fz(0.1)).toArray());   // (the boot round it)
    add(bars, rbox(0.1, 0.035, 0.05, 0.012), M.alu, ...clampP.toArray());
    pipe(bars, [gripP(-1).add(V3(0.06, 0, 0)), at(-0.2, 1.0, fz(0.2)), at(-0.08, 0.98, fz(0.16)), at(0.08, 0.98, fz(0.16)), at(0.2, 1.0, fz(0.2)), gripP(1).add(V3(-0.06, 0, 0))], 0.012, M.frame);
    for (const sx of [-1, 1]) {
      add(bars, cylX(0.019, 0.019, 0.12, 14), M.rubber, ...gripP(sx).toArray());
      add(bars, rbox(0.05, 0.045, 0.05, 0.012), M.black, ...gripP(sx).add(V3(-sx * 0.09, 0.005, 0)).toArray());
      const lev = add(bars, rbox(0.15, 0.012, 0.018, 0.005), M.alu, ...gripP(sx).add(V3(-sx * 0.03, 0.02, -0.06)).toArray()); lev.rotation.y = sx * 0.2;
      add(bars, rbox(0.028, 0.04, 0.02, 0.006), M.black, ...gripP(sx).add(V3(-sx * 0.1, -0.02, -0.03)).toArray());   // (the thumb throttle / switches)
    }
    // the dash pod: a small black cowl on the clamp with the display facing back at the rider
    const pod = new THREE.Group(); pod.position.copy(clampP).add(V3(0, 0.05, -0.02)); pod.rotation.x = -0.5; bars.add(pod);
    add(pod, rbox(0.16, 0.08, 0.06, 0.02), M.black, 0, 0, 0);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    const cTex = new THREE.CanvasTexture(cv); cTex.colorSpace = THREE.SRGBColorSpace;
    add(pod, new THREE.PlaneGeometry(0.13, 0.062), new THREE.MeshBasicMaterial({ map: cTex, toneMapped: false }), 0, 0.002, 0.031, 0, 0, 0, false);
    const cg = cv.getContext('2d', { willReadFrequently: true });
    function drawCluster(t) {
      cg.fillStyle = '#07090b'; cg.fillRect(0, 0, 512, 256);
      const r = clamp(t.rpm / (t.redline || 8000), 0, 1.1);
      for (let k = 0; k < 12; k++) { cg.fillStyle = r > 0.25 + k * 0.06 ? (k < 8 ? '#29ff5a' : k < 10 ? '#ffd21a' : '#ff2a1a') : '#1b1f22'; cg.fillRect(14 + k * 40, 10, 34, 22); }
      cg.fillStyle = '#e8f0f4'; cg.font = 'bold 120px Arial'; cg.textAlign = 'left'; cg.textBaseline = 'middle'; cg.fillText(String(Math.round(t.speedMph)), 16, 130);
      cg.font = 'bold 34px Arial'; cg.fillStyle = '#8fb2c6'; cg.fillText('MPH', 20, 216);
      cg.fillStyle = '#ffffff'; cg.font = 'bold 96px Arial'; cg.textAlign = 'right'; cg.fillText(t.gear.replace(/^[DM](?=\d)/, '') || 'N', 496, 130);
      cTex.needsUpdate = true;
    }
    const SW = new THREE.Group(); bars.add(SW);

    // ---------------------------------------------------------------- wheels: silver split-spoke 10 in alloys (the dark
    // barrel behind the spokes), knobbies - square knobs staggered across the tread, lugs down the shoulders
    function carcass(R, W, rimR) {
      return latheX([[rimR + 0.005, -W * 0.46], [R - 0.1 * R, -W * 0.53], [R - 0.035 * R, -W * 0.5], [R - 0.004, -W * 0.38], [R - 0.004, W * 0.38],
        [R - 0.035 * R, W * 0.5], [R - 0.1 * R, W * 0.53], [rimR + 0.005, W * 0.46]], 48);
    }
    function blocks(R, W, N, rows, bh, dir) {        // rows: [[x offset / W, block width / W, block len (share of the pitch), stagger]]
      const list = [];
      for (let k = 0; k < N; k++) for (const [ox, bw, bl, st] of rows) {
        const phi = (k + (st || 0)) * Math.PI * 2 / N, b = new THREE.BoxGeometry(bw * W, bh, 2 * Math.PI * R / N * bl);
        b.rotateY(dir * 0.2 * Math.sign(ox)); b.translate(ox * W, R + bh / 2 - 0.004, 0); b.rotateX(phi); list.push(b);
      }
      return mergeGeos(list);
    }
    const rimR = 0.127;
    function rim(g, W) {
      // (the barrel both sides: single-sided, seen from inboard the wheel was see-through, the axle running into nothing)
      add(g, cylX(rimR, rimR, W * 0.84, 32, true), M.rimDarkD || (M.rimDarkD = Object.assign(M.rimDark.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
      const fx = W * 0.3;
      add(g, cylX(rimR * 0.95, rimR * 0.95, 0.008, 32), M.rimDark, fx - 0.03, 0, 0);
      // eight split spokes from the hub to the rim
      for (let k = 0; k < 8; k++) for (const da of [-0.09, 0.09]) {
        const a = k * Math.PI / 4 + da, a1 = k * Math.PI / 4 + da * 1.7;
        const s = add(g, rbox(0.012, rimR * 0.66, 0.016, 0.004), M.rim, fx, 0, 0);
        s.geometry.translate(0, rimR * 0.5, 0); s.rotation.x = (a + a1) / 2;
      }
      add(g, new THREE.TorusGeometry(rimR * 0.97, 0.009, 8, 36), M.rim, fx - 0.004, 0, 0, 0, Math.PI / 2, 0);
      add(g, cylX(0.04, 0.045, 0.03, 20), M.rim, fx, 0, 0);
      add(g, cylX(0.018, 0.018, 0.012, 12), M.rimDark, fx + 0.016, 0, 0);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; add(g, cylX(0.006, 0.006, 0.012, 8), M.chrome, fx + 0.014, Math.cos(a) * 0.028, Math.sin(a) * 0.028); }
    }
    const knob = (R, W, N) => blocks(R - 0.016, W, N, [[0.15, 0.24, 0.42, 0], [-0.15, 0.24, 0.42, 0.5], [0.4, 0.2, 0.4, 0.25], [-0.4, 0.2, 0.4, 0.75]], 0.022, 1);
    const tyF = carcass(RF - 0.016, WF, rimR), trF = knob(RF, WF, 18);
    const tyR = carcass(RR - 0.016, WRr, rimR), trR = knob(RR, WRr, 20);       // (the drag quad's knobbies are its off-road tyres: on slicks to start with)
    const slickR = TURBO ? carcass(RR, WRr, rimR) : null;
    // (the package: sand paddles on the back, ribbed fronts)
    // (the paddles' tips on RR - the physics' radius - their feet sunk in the carcass under them, down its shoulders too:
    // they stood 2 cm proud of it, the rear wheels sinking into the ground, and floated 3 mm off the carcass)
    const tyP = carcass(RR - 0.022, 0.28, rimR);
    const pad = []; for (let k = 0; k < 10; k++) { const b = new THREE.BoxGeometry(0.26, 0.032, 0.018); b.translate(0, RR - 0.016, 0); b.rotateX(k * Math.PI * 2 / 10); pad.push(b); }
    const padG = mergeGeos(pad);
    const ribF = []; for (const ox of [-0.3, 0, 0.3]) { const t = new THREE.TorusGeometry(RF - 0.008, 0.008, 6, 40); t.rotateY(Math.PI / 2); t.translate(ox * WF, 0, 0); ribF.push(t); }
    const ribG = mergeGeos(ribF), tyRib = carcass(RF - 0.004, WF, rimR);
    const wheels = [], hubG = mergeGeos([put(cylX(0.024, 0.024, WF * 0.3 + 0.07, 16), (WF * 0.3 - 0.07) / 2, 0, 0), put(cylX(0.04, 0.04, 0.012, 16), -WF * 0.32 + 0.012, 0, 0)]);
    for (let i = 0; i < 4; i++) {
      const frontW = i < 2, left = (i & 1) === 0, side = left ? -1 : 1, R = frontW ? RF : RR, HX = frontW ? HXF : HXR;
      const corner = new THREE.Group(); corner.position.set(side * HX, R - cgH, (frontW ? zF : zR) + zOff); rootG.add(corner);
      const flip = new THREE.Group(); if (left) flip.rotation.y = Math.PI; corner.add(flip);
      const spin = new THREE.Group(); flip.add(spin);
      const w = { corner, flip, spin, left, front: frontW, side, stock: [], pkg: [], knob: [] };
      if (frontW) {
        w.stock.push(add(spin, tyF, M.rubber, 0, 0, 0), add(spin, trF, M.rubber, 0, 0, 0));
        w.pkg.push(add(spin, tyRib, M.rubber, 0, 0, 0), add(spin, ribG, M.rubber, 0, 0, 0));
        rim(spin, WF);
        add(flip, cylX(0.075, 0.075, 0.008, 24), M.alu, -WF * 0.32, 0, 0);                       // (the brake disc)
        add(flip, rbox(0.03, 0.05, 0.04, 0.008), M.black, -WF * 0.36, 0.06, 0.03);              // (its caliper)
        add(flip, hubG, M.engine, 0, 0, 0);                                                     // (the hub from the knuckle out to the wheel)
      } else {
        w.stock.push(add(spin, TURBO ? slickR : tyR, M.rubber, 0, 0, 0)); (TURBO ? w.knob : w.stock).push(add(spin, trR, M.rubber, 0, 0, 0)); if (TURBO) w.knob.push(add(spin, tyR, M.rubber, 0, 0, 0));
        w.pkg.push(add(spin, tyP, M.rubber, 0, 0, 0), add(spin, padG, M.rubber, 0, 0, 0));
        rim(spin, WRr);
      }
      for (const m of w.pkg.concat(w.knob)) m.visible = false;
      wheels.push(w);
    }
    // ---------------------------------------------------------------- suspension
    // front: double A-arms from the frame to each knuckle, a red coil-over from the lower arm up to the frame
    for (const i of [0, 1]) {
      const sx = i === 0 ? -1 : 1, ax = sx * 0.13;
      for (const [y, oy] of [[0.3, -0.07], [0.46, 0.07]]) {
        link(M.frame, 0.013, V3(ax, y, zF - 0.1), { w: i, o: V3(-sx * 0.06, oy, 0) });
        link(M.frame, 0.013, V3(ax, y, zF + 0.1), { w: i, o: V3(-sx * 0.06, oy, 0) });
      }
      link(M.alu, 0.022, { w: i, o: V3(-sx * 0.06, -0.075, 0) }, { w: i, o: V3(-sx * 0.06, 0.075, 0) });   // (the knuckle)
      shock(V3(sx * 0.15, 0.68, zF - 0.03), { w: i, o: V3(-sx * 0.12, -0.04, 0) }, true, 0.02);
    }
    // back: the swingarm from its pivot to the axle, the axle tube, one shock in the middle, the chain on the left
    const piv = V3(0, 0.33, fz(0.62));
    for (const sx of [-1, 1]) link(M.frame, 0.024, V3(sx * 0.12, piv.y, piv.z), { w: [2, 3], t: 0.5, o: V3(sx * 0.13, 0.0, -0.02) });
    link(M.frame, 0.03, { w: 2, o: V3(-(WRr * 0.3 - 0.03), 0, 0) }, { w: 3, o: V3(WRr * 0.3 - 0.03, 0, 0) });   // (out to the hub faces)
    shock(V3(0, 0.68, fz(0.78)), { w: [2, 3], t: 0.5, o: V3(0, 0.07, -0.22) }, true, 0.024);
    link(M.black, 0.012, V3(-0.18, 0.4, fz(0.42)), { w: 2, o: V3(HXR - 0.18, 0.06, 0) });
    link(M.black, 0.012, V3(-0.18, 0.32, fz(0.42)), { w: 2, o: V3(HXR - 0.18, -0.06, 0) });
    const sprk = new THREE.Mesh(cylX(0.1, 0.1, 0.008, 28), M.alu); dyn.add(sprk);
    const rDisc = new THREE.Mesh(cylX(0.09, 0.09, 0.008, 28), M.alu); dyn.add(rDisc);
    // (the turbo drag quad's wheelie bar: off the axle, back to two small wheels)
    let wbar = null;
    if (TURBO) {
      wbar = new THREE.Group(); dyn.add(wbar);
      for (const sx of [-1, 1]) { tubeAB(wbar, V3(sx * 0.12, 0, 0), V3(sx * 0.22, -RR + 0.1, 0.95), 0.014, M.frame); add(wbar, cylX(0.04, 0.04, 0.03, 16), M.alu, sx * 0.22, -RR + 0.07, 0.95); }
      tubeAB(wbar, V3(-0.22, -RR + 0.1, 0.95), V3(0.22, -RR + 0.1, 0.95), 0.012, M.frame);
    }
    // the lamps' beams
    for (const sx of [-1, 1]) {
      const sl = new THREE.SpotLight(0xf2f4ff, 0, 60, 0.5, 0.45, 1.4);
      sl.position.copy(toRoot(V3(sx * 0.07, 0.56, zF - 0.42))); sl.target.position.copy(toRoot(V3(sx * 0.4, 0, zF - 30)));
      rootG.add(sl); rootG.add(sl.target); sl.visible = false; spots.push(sl);
    }

    // (detail helper: a ray onto everything built under root so far, in root's own frame - its parts' local matrices
    // multiplied down; d along an axis, (a, b) the other two coordinates)
    const _dRc = new THREE.Raycaster(), _dM = new THREE.Mesh(new THREE.BufferGeometry());
    function hbOn(root, d, a, b) {
      const o = d.x ? new THREE.Vector3(-12 * d.x, a, b) : d.y ? new THREE.Vector3(a, -12 * d.y, b) : new THREE.Vector3(a, b, -12 * d.z);
      _dRc.set(o, d.clone().normalize()); let best = null; const hs = [];
      const walk = (obj, m0) => { for (const c of obj.children) { if (!c.visible) continue; c.updateMatrix(); const m = m0.clone().multiply(c.matrix);
        const mt = c.material; if (c.isMesh && c.geometry && !(mt && !Array.isArray(mt) && mt.transparent && mt.opacity < 0.5)) { _dM.geometry = c.geometry; _dM.material = mt; _dM.matrixWorld.copy(m); hs.length = 0; _dM.raycast(_dRc, hs); for (const q of hs) if (q.face && (!best || q.distance < best.distance)) { best = q; best.M = m; } }
        walk(c, m); } };
      walk(root, new THREE.Matrix4()); if (!best) return null;
      const n = best.face.normal.clone().transformDirection(best.M); if (n.dot(d) > 0) n.negate(); return { p: best.point.clone(), n };
    }
    // detail: the fuel cap on the tank ahead of the seat (a knurled cap, its vent hose looped back to the steering boot)
    { const h = hbOn(body, V3(0, -1, 0), 0, fz(0.33)); if (h) { const g = [putN(new THREE.CylinderGeometry(0.034, 0.037, 0.018, 20), h.p, h.n, 0.007), putN(new THREE.CylinderGeometry(0.02, 0.024, 0.008, 16), h.p, h.n, 0.019)];
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, b = new THREE.BoxGeometry(0.006, 0.014, 0.006); b.translate(Math.cos(a) * 0.036, 0, Math.sin(a) * 0.036); g.push(putN(b, h.p, h.n, 0.008)); }
      g.push(put(wire([h.p.clone().addScaledVector(h.n, 0.022), h.p.clone().add(V3(0.004, 0.036, -0.04)), h.p.clone().add(V3(0.012, 0.012, -0.12)), V3(0.012, 0.775, fz(0.125))], 0.0035))); add(body, mergeGeos(g), M.black, 0, 0, 0); } }
    // the seat's piping: a welt round each side where the cover meets its skirt, and the pleats stitched across the top
    { const g = [], a = 0.36; for (const sx of [-1, 1]) { const p = []; for (let k = 0; k <= 14; k++) { const z = seatS[0].z + 0.015 + (seatS[5].z - seatS[0].z - 0.03) * k / 14; p.push(loftLine(seatS, z, sx > 0 ? a : Math.PI - a, sx > 0 ? a : Math.PI - a, 0.0005, 1)[0]); } g.push(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, 0.0035, 5, false))); }
      for (let k = 0; k < 7; k++) { const z = fz(0.62) + k * (Lb - 0.56) / 6; g.push(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loftLine(seatS, z, a, Math.PI - a, 0.0002, 14)), 18, 0.0026, 4, false))); }
      add(body, mergeGeos(g), M.trim = new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: 0.7 }), 0, 0, 0, 0, 0, 0, false); }
    // the plastics' fasteners: button-head screws in washers along the fenders' inner edges and down the side panels
    { const w = [], sc = [], pt = (h) => { if (!h) return; w.push(putN(new THREE.CylinderGeometry(0.0115, 0.0125, 0.003, 14), h.p, h.n, 0.001)); sc.push(putN(new THREE.CylinderGeometry(0.005, 0.0065, 0.004, 8), h.p, h.n, 0.004)); }, dn = V3(0, -1, 0);
      for (const sx of [-1, 1]) { for (const z of [zF - 0.2, zF - 0.02, zF + 0.14]) pt(hbOn(body, dn, sx * 0.235, z)); for (const z of [zRb - 0.06, zRb + 0.12, zRb + 0.27]) pt(hbOn(body, dn, sx * 0.21, z)); for (const [y, d] of [[0.7, 0.1], [0.745, 0.29], [0.6, 0.36]]) pt(hbOn(body, V3(-sx, 0, 0), y, fz(d))); }
      add(body, mergeGeos(w), M.black, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(sc), M.alu, 0, 0, 0, 0, 0, 0, false); }
    // the bars' plumbing: the front brake's reservoir on the right, the brake hose and the clutch and throttle cables
    // looping off the lever perches and in to the steering boot; the bar's crash pad
    { const boot = (x) => at(x, 0.785, fz(0.083)), g = [];
      for (const [sx, dx, h, r] of [[1, 0.018, 1.03, 0.0045], [1, 0.006, 1.0, 0.0035], [-1, -0.012, 1.025, 0.004]]) g.push(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(sx * 0.31, 1.012, fz(0.212)), at(sx * 0.24, h, fz(0.12)), at(sx * 0.12, h - 0.04, fz(0.055)), at(sx * 0.035, 0.88, fz(0.05)), boot(dx)]), 30, r, 6, false)));
      add(bars, mergeGeos(g), M.rubber, 0, 0, 0);
      add(bars, mergeGeos([put(bx(0.05, 0.026, 0.036, 0.006), ...at(0.285, 1.04, fz(0.205)).toArray()), put(bx(0.014, 0.03, 0.02, 0.003), ...at(0.29, 1.02, fz(0.205)).toArray())]), M.black, 0, 0, 0);
      const e = [put(bx(0.044, 0.004, 0.03, 0.0015), ...at(0.285, 1.055, fz(0.205)).toArray())]; for (const sx of [-1, 1]) for (const dz of [-0.016, 0.016]) e.push(put(new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 6), sx * 0.034, clampP.y + 0.019, clampP.z + dz)); add(bars, mergeGeos(e), M.chrome, 0, 0, 0); }
    if (SPORT) {
      // the 200's dune whip on its spring mount bolted to the left rear fender, an orange pennant sleeved over its top
      const h = hbOn(body, V3(0, -1, 0), -0.25, zRb + 0.3), p = h ? h.p : V3(-0.25, 0.71, zRb + 0.3), top = V3(p.x - 0.02, 2.3, p.z + 0.09);
      const mt = [put(new THREE.CylinderGeometry(0.02, 0.022, 0.008, 16), p.x, p.y + 0.003, p.z), put(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 8), p.x, p.y + 0.03, p.z)]; for (let k = 0; k < 6; k++) { const t = new THREE.TorusGeometry(0.0095, 0.0024, 5, 12); mt.push(put(t, p.x, p.y + 0.014 + k * 0.007, p.z, Math.PI / 2)); }
      tubeAB(body, V3(p.x, p.y + 0.045, p.z), top, 0.0045, new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.4 }));
      const fl = new THREE.Shape(); fl.moveTo(0, 0); fl.lineTo(0, 0.24); fl.lineTo(0.34, 0.12); fl.lineTo(0, 0);
      const fm = add(body, new THREE.ShapeGeometry(fl), new THREE.MeshStandardMaterial({ color: 0xff5a10, emissive: 0x401000, roughness: 0.6, side: THREE.DoubleSide }), top.x + 0.003, 2.04, top.z - 0.014, 0, -Math.PI / 2, 0, false); fm.rotation.x = 0;
      // the tow hitch: two drop bars off the rear subframe's ends to a plate behind the tail panel, the ball on its tongue
      for (const sx of [-1, 1]) mt.push(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(sx * 0.14, 0.64, fz(Lb + 0.09)), V3(sx * 0.105, 0.46, zRb + 0.25), V3(sx * 0.085, 0.41, zRb + 0.32), V3(sx * 0.045, 0.405, zRb + 0.43)], false, 'catmullrom', 0.2), 20, 0.012, 8, false)));
      add(body, mergeGeos([...mt, put(bx(0.13, 0.012, 0.09, 0.004), 0, 0.405, zRb + 0.43), put(bx(0.055, 0.014, 0.1, 0.004), 0, 0.405, zRb + 0.49)]), M.frame, 0, 0, 0);
      add(body, mergeGeos([put(new THREE.SphereGeometry(0.024, 16, 10), 0, 0.452, zRb + 0.515), put(new THREE.CylinderGeometry(0.012, 0.015, 0.025, 12), 0, 0.424, zRb + 0.515), put(new THREE.CylinderGeometry(0.017, 0.017, 0.012, 6), 0, 0.393, zRb + 0.515)]), M.chrome, 0, 0, 0);
    } else {
      // the race quads' tether kill switch: on the bar by the left perch, its cap pulled off by a red coiled cord to the
      // rider's wrist (it runs out along the bar to the grip)
      const s0 = at(-0.2, 1.0, fz(0.2)), k = []; add(bars, rbox(0.032, 0.03, 0.03, 0.006), M.black, s0.x, s0.y + 0.016, s0.z);
      for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * Math.PI * 2 * 11; k.push(V3(s0.x - t * 0.15 + 0, s0.y + 0.044 + Math.cos(a) * 0.007 + Math.sin(t * Math.PI) * 0.012 - t * 0.012, s0.z + 0.01 + t * 0.045 + Math.sin(a) * 0.007)); }
      const rd = new THREE.MeshStandardMaterial({ color: 0xd01818, roughness: 0.5 }); add(bars, mergeGeos([put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(k), 180, 0.0018, 4, false)), put(new THREE.CylinderGeometry(0.011, 0.012, 0.018, 14), s0.x, s0.y + 0.038, s0.z)]), rd, 0, 0, 0);
      // ...and their number plate: a blank white board on the front grab bar's struts, under the lamps
      add(body, rbox(0.19, 0.1, 0.006, 0.0025), new THREE.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.4 }), 0, 0.432, zF - 0.507, 0.1, 0, 0);
      const zb = []; for (const sx of [-1, 1]) { zb.push(put(new THREE.CylinderGeometry(0.007, 0.007, 0.004, 10), sx * 0.075, 0.392, zF - 0.5145, Math.PI / 2 + 0.1)); zb.push(put(new THREE.BoxGeometry(0.02, 0.1, 0.006), sx * 0.06, 0.425, zF - 0.501, 0.1)); } add(body, mergeGeos(zb), M.frame, 0, 0, 0);
    }
    // the engine's side: bolts round both covers, the shift lever under the left toe and the brake pedal under the right,
    // the plug's red lead off the head up to the coil on the frame, the kickstart folded against the right-hand cover
    { const g = [], ex = fz(0.32); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.2; g.push(put(cylX(0.006, 0.006, 0.008, 6), -0.181, 0.36 + Math.cos(a) * 0.095, ex + 0.06 + Math.sin(a) * 0.095)); g.push(put(cylX(0.005, 0.005, 0.008, 6), 0.176, 0.37 + Math.cos(a) * 0.077, ex + Math.sin(a) * 0.077)); }
      add(body, mergeGeos(g), M.chrome, 0, 0, 0, 0, 0, 0, false);
      const lv = (sx) => { const p = [V3(sx * 0.17, 0.33, fz(0.47)), V3(sx * 0.2, 0.335, fz(0.45)), V3(sx * 0.21, 0.35, fz(0.36)), V3(sx * 0.25, 0.355, fz(0.345))]; return put(wire(p, 0.006, 8)); };
      add(body, mergeGeos([lv(-1), lv(1), put(bx(0.05, 0.012, 0.04, 0.003), 0.262, 0.358, fz(0.345)), put(cylX(0.013, 0.013, 0.02, 12), -0.172, 0.33, fz(0.47)), put(cylX(0.013, 0.013, 0.02, 12), 0.172, 0.33, fz(0.47)), put(wire([V3(0.165, 0.42, fz(0.4)), V3(0.19, 0.43, fz(0.405)), V3(0.195, 0.52, fz(0.44)), V3(0.215, 0.525, fz(0.45))], 0.008, 8))]), M.alu, 0, 0, 0);
      add(body, cylX(0.011, 0.011, 0.045, 12), M.rubber, -0.262, 0.356, fz(0.344)); }
    // the tail lamps' black bezels with a ribbed lens each, the plate's screws and its little lamp
    { const g = [], q = []; for (const sx of [-1, 1]) { for (const dy of [-0.0205, 0.0205]) g.push(put(new THREE.BoxGeometry(0.08, 0.006, 0.024), sx * 0.1, 0.66 + dy, zRb + 0.431)); for (const dx of [-0.0375, 0.0375]) g.push(put(new THREE.BoxGeometry(0.006, 0.041, 0.024), sx * 0.1 + dx, 0.66, zRb + 0.431)); for (let k = -2; k <= 2; k++) q.push(put(new THREE.BoxGeometry(0.0025, 0.027, 0.003), sx * 0.1 + k * 0.011, 0.66, zRb + 0.441)); }
      g.push(put(bx(0.05, 0.016, 0.026, 0.004), 0, 0.603, zRb + 0.435)); add(body, mergeGeos(g), M.gloss, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(q), M.tail, 0, 0, 0, 0, 0, 0, false); }
    // the wheels: the valve stem, and on the race quads the beadlock ring's bolts round the outer lip
    { const vs = put(cylX(0.004, 0.005, 0.022, 8), 0, rimR * 0.83, 0), bl = []; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8 + 0.1; bl.push(put(cylX(0.0055, 0.0055, 0.008, 6), 0, Math.cos(a) * rimR * 0.985, Math.sin(a) * rimR * 0.985)); } const bg = RACE ? mergeGeos(bl) : null;
      for (const w of wheels) { const fx = (w.front ? WF : WRr) * 0.3; add(w.spin, vs, M.rubber, fx - 0.012, 0, 0); if (bg) add(w.spin, bg, M.chrome, fx + 0.006, 0, 0, 0, 0, 0, false); } }
    // ---------------------------------------------------------------- the rider: sat on the seat, feet on the pegs, hands
    // on the grips; the torso leans and the hips slide across the seat into a turn
    const rider = new THREE.Group(); body.add(rider); rider.userData.person = true;
    const hip = V3(0, 0.93, fz(0.78));
    const upper = new THREE.Group(); upper.position.copy(hip); rider.add(upper);
    const lean = 0.42;                        // (forward, from upright)
    // (a point on the upper body - y up the spine, z back - with the lean applied)
    const tor = (x, y, z) => V3(x, y * Math.cos(lean) + z * Math.sin(lean), -y * Math.sin(lean) + z * Math.cos(lean));
    { const torso = [[-0.04, 0.15, 0.1, 0.11], [0.1, 0.15, 0.1, 0.1], [0.26, 0.17, 0.11, 0.1], [0.4, 0.2, 0.1, 0.1], [0.48, 0.19, 0.08, 0.09], [0.54, 0.09, 0.05, 0.06]];
      const tg = loft(torso.map(([hh, w, dF, dB]) => ({ z: hh, w, yb: -dB, yt: dF, n: 2.6 })), 28); tg.rotateX(-Math.PI / 2); tg.rotateX(-lean);
      add(upper, tg, M.jacket, 0, 0, 0); }
    const neck = tor(0, 0.6, 0), hd = tor(0, 0.75, -0.015);
    add(upper, new THREE.CylinderGeometry(0.05, 0.055, 0.14, 14), M.jacket, neck.x, neck.y, neck.z, -lean, 0, 0);
    { const hm = add(upper, new THREE.SphereGeometry(0.14, 26, 18), M.helmet, hd.x, hd.y, hd.z); hm.scale.set(0.95, 1, 1.1);
      const vs = add(upper, new THREE.SphereGeometry(0.146, 26, 12, -Math.PI / 2 - 0.85, 1.7, 1.18, 0.55), M.visor, hd.x, hd.y, hd.z, 0, 0, 0, false); vs.scale.set(0.95, 1, 1.1);
      add(upper, new THREE.TorusGeometry(0.139, 0.005, 6, 32).scale(0.95, 1.1, 2.6), M.jacket, hd.x, hd.y - 0.005, hd.z, Math.PI / 2, 0, 0, false);   // (the goggles' strap)
      const pk = add(upper, rbox(0.17, 0.012, 0.1, 0.005), M.helmet, hd.x, hd.y + 0.07, hd.z - 0.13); pk.rotation.x = -0.2; }   // (the peak)
    const shoulder = (sx) => tor(sx * 0.19, 0.47, 0);
    for (const sx of [-1, 1]) { const s = shoulder(sx); add(upper, new THREE.SphereGeometry(0.058, 14, 10), M.jacket, s.x, s.y, s.z); }
    // legs: thigh down to the knee out by the tank, shin to the boot on the peg
    const knees = [];
    for (const sx of [-1, 1]) {
      const hp = V3(sx * 0.1, hip.y, hip.z), ank = V3(sx * 0.27 + sx * wide * 0.6, 0.38, fz(0.6));
      limb(rider, hp, ank, 0.44, 0.43, V3(sx * 0.5, 0.6, -1), 0.075, 0.056, 0.045, M.pants);
      knees.push([rider.children[rider.children.length - 1].position, sx]);
      const boot = add(rider, rbox(0.1, 0.12, 0.27, 0.035), M.boot, ank.x, ank.y - 0.04, ank.z - 0.06); boot.rotation.x = 0.1;
    }
    // (their gear: ribbed soles and three buckles on the boots, hard knee cups, a chest and back protector over the jersey
    // with its belt, the motocross helmet's chin bar)
    { const so = [], bk = [], rb = []; for (const sx of [-1, 1]) { const ax = sx * (0.27 + wide * 0.6), c = Math.cos(0.1), n = Math.sin(0.1), Q = (x, y, z) => [ax + x, 0.34 + y * c - z * n, fz(0.6) - 0.06 + y * n + z * c];
        so.push(put(bx(0.106, 0.018, 0.278, 0.006), ...Q(0, -0.056, 0), 0.1)); for (const dz of [-0.08, -0.03, 0.02]) bk.push(put(bx(0.108, 0.014, 0.018, 0.004), ...Q(0, 0.05 + dz * 0.02, dz + 0.02), 0.1), put(bx(0.012, 0.022, 0.026, 0.004), ...Q(sx * 0.052, 0.035, dz + 0.02), 0.1)); }
      for (const [p, sx] of knees) { const c = new THREE.SphereGeometry(0.06, 14, 7, 0, Math.PI * 2, 0, 1.15).toNonIndexed(); c.applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(sx * 0.25, 0.35, -1).normalize()), V3(1, 1, 1))); so.push(c); }
      add(rider, mergeGeos(so), M.black, 0, 0, 0); add(rider, mergeGeos(bk), M.trim, 0, 0, 0);
      const tg2 = [[0.16, 0.166, 0.116, 0.112], [0.3, 0.18, 0.122, 0.114], [0.41, 0.17, 0.112, 0.112], [0.45, 0.13, 0.1, 0.1]], pg = loft(tg2.map(([hh, w, dF, dB]) => ({ z: hh, w, yb: -dB, yt: dF, n: 3 })), 28); pg.rotateX(-Math.PI / 2); pg.rotateX(-lean); add(upper, pg, M.guard = new THREE.MeshPhysicalMaterial({ color: 0x3c4148, roughness: 0.4, clearcoat: 0.5 }), 0, 0, 0);
      for (const [hh, w, d] of [[0.2, 0.09, -0.12], [0.26, 0.1, -0.1235], [0.32, 0.1, -0.1235]]) { const p = tor(0, hh, d), q = tor(0, hh, -d - 0.006); rb.push(put(bx(w * 2, 0.016, 0.012, 0.004), p.x, p.y, p.z, -lean), put(bx(w * 1.2, 0.03, 0.012, 0.004), q.x, q.y, q.z, -lean)); }
      const bt = []; for (let k = 0; k <= 32; k++) { const a = k / 32 * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); bt.push(tor(0.153 * Math.sign(c) * Math.pow(Math.abs(c), 0.77), 0.055, 0.106 * Math.sign(sn) * Math.pow(Math.abs(sn), 0.77))); } rb.push(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bt, true), 40, 0.011, 6, true)));
      const ch = new THREE.TorusGeometry(0.1, 0.022, 10, 24, Math.PI); ch.rotateX(-Math.PI / 2); ch.scale(1, 1.7, 1.5); add(upper, ch, M.helmet, hd.x, hd.y - 0.072, hd.z - 0.01);
      for (let k = -1; k <= 1; k++) rb.push(put(bx(0.014, 0.03, 0.01, 0.003), hd.x + k * 0.026, hd.y - 0.072, hd.z - 0.189 + Math.abs(k) * 0.004)); add(upper, mergeGeos(rb), M.black, 0, 0, 0); }
    // arms: rods from the (leaning) shoulders to the grips, bent at the elbows - placed every frame
    const arms = [-1, 1].map((sx) => ({ sx, up: mkRod(M.jacket, 0.045), fo: mkRod(M.jacket, 0.038), elb: new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), M.jacket), hand: new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), M.black) }));
    for (const a of arms) for (const m of [a.up, a.fo, a.elb, a.hand]) m.userData.person = true;
    for (const a of arms) { a.elb.scale.setScalar(0.042); dyn.add(a.elb); dyn.add(a.hand); }
    // (the first-person eye: a touch back and up from the helmet's middle, so the bars and the dash are in view looking down)
    const eyeL = hd.clone().add(V3(0, 0.03, 0.12));
    const eye = toRoot(eyeL.clone().add(hip));

    // ---------------------------------------------------------------- per frame
    const _q = new THREE.Quaternion(), _sh = new THREE.Vector3(), _hand = new THREE.Vector3(), _pole = new THREE.Vector3(), _el = new THREE.Vector3(), _m4 = new THREE.Matrix4();
    let riderD = 0;
    function afterWheels() {
      // the bars turn about the raked column with the front wheels
      _q.setFromAxisAngle(axis, 0.5 * (wheels[0].corner.rotation.y + wheels[1].corner.rotation.y));
      bars.quaternion.copy(_q);
      for (const r of rods) { endPos(r.A, _a); endPos(r.B, _b); placeRod(r.m, _a, _b); }
      for (const s of shocks) {
        endPos(s.top, _a); endPos(s.bot, _b);
        _d.subVectors(_b, _a); const len = _d.length(); _d.normalize();
        const bl = Math.min(len * 0.55, 0.2);
        _e.copy(_a).addScaledVector(_d, bl); placeRod(s.body, _a, _e); placeRod(s.shaft, _e, _b);
        if (s.coil) placeRod(s.coil, _a.clone().addScaledVector(_d, 0.04), _b.clone().addScaledVector(_d, -0.03));
      }
      // the sprocket and the rear disc ride the axle
      const pl = wheels[2].corner.position, pr = wheels[3].corner.position;
      sprk.position.copy(pl).lerp(pr, 0.5 - 0.09 / HXR); rDisc.position.copy(pl).lerp(pr, 0.5 + 0.085 / HXR);          // (inboard of the tyres)
      if (wbar) wbar.position.copy(pl).lerp(pr, 0.5);
      // the arms: shoulder (where the leaning torso puts it) to the grip (where the turned bars put it), elbows out
      model.updateMatrixWorld(true);
      _m4.copy(rootG.matrixWorld).invert();
      for (const a of arms) {
        _sh.copy(shoulder(a.sx)); upper.localToWorld(_sh); _sh.applyMatrix4(_m4);
        _hand.copy(gripP(a.sx)); bars.localToWorld(_hand); _hand.applyMatrix4(_m4);
        const dd = _hand.clone().sub(_sh), len = Math.min(dd.length(), 0.6), dir = dd.normalize();
        const xx = len / 2, hh = Math.sqrt(Math.max(0, 0.3 * 0.3 - xx * xx));
        _pole.set(a.sx * 0.8, -0.4, 0.3); _pole.sub(dir.clone().multiplyScalar(_pole.dot(dir))).normalize();
        _el.copy(_sh).addScaledVector(dir, xx).addScaledVector(_pole, hh);
        placeRod(a.up, _sh, _el); placeRod(a.fo, _el, _hand); a.elb.position.copy(_el); a.hand.position.copy(_hand);
      }
    }
    // the rider hangs off the inside of a turn: hips across the seat, the upper body leaned in (riderD: the physics'
    // weight shift, m, + to the right)
    function setRider(speed, veh) {
      const d = veh && veh.riderD ? veh.riderD : 0;
      riderD += (d - riderD) * 0.3;
      rider.position.x = riderD * 0.35;
      upper.rotation.z = -riderD * 0.9;
    }
    function setPaint(name) { const c = PAINTS[name]; if (c !== undefined) M.paint.color.setHex(c); }
    function setLights(o) {
      M.tail.emissiveIntensity = o.brake ? 4 : (o.headlights ? 1.4 : 0.4);
      M.head.emissiveIntensity = o.headlights ? 3.5 : 0.25; M.amber.emissiveIntensity = o.headlights ? 1.4 : 0.3;
      for (const s of spots) { s.visible = !!o.headlights; s.intensity = o.headlights ? 140 : 0; }
    }
    function setTires(front, rear) {
      for (const w of wheels) {
        const t = w.front ? front : rear, pkg = t === 'atvRib' || t === 'atvPaddle';
        const kn = t === 'atvKnobR' && w.knob.length > 0;
        for (const m of w.stock) m.visible = !pkg && !kn; for (const m of w.pkg) m.visible = pkg; for (const m of w.knob) m.visible = kn;
      }
    }
    // cockpit view: the rider goes (the camera is in their helmet) - the arms too
    function setInteriorVisible(v, cp) { rider.visible = !cp; for (const a of arms) { a.up.visible = a.fo.visible = a.elb.visible = a.hand.visible = !cp; } }
    const noop = () => {};
    afterWheels();
    rootG.traverse((o) => { if (o.isMesh && o.material && o.material.transparent) o.castShadow = false; });
    return {
      root: rootG, model, exterior: model, interior: model, wheels, steerWheel: SW, eye,
      exhaustTips: tips, materials: M, headlights: spots, tailLens: [], mirrors: [],
      setPaint, setLights, setTires, setInteriorVisible, setTransmission: noop, drawCluster, drawScreen: noop, setChute: noop,
      afterWheels, setRider, variant: 'atv', cls: VER,
    };
  }

  root.HCAtv = { build };
})(typeof self !== 'undefined' ? self : this);
