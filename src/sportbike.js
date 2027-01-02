/* Hellcat Drive — two more motorcycles, by their pictures (no badges on either).
   superbike: a modern litre-class V4 track bike - the sharp nose with its two slit lamps and winglets, the full fairing
     with its belly pan, gold upside-down forks, a clear screen, a short up-swept tail, the pipes out of the belly - and
     its rider tucked in behind the screen, in leathers to match.
   dragbike: a street-shaped drag bike - a long stretched swingarm, a trellis frame round a bare big four with its round
     clutch cover, a pod filter out of the side of the nose, low clip-ons, a low pad to sit on and a long tail pointing
     up over the back tyre. The rider lies along it, feet back.
   The front end turns about the raked steering head with the front wheel; the physics runs two wheels side by side at
   each axle, one tyre is drawn at each. Model space as bike.js. Returns the same as HCCarModel.build, plus afterWheels()
   and setRider(speed). */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  function build(THREE, opts) {
    opts = opts || {};
    const DRAG = opts.car === 'dragbike', VER = opts.engine || 'street', TURBO = DRAG && VER !== 'street', TRACK = !DRAG && VER !== 'street', SC = !DRAG && VER === 'sc', PRO = DRAG && VER === 'pro';
    const cgH = opts.cgHeight || 0.6, zOff = opts.zOff || 0, L = (opts.cgToFront || 0.73) + (opts.cgToRear || 0.73), zF = -L / 2, zR = L / 2;
    const RF = opts.wheelRadiusF || 0.3, RR = opts.wheelRadiusR || 0.32, WF = 0.12, WR = PRO ? 0.25 : DRAG ? 0.225 : 0.2;
    const PAINTS = (root.HCCarModel && root.HCCarModel.PAINTS) || {}, K = root.HCBike.kit(THREE);
    const { V3, add, rbox, cylX, tubeAB, pipe, put, putN, rodG, wire, bx, mergeG, hbOn, onLoft, loft, shell, outlineOf, limb } = K;
    const rootG = new THREE.Group(); rootG.name = opts.car || 'superbike';
    const model = new THREE.Group(); model.position.set(0, -cgH, zOff); rootG.add(model);
    const body = new THREE.Group(); model.add(body);
    const toRoot = (v) => v.clone().add(V3(0, -cgH, zOff));

    // ---------------------------------------------------------------- materials
    const hex = PAINTS[opts.paint] !== undefined ? PAINTS[opts.paint] : DRAG ? 0x0a0a0c : 0xc4100e, M = {}, std = (o) => new THREE.MeshStandardMaterial(o);
    M.paint = new THREE.MeshPhysicalMaterial({ color: hex, metalness: DRAG ? 0.5 : 0.25, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
    M.black = std({ color: 0x121214, roughness: 0.5, metalness: 0.4 }); M.blackD = std({ color: 0x0e0e10, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide });
    M.gloss = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, roughness: 0.15, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05 });
    M.alu = std({ color: 0xa8acb2, roughness: 0.3, metalness: 0.9 }); M.steel = std({ color: 0x5b5f64, roughness: 0.42, metalness: 0.85 }); M.gold = std({ color: 0xc8922c, roughness: 0.25, metalness: 0.95 });
    M.blue = std({ color: 0x1f58c8, roughness: 0.3, metalness: 0.8 }); M.rubber = std({ color: 0x151515, roughness: 0.92 }); M.seat = std({ color: DRAG ? 0x8f9398 : 0x141414, roughness: 0.8 });
    M.disc = std({ color: 0x9a9da2, roughness: 0.35, metalness: 0.85 }); M.white = std({ color: 0xf0f0ee, roughness: 0.4, side: THREE.DoubleSide }); M.ti = std({ color: 0x8d8496, roughness: 0.28, metalness: 1, side: THREE.DoubleSide });
    M.screen = new THREE.MeshPhysicalMaterial({ color: DRAG ? 0x0b0d10 : 0x3a444c, roughness: 0.05, metalness: 0.1, transparent: true, opacity: DRAG ? 0.82 : 0.42, side: THREE.DoubleSide, depthWrite: false });
    M.head = std({ color: 0xf2f4f8, emissive: 0xeef4ff, emissiveIntensity: 1.4, roughness: 0.2 }); M.tail = std({ color: 0x5a0808, emissive: 0xff1a10, emissiveIntensity: 0.4, roughness: 0.3 });
    M.suit = std({ color: DRAG ? 0x17181a : 0x1a1a1d, roughness: 0.55 }); M.panel = std({ color: hex, roughness: 0.45 });
    if (!DRAG) { const q = M.suit; M.suit = M.panel; M.panel = q; }          // (its rider's leathers: the bike's colour, dark panels)
    M.helmet = new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.2, clearcoat: 1 }); M.visor = std({ color: 0x0b0d10, roughness: 0.05, metalness: 0.8 });
    M.grid = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#3c4044'; for (let y = 0; y < 64; y += 8) g.fillRect(0, y, 64, 3); g.fillStyle = '#1c1f22'; for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 2, 64);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return std({ map: t, roughness: 0.6, metalness: 0.4 }); })();
    const tips = [], spots = [], mix = (a, b, t) => a.clone().lerp(b, t);
    // (a panel on the bike's side: its outline in (z, y), pushed out to x = out(z, y, r); r: 0 in the middle, 1 on its edge)
    const flank = (sx, pts, out, mat, parent) => { const g = shell(outlineOf(pts, 72), (z, y, r) => out(z, y, r), pts.reduce((a, q) => a + q[0], 0) / pts.length, pts.reduce((a, q) => a + q[1], 0) / pts.length, false, 10), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, sx * p.getZ(i), p.getY(i), p.getX(i)); if (sx > 0) { const id = g.index; for (let i = 0; i < id.count; i += 3) { const t = id.getX(i + 1); id.setX(i + 1, id.getX(i + 2)); id.setX(i + 2, t); } } g.computeVertexNormals(); return add(parent || body, g, mat, 0, 0, 0); };
    // (a line laid on a panel's outside, along points (z, y))
    const stripe = (sx, pts, r, mat) => { const p = pts.map(([z, y]) => { const h = hbOn(body, V3(-sx, 0, 0), y, z); return h ? h.p.addScaledVector(h.n, 0.0005) : null; }).filter(Boolean); if (p.length > 2) add(body, wire(p, r, 4, p.length * 4), mat, 0, 0, 0, 0, 0, 0, false); };

    // ---------------------------------------------------------------- the front end: turns about the steering head
    const RAKE = (DRAG ? 25 : 24) * Math.PI / 180, yH = DRAG ? 0.74 : 0.86, head = V3(0, yH, zF + (yH - RF) * Math.tan(RAKE) + 0.02), axis = V3(0, Math.cos(RAKE), Math.sin(RAKE));
    const front = new THREE.Group(); front.position.copy(head); body.add(front); const slide = new THREE.Group(); front.add(slide);
    const at = (x, y, z) => V3(x - head.x, y - head.y, z - head.z), up = (y) => zF + (y - RF) * Math.tan(RAKE), fx = 0.1;
    { const s = [], h = [], k = [], a = [];
      for (const sx of [-1, 1]) {
        // (upside down: fat outer tubes up in the clamps, the thin sliders below them, the axle's foot with the caliper on it)
        tubeAB(front, at(sx * fx, RF + 0.2, up(RF + 0.2)), at(sx * fx, yH + 0.07, up(yH + 0.07)), 0.0275, DRAG ? M.black : M.gold, 20);
        s.push(rodG(at(sx * fx, RF, up(RF)), at(sx * fx, RF + 0.24, up(RF + 0.24)), 0.0215, 16)); h.push(rodG(at(sx * fx, RF + 0.2, up(RF + 0.2)), at(sx * fx, RF + 0.215, up(RF + 0.215)), 0.031, 20));
        k.push(put(bx(0.045, 0.1, 0.07, 0.012), ...at(sx * fx, RF + 0.01, zF + 0.005).toArray()), put(bx(0.05, 0.11, 0.06, 0.012), ...at(sx * 0.082, RF + 0.1, zF + 0.125).toArray(), -0.55));
        a.push(put(cylX(0.021, 0.021, 0.03, 6), ...at(sx * (fx + 0.03), RF, zF).toArray())); for (const d of [-0.022, 0.022]) a.push(put(cylX(0.007, 0.007, 0.056, 6), ...at(sx * 0.082, RF + 0.1 + d, zF + 0.125 + d * 0.6).toArray()));
        h.push(put(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 8), ...at(sx * fx, yH + 0.078, up(yH + 0.078)).toArray(), RAKE));
        add(front, wire([at(sx * 0.075, RF + 0.15, zF + 0.13), at(sx * 0.09, RF + 0.3, up(RF + 0.3) + 0.05), at(sx * 0.05, yH, up(yH) + 0.04)], 0.004, 6, 20), M.rubber, 0, 0, 0);
      }
      add(slide, mergeG(s), DRAG ? M.steel : M.alu, 0, 0, 0); add(slide, mergeG(k), M.black, 0, 0, 0); add(slide, mergeG(a), M.alu, 0, 0, 0); add(front, mergeG(h), DRAG ? M.alu : M.black, 0, 0, 0);
      add(slide, put(cylX(0.012, 0.012, 0.24, 12), ...at(0, RF, zF).toArray()), M.steel, 0, 0, 0);
      add(front, mergeG([yH + 0.045, yH - 0.13].map((y) => put(bx(0.25, 0.03, 0.075, 0.012), ...at(0, y, up(y) + 0.012).toArray(), RAKE))), M.black, 0, 0, 0); }
    // the fender: a slim blade over the tyre, its skirts down to the fork's feet
    { const N = 26, J = 8, pos = [], idx = [], a0 = 0.35, a1 = 2.45; for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N, t = i / N, w = 0.072 * (0.55 + 0.45 * Math.sin(Math.PI * clamp(t * 1.1, 0, 1))); for (let j = 0; j <= J; j++) { const q = (j / J * 2 - 1), r = RF + 0.018 - 0.05 * (w / 0.072) ** 2 * Math.pow(Math.abs(q), 2.4); pos.push(q * w, Math.sin(a) * r, -Math.cos(a) * r); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < J; j++) { const a = i * (J + 1) + j, b = a + 1, c = a + J + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(slide, g, DRAG ? M.paint : M.blackD, ...at(0, RF, zF).toArray());
      add(slide, mergeG([-1, 1].map((sx) => rodG(at(sx * fx, RF + 0.1, up(RF + 0.1)), at(sx * 0.062, RF + 0.24, zF + 0.09), 0.007, 6))), M.black, 0, 0, 0); }
    // the clip-ons: short bars off the fork tubes under the top clamp, levers, reservoirs, the switches
    const gy = DRAG ? 0.76 : 0.875, gz = DRAG ? 0.06 : 0.075, grip = (sx) => at(sx * 0.305, gy, up(gy) + gz);
    { const b = [], k = [], c = [], r = []; for (const sx of [-1, 1]) { const g = grip(sx), f = at(sx * fx, gy + 0.012, up(gy)); b.push(rodG(f, g.clone().add(V3(sx * 0.05, -0.006, 0.02)), 0.011, 12)); r.push(rodG(mix(f, g, 0.68), g.clone().add(V3(sx * 0.055, -0.007, 0.022)), 0.0175, 14)); c.push(put(new THREE.CylinderGeometry(0.036, 0.036, 0.035, 20), f.x, f.y, f.z, RAKE));
        k.push(rodG(mix(f, g, 0.55).add(V3(0, 0.004, -0.04)), g.clone().add(V3(sx * 0.055, -0.014, -0.05)), 0.006, 8), put(bx(0.045, 0.035, 0.045, 0.008), ...mix(f, g, 0.5).toArray()), put(new THREE.CylinderGeometry(0.017, 0.015, 0.045, 14), ...mix(f, g, 0.42).add(V3(0, 0.05, -0.02)).toArray())); }
      add(front, mergeG(b), M.black, 0, 0, 0); add(front, mergeG(c), M.black, 0, 0, 0); add(front, mergeG(k), M.steel, 0, 0, 0); add(front, mergeG(r), M.rubber, 0, 0, 0); }
    const SW = new THREE.Group(); front.add(SW);

    // ---------------------------------------------------------------- the engine and what's round it
    const eng = [], alu = [], blk = [], stl = [], gun = [], blu = [], gld = [], ex = [];
    const cover = (sx, x, y, z, R, d) => { blk.push(put(cylX(R, R * 0.94, d, 32), sx * x, y, z)); alu.push(put(new THREE.TorusGeometry(R * 0.86, 0.004, 6, 36).rotateY(Math.PI / 2), sx * (x + d / 2), y, z)); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; alu.push(put(cylX(0.006, 0.006, 0.01, 6), sx * (x + d / 2 + 0.002), y + Math.cos(a) * R * 0.93, z + Math.sin(a) * R * 0.93)); } };
    let pivot;
    if (!DRAG) {
      pivot = V3(0, 0.39, 0.23);
      eng.push(put(bx(0.32, 0.24, 0.36, 0.04), 0, 0.33, 0.0), put(bx(0.3, 0.26, 0.17, 0.02), 0, 0.42, -0.2, -0.95), put(bx(0.3, 0.26, 0.17, 0.02), 0, 0.56, 0.02, 0.45), put(bx(0.24, 0.09, 0.3, 0.03), 0, 0.2, 0.02));
      for (let k = 0; k < 5; k++) gun.push(put(bx(0.312, 0.008, 0.18, 0.002), 0, 0.5 + k * 0.03, -0.005 + k * 0.014, 0.45));
      cover(1, 0.165, 0.33, 0.05, 0.085, 0.045); cover(-1, 0.165, 0.33, -0.05, 0.075, 0.04);
      // (the frame: two short spars from the head back over the engine to the swingarm's pivot; the seat's subframe)
      for (const sx of [-1, 1]) { blk.push(rodG(V3(sx * 0.07, 0.83, head.z + 0.05), V3(sx * 0.15, 0.68, -0.14), 0.034, 12), rodG(V3(sx * 0.15, 0.68, -0.14), V3(sx * 0.14, 0.4, 0.24), 0.03, 12)); stl.push(rodG(V3(sx * 0.12, 0.66, 0.06), V3(sx * 0.08, 0.86, 0.6), 0.012, 8), rodG(V3(sx * 0.13, 0.46, 0.22), V3(sx * 0.08, 0.84, 0.5), 0.011, 8)); }
      add(body, bx(0.34, 0.3, 0.03, 0.006), M.grid, 0, 0.55, -0.315, -0.18, 0, 0); add(body, bx(0.26, 0.13, 0.03, 0.006), M.grid, 0, 0.29, -0.31, 0.12, 0, 0);
      // (the pipes: back under the engine into the silencer in the belly, two short outlets each side of the tyre)
      ex.push(put(bx(0.24, 0.1, 0.28, 0.04), 0, 0.185, 0.18)); for (const sx of [1]) for (const y of [0.165, 0.215]) { const a = V3(sx * 0.11, y, 0.26), b = V3(sx * 0.155, y + 0.012, 0.4); ex.push(rodG(a, b, 0.026, 18)); blk.push(rodG(mix(a, b, 0.9), mix(a, b, 1.004), 0.0205, 16)); tips.push(toRoot(b.clone())); }
      // (the shock: from the swingarm's cross-piece up to a tube across the seat's rails, its spring round it, its bottle close beside it, held by two clamps to its body)
      { const lo = V3(0, 0.41, 0.31), hi = V3(0, 0.728, 0.23), up = hi.clone().sub(lo).normalize(), e1 = V3(1, 0, 0), e2 = up.clone().cross(e1), on = (t) => mix(lo, hi, t), by = (t) => on(t).add(V3(0.064, 0, 0)), coil = [], N = 6 * 12;
        for (let k = 0; k <= N; k++) { const a = k / 12 * Math.PI * 2; coil.push(on(0.24 + 0.46 * k / N).addScaledVector(e1, Math.cos(a) * 0.036).addScaledVector(e2, Math.sin(a) * 0.036)); }
        stl.push(rodG(V3(-0.112, 0.728, 0.23), V3(0.112, 0.728, 0.23), 0.013, 12), rodG(on(0), on(0.3), 0.012, 12), wire(coil, 0.0065, 6, 220)); gld.push(rodG(on(0.22), on(0.93), 0.021, 18), rodG(by(0.4), by(0.86), 0.018, 18)); blk.push(rodG(by(0.375), by(0.41), 0.0195, 18), rodG(by(0.85), by(0.885), 0.0195, 18), rodG(on(0.785), on(0.825), 0.0265, 18), rodG(by(0.785), by(0.825), 0.0225, 18), rodG(on(0.805), by(0.805), 0.011, 10), rodG(on(0.93), by(0.88), 0.006, 8), rodG(on(0.7), on(0.76), 0.043, 20), rodG(on(0.2), on(0.245), 0.043, 20), rodG(on(0.9), on(1.01), 0.024, 14), put(bx(0.06, 0.07, 0.05, 0.012), 0, 0.41, 0.312, 0.25)); }
    } else {
      pivot = V3(0, 0.36, 0.27);
      // the big four: the block leaned forward, its finned head, the crankcase and sump
      eng.push(put(bx(0.38, 0.26, 0.44, 0.04), 0, 0.33, 0.0), put(bx(0.42, 0.2, 0.2, 0.02), 0, 0.5, -0.17, -0.35), put(bx(0.24, 0.08, 0.3, 0.03), 0, 0.185, -0.02)); gun.push(put(bx(0.44, 0.09, 0.22, 0.03), 0, 0.625, -0.215, -0.35)); for (let k = 0; k < 6; k++) alu.push(put(bx(0.436, 0.007, 0.214, 0.002), 0, 0.42 + k * 0.029, -0.14 - k * 0.0105, -0.35));
      cover(1, 0.2, 0.34, 0.02, 0.105, 0.05); cover(-1, 0.2, 0.34, -0.12, 0.08, 0.045); alu.push(put(cylX(0.036, 0.036, 0.012, 24), 0.228, 0.34, 0.02), put(cylX(0.05, 0.05, 0.02, 24), 0.2, 0.46, 0.17)); blk.push(put(cylX(0.028, 0.028, 0.03, 18), 0.2, 0.46, 0.17));
      // the trellis: rails and struts, head to pivot, both sides
      for (const sx of [-1, 1]) { const H = V3(sx * 0.06, 0.8, head.z + 0.04), H2 = V3(sx * 0.07, 0.62, head.z - 0.01), A = V3(sx * 0.2, 0.74, -0.26), B = V3(sx * 0.2, 0.6, 0.06), C = V3(sx * 0.16, 0.38, 0.26), D = V3(sx * 0.2, 0.58, -0.32), E = V3(sx * 0.2, 0.68, -0.08), S = V3(sx * 0.13, 0.62, 0.3), T = V3(sx * 0.1, 0.82, 0.42);
        for (const [a, b, r] of [[H, A, 0.016], [A, E, 0.016], [E, B, 0.016], [B, C, 0.016], [H2, D, 0.015], [D, B, 0.013], [D, A, 0.012], [A, H2, 0.011], [D, E, 0.011], [B, S, 0.012], [S, T, 0.011], [C, S, 0.011], [C, T, 0.009]]) gun.push(rodG(a, b, r, 10)); for (const q of [A, B, D, E, S]) gun.push(put(new THREE.SphereGeometry(0.017, 10, 8), q.x, q.y, q.z)); alu.push(put(bx(0.012, 0.1, 0.12, 0.006), sx * 0.155, 0.36, 0.26)); }
      // the pod filter out of the side of the nose, its cap and clamp
      { const a = V3(0.17, 0.3, zF + 0.46), b = V3(0.31, 0.27, zF + 0.42), n = b.clone().sub(a).normalize(); const pl = [], N = 30; add(body, rodG(a, b, 0.074, 30), M.rubber, 0, 0, 0); for (let k = 0; k < N; k++) { const g = new THREE.BoxGeometry(0.004, b.distanceTo(a) * 0.86, 0.006); g.translate(Math.cos(k * 2 * Math.PI / N) * 0.0745, 0, Math.sin(k * 2 * Math.PI / N) * 0.0745); pl.push(putN(g, mix(a, b, 0.5), n)); }
        stl.push(...pl); blk.push(rodG(mix(a, b, 0.95), mix(a, b, 1.06), 0.078, 30)); alu.push(rodG(mix(a, b, -0.06), mix(a, b, 0.02), 0.0765, 30), rodG(V3(0.08, 0.36, zF + 0.52), a, 0.04, 18)); }
      if (TURBO) { // the turbo in front of the engine: its snail, the turbine housing, the charge pipe over to the plenum, the dump out of the left
        const z = -0.4; alu.push(put(new THREE.TorusGeometry(0.062, 0.03, 12, 30).rotateY(Math.PI / 2), 0.05, 0.36, z), put(cylX(0.05, 0.05, 0.06, 24), 0.075, 0.36, z)); stl.push(put(new THREE.TorusGeometry(0.056, 0.03, 12, 30).rotateY(Math.PI / 2), -0.05, 0.36, z), put(cylX(0.03, 0.03, 0.06, 16), 0, 0.36, z));
        ex.push(wire([V3(-0.08, 0.36, z), V3(-0.18, 0.33, z + 0.02), V3(-0.25, 0.26, z + 0.12)], 0.032, 14, 24)); tips.push(toRoot(V3(-0.25, 0.26, z + 0.12))); blu.push(wire([V3(0.05, 0.43, z), V3(0.12, 0.53, z + 0.02), V3(0.16, 0.66, z + 0.14), V3(0.1, 0.72, z + 0.3)], 0.027, 14, 30));
      } else { ex.push(wire([V3(0.08, 0.5, -0.32), V3(0.1, 0.34, -0.4), V3(0.1, 0.17, -0.28), V3(0.14, 0.14, 0.02), V3(0.2, 0.16, 0.2)], 0.028, 14, 44), rodG(V3(0.2, 0.16, 0.2), V3(0.235, 0.19, 0.46), 0.046, 22)); blk.push(rodG(V3(0.2345, 0.1897, 0.455), V3(0.2352, 0.1902, 0.462), 0.037, 20)); tips.push(toRoot(V3(0.235, 0.19, 0.46))); }
      for (const x of [-0.15, -0.05, 0.05, 0.15]) ex.push(wire([V3(x, 0.56, -0.32), V3(x * 0.9, 0.5, -0.4), V3(x * 0.5, 0.4, -0.4)], 0.017, 10, 16));
      // (the air shifter's bottle, the battery box, hoses in red and blue)
      blu.push(put(new THREE.CapsuleGeometry(0.028, 0.14, 6, 16).rotateX(Math.PI / 2), -0.17, 0.5, 0.3)); blk.push(put(bx(0.16, 0.1, 0.16, 0.012), 0, 0.5, 0.26)); add(body, wire([V3(-0.17, 0.5, 0.2), V3(-0.21, 0.42, 0.08), V3(-0.2, 0.35, 0.0)], 0.006, 8, 18), M.tail, 0, 0, 0);
    }
    for (const [l, m] of [[eng, M.black], [alu, M.alu], [blk, M.gloss], [stl, M.steel], [gun, DRAG ? M.black : M.steel], [blu, M.blue], [gld, M.gold], [ex, M.ti]]) if (l.length) add(body, mergeG(l), m, 0, 0, 0);
    // (the pegs and the levers by them)
    const pegY = DRAG ? 0.42 : 0.43, pegZ = DRAG ? 0.52 : 0.31;
    if (DRAG) add(body, mergeG([-1, 1].flatMap((sx) => [rodG(V3(sx * 0.13, pegY, pegZ), V3(sx * 0.25, pegY, pegZ), 0.011, 10), rodG(V3(sx * 0.13, 0.38, pegZ - 0.24), V3(sx * 0.15, pegY, pegZ), 0.012, 8), rodG(V3(sx * 0.19, pegY - 0.01, pegZ - 0.14), V3(sx * 0.16, pegY, pegZ), 0.006, 8)])), M.alu, 0, 0, 0);
    else {
      // (each on a plate bolted to the foot of the frame's spar, with the heel's guard on it; the lever turns on the peg's bolt, its toe piece out at the end)
      const pl = [], bk = []; for (const sx of [-1, 1]) {
        const o = new THREE.Shape(); [[0.15, 0.478], [0.186, 0.38], [0.232, 0.366], [0.325, 0.41], [0.35, 0.45], [0.372, 0.515], [0.345, 0.532], [0.31, 0.462], [0.235, 0.452], [0.178, 0.492]].forEach(([z, y], k) => (k ? o.lineTo(-z, y) : o.moveTo(-z, y)));
        const h = new THREE.Path(); [[0.205, 0.44], [0.27, 0.438], [0.245, 0.4], [0.212, 0.402]].forEach(([z, y], k) => (k ? h.lineTo(-z, y) : h.moveTo(-z, y))); o.holes.push(h);
        const g = new THREE.ExtrudeGeometry(o, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.0015, bevelSegments: 1 }); g.rotateY(Math.PI / 2); g.translate(sx * 0.174 - 0.003, 0, 0); pl.push(g);
        for (const [z, y] of [[0.175, 0.452], [0.225, 0.388]]) bk.push(rodG(V3(sx * 0.14, y, z), V3(sx * 0.181, y, z), 0.008, 10));
        pl.push(rodG(V3(sx * 0.17, pegY, pegZ), V3(sx * 0.262, pegY, pegZ), 0.011, 12)); bk.push(rodG(V3(sx * 0.168, pegY, pegZ), V3(sx * 0.19, pegY, pegZ), 0.015, 14), rodG(V3(sx * 0.258, pegY, pegZ), V3(sx * 0.265, pegY, pegZ), 0.0125, 12));
        pl.push(rodG(V3(sx * 0.186, pegY - 0.004, pegZ), V3(sx * 0.194, pegY - 0.012, pegZ - 0.15), 0.006, 8)); bk.push(rodG(V3(sx * 0.19, pegY - 0.012, pegZ - 0.15), V3(sx * 0.238, pegY - 0.012, pegZ - 0.15), 0.008, 10));
      }
      add(body, mergeG(pl), M.alu, 0, 0, 0); add(body, mergeG(bk), M.gloss, 0, 0, 0);
    }

    // ---------------------------------------------------------------- the bodywork
    let dash, tailZ, screenS;
    if (!DRAG) {
      // the nose: sharp in plan and in profile; the flanks run back and down from it to the belly
      const nose = [{ z: -0.925, w: 0.05, yb: 0.785, yt: 0.835, n: 2.2 }, { z: -0.905, w: 0.115, yb: 0.76, yt: 0.875, n: 2.4 }, { z: -0.86, w: 0.165, yb: 0.735, yt: 0.925, n: 2.6 }, { z: -0.78, w: 0.2, yb: 0.725, yt: 0.975, n: 2.7 }, { z: -0.66, w: 0.222, yb: 0.735, yt: 1.02, n: 2.6 }, { z: -0.54, w: 0.235, yb: 0.76, yt: 1.03, n: 2.7 }, { z: -0.5, w: 0.232, yb: 0.79, yt: 1.0, n: 2.8 }];
      add(body, loft(nose, 44), M.paint, 0, 0, 0); add(body, rbox(0.38, 0.17, 0.02, 0.03), M.black, 0, 0.89, -0.494);
      const out = (z, y, r) => 0.236 - 0.125 * Math.pow(clamp((0.56 - y) / 0.42, 0, 1), 1.6) - 0.07 * Math.pow(clamp((-z - 0.5) / 0.32, 0, 1), 1.4) - 0.045 * Math.pow(clamp((z + 0.02) / 0.25, 0, 1), 1.5) - 0.018 * Math.pow(r, 7);
      for (const sx of [-1, 1]) {
        flank(sx, [[-0.79, 0.86], [-0.66, 0.74], [-0.53, 0.635], [-0.425, 0.52], [-0.385, 0.38], [-0.36, 0.24], [-0.28, 0.15], [-0.1, 0.125], [0.12, 0.13], [0.24, 0.17], [0.2, 0.25], [0.04, 0.32], [-0.035, 0.42], [-0.02, 0.56], [0.045, 0.68], [-0.02, 0.76], [-0.2, 0.83], [-0.42, 0.93], [-0.62, 0.95]], out, M.paint);
        // (the hot air's way out: two dark gills in the flank; white lines along the nose and down the side)
        for (const [z, y, l] of [[-0.31, 0.6, 0.16], [-0.27, 0.53, 0.14]]) { const p = [0, 0.33, 0.66, 1].map((t) => { const h = hbOn(body, V3(-sx, 0, 0), y + 0.05 - t * l * 0.6, z + t * l * 0.8); return h && h.p.addScaledVector(h.n, 0.001); }).filter(Boolean); if (p.length === 4) { const g = wire(p, 0.011, 6, 14); add(body, g, M.black, 0, 0, 0, 0, 0, 0, false); } }
        stripe(sx, [[-0.86, 0.87], [-0.8, 0.885], [-0.74, 0.895], [-0.66, 0.9], [-0.58, 0.895]], 0.004, M.white); stripe(sx, [[-0.36, 0.22], [-0.26, 0.17], [-0.12, 0.158], [0.04, 0.16], [0.18, 0.18]], 0.005, M.white);
        // the lamps: a slit under each brow, the dark intake below it
        { const pt = (x, y) => { const h = hbOn(body, V3(0, 0, 1), sx * x, y); return h ? h.p.addScaledVector(h.n, 0.002) : null; }, l = [[0.045, 0.84], [0.085, 0.856], [0.125, 0.878], [0.155, 0.905]].map((q) => pt(...q)).filter(Boolean), d = [[0.03, 0.808], [0.065, 0.82], [0.105, 0.838], [0.14, 0.864]].map((q) => pt(...q)).filter(Boolean);
          if (d.length > 2) add(body, wire(d, 0.024, 10, 18), M.gloss, 0, 0, 0); if (l.length > 2) add(body, wire(l, 0.0065, 6, 18), M.head, 0, 0, 0, 0, 0, 0, false); }
        { const v = [[0.03, -0.875], [0.06, -0.82], [0.088, -0.76], [0.11, -0.7]].map(([x, z]) => { const h = hbOn(body, V3(0, -1, 0), sx * x, z); return h && h.p.addScaledVector(h.n, 0.001); }).filter(Boolean); if (v.length > 2) add(body, wire(v, 0.0045, 6, 16), M.white, 0, 0, 0, 0, 0, 0, false); }
        // the winglets: two blades each side, the lower one shorter, a plate joining their tips
        { const w = []; for (const [y, l, z] of [[0.86, 0.135, -0.77], [0.785, 0.115, -0.735]]) { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(l, 0.05); s.lineTo(l, 0.125); s.lineTo(0, 0.17); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 }); g.rotateX(Math.PI / 2); if (sx < 0) { g.scale(-1, 1, 1); const q = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < q.count; i += 3) for (const at2 of [q, m]) { const a = [at2.getX(i + 1), at2.getY(i + 1), at2.getZ(i + 1)]; at2.setXYZ(i + 1, at2.getX(i + 2), at2.getY(i + 2), at2.getZ(i + 2)); at2.setXYZ(i + 2, ...a); } }
            w.push(put(g, sx * 0.165, y, z, 0.12, 0, -sx * 0.16)); } w.push(put(bx(0.007, 0.105, 0.09, 0.003), sx * 0.29, 0.8, -0.665, 0.1, 0, sx * 0.1)); add(body, mergeG(w), M.paint, 0, 0, 0); }
        if (!TRACK) { const m = V3(sx * 0.3, 1.04, -0.62); add(body, rodG(V3(sx * 0.17, 0.985, -0.7), m, 0.008, 8), M.black, 0, 0, 0); const c = add(body, new THREE.SphereGeometry(0.05, 18, 12), M.gloss, m.x + sx * 0.02, m.y + 0.005, m.z); c.scale.set(1.35, 0.75, 0.5); const gl = add(body, new THREE.CircleGeometry(0.044, 24), M.mirror || (M.mirror = std({ color: 0x8fa4b4, roughness: 0.03, metalness: 1 })), m.x + sx * 0.02, m.y + 0.005, m.z + 0.0255); gl.scale.set(1.35, 0.72, 1); }
      }
      // the belly pan joining them, its keel between the pipes
      add(body, loft([{ z: -0.34, w: 0.06, yb: 0.15, yt: 0.24, n: 2.6 }, { z: -0.24, w: 0.11, yb: 0.115, yt: 0.21, n: 3 }, { z: -0.02, w: 0.13, yb: 0.105, yt: 0.18, n: 3 }, { z: 0.18, w: 0.12, yb: 0.115, yt: 0.17, n: 3 }], 32), M.paint, 0, 0, 0);
      // the screen: a bubble off the nose's brow
      screenS = [{ z: -0.86, w: 0.05, yb: 0.92, yt: 0.945, n: 2.2 }, { z: -0.78, w: 0.115, yb: 0.95, yt: 1.03, n: 2.2 }, { z: -0.68, w: 0.15, yb: 0.97, yt: 1.11, n: 2.2 }, { z: -0.58, w: 0.162, yb: 0.98, yt: 1.165, n: 2.3 }, { z: -0.52, w: 0.16, yb: 0.985, yt: 1.185, n: 2.3 }];
      dash = { parent: body, pos: V3(0, 1.088, -0.605), w: 0.15, h: 0.085, rx: -0.45 };          // (clear of the nose, under the bubble)
      // the tank: broad and high in front, cut in for the knees; the seat, and the tail up to its point
      const tank = [{ z: -0.42, w: 0.1, yb: 0.76, yt: 0.9, n: 2.6 }, { z: -0.36, w: 0.165, yb: 0.72, yt: 0.985, n: 2.6 }, { z: -0.24, w: 0.195, yb: 0.7, yt: 1.02, n: 2.5 }, { z: -0.1, w: 0.18, yb: 0.69, yt: 1.0, n: 2.4 }, { z: 0.02, w: 0.13, yb: 0.69, yt: 0.93, n: 2.4 }, { z: 0.12, w: 0.095, yb: 0.7, yt: 0.855, n: 2.4 }];
      add(body, loft(tank, 40), M.paint, 0, 0, 0); { const h = hbOn(body, V3(0, -1, 0), 0, -0.27); if (h) add(body, mergeG([putN(new THREE.CylinderGeometry(0.042, 0.046, 0.012, 28), h.p, h.n, 0.004), putN(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 6), h.p, h.n, 0.012)]), M.black, 0, 0, 0); }
      add(body, loft([{ z: 0.06, w: 0.085, yb: 0.76, yt: 0.83, n: 3 }, { z: 0.16, w: 0.125, yb: 0.76, yt: 0.835, n: 3 }, { z: 0.3, w: 0.145, yb: 0.77, yt: 0.855, n: 3 }, { z: 0.38, w: 0.13, yb: 0.79, yt: 0.89, n: 3 }], 28), M.seat, 0, 0, 0);
      const tl = [{ z: 0.24, w: 0.12, yb: 0.735, yt: 0.8, n: 2.6 }, { z: 0.36, w: 0.14, yb: 0.77, yt: 0.915, n: 2.6 }, { z: 0.46, w: 0.13, yb: 0.81, yt: 0.955, n: 2.6 }, { z: 0.6, w: 0.095, yb: 0.87, yt: 0.985, n: 2.5 }, { z: 0.74, w: 0.045, yb: 0.935, yt: 1.0, n: 2.4 }, { z: 0.78, w: 0.02, yb: 0.965, yt: 1.0, n: 2.3 }]; add(body, loft(tl, 36), M.paint, 0, 0, 0); tailZ = [0.755, 0.95];
      for (const sx of [-1, 1]) { stripe(sx, [[0.4, 0.88], [0.5, 0.905], [0.6, 0.935], [0.68, 0.96]], 0.004, M.white); add(body, bx(0.02, 0.018, 0.12, 0.006), M.tail, sx * 0.052, 0.935, 0.69, -0.45, -sx * 0.32, 0, false); }
      add(body, bx(0.03, 0.014, 0.02, 0.004), M.tail, 0, 0.956, 0.77, 0, 0, 0, false);
      if (SC) { for (const sx of [-1, 1]) { const h = hbOn(body, V3(0, 0, 1), sx * 0.075, 0.775); if (h) add(body, putN(new THREE.CylinderGeometry(0.02, 0.024, 0.014, 20), h.p, h.n, 0), M.black, 0, 0, 0); } }
    } else {
      const N0 = zF - 0.17;          // (the nose's tip)
      const nose = [[0.05, 0.05, 0.645, 0.715], [0.068, 0.115, 0.625, 0.755], [0.12, 0.162, 0.605, 0.8], [0.24, 0.192, 0.6, 0.835], [0.36, 0.205, 0.61, 0.835], [0.44, 0.2, 0.64, 0.81]].map(([z, w, yb, yt]) => ({ z: N0 + z, w, yb, yt, n: 2.5 })); add(body, loft(nose, 44), M.paint, 0, 0, 0); add(body, rbox(0.33, 0.13, 0.02, 0.03), M.black, 0, 0.72, N0 + 0.446);
      // the flank: from the nose down behind the wheel and under the front of the engine - the engine itself is bare
      const q = (z) => N0 + z, out = (z, y, r) => 0.225 - 0.085 * Math.pow(clamp((0.5 - y) / 0.36, 0, 1), 1.5) - 0.07 * Math.pow(clamp((q(0.3) - z) / 0.25, 0, 1), 1.4) - 0.016 * Math.pow(r, 7);
      for (const sx of [-1, 1]) {
        flank(sx, [[q(0.14), 0.73], [q(0.24), 0.625], [q(0.4), 0.56], [q(0.485), 0.45], [q(0.525), 0.3], [q(0.6), 0.17], [q(0.78), 0.135], [q(0.96), 0.15], [q(0.93), 0.22], [q(0.8), 0.27], [q(0.77), 0.4], [q(0.7), 0.54], [q(0.62), 0.64], [q(0.52), 0.735], [q(0.34), 0.8]], out, M.paint);
        stripe(sx, [[q(0.2), 0.7], [q(0.34), 0.655], [q(0.46), 0.6], [q(0.56), 0.5], [q(0.62), 0.38]], 0.0035, M.steel);
        { const pt = (x, y) => { const h = hbOn(body, V3(0, 0, 1), sx * x, y); return h ? h.p.addScaledVector(h.n, 0.002) : null; }, l = [[0.04, 0.705], [0.08, 0.72], [0.12, 0.745]].map((a) => pt(...a)).filter(Boolean); if (l.length > 2) add(body, wire(l, 0.012, 8, 14), M.gloss, 0, 0, 0); }
      }
      add(body, loft([{ z: q(0.6), w: 0.07, yb: 0.15, yt: 0.22, n: 3 }, { z: q(0.7), w: 0.13, yb: 0.11, yt: 0.18, n: 3 }, { z: q(0.95), w: 0.13, yb: 0.115, yt: 0.17, n: 3 }], 28), M.paint, 0, 0, 0);
      for (const s of [[0.02, 0.66]]) { const h = hbOn(body, V3(0, 0, 1), 0, s[1] + 0.02); if (h) add(body, put(new THREE.SphereGeometry(0.02, 14, 10), h.p.x, h.p.y, h.p.z), M.head, 0, 0, 0, 0, 0, 0, false); }
      screenS = [{ z: q(0.13), w: 0.06, yb: 0.77, yt: 0.8, n: 2.2 }, { z: q(0.2), w: 0.12, yb: 0.79, yt: 0.89, n: 2.2 }, { z: q(0.29), w: 0.15, yb: 0.8, yt: 0.985, n: 2.3 }, { z: q(0.36), w: 0.155, yb: 0.8, yt: 1.045, n: 2.3 }, { z: q(0.4), w: 0.15, yb: 0.8, yt: 1.07, n: 2.3 }];
      dash = { parent: body, pos: V3(0, 0.845, q(0.42)), w: 0.13, h: 0.07, rx: -0.45 };
      const tank = [{ z: -0.46, w: 0.09, yb: 0.72, yt: 0.83, n: 2.8 }, { z: -0.41, w: 0.155, yb: 0.69, yt: 0.905, n: 2.8 }, { z: -0.3, w: 0.18, yb: 0.68, yt: 0.935, n: 2.7 }, { z: -0.16, w: 0.17, yb: 0.67, yt: 0.915, n: 2.6 }, { z: -0.06, w: 0.13, yb: 0.66, yt: 0.83, n: 2.6 }, { z: -0.01, w: 0.09, yb: 0.65, yt: 0.74, n: 2.6 }];
      add(body, loft(tank, 40), M.paint, 0, 0, 0); { const h = hbOn(body, V3(0, -1, 0), 0, -0.3); if (h) add(body, putN(new THREE.CylinderGeometry(0.038, 0.042, 0.014, 28), h.p, h.n, 0.004), M.alu, 0, 0, 0); }
      // the low pad, and the tail: up from behind the rider to a point far out over the tyre
      add(body, loft([{ z: -0.02, w: 0.09, yb: 0.6, yt: 0.65, n: 3.4 }, { z: 0.08, w: 0.135, yb: 0.595, yt: 0.645, n: 3.4 }, { z: 0.3, w: 0.145, yb: 0.6, yt: 0.665, n: 3.4 }], 28), M.seat, 0, 0, 0);
      const e = zR + 0.36, tl = [{ z: 0.26, w: 0.13, yb: 0.6, yt: 0.68, n: 3 }, { z: 0.34, w: 0.155, yb: 0.64, yt: 0.83, n: 2.8 }, { z: 0.44, w: 0.158, yb: 0.69, yt: 0.95, n: 2.7 }, { z: 0.6, w: 0.145, yb: 0.76, yt: 0.99, n: 2.7 }, { z: 0.85, w: 0.118, yb: 0.85, yt: 1.035, n: 2.7 }, { z: 1.08, w: 0.09, yb: 0.935, yt: 1.072, n: 2.7 }, { z: e - 0.04, w: 0.066, yb: 1.01, yt: 1.1, n: 2.8 }, { z: e, w: 0.058, yb: 1.04, yt: 1.1, n: 2.8 }]; add(body, loft(tl, 40), M.paint, 0, 0, 0); tailZ = [e, 1.07];
      for (const sx of [-1, 1]) { stripe(sx, [[0.5, 0.88], [0.7, 0.925], [0.9, 0.97], [1.08, 1.01], [e - 0.08, 1.05]], 0.0035, M.steel); } add(body, bx(0.07, 0.02, 0.01, 0.004), M.tail, 0, 1.07, e + 0.004, 0, 0, 0, false);
      add(body, rbox(0.22, 0.13, 0.03, 0.012), M.seat, 0, 0.74, 0.315, 0.35, 0, 0);
      if (PRO) { for (const sx of [-1, 1]) { add(body, rodG(V3(sx * 0.09, 0.9, 0.62), V3(sx * 0.15, 0.38, 0.27), 0.011, 8), M.black, 0, 0, 0); add(body, rodG(V3(sx * 0.10, 0.82, 0.42), V3(sx * 0.09, 0.9, 0.62), 0.01, 8), M.black, 0, 0, 0); } }
    }
    { const g = loft(screenS, 40); add(body, g, M.screen, 0, 0, 0, 0, 0, 0, false); }
    for (const sx of [-1, 1]) { const sl = new THREE.SpotLight(0xf2f4ff, 0, 70, 0.45, 0.45, 1.4); sl.position.copy(toRoot(V3(sx * 0.05, yH, zF - 0.24))); sl.target.position.copy(toRoot(V3(sx * 0.3, 0, zF - 40))); rootG.add(sl); rootG.add(sl.target); sl.visible = false; spots.push(sl); }

    // ---------------------------------------------------------------- the wheels: one tyre drawn at each axle
    function wheelGeo(g, R, W, rim, isF) {
      // (a round tyre: from edge to edge near enough half a circle, the way a leaned bike's has to be, its sides tucked in to
      // the rim. A drag bike's back one is flatter, a slick the most)
      const hW = W / 2, pw = !DRAG || isF ? 1 : PRO ? 0.5 : 0.72, y0 = rim + (R - rim) * 0.18, up = (b) => y0 + (R - y0) * Math.pow(Math.max(0, Math.cos(b)), pw);
      const pts = [], n = 22; for (let k = 0; k <= 3; k++) pts.push(new THREE.Vector2(rim + (y0 - rim) * k / 3.5, -hW * (0.8 + 0.2 * Math.sin(k / 3.5 * Math.PI / 2))));
      for (let k = 0; k <= n; k++) { const a = (k / n - 0.5) * Math.PI; pts.push(new THREE.Vector2(up(a), Math.sin(a) * hW)); }
      for (let k = 3; k >= 0; k--) pts.push(new THREE.Vector2(pts[k].x, -pts[k].y));
      const carcass = new THREE.LatheGeometry(pts, 64).rotateZ(-Math.PI / 2), stock = [add(g, carcass, M.tyre || (M.tyre = Object.assign(M.rubber.clone(), { side: THREE.DoubleSide })), 0, 0, 0)];
      if (!(TRACK || PRO)) { const c = []; for (let k = 0; k < 22; k++) for (const s of [-1, 1]) { const a = (k + (s > 0 ? 0.5 : 0)) * 2 * Math.PI / 22, p = [0.15, 0.35, 0.55, 0.72].map((t, i) => { const b = t * Math.PI / 2, r = up(b) + 0.0006, an = a + i * 0.045; return V3(s * Math.sin(b) * hW, Math.cos(an) * r, Math.sin(an) * r); }); c.push(wire(p, 0.0022, 4, 8)); } stock.push(add(g, mergeG(c), M.gloss, 0, 0, 0, 0, 0, 0, false)); }
      // knobbies, for the dirt
      const kn = [], N = Math.round(2 * Math.PI * R / 0.05); for (let k = 0; k < N; k++) for (const t of (k & 1 ? [-0.62, -0.2, 0.2, 0.62] : [-0.42, 0, 0.42])) { const b = t * Math.PI / 2, r = up(b) - 0.02, q = new THREE.BoxGeometry(W * 0.15, 0.036, 0.026); q.rotateZ(-b * 0.8); q.translate(Math.sin(b) * hW * 0.92, r, 0); q.rotateX(k * 2 * Math.PI / N); kn.push(q); }
      const lo = carcass.clone(); lo.scale(0.9, 0.955, 0.955); const pkg = [add(g, lo, M.tyre, 0, 0, 0), add(g, mergeG(kn), M.rubber, 0, 0, 0)]; for (const m of pkg) m.visible = false;
      // the rim, five forked spokes, the hub; the discs
      add(g, new THREE.CylinderGeometry(rim, rim, W * 0.74, 48, 1, true).rotateZ(Math.PI / 2), M.blackD, 0, 0, 0);
      const s = [], d = [], a = [], h = []; for (const sx of [-1, 1]) s.push(put(new THREE.TorusGeometry(rim + 0.004, 0.007, 8, 48).rotateY(Math.PI / 2), sx * W * 0.37, 0, 0));
      for (let k = 0; k < 5; k++) for (const f of [-1, 1]) { const A = k * 2 * Math.PI / 5; s.push(rodG(V3(f * 0.012, Math.cos(A) * 0.04, Math.sin(A) * 0.04), V3(f * W * 0.12, Math.cos(A + f * 0.24) * rim, Math.sin(A + f * 0.24) * rim), 0.0115, 8)); }
      s.push(put(cylX(0.045, 0.045, isF ? 0.13 : 0.15, 24), 0, 0, 0)); h.push(put(cylX(0.02, 0.02, isF ? 0.15 : 0.2, 14), 0, 0, 0));
      const rd = isF ? 0.16 : 0.11; for (const x of isF ? [-0.068, 0.068] : [0.075]) { const sh = new THREE.Shape(); sh.absarc(0, 0, rd, 0, Math.PI * 2, false); const o = new THREE.Path(); o.absarc(0, 0, rd * 0.66, 0, Math.PI * 2, true); sh.holes.push(o); for (let k = 0; k < 20; k++) { const p = new THREE.Path(), b = k * Math.PI / 10; p.absarc(Math.cos(b) * rd * (k & 1 ? 0.77 : 0.89), Math.sin(b) * rd * (k & 1 ? 0.77 : 0.89), 0.005, 0, Math.PI * 2, true); sh.holes.push(p); }
        d.push(put(new THREE.ExtrudeGeometry(sh, { depth: 0.005, bevelEnabled: false, curveSegments: 40 }).rotateY(Math.PI / 2), x - 0.0025, 0, 0)); for (let k = 0; k < 6; k++) { const b = k * Math.PI / 3; (DRAG ? h : a).push(rodG(V3(x, Math.cos(b) * 0.035, Math.sin(b) * 0.035), V3(x, Math.cos(b) * rd * 0.72, Math.sin(b) * rd * 0.72), 0.008, 6)); } }
      if (!isF) { const X = -(W / 2 + 0.008); a.push(put(cylX(0.095, 0.095, 0.006, 40), X, 0, 0), put(cylX(0.05, 0.04, -X - 0.07, 24), (X - 0.07) / 2, 0, 0)); }
      add(g, mergeG(s), M.black, 0, 0, 0); add(g, mergeG(d), M.disc, 0, 0, 0); if (a.length) add(g, mergeG(a), DRAG ? M.alu : M.gold, 0, 0, 0); add(g, mergeG(h), M.alu, 0, 0, 0);
      return { stock, pkg };
    }
    const wheels = [];
    for (let i = 0; i < 4; i++) {
      const F = i < 2, left = (i & 1) === 0, side = left ? -1 : 1, corner = new THREE.Group(); corner.position.set(side * 0.01, (F ? RF : RR) - cgH, F ? -opts.cgToFront : opts.cgToRear); rootG.add(corner);
      const flip = new THREE.Group(); corner.add(flip); const spin = new THREE.Group(); spin.position.x = -side * 0.01; flip.add(spin);
      const T = left ? wheelGeo(spin, F ? RF : RR, F ? WF : WR, F ? 0.218 : 0.222, F) : { stock: [], pkg: [] };
      wheels.push({ corner, flip, spin, left: false, front: F, side, stock: T.stock, pkg: T.pkg });
    }
    // the swingarm: pivots in the frame and follows the back axle; the chain round its two sprockets
    const swing = new THREE.Group(); swing.position.copy(pivot); body.add(swing);
    const ay = RR - pivot.y, az = zR - pivot.z, swLen = Math.hypot(ay, az), swAng = Math.atan2(ay, az), arm = WR / 2 + 0.036;
    { const b = [], a = [], c = [], x0 = 0.1; for (const sx of [-1, 1]) {
        const P = (t, h) => V3(sx * (x0 + (arm - x0) * Math.min(1, t * 1.6)), ay * t + h, az * t), bar = (t0, t1, h0, h1, w) => { const p = P(t0, 0), q = P(t1, 0), l = p.distanceTo(q), g = bx(w, (h0 + h1) / 2, l + 0.01, 0.01), m = put(g, 0, 0, 0); m.lookAt ? 0 : 0; const o = new THREE.Object3D(); o.position.copy(p).lerp(q, 0.5); o.lookAt(q); o.updateMatrix(); m.applyMatrix4(o.matrix); return m; };
        b.push(bar(0, 0.62, 0.1, 0.085, 0.034), bar(0.6, 0.94, 0.08, 0.06, 0.032)); a.push(put(bx(0.012, DRAG ? 0.075 : 0.06, DRAG ? 0.17 : 0.11, 0.006), sx * (arm + 0.014), ay, az - 0.01)); c.push(put(cylX(0.02, 0.02, 0.02, 6), sx * (arm + 0.026), ay, az)); if (DRAG) for (const z of [-0.06, 0.035]) c.push(put(cylX(0.016, 0.016, 0.004, 18), sx * (arm + 0.0205), ay, az + z));
        if (DRAG) { a.push(rodG(P(0.18, -0.08), P(0.86, -0.03), 0.01, 10)); b.push(rodG(P(0.18, -0.08), P(0.1, -0.02), 0.012, 8)); }
      }
      b.push(put(bx(0.2, 0.07, 0.07, 0.015), 0, ay * 0.2, az * 0.2), put(bx(0.05, 0.08, 0.1, 0.01), 0.075 + 0.0, ay + 0.02 + 0.09, az - 0.05)); add(swing, mergeG(b), M.black, 0, 0, 0); add(swing, mergeG(a), M.alu, 0, 0, 0); add(swing, mergeG(c), DRAG ? M.black : M.steel, 0, 0, 0);
      const p = [], r0 = 0.036, r1 = 0.097, sl = Math.asin((r1 - r0) / swLen); for (let k = 0; k <= 8; k++) { const t = Math.PI / 2 + sl + (Math.PI - 2 * sl) * k / 8; p.push(V3(0, Math.sin(t) * r0, Math.cos(t) * r0)); } for (let k = 0; k <= 14; k++) { const t = -Math.PI / 2 - sl + (Math.PI + 2 * sl) * k / 14; p.push(V3(0, Math.sin(t) * r1, swLen + Math.cos(t) * r1)); }
      const ch = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true, 'catmullrom', 0.1), 90, 0.0065, 6, true); add(swing, mergeG([put(ch, -(WR / 2 + 0.008), 0, 0, -swAng), put(cylX(0.034, 0.034, 0.01, 18), -(WR / 2 + 0.008), 0, 0)]), DRAG ? M.steel : M.gold, 0, 0, 0);
      // (the back tyre's guard: a blade over the top of its front, from just above the swingarm back to the top, on a stay from each arm. Room under it for knobs)
      if (!DRAG) { const N = 22, J = 8, pos = [], idx = [], a0 = 0.34, a1 = 1.62, rg = RR + 0.036, P2 = (a, q) => { const e = Math.min(1, (a - a0) / 0.2, (a1 - a) / 0.3), r = rg - 0.05 * Math.pow(Math.abs(q), 2.4); return V3(q * WR / 2 * (0.72 + 0.28 * Math.sqrt(Math.max(0, e))), ay + Math.sin(a) * r, az - Math.cos(a) * r); };
        for (let i = 0; i <= N; i++) for (let j = 0; j <= J; j++) pos.push(...P2(a0 + (a1 - a0) * i / N, j / J * 2 - 1).toArray());
        for (let i = 0; i < N; i++) for (let j = 0; j < J; j++) { const a = i * (J + 1) + j, b1 = a + 1, c1 = a + J + 1; idx.push(a, b1, c1, b1, c1 + 1, c1); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(swing, g, M.blackD, 0, 0, 0);
        add(swing, mergeG([-1, 1].flatMap((sx) => [0.5, 0.85].map((a, k) => rodG(V3(sx * arm, ay * (0.42 + 0.2 * k) + 0.03, az * (0.42 + 0.2 * k)), P2(a, sx * 0.97), 0.006, 8)))), M.black, 0, 0, 0); } }

    // ---------------------------------------------------------------- the rider, lying along the tank
    const rider = new THREE.Group(); body.add(rider); rider.userData.person = true;
    const hip = DRAG ? V3(0, 0.75, 0.2) : V3(0, 0.935, 0.27), LEAN = DRAG ? 1.2 : 1.27, up2 = (h, f) => V3(0, hip.y + h * Math.cos(LEAN) + f * Math.sin(LEAN), hip.z - h * Math.sin(LEAN) + f * Math.cos(LEAN));   // (h up the spine, f out of the back)
    { const T = [[-0.07, 0.15, 0.09, 0.13], [0.1, 0.15, 0.09, 0.11], [0.28, 0.17, 0.1, 0.105], [0.42, 0.2, 0.09, 0.11], [0.5, 0.185, 0.07, 0.1], [0.56, 0.08, 0.05, 0.06]], g = loft(T.map(([h, w, dF, dB]) => ({ z: h, w, yb: -dB, yt: dF, n: 2.6 })), 30); g.rotateX(-Math.PI / 2); const t = new THREE.Group(); t.position.copy(hip); t.rotation.x = -LEAN; rider.add(t); add(t, g, M.suit, 0, 0, 0);
      // (the aero hump, the coloured yoke across the shoulders and the panels down the ribs, the zip)
      const hump = new THREE.SphereGeometry(1, 20, 14); hump.scale(0.085, 0.16, 0.075); add(t, hump, M.panel, 0, 0.4, 0.09); add(t, loft([[0.33, 0.186, 0.098, 0.112], [0.42, 0.205, 0.094, 0.114], [0.49, 0.19, 0.075, 0.104]].map(([h, w, dF, dB]) => ({ z: h, w, yb: -dB, yt: dF, n: 2.6 })), 30).rotateX(-Math.PI / 2), M.panel, 0, 0, 0);
      for (const sx of [-1, 1]) add(t, rbox(0.012, 0.22, 0.09, 0.005), M.panel, sx * 0.158, 0.17, 0, 0, 0, -sx * 0.07); }
    const hd = up2(0.66, DRAG ? 0.05 : 0.045);
    { const h = new THREE.Group(); h.position.copy(hd); h.rotation.x = -0.12; rider.add(h); add(h, new THREE.SphereGeometry(0.135, 30, 20), M.helmet, 0, 0, 0).scale.set(0.94, 1, 1.1); add(h, new THREE.SphereGeometry(0.1382, 26, 12, -Math.PI / 2 - 0.95, 1.9, 1.15, 0.55), M.visor, 0, 0, 0, 0, 0, 0, false).scale.set(0.94, 1, 1.1);
      add(h, new THREE.TorusGeometry(0.1, 0.022, 8, 22, Math.PI).rotateX(-Math.PI / 2).scale(0.96, 1.7, 1.2), M.helmet, 0, -0.07, -0.006); const sp = new THREE.SphereGeometry(1, 16, 10); sp.scale(0.05, 0.03, 0.09); add(h, sp, M.gloss, 0, 0.075, 0.115, -0.5, 0, 0); add(h, new THREE.TorusGeometry(0.1355, 0.004, 6, 40).rotateY(Math.PI / 2).scale(1, 1, 1.1), M.white, 0, 0, 0, 0, 0, 0, false);
      add(rider, new THREE.CylinderGeometry(0.055, 0.07, 0.12, 14), M.suit, ...up2(0.57, 0.01).toArray(), -LEAN * 0.7, 0, 0); }
    for (const sx of [-1, 1]) { const sh = up2(0.47, 0.0).add(V3(sx * 0.19, 0, 0)), hand = grip(sx).add(head); add(rider, new THREE.SphereGeometry(0.062, 14, 10), M.panel, sh.x, sh.y, sh.z); limb(rider, sh, hand, 0.29, 0.27, V3(sx * 1, -0.35, 0.35), 0.052, 0.045, 0.037, M.suit); add(rider, rbox(0.075, 0.06, 0.1, 0.022), M.black, hand.x, hand.y, hand.z); }
    const legs = (down) => { const g = new THREE.Group(); rider.add(g);
      for (const sx of [-1, 1]) { const put1 = down && sx < 0, hp = V3(sx * 0.1, hip.y - 0.02, hip.z), ank = put1 ? V3(sx * (DRAG ? 0.42 : 0.33), 0.1, hip.z - 0.05) : V3(sx * 0.215, pegY + 0.075, pegZ + 0.05);
        limb(g, hp, ank, 0.43, 0.42, put1 ? V3(sx * 0.8, 0.3, -1) : V3(sx * (DRAG ? 0.45 : 0.5), 0.1, -1), 0.08, 0.06, 0.045, M.suit); const bt = add(g, rbox(0.085, 0.09, 0.26, 0.032), M.black, ank.x, ank.y - 0.05, ank.z - 0.055); if (!put1) bt.rotation.x = -0.35;
        const kn = add(g, new THREE.SphereGeometry(0.05, 12, 8), M.panel, 0, 0, 0); { const d = ank.clone().sub(hp), l = Math.min(d.length(), 0.849), u = d.normalize(), x = (0.43 * 0.43 - 0.42 * 0.42 + l * l) / (2 * l), q = Math.sqrt(Math.max(0, 0.43 * 0.43 - x * x)), po = put1 ? V3(sx * 0.8, 0.3, -1) : V3(sx * (DRAG ? 0.45 : 0.5), 0.1, -1), pp = po.sub(u.clone().multiplyScalar(po.dot(u))).normalize(); kn.position.copy(hp).addScaledVector(u, x).addScaledVector(pp, q + 0.022).add(V3(sx * 0.02, 0, 0)); } }
      return g; };
    const legsRide = legs(false), legsDown = legs(true); legsDown.visible = false;
    const eye = toRoot(V3(hd.x, hd.y + 0.05, hd.z + 0.03));

    // ---------------------------------------------------------------- the dash: a colour screen behind the windscreen
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const cTex = new THREE.CanvasTexture(cv); cTex.colorSpace = THREE.SRGBColorSpace, void 0;
    { const g = new THREE.Group(); g.position.copy(dash.pos); g.rotation.x = dash.rx; dash.parent.add(g); add(g, rbox(dash.w + 0.022, dash.h + 0.02, 0.02, 0.008), M.black, 0, 0, -0.0115); add(g, new THREE.PlaneGeometry(dash.w, dash.h), new THREE.MeshBasicMaterial({ map: cTex, toneMapped: false }), 0, 0, 0.0005, 0, 0, 0, false); add(g, rbox(0.03, 0.09, 0.03, 0.006), M.black, 0, -0.06, -0.03); }
    const cg = cv.getContext('2d', { willReadFrequently: true });
    function drawCluster(t) {
      cg.fillStyle = '#07090b'; cg.fillRect(0, 0, 512, 256); const r = clamp(t.rpm / (t.redline || 14000), 0, 1.08);
      for (let k = 0; k < 24; k++) { const on = r > (k + 0.5) / 24, h = 26 + 34 * Math.pow(k / 23, 1.6); cg.fillStyle = on ? (k < 16 ? '#e8f0f4' : k < 21 ? '#ffd21a' : '#ff2a1a') : '#1b1f22'; cg.fillRect(14 + k * 20.3, 74 - h, 16, h); }
      cg.fillStyle = '#ffffff'; cg.font = 'bold 150px Arial'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText(t.gear.replace(/^[DM](?=\d)/, '') || 'N', 256, 170);
      cg.font = 'bold 74px Arial'; cg.textAlign = 'left'; cg.fillText(String(Math.round(t.speedMph)), 16, 150); cg.font = 'bold 28px Arial'; cg.fillStyle = '#8fb2c6'; cg.fillText('MPH', 20, 206); cg.textAlign = 'right'; cg.fillText(Math.round(t.rpm) + ' RPM', 498, 150); cTex.needsUpdate = true;
    }

    // ---------------------------------------------------------------- per frame (as bike.js has it)
    const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), AX = at(0, RF, zF);
    function afterWheels() {
      _q.setFromAxisAngle(axis, Math.atan(Math.tan(wheels[0].corner.rotation.y) / Math.cos(RAKE))); front.quaternion.copy(_q);
      const dF = wheels[0].corner.position.y - (RF - cgH), dR = wheels[2].corner.position.y - (RR - cgH);
      slide.position.set(0, dF, dF * Math.tan(RAKE)); swing.rotation.x = -(Math.asin(clamp((RR - pivot.y + dR) / swLen, -1, 1)) - swAng);
      _a.copy(AX).add(_b.set(0, dF, dF * Math.tan(RAKE))); _b.copy(_a).applyQuaternion(_q).sub(_a); _b.z += dF * Math.tan(RAKE);
      for (const w of [wheels[0], wheels[1]]) { w.corner.quaternion.copy(_q); w.corner.position.add(_b); }
    }
    function setRider(speed) { const down = Math.abs(speed) < 1.2; legsRide.visible = !down; legsDown.visible = down; }
    function setPaint(name) { const c = PAINTS[name]; if (c === undefined) return; for (const m of [M.paint, DRAG ? M.panel : M.suit, M.helmet]) m.color.setHex(c); }
    function setLights(o) { M.tail.emissiveIntensity = o.brake ? 4 : (o.headlights ? 1.4 : 0.4); M.head.emissiveIntensity = o.headlights ? 3.5 : 1.4; for (const s of spots) { s.visible = !!o.headlights; s.intensity = o.headlights ? 160 : 0; } }
    function setInteriorVisible(v, cockpit) { rider.visible = !cockpit; M.screen.opacity = cockpit ? 0.16 : DRAG ? 0.82 : 0.42; }
    const noop = () => {};
    return {
      root: rootG, model, exterior: model, interior: model, wheels, steerWheel: SW, eye, exhaustTips: tips, materials: M, headlights: spots, tailLens: [], mirrors: [],
      setPaint, setLights, setInteriorVisible,
      setTires(f, r) { const T = (root.HCVehicle && root.HCVehicle.TIRES) || {}; for (const w of wheels) { const n = w.front ? f : r, on = n === 'ccKnob', r0 = w.front ? RF : RR; for (const m of w.stock) m.visible = !on; for (const m of w.pkg) m.visible = on; w.spin.scale.setScalar(((T[n] && T[n].radius) || r0) / r0); } },
      setTransmission: noop, drawCluster, drawScreen: noop, setChute: noop, afterWheels, setRider, variant: 'bike', cls: VER, hugged: !DRAG,          // (hugged: a guard close over the back tyre, no room for a wider one)
     
    };
  }
  root.HCSportBike = { build };
})(typeof self !== 'undefined' ? self : this);
