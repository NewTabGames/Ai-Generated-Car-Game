/* Hellcat Drive — procedural desert racers: the trophy truck and the dune buggy.
   Trophy truck: a fiberglass pickup body on a tube chassis - long flat hood with its black vent, huge black fender flares
   over 39 in desert tyres on black beadlocks with red rings, a grille full of stacked LED light bars behind a tube guard,
   round headlamps, a roof bar of spotlights, a short cab with net-window openings (the driver in the cage behind them),
   two spares and a chase light on the tube cage over the bed; long-travel A-arms at the front and a 4-link solid axle at
   the back, with coil-overs and bypass shocks - all following the physics' ~30 in of wheel travel every frame.
   Dune buggy: a VW sand rail - a red tube frame on a diamond-plate floor, a roll cage with two lamps on top, two high-back
   buckets, the battery box on the nose, a VW beam front end on yellow coil-overs, trailing arms at the back, the engine
   hung out behind the transaxle (a 1600 VW, a built 2276 on dual Webers, or an LS V8), polished five-spoke wheels.
   Model space: origin on the ground under the wheelbase centre, +X right, +Y up, forward = -Z.
   Returns the same interface as HCCarModel.build, plus afterWheels() (the game calls it once the wheels are placed). */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  function build(THREE, opts) {
    opts = opts || {};
    const CAR = opts.car === 'buggy' ? 'buggy' : 'trophy', TT = CAR === 'trophy';
    const VER = opts.engine || (TT ? 'tt' : 'vw');
    const cgH = opts.cgHeight || (TT ? 0.86 : 0.5), zOff = opts.zOff || 0;
    const cgToFront = opts.cgToFront || (TT ? 1.716 : 1.426), cgToRear = opts.cgToRear || (TT ? 1.584 : 0.874);
    const L = cgToFront + cgToRear, zF = -L / 2, zR = L / 2;
    const RF = opts.wheelRadiusF || (TT ? 0.495 : 0.335), RR = opts.wheelRadiusR || (TT ? 0.495 : 0.367);
    const HXF = (opts.trackF || (TT ? 2.2 : 1.42)) / 2, HXR = (opts.trackR || (TT ? 2.2 : 1.5)) / 2;
    const PAINTS = (root.HCCarModel && root.HCCarModel.PAINTS) || {};
    const rootG = new THREE.Group(); rootG.name = CAR;
    const model = new THREE.Group(); model.position.set(0, -cgH, zOff); rootG.add(model);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const toRoot = (v) => v.clone().add(V3(0, -cgH, zOff));

    // ---------------------------------------------------------------- helpers
    function canvasTex(w, h, draw) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      draw(g, w, h);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = { canvas: c }; return t;
    }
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
    // (a bent tube through points, with a joint ball at each bend)
    const tubes = (parent, pts, r, mat) => { for (let i = 1; i < pts.length; i++) tubeAB(parent, pts[i - 1], pts[i], r, mat); for (let i = 1; i < pts.length - 1; i++) add(parent, new THREE.SphereGeometry(r, 10, 8), mat, pts[i].x, pts[i].y, pts[i].z); };
    const pipe = (parent, pts, r, mat, seg) => add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 12, r, seg || 12, false), mat, 0, 0, 0);
    // True 3D thick-walled hollow exhaust tip oriented along (pEnd - pStart) with rolled lip & unlit pitch-black bore
    let _exBoreMat = null, _exThroatMat = null;
    const addExhaustTip = (parent, pStart, pEnd, r, mat, flare) => {
      if (!_exBoreMat) {
        const c = document.createElement('canvas'); c.width = 64; c.height = 256;
        const g = c.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 256);
        grd.addColorStop(0.00, '#16181c'); grd.addColorStop(0.15, '#060608'); grd.addColorStop(0.40, '#010102'); grd.addColorStop(1.00, '#010102');
        g.fillStyle = grd; g.fillRect(0, 0, 64, 256);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
        _exBoreMat = new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide });
        _exThroatMat = new THREE.MeshBasicMaterial({ color: 0x010102 });
      }
      const dir = pEnd.clone().sub(pStart).normalize(), ro = r * (flare || 1.15), ri = ro * 0.86, len = r * 3.4;
      const pts = [[r, -len * 0.35], [ro, len * 0.55], [ro * 0.96, len * 0.63], [ri, len * 0.65]];
      const geo = new THREE.LatheGeometry(pts.map(([rr, yy]) => new THREE.Vector2(rr, yy)), 24);
      const bore = new THREE.CylinderGeometry(ri, r * 0.84, len * 0.92, 22, 1, true);
      const grp = new THREE.Group(); grp.position.copy(pEnd);
      grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      parent.add(grp);
      add(grp, geo, mat, 0, 0, 0);
      add(grp, new THREE.TorusGeometry((ro + ri) / 2, (ro - ri) * 0.55, 8, 24).rotateX(Math.PI / 2), mat, 0, len * 0.63, 0, 0, 0, 0, false);
      add(grp, bore, _exBoreMat, 0, len * 0.18, 0, 0, 0, 0, false);
      add(grp, new THREE.CircleGeometry(r * 0.84, 20).rotateX(-Math.PI / 2), _exThroatMat, 0, -len * 0.24, 0, 0, 0, 0, false);
      return pEnd.clone().addScaledVector(dir, len * 0.62);
    };
    const cylX = (r0, r1, len, seg, open) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24, 1, !!open); g.rotateZ(Math.PI / 2); return g; };
    const cylZ = (r0, r1, len, seg) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24); g.rotateX(Math.PI / 2); return g; };
    function latheX(pts, seg) {       // profile [[radius, x], ...] spun round the X axis
      const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg || 48);
      g.rotateZ(-Math.PI / 2); return g;
    }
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
    const rodG = (a, b, r, seg) => { const d = b.clone().sub(a), c = new THREE.CylinderGeometry(r, r, d.length(), seg || 8).toNonIndexed(); c.userData.sm = true; c.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1))); return c; };
    const wire = (pts, r, seg, n) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n || pts.length * 5, r, seg || 6, false));
    // (a coil spring n turns long, unit length and radius like the links so it squeezes with the travel: R, ln its real size)
    function coilGeo(R, ln, n, wr) { const pts = []; for (let k = 0; k <= n * 12; k++) { const a = k / 12 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * (R - wr), (k / (n * 12) - 0.5) * (ln - 2 * wr), Math.sin(a) * (R - wr))); }
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 11, wr, 5, false); g.scale(1 / R, 1 / ln, 1 / R); return g; }
    function smoothNormals(g, maxDeg) {
      const p = g.attributes.position, n = g.attributes.normal, cnt = p.count, cosMax = Math.cos(maxDeg * Math.PI / 180);
      const fn = new Float32Array(cnt * 3), groups = new Map();
      for (let i = 0; i < cnt; i++) {
        fn[i * 3] = n.getX(i); fn[i * 3 + 1] = n.getY(i); fn[i * 3 + 2] = n.getZ(i);
        const k = Math.round(p.getX(i) * 1000) + ',' + Math.round(p.getY(i) * 1000) + ',' + Math.round(p.getZ(i) * 1000);
        let l = groups.get(k); if (!l) groups.set(k, l = []); l.push(i);
      }
      for (const l of groups.values()) for (const i of l) {
        let x = 0, y = 0, z = 0;
        for (const j of l) { const d = fn[i * 3] * fn[j * 3] + fn[i * 3 + 1] * fn[j * 3 + 1] + fn[i * 3 + 2] * fn[j * 3 + 2]; if (d >= cosMax) { x += fn[j * 3]; y += fn[j * 3 + 1]; z += fn[j * 3 + 2]; } }
        const il = 1 / (Math.hypot(x, y, z) || 1); n.setXYZ(i, x * il, y * il, z * il);
      }
      n.needsUpdate = true;
    }
    // a (z, y) profile extruded across the vehicle from x0: depth + 2 bevels thick
    function alongX(shape, opt, x0) {
      const g = new THREE.ExtrudeGeometry(shape, opt);
      g.rotateY(Math.PI / 2); g.scale(1, 1, -1);
      const idx = g.index ? g.index.array : null;                  // (the mirror turned the faces inside out)
      if (idx) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
      else { const p = g.attributes.position, u = g.attributes.uv; for (let k = 0; k < p.count; k += 3) for (const a of [p, u]) { const sz = a.itemSize; for (let c = 0; c < sz; c++) { const t = a.array[(k + 1) * sz + c]; a.array[(k + 1) * sz + c] = a.array[(k + 2) * sz + c]; a.array[(k + 2) * sz + c] = t; } } }
      g.translate(x0 + (opt.bevelEnabled ? opt.bevelThickness : 0), 0, 0);
      g.computeVertexNormals();
      return g;
    }
    // livery UVs on the flat sides (normals along +-x): left side in the canvas' top half, right side in its bottom half,
    // mirrored (the artwork's front is at its left on both)
    function sideUVs(g, z0, z1, y0, y1) {
      const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const nx = n.getX(i); if (Math.abs(nx) < 0.7) continue;
        const u = (p.getZ(i) - z0) / (z1 - z0), v = clamp((p.getY(i) - y0) / (y1 - y0), 0, 1);
        if (nx < 0) uv.setXY(i, u, 0.5 + 0.5 * v); else uv.setXY(i, 1 - u, 0.5 * v);
      }
      uv.needsUpdate = true;
    }
    function rrect(sh, x0, y0, x1, y1, r) {
      sh.moveTo(x0 + r, y0); sh.lineTo(x1 - r, y0); sh.quadraticCurveTo(x1, y0, x1, y0 + r); sh.lineTo(x1, y1 - r); sh.quadraticCurveTo(x1, y1, x1 - r, y1);
      sh.lineTo(x0 + r, y1); sh.quadraticCurveTo(x0, y1, x0, y1 - r); sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0); return sh;
    }
    const hex = (c) => '#' + c.toString(16).padStart(6, '0');

    // ---------------------------------------------------------------- materials
    const paintHex = PAINTS[opts.paint] !== undefined ? PAINTS[opts.paint] : (TT ? 0xb3121a : 0xb01020);
    const M = {};
    M.paint = TT ? new THREE.MeshPhysicalMaterial({ color: paintHex, metalness: 0.15, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 })
      : new THREE.MeshPhysicalMaterial({ color: paintHex, metalness: 0.35, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.2 });   // (powder-coated tube)
    M.black = new THREE.MeshStandardMaterial({ color: 0x121213, roughness: 0.6, metalness: 0.2 });
    M.flare = new THREE.MeshStandardMaterial({ color: 0x151516, roughness: 0.55, metalness: 0.1 });
    M.gloss = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.25, metalness: 0.4 });
    M.chassis = new THREE.MeshStandardMaterial({ color: 0x3c3f44, roughness: 0.45, metalness: 0.6 });
    M.guard = new THREE.MeshStandardMaterial({ color: 0x8e9398, roughness: 0.35, metalness: 0.75 });
    M.cast = new THREE.MeshStandardMaterial({ color: 0x5d6066, roughness: 0.55, metalness: 0.7 });
    M.chrome = new THREE.MeshStandardMaterial({ color: 0xdcdcdc, roughness: 0.07, metalness: 1 });
    M.polish = new THREE.MeshStandardMaterial({ color: 0xe4e6ea, roughness: 0.14, metalness: 1 });
    M.alu = new THREE.MeshStandardMaterial({ color: 0xaeb2b8, roughness: 0.4, metalness: 0.85 });
    M.red = new THREE.MeshStandardMaterial({ color: 0xc81a1a, roughness: 0.3, metalness: 0.6 });
    M.yellow = new THREE.MeshStandardMaterial({ color: 0xf2c21b, roughness: 0.35, metalness: 0.4 });
    M.rubber = new THREE.MeshStandardMaterial({ color: 0x1c1a17, roughness: 0.93, metalness: 0 });
    M.seat = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.8 });
    M.seatIn = new THREE.MeshStandardMaterial({ color: 0x5b5f64, roughness: 0.85 });
    M.suit = new THREE.MeshStandardMaterial({ color: TT ? 0x1b1d22 : 0x2a3446, roughness: 0.8 });
    M.helmet = new THREE.MeshPhysicalMaterial({ color: TT ? 0xf2f2f2 : 0x1a1a1c, roughness: 0.25, clearcoat: 1 });
    M.visor = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.05, metalness: 0.8 });
    M.glass = new THREE.MeshPhysicalMaterial({ color: 0x0c1014, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.35, envMapIntensity: 2, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
    M.inner = new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.85, side: THREE.DoubleSide });
    M.head = new THREE.MeshStandardMaterial({ color: 0xe8eef4, emissive: 0xf4f8ff, emissiveIntensity: 0.15, roughness: 0.15, metalness: 0.6 });
    M.led = new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffd24a, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.3 });
    M.amber = new THREE.MeshStandardMaterial({ color: 0x8a4a06, emissive: 0xff8a10, emissiveIntensity: 0.3, roughness: 0.25 });
    M.tail = new THREE.MeshStandardMaterial({ color: 0x3a0306, emissive: 0xff1010, emissiveIntensity: 0.4, roughness: 0.25 });
    M.belt = new THREE.MeshStandardMaterial({ color: 0xa81418, roughness: 0.7 });
    const tips = [], spots = [], rods = [];
    let steerWheel = new THREE.Group(), eye = V3(0, 1, 0), driver = null, cabShell = null, repaint = () => {};
    const cockpit = new THREE.Group(); model.add(cockpit);

    // per-frame links (A-arms, shocks, trailing arms): ends fixed to the chassis (model space) or riding on a wheel /
    // between two wheels (root space, off the hub centres)
    const tubeUnit = new THREE.CylinderGeometry(1, 1, 1, 12);
    const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
    function placeRod(m, a, b) {
      _d.subVectors(b, a); const len = _d.length();
      m.position.addVectors(a, b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(_up, _d.multiplyScalar(1 / Math.max(len, 1e-6)));
      m.scale.set(m.userData.r, len, m.userData.r);
    }
    const dyn = new THREE.Group(); rootG.add(dyn);
    // ends: V3 in model space (chassis) or { w: i, o: V3 } (off wheel i's hub) or { w: [i, j], t, o } (along an axle)
    // or { arm: [end, end], t, o } (along a link, e.g. a shock's foot on an A-arm)
    function mkRod(mat, r) { const m = new THREE.Mesh(tubeUnit, mat); m.userData.r = r; m.castShadow = true; dyn.add(m); return m; }
    function link(mat, r, A, B) { const m = mkRod(mat, r); rods.push({ m, A, B }); return m; }
    const _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
    function endPos(e, out) {
      if (e.arm) { endPos(e.arm[0], _p1); endPos(e.arm[1], _p2); return out.copy(_p1).lerp(_p2, e.t).add(e.o); }
      if (e.isVector3) return out.copy(e).add(V3(0, -cgH, zOff));
      if (Array.isArray(e.w)) { const a = wheels[e.w[0]].corner.position, b = wheels[e.w[1]].corner.position; return out.copy(a).lerp(b, e.t).add(e.o); }
      // (turn: the end swings with the steered wheel - a tie rod's)
      return out.copy(wheels[e.w].corner.position).add(e.turn ? _p1.copy(e.o).applyAxisAngle(_up, wheels[e.w].corner.rotation.y) : e.o);
    }
    // a shock: body at the chassis end, shaft to the other end, a coil over it (optional), a reservoir cap
    function shock(top, bot, col, coil, rBody) {
      const s = { body: mkRod(M.polish, rBody || 0.035), shaft: mkRod(M.chrome, 0.014), coil: coil ? mkRod(col, (rBody || 0.035) + 0.022) : null, cap: mkRod(col, (rBody || 0.035) + 0.008), top, bot };
      if (s.coil) s.coil.geometry = coilUnit;
      else if (TT) s.body.geometry = bypassUnit;
      shocks.push(s); return s;
    }
    // (the coil-overs' springs; the bypass shocks' barrels with their bypass tubes down the outside, a clamp at each end)
    const coilUnit = TT ? coilGeo(0.062, 0.42, 9, 0.0085) : coilGeo(0.048, 0.3, 8, 0.0062);
    const bypassUnit = TT ? (() => { const g = [new THREE.CylinderGeometry(1, 1, 1, 14)]; for (const a of [0.4, 1.6, 2.8, 4.4]) g.push(put(new THREE.CylinderGeometry(0.24, 0.24, 0.6 + 0.08 * Math.sin(a * 3), 8), Math.cos(a) * 1.16, -0.05, Math.sin(a) * 1.16)); for (const y of [-0.42, 0.33]) g.push(put(new THREE.CylinderGeometry(1.42, 1.42, 0.035, 14), 0, y, 0)); return mergeGeos(g); })() : null;
    const shocks = [];

    // ---------------------------------------------------------------- wheels
    // tyre carcass: rounded sidewalls, flat tread; tread blocks merged into one geometry per tyre
    function carcass(R, W, rimR) {
      return latheX([[rimR + 0.005, -W * 0.46], [R - 0.08 * R, -W * 0.52], [R - 0.03 * R, -W * 0.49], [R - 0.004, -W * 0.4], [R - 0.004, W * 0.4],
        [R - 0.03 * R, W * 0.49], [R - 0.08 * R, W * 0.52], [rimR + 0.005, W * 0.46]], 56);
    }
    function blocks(R, W, N, rows, bh, dir) {        // rows: [[x offset / W, block width / W, block len (rad share), stagger]]
      const list = [];
      for (let k = 0; k < N; k++) for (const [ox, bw, bl, st] of rows) {
        const phi = (k + (st || 0)) * Math.PI * 2 / N, b = new THREE.BoxGeometry(bw * W, bh, 2 * Math.PI * R / N * bl);
        b.rotateY(dir * 0.18 * Math.sign(ox)); b.translate(ox * W, R + bh / 2 - 0.004, 0); b.rotateX(phi); list.push(b);
      }
      return mergeGeos(list);
    }
    const wheels = [];
    function makeWheels(buildWheel) {
      for (let i = 0; i < 4; i++) {
        const frontW = i < 2, left = (i & 1) === 0, side = left ? -1 : 1, R = frontW ? RF : RR, HX = frontW ? HXF : HXR;
        const corner = new THREE.Group(); corner.position.set(side * HX, R - cgH, (frontW ? zF : zR) + zOff); rootG.add(corner);
        const flip = new THREE.Group(); if (left) flip.rotation.y = Math.PI; corner.add(flip);
        const spin = new THREE.Group(); flip.add(spin);
        const w = { corner, flip, spin, left, front: frontW, side, stock: [], pkg: [], knob: [] };
        buildWheel(w, R);
        wheels.push(w);
      }
    }

    // ---------------------------------------------------------------- the dash display
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    const cTex = new THREE.CanvasTexture(cv); cTex.colorSpace = THREE.SRGBColorSpace;
    const cg = cv.getContext('2d', { willReadFrequently: true });
    const dashMat = new THREE.MeshBasicMaterial({ map: cTex, toneMapped: false });
    function drawCluster(t) {
      cg.fillStyle = '#07090b'; cg.fillRect(0, 0, 512, 256);
      const r = clamp(t.rpm / (t.redline || 7000), 0, 1.1);
      for (let k = 0; k < 16; k++) { cg.fillStyle = r > 0.2 + k * 0.05 ? (k < 10 ? '#29ff5a' : k < 13 ? '#ffd21a' : '#ff2a1a') : '#1b1f22'; cg.fillRect(12 + k * 31, 10, 26, 20); }
      cg.fillStyle = '#e8f0f4'; cg.font = 'bold 110px Arial'; cg.textAlign = 'left'; cg.textBaseline = 'middle'; cg.fillText(String(Math.round(t.speedMph)), 16, 130);
      cg.font = 'bold 30px Arial'; cg.fillStyle = '#8fb2c6'; cg.fillText('MPH', 20, 215); cg.fillText(Math.round(t.rpm) + ' RPM', 150, 215);
      cg.fillStyle = '#ffffff'; cg.font = 'bold 96px Arial'; cg.textAlign = 'right'; cg.fillText(t.gear.replace(/^[DM](?=\d)/, '') || 'N', 496, 130);
      cTex.needsUpdate = true;
    }
    // the driver: seated at (x, hip y, hip z), hands on a wheel at hand y / z
    function makeDriver(parent, x, hy, hz, handY, handZ, lean) {
      const g = new THREE.Group(); parent.add(g); g.userData.person = true;
      const ln = lean || 0, bz = Math.sin(ln);
      add(g, rbox(0.36, 0.52, 0.24, 0.09), M.suit, x, hy + 0.3, hz + 0.02 + 0.3 * bz, ln, 0, 0);
      const hd = V3(x, hy + 0.72, hz - 0.03 + 0.62 * bz);
      add(g, new THREE.SphereGeometry(0.14, 22, 16), M.helmet, hd.x, hd.y, hd.z);
      add(g, new THREE.SphereGeometry(0.143, 22, 12, -Math.PI / 2 - 0.85, 1.7, 1.25, 0.5), M.visor, hd.x, hd.y, hd.z, 0, 0, 0, false);
      // (the harness over the suit - two shoulder straps, the lap belt, the cam-lock buckle - and the neck collar)
      { const q = [], T = new THREE.Matrix4().compose(V3(x, hy + 0.3, hz + 0.02 + 0.3 * bz), new THREE.Quaternion().setFromEuler(new THREE.Euler(ln, 0, 0)), V3(1, 1, 1));
        for (const sx of [-1, 1]) q.push(put(bx(0.045, 0.47, 0.008, 0.002), sx * 0.075, 0.03, -0.121, 0, 0, sx * 0.13), put(bx(0.045, 0.008, 0.2, 0.002), sx * 0.105, 0.26, 0)); q.push(put(bx(0.3, 0.05, 0.01, 0.002), 0, -0.2, -0.121), put(new THREE.CylinderGeometry(0.075, 0.09, 0.05, 16), 0, 0.27, -0.01));
        for (const c of q) c.applyMatrix4(T); add(g, mergeGeos(q), M.belt, 0, 0, 0); const bk = put(cylZ(0.03, 0.03, 0.014, 14), 0, -0.19, -0.13); bk.applyMatrix4(T); add(g, bk, M.chrome, 0, 0, 0); }
      for (const sx of [-1, 1]) {
        const sh = V3(x + sx * 0.17, hy + 0.5, hz + 0.5 * bz), hand = V3(x + sx * 0.17, handY, handZ), el = V3(x + sx * 0.25, hy + 0.3, (hz + handZ) / 2 + 0.05);
        tubeAB(g, sh, el, 0.045, M.suit); tubeAB(g, el, hand, 0.04, M.suit);
        add(g, new THREE.SphereGeometry(0.042, 10, 8), M.black, hand.x, hand.y, hand.z);
        const kn = V3(x + sx * 0.1, hy + 0.1, hz - 0.45), ft = V3(x + sx * 0.1, hy - 0.2, hz - 0.8);
        tubeAB(g, V3(x + sx * 0.1, hy, hz), kn, 0.065, M.suit); tubeAB(g, kn, ft, 0.05, M.suit);
      }
      return { g, head: hd };
    }

    // ================================================================ TROPHY TRUCK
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
    function buildTrophy() {
      const HW = 0.98, CHW = 0.9;
      // body side profile: the grille face, the long hood rising to the cowl, the deck under the cab, the bed side and
      // the tail - its bottom edge (the rocker) lifted into arches over the wheels
      const archC = 0.52, archR = 0.68;
      const archY = (z) => { let y = 0.9; for (const za of [zF, zR]) { const d = z - za; if (Math.abs(d) < archR) y = Math.max(y, archC + Math.sqrt(archR * archR - d * d)); } return y; };
      const hoodY = (z) => 1.28 + (z + 2.5) * 0.08;
      const BZ0 = -2.95, BZ1 = 2.8, BY0 = 0.86, BY1 = 1.56;
      // (NZ: the nose, ~0.35 m ahead of the front tyres; the cab from the cowl CB0 to its back wall CB1 is open down to
      // the floor FL - its sides are the doors, below)
      const NZ = -2.48, CB0 = -0.95, CB1 = 0.45, FL = 1.0;
      const side = new THREE.Shape();
      const top = [[NZ + 0.05, 0.92], [NZ, 1.0], [NZ, 1.16], [NZ + 0.06, 1.26], [-2.1, hoodY(-2.1)], [-1.8, hoodY(-1.8)], [CB0, 1.42], [CB0 + 0.02, FL], [CB1, FL], [CB1 + 0.02, 1.5], [2.66, 1.5], [2.75, 1.46], [2.78, 1.2], [2.74, 0.95]];
      side.moveTo(top[0][0], top[0][1]);
      for (let i = 1; i < top.length; i++) side.lineTo(top[i][0], top[i][1]);
      for (let k = 0; k <= 120; k++) { const z = 2.74 - k * (2.74 - NZ - 0.05) / 120; side.lineTo(z, archY(z)); }
      // the livery: the paint, a black rocker band, a white swoosh on the door, sponsor-style stickers on the bed side
      const livTex = canvasTex(2048, 1024, () => {});
      const drawLivery = (paint) => {
        const P = hex(paint), c = livTex.userData.canvas, g = c.getContext('2d'), W = c.width, H = c.height / 2;
        const zx = (z) => (z - BZ0) / (BZ1 - BZ0) * W, yy = (y) => (1 - (y - BY0) / (BY1 - BY0)) * H;
        for (let s = 0; s < 2; s++) {
          g.save(); g.translate(0, s * H); if (s === 1) { g.translate(W, 0); g.scale(-1, 1); }
          g.fillStyle = P; g.fillRect(0, 0, W, H);
          // the rocker: black, with a thin white pinstripe on top of it
          g.fillStyle = '#0e0e0f'; g.fillRect(0, yy(1.02), W, H - yy(1.02));
          g.fillStyle = '#f2f2f2'; g.fillRect(0, yy(1.045), W, yy(1.02) - yy(1.045) - 3);
          // the swoosh: a white sweep from the front fender up across the door, outlined in black
          g.beginPath(); g.moveTo(zx(-2.2), yy(1.08)); g.bezierCurveTo(zx(-1.2), yy(1.1), zx(-0.6), yy(1.36), zx(0.4), yy(1.37));
          g.lineTo(zx(0.4), yy(1.31)); g.bezierCurveTo(zx(-0.5), yy(1.29), zx(-1.1), yy(1.1), zx(-2.2), yy(1.08)); g.closePath();
          g.fillStyle = '#f4f4f4'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#111'; g.stroke();
          // stickers along the bed side and the front fender (no brands: colored patches with lettering bars)
          let sd = 99 + s; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
          const cols = ['#f4f4f4', '#111111', '#ffd21a', '#1f4fd1', '#f2570f', '#2f9e44'];
          const sticker = (z0, y0, wz, hy) => {
            const x = zx(z0), y = yy(y0 + hy), w = zx(z0 + wz) - x, h = yy(y0) - y, c0 = cols[Math.floor(rnd() * cols.length)];
            g.fillStyle = '#111'; g.fillRect(x - 3, y - 3, w + 6, h + 6); g.fillStyle = c0; g.fillRect(x, y, w, h);
            g.fillStyle = c0 === '#111111' ? '#f4f4f4' : '#111'; g.fillRect(x + w * 0.12, y + h * 0.35, w * 0.76, h * 0.3);
          };
          for (let k = 0; k < 7; k++) sticker(0.75 + k * 0.23, 1.1, 0.19, 0.08);
          for (let k = 0; k < 5; k++) sticker(0.95 + k * 0.28, 1.21, 0.24, 0.09);
          for (let k = 0; k < 2; k++) sticker(-2.36 + k * 0.19, 1.12, 0.15, 0.07);
          g.restore();
        }
        livTex.needsUpdate = true;
      };
      M.livery = new THREE.MeshPhysicalMaterial({ map: livTex, metalness: 0.15, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 });
      drawLivery(paintHex);
      repaint = (c) => { drawLivery(c); };
      const body = new THREE.Group(); model.add(body);
      { const g = alongX(side, { depth: 2 * HW - 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.03, bevelSegments: 4, curveSegments: 12, steps: 1 }, -HW);
        sideUVs(g, BZ0, BZ1, BY0, BY1); smoothNormals(g, 32);
        const m = new THREE.Mesh(g, [M.livery, M.paint]); m.castShadow = true; m.receiveShadow = true; body.add(m); }
      // the doors: skins 10 cm thick flush with the sides, from the sill to the window line (the livery runs on across
      // them; their bevelled edges are the shut lines)
      { const d = new THREE.Shape(), e = 0.03;
        d.moveTo(CB0 + e, FL + e); d.lineTo(CB0 + e, 1.42 - e); d.lineTo(CB1 - e + 0.02, 1.42 - e); d.lineTo(CB1 - e + 0.02, FL + e); d.lineTo(CB0 + e, FL + e);
        for (const sx of [-1, 1]) {
          const g = alongX(d, { depth: 0.04, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 3, curveSegments: 4, steps: 1 }, sx < 0 ? -HW : HW - 0.1);
          sideUVs(g, BZ0, BZ1, BY0, BY1); smoothNormals(g, 32);
          const m = new THREE.Mesh(g, [M.livery, M.paint]); m.castShadow = true; m.receiveShadow = true; body.add(m);
        }
      }
      // fender flares: wide black arches standing out over the tyres
      for (const za of [zF, zR]) for (const sx of [-1, 1]) {
        const Ri = archR, Ro = archR + 0.14, sh = new THREE.Shape();
        sh.absarc(za, archC, Ro, 0.2, Math.PI - 0.2, false); sh.absarc(za, archC, Ri, Math.PI - 0.2, 0.2, true);
        const g = alongX(sh, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 26 }, sx < 0 ? -HW - 0.33 : HW - 0.03);
        smoothNormals(g, 40); add(body, g, M.flare, 0, 0, 0);
        // (the flare's top: a lip over the tyre from the body out to the flare's edge)
        const lip = new THREE.Shape(); lip.absarc(za, archC, Ri + 0.005, 0.35, Math.PI - 0.35, false); lip.absarc(za, archC, Ri - 0.03, Math.PI - 0.35, 0.35, true);
        add(body, alongX(lip, { depth: 0.36, bevelEnabled: false, curveSegments: 30 }, sx < 0 ? -HW - 0.33 : HW - 0.03), M.flare, 0, 0, 0);
      }
      // the cab: its sides with the big window openings (window nets, the driver behind them), the roof, the back
      // wall, the raked windshield; a number plate on each C-pillar
      const cabG = new THREE.Group(); body.add(cabG); cabShell = cabG;
      { const s = new THREE.Shape();
        s.moveTo(-0.95, 1.42); s.lineTo(-0.47, 1.97); s.quadraticCurveTo(-0.43, 2.03, -0.35, 2.03); s.lineTo(0.36, 2.03); s.quadraticCurveTo(0.44, 2.03, 0.45, 1.95); s.lineTo(0.47, 1.42); s.lineTo(-0.95, 1.42);
        const win = new THREE.Path(); win.moveTo(-0.74, 1.54); win.lineTo(0.08, 1.54); win.lineTo(0.08, 1.94); win.lineTo(-0.42, 1.94); win.lineTo(-0.74, 1.54); s.holes.push(win);
        for (const sx of [-1, 1]) { const g = alongX(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.025, bevelSegments: 2, curveSegments: 8 }, sx < 0 ? -CHW : CHW - 0.06); smoothNormals(g, 32); add(cabG, g, [M.paint, M.black], 0, 0, 0); }
        const rf = new THREE.Shape(); rf.moveTo(-0.47, 1.97); rf.quadraticCurveTo(-0.43, 2.03, -0.35, 2.03); rf.lineTo(0.36, 2.03); rf.quadraticCurveTo(0.44, 2.03, 0.45, 1.95);
        rf.lineTo(0.41, 1.95); rf.lineTo(0.36, 1.99); rf.lineTo(-0.35, 1.99); rf.lineTo(-0.44, 1.95); rf.lineTo(-0.47, 1.97);
        const rg = alongX(rf, { depth: 2 * CHW - 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 2, curveSegments: 8 }, -CHW); smoothNormals(rg, 32); add(cabG, rg, M.paint, 0, 0, 0);
        add(cabG, rbox(2 * CHW - 0.02, 0.55, 0.04, 0.015), M.paint, 0, 1.69, 0.44);
        add(cabG, new THREE.PlaneGeometry(1.1, 0.2), M.inner, 0, 1.85, 0.415, 0, 0, 0, false);                          // (the small back window)
        // windshield: raked 42 deg, a black frame round it
        const wsG = new THREE.Group(); wsG.position.set(0, 1.695, -0.71); wsG.rotation.x = 0.729; cabG.add(wsG);
        add(wsG, new THREE.PlaneGeometry(2 * CHW - 0.08, 0.72), M.glass, 0, 0, 0, 0, 0, 0, false);
        const fr = rrect(new THREE.Shape(), -CHW + 0.01, -0.38, CHW - 0.01, 0.38, 0.03); fr.holes.push(rrect(new THREE.Path(), -CHW + 0.06, -0.34, CHW - 0.06, 0.34, 0.03));
        add(wsG, new THREE.ExtrudeGeometry(fr, { depth: 0.02, bevelEnabled: false }), M.black, 0, 0, -0.01, 0, 0, 0, false);
        // inside: all dark - the floor at the sill, the door trims, the cab walls' insides (their window openings cut out
        // of them too), the firewall under the dash, the back wall, the headliner
        add(cabG, new THREE.PlaneGeometry(2 * HW - 0.2, CB1 - CB0), M.inner, 0, FL + 0.035, (CB0 + CB1) / 2, -Math.PI / 2, 0, false);
        for (const sx of [-1, 1]) {
          add(cabG, new THREE.PlaneGeometry(CB1 - CB0, 1.42 - FL), M.inner, sx * (HW - 0.103), (FL + 1.42) / 2, (CB0 + CB1) / 2, 0, Math.PI / 2, 0, false);
          const iw = new THREE.ShapeGeometry(s); iw.rotateY(-Math.PI / 2); add(cabG, iw, M.inner, sx * (CHW - 0.062), 0, 0, 0, 0, 0, false);
        }
        add(cabG, new THREE.PlaneGeometry(2 * HW - 0.2, 0.45), M.inner, 0, FL + 0.25, CB0 + 0.055, 0, 0, 0, false);
        add(cabG, new THREE.PlaneGeometry(2 * HW - 0.2, 0.96), M.inner, 0, FL + 0.5, CB1 - 0.04, 0, 0, 0, false);
        { const hl = [[-0.47, 1.912], [-0.35, 1.945], [0.36, 1.945], [0.44, 1.912]], pos = [], x = CHW - 0.06;
          for (let i = 0; i < hl.length - 1; i++) { const [z0, y0] = hl[i], [z1, y1] = hl[i + 1]; pos.push(-x, y0, z0, x, y0, z0, x, y1, z1, -x, y0, z0, x, y1, z1, -x, y1, z1); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); add(cabG, g, M.inner, 0, 0, 0, 0, 0, 0, false); }
        add(cabG, rbox(0.28, 0.16, 0.9, 0.04), M.inner, 0, FL + 0.11, -0.45);                                         // (the tunnel / console)
        tubeAB(cabG, V3(0, FL + 0.19, -0.35), V3(0, FL + 0.42, -0.3), 0.012, M.polish); add(cabG, new THREE.SphereGeometry(0.03, 12, 10), M.black, 0, FL + 0.43, -0.3);
        // window nets: a black grid in each opening
        const netTex = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#0c0c0c'; g.lineWidth = 5; for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(k * 16, 0); g.lineTo(k * 16, h); g.stroke(); g.beginPath(); g.moveTo(0, k * 16); g.lineTo(w, k * 16); g.stroke(); } });
        netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping; netTex.repeat.set(4, 2);
        const netMat = new THREE.MeshStandardMaterial({ map: netTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.8 });
        for (const sx of [-1, 1]) add(cabG, new THREE.PlaneGeometry(0.46, 0.34), netMat, sx * (CHW - 0.03), 1.73, -0.12, 0, Math.PI / 2, 0, false);
        // number plates on the C-pillars
        const numTex = canvasTex(256, 192, (g, w, h) => { g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = 'italic 900 150px Impact, "Arial Black", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('70', w / 2, h / 2 + 8); });
        const numMat = new THREE.MeshStandardMaterial({ map: numTex, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 });
        for (const sx of [-1, 1]) add(cabG, new THREE.PlaneGeometry(0.3, 0.24), numMat, sx * (CHW + 0.004), 1.78, 0.27, 0, sx * Math.PI / 2, 0, false);
      }
      // the hood's black vent panel with louvres
      { const y0 = hoodY(-1.6);
        const vp = add(body, rbox(0.9, 0.04, 1.25, 0.015), M.flare, 0, y0 + 0.045, -1.6); vp.rotation.x = -0.08;
        { const lv = []; for (let k = 0; k < 9; k++) { const z = -2.12 + k * 0.13; lv.push(put(bx(0.78, 0.035, 0.03, 0.008), 0, hoodY(z) + 0.075, z, -0.5)); } add(body, mergeGeos(lv), M.gloss, 0, 0, 0); }
        // (the hood pins at its four corners: a post through a scuff plate, a hairpin clip in it on a lanyard)
        { const pn = [], pl = []; for (const sx of [-1, 1]) for (const z of [-2.3, -1.08]) { const h = hbOn(body, V3(0, -1, 0), sx * 0.8, z); if (!h) continue; pl.push(putN(new THREE.CylinderGeometry(0.03, 0.032, 0.004, 18), h.p, h.n, 0.002)); pn.push(putN(new THREE.CylinderGeometry(0.0075, 0.0075, 0.045, 8), h.p, h.n, 0.02)); const c = put(new THREE.TorusGeometry(0.014, 0.0028, 5, 14, 5), 0.014, 0.028, 0, Math.PI / 2); pn.push(putN(c, h.p, h.n, 0)); pn.push(wire([h.p.clone().add(V3(0.026, 0.028, 0)), h.p.clone().add(V3(0.05, 0.008, 0.02)), h.p.clone().add(V3(0.055, 0.003, 0.07))], 0.002, 4, 8)); }
          add(body, mergeGeos(pl), M.alu, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(pn), M.chrome, 0, 0, 0, 0, 0, 0, false); }
        for (const sx of [-1, 1]) add(body, rbox(0.1, 0.03, 0.9, 0.01), M.black, sx * 0.62, hoodY(-1.7) + 0.04, -1.7);     // (hood pins)
      }
      // the grille: black mesh, three stacked LED light bars, a round headlamp each side, the tube guard in front
      const FZ = NZ - 0.045;
      { const meshTex = canvasTex(128, 32, (g, w, h) => { g.fillStyle = '#050506'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a2c30'; g.lineWidth = 2; for (let x = 0; x < w; x += 8) for (let y = 0; y < h; y += 8) { g.strokeRect(x + 1, y + 1, 6, 6); } });
        meshTex.wrapS = meshTex.wrapT = THREE.RepeatWrapping; meshTex.repeat.set(6, 2);
        add(body, new THREE.PlaneGeometry(1.86, 0.3), new THREE.MeshStandardMaterial({ map: meshTex, roughness: 0.6, metalness: 0.4 }), 0, 1.08, FZ + 0.012, 0, Math.PI, 0, false);
        const leds = [], hs = [];
        for (const [y, w] of [[1.17, 1.22], [1.095, 1.3], [1.02, 1.22]]) {
          add(body, rbox(w, 0.06, 0.07, 0.015), M.black, 0, y, FZ - 0.02);
          const n = Math.round(w / 0.07);
          for (let k = 0; k < n; k++) leds.push(put(new THREE.BoxGeometry(0.05, 0.035, 0.01), -w / 2 + 0.035 + k * (w - 0.07) / (n - 1), y, FZ - 0.058));
          for (const dy of [-0.024, 0.024]) hs.push(put(new THREE.BoxGeometry(w, 0.008, 0.016), 0, y + dy, FZ - 0.062)); for (const sx of [-1, 1]) hs.push(put(new THREE.BoxGeometry(0.02, 0.1, 0.05), sx * (w / 2 + 0.008), 1.095, FZ - 0.012));
        }
        add(body, mergeGeos(leds), M.led, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(hs), M.black, 0, 0, 0, 0, 0, 0, false);     // (the bars' lit cells, their bezels and end brackets)
        for (const sx of [-1, 1]) {
          add(body, cylZ(0.075, 0.075, 0.08, 24), M.black, sx * 0.83, 1.12, FZ - 0.02);
          add(body, new THREE.CircleGeometry(0.06, 24), M.head, sx * 0.83, 1.12, FZ - 0.062, 0, Math.PI, 0, false);
          add(body, cylZ(0.045, 0.045, 0.06, 20), M.black, sx * 0.83, 0.99, FZ - 0.01);
          add(body, new THREE.CircleGeometry(0.035, 20), M.head, sx * 0.83, 0.99, FZ - 0.042, 0, Math.PI, 0, false);
        }
        // (the headlamps' chrome bezels, a bulb shield and three stone bars across each lens)
        { const g = []; for (const sx of [-1, 1]) for (const [y, R, z] of [[1.12, 0.062, FZ - 0.063], [0.99, 0.037, FZ - 0.043]]) { g.push(put(new THREE.TorusGeometry(R, 0.008, 5, 20), sx * 0.83, y, z), put(cylZ(R * 0.24, R * 0.3, 0.012, 14), sx * 0.83, y, z - 0.003)); for (const o of [-0.42, 0, 0.42]) g.push(put(new THREE.BoxGeometry(2 * R * Math.sqrt(1 - o * o), 0.003, 0.005), sx * 0.83, y + o * R, z - 0.003)); }
          add(body, mergeGeos(g), M.chrome, 0, 0, 0, 0, 0, 0, false); }
        const T = (a, b) => tubeAB(body, a, b, 0.02, M.guard);
        T(V3(-0.72, 1.24, FZ - 0.1), V3(0.72, 1.24, FZ - 0.1)); T(V3(-0.72, 0.94, FZ - 0.1), V3(0.72, 0.94, FZ - 0.1));
        for (const x of [-0.72, -0.36, 0, 0.36, 0.72]) T(V3(x, 0.94, FZ - 0.1), V3(x, 1.24, FZ - 0.1));
        for (const sx of [-1, 1]) T(V3(sx * 0.72, 1.24, FZ - 0.1), V3(sx * 0.62, 1.3, FZ + 0.15));
        // the front bumper tube and the skid plate under it
        tubes(body, [V3(-0.9, 0.95, FZ + 0.05), V3(-0.75, 0.84, FZ - 0.12), V3(0.75, 0.84, FZ - 0.12), V3(0.9, 0.95, FZ + 0.05)], 0.035, M.black);
        const sk = add(body, rbox(1.3, 0.02, 0.5, 0.01), M.alu, 0, 0.82, FZ + 0.26); sk.rotation.x = 0.35;
      }
      // the roof bar: eight round spotlights on a black bar over the windshield
      { add(cabG, rbox(1.66, 0.06, 0.08, 0.02), M.black, 0, 2.14, -0.3);
        for (const sx of [-1, 1]) tubeAB(cabG, V3(sx * 0.72, 2.03, -0.1), V3(sx * 0.72, 2.12, -0.28), 0.018, M.black);
        for (let k = 0; k < 8; k++) { const x = -0.735 + k * 0.21; add(cabG, cylZ(0.085, 0.075, 0.1, 22), M.black, x, 2.2, -0.34); add(cabG, new THREE.CircleGeometry(0.07, 22), M.head, x, 2.2, -0.392, 0, Math.PI, 0, false); }
        // (their chrome bezels and stone guards - two bars up and two across each lens - the yokes and the loom behind them)
        const rg = [], sg = []; for (let k = 0; k < 8; k++) { const x = -0.735 + k * 0.21; rg.push(put(new THREE.TorusGeometry(0.073, 0.0075, 5, 20), x, 2.2, -0.393)); for (const o of [-0.026, 0.026]) { sg.push(put(new THREE.BoxGeometry(0.005, 0.136, 0.005), x + o, 2.2, -0.4)); sg.push(put(new THREE.BoxGeometry(0.136, 0.005, 0.005), x, 2.2 + o, -0.4)); } for (const sx of [-1, 1]) sg.push(put(new THREE.BoxGeometry(0.006, 0.075, 0.03), x + sx * 0.088, 2.18, -0.33)); sg.push(wire([V3(x, 2.2, -0.29), V3(x, 2.17, -0.255), V3(x + 0.03, 2.145, -0.255)], 0.006, 5, 8)); }
        sg.push(rodG(V3(-0.76, 2.145, -0.255), V3(0.8, 2.145, -0.255), 0.009)); add(cabG, mergeGeos(rg), M.chrome, 0, 0, 0, 0, 0, 0, false); add(cabG, mergeGeos(sg), M.black, 0, 0, 0, 0, 0, 0, false);
      }
      // over the bed: the tube cage, two spares stacked flat, the fuel cell, the chase light; the tail
      { const T = (pts, r) => tubes(body, pts, r || 0.028, M.black);
        for (const sx of [-1, 1]) T([V3(sx * 0.82, 2.0, 0.42), V3(sx * 0.82, 1.95, 1.55), V3(sx * 0.86, 1.52, 2.62)]);
        T([V3(-0.82, 1.95, 1.55), V3(0.82, 1.95, 1.55)]); T([V3(-0.86, 1.52, 2.62), V3(0.86, 1.52, 2.62)]);
        add(body, rbox(0.9, 0.16, 0.5, 0.04), M.black, 0, 1.6, 0.78);                                                    // fuel cell
        const spT = carcass(0.49, 0.33, 0.22); spT.rotateZ(Math.PI / 2);
        for (const y of [1.67, 2.02]) { add(body, spT, M.rubber, 0, y, 2.11); add(body, cylZ(0.2, 0.2, 0.3, 24).rotateX(Math.PI / 2), M.black, 0, y, 2.11); }
        add(body, rbox(0.06, 0.72, 0.06, 0.02), M.black, 0, 1.86, 2.11);
        add(body, rbox(0.3, 0.1, 0.12, 0.03), M.amber, 0, 2.025, 1.54, 0, 0, 0, false);                                   // chase light
        add(body, rbox(1.6, 0.36, 0.03, 0.02), M.black, 0, 1.15, 2.825);
        for (const sx of [-1, 1]) { add(body, rbox(0.2, 0.06, 0.02, 0.01), M.tail, sx * 0.62, 1.3, 2.845, 0, 0, 0, false); }
        for (const sx of [-1, 1]) { const a = V3(sx * 0.42, 0.79, 2.3), b = V3(sx * 0.46, 0.8, 2.86); pipe(body, [V3(sx * 0.3, 0.78, 1.2), a, b], 0.05, M.polish); const out = addExhaustTip(body, a, b, 0.05, M.polish, 1.16); tips.push(toRoot(out)); }
      }
      // the chassis under it: rails, the front and rear hoops the suspension hangs from, a skid plate
      { const T = (a, b, r) => tubeAB(model, a, b, r || 0.04, M.chassis);
        for (const sx of [-1, 1]) { T(V3(sx * 0.42, 0.8, NZ + 0.2), V3(sx * 0.42, 0.78, 2.6)); T(V3(sx * 0.42, 0.8, zF), V3(sx * 0.62, 1.38, zF)); T(V3(sx * 0.42, 0.8, zR - 0.25), V3(sx * 0.62, 1.48, zR - 0.25)); }
        for (const z of [NZ + 0.2, zF, -0.4, zR - 0.25, 2.6]) T(V3(-0.42, 0.8, z), V3(0.42, 0.8, z));
        T(V3(-0.62, 1.38, zF), V3(0.62, 1.38, zF)); T(V3(-0.62, 1.48, zR - 0.25), V3(0.62, 1.48, zR - 0.25));
        add(model, rbox(0.95, 0.02, 1.8, 0.01), M.alu, 0, 0.74, -1.2);
      }
      // detail: the roof's cab-air scoop (a wedge, its mouth meshed, just behind the lamp bar), a radio whip each side of it
      { const sc = new THREE.Shape(); sc.moveTo(0.34, 0); sc.lineTo(0.34, 0.015); sc.lineTo(0.02, 0.115); sc.lineTo(-0.1, 0.12); sc.lineTo(-0.1, 0); sc.lineTo(0.34, 0);
        const h = hbOn(cabG, V3(0, -1, 0), 0, 0.05), y = (h ? h.p.y : 2.05) - 0.008; add(cabG, alongX(sc, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.01, bevelSegments: 2, curveSegments: 4 }, -0.215), M.flare, 0, y, 0);
        const g = []; add(cabG, rbox(0.38, 0.085, 0.012, 0.005), M.gloss, 0, y + 0.062, -0.112); for (let k = 0; k < 4; k++) g.push(put(new THREE.BoxGeometry(0.37, 0.006, 0.01), 0, y + 0.032 + k * 0.02, -0.12)); for (let k = 0; k < 5; k++) g.push(put(new THREE.BoxGeometry(0.006, 0.08, 0.01), -0.15 + k * 0.075, y + 0.062, -0.12)); add(cabG, mergeGeos(g), M.guard, 0, 0, 0, 0, 0, 0, false);
        const wh = []; for (const sx of [-1, 1]) { const a = hbOn(cabG, V3(0, -1, 0), sx * 0.55, 0.3); if (!a) continue; wh.push(put(new THREE.CylinderGeometry(0.02, 0.026, 0.03, 12), a.p.x, a.p.y + 0.013, a.p.z), put(new THREE.CylinderGeometry(0.009, 0.012, 0.07, 10), a.p.x, a.p.y + 0.06, a.p.z), rodG(a.p.clone().add(V3(0, 0.08, 0)), a.p.clone().add(V3(0, 1.1, 0.12)), 0.0035, 6)); } add(cabG, mergeGeos(wh), M.black, 0, 0, 0); }
      // the mirrors: a pod on two stays off each A-pillar, the glass facing back at the driver
      { const g = [], q = []; for (const sx of [-1, 1]) { const p = V3(sx * (CHW + 0.17), 1.74, -0.76); for (const [y, z] of [[1.7, -0.71], [1.79, -0.635]]) g.push(rodG(V3(sx * (CHW - 0.012), y, z), p.clone().add(V3(-sx * 0.04, (y - 1.74) * 0.5, 0)), 0.009)); g.push(put(bx(0.13, 0.15, 0.05, 0.022), p.x, p.y, p.z, 0, sx * 0.25)); q.push(put(bx(0.108, 0.126, 0.006, 0.003), p.x + sx * 0.0055, p.y, p.z + 0.0235, 0, sx * 0.25)); }
        add(cabG, mergeGeos(g), M.black, 0, 0, 0); add(cabG, mergeGeos(q), M.chrome, 0, 0, 0, 0, 0, 0, false); }
      // recovery points: a red bow shackle through a plate at each end, the front pair on the bumper tube, the rear on the tail
      { const red = [], pl = []; const sh = (x, y, z, d) => { pl.push(put(bx(0.02, 0.07, 0.09, 0.006), x, y, z)); red.push(put(new THREE.TorusGeometry(0.034, 0.0095, 6, 12, Math.PI * 1.35), x, y - 0.02, z + d * 0.05, 0, Math.PI / 2, -Math.PI * 0.175 + (d < 0 ? 0 : 0)), put(cylX(0.009, 0.009, 0.075, 10), x, y - 0.005, z + d * 0.026)); };
        for (const sx of [-1, 1]) { sh(sx * 0.45, 0.835, FZ - 0.17, -1); sh(sx * 0.68, 0.93, 2.79, 1); } add(body, mergeGeos(red), M.red, 0, 0, 0); add(body, mergeGeos(pl), M.guard, 0, 0, 0); }
      // the bed side: the dry-break filler low behind the door, quarter-turn fasteners along the panels' top edges and the
      // flares' screws; the doors' strap hinges and flush paddle latches
      { const al = [], bk = [], sc = [], cap = new THREE.CylinderGeometry(0.011, 0.012, 0.004, 7); const on = (sx, y, z) => hbOn(body, V3(-sx, 0, 0), y, z);
        { const h = on(1, 1.33, 0.66); if (h) { al.push(putN(new THREE.CylinderGeometry(0.062, 0.066, 0.012, 24), h.p, h.n, 0.005), putN(new THREE.CylinderGeometry(0.036, 0.04, 0.03, 20), h.p, h.n, 0.02)); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, b = new THREE.CylinderGeometry(0.006, 0.006, 0.006, 6); b.translate(Math.cos(a) * 0.052, 0.013, Math.sin(a) * 0.052); sc.push(putN(b, h.p, h.n, 0)); } bk.push(putN(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 18), h.p, h.n, 0.036)); } }
        for (const sx of [-1, 1]) {
          for (let k = 0; k < 9; k++) { const h = on(sx, 1.435, 0.58 + k * 0.25); if (h && Math.abs(h.p.x) < 1.05) sc.push(putN(cap, h.p, h.n, 0.001)); }
          for (let k = 0; k < 6; k++) { const h = on(sx, 1.27, -2.28 + k * 0.22); if (h && Math.abs(h.p.x) < 1.05) sc.push(putN(cap, h.p, h.n, 0.001)); }
          for (const za of [zF, zR]) for (let k = 0; k < 9; k++) { const a = 0.42 + k * (Math.PI - 0.84) / 8, R = archR + 0.07; sc.push(put(cylX(0.012, 0.012, 0.006, 6), sx * (HW + 0.331), archC + Math.sin(a) * R, za + Math.cos(a) * R)); }
          for (const y of [1.12, 1.32]) bk.push(put(bx(0.012, 0.035, 0.12, 0.004), sx * (HW + 0.003), y, CB0 + 0.075), put(new THREE.CylinderGeometry(0.01, 0.01, 0.05, 10), sx * (HW + 0.008), y, CB0 + 0.02));
          bk.push(put(bx(0.008, 0.05, 0.13, 0.004), sx * (HW + 0.001), 1.31, CB1 - 0.12)); al.push(put(bx(0.012, 0.024, 0.09, 0.005), sx * (HW + 0.006), 1.314, CB1 - 0.125));
          // (a rubber mud flap hung off each rear flare's trailing edge)
          bk.push(put(bx(0.3, 0.34, 0.012, 0.004), sx * (HW + 0.15), 0.53, zR + 0.745, 0.06));
        }
        add(body, mergeGeos(al), M.alu, 0, 0, 0); add(body, mergeGeos(bk), M.black, 0, 0, 0); add(body, mergeGeos(sc), M.guard, 0, 0, 0, 0, 0, 0, false); }
      // the tail: louvres through its black panel (the bed's hot air out), the lamps' bezels and ribbed lenses, two latches
      { const g = [], t = [], l = []; for (let k = 0; k < 6; k++) g.push(put(bx(1.0, 0.026, 0.02, 0.005), 0, 1.045 + k * 0.04, 2.845, 0.5)); for (const sx of [-1, 1]) { for (const dy of [-0.034, 0.034]) g.push(put(new THREE.BoxGeometry(0.22, 0.01, 0.026), sx * 0.62, 1.3 + dy, 2.846)); for (const dx of [-0.105, 0.105]) g.push(put(new THREE.BoxGeometry(0.01, 0.078, 0.026), sx * 0.62 + dx, 1.3, 2.846)); for (let k = -4; k <= 4; k++) t.push(put(new THREE.BoxGeometry(0.004, 0.05, 0.005), sx * 0.62 + k * 0.021, 1.3, 2.856)); l.push(put(bx(0.07, 0.03, 0.02, 0.006), sx * 0.66, 1.1, 2.848), put(cylZ(0.012, 0.012, 0.03, 10), sx * 0.66, 1.1, 2.855)); }
        add(body, mergeGeos(g), M.gloss, 0, 0, 0); add(body, mergeGeos(t), M.tail, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(l), M.alu, 0, 0, 0); }
      // the bed: the radiator stood up behind the fuel cell with its two fans, the cell's bolted lid, filler and braided lines,
      // the spares' beadlock rings and the ratchet straps crossed over them
      { const rad = new THREE.Group(); rad.position.set(0, 1.68, 1.22); rad.rotation.x = -0.3; body.add(rad); const fr = [], co = [], fn = [];
        add(rad, rbox(1.1, 0.34, 0.06, 0.012), M.alu, 0, 0, 0); for (const sx of [-1, 1]) for (const f of [-1, 1]) { void f; fr.push(put(new THREE.TorusGeometry(0.145, 0.012, 5, 22), sx * 0.27, 0, 0.04)); }
        for (let k = 0; k < 16; k++) co.push(put(new THREE.BoxGeometry(1.0, 0.008, 0.008), 0, -0.145 + k * 0.0193, -0.031)); for (const sx of [-1, 1]) { fr.push(put(cylZ(0.04, 0.045, 0.03, 16), sx * 0.27, 0, 0.045)); for (let k = 0; k < 6; k++) { const b = new THREE.BoxGeometry(0.034, 0.12, 0.004); b.rotateY(0.6); b.translate(0, 0.085, 0); fn.push(put(b, sx * 0.27, 0, 0.042, 0, 0, k * Math.PI / 3)); } for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.785; fr.push(put(new THREE.BoxGeometry(0.15, 0.008, 0.008), sx * 0.27 + Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.058, 0, 0, a)); } }
        add(rad, mergeGeos([...fr, ...co, ...fn]), M.black, 0, 0, 0);
        const g = [], q = []; for (const sx of [-1, 1]) q.push(wire([V3(sx * 0.48, 1.8, 1.17), V3(sx * 0.5, 1.82, 1.0), V3(sx * 0.56, 1.74, 0.7), V3(sx * 0.58, 1.72, 0.45)], 0.022, 8, 18));       // (its hoses through the cab's back wall)
        g.push(put(bx(0.5, 0.012, 0.3, 0.005), 0, 1.684, 0.78), put(new THREE.CylinderGeometry(0.05, 0.055, 0.03, 20), -0.12, 1.7, 0.78)); for (let k = 0; k < 6; k++) for (const sz of [-1, 1]) g.push(put(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 6), -0.225 + k * 0.09, 1.693, 0.78 + sz * 0.135));
        for (const sx of [-1, 1]) q.push(put(bx(0.05, 0.172, 0.512, 0.005), sx * 0.34, 1.6, 0.78)); q.push(put(new THREE.CylinderGeometry(0.04, 0.042, 0.02, 14), -0.12, 1.722, 0.78)); for (const x of [0.08, 0.14]) q.push(wire([V3(x, 1.69, 0.78), V3(x, 1.75, 0.76), V3(x + 0.03, 1.74, 0.66), V3(x + 0.05, 1.66, 0.46)], 0.009, 6, 16));
        const rr = [], cr = []; for (const y of [1.8, 2.165]) rr.push(put(new THREE.TorusGeometry(0.21, 0.018, 6, 32), 0, y, 1.95, Math.PI / 2)); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; g.push(put(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 6), Math.cos(a) * 0.21, 2.182, 1.95 + Math.sin(a) * 0.21)); }
        for (const a of [0.78, -0.78]) { const p = []; for (const [d, y] of [[-0.62, 1.5], [-0.504, 2.12], [-0.482, 2.178], [-0.445, 2.2], [0, 2.206], [0.445, 2.2], [0.482, 2.178], [0.504, 2.12], [0.62, 1.5]]) p.push([d, y]); for (let k = 1; k < p.length; k++) { const [d0, y0] = p[k - 1], [d1, y1] = p[k], ln = Math.hypot(d1 - d0, y1 - y0), b = new THREE.BoxGeometry(ln + 0.004, 0.005, 0.05); b.rotateZ(Math.atan2(y1 - y0, d1 - d0)); b.translate((d0 + d1) / 2, (y0 + y1) / 2, 0); cr.push(put(b, 0, 0, 1.95, 0, a, 0)); } for (const d of [-0.62, 0.62]) { const b = rbox(0.05, 0.03, 0.07, 0.006); b.translate(d, 1.51, 0); g.push(put(b, 0, 0, 1.95, 0, a, 0)); } }
        add(body, mergeGeos(g), M.alu, 0, 0, 0); add(body, mergeGeos(q), M.black, 0, 0, 0); add(body, mergeGeos(rr), M.red, 0, 0, 0); add(body, mergeGeos(cr), M.yellowStrap || (M.yellowStrap = new THREE.MeshStandardMaterial({ color: 0xd9a514, roughness: 0.75 })), 0, 0, 0); }
      // under it: the gearbox and transfer case, the skid plate's countersunk bolts, the steering rack on its brackets
      { const g = [], b = []; g.push(put(bx(0.3, 0.2, 0.75, 0.05), 0, 0.86, 0.02), put(cylZ(0.08, 0.1, 0.16, 18), 0, 0.85, 0.44), put(cylX(0.032, 0.032, 0.72, 16), 0, 0.86, zF + 0.2)); for (const sx of [-1, 1]) g.push(put(bx(0.05, 0.1, 0.07, 0.01), sx * 0.34, 0.82, zF + 0.2)); if (VER === 'awd') g.push(put(new THREE.SphereGeometry(0.13, 16, 12), 0, 0.86, zF)); add(model, mergeGeos(g), M.cast, 0, 0, 0);
        for (const sx of [-1, 1]) for (let k = 0; k < 7; k++) b.push(put(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 6), sx * 0.44, 0.7285, -2.02 + k * 0.27)); add(model, mergeGeos(b), M.chrome, 0, 0, 0, 0, 0, 0, false); }
      // inside: two race seats, the cage, the wheel and the dash; the driver on the left
      { for (const sx of [-1, 1]) {
          add(cockpit, rbox(0.46, 0.1, 0.5, 0.04), M.seat, sx * 0.42, 1.06, 0.05);
          add(cockpit, rbox(0.46, 0.8, 0.1, 0.05), M.seat, sx * 0.42, 1.46, 0.33, 0.15, 0, 0);
          for (const bx of [-1, 1]) add(cockpit, rbox(0.06, 0.6, 0.3, 0.03), M.seat, sx * 0.42 + bx * 0.22, 1.38, 0.2, 0.15, 0, 0);
          tubeAB(cockpit, V3(sx * 0.82, 1.43, -0.9), V3(sx * 0.82, 1.98, -0.42), 0.025, M.black);
          tubeAB(cockpit, V3(sx * 0.82, 1.43, 0.4), V3(sx * 0.82, 1.98, 0.38), 0.025, M.black);
        }
        tubeAB(cockpit, V3(-0.82, 1.98, 0.38), V3(0.82, 1.98, 0.38), 0.025, M.black); tubeAB(cockpit, V3(-0.82, 1.98, -0.42), V3(0.82, 1.98, -0.42), 0.025, M.black);
        add(cockpit, rbox(1.6, 0.14, 0.26, 0.04), M.black, 0, 1.49, -0.8);
        add(cockpit, new THREE.PlaneGeometry(0.2, 0.1), dashMat, -0.12, 1.575, -0.685, -0.6, 0, 0, false);
        // (the dash: a brushed panel of switches with red guards, three round gauges and the co-driver's GPS on the dash top;
        // harnesses on both seats, a head restraint each, the pedals, the bottle on the right door's sill)
        { const al = [], bk = [], ch = [], rd = [], wh = []; al.push(put(bx(0.36, 0.1, 0.012, 0.004), 0.16, 1.49, -0.664));
          for (let k = 0; k < 7; k++) { const x = 0.022 + k * 0.046; bk.push(put(cylZ(0.0095, 0.0095, 0.006, 10), x, 1.475, -0.656)); ch.push(put(cylZ(0.0035, 0.005, 0.026, 8), x, 1.479, -0.645, k % 3 ? 0.4 : -0.4)); wh.push(put(new THREE.BoxGeometry(0.026, 0.006, 0.002), x, 1.448, -0.6575)); if (k > 4) rd.push(put(bx(0.018, 0.034, 0.018, 0.004), x, 1.482, -0.642)); else ch.push(put(cylZ(0.005, 0.005, 0.006, 10), x, 1.518, -0.655)); }
          for (let k = 0; k < 3; k++) { const x = 0.42 + k * 0.105; bk.push(put(cylZ(0.044, 0.044, 0.02, 24), x, 1.492, -0.665)); ch.push(put(new THREE.TorusGeometry(0.042, 0.004, 4, 20), x, 1.492, -0.655)); wh.push(put(cylZ(0.036, 0.036, 0.004, 24), x, 1.492, -0.655)); rd.push(put(new THREE.BoxGeometry(0.004, 0.03, 0.002), x + 0.006, 1.5, -0.652, 0, 0, -0.5 + k * 0.4)); bk.push(put(cylZ(0.005, 0.005, 0.005, 10), x, 1.492, -0.651)); }
          bk.push(put(bx(0.21, 0.13, 0.03, 0.012), 0.45, 1.645, -0.78, -0.35), put(bx(0.05, 0.07, 0.03, 0.008), 0.45, 1.58, -0.79));
          for (const sx of [-1, 1]) { const bg = (g) => { const T = new THREE.Matrix4().compose(V3(sx * 0.42, 1.46, 0.33), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0, 0)), V3(1, 1, 1)); g.applyMatrix4(T); return g; };
            for (const b of [-1, 1]) { rd.push(bg(put(bx(0.05, 0.66, 0.008, 0.002), b * 0.085, 0.06, -0.053)), bg(put(bx(0.05, 0.008, 0.11, 0.002), b * 0.085, 0.4, 0))); bk.push(bg(put(bx(0.05, 0.17, 0.2, 0.02), b * 0.165, 0.3, -0.12))); }
            for (let k = 0; k < 4; k++) bk.push(bg(put(bx(0.3, 0.012, 0.012, 0.004), 0, -0.24 + k * 0.1, -0.05)));
            rd.push(put(bx(0.42, 0.05, 0.008, 0.002), sx * 0.42, 1.125, 0.06, -1.1)); ch.push(put(cylZ(0.03, 0.03, 0.014, 14), sx * 0.42, 1.13, 0.05, -1.0)); }
          for (const x of [-0.56, -0.42, -0.3]) { al.push(put(bx(0.055, 0.08, 0.012, 0.004), x, 1.17, -0.8, -0.4)); bk.push(rodG(V3(x, 1.17, -0.81), V3(x, 1.4, -0.87), 0.008)); }
          rd.push(put(new THREE.CylinderGeometry(0.045, 0.045, 0.27, 18), 0.79, 1.18, -0.62), put(new THREE.SphereGeometry(0.045, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0.79, 1.315, -0.62)); bk.push(put(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 10), 0.79, 1.375, -0.62), put(bx(0.07, 0.014, 0.024, 0.004), 0.775, 1.4, -0.62), put(new THREE.CylinderGeometry(0.047, 0.047, 0.02, 18), 0.79, 1.24, -0.62), put(new THREE.CylinderGeometry(0.047, 0.047, 0.02, 18), 0.79, 1.1, -0.62), put(new THREE.ConeGeometry(0.05, 0.07, 14), 0, FL + 0.215, -0.35));
          add(cockpit, mergeGeos(al), M.alu, 0, 0, 0); add(cockpit, mergeGeos(bk), M.black, 0, 0, 0); add(cockpit, mergeGeos(ch), M.chrome, 0, 0, 0, 0, 0, 0, false); add(cockpit, mergeGeos(rd), M.belt, 0, 0, 0); add(cockpit, mergeGeos(wh), new THREE.MeshStandardMaterial({ color: 0xd8dade, roughness: 0.6 }), 0, 0, 0, 0, 0, 0, false);
          const nav = canvasTex(128, 80, (g, w, h) => { g.fillStyle = '#0d2016'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8c23a'; g.lineWidth = 4; g.beginPath(); g.moveTo(14, 72); g.bezierCurveTo(40, 40, 60, 66, 74, 40); g.bezierCurveTo(84, 20, 100, 30, 116, 8); g.stroke(); g.fillStyle = '#e8f0f4'; g.fillRect(6, 6, 30, 7); g.fillStyle = '#ff3a2a'; g.beginPath(); g.arc(74, 40, 5, 0, 7); g.fill(); });
          add(cockpit, new THREE.PlaneGeometry(0.18, 0.1), new THREE.MeshBasicMaterial({ map: nav, toneMapped: false }), 0.45, 1.65, -0.7635, -0.35, 0, 0, false); }
        const colG = new THREE.Group(); colG.position.set(-0.42, 1.52, -0.44); colG.rotation.x = -0.35; cockpit.add(colG);
        add(colG, cylZ(0.02, 0.02, 0.3, 10), M.polish, 0, 0, -0.15);
        steerWheel = new THREE.Group(); colG.add(steerWheel);
        add(steerWheel, new THREE.TorusGeometry(0.16, 0.017, 10, 32), M.black, 0, 0, 0);
        for (let k = 0; k < 3; k++) { const sp = add(steerWheel, new THREE.BoxGeometry(0.016, 0.15, 0.01), M.polish, 0, 0, 0.005); sp.rotation.z = k * 2.094; sp.geometry.translate(0, 0.075, 0); }
        const d = makeDriver(model, -0.42, 1.12, 0.12, 1.52, -0.44, 0.1); driver = d.g;
        eye = V3(-0.42, d.head.y - 0.01, d.head.z - 0.08);
      }
      // wheels: 39 in desert tyres (interlocking blocks) on black 17 in beadlocks with red rings
      // (every tread's tops on the physics' rolling radius, the carcass sunk by the tread's depth under them - built on
      // top of it the blocks, paddles and ribs stood 1.5-3.5 cm proud and the tyres sank into the ground)
      const TW = 0.343, rimR = 0.216;
      const tyG = carcass(RF - 0.018, TW, rimR), trG = blocks(RF - 0.018, TW, 30, [[0, 0.3, 0.55, 0], [0.3, 0.28, 0.5, 0.5], [-0.3, 0.28, 0.5, 0.5], [0.47, 0.12, 0.45, 0], [-0.47, 0.12, 0.45, 0]], 0.022, 1);
      // (the sand tyres: a smooth carcass with 16 rubber paddles across it on the back, three ribs round the fronts)
      const PW = 0.38, tyP = carcass(RR - 0.034, PW, rimR);
      const padT = []; for (let k = 0; k < 16; k++) { const b = new THREE.BoxGeometry(PW * 0.92, 0.04, 0.03); b.translate(0, RR - 0.02, 0); b.rotateX(k * Math.PI * 2 / 16); padT.push(b); }
      const padTG = mergeGeos(padT), tyRib = carcass(RF - 0.017, 0.3, rimR);
      const ribT = []; for (const ox of [-0.32, 0, 0.32]) { const t = new THREE.TorusGeometry(RF - 0.013, 0.013, 6, 56); t.rotateY(Math.PI / 2); t.translate(ox * 0.3, 0, 0); ribT.push(t); }
      const ribTG = mergeGeos(ribT);
      // (the 40 in mud-terrains: 13 mm taller, big open lugs two across and staggered, shoulder lugs out over the
      // sidewalls, deep voids between)
      const RM = RF + 0.013, tyM = carcass(RM - 0.036, TW, rimR), trM = blocks(RM - 0.036, TW, 18, [[-0.25, 0.4, 0.5, 0], [0.25, 0.4, 0.5, 0.5], [-0.49, 0.16, 0.42, 0.5], [0.49, 0.16, 0.42, 0]], 0.04, 1);
      // (the wheel's face: eight tapered spokes off the hub with a window between each pair, the beadlock ring's sixteen bolts
      // and the hub's eight nuts, the hub cap's screws and the valve)
      const wBolts = (() => { const g = []; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; g.push(put(cylX(0.0085, 0.0085, 0.022, 6), 0.01, Math.cos(a) * (rimR - 0.01), Math.sin(a) * (rimR - 0.01))); } for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.push(put(cylX(0.012, 0.012, 0.03, 6), 0.015, Math.cos(a) * 0.06, Math.sin(a) * 0.06)); } g.push(put(cylX(0.03, 0.034, 0.03, 18), 0.018, 0, 0), put(cylX(0.006, 0.006, 0.03, 8), -0.004, Math.cos(0.2) * 0.17, Math.sin(0.2) * 0.17)); return mergeGeos(g); })();
      const wSpoke = (() => { const g = []; for (let k = 0; k < 8; k++) { const sh = new THREE.Shape(); sh.moveTo(-0.026, 0.07); sh.lineTo(-0.015, 0.155); sh.lineTo(-0.034, 0.192); sh.lineTo(0.034, 0.192); sh.lineTo(0.015, 0.155); sh.lineTo(0.026, 0.07); const b = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 1 }); b.rotateY(Math.PI / 2); b.translate(0.008, 0, 0); g.push(put(b, 0, 0, 0, k * Math.PI / 4)); } return mergeGeos(g); })();
      makeWheels((w, R) => {
        w.stock.push(add(w.spin, tyG, M.rubber, 0, 0, 0), add(w.spin, trG, M.rubber, 0, 0, 0));
        if (w.front) w.pkg.push(add(w.spin, tyRib, M.rubber, 0, 0, 0), add(w.spin, ribTG, M.rubber, 0, 0, 0));
        else w.pkg.push(add(w.spin, tyP, M.rubber, 0, 0, 0), add(w.spin, padTG, M.rubber, 0, 0, 0));
        w.knob.push(add(w.spin, tyM, M.rubber, 0, 0, 0), add(w.spin, trM, M.rubber, 0, 0, 0));
        for (const m of w.pkg.concat(w.knob)) m.visible = false;
        // (the barrel both sides: single-sided its inside vanished seen from inboard, a window through the hollow tyre)
        add(w.spin, cylX(rimR, rimR, TW * 0.85, 40, true), M.blackD || (M.blackD = Object.assign(M.black.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
        add(w.spin, cylX(rimR * 0.98, rimR * 0.98, 0.02, 40), M.gloss, TW * 0.3, 0, 0);
        const ring = new THREE.TorusGeometry(rimR - 0.01, 0.022, 7, 36); ring.rotateY(Math.PI / 2); add(w.spin, ring, M.red, TW * 0.36, 0, 0);
        add(w.spin, cylX(0.08, 0.09, 0.08, 24), M.black, TW * 0.34, 0, 0);
        add(w.spin, wBolts, M.chrome, TW * 0.38, 0, 0, 0, 0, 0, false); add(w.spin, wSpoke, M.guard, TW * 0.3, 0, 0);
        add(w.flip, cylX(0.17, 0.17, 0.02, 32), M.cast, -0.02, 0, 0);
        add(w.flip, rbox(0.06, 0.12, 0.1, 0.02), M.red, -0.03, 0.12, -0.08);
        if (w.front) add(w.flip, rbox(0.03, 0.04, 0.16, 0.01), M.cast, -0.045, -0.02, w.left ? -0.06 : 0.06);          // (the steering arm)
      });
      // front: long-travel A-arms, a coil-over and a bypass shock each side; back: a solid axle on a 4-link, two shocks a side
      for (const i of [0, 1]) {
        const sx = i === 0 ? -1 : 1;
        link(M.chassis, 0.03, V3(sx * 0.42, 0.8, zF - 0.28), { w: i, o: V3(-sx * 0.1, -0.12, 0) });
        link(M.chassis, 0.03, V3(sx * 0.42, 0.8, zF + 0.28), { w: i, o: V3(-sx * 0.1, -0.12, 0) });
        link(M.chassis, 0.025, V3(sx * 0.5, 1.12, zF - 0.2), { w: i, o: V3(-sx * 0.12, 0.16, 0) });
        link(M.chassis, 0.025, V3(sx * 0.5, 1.12, zF + 0.2), { w: i, o: V3(-sx * 0.12, 0.16, 0) });
        // (the shocks down onto the lower arm - hung off the hub they ended 10-15 cm under it, in the air)
        link(M.polish, 0.015, V3(sx * 0.35, 0.86, zF + 0.2), { w: i, turn: true, o: V3(-sx * 0.05, -0.02, 0.11) });          // (the tie rod)
        if (VER === 'awd') link(M.cast, 0.024, V3(sx * 0.08, 0.86, zF), { w: i, o: V3(-sx * 0.04, 0, 0) });               // (the driven front's half shaft)
        const arm = [V3(sx * 0.42, 0.8, zF), { w: i, o: V3(-sx * 0.1, -0.12, 0) }];
        shock(V3(sx * 0.6, 1.38, zF - 0.08), { arm, t: 0.55, o: V3(0, 0.03, -0.08) }, M.red, true, 0.04);
        shock(V3(sx * 0.6, 1.38, zF + 0.1), { arm, t: 0.65, o: V3(0, 0.03, 0.1) }, M.polish, false, 0.032);
      }
      // (the housing out to the hubs' discs - it stopped short, in the wheel's barrel)
      { const ax = new THREE.Group(); dyn.add(ax); add(ax, cylX(0.07, 0.07, 2 * HXR - 0.06, 18), M.black, 0, 0, 0); add(ax, new THREE.SphereGeometry(0.17, 20, 14), M.black, 0.1, -0.02, 0).scale.set(0.8, 1, 1);
        rearAxle = ax; link(M.guard, 0.045, V3(0, 0.84, 0.48), { w: [2, 3], t: 0.5, o: V3(0.1, 0, -0.14) });                 // (the driveshaft)
        for (const sx of [-1, 1]) {
          link(M.chassis, 0.03, V3(sx * 0.42, 0.78, zR - 1.25), { w: [2, 3], t: sx < 0 ? 0.3 : 0.7, o: V3(0, -0.1, 0) });
          link(M.chassis, 0.026, V3(sx * 0.3, 1.0, zR - 1.0), { w: [2, 3], t: sx < 0 ? 0.38 : 0.62, o: V3(0, 0.12, 0) });
          shock(V3(sx * 0.62, 1.48, zR - 0.32), { w: [2, 3], t: sx < 0 ? 0.12 : 0.88, o: V3(0, 0.06, -0.08) }, M.red, true, 0.042);
          shock(V3(sx * 0.62, 1.48, zR - 0.12), { w: [2, 3], t: sx < 0 ? 0.14 : 0.86, o: V3(0, 0.06, 0.1) }, M.polish, false, 0.034);
        }
      }
      // headlamps: the light bars and the roof bar
      for (const [x, y, z] of [[-0.4, 1.1, NZ - 0.07], [0.4, 1.1, NZ - 0.07], [0, 2.2, -0.45]]) {
        const sl = new THREE.SpotLight(0xfff2d8, 0, 120, x === 0 ? 0.7 : 0.45, 0.5, 1.3);
        sl.position.copy(toRoot(V3(x, y, z))); sl.target.position.copy(toRoot(V3(x * 3, 0, z - 40)));
        rootG.add(sl); rootG.add(sl.target); sl.visible = false; spots.push(sl);
      }
    }
    let rearAxle = null;

    // ================================================================ DUNE BUGGY
    function buildBuggy() {
      const T = (pts, r) => tubes(model, pts, r || 0.021, M.paint);
      const LS = VER === 'ls', BUILT = VER === 'built';
      // the frame: a lower perimeter on the floor, side bars at hip height, the dash hoop, the main hoop behind the seats,
      // the cage over the top with long diagonals down to the nose, the engine cage out the back
      const P = (sx, x, y, z) => V3(sx * x, y, z);
      for (const sx of [-1, 1]) {
        T([P(sx, 0.24, 0.33, -1.72), P(sx, 0.5, 0.3, -1.25), P(sx, 0.56, 0.3, -0.9), P(sx, 0.56, 0.3, 0.45), P(sx, 0.42, 0.34, 0.8), P(sx, 0.36, 0.42, 1.78)]);
        T([P(sx, 0.5, 0.58, -1.25), P(sx, 0.56, 0.62, -0.9), P(sx, 0.56, 0.62, 0.45)]);
        T([P(sx, 0.56, 0.3, -0.9), P(sx, 0.56, 0.62, -0.9)]); T([P(sx, 0.5, 0.3, -1.25), P(sx, 0.5, 0.58, -1.25)]);
        T([P(sx, 0.56, 0.3, 0.45), P(sx, 0.52, 1.4, 0.42), P(sx, 0.44, 1.56, 0.38)], 0.024);                       // main hoop
        T([P(sx, 0.44, 1.56, 0.38), P(sx, 0.46, 1.52, -0.35)], 0.022);                                               // roof side bar
        T([P(sx, 0.46, 1.52, -0.35), P(sx, 0.5, 0.6, -1.25)], 0.022);                                                // the long diagonal to the nose
        T([P(sx, 0.56, 0.62, -0.9), P(sx, 0.5, 0.84, -0.86)]);                                                        // dash hoop
        T([P(sx, 0.44, 1.56, 0.38), P(sx, 0.36, 0.78, 1.78)]); T([P(sx, 0.42, 0.34, 0.8), P(sx, 0.4, 0.95, 0.9)]);  // engine cage
      }
      T([V3(-0.24, 0.33, -1.72), V3(0.24, 0.33, -1.72)]); T([V3(-0.56, 0.3, 0.45), V3(0.56, 0.3, 0.45)]); T([V3(-0.36, 0.42, 1.78), V3(0.36, 0.42, 1.78)]);
      T([V3(-0.44, 1.56, 0.38), V3(0.44, 1.56, 0.38)], 0.024); T([V3(-0.46, 1.52, -0.35), V3(0.46, 1.52, -0.35)], 0.022);
      T([V3(-0.5, 0.84, -0.86), V3(0.5, 0.84, -0.86)]); T([V3(-0.36, 0.78, 1.78), V3(0.36, 0.78, 1.78)]);
      T([V3(-0.52, 1.4, 0.42), V3(0.52, 0.62, 0.44)]);                                                                // main-hoop diagonal
      T([V3(-0.5, 0.58, -1.25), V3(0.5, 0.58, -1.25)]);
      // the floor: diamond plate; the nose platform with the battery box and a red fuel / extinguisher box
      const plateTex = canvasTex(128, 128, (g, w, h) => {
        g.fillStyle = '#8d9197'; g.fillRect(0, 0, w, h);
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const cx = x * 32 + (y & 1) * 16 + 8, cy = y * 32 + 16, a = (y & 1) ? 0.6 : -0.6; g.save(); g.translate(cx, cy); g.rotate(a); g.fillStyle = '#c9ccd1'; g.fillRect(-11, -3, 22, 4); g.fillStyle = '#5b5f65'; g.fillRect(-11, 1, 22, 2); g.restore(); }
      });
      plateTex.wrapS = plateTex.wrapT = THREE.RepeatWrapping; plateTex.repeat.set(5, 8);
      const plate = new THREE.MeshStandardMaterial({ map: plateTex, metalness: 0.8, roughness: 0.35 });
      add(model, new THREE.BoxGeometry(1.1, 0.01, 1.35), plate, 0, 0.315, -0.22);
      add(model, new THREE.BoxGeometry(0.62, 0.01, 0.42), plate, 0, 0.565, -1.5);
      T([V3(-0.31, 0.56, -1.72), V3(-0.31, 0.56, -1.29)]); T([V3(0.31, 0.56, -1.72), V3(0.31, 0.56, -1.29)]);
      for (const sx of [-1, 1]) T([V3(sx * 0.24, 0.33, -1.72), V3(sx * 0.31, 0.56, -1.72)]);
      add(model, rbox(0.26, 0.2, 0.2, 0.02), M.black, -0.12, 0.67, -1.52); add(model, rbox(0.1, 0.03, 0.05, 0.01), M.red, -0.18, 0.785, -1.52);
      add(model, rbox(0.14, 0.12, 0.16, 0.02), M.red, 0.14, 0.63, -1.46);
      // lamps on the cage's front top bar
      for (const sx of [-1, 1]) {
        add(model, rbox(0.13, 0.11, 0.09, 0.015), M.black, sx * 0.3, 1.6, -0.35);
        add(model, new THREE.PlaneGeometry(0.1, 0.08), M.head, sx * 0.3, 1.6, -0.397, 0, Math.PI, 0, false);
      }
      // (the lamps' bezels and stone guards, a yoke each down to the bar)
      { const c = [], k = []; for (const sx of [-1, 1]) { const x = sx * 0.3, z = -0.4; for (const dy of [-0.043, 0.043]) c.push(put(new THREE.BoxGeometry(0.112, 0.007, 0.01), x, 1.6 + dy, z)); for (const dx of [-0.053, 0.053]) c.push(put(new THREE.BoxGeometry(0.007, 0.092, 0.01), x + dx, 1.6, z)); for (const dy of [-0.016, 0.016]) k.push(put(new THREE.BoxGeometry(0.1, 0.004, 0.006), x, 1.6 + dy, z - 0.006)); k.push(put(new THREE.BoxGeometry(0.004, 0.08, 0.006), x, 1.6, z - 0.006));
          for (const dx of [-0.069, 0.069]) k.push(put(bx(0.006, 0.09, 0.03, 0.002), x + dx, 1.57, -0.35)); k.push(put(bx(0.144, 0.006, 0.03, 0.002), x, 1.537, -0.35)); }
        add(model, mergeGeos(c), M.chrome, 0, 0, 0, 0, 0, 0, false);
        // detail: a small mirror clipped up under the cage's front bar, clear of the view ahead; the whip's clamps on the
        // engine cage's long tube, the whip itself with an orange pennant at its top
        k.push(put(bx(0.17, 0.045, 0.018, 0.008), 0, 1.474, -0.335, -0.35), put(bx(0.03, 0.03, 0.03, 0.006), 0, 1.5, -0.347));
        const wb = V3(-0.402, 0.99, 1.41), wt = V3(-0.45, 2.55, 1.52); for (const t of [0, 0.035]) { const p = wb.clone().lerp(wt, t); k.push(put(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 10), p.x, p.y, p.z), put(bx(0.045, 0.014, 0.05, 0.003), p.x + 0.018, p.y, p.z - t * 1.2)); }
        add(model, mergeGeos(k), M.black, 0, 0, 0); add(model, bx(0.156, 0.035, 0.004, 0.001), M.chrome, 0, 1.4775, -0.3255, -0.35, 0, 0, false);
        tubeAB(model, wb, wt, 0.0045, new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.4 }), 7);
        const fl = new THREE.Shape(); fl.moveTo(0, 0); fl.lineTo(0, 0.24); fl.lineTo(0.34, 0.12); fl.lineTo(0, 0);
        add(model, new THREE.ShapeGeometry(fl), new THREE.MeshStandardMaterial({ color: 0xff5a10, emissive: 0x401000, roughness: 0.6, side: THREE.DoubleSide }), wt.x + 0.003, 2.3, wt.z - 0.012, 0, -Math.PI / 2, 0, false); }
      // the tunnel between the seats up to the pedals, the shifter through its boot ahead of the seats, the hand brake; three
      // hinged pedals on the floor under the driver's feet
      { const k = [], c = [], a = [], bt = []; k.push(put(bx(0.1, 0.05, 0.62, 0.012), 0, 0.345, -0.56)); for (let q = 0; q < 4; q++) bt.push(put(new THREE.CylinderGeometry(0.034 - q * 0.006, 0.04 - q * 0.006, 0.014, 14), 0, 0.377 + q * 0.013, -0.42));
        c.push(rodG(V3(0, 0.42, -0.42), V3(0.012, 0.68, -0.37), 0.0085)); bt.push(put(new THREE.SphereGeometry(0.029, 14, 10), 0.013, 0.7, -0.366));
        c.push(rodG(V3(0.03, 0.375, -0.62), V3(0.035, 0.47, -0.45), 0.007)); bt.push(rodG(V3(0.035, 0.465, -0.458), V3(0.038, 0.51, -0.378), 0.013, 10));
        for (const x of [-0.42, -0.3, -0.17]) { a.push(put(bx(0.055, 0.075, 0.012, 0.003), x, 0.45, -0.915, -0.45)); k.push(rodG(V3(x, 0.33, -0.86), V3(x, 0.45, -0.922), 0.008), put(bx(0.05, 0.03, 0.05, 0.004), x, 0.333, -0.865)); for (let q = -1; q <= 1; q++) bt.push(put(new THREE.BoxGeometry(0.05, 0.007, 0.004), x, 0.45 + q * 0.02, -0.906 - q * 0.0096, -0.45)); } k.push(rodG(V3(-0.45, 0.352, -0.865), V3(-0.14, 0.352, -0.865), 0.007));
        // the battery's strap, posts and cables, the red box's lid seam and latch; a switch plate on the dash hoop
        k.push(put(bx(0.04, 0.215, 0.212, 0.004), -0.06, 0.668, -1.52)); a.push(put(new THREE.CylinderGeometry(0.01, 0.012, 0.022, 10), -0.2, 0.78, -1.46), put(new THREE.CylinderGeometry(0.01, 0.012, 0.022, 10), -0.03, 0.78, -1.46)); k.push(wire([V3(-0.03, 0.788, -1.46), V3(0.0, 0.8, -1.44), V3(0.035, 0.7, -1.41), V3(0.03, 0.575, -1.37)], 0.007, 6, 14));
        k.push(put(new THREE.BoxGeometry(0.142, 0.005, 0.162), 0.14, 0.662, -1.46)); a.push(put(bx(0.03, 0.035, 0.008, 0.002), 0.14, 0.66, -1.378), put(bx(0.2, 0.07, 0.008, 0.003), 0.06, 0.888, -0.852, -0.3));
        for (let q = 0; q < 4; q++) { k.push(put(cylZ(0.008, 0.008, 0.006, 10), -0.005 + q * 0.035, 0.884, -0.845, -0.3)); c.push(put(cylZ(0.003, 0.004, 0.022, 7), -0.005 + q * 0.035, 0.891, -0.837, q === 1 ? 0.3 : -0.8)); } c.push(put(cylZ(0.012, 0.012, 0.01, 14), 0.137, 0.886, -0.846, -0.3));
        add(model, mergeGeos(k), M.black, 0, 0, 0); add(model, mergeGeos(bt), M.rubber, 0, 0, 0); add(model, mergeGeos(c), M.chrome, 0, 0, 0); add(model, mergeGeos(a), M.alu, 0, 0, 0);
        add(model, wire([V3(-0.2, 0.788, -1.46), V3(-0.2, 0.805, -1.43), V3(-0.215, 0.7, -1.4), V3(-0.21, 0.575, -1.36)], 0.007, 6, 14), M.red, 0, 0, 0); }
      // the fuel tank: a spun aluminium drum across the frame behind the seats, on a cross tube with two strap clamps
      { const tz = 0.8, ty = 0.74, g = [put(cylX(0.103, 0.103, 0.52, 26), 0, ty, tz)], k = []; for (const sx of [-1, 1]) { g.push(put(new THREE.SphereGeometry(0.103, 22, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1), sx * 0.26, ty, tz, 0, 0, -sx * Math.PI / 2)); k.push(put(cylX(0.106, 0.106, 0.028, 26), sx * 0.17, ty, tz), put(bx(0.03, 0.05, 0.05, 0.004), sx * 0.17, 0.64, 0.838)); }
        k.push(put(new THREE.CylinderGeometry(0.036, 0.038, 0.022, 16), 0, ty + 0.112, tz)); g.push(put(new THREE.CylinderGeometry(0.044, 0.046, 0.012, 18), 0, ty + 0.1, tz)); k.push(wire([V3(0.1, ty - 0.09, tz + 0.03), V3(0.12, 0.6, 0.9), V3(0.14, 0.52, 1.05), V3(0.12, 0.5, 1.12)], 0.007, 6, 16));
        add(model, mergeGeos(g), M.polish, 0, 0, 0); add(model, mergeGeos(k), M.black, 0, 0, 0); T([V3(-0.408, 0.615, 0.845), V3(0.408, 0.615, 0.845)]); }
      // gussets welded into the cage's corners, a tab each side of the main hoop for the harness bar
      { const g = [], tri = (a, b, c, t) => { const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize().multiplyScalar(t), q = [a, b, c].map((v) => v.clone().add(n)), w = [a, b, c].map((v) => v.clone().sub(n)), p = []; const f = (...v) => { for (const o of v) p.push(o.x, o.y, o.z); }; f(q[0], q[1], q[2]); f(w[0], w[2], w[1]); for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; f(q[k], w[k], w[m]); f(q[k], w[m], q[m]); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return o; };
        for (const sx of [-1, 1]) { const x = (v) => sx * v; g.push(tri(V3(x(0.44), 1.56, 0.38), V3(x(0.446), 1.55, 0.25), V3(x(0.465), 1.5, 0.39), 0.003), tri(V3(x(0.46), 1.52, -0.35), V3(x(0.458), 1.526, -0.22), V3(x(0.466), 1.4, -0.468), 0.003), tri(V3(x(0.56), 0.62, -0.9), V3(x(0.56), 0.62, -0.76), V3(x(0.56), 0.48, -0.9), 0.003), tri(V3(x(0.56), 0.3, 0.45), V3(x(0.56), 0.3, 0.3), V3(x(0.553), 0.46, 0.447), 0.003), tri(V3(x(0.44), 1.56, 0.38), V3(x(0.3), 1.56, 0.38), V3(x(0.475), 1.49, 0.391), 0.003)); }
        add(model, mergeGeos(g), M.paint, 0, 0, 0); T([V3(-0.53, 1.08, 0.434), V3(0.53, 1.08, 0.434)], 0.016); }
      // seats: high-back buckets, grey inserts, harnesses
      for (const sx of [-1, 1]) {
        const x = sx * 0.28;
        add(model, rbox(0.44, 0.1, 0.48, 0.04), M.seat, x, 0.4, -0.08);
        add(model, rbox(0.3, 0.02, 0.36, 0.01), M.seatIn, x, 0.455, -0.1);
        const bk = new THREE.Group(); bk.position.set(x, 0.45, 0.2); bk.rotation.x = 0.22; model.add(bk);
        add(bk, rbox(0.44, 0.78, 0.08, 0.05), M.seat, 0, 0.38, 0);
        add(bk, rbox(0.28, 0.5, 0.02, 0.01), M.seatIn, 0, 0.3, -0.045);
        for (const bx of [-1, 1]) add(bk, rbox(0.06, 0.6, 0.22, 0.03), M.seat, bx * 0.22, 0.32, -0.08);
        // (the pleats stitched across the inserts, the harness - shoulder straps over the back to the bar, a lap belt and its
        // buckle - and the slider rails the cushion is bolted down on)
        { const pl = [], bt = [], q = []; for (let k = 0; k < 6; k++) pl.push(put(new THREE.BoxGeometry(0.276, 0.005, 0.006), 0, 0.1 + k * 0.08, -0.0555)); add(bk, mergeGeos(pl), M.black, 0, 0, 0, 0, 0, 0, false);
          for (const b of [-1, 1]) { bt.push(put(bx(0.045, 0.74, 0.007, 0.002), b * 0.08, 0.39, -0.0585), put(bx(0.045, 0.007, 0.11, 0.002), b * 0.08, 0.768, -0.006), put(bx(0.045, 0.1, 0.007, 0.002), b * 0.08, 0.72, 0.045)); q.push(put(bx(0.055, 0.03, 0.012, 0.002), b * 0.08, 0.42, -0.063)); } bt.push(put(bx(0.4, 0.045, 0.008, 0.002), 0, 0.05, -0.066)); q.push(put(cylZ(0.028, 0.03, 0.014, 14), 0, 0.055, -0.076)); add(bk, mergeGeos(bt), M.belt, 0, 0, 0); add(bk, mergeGeos(q), M.chrome, 0, 0, 0);
          const rl = []; for (const b of [-1, 1]) rl.push(put(bx(0.016, 0.17, 0.11, 0.004), x + b * 0.17, 0.43, 0.17), put(bx(0.03, 0.042, 0.46, 0.004), x + b * 0.15, 0.334, -0.08)); for (let k = 0; k < 4; k++) rl.push(put(new THREE.BoxGeometry(0.296, 0.004, 0.005), x, 0.4655, -0.22 + k * 0.08)); add(model, mergeGeos(rl), M.black, 0, 0, 0); }
      }
      // the steering: a column from the dash hoop to a small wheel in front of the left seat
      { const colG = new THREE.Group(); colG.position.set(-0.28, 0.88, -0.6); colG.rotation.x = -0.75; model.add(colG);
        add(colG, cylZ(0.018, 0.018, 0.5, 10), M.polish, 0, 0, -0.22);
        // (its lower end: a universal joint, the intermediate shaft down to the steering box clamped on the front beam)
        { const e = V3(-0.28, 0.88 - 0.46 * Math.sin(0.75), -0.6 - 0.46 * Math.cos(0.75)), q = V3(-0.16, 0.47, -1.38), k = [rodG(e, q, 0.012, 10), put(new THREE.SphereGeometry(0.026, 12, 8), e.x, e.y, e.z), put(bx(0.1, 0.11, 0.12, 0.012), -0.16, 0.46, -1.43), put(new THREE.CylinderGeometry(0.026, 0.026, 0.05, 12), -0.16, 0.39, -1.42), put(bx(0.03, 0.014, 0.12, 0.004), -0.16, 0.37, -1.39)];
          add(model, mergeGeos(k), M.black, 0, 0, 0); }
        steerWheel = new THREE.Group(); colG.add(steerWheel);
        add(steerWheel, new THREE.TorusGeometry(0.15, 0.016, 10, 32), M.black, 0, 0, 0);
        for (let k = 0; k < 3; k++) { const sp = add(steerWheel, new THREE.BoxGeometry(0.014, 0.14, 0.008), M.polish, 0, 0, 0.004); sp.rotation.z = k * 2.094 + Math.PI; sp.geometry.translate(0, 0.07, 0); }
        add(model, rbox(0.3, 0.12, 0.06, 0.02), M.black, -0.28, 0.9, -0.84, -0.3, 0, 0);
        add(model, new THREE.PlaneGeometry(0.2, 0.1), dashMat, -0.28, 0.9, -0.807, -0.3, 0, 0, false);
      }
      const d = makeDriver(model, -0.28, 0.5, 0.0, 0.88, -0.6, 0.18); driver = d.g;
      eye = V3(-0.28, d.head.y - 0.01, d.head.z - 0.08);
      // the engine out the back: a VW flat-four (fins, heads, the fan shroud, carburettors) - or the LS V8 - over the
      // transaxle, the exhaust out the back
      const eng = new THREE.Group(); model.add(eng);
      add(eng, rbox(0.34, 0.24, 0.34, 0.04), M.alu, 0, 0.38, zR);                                                     // transaxle
      if (!LS) {
        const ez = 1.515, ey = 0.46, fins = [];
        add(eng, rbox(0.3, 0.26, 0.4, 0.05), M.alu, 0, ey, ez);
        for (const sx of [-1, 1]) for (const dz of [-0.09, 0.09]) {
          const cyl = add(eng, cylX(0.06, 0.06, 0.2, 18), M.black, sx * 0.25, ey, ez + dz);
          for (let k = 0; k < 7; k++) fins.push(put(cylX(0.075, 0.075, 0.008, 18), sx * (0.17 + k * 0.025), ey, ez + dz));
          cyl.castShadow = true;
        }
        add(eng, mergeGeos(fins), M.fin = new THREE.MeshStandardMaterial({ color: 0x4a4d52, roughness: 0.5, metalness: 0.6 }), 0, 0, 0);
        // (the back of it: the crank and alternator pulleys with their belt; the valve covers under their wire bails; the
        // distributor with its red leads to the four plugs; the shroud's seams and screws, the oil filler)
        { const bz1 = 1.735, c0 = [0, ey + 0.045, 0.06], c1 = [0, ey + 0.4, 0.046], p = [], al = [], k = [], ch = []; for (let q = 0; q <= 9; q++) { const a = Math.PI + q * Math.PI / 9; p.push(V3(Math.cos(a) * c0[2], c0[1] + Math.sin(a) * c0[2], bz1)); } for (let q = 0; q <= 9; q++) { const a = q * Math.PI / 9; p.push(V3(Math.cos(a) * c1[2], c1[1] + Math.sin(a) * c1[2], bz1)); }
          k.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true, 'catmullrom', 0.1), 56, 0.0065, 5, true).toNonIndexed());
          for (const [x, y, R] of [c0, c1]) { al.push(put(cylZ(R - 0.006, R - 0.006, 0.02, 24), x, y, bz1)); for (const dz of [-0.011, 0.011]) al.push(put(cylZ(R + 0.004, R + 0.004, 0.004, 24), x, y, bz1 + dz)); ch.push(put(cylZ(0.012, 0.012, 0.012, 6), x, y, bz1 + 0.016)); } al.push(put(cylZ(0.012, 0.012, 0.13, 10), 0, c1[1], bz1 - 0.06));
          for (const sx of [-1, 1]) { k.push(put(bx(0.022, 0.12, 0.3, 0.008), sx * 0.43, ey, ez)); ch.push(wire([V3(sx * 0.4, ey - 0.078, ez - 0.1), V3(sx * 0.445, ey - 0.06, ez - 0.09), V3(sx * 0.447, ey + 0.01, ez), V3(sx * 0.445, ey - 0.06, ez + 0.09), V3(sx * 0.4, ey - 0.078, ez + 0.1)], 0.0045, 5, 24)); }
          const ds = V3(-0.17, ey + 0.2, ez - 0.17), rd = []; k.push(put(new THREE.CylinderGeometry(0.034, 0.028, 0.05, 14), ds.x, ds.y + 0.03, ds.z)); al.push(put(new THREE.CylinderGeometry(0.02, 0.022, 0.11, 12), ds.x, ds.y - 0.045, ds.z));
          for (const sx of [-1, 1]) for (const dz of [-0.09, 0.09]) { const d = V3(ds.x + sx * 0.018, ds.y + 0.055, ds.z + (dz > 0 ? 0.018 : -0.01)), e = V3(sx * 0.32, ey + 0.082, ez + dz); rd.push(wire([d, d.clone().add(V3(sx * 0.02, 0.03, 0)), sx < 0 ? V3(-0.3, ey + 0.2, ez + dz * 0.8 - 0.02) : V3(0.1, ey + 0.21, ez - 0.19 + dz * 0.1), ...(sx < 0 ? [] : [V3(0.29, ey + 0.2, ez - 0.1 + dz * 0.6)]), e], 0.0052, 5, 22)); k.push(put(new THREE.CylinderGeometry(0.01, 0.01, 0.03, 8), e.x, e.y, e.z)); }
          for (const x of [-0.17, 0, 0.17]) k.push(put(bx(0.012, 0.215, 0.315, 0.004), x, ey + 0.26, ez + 0.02)); for (const sx of [-1, 1]) for (const dy of [-0.06, 0.06]) ch.push(put(cylZ(0.008, 0.008, 0.008, 6), sx * 0.215, ey + 0.26 + dy, ez + 0.173)); k.push(put(new THREE.CylinderGeometry(0.024, 0.024, 0.09, 12), 0.2, ey + 0.16, ez + 0.16), put(new THREE.CylinderGeometry(0.03, 0.03, 0.016, 12), 0.2, ey + 0.21, ez + 0.16));
          add(eng, mergeGeos(al), M.alu, 0, 0, 0); add(eng, mergeGeos(k), M.black, 0, 0, 0); add(eng, mergeGeos(ch), M.chrome, 0, 0, 0); add(eng, mergeGeos(rd), M.red, 0, 0, 0); }
        for (const sx of [-1, 1]) add(eng, rbox(0.08, 0.16, 0.34, 0.03), M.alu, sx * 0.38, ey, ez);
        add(eng, rbox(0.5, 0.2, 0.3, 0.06), M.black, 0, ey + 0.26, ez + 0.02);                                         // the fan shroud
        add(eng, cylZ(0.07, 0.07, 0.2, 18), M.chrome, 0, ey + 0.4, ez + 0.02);                                          // alternator
        if (BUILT) {
          for (const sx of [-1, 1]) { add(eng, rbox(0.12, 0.08, 0.2, 0.02), M.alu, sx * 0.24, ey + 0.2, ez - 0.02); add(eng, cylX(0.07, 0.07, 0.07, 20), M.chrome, sx * 0.24, ey + 0.28, ez - 0.02, 0, 0, Math.PI / 2); }
          add(eng, rbox(0.2, 0.18, 0.04, 0.02), M.black, 0.35, ey + 0.1, ez - 0.3);                                     // oil cooler
          { const g = [], q = []; for (let k = 0; k < 8; k++) g.push(put(new THREE.BoxGeometry(0.17, 0.007, 0.05), 0.35, ey + 0.03 + k * 0.02, ez - 0.3)); add(eng, mergeGeos(g), M.alu, 0, 0, 0);      // (its fins, the stays up off the frame rail and its two hoses to the case)
            for (const z of [1.17, 1.25]) q.push(rodG(V3(0.394, 0.372, z), V3(0.38, 0.49, ez - 0.3), 0.007)); for (const [y, x] of [[0.05, 0.1], [0.14, 0.07]]) q.push(wire([V3(0.255, ey + y, ez - 0.3), V3(0.19, ey + y + 0.005, ez - 0.3), V3(0.14, ey + y, ez - 0.27), V3(x, ey + 0.05, ez - 0.17)], 0.011, 7, 14)); add(eng, mergeGeos(q), M.rubber, 0, 0, 0); }
        } else add(eng, cylX(0.1, 0.1, 0.08, 24), M.chrome, 0, ey + 0.23, ez - 0.2, 0, 0, Math.PI / 2);
        // header merging into the stinger out the back
        const ends = [];
        for (const sx of [-1, 1]) for (const dz of [-0.09, 0.09]) { const a = V3(sx * 0.33, ey - 0.08, ez + dz), b = V3(sx * 0.2, ey - 0.2, ez + 0.28), c = V3(0, ey - 0.16, ez + 0.36); pipe(eng, [a, b, c], 0.018, M.polish); ends.push(c); }
        const st0 = V3(0, ey - 0.135, 1.90), st = V3(0, ey - 0.1, 1.97); pipe(eng, [V3(0, ey - 0.16, ez + 0.34), st0, st], 0.032, M.polish); const stOut = addExhaustTip(eng, st0, st, 0.032, M.polish, 1.32); tips.push(toRoot(stOut));
      } else {
        const ez = 1.43, ey = 0.58;
        add(eng, rbox(0.46, 0.42, 0.62, 0.05), M.alu, 0, ey, ez);
        for (const sx of [-1, 1]) { add(eng, rbox(0.2, 0.2, 0.6, 0.04), M.alu, sx * 0.24, ey + 0.22, ez, 0, 0, sx * 0.6); add(eng, rbox(0.14, 0.07, 0.56, 0.02), M.red, sx * 0.31, ey + 0.31, ez, 0, 0, sx * 0.6); }
        add(eng, rbox(0.3, 0.16, 0.62, 0.04), M.black, 0, ey + 0.34, ez);                                               // the intake
        add(eng, cylZ(0.07, 0.07, 0.14, 20), M.black, 0, ey + 0.34, ez - 0.38);
        add(eng, rbox(0.62, 0.42, 0.05, 0.02), M.black, 0, 1.05, 1.82, -0.3, 0, 0);                                      // the radiator up on the cage
        add(eng, cylZ(0.17, 0.17, 0.05, 24), M.gloss, 0, 1.06, 1.86, -0.3, 0, 0);
        // (the radiator's fins, tanks, fan ring and six blades, its two brackets off the cage's back bar and its hoses to the
        // block; the belt drive on the engine's back face; coil packs along the covers, a lead down to each plug; the throttle
        // body's cone filter)
        { const R = new THREE.Group(); R.position.set(0, 1.05, 1.82); R.rotation.x = -0.3; eng.add(R); const k = [], al = [], ch = []; for (let q = 0; q < 13; q++) al.push(put(new THREE.BoxGeometry(0.5, 0.006, 0.006), 0, -0.168 + q * 0.028, -0.027), put(new THREE.BoxGeometry(0.5, 0.006, 0.006), 0, -0.168 + q * 0.028, 0.027)); for (const sx of [-1, 1]) al.push(put(bx(0.055, 0.42, 0.064, 0.012), sx * 0.285, 0, 0));
          k.push(put(new THREE.TorusGeometry(0.172, 0.012, 6, 30), 0, 0, 0.062)); for (let q = 0; q < 6; q++) { const b = new THREE.BoxGeometry(0.05, 0.125, 0.004); b.rotateY(0.6); b.translate(0, 0.1, 0); k.push(put(b, 0, 0, 0.072, 0, 0, q * Math.PI / 3)); } for (let q = 0; q < 4; q++) k.push(put(new THREE.BoxGeometry(0.17, 0.008, 0.006), Math.cos(q * 1.571 + 0.785) * 0.09, Math.sin(q * 1.571 + 0.785) * 0.09, 0.086, 0, 0, q * 1.571 + 0.785)); al.push(put(cylZ(0.04, 0.046, 0.05, 18), 0, 0, 0.07));
          add(R, mergeGeos(al), M.alu, 0, 0, 0); add(R, mergeGeos(k), M.black, 0, 0, 0);
          const g = [], rb = [], cl = []; for (const sx of [-1, 1]) g.push(rodG(V3(sx * 0.24, 0.79, 1.785), V3(sx * 0.24, 0.87, 1.873), 0.012), put(bx(0.05, 0.03, 0.05, 0.004), sx * 0.24, 0.79, 1.782));
          g.push(wire([V3(0.285, 1.22, 1.75), V3(0.3, 1.26, 1.66), V3(0.2, 1.08, 1.5), V3(0.1, 0.92, 1.36), V3(0.1, 0.82, 1.3)], 0.022, 8, 24), wire([V3(-0.285, 0.9, 1.84), V3(-0.31, 0.84, 1.8), V3(-0.27, 0.66, 1.755), V3(-0.16, 0.64, 1.735)], 0.022, 8, 20), put(cylZ(0.06, 0.09, 0.15, 20), 0, ey + 0.34, ez - 0.52)); for (let q = 0; q < 12; q++) { const a = q * Math.PI / 6; ch.push(put(new THREE.BoxGeometry(0.004, 0.012, 0.13), Math.cos(a) * 0.078, ey + 0.34 + Math.sin(a) * 0.078, ez - 0.52, 0, 0.0, a - 1.571)); }
          const P3 = [[0, ey - 0.09, 0.075], [0.15, ey + 0.1, 0.045], [-0.13, ey + 0.1, 0.05]], pz = ez + 0.322, hull = []; for (const [c, a0, a1] of [[0, 3.95, 5.4], [1, 5.45, 7.85], [2, 1.57, 3.9]]) for (let q = 0; q <= 5; q++) { const a = a0 + (a1 - a0) * q / 5, [x, y, r2] = P3[c]; hull.push(V3(x + Math.cos(a) * r2, y + Math.sin(a) * r2, pz)); }
          g.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hull, true, 'catmullrom', 0.05), 60, 0.007, 5, true).toNonIndexed()); for (const [x, y, r2] of P3) { ch.push(put(cylZ(r2 - 0.007, r2 - 0.007, 0.02, 22), x, y, pz)); g.push(put(cylZ(0.014, 0.014, 0.026, 8), x, y, pz)); }
          for (const sx of [-1, 1]) for (let q = 0; q < 4; q++) { const z = ez - 0.2 + q * 0.133, top = V3(sx * 0.335, ey + 0.352, z); g.push(put(bx(0.06, 0.035, 0.075, 0.005), top.x, top.y, z, 0, 0, sx * 0.6)); rb.push(wire([top.clone().add(V3(sx * 0.02, 0, 0.02)), top.clone().add(V3(sx * 0.07, -0.03, 0.02)), V3(sx * 0.41, ey + 0.2, z + 0.02), V3(sx * 0.345, ey + 0.13, z + 0.02)], 0.0055, 5, 14)); } void cl;
          add(eng, mergeGeos(g), M.black, 0, 0, 0); add(eng, mergeGeos(ch), M.alu, 0, 0, 0); add(eng, mergeGeos(rb), M.rubber, 0, 0, 0); }
        for (const sx of [-1, 1]) {
          const tail = V3(sx * 0.2, ey - 0.12, 1.98);
          for (let k = 0; k < 4; k++) pipe(eng, [V3(sx * 0.32, ey + 0.05, ez - 0.22 + k * 0.15), V3(sx * 0.42, ey - 0.12, ez - 0.1 + k * 0.1), V3(sx * 0.3, ey - 0.16, ez + 0.36)], 0.018, M.polish);
          const tMid = V3(sx * 0.24, ey - 0.14, 1.85);
          pipe(eng, [V3(sx * 0.3, ey - 0.16, ez + 0.36), tMid, tail], 0.03, M.polish);
          const tOut = addExhaustTip(eng, tMid, tail, 0.03, M.polish, 1.22); tips.push(toRoot(tOut));
        }
      }
      // tail lights on the engine cage
      for (const sx of [-1, 1]) add(model, rbox(0.08, 0.05, 0.03, 0.01), M.tail, sx * 0.3, 0.78, 1.8, 0, 0, 0, false);
      { const g = []; for (const sx of [-1, 1]) { g.push(put(bx(0.094, 0.064, 0.02, 0.006), sx * 0.3, 0.78, 1.797)); for (const dx of [-0.015, 0.015]) g.push(put(new THREE.BoxGeometry(0.0025, 0.046, 0.003), sx * 0.3 + dx, 0.78, 1.8155)); } add(model, mergeGeos(g), M.black, 0, 0, 0, 0, 0, 0, false); }
      // wheels: polished five-spokes; a ribbed narrow front, a fat rear with a street tread; sand paddles and ribbed
      // sand fronts in the off-road package
      const fW = 0.145, rW = 0.235;
      const rim = (g, R, W, rimR) => {
        // (the barrel both sides: single-sided its inside vanished, seen from inboard and between the spokes)
        add(g, cylX(rimR, rimR, W * 0.85, 36, true), M.polishD || (M.polishD = Object.assign(M.polish.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
        add(g, cylX(rimR * 0.35, rimR * 0.4, 0.05, 24), M.polish, W * 0.28, 0, 0);
        // (five spokes, a recess milled down each; the lug nuts between them, the black hub cap and the valve)
        const sp = [], dk = [], nt = []; for (let k = 0; k < 5; k++) { const a = k * 2 * Math.PI / 5, b = rbox(0.03, rimR * 0.95, 0.06, 0.012); b.translate(0, rimR * 0.48, 0); sp.push(put(b, W * 0.26, 0, 0, a)); const c = bx(0.004, rimR * 0.42, 0.024, 0.0015); c.translate(0, rimR * 0.66, 0); dk.push(put(c, W * 0.26 + 0.0145, 0, 0, a)); nt.push(put(cylX(0.0085, 0.0095, 0.018, 6), W * 0.28 + 0.032, Math.cos(a + 0.628) * rimR * 0.235, Math.sin(a + 0.628) * rimR * 0.235)); }
        dk.push(put(cylX(0.022, 0.026, 0.02, 16), W * 0.28 + 0.032, 0, 0), put(cylX(0.004, 0.005, 0.03, 7), W * 0.36, Math.cos(0.4) * rimR * 0.9, Math.sin(0.4) * rimR * 0.9));
        add(g, mergeGeos(sp), M.polish, 0, 0, 0); add(g, mergeGeos(dk), M.black, 0, 0, 0); add(g, mergeGeos(nt), M.cast, 0, 0, 0);
        add(g, cylX(rimR * 0.97, rimR * 0.97, 0.01, 36), M.black, -W * 0.1, 0, 0);
        const lip = new THREE.TorusGeometry(rimR, 0.01, 8, 40); lip.rotateY(Math.PI / 2); add(g, lip, M.polish, W * 0.42, 0, 0);
      };
      // (the treads' tops on the physics' rolling radius, the carcass sunk under them by the tread's depth - the rib
      // fronts drew the stock front's 0.335 m carcass on a 0.3 m tyre and sank ~5 cm)
      const tyF = carcass(RF - 0.004, fW, 0.19), trF = blocks(RF - 0.004, fW, 60, [[0, 0.16, 0.8, 0], [0.3, 0.16, 0.8, 0], [-0.3, 0.16, 0.8, 0]], 0.008, 0);
      const tyR = carcass(RR - 0.006, rW, 0.19), trR = blocks(RR - 0.006, rW, 40, [[0.2, 0.3, 0.55, 0], [-0.2, 0.3, 0.55, 0.5], [0.44, 0.14, 0.5, 0.25], [-0.44, 0.14, 0.5, 0.75]], 0.01, 1);
      // (the package: rear paddles - a smooth carcass with rubber paddles across it - and ribbed sand fronts)
      const pRR = 0.381, pW = 0.28, tyP = carcass(pRR - 0.024, pW, 0.19);
      const pad = []; for (let k = 0; k < 14; k++) { const b = new THREE.BoxGeometry(pW * 0.9, 0.03, 0.022); b.translate(0, pRR - 0.015, 0); b.rotateX(k * Math.PI * 2 / 14); pad.push(b); }
      const padG = mergeGeos(pad);
      const rbR = 0.3, rbW = 0.15, tyRb = carcass(rbR - 0.01, rbW, 0.19);                     // 24x6-12
      const ribF = []; for (const ox of [-0.33, 0, 0.33]) { const t = new THREE.TorusGeometry(rbR - 0.009, 0.009, 6, 48); t.rotateY(Math.PI / 2); t.translate(ox * rbW, 0, 0); ribF.push(t); }
      const ribG = mergeGeos(ribF);
      // (the other package: off-road knobbies, 27x8.50-15 / 31x10.50R15 - big staggered blocks, shoulder lugs down the sides)
      const kF = 0.2, kRR = 0.39, kR = 0.267;
      const tyKF = carcass(0.331, kF, 0.19), trKF = blocks(0.331, kF, 26, [[0.22, 0.34, 0.5, 0], [-0.22, 0.34, 0.5, 0.5], [0.47, 0.12, 0.45, 0.25], [-0.47, 0.12, 0.45, 0.75]], 0.018, 1);
      const tyKR = carcass(kRR - 0.018, kR, 0.19), trKR = blocks(kRR - 0.018, kR, 28, [[0.22, 0.34, 0.5, 0], [-0.22, 0.34, 0.5, 0.5], [0.47, 0.12, 0.45, 0.25], [-0.47, 0.12, 0.45, 0.75]], 0.022, 1);
      makeWheels((w, R) => {
        if (w.front) { w.stock.push(add(w.spin, tyF, M.rubber, 0, 0, 0), add(w.spin, trF, M.rubber, 0, 0, 0)); w.pkg.push(add(w.spin, tyRb, M.rubber, 0, 0, 0), add(w.spin, ribG, M.rubber, 0, 0, 0)); rim(w.spin, R, fW, 0.19);
          w.knob.push(add(w.spin, tyKF, M.rubber, 0, 0, 0), add(w.spin, trKF, M.rubber, 0, 0, 0)); }
        else { w.stock.push(add(w.spin, tyR, M.rubber, 0, 0, 0), add(w.spin, trR, M.rubber, 0, 0, 0)); w.pkg.push(add(w.spin, tyP, M.rubber, 0, 0, 0), add(w.spin, padG, M.rubber, 0, 0, 0)); rim(w.spin, R, rW, 0.19);
          w.knob.push(add(w.spin, tyKR, M.rubber, 0, 0, 0), add(w.spin, trKR, M.rubber, 0, 0, 0)); }
        for (const m of w.pkg.concat(w.knob)) m.visible = false;
        add(w.flip, cylX(0.11, 0.11, 0.06, 24), M.cast, -0.03, 0, 0);                                                  // drum
      });
      // front: the VW beam (two tubes across), trailing arms back to the spindles, yellow coil-overs; back: trailing arms
      // and axle shafts from the transaxle, a shock each side
      const bz = zF - 0.32;
      tubeAB(model, V3(-0.5, 0.5, bz), V3(0.5, 0.5, bz), 0.035, M.black); tubeAB(model, V3(-0.5, 0.4, bz), V3(0.5, 0.4, bz), 0.035, M.black);
      for (const sx of [-1, 1]) tubeAB(model, V3(sx * 0.42, 0.4, bz), V3(sx * 0.42, 0.84, bz + 0.02), 0.028, M.black);
      for (const i of [0, 1]) {
        const sx = i === 0 ? -1 : 1;
        // (the arms, the rear trailing arms and the axle shafts all end on the drum's inner face - they stopped 3-6 cm short)
        link(M.black, 0.022, V3(sx * 0.48, 0.5, bz), { w: i, o: V3(-sx * 0.06, 0.07, 0) });
        link(M.black, 0.022, V3(sx * 0.48, 0.4, bz), { w: i, o: V3(-sx * 0.06, -0.06, 0) });
        link(M.polish, 0.011, V3(-0.16, 0.37, -1.34), { w: i, turn: true, o: V3(-sx * 0.05, 0.02, -0.075) });             // (the tie rod off the steering box)
        shock(V3(sx * 0.42, 0.84, bz + 0.02), { w: i, o: V3(-sx * 0.2, -0.02, -0.1) }, M.yellow, true, 0.026);          // (stood inboard, clear of the tyre at full lock)
        link(M.black, 0.017, { w: i, o: V3(-sx * 0.05, -0.05, -0.01) }, { w: i, o: V3(-sx * 0.21, -0.03, -0.104) });       // (the arm its foot is bolted to)
      }
      for (const i of [2, 3]) {
        const sx = i === 2 ? -1 : 1;
        link(M.black, 0.03, V3(sx * 0.52, 0.34, 0.55), { w: i, o: V3(-sx * 0.06, -0.02, 0) });
        link(M.black, 0.022, V3(sx * 0.16, 0.38, zR), { w: i, o: V3(-sx * 0.06, 0, 0) });
        shock(V3(sx * 0.42, 0.92, 0.92), { w: i, o: V3(-sx * 0.1, 0.0, -0.12) }, LS ? M.red : M.yellow, true, 0.028);
      }
      // the lamps' beams
      for (const sx of [-1, 1]) {
        const sl = new THREE.SpotLight(0xfff2d8, 0, 90, 0.5, 0.5, 1.3);
        sl.position.copy(toRoot(V3(sx * 0.3, 1.6, -0.42))); sl.target.position.copy(toRoot(V3(sx * 0.8, 0, -35)));
        rootG.add(sl); rootG.add(sl.target); sl.visible = false; spots.push(sl);
      }
    }

    if (TT) buildTrophy(); else buildBuggy();

    // ---------------------------------------------------------------- per frame
    const _e = new THREE.Vector3();
    function afterWheels() {
      if (rearAxle) {
        const pl = wheels[2].corner.position, pr = wheels[3].corner.position;
        rearAxle.position.addVectors(pl, pr).multiplyScalar(0.5);
        _d.subVectors(pr, pl).normalize(); rearAxle.quaternion.setFromUnitVectors(V3(1, 0, 0), _d);
      }
      for (const r of rods) { endPos(r.A, _a); endPos(r.B, _b); placeRod(r.m, _a, _b); }
      for (const s of shocks) {
        endPos(s.top, _a); endPos(s.bot, _b);
        _d.subVectors(_b, _a); const len = _d.length(); _d.normalize();
        const bl = Math.min(len * 0.55, TT ? 0.5 : 0.22);
        _e.copy(_a).addScaledVector(_d, bl); placeRod(s.body, _a, _e); placeRod(s.shaft, _e, _b);
        const c1 = _e.clone().addScaledVector(_d, -bl * 0.1); _e.copy(_a).addScaledVector(_d, 0.05); placeRod(s.cap, _a, _e);
        if (s.coil) placeRod(s.coil, c1.clone().addScaledVector(_d, -bl * 0.5), _b.clone().addScaledVector(_d, -Math.min(0.05, len * 0.1)));
      }
    }
    function setPaint(name) { const c = PAINTS[name]; if (c === undefined) return; M.paint.color.setHex(c); repaint(c); }
    function setLights(o) {
      M.tail.emissiveIntensity = o.brake ? 5 : (o.night || o.headlights ? 1.4 : 0.4);
      M.head.emissiveIntensity = o.headlights ? 4 : 0.15; M.led.emissiveIntensity = o.headlights ? 3 : 0.35; M.amber.emissiveIntensity = o.headlights ? 2 : 0.3;
      for (const s of spots) { s.visible = !!o.headlights; s.intensity = o.headlights ? 220 : 0; }
    }
    function setTires(front, rear) {
      if (TT) {
        for (const w of wheels) {
          const t = w.front ? front : rear, pkg = t === 'ttRib' || t === 'ttPaddle', mud = t === 'ttMud';
          for (const m of w.stock) m.visible = !pkg && !mud; for (const m of w.pkg) m.visible = pkg; for (const m of w.knob) m.visible = mud;
        }
        return;
      }
      for (const w of wheels) {
        const t = w.front ? front : rear, knob = t === 'buggyKnobF' || t === 'buggyKnobR', pkg = !knob && t !== (w.front ? 'buggyF' : 'buggyR');
        for (const m of w.stock) m.visible = !pkg && !knob; for (const m of w.pkg) m.visible = pkg; for (const m of w.knob) m.visible = knob;
      }
    }
    // cockpit view: the driver goes (you're in their seat); the trophy truck's cab shell stays - you look out of it
    function setInteriorVisible(v, cp) { if (driver) driver.visible = !cp; }
    const noop = () => {};
    afterWheels();
    rootG.traverse((o) => { if (o.isMesh && o.material && o.material.transparent) o.castShadow = false; });
    return {
      root: rootG, model, exterior: model, interior: cockpit, wheels, steerWheel, eye: toRoot(eye),
      exhaustTips: tips, materials: M, headlights: spots, tailLens: [], mirrors: [], afterWheels,
      setPaint, setLights, setTires, setInteriorVisible, setTransmission: noop, drawCluster, drawScreen: noop, setChute: noop,
      variant: CAR, cls: VER,
    };
  }

  root.HCOffroad = { build };
})(typeof self !== 'undefined' ? self : this);
