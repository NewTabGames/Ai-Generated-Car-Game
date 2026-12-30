/* Hellcat Drive — drag wheels, for anything with wheels: fat smooth slicks on deep polished beadlocks at the back, tall
   skinny front runners at the front. Built to each vehicle's own wheels (their radius, width and place), so the physics' tyres
   (vehicle.js: DRAG_PKG) and what's drawn agree. And road wheels for what's built for the dirt (ROAD_PKG): the same size all
   round, a flat grooved tread on a satin five-spoke. And sand tyres (SAND_PKG): paddles across a smooth carcass, ribbed fronts. Made the first time they're put on; the stock wheels are hidden, not lost. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;

  function merge(THREE, list) {
    let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni); let v = 0, k = 0;
    for (const g of list) {
      const c = g.attributes.position.count; P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, v * 2);
      if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = g.index.array[i] + v; else for (let i = 0; i < c; i++) I[k++] = i + v;
      v += c; g.dispose();
    }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); o.setIndex(new THREE.BufferAttribute(I, 1));
    return o;
  }

  let shared = null;
  function mats(THREE) {
    if (shared) return shared;
    // the slick: scuffed smooth rubber, white letters round the outer wall (u round the tyre, v across it, outer side up)
    const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#1b1b1c'; g.fillRect(0, 0, 2048, 512);
    for (let i = 0; i < 900; i++) { const s = 20 + (i * 37) % 14; g.fillStyle = `rgba(${s},${s},${s},0.5)`; g.fillRect((i * 619) % 2048, 170 + (i * 83) % 172, 30 + (i * 13) % 90, 1); }
    g.fillStyle = '#e9e9e4'; g.font = 'italic 900 66px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k < 4; k++) { g.save(); g.translate(256 + k * 512, 72); g.scale(k & 1 ? 1.25 : 1.5, 1); g.fillText(k & 1 ? 'SLICK' : 'DRAG', 0, 0); g.restore(); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 8;
    const D = THREE.DoubleSide;
    // the road tyre: four grooves round it, slanted cuts across the blocks between them
    const c2 = document.createElement('canvas'); c2.width = 2048; c2.height = 512; const q = c2.getContext('2d');
    q.fillStyle = '#1f1f21'; q.fillRect(0, 0, 2048, 512); q.fillStyle = '#29292b'; q.fillRect(0, 176, 2048, 160);
    q.strokeStyle = '#0b0b0c'; q.lineWidth = 3; for (let x = -40; x < 2100; x += 32) { q.beginPath(); q.moveTo(x, 172); q.lineTo(x + 20, 214); q.moveTo(x + 8, 236); q.lineTo(x + 20, 276); q.moveTo(x + 20, 298); q.lineTo(x, 340); q.stroke(); }
    q.fillStyle = '#060607'; for (const y of [206, 240, 272, 306]) q.fillRect(0, y - 5, 2048, 9);
    const map2 = new THREE.CanvasTexture(c2); map2.colorSpace = THREE.SRGBColorSpace; map2.wrapS = THREE.RepeatWrapping; map2.anisotropy = 8;
    return (shared = {
      tyre: new THREE.MeshStandardMaterial({ map, roughness: 0.86, metalness: 0 }), tyreT: new THREE.MeshStandardMaterial({ map: map2, roughness: 0.84, metalness: 0 }), tyreS: new THREE.MeshStandardMaterial({ color: 0x1d1d1f, roughness: 0.88, metalness: 0 }),
      polishT: new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.42, metalness: 0.55, side: D }),
      polish: new THREE.MeshStandardMaterial({ color: 0xeef1f4, roughness: 0.2, metalness: 0.88, side: D }),
      dark: new THREE.MeshStandardMaterial({ color: 0x121315, roughness: 0.42, metalness: 0.55, side: D }),
    });
  }

  // one wheel, its outer face at +x. R, W: the tyre; rear: the slick on its beadlock; round: a bike's (it leans)
  const cache = new Map();
  // sand: 'p' paddles, 's' ribs - their tips on R, the carcass that much smaller. turned: for a wheel that's the other side's turned round (its
  // paddles laid the other way: they pointed backwards on every left one)
  function wheelGeos(THREE, R0, W, rear, round, road, sand, turned) {
    const key = [R0.toFixed(3), W.toFixed(3), rear, round, !!road, sand || '', sand === 'p' && !!turned].join(), R = sand === 'p' ? R0 * 0.925 : sand ? R0 * 0.965 : R0;
    if (cache.has(key)) return cache.get(key);
    const h = W / 2, rr = R * (road ? 0.69 : rear ? 0.55 : 0.7), S = R - rr, rh = h * (rear || road ? 0.86 : 0.8);
    const X = (geo, x, y, z) => geo.translate(x, y, z), cyl = (r0, r1, w, n, open) => new THREE.CylinderGeometry(r0, r1, w, n, 1, !!open).rotateZ(-Math.PI / 2);
    // tyre: bead, the wall bulging out over the rim, a square shoulder, the flat tread (a bike's crowned right over)
    const pts = [], slim = round && !rear && !road, wall = [[rr - 0.004 * R, rh * 0.96, 0], [rr + S * 0.1, rh * 1.05, 0.06], [rr + S * 0.32, h * 0.99, 0.13], [rr + S * (slim ? 0.46 : 0.55), h, 0.2], [rr + S * (slim ? 0.63 : 0.78), h * 0.96, 0.27]];
    const sh = slim ? [[R - S * 0.21, h * 0.84, 0.31], [R - S * 0.09, h * 0.6, 0.36], [R - S * 0.022, h * 0.32, 0.42], [R, 0.0001, 0.5]] : round ? [[R - S * 0.13, h * 0.84, 0.31], [R - S * 0.05, h * 0.6, 0.36], [R - S * 0.012, h * 0.32, 0.42], [R, 0.0001, 0.5]] : [[R - S * 0.07, h * 0.93, 0.31], [R - S * 0.02, h * 0.86, 0.34], [R, h * 0.76, 0.37], [R, 0.0001, 0.5]];
    const half = wall.concat(sh); for (const p of half) pts.push([p[0], p[1], 1 - p[2]]); for (let i = half.length - 2; i >= 0; i--) pts.push([half[i][0], -half[i][1], half[i][2]]);
    const N = 64, lathe = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), N), uv = lathe.attributes.uv;
    for (let i = 0; i <= N; i++) for (let j = 0; j < pts.length; j++) uv.setXY(i * pts.length + j, i / N, pts[j][2]);
    lathe.rotateZ(-Math.PI / 2);            // (its axis along +x)
    { const id = lathe.index, p = lathe.attributes.position, n = lathe.attributes.normal, a = Math.floor(pts.length / 2); if (p.getY(a) * n.getY(a) + p.getZ(a) * n.getZ(a) < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      // (the faces wound the way the normals point)
      const A = id.getX(0), B = id.getX(1), C = id.getX(2), v = (q) => new THREE.Vector3().fromBufferAttribute(p, q), f = v(B).sub(v(A)).cross(v(C).sub(v(A)));
      const m = new THREE.Vector3().fromBufferAttribute(n, A); if (f.lengthSq() > 0 ? f.dot(m) < 0 : false) for (let i = 0; i < id.count; i += 3) { const t = id.getX(i + 1); id.setX(i + 1, id.getX(i + 2)); id.setX(i + 2, t); } }
    const pol = [], drk = [], T = R * 0.012, face = rh * (road ? 0.62 : rear ? 0.3 : 0.42);
    // the barrel, stepped down to a deep dish, and its lips
    pol.push(cyl(rr * 0.985, rr * 0.985, rh * 2, 48, true));
    for (const s of [1, -1]) pol.push(X(new THREE.TorusGeometry(rr * 0.995, T, 8, 56).rotateY(Math.PI / 2), s * rh, 0, 0));
    pol.push(X(new THREE.TorusGeometry(rr * 0.9, T * 0.9, 6, 48).rotateY(Math.PI / 2), face + T * 1.5, 0, 0));
    if (rear && !road) {          // the beadlock: a black ring clamping the bead, its bolts all the way round
      drk.push(X(new THREE.RingGeometry(rr * 0.97, rr * 1.13, 56).rotateY(Math.PI / 2), rh * 1.05 + T * 1.6, 0, 0), X(cyl(rr * 1.13, rr * 1.13, T * 2.4, 56, true), rh * 1.05 + T * 0.4, 0, 0));
      for (let k = 0; k < 20; k++) { const a = (k + 0.5) * TAU / 20; pol.push(X(cyl(T * 0.95, T * 0.95, T * 1.6, 6), rh * 1.05 + T * 2.1, Math.cos(a) * rr * 1.055, Math.sin(a) * rr * 1.055)); }
    }
    // five spokes: a broad polished blade each, waisted, a black slot milled down its middle
    const w0 = rr * (rear ? 0.17 : 0.13), w1 = rr * (rear ? 0.12 : 0.075), r0 = rr * 0.2, r1 = rr * 0.985, d = R * (rear ? 0.055 : 0.04);
    for (let k = 0; k < 5; k++) {
      const s = new THREE.Shape(); s.moveTo(-w0, r0); s.quadraticCurveTo(-w1 * 0.8, (r0 + r1) / 2, -w1 * 1.5, r1); s.lineTo(w1 * 1.5, r1); s.quadraticCurveTo(w1 * 0.8, (r0 + r1) / 2, w0, r0); s.closePath();
      const b = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: T * 0.6, bevelSize: T * 0.5, bevelSegments: 2, curveSegments: 6 });
      b.rotateY(Math.PI / 2); b.translate(face - d, 0, 0); b.rotateX(k * TAU / 5); pol.push(b);
      const m = new THREE.BoxGeometry(T * 0.5, (r1 - r0) * 0.52, w1 * 0.7); m.translate(face + T * 0.62, r0 + (r1 - r0) * 0.52, 0); m.rotateX(k * TAU / 5); drk.push(m);
    }
    // the hub, its spun cap and five nuts; the dark back of the wheel (the brake behind it out of sight)
    pol.push(X(cyl(rr * 0.27, rr * 0.29, d * 1.4, 32), face - d * 0.45, 0, 0), X(cyl(rr * 0.105, rr * 0.13, d * 0.9, 24), face + d * 0.65, 0, 0));
    for (let k = 0; k < 5; k++) { const a = (k + 0.5) * TAU / 5; drk.push(X(cyl(rr * 0.03, rr * 0.03, d * 0.7, 6), face + d * 0.5, Math.cos(a) * rr * 0.195, Math.sin(a) * rr * 0.195)); }
    drk.push(X(new THREE.CircleGeometry(rr * 0.98, 40).rotateY(Math.PI / 2), -rh * 0.35, 0, 0));
    // (the valve in the barrel)
    drk.push(X(cyl(T * 0.4, T * 0.4, R * 0.06, 6), rh * 0.75, Math.cos(0.63) * rr * 0.93, Math.sin(0.63) * rr * 0.93));
    let tyre = lathe;
    if (sand) {
      const L = [lathe], up = R0 - R; lathe.deleteAttribute('uv'); lathe.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(lathe.attributes.position.count * 2), 2));
      if (sand === 'p') {          // each paddle: a rubber blade right across the tread, cupped (its ends lead) on a thick root
        const fw = turned ? -1 : 1, N = Math.max(12, Math.min(20, Math.round(TAU * R0 / (0.3 * R0 + 0.04))));
        for (let k = 0; k < N; k++) for (const s of [-1, 0, 1]) {
          const w = s ? h * 0.62 : h * 0.72, b = new THREE.BoxGeometry(w, up + R * 0.03, R0 * 0.034), p = b.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setZ(i, p.getZ(i) * 2); b.computeVertexNormals();
          const drop = round && s ? R0 * 0.06 : s ? R0 * 0.012 : 0; if (s) { b.rotateZ(-s * (round ? 0.5 : 0.09)); b.rotateY(fw * s * 0.3); }
          b.translate(s * h * (round ? 0.5 : 0.6), (R0 + R * 0.97) / 2 - drop, s ? -fw * R0 * 0.03 : 0); b.rotateX(k * TAU / N); L.push(b);
        }
      } else for (const f of round ? [0] : [-0.5, 0, 0.5]) {          // the ribs: three (a bike's: one) running round it
        const w = h * (f ? 0.13 : 0.2), g = new THREE.CylinderGeometry(R0, R0, w, 56, 1, true).rotateZ(-Math.PI / 2).translate(f * h, 0, 0); L.push(g);
        for (const s of [-1, 1]) { const q = new THREE.RingGeometry(R * 0.985, R0, 56).rotateY(s * Math.PI / 2).translate(f * h + s * w / 2, 0, 0); L.push(q); }
      }
      tyre = merge(THREE, L);
    }
    const out = { tyre, polish: merge(THREE, pol), dark: merge(THREE, drk) };
    cache.set(key, out); return out;
  }

  // a wheel's stock size, as drawn: how far out it reaches and how wide its tyre is, in its own frame
  function measure(THREE, holder) {
    holder.updateWorldMatrix(true, true);
    const inv = holder.matrixWorld.clone().invert(), v = new THREE.Vector3(), M = new THREE.Matrix4(); let R = 0; const seen = [];
    const visit = (o) => { if (!o.visible) return; if (o.isMesh && !o.isInstancedMesh) { const p = o.geometry.attributes.position; M.multiplyMatrices(inv, o.matrixWorld); for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(M); const q = Math.hypot(v.y, v.z); if (q > R) R = q; seen.push(v.x, q); } } for (const c of o.children) visit(c); };
    for (const c of holder.children) visit(c);
    let lo = 0, hi = 0; for (let i = 0; i < seen.length; i += 2) if (seen[i + 1] > R * 0.8) { if (seen[i] < lo) lo = seen[i]; if (seen[i] > hi) hi = seen[i]; }
    return { R, W: 2 * Math.min(-lo, hi) || 2 * Math.max(-lo, hi) };
  }

  // teach a model the drag wheels: its own setTires sees the tyre they replace, the wheels are swapped over it
  function fit(THREE, model, opts) {
    const V = (opts && opts.VEH) || root.HCVehicle, own = model.setTires, round = !!(opts && opts.round);
    if (!V.DRAG_BASE || !model.wheels || !own) return model;
    // (its own rubber: with one lot of it between them all, the first vehicle's dirt was on everybody's, and nobody else's showed)
    const kit = [], mine = {}, mat = (n) => mine[n] || (mine[n] = mats(THREE)[n].clone());
    // (is it one that's turned round? by which way its axle points; a mirrored one isn't)
    const turnedRound = (o) => { model.root.updateWorldMatrix(true, false); o.updateWorldMatrix(true, false); const M = model.root.matrixWorld.clone().invert().multiply(o.matrixWorld); return (M.elements[0] < 0) !== (M.determinant() < 0); };
    model.setTires = function (front, rear) {
      const f = V.DRAG_BASE(front), r = V.DRAG_BASE(rear);
      own.call(model, f || front, r || rear); let fresh = false;
      for (const w of model.wheels) {
        const name = w.front ? front : rear, on = !!V.DRAG_BASE(name), road = on && !!V.TIRES[name].roadOf, sand = on && V.TIRES[name].sandOf ? (/~P$/.test(name) ? 'p' : 's') : '', q0 = road ? 't' : sand || 'g', fat = sand ? sand === 'p' : !w.front;
        for (const holder of [w.spin, w.tag]) {
          if (!holder) continue;
          let k = kit.find((x) => x.holder === holder);
          if (!k && !on) continue;
          // (a bike's drawn with one wheel at each axle: the other side's holder is empty, and stays so. A wheel put in it rides up
          // through the real one's tread whenever the bike leans)
          if (!k) { let any = false; holder.traverse((o) => { if (o.isMesh) any = true; }); if (!any) continue; }
          if (!k || (on && !k[q0])) {
            // (the stock wheel into a group of its own, to hide as one)
            const T = V.TIRES[V.DRAG_BASE(name)]; if (!k) { const m = measure(THREE, holder), stock = new THREE.Group(); for (const c of holder.children.slice()) stock.add(c); holder.add(stock); k = { holder, stock, m }; kit.push(k); }
            const m = k.m;
            const R = T && T.radius ? T.radius / holder.scale.x : opts && opts.radius ? opts.radius(w.front) : m.R, W0 = m.W;
            const shut = !road && !sand && !!model.shutIn, W = road ? W0 : shut && !w.front ? Math.min(W0 + 0.02, 0.95 * R) : sand ? W0 * (sand === 'p' ? 1.08 : 0.88) : w.front ? Math.max(Math.min(W0, 0.42 * R), 0.62 * W0) * (round ? 0.82 : 1) : model.hugged ? W0 * 0.94 : Math.max(W0, Math.min(W0 + 0.26 * R, 0.95 * R));
            const G = wheelGeos(THREE, R, W, fat, round, road, sand, sand === 'p' && turnedRound(holder)), g = new THREE.Group();
            for (const q of ['tyre', 'polish', 'dark']) { const o = new THREE.Mesh(G[q], mat(road && q !== 'dark' ? q + 'T' : sand && q === 'tyre' ? 'tyreS' : q)); o.castShadow = q !== 'dark'; o.receiveShadow = true; g.add(o); }
            g.position.x = shut ? (W0 - W) / 2 - (w.front ? 0.03 : 0.045) : w.front || round ? 0 : -(W - W0) * 0.25;      // (most of the extra width goes inboard; in under a fairing over the wheel, all of it: it came out through it)
            holder.add(g); k[q0] = g; fresh = true;
          }
          k.stock.visible = !on; for (const q of ['g', 't', 'p', 's']) if (k[q]) k[q].visible = on && q === q0;
        }
        // (these have a solid back: the caliper would stick out through it)
        if (w.flip) for (const c of w.flip.children) if (c.userData.caliper) c.visible = !on;
        w.dirtR = 0;       // (dirt.js: how big it is now)
      }
      if (fresh && model.dirt && root.HCDirt) root.HCDirt.dress(THREE, model, model.dirt.spec);
    };
    return model;
  }

  root.HCDragWheels = { fit, wheelGeos, mats };
})(typeof self !== 'undefined' ? self : this);
