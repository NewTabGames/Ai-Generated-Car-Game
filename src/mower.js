/* Hellcat Drive — procedural racing lawn mowers.
   B-Prepared: a full-size garden tractor as it left the factory - stamped-steel frame, a rounded hood over the V-twin with
   the headlights taped over (the rules), the dash tower and a tilted steering wheel, running boards, the cutting deck hung
   empty underneath with its side chute, a fender pan over the rear tyres with a high-back seat on it, turf tyres on
   steel wheels, open pipes out the sides, a pod filter poking out of the hood, a loop bumper at the back.
   FX: a hand-built tube chassis under a lower lawn tractor hood with a scoop, a go-kart seat down in the frame, nerf bars
   and loop bumpers (the rules), a deck shell, small rear fenders with a spoiler, kart dirt tyres on aluminium rims.
   Record: a long carbon-and-red lawn tractor body over a superbike four - radiator behind the grille, the 4-into-1 down
   the right side to a big silencer, gold 10 in wheels on racing slicks, a roll hoop behind the seat, a carbon deck.
   The driver sits up on the seat in a race suit and full-face helmet, the kill-switch lanyard clipped to the dash.
   Model space: origin on the ground under the wheelbase centre, +X right, +Y up, forward = -Z.
   Returns the same interface as HCCarModel.build. */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  function build(THREE, opts) {
    opts = opts || {};
    const CLS = opts.cls === 'fx' ? 'fx' : opts.cls === 'rec' ? 'rec' : 'bp';
    const BP = CLS === 'bp', FX = CLS === 'fx', REC = CLS === 'rec';
    const cgH = opts.cgHeight || 0.42, zOff = opts.zOff || 0;
    const cgToFront = opts.cgToFront || 0.68, cgToRear = opts.cgToRear || 0.54;
    const L = cgToFront + cgToRear, zF = -L / 2, zR = L / 2;
    const RF = opts.wheelRadiusF || 0.19, RR = opts.wheelRadiusR || 0.254;
    const WF = BP ? 0.152 : FX ? 0.115 : 0.19, WR = BP ? 0.254 : FX ? 0.178 : 0.19;
    const trackF = opts.trackF || 0.82, trackR = opts.trackR || 0.78;
    const PAINTS = (root.HCCarModel && root.HCCarModel.PAINTS) || { 'Sublime': 0x6cbf2a };
    const NUM = BP ? '17' : FX ? '88' : '1';
    const rootG = new THREE.Group(); rootG.name = 'mower';
    const model = new THREE.Group(); model.position.set(0, -cgH, zOff); rootG.add(model);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const toRoot = (v) => v.clone().add(V3(0, -cgH, zOff));

    // ---------------------------------------------------------------- helpers
    function canvasTex(w, h, draw) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
      draw(g, w, h);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
    }
    const add = (parent, geo, mat, x, y, z, rx, ry, rz, cast) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      m.castShadow = cast !== false; m.receiveShadow = true;
      parent.add(m); return m;
    };
    function rbox(w, h, d, r) {
      r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
      const s = new THREE.Shape(), x0 = -w / 2 + r, y0 = -h / 2 + r, x1 = w / 2 - r, y1 = h / 2 - r;
      s.moveTo(x0, -h / 2 + r); s.lineTo(x0, y1); s.lineTo(x1, y1); s.lineTo(x1, y0); s.lineTo(x0, y0);
      const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 4 });
      g.translate(0, 0, -(d - 2 * r) / 2); return g;
    }
    const tubeAB = (parent, a, b, r, mat, seg) => {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      const m = add(parent, new THREE.CylinderGeometry(r, r, len, seg || 10), mat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      return m;
    };
    const pipe = (parent, pts, r, mat) => add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 10, r, 12, false), mat, 0, 0, 0);
    const cylX = (r0, r1, len, seg, open) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24, 1, !!open); g.rotateZ(Math.PI / 2); return g; };
    function latheX(pts, seg) { const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg || 40); g.rotateZ(-Math.PI / 2); return g; }
    function mergeGeos(list) {
      const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
      let n = 0; for (const g of parts) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
      for (const g of parts) { if (!g.attributes.normal) g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      out.computeBoundingSphere(); return out;
    }
    // detail helpers: geometry built in place, in model coordinates, for mergeGeos to join into one mesh a material
    // (races put a field of these on the course)
    const _yU = V3(0, 1, 0), _zU = V3(0, 0, 1);
    const gAt = (g, x, y, z, rx, ry, rz) => { if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0))); g.translate(x || 0, y || 0, z || 0); return g; };
    const gBox = (w, h, d, x, y, z, rx, ry, rz) => gAt(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
    const gTube = (a, b, r, seg) => { const d = V3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), seg || 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_yU, d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; };
    const gPipe = (pts, r, n, seg) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n || pts.length * 6, r, seg || 6, false);
    // (a bolt head standing on a surface at p along its normal n; a ring lying on it)
    const gBolt = (p, n, r, h, seg) => { const N = seg || 6, g = mergeGeos([new THREE.CylinderGeometry(r * 0.8, r, h, N, 1, true).translate(0, h / 2, 0), new THREE.CircleGeometry(r * 0.8, N, Math.PI / 2).rotateX(-Math.PI / 2).translate(0, h, 0)]); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_yU, n)); g.translate(p.x, p.y, p.z); return g; };
    const gRing = (p, n, R, r, a, b) => { const g = new THREE.TorusGeometry(R, r, a || 5, b || 16); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_zU, n)); g.translate(p.x, p.y, p.z); return g; };
    // the FX's kart seat, one moulded shell: a section swept from the front lip along the bottom and up the back, flat in the
    // middle and rolling up into the sides, a bead rolled round its edge
    function bucketSeat(dz) {
      // ([z, y] up the middle, [z, y] of the side's top edge abreast of it, the width there)
      const x = 0, half = 0.197, path = [[0.08, 0.225, 0.07, 0.272, 0.9], [0.11, 0.212, 0.1, 0.287, 0.96], [0.22, 0.205, 0.19, 0.315, 1], [0.34, 0.205, 0.26, 0.348, 1], [0.42, 0.218, 0.302, 0.378, 1], [0.465, 0.255, 0.33, 0.408, 1], [0.49, 0.32, 0.355, 0.442, 1], [0.515, 0.41, 0.39, 0.492, 1], [0.545, 0.51, 0.445, 0.558, 0.98], [0.575, 0.61, 0.512, 0.632, 0.92], [0.6, 0.69, 0.582, 0.692, 0.8]];
      const N = 20, pos = [], idx = [], P = path.map(([z, y]) => V3(0, y, z + dz)), rows = path.length;
      path.forEach(([z0, y0, ez, ey, kw], i) => { const n = V3(0, ey - y0, ez - z0), H = n.length(), w = half * kw, r = Math.min(0.055, H); n.multiplyScalar(1 / H);
        for (let k = 0; k <= N; k++) { const u = k / N * 2 - 1, a = Math.abs(u), q = Math.max(0, (a - 0.5) / 0.5), sgn = u < 0 ? -1 : 1; let px, o;
          if (a < 0.5) { px = a / 0.5 * (w - r); o = 0; } else if (q < 0.6) { const g = q / 0.6 * Math.PI / 2; px = w - r + r * Math.sin(g); o = r * (1 - Math.cos(g)); } else { px = w + 0.014 * (q - 0.6) / 0.4; o = r + (H - r) * (q - 0.6) / 0.4; }
          pos.push(x + sgn * px, P[i].y + n.y * o, P[i].z + n.z * o); } });
      for (let i = 0; i < rows - 1; i++) for (let k = 0; k < N; k++) { const a = i * (N + 1) + k, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const at = (i, k) => V3().fromArray(pos, (i * (N + 1) + k) * 3), edge = []; for (let k = 0; k <= N; k += 4) edge.push(at(0, k)); for (let i = 1; i < rows; i++) edge.push(at(i, N)); for (let k = N - 4; k >= 0; k -= 4) edge.push(at(rows - 1, k)); for (let i = rows - 2; i > 0; i--) edge.push(at(i, 0));
      return mergeGeos([g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), 72, 0.0075, 6, true)]);
    }
    // a (z, y) side profile extruded across the mower, centred on x = 0, w wide, with rounded edges
    function profile(pts, w, bevel) {
      const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
      const b = bevel || 0.03;
      const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 8 });
      g.rotateY(Math.PI / 2); g.scale(1, 1, -1);
      const p = g.attributes.position;
      if (!g.index) for (let k = 0; k < p.count; k += 3) for (const a of [p, g.attributes.uv]) { const sz = a.itemSize; for (let c = 0; c < sz; c++) { const t = a.array[(k + 1) * sz + c]; a.array[(k + 1) * sz + c] = a.array[(k + 2) * sz + c]; a.array[(k + 2) * sz + c] = t; } }
      g.translate(-(w / 2 - b), 0, 0); g.computeVertexNormals();
      return g;
    }
    // a smooth curve through control points, sampled for profile()
    const curve = (cp, n) => new THREE.CatmullRomCurve3(cp.map(([z, y]) => V3(z, y, 0))).getPoints(n || 24).map((p) => [p.x, p.y]);

    // ---------------------------------------------------------------- materials
    const M = {};
    M.paint = new THREE.MeshPhysicalMaterial({ color: PAINTS[opts.paint] || 0x6cbf2a, metalness: 0.05, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.12 });
    M.frame = new THREE.MeshStandardMaterial({ color: BP ? 0x2a2b2e : 0x151517, roughness: 0.45, metalness: 0.6 });
    M.black = new THREE.MeshStandardMaterial({ color: 0x141415, roughness: 0.6, metalness: 0.1 });
    M.vinyl = new THREE.MeshStandardMaterial({ color: 0x19191a, roughness: 0.45, metalness: 0.05 });
    M.rubber = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.92 });
    M.rim = new THREE.MeshStandardMaterial({ color: BP ? 0xf2c417 : FX ? 0xc9ccd1 : 0xc9a13a, roughness: BP ? 0.4 : 0.25, metalness: BP ? 0.3 : 0.85 });
    M.chrome = new THREE.MeshStandardMaterial({ color: 0xdcdcdc, roughness: 0.08, metalness: 1 });
    M.alu = new THREE.MeshStandardMaterial({ color: 0xb4b8be, roughness: 0.35, metalness: 0.85 });
    M.cast = new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: 0.5, metalness: 0.7 });
    M.deck = new THREE.MeshStandardMaterial({ color: REC ? 0x1c1d20 : 0x2c2e31, roughness: REC ? 0.3 : 0.55, metalness: REC ? 0.4 : 0.5 });
    M.carbon = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.28, metalness: 0.45 });
    M.red = new THREE.MeshStandardMaterial({ color: 0xc81a1a, roughness: 0.4, metalness: 0.3 });
    M.suit = new THREE.MeshStandardMaterial({ color: BP ? 0x243a8a : FX ? 0xa51c1c : 0x1b1b1d, roughness: 0.8 });
    M.helmet = new THREE.MeshPhysicalMaterial({ color: BP ? 0xf2f2f2 : FX ? 0xf2c417 : 0xc81a1a, roughness: 0.25, clearcoat: 1 });
    M.visor = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.05, metalness: 0.8 });
    M.mesh = new THREE.MeshStandardMaterial({ map: canvasTex(128, 64, (g, w, h) => {
      g.fillStyle = '#060607'; g.fillRect(0, 0, w, h); g.strokeStyle = '#34363a'; g.lineWidth = 2;
      for (let x = -h; x < w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); g.beginPath(); g.moveTo(x + h, 0); g.lineTo(x, h); g.stroke(); }
    }), roughness: 0.6, metalness: 0.4 });
    M.tape = new THREE.MeshStandardMaterial({ color: 0x0e0e0f, roughness: 0.7 });
    M.lamp = new THREE.MeshStandardMaterial({ color: 0xcfd6de, roughness: 0.2, metalness: 0.6 });
    const numTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = '#111'; g.font = '900 150px Impact, "Arial Black", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(NUM, w / 2, h / 2 - 12);
      g.font = 'bold 40px Arial'; g.fillText(BP ? 'B-PREP' : FX ? 'FX' : 'RECORD', w / 2, h - 34);
    });
    M.num = new THREE.MeshStandardMaterial({ map: numTex, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });

    // ---------------------------------------------------------------- frame
    const chassis = new THREE.Group(); model.add(chassis);
    const T = (a, b, r, mat) => tubeAB(chassis, a, b, r || 0.016, mat || M.frame, 10);
    const zNose = BP ? -1.0 : FX ? -1.0 : -1.32, zTail = zR + (BP ? 0.3 : FX ? 0.28 : 0.4);
    if (BP) {
      // two stamped channels, nose to tail, and the front axle beam on its centre pivot; a closed-loop rear bumper
      for (const sx of [-1, 1]) add(chassis, new THREE.BoxGeometry(0.035, 0.1, zTail - zNose - 0.1), M.frame, sx * 0.2, 0.24, (zNose + zTail) / 2 + 0.03);
      add(chassis, new THREE.BoxGeometry(trackF - WF - 0.16, 0.06, 0.07), M.frame, 0, RF, zF);
      add(chassis, cylX(0.025, 0.025, 0.1, 12), M.cast, 0, RF + 0.04, zF);
      for (const y of [0.2, 0.34]) T(V3(-0.3, y, zTail + 0.04), V3(0.3, y, zTail + 0.04), 0.017, M.black);
      for (const sx of [-1, 1]) { T(V3(sx * 0.3, 0.2, zTail + 0.04), V3(sx * 0.3, 0.34, zTail + 0.04), 0.017, M.black); T(V3(sx * 0.3, 0.27, zTail + 0.04), V3(sx * 0.2, 0.24, zTail - 0.1), 0.015, M.black); }
    } else {
      // tube chassis: rails, cross tubes, the front axle welded in, nerf bars with their outer hoops, loop bumpers
      const y0 = FX ? 0.12 : 0.16, hw = FX ? 0.2 : 0.24;
      for (const sx of [-1, 1]) {
        T(V3(sx * hw * 0.8, y0 + 0.08, zNose + 0.05), V3(sx * hw, y0, zF + 0.1), 0.02); T(V3(sx * hw, y0, zF + 0.1), V3(sx * hw, y0, zR + 0.05), 0.02);
        T(V3(sx * hw, y0, zR + 0.05), V3(sx * hw * 0.8, y0 + 0.08, zTail - 0.05), 0.02);
        // nerf bars: out to just inside the tyres' outer faces, with the kart-style second hoop
        const nx = sx * ((FX ? trackR : trackF) / 2 + 0.02);
        T(V3(sx * hw, y0, zF + 0.22), V3(nx, y0 + 0.02, zF + 0.3), 0.014); T(V3(nx, y0 + 0.02, zF + 0.3), V3(nx, y0 + 0.02, zR - 0.28), 0.014);
        T(V3(nx, y0 + 0.02, zR - 0.28), V3(sx * hw, y0, zR - 0.2), 0.014);
        T(V3(sx * hw, y0 + 0.1, zF + 0.3), V3(nx - sx * 0.05, y0 + 0.12, zF + 0.34), 0.012); T(V3(nx - sx * 0.05, y0 + 0.12, zF + 0.34), V3(nx - sx * 0.05, y0 + 0.12, zR - 0.32), 0.012);
      }
      for (const z of [zNose + 0.05, zF + 0.1, 0, zR + 0.05, zTail - 0.05]) { const w = z === zNose + 0.05 || z === zTail - 0.05 ? hw * 0.8 : hw; T(V3(-w, z === zNose + 0.05 || z === zTail - 0.05 ? y0 + 0.08 : y0, z), V3(w, z === zNose + 0.05 || z === zTail - 0.05 ? y0 + 0.08 : y0, z), 0.016); }
      add(chassis, new THREE.BoxGeometry(trackF - WF - 0.16, 0.05, 0.05), M.frame, 0, RF, zF);
      // front bumper (as wide as the hood) and the closed-loop rear bumper
      const bw = FX ? 0.28 : 0.34;
      T(V3(-bw, y0 + 0.12, zNose - 0.06), V3(bw, y0 + 0.12, zNose - 0.06), 0.017);
      for (const sx of [-1, 1]) T(V3(sx * bw, y0 + 0.12, zNose - 0.06), V3(sx * hw * 0.8, y0 + 0.08, zNose + 0.06), 0.015);
      const rb = FX ? 0.36 : 0.45;
      for (const y of [y0 + 0.06, y0 + 0.2]) T(V3(-rb, y, zTail + 0.06), V3(rb, y, zTail + 0.06), 0.017);
      for (const sx of [-1, 1]) { T(V3(sx * rb, y0 + 0.06, zTail + 0.06), V3(sx * rb, y0 + 0.2, zTail + 0.06), 0.017); T(V3(sx * rb, y0 + 0.13, zTail + 0.06), V3(sx * hw * 0.8, y0 + 0.08, zTail - 0.05), 0.015); }
    }
    // the front axle beam's ends: the kingpins, the chassis's (the spindles swing about them - afterWheels). On the steering
    // wheel group they orbited the wheel's centre, several cm fore and aft off the beam's end, which hung in mid-air (and
    // the record mower's beam ran on into its wide wheels' rims)
    for (const sx of [-1, 1]) add(chassis, new THREE.CylinderGeometry(0.016, 0.016, 0.12, 8), M.frame, sx * (trackF / 2 - WF / 2 - 0.08), RF + 0.01, zF);
    // the cutting deck (blades out): a rounded housing hung under the middle, 2.5 in off the ground
    {
      const dw = BP ? 1.06 : FX ? 0.76 : 1.0, dl = BP ? 0.56 : FX ? 0.46 : 0.6, dz = BP ? -0.12 : FX ? -0.1 : -0.05;
      add(chassis, rbox(dw, 0.1, dl, 0.045), M.deck, 0, 0.115, dz);
      add(chassis, rbox(dw - 0.08, 0.02, dl - 0.08, 0.008), M.deck, 0, 0.17, dz);
      if (BP) { const ch = add(chassis, rbox(0.2, 0.08, 0.22, 0.02), M.deck, dw / 2 + 0.07, 0.12, dz + 0.04); ch.rotation.y = -0.3; }
      if (REC) for (const sx of [-1, 1]) add(chassis, new THREE.CylinderGeometry(0.06, 0.06, 0.06, 20), M.alu, sx * 0.24, 0.19, dz);   // blade motors
      // (what holds it and drove it: four hanger links down from the frame, the blade spindles' covers with their nuts on its
      // top, the washout port; the garden tractor's gauge wheels at its back corners, its chute's hinge rod, and the bolts
      // round its skirt)
      const hw = BP ? 0.222 : FX ? 0.2 : 0.24, hy = BP ? 0.24 : FX ? 0.12 : 0.16, dk = [], db = [];
      if (BP) for (const sx of [-1, 1]) for (const z of [dz - 0.2, dz + 0.2]) { dk.push(gBox(0.008, 0.1, 0.03, sx * hw, 0.21, z)); db.push(gBolt(V3(sx * (hw + 0.004), 0.245, z), V3(sx, 0, 0), 0.009, 0.008), gBolt(V3(sx * (hw + 0.004), 0.187, z), V3(sx, 0, 0), 0.009, 0.008)); }
      if (!REC) for (const sx of [-1, 1]) { const x = sx * (BP ? 0.4 : 0.34); dk.push(gAt(new THREE.CylinderGeometry(0.052, 0.06, 0.028, 22), x, 0.19, dz)); db.push(gBolt(V3(x, 0.203, dz), _yU, 0.014, 0.014)); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.6; db.push(gBolt(V3(x + Math.cos(a) * 0.066, 0.18, dz + Math.sin(a) * 0.066), _yU, 0.006, 0.006)); } }
      for (let k = 0; k < 7; k++) for (const f of [-1, 1]) { const x = (k - 3) * (dw - 0.12) / 6; db.push(gBolt(V3(x, 0.18, dz + f * (dl / 2 - 0.055)), _yU, 0.007, 0.006)); }
      if (BP) { for (const sx of [-1, 1]) { const x = sx * 0.46, z = dz + dl / 2 + 0.055; dk.push(gBox(0.008, 0.08, 0.02, x - sx * 0.024, 0.09, z), gBox(0.03, 0.02, 0.09, x - sx * 0.028, 0.125, z - 0.035)); db.push(gTube(V3(x - sx * 0.03, 0.055, z), V3(x + sx * 0.024, 0.055, z), 0.007, 8)); }
        add(chassis, mergeGeos([-1, 1].flatMap((sx) => [gAt(cylX(0.05, 0.05, 0.036, 20), sx * 0.46, 0.055, dz + dl / 2 + 0.055)])), M.rubber, 0, 0, 0);
        db.push(gTube(V3(dw / 2 + 0.004, 0.158, dz - 0.1), V3(dw / 2 + 0.036, 0.166, dz + 0.17), 0.007, 8)); }
      if (dk.length) add(chassis, mergeGeos(dk), M.cast, 0, 0, 0); add(chassis, mergeGeos(db), M.alu, 0, 0, 0, 0, 0, 0, false);
    }

    // ---------------------------------------------------------------- body: hood, dash, footrests, fender pan, seat
    const body = new THREE.Group(); model.add(body);
    const HW2 = BP ? 0.56 : FX ? 0.5 : 0.62;              // hood width
    let hoodPts;
    if (BP) hoodPts = [[-0.3, 0.27]].concat(curve([[-0.3, 0.66], [-0.6, 0.63], [-0.88, 0.585], [-0.985, 0.52], [-1.0, 0.4], [-0.985, 0.27]]));
    else if (FX) hoodPts = [[-0.34, 0.2]].concat(curve([[-0.34, 0.54], [-0.62, 0.5], [-0.88, 0.45], [-0.99, 0.38], [-1.0, 0.3], [-0.985, 0.21]]));
    else hoodPts = [[-0.4, 0.25]].concat(curve([[-0.4, 0.7], [-0.8, 0.64], [-1.15, 0.56], [-1.3, 0.46], [-1.33, 0.36], [-1.31, 0.26]]));
    add(body, profile(hoodPts, HW2, 0.035), M.paint, 0, 0, 0);
    // grille and the hood's front: a black mesh inset, the headlights (taped over, as the rules want) and the number
    const zFront = BP ? -1.0 : FX ? -1.0 : -1.33, gy = BP ? 0.48 : FX ? 0.33 : 0.45;
    add(body, new THREE.PlaneGeometry(HW2 - 0.16, BP ? 0.15 : 0.12), M.mesh, 0, gy, zFront - 0.036, 0, Math.PI, 0, false);
    // (a frame round it with bars across; bezels round the taped lamps)
    { const w = HW2 - 0.15, h = BP ? 0.16 : 0.13, z = zFront - 0.037, l = [gBox(w, 0.01, 0.012, 0, gy + h / 2, z), gBox(w, 0.01, 0.012, 0, gy - h / 2, z), gBox(0.01, h, 0.012, w / 2, gy, z), gBox(0.01, h, 0.012, -w / 2, gy, z)];
      if (!FX) for (const dy of [-0.3, 0, 0.3]) l.push(gBox(w, 0.005, 0.01, 0, gy + dy * h, z));
      if (BP) for (const sx of [-1, 1]) for (const [bw, bh, dx, dy] of [[0.116, 0.008, 0, 0.034], [0.116, 0.008, 0, -0.034], [0.008, 0.07, 0.056, 0], [0.008, 0.07, -0.056, 0]]) l.push(gBox(bw, bh, 0.026, sx * 0.17 + dx, 0.5 + dy, -1.042, 0));
      add(body, mergeGeos(l), REC ? M.black : M.chrome, 0, 0, 0, 0, 0, 0, false);
      // (its housing back into the nose, which falls away behind the grille's top edge; the garden tractor's plate on a block)
      add(body, mergeGeos([gBox(w - 0.004, h - 0.004, 0.09, 0, gy, z + 0.046), ...(BP ? [gBox(0.128, 0.128, 0.03, 0, 0.33, zFront - 0.0295)] : [])]), M.black, 0, 0, 0, 0, 0, 0, false); }
    if (BP) for (const sx of [-1, 1]) {
      add(body, rbox(0.1, 0.06, 0.02, 0.01), M.lamp, sx * 0.17, 0.5, -1.042, 0.2, 0, 0, false);
      for (const a of [0.5, -0.5]) add(body, new THREE.BoxGeometry(0.11, 0.016, 0.004), M.tape, sx * 0.17, 0.5, -1.054, 0.2, 0, a, false);
    }
    // race numbers, visible from all four sides (the rules): the front, both sides of the hood, and the back (the seat
    // back, or the FX's spoiler)
    if (!BP) { const y = FX ? 0.33 : 0.3; add(body, new THREE.PlaneGeometry(0.14, 0.14), M.num, 0, y, zNose - 0.085, 0, Math.PI, 0, false); add(body, rbox(0.144, 0.144, 0.008, 0.003), M.black, 0, y, zNose - 0.08); }     // (on a plate against the bumper)
    else add(body, new THREE.PlaneGeometry(0.13, 0.13), M.num, 0, 0.33, zFront - 0.045, 0, Math.PI, 0, false);
    for (const sx of [-1, 1]) add(body, new THREE.PlaneGeometry(0.2, 0.2), M.num, sx * (HW2 / 2 + 0.002), BP ? 0.485 : FX ? (sx > 0 ? 0.345 : 0.37) : 0.52, BP ? -0.62 : FX ? (sx > 0 ? -0.79 : -0.6) : -0.52, 0, sx * Math.PI / 2, 0, false);   // (the FX's right one ahead of its exhaust)
    if (FX) {
      // hood scoop down the middle
      const sc = profile([[-0.42, 0.53], [-0.42, 0.6], [-0.48, 0.61], [-0.8, 0.54], [-0.82, 0.5], [-0.42, 0.5]], 0.26, 0.02);
      add(body, sc, M.black, 0, 0, 0);
      add(body, new THREE.PlaneGeometry(0.2, 0.06), M.mesh, 0, 0.525, -0.825, 0, Math.PI, 0, false);
    }
    if (REC) {
      // side vents for the radiator's air, a clear wind deflector over the dash
      for (const sx of [-1, 1]) add(body, new THREE.PlaneGeometry(0.4, 0.14), M.mesh, sx * (HW2 / 2 + 0.002), 0.47, -0.8, 0, sx * Math.PI / 2, 0, false);
      const ws = add(body, new THREE.PlaneGeometry(0.46, 0.2), new THREE.MeshPhysicalMaterial({ color: 0x9aa6b0, roughness: 0.05, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }), 0, 0.8, -0.452, 0.6, 0, 0, false);
      ws.castShadow = false;
      // (raked back from the hood; its bottom edge clamped under a strip, a bead along the top)
      add(ws, mergeGeos([gBox(0.47, 0.022, 0.01, 0, -0.092, 0), gBox(0.46, 0.006, 0.006, 0, 0.1, 0), ...[-0.18, 0, 0.18].map((x) => gBolt(V3(x, -0.092, -0.005), V3(0, 0, -1), 0.008, 0.006)), ...[-0.18, 0, 0.18].map((x) => gBolt(V3(x, -0.092, 0.005), _zU, 0.008, 0.006))]), M.black, 0, 0, 0, 0, 0, 0, false);
    }
    // dash tower (steering column, fuel cap, the kill switch)
    const dashZ = BP ? -0.27 : FX ? -0.31 : -0.37, dashTop = BP ? 0.74 : FX ? 0.6 : 0.78;
    add(body, rbox(BP ? 0.34 : 0.3, dashTop - 0.2, 0.14, 0.04), BP ? M.paint : M.black, 0, (dashTop + 0.2) / 2, dashZ);
    add(body, new THREE.CylinderGeometry(0.03, 0.03, 0.02, 14), M.black, 0.1, dashTop + 0.01, dashZ);
    add(body, new THREE.CylinderGeometry(0.018, 0.018, 0.025, 10), M.red, -0.09, dashTop + 0.01, dashZ - 0.02);
    // detail: the dash - a bezel round the display with two warning lamps, the key, the throttle lever out of a slot in the
    // tower's right flank and the choke's out of its left
    { const dw2 = (BP ? 0.34 : 0.3) / 2, z = dashZ + 0.04, fz = dashZ + 0.07, fy = dashTop - 0.1, bk = [], br = [];
      br.push(gBox(0.18, 0.008, 0.012, 0, fy + 0.045, fz), gBox(0.18, 0.008, 0.012, 0, fy - 0.045, fz), gBox(0.008, 0.098, 0.012, 0.086, fy, fz), gBox(0.008, 0.098, 0.012, -0.086, fy, fz), gBolt(V3(0.07, fy - 0.085, fz), _zU, 0.017, 0.01, 16), gBox(0.004, 0.026, 0.024, 0.07, fy - 0.085, fz + 0.016), ...[-0.05, -0.02].map((x) => gRing(V3(x, fy - 0.085, fz + 0.002), _zU, 0.0105, 0.003, 5, 14)));
      for (const [sx, m] of [[1, M.black], [-1, M.red]]) { bk.push(gBox(0.006, 0.12, 0.016, sx * dw2, dashTop - 0.13, z)); br.push(gPipe([V3(sx * (dw2 - 0.005), dashTop - 0.12, z), V3(sx * (dw2 + 0.02), dashTop - 0.1, z), V3(sx * (dw2 + 0.03), dashTop - 0.05, z)], 0.0045, 10, 6)); add(body, new THREE.SphereGeometry(0.014, 12, 8), m, sx * (dw2 + 0.03), dashTop - 0.045, z); }
      add(body, mergeGeos(bk), BP ? M.black : M.cast, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(br), M.chrome, 0, 0, 0, 0, 0, 0, false);
      add(body, gBolt(V3(-0.05, fy - 0.085, fz), _zU, 0.011, 0.006, 12), M.red, 0, 0, 0, 0, 0, 0, false); add(body, gBolt(V3(-0.02, fy - 0.085, fz), _zU, 0.011, 0.006, 12), new THREE.MeshStandardMaterial({ color: 0x2f9e44, roughness: 0.3 }), 0, 0, 0, 0, 0, 0, false); }
    // the hood: cooling louvres pressed in its flanks (not the FX's), its hinge pins low at the front, over-centre latches at
    // the back, a rubber strip along its foot (the BP's front tyres turn in under there); the FX's scoop screwed down, and pinned at the front corners
    { const X = HW2 / 2, lz = BP ? -0.43 : -1.12, bl = [], ch = [], n = (sx) => V3(sx, 0, 0), hb = BP ? 0.27 : FX ? 0.2 : 0.25, hz = BP ? -0.3 : FX ? -0.34 : -0.4;
      for (const sx of [-1, 1]) {
        if (!FX) for (let k = 0; k < 5; k++) { const y = (BP ? 0.55 : 0.5) - k * 0.038; bl.push(gBox(0.003, 0.012, BP ? 0.11 : 0.13, sx * (X + 0.001), y - 0.009, lz)); }
        if (!BP) bl.push(gBox(0.016, 0.014, hz - zFront - 0.05, sx * (X - 0.002), hb - 0.03, (hz + zFront) / 2));
        ch.push(gBolt(V3(sx * X, 0.33, zFront + 0.07), n(sx), 0.016, 0.014, 12), gBolt(V3(sx * (X + 0.012), 0.33, zFront + 0.07), n(sx), 0.009, 0.008));
        const ly = hb + 0.03, z = hz - 0.03; ch.push(gBox(0.008, 0.05, 0.03, sx * (X + 0.003), ly, z), gTube(V3(sx * (X + 0.012), ly - 0.02, z - 0.012), V3(sx * (X + 0.012), ly + 0.035, z - 0.012), 0.003, 5), gTube(V3(sx * (X + 0.012), ly - 0.02, z + 0.012), V3(sx * (X + 0.012), ly + 0.035, z + 0.012), 0.003, 5), gBox(0.012, 0.01, 0.036, sx * (X + 0.008), ly + 0.036, z)); }
      add(body, mergeGeos(bl), M.black, 0, 0, 0, 0, 0, 0, false);
      if (!FX) { const lv = []; for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) lv.push(gAt(new THREE.CylinderGeometry(0.008, 0.008, BP ? 0.115 : 0.135, 7, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(sx > 0 ? -Math.PI / 2 : Math.PI / 2).scale(0.8, 1, 1), sx * X, (BP ? 0.55 : 0.5) - k * 0.038 + 0.002, lz)); add(body, mergeGeos(lv), (M.paint.side = THREE.DoubleSide, M.paint), 0, 0, 0); }
      if (FX) for (const sx of [-1, 1]) { for (const [z, y] of [[-0.46, 0.615], [-0.62, 0.587], [-0.76, 0.556]]) ch.push(gBolt(V3(sx * 0.095, y, z), V3(0, 0.98, -0.18).normalize(), 0.007, 0.007)); ch.push(gBolt(V3(sx * 0.17, 0.478, -0.87), V3(0, 0.96, -0.27).normalize(), 0.022, 0.005, 16), gBolt(V3(sx * 0.17, 0.478, -0.87), V3(0, 0.96, -0.27).normalize(), 0.007, 0.03, 8), gRing(V3(sx * 0.17, 0.496, -0.875), V3(1, 0, 0), 0.013, 0.0022, 5, 12)); }
      add(body, mergeGeos(ch), M.chrome, 0, 0, 0, 0, 0, 0, false); }
    // footrests / running boards
    const fbY = BP ? 0.286 : FX ? 0.2 : 0.26;              // (the garden tractor's over its pipes)
    for (const sx of [-1, 1]) add(body, rbox(0.22, 0.02, BP ? 0.62 : 0.5, 0.008), BP ? M.paint : M.alu, sx * 0.3, fbY, BP ? -0.02 : -0.05);
    // (rubber grip strips along them; the brake pedal by the right foot and the clutch by the left, on their arms out of the tower)
    { const fz = BP ? -0.02 : -0.05, fl = BP ? 0.56 : 0.44, g = []; for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) g.push(gBox(0.016, 0.005, fl, sx * (0.3 + (k - 2) * 0.036), fbY + 0.0115, fz));
      const pz = BP ? -0.36 : FX ? -0.4 : -0.42, py = fbY + 0.1, px = BP ? 0.31 : FX ? 0.285 : 0.31, a = []; for (const sx of [-1, 1]) { g.push(gBox(0.07, 0.05, 0.008, sx * px, py, pz + 0.008, -0.35)); a.push(gBox(0.075, 0.055, 0.006, sx * px, py, pz + 0.001, -0.35), gPipe([V3(sx * (BP ? 0.26 : 0.13), py + 0.03, dashZ - 0.01), V3(sx * (px - 0.03), py + 0.03, pz + (BP ? 0.0 : 0.03)), V3(sx * px, py, pz - 0.004)], 0.007, 14, 7)); }
      add(body, mergeGeos(g), M.rubber, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(a), M.cast, 0, 0, 0); }
    // fender pan over the rear tyres with the seat on it (FX: small fenders either side, the seat down in the frame)
    const tyreX = trackR / 2, fr = RR + (BP ? 0.05 : 0.045), fw = WR + (BP ? 0.06 : 0.05);
    for (const sx of [-1, 1]) {
      const arc = new THREE.Shape(), a0 = 0.35, a1 = Math.PI - 0.1;
      arc.absarc(zR, RR, fr + 0.025, a0, a1, false); arc.absarc(zR, RR, fr, a1, a0, true);
      const g = new THREE.ExtrudeGeometry(arc, { depth: fw, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 20 });
      // (shape x = z: turn it so it runs along z, across the tyre)
      g.rotateY(Math.PI / 2); g.scale(1, 1, -1);
      const p = g.attributes.position; for (let k = 0; k < p.count; k += 3) for (const a of [p, g.attributes.uv]) { const sz = a.itemSize; for (let c = 0; c < sz; c++) { const t = a.array[(k + 1) * sz + c]; a.array[(k + 1) * sz + c] = a.array[(k + 2) * sz + c]; a.array[(k + 2) * sz + c] = t; } }
      g.computeVertexNormals();
      add(body, g, M.paint, sx * tyreX - fw / 2, 0, 0);
    }
    // (a rolled bead along each fender's edges; the FX's on stays up from the rails; red reflectors on their tails)
    { const bead = [], st = [], rf = [], R1 = fr + 0.026; for (const sx of [-1, 1]) { for (const e of [-1, 1]) bead.push(gPipe(Array.from({ length: 13 }, (_, k) => { const a = 0.35 + (Math.PI - 0.45) * k / 12; return V3(sx * tyreX + e * (fw / 2 + 0.004), RR + R1 * Math.sin(a), zR + R1 * Math.cos(a)); }), 0.006, 30, 5));
        const a = 0.5; rf.push(gBolt(V3(sx * tyreX, RR + (R1 + 0.007) * Math.sin(a), zR + (R1 + 0.007) * Math.cos(a)), V3(0, Math.sin(a), Math.cos(a)), 0.026, 0.008, 18));
        if (FX) for (const a2 of [2.45, 0.85]) { const x = sx * (tyreX - fw / 2 + 0.002), p = V3(x, RR + (fr + 0.012) * Math.sin(a2), zR + (fr + 0.012) * Math.cos(a2)); st.push(gPipe([V3(sx * 0.195, a2 > 1 ? 0.12 : 0.15, zR + (a2 > 1 ? -0.16 : 0.12)), V3(sx * 0.225, 0.2, zR + Math.cos(a2) * fr * 0.8), p], 0.009, 14, 7)); } }
      add(body, mergeGeos(bead), M.paint, 0, 0, 0); add(body, mergeGeos(rf), M.red, 0, 0, 0, 0, 0, 0, false); if (st.length) add(body, mergeGeos(st), M.black, 0, 0, 0); }
    const panY = BP ? RR + 0.25 : FX ? RR + 0.2 : RR + 0.26;
    if (!FX) {
      add(body, rbox(trackR - fw + 0.06, 0.04, 0.72, 0.015), M.paint, 0, panY, zR - 0.1);
      add(body, rbox(0.5, panY - 0.28, 0.06, 0.02), M.paint, 0, (panY + 0.28) / 2, zR - 0.44);
    }
    const sY = BP ? panY + 0.02 : FX ? 0.2 : panY + 0.02, sZ = BP ? zR - 0.24 : FX ? zR - 0.3 : zR - 0.24;
    if (FX) {
      // kart seat, low in the frame
      // (one fibreglass shell, reclined with the driver, on two cross-straps and a pair of stays to its back)
      M.seat = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.28, metalness: 0.2, side: THREE.DoubleSide });
      add(body, bucketSeat(zR - 0.61), M.seat, 0, 0, 0);
      add(body, mergeGeos([gBox(0.42, 0.006, 0.04, 0, 0.198, zR - 0.42), gBox(0.42, 0.006, 0.04, 0, 0.199, zR - 0.24), ...[-1, 1].flatMap((sx) => [...[-0.42, -0.24].map((z) => gBox(0.006, 0.075, 0.04, sx * 0.207, 0.163, zR + z)), gTube(V3(sx * 0.175, 0.17, zR + 0.16), V3(sx * 0.13, 0.5, zR - 0.056), 0.009, 8)])]), M.black, 0, 0, 0);
      add(body, mergeGeos([-1, 1].map((sx) => gBolt(V3(sx * 0.13, 0.5, zR - 0.052), V3(0, -0.28, 0.96), 0.02, 0.012, 14))), M.chrome, 0, 0, 0, 0, 0, 0, false);
      // spoiler on struts over the tail
      for (const sx of [-1, 1]) T(V3(sx * 0.185, 0.15, zR + 0.12), V3(sx * 0.2, 0.638, zR + 0.203), 0.012, M.black);
      add(body, rbox(0.62, 0.02, 0.16, 0.008), M.paint, 0, 0.64, zR + 0.22, 0.12, 0, 0);
      add(body, new THREE.PlaneGeometry(0.14, 0.14), M.num, 0, 0.56, zR + 0.301, 0, 0, 0, false);
      add(body, rbox(0.3, 0.16, 0.012, 0.005), M.black, 0, 0.56, zR + 0.294);
      T(V3(0, 0.62, zR + 0.21), V3(0, 0.49, zR + 0.29), 0.01, M.black);
      for (const sx of [-1, 1]) add(body, rbox(0.01, 0.1, 0.18, 0.004), M.black, sx * 0.31, 0.62, zR + 0.22);
      add(body, mergeGeos([-1, 1].flatMap((sx) => [...[-0.05, 0.05].map((z) => gBolt(V3(sx * 0.315, 0.63, zR + 0.22 + z), V3(sx, 0, 0), 0.008, 0.007)), ...[-0.03, 0.03].map((z) => gBolt(V3(sx * 0.2, 0.651 - z * 0.12, zR + 0.215 + z), _yU, 0.008, 0.006))])), M.alu, 0, 0, 0, 0, 0, 0, false);
    } else {
      // a real mower seat: cushion, high back, the number panel on its back
      add(body, rbox(0.42, 0.08, 0.38, 0.035), M.vinyl, 0, sY + 0.04, sZ);
      const back = add(body, rbox(0.44, 0.38, 0.07, 0.035), M.vinyl, 0, sY + 0.26, sZ + 0.2, 0.1, 0, 0);      // (reclined)
      add(back, new THREE.PlaneGeometry(0.2, 0.2), M.num, 0, 0.02, 0.0365, 0, 0, 0, false);
      // (two steel straps from under the cushion up its back)
      add(back, mergeGeos([-0.15, 0.15].flatMap((x) => [gBox(0.028, 0.22, 0.005, x, -0.145, 0.037), gBox(0.028, 0.005, 0.1, x, -0.252, -0.01), ...[-0.14, -0.06].map((y) => gBolt(V3(x, y, 0.0395), _zU, 0.008, 0.005))])), M.cast, 0, 0, 0);
      // (piping round the cushion and the back, the stitched pleats up both, the springs it rides on)
      M.pipe2 = new THREE.MeshStandardMaterial({ color: 0x8d9094, roughness: 0.6 });
      const loop = (w, h, r, f) => { const q = []; for (const [cx, cy, a0] of [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]]) for (let k = 0; k <= 3; k++) { const a = (a0 + k / 3) * Math.PI / 2; q.push(f(cx + Math.cos(a) * r, cy + Math.sin(a) * r)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q, true), 48, 0.005, 5, true); };
      add(body, mergeGeos([loop(0.4, 0.36, 0.045, (x, z) => V3(x, sY + 0.071, sZ + z)), ...[-0.12, -0.06, 0, 0.06, 0.12].map((x) => gBox(0.004, 0.004, 0.3, x, sY + 0.0805, sZ - 0.01))]), M.pipe2, 0, 0, 0, 0, 0, 0, false);
      add(back, mergeGeos([loop(0.43, 0.37, 0.05, (x, y) => V3(x, y, -0.024)), loop(0.43, 0.37, 0.05, (x, y) => V3(x, y, 0.024)), ...[-0.13, -0.065, 0, 0.065, 0.13].map((x) => gBox(0.004, 0.3, 0.004, x, 0, -0.0355))]), M.pipe2, 0, 0, 0, 0, 0, 0, false);
      if (BP) {
        // (the deck-lift lever, up out of its notched slot in the pan beside the seat; the hitch plate on the back bumper with
        // its pin; the tail's lift handle)
        const lx = -0.236, lz = sZ - 0.06, ly = panY + 0.02, nt = [gBox(0.034, 0.005, 0.2, lx, ly + 0.002, lz)]; for (let k = 0; k < 5; k++) nt.push(gBox(0.012, 0.007, 0.006, lx - 0.014, ly + 0.003, lz - 0.07 + k * 0.035));
        add(body, mergeGeos([...nt, gBox(0.16, 0.12, 0.012, 0, 0.29, zTail + 0.022), gAt(new THREE.CapsuleGeometry(0.0135, 0.07, 4, 10), lx, ly + 0.265, lz - 0.1, -0.32)]), M.black, 0, 0, 0);
        add(body, mergeGeos([gTube(V3(lx, ly - 0.01, lz), V3(lx, ly + 0.24, lz - 0.092), 0.0065, 8), gTube(V3(0, 0.225, zTail + 0.05), V3(0, 0.33, zTail + 0.05), 0.009, 10), gRing(V3(0, 0.335, zTail + 0.05), V3(1, 0, 0), 0.016, 0.0035, 5, 14), ...[-1, 1].flatMap((sx) => [0.255, 0.325].map((y) => gBolt(V3(sx * 0.06, y, zTail + 0.028), _zU, 0.009, 0.007)))]), M.chrome, 0, 0, 0);
        add(body, mergeGeos([-0.03, 0.03].map((dy) => gBox(0.05, 0.008, 0.05, 0, 0.29 + dy, zTail + 0.045))), M.cast, 0, 0, 0);
      }
    }
    if (REC) {
      // roll hoop behind the seat
      for (const sx of [-1, 1]) T(V3(sx * 0.26, panY - 0.01, sZ + 0.36), V3(sx * 0.22, panY + 0.98, sZ + 0.32), 0.022, M.frame);
      T(V3(-0.22, panY + 0.98, sZ + 0.32), V3(0.22, panY + 0.98, sZ + 0.32), 0.022, M.frame);
      // (its legs run on under the pan to the rails, its back stays down to the tail's cross tube; plates where it comes
      // through, the pad behind the driver's helmet)
      for (const sx of [-1, 1]) { T(V3(sx * 0.22, panY + 0.95, sZ + 0.33), V3(sx * 0.192, 0.24, zTail - 0.05), 0.016, M.frame); T(V3(sx * 0.26, panY, sZ + 0.36), V3(sx * 0.225, 0.18, sZ + 0.36), 0.022, M.frame); }
      T(V3(-0.232, panY + 0.77, sZ + 0.332), V3(0.232, panY + 0.77, sZ + 0.332), 0.016, M.frame);
      add(chassis, rbox(0.3, 0.15, 0.05, 0.022), M.vinyl, 0, panY + 0.77, sZ + 0.302);
      add(chassis, mergeGeos([-1, 1].flatMap((sx) => [gBox(0.09, 0.008, 0.09, sx * 0.258, panY + 0.023, sZ + 0.36), ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => gBolt(V3(sx * 0.258 + a * 0.033, panY + 0.027, sZ + 0.36 + b * 0.033), _yU, 0.007, 0.006))])), M.alu, 0, 0, 0);
    }

    // ---------------------------------------------------------------- engine bits that show: filter, pipes
    const eng = new THREE.Group(); model.add(eng);
    const tips = [];
    if (BP) {
      // V-twin under the hood: its pod filter out through a hole in the hood's left side; open pipes down and back
      add(eng, cylX(0.06, 0.06, 0.12, 18), M.black, -0.34, 0.47, -0.86); add(eng, cylX(0.062, 0.062, 0.02, 18), M.red, -0.41, 0.47, -0.86);
      for (const sx of [-1, 1]) {
        const a = V3(sx * 0.25, 0.36, -0.6), b = V3(sx * 0.33, 0.3, -0.45), c = V3(sx * 0.36, 0.26, -0.15), e = V3(sx * 0.37, 0.25, 0.08);
        pipe(eng, [a, b, c, e], 0.022, M.chrome); tips.push(toRoot(e.clone().add(V3(0, 0, 0.02))));
      }
      // (the pipes' flanges where they leave the hood and their rolled ends; the filter's clamp and its pleats)
      add(eng, mergeGeos([-1, 1].flatMap((sx) => [gRing(V3(sx * 0.283, 0.337, -0.555), V3(sx * 0.62, -0.42, 0.66).normalize(), 0.029, 0.006, 6, 18), gRing(V3(sx * 0.37, 0.25, 0.08), _zU, 0.0225, 0.004, 5, 16)]).concat([gRing(V3(-0.292, 0.47, -0.86), V3(1, 0, 0), 0.062, 0.005, 5, 24)])), M.chrome, 0, 0, 0);
    } else if (FX) {
      // the single: pod filter out the left, a megaphone out the right
      add(eng, cylX(0.055, 0.055, 0.11, 18), M.black, -0.31, 0.36, -0.86); add(eng, cylX(0.057, 0.057, 0.02, 18), M.red, -0.37, 0.36, -0.86);
      const a = V3(0.22, 0.32, -0.62), b = V3(0.32, 0.3, -0.5), c = V3(0.36, 0.3, -0.3);
      pipe(eng, [a, b, c], 0.022, M.chrome);
      const m1 = V3(0.36, 0.3, -0.3), m2 = V3(0.37, 0.32, 0.05);
      const mg = add(eng, new THREE.CylinderGeometry(0.045, 0.024, m2.distanceTo(m1), 16, 1, true), M.chrome, (m1.x + m2.x) / 2, (m1.y + m2.y) / 2, (m1.z + m2.z) / 2);
      mg.quaternion.setFromUnitVectors(V3(0, 1, 0), m2.clone().sub(m1).normalize());
      tips.push(toRoot(m2.clone().add(V3(0, 0, 0.02))));
      // (its rolled tip and weld rings, the springs at its joint, the hanger down to the nerf bar)
      { const d = m2.clone().sub(m1).normalize(), at = (t) => m1.clone().lerp(m2, t); add(eng, mergeGeos([gRing(at(1), d, 0.046, 0.0045, 6, 20), gRing(at(0.02), d, 0.026, 0.004, 5, 16), gRing(V3(0.253, 0.314, -0.585), V3(0.8, -0.15, 0.6).normalize(), 0.03, 0.006, 6, 18), ...[-1, 1].map((k) => gTube(at(-0.09).add(V3(k * 0.03, 0, 0)), at(0.08).add(V3(k * 0.031, 0, 0)), 0.0035, 5)), gRing(at(0.72), d, 0.041, 0.005, 5, 18), gTube(at(0.72).add(V3(0.0, -0.038, 0)), V3(0.355, 0.245, -0.03), 0.006, 6)]), M.chrome, 0, 0, 0); }
    } else {
      // superbike four: the radiator's behind the grille, the block glimpsed under the seat pan, 4-into-1 down the right to a
      // big carbon end can under the fender
      add(eng, rbox(0.42, 0.26, 0.32, 0.04), M.alu, 0, 0.36, -0.05);
      add(eng, rbox(0.36, 0.2, 0.2, 0.03), M.cast, 0, 0.26, 0.2);
      for (let k = 0; k < 4; k++) {
        const x = -0.12 + k * 0.08;
        pipe(eng, [V3(x, 0.38, -0.2), V3(x, 0.26, -0.26), V3(0.15 + k * 0.02, 0.18, -0.12), V3(0.3, 0.2, 0.1)], 0.016, M.chrome);
      }
      const c1 = V3(0.3, 0.2, 0.1), s1 = V3(0.42, 0.34, zTail - 0.06);
      tubeAB(eng, c1, V3(0.36, 0.24, 0.4), 0.03, M.chrome, 14);
      tubeAB(eng, V3(0.36, 0.24, 0.4), s1, 0.055, M.carbon, 18);
      tips.push(toRoot(s1.clone().add(V3(0.005, 0.02, 0.04))));
      // (the block's covers and their bolts - the clutch's on the right, the alternator's on the left - the coils along its
      // top with their leads, the end can's straps and tip, the coolant hoses forward to the radiator)
      { const cv = [], bt = [], q = V3(0.36, 0.24, 0.4), d = s1.clone().sub(q), Ln = d.length(); d.normalize();
        for (const [sx, y, z, r] of [[1, 0.36, -0.02, 0.085], [-1, 0.34, -0.06, 0.07]]) { cv.push(gAt(cylX(r, r + 0.006, 0.026, 26), sx * 0.22, y, z), gAt(cylX(r * 0.5, r * 0.5, 0.034, 20), sx * 0.22, y, z)); for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7; bt.push(gBolt(V3(sx * 0.232, y + Math.sin(a) * r * 0.86, z + Math.cos(a) * r * 0.86), V3(sx, 0, 0), 0.0075, 0.007)); } }
        bt.push(...[0.18, 0.8].flatMap((t) => [gRing(q.clone().addScaledVector(d, Ln * t), d, 0.056, 0.005, 5, 20)]), gBolt(s1.clone().addScaledVector(d, -0.002), d, 0.036, 0.012, 16), gRing(s1.clone().addScaledVector(d, 0.004), d, 0.05, 0.006, 5, 20));
        add(eng, mergeGeos(cv), M.cast, 0, 0, 0); add(eng, mergeGeos(bt), M.chrome, 0, 0, 0, 0, 0, 0, false);
        add(eng, mergeGeos([...[0, 1, 2, 3].map((k) => gAt(new THREE.CylinderGeometry(0.016, 0.018, 0.04, 12), -0.12 + k * 0.08, 0.505, -0.12)), gPipe([V3(-0.18, 0.492, -0.09), V3(-0.12, 0.53, -0.112), V3(0, 0.532, -0.11), V3(0.12, 0.53, -0.112), V3(0.19, 0.48, -0.06)], 0.006, 24, 5), ...[-1, 1].map((sx) => gPipe([V3(sx * 0.16, 0.4, -0.2), V3(sx * 0.17, 0.41, -0.3), V3(sx * 0.17, 0.42, -0.42)], 0.018, 12, 9))]), M.black, 0, 0, 0); }
    }

    if (!REC) { const y = BP ? 0.47 : 0.36, x = BP ? -0.348 : -0.31, r = BP ? 0.061 : 0.056; add(eng, mergeGeos(Array.from({ length: 20 }, (_, k) => gAt(gBox(BP ? 0.1 : 0.09, 0.005, 0.007, x, r, 0), 0, y, -0.86, k * Math.PI / 10))), M.cast, 0, 0, 0, 0, 0, 0, false); }     // (the pod filter's pleats)

    // ---------------------------------------------------------------- driver
    // (it leans off the inside of a turn about the seat: seat, a group at the hips; the driver's own parts keep model space)
    const seat = new THREE.Group(), driver = new THREE.Group(); model.add(seat); seat.add(driver); driver.userData.person = true; seat.position.y = sY; driver.position.y = -sY;
    {
      // (lean: + = reclined, the shoulders behind the hips; the kart-style FX seat lies back, the others sit up a
      // little forward over the wheel)
      const hipY = sY + (FX ? 0.08 : 0.1), hipZ = sZ + (FX ? 0.02 : 0.05), lean = FX ? 0.28 : REC ? -0.2 : -0.1;
      add(driver, rbox(0.36, 0.5, 0.24, 0.1), M.suit, 0, hipY + 0.24 * Math.cos(lean), hipZ + 0.24 * Math.sin(lean), lean, 0, 0);
      const shY = hipY + 0.45 * Math.cos(lean), shZ = hipZ + 0.45 * Math.sin(lean);
      const wheelC = BP ? V3(0, 0.9, -0.12) : FX ? V3(0, 0.62, -0.12) : V3(0, 0.88, -0.2);
      for (const sx of [-1, 1]) {
        tubeAB(driver, V3(sx * 0.17, shY, shZ), V3(sx * 0.15, wheelC.y + 0.05, wheelC.z + 0.12), 0.042, M.suit);
        tubeAB(driver, V3(sx * 0.15, wheelC.y + 0.05, wheelC.z + 0.12), V3(sx * 0.13, wheelC.y + 0.02, wheelC.z + 0.02), 0.036, M.suit);
        add(driver, new THREE.SphereGeometry(0.038, 10, 8), M.black, sx * 0.13, wheelC.y + 0.02, wheelC.z + 0.01);
        // legs: knees up, boots on the footrests
        const knee = V3(sx * 0.13, hipY + (FX ? 0.16 : 0.2), hipZ - (FX ? 0.42 : 0.36)), foot = V3(sx * 0.2, fbY + 0.06, FX ? -0.28 : REC ? -0.3 : -0.26);
        tubeAB(driver, V3(sx * 0.1, hipY, hipZ - 0.02), knee, 0.058, M.suit);
        tubeAB(driver, knee, foot, 0.045, M.suit);
        add(driver, rbox(0.09, 0.1, 0.18, 0.03), M.black, foot.x, foot.y - 0.02, foot.z - 0.05);
      }
      const headY = shY + 0.26, headZ = shZ - 0.02;
      tubeAB(driver, V3(0, shY, shZ + 0.02), V3(0, headY - 0.1, headZ), 0.05, M.suit);
      add(driver, new THREE.TorusGeometry(0.075, 0.03, 8, 16), M.black, 0, shY + 0.04, shZ, Math.PI / 2, 0, 0);     // neck brace
      add(driver, new THREE.SphereGeometry(0.14, 24, 16), M.helmet, 0, headY, headZ);
      const vg = new THREE.SphereGeometry(0.143, 24, 12, -Math.PI / 2 - 0.85, 1.7, 1.25, 0.5); add(driver, vg, M.visor, 0, headY, headZ, 0, 0, 0, false);
      // the kill-switch lanyard: wrist to the dash
      pipe(driver, [V3(-0.13, wheelC.y + 0.02, wheelC.z + 0.05), V3(-0.1, wheelC.y - 0.12, wheelC.z + 0.02), V3(-0.09, dashTop + 0.02, dashZ - 0.02)], 0.004, M.red);
      driver.userData.eye = V3(0, headY - 0.02, headZ - 0.08);
      // (the visor's pivots and the chin's vent)
      add(driver, mergeGeos([-1, 1].map((sx) => gBolt(V3(sx * 0.137, headY + 0.015, headZ - 0.02), V3(sx, 0, 0), 0.02, 0.01, 14)).concat([gBox(0.07, 0.018, 0.012, 0, headY - 0.075, headZ - 0.113, 0.5)])), M.black, 0, 0, 0);
    }
    const eye = driver.userData.eye;

    // ---------------------------------------------------------------- steering column, wheel, the little display
    const clusterCanvas = document.createElement('canvas'); clusterCanvas.width = 512; clusterCanvas.height = 256;
    const clusterTex = new THREE.CanvasTexture(clusterCanvas); clusterTex.colorSpace = THREE.SRGBColorSpace;
    const wc = BP ? V3(0, 0.9, -0.12) : FX ? V3(0, 0.62, -0.12) : V3(0, 0.88, -0.2);
    const colG = new THREE.Group(); colG.position.copy(wc); colG.rotation.x = BP ? -0.75 : FX ? -1.0 : -0.8; model.add(colG);
    tubeAB(model, V3(0, dashTop - 0.02, dashZ + 0.02), wc, 0.016, M.black, 8);
    const steerWheel = new THREE.Group(); colG.add(steerWheel);
    const swR = BP ? 0.17 : 0.15;
    add(steerWheel, new THREE.TorusGeometry(swR, 0.016, 10, 30), M.black, 0, 0, 0);
    for (let k = 0; k < 3; k++) { const sp = add(steerWheel, new THREE.BoxGeometry(0.016, swR, 0.008), M.alu, 0, 0, 0.004); sp.rotation.z = k * 2.094 + Math.PI; sp.geometry.translate(0, swR / 2, 0); }
    add(steerWheel, new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), M.black, 0, 0, 0.01, Math.PI / 2, 0, 0);
    add(steerWheel, mergeGeos(BP ? [gBolt(V3(0, 0, 0.024), _zU, 0.026, 0.006, 20)] : Array.from({ length: 6 }, (_, k) => gBolt(V3(Math.cos(k * 1.047) * 0.025, Math.sin(k * 1.047) * 0.025, 0.025), _zU, 0.004, 0.004))), M.chrome, 0, 0, 0, 0, 0, 0, false);
    // (a small data display on the dash tower's face, towards the driver)
    add(body, new THREE.PlaneGeometry(0.16, 0.08), new THREE.MeshBasicMaterial({ map: clusterTex, toneMapped: false }), 0, dashTop - 0.1, dashZ + 0.071, 0, 0, 0, false);

    // ---------------------------------------------------------------- wheels
    // (turf tyres: a rounded carcass with a fine raised tread; kart dirt tyres: small staggered blocks; slicks: plain.
    // The off-road package's bar lugs: chevron bars across the crown - setTires shows one or the other)
    function carcass(R, W, rim) {
      const h = W / 2, c = R - 0.006;
      return latheX([[rim, -h + 0.01], [rim + 0.02, -h], [R * 0.72, -h + 0.002], [c - 0.025, -h + 0.008], [c - 0.006, -h + 0.028], [c, -h + 0.05],
        [c, h - 0.05], [c - 0.006, h - 0.028], [c - 0.025, h - 0.008], [R * 0.72, h - 0.002], [rim + 0.02, h], [rim, h - 0.01]], 44);
    }
    function tread(R, W, kind, dir) {
      const list = [], h = W / 2, c = R - 0.006;
      if (kind === 'slick') return null;
      if (kind === 'bar') {
        const N = Math.round(2 * Math.PI * c / 0.07);
        for (let k = 0; k < N; k++) {
          for (const side of [-1, 1]) {
            const b = new THREE.BoxGeometry(h * 0.95, 0.04, 0.028); b.rotateY(-side * dir * 0.5); b.translate(side * h * 0.45, R - 0.02, 0);
            b.rotateX(k * 2 * Math.PI / N + (side > 0 ? Math.PI / N : 0)); list.push(b);
          }
        }
      } else {
        const turf = kind === 'turf', N = Math.round(2 * Math.PI * c / (turf ? 0.03 : 0.034));
        for (let k = 0; k < N; k++) {
          const cols = k & 1 ? [-0.55, 0, 0.55] : [-0.8, -0.27, 0.27, 0.8];
          for (const f of cols) { const b = new THREE.BoxGeometry(W * (turf ? 0.16 : 0.18), turf ? 0.005 : 0.012, turf ? 0.016 : 0.02); b.translate(f * h * 0.95, c + (turf ? 0.002 : 0.005), 0); b.rotateX(k * 2 * Math.PI / N); list.push(b); }
        }
      }
      return mergeGeos(list);
    }
    const stockKind = BP ? 'turf' : FX ? 'dirt' : 'slick';
    function rim(g, R, W, rimR) {
      // (the barrel both sides, and a hub through it from the inboard bead to the face: single-sided, seen from inboard the
      // wheel was see-through, and the rear axle stopped at the tyre's inner sidewall, short of anything)
      const barrel = new THREE.CylinderGeometry(rimR, rimR, W * 0.92, 28, 1, true); barrel.rotateZ(Math.PI / 2);
      add(g, barrel, M.rimD || (M.rimD = Object.assign(M.rim.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
      add(g, cylX(0.032, 0.032, W * 0.74, 14), M.alu, -W * 0.09, 0, 0);
      const face = cylX(rimR, rimR, 0.01, 28); add(g, face, M.rim, W * 0.28, 0, 0);
      // (the record wheels' spokes, six out from the hub, dark between them; the others' pressed dish: a raised ring and hand holes)
      const FX0 = W * 0.28 + 0.005, X = V3(1, 0, 0), rm = [gRing(V3(W * 0.455, 0, 0), X, rimR + 0.001, 0.006, 6, 36)], dkh = [];
      if (REC) { for (let k = 0; k < 6; k++) rm.push(gAt(gBox(0.016, rimR - 0.03, 0.026, W * 0.3, (rimR + 0.026) / 2, 0), 0, 0, 0, k * Math.PI / 3)); dkh.push(gAt(cylX(rimR - 0.012, rimR - 0.012, 0.002, 30), FX0 + 0.001, 0, 0)); }
      else { rm.push(gRing(V3(FX0, 0, 0), X, rimR * 0.74, 0.005, 6, 28)); for (let k = 0; k < 4; k++) { const p = new THREE.CircleGeometry(rimR * 0.1, 14); p.scale(1.5, 1, 1); p.rotateY(Math.PI / 2); dkh.push(gAt(gAt(p, FX0 + 0.001, rimR * 0.52, 0), 0, 0, 0, k * Math.PI / 2 + Math.PI / 4)); } }
      add(g, mergeGeos(rm), M.rim, 0, 0, 0); add(g, mergeGeos(dkh), M.black, 0, 0, 0, 0, 0, 0, false);
      add(g, cylX(0.028, 0.034, 0.05, 14), BP ? M.rim : M.alu, W * 0.3 + 0.02, 0, 0);
      add(g, mergeGeos([...[0, 1, 2, 3].map((k) => { const a = k * Math.PI / 2, r = REC ? 0.046 : rimR * 0.5; return gBolt(V3(FX0, Math.cos(a) * r, Math.sin(a) * r), X, 0.009, 0.018); }), gBolt(V3(W * 0.3 + 0.045, 0, 0), X, 0.014, 0.01, 12), gTube(V3(FX0 - 0.005, rimR * 0.86, 0.01), V3(FX0 + 0.024, rimR * 0.9, 0.01), 0.0035, 6)]), M.chrome, 0, 0, 0, 0, 0, 0, false);
    }
    const geo = {};
    for (const front of [true, false]) {
      const R = front ? RF : RR, W = front ? WF : WR, rimR = BP ? (front ? 0.078 : 0.103) : FX ? (front ? 0.066 : 0.078) : 0.13;
      // (the bar lugs: on their own carcass 2 cm down, the bars' tops on R - the physics' radius - and their feet sunk in the
      // rubber. Built for a tyre 8 mm bigger over the stock carcass, they floated 6 mm off it and stood 2 cm proud of R, the
      // wheels sinking into the ground)
      geo[front] = { R, W, rimR, carc: carcass(R, W, rimR), trR: tread(R, W, stockKind, 1), trL: tread(R, W, stockKind, -1), carcBar: carcass(R - 0.014, W, rimR), barR: tread(R, W, 'bar', 1), barL: tread(R, W, 'bar', -1) };
    }
    const wheels = [];
    for (let i = 0; i < 4; i++) {
      const frontW = i < 2, left = (i & 1) === 0, side = left ? -1 : 1, G = geo[frontW];
      const corner = new THREE.Group();
      corner.position.set(side * (frontW ? trackF : trackR) / 2, (frontW ? RF : RR) - cgH, (frontW ? -cgToFront : cgToRear));
      rootG.add(corner);
      const flip = new THREE.Group(); if (left) flip.rotation.y = Math.PI; corner.add(flip);
      const spin = new THREE.Group(); flip.add(spin);
      // (the wheelie bar, off the back axle: two tubes a side out past the tail to a little wheel, tied across. The physics' wheelieBar)
      if (!frontW) {
        const [x, y, L, r] = BP ? [0.19, 0.11, 0.62, 0.035] : FX ? [0.19, 0.1, 0.6, 0.035] : [0.2, 0.115, 0.9, 0.04], dx = side * (x - trackR / 2), yw = y - RR, lo = Math.min(-0.03, yw + 0.045), at = (u, h) => new THREE.Vector3(dx, lo + (yw + 0.016 - lo) * u + h * (1 - 0.5 * u), 0.02 + (L - 0.02) * u);
        tubeAB(corner, at(0, 0), at(1, 0), 0.0125, M.chrome, 12); tubeAB(corner, at(0.02, 0.055), at(0.92, 0.055), 0.0095, M.chrome, 10);
        for (const u of [0.4, 0.62, 0.8]) tubeAB(corner, at(u, 0), at(u + 0.07, 0.055), 0.006, M.chrome, 8);
        add(corner, rbox(0.022, 0.12, 0.075, 0.008), M.black, dx, lo / 2 + 0.02, 0);
        if (left) for (const u of [0.55, 0.9]) tubeAB(corner, at(u, 0), at(u, 0).add(new THREE.Vector3(2 * x, 0, 0)), 0.009, M.chrome, 10);
        add(corner, cylX(r, r, 0.036, 22), M.rubber, dx, yw, L); add(corner, cylX(r * 0.55, r * 0.55, 0.039, 14), M.chrome, dx, yw, L);
        for (const q of [-0.026, 0.026]) add(corner, rbox(0.006, 0.058, 0.038, 0.002), M.chrome, dx + q, yw + 0.015, L - 0.006);
      }
      const stock = [add(spin, G.carc, M.rubber, 0, 0, 0)]; if (G.trR) stock.push(add(spin, left ? G.trL : G.trR, M.rubber, 0, 0, 0));
      const pkg = [add(spin, G.carcBar, M.rubber, 0, 0, 0), add(spin, left ? G.barL : G.barR, M.rubber, 0, 0, 0)]; for (const m of pkg) m.visible = false;
      rim(spin, G.R, G.W, G.rimR);
      if (frontW) {
        // discs on the FX and the record mower (steer with the wheel, don't spin); the spindle from the chassis's kingpin is
        // placed every frame
        if (!BP) { add(flip, cylX(G.rimR * 0.8, G.rimR * 0.8, 0.005, 24), M.cast, -G.W / 2 + 0.02, 0, 0); add(flip, rbox(0.03, 0.05, 0.06, 0.008), M.red, -G.W / 2 + 0.02, G.rimR * 0.7, 0); }
      }
      wheels.push({ corner, flip, spin, left, front: frontW, side, stock, pkg });
    }
    // rear axle (solid) with its brake discs and the drive sprocket / transaxle
    add(chassis, cylX(0.022, 0.022, trackR - WR * 0.8, 16), M.alu, 0, RR, zR);                 // (its ends in the hubs)
    if (BP) add(chassis, rbox(0.3, 0.18, 0.2, 0.03), M.cast, 0.02, RR + 0.02, zR - 0.04);
    else add(chassis, cylX(0.08, 0.08, 0.006, 28), M.cast, 0.12, RR, zR);
    for (const sx of [-1, 1]) add(chassis, cylX(BP ? 0.07 : 0.08, BP ? 0.07 : 0.08, 0.006, 24), M.cast, sx * (trackR / 2 - WR / 2 - 0.04), RR, zR);
    // the spindles: from each kingpin into its wheel's hub, wherever the steering and the suspension put the wheel
    const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 8), rod = () => { const m = new THREE.Mesh(rodGeo, M.chrome); m.castShadow = true; rootG.add(m); return m; };
    // (and off each spindle its steering arm, back from the kingpin, and the tie rod across to the drop arm behind the axle)
    const spindles = [0, 1].map((i) => { return { m: rod(), arm: rod(), tie: rod(), w: wheels[i], kp: toRoot(V3(wheels[i].side * (trackF / 2 - WF / 2 - 0.08), RF, zF)) }; });
    const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Vector3(), drop = toRoot(V3(0, RF + 0.03, zF + 0.075));
    const setRod = (m, a, b, r) => { const d = _c.subVectors(b, a), len = d.length(); m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(_up, d.multiplyScalar(1 / Math.max(len, 1e-6))); m.scale.set(r, len, r); };
    if (!REC) add(chassis, gTube(V3(0, RF + 0.02, zF + 0.075), V3(0, RF + 0.07, zF + 0.09), 0.012), M.cast, 0, 0, 0);
    function afterWheels() {
      for (const s of spindles) {
        const c = s.w.corner; _b.set(-s.w.side * WF * 0.4, 0, 0).applyQuaternion(c.quaternion).add(c.position);
        _a.subVectors(_b, s.kp); const len = _a.length();
        s.m.position.addVectors(s.kp, _b).multiplyScalar(0.5); s.m.quaternion.setFromUnitVectors(_up, _a.multiplyScalar(1 / Math.max(len, 1e-6))); s.m.scale.set(0.014, len, 0.014);
        _b.set(-s.w.side * 0.02, 0.03, 0.08).applyQuaternion(c.quaternion).add(s.kp); _a.copy(s.kp); _a.y += 0.03; setRod(s.arm, _a, _b, 0.01);
        _a.copy(drop); _a.x += Math.sin(c.rotation.y) * 0.08; setRod(s.tie, _a, _b, 0.007);
      }
    }
    afterWheels();

    // ---------------------------------------------------------------- the display
    const cgx = clusterCanvas.getContext('2d', { willReadFrequently: true });
    function drawCluster(t) {
      const g = cgx, w = 512, h = 256;
      g.fillStyle = '#0a0c0e'; g.fillRect(0, 0, w, h);
      const r = clamp(t.rpm / (t.redline || 7000), 0, 1.1);
      for (let k = 0; k < 10; k++) { g.fillStyle = r > 0.55 + k * 0.045 ? (k < 5 ? '#29ff5a' : k < 8 ? '#ffd21a' : '#ff2a1a') : '#1b1f22'; g.fillRect(16 + k * 48, 12, 40, 22); }
      g.fillStyle = '#e8f0f4'; g.font = 'bold 110px "Courier New", monospace'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(String(Math.round(t.rpm)).padStart(5, ' '), 12, 120);
      g.font = 'bold 44px Arial'; g.fillStyle = '#8fb2c6'; g.fillText('RPM', 400, 96);
      g.fillStyle = '#ffffff'; g.font = 'bold 80px Arial'; g.textAlign = 'right'; g.fillText(t.gear.replace(/^[DM]/, '') || 'D', 500, 150);
      g.textAlign = 'left'; g.font = 'bold 50px Arial'; g.fillStyle = '#e8f0f4'; g.fillText(Math.round(t.speedMph) + ' MPH', 16, 212);
      g.fillStyle = '#8fb2c6'; g.font = '30px Arial'; g.fillText(Math.round(t.water) + '°F', 320, 212);
      clusterTex.needsUpdate = true;
    }
    function drawScreen() {}
    function setPaint(name) { const c = PAINTS[name]; if (c === undefined) return; M.paint.color.setHex(c); }
    function setLights() {}
    function setInteriorVisible(v, cockpit) { driver.visible = !cockpit; }
    // (riderD: the physics' weight shift, m, + to the right. The hands stay by the wheel, so it's mostly the hips and a tilt)
    let riderD = 0;
    function setRider(speed, veh) { riderD += ((veh && veh.riderD || 0) - riderD) * 0.3; seat.rotation.z = -riderD * 0.45; }
    function setTransmission() {}
    function setTires(front, rear) {
      for (const w of wheels) {
        const on = /^mowerBar/.test(w.front ? front : rear);
        for (const m of w.stock) m.visible = !on; for (const m of w.pkg) m.visible = on;
      }
    }
    function setChute() {}

    rootG.traverse((o) => { if (o.isMesh && o.material && o.material.transparent) o.castShadow = false; });
    return {
      root: rootG, model, exterior: model, interior: model, wheels, steerWheel, eye: toRoot(eye),
      exhaustTips: tips, materials: M, headlights: [], tailLens: [], mirrors: [],
      setPaint, setLights, setTires, setInteriorVisible, setTransmission, drawCluster, drawScreen, setChute, setRider, afterWheels, variant: 'mower', cls: CLS,
    };
  }

  root.HCMower = { build };
})(typeof self !== 'undefined' ? self : this);
