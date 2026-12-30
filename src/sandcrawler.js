/* Hellcat Drive — procedural Sandcrawler: the Jawas' rusting mobile fortress, an old Corellia Mining digger crawler -
   36.8 m long and 20 m tall. A tall slab-sided hull, its sides leaning in a little towards the roof: the bridge's near-
   vertical face up front with its row of small windows, under it the long bow sloping back down to the tracks (the
   loading ramp let into it), the roof stepping down twice towards the stern, the sloped stern; a ledge round the lower
   hull with its ports, the dark hatch in the side, plates of every shade of rust riveted over each other, rust streaks,
   machinery and masts on the roof, floodlights on the bow. Under it four track units, each a belt of steel shoes round
   sprockets 3.4 m tall - a short pair forward, a long pair aft - each running at its own speed and swinging to steer.
   Model space: origin on the ground under the wheelbase centre, +X right, +Y up, forward = -Z.
   Returns the same interface as HCCarModel.build, plus afterWheels() (the tracks' belts and sprockets). */
(function (root) {
  'use strict';

  function build(THREE, opts) {
    opts = opts || {};
    const cgH = opts.cgHeight || 6.5, zOff = opts.zOff || 0;
    const cgToFront = opts.cgToFront || 7.4, cgToRear = opts.cgToRear || 6.1;
    const trackX = (opts.trackF || 10.6) / 2, RW = opts.wheelRadius || 1.7;
    const PAINTS = (root.HCCarModel && root.HCCarModel.PAINTS) || {};
    const rootG = new THREE.Group(); rootG.name = 'sandcrawler';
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
    const tubeAB = (parent, a, b, r, mat, seg) => {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      const m = add(parent, new THREE.CylinderGeometry(r, r, len, seg || 8), mat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      return m;
    };
    // (small parts laid out one by one, then drawn as one mesh: geo at x, y, z, turned rx, ry, rz; putN: stood up along a normal)
    const put = (geo, x, y, z, rx, ry, rz) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(1, 1, 1))); return g; };
    const putN = (geo, p, n, off) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(new THREE.Matrix4().compose(p.clone().addScaledVector(n, off || 0), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n), new THREE.Vector3(1, 1, 1))); return g; };
    const rodG = (a, b, r, seg) => { const d = b.clone().sub(a), l = d.length(); return putN(new THREE.CylinderGeometry(r, r, l, seg || 8, 1, (seg || 8) < 7), a.clone().add(b).multiplyScalar(0.5), d.normalize()); };
    const wire = (pts, r, seg, n, shut) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, !!shut), n || pts.length * 5, r, seg || 6, !!shut));
    const bx = (w, h, d, r) => { r = Math.max(0.0015, Math.min(r, w / 2 - 5e-4, h / 2 - 5e-4, d / 2 - 5e-4)); const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(-a, b); s.lineTo(a, b); s.lineTo(a, -b); s.lineTo(-a, -b); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-3, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -(d - 2 * r) / 2); return g; };
    function mergeG(list) { const gs = list.map((g) => (g.index ? g.toNonIndexed() : g)); let n = 0; for (const g of gs) n += g.attributes.position.count; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0; for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
      const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return m; }
    // (the same for the parts in the hull's rusty skin: the pattern laid on over the lot from where each part is, 16 m a tile
    // like the hull's own)
    const mergeR = (list) => { const g = mergeG(list), p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i += 3) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), m = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2; for (let k = i; k < i + 3; k++) { uv[k * 2] = (m ? p.getX(k) : p.getZ(k)) / 16 + 0.13; uv[k * 2 + 1] = (m === 1 ? p.getZ(k) : p.getY(k)) / 16; } } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };
    // (a seeded random, so it's the same crawler every time)
    let seed = 7349;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    // ---------------------------------------------------------------- materials
    // the hull's skin: plates of every shade riveted over each other, seams, rust run down from the rivets, grime - a
    // neutral patchwork the paint color tints (rust brown as it comes), the rust streaks warmer still. One tile is 16 m
    function rustTex() {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d');
      g.fillStyle = '#b4aaa0'; g.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 260; i++) {
        const w = 48 + rnd() * 200, h = 40 + rnd() * 170, x = rnd() * 1024 - 40, y = rnd() * 1024 - 40, v = 165 + rnd() * 60, warm = rnd() * 0.08;
        g.fillStyle = `rgba(${Math.round(v)},${Math.round(v * (0.9 - warm))},${Math.round(v * (0.82 - warm * 1.6))},0.92)`;
        g.fillRect(x, y, w, h);
        g.strokeStyle = 'rgba(28,18,12,0.45)'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
        // (rivets along its edges, now and then)
        if (rnd() < 0.45) { g.fillStyle = 'rgba(40,26,18,0.6)'; for (let k = 6; k < w - 4; k += 14) { g.fillRect(x + k, y + 5, 3, 3); g.fillRect(x + k, y + h - 8, 3, 3); } }
      }
      // (rust run down from the seams and rivets)
      for (let i = 0; i < 160; i++) {
        const x = rnd() * 1024, y = rnd() * 1024, l = 40 + rnd() * 220, w = 2 + rnd() * 10;
        const gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(170,92,48,0.26)'); gr.addColorStop(1, 'rgba(170,92,48,0)');
        g.fillStyle = gr; g.fillRect(x, y, w, l);
      }
      // (grime and scorched patches)
      for (let i = 0; i < 40; i++) {
        const x = rnd() * 1024, y = rnd() * 1024, r = 40 + rnd() * 160, gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(30,22,16,0.32)'); gr.addColorStop(1, 'rgba(30,22,16,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      // (bright scrapes)
      g.strokeStyle = 'rgba(235,225,210,0.25)'; g.lineWidth = 1.5;
      for (let i = 0; i < 50; i++) { const x = rnd() * 1024, y = rnd() * 1024; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 80, y + (rnd() - 0.5) * 20); g.stroke(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      return t;
    }
    const base = PAINTS[opts.paint] !== undefined ? PAINTS[opts.paint] : 0x7d5539;
    const M = {};
    M.hull = new THREE.MeshStandardMaterial({ map: rustTex(), color: base, roughness: 0.88, metalness: 0.22 });
    M.plate = new THREE.MeshStandardMaterial({ map: M.hull.map, color: base, roughness: 0.85, metalness: 0.25, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    M.paint = M.hull;
    M.dark = new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 0.9, metalness: 0.2 });
    M.hole = new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    M.glass = new THREE.MeshStandardMaterial({ color: 0x0a0c0d, roughness: 0.15, metalness: 0.7, emissive: 0xffb860, emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    M.steel = new THREE.MeshStandardMaterial({ color: 0x45403a, roughness: 0.6, metalness: 0.6 });
    M.rusty = new THREE.MeshStandardMaterial({ map: M.hull.map, color: 0x5e402c, roughness: 0.9, metalness: 0.3 });
    M.head = new THREE.MeshStandardMaterial({ color: 0x77736a, emissive: 0xfff2d8, emissiveIntensity: 0, roughness: 0.25, metalness: 0.4 });
    M.tail = new THREE.MeshStandardMaterial({ color: 0x5a0808, emissive: 0xff1a10, emissiveIntensity: 0.3, roughness: 0.3 });

    const body = new THREE.Group(); model.add(body);
    const tips = [], spots = [], panes = [];

    // ---------------------------------------------------------------- the hull
    // its side profile (z from the bow's tip back, y up; the hull's own z - the wheelbase's middle is 2 m behind its
    // middle): the bridge's top edge, the roof stepping down at the middle and again over the stern, the sloped stern, the
    // belly over the tracks, the bow sloping up from the front tracks to the bridge's face
    const ZH = 2.0, zm = (zh) => zh - ZH;
    const PROF = [[-18.4, 20.0], [-0.3, 18.3], [-0.3, 17.8], [11.0, 16.0], [11.0, 15.0], [15.8, 14.2], [18.4, 6.0], [17.6, 3.6], [-9.5, 3.6], [-17.6, 14.5]];
    // (its sides lean in a little towards the roof)
    const hwAt = (y) => 7.55 - 0.045 * (y - 3.6);
    let area = 0; for (let i = 0; i < PROF.length; i++) { const a = PROF[i], b = PROF[(i + 1) % PROF.length]; area += a[0] * b[1] - b[0] * a[1]; }
    const ccw = area > 0;
    const insideProf = (z, y) => { let c = false; for (let i = 0, j = PROF.length - 1; i < PROF.length; j = i++) { const [zi, yi] = PROF[i], [zj, yj] = PROF[j]; if ((yi > y) !== (yj > y) && z < (zj - zi) * (y - yi) / (yj - yi) + zi) c = !c; } return c; };
    // a mesh from triangles, each turned to face `want`, UVs projected on the face's own plane (16 m a tile)
    function triMesh(tris, mat, colors) {
      const pos = [], uv = [], col = [];
      for (const t of tris) {
        let [a, b, c, want] = t;
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        if (nx * want[0] + ny * want[1] + nz * want[2] < 0) { const s = b; b = c; c = s; nx = -nx; ny = -ny; nz = -nz; }
        const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), o = t[4] || 0;
        for (const p of [a, b, c]) {
          pos.push(p[0], p[1], p[2]);
          if (ax >= ay && ax >= az) uv.push(p[2] / 16 + o, p[1] / 16); else if (ay >= az) uv.push(p[0] / 16 + o, p[2] / 16); else uv.push(p[0] / 16 + o, p[1] / 16);
          if (colors) col.push(t[5], t[5] * 0.98, t[5] * 0.95);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      return new THREE.Mesh(g, mat);
    }
    {
      const tris = [], n = PROF.length;
      const side = (sx, p) => [sx * hwAt(p[1]), p[1], zm(p[0])];
      const idx = THREE.ShapeUtils.triangulateShape(PROF.map(([z, y]) => new THREE.Vector2(z, y)), []);
      for (const sx of [-1, 1]) for (const [i, j, k] of idx) tris.push([side(sx, PROF[i]), side(sx, PROF[j]), side(sx, PROF[k]), [sx, 0, 0]]);
      for (let i = 0; i < n; i++) {
        const p = PROF[i], q = PROF[(i + 1) % n], dz = q[0] - p[0], dy = q[1] - p[1];
        const want = ccw ? [0, -dz, dy] : [0, dz, -dy];
        const a = side(-1, p), b = side(1, p), c = side(1, q), d = side(-1, q);
        tris.push([a, b, c, want], [a, c, d, want]);
      }
      const hull = triMesh(tris, M.hull); hull.castShadow = true; hull.receiveShadow = true; body.add(hull);
    }
    // ---- plates riveted over the sides, every shade of rust (a few hundred, as one mesh a side)
    {
      const tris = [];
      for (const sx of [-1, 1]) for (let i = 0; i < 150; i++) {
        const w = 1.2 + rnd() * 4.5, h = 0.8 + rnd() * 3.2, z0 = -18 + rnd() * 36, y0 = 3.8 + rnd() * 15.5;
        if (!insideProf(z0, y0) || !insideProf(z0 + w, y0) || !insideProf(z0, y0 + h) || !insideProf(z0 + w, y0 + h)) continue;
        const P = (z, y) => [sx * (hwAt(y) + 0.05), y, zm(z)], shade = 0.84 + rnd() * 0.26, o = rnd();
        tris.push([P(z0, y0), P(z0 + w, y0), P(z0 + w, y0 + h), [sx, 0, 0], o, shade], [P(z0, y0), P(z0 + w, y0 + h), P(z0, y0 + h), [sx, 0, 0], o, shade]);
      }
      body.add(triMesh(tris, M.plate, true));
    }
    // (what is bolted to the sides, gathered into a mesh a material: `on` lays a box w proud, h tall, d long flat on the side
    // sx at height y, length zh, its middle off from the skin - leaning in with it)
    const gR = [], gD = [], gS = [], gH = [], fr = [];
    const S = (sx, y, zh, off) => V3(sx * (hwAt(y) + off), y, zm(zh)), on = (list, sx, y, zh, off, w, h, d) => list.push(put(box(w, h, d), sx * (hwAt(y) + off), y, zm(zh), 0, 0, sx * 0.045));
    const framed = (list, sx, y, zh, h, d, t) => { for (const s of [-1, 1]) { on(list, sx, y + s * (h + t) / 2, zh, 0.07, 0.16, t, d + 2 * t); on(list, sx, y, zh + s * (d + t) / 2, 0.07, 0.16, h, t); } };
    // ---- the ledge round the lower hull and the one along the middle, the seams between the sections
    const slopeZ = (y) => -9.5 - 8.1 * (y - 3.6) / 10.9;            // (the bow's face, z at height y)
    for (const sx of [-1, 1]) {
      const z0 = slopeZ(6.6) + 0.3, z1 = 18.1;
      add(body, box(0.45, 0.32, z1 - z0), M.rusty, sx * (hwAt(6.6) + 0.18), 6.6, zm((z0 + z1) / 2));
      add(body, box(0.3, 0.22, 18.2), M.rusty, sx * (hwAt(8.8) + 0.12), 8.8, zm(-0.3 + 9.1));
      for (const [zh, y0, y1] of [[-2.7, 6.8, 18.6], [-0.3, 6.8, 17.9], [11.0, 6.8, 15.8]]) add(body, box(0.22, y1 - y0, 0.3), M.rusty, sx * (hwAt((y0 + y1) / 2) + 0.1), (y0 + y1) / 2, zm(zh));
      // (the lower band's ports and grilles)
      for (let zh = -7; zh < 17; zh += 2.4 + rnd() * 1.2) { const h = 0.5 + rnd() * 0.4, d = 0.6 + rnd() * 0.9, y = 4.7 + rnd() * 0.8; on(gH, sx, y, zh, 0.03, 0.05, h, d); framed(gR, sx, y, zh, h, d, 0.1); if (d > 0.95) for (const q of [-0.25, 0, 0.25]) on(gS, sx, y, zh + q * d, 0.07, 0.05, h, 0.05); else on(gS, sx, y, zh, 0.07, 0.05, 0.06, d); }
      // (the dark hatch in the side, its frame - and on the right a second, smaller one aft)
      const hz = sx > 0 ? 6.6 : 5.4;
      on(gH, sx, 10.2, hz, 0.03, 0.06, 2.1, 2.2); framed(gR, sx, 10.2, hz, 2.1, 2.2, 0.22); on(gR, sx, 11.55, hz, 0.24, 0.5, 0.1, 2.9);
      // (its door run back on a rail beside it, ribbed; the landing outside it, a grating on two brackets inside a handrail; the
      // ladder up to that from under the hull, stood off clear of the ledges, hoops round its upper half)
      on(gD, sx, 11.48, hz + 1.35, 0.13, 0.1, 0.1, 4.9); on(gR, sx, 10.2, hz + 2.6, 0.12, 0.1, 2.2, 2.3); for (const q of [-0.75, 0, 0.75]) { on(gR, sx, 10.2 + q, hz + 2.6, 0.2, 0.08, 0.14, 2.3); on(gD, sx, 11.38, hz + 2.6 + q, 0.2, 0.08, 0.26, 0.2); }
      { const P = (o, dy, dz) => S(sx, 9.0, hz + dz, o).add(V3(0, dy, 0)), R = (l, a, b, r0) => l.push(rodG(a, b, r0, 6)); gR.push(put(box(1.0, 0.09, 0.14), P(0.5, 0, -1.4).x, 9.0, zm(hz - 1.4)), put(box(1.0, 0.09, 0.14), P(0.5, 0, 1.4).x, 9.0, zm(hz + 1.4)), put(box(0.12, 0.12, 2.94), P(1.0, 0, 0).x, 9.0, zm(hz))); for (let q = -6; q <= 6; q++) gD.push(put(box(0.98, 0.04, 0.07), P(0.5, 0, 0).x, 9.03, zm(hz + q * 0.21)));
        for (const z of [-1.4, 1.4]) { R(gR, P(0.9, -0.02, z), S(sx, 7.75, hz + z, -0.05), 0.07); R(gS, P(1.0, 0, z), P(1.0, 1.1, z), 0.035); for (const y of [0.6, 1.1]) R(gS, P(1.0, y, z), P(0.05, y, z), 0.03); } R(gS, P(1.0, 0, 0.35), P(1.0, 1.1, 0.35), 0.035); for (const y of [0.6, 1.1]) R(gS, P(1.0, y, 0.35), P(1.0, y, 1.4), 0.03); R(gS, P(1.0, 0, -0.55), P(1.0, 1.1, -0.55), 0.035); for (const y of [0.6, 1.1]) R(gS, P(1.0, y, -1.4), P(1.0, y, -0.55), 0.03);
        const lz = hz - 0.1, lx = P(1.11, 0, 0).x, Lp = (y, dz, o) => V3(lx + sx * (o || 0), y, zm(lz + dz)); for (const dz of [-0.33, 0.33]) { R(gS, Lp(3.75, dz), Lp(10.1, dz), 0.05); for (const y of [4.3, 6.75]) R(gS, Lp(y, dz), S(sx, y, lz + dz, -0.05), 0.04); } for (let y = 3.95; y < 9.1; y += 0.35) R(gS, Lp(y, -0.33), Lp(y, 0.33), 0.03);
        for (let y = 5.9; y < 10.2; y += 0.7) { const h = []; for (let q = 0; q <= 8; q++) { const a = Math.PI * q / 8; h.push(Lp(y, -Math.cos(a) * 0.4, Math.sin(a) * 0.62)); } gS.push(wire(h, 0.022, 3, 7)); } for (const q of [0.25, 0.5, 0.75]) { const a = Math.PI * q; R(gS, Lp(5.9, -Math.cos(a) * 0.4, Math.sin(a) * 0.62), Lp(10.1, -Math.cos(a) * 0.4, Math.sin(a) * 0.62), 0.02); } }
      if (sx > 0) { on(gH, sx, 11.5, 13.35, 0.03, 0.06, 1.1, 0.9); framed(gR, sx, 11.5, 13.35, 1.1, 0.9, 0.14); }
      // (the big ventilators in the upper hull, louvred in their frames; a valve panel with its hand wheel and a pipe up from it
      // over the edge of the roof; the row of work lamps under the middle ledge)
      for (const [zh, y, h, d] of [[-8.2, 15.2, 1.7, 2.8], [4.6, 14.1, 1.5, 2.6], [-6.4, 10.6, 1.2, 2.0]]) { on(gH, sx, y, zh, 0.03, 0.06, h, d); framed(gR, sx, y, zh, h, d, 0.16); const n = Math.round(h / 0.24); for (let q = 0; q < n; q++) gR.push(put(box(0.2, 0.035, d), sx * (hwAt(y) + 0.09), y - h / 2 + (q + 0.5) * h / n, zm(zh), 0, 0, -sx * 0.6)); on(gR, sx, y, zh, 0.12, 0.08, h, 0.1); }
      { const zh = -4.2; on(gR, sx, 10.4, zh, 0.1, 0.24, 1.5, 1.1); const w = S(sx, 10.55, zh, 0.4); gS.push(rodG(S(sx, 10.55, zh, 0.1), w, 0.05, 8), put(new THREE.TorusGeometry(0.3, 0.035, 5, 16).rotateY(Math.PI / 2), w.x, w.y, w.z)); for (let q = 0; q < 2; q++) gS.push(rodG(w.clone().add(V3(0, Math.cos(q * 1.571 + 0.78) * 0.3, Math.sin(q * 1.571 + 0.78) * 0.3)), w.clone().add(V3(0, -Math.cos(q * 1.571 + 0.78) * 0.3, -Math.sin(q * 1.571 + 0.78) * 0.3)), 0.025, 5));
        gR.push(wire([S(sx, 11.0, zh, 0.24), S(sx, 11.6, zh, 0.26), S(sx, 14, zh, 0.24), S(sx, 17.2, zh, 0.24), S(sx, 18.3, zh, 0.2), S(sx, 18.95, zh, -0.05), S(sx, 19.0, zh, -0.6), S(sx, 18.3, zh, -0.95)], 0.15, 7, 22)); for (const y of [12.2, 14, 15.8, 17.3]) on(gD, sx, y, zh, 0.2, 0.42, 0.12, 0.44); }
      for (const zh of [-5, 1.6, 12.2]) { const p = S(sx, 9.25, zh, 0.28); gD.push(put(box(0.36, 0.3, 0.34), p.x, p.y, p.z), put(box(0.6, 0.05, 0.42), p.x + sx * 0.02, p.y + 0.18, p.z)); }
      // (the small windows high up near the bow, and over the middle)
      for (let k = 0; k < 4; k++) panes.push(add(body, box(0.06, 0.42, 0.62), M.glass, sx * (hwAt(19.1) + 0.04), 19.1, zm(-17.2 + k * 1.3)));
      for (let k = 0; k < 4; k++) framed(fr, sx, 19.1, -17.2 + k * 1.3, 0.42, 0.62, 0.08); on(gR, sx, 19.5, -15.25, 0.16, 0.34, 0.06, 5.0); for (let k = 0; k < 3; k++) framed(gR, sx, 17.2, 0.9 + k * 0.9, 0.32, 0.5, 0.08);
      for (let k = 0; k < 3; k++) add(body, box(0.06, 0.32, 0.5), M.glass, sx * (hwAt(17.2) + 0.04), 17.2, zm(0.9 + k * 0.9));
      // (vertical ribs and a ladder up the stern quarter)
      for (const zh of [12.6, 14.1]) add(body, box(0.16, 7.2, 0.18), M.rusty, sx * (hwAt(10.5) + 0.08), 10.5, zm(zh));
    }
    // ---- the bridge's face: its row of small windows; the bow below it, the loading ramp let into it, the floodlights
    {
      const bz = (y) => -18.4 + 0.8 * (20 - y) / 5.5;              // (the bridge's face leans back a touch)
      for (let k = 0; k < 9; k++) { const x = -5.2 + k * 1.3; panes.push(add(body, box(0.72, 0.5, 0.06), M.glass, x, 18.6, zm(bz(18.6)) - 0.03)); }
      // (a frame round each window and a brow over the row - of the panes, so out of the way from inside - and the bow's lip
      // under the bridge, bolted along)
      for (let k = 0; k < 9; k++) { const x = -5.2 + k * 1.3, z = zm(bz(18.6)) - 0.05; for (const s of [-1, 1]) fr.push(put(box(0.88, 0.09, 0.16), x, 18.6 + s * 0.295, z), put(box(0.09, 0.5, 0.16), x + s * 0.405, 18.6, z)); } fr.push(put(box(12.2, 0.07, 0.5), 0, 19.1, zm(bz(19.1)) - 0.2, 0.16));
      panes.push(add(body, mergeR(fr), M.rusty, 0, 0, 0)); gR.push(put(box(13.6, 0.35, 0.3), 0, 14.62, zm(bz(14.6)) + 0.02)); for (let k = -9; k <= 9; k++) gS.push(put(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 6).rotateX(Math.PI / 2), k * 0.72, 14.62, zm(bz(14.6)) - 0.15));
      // the ramp: a plate the width of the bow, hinged at its foot, its ribs across it (its group's +y runs up the bow's
      // face, -z out of it)
      const rampG = new THREE.Group(); rampG.position.set(0, 3.6, zm(-9.5)); rampG.rotation.x = -Math.atan2(8.1, 10.9); body.add(rampG);
      const L = 7.6;
      add(rampG, box(8.6, L, 0.25), M.rusty, 0, L / 2, -0.15);
      // (its ribs and edge beams; the hinge along its foot, a ram up each side to work it, the latches at its head and the two
      // hoist cables off their sheaves)
      { const d = [], u = [], s = []; for (let k = 1; k < 7; k++) d.push(put(box(8.4, 0.14, 0.12), 0, k * L / 7, -0.33)); for (const sx of [-1, 1]) { u.push(put(box(0.3, L, 0.3), sx * 4.3, L / 2, -0.2), put(box(0.7, 0.8, 0.45), sx * 5.0, L - 0.2, -0.2), put(box(0.6, 0.7, 0.4), sx * 5.0, 0.55, -0.2)); d.push(rodG(V3(sx * 5.0, 0.6, -0.42), V3(sx * 5.0, 4.4, -0.42), 0.17, 12), put(cylX(0.13, 0.13, 0.75, 10), sx * 4.95, 0.6, -0.42), put(cylX(0.13, 0.13, 0.75, 10), sx * 4.95, L - 0.2, -0.42)); s.push(rodG(V3(sx * 5.0, 4.4, -0.42), V3(sx * 5.0, L - 0.2, -0.42), 0.09, 10));
          d.push(put(box(0.5, 0.5, 0.25), sx * 2.6, L + 0.15, -0.22), put(cylX(0.28, 0.28, 0.16, 14), sx * 3.5, L + 1.4, -0.32)); u.push(put(box(0.12, 0.7, 0.5), sx * 3.5 - 0.16, L + 1.35, -0.2), put(box(0.12, 0.7, 0.5), sx * 3.5 + 0.16, L + 1.35, -0.2)); s.push(rodG(V3(sx * 3.5, L + 1.4, -0.6), V3(sx * 3.5, L * 0.86, -0.42), 0.035, 6), put(new THREE.TorusGeometry(0.12, 0.04, 5, 12), sx * 3.5, L * 0.86, -0.42)); }
        s.push(put(cylX(0.13, 0.13, 8.8, 10), 0, 0.05, -0.28)); for (let k = -3; k <= 3; k++) d.push(put(cylX(0.19, 0.19, 0.6, 10), k * 1.35, 0.05, -0.28)); for (let k = 0; k < 7; k++) for (let q = -3; q <= 3; q++) s.push(put(box(0.7, 0.06, 0.05), q * 1.1 + (k & 1 ? 0.28 : -0.28), (k + 0.5) * L / 7, -0.29)); add(rampG, mergeG(d), M.dark, 0, 0, 0); add(rampG, mergeR(u), M.rusty, 0, 0, 0); add(rampG, mergeG(s), M.steel, 0, 0, 0); }
      // (floodlights across the bow, under the bridge)
      for (const x of [-4.6, -1.6, 1.6, 4.6]) {
        const y = 13.1, z = zm(slopeZ(y)) - 0.3;
        add(body, box(0.85, 0.8, 0.6), M.dark, x, y, z);
        // (a hood and three bars over each, the fork it hangs in off the bow, its conduit)
        gD.push(put(box(1.0, 0.07, 0.75), x, y + 0.43, z - 0.1)); gS.push(put(new THREE.TorusGeometry(0.34, 0.035, 6, 20), x, y, z - 0.32)); for (const q of [-0.2, 0, 0.2]) gS.push(put(box(0.74, 0.035, 0.035), x, y + q, z - 0.36)); for (const s of [-1, 1]) gR.push(put(box(0.09, 0.3, 1.5), x + s * 0.47, y, z + 0.45)); gD.push(rodG(V3(x, y + 0.35, z + 0.2), V3(x, y + 0.75, z + 0.0), 0.05, 6));
        add(body, new THREE.CircleGeometry(0.32, 16), M.head, x, y, z - 0.31, 0, Math.PI, 0);
        if (Math.abs(x) > 3) {
          const sl = new THREE.SpotLight(0xfff0d8, 0, 160, 0.55, 0.5, 1.2);
          sl.position.copy(toRoot(V3(x, y, z - 0.4))); sl.target.position.copy(toRoot(V3(x * 1.4, 0, z - 60)));
          rootG.add(sl); rootG.add(sl.target); sl.visible = false; spots.push(sl);
        }
      }
      // (a red lamp each side of the stern)
      for (const sx of [-1, 1]) add(body, box(0.1, 0.4, 0.4), M.tail, sx * (hwAt(7.5) + 0.06), 7.5, zm(17.9));
      gD.push(put(cylX(0.06, 0.06, 9.2, 8), 0, 13.85, zm(slopeZ(13.85)) - 0.04));
      // (the stern: the engine room's three louvred air intakes in one frame, two fat exhaust pipes up from between the ledges
      // and over the top edge, tow eyes and a bumper beam at its foot, a lamp's guard each side)
      { const G = new THREE.Group(); G.position.set(0, 14.2, zm(15.8)); G.rotation.x = -Math.atan2(2.6, 8.2); body.add(G); const h = [], u = [], s = [], d = []; for (const x of [-3.1, 0, 3.1]) { h.push(put(box(2.6, 3.0, 0.06), x, -3.6, 0.03)); for (let q = 0; q < 9; q++) u.push(put(box(2.6, 0.05, 0.26), x, -4.95 + q * 0.335, 0.12, 0.6)); } for (const x of [-4.55, -1.55, 1.55, 4.55]) u.push(put(box(0.32, 3.5, 0.3), x, -3.6, 0.13)); for (const y of [-1.95, -5.25]) u.push(put(box(9.42, 0.3, 0.32), 0, y, 0.13));
        for (const sx of [-1, 1]) { u.push(wire([V3(sx * 5.7, -7.2, -0.2), V3(sx * 5.7, -7.0, 0.3), V3(sx * 5.7, -6.4, 0.42), V3(sx * 5.7, -3, 0.42), V3(sx * 5.7, -0.4, 0.42), V3(sx * 5.7, 0.9, 0.3), V3(sx * 5.7, 1.7, 0.1)], 0.32, 10, 18)); for (const y of [-6.3, -4.2, -2.2, -0.4]) d.push(put(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 14), sx * 5.7, y, 0.42), put(box(0.2, 0.16, 0.6), sx * 5.7, y, 0.2)); d.push(put(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 14), sx * 5.7, 1.72, 0.1, -0.12)); }
        u.push(put(box(13.4, 0.5, 0.4), 0, -8.0, 0.12)); for (const x of [-3.4, 3.4]) { d.push(put(box(0.24, 0.8, 0.7), x, -8.0, 0.55)); s.push(put(new THREE.TorusGeometry(0.34, 0.1, 7, 18), x, -8.25, 0.85, 0, Math.PI / 2)); } for (let q = -8; q <= 8; q++) s.push(put(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 6).rotateX(Math.PI / 2), q * 0.78, -8.0, 0.35));
        add(G, mergeG(h), M.hole, 0, 0, 0); add(G, mergeR(u), M.rusty, 0, 0, 0); add(G, mergeG(s), M.steel, 0, 0, 0); add(G, mergeG(d), M.dark, 0, 0, 0); }
    }
    // ---- pipe runs along both sides under the middle ledge, on their brackets, bent into the hull at each end, flanged where
    // they join (they crossed the front of the hatch); the two exhaust stacks over the engine room: a flange at the foot, bands,
    // the rain cap on three struts
    {
      for (const sx of [-1, 1]) for (const [y, r] of [[8.32, 0.2], [7.82, 0.13]]) { const o = r + 0.12;
        gR.push(wire([S(sx, y, -11, -0.3), S(sx, y, -11, o - 0.1), S(sx, y, -10.6, o), S(sx, y, -9.8, o), S(sx, y, 0, o), S(sx, y, 9.8, o), S(sx, y, 10.6, o), S(sx, y, 11, o - 0.1), S(sx, y, 11, -0.3)], r, 7, 22));
        for (let zh = -9.4; zh <= 9.6; zh += 2.7) { const p = S(sx, y, zh, o); gD.push(put(new THREE.CylinderGeometry(r + 0.05, r + 0.05, 0.12, 10).rotateX(Math.PI / 2), p.x, p.y, p.z), put(box(o + 0.1, 0.1, 0.12), p.x - sx * o / 2, p.y, p.z)); } }
      const ry = (zh) => 17.8 - 1.8 * (zh + 0.3) / 11.3;
      for (const x of [-2.4, -1.2]) { const y0 = ry(8.5), z = zm(8.5); gR.push(put(new THREE.CylinderGeometry(0.35, 0.4, 3.2, 14), x, y0 + 1.6, z), put(new THREE.CylinderGeometry(0.55, 0.6, 0.24, 14), x, y0 + 0.08, z)); gD.push(put(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 14), x, y0 + 3.21, z), put(new THREE.CylinderGeometry(0.1, 0.58, 0.22, 14), x, y0 + 3.62, z)); for (const y of [1.0, 2.0, 3.05]) gD.push(put(new THREE.CylinderGeometry(0.43 - y * 0.016, 0.43 - y * 0.016, 0.12, 14), x, y0 + y, z)); for (let q = 0; q < 3; q++) { const a = q * 2.094; gS.push(rodG(V3(x + Math.cos(a) * 0.37, y0 + 3.0, z + Math.sin(a) * 0.37), V3(x + Math.cos(a) * 0.42, y0 + 3.54, z + Math.sin(a) * 0.42), 0.03, 5)); } }
    }
    // ---- the roof: machinery housings, vents, the masts and a sensor dish up front, a crane boom over the stern
    {
      const roofY = (zh) => zh < -0.3 ? 20 - 1.7 * (zh + 18.4) / 18.1 : zh < 11 ? 17.8 - 1.8 * (zh + 0.3) / 11.3 : 15 - 0.8 * (zh - 11) / 4.8;
      for (const [x, zh, w, h, d] of [[-3.2, -12, 3.5, 1.4, 4.5], [2.8, -8, 2.6, 1.0, 3.2], [-1.0, -3.5, 5, 1.2, 2.4], [3.0, 3, 2.4, 1.6, 4.2], [-3.4, 6, 2.2, 1.0, 2.8], [0.5, 13.2, 4.4, 1.1, 2.6]]) {
        const y = roofY(zh);
        add(body, box(w, h, d), M.rusty, x, y + h / 2 - 0.15, zm(zh));
        add(body, box(w * 0.8, 0.05, d * 0.7), M.hole, x, y + h - 0.12, zm(zh));
      }
      tubeAB(body, V3(4.8, roofY(-15), zm(-15)), V3(4.8, roofY(-15) + 4.5, zm(-15)), 0.08, M.steel);
      tubeAB(body, V3(-5.4, roofY(-9), zm(-9)), V3(-5.4, roofY(-9) + 3.2, zm(-9)), 0.06, M.steel);
      add(body, cylX(0.04, 0.04, 1.6, 6), M.steel, 4.8, roofY(-15) + 3.6, zm(-15));
      { const d = new THREE.Group(); d.position.set(-4.6, roofY(-16) + 0.9, zm(-16)); body.add(d);
        add(d, cylX(0.25, 0.25, 0.9, 12), M.rusty, 0, -0.45, 0, 0, 0, Math.PI / 2);
        const dish = add(d, new THREE.SphereGeometry(1.1, 18, 8, 0, Math.PI * 2, 0, 0.55), M.steel, 0, 0.2, 0, -1.2, 0, 0); dish.material = Object.assign(M.steel.clone(), { side: THREE.DoubleSide }); const e = new THREE.Euler(-1.2, 0, 0), Q = (x, y, z) => V3(x, y, z).applyEuler(e).add(V3(0, 0.2, 0)), F = Q(0, 1.0 - 1.1 + 0.95 + 0.55, 0), g = [rodG(Q(0, 1.05, 0), V3(0, -0.02, 0.0), 0.07, 8)]; for (let q = 0; q < 3; q++) { const a = q * 2.094; g.push(rodG(Q(Math.cos(a) * 0.52, 0.965, Math.sin(a) * 0.52), F, 0.018, 4)); } g.push(putN(new THREE.CylinderGeometry(0.08, 0.05, 0.16, 8), F, V3(0, 1, 0).applyEuler(e))); add(d, mergeG(g), M.dark, 0, 0, 0); }
      // the crane over the stern: its turntable and winch, the lattice boom out past the stern's edge, the cable down from the
      // sheave at its tip to the hook (it bent forward and down into the roof, the cable inside the hull)
      { const yb = roofY(13.2), a = V3(5.0, yb + 0.8, zm(13.2)), b = V3(5.0, yb + 4.6, zm(20.6)), ax = b.clone().sub(a), side = V3(1, 0, 0), up = ax.clone().normalize().cross(side).normalize(), C = [], n = 9; for (const [s, t] of [[-1, 0], [1, 0], [0, 1]]) C.push((k) => { const w = 0.42 * (1 - 0.72 * k / n); return a.clone().addScaledVector(ax, k / n).addScaledVector(side, s * w).addScaledVector(up, -t * w * 1.5); });
        for (const c of C) gR.push(rodG(c(0), c(n), 0.085, 7)); for (let k = 0; k < n; k++) for (let q = 0; q < 3; q++) gS.push(rodG(C[q](k), C[(q + 1) % 3](k + 1), 0.04, 5)); gR.push(put(new THREE.CylinderGeometry(0.95, 1.05, 0.45, 20), 5.0, yb + 0.1, zm(13.2)), put(box(1.3, 0.9, 1.5), 5.0, yb + 0.7, zm(12.9))); gD.push(put(cylX(0.36, 0.36, 1.0, 14), 5.0, yb + 1.3, zm(12.6)), put(cylX(0.46, 0.46, 0.08, 14), 4.5, yb + 1.3, zm(12.6)), put(cylX(0.46, 0.46, 0.08, 14), 5.5, yb + 1.3, zm(12.6)), put(cylX(0.3, 0.3, 0.14, 16), 5.0, b.y, b.z)); gS.push(put(cylX(0.06, 0.06, 0.5, 8), 5.0, b.y, b.z));
        const hy = 10.4; gS.push(rodG(V3(5.0, yb + 1.62, zm(12.7)), V3(5.0, b.y + 0.3, b.z), 0.025, 4), rodG(V3(5.0, b.y, b.z + 0.3), V3(5.0, hy, b.z + 0.3), 0.025, 4), put(new THREE.TorusGeometry(0.22, 0.065, 6, 14, Math.PI * 1.5), 5.0, hy - 0.62, b.z + 0.3, 0, 0, 2.35)); gD.push(put(box(0.24, 0.5, 0.3), 5.0, hy - 0.18, b.z + 0.3)); }
      // the handrails along the roof's edges on their posts; roof hatches with their wheels, mushroom vents; the masts' feet, stays
      // and the lamp up the tall one, the dish's receiver on its three struts
      { const rails = [[-17.9, -0.9], [0.2, 10.5], [11.5, 15.4]]; for (const sx of [-1, 1]) for (const [z0, z1] of rails) { const n = Math.max(2, Math.round((z1 - z0) / 2.2)), P = (q, h) => { const zh = z0 + (z1 - z0) * q / n, y = roofY(zh); return V3(sx * (hwAt(y) - 0.3), y + h, zm(zh)); }; for (let q = 0; q <= n; q++) gS.push(rodG(P(q, -0.05), P(q, 1.05), 0.04, 5)); for (const h of [0.55, 1.05]) gS.push(rodG(P(0, h), P(n, h), 0.035, 5)); }
        for (const [x, zh] of [[2.8, -13.5], [-4.4, -4.6], [4.2, 8.2]]) { const y = roofY(zh); gR.push(put(new THREE.CylinderGeometry(0.62, 0.68, 0.3, 18), x, y + 0.1, zm(zh))); gS.push(put(new THREE.TorusGeometry(0.26, 0.035, 5, 14), x, y + 0.36, zm(zh), Math.PI / 2), put(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 7), x, y + 0.3, zm(zh)), put(box(0.52, 0.04, 0.05), x, y + 0.36, zm(zh)), put(box(0.05, 0.04, 0.52), x, y + 0.36, zm(zh))); }
        for (const [x, zh] of [[0.2, -14.6], [0.2, -8.2], [-5.2, 2.6], [0.4, 2.2], [-3.6, 13.6]]) { const y = roofY(zh); gR.push(put(new THREE.CylinderGeometry(0.22, 0.26, 0.9, 12), x, y + 0.4, zm(zh)), put(new THREE.CylinderGeometry(0.2, 0.5, 0.26, 14), x, y + 0.95, zm(zh))); }
        const T = V3(4.8, roofY(-15), zm(-15)), t2 = V3(-5.4, roofY(-9), zm(-9)); gD.push(put(box(0.6, 0.16, 0.6), T.x, T.y + 0.05, T.z), put(box(0.5, 0.16, 0.5), t2.x, t2.y + 0.05, t2.z)); gS.push(put(cylX(0.035, 0.035, 1.0, 6), T.x, T.y + 2.9, T.z)); for (const [x, z] of [[1.6, 1.8], [-1.6, 1.8], [0, -2.2]]) { const e = V3(T.x + x * 0.9, 0, T.z + z); e.y = roofY(e.z + ZH) - 0.02; gS.push(rodG(e, V3(T.x, T.y + 3.2, T.z), 0.016, 4)); gD.push(put(box(0.2, 0.1, 0.2), e.x, e.y + 0.03, e.z)); }
        add(body, new THREE.SphereGeometry(0.13, 12, 8), M.tail, T.x, T.y + 4.58, T.z, 0, 0, 0, false); }
    }

    add(body, mergeR(gR), M.rusty, 0, 0, 0); add(body, mergeG(gD), M.dark, 0, 0, 0); add(body, mergeG(gS), M.steel, 0, 0, 0); add(body, mergeG(gH), M.hole, 0, 0, 0, 0, 0, 0, false);

    // ---------------------------------------------------------------- the track units
    // each a belt of steel shoes round two sprockets 3.4 m tall, a side frame over the inside; in its corner of the
    // physics (the game moves it with the suspension and swings it as it steers)
    function shoeTex() {
      const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
      // (u runs along the belt - one shoe a tile - v across it)
      g.fillStyle = '#3b3631'; g.fillRect(0, 0, 64, 128);
      g.fillStyle = '#100d0b'; g.fillRect(0, 0, 5, 128);
      g.fillStyle = '#5e564c'; g.fillRect(14, 4, 14, 120);
      g.fillStyle = '#2a2622'; g.fillRect(30, 4, 6, 120);
      g.fillStyle = 'rgba(160,110,70,0.35)'; for (let i = 0; i < 30; i++) g.fillRect(Math.random() * 64, Math.random() * 128, 4, 6);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    }
    const PITCH = 0.75, BW = 3.6, BT = 0.28;
    function beltGeo(hl, r) {
      const pts = [], n = Math.max(48, Math.round((4 * hl + 2 * Math.PI * r) / 0.25));
      const per = 4 * hl + 2 * Math.PI * r;
      for (let i = 0; i <= n; i++) {
        let s = i / n * per, z, y, nz, ny;
        // (from the bottom of the front sprocket back along the ground, round the back one, forward over the top, round the front)
        if (s < 2 * hl) { z = -hl + s; y = -r; nz = 0; ny = -1; }
        else if ((s -= 2 * hl) < Math.PI * r) { const a = -Math.PI / 2 + s / r; z = hl + Math.cos(a) * r; y = Math.sin(a) * r; nz = Math.cos(a); ny = Math.sin(a); }
        else if ((s -= Math.PI * r) < 2 * hl) { z = hl - s; y = r; nz = 0; ny = 1; }
        else { s -= 2 * hl; const a = Math.PI / 2 + s / r; z = -hl + Math.cos(a) * r; y = Math.sin(a) * r; nz = Math.cos(a); ny = Math.sin(a); }
        pts.push([z, y, nz, ny, i / n * per]);
      }
      const pos = [], uv = [], idx = [], h = BW / 2;
      const ring = (off) => { const s0 = pos.length / 3; for (const p of pts) for (const x of [-h, h]) { pos.push(x, p[1] - p[3] * off, p[0] - p[2] * off); uv.push(p[4] / PITCH, x < 0 ? 0 : 1); } return s0; };
      const o = ring(0), ii = ring(BT);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = o + i * 2, b = a + 2, c = ii + i * 2, d = c + 2;
        idx.push(a, a + 1, b, b, a + 1, b + 1);                              // the shoes (outside)
        idx.push(c, d, c + 1, d, d + 1, c + 1);                              // the inside
        idx.push(a, b, c, b, d, c); idx.push(a + 1, c + 1, b + 1, b + 1, c + 1, d + 1);   // the edges
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    // a stadium (the frame's outline, the side plates), radius r round centres +-hl, as a flat plate t thick across x
    function stadium(hl, r, t) {
      const s = new THREE.Shape(); s.moveTo(-hl, -r); s.lineTo(hl, -r); s.absarc(hl, 0, r, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-hl, r); s.absarc(-hl, 0, r, Math.PI / 2, Math.PI * 1.5, false);
      const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 16 }); g.rotateY(-Math.PI / 2); g.translate(t / 2, 0, 0); return g;
    }
    const cylZ = (r0, r1, len, seg) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24); g.rotateX(Math.PI / 2); return g; };
    // (a sprocket's hub: the drum's face with its raised rim and the axle's cap; its bolts and the slots between)
    const hubG = (s) => mergeG([put(cylX(0.75, 0.75, 0.16, 20), 0, 0, 0), put(new THREE.TorusGeometry(0.7, 0.06, 4, 18).rotateY(Math.PI / 2), s * 0.08, 0, 0), put(new THREE.CylinderGeometry(0.18, 0.26, 0.2, 14), s * 0.15, 0, 0, 0, 0, -s * Math.PI / 2)]), hubR = hubG(1), hubL = hubG(-1);
    const hubB = mergeG([0, 1, 2, 3, 4, 5].flatMap((k) => { const a = k * Math.PI / 3, b = a + Math.PI / 6; return [put(cylX(0.09, 0.09, 0.22, 6), 0, Math.cos(a) * 0.5, Math.sin(a) * 0.5), put(box(0.2, 0.06, 0.06), 0, Math.cos(b) * 0.36, Math.sin(b) * 0.36, b)]; }));
    const units = [], wheels = [];
    const HL = [3.0, 6.3];                 // (the flat runs' half-lengths: front pair, back pair - as the physics has them)
    for (let i = 0; i < 4; i++) {
      const front = i < 2, left = (i & 1) === 0, side = left ? -1 : 1, hl = HL[front ? 0 : 1];
      const corner = new THREE.Group(); corner.position.set(side * trackX, RW - cgH, front ? -cgToFront : cgToRear); rootG.add(corner);
      const flip = new THREE.Group(); corner.add(flip); const spin = new THREE.Group(); flip.add(spin);
      const tex = shoeTex(), tm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0.5, side: THREE.DoubleSide });
      add(corner, beltGeo(hl, RW), tm, 0, 0, 0);
      // (the frame inside the belt, its side plates, the sprockets' hubs and a run of rollers along the bottom)
      // (the frame out to the belt's inner skin: smaller, a slit ran the length of the unit top and bottom you could see through)
      add(corner, stadium(hl, RW - BT - 0.01, BW - 0.3), M.dark, 0, 0, 0);
      for (const sx of [-1, 1]) add(corner, stadium(hl + 0.2, RW - 0.5, 0.12), M.rusty, sx * (BW / 2 + 0.07), 0, 0);
      const hubs = [];
      for (const zz of [-hl, hl]) for (const sx of [-1, 1]) {
        const hg = new THREE.Group(); hg.position.set(sx * (BW / 2 + 0.18), 0, zz); corner.add(hg); hubs.push(hg);
        add(hg, sx > 0 ? hubR : hubL, M.steel, 0, 0, 0); add(hg, hubB, M.dark, 0, 0, 0);
      }
      // (the rollers with their caps; the side frames' bolts all round, the beam along the middle, the ram each side that keeps the
      // belt tight, the scrapers at the ends)
      { const s = [], d = [], u = [], X = BW / 2 + 0.13; for (const sx of [-1, 1]) { for (let zz = -hl + 1.4; zz < hl - 1.2; zz += 1.6) s.push(put(cylX(0.32, 0.32, 0.1, 12), sx * (BW / 2 + 0.15), -RW + 0.75, zz), put(cylX(0.13, 0.13, 0.16, 6), sx * (BW / 2 + 0.17), -RW + 0.75, zz)); const R0 = RW - 0.62; for (let zz = -hl; zz <= hl + 0.01; zz += hl / Math.round(hl / 0.75)) s.push(put(box(0.08, 0.1, 0.1), sx * (X + 0.02), R0, zz)); for (const e of [-1, 1]) for (let q = 1; q < 6; q++) { const a = -Math.PI / 2 + q * Math.PI / 6; s.push(put(box(0.08, 0.1, 0.1), sx * (X + 0.02), Math.sin(a) * R0, e * (hl + 0.2 + Math.cos(a) * R0), -e * a)); }
          for (const e of [-1, 1]) { const z0 = 0.5, z1 = hl - 0.85, zc = (z0 + z1) / 2; u.push(put(box(0.14, 0.5, z1 - z0), sx * (X + 0.05), 0.02, e * zc)); d.push(put(cylZ(0.15, 0.15, (z1 - z0) * 0.55, 10), sx * (X + 0.19), 0.02, e * (z0 + (z1 - z0) * 0.3))); s.push(put(cylZ(0.085, 0.085, (z1 - z0) * 0.42, 8), sx * (X + 0.19), 0.02, e * (z1 - (z1 - z0) * 0.22))); d.push(put(box(0.2, 0.34, 0.16), sx * (X + 0.16), 0.02, e * (z1 - 0.03))); } }
        add(corner, mergeG(s), M.steel, 0, 0, 0); add(corner, mergeG(d), M.dark, 0, 0, 0); add(corner, mergeR(u), M.rusty, 0, 0, 0); }
      // (the yoke it hangs and steers from: a post up each side, outboard of the belt, from the side plates to the belly -
      // drawn each frame to the belly as the unit rides up and down; without it the units floated under the hull)
      const posts = [-1, 1].map((sx) => add(corner, new THREE.BoxGeometry(0.3, 1, 0.7).translate(0, 0.5, 0), M.dark, sx * (BW / 2 + 0.2), 0.2, 0));
      units.push({ tex, hubs, posts, travel: 0, prev: null, i, left });
      wheels.push({ corner, flip, spin, left, front, side, stock: [], pkg: [] });
    }
    const steerG = new THREE.Group(); body.add(steerG);

    // the belts run and the sprockets turn with each unit's own spin (the physics turns it like a wheel of the
    // sprocket's radius)
    function afterWheels() {
      for (const u of units) {
        const w = wheels[u.i], a = u.left ? w.spin.rotation.x : -w.spin.rotation.x;
        if (u.prev !== null) { let d = a - u.prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; u.travel += d * RW; }
        u.prev = a;
        u.tex.offset.x = -u.travel / PITCH;
        // (the sprockets turn as the belt's inner skin they drive - not as 0.75 m wheels rolling on it)
        for (const h of u.hubs) h.rotation.x = -u.travel / (RW - BT);
        // (the belly is 3.6 m up the model)
        for (const p of u.posts) p.scale.y = Math.max(0.05, 3.6 - cgH - w.corner.position.y - 0.2);
      }
    }
    function setPaint(name) { const c = PAINTS[name]; if (c === undefined) return; M.hull.color.setHex(c); M.plate.color.setHex(c); }
    function setLights(o) {
      M.tail.emissiveIntensity = o.brake ? 3 : (o.headlights ? 1.2 : 0.3);
      M.head.emissiveIntensity = o.headlights ? 3.5 : 0;
      M.glass.emissiveIntensity = o.headlights ? 0.6 : 0;          // (the Jawas' lamps on behind the windows at night)
      for (const s of spots) { s.visible = !!o.headlights; s.intensity = o.headlights ? 900 : 0; }
    }
    const noop = () => {};
    afterWheels();
    return {
      root: rootG, model, exterior: model, interior: model, wheels, steerWheel: steerG,
      // (the bridge: behind its windows, 18 m up)
      eye: toRoot(V3(-1.3, 18.5, zm(-17.3))),
      exhaustTips: tips, materials: M, headlights: spots, tailLens: [], mirrors: [],
      // (on the bridge the windows' panes would fill the view, a hand's breadth from the eye: you look out past them)
      setPaint, setLights, setInteriorVisible(v, cockpit) { for (const p of panes) p.visible = !cockpit; }, setTires: noop, setTransmission: noop, drawCluster: noop, drawScreen: noop, setChute: noop,
      afterWheels, variant: 'sandcrawler', cls: 'sandcrawler',
    };
  }

  root.HCSandcrawler = { build };
})(typeof self !== 'undefined' ? self : this);
