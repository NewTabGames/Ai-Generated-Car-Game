/* Hellcat Drive — procedural go-karts.
   Rental: a steel frame inside a full wraparound rubber bumper, a boxy 4-stroke single (fuel tank on top, pull
   starter), a big plastic seat. TaG 125: a race chassis with nose cone, front fairing and number panel, sidepods and rear
   bumper, a water-cooled 125 cc 2-stroke beside the seat with its expansion chamber curling back, radiator on the left.
   KZ shifter: the same with a bigger engine and gearbox, a gear lever by the wheel and front brakes. Supercharged: a
   stretched chassis with a 998 cc supercharged superbike four sitting low behind the seat - the polished blower
   volute and its pod filter on the left, a 4-into-1 up to a silencer on the right, a big radiator, a wheelie bar.
   5 in wheels, solid rear axle with the sprocket, chain and brake disc, the driver sitting up in the seat.
   Model space: origin on the ground under the wheelbase centre, +X right, +Y up, forward = -Z.
   Returns the same interface as HCCarModel.build. */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  function build(THREE, opts) {
    opts = opts || {};
    const CLS = opts.cls === 'rental' ? 'rental' : opts.cls === 'kz' ? 'kz' : opts.cls === 'sc' ? 'sc' : 'tag';
    const RENT = CLS === 'rental', KZ = CLS === 'kz', SC = CLS === 'sc';
    const DZ = SC ? -0.05 : 0;                       // (the supercharged kart's seat and driver sit a little further forward)
    const cgH = opts.cgHeight || 0.3, zOff = opts.zOff || 0;
    const cgToFront = opts.cgToFront || 0.6, cgToRear = opts.cgToRear || 0.44;
    const L = cgToFront + cgToRear, zF = -L / 2, zR = L / 2;
    const RR = 0.14, RF = 0.127, WR = 0.18, WF = 0.115;
    const trackF = opts.trackF || 1.12, trackR = opts.trackR || 1.38;
    const PAINTS = (root.HCCarModel && root.HCCarModel.PAINTS) || { 'B5 Blue': 0x1e6fc4 };
    const NUM = RENT ? '42' : KZ ? '1' : SC ? '9' : '23';
    const rootG = new THREE.Group(); rootG.name = 'kart';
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
    const pipe = (parent, pts, r, mat, closed) => add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, !!closed), pts.length * 10, r, 12, !!closed), mat, 0, 0, 0);
    const cylX = (r0, r1, len, seg, open) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24, 1, !!open); g.rotateZ(Math.PI / 2); return g; };
    function latheX(pts, seg) { const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg || 40); g.rotateZ(-Math.PI / 2); return g; }
    // a smooth plastic panel: a rounded outline in (x, y) extruded d thick
    function panel(pts, d, bevel) {
      const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
      const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bevel || 0.012, bevelSize: bevel || 0.012, bevelSegments: 3, curveSegments: 6 });
      g.translate(0, 0, -d / 2); return g;
    }

    // detail helpers: geometry built in place, in model coordinates, for mergeGeos to join into one mesh a material
    // (races put a field of these on the road)
    const _yU = V3(0, 1, 0), _zU = V3(0, 0, 1);
    const gAt = (g, x, y, z, rx, ry, rz) => { if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0))); g.translate(x || 0, y || 0, z || 0); return g; };
    const gBox = (w, h, d, x, y, z, rx, ry, rz) => gAt(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
    const gTube = (a, b, r, seg) => { const d = V3().subVectors(b, a), g = new THREE.CylinderGeometry(r, r, d.length(), seg || 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_yU, d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; };
    const gPipe = (pts, r, n, seg) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n || pts.length * 6, r, seg || 6, false);
    // (a bolt head standing on a surface at p along its normal n; a ring lying on it)
    const gBolt = (p, n, r, h, seg) => { const N = seg || 6, g = mergeGeos([new THREE.CylinderGeometry(r * 0.8, r, h, N, 1, true).translate(0, h / 2, 0), new THREE.CircleGeometry(r * 0.8, N, Math.PI / 2).rotateX(-Math.PI / 2).translate(0, h, 0)]); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_yU, n)); g.translate(p.x, p.y, p.z); return g; };
    const gRing = (p, n, R, r, a, b) => { const g = new THREE.TorusGeometry(R, r, a || 5, b || 16); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_zU, n)); g.translate(p.x, p.y, p.z); return g; };
    // a moulded bucket seat, one shell: a section swept from the front lip along the bottom and up the back - flat in the
    // middle, rolling up into sides that are high round the hips and taper off at the lip and the shoulders - and a bead
    // rolled round its whole edge
    function bucketSeat(x, dz, half, top) {
      // ([z, y] up the middle, [z, y] of the side's top edge abreast of it, the width there)
      const path = [[0.0, 0.125, -0.005, 0.17, 0.9], [0.03, 0.112, 0.035, 0.185, 0.96], [0.14, 0.104, 0.125, 0.215, 1], [0.26, 0.103, 0.195, 0.248, 1], [0.335, 0.115, 0.232, 0.275, 1], [0.378, 0.15, 0.256, 0.303, 1], [0.394, 0.21, 0.275, 0.335, 1], [0.404, 0.3, 0.303, 0.38, 1], [0.415, 0.4, 0.34, 0.435, 0.98], [0.427, 0.5, 0.385, 0.51, 0.92], [0.436, top, 0.418, top + 0.002, 0.8]];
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

    // ---------------------------------------------------------------- materials
    const M = {};
    M.paint = new THREE.MeshPhysicalMaterial({ color: PAINTS[opts.paint] || 0x1e6fc4, metalness: 0.05, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 });
    M.frame = new THREE.MeshStandardMaterial({ color: RENT ? 0xf2c200 : KZ ? 0x303236 : SC ? 0x1b1c1f : 0xd9dbde, roughness: RENT ? 0.45 : SC ? 0.25 : 0.18, metalness: RENT ? 0.2 : 0.9 });
    M.polish = new THREE.MeshStandardMaterial({ color: 0xe4e6ea, roughness: 0.12, metalness: 1 });
    M.carbon = new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.3, metalness: 0.4 });
    M.black = new THREE.MeshStandardMaterial({ color: 0x141415, roughness: 0.6, metalness: 0.1 });
    M.plastic = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.55, metalness: 0.05 });
    M.rubber = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 });
    M.bumper = new THREE.MeshStandardMaterial({ color: 0x202224, roughness: 0.75 });
    M.alu = new THREE.MeshStandardMaterial({ color: 0xb4b8be, roughness: 0.35, metalness: 0.85 });
    M.mag = new THREE.MeshStandardMaterial({ color: RENT ? 0x9ca0a6 : 0xd7d9dc, roughness: 0.3, metalness: 0.8 });
    M.cast = new THREE.MeshStandardMaterial({ color: 0x5f6268, roughness: 0.5, metalness: 0.7 });
    M.chrome = new THREE.MeshStandardMaterial({ color: 0xdcdcdc, roughness: 0.08, metalness: 1 });
    M.pipe = new THREE.MeshStandardMaterial({ color: 0x7c7266, roughness: 0.45, metalness: 0.8 });
    M.red = new THREE.MeshStandardMaterial({ color: 0xc81a1a, roughness: 0.4, metalness: 0.3 });
    M.engRed = new THREE.MeshStandardMaterial({ color: 0xb01818, roughness: 0.45, metalness: 0.3 });
    M.seat = new THREE.MeshStandardMaterial({ color: RENT ? 0x24262a : 0x1a1b1e, roughness: RENT ? 0.5 : 0.28, metalness: RENT ? 0.05 : 0.2, side: THREE.DoubleSide });
    M.hose = new THREE.MeshStandardMaterial({ color: KZ || SC ? 0x1f56c8 : 0x18191b, roughness: 0.45 });      // (silicone hoses)
    M.tank = new THREE.MeshPhysicalMaterial({ color: 0x8fb7cf, roughness: 0.2, transparent: true, opacity: 0.75, depthWrite: false });
    M.suit = new THREE.MeshStandardMaterial({ color: RENT ? 0x2a3440 : 0x1b1d22, roughness: 0.8 });
    M.helmet = new THREE.MeshPhysicalMaterial({ color: RENT ? 0x202020 : 0xf2f2f2, roughness: 0.25, clearcoat: 1 });
    M.visor = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.05, metalness: 0.8 });
    M.rad = new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.5, metalness: 0.6 });
    M.tail = new THREE.MeshStandardMaterial({ color: 0x3a0306, emissive: 0xff1010, emissiveIntensity: 0.3, roughness: 0.3 });
    const numTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = RENT ? '#f2c200' : '#f4f4f0'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#111'; g.font = '900 170px Impact, "Arial Black", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(NUM, w / 2, h / 2 + 8);
    });
    M.num = new THREE.MeshStandardMaterial({ map: numTex, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });

    // ---------------------------------------------------------------- chassis (30 mm tube)
    const chassis = new THREE.Group(); model.add(chassis);
    const T = (a, b, r) => tubeAB(chassis, a, b, r || 0.015, M.frame, 10);
    const y0 = 0.05, zNose = -0.98, zTail = zR + (SC ? 0.42 : 0.22);
    for (const sx of [-1, 1]) {
      // main rails: narrow at the front axle, out round the seat, back to the rear axle bearings
      T(V3(sx * 0.2, y0, zNose + 0.12), V3(sx * 0.27, y0, zF - 0.02)); T(V3(sx * 0.27, y0, zF - 0.02), V3(sx * 0.33, y0, -0.1));
      T(V3(sx * 0.33, y0, -0.1), V3(sx * 0.36, y0, zR - 0.02)); T(V3(sx * 0.36, y0, zR - 0.02), V3(sx * 0.28, y0 + 0.02, zTail - 0.05));
      // front stub axles' mounts (C-brackets), ending in the kingpins, and the nerf bar tubes out to the sidepods
      T(V3(sx * 0.27, y0, zF), V3(sx * (trackF / 2 - 0.13), RF - 0.01, zF), 0.017);
      // (the kingpin is the chassis's - the C-bracket holds it, the spindle swings about it. On the steering wheel group it
      // orbited the wheel's centre, swinging several cm fore and aft off the bracket's end, which hung in mid-air)
      add(chassis, new THREE.CylinderGeometry(0.014, 0.014, 0.11, 8), M.frame, sx * (trackF / 2 - 0.13), RF + 0.01, zF);
      // (from the rail itself; the race karts' run up into the pods' inner sides, which hide the rest)
      if (RENT) { T(V3(sx * 0.3, y0, -0.35), V3(sx * 0.62, y0 + 0.03, -0.3)); T(V3(sx * 0.62, y0 + 0.03, -0.3), V3(sx * 0.62, y0 + 0.03, 0.25)); T(V3(sx * 0.62, y0 + 0.03, 0.25), V3(sx * 0.35, y0, 0.3)); }
      else { T(V3(sx * 0.3, y0, -0.35), V3(sx * 0.46, y0 + 0.07, -0.32)); T(V3(sx * 0.35, y0, 0.3), V3(sx * 0.46, y0 + 0.07, 0.28)); }
      // seat stays, up behind the seat to its back
      T(V3(sx * 0.35, y0, 0.38 + DZ), V3(sx * 0.15 - 0.03, 0.36, 0.426 + DZ), 0.011);
    }
    for (const z of [zNose + 0.12, zF - 0.02, -0.1, zR - 0.02]) { const hw = z < -0.8 ? 0.2 : z < -0.3 ? 0.27 : z < -0.05 ? 0.33 : 0.36; T(V3(-hw, y0, z), V3(hw, y0, z), 0.013); }
    // floor tray under the driver's legs
    add(chassis, rbox(0.52, 0.01, 0.72, 0.004), M.plastic, 0, y0 - 0.012, -0.55);
    // rear axle (50 mm) with the bearings, brake disc and caliper, and the sprocket on the engine side
    add(chassis, cylX(0.025, 0.025, trackR - 0.12, 16), M.alu, 0, RR, zR);
    for (const sx of [-1, 1]) add(chassis, rbox(0.06, 0.09, 0.07, 0.01), M.cast, sx * 0.36, RR, zR);
    add(chassis, cylX(0.095, 0.095, 0.008, 28), M.alu, -0.2, RR, zR); add(chassis, rbox(0.04, 0.07, 0.08, 0.01), M.red, -0.2, RR + 0.08, zR);
    add(chassis, cylX(0.075, 0.075, 0.006, 28), M.cast, 0.26, RR, zR);

    // ---------------------------------------------------------------- bodywork
    const body = new THREE.Group(); model.add(body);
    if (RENT) {
      // full wraparound bumper: a fat rubber ring round the whole kart, on stays from the frame
      const ring = [], hx = 0.83, zb0 = -1.04, zb1 = zTail + 0.12, rc = 0.2;
      const corner = (cx, cz, a0) => { for (let k = 0; k <= 5; k++) { const a = a0 + k * Math.PI / 10; ring.push(V3(cx + Math.cos(a) * rc, 0.16, cz + Math.sin(a) * rc)); } };
      corner(hx - rc, zb1 - rc, 0); corner(-hx + rc, zb1 - rc, Math.PI / 2); corner(-hx + rc, zb0 + rc, Math.PI); corner(hx - rc, zb0 + rc, 1.5 * Math.PI);
      pipe(body, ring, 0.075, M.bumper, true);
      // (each stay starts on the main rail and is strapped round the rubber at its end)
      const straps = [], rubber = new THREE.CatmullRomCurve3(ring, true);        // (the run the bumper's tube follows: it bows out a little between its corners)
      for (const [x, z, rx, rz] of [[0.6, zb0 + 0.1, 0.22, -0.78], [0.78, -0.1, 0.33, -0.08], [0.6, zb1 - 0.08, 0.31, zTail - 0.1]]) for (const sx of [-1, 1]) {
        T(V3(sx * rx, y0 + 0.01, rz), V3(sx * x, 0.16, z), 0.014);
        const a = V3(sx * x, 0.16, z); let t = 0, d = 9; for (let k = 0; k < 400; k++) { const e = rubber.getPoint(k / 400).distanceTo(a); if (e < d) { d = e; t = k / 400; } } straps.push(gRing(rubber.getPoint(t), rubber.getTangent(t), 0.0785, 0.0065, 6, 28)); }
      add(body, mergeGeos(straps), M.alu, 0, 0, 0);
      // seat: a big moulded plastic bucket
      add(body, bucketSeat(-0.03, 0, 0.2, 0.6), M.seat, 0, 0, 0);
      // front panel with the number
      // (over the driver's shins, on two stays up from the rails)
      add(body, rbox(0.38, 0.27, 0.04, 0.03), M.paint, 0, 0.375, -0.6, 0.25, 0, 0);
      add(body, new THREE.PlaneGeometry(0.2, 0.2), M.num, 0, 0.375 + 0.247 * 0.022, -0.6 - 0.969 * 0.022, 0.25, Math.PI, 0, false);
      for (const sx of [-1, 1]) T(V3(sx * 0.225, y0, -0.74), V3(sx * 0.16, 0.36, -0.6), 0.009);
    } else {
      // nose cone: a rounded bumper fairing across the front
      // (its front silhouette, extruded fore and aft with rounded edges)
      add(body, panel([[-0.5, 0.0], [0.5, 0.0], [0.56, 0.08], [0.48, 0.17], [0.22, 0.22], [-0.22, 0.22], [-0.48, 0.17], [-0.56, 0.08]], 0.18, 0.03), M.paint, 0, 0.05, -0.91);
      add(body, rbox(0.96, 0.04, 0.2, 0.015), M.plastic, 0, 0.05, -0.91);
      // front fairing between the legs and the nose, number panel on it
      // (leaning back towards the driver; the number faces forward on it)
      // (over the driver's shins, on two stays up from the rails)
      add(body, rbox(0.3, 0.25, 0.03, 0.014), M.paint, 0, 0.352, -0.62, 0.35, 0, 0);
      add(body, new THREE.PlaneGeometry(0.2, 0.2), M.num, 0, 0.352 + 0.343 * 0.017, -0.62 - 0.94 * 0.017, 0.35, Math.PI, 0, false);
      for (const sx of [-1, 1]) T(V3(sx * 0.225, y0, -0.74), V3(sx * 0.13, 0.33, -0.615), 0.008);
      // (the nose's air slots, their blades, and the quick-release pins that let it drop in a shunt)
      add(body, mergeGeos([-1, 1].flatMap((sx) => [gBox(0.2, 0.062, 0.004, sx * 0.2, 0.135, -1.031), gBox(0.09, 0.045, 0.004, sx * 0.38, 0.13, -1.031)])), M.black, 0, 0, 0, 0, 0, 0, false);
      add(body, mergeGeos([-1, 1].flatMap((sx) => [...[-0.018, 0, 0.018].map((dy) => gBox(0.2, 0.004, 0.01, sx * 0.2, 0.135 + dy, -1.033)), ...[-0.008, 0.008].map((dy) => gBox(0.09, 0.004, 0.01, sx * 0.38, 0.13 + dy, -1.033)), gBolt(V3(sx * 0.17, 0.3, -0.87), _yU, 0.013, 0.012, 10), gBolt(V3(sx * 0.17, 0.3, -0.95), _yU, 0.013, 0.012, 10)])), M.alu, 0, 0, 0, 0, 0, 0, false);
      // sidepods
      for (const sx of [-1, 1]) {
        const pod = add(body, rbox(0.26, 0.16, 0.68, 0.05), M.paint, sx * 0.56, 0.13, 0.005);          // (clear of the front tyres on full lock)
        pod.rotation.y = sx * 0.04;
        add(body, rbox(0.2, 0.02, 0.6, 0.01), M.plastic, sx * 0.56, 0.215, -0.03);
        // (a white flash down the pod's flank, tapering to the back, and the screws round its tread mat)
        { const f = new THREE.Shape([[-0.3, 0.026], [0.24, 0.008], [0.3, -0.026], [-0.3, -0.026]].map(([z, y]) => new THREE.Vector2(z, y))), g = new THREE.ShapeGeometry(f); g.rotateY(-Math.PI / 2); if (sx < 0) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = t; } } else g.applyMatrix4(new THREE.Matrix4().identity()); 
          add(pod, g, M.flash || (M.flash = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })), sx * 0.1308, 0, 0, 0, 0, 0, false); }
        add(body, mergeGeos([-0.27, 0, 0.27].flatMap((z) => [-0.075, 0.075].map((x) => gBolt(V3(sx * 0.56 + x, 0.2245, -0.03 + z), _yU, 0.008, 0.004)))), M.alu, 0, 0, 0, 0, 0, 0, false);
      }
      // rear bumper: a moulded plastic bar across the back
      add(body, rbox(1.46, 0.16, 0.12, 0.05), M.plastic, 0, SC ? 0.21 : 0.15, zTail + 0.08);
      for (const sx of [-1, 1]) T(V3(sx * 0.28, y0 + 0.02, zTail - 0.05), V3(sx * 0.5, SC ? 0.19 : 0.13, zTail + 0.06), 0.013);
      // (the number on it, for the scorers, and the bolts through to its brackets)
      { const by = SC ? 0.21 : 0.15, bz = zTail + 0.14; add(body, rbox(0.17, 0.15, 0.008, 0.003), M.black, 0, by, bz + 0.003, 0, 0, 0, false); add(body, new THREE.PlaneGeometry(0.15, 0.13), M.num, 0, by, bz + 0.0085, 0, 0, 0, false);
        add(body, mergeGeos([-0.5, 0.5].flatMap((x) => [-0.02, 0.02].map((dx) => gBolt(V3(x + dx * 1.6, by, bz), _zU, 0.011, 0.006)))), M.alu, 0, 0, 0, 0, 0, 0, false); }
      // race seat: a narrow fiberglass shell
      add(body, bucketSeat(-0.03, DZ, 0.193, 0.56), M.seat, 0, 0, 0);
      // fuel tank between the legs
      add(body, rbox(0.16, 0.12, 0.2, 0.05), M.tank, 0, 0.11, -0.38, 0, 0, 0, false);
      add(body, gBolt(V3(0, 0.168, -0.38), _yU, 0.026, 0.02, 14), M.red, 0, 0, 0);
    }

    // ---------------------------------------------------------------- engine beside the seat (right), chain to the axle
    const eng = new THREE.Group(); model.add(eng);
    const ex = 0.37, ez = 0.18;
    // a radiator facing forwards: the core with its cooling tubes, an aluminium tank down each side, the cap, two legs
    // down to the frame's left rail
    function radiator(x, y, z, w, h) {
      add(eng, gBox(w - 0.03, h - 0.01, 0.03), M.rad, x, y, z);
      const n = Math.round(h / 0.018), l = [gAt(rbox(0.026, h, 0.042, 0.008), x - w / 2, y, z), gAt(rbox(0.026, h, 0.042, 0.008), x + w / 2, y, z), gBolt(V3(x + w / 2, y + h / 2, z), _yU, 0.018, 0.016, 12)];
      for (let k = 1; k < n; k++) l.push(gBox(w - 0.026, 0.004, 0.034, x, y - h / 2 + k * h / n, z));
      add(eng, mergeGeos(l), M.alu, 0, 0, 0);
      add(eng, mergeGeos([gTube(V3(x + w / 2, y - h / 2 + 0.01, z), V3(-0.335, 0.055, z - 0.04), 0.008, 8), gTube(V3(x + w / 2 - 0.05, y - h / 2 + 0.005, z), V3(-0.345, 0.055, z + 0.1), 0.008, 8), gBox(w, 0.012, 0.03, x, y - h / 2 - 0.004, z)]), M.frame, 0, 0, 0);
    }
    const tips = [];
    if (RENT) {
      // 4-stroke single: crankcase, slanted cylinder with fins under a shroud, fuel tank on top, pull starter, muffler
      add(eng, rbox(0.28, 0.2, 0.3, 0.03), M.engRed, ex, 0.2, ez);
      add(eng, rbox(0.24, 0.18, 0.2, 0.03), M.black, ex + 0.02, 0.36, ez - 0.02, 0, 0, -0.35);
      add(eng, rbox(0.26, 0.1, 0.3, 0.04), M.engRed, ex - 0.01, 0.5, ez);
      add(eng, new THREE.CylinderGeometry(0.03, 0.03, 0.04, 12), M.black, ex - 0.01, 0.57, ez + 0.05);
      const st = add(eng, cylX(0.1, 0.1, 0.04, 24), M.black, ex + 0.16, 0.26, ez); st.castShadow = true;
      add(eng, rbox(0.12, 0.12, 0.26, 0.04), M.cast, ex + 0.08, 0.2, ez + 0.28);
      const mf = V3(ex + 0.08, 0.2, ez + 0.42); tips.push(toRoot(mf));
      // (the cylinder's cooling fins under its cowl, the recoil starter's ribbed cover and pull handle, the muffler's heat
      // guard and outlet, the plug's lead, the oil filler, the air cleaner)
      add(eng, mergeGeos([-0.06, -0.035, -0.01, 0.015].map((d) => gAt(gBox(0.262, 0.008, 0.222, 0, d, 0), ex + 0.02, 0.36, ez - 0.02, 0, 0, -0.35))), M.alu, 0, 0, 0);
      add(eng, mergeGeos([gRing(V3(ex + 0.181, 0.26, ez), V3(1, 0, 0), 0.088, 0.006, 6, 26), gRing(V3(ex + 0.181, 0.26, ez), V3(1, 0, 0), 0.03, 0.005, 6, 16), ...Array.from({ length: 10 }, (_, k) => gAt(gBox(0.006, 0.05, 0.008, 0, 0.06, 0), ex + 0.181, 0.26, ez, k * Math.PI / 5)), gBox(0.022, 0.018, 0.07, ex + 0.19, 0.35, ez - 0.075), gTube(V3(ex + 0.185, 0.345, ez - 0.03), V3(ex + 0.183, 0.31, ez - 0.05), 0.004, 5)]), M.cast, 0, 0, 0);
      add(eng, mergeGeos([...[-0.036, -0.012, 0.012, 0.036].map((dy) => gBox(0.006, 0.012, 0.2, ex + 0.143, 0.2 + dy, ez + 0.28)), ...[-0.08, 0.08].map((dz) => gBox(0.008, 0.11, 0.014, ex + 0.142, 0.2, ez + 0.28 + dz)), gTube(V3(ex + 0.08, 0.2, ez + 0.39), V3(ex + 0.08, 0.2, ez + 0.435), 0.02, 12), gBolt(V3(ex - 0.01, 0.59, ez + 0.05), _yU, 0.024, 0.008, 12)]), M.chrome, 0, 0, 0);
      add(eng, mergeGeos([gPipe([V3(ex + 0.03, 0.39, ez - 0.13), V3(ex + 0.06, 0.37, ez - 0.17), V3(ex + 0.12, 0.3, ez - 0.165), V3(ex + 0.12, 0.25, ez - 0.145)], 0.006, 14, 6), gAt(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 10), ex + 0.1, 0.315, ez + 0.1)]), M.black, 0, 0, 0);
      add(eng, gAt(cylX(0.055, 0.055, 0.05, 20), ex - 0.03, 0.42, ez + 0.13, 0, Math.PI / 2), M.plastic, 0, 0, 0);
    } else if (SC) {
      // 998 cc supercharged four, crank across the kart, low behind the seat: crankcase and gearbox, the block and head
      // leaning forward towards the seat back, coil packs and the intake chamber on top. Behind the block the blower:
      // a polished volute (the impeller spins ~9x crank) fed through a pod filter on the left, its outlet up into the
      // chamber. 4 headers out of the block's front, down and round to a collector and a silencer on the right
      const ez2 = zR + 0.1;
      add(eng, rbox(0.52, 0.2, 0.4, 0.04), M.cast, 0, 0.29, ez2);
      add(eng, rbox(0.3, 0.12, 0.2, 0.03), M.cast, -0.06, 0.24, ez2 + 0.24);
      add(eng, rbox(0.46, 0.2, 0.2, 0.03), M.alu, 0, 0.47, ez2 - 0.1, -0.3, 0, 0);
      add(eng, rbox(0.48, 0.09, 0.22, 0.03), M.black, 0, 0.6, ez2 - 0.14, -0.3, 0, 0);
      for (let k = 0; k < 4; k++) add(eng, new THREE.CylinderGeometry(0.018, 0.018, 0.04, 10), M.red, -0.18 + k * 0.12, 0.655, ez2 - 0.16, -0.3, 0, 0);
      add(eng, rbox(0.4, 0.08, 0.16, 0.03), M.polish, 0.02, 0.7, ez2 - 0.05, -0.3, 0, 0);
      // blower
      const vol = new THREE.TorusGeometry(0.085, 0.042, 14, 32); vol.rotateY(Math.PI / 2);
      add(eng, vol, M.polish, -0.13, 0.46, ez2 + 0.16);
      add(eng, cylX(0.07, 0.07, 0.09, 24), M.polish, -0.13, 0.46, ez2 + 0.16);
      add(eng, cylX(0.11, 0.07, 0.1, 24, true), M.polish, -0.23, 0.46, ez2 + 0.16);
      add(eng, cylX(0.095, 0.095, 0.13, 20), M.black, -0.34, 0.46, ez2 + 0.16);
      add(eng, cylX(0.1, 0.1, 0.02, 20), M.red, -0.41, 0.46, ez2 + 0.16);
      tubeAB(eng, V3(-0.13, 0.54, ez2 + 0.14), V3(-0.08, 0.66, ez2 + 0.02), 0.042, M.polish, 16);
      tubeAB(eng, V3(-0.08, 0.66, ez2 + 0.02), V3(0.0, 0.7, ez2 - 0.03), 0.042, M.polish, 16);
      // exhaust: four primaries, a collector, the silencer up and out the back on the right
      for (let k = 0; k < 4; k++) {
        const x = -0.18 + k * 0.12;
        pipe(eng, [V3(x, 0.44, ez2 - 0.2), V3(x * 0.9, 0.32, ez2 - 0.25), V3(x * 0.45 + 0.17, 0.22, ez2 - 0.2), V3(0.34, 0.22, ez2 - 0.02)], 0.019, M.pipe);
      }
      const c0 = V3(0.34, 0.22, ez2 - 0.02), c1 = V3(0.37, 0.25, ez2 + 0.12), sil1 = V3(0.34, 0.36, zTail + 0.06);
      tubeAB(eng, c0, c1, 0.035, M.pipe, 14);
      tubeAB(eng, c1, sil1, 0.052, M.carbon, 18);
      add(eng, new THREE.CylinderGeometry(0.03, 0.03, 0.03, 14, 1, true), M.polish, sil1.x, sil1.y, sil1.z).quaternion.setFromUnitVectors(V3(0, 1, 0), sil1.clone().sub(c1).normalize());
      { const dir = sil1.clone().sub(c1).normalize(); tips.push(Object.assign(toRoot(sil1.clone().addScaledVector(dir, 0.03)), { dir })); }
      // radiator in the left sidepod's airflow, hoses across; the wheelie bar behind the axle
      radiator(-0.42, 0.385, 0.1, 0.28, 0.3);
      add(eng, mergeGeos([gPipe([V3(-0.32, 0.27, 0.125), V3(-0.31, 0.27, 0.22), V3(-0.3, 0.28, ez2 - 0.2), V3(-0.235, 0.3, ez2 - 0.1)], 0.014, 18, 8), gPipe([V3(-0.5, 0.5, 0.125), V3(-0.47, 0.51, 0.24), V3(-0.33, 0.5, ez2 - 0.18), V3(-0.19, 0.49, ez2 - 0.1)], 0.014, 18, 8)]), M.hose, 0, 0, 0);
      // (the clutch cover with its bolts, the cam cover's bolts, the fuel rail over the coils' wires, clamps on the
      // charge pipe, the relief valve on the chamber's end)
      { const n = V3(0, Math.cos(-0.3), Math.sin(-0.3)), R = (x, u, v) => V3(x, 0.6 + Math.cos(0.3) * u + Math.sin(0.3) * v, ez2 - 0.14 - Math.sin(0.3) * u + Math.cos(0.3) * v);
        add(eng, mergeGeos([gAt(cylX(0.095, 0.095, 0.03, 28), 0.272, 0.29, ez2 + 0.06), gAt(cylX(0.05, 0.05, 0.036, 20), 0.272, 0.29, ez2 + 0.06), gTube(V3(-0.2, 0.545, ez2 - 0.245), V3(0.2, 0.545, ez2 - 0.245), 0.011, 10), ...[0, 1, 2, 3].map((k) => gTube(V3(-0.18 + k * 0.12, 0.545, ez2 - 0.245), V3(-0.18 + k * 0.12, 0.525, ez2 - 0.19), 0.008, 8)), gRing(V3(-0.108, 0.594, ez2 + 0.086), V3(0.05, 0.12, -0.12).normalize(), 0.043, 0.005, 5, 18), gAt(cylX(0.026, 0.026, 0.04, 14), 0.235, 0.7, ez2 - 0.05)]), M.alu, 0, 0, 0);
        add(eng, mergeGeos([...Array.from({ length: 8 }, (_, k) => { const a = k * Math.PI / 4; return gBolt(V3(0.286, 0.29 + Math.sin(a) * 0.08, ez2 + 0.06 + Math.cos(a) * 0.08), V3(1, 0, 0), 0.009, 0.008); }), ...[-0.22, -0.07, 0.07, 0.22].flatMap((x) => [-0.09, 0.09].map((v) => gBolt(R(x, 0.045, v), n, 0.008, 0.007)))]), M.chrome, 0, 0, 0, 0, 0, 0, false);
        add(eng, gPipe([V3(-0.24, 0.66, ez2 - 0.17), V3(-0.18, 0.683, ez2 - 0.168), V3(0, 0.69, ez2 - 0.172), V3(0.18, 0.683, ez2 - 0.168), V3(0.236, 0.655, ez2 - 0.165), V3(0.232, 0.6, ez2 - 0.16)], 0.006, 26, 5), M.black, 0, 0, 0, 0, 0, 0, false); }
      for (const sx of [-1, 1]) {
        tubeAB(chassis, V3(sx * 0.2, 0.16, zR + 0.04), V3(sx * 0.24, 0.075, zR + 0.7), 0.012, M.frame, 8);
        add(chassis, cylX(0.03, 0.03, 0.025, 16), M.rubber, sx * 0.24 + sx * 0.02, 0.065, zR + 0.72);
      }
      tubeAB(chassis, V3(-0.24, 0.075, zR + 0.7), V3(0.24, 0.075, zR + 0.7), 0.012, M.frame, 8);
    } else {
      // 2-stroke single: crankcase (and the 6-speed box for the KZ), finned-looking head, carb + airbox, water pump
      add(eng, rbox(KZ ? 0.24 : 0.2, 0.18, KZ ? 0.3 : 0.22, 0.03), M.cast, ex, 0.17, ez);
      const cyl = add(eng, rbox(0.14, 0.16, 0.14, 0.03), M.alu, ex, 0.32, ez - 0.03); cyl.rotation.x = -0.35;
      add(eng, rbox(0.15, 0.05, 0.15, 0.02), M.cast, ex, 0.41, ez - 0.07, -0.35, 0, 0);
      add(eng, new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8), M.black, ex, 0.46, ez - 0.08);                 // plug cap
      add(eng, cylX(0.035, 0.035, 0.08, 16), M.cast, ex - 0.12, 0.28, ez);                                     // carb
      add(eng, rbox(0.14, 0.14, 0.2, 0.05), M.black, ex - 0.12, 0.34, ez + 0.2);                             // airbox (behind the seat)
      tubeAB(eng, V3(ex - 0.12, 0.28, ez), V3(ex - 0.12, 0.32, ez + 0.12), 0.03, M.black);
      if (KZ) { add(eng, cylX(0.07, 0.07, 0.04, 20), M.alu, ex + 0.13, 0.18, ez + 0.05); add(eng, mergeGeos([gTube(V3(0.295, 0.05, -0.4), V3(0.2, 0.42, -0.4), 0.008), gTube(V3(0.268, 0.155, -0.4), V3(0.3, 0.15, ez - 0.13), 0.006), gAt(cylX(0.016, 0.016, 0.03, 12), 0.293, 0.058, -0.4)]), M.alu, 0, 0, 0); add(eng, new THREE.SphereGeometry(0.02, 10, 8), M.black, 0.2, 0.43, -0.4); }
      // expansion chamber: out of the cylinder, down and swelling, back along the right side to the silencer
      const e0 = V3(ex + 0.02, 0.3, ez - 0.14), segs = [[e0, 0.022], [V3(ex + 0.1, 0.18, ez - 0.22), 0.028], [V3(ex + 0.2, 0.12, ez - 0.12), 0.045],
        [V3(ex + 0.25, 0.13, ez + 0.08), 0.058], [V3(ex + 0.26, 0.15, ez + 0.26), 0.05], [V3(ex + 0.24, 0.17, ez + 0.42), 0.028]];
      for (let i = 0; i < segs.length - 1; i++) { const [a, ra] = segs[i], [b, rb] = segs[i + 1]; const m = tubeAB(eng, a, b, (ra + rb) / 2, M.pipe, 14); m.geometry = new THREE.CylinderGeometry(rb, ra, a.distanceTo(b), 14); }
      const sil0 = V3(ex + 0.24, 0.17, ez + 0.42), sil1 = V3(ex + 0.2, 0.22, zTail + 0.02);
      tubeAB(eng, sil0, sil1, 0.042, M.alu, 16);
      tips.push(toRoot(sil1.clone().add(V3(0, 0, 0.03))));
      // radiator on the left of the seat, hoses across
      // (standing in the airflow beside the seat; the hoses round behind the seat - from the pump, and back from the head)
      radiator(-0.4, 0.37, 0.12, KZ ? 0.27 : 0.23, KZ ? 0.29 : 0.25);
      { const rx = KZ ? 0.135 : 0.115, yb = KZ ? 0.26 : 0.275, yt = KZ ? 0.485 : 0.465;
        add(eng, mergeGeos([gPipe([V3(ex - 0.08, 0.17, ez + 0.07), V3(0.24, 0.2, 0.41), V3(0.12, 0.25, 0.462), V3(-0.12, 0.28, 0.462), V3(-0.27, 0.28, 0.4), V3(-0.4 + rx - 0.01, yb, 0.22), V3(-0.4 + rx - 0.01, yb, 0.145)], 0.011, 36, 8),
          gPipe([V3(ex - 0.06, 0.43, ez - 0.06), V3(0.25, 0.455, ez + 0.08), V3(0.18, 0.45, 0.44), V3(0.06, 0.38, 0.462), V3(-0.16, 0.36, 0.462), V3(-0.29, 0.42, 0.38), V3(-0.4 + rx - 0.01, yt, 0.22), V3(-0.4 + rx - 0.01, yt, 0.145)], 0.011, 40, 8)]), M.hose, 0, 0, 0); }
      // (the head's nuts, the ignition cover with its screws, the clamps on the silencer, the springs holding the pipe to
      // the cylinder; the plug's lead to its coil, the carburettor's float bowl)
      { const hn = V3(0, Math.cos(0.35), -Math.sin(0.35)), H = (x, v) => V3(ex + x, 0.41 + Math.cos(0.35) * 0.024 + Math.sin(0.35) * v, ez - 0.07 - Math.sin(0.35) * 0.024 + Math.cos(0.35) * v), sd = V3(ex + 0.2, 0.22, zTail + 0.02).sub(V3(ex + 0.24, 0.17, ez + 0.42)).normalize(), S0 = V3(ex + 0.24, 0.17, ez + 0.42), SL = V3(ex + 0.2, 0.22, zTail + 0.02).distanceTo(S0), gx = ex + (KZ ? 0.12 : 0.1);
        add(eng, mergeGeos([...[-0.055, 0.055].flatMap((x) => [-0.055, 0.055].map((v) => gBolt(H(x, v), hn, 0.011, 0.012))), ...(KZ ? [] : [gAt(cylX(0.058, 0.062, 0.025, 24), gx + 0.01, 0.17, ez + 0.02)]), ...[0, 1, 2].map((k) => { const a = k * 2.094 + 0.5; return gBolt(V3(KZ ? ex + 0.15 : gx + 0.022, (KZ ? 0.18 : 0.17) + Math.sin(a) * 0.045, ez + (KZ ? 0.05 : 0.02) + Math.cos(a) * 0.045), V3(1, 0, 0), 0.007, 0.006); }),
          ...[0.12, 0.88].map((t) => gRing(S0.clone().addScaledVector(sd, SL * t), sd, 0.043, 0.005, 5, 18)), gBolt(S0.clone().addScaledVector(sd, SL - 0.001), sd, 0.024, 0.02, 12), ...[-0.032, 0.032].map((x) => gTube(V3(ex + 0.02 + x, 0.33, ez - 0.115), V3(ex + 0.035 + x, 0.268, ez - 0.165), 0.004, 5))]), M.chrome, 0, 0, 0);
        add(eng, mergeGeos([gPipe([V3(ex, 0.483, ez - 0.088), V3(ex - 0.01, 0.52, ez - 0.07), V3(ex + 0.05, 0.47, ez + 0.03), V3(ex + 0.075, 0.33, ez + 0.09), V3(ex + 0.07, 0.27, ez + 0.09)], 0.006, 20, 6), gBox(0.04, 0.045, 0.05, ex + 0.07, 0.275, ez + 0.09), gAt(new THREE.CylinderGeometry(0.026, 0.022, 0.045, 14), ex - 0.13, 0.235, ez)]), M.black, 0, 0, 0); }
    }
    // chain from the engine sprocket back to the axle sprocket (the supercharged four's gearbox sprocket sits behind and
    // above the axle)
    const csy = RENT ? 0.2 : SC ? 0.3 : 0.16, csz = SC ? zR + 0.3 : ez + 0.02;
    tubeAB(eng, V3(0.26, csy + 0.03, csz), V3(0.26, RR + 0.072, zR), 0.006, M.black, 6);
    tubeAB(eng, V3(0.26, csy - 0.03, csz), V3(0.26, RR - 0.072, zR), 0.006, M.black, 6);
    add(eng, cylX(0.03, 0.03, 0.012, 16), M.cast, 0.26, csy, csz);

    // detail: the pedals under the driver's toes (throttle right, brake left) - a hoop up from the floor tray round each boot
    // and a foot plate across it; the throttle's cable back along the right rail to the carburettor, the brake's rod to the
    // master cylinder on the left rail and its hose back to the caliper (the rental's: a rod all the way)
    { const pz = -0.785, ped = (x) => [gPipe([V3(x + 0.052, 0.045, pz + 0.06), V3(x + 0.052, 0.1, pz + 0.01), V3(x + 0.05, 0.165, pz), V3(x + 0.03, 0.19, pz), V3(x - 0.03, 0.19, pz), V3(x - 0.05, 0.165, pz), V3(x - 0.052, 0.1, pz + 0.01), V3(x - 0.052, 0.045, pz + 0.06)], 0.0055, 28, 6), gBox(0.09, 0.03, 0.007, x, 0.165, pz + 0.004)];
      add(chassis, mergeGeos([...ped(0.1), ...[-0.15, -0.09].flatMap((z) => gBolt(V3(-0.2, RR + 0.08 + 0.035, zR + (z + 0.12) * 0.7), _yU, 0.007, 0.006))]), M.alu, 0, 0, 0);
      add(chassis, mergeGeos(ped(-0.1)), M.red, 0, 0, 0);
      const cab = [gPipe(SC ? [V3(0.155, 0.07, pz + 0.05), V3(0.24, 0.075, -0.45), V3(0.3, 0.08, 0), V3(0.27, 0.16, zR - 0.1), V3(0.26, 0.45, zR + 0.02), V3(0.22, 0.68, zR + 0.05)] : [V3(0.155, 0.07, pz + 0.05), V3(0.24, 0.075, -0.45), V3(0.27, 0.085, -0.15), V3(0.24, 0.2, 0.06), V3(0.25, 0.32, ez - 0.03), V3(0.25, 0.3, ez)], 0.0045, 36, 5)];
      if (!RENT) cab.push(...[-0.45, -0.31].flatMap((z) => [gBox(0.168, 0.004, 0.016, 0, 0.172, z), ...[-1, 1].map((sx) => gBox(0.004, 0.135, 0.016, sx * 0.082, 0.106, z))]));     // (the tank's straps)
      const rod = [gTube(V3(-0.155, 0.075, pz + 0.05), V3(RENT ? -0.24 : -0.235, 0.078, RENT ? 0.1 : -0.36), 0.0045, 6)];
      if (RENT) rod.push(gTube(V3(-0.24, 0.078, 0.1), V3(-0.215, RR + 0.07, zR - 0.03), 0.0045, 6), gTube(V3(-0.232, 0.078, 0.1), V3(-0.34, 0.054, 0.1), 0.007, 8));
      else { rod.push(gAt(cylX(0.018, 0.018, 0.09, 14), -0.24, 0.08, -0.315, 0, Math.PI / 2), gAt(new THREE.CylinderGeometry(0.016, 0.016, 0.03, 12), -0.24, 0.105, -0.305), gBox(0.07, 0.012, 0.05, -0.27, 0.062, -0.315)); cab.push(gPipe([V3(-0.24, 0.08, -0.27), V3(-0.275, 0.078, -0.1), V3(-0.29, 0.085, 0.2), V3(-0.25, 0.17, zR - 0.1), V3(-0.215, RR + 0.1, zR - 0.03)], 0.005, 30, 5)); }
      add(chassis, mergeGeos(cab), M.rubber, 0, 0, 0, 0, 0, 0, false); add(chassis, mergeGeos(rod), M.chrome, 0, 0, 0); }
    // the chain guard over the sprocket, the axle's locking collars and the wheel carriers' hubs on its ends, the brake disc's holes
    add(chassis, rbox(0.012, 0.16, 0.24, 0.02), M.plastic, 0.3, RR, zR - 0.05);
    add(chassis, mergeGeos([-1, 1].flatMap((sx) => [gAt(cylX(0.035, 0.035, 0.02, 14), sx * 0.31, RR, zR), gAt(cylX(0.036, 0.036, 0.07, 16), sx * (trackR / 2 - 0.13), RR, zR), gBolt(V3(sx * (trackR / 2 - 0.13), RR + 0.035, zR), _yU, 0.008, 0.008)])), M.alu, 0, 0, 0);
    add(chassis, mergeGeos([-1, 1].flatMap((f) => Array.from({ length: 12 }, (_, k) => { const a = k * Math.PI / 6, r = k & 1 ? 0.08 : 0.06; return gAt(new THREE.CircleGeometry(0.007, 8), -0.2 + f * 0.0045, RR + Math.sin(a) * r, zR + Math.cos(a) * r, 0, f * Math.PI / 2); }))), M.black, 0, 0, 0, 0, 0, 0, false);
    // the bolts and big washers through the seat's back into its stays; the race karts' transponder strapped to it, and
    // (where there's no engine behind) the lead ballast bolted low on it
    { const sb = (x, y) => V3(x, y, 0.404 + (y - 0.3) * 0.12 + 0.002 + DZ), n = V3(0, -0.12, 1).normalize();
      if (!RENT) add(chassis, gAt(rbox(0.075, 0.045, 0.03, 0.008), -0.03, 0.47, 0.446 + DZ, 0.12), new THREE.MeshStandardMaterial({ color: 0xf2c417, roughness: 0.5 }), 0, 0, 0);
      const l = [-0.18, 0.12].map((x) => gBolt(V3(x, 0.36, 0.434 + DZ), n, 0.02, 0.006, 14)); if (!SC && !RENT) { add(chassis, mergeGeos([0, 1].map((k) => gAt(rbox(0.13, 0.05, 0.014, 0.004), -0.03, 0.18 + k * 0.056, 0.402 + k * 0.008, 0.14))), M.cast, 0, 0, 0); for (const x of [-0.07, 0.01]) for (const y of [0.18, 0.236]) l.push(gBolt(V3(x, y, 0.4085 + (y - 0.18) * 0.14), n, 0.01, 0.007)); }
      add(chassis, mergeGeos(l), M.chrome, 0, 0, 0); }
    // ---------------------------------------------------------------- driver
    const driver = new THREE.Group(); model.add(driver); driver.userData.person = true;
    const sY = 0.12, sZ = 0.26 + DZ;
    add(driver, rbox(0.36, 0.48, 0.24, 0.1), M.suit, -0.03, sY + 0.3, sZ + 0.01, 0.06, 0, 0);      // (sat back in the seat)
    for (const sx of [-1, 1]) {
      tubeAB(driver, V3(sx * 0.16 - 0.03, sY + 0.46, sZ - 0.02), V3(sx * 0.14, sY + 0.34, sZ - 0.38), 0.042, M.suit);
      add(driver, new THREE.SphereGeometry(0.038, 10, 8), M.black, sx * 0.14, sY + 0.36, sZ - 0.42);
      tubeAB(driver, V3(sx * 0.1 - 0.03, sY + 0.08, sZ - 0.05), V3(sx * 0.12, sY + 0.16, sZ - 0.5), 0.058, M.suit);
      tubeAB(driver, V3(sx * 0.12, sY + 0.16, sZ - 0.5), V3(sx * 0.1, sY + 0.02, -0.67), 0.045, M.suit);
      add(driver, rbox(0.08, 0.1, 0.15, 0.03), M.black, sx * 0.1, sY + 0.004, -0.695);
    }
    // (the boots' ankles, over the ends of the shins)
    add(driver, mergeGeos([-1, 1].map((sx) => { const a = V3(sx * 0.12, sY + 0.16, sZ - 0.5), b = V3(sx * 0.1, sY + 0.02, -0.67); return gTube(a.lerp(b, 0.76), b.clone().add(V3(0, -0.004, -0.012)), 0.049, 14); })), M.black, 0, 0, 0);
    tubeAB(driver, V3(-0.03, sY + 0.52, sZ + 0.06), V3(-0.03, sY + 0.64, sZ - 0.02), 0.05, M.suit);                  // neck
    add(driver, new THREE.SphereGeometry(0.14, 24, 16), M.helmet, -0.03, sY + 0.72, sZ - 0.04);
    { const vg = new THREE.SphereGeometry(0.143, 24, 12, -Math.PI / 2 - 0.85, 1.7, 1.25, 0.5); add(driver, vg, M.visor, -0.03, sY + 0.72, sZ - 0.04, 0, 0, 0, false); }
    // (the race helmets' stripe over the crown; the visor's pivots, the chin's vent, the collar)
    if (!RENT) { const st = new THREE.TorusGeometry(0.1385, 0.004, 4, 28, 2.5); st.scale(1, 1, 5); st.rotateY(Math.PI / 2); st.rotateX(-0.25 - 0.32); add(driver, st, M.paint, -0.03, sY + 0.72, sZ - 0.04, 0, 0, 0, false); }
    add(driver, mergeGeos([-1, 1].map((sx) => gBolt(V3(-0.03 + sx * 0.137, sY + 0.735, sZ - 0.06), V3(sx, 0, 0), 0.02, 0.01, 14)).concat([gBox(0.07, 0.018, 0.012, -0.03, sY + 0.645, sZ - 0.153, 0.5), gRing(V3(-0.03, sY + 0.545, sZ + 0.045), V3(0, 1, -0.6).normalize(), 0.062, 0.018, 7, 18)])), M.black, 0, 0, 0);
    const eye = V3(-0.03, sY + 0.69, sZ - 0.1);

    // ---------------------------------------------------------------- steering wheel with a data display
    const clusterCanvas = document.createElement('canvas'); clusterCanvas.width = 512; clusterCanvas.height = 256;
    const clusterTex = new THREE.CanvasTexture(clusterCanvas); clusterTex.colorSpace = THREE.SRGBColorSpace;
    const colG = new THREE.Group(); colG.position.set(0, sY + 0.41, sZ - 0.47); colG.rotation.x = -0.95; model.add(colG);
    tubeAB(model, V3(0, 0.052, -0.8), V3(0, sY + 0.41, sZ - 0.47), 0.012, M.frame, 8);
    const steerWheel = new THREE.Group(); colG.add(steerWheel);
    add(steerWheel, new THREE.TorusGeometry(0.15, 0.016, 10, 30), M.black, 0, 0, 0);
    for (let k = 0; k < 3; k++) { const sp = add(steerWheel, new THREE.BoxGeometry(0.016, 0.15, 0.008), M.alu, 0, 0, 0.004); sp.rotation.z = k * 2.094 + Math.PI; sp.geometry.translate(0, 0.075, 0); }
    add(steerWheel, rbox(0.14, 0.07, 0.02, 0.008), M.black, 0, 0.03, 0.012);
    add(steerWheel, new THREE.PlaneGeometry(0.12, 0.06), new THREE.MeshBasicMaterial({ map: clusterTex, toneMapped: false }), 0, 0.03, 0.0235, 0, 0, 0, false);

    // ---------------------------------------------------------------- wheels
    const tyreR = latheX([[0.068, -0.09], [0.085, -0.094], [0.11, -0.092], [0.13, -0.08], [RR, -0.06], [RR, 0.06], [0.13, 0.08], [0.11, 0.092], [0.085, 0.094], [0.068, 0.09]], 36);
    const tyreF = latheX([[0.066, -0.057], [0.085, -0.06], [0.108, -0.056], [RF - 0.006, -0.042], [RF, -0.03], [RF, 0.03], [RF - 0.006, 0.042], [0.108, 0.056], [0.085, 0.06], [0.066, 0.057]], 36);
    // off-road package: knobby tyres on 6 in rims (12x5.00-6 front, 13x6.50-6 rear) - a rounded carcass under staggered
    // rows of square knobs
    function mergeGeos(list) {
      const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
      let n = 0; for (const g of parts) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
      for (const g of parts) { if (!g.attributes.normal) g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      out.computeBoundingSphere(); return out;
    }
    function knobby(R, W) {
      const c = R - 0.013, h = W / 2;
      const carcass = latheX([[0.068, -h + 0.014], [0.09, -h], [0.12, -h + 0.001], [c - 0.022, -h + 0.006], [c - 0.006, -h + 0.02], [c, -h + 0.04],
        [c, h - 0.04], [c - 0.006, h - 0.02], [c - 0.022, h - 0.006], [0.12, h - 0.001], [0.09, h], [0.068, h - 0.014]], 40);
      const list = [], N = Math.round(2 * Math.PI * c / 0.036);
      for (let k = 0; k < N; k++) {
        const phi = k * 2 * Math.PI / N, odd = k & 1;
        for (const f of odd ? [-0.36, 0.36] : [-0.74, 0, 0.74]) {
          const b = new THREE.BoxGeometry(W * 0.2, 0.016, 0.022); b.translate(f * h, c + 0.005, 0); b.rotateX(phi); list.push(b);
        }
        // shoulder knobs, stepping down the sidewall
        if (odd) for (const sd of [-1, 1]) { const b = new THREE.BoxGeometry(0.016, 0.02, 0.02); b.translate(sd * (h - 0.004), c - 0.018, 0); b.rotateX(phi); list.push(b); }
      }
      return [carcass, mergeGeos(list)];
    }
    const knobF = knobby(0.152, 0.127), knobR = knobby(0.165, 0.165);
    function rim(g, w) {
      // (the barrel both sides, and a hub through it from the inboard bead to the face: single-sided, seen from inboard the
      // wheel was see-through, and the rear axle - and the front spindle - ran into nothing)
      const barrel = new THREE.CylinderGeometry(0.066, 0.066, w * 0.95, 28, 1, true); barrel.rotateZ(Math.PI / 2);
      add(g, barrel, M.magD || (M.magD = Object.assign(M.mag.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
      add(g, cylX(0.03, 0.03, w * 0.75, 12), M.alu, -w * 0.075, 0, 0);
      const face = new THREE.CylinderGeometry(0.066, 0.066, 0.008, 28); face.rotateZ(Math.PI / 2); add(g, face, M.mag, w * 0.3, 0, 0);
      // (three nuts on the hub's flange, the valve; the rim's rolled lip; the pockets cast in the face between the nuts)
      const K = [0, 1, 2], fx = w * 0.3 + 0.004, X = V3(1, 0, 0);
      add(g, mergeGeos([...K.map((k) => gBolt(V3(fx + 0.004, Math.cos(k * 2.094) * 0.034, Math.sin(k * 2.094) * 0.034), X, 0.008, 0.012)), gTube(V3(fx - 0.004, 0.05, -0.022), V3(fx + 0.024, 0.053, -0.024), 0.0035, 6)]), M.chrome, 0, 0, 0, 0, 0, 0, false);
      add(g, mergeGeos([gRing(V3(w * 0.465, 0, 0), X, 0.0665, 0.0045, 6, 30), ...K.map((k) => gBolt(V3(fx - 0.001, Math.cos(k * 2.094) * 0.034, Math.sin(k * 2.094) * 0.034), X, 0.015, 0.006, 12))]), M.mag, 0, 0, 0);
      add(g, mergeGeos(K.map((k) => { const a = k * 2.094 + 1.047, p = new THREE.CircleGeometry(0.0125, 14); p.scale(1.7, 1, 1); p.rotateY(Math.PI / 2); p.rotateX(-0 ); const q = gAt(p, fx + 0.001, 0.045, 0); q.rotateX(a); return q; })), M.black, 0, 0, 0, 0, 0, 0, false);
      add(g, cylX(0.018, 0.022, 0.03, 12), M.alu, w * 0.3 + 0.01, 0, 0);
    }
    const wheels = [];
    for (let i = 0; i < 4; i++) {
      const frontW = i < 2, left = (i & 1) === 0, side = left ? -1 : 1;
      const corner = new THREE.Group();
      corner.position.set(side * (frontW ? trackF : trackR) / 2, (frontW ? RF : RR) - cgH, (frontW ? -cgToFront : cgToRear));
      rootG.add(corner);
      const flip = new THREE.Group(); if (left) flip.rotation.y = Math.PI; corner.add(flip);
      const spin = new THREE.Group(); flip.add(spin);
      // (the slick, and the package's knobby: setTires shows one)
      const stock = add(spin, frontW ? tyreF : tyreR, M.rubber, 0, 0, 0);
      const knob = (frontW ? knobF : knobR).map((g) => { const m = add(spin, g, M.rubber, 0, 0, 0); m.visible = false; return m; });
      if (frontW) {
        rim(spin, WF);
        // a brake disc on the KZ (steers, doesn't spin); the spindle from the chassis's kingpin is placed every frame
        if (KZ || SC) { add(flip, cylX(0.075, 0.075, 0.005, 24), M.cast, -0.06, 0, 0); add(flip, rbox(0.03, 0.05, 0.06, 0.008), M.red, -0.06, 0.06, 0); }
      } else rim(spin, WR);
      wheels.push({ corner, flip, spin, left, front: frontW, side, stock, knob });
    }
    // the spindles: from each kingpin (on the chassis) into its wheel's hub, wherever the steering and the suspension put
    // the wheel (afterWheels)
    const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 8), rod = () => { const m = new THREE.Mesh(rodGeo, M.chrome); m.castShadow = true; rootG.add(m); return m; };
    // (and off each spindle its steering arm, back from the kingpin, and the tie rod from that in under the driver's heels to
    // the foot of the column, whose own arm swings it across)
    const spindles = [0, 1].map((i) => { return { m: rod(), arm: rod(), tie: rod(), w: wheels[i], kp: toRoot(V3(wheels[i].side * (trackF / 2 - 0.13), RF, zF)) }; });
    const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Vector3(), colFoot = toRoot(V3(0, 0.055, -0.75));
    const setRod = (m, a, b, r) => { const d = _c.subVectors(b, a), len = d.length(); m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(_up, d.multiplyScalar(1 / Math.max(len, 1e-6))); m.scale.set(r, len, r); };
    function afterWheels() {
      for (const s of spindles) {
        const c = s.w.corner; _b.set(-s.w.side * WF * 0.35, 0, 0).applyQuaternion(c.quaternion).add(c.position);
        _a.subVectors(_b, s.kp); const len = _a.length();
        s.m.position.addVectors(s.kp, _b).multiplyScalar(0.5); s.m.quaternion.setFromUnitVectors(_up, _a.multiplyScalar(1 / Math.max(len, 1e-6))); s.m.scale.set(0.012, len, 0.012);
        const st = c.rotation.y; _b.set(-s.w.side * 0.015, -0.02, 0.085).applyQuaternion(c.quaternion).add(s.kp); setRod(s.arm, s.kp, _b, 0.009);
        _a.copy(colFoot); _a.x += Math.sin(st) * 0.085; setRod(s.tie, _a, _b, 0.0065);
      }
    }
    afterWheels();

    // ---------------------------------------------------------------- lights (rental: a strip light; none on race karts)
    const headlights = [];
    if (RENT) { const tl = add(body, rbox(0.2, 0.05, 0.02, 0.01), M.tail, 0, 0.18, zTail + 0.197); tl.castShadow = false; }

    // ---------------------------------------------------------------- the data display on the wheel
    const cgx = clusterCanvas.getContext('2d', { willReadFrequently: true });
    function drawCluster(t) {
      const g = cgx, w = 512, h = 256;
      g.fillStyle = '#0a0c0e'; g.fillRect(0, 0, w, h);
      // shift lights across the top
      const r = clamp(t.rpm / (t.redline || 14000), 0, 1.1);
      for (let k = 0; k < 10; k++) { g.fillStyle = r > 0.6 + k * 0.04 ? (k < 5 ? '#29ff5a' : k < 8 ? '#ffd21a' : '#ff2a1a') : '#1b1f22'; g.fillRect(16 + k * 48, 12, 40, 22); }
      g.fillStyle = '#e8f0f4'; g.font = 'bold 110px "Courier New", monospace'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(String(Math.round(t.rpm)).padStart(5, ' '), 12, 120);
      g.font = 'bold 44px Arial'; g.fillStyle = '#8fb2c6'; g.fillText('RPM', 400, 96);
      g.fillStyle = '#ffffff'; g.font = 'bold 80px Arial'; g.textAlign = 'right'; g.fillText(t.gear.replace(/^[DM]/, '') || 'D', 500, 150);
      g.textAlign = 'left'; g.font = 'bold 50px Arial'; g.fillStyle = '#e8f0f4'; g.fillText(Math.round(t.speedMph) + ' MPH', 16, 212);
      g.fillStyle = '#8fb2c6'; g.font = '30px Arial'; g.fillText(SC ? Math.max(0, t.boost || 0).toFixed(0) + ' PSI' : Math.round(t.water) + '°F', 320, 212);
      clusterTex.needsUpdate = true;
    }
    function drawScreen() {}
    function setPaint(name) { const c = PAINTS[name]; if (c === undefined) return; M.paint.color.setHex(c); }
    function setLights(o) { M.tail.emissiveIntensity = o.brake ? 4 : (o.night ? 1 : 0.3); }
    function setInteriorVisible(v, cockpit) { driver.visible = !cockpit; }
    function setTransmission() {}
    function setTires(front, rear) {
      for (const w of wheels) {
        const kn = /^kartKnob/.test(w.front ? front : rear);
        w.stock.visible = !kn; for (const m of w.knob) m.visible = kn;
      }
    }
    function setChute() {}

    rootG.traverse((o) => { if (o.isMesh && o.material && o.material.transparent) o.castShadow = false; });
    return {
      root: rootG, model, exterior: model, interior: model, wheels, steerWheel, eye: toRoot(eye),
      exhaustTips: tips, materials: M, headlights, tailLens: [], mirrors: [],
      setPaint, setLights, setTires, setInteriorVisible, setTransmission, drawCluster, drawScreen, setChute, afterWheels, variant: 'kart', cls: CLS,
    };
  }

  root.HCKart = { build };
})(typeof self !== 'undefined' ? self : this);
