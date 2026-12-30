/* Hellcat Drive — procedural main battle tank, built like an M1A2 Abrams: the long, low hull with its shallow upper
   glacis, armoured side skirts over seven dual road wheels a side, the drive sprocket at the back and the idler at the
   front, rubber-padded tracks that run at each track's own speed (the physics drives them apart to steer); the flat-
   faced turret with the bustle rack behind, the commander's cupola with a .50 cal, the loader's M240, the gunner's
   sight and the commander's viewer on the roof, smoke dischargers on the cheeks, and the 120 mm gun with its thermal
   sleeve and fume extractor. Three-tone camouflage laid on in the tank's own space (the paint color is its base
   tone). setTurret(yaw, elevation): the game turns the turret and lifts the gun - it follows where you look.
   Model space: origin on the ground under the wheelbase centre, +X right, +Y up, forward = -Z.
   Returns the same interface as HCCarModel.build, plus afterWheels() and setTurret(). */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  function build(THREE, opts) {
    opts = opts || {};
    const cgH = opts.cgHeight || 1.15, zOff = opts.zOff || 0;
    const cgToFront = opts.cgToFront || 1.2, cgToRear = opts.cgToRear || 1.2;
    const trackX = (opts.trackF || 2.95) / 2, RW = opts.wheelRadius || 0.36;
    const PAINTS = (root.HCCarModel && root.HCCarModel.PAINTS) || {};
    const rootG = new THREE.Group(); rootG.name = 'tank';
    const model = new THREE.Group(); model.position.set(0, -cgH, zOff); rootG.add(model);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const toRoot = (v) => v.clone().add(V3(0, -cgH, zOff));
    const add = (parent, geo, mat, x, y, z, rx, ry, rz, cast) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
      m.castShadow = cast !== false; m.receiveShadow = true;
      parent.add(m); return m;
    };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const cylX = (r0, r1, len, seg) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24); g.rotateZ(Math.PI / 2); return g; };
    const cylZ = (r0, r1, len, seg) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24); g.rotateX(Math.PI / 2); return g; };
    const tubeAB = (parent, a, b, r, mat, seg) => {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      const m = add(parent, new THREE.CylinderGeometry(r, r, len, seg || 8), mat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      return m;
    };
    // (small parts laid out one by one, then drawn as one mesh: geo at x, y, z, turned rx, ry, rz; putN: stood up along a normal)
    const put = (geo, x, y, z, rx, ry, rz) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(1, 1, 1))); return g; };
    const putN = (geo, p, n, off) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(new THREE.Matrix4().compose(p.clone().addScaledVector(n, off || 0), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n), new THREE.Vector3(1, 1, 1))); return g; };
    const rodG = (a, b, r, seg) => { const d = b.clone().sub(a), l = d.length(); return putN(new THREE.CylinderGeometry(r, r, l, seg || 8), a.clone().add(b).multiplyScalar(0.5), d.normalize()); };
    const wire = (pts, r, seg, n, shut) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, !!shut), n || pts.length * 5, r, seg || 6, !!shut));
    const bx = (w, h, d, r) => { r = Math.max(0.0015, Math.min(r, w / 2 - 5e-4, h / 2 - 5e-4, d / 2 - 5e-4)); const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(-a, b); s.lineTo(a, b); s.lineTo(a, -b); s.lineTo(-a, -b); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-3, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -(d - 2 * r) / 2); return g; };
    function mergeG(list) { const gs = list.map((g) => (g.index ? g.toNonIndexed() : g)); let n = 0; for (const g of gs) n += g.attributes.position.count; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0; for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
      const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return m; }
    // a (z, y) side profile extruded across the tank, w wide, centred on x
    function profile(pts, w) {
      const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
      const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
      g.rotateY(-Math.PI / 2); g.translate(w / 2, 0, 0);
      return g;
    }
    // a prism from a convex outline at the bottom and another at the top (both [x, z], the same count), heights y0 / y1
    function prism(bot, top, y0, y1) {
      const n = bot.length, pos = [];
      const B = bot.map(([x, z]) => [x, y0, z]), T = top.map(([x, z]) => [x, y1, z]);
      const tri = (a, b, c) => pos.push(...a, ...b, ...c);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(B[i], T[j], B[j]); tri(B[i], T[i], T[j]); }
      for (let i = 1; i < n - 1; i++) { tri(T[0], T[i + 1], T[i]); tri(B[0], B[i], B[i + 1]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      return g;
    }

    // ---------------------------------------------------------------- materials
    // camouflage: the base tone (the paint) with brown and black-green blobs, laid on in the hull's (or the turret's)
    // own space, so it stays put on the armour as the tank drives and the turret turns
    const base = PAINTS[opts.paint] !== undefined ? PAINTS[opts.paint] : 0xbfa07e;
    const hullInv = { value: new THREE.Matrix4() }, turInv = { value: new THREE.Matrix4() };
    function camoMat(inv, rough) {
      const m = new THREE.MeshStandardMaterial({ color: base, roughness: rough || 0.82, metalness: 0.06 });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uInv = inv; sh.uniforms.uBrown = { value: new THREE.Color(0x5e412a) }; sh.uniforms.uDark = { value: new THREE.Color(0x23281d) };
        sh.vertexShader = 'uniform mat4 uInv;\nvarying vec3 vCamo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCamo = (uInv * modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = 'uniform vec3 uBrown;\nuniform vec3 uDark;\nvarying vec3 vCamo;\n'
          + 'float cH(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }\n'
          + 'float cN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);\n'
          + '  return mix(mix(mix(cH(i), cH(i + vec3(1, 0, 0)), f.x), mix(cH(i + vec3(0, 1, 0)), cH(i + vec3(1, 1, 0)), f.x), f.y),\n'
          + '             mix(mix(cH(i + vec3(0, 0, 1)), cH(i + vec3(1, 0, 1)), f.x), mix(cH(i + vec3(0, 1, 1)), cH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }\n'
          + 'float cF(vec3 p) { return cN(p) * 0.62 + cN(p * 2.3) * 0.28 + cN(p * 5.1) * 0.1; }\n'
          + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n'
            + '  float ca = cF(vCamo * 0.75), cb = cF(vCamo * 0.75 + vec3(17.3, 5.1, 9.7));\n'
            + '  diffuseColor.rgb = mix(diffuseColor.rgb, uBrown, smoothstep(0.55, 0.57, ca));\n'
            + '  diffuseColor.rgb = mix(diffuseColor.rgb, uDark, smoothstep(0.6, 0.62, cb));');
      };
      return m;
    }
    const M = {};
    M.hull = camoMat(hullInv); M.tur = camoMat(turInv); M.paint = M.hull;
    M.dark = new THREE.MeshStandardMaterial({ color: 0x1c1d1a, roughness: 0.7, metalness: 0.3 });
    M.rubber = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.92 });
    M.wheel = new THREE.MeshStandardMaterial({ color: 0x4a4d3c, roughness: 0.6, metalness: 0.3 });
    M.steel = new THREE.MeshStandardMaterial({ color: 0x3e4040, roughness: 0.5, metalness: 0.7 });
    M.gun = new THREE.MeshStandardMaterial({ color: 0x1a1b1c, roughness: 0.45, metalness: 0.6 });
    M.glass = new THREE.MeshStandardMaterial({ color: 0x0c1418, roughness: 0.05, metalness: 0.8 });
    M.grille = new THREE.MeshStandardMaterial({ map: (() => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
      g.fillStyle = '#121312'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#3a3c36'; for (let y = 0; y < 64; y += 8) g.fillRect(0, y, 64, 3);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 6); return t; })(), roughness: 0.7, metalness: 0.4 });
    M.head = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.2 });
    M.tail = new THREE.MeshStandardMaterial({ color: 0x5a0808, emissive: 0xff1a10, emissiveIntensity: 0.4, roughness: 0.3 });
    M.suit = new THREE.MeshStandardMaterial({ color: 0x6b6247, roughness: 0.85 });
    M.helmet = new THREE.MeshStandardMaterial({ color: 0x5b5a3e, roughness: 0.7 });
    M.skin = new THREE.MeshStandardMaterial({ color: 0xc89478, roughness: 0.6 });
    // the track links: steel shoes, a rubber pad down each, the end connectors - or, with the off-road package's pads
    // off (grouser), the bare shoes: worn bright steel with a raised grouser bar across each
    function trackTex(grouser) {
      const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
      // (u runs along the track - one link a tile - v across it)
      g.fillStyle = grouser ? '#3e4042' : '#2a2c2e'; g.fillRect(0, 0, 64, 128);
      g.fillStyle = '#0e0f10'; g.fillRect(0, 0, 6, 128);
      if (grouser) {
        g.fillStyle = '#16171a'; g.fillRect(30, 7, 8, 114);
        g.fillStyle = '#8c9096'; g.fillRect(22, 7, 8, 114);
        g.fillStyle = '#5c5f64'; g.fillRect(12, 7, 10, 114); g.fillRect(40, 7, 18, 114);
      } else { g.fillStyle = '#18191a'; g.fillRect(12, 10, 46, 50); g.fillRect(12, 68, 46, 50); }
      g.fillStyle = '#50535a'; g.fillRect(0, 0, 64, 7); g.fillRect(0, 121, 64, 7); g.fillRect(0, 60, 64, 8);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    }

    const body = new THREE.Group(); model.add(body);
    const tips = [], spots = [];

    // ---------------------------------------------------------------- the hull
    // (between the tracks: the lower hull, its lower glacis down to the belly; over them: the upper hull and fenders, the
    // long shallow upper glacis, the vertical rear with its exhaust grille)
    add(body, profile([[-3.35, 0.5], [3.72, 0.5], [3.95, 0.62], [3.95, 1.1], [-3.95, 1.1], [-3.95, 1.02]], 2.24), M.hull, 0, 0, 0);
    add(body, profile([[-3.95, 1.1], [3.95, 1.1], [3.95, 1.46], [-2.3, 1.46], [-3.95, 1.2]], 3.5), M.hull, 0, 0, 0);
    // the engine deck grilles, the rear grille, the driver's hatch and periscopes
    add(body, box(2.0, 0.02, 1.9), M.grille, 0, 1.47, 2.7);
    add(body, box(1.2, 0.02, 0.7), M.grille, 0, 1.47, 1.35);
    add(body, box(2.0, 0.6, 0.02), M.grille, 0, 1.05, 3.96);
    add(body, cylX(0.34, 0.34, 0.04, 24), M.hull, 0, 1.47, -2.55, 0, 0, Math.PI / 2);
    { const g = [], k = []; for (const dx of [-0.2, 0, 0.2]) { const z = -2.86 + Math.abs(dx) * 0.25; g.push(put(box(0.14, 0.08, 0.1), dx, 1.51, z, 0, -dx * 1.2)); const e = box(0.12, 0.05, 0.005); e.translate(0, 0.005, -0.051); k.push(put(e, dx, 1.51, z, 0, -dx * 1.2)); } add(body, mergeG(g), M.dark, 0, 0, 0); add(body, mergeG(k), M.glass, 0, 0, 0, 0, 0, 0, false); }
    // fenders' front lights and the rear lights, tow shackles, the rear stowage
    for (const sx of [-1, 1]) {
      const hl = add(body, box(0.26, 0.14, 0.12), M.dark, sx * 1.52, 1.23, -3.86);
      add(hl, new THREE.CircleGeometry(0.045, 16), M.head, sx * 0.06, 0.01, -0.061, 0, Math.PI, 0); add(hl, new THREE.CircleGeometry(0.03, 12), M.head, -sx * 0.07, 0.01, -0.061, 0, Math.PI, 0);
      add(body, box(0.2, 0.12, 0.06), M.dark, sx * 1.52, 1.34, 3.97); add(body, box(0.16, 0.06, 0.01), M.tail, sx * 1.52, 1.34, 4.0, 0, 0, 0, false);
      add(body, box(0.5, 0.36, 0.5), M.hull, sx * 1.45, 1.64, 3.2);
    }
    // the towing gear: a lug welded to the lower glacis each side and to the rear plate, a bow shackle pinned through it,
    // the pintle hook between the rear two (the front shackles were rings hanging in the air ahead of the nose)
    { const lug = [], sh = [], bow = (x, y, z) => { sh.push(put(cylX(0.019, 0.019, 0.17, 7), x, y, z), put(cylX(0.032, 0.032, 0.022, 6), x + 0.09, y, z), put(new THREE.TorusGeometry(0.058, 0.018, 6, 10, Math.PI), x, y - 0.075, z, 0, 0, Math.PI)); for (const s of [-1, 1]) sh.push(put(new THREE.CylinderGeometry(0.018, 0.018, 0.075, 7), x + s * 0.058, y - 0.037, z), put(cylX(0.034, 0.034, 0.03, 8), x + s * 0.058, y, z)); };
      for (const sx of [-1, 1]) { lug.push(put(bx(0.055, 0.15, 0.28, 0.012), sx * 0.85, 0.84, -3.77), put(bx(0.055, 0.15, 0.14, 0.012), sx * 0.85, 0.7, 4.0)); bow(sx * 0.85, 0.83, -3.86); bow(sx * 0.85, 0.69, 4.03); }
      lug.push(put(bx(0.26, 0.2, 0.03, 0.006), 0, 0.71, 3.962)); sh.push(put(cylZ(0.04, 0.045, 0.09, 14), 0, 0.7, 4.0), put(new THREE.TorusGeometry(0.05, 0.02, 8, 16, Math.PI * 1.55), 0, 0.72, 4.085, 0, Math.PI / 2, 0)); for (const x of [-0.1, 0.1]) for (const y of [0.64, 0.78]) sh.push(put(cylZ(0.014, 0.014, 0.014, 6), x, y, 3.98));
      add(body, mergeG(lug), M.hull, 0, 0, 0); add(body, mergeG(sh), M.steel, 0, 0, 0); }
    // the bars bent over each headlamp, off the nose and back down onto the glacis; the bars over the tail lamps; the lamps'
    // bezels; the mud flaps behind the tracks with their clamping strips; the infantry phone's box on the rear plate
    { const g = [], k = [], fl = [], ph = [], gy = (z) => 1.2 + 0.1576 * (z + 3.95); for (const sx of [-1, 1]) { for (const dx of [-0.145, 0, 0.145]) g.push(wire([V3(sx * 1.52 + dx, 1.17, -3.955), V3(sx * 1.52 + dx, 1.25, -3.985), V3(sx * 1.52 + dx, 1.335, -3.95), V3(sx * 1.52 + dx, 1.34, -3.84), V3(sx * 1.52 + dx, 1.3, -3.74), V3(sx * 1.52 + dx, gy(-3.7) - 0.005, -3.7)], 0.0085, 5, 12)); g.push(rodG(V3(sx * 1.52 - 0.145, 1.338, -3.9), V3(sx * 1.52 + 0.145, 1.338, -3.9), 0.0075, 6));
        k.push(put(new THREE.TorusGeometry(0.046, 0.006, 6, 18), sx * 1.58, 1.24, -3.922), put(new THREE.TorusGeometry(0.031, 0.005, 6, 16), sx * 1.45, 1.24, -3.922)); for (const x of [-0.05, 0.05]) g.push(wire([V3(sx * 1.52 + x, 1.405, 3.945), V3(sx * 1.52 + x, 1.4, 4.02), V3(sx * 1.52 + x, 1.28, 4.02), V3(sx * 1.52 + x, 1.275, 3.945)], 0.007, 4, 8));
        fl.push(put(bx(0.6, 0.42, 0.016, 0.005), sx * 1.475, 0.92, 3.9, 0.05)); g.push(put(bx(0.62, 0.05, 0.014, 0.004), sx * 1.475, 1.085, 3.918)); for (let q = -2; q <= 2; q++) g.push(put(cylZ(0.012, 0.012, 0.014, 6), sx * 1.475 + q * 0.13, 1.085, 3.931)); }
      ph.push(put(bx(0.2, 0.25, 0.1, 0.012), 1.25, 1.275, 3.995), put(bx(0.18, 0.012, 0.106, 0.003), 1.25, 1.35, 3.997)); g.push(wire([V3(1.2, 1.25, 4.04), V3(1.2, 1.25, 4.075), V3(1.3, 1.25, 4.075), V3(1.3, 1.25, 4.04)], 0.007, 5, 12));
      add(body, mergeG(g), M.dark, 0, 0, 0); add(body, mergeG(k), M.steel, 0, 0, 0, 0, 0, 0, false); add(body, mergeG(fl), M.rubber, 0, 0, 0); add(body, mergeG(ph), M.hull, 0, 0, 0); }
    // the engine deck: the grille doors' frames with their lift handles and hinges; the rear grille's slats in their frame;
    // the stowage boxes' lids, latches and hinges; the fuel fillers ahead of the turret; the hatch's hinge arm and handle
    { const h = [], d = []; for (const x of [-1.02, -0.34, 0.34, 1.02]) h.push(put(bx(0.05, 0.026, 1.94, 0.005), x, 1.476, 2.7)); for (const z of [1.94, 2.7, 3.66]) h.push(put(bx(2.08, 0.026, 0.05, 0.005), 0, 1.476, z)); for (const x of [-0.68, 0, 0.68]) d.push(wire([V3(x - 0.08, 1.48, 3.56), V3(x - 0.07, 1.525, 3.56), V3(x + 0.07, 1.525, 3.56), V3(x + 0.08, 1.48, 3.56)], 0.009, 5, 8)); for (const x of [-0.85, -0.5, -0.17, 0.17, 0.5, 0.85]) d.push(put(cylX(0.016, 0.016, 0.09, 8), x, 1.492, 2.7));
      for (let k = 0; k < 9; k++) h.push(put(bx(1.98, 0.012, 0.06, 0.003), 0, 0.79 + k * 0.065, 3.985, 0.5)); for (const x of [-1.0, -0.5, 0, 0.5, 1.0]) h.push(put(bx(0.035, 0.63, 0.05, 0.005), x, 1.05, 3.982)); for (const y of [0.745, 1.355]) h.push(put(bx(2.05, 0.04, 0.06, 0.006), 0, y, 3.975));
      for (const sx of [-1, 1]) { h.push(put(bx(0.53, 0.05, 0.53, 0.01), sx * 1.45, 1.815, 3.2)); for (const x of [-0.13, 0.13]) { d.push(put(bx(0.045, 0.1, 0.02, 0.004), sx * 1.45 + x, 1.775, 3.462), put(cylX(0.013, 0.013, 0.05, 8), sx * 1.45 + x, 1.735, 3.468)); } d.push(wire([V3(sx * 1.705, 1.7, 3.1), V3(sx * 1.745, 1.7, 3.12), V3(sx * 1.745, 1.7, 3.28), V3(sx * 1.705, 1.7, 3.3)], 0.009, 5, 8));
        h.push(put(new THREE.CylinderGeometry(0.1, 0.105, 0.02, 22), sx * 1.36, 1.468, -2.14)); d.push(put(bx(0.07, 0.014, 0.05, 0.004), sx * 1.25, 1.474, -2.14), put(bx(0.05, 0.012, 0.018, 0.003), sx * 1.4, 1.482, -2.14)); }
      add(body, mergeG(h), M.hull, 0, 0, 0); add(body, mergeG(d), M.dark, 0, 0, 0); }
    // the pioneer tools strapped down behind the turret on the left - a shovel and an axe, clear of the bustle's swing (they
    // were under the turret, out of sight); three spare track shoes in their bar on the right
    { const wd = [], st = [], rb = [], sp = [], dk = 1.46; wd.push(rodG(V3(-1.3, dk + 0.035, 2.16), V3(-1.3, dk + 0.032, 2.66), 0.017, 8), wire([V3(-1.3, dk + 0.035, 2.17), V3(-1.355, dk + 0.035, 2.12), V3(-1.355, dk + 0.035, 2.075), V3(-1.245, dk + 0.035, 2.075), V3(-1.245, dk + 0.035, 2.12), V3(-1.3, dk + 0.035, 2.17)], 0.012, 6, 20), rodG(V3(-1.52, dk + 0.032, 2.1), V3(-1.5, dk + 0.03, 2.82), 0.017, 8));
      st.push(rodG(V3(-1.3, dk + 0.032, 2.6), V3(-1.3, dk + 0.026, 2.74), 0.021, 8), put(bx(0.18, 0.01, 0.2, 0.003), -1.3, dk + 0.018, 2.81), put(bx(0.19, 0.045, 0.06, 0.008), -1.53, dk + 0.03, 2.8), put(bx(0.03, 0.03, 0.12, 0.004), -1.615, dk + 0.028, 2.8)); for (const z of [2.3, 2.56]) { sp.push(put(bx(0.38, 0.008, 0.034, 0.002), -1.41, dk + 0.056, z)); for (const x of [-1.6, -1.41, -1.22]) sp.push(put(bx(0.012, 0.058, 0.034, 0.003), x, dk + 0.027, z)); }
      for (const z of [2.17, 2.37, 2.57]) { st.push(put(bx(0.5, 0.05, 0.17, 0.01), 1.45, dk + 0.026, z)); for (const x of [-0.12, 0.12]) rb.push(put(bx(0.2, 0.03, 0.13, 0.008), 1.45 + x, dk + 0.062, z)); for (const x of [-0.27, 0.27]) for (const q of [-0.05, 0.05]) st.push(put(cylX(0.022, 0.022, 0.05, 6), 1.45 + x, dk + 0.028, z + q)); } sp.push(put(bx(0.045, 0.012, 0.66, 0.003), 1.45, dk + 0.074, 2.37)); for (const z of [2.045, 2.695]) sp.push(put(bx(0.045, 0.07, 0.014, 0.003), 1.45, dk + 0.04, z));
      add(body, mergeG(wd), new THREE.MeshStandardMaterial({ color: 0x7a5632, roughness: 0.8 }), 0, 0, 0); add(body, mergeG(st), M.steel, 0, 0, 0); add(body, mergeG(rb), M.rubber, 0, 0, 0); add(body, mergeG(sp), M.dark, 0, 0, 0); }
    const spot = (sx) => {
      const sl = new THREE.SpotLight(0xf2f4ff, 0, 90, 0.5, 0.45, 1.4);
      sl.position.copy(toRoot(V3(sx * 1.52, 1.23, -3.95))); sl.target.position.copy(toRoot(V3(sx * 1.8, 0, -45)));
      rootG.add(sl); rootG.add(sl.target); sl.visible = false; spots.push(sl);
    };
    spot(-1); spot(1);
    for (const x of [-0.55, 0.55]) tips.push(toRoot(V3(x, 1.05, 4.0)));

    // ---------------------------------------------------------------- the running gear (each side its own group: it
    // follows that side's suspension, and its track runs at that track's speed)
    const RWZ = [-2.2, -1.48, -0.76, -0.04, 0.68, 1.4, 2.12], RWR = 0.32, TT = 0.07, TW = 0.635;
    const IDL = { z: -2.95, y: 0.6, r: 0.29 }, SPR = { z: 3.08, y: 0.66, r: 0.33 }, RET = [-1.2, 0.3, 1.8];
    // the track's loop: the convex hull round the road wheels, the idler, the sprocket and the return rollers (outer skin)
    const loop = (() => {
      const pts = [], circ = (z, y, r) => { for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; pts.push([z + Math.cos(a) * r, y + Math.sin(a) * r]); } };
      for (const z of RWZ) circ(z, TT + RWR, RWR + TT);
      circ(IDL.z, IDL.y, IDL.r + TT); circ(SPR.z, SPR.y, SPR.r + TT);
      for (const z of RET) circ(z, 0.9, 0.11 + TT);
      pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const lo = [], up = [];
      for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
      for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
      const hull = lo.slice(0, -1).concat(up.slice(0, -1));
      // (evenly spaced along it)
      const L = [0]; for (let i = 1; i <= hull.length; i++) { const a = hull[i - 1], b = hull[i % hull.length]; L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
      const tot = L[hull.length], n = Math.round(tot / 0.05), out = [];
      for (let k = 0, j = 0; k < n; k++) {
        const s = k * tot / n; while (L[j + 1] < s) j++;
        const a = hull[j], b = hull[(j + 1) % hull.length], f = (s - L[j]) / (L[j + 1] - L[j] || 1);
        out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, s]);
      }
      return { pts: out, len: tot };
    })();
    function trackGeo() {
      const P = loop.pts, n = P.length, pos = [], uv = [], idx = [], h = TW / 2;
      // outward normal at each point (the loop runs anticlockwise in (z, y))
      const N = P.map((p, i) => { const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1; return [dy / l, -dz / l]; });
      const ring = (off, uAt) => { const s = pos.length / 3; for (let i = 0; i <= n; i++) { const p = P[i % n], nn = N[i % n], u = (i === n ? loop.len : p[2]) / 0.19;
        for (const x of [-h, h]) { pos.push(x, p[1] - nn[1] * off, p[0] - nn[0] * off); uv.push(u, x < 0 ? uAt[0] : uAt[1]); } } return s; };
      const o = ring(0, [0, 1]), ii = ring(TT, [0, 1]);
      for (let i = 0; i < n; i++) {
        const a = o + i * 2, b = a + 2, c = ii + i * 2, d = c + 2;
        idx.push(a, b, a + 1, b, b + 1, a + 1);                         // the tread (outside)
        idx.push(c, c + 1, d, d, c + 1, d + 1);                         // the inside (the wheels' path)
        idx.push(a, c, b, b, c, d); idx.push(a + 1, b + 1, c + 1, b + 1, d + 1, c + 1);     // the edges
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    const tGeo = trackGeo(), sides = [];
    for (const sx of [-1, 1]) {
      const sg = new THREE.Group(); sg.position.x = sx * trackX; body.add(sg);
      const tex = trackTex(false), texG = trackTex(true); tex.repeat.set(1, 1); texG.repeat.set(1, 1);
      const tm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0.45, side: THREE.DoubleSide });
      add(sg, tGeo, tm, 0, 0, 0);
      const spin = [];
      const rz = -sx * Math.PI / 2, dish = (R) => put(new THREE.LatheGeometry([[R, 0.07], [R, 0.275], [R - 0.025, 0.275], [R - 0.05, 0.225], [0.13, 0.2], [0.085, 0.215], [0.02, 0.215]].map(([a, y]) => new THREE.Vector2(a, y)), 20), 0, 0, 0, 0, 0, rz), nut = (n, r0, x) => { const g = []; for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; g.push(put(cylX(0.014, 0.014, 0.022, 5), sx * x, Math.cos(a) * r0, Math.sin(a) * r0)); } return g; };
      const wT = mergeG([put(new THREE.CylinderGeometry(RWR, RWR, 0.2, 28), -sx * 0.17, 0, 0, 0, 0, Math.PI / 2), put(new THREE.LatheGeometry([[RWR - 0.05, 0.07], [RWR, 0.07], [RWR, 0.27], [RWR - 0.055, 0.27]].map(([a, y]) => new THREE.Vector2(a, y)), 28), 0, 0, 0, 0, 0, rz)]), wD = mergeG([dish(RWR - 0.05), put(cylX(RWR - 0.05, RWR - 0.05, 0.205, 16), -sx * 0.17, 0, 0)]), wH = mergeG([put(new THREE.CylinderGeometry(0.052, 0.068, 0.07, 14), sx * 0.245, 0, 0, 0, 0, rz), put(cylX(0.022, 0.022, 0.012, 7), sx * 0.284, 0, 0), ...nut(8, 0.108, 0.205)]);
      // seven dual road wheels (two tyred discs a wheel, the track's guide horns run between them)
      for (const z of RWZ) {
        const wg = new THREE.Group(); wg.position.set(0, TT + RWR, z); sg.add(wg); spin.push({ g: wg, r: RWR });
        // (the tyres; the outer disc dished in from its rim to the hub, the inner one plain behind it; the oil-filled hub with
        // its sight cap and the ring of bolts)
        add(wg, wT, M.rubber, 0, 0, 0); add(wg, wD, M.wheel, 0, 0, 0); add(wg, wH, M.steel, 0, 0, 0, 0, 0, 0, false);
      }
      // the idler (front) and the drive sprocket (rear, toothed), the return rollers
      { const ig = new THREE.Group(); ig.position.set(0, IDL.y, IDL.z); sg.add(ig); spin.push({ g: ig, r: IDL.r });
        add(ig, mergeG([dish(IDL.r), put(cylX(IDL.r, IDL.r, 0.2, 28), -sx * 0.17, 0, 0)]), M.wheel, 0, 0, 0); add(ig, wH, M.steel, 0, 0, 0, 0, 0, 0, false); }
      { const pg = new THREE.Group(); pg.position.set(0, SPR.y, SPR.z); sg.add(pg); spin.push({ g: pg, r: SPR.r });
        const g = []; for (const dx of [-0.2, 0.2]) {
          g.push(put(cylX(SPR.r - 0.04, SPR.r - 0.04, 0.08, 28), dx, 0, 0));
          for (let k = 0; k < 11; k++) { const a = k * 2 * Math.PI / 11; g.push(put(box(0.08, 0.07, 0.06), dx, Math.cos(a) * (SPR.r - 0.02), Math.sin(a) * (SPR.r - 0.02), -a)); }
        }
        g.push(...nut(11, 0.2, 0.25)); add(pg, mergeG(g), M.steel, 0, 0, 0);
        add(pg, cylX(0.14, 0.14, 0.5, 16), M.dark, 0, 0, 0); }
      for (const z of RET) { const rg = new THREE.Group(); rg.position.set(0, 0.9, z); sg.add(rg); spin.push({ g: rg, r: 0.11 }); add(rg, cylX(0.11, 0.11, 0.3, 16), M.wheel, 0, 0, 0); }
      sides.push({ g: sg, tex, texG, tm, spin, travel: 0, prev: null, sx });
    }
    // the armoured side skirts: over the tops of the road wheels and the top run, thicker ballistic panels at the front
    for (const sx of [-1, 1]) {
      add(body, profile([[-3.62, 1.1], [3.2, 1.1], [3.2, 0.64], [-2.9, 0.64], [-3.62, 0.86]], 0.07), M.hull, sx * 1.8, 0, 0);
      add(body, profile([[-3.6, 1.1], [-1.4, 1.1], [-1.4, 0.62], [-2.9, 0.62]], 0.1), M.hull, sx * 1.86, 0, 0);
      // (the gaps between the panels, each panel's bolts along its top, its hinges to the hull and the handle it is swung out by)
      { const k = [], h = []; for (let q = 0; q < 6; q++) k.push(put(box(0.012, 0.44, 0.012), sx * 1.84, 0.87, -1.4 + q * 0.76)); for (let q = 0; q < 6; q++) { const z = -1.02 + q * 0.76, w = q === 5 ? 0 : 1; if (w) { for (const o of [-0.26, 0, 0.26]) k.push(put(cylX(0.016, 0.016, 0.018, 5), sx * 1.842, 1.04, z + o)); for (const o of [-0.2, 0.2]) h.push(put(box(0.03, 0.09, 0.1), sx * 1.84, 1.115, z + o), put(cylZ(0.018, 0.018, 0.12, 6), sx * 1.856, 1.12, z + o)); k.push(wire([V3(sx * 1.83, 0.78, z - 0.07), V3(sx * 1.868, 0.78, z - 0.06), V3(sx * 1.868, 0.78, z + 0.06), V3(sx * 1.83, 0.78, z + 0.07)], 0.008, 4, 7)); } }
        for (const z of [-3.25, -2.75, -2.25, -1.75]) k.push(put(cylX(0.024, 0.024, 0.022, 6), sx * 1.915, 1.03, z)); for (const z of [-2.9, -2.1]) k.push(wire([V3(sx * 1.905, 0.9, z - 0.09), V3(sx * 1.95, 0.9, z - 0.08), V3(sx * 1.95, 0.9, z + 0.08), V3(sx * 1.905, 0.9, z + 0.09)], 0.01, 4, 7)); k.push(put(box(0.012, 0.4, 0.012), sx * 1.911, 0.88, -2.5));
        add(body, mergeG(k), M.dark, 0, 0, 0, 0, 0, 0, false); add(body, mergeG(h), M.hull, 0, 0, 0); }
    }

    // ---------------------------------------------------------------- the turret (turns about its ring) and the gun
    const turG = new THREE.Group(); turG.position.set(0, 1.46, -0.35); body.add(turG);
    const outline = [[0.44, -2.05], [1.56, -1.45], [1.8, -0.86], [1.8, 1.02], [1.62, 1.28], [1.58, 2.22], [-1.58, 2.22], [-1.62, 1.28], [-1.8, 1.02], [-1.8, -0.86], [-1.56, -1.45], [-0.44, -2.05]];
    const top = outline.map(([x, z]) => [x * 0.93, z < -1 ? z * 0.95 + 0.04 : z - 0.04]);
    add(turG, prism(outline, top, 0, 0.84), M.tur, 0, 0, 0);
    // the mantlet, and the gun on its trunnions
    add(turG, box(0.86, 0.56, 0.3), M.tur, 0, 0.44, -2.02);
    const gunG = new THREE.Group(); gunG.position.set(0, 0.46, -2.1); turG.add(gunG);
    add(gunG, cylZ(0.13, 0.15, 0.45, 20), M.tur, 0, 0, -0.2);
    add(gunG, cylZ(0.088, 0.09, 5.0, 20), M.tur, 0, 0, -2.9);
    add(gunG, mergeG([-0.9, -1.3, -2.9, -3.6, -4.3].map((z) => put(cylZ(0.097, 0.097, 0.05, 20), 0, 0, z))), M.tur, 0, 0, 0);
    add(gunG, cylZ(0.13, 0.15, 0.55, 20), M.tur, 0, 0, -2.0);                         // the fume extractor
    add(gunG, cylZ(0.1, 0.098, 0.3, 20), M.gun, 0, 0, -5.3);                           // the muzzle
    add(gunG, box(0.08, 0.06, 0.12), M.dark, 0, 0.12, -5.2);                             // (muzzle reference sensor)
    add(gunG, new THREE.CircleGeometry(0.06, 16), M.dark, 0, 0, -5.452, 0, Math.PI, 0);
    // (the muzzle's rounded lip, the clamp rings at the fume extractor's ends, the shroud's screws; on the mantlet the seal
    // round the gun, the lifting bolts, the coaxial gun's port and the auxiliary sight's)
    { const g = [put(new THREE.TorusGeometry(0.079, 0.02, 8, 24), 0, 0, -5.446)], k = []; for (const z of [-1.71, -2.29]) k.push(put(cylZ(z < -2 ? 0.106 : 0.156, z < -2 ? 0.14 : 0.13, 0.03, 22), 0, 0, z)); for (const z of [-0.9, -1.3, -2.9, -3.6, -4.3]) for (const s of [-1, 1]) g.push(put(cylX(0.012, 0.012, 0.016, 6), s * 0.1, 0, z)); add(gunG, mergeG(g), M.gun, 0, 0, 0); add(gunG, mergeG(k), M.tur, 0, 0, 0);
      const m = [put(new THREE.TorusGeometry(0.175, 0.035, 8, 26), 0, 0.46, -2.175), put(cylZ(0.034, 0.04, 0.05, 14), 0.3, 0.52, -2.185), put(cylZ(0.05, 0.055, 0.05, 16), 0.3, 0.38, -2.185)], b = [put(cylZ(0.018, 0.018, 0.09, 10), 0.3, 0.52, -2.2), put(cylZ(0.034, 0.034, 0.01, 14), 0.3, 0.38, -2.208)]; for (const x of [-0.37, 0.37]) for (const y of [0.22, 0.66]) b.push(put(cylZ(0.022, 0.022, 0.02, 6), x, y, -2.176)); add(turG, mergeG(m), M.tur, 0, 0, 0); add(turG, mergeG(b), M.gun, 0, 0, 0); }
    // the commander's cupola (right, with the .50 cal), the loader's hatch (left, with the M240)
    const roof = 0.84;
    add(turG, cylX(0.4, 0.42, 0.16, 28), M.tur, 0.62, roof + 0.08, 0.55, 0, 0, Math.PI / 2);
    { const g = [], h = []; for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + (k - 3.5) * 0.45; g.push(put(box(0.12, 0.08, 0.04), 0.62 + Math.cos(a) * 0.4, roof + 0.1, 0.55 + Math.sin(a) * 0.4, 0, -a - Math.PI / 2)); h.push(put(bx(0.16, 0.022, 0.07, 0.005), 0.62 + Math.cos(a) * 0.405, roof + 0.152, 0.55 + Math.sin(a) * 0.405, 0, -a - Math.PI / 2)); } add(turG, mergeG(g), M.glass, 0, 0, 0);
      // (a hood over each vision block, the coaming round the hatch, its lid thrown open behind the commander on two hinge arms
      // with a pad inside)
      h.push(put(new THREE.TorusGeometry(0.31, 0.025, 6, 24), 0.62, roof + 0.165, 0.55, Math.PI / 2), put(new THREE.CylinderGeometry(0.31, 0.31, 0.04, 28), 0.62, roof + 0.47, 1.0, Math.PI / 2 - 0.28)); for (const x of [-0.12, 0.12]) h.push(put(bx(0.05, 0.2, 0.06, 0.008), 0.62 + x, roof + 0.19, 0.93, 0.28)); add(turG, mergeG(h), M.tur, 0, 0, 0); add(turG, put(new THREE.CylinderGeometry(0.24, 0.25, 0.03, 26), 0.62, roof + 0.48, 0.97, Math.PI / 2 - 0.28), M.dark, 0, 0, 0); }
    add(turG, box(0.18, 0.2, 0.18), M.tur, 0.62, roof + 0.28, 0.2);
    { const mg = new THREE.Group(); mg.position.set(0.62, roof + 0.4, 0.2); turG.add(mg);
      add(mg, box(0.12, 0.14, 0.56), M.gun, 0, 0, 0); add(mg, cylZ(0.022, 0.022, 1.1, 10), M.gun, 0, 0, -0.8); 
      // (the .50: the barrel's support sleeve and flash hider, the spade grips, the charging handle, the sights and the mount
      // under it; its ammunition can on the left with the belt over into the feed)
      const g = [put(cylZ(0.036, 0.036, 0.22, 14), 0, 0, -0.38), put(cylZ(0.03, 0.024, 0.07, 10), 0, 0, -1.37), put(bx(0.1, 0.12, 0.02, 0.004), 0, 0, 0.29), put(cylX(0.012, 0.012, 0.08, 8), 0.085, 0.02, -0.1), put(bx(0.02, 0.05, 0.02, 0.003), 0, 0.09, -0.24), put(bx(0.05, 0.035, 0.03, 0.004), 0, 0.085, 0.12), put(new THREE.CylinderGeometry(0.035, 0.05, 0.1, 14), 0, -0.08, 0), put(bx(0.13, 0.05, 0.2, 0.008), 0, -0.075, 0)]; for (const s of [-1, 1]) g.push(wire([V3(s * 0.03, 0.045, 0.3), V3(s * 0.05, 0.05, 0.36), V3(s * 0.05, -0.05, 0.36), V3(s * 0.03, -0.045, 0.3)], 0.011, 6, 12));
      const b = []; for (let k = 0; k < 9; k++) { const t = k / 8; b.push(put(cylZ(0.0085, 0.0085, 0.13, 6), -0.055 - t * 0.12, 0.035 + Math.sin(t * Math.PI) * 0.03 - t * 0.02, 0.0)); } add(mg, mergeG(g), M.gun, 0, 0, 0); add(mg, mergeG([put(bx(0.13, 0.2, 0.32, 0.012), -0.185, -0.1, 0.02), put(bx(0.1, 0.02, 0.26, 0.004), -0.12, -0.16, 0.02)]), M.helmet, 0, 0, 0); add(mg, mergeG(b), new THREE.MeshStandardMaterial({ color: 0xa07a34, roughness: 0.35, metalness: 0.8 }), 0, 0, 0); }
    add(turG, cylX(0.36, 0.36, 0.06, 24), M.tur, -0.64, roof + 0.03, 0.48, 0, 0, Math.PI / 2);
    tubeAB(turG, V3(-0.64, roof, 0.1), V3(-0.64, roof + 0.36, 0.1), 0.03, M.gun);
    { const mg = new THREE.Group(); mg.position.set(-0.64, roof + 0.4, 0.1); turG.add(mg);
      add(mg, box(0.1, 0.12, 0.44), M.gun, 0, 0, 0); add(mg, cylZ(0.018, 0.018, 0.62, 10), M.gun, 0, 0, -0.52);
      // (the loader's gun: gas tube, flash hider, sights, grip and butt; its ammunition box; the skate rail round the hatch it
      // runs on, the hatch's hinge, handle and periscope)
      add(mg, mergeG([put(cylZ(0.011, 0.011, 0.4, 8), 0, -0.036, -0.4), put(cylZ(0.024, 0.02, 0.06, 10), 0, 0, -0.84), put(bx(0.012, 0.05, 0.02, 0.003), 0, 0.035, -0.76), put(bx(0.04, 0.03, 0.05, 0.004), 0, 0.072, 0.02), put(bx(0.035, 0.11, 0.05, 0.006), 0, -0.1, 0.13, -0.25), put(bx(0.045, 0.1, 0.2, 0.012), 0, -0.02, 0.31)]), M.gun, 0, 0, 0); add(mg, bx(0.11, 0.13, 0.2, 0.008), M.helmet, -0.105, -0.05, -0.02); }
    { const g = [put(new THREE.TorusGeometry(0.42, 0.016, 5, 28), -0.64, roof + 0.05, 0.48, Math.PI / 2)], h = [put(bx(0.3, 0.05, 0.08, 0.01), -0.64, roof + 0.05, 0.84), put(bx(0.17, 0.09, 0.12, 0.012), -0.64, roof + 0.09, 0.27)]; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.39; g.push(put(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 8), -0.64 + Math.cos(a) * 0.42, roof + 0.025, 0.48 + Math.sin(a) * 0.42)); } g.push(wire([V3(-0.74, roof + 0.06, 0.58), V3(-0.73, roof + 0.105, 0.58), V3(-0.55, roof + 0.105, 0.58), V3(-0.54, roof + 0.06, 0.58)], 0.01, 6, 12)); add(turG, mergeG(g), M.gun, 0, 0, 0); add(turG, mergeG(h), M.tur, 0, 0, 0); add(turG, box(0.13, 0.045, 0.006), M.glass, -0.64, roof + 0.1, 0.208); }
    // the gunner's primary sight (right front), the commander's independent viewer (left front)
    { const s = add(turG, box(0.44, 0.34, 0.6), M.tur, 0.74, roof + 0.17, -0.98); add(s, box(0.3, 0.14, 0.01), M.glass, 0, 0.03, -0.306); }
    tubeAB(turG, V3(-0.46, roof, -0.72), V3(-0.46, roof + 0.22, -0.72), 0.1, M.tur);
    { const s = add(turG, box(0.34, 0.28, 0.34), M.tur, -0.46, roof + 0.36, -0.72); add(s, box(0.22, 0.12, 0.01), M.glass, 0, 0.02, -0.176); }
    // (the gunner's sight's armoured doors swung open either side of its window, the brow over it and its lid's bolts; the
    // viewer's collar and brow)
    { const h = [], k = []; for (const s of [-1, 1]) h.push(put(bx(0.2, 0.26, 0.025, 0.006), 0.74 + s * 0.285, roof + 0.19, -1.35, 0, s * 1.05)); h.push(put(bx(0.48, 0.025, 0.12, 0.006), 0.74, roof + 0.345, -1.3), put(bx(0.36, 0.022, 0.08, 0.005), -0.46, roof + 0.495, -0.9), put(new THREE.CylinderGeometry(0.15, 0.17, 0.05, 24), -0.46, roof + 0.025, -0.72), put(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 24), -0.46, roof + 0.2, -0.72));
      for (const x of [-0.18, 0, 0.18]) for (const z of [-1.2, -0.74]) k.push(put(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 6), 0.74 + x, roof + 0.345, z)); for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4; k.push(put(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 6), -0.46 + Math.cos(a) * 0.148, roof + 0.052, -0.72 + Math.sin(a) * 0.148)); } for (const s of [-1, 1]) for (const y of [-0.08, 0.1]) k.push(put(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8), 0.74 + s * 0.23, roof + 0.18 + y, -1.27));
      add(turG, mergeG(h), M.tur, 0, 0, 0); add(turG, mergeG(k), M.dark, 0, 0, 0, 0, 0, 0, false); }
    // smoke dischargers on the cheeks, whip antennas at the back
    // (six tubes a side, two rows of three on a block bolted to the cheek, fanned forward and up, a rubber cap in each mouth)
    { const g = [], c = [], b = []; for (const sx of [-1, 1]) { const o = V3(sx * 1.68, 0.5, -1.15), t = V3(sx * 0.377, 0, 0.926); b.push(put(bx(0.16, 0.26, 0.36, 0.015), o.x - sx * 0.02, o.y, o.z, 0, sx * 0.387)); for (let k = 0; k < 6; k++) { const q = (k % 3) - 1, d = V3(sx * (0.72 + q * 0.12), 0.32, -0.62 + q * 0.12).normalize(), p = o.clone().addScaledVector(t, q * 0.11).add(V3(sx * 0.05, (k > 2 ? 0.06 : -0.06), 0)); g.push(putN(new THREE.CylinderGeometry(0.043, 0.043, 0.2, 10), p, d, 0.07)); c.push(putN(new THREE.CylinderGeometry(0.037, 0.045, 0.018, 10), p, d, 0.176)); } }
      add(turG, mergeG(b), M.tur, 0, 0, 0); add(turG, mergeG(g), M.dark, 0, 0, 0); add(turG, mergeG(c), M.rubber, 0, 0, 0, 0, 0, 0, false); }
    // on the turret's sides a tow cable in a long loop on its brackets, an eye at each end, and a grab rail over it; on the
    // roof the ammunition's blow-off panels, the lifting eyes, the wind sensor's mast, the antennas' sprung bases
    { const cb = [], k = [], h = [], X = (y) => 1.8 - 0.15 * y; for (const sx of [-1, 1]) { const P = (y, z) => V3(sx * (X(y) + 0.03), y, z), pts = []; for (let q = 0; q <= 8; q++) { const a = -Math.PI / 2 + Math.PI * q / 8; pts.push(P(0.26 + Math.sin(a) * 0.12, 0.74 + Math.cos(a) * 0.12)); } for (let q = 0; q <= 8; q++) { const a = Math.PI / 2 + Math.PI * q / 8; pts.push(P(0.26 + Math.sin(a) * 0.12, -0.55 + Math.cos(a) * 0.12)); } pts.unshift(P(0.14, 0.35)); pts.push(P(0.14, -0.1));
        cb.push(wire(pts, 0.021, 5, 44)); for (const [z, s] of [[0.35, -1], [-0.1, 1]]) { cb.push(put(new THREE.TorusGeometry(0.045, 0.016, 5, 12), sx * (X(0.14) + 0.03), 0.14, z + s * 0.09, 0, Math.PI / 2), put(cylZ(0.03, 0.03, 0.08, 10), sx * (X(0.14) + 0.03), 0.14, z + s * 0.01)); }
        for (const z of [-0.45, 0.13, 0.65]) for (const y of [0.14, 0.38]) k.push(put(bx(0.075, 0.03, 0.05, 0.005), sx * (X(y) + 0.025), y - 0.03, z), put(bx(0.014, 0.07, 0.05, 0.004), sx * (X(y) + 0.058), y, z));
        const rl = [[-0.7, 0], [-0.7, 1], [0.85, 1], [0.85, 0]].map(([z, o]) => V3(sx * (X(0.62) + o * 0.07 - 0.005), 0.62, z)); for (let q = 0; q < 3; q++) k.push(rodG(rl[q], rl[q + 1], 0.013, 6)); k.push(rodG(V3(sx * (X(0.62) - 0.005), 0.62, 0.08), V3(sx * (X(0.62) + 0.065), 0.62, 0.08), 0.013, 8)); for (const p of [rl[1], rl[2]]) k.push(put(new THREE.SphereGeometry(0.013, 6, 4), p.x, p.y, p.z));
        for (const [x, z] of [[1.3, -1.0], [1.36, 1.15]]) k.push(put(new THREE.TorusGeometry(0.06, 0.016, 6, 9, Math.PI), sx * x, roof - 0.005, z)); h.push(put(bx(1.24, 0.022, 0.62, 0.006), sx * 0.66, roof + 0.009, 1.78)); for (let q = 0; q < 5; q++) for (const z of [1.51, 2.05]) k.push(put(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 5), sx * (0.12 + q * 0.27), roof + 0.026, z));
        k.push(put(new THREE.CylinderGeometry(0.05, 0.06, 0.05, 14), sx * 1.4, roof + 0.022, 1.9), put(new THREE.CylinderGeometry(0.02, 0.032, 0.13, 12), sx * 1.402, roof + 0.11, 1.902)); for (let q = 0; q < 4; q++) k.push(put(new THREE.TorusGeometry(0.031 - q * 0.003, 0.006, 4, 10), sx * 1.402, roof + 0.065 + q * 0.026, 1.902, Math.PI / 2)); }
      k.push(put(new THREE.CylinderGeometry(0.02, 0.026, 0.3, 10), 0, roof + 0.15, 1.38), put(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 14), 0, roof + 0.3, 1.38), put(new THREE.CylinderGeometry(0.028, 0.028, 0.08, 12), 0, roof + 0.35, 1.38), put(new THREE.CylinderGeometry(0.04, 0.034, 0.018, 14), 0, roof + 0.398, 1.38), put(new THREE.CylinderGeometry(0.055, 0.06, 0.02, 14), 0, roof + 0.009, 1.38));
      add(turG, mergeG(cb), M.steel, 0, 0, 0); add(turG, mergeG(k), M.dark, 0, 0, 0); add(turG, mergeG(h), M.tur, 0, 0, 0); }
    for (const sx of [-1, 1]) tubeAB(turG, V3(sx * 1.4, roof, 1.9), V3(sx * 1.45, roof + 1.8, 1.95), 0.008, M.dark, 5);
    // the bustle rack behind: a basket of bars with the crew's kit in it
    // (one mesh: the rails and uprights, the slats of its floor, the mid rail; straps over the load)
    { const g = [], b = (a, c, r0) => g.push(rodG(V3(...a), V3(...c), r0, r0 > 0.015 ? 8 : 5)); for (const sx of [-1, 1]) { for (const y of [0.3, 0.58, 0.86]) b([sx * 1.52, y, 2.18], [sx * 1.52, y, 2.78], y === 0.58 ? 0.012 : 0.02); b([sx * 1.52, 0.3, 2.78], [sx * 1.52, 0.86, 2.78], 0.02); b([sx * 1.52, 0.3, 2.5], [sx * 1.52, 0.86, 2.5], 0.012); }
      for (const y of [0.3, 0.58, 0.86]) b([-1.52, y, 2.78], [1.52, y, 2.78], y === 0.58 ? 0.012 : 0.02); for (let k = -3; k <= 3; k++) { b([k * 0.42, 0.3, 2.78], [k * 0.42, 0.86, 2.78], 0.012); b([k * 0.42, 0.3, 2.2], [k * 0.42, 0.3, 2.78], 0.012); } for (const z of [2.35, 2.55]) b([-1.52, 0.29, z], [1.52, 0.29, z], 0.012);
      for (const sx of [-1, 1]) for (const y of [0.3, 0.86]) g.push(put(new THREE.SphereGeometry(0.0205, 8, 6), sx * 1.52, y, 2.78)); add(turG, mergeG(g), M.gun, 0, 0, 0); }
    const kit = [new THREE.MeshStandardMaterial({ color: 0x4d4a33, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0x3a3f2c, roughness: 0.9 })];
    // (a chest and a flat box, the tarpaulin rolled on top with its end's spiral, three ammunition cans, a fuel can)
    { const a = [put(bx(0.8, 0.36, 0.44, 0.03), -0.66, 0.49, 2.5), put(cylX(0.13, 0.13, 1.3, 18), 0.78, 0.6, 2.5), put(cylX(0.05, 0.05, 1.35, 12), 0.78, 0.61, 2.49)], b = [put(bx(0.62, 0.16, 0.42, 0.02), 0.42, 0.39, 2.5)], k = []; for (const x of [0.88, 1.06, 1.24]) { b.push(put(bx(0.15, 0.17, 0.3, 0.008), x, 0.395, 2.5)); k.push(put(bx(0.02, 0.05, 0.012, 0.003), x, 0.43, 2.655)); }
      b.push(put(bx(0.17, 0.42, 0.34, 0.035), -1.28, 0.52, 2.5)); for (const z of [-0.07, 0, 0.07]) b.push(rodG(V3(-1.28, 0.765, 2.43 + z), V3(-1.28, 0.765, 2.5 + z), 0.012, 6)); for (const z of [2.36, 2.57]) b.push(rodG(V3(-1.28, 0.72, z), V3(-1.28, 0.765, z), 0.011, 6)); k.push(put(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 10), -1.28, 0.735, 2.64));
      const hoop = (x, y, r0) => k.push(put(cylX(r0, r0, 0.035, 18), x, y, 2.5)); for (const x of [0.3, 0.78, 1.26]) hoop(x, 0.6, 0.134); for (const x of [-0.92, -0.4]) k.push(put(bx(0.035, 0.37, 0.45, 0.005), x, 0.49, 2.5)); for (const x of [-0.8, -0.52]) k.push(put(bx(0.05, 0.05, 0.014, 0.004), x, 0.58, 2.725)); k.push(put(box(0.805, 0.006, 0.446), -0.66, 0.6, 2.5));
      add(turG, mergeG(a), kit[0], 0, 0, 0); add(turG, mergeG(b), kit[1], 0, 0, 0); add(turG, mergeG(k), M.dark, 0, 0, 0); }
    // the commander, head and shoulders out of the cupola
    const cmdr = new THREE.Group(); turG.add(cmdr); cmdr.userData.person = true;
    // (chest and shoulders in a tanker's overall with a vest over it, his arms out to the .50's grips; his face under the
    // helmet, its ear cups, the goggles up on the brim, the microphone on its boom)
    { const hy = roof + 0.6, hz = 0.62, S = [], K = [], H = [], sk = [], ar = (sx) => { const a = V3(0.62 + sx * 0.18, roof + 0.4, 0.62), e = V3(0.62 + sx * 0.25, roof + 0.27, 0.5), w = V3(0.62 + sx * 0.06, roof + 0.385, 0.55); S.push(rodG(a, e, 0.052, 9), rodG(e, w, 0.043, 9), put(new THREE.SphereGeometry(0.062, 10, 6), a.x, a.y, a.z), put(new THREE.SphereGeometry(0.052, 10, 6), e.x, e.y, e.z)); K.push(put(new THREE.SphereGeometry(0.042, 10, 8), w.x - sx * 0.005, w.y + 0.012, w.z - 0.005)); };
      ar(-1); ar(1); const t = new THREE.CylinderGeometry(0.17, 0.165, 0.34, 20); t.scale(1, 1, 0.68); S.push(put(t, 0.62, roof + 0.27, hz)); const sh = new THREE.SphereGeometry(0.17, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2); sh.scale(1.02, 0.36, 0.68); S.push(put(sh, 0.62, roof + 0.44, hz));
      const v = new THREE.CylinderGeometry(0.182, 0.178, 0.22, 20); v.scale(1, 1, 0.72); K.push(put(v, 0.62, roof + 0.29, hz)); for (const x of [-0.09, 0, 0.09]) K.push(put(bx(0.07, 0.08, 0.03, 0.006), 0.62 + x, roof + 0.29, hz - 0.13)); sk.push(put(new THREE.CylinderGeometry(0.052, 0.058, 0.1, 14), 0.62, roof + 0.49, hz)); const fc = new THREE.SphereGeometry(0.098, 18, 12); fc.scale(0.86, 1.08, 1); sk.push(put(fc, 0.62, hy, hz), put(bx(0.024, 0.036, 0.03, 0.006), 0.62, hy - 0.012, hz - 0.1));
      const hm = new THREE.SphereGeometry(0.122, 22, 9, 0, Math.PI * 2, 0, Math.PI * 0.52); hm.scale(0.95, 1.0, 1.08); H.push(put(hm, 0.62, hy + 0.022, hz + 0.004, 0.08)); for (const s of [-1, 1]) K.push(put(cylX(0.044, 0.05, 0.04, 14), 0.62 + s * 0.098, hy - 0.012, hz + 0.01)); K.push(put(bx(0.17, 0.05, 0.035, 0.012), 0.62, hy + 0.075, hz - 0.112, -0.35), wire([V3(0.525, hy - 0.03, hz - 0.02), V3(0.53, hy - 0.07, hz - 0.08), V3(0.6, hy - 0.062, hz - 0.112)], 0.005, 5, 12), put(new THREE.SphereGeometry(0.012, 8, 6), 0.602, hy - 0.06, hz - 0.112));
      add(cmdr, mergeG(S), M.suit, 0, 0, 0); add(cmdr, mergeG(K), M.dark, 0, 0, 0); add(cmdr, mergeG(H), M.helmet, 0, 0, 0); add(cmdr, mergeG(sk), M.skin, 0, 0, 0); }

    // ---------------------------------------------------------------- the four physics wheels (nothing drawn: the
    // tracks stand in for them), the driver's periscope eye, a hidden steering handle
    const wheels = [];
    for (let i = 0; i < 4; i++) {
      const front = i < 2, left = (i & 1) === 0, side = left ? -1 : 1;
      const corner = new THREE.Group(); corner.position.set(side * trackX, RW - cgH, front ? -cgToFront : cgToRear); rootG.add(corner);
      const flip = new THREE.Group(); corner.add(flip); const spin = new THREE.Group(); flip.add(spin);
      wheels.push({ corner, flip, spin, left, front, side, stock: [], pkg: [] });
    }
    const rest = wheels.map((w) => w.corner.position.y);
    const steerG = new THREE.Group(); body.add(steerG);

    // ---------------------------------------------------------------- per frame
    const _m = new THREE.Matrix4();
    function afterWheels() {
      // (the camouflage's frames: the hull's and the turret's)
      model.updateMatrixWorld(true);
      hullInv.value.copy(_m.copy(model.matrixWorld).invert());
      turInv.value.copy(_m.copy(turG.matrixWorld).invert());
      for (const s of sides) {
        // each track follows its side's suspension, and runs at its side's speed (the physics wheels' turning)
        const f = wheels[s.sx < 0 ? 0 : 1], r = wheels[s.sx < 0 ? 2 : 3];
        const dF = f.corner.position.y - rest[s.sx < 0 ? 0 : 1], dR = r.corner.position.y - rest[s.sx < 0 ? 2 : 3];
        s.g.position.y = (dF + dR) / 2; s.g.rotation.x = Math.atan2(dF - dR, cgToFront + cgToRear);
        const a = s.sx < 0 ? f.spin.rotation.x : -f.spin.rotation.x;
        if (s.prev !== null) { let d = a - s.prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; s.travel += d * RW; }
        s.prev = a;
        s.tex.offset.x = s.texG.offset.x = -s.travel / 0.19;
        for (const w of s.spin) w.g.rotation.x = -s.travel / w.r;
      }
    }
    // the turret turned to yaw (radians, + to the left of the hull's nose, as three.js turns things) and the gun lifted
    // to elevation (radians, + up)
    function setTurret(yaw, elev) { turG.rotation.y = yaw; gunG.rotation.x = elev; }
    function setPaint(name) { const c = PAINTS[name]; if (c === undefined) return; M.hull.color.setHex(c); M.tur.color.setHex(c); }
    function setLights(o) {
      M.tail.emissiveIntensity = o.brake ? 4 : (o.headlights ? 1.4 : 0.4);
      M.head.emissiveIntensity = o.headlights ? 3.5 : 0;
      for (const s of spots) { s.visible = !!o.headlights; s.intensity = o.headlights ? 220 : 0; }
    }
    function setInteriorVisible(v, cockpit) { cmdr.visible = !cockpit; }
    const noop = () => {};
    afterWheels();
    return {
      root: rootG, model, exterior: model, interior: model, wheels, steerWheel: steerG, eye: toRoot(V3(0, 1.66, -2.62)),
      exhaustTips: tips, materials: M, headlights: spots, tailLens: [], mirrors: [],
      setPaint, setLights, setInteriorVisible,
      // (the off-road package - trackGrouser: the rubber pads off, the bare steel grousers showing)
      setTires(front) { for (const sd of sides) { const m = front === 'trackGrouser' ? sd.texG : sd.tex; if (sd.tm.map !== m) { sd.tm.map = m; sd.tm.needsUpdate = true; } } }, setTransmission: noop, drawCluster: noop, drawScreen: noop, setChute: noop,
      afterWheels, setTurret, variant: 'tank', cls: 'tank',
    };
  }

  root.HCTank = { build };
})(typeof self !== 'undefined' ? self : this);
