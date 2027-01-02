/* Hellcat Drive - two V-twins, by their pictures (no badges on either, nobody aboard).
   nitrobike: a drag-strip V-twin - 2.2 m between the wheels, a bullet of a fairing over the bars, the big twin out in the open under
     two frame rails arching over it, its pipes curling round on the right, a belly pan, one long hump of a fender and seat over a fat
     slick, and out behind it the wheelie bars with their little wheels and the parachute's pack.
   fatbike: a muscle cruiser in matte black - a long low tank running down into a scooped seat, a liquid-cooled V-twin behind its
     radiator's shroud, drag bars on fat forks, twin shocks, a belt and its big pulley, a back tyre 420 mm wide and no fender on it.
   The front end turns about the raked steering head with the front wheel; the physics runs two wheels side by side at each axle, one
   tyre is drawn at each. Model space as bike.js. Returns the same as HCCarModel.build, plus afterWheels() and setRider(). */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  function build(THREE, opts) {
    opts = opts || {};
    const DRAG = opts.car === 'nitrobike', VER = opts.engine || (DRAG ? 'gas' : 'stock'), NITRO = DRAG && VER === 'nitro', TURBO = !DRAG && VER === 'turbo';
    const cgH = opts.cgHeight || 0.5, zOff = opts.zOff || 0, L = (opts.cgToFront || 0.85) + (opts.cgToRear || 0.85), zF = -L / 2, zR = L / 2;
    const RF = opts.wheelRadiusF || (DRAG ? 0.3 : 0.32), RR = opts.wheelRadiusR || (DRAG ? 0.365 : 0.345), WF = DRAG ? 0.12 : 0.15, WR = DRAG ? 0.34 : 0.42;
    const PAINTS = (root.HCCarModel && root.HCCarModel.PAINTS) || {}, K = root.HCBike.kit(THREE);
    const { V3, add, rbox, cylX, tubeAB, put, rodG, wire, bx, mergeG, onLoft, loft } = K;
    const rootG = new THREE.Group(); rootG.name = opts.car || 'fatbike';
    const model = new THREE.Group(); model.position.set(0, -cgH, zOff); rootG.add(model);
    const body = new THREE.Group(); model.add(body);
    const toRoot = (v) => v.clone().add(V3(0, -cgH, zOff));

    // ---------------------------------------------------------------- materials
    const hex = PAINTS[opts.paint] !== undefined ? PAINTS[opts.paint] : 0x17181a, M = {}, std = (o) => new THREE.MeshStandardMaterial(o);
    // (matte, both of them, as they are in the pictures: a satin coat, not a mirror)
    M.paint = new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.35, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.4, side: THREE.DoubleSide });
    M.black = std({ color: 0x131315, roughness: 0.48, metalness: 0.45 }); M.blackD = std({ color: 0x0f0f11, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide });
    M.gloss = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, roughness: 0.15, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 });
    M.alu = std({ color: 0xb2b6bb, roughness: 0.28, metalness: 0.92 }); M.steel = std({ color: 0x5f6368, roughness: 0.4, metalness: 0.85 }); M.chrome = std({ color: 0xdadde0, roughness: 0.1, metalness: 1 });
    M.gold = std({ color: 0xc8a25a, roughness: 0.28, metalness: 0.95 }); M.rubber = std({ color: 0x151515, roughness: 0.92 }); M.seat = std({ color: 0x161617, roughness: 0.85 });
    M.disc = std({ color: 0x9a9da2, roughness: 0.35, metalness: 0.85 }); M.pipe = std({ color: DRAG ? 0x9c8068 : 0x1b1b1e, roughness: DRAG ? 0.3 : 0.45, metalness: DRAG ? 0.95 : 0.6, side: THREE.DoubleSide });
    M.red = std({ color: 0xa81410, roughness: 0.4, metalness: 0.3 }); M.cloth = std({ color: 0x0d0d0f, roughness: 0.95 }); M.jug = std({ color: 0xd9cfae, roughness: 0.5 });
    M.head = std({ color: 0xf2f4f8, emissive: 0xeef4ff, emissiveIntensity: 1.2, roughness: 0.2 }); M.tail = std({ color: 0x5a0808, emissive: 0xff1a10, emissiveIntensity: 0.4, roughness: 0.3 });
    M.grid = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#34383c'; for (let y = 0; y < 64; y += 8) g.fillRect(0, y, 64, 3);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 6); return std({ map: t, roughness: 0.6, metalness: 0.4 }); })();
    M.engine = std({ color: DRAG ? 0x6a6e73 : 0x2b2d30, roughness: 0.42, metalness: 0.75 }); M.fins = std({ color: DRAG ? 0x1a1b1d : 0x4a4d51, roughness: 0.4, metalness: 0.8 });
    const tips = [], spots = [], fins = [];
    // (a few sections made into many, along a smooth curve through them: rows of numbers, the first where it is)
    const fine = (S, k) => { const out = []; for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < k; j++) { const t = j / k, A = S[Math.max(0, i - 1)], B = S[i], C = S[i + 1], D = S[Math.min(S.length - 1, i + 2)]; out.push(B.map((b, q) => 0.5 * (2 * b + (C[q] - A[q]) * t + (2 * A[q] - 5 * b + 4 * C[q] - D[q]) * t * t + (3 * b - A[q] - 3 * C[q] + D[q]) * t * t * t))); } out.push(S[S.length - 1]); return out; };
    const smooth = (S, k, n) => fine(S.map((q) => [q.z, q.w, q.yb, q.yt]), k).map(([z, w, yb, yt]) => ({ z, w, yb, yt, n }));

    // ---------------------------------------------------------------- the front end: turns about the steering head
    const RAKE = (DRAG ? 31 : 34) * Math.PI / 180, yH = DRAG ? 0.76 : 0.83, head = V3(0, yH, zF + (yH - RF) * Math.tan(RAKE) + 0.02), axis = V3(0, Math.cos(RAKE), Math.sin(RAKE));
    const front = new THREE.Group(); front.position.copy(head); body.add(front); const slide = new THREE.Group(); front.add(slide);
    const at = (x, y, z) => V3(x - head.x, y - head.y, z - head.z), up = (y) => zF + (y - RF) * Math.tan(RAKE), fx = DRAG ? 0.098 : 0.125, FR = DRAG ? 0.024 : 0.031;
    { const s = [], h = [], k = [], a = [];
      for (const sx of [-1, 1]) {
        // (the drag bike's: bright tubes, slim; the cruiser's: upside down, black and as thick as a wrist)
        tubeAB(front, at(sx * fx, RF + (DRAG ? 0.26 : 0.2), up(RF + (DRAG ? 0.26 : 0.2))), at(sx * fx, yH + 0.06, up(yH + 0.06)), FR, DRAG ? M.gold : M.black, 20);
        s.push(rodG(at(sx * fx, RF, up(RF)), at(sx * fx, RF + 0.3, up(RF + 0.3)), FR - 0.006, 16));
        h.push(rodG(at(sx * fx, RF + 0.2, up(RF + 0.2)), at(sx * fx, RF + 0.225, up(RF + 0.225)), FR + 0.005, 20), put(new THREE.CylinderGeometry(FR * 0.75, FR * 0.75, 0.012, 8), ...at(sx * fx, yH + 0.07, up(yH + 0.07)).toArray(), RAKE));
        k.push(put(bx(0.05, 0.11, 0.075, 0.014), ...at(sx * fx, RF + 0.01, zF + 0.005).toArray()), put(bx(0.05, 0.12, 0.065, 0.013), ...at(sx * (fx - 0.02), RF + 0.1, zF + 0.13).toArray(), -0.55));
        a.push(put(cylX(0.021, 0.021, 0.03, 6), ...at(sx * (fx + 0.032), RF, zF).toArray()));
        add(front, wire([at(sx * (fx - 0.025), RF + 0.15, zF + 0.135), at(sx * (fx - 0.01), RF + 0.3, up(RF + 0.3) + 0.05), at(sx * 0.05, yH, up(yH) + 0.045)], 0.004, 6, 20), M.rubber, 0, 0, 0);
      }
      add(slide, mergeG(s), DRAG ? M.alu : M.steel, 0, 0, 0); add(slide, mergeG(k), M.black, 0, 0, 0); add(slide, mergeG(a), M.alu, 0, 0, 0); add(front, mergeG(h), DRAG ? M.alu : M.black, 0, 0, 0);
      add(slide, put(cylX(0.012, 0.012, 2 * fx + 0.05, 12), ...at(0, RF, zF).toArray()), M.steel, 0, 0, 0);
      add(front, mergeG([yH + 0.035, yH - 0.13].map((y) => put(bx(2 * fx + 0.075, 0.034, 0.085, 0.014), ...at(0, y, up(y) + 0.012).toArray(), RAKE))), M.black, 0, 0, 0); }
    // (the cruiser's front fender: a short blade close over the tyre. The drag bike hasn't one)
    const arch = (R, W, a0, a1, edge, N) => { const J = 10, pos = [], idx = []; N = N || 26;
      for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N, w = edge(i / N) * W / 2; for (let j = 0; j <= J; j++) { const q = j / J * 2 - 1, r = R - 0.09 * W / 0.2 * edge(i / N) ** 2 * Math.pow(Math.abs(q), 2.6); pos.push(q * w, Math.sin(a) * r, -Math.cos(a) * r); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < J; j++) { const a = i * (J + 1) + j, b = a + 1, c = a + J + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    if (!DRAG) { add(slide, arch(RF + 0.022, 0.185, 0.95, 2.75, (t) => 0.8 + 0.2 * Math.sin(Math.PI * t)), M.paint, ...at(0, RF, zF).toArray());
      add(slide, mergeG([-1, 1].map((sx) => rodG(at(sx * fx, RF + 0.12, up(RF + 0.12)), at(sx * 0.085, RF + 0.27, zF + 0.14), 0.008, 6))), M.black, 0, 0, 0); }
    // the bars: the cruiser's straight and wide on two risers; the drag bike's short ones down either side of the forks
    const gy = DRAG ? 0.86 : 0.985, gz = DRAG ? 0.34 : 0.2, gx = DRAG ? 0.25 : 0.36, grip = (sx) => at(sx * gx, gy, up(yH) + gz);
    { const b = [], k = [], r = [];
      for (const sx of [-1, 1]) { const g = grip(sx), f = DRAG ? at(sx * fx, gy + 0.01, up(gy)) : at(sx * 0.06, gy + 0.012, up(yH) + gz - 0.07), out = V3(sx * 0.07, -0.005, 0.02);
        if (!DRAG) k.push(rodG(at(sx * 0.055, yH + 0.05, up(yH) + 0.03), f, 0.018, 12), put(bx(0.045, 0.04, 0.045, 0.01), ...f.toArray()));
        if (DRAG) k.push(rodG(at(sx * fx, yH + 0.04, up(yH + 0.04)), f.clone().add(V3(0, 0.012, 0)), 0.017, 14));          // (its clip-on's post, up off the fork's top)
        b.push(rodG(f, g.clone().add(out), 0.0125, 12)); r.push(rodG(g.clone().addScaledVector(out, -0.75), g.clone().add(out), 0.0185, 14));
        k.push(rodG(g.clone().add(V3(-sx * 0.05, 0.004, -0.045)), g.clone().add(V3(sx * 0.06, -0.012, -0.055)), 0.006, 8), put(bx(0.045, 0.035, 0.045, 0.008), ...g.clone().add(V3(-sx * 0.075, 0.002, -0.012)).toArray()), put(new THREE.CylinderGeometry(0.018, 0.016, 0.04, 14), ...g.clone().add(V3(-sx * 0.09, 0.045, -0.02)).toArray()));
        // (a mirror on a stalk, up off each end)
        if (!DRAG) { const m = g.clone().add(V3(sx * 0.005, 0.125, -0.02)); k.push(rodG(g.clone().add(V3(-sx * 0.05, 0.02, -0.01)), m, 0.006, 8)); const o = new THREE.SphereGeometry(1, 18, 10); o.scale(0.062, 0.034, 0.012); add(front, o, M.black, m.x, m.y, m.z, 0.1, sx * 0.25, -sx * 0.15); const c = new THREE.CircleGeometry(1, 22); c.scale(0.053, 0.028, 1); add(front, c, M.chrome, m.x, m.y, m.z + 0.0125, 0.1, sx * 0.25, -sx * 0.15, false); }
      }
      if (!DRAG) b.push(rodG(at(-0.06, gy + 0.012, up(yH) + gz - 0.07), at(0.06, gy + 0.012, up(yH) + gz - 0.07), 0.0125, 12));
      add(front, mergeG(b), M.black, 0, 0, 0); add(front, mergeG(k), M.black, 0, 0, 0); add(front, mergeG(r), M.rubber, 0, 0, 0); }
    const SW = new THREE.Group(); front.add(SW); let dash;
    if (!DRAG) {
      // (the headlamp: an oval in a small pointed cowl, down between the forks)
      const z = up(yH - 0.05) - 0.09, S = [{ z: -0.075, w: 0.062, yb: -0.05, yt: 0.05 }, { z: -0.055, w: 0.088, yb: -0.075, yt: 0.072 }, { z: 0.02, w: 0.092, yb: -0.075, yt: 0.09 }, { z: 0.09, w: 0.06, yb: -0.045, yt: 0.085 }].map((q) => Object.assign(q, { n: 2.4 }));
      const c = new THREE.Group(); c.position.copy(at(0, yH - 0.035, z)); front.add(c); add(c, loft(S, 26), M.paint, 0, 0, 0); const o = new THREE.SphereGeometry(1, 24, 14); o.scale(0.056, 0.044, 0.018); add(c, o, M.head, 0, 0, -0.074); add(c, new THREE.TorusGeometry(1, 0.09, 8, 30).scale(0.06, 0.048, 0.05), M.black, 0, 0, -0.074);
      // (the clock on top of the bar, tipped up at the rider: down in front of it, the bar hid the speed)
      { const y = gy + 0.082, z = up(yH) + gz - 0.078; dash = { parent: front, pos: at(0, y, z), rx: -0.5, w: 0.085, h: 0.085 };
        add(front, mergeG([-1, 1].map((sx) => rodG(at(sx * 0.026, gy + 0.012, up(yH) + gz - 0.07), at(sx * 0.026, y - 0.015, z - 0.03), 0.006, 8))), M.black, 0, 0, 0); }
    }

    // ---------------------------------------------------------------- the V-twin
    const eng = [], alu = [], blk = [], stl = [], ex = [];
    const EY = DRAG ? 0.3 : 0.33, EZ = DRAG ? -0.12 : -0.13, VEE = (DRAG ? 22.5 : 30) * Math.PI / 180, BR = DRAG ? 0.092 : 0.082;
    // (the crankcase, the gearbox behind it, the sump)
    eng.push(put(bx(0.25, 0.26, 0.3, 0.05), 0, EY, EZ), put(bx(0.24, 0.21, 0.26, 0.04), 0, EY + 0.0, EZ + 0.27), put(bx(0.2, 0.08, 0.42, 0.03), 0, EY - 0.15, EZ + 0.1));
    const port = [];
    for (const [k, a] of [[-1, -VEE], [1, VEE]]) {
      // (one cylinder, leaned a out of the upright about the crank: up it is e, along it (0, c, s))
      const c = Math.cos(a), s = Math.sin(a), P = (h, f, x) => V3(x || 0, EY + h * c - f * s, EZ + h * s + f * c), G = (g, h, f, x) => put(g, ...P(h, f || 0, x || 0).toArray(), a);
      eng.push(G(new THREE.CylinderGeometry(BR * 0.92, BR, 0.2, 28), 0.2));
      if (DRAG) for (let i = 0; i < 8; i++) fins.push(G(bx(BR * 2.35, 0.006, BR * 2.3, 0.0025), 0.14 + i * 0.0165));
      else for (let i = 0; i < 6; i++) fins.push(G(bx(BR * 2.15, 0.005, BR * 2.1, 0.002), 0.15 + i * 0.02));
      // (the heads: the drag bike's billet and bright, the cruiser's black with four bolts round a cover)
      (DRAG ? alu : eng).push(G(bx(BR * 2.4, 0.075, BR * 2.35, 0.012), 0.315), G(bx(BR * 1.9, 0.05, BR * 1.75, 0.018), 0.375)); alu.push(...[-1, 1].flatMap((i) => [-1, 1].map((j) => G(new THREE.CylinderGeometry(0.0085, 0.0085, 0.012, 6), DRAG ? 0.357 : 0.403, j * 0.055, i * 0.06))));
      for (const i of [0, 1]) stl.push(rodG(P(0.05, -k * 0.03 + i * 0.026, 0.116), P(0.3, -k * 0.02 + i * 0.03, 0.1), 0.0085, 10));      // (its pushrods, in their tubes)
      stl.push(rodG(P(0.36, 0.02, -0.03), P(0.44, 0.03, -0.08), 0.007, 8)); port.push(P(0.315, k * BR * 1.15));
      add(body, wire([P(0.41, 0.02, -0.09), P(0.43, 0.0, -0.14), V3(-0.12, EY + 0.22, EZ + 0.05)], 0.0055, 6, 16), DRAG ? M.red : M.rubber, 0, 0, 0);
    }
    // (between them: the injector's throat out to the right, its filter or its scoop)
    { const y = EY + 0.29, z = EZ; eng.push(put(bx(0.1, 0.07, 0.07, 0.015), 0.06, y, z)); alu.push(put(cylX(0.032, 0.036, 0.09, 20), 0.14, y, z));
      if (DRAG) { const S = [{ z: -0.15, w: 0.052, yb: -0.055, yt: 0.055 }, { z: -0.06, w: 0.06, yb: -0.06, yt: 0.062 }, { z: 0.06, w: 0.05, yb: -0.05, yt: 0.05 }, { z: 0.12, w: 0.02, yb: -0.02, yt: 0.02 }].map((q) => Object.assign(q, { n: 2.6 })); add(body, loft(S, 24), M.gloss, 0.215, y, z); add(body, put(new THREE.CircleGeometry(1, 24).scale(0.043, 0.046, 1), 0, 0, 0, 0, Math.PI, 0), M.cloth, 0.215, y, z - 0.1515); }
      else { blk.push(put(cylX(0.085, 0.085, 0.05, 32), 0.175, y, z)); alu.push(put(new THREE.TorusGeometry(0.07, 0.004, 6, 36).rotateY(Math.PI / 2), 0.2, y, z)); for (let k = 0; k < 6; k++) alu.push(put(cylX(0.005, 0.005, 0.006, 6), 0.201, y + 0.045 * Math.cos(k * Math.PI / 3), z + 0.045 * Math.sin(k * Math.PI / 3))); } }
    // (left: the primary - the engine's sprocket, the belt or the case, the clutch; right: the cam cover)
    const ring = (sx, x, y, z, R, d, mat, n) => { mat.push(put(cylX(R, R * 0.95, d, 36), sx * x, y, z)); alu.push(put(new THREE.TorusGeometry(R * 0.84, 0.0035, 6, 36).rotateY(Math.PI / 2), sx * (x + d / 2), y, z)); for (let k = 0; k < (n || 8); k++) { const a = k * 2 * Math.PI / (n || 8); stl.push(put(cylX(0.0055, 0.0055, 0.006, 6), sx * (x + d / 2 + 0.002), y + Math.cos(a) * R * 0.92, z + Math.sin(a) * R * 0.92)); } };
    ring(1, 0.135, EY + 0.01, EZ + 0.01, 0.1, 0.035, DRAG ? alu : blk, 10); ring(-1, 0.16, EY - 0.01, EZ + 0.31, DRAG ? 0.118 : 0.112, 0.05, DRAG ? alu : blk, 10); ring(-1, 0.155, EY - 0.01, EZ - 0.005, 0.085, 0.04, blk, 8);
    blk.push(put(bx(0.035, 0.15, 0.3, 0.015), -0.15, EY - 0.01, EZ + 0.15));
    if (DRAG) { for (let k = 0; k < 5; k++) { const a = k * 2 * Math.PI / 5; blk.push(put(cylX(0.02, 0.02, 0.006, 14), -0.187, EY - 0.01 + Math.cos(a) * 0.062, EZ + 0.31 + Math.sin(a) * 0.062)); } stl.push(put(cylX(0.026, 0.026, 0.02, 18), -0.19, EY - 0.01, EZ + 0.31)); }

    // ---------------------------------------------------------------- the pipes, both on the right
    const TR = DRAG ? 0.034 : 0.036, tubeG = (pts, r, n) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n || 60, r, 16, false);
    const boreMatT = new THREE.MeshBasicMaterial({ color: 0x050507, side: THREE.BackSide }), throatMatT = new THREE.MeshBasicMaterial({ color: 0x010102 });
    const mouth = (p, d, rOut, rIn, len, tipMat) => {
      const dir = d.clone().normalize(), L = len || 0.065, wall = Math.max(0.004, rOut - (rIn || rOut * 0.82)), ri = rOut - wall;
      const grp = new THREE.Group(); grp.position.copy(p); grp.quaternion.setFromUnitVectors(V3(0, 1, 0), dir);
      const prof = [new THREE.Vector2(rOut * 0.98, -L), new THREE.Vector2(rOut, -0.005), new THREE.Vector2(rOut - wall * 0.3, 0), new THREE.Vector2(ri, -0.002)];
      const outM = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), tipMat || M.alu); outM.castShadow = true; outM.receiveShadow = true; grp.add(outM);
      const lipG = new THREE.TorusGeometry((rOut + ri) * 0.5, wall * 0.45, 8, 24); lipG.rotateX(Math.PI / 2); lipG.translate(0, -0.002, 0); grp.add(new THREE.Mesh(lipG, tipMat || M.alu));
      const bLen = L * 0.92, boreG = new THREE.CylinderGeometry(ri, ri * 0.94, bLen, 22, 1, true); boreG.translate(0, -bLen * 0.5 - 0.002, 0); grp.add(new THREE.Mesh(boreG, boreMatT));
      const thrG = new THREE.CircleGeometry(ri * 0.95, 20); thrG.rotateX(-Math.PI / 2); thrG.translate(0, -bLen - 0.002, 0); grp.add(new THREE.Mesh(thrG, throatMatT));
      body.add(grp);
      tips.push(Object.assign(toRoot(p.clone().addScaledVector(dir, 0.008)), { dir }));
    };
    if (DRAG) {
      // (each a yard of pipe: down off its head, round in a curl and out behind at the height of the axle)
      const [f, r] = port, a = [f, V3(0.12, f.y - 0.01, f.z - 0.06), V3(0.2, f.y - 0.13, f.z - 0.05), V3(0.235, 0.3, EZ - 0.12), V3(0.245, 0.17, EZ + 0.02), V3(0.25, 0.15, EZ + 0.22), V3(0.262, 0.165, EZ + 0.44)], b = [r, V3(0.13, r.y + 0.005, r.z + 0.05), V3(0.205, r.y - 0.09, r.z + 0.075), V3(0.235, 0.37, EZ + 0.22), V3(0.25, 0.27, EZ + 0.3), V3(0.262, 0.245, EZ + 0.48)];
      for (const q of [a, b]) { ex.push(tubeG(q, TR, 80)); const e = q[q.length - 1], d = e.clone().sub(q[q.length - 2]).normalize(); mouth(e.clone().addScaledVector(d, 0.015), d, TR * 1.05, TR * 0.86, 0.07, M.pipe); }
    } else {
      const [f, r] = port, a = [f, V3(0.12, f.y - 0.02, f.z - 0.05), V3(0.19, f.y - 0.17, f.z - 0.02), V3(0.205, 0.21, EZ - 0.02), V3(0.213, 0.168, EZ + 0.1), V3(0.22, 0.162, EZ + 0.22)], b = [r, V3(0.12, r.y - 0.01, r.z + 0.05), V3(0.185, r.y - 0.12, r.z + 0.07), V3(0.202, 0.33, EZ + 0.2), V3(0.22, 0.262, EZ + 0.3)];
      // (short, one over the other, low down and done with before the wheel; 3D hollow billet end-caps with zero z-fighting)
      for (const q of [a, b]) { ex.push(tubeG(q, TR * 0.78, 70)); const e = q[q.length - 1], n = V3(0.246, e.y + 0.008, q === a ? 0.47 : 0.435), d = n.clone().sub(e).normalize(); ex.push(rodG(e.clone().addScaledVector(d, -0.03), n.clone().addScaledVector(d, -0.045), 0.044, 24)); mouth(n.clone(), d, 0.0455, 0.034, 0.052, M.alu); }
    }

    // ---------------------------------------------------------------- frame, tank, seat, tail
    let pivot; const seatM = [];
    const tube = (sx, pts, r) => blk.push(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V3(sx * x, y, z))), pts.length * 8, r, 10, false)));
    if (DRAG) {
      pivot = V3(0, 0.33, 0.42);
      // (two rails from the steering head, arching over the engine and down behind it; two more under it; the struts)
      for (const sx of [-1, 1]) { tube(sx, [[0.045, 0.75, head.z + 0.02], [0.1, 0.84, head.z + 0.28], [0.135, 0.81, EZ + 0.16], [0.145, 0.62, EZ + 0.33], [0.15, 0.36, EZ + 0.42], [0.15, 0.17, EZ + 0.44]], 0.02); tube(sx, [[0.04, 0.66, head.z + 0.03], [0.11, 0.42, EZ - 0.3], [0.13, 0.15, EZ - 0.2], [0.15, 0.13, EZ + 0.1], [0.15, 0.17, EZ + 0.44]], 0.017); tube(sx, [[0.145, 0.62, EZ + 0.33], [0.15, 0.6, 0.6], [0.17, 0.55, zR - 0.12]], 0.013);
        // (the footboards, a bright plate down each side; the pegs right at the back)
        alu.push(put(bx(0.008, 0.105, 0.56, 0.003), sx * 0.2, 0.17, EZ + 0.66, 0.03)); stl.push(put(cylX(0.013, 0.013, 0.1, 12), sx * 0.27, 0.27, zR - 0.18)); }
      blk.push(put(cylX(0.016, 0.016, 0.3, 12), 0, 0.17, EZ + 0.44), put(cylX(0.014, 0.014, 0.27, 12), 0, 0.81, EZ + 0.16), rodG(V3(0, 0.62, head.z + 0.03), V3(0, 0.79, head.z + 0.02), 0.034, 16));
      // (the belly pan: a tray with a pointed nose, open on top; the catch bottle in front of the engine)
      add(body, loft(smooth([{ z: EZ - 0.52, w: 0.03, yb: 0.1, yt: 0.13 }, { z: EZ - 0.42, w: 0.13, yb: 0.075, yt: 0.18 }, { z: EZ - 0.25, w: 0.19, yb: 0.06, yt: 0.24 }, { z: EZ - 0.05, w: 0.205, yb: 0.06, yt: 0.23 }, { z: EZ + 0.15, w: 0.2, yb: 0.065, yt: 0.16 }], 4, 4), 30), M.paint, 0, 0, 0);
      add(body, put(bx(0.13, 0.15, 0.09, 0.02), 0, 0.31, EZ - 0.3), M.jug, 0, 0, 0); stl.push(put(new THREE.CylinderGeometry(0.02, 0.02, 0.025, 14), 0, 0.4, EZ - 0.3));
      // (the long hump: up from a point behind the rails, over the tyre, and out to a tail; hollow over the wheel)
      const S = [[EZ + 0.33, 0.085, 0.53, 0.6], [EZ + 0.42, 0.125, 0.5, 0.61], [0.45, 0.15, 0.47, 0.6], [0.6, 0.165, 0.47, 0.62], [0.74, 0.19, 0.5, 0.74], [zR - 0.2, 0.2, 0.56, 0.84], [zR - 0.02, 0.202, 0.62, 0.88], [zR + 0.16, 0.196, 0.64, 0.86], [zR + 0.32, 0.172, 0.61, 0.775], [zR + 0.42, 0.13, 0.585, 0.67], [zR + 0.455, 0.09, 0.59, 0.635]];
      { const N = 28, pos = [], idx = [], Q = fine(S, 5); for (const [z, w, yb, yt] of Q) for (let k = 0; k <= N; k++) { const a = Math.PI * k / N, c = Math.cos(a), s = Math.sin(a); pos.push(w * Math.sign(c) * Math.pow(Math.abs(c), 0.72), yb + (yt - yb) * Math.pow(s, 0.62), z); } for (let i = 0; i < Q.length - 1; i++) for (let k = 0; k < N; k++) { const a = i * (N + 1) + k, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(body, g, M.paint, 0, 0, 0); }
      seatM.push(put(bx(0.22, 0.03, 0.24, 0.012), 0, 0.625, 0.5, -0.02)); add(body, put(bx(0.09, 0.025, 0.012, 0.005), 0, 0.645, zR + 0.452), M.tail, 0, 0, 0);
      // (the fairing: a bullet with its back end open, on the frame: it doesn't turn)
      const F = fine([[zF + 0.0, 0.012, 0.7, 0.72], [zF + 0.03, 0.055, 0.672, 0.775], [zF + 0.1, 0.105, 0.66, 0.85], [zF + 0.2, 0.15, 0.665, 0.925], [zF + 0.32, 0.182, 0.69, 0.98], [zF + 0.43, 0.198, 0.735, 1.0], [zF + 0.52, 0.2, 0.795, 0.995]], 4);
      { const N = 30, pos = [], idx = []; for (const [z, w, yb, yt] of F) for (let k = 0; k <= N; k++) { const a = -0.55 + (Math.PI + 1.1) * k / N, c = Math.cos(a), s = Math.sin(a), ym = yb + (yt - yb) * 0.4; pos.push(w * Math.sign(c) * Math.pow(Math.abs(c), 0.85), s >= 0 ? ym + (yt - ym) * Math.pow(s, 0.85) : ym + (ym - yb) * s / 0.5227, z); } for (let i = 0; i < F.length - 1; i++) for (let k = 0; k < N; k++) { const a = i * (N + 1) + k, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(body, g, M.paint, 0, 0, 0);
        const e = []; for (let k = 0; k <= N; k++) e.push(V3(pos[((F.length - 1) * (N + 1) + k) * 3], pos[((F.length - 1) * (N + 1) + k) * 3 + 1], pos[((F.length - 1) * (N + 1) + k) * 3 + 2])); add(body, wire(e, 0.005, 6, 60), M.black, 0, 0, 0); for (const sx of [-1, 1]) blk.push(rodG(V3(sx * 0.19, 0.84, zF + 0.47), V3(sx * 0.06, 0.8, head.z + 0.12), 0.007, 8)); }
      dash = { parent: body, pos: V3(0, 0.905, zF + 0.47), rx: -0.45, w: 0.12, h: 0.075 };
    } else {
      pivot = V3(0, 0.36, 0.24);
      for (const sx of [-1, 1]) { tube(sx, [[0.04, 0.86, head.z + 0.03], [0.12, 0.84, head.z + 0.22], [0.15, 0.72, EZ + 0.22], [0.15, 0.62, 0.34], [0.14, 0.655, 0.51]], 0.021); tube(sx, [[0.04, 0.74, head.z + 0.05], [0.1, 0.5, EZ - 0.27], [0.12, 0.18, EZ - 0.2], [0.13, 0.15, EZ + 0.1], [0.14, 0.26, 0.26], [0.15, 0.62, 0.34]], 0.018); }
      blk.push(rodG(V3(0, 0.72, head.z + 0.035), V3(0, 0.87, head.z + 0.03 - 0.02), 0.038, 18));
      // (the radiator and its shroud, tall and narrow between the front tubes)
      add(body, bx(0.2, 0.4, 0.035, 0.008), M.grid, 0, 0.45, EZ - 0.3, -0.16, 0, 0); for (const sx of [-1, 1]) add(body, loft([{ z: EZ - 0.36, w: 0.012, yb: 0.32, yt: 0.62 }, { z: EZ - 0.31, w: 0.024, yb: 0.25, yt: 0.68 }, { z: EZ - 0.22, w: 0.018, yb: 0.29, yt: 0.66 }, { z: EZ - 0.17, w: 0.006, yb: 0.36, yt: 0.6 }].map((q) => Object.assign(q, { n: 3 })), 20), M.paint, sx * 0.118, 0, 0);
      add(body, bx(0.24, 0.05, 0.08, 0.02), M.paint, 0, 0.67, EZ - 0.33, -0.2, 0, 0); add(body, bx(0.24, 0.06, 0.08, 0.02), M.paint, 0, 0.225, EZ - 0.28, -0.1, 0, 0);
      // (the tank: high and round at the front, running down and in to the seat)
      const T = [{ z: head.z + 0.07, w: 0.08, yb: 0.83, yt: 0.93 }, { z: head.z + 0.11, w: 0.135, yb: 0.78, yt: 0.985 }, { z: head.z + 0.22, w: 0.172, yb: 0.735, yt: 1.02 }, { z: head.z + 0.38, w: 0.168, yb: 0.7, yt: 0.985 }, { z: head.z + 0.52, w: 0.14, yb: 0.68, yt: 0.89 }, { z: head.z + 0.63, w: 0.105, yb: 0.665, yt: 0.79 }, { z: head.z + 0.7, w: 0.085, yb: 0.66, yt: 0.745 }].map((q) => Object.assign(q, { n: 2.5 }));
      T.splice(0, T.length, ...smooth(T, 5, 2.5)); add(body, loft(T, 40), M.paint, 0, 0, 0); { const z = head.z + 0.24, y = 1.021, g = [put(new THREE.CylinderGeometry(0.034, 0.036, 0.008, 26), 0, y, z), put(bx(0.018, 0.008, 0.012, 0.002), 0, y + 0.002, z + 0.04)]; add(body, mergeG(g), M.black, 0, 0, 0); for (let k = 0; k < 6; k++) alu.push(put(new THREE.CylinderGeometry(0.0035, 0.0035, 0.003, 6), 0.027 * Math.cos(k * Math.PI / 3), y + 0.0045, z + 0.027 * Math.sin(k * Math.PI / 3)));
        const q = []; for (let k = 0; k <= 22; k++) q.push(onLoft(T, head.z + 0.1 + 0.58 * k / 22, Math.PI / 2, 0.0006)); add(body, wire(q, 0.003, 4, 40), M.black, 0, 0, 0, 0, 0, 0, false); }
      // (the airbox's cover between the tank and the engine, the covers under the seat)
      for (const sx of [-1, 1]) add(body, loft([{ z: EZ + 0.18, w: 0.012, yb: 0.55, yt: 0.66 }, { z: EZ + 0.28, w: 0.024, yb: 0.46, yt: 0.66 }, { z: EZ + 0.42, w: 0.024, yb: 0.45, yt: 0.64 }, { z: EZ + 0.52, w: 0.01, yb: 0.52, yt: 0.63 }].map((q) => Object.assign(q, { n: 3 })), 20), M.paint, sx * 0.135, 0, 0);
      // (the scooped seat, a stop at its back)
      const Z = head.z + 0.62, Q = [{ z: Z, w: 0.075, yb: 0.665, yt: 0.755 }, { z: Z + 0.07, w: 0.12, yb: 0.655, yt: 0.715 }, { z: Z + 0.17, w: 0.158, yb: 0.65, yt: 0.7 }, { z: Z + 0.28, w: 0.17, yb: 0.655, yt: 0.715 }, { z: Z + 0.36, w: 0.158, yb: 0.68, yt: 0.77 }, { z: Z + 0.41, w: 0.12, yb: 0.71, yt: 0.785 }].map((q) => Object.assign(q, { n: 3 })); Q.splice(0, Q.length, ...smooth(Q, 4, 3));
      add(body, loft(Q, 32), M.seat, 0, 0, 0); { const g = []; for (const s of [0, 1]) { const q = []; for (let k = 0; k <= 18; k++) q.push(onLoft(Q, Z + 0.02 + 0.37 * k / 18, s ? Math.PI - 0.35 : 0.35, 0.0004)); g.push(wire(q, 0.003, 4, 24)); } add(body, mergeG(g), M.black, 0, 0, 0, 0, 0, 0, false); }
      // (no back fender: the tyre's out in the open, with room to come up. The tail light's in the back of the seat; a bar across under it
      // carries the tops of the shocks, stayed to the frame)
      add(body, bx(0.15, 0.022, 0.016, 0.006), M.tail, 0, 0.75, Z + 0.413, -0.1, 0, 0);
      blk.push(rodG(V3(-WR / 2 - 0.082, 0.665, 0.43), V3(WR / 2 + 0.082, 0.665, 0.43), 0.016, 16)); for (const sx of [-1, 1]) { const top = V3(sx * (WR / 2 + 0.063), 0.665, 0.43); blk.push(rodG(V3(sx * 0.15, 0.6, 0.345), top, 0.012, 10), rodG(V3(sx * 0.143, 0.65, 0.5), top, 0.012, 10)); stl.push(put(cylX(0.02, 0.02, 0.012, 6), sx * (WR / 2 + 0.084), 0.665, 0.43)); }
      for (const sx of [-1, 1]) { stl.push(put(cylX(0.014, 0.014, 0.1, 12), sx * 0.25, 0.31, EZ - 0.2)); blk.push(rodG(V3(sx * 0.12, 0.28, EZ - 0.18), V3(sx * 0.22, 0.31, EZ - 0.2), 0.01, 8)); }
      // (the stand, folded up along the left)
      stl.push(rodG(V3(-0.17, 0.16, EZ + 0.02), V3(-0.2, 0.15, EZ + 0.28), 0.011, 10));
      if (TURBO) { const c = V3(0.16, 0.6, EZ - 0.2), g = new THREE.TorusGeometry(0.052, 0.03, 12, 30).rotateY(Math.PI / 2); alu.push(put(g, c.x, c.y, c.z), put(cylX(0.034, 0.03, 0.07, 20), c.x + 0.055, c.y, c.z)); ex.push(rodG(V3(0.05, 0.6, EZ - 0.2), c, 0.03, 16)); stl.push(put(cylX(0.045, 0.045, 0.06, 20), c.x - 0.05, c.y, c.z)); ex.push(tubeG([V3(0.16, 0.655, EZ - 0.18), V3(0.17, 0.67, EZ - 0.08), V3(0.15, EY + 0.3, EZ - 0.03)], 0.024, 30)); }
    }
    add(body, mergeG(eng), M.engine, 0, 0, 0); add(body, mergeG(fins), M.fins, 0, 0, 0); add(body, mergeG(alu), M.alu, 0, 0, 0); add(body, mergeG(blk), M.black, 0, 0, 0); add(body, mergeG(stl), M.steel, 0, 0, 0); add(body, mergeG(ex), M.pipe, 0, 0, 0); if (seatM.length) add(body, mergeG(seatM), M.seat, 0, 0, 0);
    if (!DRAG) for (const sx of [-1, 1]) { const sl = new THREE.SpotLight(0xf2f4ff, 0, 70, 0.45, 0.45, 1.4); sl.position.copy(toRoot(V3(sx * 0.05, yH, zF - 0.1))); sl.target.position.copy(toRoot(V3(sx * 0.3, 0, zF - 40))); rootG.add(sl); rootG.add(sl.target); sl.visible = false; spots.push(sl); }

    // ---------------------------------------------------------------- the wheels: one tyre drawn at each axle
    function wheelGeo(g, R, W, rim, isF) {
      // (round across, as a leaned bike's has to be; the fat one flatter, the slick flatter still)
      const hW = W / 2, pw = isF ? 1 : DRAG ? 0.45 : 0.68, y0 = rim + (R - rim) * 0.2, up1 = (b) => y0 + (R - y0) * Math.pow(Math.max(0, Math.cos(b)), pw), pts = [], n = 26;
      for (let k = 0; k <= 3; k++) pts.push(new THREE.Vector2(rim + (y0 - rim) * k / 3.5, -hW * (0.86 + 0.14 * Math.sin(k / 3.5 * Math.PI / 2))));
      for (let k = 0; k <= n; k++) { const a = (k / n - 0.5) * Math.PI; pts.push(new THREE.Vector2(up1(a), Math.sin(a) * hW)); } for (let k = 3; k >= 0; k--) pts.push(new THREE.Vector2(pts[k].x, -pts[k].y));
      const carcass = new THREE.LatheGeometry(pts, 72).rotateZ(-Math.PI / 2), stock = [add(g, carcass, M.tyre || (M.tyre = Object.assign(M.rubber.clone(), { side: THREE.DoubleSide })), 0, 0, 0)];
      // (the grooves: long ones sweeping back from near the middle out to each shoulder; none on a slick)
      if (!DRAG || isF) { const c = [], N = isF ? 20 : 15; for (let k = 0; k < N; k++) for (const s of [-1, 1]) for (const [t0, t1, o] of [[0.1, 0.62, 0], [0.42, 0.86, 0.5]]) { const a = (k + (s > 0 ? 0.5 : 0) + o) * 2 * Math.PI / N, p = [0, 1, 2, 3, 4].map((i) => { const b = (t0 + (t1 - t0) * i / 4) * Math.PI / 2, r = up1(b) + 0.0004, an = a + Math.pow(i / 4, 0.8) * (isF ? 0.2 : 0.3); return V3(s * Math.sin(b) * hW, Math.cos(an) * r, Math.sin(an) * r); }); c.push(wire(p, isF ? 0.0022 : 0.0034, 3, 10)); }
        stock.push(add(g, mergeG(c), M.groove || (M.groove = std({ color: 0x050505, roughness: 1 })), 0, 0, 0, 0, 0, 0, false)); }
      const kn = [], N = Math.round(2 * Math.PI * R / 0.052), row = isF ? [[-0.62, -0.2, 0.2, 0.62], [-0.42, 0, 0.42]] : [[-0.75, -0.45, -0.15, 0.15, 0.45, 0.75], [-0.6, -0.3, 0, 0.3, 0.6]];
      for (let k = 0; k < N; k++) for (const t of row[k & 1]) { const b = t * Math.PI / 2, r = up1(b) - 0.02, q = new THREE.BoxGeometry(isF ? W * 0.15 : 0.04, 0.036, 0.026); q.rotateZ(-b * 0.8 * pw); q.translate(Math.sin(b) * hW * 0.94, r, 0); q.rotateX(k * 2 * Math.PI / N); kn.push(q); }
      const lo = carcass.clone(); lo.scale(0.94, 0.955, 0.955); const pkg = [add(g, lo, M.tyre, 0, 0, 0), add(g, mergeG(kn), M.rubber, 0, 0, 0)]; for (const m of pkg) m.visible = false;
      // the rim; its spokes: the cruiser's five wide split ones, the drag bike's ten thin; the discs, the pulley
      add(g, new THREE.CylinderGeometry(rim, rim, W * 0.84, 52, 1, true).rotateZ(Math.PI / 2), M.blackD, 0, 0, 0); const s = [], d = [], a = [], h = [], p = [], face = isF ? W * 0.12 : W * 0.3;
      for (const sx of [-1, 1]) s.push(put(new THREE.TorusGeometry(rim + 0.004, 0.008, 8, 52).rotateY(Math.PI / 2), sx * W * 0.42, 0, 0));
      const NS = DRAG ? 5 : 5; for (let k = 0; k < NS; k++) for (const f of [-1, 1]) for (const x of isF ? [0] : [-face, face]) { const A = k * 2 * Math.PI / NS, w = DRAG ? 0.012 : 0.018, e = DRAG ? 0.24 : 0.17; s.push(rodG(V3(x * 0.8 + f * 0.01, Math.cos(A + f * 0.12) * 0.045, Math.sin(A + f * 0.12) * 0.045), V3(x * 1.15 + (isF ? f * W * 0.1 : 0), Math.cos(A + f * e) * (rim - 0.002), Math.sin(A + f * e) * (rim - 0.002)), w, 10)); }
      s.push(put(cylX(0.05, 0.05, isF ? 0.13 : W * 0.72, 26), 0, 0, 0)); h.push(put(cylX(0.022, 0.022, isF ? 0.16 : W + 0.15, 16), 0, 0, 0));
      const rd = isF ? 0.155 : 0.125; for (const x of isF ? [-0.07, 0.07] : [W / 2 - 0.02]) { const sh = new THREE.Shape(); sh.absarc(0, 0, rd, 0, Math.PI * 2, false); const o = new THREE.Path(); o.absarc(0, 0, rd * 0.64, 0, Math.PI * 2, true); sh.holes.push(o); for (let k = 0; k < 20; k++) { const q = new THREE.Path(), t = k * Math.PI / 10; q.absarc(Math.cos(t) * rd * (k & 1 ? 0.9 : 0.76), Math.sin(t) * rd * (k & 1 ? 0.9 : 0.76), 0.0055, 0, Math.PI * 2, true); sh.holes.push(q); }
        d.push(put(new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: false, curveSegments: 36 }).rotateY(Math.PI / 2), x - 0.0025, 0, 0)); for (let k = 0; k < 6; k++) { const b = k * Math.PI / 3; h.push(rodG(V3(x, Math.cos(b) * 0.035, Math.sin(b) * 0.035), V3(x, Math.cos(b + 0.2) * rd * 0.68, Math.sin(b + 0.2) * rd * 0.68), 0.006, 6)); } }
      if (!isF) {
        // (the left: the belt's pulley, big, its face cut away in six windows; the drag bike's chain sprocket)
        const x = -W / 2 - (DRAG ? 0.01 : 0.016), r = DRAG ? 0.1 : 0.19, sh = new THREE.Shape(); sh.absarc(0, 0, r, 0, Math.PI * 2, false); if (!DRAG) for (let k = 0; k < 6; k++) { const q = new THREE.Path(), t = k * Math.PI / 3; q.absarc(0, 0, r * 0.82, t + 0.16, t + 0.88, false); q.absarc(0, 0, r * 0.46, t + 0.8, t + 0.24, true); q.closePath(); sh.holes.push(q); }
        (DRAG ? a : p).push(put(new THREE.ExtrudeGeometry(sh, { depth: DRAG ? 0.008 : 0.026, bevelEnabled: false, curveSegments: 44 }).rotateY(Math.PI / 2), x - (DRAG ? 0.004 : 0.013), 0, 0)); }
      add(g, mergeG(s), M.black, 0, 0, 0); add(g, mergeG(d), M.disc, 0, 0, 0); if (a.length) add(g, mergeG(a), M.alu, 0, 0, 0); if (p.length) add(g, mergeG(p), M.engine, 0, 0, 0); add(g, mergeG(h), DRAG ? M.alu : M.steel, 0, 0, 0);
      return { stock, pkg };
    }
    const wheels = [];
    for (let i = 0; i < 4; i++) {
      const F = i < 2, left = (i & 1) === 0, side = left ? -1 : 1, corner = new THREE.Group(); corner.position.set(side * 0.01, (F ? RF : RR) - cgH, F ? -opts.cgToFront : opts.cgToRear); rootG.add(corner);
      const flip = new THREE.Group(); corner.add(flip); const spin = new THREE.Group(); spin.position.x = -side * 0.01; flip.add(spin);
      const T = left ? wheelGeo(spin, F ? RF : RR, F ? WF : WR, F ? (DRAG ? 0.218 : 0.242) : DRAG ? 0.205 : 0.232, F) : { stock: [], pkg: [] };
      wheels.push({ corner, flip, spin, left: false, front: F, side, stock: T.stock, pkg: T.pkg });
    }

    // ---------------------------------------------------------------- the swingarm: pivots in the frame and follows the back axle
    const swing = new THREE.Group(); swing.position.copy(pivot); body.add(swing);
    const ay = RR - pivot.y, az = zR - pivot.z, swLen = Math.hypot(ay, az), swAng = Math.atan2(ay, az), arm = WR / 2 + (DRAG ? 0.038 : 0.048), shocks = [];
    { const b = [], c = [], f = [], x0 = 0.12;
      for (const sx of [-1, 1]) {
        const P = (t, h) => V3(sx * (x0 + (arm - x0) * Math.min(1, t * 1.9)), ay * t + (h || 0), az * t), bar = (t0, t1, h0, w) => { const p = P(t0), q = P(t1), l = p.distanceTo(q), g = bx(w, h0, l + 0.012, 0.01), o = new THREE.Object3D(); o.position.copy(p).lerp(q, 0.5); o.lookAt(q); o.updateMatrix(); g.applyMatrix4(o.matrix); return g; };
        b.push(bar(0, 0.55, DRAG ? 0.05 : 0.085, 0.036), bar(0.53, 1.03, DRAG ? 0.05 : 0.072, 0.034)); if (DRAG) b.push(rodG(P(0.15, -0.085), P(0.98, -0.035), 0.012, 10), rodG(P(0.45, 0), P(0.38, -0.07), 0.01, 8), rodG(P(0.75, 0), P(0.68, -0.05), 0.01, 8));
        c.push(put(bx(0.014, 0.085, DRAG ? 0.17 : 0.12, 0.006), sx * (arm + 0.016), ay, az - 0.01)); f.push(put(cylX(0.024, 0.024, 0.026, 6), sx * (arm + 0.030), ay, az), put(cylX(0.030, 0.030, 0.055, 16), sx * (WR / 2 + 0.022), ay, az));
        // (the cruiser's shocks: from the swingarm by the axle up to the frame under the seat, a sleeve over each spring)
        if (!DRAG) { const lo = V3(sx * (arm + 0.024), ay + 0.042, az - 0.045), hi = V3(sx * (arm + 0.026), 0.665, 0.43), G = new THREE.Group(), l = hi.clone().sub(lo.clone().add(pivot)).length(); body.add(G); add(G, mergeG([put(new THREE.CylinderGeometry(0.03, 0.03, l * 0.52, 20), 0, l * 0.72, 0), put(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 14), 0, l - 0.005, 0, 0, 0, Math.PI / 2)]), M.black, 0, 0, 0); add(G, mergeG([put(new THREE.CylinderGeometry(0.0135, 0.0135, l * 0.5, 14), 0, l * 0.25, 0), put(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 18), 0, l * 0.44, 0), put(cylX(0.02, 0.02, 0.055, 14), 0, 0, 0)]), M.chrome, 0, 0, 0); shocks.push({ G, lo, hi, l }); }
      }
      f.push(put(cylX(0.022, 0.022, 2 * (arm + 0.028), 18), 0, ay, az));
      b.push(put(cylX(0.036, 0.036, 2 * x0 + 0.04, 18), 0, 0, 0), put(bx(0.26, 0.06, 0.06, 0.015), 0, ay * 0.2, az * 0.2)); add(swing, mergeG(b), M.black, 0, 0, 0); add(swing, mergeG(c), DRAG ? M.alu : M.black, 0, 0, 0); add(swing, mergeG(f), M.steel, 0, 0, 0);
      // (the belt, or the chain: round the gearbox's pulley and the wheel's)
      const X = -WR / 2 - (DRAG ? 0.01 : 0.016), r0 = DRAG ? 0.04 : 0.055, r1 = DRAG ? 0.102 : 0.194, sl = Math.asin((r1 - r0) / swLen), p = []; for (let k = 0; k <= 8; k++) { const t = Math.PI / 2 + sl + (Math.PI - 2 * sl) * k / 8; p.push(V3(0, Math.sin(t) * r0, Math.cos(t) * r0)); } for (let k = 0; k <= 16; k++) { const t = -Math.PI / 2 - sl + (Math.PI + 2 * sl) * k / 16; p.push(V3(0, Math.sin(t) * r1, swLen + Math.cos(t) * r1)); }
      const ch = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true, 'catmullrom', 0.1), 100, DRAG ? 0.007 : 0.0055, 6, true); if (!DRAG) ch.scale(2.3, 1, 1); add(swing, mergeG([put(ch, X, 0, 0, -swAng), put(cylX(r0 * 0.95, r0 * 0.95, DRAG ? 0.01 : 0.026, 22), X, 0, 0)]), DRAG ? M.steel : M.rubber, 0, 0, 0);
      if (!DRAG) { const g = put(bx(0.04, 0.16, 0.2, 0.03), -0.165, 0.0, 0.0); add(body, g, M.black, pivot.x, pivot.y, pivot.z); }
    }
    // the cruiser's wheelie bar, only on an Unhinged one (setBar; the physics' tunedBar): two rails a side off the axle, back past the tyre, then in
    // to a pair of little wheels close together, so it can still lean. On the swingarm, so it goes up and down with the wheel
    let bar = null;
    if (!DRAG) {
      bar = new THREE.Group(); bar.visible = false; swing.add(bar); const g = [], x = arm + 0.03, yW = 0.08 - RR, L = 0.85, Q = (sx, k, h) => V3(sx * [x, x, 0.052][k], ay + [[-0.045, -0.155, yW + 0.04], [0.03, -0.08, yW + 0.085]][h][k], az + [0.012, 0.43, L - 0.02][k]);
      for (const sx of [-1, 1]) {
        for (const h of [0, 1]) g.push(rodG(Q(sx, 0, h), Q(sx, 1, h), 0.0115, 12), rodG(Q(sx, 1, h), Q(sx, 2, h), 0.0115, 12), put(new THREE.SphereGeometry(0.0125, 12, 8), ...Q(sx, 1, h).toArray()));
        g.push(rodG(Q(sx, 1, 0), Q(sx, 1, 1), 0.009, 10), rodG(Q(sx, 0, 0).lerp(Q(sx, 1, 0), 0.45), Q(sx, 1, 1), 0.007, 8), rodG(Q(sx, 1, 0), Q(sx, 1, 1).lerp(Q(sx, 2, 1), 0.55), 0.007, 8), put(bx(0.012, 0.13, 0.05, 0.005), sx * x, ay - 0.005, az + 0.012), put(bx(0.008, 0.11, 0.045, 0.003), sx * 0.052, ay + yW + 0.035, az + L));
      }
      for (const h of [0, 1]) g.push(rodG(Q(-1, 1, h), Q(1, 1, h), 0.01, 10)); g.push(put(cylX(0.008, 0.008, 0.16, 10), 0, ay + yW, az + L));
      add(bar, mergeG(g), M.steel, 0, 0, 0); add(bar, mergeG([-1, 1].map((s) => put(cylX(0.035, 0.035, 0.034, 24), s * 0.028, ay + yW, az + L))), M.rubber, 0, 0, 0);
    }
    // the wheelie bars: two long rails a side off the axle plates, braced, to a pair of little wheels a finger off the ground; the 'chute's pack on top of them
    if (DRAG) {
      const g = [], w = [], y0 = RR, zE = zR + 1.36, w0 = arm + 0.012, wE = 0.12, A = (sx, t, h) => V3(sx * (w0 + (wE - w0) * t), (y0 + 0.05) * (1 - t) + 0.17 * t - (h ? (1 - t) * 0.2 + 0.055 * t : 0), zR - 0.02 + (zE - zR) * t);
      for (const sx of [-1, 1]) { g.push(rodG(A(sx, 0, 0), A(sx, 1, 0), 0.0105, 10), rodG(A(sx, 0, 1), A(sx, 1, 1), 0.0105, 10)); for (const t of [0.18, 0.42, 0.66, 0.88]) g.push(rodG(A(sx, t, 1), A(sx, t + 0.1, 0), 0.0065, 8)); w.push(put(cylX(0.052, 0.052, 0.03, 26), sx * (wE + 0.03), 0.105, zE + 0.005)); g.push(put(bx(0.012, 0.1, 0.06, 0.004), sx * (wE + 0.008), 0.14, zE)); }
      for (const t of [0.3, 0.6, 1]) for (const h of [0, 1]) g.push(rodG(A(-1, t, h), A(1, t, h), 0.008, 8)); g.push(rodG(A(-1, 0.3, 0), A(1, 0.6, 0), 0.006, 8), rodG(A(1, 0.3, 0), A(-1, 0.6, 0), 0.006, 8), put(cylX(0.01, 0.01, 2 * wE + 0.1, 12), 0, 0.105, zE + 0.005));
      add(body, mergeG(g), M.black, 0, 0, 0); add(body, mergeG(w), M.rubber, 0, 0, 0); add(body, mergeG([-1, 1].map((sx) => put(cylX(0.026, 0.026, 0.034, 16), sx * (wE + 0.03), 0.105, zE + 0.005))), M.alu, 0, 0, 0);
      const c = V3(0, 0.47, zR + 0.62); add(body, rbox(0.17, 0.15, 0.2, 0.045), M.cloth, c.x, c.y, c.z, -0.35, 0, 0); add(body, mergeG([rodG(V3(0, 0.29, zR + 0.55), V3(0, 0.42, zR + 0.58), 0.014, 10), put(bx(0.012, 0.155, 0.205, 0.004), -0.045, c.y, c.z, -0.35), put(bx(0.012, 0.155, 0.205, 0.004), 0.045, c.y, c.z, -0.35)]), M.steel, 0, 0, 0);
    }

    // ---------------------------------------------------------------- the dash
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = DRAG ? 160 : 256; const cTex = new THREE.CanvasTexture(cv); cTex.colorSpace = THREE.SRGBColorSpace;
    { const g = new THREE.Group(); g.position.copy(dash.pos); g.rotation.x = dash.rx; dash.parent.add(g); if (DRAG) add(g, rbox(dash.w + 0.02, dash.h + 0.02, 0.022, 0.008), M.black, 0, 0, -0.0125); else { add(g, new THREE.CylinderGeometry(0.056, 0.05, 0.045, 30).rotateX(Math.PI / 2), M.black, 0, 0, -0.024); add(g, new THREE.TorusGeometry(0.0525, 0.004, 8, 36), M.alu, 0, 0, 0); }
      add(g, DRAG ? new THREE.PlaneGeometry(dash.w, dash.h) : new THREE.CircleGeometry(0.0505, 34), new THREE.MeshBasicMaterial({ map: cTex, toneMapped: false }), 0, 0, 0.0005, 0, 0, 0, false); }
    const cg = cv.getContext('2d', { willReadFrequently: true });
    function drawCluster(t) {
      const w = cv.width, h = cv.height, r = clamp(t.rpm / (t.redline || 7000), 0, 1.08), gear = t.gear.replace(/^[DM](?=\d)/, '') || 'N'; cg.fillStyle = '#0a0b0d'; cg.fillRect(0, 0, w, h); cg.textBaseline = 'middle'; cg.textAlign = 'center';
      if (DRAG) { for (let k = 0; k < 16; k++) { cg.fillStyle = r > (k + 0.5) / 16 ? (k < 11 ? '#e8f0f4' : k < 14 ? '#ffd21a' : '#ff2a1a') : '#1b1f22'; cg.fillRect(6 + k * 15.4, 8, 12, 30); } cg.fillStyle = '#fff'; cg.font = 'bold 96px Arial'; cg.fillText(gear, 60, 102); cg.font = 'bold 56px Arial'; cg.fillText(String(Math.round(t.speedMph)), 176, 92); cg.font = 'bold 20px Arial'; cg.fillText('MPH', 176, 134); }
      else { cg.lineWidth = 5; for (let k = 0; k <= 28; k++) { const a = Math.PI * (0.78 + 1.44 * k / 28); cg.strokeStyle = k > 24 ? '#ff3020' : '#d8dde0'; cg.beginPath(); cg.moveTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); cg.lineTo(128 + Math.cos(a) * (k % 4 ? 107 : 96), 128 + Math.sin(a) * (k % 4 ? 107 : 96)); cg.stroke(); }
        const a = Math.PI * (0.78 + 1.44 * r); cg.strokeStyle = '#ff5a1a'; cg.lineWidth = 8; cg.beginPath(); cg.moveTo(128, 128); cg.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); cg.stroke(); cg.fillStyle = '#0a0b0d'; cg.beginPath(); cg.arc(128, 128, 50, 0, 7); cg.fill(); cg.fillStyle = '#fff'; cg.font = 'bold 58px Arial'; cg.fillText(String(Math.round(t.speedMph)), 128, 126); cg.font = 'bold 36px Arial'; cg.fillText(gear, 128, 206); }
      cTex.needsUpdate = true;
    }

    // ---------------------------------------------------------------- per frame (as sportbike.js has it)
    const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), AX = at(0, RF, zF), UP = V3(0, 1, 0), eye = toRoot(DRAG ? V3(0, 1.06, -0.15) : V3(0, 1.42, 0.12));
    function afterWheels() {
      _q.setFromAxisAngle(axis, Math.atan(Math.tan(wheels[0].corner.rotation.y) / Math.cos(RAKE))); front.quaternion.copy(_q);
      const dF = wheels[0].corner.position.y - (RF - cgH), dR = wheels[2].corner.position.y - (RR - cgH);
      slide.position.set(0, dF, dF * Math.tan(RAKE)); swing.rotation.x = -(Math.asin(clamp((RR - pivot.y + dR) / swLen, -1, 1)) - swAng);
      for (const s of shocks) { _a.copy(s.lo).applyQuaternion(swing.quaternion).add(pivot); s.G.position.copy(_a); s.G.quaternion.setFromUnitVectors(UP, _b.copy(s.hi).sub(_a).normalize()); s.G.children[0].position.y = _a.distanceTo(s.hi) - s.l; }
      _a.copy(AX).add(_b.set(0, dF, dF * Math.tan(RAKE))); _b.copy(_a).applyQuaternion(_q).sub(_a); _b.z += dF * Math.tan(RAKE);
      for (const w of [wheels[0], wheels[1]]) { w.corner.quaternion.copy(_q); w.corner.position.add(_b); }
    }
    for (const s of shocks) { _a.copy(s.lo).add(pivot); s.G.position.copy(_a); s.G.quaternion.setFromUnitVectors(UP, _b.copy(s.hi).sub(_a).normalize()); s.G.children[0].position.y = _a.distanceTo(s.hi) - s.l; }
    const noop = () => {};
    return {
      root: rootG, model, exterior: model, interior: model, wheels, steerWheel: SW, eye, exhaustTips: tips, materials: M, headlights: spots, tailLens: [], mirrors: [],
      setPaint(name) { const c = PAINTS[name]; if (c !== undefined) M.paint.color.setHex(c); },
      setLights(o) { M.tail.emissiveIntensity = o.brake ? 4 : (o.headlights ? 1.4 : 0.4); M.head.emissiveIntensity = o.headlights ? 3.5 : 1.2; for (const s of spots) { s.visible = !!o.headlights; s.intensity = o.headlights ? 160 : 0; } },
      setInteriorVisible: noop,
      setTires(f, r) { const T = (root.HCVehicle && root.HCVehicle.TIRES) || {}; for (const w of wheels) { const n = w.front ? f : r, on = n === 'ccKnob', r0 = w.front ? RF : RR; for (const m of w.stock) m.visible = !on; for (const m of w.pkg) m.visible = on; w.spin.scale.setScalar(((T[n] && T[n].radius) || r0) / r0); } },
      setTransmission: noop, drawCluster, drawScreen: noop, setChute: noop, setBar: bar ? (on) => { bar.visible = !!on; } : undefined, afterWheels, setRider: noop, variant: 'bike', cls: VER,
    };
  }
  root.HCTwinBike = { build };
})(typeof self !== 'undefined' ? self : this);
