/* Hellcat Drive — procedural models of the Car Crushers 2 cars (the Roblox game's joke and special vehicles, built
   as they'd have to be for real):
   Couch Car      half a brown leather sofa on 13 in wheels, the other half cut away for its turbo four out in the open,
                  a white footplate and a steering stick in front of the cushions
   Egg Rod        the Mork & Mindy egg car as a hot rod: a white fibreglass egg with a wraparound canopy and sky-blue
                  swooshes, a chromed small-block on the open frame behind it, copper wheels, a big wing
   Banana Car     a fibreglass banana on a pickup's frame: five seats sunk in a row, a little windscreen, the stem at the
                  back, a tube bumper with round lamps, black fenders over the truck wheels
   Blue Bird      Campbell's 1935 streamliner: a long blue body, the nose intake, white disc wheels outside it with
                  fairings flowing into the sides, the cockpit far back behind a tiny screen, a tail fin
   Nissan GTR     an R35 in a Liberty Walk widebody, slammed: riveted overfenders, a carbon hood with vents, swept LED
                  headlamps, a big grille over a carbon splitter and canards, a ducktail and GT wing, the four ring tail
                  lamps, black concave wheels round big brakes, red buckets
   Mini Dookie    a tall one-seat city pod: glass front, glass roof, an orange seat, 5-spoke wheels
   Porta Potty    a blue portable toilet with a white roof on a kart frame, the door swung open, the driver on the throne
   Turbo Scooter  a red four-wheel mobility scooter: the basket, the tiller with its mirrors, the high-back seat
   Razors Edge    a long faceted wedge of black glass edged in neon (the paint color) - a knife-edge prow, the long
                  diagonal crease, a flat roof - a graveyard on its flanks, a golf cart's frame and seats inside
   (engines: the Mini's TwinAir shows its exhaust and intake vents, the scooter's turbo Hayabusa sits bare where the rear
   shell was, the Razors Edge's LS V8 is behind the bench under the glass)
   Model space: origin on the ground under the wheelbase centre, +X right, +Y up, forward = -Z.
   Returns the same interface as HCCarModel.build. */
(function (root) {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  function build(THREE, opts) {
    opts = opts || {};
    const CAR = opts.car || 'couch', ENGINE = opts.engine || 'ev';   // (the electric cars' petrol alternatives)
    const cgH = opts.cgHeight || 0.5, zOff = opts.zOff || 0;
    const cgToFront = opts.cgToFront || 1, cgToRear = opts.cgToRear || 1;
    const L = cgToFront + cgToRear, zF = -L / 2, zR = L / 2;
    const RF = opts.wheelRadiusF || opts.wheelRadius || 0.3, RR = opts.wheelRadiusR || opts.wheelRadius || 0.3;
    const trackF = opts.trackF || 1.5, trackR = opts.trackR || 1.5;
    const PAINTS = (root.HCCarModel && root.HCCarModel.PAINTS) || {};
    const rootG = new THREE.Group(); rootG.name = CAR;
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
    const pipe = (parent, pts, r, mat, seg) => add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 10, r, seg || 12, false), mat, 0, 0, 0);
    const cylX = (r0, r1, len, seg, open) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24, 1, !!open); g.rotateZ(Math.PI / 2); return g; };
    const cylZ = (r0, r1, len, seg, open) => { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 24, 1, !!open); g.rotateX(Math.PI / 2); return g; };
    function latheX(pts, seg) { const g = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg || 40); g.rotateZ(-Math.PI / 2); return g; }
    let _hollowBoreMat = null, _hollowThroatMat = null;
    function hollowTip(parent, mouth, dir, rBack, rMouth, len, mat, seg) {
      if (!_hollowBoreMat) {
        const bt = canvasTex(16, 128, (c, w, h) => {
          const g = c.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#16181c'); g.addColorStop(0.28, '#060608'); g.addColorStop(1, '#010102');
          c.fillStyle = g; c.fillRect(0, 0, w, h);
        });
        _hollowBoreMat = new THREE.MeshBasicMaterial({ map: bt, side: THREE.BackSide });
        _hollowThroatMat = new THREE.MeshBasicMaterial({ color: 0x010102 });
      }
      const d = (dir ? dir.clone() : V3(0, 0, 1)).normalize();
      const s = seg || 22, wall = Math.max(0.004, rMouth * 0.13), riM = Math.max(0.005, rMouth - wall), riB = Math.max(0.005, rBack - wall);
      const grp = new THREE.Group();
      grp.position.copy(mouth);
      grp.quaternion.setFromUnitVectors(V3(0, 1, 0), d);
      const prof = [
        new THREE.Vector2(rBack * 0.96, -len),
        new THREE.Vector2(rBack, -len * 0.85),
        new THREE.Vector2(rMouth, -0.006),
        new THREE.Vector2(rMouth - wall * 0.28, 0),
        new THREE.Vector2(riM, -0.002),
      ];
      const outM = new THREE.Mesh(new THREE.LatheGeometry(prof, s), mat); outM.castShadow = true; outM.receiveShadow = true; grp.add(outM);
      const lipG = new THREE.TorusGeometry((rMouth + riM) * 0.5, wall * 0.45, 8, s); lipG.rotateX(Math.PI / 2); lipG.translate(0, -0.002, 0);
      grp.add(new THREE.Mesh(lipG, mat));
      const boreLen = len * 0.92;
      const boreG = new THREE.CylinderGeometry(riM, riB * 0.94, boreLen, s, 1, true); boreG.translate(0, -boreLen * 0.5 - 0.002, 0);
      grp.add(new THREE.Mesh(boreG, _hollowBoreMat));
      const thrG = new THREE.CircleGeometry(riB * 0.95, s); thrG.rotateX(-Math.PI / 2); thrG.translate(0, -boreLen - 0.002, 0);
      grp.add(new THREE.Mesh(thrG, _hollowThroatMat));
      parent.add(grp);
      return grp;
    }
    function mergeGeos(list) {
      const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
      let n = 0; for (const g of parts) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
      for (const g of parts) { if (!g.attributes.normal) g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      out.computeBoundingSphere(); return out;
    }
    // a (z, y) side profile extruded across the car, centred on x = 0, w wide
    function profile(pts, w, bevel) {
      const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
      const b = bevel || 0.02;
      const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-3, w - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 8 });
      g.rotateY(Math.PI / 2); g.scale(1, 1, -1);
      const p = g.attributes.position;
      if (!g.index) for (let k = 0; k < p.count; k += 3) for (const a of [p, g.attributes.uv]) { const sz = a.itemSize; for (let c = 0; c < sz; c++) { const t = a.array[(k + 1) * sz + c]; a.array[(k + 1) * sz + c] = a.array[(k + 2) * sz + c]; a.array[(k + 2) * sz + c] = t; } }
      g.translate(-(w / 2 - b), 0, 0); g.computeVertexNormals();
      return g;
    }
    // Loft: a body from cross-sections along z. Each section is a superellipse (exponent n: 2 round, 4+ boxy) from yb
    // to yt, half-width w at mid height narrowing (or widening) to w*tw at the top and w*bw at the bottom, centred on
    // xc. mat(x, y, z) picks each triangle's material slot (windows, a black roof, stripes ...) -> geometry groups.
    function loft(secs, o) {
      o = o || {};
      const N = o.seg || 40, pos = [], idx = [];
      for (const s of secs) {
        const n = s.n || 2, e = 2 / n, yc = (s.yb + s.yt) / 2, hh = (s.yt - s.yb) / 2;
        for (let k = 0; k < N; k++) {
          const a = -Math.PI / 2 + k / N * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
          const sx = Math.sign(c) * Math.pow(Math.abs(c), e), sy = Math.sign(sn) * Math.pow(Math.abs(sn), e);
          const wf = sy > 0 ? 1 + ((s.tw === undefined ? 1 : s.tw) - 1) * sy : 1 + ((s.bw === undefined ? 1 : s.bw) - 1) * -sy;
          pos.push((s.xc || 0) + s.w * wf * sx, yc + hh * sy, s.z);
        }
      }
      const R = secs.length;
      // end caps: a centre point each end
      const c0 = pos.length / 3; pos.push(secs[0].xc || 0, (secs[0].yb + secs[0].yt) / 2, secs[0].z);
      const c1 = pos.length / 3; pos.push(secs[R - 1].xc || 0, (secs[R - 1].yb + secs[R - 1].yt) / 2, secs[R - 1].z);
      const tris = [];
      for (let r = 0; r < R - 1; r++) for (let k = 0; k < N; k++) {
        const a = r * N + k, b = r * N + (k + 1) % N, c = (r + 1) * N + k, d = (r + 1) * N + (k + 1) % N;
        tris.push([a, c, b, a, d, k, r], [b, c, d, a, d, k, r]);
      }
      if (o.caps !== false) for (let k = 0; k < N; k++) { tris.push([c0, k, (k + 1) % N]); tris.push([c1, (R - 1) * N + (k + 1) % N, (R - 1) * N + k]); }
      // (the ring runs anticlockwise seen from -z; flip the winding so faces point outwards)
      const buckets = [];
      for (const t of tris) {
        const q = t.length > 3, cx = q ? (pos[t[3] * 3] + pos[t[4] * 3]) / 2 : (pos[t[0] * 3] + pos[t[1] * 3] + pos[t[2] * 3]) / 3,
          cy = q ? (pos[t[3] * 3 + 1] + pos[t[4] * 3 + 1]) / 2 : (pos[t[0] * 3 + 1] + pos[t[1] * 3 + 1] + pos[t[2] * 3 + 1]) / 3,
          cz = q ? (pos[t[3] * 3 + 2] + pos[t[4] * 3 + 2]) / 2 : (pos[t[0] * 3 + 2] + pos[t[1] * 3 + 2] + pos[t[2] * 3 + 2]) / 3;
        const m = o.mat ? o.mat(cx, cy, cz, q ? t[5] : -1, q ? t[6] : -1) : 0;
        if (m < 0) continue;
        (buckets[m] || (buckets[m] = [])).push(t[0], t[2], t[1]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      let start = 0;
      buckets.forEach((b, m) => { if (!b) return; for (const i of b) idx.push(i); g.addGroup(start, b.length, m); start += b.length; });
      g.setIndex(idx);
      g.computeVertexNormals();
      if (o.flat) { const ng = g.toNonIndexed(); ng.computeVertexNormals(); return ng; }
      return g;
    }
    // A car body the Challenger's way: a cross-section at each station, built from explicit points round the right half
    // (bottom centre -> sill -> the side -> shoulder -> belt -> greenhouse -> roof centre) and mirrored. The bottom
    // rises over the wheels (the arches cut themselves), and every band of points keeps its meaning along the car, so
    // the windows, a black roof or hood are whole bands between stations - clean edges, no jaggies.
    // o: stations [z], and functions of z: W (half width), yB (bottom, arches included), ySh (shoulder: top of the side),
    // Wb / yBelt (the belt line where the glass starts), Wt (greenhouse half width at the roof), yT (roof / hood / deck
    // height), bulge (outward curve of the side); mat(band, z) -> material slot (band 0-2 underside, 3-8 side,
    // 9-10 shoulder, 11-14 greenhouse, 15-16 roof). Or o.section(z): the right half's points at z, any number (the same
    // at every station), bands numbered by them
    function carBody(o) {
      const secs = o.stations.map((z) => {
        if (o.section) return { z, P: o.section(z) };
        const W = o.W(z), yB = o.yB(z), ySh = Math.max(o.ySh(z), yB + 0.08), yBelt = Math.max(o.yBelt(z), ySh + 0.01), yT = Math.max(o.yT(z), yBelt + 0.01);
        const Wb = o.Wb(z), Wt = o.Wt(z), bl = o.bulge ? o.bulge(z) : 0.015, P = [];
        P.push([0, yB], [W * 0.5, yB], [W - 0.05, yB + 0.002], [W - 0.012, yB + 0.022]);
        for (let k = 0; k <= 5; k++) { const t = k / 5, y = yB + 0.05 + (ySh - yB - 0.05) * t; P.push([W - 0.01 * (1 - t) + bl * Math.sin(Math.PI * t) * 0.6, y]); }
        P.push([W - 0.02, ySh + (yBelt - ySh) * 0.55], [Wb, yBelt]);
        for (let k = 1; k <= 4; k++) { const t = k / 4, y = yBelt + (yT - 0.02 - yBelt) * (1 - Math.pow(1 - t, 1.6)); P.push([Wb + (Wt - Wb) * Math.pow(t, 0.9), y]); }
        P.push([Wt * 0.55, yT - 0.004], [0, yT]);
        return { z, P };
      });
      const pos = [], buckets = [], nP = secs[0].P.length;
      const vid = (r, i, side) => r * nP * 2 + (side > 0 ? i : nP + i);
      for (const s of secs) { for (const [x, y] of s.P) pos.push(x, y, s.z); for (const [x, y] of s.P) pos.push(-x, y, s.z); }
      for (let r = 0; r < secs.length - 1; r++) {
        const zm = (secs[r].z + secs[r + 1].z) / 2;
        for (let i = 0; i < nP - 1; i++) {
          const m = o.mat ? o.mat(i, zm) : 0, B = buckets[m] || (buckets[m] = []);
          for (const sd of [1, -1]) {
            const a = vid(r, i, sd), b = vid(r, i + 1, sd), c = vid(r + 1, i, sd), d = vid(r + 1, i + 1, sd);
            if (sd > 0) B.push(a, b, c, b, d, c); else B.push(a, c, b, b, c, d);
          }
        }
      }
      // end caps: a fan from the middle of each end section (cars can replace caps with sculpted meshes via noFrontCap/noBackCap)
      for (const [r, f] of [[0, -1], [secs.length - 1, 1]]) {
        if ((r === 0 && o.noFrontCap) || (r === secs.length - 1 && o.noBackCap)) continue;
        const s = secs[r], ci = pos.length / 3; pos.push(0, (s.P[0][1] + s.P[nP - 1][1]) / 2, s.z);
        const B = buckets[o.capMat || 0] || (buckets[o.capMat || 0] = []);
        for (const sd of [1, -1]) for (let i = 0; i < nP - 1; i++) {
          const a = vid(r, i, sd), b = vid(r, i + 1, sd);
          if (f * sd > 0) B.push(ci, a, b); else B.push(ci, b, a);
        }
      }
      const g = new THREE.BufferGeometry(), idx = [];
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      let start = 0;
      buckets.forEach((b, m) => { if (!b) return; for (const i of b) idx.push(i); g.addGroup(start, b.length, m); start += b.length; });
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    }
    // piecewise-smooth lookup (z, value) pairs
    const tbl = (T) => (x) => {
      if (x <= T[0][0]) return T[0][1];
      for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const a = T[i - 1], b = T[i], t = (x - a[0]) / (b[0] - a[0]), s = t * t * (3 - 2 * t) * 0.4 + t * 0.6; return a[1] + (b[1] - a[1]) * s; }
      return T[T.length - 1][1];
    };
    // stations: every d metres from z0 to z1, plus the given break points (window edges, arches)
    const stationsOf = (z0, z1, d, brk) => { const S = new Set(); for (let z = z0; z < z1 - 1e-6; z += d) S.add(+z.toFixed(4)); S.add(z1); for (const b of brk || []) S.add(b); return [...S].sort((a, b) => a - b); };
    // the bottom of the body with the wheel arches cut out of it
    const archY = (base, axles, R, rA) => (z) => { let y = base(z); for (const zc of axles) { const d = Math.abs(z - zc); if (d < rA) y = Math.max(y, R + Math.sqrt(rA * rA - d * d) * 0.96); } return y; };
    // a flat polygon mesh from a list of 3D points (a convex face), both sides
    function facesGeo(verts, faces) {
      const pos = [];
      for (const f of faces) for (let i = 1; i < f.length - 1; i++) for (const k of [f[0], f[i], f[i + 1]]) pos.push(verts[k][0], verts[k][1], verts[k][2]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    }
    // an arc (a fender / flare) around a wheel at (z, y), radius r0..r1, from angle a0 to a1 (0 = forward-down... see use),
    // w wide across x, starting at x0
    function arcGeo(zc, yc, r0, r1, a0, a1, w) {
      const s = new THREE.Shape();
      s.absarc(zc, yc, r1, a0, a1, false); s.absarc(zc, yc, r0, a1, a0, true);
      const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 24 });
      g.rotateY(Math.PI / 2); g.scale(1, 1, -1);
      const p = g.attributes.position; for (let k = 0; k < p.count; k += 3) for (const a of [p, g.attributes.uv]) { const sz = a.itemSize; for (let c = 0; c < sz; c++) { const t = a.array[(k + 1) * sz + c]; a.array[(k + 1) * sz + c] = a.array[(k + 2) * sz + c]; a.array[(k + 2) * sz + c] = t; } }
      g.computeVertexNormals(); return g;
    }

    // a rounded rectangle on a shape / path (front view, x / y)
    function rrPath(pth, x0, y0, x1, y1, r) {
      pth.moveTo(x0 + r, y0); pth.lineTo(x1 - r, y0); pth.quadraticCurveTo(x1, y0, x1, y0 + r); pth.lineTo(x1, y1 - r); pth.quadraticCurveTo(x1, y1, x1 - r, y1);
      pth.lineTo(x0 + r, y1); pth.quadraticCurveTo(x0, y1, x0, y1 - r); pth.lineTo(x0, y0 + r); pth.quadraticCurveTo(x0, y0, x0 + r, y0); return pth;
    }
    // a bowl from a profile [[radius, depth], ...] spun round the y axis (a lamp's reflector)
    const latheGeo = (pts) => new THREE.LatheGeometry(pts.map(([r, d]) => new THREE.Vector2(r, d)), 28);
    // ---- detail helpers: a ray onto a body's own surface (to sit a part flush on a curved panel), wipers, a number plate
    const _rc = new THREE.Raycaster(), _rcM = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    function hit(geo, o, d) {
      _rcM.geometry = geo; _rcM.updateMatrixWorld(true); d = d.clone().normalize(); _rc.set(o, d);
      const h = _rc.intersectObject(_rcM, false)[0]; if (!h) return null;
      const n = h.face.normal.clone(); if (n.dot(d) > 0) n.negate(); return { p: h.point.clone(), n };
    }
    // (the hit from outside, looking along d at the point (a, b) across it: d one of the axes)
    const hitAt = (geo, d, a, b) => { const o = d.x ? V3(-12 * d.x, a, b) : d.y ? V3(a, -12 * d.y, b) : V3(a, b, -12 * d.z); return hit(geo, o, d); };
    // a part on a surface hit h: its local z out along the normal, local y as near the hint (default up) as the surface allows
    // (g a geometry - made into a mesh of mat - or an Object3D)
    function onSurf(parent, g, mat, h, off, upHint, spin) {
      const n = h.n, up = (upHint || V3(0, 1, 0)).clone(); up.addScaledVector(n, -up.dot(n));
      if (up.lengthSq() < 1e-6) up.set(0, 0, -1).addScaledVector(n, -n.z); up.normalize();
      const x = new THREE.Vector3().crossVectors(up, n);
      const m = g.isObject3D ? g : add(parent, g, mat, 0, 0, 0, 0, 0, 0, false); if (g.isObject3D) parent.add(m);
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, n));
      if (spin) m.rotateZ(spin); m.position.copy(h.p).addScaledVector(n, off || 0); return m;
    }
    // a wiper parked on a screen of geo: the pivot at (x0, y0), the blade out to (x1, y1), seen along d (default from the front)
    function wiper(parent, geo, x0, y0, x1, y1, d) {
      d = d || V3(0, 0, 1);
      const A = hitAt(geo, d, x0, y0), Bq = hitAt(geo, d, x1, y1); if (!A || !Bq) return;
      const pa = A.p.clone().addScaledVector(A.n, 0.014), pb = Bq.p.clone().addScaledVector(Bq.n, 0.014);
      tubeAB(parent, pa, pb, 0.0055, M.black, 6).castShadow = false;
      tubeAB(parent, pa.clone().lerp(pb, 0.1).addScaledVector(A.n, -0.007), pb.clone().addScaledVector(Bq.n, -0.007), 0.0075, M.rubber, 6).castShadow = false;
      add(parent, new THREE.SphereGeometry(0.017, 10, 8), M.black, pa.x, pa.y, pa.z, 0, 0, 0, false);
    }
    // (the same against everything built on the body so far - every mesh under root, default the body - in its own
    // coordinates; see-through glass is looked past)
    const _rcB = new THREE.Mesh(new THREE.BufferGeometry());
    function hb(d, a, b, root) {
      root = root || body; d = d.clone().normalize();
      _rc.set(d.x ? V3(-12 * d.x, a, b) : d.y ? V3(a, -12 * d.y, b) : V3(a, b, -12 * d.z), d);
      // (in root's own frame, the parts' local matrices multiplied down - the world matrices aren't set while building)
      let best = null; const hs = [];
      const walk = (obj, m0) => { for (const c of obj.children) {
        if (!c.visible) continue; c.updateMatrix(); const m = m0.clone().multiply(c.matrix);
        const mt = c.material, seeThru = mt && !Array.isArray(mt) && mt.transparent && mt.opacity < 0.5;
        if (c.isMesh && c.geometry && !seeThru) { _rcB.geometry = c.geometry; _rcB.material = mt; _rcB.matrixWorld.copy(m); hs.length = 0; _rcB.raycast(_rc, hs); for (const q of hs) if (q.face && (!best || q.distance < best.distance)) { best = q; best.M = m; } }
        walk(c, m); } };
      walk(root, new THREE.Matrix4());
      if (!best) return null;
      const n = best.face.normal.clone().transformDirection(best.M); if (n.dot(d) > 0) n.negate(); return { p: best.point.clone(), n };
    }
    // a shark-fin aerial for onSurf: l long (along the up hint), h tall (out along the normal), rising to its back
    function finGeo(l, h) {
      const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(l, 0); s.quadraticCurveTo(l * 1.02, h * 0.8, l * 0.72, h); s.quadraticCurveTo(l * 0.3, h * 0.7, 0, 0);
      const g = new THREE.ExtrudeGeometry(s, { depth: l * 0.14, bevelEnabled: true, bevelThickness: l * 0.05, bevelSize: l * 0.04, bevelSegments: 3, curveSegments: 10 });
      g.translate(-l / 2, 0, -l * 0.07); g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)); return g;
    }
    // a number plate in its black frame, facing +z (ry turns it), s its scale
    let plateMat = null;
    function plate(s) {
      plateMat = plateMat || new THREE.MeshStandardMaterial({ roughness: 0.45, map: canvasTex(256, 128, (g, w, h) => {
        g.fillStyle = '#f2f0e8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1b2a6a'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
        g.fillStyle = '#1b2a6a'; g.font = 'bold 19px sans-serif'; g.textAlign = 'center'; g.fillText('CRUSH COUNTY', w / 2, 30);
        g.fillStyle = '#16181c'; g.font = 'bold 54px monospace'; g.fillText(CAR.toUpperCase().slice(0, 4) + ' ' + (11 + CAR.length * 7), w / 2, 92);
        g.font = '14px sans-serif'; g.fillText('LAND OF CRUSHED CARS', w / 2, 116); }) });
      s = s || 1; const grp = new THREE.Group();
      add(grp, rbox(0.33 * s, 0.17 * s, 0.014, 0.006), M.black, 0, 0, -0.006, 0, 0, 0, false);
      add(grp, new THREE.PlaneGeometry(0.3 * s, 0.15 * s), plateMat, 0, 0, 0.002, 0, 0, 0, false);
      return grp;
    }
    const plateAt = (parent, x, y, z, ry, s) => { const p = plate(s); p.position.set(x, y, z); p.rotation.y = ry || 0; parent.add(p); return p; };
    // a ring of n bolt heads of radius r round (0, 0) in a plane facing +x (group-local), at x
    function boltRing(parent, n, R, r, x, mat) { for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; add(parent, cylX(r, r, 0.012, 6), mat || M.chrome, x, Math.cos(a) * R, Math.sin(a) * R, 0, 0, 0, false); } }

    // ---------------------------------------------------------------- materials
    const DEF_PAINT = { culara: 0xff7f1a, viper: 0xd0121b, landspeeder: 0xa8754f, coach: 0xf2f2ee, busderby: 0xf0a020, rc: 0x1f4fd1, superbird: 0xf0560c, hotrod: 0xb01020, chevelle: 0x0a0a0c, prius: 0x5f6266, sixseven: 0xc8cbcf, silverbullet: 0xc9cbc6, diesel: 0x1b3a94, ram: 0x0b0c0e, cyber: 0xaeb2b6, golf: 0xeeeeea, rally: 0x1e6fc4, couch: 0x7b4a2b, eggrod: 0xe6e6e3, banana: 0xf2c21b, bluebird: 0x2f6fd0, gtr: 0xb3121a, mini: 0xc6cf2e, potty: 0x3d7cc9, scooter: 0xb01020, razor: 0xf2570f }[CAR];
    const paintHex = PAINTS[opts.paint] !== undefined ? PAINTS[opts.paint] : DEF_PAINT;
    const M = {};
    const brushed = CAR !== 'cyber' ? null : (() => {
      const t = canvasTex(256, 256, (g, w, h) => { for (let y = 0; y < h; y++) { const v = 78 + Math.floor(Math.random() * 34); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1); }
        for (let k = 0; k < 400; k++) { const v = 60 + Math.floor(Math.random() * 60); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 80, 1); } });
      t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 6); return t;
    })();
    M.paint = CAR === 'cyber' ? new THREE.MeshStandardMaterial({ color: paintHex, metalness: 0.82, roughness: 1, roughnessMap: brushed, envMapIntensity: 1.1 })
      : CAR === 'bluebird' ? new THREE.MeshPhysicalMaterial({ color: paintHex, roughness: 0.4, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.25, envMapIntensity: 0.6 })
      : CAR === 'couch' ? new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.62, metalness: 0.02, userData: { nmap: 'leather' } })
      : CAR === 'banana' ? new THREE.MeshPhysicalMaterial({ color: paintHex, roughness: 0.42, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3, flatShading: true })
        : CAR === 'potty' ? new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.55, metalness: 0 })
          : CAR === 'razor' ? new THREE.MeshStandardMaterial({ color: 0x000000, emissive: paintHex, emissiveIntensity: 2.4, toneMapped: false })
            : new THREE.MeshPhysicalMaterial({ color: paintHex, metalness: CAR === 'gtr' ? 0.5 : 0.1, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, side: CAR === 'gtr' || CAR === 'mini' || CAR === 'eggrod' || CAR === 'ram' || CAR === 'diesel' ? THREE.DoubleSide : THREE.FrontSide });
    M.black = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.55, metalness: 0.15 });
    M.gloss = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.18, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
    M.rubber = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.92 });
    M.chrome = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.06, metalness: 1 });
    M.alu = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.3, metalness: 0.85 });
    M.steel = new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: 0.5, metalness: 0.7 });
    M.white = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.45, metalness: 0.02 });
    M.rev = new THREE.MeshStandardMaterial({ color: 0xeceef0, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.2, side: THREE.DoubleSide });          // (the reversing lamps)
    M.seat = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.7 });
    M.grey = new THREE.MeshStandardMaterial({ color: 0x5a5c60, roughness: 0.6 });
    M.glass = new THREE.MeshPhysicalMaterial({ color: 0x8a98a4, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.2 });
    M.tint = new THREE.MeshPhysicalMaterial({ color: 0x1c2228, roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false });
    M.skin = new THREE.MeshStandardMaterial({ color: 0xc89478, roughness: 0.6 });
    M.hair = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.8 });
    M.visor = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.05, metalness: 0.8 });
    M.head = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.2 });
    M.tail = new THREE.MeshStandardMaterial({ color: 0x5a0808, emissive: 0xff1a10, emissiveIntensity: 0.4, roughness: 0.3 });
    M.amber = new THREE.MeshStandardMaterial({ color: 0x8a4a08, emissive: 0xff8a10, emissiveIntensity: 0.25, roughness: 0.3 });
    M.mesh = new THREE.MeshStandardMaterial({ map: canvasTex(128, 64, (g, w, h) => {
      g.fillStyle = '#060607'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a3c40'; g.lineWidth = 2;
      for (let x = -h; x < w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); g.beginPath(); g.moveTo(x + h, 0); g.lineTo(x, h); g.stroke(); }
    }), roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide });
    const SUITS = { culara: 0x1c1d20, viper: 0x1c1d20, landspeeder: 0xe4dfd2, coach: 0x22262e, busderby: 0x3a5a2a, rc: 0x2a3a6a, superbird: 0x3a4a5c, hotrod: 0x2a2a2c, chevelle: 0x30353c, prius: 0x3a4250, sixseven: 0x1a1a1c, silverbullet: 0xd9d2bc, diesel: 0x4a5a3a, ram: 0x2e3440, cyber: 0x2a2c30, golf: 0x2d5a3a, rally: 0x1b2f63, couch: 0x2b4a7a, eggrod: 0xe8e8e8, banana: 0x2a6a3a, bluebird: 0xe8e2d0, gtr: 0x222326, mini: 0x5a3d8a, potty: 0x3b6e2e, scooter: 0x3a2a22, razor: 0x1a1a1c };
    M.suit = new THREE.MeshStandardMaterial({ color: SUITS[CAR] || 0x333333, roughness: 0.8 });
    M.pants = new THREE.MeshStandardMaterial({ color: CAR === 'bluebird' || CAR === 'silverbullet' || CAR === 'eggrod' || CAR === 'gtr' ? SUITS[CAR] : 0x2a3446, roughness: 0.85 });
    M.helmet = new THREE.MeshPhysicalMaterial({ color: { rally: 0xf2f2f2, golf: 0xd22020, couch: 0xf2c417, eggrod: 0x6fb6e8, bluebird: 0x5a3a22, silverbullet: 0x4a2a16, scooter: 0x141416, potty: 0xf2f2f2, banana: 0xf2c21b }[CAR] || 0xf2f2f2, roughness: CAR === 'bluebird' || CAR === 'silverbullet' ? 0.7 : 0.25, clearcoat: CAR === 'bluebird' || CAR === 'silverbullet' ? 0 : 1 });

    const P = { tips: [], spots: [], hideCockpit: [], lampSlots: [] };
    let jetFan = null, jetFx = null, jetSize = null, jetSz = 1;   // (the jet golf cart's compressor face, exhaust and size)
    const body = new THREE.Group(); model.add(body);

    // ---------------------------------------------------------------- a seated driver
    // o: hip (V3 on the seat), lean (+ = reclined), hands [left, right] (V3), knee {dx, y, z}, foot {dx, y, z},
    // helmet true / false (false: a bare head with hair), goggles (1935), torsoW
    function person(o) {
      const g = new THREE.Group(), lean = o.lean || 0, hip = o.hip, tw = o.torsoW || 0.36; g.userData.person = true;
      add(g, rbox(tw, 0.5, 0.23, 0.1), M.suit, hip.x, hip.y + 0.25 * Math.cos(lean) + 0.04, hip.z + 0.25 * Math.sin(lean), lean, 0, 0);
      const shY = hip.y + 0.46 * Math.cos(lean) + 0.04, shZ = hip.z + 0.46 * Math.sin(lean);
      for (const sx of [-1, 1]) {
        const sh = V3(hip.x + sx * (tw / 2 - 0.03), shY - 0.02, shZ);
        const hand = o.hands ? o.hands[sx < 0 ? 0 : 1] : V3(hip.x + sx * 0.2, hip.y + 0.15, hip.z - 0.22);
        const el = V3((sh.x + hand.x) / 2 + sx * 0.07, Math.min(sh.y, hand.y) - 0.08, (sh.z + hand.z) / 2 + 0.06);
        tubeAB(g, sh, el, 0.045, M.suit); tubeAB(g, el, hand, 0.038, M.suit);
        add(g, new THREE.SphereGeometry(0.04, 10, 8), o.helmet === false ? M.skin : M.black, hand.x, hand.y, hand.z);
        const hp = V3(hip.x + sx * 0.1, hip.y + 0.06, hip.z);
        const kn = V3(hip.x + sx * o.knee.dx, o.knee.y, o.knee.z), ft = V3(hip.x + sx * o.foot.dx, o.foot.y, o.foot.z);
        tubeAB(g, hp, kn, 0.065, M.pants); tubeAB(g, kn, ft, 0.05, M.pants);
        add(g, rbox(0.1, 0.09, 0.22, 0.03), M.black, ft.x, ft.y - 0.02, ft.z - 0.05);
      }
      const hd = V3(hip.x, shY + 0.26, shZ - 0.03);
      tubeAB(g, V3(hip.x, shY, shZ), V3(hip.x, hd.y - 0.1, hd.z), 0.05, o.helmet === false ? M.skin : M.suit);
      if (o.helmet === false || o.goggles) {
        add(g, new THREE.SphereGeometry(0.105, 20, 14), M.skin, hd.x, hd.y - 0.01, hd.z);
        if (o.goggles) {
          // 1935: a leather helmet and goggles
          add(g, new THREE.SphereGeometry(0.113, 20, 12, 0, Math.PI * 2, 0, 1.75), M.helmet, hd.x, hd.y, hd.z + 0.005);
          for (const sx of [-1, 1]) add(g, cylZ(0.03, 0.03, 0.03, 14), M.chrome, hd.x + sx * 0.042, hd.y + 0.02, hd.z - 0.095);
          add(g, new THREE.TorusGeometry(0.108, 0.008, 6, 24), M.black, hd.x, hd.y + 0.02, hd.z, 0, 0, 0);
        } else add(g, new THREE.SphereGeometry(0.112, 20, 12, 0, Math.PI * 2, 0, 1.3), M.hair, hd.x, hd.y + 0.005, hd.z + 0.012);
      } else {
        add(g, new THREE.SphereGeometry(0.14, 24, 16), M.helmet, hd.x, hd.y, hd.z);
        add(g, new THREE.SphereGeometry(0.143, 24, 12, -Math.PI / 2 - 0.85, 1.7, 1.25, 0.5), M.visor, hd.x, hd.y, hd.z, 0, 0, 0, false);
      }
      g.userData.eye = V3(hd.x, hd.y - 0.01, hd.z - 0.09);
      return g;
    }
    // steering wheel on its column: centre, tilt (rad back from vertical), radius, style
    function steering(c, tilt, r, style) {
      const colG = new THREE.Group(); colG.position.copy(c); colG.rotation.x = -tilt; model.add(colG);
      const sw = new THREE.Group(); colG.add(sw);
      if (style === 'squircle') {
        // (the Cybertruck's: a rounded rectangle, wider than tall)
        const q = []; for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); q.push(V3(Math.sign(c) * Math.pow(Math.abs(c), 0.45) * r * 1.2, Math.sign(s) * Math.pow(Math.abs(s), 0.45) * r * 0.82, 0)); }
        add(sw, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q, true), 96, 0.017, 8, true), M.black, 0, 0, 0);
      } else add(sw, new THREE.TorusGeometry(r, style === 'thin' ? 0.009 : 0.016, 10, 32), style === 'wood' ? new THREE.MeshStandardMaterial({ color: 0x6b3f1f, roughness: 0.5 }) : M.black, 0, 0, 0);
      for (let k = 0; k < 3; k++) { const s = add(sw, new THREE.BoxGeometry(0.016, r, 0.008), style === 'wood' ? M.chrome : M.alu, 0, 0, 0.004); s.rotation.z = k * 2.094 + Math.PI; s.geometry.translate(0, r / 2, 0); }
      add(sw, new THREE.CylinderGeometry(r * 0.25, r * 0.25, 0.03, 16), M.black, 0, 0, 0.01, Math.PI / 2, 0, 0);
      return { colG, sw };
    }
    const clusterCanvas = document.createElement('canvas'); clusterCanvas.width = 512; clusterCanvas.height = 256;
    const clusterTex = new THREE.CanvasTexture(clusterCanvas); clusterTex.colorSpace = THREE.SRGBColorSpace;
    const M_cluster = new THREE.MeshBasicMaterial({ map: clusterTex, toneMapped: false });
    // headlight spots (the monster truck's / Challenger's way): a pair at the front, off until the lights come on
    function spots(x, y, z, aim) {
      for (const sx of [-1, 1]) {
        const sl = new THREE.SpotLight(0xf2f4ff, 0, 90, 0.5, 0.45, 1.4);
        sl.position.copy(toRoot(V3(sx * x, y, z))); sl.target.position.copy(toRoot(V3(sx * x * 1.2, 0, z - (aim || 40))));
        rootG.add(sl); rootG.add(sl.target); sl.visible = false; P.spots.push(sl);
      }
    }

    // ================================================================ the cars
    let driver, SW, wheelStyle = {}, cluster = null, WF = 0.2, WR = 0.2;
    const B = {};

    // ---- more detail helpers (the couch, egg, banana, Blue Bird, GT-R, Mini and potty)
    // many small parts of one material as one mesh: fill(g) builds them into a group g in parent's coordinates, and
    // they're baked together - a row of rivets or a wiring loom costs the renderer one draw, not thirty
    const gather = (parent, mat, fill, cast) => {
      const g = new THREE.Group(), list = []; fill(g); g.updateMatrixWorld(true);
      g.traverse((o) => { if (o.isMesh) list.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); });
      return add(parent, mergeGeos(list), mat, 0, 0, 0, 0, 0, 0, cast);
    };
    // the plain fixed parts straight on the body that share a material, as one mesh each: fewer draws, the same picture
    // (axles and hubs that run into the wheels stay apart, so a check for parts in the tyres can tell them from the rest)
    const pack = (...mats) => { const inWheel = (o) => { const b = new THREE.Box3().setFromObject(o); return [[zF, trackF, WF, RF], [zR, trackR, WR, RR]].some(([z, t, w, r]) => Math.max(b.max.x, -b.min.x) > (t - w) / 2 - 0.02 && b.max.z > z - r - 0.05 && b.min.z < z + r + 0.05); };
      for (const mat of mats) for (const cast of [true, false]) {
      const l = body.children.filter((o) => o.isMesh && o.material === mat && o.castShadow === cast && !o.children.length && o.visible && o.scale.x === 1 && !mat.map && !inWheel(o)); if (l.length < 2) continue;
      const geos = l.map((o) => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); }); l.forEach((o) => body.remove(o)); add(body, mergeGeos(geos), mat, 0, 0, 0, 0, 0, 0, cast);
    } };
    // a flat strap w wide and t thick laid along a curve through pts, its width along side: belts, webbing, trim
    const strapGeo = (pts, side, w, t, n) => {
      const c = new THREE.CatmullRomCurve3(pts), N = n || pts.length * 5, pos = [], rows = [], s = side.clone().normalize();
      for (let i = 0; i <= N; i++) { const p = c.getPoint(i / N), nn = new THREE.Vector3().crossVectors(c.getTangent(i / N), s).normalize();
        rows.push([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => p.clone().addScaledVector(s, a * w / 2).addScaledVector(nn, b * t / 2))); }
      const quad = (a, b, d, e) => { for (const q of [a, b, d, a, d, e]) pos.push(q.x, q.y, q.z); };
      for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; quad(rows[i][k], rows[i][l], rows[i + 1][l], rows[i + 1][k]); }
      quad(rows[0][3], rows[0][2], rows[0][1], rows[0][0]); quad(rows[N][0], rows[N][1], rows[N][2], rows[N][3]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    };
    // a drive belt w wide run tight round pulleys [[x, y, r], ...] lying in the plane z
    const beltGeo = (pul, w, z) => {
      const p = []; for (const [x, y, r] of pul) for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; p.push([x + Math.cos(a) * (r + 0.003), y + Math.sin(a) * (r + 0.003)]); }
      p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const half = (l) => { const h = []; for (const q of l) { while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) <= 0) h.pop(); else break; } h.push(q); } h.pop(); return h; };
      const out = half(p).concat(half(p.slice().reverse())), cx = out.reduce((s, q) => s + q[0], 0) / out.length, cy = out.reduce((s, q) => s + q[1], 0) / out.length;
      const sh = new THREE.Shape(out.map(([x, y]) => new THREE.Vector2(x, y))), hole = new THREE.Path(out.map(([x, y]) => { const l = Math.hypot(x - cx, y - cy); return new THREE.Vector2(x - (x - cx) / l * 0.006, y - (y - cy) / l * 0.006); }).reverse());
      sh.holes.push(hole); const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }); g.translate(0, 0, z - w / 2); return g;
    };
    // a lap belt over a seated driver's thighs (o his person() numbers), its ends down on the seat at floor sy: webbing
    // and buckle. In the driver's group, so it's there when he is
    const lapBelt = (drv, hip, sy, mat) => {
      const f = 0.075, z = hip.z - 0.115;
      gather(drv, mat || M.black, (g) => add(g, strapGeo([V3(hip.x - 0.215, sy, hip.z + 0.07), V3(hip.x - 0.195, hip.y + 0.05, z + 0.06), V3(hip.x - 0.13, hip.y + 0.055 + f, z), V3(hip.x, hip.y + 0.05 + f, z - 0.012), V3(hip.x + 0.13, hip.y + 0.055 + f, z), V3(hip.x + 0.195, hip.y + 0.05, z + 0.06), V3(hip.x + 0.215, sy, hip.z + 0.07)], V3(0, 0.6, 1), 0.05, 0.004, 30)));
      add(drv, rbox(0.055, 0.014, 0.05, 0.005), M.alu, hip.x, hip.y + 0.062 + f, z - 0.014, 0.34, 0, 0);
    };
    // the shoulder straps of a harness over a person()'s chest (his hip, lean and torso width), down to the lap belt
    const chestBelt = (drv, hip, lean, mat, tw, both) => {
      const g = new THREE.Group(), w = (tw || 0.36) / 0.36; g.position.set(hip.x, hip.y + 0.25 * Math.cos(lean) + 0.04, hip.z + 0.25 * Math.sin(lean)); g.rotation.x = lean; drv.add(g);
      gather(g, mat, (q) => { for (const sx of both === false ? [-1] : [-1, 1]) add(q, strapGeo((both === false ? [[1.5, 0.21, 0.09], [1.42, 0.262, 0], [1.05, 0.2, -0.108], [0.1, 0.0, -0.122], [-0.95, -0.17, -0.114], [-1.35, -0.215, -0.05]]
        : [[1.02, 0.225, 0.1], [0.98, 0.262, 0], [0.9, 0.2, -0.108], [0.7, 0.06, -0.122], [0.35, -0.13, -0.121], [0.2, -0.215, -0.095]]).map(([x, y, z]) => V3(sx * x * 0.1 * w, y, z)), V3(1, both === false ? 0.5 : 0, 0), 0.048, 0.004, 26)); });
    };
    // a round dial of radius r on a dash, its face tilted back by rx: a black cup, chrome bezel, white face with its marks
    // and a needle standing at rest
    let dialFace = null;
    const dial = (parent, x, y, z, rx, r) => {
      dialFace = dialFace || new THREE.MeshStandardMaterial({ roughness: 0.4, map: canvasTex(128, 128, (g, w) => { const c = w / 2; g.fillStyle = '#f0eee4'; g.fillRect(0, 0, w, w); g.strokeStyle = '#15161a'; g.fillStyle = '#15161a'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let k = 0; k <= 24; k++) { const a = 2.36 + k / 24 * 4.71, i = k % 4 ? 53 : 47; g.lineWidth = k % 4 ? 2 : 4; g.beginPath(); g.moveTo(c + Math.cos(a) * i, c + Math.sin(a) * i); g.lineTo(c + Math.cos(a) * 60, c + Math.sin(a) * 60); g.stroke(); if (k % 4 === 0) g.fillText(String(k / 4 * 2), c + Math.cos(a) * 35, c + Math.sin(a) * 35); }
        g.strokeStyle = '#c01818'; g.lineWidth = 4; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(2.5) * 46, c + Math.sin(2.5) * 46); g.stroke(); g.beginPath(); g.arc(c, c, 6, 0, 7); g.fill(); }) });
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.x = rx; parent.add(g);
      add(g, cylZ(r * 1.06, r * 0.9, r * 1.2, 22), M.black, 0, 0, -r * 0.62); add(g, new THREE.TorusGeometry(r * 1.02, r * 0.12, 6, 24), M.chrome, 0, 0, 0); add(g, new THREE.CircleGeometry(r, 24), dialFace, 0, 0, 0.001, 0, 0, 0, false);
    };
    // a coil spring from a to b: n turns of wire r wound to radius R, with the damper's body and rod down its middle
    const coilover = (parent, a, b, R, r, n, mat) => {
      const d = b.clone().sub(a), len = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()), pts = [];
      for (let i = 0; i <= n * 8; i++) { const t = i / (n * 8), w = t * n * Math.PI * 2; pts.push(V3(Math.cos(w) * R, len * (0.16 + 0.68 * t), Math.sin(w) * R).applyQuaternion(q).add(a)); }
      add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 12, r, 5, false), mat, 0, 0, 0);
      gather(parent, M.alu, (g) => { tubeAB(g, a, a.clone().addScaledVector(d, 0.55), R * 0.55, M.alu, 12); tubeAB(g, a.clone().addScaledVector(d, 0.5), b, R * 0.28, M.alu, 8);
        for (const t of [0.15, 0.85]) tubeAB(g, a.clone().addScaledVector(d, t - 0.02), a.clone().addScaledVector(d, t), R * 1.25, M.alu, 16); });
    };

    // ---------------------------------------------------------------- Couch Car
    B.couch = () => {
      WF = 0.16; WR = 0.343;                                                       // (18x6-10 fronts, 20.5x13.5-13 rears)
      wheelStyle = { rim: 'steel', rimR: 0.127, rimRR: 0.165, tread: 'slick' };
      M.piping = new THREE.MeshStandardMaterial({ color: 0xa87a52, roughness: 0.55 });   // the lighter piping on the leather
      M.plate = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.35, metalness: 0.3 });
      const z0 = -0.4, z1 = 0.4, D = z1 - z0;
      // the driver's half of the sofa: base, seat cushion, backrest and back cushion (tilted back a little), its arm rolled
      // over at the top with the piping down its front and along the top. The other half's cut away - the engine sits
      // there in the open, where the passenger used to
      add(body, rbox(0.84, 0.22, D, 0.05), M.paint, -0.4, 0.4, 0);
      add(body, rbox(0.8, 0.14, 0.6, 0.065), M.paint, -0.405, 0.575, -0.09);
      add(body, rbox(0.84, 0.56, 0.2, 0.06), M.paint, -0.4, 0.74, 0.3, 0.12, 0, 0);
      add(body, rbox(0.78, 0.4, 0.14, 0.07), M.paint, -0.405, 0.8, 0.17, 0.12, 0, 0);
      add(body, rbox(0.22, 0.4, D, 0.06), M.paint, -0.93, 0.49, 0);
      add(body, cylZ(0.115, 0.115, D - 0.02, 20), M.paint, -0.93, 0.69, 0);
      add(body, cylZ(0.12, 0.12, 0.014, 20), M.piping, -0.93, 0.69, z0 + 0.004);
      add(body, new THREE.BoxGeometry(0.018, 0.4, 0.014), M.piping, -0.93, 0.47, z0 - 0.002);
      // (the cut edge finished off with piping, up the base's end and the backrest's)
      add(body, new THREE.BoxGeometry(0.014, 0.2, D - 0.04), M.piping, 0.022, 0.4, 0);
      add(body, new THREE.BoxGeometry(0.014, 0.52, 0.16), M.piping, 0.022, 0.74, 0.3, 0.12, 0, 0);
      // a fabric skirt round the base (short at the back: it reached into the rear tyre)
      add(body, new THREE.BoxGeometry(1.069, 0.04, D - 0.02), M.piping, -0.5095, 0.3, -0.02);
      // detail: welt piping sewn round the cushions' and the backrest's edges and the seam down its back, buttons tufted
      // into the back cushion either side of the driver, brass nail heads round the arm's scroll and along the back
      M.brass = new THREE.MeshStandardMaterial({ color: 0xb08a3e, roughness: 0.3, metalness: 0.9 });
      gather(body, M.piping, (g) => {
        // (a w x h x d cushion at p tilted rx: a ring round its front edge, and back along its two top edges)
        const welt = (w, h, d, r, p, rx, back) => {
          const c = new THREE.Group(); c.position.copy(p); c.rotation.x = rx; g.add(c);
          const x = w / 2, y = h / 2, zf = -d / 2 + r;
          for (const z of back ? [zf, -zf] : [zf]) { const q = [V3(-x, -y, z), V3(x, -y, z), V3(x, y, z), V3(-x, y, z)]; q.forEach((a, k) => { tubeAB(c, a, q[(k + 1) % 4], 0.0055, M.piping, 6); add(c, new THREE.SphereGeometry(0.0055, 6, 4), M.piping, a.x, a.y, a.z); }); }
          for (const sx of [-1, 1]) tubeAB(c, V3(sx * x, y, zf), V3(sx * x, y, -zf), 0.0055, M.piping, 6);
        };
        welt(0.8, 0.14, 0.6, 0.065, V3(-0.405, 0.575, -0.09), 0); welt(0.78, 0.4, 0.14, 0.069, V3(-0.405, 0.8, 0.17), 0.12); welt(0.84, 0.56, 0.2, 0.06, V3(-0.4, 0.74, 0.3), 0.12, true);
        for (const x of [-0.62, -0.18]) tubeAB(g, V3(x, 0.48, 0.371), V3(x, 0.99, 0.432), 0.004, M.piping, 6);
        for (const x of [-0.73, -0.665, -0.145, -0.08]) for (const y of [0.72, 0.9]) { const h = hb(V3(0, 0, 1), x, y); if (h) onSurf(g, new THREE.SphereGeometry(0.014, 8, 6), M.piping, h, 0.002); }
      }, false);
      gather(body, M.brass, (g) => {
        for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; add(g, new THREE.SphereGeometry(0.0075, 7, 5), M.brass, -0.93 + Math.cos(a) * 0.104, 0.69 + Math.sin(a) * 0.104, z0 - 0.003); }
        for (let k = 0; k < 17; k++) { const h = hb(V3(0, 0, -1), -0.76 + k * 0.045, 0.545); if (h) onSurf(g, new THREE.SphereGeometry(0.0075, 7, 5), M.brass, h, 0); }
      }, false);
      // the TV remote left on the seat, a can of soda in the cup holder let into the arm
      add(body, rbox(0.05, 0.02, 0.18, 0.008), M.black, -0.09, 0.655, -0.2, 0, 0.3, 0);
      gather(body, M.grey, (g) => { for (let k = 0; k < 6; k++) for (const dx of [-0.012, 0, 0.012]) { const u = -0.03 + k * 0.018; add(g, new THREE.CylinderGeometry(0.004, 0.004, 0.004, 6), M.grey, -0.09 + Math.sin(0.3) * u + Math.cos(0.3) * dx, 0.666, -0.2 + Math.cos(0.3) * u - Math.sin(0.3) * dx); } }, false);
      add(body, new THREE.CylinderGeometry(0.006, 0.006, 0.004, 8), new THREE.MeshStandardMaterial({ color: 0xc01818 }), -0.09 + Math.sin(0.3) * -0.065, 0.666, -0.2 + Math.cos(0.3) * -0.065, 0, 0, 0, false);
      add(body, new THREE.CylinderGeometry(0.043, 0.043, 0.05, 20), M.black, -0.93, 0.8, -0.2); add(body, new THREE.TorusGeometry(0.042, 0.005, 8, 24), M.chrome, -0.93, 0.825, -0.2, Math.PI / 2, 0, 0);
      add(body, new THREE.CylinderGeometry(0.033, 0.033, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0xc81a1a, roughness: 0.35, metalness: 0.6 }), -0.93, 0.872, -0.2);
      gather(body, M.alu, (g) => { add(g, new THREE.CylinderGeometry(0.028, 0.033, 0.01, 16), M.alu, -0.93, 0.937, -0.2); add(g, rbox(0.012, 0.003, 0.024, 0.001), M.alu, -0.93, 0.944, -0.2); });

      // ---- the 1.6 L turbo four, lengthways on a cradle across the rails, the gearbox behind it down onto the rear axle's
      // diff. Exhaust side out: three headers into a big single turbo hung over them - a 4.5 in compressor inlet facing
      // forwards, open, its wheel spinning up as the turbo spools (setEngine) - the charge pipe back over the head to the plenum on the inboard
      // side, the downpipe out the back past the rear tyre, and the wastegate's screamer pipe straight up
      M.cast = new THREE.MeshStandardMaterial({ color: 0x8e9196, roughness: 0.45, metalness: 0.6 });
      M.iron = new THREE.MeshStandardMaterial({ color: 0x3c3836, roughness: 0.75, metalness: 0.5 });
      M.vc = new THREE.MeshStandardMaterial({ color: 0xb3161b, roughness: 0.72, metalness: 0.15 });           // crinkle red
      M.header = new THREE.MeshStandardMaterial({ color: 0x9a8670, roughness: 0.32, metalness: 0.85 });        // heat-tinted stainless
      M.polishD = M.polishD || new THREE.MeshStandardMaterial({ color: 0xd0d3d8, roughness: 0.22, metalness: 0.8, side: THREE.DoubleSide });
      M.hose = new THREE.MeshStandardMaterial({ color: 0x1f5fd0, roughness: 0.55 });                            // silicone couplers
      const EX = 0.43, CYLZ = [-0.21, -0.07, 0.07, 0.21];                                                    // (the bores' centres)
      for (const zz of [-0.24, 0.24]) tubeAB(body, V3(0.02, 0.24, zz), V3(0.62, 0.24, zz), 0.02, M.black);
      add(body, rbox(0.26, 0.09, 0.56, 0.02), M.black, EX, 0.3, 0);                                            // sump
      add(body, rbox(0.3, 0.24, 0.6, 0.025), M.cast, EX, 0.465, 0);                                            // block
      for (const zz of CYLZ) for (const sx of [-1, 1]) add(body, new THREE.BoxGeometry(0.012, 0.2, 0.025), M.cast, EX + sx * 0.153, 0.46, zz);
      add(body, rbox(0.27, 0.12, 0.58, 0.02), M.cast, EX, 0.645, 0);                                           // head
      add(body, rbox(0.22, 0.07, 0.54, 0.03), M.vc, EX, 0.74, 0);                                              // cam cover
      for (const zz of CYLZ) add(body, rbox(0.05, 0.06, 0.05, 0.01), M.black, EX, 0.795, zz);       // coil packs
      tubeAB(body, V3(EX - 0.04, 0.805, -0.26), V3(EX - 0.04, 0.805, 0.26), 0.008, M.black);
      add(body, rbox(0.26, 0.3, 0.04, 0.02), M.black, EX, 0.52, -0.32);                                        // timing cover
      add(body, cylZ(0.07, 0.07, 0.035, 24), M.steel, EX, 0.38, -0.355);                                         // crank pulley
      add(body, cylZ(0.13, 0.11, 0.1, 24), M.cast, EX, 0.44, 0.35);                                             // bellhousing
      add(body, rbox(0.2, 0.18, 0.2, 0.03), M.cast, EX, 0.37, 0.49);                                          // sequential box
      add(body, new THREE.SphereGeometry(0.1, 16, 12), M.cast, EX, RR, zR);                                  // diff, on the axle
      // the plenum and its three runners on the inboard side, the throttle body at its front
      add(body, rbox(0.08, 0.12, 0.54, 0.03), M.polishD, 0.225, 0.69, 0);
      for (const zz of CYLZ) tubeAB(body, V3(0.24, 0.67, zz), V3(0.3, 0.64, zz), 0.026, M.polishD);
      add(body, cylZ(0.042, 0.042, 0.06, 20), M.black, 0.225, 0.7, -0.3);
      // headers: from the ports out and up into the collector, the turbo on a riser over it
      for (const zz of CYLZ) pipe(body, [V3(0.565, 0.63, zz), V3(0.64, 0.6, zz), V3(0.72, 0.6, zz * 0.45 + 0.04), V3(0.77, 0.63, 0.08), V3(0.78, 0.66, 0.08)], 0.024, M.header);
      add(body, new THREE.SphereGeometry(0.045, 14, 10), M.header, 0.775, 0.65, 0.08);
      // the wastegate behind the collector and its screamer pipe straight up behind the turbo
      pipe(body, [V3(0.775, 0.65, 0.08), V3(0.72, 0.66, 0.18), V3(0.67, 0.68, 0.25)], 0.024, M.header);
      add(body, new THREE.CylinderGeometry(0.035, 0.035, 0.07, 16), M.polishD, 0.66, 0.71, 0.26);
      pipe(body, [V3(0.66, 0.74, 0.26), V3(0.65, 0.9, 0.28), V3(0.64, 1.18, 0.3)], 0.018, M.header);
      add(body, new THREE.TorusGeometry(0.0165, 0.0022, 8, 18).rotateX(Math.PI / 2), M.chrome, 0.64, 1.181, 0.3, 0, 0, 0, false);
      add(body, new THREE.CircleGeometry(0.015, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x010102 }), 0.64, 1.182, 0.3, 0, 0, 0, false);
      P.tips.push(Object.assign(toRoot(V3(0.64, 1.19, 0.3)), { dir: V3(0, 1, 0) }));
      // Real 3D thick-walled hollow stainless/chrome turbo downpipe exhaust tip (rolled lip + unlit pitch-black hollow bore!)
      {
        const boreTex = canvasTex(64, 256, (bg, bw, bh) => {
          const grd = bg.createLinearGradient(0, 0, 0, bh);
          grd.addColorStop(0.00, '#16181c');
          grd.addColorStop(0.15, '#060608');
          grd.addColorStop(0.40, '#010102');
          grd.addColorStop(1.00, '#010102');
          bg.fillStyle = grd; bg.fillRect(0, 0, bw, bh);
        });
        const boreMat = new THREE.MeshBasicMaterial({ map: boreTex, side: THREE.BackSide });
        const throatMat = new THREE.MeshBasicMaterial({ color: 0x010102 });
        const pipePts = [[0.044, -0.055], [0.054, -0.02], [0.053, 0.095], [0.051, 0.103], [0.045, 0.105]];
        const pipeGeo = new THREE.LatheGeometry(pipePts.map(([r, y]) => new THREE.Vector2(r, y)), 28);
        pipeGeo.rotateX(Math.PI / 2);
        const boreGeo = new THREE.CylinderGeometry(0.045, 0.042, 0.10, 24, 1, true); boreGeo.rotateX(Math.PI / 2);
        const ex = new THREE.Group(); ex.position.set(0.5, 0.48, 0.94); body.add(ex);
        add(ex, new THREE.TorusGeometry(0.048, 0.007, 8, 22), M.steel, 0, 0, -0.03, 0, 0, 0, false);
        add(ex, pipeGeo, M.chrome, 0, 0, 0);
        add(ex, new THREE.TorusGeometry(0.049, 0.0042, 10, 28), M.chrome, 0, 0, 0.103, 0, 0, 0, false);
        add(ex, boreGeo, boreMat, 0, 0, 0.054, 0, 0, 0, false);
        add(ex, new THREE.CircleGeometry(0.043, 22), throatMat, 0, 0, 0.006, 0, 0, 0, false);
      }
      P.tips.push(toRoot(V3(0.5, 0.48, 1.045)));
      // the compressor wheel's blur discs (their textures made once)
      const blurMat = new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g, w) => {
        const gr = g.createRadialGradient(w / 2, w / 2, w * 0.15, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(200,204,210,0.9)'); gr.addColorStop(0.75, 'rgba(170,174,180,0.75)'); gr.addColorStop(1, 'rgba(120,124,130,0.2)');
        g.fillStyle = gr; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill();
        g.strokeStyle = 'rgba(90,94,100,0.35)'; g.lineWidth = 2; for (let r = 18; r < 64; r += 9) { g.beginPath(); g.arc(w / 2, w / 2, r, 0, 7); g.stroke(); }
        // (three swept streaks - few enough that the eye can still follow the disc turning, up to ~60 rad/s on screen)
        for (let k = 0; k < 3; k++) { const a0 = k * 2.094; g.strokeStyle = 'rgba(245,248,252,0.85)'; g.lineWidth = 5; g.beginPath();
          for (let i = 0; i <= 20; i++) { const r = 14 + i * 2.4, a = a0 + i * 0.07; g.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); } g.stroke(); } }),
        transparent: true, opacity: 0, depthWrite: false, roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide });
      // (and flat out, the streaks smeared away into an even disc)
      const smoothMat = new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g, w) => {
        const gr = g.createRadialGradient(w / 2, w / 2, w * 0.12, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(225,228,232,0.95)'); gr.addColorStop(0.8, 'rgba(195,199,205,0.85)'); gr.addColorStop(1, 'rgba(140,144,150,0.3)');
        g.fillStyle = gr; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill(); }),
        transparent: true, opacity: 0, depthWrite: false, roughness: 0.3, metalness: 0.6, side: THREE.DoubleSide });
      const bladeMat = Object.assign(M.alu.clone(), { transparent: true });
      // the turbo itself, its riser, charge pipe and downpipe - built to a size k (the Tune tab's Turbo: stock 1, Stage 2's
      // big one 1.25, Unhinged's huge one 1.55): it grows up off its riser and out over the side, the pipes re-routed to it
      let turboG = null;
      function buildTurbo(k) {
        if (turboG) { body.remove(turboG); turboG.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
        const g = turboG = new THREE.Group(); body.add(g);
        const TB = V3(0.78 + 0.12 * (k - 1), 0.645 + 0.145 * k, 0.02);                                        // turbo axis centre
        pipe(g, [V3(0.775, 0.66, 0.08), V3(TB.x, TB.y - 0.145 * k - 0.02, TB.z + 0.08 * k)], 0.04, M.header);   // riser
        // turbine housing behind (cast iron), the core, the compressor in front (polished), its inlet open
        add(g, cylZ(0.1 * k, 0.1 * k, 0.09 * k, 28), M.iron, TB.x, TB.y, TB.z + 0.08 * k);
        add(g, new THREE.TorusGeometry(0.1 * k, 0.045 * k, 12, 32), M.iron, TB.x, TB.y, TB.z + 0.08 * k);
        add(g, cylZ(0.05 * k, 0.05 * k, 0.08 * k, 20), M.steel, TB.x, TB.y, TB.z);
        pipe(g, [V3(TB.x - 0.03 * k, TB.y + 0.05 * k, TB.z), V3(0.68, TB.y + 0.07, 0), V3(0.56, 0.76, -0.05)], 0.006, M.steel, 6);   // oil feed
        add(g, cylZ(0.13 * k, 0.13 * k, 0.08 * k, 36), M.polishD, TB.x, TB.y, TB.z - 0.09 * k);
        add(g, new THREE.TorusGeometry(0.125 * k, 0.05 * k, 14, 40), M.polishD, TB.x, TB.y, TB.z - 0.09 * k);
        add(g, cylZ(0.088 * k, 0.088 * k, 0.16 * k, 36, true), M.polishD, TB.x, TB.y, TB.z - 0.21 * k);
        add(g, new THREE.TorusGeometry(0.1 * k, 0.018 * k, 10, 40), M.polishD, TB.x, TB.y, TB.z - 0.29 * k);   // bellmouth lip
        // the compressor wheel, seen down the inlet: a hub and twelve swept blades, spun by setEngine
        // (past a few hundred rad/s the blades can't be followed: they fade into a spinning blur disc, as the eye sees it)
        const cw = new THREE.Group(); cw.position.set(TB.x, TB.y, TB.z - 0.16 * k); cw.scale.setScalar(k); g.add(cw);
        add(cw, cylZ(0.022, 0.034, 0.05, 16), M.alu, 0, 0, 0);
        const blades = new THREE.Group(); cw.add(blades);
        for (let i = 0; i < 12; i++) { const b = add(blades, new THREE.BoxGeometry(0.004, 0.058, 0.045), bladeMat, 0, 0, 0, 0, 0, 0, false); b.geometry.translate(0, 0.05, 0); b.rotation.set(0, 0.5, i * Math.PI / 6, 'ZYX'); }
        const blur = add(g, new THREE.CircleGeometry(0.086 * k, 40), blurMat, TB.x, TB.y, TB.z - 0.187 * k, 0, 0, 0, false); blur.visible = false;
        const smooth = add(g, new THREE.CircleGeometry(0.086 * k, 40), smoothMat, TB.x, TB.y, TB.z - 0.19 * k, 0, 0, 0, false); smooth.visible = false;
        add(g, new THREE.CircleGeometry(0.087 * k, 32), M.black, TB.x, TB.y, TB.z - 0.13 * k, 0, Math.PI, 0, false);   // (the dark of the housing behind it)
        const old = P.couchTurbo;
        P.couchTurbo = { cw, blades, bladeMat, blur, smooth, w: old ? old.w : 0 };
        if (old) { cw.rotation.z = old.cw.rotation.z; blur.rotation.z = old.blur.rotation.z; }
        // charge pipe: off the compressor's top, back over the head and down into the throttle body (bigger with the turbo)
        const top = Math.max(1.0, TB.y + 0.21 * k), cr = 0.038 * Math.sqrt(k);
        const cp = [V3(TB.x - 0.02 * k, TB.y + 0.15 * k, TB.z - 0.1 * k), V3(TB.x - 0.08, top, -0.2), V3(0.5, top, -0.4), V3(0.3, 0.88 + (top - 1) * 0.6, -0.43), V3(0.225, 0.72, -0.38), V3(0.225, 0.7, -0.34)];
        pipe(g, cp, cr, M.polishD, 16);
        pipe(g, [cp[0].clone().lerp(cp[1], -0.1), cp[0].clone().lerp(cp[1], 0.45)], cr + 0.006, M.hose, 16);
        { const cc = new THREE.CatmullRomCurve3(cp); pipe(g, [0.8, 0.86, 0.92, 0.97, 1].map((u) => cc.getPoint(u)), cr + 0.006, M.hose, 16); }   // (round the pipe's own bend: straight, the pipe broke out of it)
        add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.07, 16), M.polishD, 0.5, top + 0.05, -0.4);                // blow-off valve
        // downpipe: out of the turbine, back and down, inboard of the rear tyre, out behind the couch
        pipe(g, [V3(TB.x, TB.y, TB.z + 0.13 * k), V3(TB.x, TB.y - 0.01, 0.3), V3(0.64, 0.62, 0.48), V3(0.53, 0.52, 0.7), V3(0.5, 0.48, 0.96)], 0.045 * Math.sqrt(k), M.header, 16);
        turboG.traverse((o) => { if (o.isMesh) o.castShadow = !(o.material && o.material.transparent); });
      }
      buildTurbo(1);
      P.setTurbo = (k) => { k = k || 1; if (Math.abs(k - (P.turboK || 1)) > 1e-3) { P.turboK = k; buildTurbo(k); } };

      // the engine's front end: the serpentine belt round crank, alternator and idler, the water pump inside its run; the
      // alternator on its bracket, an oil filter, dipstick, filler cap, and the cam cover's bolts
      add(body, beltGeo([[EX, 0.38, 0.07], [0.235, 0.5, 0.034], [0.5, 0.575, 0.03]], 0.022, -0.358), M.rubber, 0, 0, 0);
      gather(body, M.steel, (g) => {
        add(g, cylZ(0.034, 0.034, 0.03, 20), M.steel, 0.235, 0.5, -0.358); add(g, cylZ(0.03, 0.03, 0.03, 18), M.steel, 0.5, 0.575, -0.358); add(g, cylZ(0.045, 0.045, 0.02, 20), M.steel, 0.4, 0.49, -0.35);
        for (const [x, y] of [[EX, 0.38], [0.235, 0.5], [0.5, 0.575], [0.4, 0.49]]) add(g, cylZ(0.012, 0.012, 0.03, 6), M.steel, x, y, -0.37);
        for (const dx of [-0.095, 0.095]) for (const zz of [-0.24, -0.08, 0.08, 0.24]) add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.014, 6), M.steel, EX + dx, 0.772, zz);
        pipe(g, [V3(0.275, 0.42, 0.17), V3(0.262, 0.6, 0.29), V3(0.25, 0.78, 0.31)], 0.005, M.steel, 6);
      });
      gather(body, M.cast, (g) => { add(g, cylZ(0.056, 0.056, 0.1, 22), M.cast, 0.235, 0.5, -0.28); add(g, rbox(0.07, 0.03, 0.05, 0.006), M.cast, 0.28, 0.475, -0.27);
        add(g, cylZ(0.03, 0.036, 0.05, 16), M.cast, 0.535, 0.635, -0.36); });                                                              // (and the thermostat housing)
      add(body, cylX(0.04, 0.04, 0.085, 20), M.white, 0.62, 0.4, -0.17); add(body, new THREE.CylinderGeometry(0.026, 0.026, 0.022, 14), M.black, EX + 0.06, 0.783, -0.2);
      add(body, new THREE.TorusGeometry(0.014, 0.004, 6, 14), M.amber, 0.25, 0.792, 0.312, 0, 0.6, 0);
      pipe(body, [V3(EX - 0.04, 0.805, 0.26), V3(0.36, 0.76, 0.34), V3(0.345, 0.55, 0.4), V3(0.35, 0.45, 0.44)], 0.008, M.black, 6);     // (the coil loom down to the box)
      // the radiator, upright on the footplate ahead of it: a fin-and-tube core between aluminium tanks, its cap, the fan in
      // its shroud behind, the hoses to the thermostat and the water pump
      add(body, new THREE.BoxGeometry(0.36, 0.36, 0.035), M.mesh, 0.3, 0.41, -0.585);
      gather(body, M.alu, (g) => { for (const sx of [-1, 1]) add(g, rbox(0.055, 0.4, 0.05, 0.01), M.alu, 0.3 + sx * 0.2, 0.41, -0.585); for (const y of [0.215, 0.6]) add(g, new THREE.BoxGeometry(0.36, 0.02, 0.05), M.alu, 0.3, y, -0.585);
        add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.03, 16), M.alu, 0.5, 0.62, -0.585); add(g, new THREE.CylinderGeometry(0.027, 0.027, 0.01, 8), M.alu, 0.5, 0.638, -0.585);
        for (const sx of [-1, 1]) add(g, rbox(0.03, 0.03, 0.09, 0.006), M.alu, 0.3 + sx * 0.2, 0.2, -0.585); });
      gather(body, M.black, (g) => { const T = new THREE.TorusGeometry(0.155, 0.012, 8, 32); add(g, T, M.black, 0.3, 0.41, -0.55); add(g, cylZ(0.04, 0.04, 0.05, 16), M.black, 0.3, 0.41, -0.525);
        for (let k = 0; k < 7; k++) { const b = add(g, new THREE.BoxGeometry(0.042, 0.115, 0.004), M.black, 0.3, 0.41, -0.545); b.geometry.translate(0, 0.09, 0); b.rotation.set(0, 0.5, k * Math.PI * 2 / 7, 'ZYX'); }
        for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; tubeAB(g, V3(0.3, 0.41, -0.52), V3(0.3 + Math.cos(a) * 0.155, 0.41 + Math.sin(a) * 0.155, -0.545), 0.006, M.black, 6); } });
      gather(body, M.hose, (g) => { pipe(g, [V3(0.5, 0.56, -0.56), V3(0.51, 0.6, -0.5), V3(0.535, 0.635, -0.41), V3(0.535, 0.635, -0.37)], 0.022, M.hose, 12);
        pipe(g, [V3(0.1, 0.27, -0.56), V3(0.12, 0.28, -0.47), V3(0.3, 0.33, -0.42), V3(0.385, 0.45, -0.395), V3(0.4, 0.49, -0.36)], 0.019, M.hose, 12); });
      // behind the sofa: the aluminium fuel cell across the back of the frame, strapped down, with its cap and feed line, and
      // the battery on the same tray
      gather(body, M.black, (g) => { for (const x of [-0.5, -0.14, 0.06, 0.2]) { tubeAB(g, V3(x, 0.282, 0.63), V3(x, 0.282, 0.9), 0.011, M.black, 8); tubeAB(g, V3(x, 0.2, 0.9), V3(x, 0.284, 0.9), 0.011, M.black, 8); }
        for (const x of [-0.46, -0.18]) { const s = strapGeo([V3(x, 0.3, 0.588), V3(x, 0.497, 0.586), V3(x, 0.499, 0.74), V3(x, 0.497, 0.894), V3(x, 0.3, 0.892)], V3(1, 0, 0), 0.03, 0.004, 40); add(g, s, M.black, 0, 0, 0); }
        add(g, new THREE.CylinderGeometry(0.036, 0.036, 0.02, 10), M.black, -0.32, 0.512, 0.68);
        add(g, rbox(0.2, 0.16, 0.14, 0.008), M.black, 0.13, 0.375, 0.76); });
      gather(body, M.alu, (g) => { add(g, rbox(0.46, 0.2, 0.3, 0.012), M.alu, -0.32, 0.393, 0.74); add(g, new THREE.CylinderGeometry(0.045, 0.045, 0.014, 20), M.alu, -0.32, 0.498, 0.68);
        for (const x of [0.07, 0.19]) add(g, new THREE.CylinderGeometry(0.009, 0.01, 0.018, 10), M.alu, x, 0.462, 0.72); });
      pipe(body, [V3(0.19, 0.465, 0.72), V3(0.24, 0.5, 0.62), V3(0.32, 0.42, 0.52)], 0.007, new THREE.MeshStandardMaterial({ color: 0xb01414, roughness: 0.5 }), 6);   // (the battery's live lead)
      pipe(body, [V3(-0.1, 0.33, 0.62), V3(0.02, 0.3, 0.56), V3(0.13, 0.3, 0.4), V3(0.17, 0.5, 0.3), V3(0.2, 0.64, 0.27)], 0.006, M.steel, 6);
      // the sequential shifter standing by the driver's right knee, its rod back to the box
      gather(body, M.grey, (g) => { tubeAB(g, V3(0.1, 0.24, -0.3), V3(0.1, 0.66, -0.36), 0.01, M.grey, 8); pipe(g, [V3(0.1, 0.3, -0.31), V3(0.11, 0.3, 0.2), V3(0.16, 0.32, 0.42), V3(0.34, 0.36, 0.44)], 0.007, M.grey, 6); add(g, rbox(0.05, 0.05, 0.07, 0.008), M.grey, 0.1, 0.25, -0.27); });
      add(body, new THREE.SphereGeometry(0.024, 14, 10), M.white, 0.1, 0.675, -0.362);

      // the white footplate out front - raised tread bars across it, the throttle and brake standing at its front edge -
      // the chassis under it all, the steering stick on its bolted flange
      add(body, rbox(1.3, 0.025, 0.56, 0.01), M.plate, 0, 0.17, -0.67);
      gather(body, M.plate, (g) => { const b = new THREE.CylinderGeometry(0.0045, 0.0045, 0.03, 4, 1); b.rotateX(Math.PI / 2); for (let i = 0; i < 20; i++) for (let j = 0; j < 9; j++) add(g, b, M.plate, -0.6 + i * 0.063, 0.1825, -0.92 + j * 0.0625, 0, ((i + j) & 1 ? 1 : -1) * 0.785, 0); }, false);
      gather(body, M.alu, (g) => { for (const [x, w] of [[-0.24, 0.07], [-0.56, 0.09]]) { add(g, rbox(w, 0.1, 0.01, 0.004), M.alu, x, 0.255, -0.918, -0.35, 0, 0); tubeAB(g, V3(x, 0.18, -0.885), V3(x, 0.25, -0.922), 0.008, M.alu, 8); add(g, cylX(0.011, 0.011, 0.1, 10), M.alu, x, 0.192, -0.885);
        for (let k = -1; k <= 1; k++) add(g, new THREE.BoxGeometry(w * 0.8, 0.006, 0.006), M.alu, x, 0.255 + k * 0.026, -0.911 + k * -0.0095); }
        add(g, new THREE.CylinderGeometry(0.045, 0.045, 0.01, 20), M.alu, -0.4, 0.186, -0.82); for (let k = 0; k < 4; k++) add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.01, 6), M.alu, -0.4 + Math.cos(k * 1.571 + 0.785) * 0.033, 0.195, -0.82 + Math.sin(k * 1.571 + 0.785) * 0.033); });
      // (two crossmembers on the rails, under the sofa's base: it stood 5 cm off the frame on nothing)
      for (const z of [-0.3, 0.3]) tubeAB(body, V3(-0.98, 0.25, z), V3(0.52, 0.25, z), 0.03, M.black);
      for (const sx of [-1, 1]) tubeAB(body, V3(sx * 0.5, 0.18, -0.95), V3(sx * 0.5, 0.2, 0.95), 0.025, M.black);
      tubeAB(body, V3(-0.8, RF, zF), V3(0.8, RF, zF), 0.022, M.black); tubeAB(body, V3(-0.8, RR, zR), V3(0.8, RR, zR), 0.03, M.black);
      tubeAB(body, V3(-0.5, 0.2, 0.9), V3(0.5, 0.2, 0.9), 0.025, M.black);
      for (const sx of [-1, 1]) { add(body, cylZ(0.04, 0.036, 0.04, 20), M.black, sx * 0.42, 0.205, 0.94); add(body, cylZ(0.033, 0.033, 0.012, 20), M.tail, sx * 0.42, 0.205, 0.964, 0, 0, 0, false); }          // (trailer lamps on it)
      // wheelie bars: two arms off the rear axle back to small wheels 3 cm off the road, 1.2 m behind it, braced to the
      // frame's back cross tube (the physics' wheelieBar)
      for (const sx of [-1, 1]) {
        const wz = zR + 1.2;
        tubeAB(body, V3(sx * 0.3, RR, zR), V3(sx * 0.3, 0.08, wz - 0.03), 0.018, M.black);
        tubeAB(body, V3(sx * 0.3, 0.2, 0.9), V3(sx * 0.3, 0.095, wz - 0.06), 0.013, M.black);
        add(body, cylX(0.035, 0.035, 0.03, 18), M.rubber, sx * 0.3, 0.065, wz);
        add(body, cylX(0.016, 0.016, 0.034, 12), M.alu, sx * 0.3, 0.065, wz);
        for (const dx of [-0.022, 0.022]) add(body, new THREE.BoxGeometry(0.006, 0.05, 0.05), M.black, sx * 0.3 + dx, 0.08, wz - 0.015);
      }
      for (const [y, z] of [[0.09, 1.13], [0.15, 0.65]]) tubeAB(body, V3(-0.3, y, zR + z), V3(0.3, y, zR + z), 0.013, M.black);
      const stk = [V3(-0.4, 0.18, -0.82), V3(-0.4, 0.42, -0.8), V3(-0.4, 0.62, -0.72), V3(-0.4, 0.8, -0.6)];
      pipe(body, stk, 0.018, M.grey);
      SW = steering(V3(-0.4, 0.82, -0.58), 0.9, 0.13, 'thin');
      cluster = { parent: body, pos: V3(-0.4, 0.83, -0.66), rot: -0.9, w: 0.1, h: 0.05 };
      driver = person({ hip: V3(-0.4, 0.66, 0.05), lean: 0.22, hands: [V3(-0.49, 0.84, -0.55), V3(-0.31, 0.84, -0.55)],
        knee: { dx: 0.12, y: 0.72, z: -0.32 }, foot: { dx: 0.16, y: 0.25, z: -0.74 } });
      lapBelt(driver, V3(-0.4, 0.66, 0.05), 0.64);
      pack(M.black, M.steel, M.chrome, M.alu, M.piping);
    };

    // ---------------------------------------------------------------- Egg Rod
    B.eggrod = () => {
      WF = 0.215; WR = 0.31;
      wheelStyle = { rim: 'copper', rimR: 0.19, tread: 'road', rimRR: 0.2 };
      M.sky = new THREE.MeshPhysicalMaterial({ color: 0x86c3ec, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide });
      // the egg: narrow end forward, flattened a little underneath, with the canopy wrapped round its nose and top, and a
      // pair of sky-blue swooshes down its flanks
      const zc = -0.62, Lh = 1.26, secs = [];
      const eggAt = (t) => { const s = Math.sqrt(Math.max(0.0004, 1 - t * t)), f = 1 + 0.11 * t; return { z: zc + t * Lh, w: 0.8 * s * f, yb: 0.8 - 0.6 * s * f * 0.98, yt: 0.8 + 0.62 * s * f, n: 2, bw: 0.9 }; };
      for (let i = 0; i <= 56; i++) secs.push(eggAt(-1 + 2 * (0.5 - 0.5 * Math.cos(Math.PI * i / 56))));
      const eggMat = (x, y, z, k) => (k >= 0 && z < -0.22 && k >= 21 && k < 51 ? 1 : 0);
      const eg = add(body, loft(secs, { seg: 72, mat: eggMat }), [M.paint, M.tint], 0, 0, 0).geometry;
      // the canopy: a rubber seal round its edge (up one side, over the top, down the other), hinged at the back, a
      // chrome over-centre latch each side
      {
        const ring = (s, k) => { const a = -Math.PI / 2 + k / 72 * Math.PI * 2; return V3(s.w * 1.003 * Math.cos(a), (s.yb + s.yt) / 2 + (s.yt - s.yb) / 2 * Math.sin(a) * 1.003, s.z); };
        let R = 0; while ((secs[R].z + secs[R + 1].z) / 2 < -0.22) R++;
        const e = [V3(0, 0.8, secs[0].z - 0.002)]; for (let i = 1; i <= R; i += 2) e.push(ring(secs[i], 21)); e.push(ring(secs[R], 21)); for (let k = 24; k <= 48; k += 3) e.push(ring(secs[R], k)); e.push(ring(secs[R], 51)); for (let i = R - 1; i >= 1; i -= 2) e.push(ring(secs[i], 51));
        const c = new THREE.CatmullRomCurve3(e, true, 'centripetal'); add(body, new THREE.TubeGeometry(c, 160, 0.009, 6, true), M.rubber, 0, 0, 0, 0, 0, 0, false);
        gather(body, M.chrome, (g) => {
          for (const x of [-0.2, 0.2]) { const h = hitAt(eg, V3(0, -1, 0), x, secs[R].z); if (h) onSurf(g, mergeGeos([rbox(0.05, 0.15, 0.012, 0.005), cylX(0.011, 0.011, 0.07, 12).translate(0, 0, 0.012)]), M.chrome, h, 0.004, V3(0, 0, 1)); }
          for (const sx of [-1, 1]) { const h = hitAt(eg, V3(-sx, 0, 0), 0.85, -0.75); if (h) onSurf(g, mergeGeos([rbox(0.05, 0.06, 0.01, 0.004), rbox(0.024, 0.13, 0.014, 0.006).translate(0, -0.03, 0.014), cylX(0.009, 0.009, 0.05, 10).translate(0, 0.02, 0.016)]), M.chrome, h, 0.009); }
        });
      }
      // (a point on the egg's surface at (z, y), right side)
      const eggX = (z, y) => { const e = eggAt((z - zc) / Lh), yc = (e.yb + e.yt) / 2, hh = (e.yt - e.yb) / 2, sy = clamp((y - yc) / hh, -0.999, 0.999); return e.w * (sy < 0 ? 1 - 0.1 * -sy : 1) * Math.sqrt(1 - sy * sy); };
      const swoosh = (z0, z1, yf, hw0) => {
        const pos = [], idx = [], n = 40;
        for (const sx of [-1, 1]) {
          const base = pos.length / 3;
          for (let i = 0; i <= n; i++) {
            const u = i / n, z = z0 + (z1 - z0) * u, hw = hw0 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15)), 0.45) + 0.004, yc = yf(u);
            for (const y of [yc - hw, yc + hw]) pos.push(sx * (eggX(z, y) + 0.005), y, z);
          }
          for (let i = 0; i < n; i++) { const a = base + i * 2; if (sx > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        add(body, g, M.sky, 0, 0, 0, 0, 0, 0, false);
      };
      swoosh(-1.4, 0.55, (u) => 0.48 + 0.42 * u + 0.08 * Math.sin(Math.PI * u), 0.04);
      swoosh(-0.95, 0.5, (u) => 0.38 + 0.26 * u + 0.05 * Math.sin(Math.PI * u), 0.022);
      // sidepods behind the egg with their vents (ending 6 cm ahead of the rear tyre: a metre long they ran 10 cm into it,
      // the stripe too)
      for (const sx of [-1, 1]) {
        add(body, rbox(0.26, 0.26, 0.84, 0.07), M.paint, sx * 0.72, 0.36, 0.42);
        for (let k = 0; k < 5; k++) add(body, new THREE.BoxGeometry(0.012, 0.03, 0.55), M.black, sx * 0.852, 0.3 + k * 0.035, 0.52);
        add(body, new THREE.BoxGeometry(0.01, 0.025, 0.78), M.sky, sx * 0.853, 0.47, 0.44);
      }
      // (the pods' radiator mouths at the front, and the outriggers that carry them off the frame's rails)
      gather(body, M.black, (g) => { for (const sx of [-1, 1]) { for (const y of [-0.075, 0.075]) add(g, rbox(0.18, 0.016, 0.03, 0.006), M.black, sx * 0.72, 0.36 + y, 0.004); for (const x of [-0.085, 0.085]) add(g, rbox(0.016, 0.16, 0.03, 0.006), M.black, sx * 0.72 + x, 0.36, 0.004);
        for (const z of [0.38, 0.76]) tubeAB(g, V3(sx * 0.42, 0.3, z), V3(sx * 0.62, 0.33, z), 0.02, M.black, 8); } });
      for (const sx of [-1, 1]) add(body, new THREE.PlaneGeometry(0.17, 0.15), M.mesh, sx * 0.72, 0.36, -0.002, 0, Math.PI, 0, false);
      // the frame under the egg: the rails run on forward beneath it to a cross tube at the nose, posts up into the shell
      // (it had hung in the air, the rails stopping behind it)
      gather(body, M.black, (g) => {
        for (const sx of [-1, 1]) { pipe(g, [V3(sx * 0.42, 0.3, 0.34), V3(sx * 0.4, 0.25, 0.08), V3(sx * 0.37, 0.235, -0.5), V3(sx * 0.34, 0.24, -1.2), V3(sx * 0.3, 0.27, -1.5)], 0.028, M.black, 8);
          for (const [x, z] of [[0.42, 0.28], [0.345, -1.1], [0.32, -1.4]]) { const h = hitAt(eg, V3(0, 1, 0), sx * x, z); if (h) tubeAB(g, V3(sx * x, 0.26, z), h.p.clone().add(V3(0, -0.006, 0)), 0.018, M.black, 8); } add(g, new THREE.SphereGeometry(0.028, 10, 8), M.black, sx * 0.3, 0.27, -1.5); }
        tubeAB(g, V3(-0.3, 0.27, -1.5), V3(0.3, 0.27, -1.5), 0.026, M.black, 8);
      });
      // the open frame behind: rails, a chromed small-block with its air cleaner, zoomie headers
      for (const sx of [-1, 1]) { tubeAB(body, V3(sx * 0.42, 0.3, 0.3), V3(sx * 0.42, 0.3, 1.75), 0.03, M.black); { const h = hitAt(eg, V3(0, 0, -1), sx * 0.34, 0.75); tubeAB(body, V3(sx * 0.42, 0.3, 1.2), h.p, 0.022, M.black); } }   // (the brace up to the egg's back)
      tubeAB(body, V3(-0.42, 0.3, 1.75), V3(0.42, 0.3, 1.75), 0.03, M.black);
      // (the rear axle across the rails into the hubs, its diff on it: the frame's open, and the wheels stood 17 cm off it)
      tubeAB(body, V3(-(trackR / 2 - 0.06), RR, zR), V3(trackR / 2 - 0.06, RR, zR), 0.04, M.black, 12);
      add(body, new THREE.SphereGeometry(0.11, 16, 12), M.steel, 0, RR, zR);
      add(body, rbox(0.44, 0.32, 0.62, 0.05), M.steel, 0, 0.5, 0.95);
      for (const sx of [-1, 1]) add(body, rbox(0.12, 0.08, 0.56, 0.02), M.chrome, sx * 0.17, 0.72, 0.95, 0, 0, sx * 0.5);
      // the intake in the vee: an aluminium manifold, a four-barrel, the air cleaner's pleated element between chrome plates
      gather(body, M.alu, (g) => { add(g, rbox(0.17, 0.08, 0.4, 0.015), M.alu, 0, 0.69, 0.95); add(g, rbox(0.12, 0.07, 0.15, 0.012), M.alu, 0, 0.765, 0.95); for (const sx of [-1, 1]) add(g, rbox(0.04, 0.045, 0.06, 0.006), M.alu, 0, 0.77, 0.95 + sx * 0.095);
        for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.012, 6), M.alu, sx * 0.072, 0.733, 0.79 + k * 0.08); });
      add(body, new THREE.CylinderGeometry(0.175, 0.175, 0.055, 40), new THREE.MeshStandardMaterial({ color: 0xc9b48a, roughness: 0.9, flatShading: true }), 0, 0.84, 0.95);
      gather(body, M.chrome, (g) => { for (const y of [0.808, 0.872]) add(g, new THREE.CylinderGeometry(y > 0.85 ? 0.185 : 0.195, 0.195, 0.014, 32), M.chrome, 0, y, 0.95); add(g, new THREE.CylinderGeometry(0.008, 0.012, 0.024, 10), M.chrome, 0, 0.888, 0.95); add(g, rbox(0.045, 0.014, 0.006, 0.002), M.chrome, 0, 0.898, 0.95); });
      for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
        const z = 0.74 + k * 0.14, a = V3(sx * 0.26, 0.52, z), b = V3(sx * 0.42, 0.56, z + 0.03), c = V3(sx * 0.5, 0.74, z + 0.12), d = c.clone().sub(b).normalize();
        pipe(body, [a, b, c.clone().addScaledVector(d, -0.02)], 0.022, M.chrome);
        hollowTip(body, c.clone().addScaledVector(d, 0.015), d, 0.022, 0.026, 0.055, M.chrome, 16);
        P.tips.push(Object.assign(toRoot(c.clone().addScaledVector(d, 0.02)), { dir: d }));
      }
      // detail: the small-block's front - crank, water pump and alternator pulleys inside one belt - the distributor at the
      // back, its red leads looped along the covers and down to the plugs, breathers on the valve covers, the fuel pump and
      // filter on the left rail with a line up to the carb, a radiator hose from each pod, the engine's mounts
      const FZ = 0.612;
      add(body, beltGeo([[0, 0.42, 0.075], [0, 0.56, 0.055], [0.265, 0.625, 0.034]], 0.024, FZ), M.rubber, 0, 0, 0);
      gather(body, M.chrome, (g) => { for (const [x, y, r] of [[0, 0.42, 0.075], [0, 0.56, 0.055], [0.265, 0.625, 0.034]]) { add(g, cylZ(r, r, 0.03, 24), M.chrome, x, y, FZ); add(g, cylZ(r * 0.35, r * 0.35, 0.044, 12), M.chrome, x, y, FZ - 0.002); }
        for (const sx of [-1, 1]) { const h = hb(V3(0, -1, 0), sx * 0.18, 0.72); if (h) onSurf(g, mergeGeos([cylZ(0.024, 0.024, 0.04, 14).translate(0, 0, 0.02), cylZ(0.028, 0.028, 0.012, 14).translate(0, 0, 0.044)]), M.chrome, h, 0); }
        add(g, cylZ(0.022, 0.022, 0.07, 14), M.chrome, -0.42, 0.36, 0.72); });
      add(body, cylZ(0.05, 0.05, 0.085, 20), M.alu, 0.265, 0.625, 0.676); add(body, rbox(0.07, 0.03, 0.05, 0.006), M.steel, 0.225, 0.59, 0.67);
      gather(body, M.black, (g) => { add(g, new THREE.CylinderGeometry(0.036, 0.04, 0.09, 16), M.black, 0, 0.7, 1.21); add(g, new THREE.CylinderGeometry(0.052, 0.056, 0.05, 16), M.black, 0, 0.77, 1.21); for (let k = 0; k < 8; k++) add(g, new THREE.CylinderGeometry(0.009, 0.009, 0.02, 8), M.black, Math.cos(k * 0.785 + 0.39) * 0.038, 0.803, 1.21 + Math.sin(k * 0.785 + 0.39) * 0.038);
        for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) tubeAB(g, V3(sx * 0.21, 0.59, 0.77 + k * 0.13), V3(sx * 0.252, 0.605, 0.77 + k * 0.13), 0.011, M.black, 8);
        for (const sx of [-1, 1]) add(g, rbox(0.24, 0.05, 0.07, 0.01), M.black, sx * 0.31, 0.38, 0.86);
        add(g, rbox(0.05, 0.05, 0.07, 0.008), M.black, -0.42, 0.33, 0.64); });
      gather(body, new THREE.MeshStandardMaterial({ color: 0xb01414, roughness: 0.5 }), (g) => { for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) { const z = 0.77 + k * 0.13, o = 0.007 * (3 - k);
        pipe(g, [V3(sx * 0.036, 0.812, 1.2 - k * 0.004), V3(sx * 0.12, 0.835 + o, 1.19), V3(sx * (0.225 + o * 0.6), 0.79 + o, Math.min(1.17, z + 0.1)), V3(sx * (0.258 + o * 0.6), 0.735, z + 0.025), V3(sx * 0.255, 0.607, z)], 0.0055, M.black, 5); } });
      pipe(body, [V3(-0.42, 0.36, 0.76), V3(-0.4, 0.5, 0.7), V3(-0.25, 0.7, 0.645), V3(-0.12, 0.765, 0.7), V3(-0.05, 0.772, 0.85)], 0.007, M.steel, 6);
      gather(body, M.rubber, (g) => { pipe(g, [V3(0.62, 0.43, 0.6), V3(0.45, 0.46, 0.56), V3(0.2, 0.5, 0.575), V3(0.06, 0.6, 0.6), V3(0.05, 0.655, 0.68)], 0.02, M.rubber, 10); pipe(g, [V3(-0.62, 0.32, 0.6), V3(-0.45, 0.35, 0.57), V3(-0.22, 0.44, 0.575), V3(-0.07, 0.53, 0.63)], 0.02, M.rubber, 10); });
      // the diff's finned rear cover, bolted on, and a coil-over each side from the axle up to the wing's struts
      gather(body, M.alu, (g) => { add(g, cylZ(0.085, 0.095, 0.05, 24), M.alu, 0, RR, zR + 0.1); for (let k = -2; k <= 2; k++) add(g, new THREE.BoxGeometry(0.006, 0.13, 0.03), M.alu, k * 0.026, RR, zR + 0.13); for (let k = 0; k < 8; k++) add(g, cylZ(0.007, 0.007, 0.016, 6), M.alu, Math.cos(k * 0.785) * 0.082, RR + Math.sin(k * 0.785) * 0.082, zR + 0.122); });
      for (const sx of [-1, 1]) coilover(body, V3(sx * 0.5, RR + 0.02, zR + 0.03), V3(sx * 0.41, 0.76, 1.655), 0.036, 0.006, 7, M.sky);
      // the plate standing on the rear crossmember between the tail lamps, on two tabs; the filler in its bolted flange on
      // the right pod
      plateAt(body, 0, 0.415, 1.79, 0, 0.75);
      gather(body, M.black, (g) => { for (const sx of [-1, 1]) add(g, rbox(0.02, 0.13, 0.008, 0.003), M.black, sx * 0.08, 0.36, 1.779); });
      gather(body, M.chrome, (g) => { add(g, new THREE.CylinderGeometry(0.052, 0.054, 0.012, 24), M.chrome, 0.72, 0.493, 0.3); add(g, new THREE.CylinderGeometry(0.036, 0.04, 0.03, 20), M.chrome, 0.72, 0.51, 0.3); add(g, rbox(0.07, 0.012, 0.014, 0.004), M.chrome, 0.72, 0.529, 0.3);
        for (let k = 0; k < 6; k++) add(g, new THREE.CylinderGeometry(0.0045, 0.0045, 0.008, 6), M.chrome, 0.72 + Math.cos(k * 1.047) * 0.046, 0.5, 0.3 + Math.sin(k * 1.047) * 0.046); });
      // the wing: struts braced to the rails, a white plane set nose-down with its gurney along the trailing edge, sky-blue
      // endplates bolted on; tail lamps under it
      for (const sx of [-1, 1]) { tubeAB(body, V3(sx * 0.4, 0.32, 1.62), V3(sx * 0.4, 1.3, 1.72), 0.025, M.black); tubeAB(body, V3(sx * 0.4, 0.95, 1.685), V3(sx * 0.42, 0.31, 1.36), 0.014, M.black); }
      { const w = add(body, rbox(1.56, 0.045, 0.44, 0.02), M.paint, 0, 1.31, 1.74, -0.12, 0, 0); add(w, rbox(1.52, 0.05, 0.012, 0.004), M.black, 0, 0.036, 0.212); for (const sx of [-1, 1]) add(w, rbox(0.09, 0.012, 0.16, 0.004), M.black, sx * 0.4, -0.027, -0.02); }
      for (const sx of [-1, 1]) add(body, rbox(0.035, 0.34, 0.54, 0.03), M.sky, sx * 0.78, 1.34, 1.74);
      gather(body, M.chrome, (g) => { for (const sx of [-1, 1]) for (const [y, z] of [[1.295, 1.6], [1.32, 1.86]]) add(g, cylX(0.011, 0.011, 0.012, 8), M.chrome, sx * 0.8, y, z); });
      // rear tail lamps: black steel tube-clamp brackets, deep housings, chrome bezels, and inset red lenses
      gather(body, M.black, (g) => { for (const sx of [-1, 1]) {
        add(g, cylX(0.034, 0.034, 0.05, 16), M.black, sx * 0.32, 0.3, 1.75);
        add(g, rbox(0.044, 0.068, 0.016, 0.004), M.black, sx * 0.32, 0.335, 1.752);
        add(g, rbox(0.11, 0.012, 0.038, 0.003), M.black, sx * 0.32, 0.336, 1.764);
        add(g, rbox(0.158, 0.066, 0.04, 0.012), M.black, sx * 0.32, 0.368, 1.764);
      } });
      gather(body, M.chrome, (g) => { for (const sx of [-1, 1]) {
        add(g, rbox(0.15, 0.058, 0.012, 0.01), M.chrome, sx * 0.32, 0.368, 1.782);
        for (const dx of [-0.036, 0.036]) add(g, new THREE.CylinderGeometry(0.005, 0.005, 0.016, 8), M.chrome, sx * 0.32 + dx, 0.332, 1.766);
      } });
      for (const sx of [-1, 1]) { const tl = add(body, rbox(0.134, 0.044, 0.014, 0.008), M.tail, sx * 0.32, 0.368, 1.787); tl.castShadow = false; }
      // small headlamps low on the nose: chrome buckets on stalks out of the shell, a bezel round each lens
      for (const sx of [-1, 1]) add(body, cylZ(0.045, 0.045, 0.03, 18), M.head, sx * 0.28, 0.5, -1.72);
      gather(body, M.chrome, (g) => { for (const sx of [-1, 1]) {
        const b = new THREE.LatheGeometry([[0.001, 0.09], [0.022, 0.085], [0.042, 0.055], [0.05, 0.015], [0.052, -0.02], [0.047, -0.022]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 24); b.rotateX(Math.PI / 2); add(g, b, M.chrome, sx * 0.28, 0.5, -1.72);
        add(g, new THREE.TorusGeometry(0.048, 0.006, 6, 24), M.chrome, sx * 0.28, 0.5, -1.739);
        const h = hitAt(eg, V3(0, 0, 1), sx * 0.25, 0.56); if (h) tubeAB(g, V3(sx * 0.278, 0.52, -1.67), h.p.clone(), 0.014, M.chrome, 10); } });
      spots(0.28, 0.5, -1.74);
      // front suspension out to the wheels
      // (a wishbone top and bottom off the frame, the upright between their ends, a coil-over up into the shell)
      gather(body, M.black, (g) => { for (const sx of [-1, 1]) { for (const [y, y1, x0] of [[0.24, 0.25, 0.34], [0.4, 0.38, 0.4]]) for (const dz of [-0.15, 0.15]) { tubeAB(g, V3(sx * x0, y, zF + dz), V3(sx * 0.61, y1, zF), 0.014, M.black, 8); add(g, new THREE.SphereGeometry(0.02, 8, 6), M.black, sx * 0.61, y1, zF); }
        tubeAB(g, V3(sx * 0.61, 0.24, zF), V3(sx * 0.61, 0.39, zF), 0.018, M.black, 10); } });
      for (const sx of [-1, 1]) { const h = hitAt(eg, V3(0, 1, 0), sx * 0.45, zF); if (h) coilover(body, V3(sx * 0.565, 0.255, zF), h.p.clone().add(V3(0, -0.004, 0)), 0.03, 0.005, 6, M.sky); }
      // inside: a seat, the dash with the display, the wheel
      add(body, rbox(0.46, 0.08, 0.44, 0.03), M.seat, 0, 0.36, -0.28); add(body, rbox(0.46, 0.55, 0.08, 0.03), M.seat, 0, 0.64, -0.02, 0.3, 0, 0);
      // (its side bolsters and headrest, the floor under it, the dash's two dials)
      gather(body, M.seat, (g) => { for (const sx of [-1, 1]) { add(g, rbox(0.07, 0.46, 0.12, 0.03), M.seat, sx * 0.21, 0.62, -0.05, 0.3, 0, 0); add(g, rbox(0.07, 0.1, 0.42, 0.03), M.seat, sx * 0.21, 0.4, -0.29); } add(g, rbox(0.26, 0.15, 0.08, 0.03), M.seat, 0, 0.97, 0.085, 0.3, 0, 0); });
      add(body, rbox(0.5, 0.02, 0.86, 0.008), M.black, 0, 0.305, -0.6);
      add(body, rbox(0.62, 0.05, 0.2, 0.02), M.black, 0, 0.8, -1.0, -0.3, 0, 0);
      for (const sx of [-1, 1]) dial(body, sx * 0.2, 0.862, -0.965, -0.36, 0.036);
      tubeAB(body, V3(-eggX(-1.02, 0.79) + 0.004, 0.79, -1.02), V3(eggX(-1.02, 0.79) - 0.004, 0.79, -1.02), 0.014, M.black);   // (the bar the dash hangs on, shell to shell)
      SW = steering(V3(0, 0.84, -0.85), 0.55, 0.16);
      cluster = { parent: body, pos: V3(0, 0.9, -1.0), rot: -0.55, w: 0.18, h: 0.09 };
      driver = person({ hip: V3(0, 0.42, -0.26), lean: 0.3, hands: [V3(-0.13, 0.86, -0.82), V3(0.13, 0.86, -0.82)],
        knee: { dx: 0.1, y: 0.58, z: -0.7 }, foot: { dx: 0.14, y: 0.42, z: -1.06 } });   // (his feet came out through the shell's floor)
      { const red = new THREE.MeshStandardMaterial({ color: 0xa81820, roughness: 0.75 }); lapBelt(driver, V3(0, 0.42, -0.26), 0.4, red); chestBelt(driver, V3(0, 0.42, -0.26), 0.3, red); }
      pack(M.black, M.steel, M.chrome, M.alu);
      P.hideCockpit.push(driver);
    };

    // ---------------------------------------------------------------- Banana Car
    B.banana = () => {
      WF = 0.235; WR = 0.235;
      wheelStyle = { rim: 'steel5', rimR: 0.19, tread: 'truck' };
      M.stem = new THREE.MeshStandardMaterial({ color: 0x3b2612, roughness: 0.85 });
      const cp = [[-3.41, 0.742, 0.026], [-3.32, 0.758, 0.09], [-3.16, 0.785, 0.195], [-2.8, 0.84, 0.33], [-2.2, 0.9, 0.44], [-1.4, 0.95, 0.5], [-0.4, 0.99, 0.52], [0.6, 1.04, 0.51],
        [1.5, 1.12, 0.47], [2.2, 1.26, 0.4], [2.75, 1.45, 0.3], [3.1, 1.66, 0.2], [3.35, 1.86, 0.12], [3.45, 1.95, 0.08]];
      const curve = new THREE.CatmullRomCurve3(cp.map(([z, y, r]) => V3(r, y, z)));
      const secs = [];
      for (let i = 0; i <= 56; i++) { const p = curve.getPoint(i / 56); secs.push({ z: p.z, w: p.x * 1.05, yb: p.y - p.x * 0.95, yt: p.y + p.x * 0.95, n: 2.3 }); }
      const peel = add(body, loft(secs, { seg: 28 }), M.paint, 0, 0, 0).geometry;
      const topAt = (z) => { let best = secs[0]; for (const s of secs) if (Math.abs(s.z - z) < Math.abs(best.z - z)) best = s; return best.yt; };
      // the tips: realistic tapered dark-brown banana blossom nub at the front (no chunky ball!), and the woody stem at the back
      {
        const tipPts = [[0.0, -0.052], [0.011, -0.058], [0.017, -0.056], [0.020, -0.044], [0.026, -0.022], [0.032, 0.0]];
        const tipGeo = new THREE.LatheGeometry(tipPts.map(([r, z]) => new THREE.Vector2(r, z)), 16);
        tipGeo.rotateX(Math.PI / 2);
        add(body, tipGeo, M.stem, 0, 0.742, -3.402, -0.14, 0, 0);
      }
      const st = add(body, new THREE.CylinderGeometry(0.058, 0.075, 0.26, 8), M.stem, 0, 2.02, 3.52, 0.9, 0, 0);
      void st;
      // five seats sunk in a row: dark wells, seat backs and headrests
      const seatZ = [-1.05, -0.3, 0.45, 1.2, 1.95];
      seatZ.forEach((z, i) => {
        const y = topAt(z);
        add(body, rbox(0.62, 0.03, 0.58, 0.05), M.black, 0, y - 0.012, z);
        add(body, rbox(0.46, 0.44, 0.1, 0.04), M.seat, 0, y + 0.13, z + 0.22, 0.2, 0, 0);
        add(body, rbox(0.24, 0.16, 0.08, 0.03), M.seat, 0, y + 0.42, z + 0.28, 0.2, 0, 0);
        void i;
      });
      // (each on a yellow plinth moulded up out of the peel - the wells' flat floors overhung its round back, on nothing -
      // side bolsters, piping in the peel's yellow round the backs, a grab handle on each back for whoever sits behind,
      // and the empty seats' lap belts lying on their cushions)
      const seatBack = (g, z) => { const b = new THREE.Group(); b.position.set(0, topAt(z) + 0.13, z + 0.22); b.rotation.x = 0.2; g.add(b); return b; };
      gather(body, M.paint, (g) => seatZ.forEach((z) => { add(g, rbox(0.6, 0.2, 0.57, 0.03), M.paint, 0, topAt(z) - 0.115, z);
        const b = seatBack(g, z), q = [V3(-0.23, -0.2, -0.012), V3(-0.23, 0.22, -0.012), V3(0.23, 0.22, -0.012), V3(0.23, -0.2, -0.012)]; for (let k = 0; k < 3; k++) tubeAB(b, q[k], q[k + 1], 0.006, M.paint, 6); for (const sx of [-1, 1]) tubeAB(b, V3(sx * 0.1, -0.12, -0.051), V3(sx * 0.1, 0.17, -0.051), 0.0035, M.paint, 5); }));
      gather(body, M.seat, (g) => seatZ.forEach((z) => { const y = topAt(z), b = seatBack(g, z); if (z !== seatZ[0]) add(g, rbox(0.44, 0.08, 0.4, 0.03), M.seat, 0, y + 0.03, z + 0.02);   // (the driver sits down in his well: a cushion there buried his legs)
        for (const sx of [-1, 1]) { add(b, rbox(0.06, 0.36, 0.07, 0.025), M.seat, sx * 0.19, -0.01, -0.065); add(g, rbox(0.06, 0.06, 0.38, 0.025), M.seat, sx * 0.19, y + 0.075, z + 0.02); tubeAB(b, V3(sx * 0.06, 0.18, 0.02), V3(sx * 0.06, 0.27, 0.02), 0.008, M.seat, 6); } }));
      gather(body, M.chrome, (g) => seatZ.slice(0, 4).forEach((z) => { const b = seatBack(g, z); pipe(b, [V3(-0.17, 0.04, 0.045), V3(-0.17, 0.07, 0.1), V3(-0.13, 0.09, 0.125), V3(0, 0.095, 0.13), V3(0.13, 0.09, 0.125), V3(0.17, 0.07, 0.1), V3(0.17, 0.04, 0.045)], 0.011, M.chrome, 8); }));
      gather(body, new THREE.MeshStandardMaterial({ color: 0x8a1a1a, roughness: 0.8 }), (g) => seatZ.slice(1).forEach((z) => { const y = topAt(z) + 0.074; for (const sx of [-1, 1]) add(g, strapGeo([V3(sx * 0.15, y - 0.01, z + 0.18), V3(sx * 0.135, y + 0.004, z + 0.11), V3(sx * 0.09, y + 0.001, z + 0.05), V3(sx * 0.03, y, z + sx * 0.03)], V3(0.35 * sx, 0, 1), 0.045, 0.004, 14)); }));
      gather(body, M.alu, (g) => seatZ.slice(1).forEach((z) => { const y = topAt(z) + 0.08; add(g, rbox(0.05, 0.014, 0.05, 0.004), M.alu, 0.03, y, z + 0.03, 0, 0.5, 0); add(g, rbox(0.045, 0.008, 0.04, 0.003), M.alu, -0.03, y, z - 0.03, 0, -0.4, 0); }));
      // windscreen and mirrors in front of the driver
      const yF = topAt(-1.55);
      add(body, rbox(0.72, 0.03, 0.04, 0.01), M.black, 0, yF + 0.02, -1.52);
      const ws = add(body, new THREE.PlaneGeometry(0.62, 0.36), M.glass, 0, yF + 0.2, -1.455, 0.314, 0, 0, false); ws.castShadow = false;   // (leaning back with its posts: it leant forward, clear of them)
      tubeAB(body, V3(-0.3, yF + 0.37, -1.4), V3(0.3, yF + 0.37, -1.4), 0.01, M.black);
      for (const sx of [-1, 1]) { tubeAB(body, V3(sx * 0.34, yF, -1.52), V3(sx * 0.3, yF + 0.37, -1.4), 0.012, M.black); tubeAB(body, V3(sx * 0.34, yF + 0.015, -1.515), V3(sx * 0.58, yF + 0.08, -1.46), 0.01, M.black); add(body, rbox(0.15, 0.1, 0.035, 0.012), M.black, sx * 0.6, yF + 0.11, -1.45, 0, sx * -0.15, 0); add(body, new THREE.PlaneGeometry(0.125, 0.078), M.chrome, sx * 0.597, yF + 0.11, -1.4305, 0, sx * -0.15, 0, false); }
      // detail: the brown speckles of a ripe banana scattered over the peel (clear of the seats), grab handles along its
      // flanks over the side steps, the stem's cut end
      gather(body, new THREE.MeshStandardMaterial({ color: 0x5a3a12, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), (g) => {
        let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
        for (let k = 0; k < 78; k++) {
          const z = -3.2 + rnd() * 6.5, a = (rnd() - 0.5) * 2.6, r = 0.012 + rnd() * 0.03, sp = rnd() * 3;
          const o = V3(Math.sin(a) * 3, topAt(z) - 0.3 + Math.cos(a) * 3, z), h = hit(peel, o, V3(-Math.sin(a), -Math.cos(a), 0));
          if (!h || (Math.abs(h.p.x) < 0.38 && (seatZ.some((s) => Math.abs(s - z) < 0.36) || Math.abs(z + 1.45) < 0.2))) continue;
          onSurf(g, new THREE.CircleGeometry(r, 7), M.stem, h, 0.003, V3(0, 0, 1), sp);
        } }, false);
      gather(body, M.chrome, (g) => { for (const sx of [-1, 1]) for (const z of [-0.68, 0.08, 0.83]) { const h = hitAt(peel, V3(-sx, 0, 0), topAt(z) - 0.2, z); if (h) onSurf(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-0.11, 0, -0.01), V3(-0.105, 0, 0.035), V3(-0.08, 0, 0.05), V3(0.08, 0, 0.05), V3(0.105, 0, 0.035), V3(0.11, 0, -0.01)]), 24, 0.01, 8, false), M.chrome, h, 0); } });
      add(body, new THREE.CircleGeometry(0.058, 6), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.9 }), 0, 2.12, 3.63, -0.65, 0, 0, false);
      // the truck frame under it, the tube bumper with its round lamps, fenders
      for (const sx of [-1, 1]) {
        add(body, new THREE.BoxGeometry(0.06, 0.14, 5.2), M.black, sx * 0.42, 0.46, -0.2);
        for (const z of [-2.2, -1.0, 0.2, 1.4, 2.3]) tubeAB(body, V3(sx * 0.42, 0.5, z), V3(sx * 0.26, 0.82, z), 0.03, M.black);
      }
      tubeAB(body, V3(-0.95, 0.5, -3.1), V3(0.95, 0.5, -3.1), 0.045, M.black);
      tubeAB(body, V3(-0.95, 0.5, -3.1), V3(-1.02, 0.5, -2.92), 0.04, M.black); tubeAB(body, V3(0.95, 0.5, -3.1), V3(1.02, 0.5, -2.92), 0.04, M.black);
      for (const sx of [-1, 1]) {
        tubeAB(body, V3(sx * 0.42, 0.46, -2.8), V3(sx * 0.5, 0.5, -3.1), 0.035, M.black);
        // Solidly mounted front headlights on bumper pedestals + clamps
        add(body, rbox(0.052, 0.024, 0.065, 0.008), M.black, sx * 0.7, 0.542, -3.105);
        tubeAB(body, V3(sx * 0.7, 0.505, -3.10), V3(sx * 0.7, 0.585, -3.125), 0.014, M.black, 10);
        add(body, cylZ(0.07, 0.055, 0.09, 22), M.black, sx * 0.7, 0.618, -3.13); add(body, cylZ(0.058, 0.058, 0.02, 22), M.head, sx * 0.7, 0.618, -3.18);
        add(body, new THREE.TorusGeometry(0.064, 0.009, 8, 28), M.chrome, sx * 0.7, 0.618, -3.186);
        // Solidly mounted front amber turn signals on bumper stalks
        add(body, rbox(0.032, 0.018, 0.044, 0.006), M.black, sx * 0.88, 0.538, -3.10);
        tubeAB(body, V3(sx * 0.88, 0.505, -3.10), V3(sx * 0.88, 0.568, -3.10), 0.01, M.black, 8);
        add(body, cylZ(0.034, 0.028, 0.05, 16), M.black, sx * 0.88, 0.576, -3.1); add(body, cylZ(0.028, 0.03, 0.016, 16), M.amber, sx * 0.88, 0.576, -3.132);
        for (const [z, r] of [[zF, RF], [zR, RR]]) add(body, arcGeo(z, r, r + 0.05, r + 0.08, 0.35, Math.PI - 0.35, 0.3), M.black, sx * ((z < 0 ? trackF : trackR) / 2) - 0.15, 0, 0);
        // Solidly bracketed rear taillight housings on the rear bumper tube (never floating!)
        add(body, rbox(0.045, 0.065, 0.04, 0.008), M.black, sx * 0.38, 0.59, 2.725);
        add(body, rbox(0.145, 0.095, 0.045, 0.012), M.black, sx * 0.38, 0.635, 2.74);
        const tl = add(body, rbox(0.12, 0.072, 0.016, 0.006), M.tail, sx * 0.38, 0.635, 2.762); tl.castShadow = false;
      }
      // detail: the rest of the truck under it. Crossmembers between the rails; the rear bar on brackets off their ends with
      // the plate and a receiver hitch; leaf springs on the axles; stays from the peel to the fenders, mud flaps hung off
      // their back edges; a step along each side; the exhaust out of the belly through its muffler, over the axle and back;
      // a winch slung under the front bar
      gather(body, M.black, (g) => {
        for (const z of [-2.7, -0.6, 0.75, 2.34]) add(g, new THREE.BoxGeometry(0.8, 0.08, 0.06), M.black, 0, 0.46, z);
        tubeAB(g, V3(-0.45, 0.56, 2.72), V3(0.45, 0.56, 2.72), 0.03, M.black);
        for (const sx of [-1, 1]) {
          tubeAB(g, V3(sx * 0.42, 0.46, 2.36), V3(sx * 0.42, 0.56, 2.72), 0.026, M.black); add(g, rbox(0.02, 0.09, 0.008, 0.003), M.black, sx * 0.09, 0.62, 2.744);
          for (const [z, x0] of [[zF, 0.47], [zR, 0.31]]) for (const dz of [-0.14, 0.14]) tubeAB(g, V3(sx * x0, 0.782, z + dz), V3(sx * 0.7, 0.782, z + dz), 0.012, M.black, 8);
          add(g, rbox(0.17, 0.025, 1.84, 0.01), M.black, sx * 0.62, 0.4, 0.02); for (const z of [-0.8, 0.02, 0.84]) { tubeAB(g, V3(sx * 0.44, 0.44, z), V3(sx * 0.68, 0.385, z), 0.018, M.black, 8); }
        }
        add(g, rbox(0.46, 0.014, 0.2, 0.005), M.black, 0, 0.345, -3.02); for (const x of [-0.2, 0.2]) add(g, rbox(0.014, 0.17, 0.16, 0.005), M.black, x, 0.42, -3.04);
      });
      gather(body, M.steel, (g) => {
        for (const sx of [-1, 1]) for (const z of [zF, zR]) {
          for (let k = 0; k < 4; k++) { const L = 0.46 - k * 0.1, y = (u) => 0.424 - k * 0.011 + 0.075 * u * u, p = []; for (let i = -4; i <= 4; i++) p.push(V3(sx * 0.485, y(i / 4 * L / 0.46), z + i / 4 * L)); add(g, strapGeo(p, V3(1, 0, 0), 0.05, 0.009, 14)); }
          for (const dz of [-0.46, 0.46]) add(g, cylX(0.016, 0.016, 0.09, 10), M.steel, sx * 0.475, 0.5, z + dz);
          for (const dz of [-0.05, 0.05]) tubeAB(g, V3(sx * 0.485, 0.32, z + dz), V3(sx * 0.485, 0.45, z + dz), 0.03, M.steel, 6).scale.set(1, 1, 0.3);
          add(g, new THREE.BoxGeometry(0.07, 0.012, 0.14), M.steel, sx * 0.485, 0.322, z);
        }
        for (const sx of [-1, 1]) for (let k = 0; k < 9; k++) add(g, new THREE.BoxGeometry(0.13, 0.006, 0.014), M.steel, sx * 0.62, 0.415, -0.78 + k * 0.2);
        add(g, rbox(0.075, 0.075, 0.5, 0.008), M.steel, 0, 0.45, 2.58); add(g, rbox(0.055, 0.05, 0.2, 0.008), M.steel, 0, 0.45, 2.9);
        pipe(g, [V3(0.24, 0.62, -0.85), V3(0.25, 0.42, -0.68), V3(0.27, 0.36, -0.42), V3(0.27, 0.36, 0.05)], 0.028, M.steel, 10);
        pipe(g, [V3(0.27, 0.36, 0.5), V3(0.27, 0.37, 0.95), V3(0.275, 0.475, 1.32), V3(0.285, 0.475, 1.62), V3(0.32, 0.4, 1.95), V3(0.35, 0.4, 2.72)], 0.03, M.steel, 10);
        const mf = add(g, cylZ(0.08, 0.08, 0.5, 22), M.steel, 0.27, 0.36, 0.28); mf.scale.set(1.15, 0.85, 1); for (const z of [0.045, 0.515]) add(g, cylZ(0.084, 0.084, 0.012, 22), M.steel, 0.27, 0.36, z).scale.set(1.15, 0.85, 1);
        for (const z of [0.12, 0.44, 2.2]) tubeAB(g, V3(0.29, z > 1 ? 0.41 : 0.41, z), V3(0.41, 0.47, z), 0.008, M.steel, 6);
        for (const sx of [-1, 1]) add(g, rbox(0.27, 0.02, 0.022, 0.004), M.steel, sx * (trackR / 2), 0.5, zR + 0.405);
        for (const y of [0.385, 0.45]) add(g, cylX(0.012, 0.012, 0.26, 10), M.steel, 0, y, -3.115); for (const x of [-0.13, 0.13]) add(g, rbox(0.012, 0.11, 0.035, 0.004), M.steel, x, 0.42, -3.115);
      });
      plateAt(body, 0, 0.67, 2.757, 0, 0.8);
      gather(body, M.chrome, (g) => { add(g, new THREE.SphereGeometry(0.032, 14, 10), M.chrome, 0, 0.525, 2.95); add(g, new THREE.CylinderGeometry(0.016, 0.022, 0.03, 12), M.chrome, 0, 0.485, 2.95); add(g, cylZ(0.037, 0.037, 0.09, 16), M.chrome, 0.35, 0.4, 2.735); });
      add(body, new THREE.CircleGeometry(0.031, 16), M.black, 0.35, 0.4, 2.781, 0, 0, 0, false);
      for (const sx of [-1, 1]) add(body, rbox(0.29, 0.29, 0.01, 0.005), M.rubber, sx * (trackR / 2), 0.365, zR + 0.412);
      gather(body, M.alu, (g) => { for (let k = 0; k < 14; k++) add(g, new THREE.TorusGeometry(0.045, 0.006, 5, 18), M.alu, -0.085 + k * 0.0131, 0.42, -3.02, 0, Math.PI / 2, 0); add(g, cylX(0.04, 0.04, 0.2, 14), M.alu, 0, 0.42, -3.02); for (const [x, l] of [[-0.29, 0.17], [0.26, 0.11]]) add(g, cylX(0.055, 0.055, l, 18), M.alu, x, 0.42, -3.02); });
      add(body, new THREE.TorusGeometry(0.026, 0.008, 6, 16, 4.6), new THREE.MeshStandardMaterial({ color: 0xc01818, roughness: 0.5 }), 0, 0.405, -3.155, 0, Math.PI / 2, 0.9);
      // (the axles under the rails out into the hubs, the diff on the rear: each wheel floated 25 cm off the frame)
      for (const [z, tr, r] of [[zF, trackF, RF], [zR, trackR, RR]]) tubeAB(body, V3(-(tr / 2 - 0.06), r, z), V3(tr / 2 - 0.06, r, z), 0.04, M.black, 12);
      add(body, new THREE.SphereGeometry(0.12, 16, 12), M.black, 0, RR, zR);
      spots(0.7, 0.6, -3.2);
      // driver's dash and wheel
      add(body, rbox(0.56, 0.1, 0.18, 0.03), M.black, 0, yF - 0.02, -1.38, -0.4, 0, 0);
      SW = steering(V3(0, yF + 0.04, -1.24), 0.75, 0.17);
      cluster = { parent: body, pos: V3(0, yF + 0.02, -1.4), rot: -0.7, w: 0.14, h: 0.07 };
      for (const sx of [-1, 1]) dial(body, sx * 0.17, yF + 0.055, -1.345, -0.6, 0.035);
      P.tips.push(toRoot(V3(0.35, 0.4, 2.7)));
      const hy = topAt(-1.05) - 0.09;
      driver = person({ hip: V3(0, hy, -1.0), lean: 0.18, hands: [V3(-0.14, yF + 0.07, -1.22), V3(0.14, yF + 0.07, -1.22)],
        knee: { dx: 0.11, y: hy + 0.1, z: -1.32 }, foot: { dx: 0.14, y: hy - 0.3, z: -1.42 }, helmet: false });   // (his shins came up out of the peel ahead of the windscreen)
      lapBelt(driver, V3(0, hy, -1.0), topAt(-1.05) + 0.05);
      pack(M.black, M.steel, M.chrome, M.alu);
    };

    // ---------------------------------------------------------------- Blue Bird
    B.bluebird = () => {
      WF = 0.18; WR = 0.2;
      wheelStyle = { rim: 'disc', rimR: 0.3, tread: 'slick' };
      const S = [[-4.35, 0.2, 0.44, 0.84], [-4.22, 0.36, 0.33, 0.96], [-3.95, 0.47, 0.27, 1.05], [-3.4, 0.53, 0.25, 1.1], [-2.4, 0.56, 0.24, 1.13], [-1.2, 0.58, 0.25, 1.16],
        [0.0, 0.6, 0.26, 1.18], [0.8, 0.6, 0.27, 1.17], [1.6, 0.58, 0.28, 1.14], [2.5, 0.53, 0.3, 1.08], [3.3, 0.43, 0.34, 1.0], [3.95, 0.3, 0.4, 0.93], [4.38, 0.1, 0.5, 0.86]];
      // (the body's surface: its section at z, a point on it at ring position k, its half-width at height y)
      const bbAt = (z) => { let i = 1; while (i < S.length - 1 && S[i][0] < z) i++; const a = S[i - 1], b = S[i], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]; };
      const ringPt = (z, k) => {
        const [w, yb, yt] = bbAt(z), a = -Math.PI / 2 + k / 40 * 2 * Math.PI, c = Math.cos(a), sn = Math.sin(a), e = 2 / 2.6;
        const sx = Math.sign(c) * Math.pow(Math.abs(c), e), sy = Math.sign(sn) * Math.pow(Math.abs(sn), e);
        return V3(w * (sy > 0 ? 1 - 0.18 * sy : 1) * sx, (yb + yt) / 2 + (yt - yb) / 2 * sy, z);
      };
      const bbX = (z, y) => { const [w, yb, yt] = bbAt(z), yc = (yb + yt) / 2, hh = (yt - yb) / 2, sy = clamp((y - yc) / hh, -0.999, 0.999), sn = Math.pow(Math.abs(sy), 1.3);
        return w * (sy > 0 ? 1 - 0.18 * sy : 1) * Math.pow(Math.sqrt(1 - sn * sn), 2 / 2.6); };
      // (on the body at (z, y), a small part facing out along the surface: its position and outward normal)
      const onSkin = (sx, z, y) => { const x = bbX(z, y), dxdy = (bbX(z, y + 0.01) - bbX(z, y - 0.01)) / 0.02, nn = V3(sx, -dxdy, 0).normalize(); return { p: V3(sx * x, y, z), n: nn }; };
      // the cockpit is a real opening in the skin (ring bands 17-22 between the stations at 0.8 and 1.6 m)
      const CK0 = 0.8, CK1 = 1.6;
      add(body, loft(S.map(([z, w, yb, yt]) => ({ z, w, yb, yt, n: 2.6, tw: 0.82 })), { seg: 40, mat: (x, y, z, k) => ((k >= 17 && k <= 22 && z > CK0 && z < CK1) || (k < 0 && z < 0) ? -1 : 0) }), M.paint, 0, 0, 0);   // (open at the nose: the intake)
      const pods = [], stubs = [];
      // wheel fairings flowing into the flanks: behind the front wheels, ahead of the rears
      for (const sx of [-1, 1]) {
        const xw = sx * trackF / 2, xb = sx * 0.5;
        // (a spat over the back of each front wheel that tapers into the side; ahead of each rear wheel a pod swelling out
        // of the side to meet it)
        const spat = (zw, xw0, hw, R) => {
          const S = [];
          for (let i = 0; i <= 16; i++) {
            const u = i / 16, z = zw - R - 0.08 + u * (2 * R + 1.25), a = clamp((z - (zw - R - 0.08)) / (R + 0.1), 0, 1), tail = clamp((z - zw) / (R + 1.2), 0, 1);
            const nose = Math.sqrt(Math.max(0.02, 1 - (1 - a) * (1 - a)));
            S.push({ z, xc: xw0 + (sx * 0.5 - xw0) * tail * tail, w: (hw * (1 - 0.55 * tail)) * nose + 0.02, yb: R - 0.02 + 0.06 * tail, yt: R + (R + 0.1) * nose * (1 - 0.45 * tail * tail), n: 2.3, bw: 1 });
          }
          add(body, loft(S, { seg: 28 }), M.paint, 0, 0, 0); pods.push(S[8], S[12]);
        };
        spat(zF, xw, 0.16, RF);
        spat(zR, sx * (trackR / 2 - 0.1), 0.22, RR);
        // the four small ports high on each flank, flush with the skin, and the chrome strip lower down
        for (let k = 0; k < 4; k++) {
          const q = onSkin(sx, 0.05 + k * 0.12, 0.98), d = add(body, new THREE.CircleGeometry(0.026, 16), M.black, q.p.x + q.n.x * 0.002, q.p.y + q.n.y * 0.002, q.p.z, 0, 0, 0, false);
          d.quaternion.setFromUnitVectors(V3(0, 0, 1), q.n);
        }
        add(body, new THREE.BoxGeometry(0.012, 0.02, 1.6), M.chrome, sx * (bbX(0.2, 0.72) + 0.004), 0.72, 0.2);
        // the V12's exhaust stubs: a row of short pipes out of each side of the bonnet, raked back
        for (let k = 0; k < 6; k++) {
          const z = -3.0 + k * 0.24, q = onSkin(sx, z, 0.9), dir = q.n.clone().add(V3(0, 0.15, 0.55)).normalize();
          const a = q.p.clone().addScaledVector(q.n, -0.02), b = q.p.clone().addScaledVector(dir, 0.07);
          stubs.push([a, b, q]); P.tips.push(Object.assign(toRoot(b), { dir }));
        }
      }
      gather(body, M.steel, (g) => stubs.forEach(([a, b, q]) => { tubeAB(g, a, b, 0.022, M.steel, 12); onSurf(g, mergeGeos([rbox(0.08, 0.06, 0.006, 0.002), cylZ(0.006, 0.006, 0.014, 6).translate(-0.031, 0, 0), cylZ(0.006, 0.006, 0.014, 6).translate(0.031, 0, 0)]), M.steel, q, 0.002); }));
      gather(body, M.black, (g) => stubs.forEach(([a, b]) => { const d = b.clone().sub(a).normalize(); add(g, new THREE.CircleGeometry(0.0175, 14), M.black, b.x + d.x * 0.0008, b.y + d.y * 0.0008, b.z + d.z * 0.0008).quaternion.setFromUnitVectors(V3(0, 0, 1), d); }), false);
      // detail: the panel seams - round the body at the bonnet's back edge, amidships, ahead of the cockpit and at the tail
      // cone, down the bonnet's middle, round each wheel fairing - with their rows of rivets (only those the fairings leave
      // in sight); louvres down the bonnet's flanks, two leather straps over it, the filler cap, the name
      M.leather = new THREE.MeshStandardMaterial({ color: 0x5a3219, roughness: 0.65 });
      {
        const seam = new THREE.MeshStandardMaterial({ color: 0x0e1a30, roughness: 0.6 }), riv = [];
        const out = (q, z, d) => q.clone().add(q.clone().sub(V3(0, 0.7, z)).setLength(d));
        const row = (q, n) => { const h = Math.abs(n.y) > 0.72 ? hb(V3(0, -Math.sign(n.y), 0), q.x, q.z) : hb(V3(-Math.sign(n.x), 0, 0), q.y, q.z); if (h && h.p.distanceTo(q) < 0.02) riv.push(h); };
        const line = (g, pts, n) => add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, 0.004, 4, false), seam, 0, 0, 0);
        gather(body, seam, (g) => {
          for (const z of [-2.16, -0.6, 0.6, 2.3]) {
            const pts = []; for (let k = 3; k <= 37; k++) pts.push(out(ringPt(z, k), z, 0.001)); line(g, pts, 68);
            for (let k = 5; k <= 35; k += 1) for (const dz of [-0.03, 0.03]) { const a = ringPt(z + dz, k), b = ringPt(z + dz, k + 0.5); for (const q of [a, b]) row(q, q.clone().sub(V3(0, 0.7, q.z)).normalize()); }
          }
          line(g, [-4.33, -4.28, -4.22, -4.13, -4.04, -3.95, -3.8, -3.6, -3.4, -3.0, -2.6, -2.4, -2.16].map((z) => ringPt(z, 20).add(V3(0, 0.002, 0))), 60);
          for (const s of pods) { const pts = []; for (let k = 0; k <= 24; k++) { const a = -0.35 + k / 24 * (Math.PI + 0.7), c = Math.cos(a), sn = Math.sin(a), e = 2 / 2.3; pts.push(V3(s.xc + (s.w + 0.001) * Math.sign(c) * Math.pow(Math.abs(c), e), (s.yb + s.yt) / 2 + ((s.yt - s.yb) / 2 + 0.001) * Math.sign(sn) * Math.pow(Math.abs(sn), e), s.z)); }
            line(g, pts, 40); }
        }, false);
        for (const sx of [-1, 1]) for (let k = 0; k < 24; k++) { const z = -4.12 + k * 0.082, h = hb(V3(0, -1, 0), sx * 0.035, z); if (h) riv.push(h); }
        gather(body, M.paint, (g) => riv.forEach((h) => onSurf(g, new THREE.SphereGeometry(0.0065, 5, 3), M.paint, h, 0)), false);
        // (the louvres: pressed hoods in the skin, each with its dark mouth facing back)
        const lv = []; for (const sx of [-1, 1]) for (let k = 0; k < 10; k++) lv.push([sx, onSkin(sx, -3.86 + k * 0.085, 0.975)]);
        gather(body, M.paint, (g) => lv.forEach(([, q]) => onSurf(g, new THREE.CylinderGeometry(0.011, 0.011, 0.12, 8), M.paint, q, -0.001)), false);
        gather(body, M.black, (g) => lv.forEach(([sx, q]) => onSurf(g, rbox(0.014, 0.106, 0.014, 0.004), M.black, q, 0, null).translateX(sx > 0 ? -0.01 : 0.01)), false);
        gather(body, M.leather, (g) => { for (const z of [-3.99, -2.64]) { const pts = []; for (let k = 9; k <= 31; k += 1) pts.push(out(ringPt(z, k), z, 0.004)); add(g, strapGeo(pts, V3(0, 0, 1), 0.042, 0.007, 44)); } });
        gather(body, M.alu, (g) => { for (const z of [-3.99, -2.64]) for (const sx of [-1, 1]) { const q = onSkin(sx, z, 0.79), f = [V3(-0.028, -0.02, 0), V3(0.028, -0.02, 0), V3(0.028, 0.02, 0), V3(-0.028, 0.02, 0)], c = new THREE.Group(); f.forEach((a, k) => tubeAB(c, a, f[(k + 1) % 4], 0.004, M.alu, 6)); tubeAB(c, V3(0, -0.02, 0.002), V3(0, 0.024, 0.004), 0.003, M.alu, 6); onSurf(g, c, null, q, 0.01); } });
        const fq = ringPt(-1.5, 20); gather(body, M.chrome, (g) => { add(g, new THREE.CylinderGeometry(0.062, 0.066, 0.012, 28), M.chrome, fq.x, fq.y + 0.002, fq.z); add(g, new THREE.CylinderGeometry(0.042, 0.046, 0.026, 24), M.chrome, fq.x, fq.y + 0.018, fq.z); add(g, rbox(0.1, 0.012, 0.016, 0.004), M.chrome, fq.x, fq.y + 0.034, fq.z); });
        const nm = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.4, map: canvasTex(512, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f4f2ea'; g.font = 'italic bold 70px serif'; g.textAlign = 'center'; g.fillText('BLUE-BIRD', w / 2, 74); }) });
        for (const sx of [-1, 1]) { const q = onSkin(sx, -3.25, 0.78); onSurf(body, new THREE.PlaneGeometry(0.56, 0.105), nm, q, 0.006); }
        // (the Union flag either side of the tail fin, as the record car wore it)
        const fl = new THREE.MeshStandardMaterial({ roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#1a2a6a'; g.fillRect(0, 0, w, h);
          const x = (c, l, o) => { g.strokeStyle = c; g.lineWidth = l; for (const [a, b, d, e] of [[0, 0, w, h], [w, 0, 0, h]]) { const L = Math.hypot(d - a, e - b), nx = -(e - b) / L * o, ny = (d - a) / L * o; g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); if (o) { g.beginPath(); g.moveTo(a + nx, b + ny); g.lineTo(w / 2 + nx, h / 2 + ny); g.moveTo(w / 2 - nx, h / 2 - ny); g.lineTo(d - nx, e - ny); } g.stroke(); } };
          x('#f2f0ea', 26, 0); x('#b8142a', 9, 5); g.fillStyle = '#f2f0ea'; g.fillRect(0, h / 2 - 21, w, 42); g.fillRect(w / 2 - 21, 0, 42, h); g.fillStyle = '#b8142a'; g.fillRect(0, h / 2 - 12, w, 24); g.fillRect(w / 2 - 12, 0, 24, h); }) });
        for (const sx of [-1, 1]) add(body, new THREE.PlaneGeometry(0.46, 0.23), fl, sx * 0.0315, 1.43, 4.1, 0, sx * Math.PI / 2, 0, false);
      }
      // (the front axle out of the body into the hubs: under the spats the front wheels stood 18 cm off it on nothing)
      tubeAB(body, V3(-(trackF / 2 - 0.06), RF, zF), V3(trackF / 2 - 0.06, RF, zF), 0.04, M.black, 12);
      // the nose intake: a duct running back into the bonnet from the open nose, the radiator's core across it, a polished
      // lip round its mouth and three bars across (the black disc and bars that stood for it were buried inside the nose)
      M.tub = new THREE.MeshStandardMaterial({ color: 0x24201c, roughness: 0.9, side: THREE.DoubleSide });
      add(body, loft([[-4.349, 1], [-4.2, 0.96], [-4.02, 0.94]].map(([z, f]) => ({ z, w: 0.2 * f, yb: 0.64 - 0.2 * f, yt: 0.64 + 0.2 * f, n: 2.6, tw: 0.82 })), { seg: 40, mat: (x, y, z, k) => (k < 0 && z < -4.3 ? -1 : 0) }), M.tub, 0, 0, 0, 0, 0, 0, false);
      add(body, new THREE.PlaneGeometry(0.33, 0.34), M.mesh, 0, 0.64, -4.07, 0, Math.PI, 0, false);
      gather(body, M.alu, (g) => {
        const e = []; for (let k = 0; k < 40; k++) e.push(ringPt(-4.35, k)); add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(e, true), 80, 0.011, 8, true), M.alu, 0, 0, 0);
        for (const y of [0.54, 0.64, 0.74]) { const x = bbX(-4.35, y) + 0.002; tubeAB(g, V3(-x, y, -4.345), V3(x, y, -4.345), 0.007, M.alu, 8); }
      });
      // tail fin (bottom edge sunk cleanly into the tapering tail cone so zero gap shows at the rear)
      const fin = profile([[3.0, 1.05], [3.4, 1.35], [4.15, 1.85], [4.38, 1.85], [4.37, 0.78], [3.0, 0.92]], 0.06, 0.02);
      add(body, fin, M.paint, 0, 0, 0);
      // the cockpit: a padded leather roll round the opening, a tub inside it (walls, floor, a leather seat), the dash with
      // its dials, a wood-rimmed wheel and a little aero screen in front
      {
        const edge = [];
        for (let k = 17; k <= 23; k++) edge.push(ringPt(CK0, k));
        for (const u of [0.25, 0.5, 0.75]) edge.push(ringPt(CK0, 23).lerp(ringPt(CK1, 23), u));                      // (straight down the sides, on the tub's walls)
        for (let k = 23; k >= 17; k--) edge.push(ringPt(CK1, k));
        for (const u of [0.25, 0.5, 0.75]) edge.push(ringPt(CK1, 17).lerp(ringPt(CK0, 17), u));
        const roll = new THREE.CatmullRomCurve3(edge.map((v) => v.clone().add(V3(0, 0.012, 0))), true, 'centripetal');
        add(body, new THREE.TubeGeometry(roll, 90, 0.024, 10, true), M.leather, 0, 0, 0);
        const floorY = 0.4, xR = ringPt(CK0, 17).x, xR1 = ringPt(CK1, 17).x;
        // side walls (their tops on the opening's edges), the front and back walls following the body's crown, the floor
        for (const sx of [-1, 1]) {
          const a = ringPt(CK0, sx > 0 ? 17 : 23), b = ringPt(CK1, sx > 0 ? 17 : 23);
          add(body, facesGeo([[a.x, floorY, CK0], [b.x, floorY, CK1], [b.x, b.y, CK1], [a.x, a.y, CK0]], [[0, 1, 2, 3]]), M.tub, 0, 0, 0, 0, 0, 0, false);
        }
        for (const z of [CK0, CK1]) {
          const top = []; for (let k = 17; k <= 23; k++) { const q = ringPt(z, k); top.push([q.x, q.y, z]); }
          const v = [[top[0][0], floorY, z]].concat(top).concat([[top[top.length - 1][0], floorY, z]]);
          add(body, facesGeo(v, [v.map((_, i) => i)]), M.tub, 0, 0, 0, 0, 0, 0, false);
        }
        add(body, facesGeo([[-xR, floorY, CK0], [xR, floorY, CK0], [xR1, floorY, CK1], [-xR1, floorY, CK1]], [[0, 1, 2, 3]]), M.tub, 0, 0, 0, 0, 0, 0, false);
        add(body, rbox(0.44, 0.1, 0.4, 0.04), M.leather, 0, 0.5, 1.36);
        add(body, rbox(0.44, 0.5, 0.08, 0.04), M.leather, 0, 0.78, 1.55, 0.2, 0, 0);
        // the dash: a black panel across the front wall with two round dials either side of the display
        add(body, rbox(0.5, 0.16, 0.03, 0.02), M.black, 0, 1.02, CK0 + 0.03, -0.2, 0, 0);
        for (const sx of [-1, 1]) dial(body, sx * 0.17, 1.03, CK0 + 0.055, -0.2, 0.036);
        // (the seat's pleats, the leather pad on the headrest fairing, a row of toggles under the dash's display)
        gather(body, M.leather, (g) => { for (let k = -3; k <= 3; k++) { tubeAB(g, V3(k * 0.056, 0.57, 1.465), V3(k * 0.056, 0.98, 1.548), 0.022, M.leather, 10); } });
        gather(body, M.chrome, (g) => { for (let k = -2; k <= 2; k++) { add(g, cylZ(0.008, 0.008, 0.012, 8), M.chrome, k * 0.04, 0.965, CK0 + 0.06); tubeAB(g, V3(k * 0.04, 0.965, CK0 + 0.06), V3(k * 0.04, 0.972, CK0 + 0.085), 0.0025, M.chrome, 6); } });
      }
      // (an aero screen: low, so the driver looks over it, not through a frame at eye level)
      const ws = add(body, new THREE.PlaneGeometry(0.46, 0.13), M.glass, 0, 1.235, CK0 - 0.02, -0.4, 0, 0, false); ws.castShadow = false;
      for (const sx of [-1, 1]) tubeAB(body, V3(sx * 0.23, 1.16, CK0 - 0.045), V3(sx * 0.23, 1.29, CK0 + 0.005), 0.007, M.chrome);
      add(body, loft([{ z: 1.62, w: 0.05, yb: 1.12, yt: 1.2 }, { z: 1.7, w: 0.15, yb: 1.1, yt: 1.36 }, { z: 1.95, w: 0.15, yb: 1.08, yt: 1.34 }, { z: 2.6, w: 0.08, yb: 1.04, yt: 1.12 }, { z: 3.0, w: 0.02, yb: 1.0, yt: 1.02 }].map((q) => Object.assign(q, { n: 2.2 })), { seg: 24 }), M.paint, 0, 0, 0);   // headrest fairing
      { const h = hb(V3(0, 0, 1), 0, 1.262); if (h) onSurf(body, new THREE.SphereGeometry(1, 18, 10).scale(0.078, 0.06, 0.022), M.leather, h, 0.008); }   // (its leather pad)
      SW = steering(V3(0, 1.02, 0.98), 0.45, 0.17, 'wood');
      tubeAB(body, V3(0, 0.96, CK0 + 0.03), V3(0, 1.0, 0.95), 0.016, M.black);
      cluster = { parent: body, pos: V3(0, 1.03, CK0 + 0.05), rot: -0.2, w: 0.14, h: 0.07 };
      driver = person({ hip: V3(0, 0.6, 1.3), lean: 0.22, hands: [V3(-0.14, 1.06, 1.0), V3(0.14, 1.06, 1.0)],
        knee: { dx: 0.11, y: 0.72, z: 0.85 }, foot: { dx: 0.14, y: 0.42, z: 0.35 }, goggles: true });
    };

    // ---------------------------------------------------------------- Nissan GT-R (R35)
    // The 2024 car, as it leaves the factory: a real cross-section (the black sills, the door crease, the fenders peaking either
    // side of the hood, the glasshouse with the kink in its C-pillar), the tall headlamps drawn back up the fenders, a slim
    // grille over a wide lower intake, the two ducts in the hood, the slot behind each front wheel, the low wing in the car's
    // color, the four round tail lamps over a black valance and quad tips; bronze ten-spoke wheels round big brakes; red buckets inside
    B.gtr = () => {
      WF = 0.255; WR = 0.285;
      wheelStyle = { rim: 'gtr', rimR: 0.254, tread: 'road' };
      // carbon twill (the weave shows up close, a deep glossy grey further off)
      const weave = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#08090a'; g.fillRect(0, 0, w, h);
        const n = 16, c = w / n;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const d = ((i + j) >> 1) & 1, gr = d ? g.createLinearGradient(i * c, 0, (i + 1) * c, 0) : g.createLinearGradient(0, j * c, 0, (j + 1) * c);
          gr.addColorStop(0, '#08090a'); gr.addColorStop(0.5, '#1d1f23'); gr.addColorStop(1, '#070809');
          g.fillStyle = gr; g.fillRect(i * c + 0.6, j * c + 0.6, c - 1.2, c - 1.2);
        }
      });
      weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
      const weaveP = weave.clone(); weaveP.repeat.set(6, 6); weaveP.needsUpdate = true;
      const cMat = (map) => new THREE.MeshPhysicalMaterial({ map, color: 0xffffff, roughness: 0.4, metalness: 0.25, clearcoat: 0.75, clearcoatRoughness: 0.06, envMapIntensity: 0.5, side: THREE.DoubleSide });
      M.carbon = cMat(weave); M.carbonP = cMat(weaveP);
      M.ti = new THREE.MeshStandardMaterial({ color: 0x8b7b9a, roughness: 0.25, metalness: 1, side: THREE.DoubleSide });
      M.redSeat = new THREE.MeshStandardMaterial({ color: 0xb0141c, roughness: 0.7 });
      // (panels laid on the skin draw in front of it: a depth bias, so the body's facets can't poke through them)
      const onTop = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
      M.lampIn = new THREE.MeshPhysicalMaterial(Object.assign({ color: 0x2a2d33, roughness: 0.12, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide }, onTop));
      M.vent = Object.assign(M.gloss.clone(), onTop);
      M.dchrome = new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.18, metalness: 1 });
      M.drl = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef4ff, emissiveIntensity: 2, toneMapped: false });
      M.lensR = new THREE.MeshPhysicalMaterial({ color: 0x3a0306, roughness: 0.1, metalness: 0.2, clearcoat: 1 });
      M.paint.side = THREE.DoubleSide;

      const ZN = -2.25, ZT = 2.44, ZW = -0.64, ZRF = -0.02, ZRR = 0.98, ZR = 1.62;   // nose, tail, windscreen base, roof front / rear, rear-window base
      const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
      // C1-smooth monotone cubic Hermite lookup (eliminates polygonal kinks & corrugated vertical bands along fenders/hood)
      const stbl = (T) => {
        const n = T.length, m = new Array(n).fill(0), d = [];
        for (let i = 0; i < n - 1; i++) d[i] = (T[i + 1][1] - T[i][1]) / (T[i + 1][0] - T[i][0]);
        m[0] = d[0]; m[n - 1] = d[n - 2];
        for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 0.5 * (d[i - 1] + d[i]);
        for (let i = 0; i < n - 1; i++) {
          if (Math.abs(d[i]) < 1e-8) { m[i] = 0; m[i + 1] = 0; continue; }
          const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
          if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
        }
        return (x) => {
          if (x <= T[0][0]) return T[0][1];
          if (x >= T[n - 1][0]) return T[n - 1][1];
          let i = 0; while (i < n - 2 && x > T[i + 1][0]) i++;
          const h = T[i + 1][0] - T[i][0], t = (x - T[i][0]) / h, t2 = t * t, t3 = t2 * t;
          return (2 * t3 - 3 * t2 + 1) * T[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * T[i + 1][1] + (t3 - t2) * h * m[i + 1];
        };
      };
      const flare = (z) => { let f = 0; for (const [zc, k] of [[zF, 0.052], [zR, 0.068]]) { const d = Math.abs(z - zc); if (d < 0.72) f = Math.max(f, k * Math.pow(1 - (d / 0.72) ** 2, 1.35)); } return f; };
      const Wb0 = stbl([[ZN, 0.795], [-2.18, 0.855], [-2.02, 0.895], [-1.75, 0.918], [-1.2, 0.925], [0, 0.925], [1.4, 0.935], [2.05, 0.928], [2.3, 0.905], [ZT, 0.85]]);
      const Wz = (z) => Wb0(z) + flare(z);
      const yB0 = stbl([[ZN, 0.145], [-2.14, 0.132], [2.15, 0.132], [2.3, 0.195], [ZT, 0.24]]);
      const yBz = archY(yB0, [zF, zR], RF, 0.385);
      const yCr = stbl([[ZN, 0.48], [-2.0, 0.58], [-1.0, 0.64], [0.5, 0.67], [1.4, 0.72], [ZT, 0.68]]);
      const ySh = stbl([[ZN, 0.59], [-2.16, 0.675], [-1.96, 0.755], [-1.58, 0.832], [-1.18, 0.868], [-0.78, 0.882], [0.3, 0.895], [1.2, 0.94], [1.7, 0.975], [2.25, 0.97], [ZT, 0.92]]);
      const yBe = stbl([[ZN, 0.63], [-2.16, 0.715], [-1.96, 0.795], [-1.58, 0.876], [-1.18, 0.912], [ZW, 0.94], [0.3, 0.95], [1.2, 0.975], [ZR, 1.01], [2.25, 1.01], [ZT, 0.96]]);
      const yTz = stbl([[ZN, 0.68], [-2.15, 0.735], [-1.95, 0.792], [-1.55, 0.862], [-1.15, 0.915], [ZW, 0.965], [-0.35, 1.135], [ZRF, 1.28], [0.3, 1.336], [0.65, 1.332], [ZRR, 1.282], [1.3, 1.186], [ZR, 1.075], [1.8, 1.05], [2.36, 1.045], [ZT, 0.985]]);
      const Wtz = stbl([[ZN, 0.36], [-1.5, 0.4], [ZW, 0.47], [ZRF, 0.585], [0.5, 0.625], [ZRR, 0.61], [ZR, 0.575], [ZT, 0.5]]);
      const Wbz = (z) => Wz(z) - flare(z) * 0.78 - (z < ZW ? 0.1 : 0.088);
      // Smooth sculpted 2024 R35 nose bow + sculpted horizontal bumper beam contour
      const warp = (p) => {
        const ax = Math.abs(p.x);
        if (p.z < -1.45) {
          const nw = sm(-1.45, ZN, p.z);
          const beam = 0.032 * Math.exp(-(((p.y - 0.505) / 0.12) ** 2)) * (1 - 0.55 * sm(0.45, 0.82, ax));
          p.z += nw * (0.19 * Math.pow(ax / 0.82, 2.35) + 0.095 * sm(0.46, 0.76, p.y) + 0.018 * sm(0.26, 0.14, p.y) - beam);
        } else if (p.z > 1.9) {
          p.z -= sm(1.9, ZT, p.z) * (0.1 * Math.pow(ax / 0.85, 2.2) + 0.045 * sm(0.62, 0.67, p.y) * (1 - 0.8 * sm(0.93, 1.0, p.y)));
        }
        return p;
      };
      // Smooth section decoupled from wheel-arch jumps on the upper fender/hood so fenders shade cleanly without vertical ribbing
      const section = (z) => {
        const W = Wz(z), yb = yBz(z), ybRef = yB0(z), ysh = ySh(z), ybe = Math.max(yBe(z), ysh + 0.01), yt = yTz(z), wt = Wtz(z), wb = Wbz(z);
        const ycr = Math.max(yCr(z), ybRef + 0.08), yskRef = ybRef + 0.09, ysk = Math.max(yb + 0.02, Math.min(yb + 0.09, ycr - 0.025));
        const hood = sm(-2.22, -1.85, z) * sm(ZW, ZW - 0.22, z), dip = z < ZW ? 0.016 * hood : 0, tuck = 0.028 + 0.02 * sm(-0.95, -0.6, z) * sm(1.15, 0.8, z);
        const P = [[0, yb], [W * 0.55, yb], [W - 0.07, yb], [W - 0.035, yb + 0.012], [W - 0.014, yb + Math.min(0.036, (ysk - yb) * 0.4)], [W - 0.01, ysk], [W - tuck, ysk + 0.008]];
        for (let k = 1; k <= 4; k++) {
          const t = k / 5, yIdeal = yskRef + 0.008 + (ycr - yskRef - 0.008) * t;
          const yk = Math.max(ysk + 0.008 + (ycr - ysk - 0.008) * t * 0.35, yIdeal);
          const tk = clamp((yk - yskRef) / Math.max(0.05, ycr - yskRef), 0, 1);
          P.push([W - tuck * (1 - tk) ** 1.45 + 0.012 * Math.sin(Math.PI * tk), Math.min(ycr - 0.004, yk)]);
        }
        P.push([W, ycr], [W + 0.003, ycr + 0.008], [W - 0.006, ycr + (ysh - ycr) * 0.55], [W - 0.022, ysh], [W - 0.05, ysh + 0.014]);
        P.push([wb, ybe]);
        for (let k = 1; k <= 4; k++) { const t = k / 4; P.push([wb + (wt - wb) * Math.pow(t, 0.9), ybe + (yt - 0.02 - ybe) * (1 - Math.pow(1 - t, 1.6)) - dip * Math.sin(Math.PI * Math.min(1, t * 1.4))]); }
        P.push([wt * 0.55, yt - 0.004 + 0.01 * hood], [0, yt + 0.01 * hood]);
        return P;
      };
      const arch = (z) => Math.abs(z - zF) < 0.4 || Math.abs(z - zR) < 0.4;
      const keepBrk = new Set([ZN, ZW, ZRF, ZRR, ZR, 1.08, 1.22, 1.32, ZT]);
      const rawST = stationsOf(ZN, ZT, 0.036, [-2.22, -2.19, -2.15, -2.1, ZW, ZRF, ZRR, ZR, 1.08, 1.22, 1.32, 2.36, 2.41, ...[zF, zR].flatMap((z) => Array.from({ length: 17 }, (_, k) => +(z + 0.385 * Math.cos(k * Math.PI / 16)).toFixed(4)))]);
      const ST = [];
      for (const z of rawST) {
        if (!ST.length || keepBrk.has(z) || z - ST[ST.length - 1] >= 0.014) ST.push(z);
      }
      const g = carBody({
        stations: ST,
        section,
        noFrontCap: true,
        noBackCap: true,
        mat: (b, z) => {
          if (b <= 3) return 2;                                                           // underbody
          if (b <= 5) return !arch(z) ? 3 : 0;                                            // the black sills and the lip's edge
          if (b <= 15) return 0;                                                          // the painted sides
          if (z < ZW || z > ZR) return 0;                                                 // the hood, the deck
          if (b === 19) return 0;                                                         // A-pillar / roof rail / C-pillar, body color
          if (b >= 20) return z < ZRF || z > ZRR ? 1 : 0;                                 // windscreen, roof, rear window
          if (z > ZRR && z > (b === 16 ? 1.32 : b === 17 ? 1.22 : 1.08)) return 0;        // the C-pillar with its kink
          return 1;                                                                       // the side glass (B-pillar blacked out behind it)
        },
      });
      { const p = g.attributes.position, uv = new Float32Array(p.count * 2), q = V3(0, 0, 0);
        for (let i = 0; i < p.count; i++) { warp(q.fromBufferAttribute(p, i)); p.setZ(i, q.z); uv[i * 2] = q.z * 6.25; uv[i * 2 + 1] = (Math.abs(q.x) + q.y) * 6.25; }
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); }
      add(body, g, [M.paint, M.tint, M.black, M.gloss], 0, 0, 0);
      // Smooth subdivided 3D front nose fascia (replaces the flat 1-vertex triangle fan so zero dark polygonal creases ever appear!)
      {
        const s0 = section(ZN), nP = s0.length;
        const perimX = (y) => {
          let xMax = 0;
          for (let i = 0; i < nP - 1; i++) {
            const [x0, y0] = s0[i], [x1, y1] = s0[i + 1];
            if ((y >= y0 - 1e-6 && y <= y1 + 1e-6) || (y >= y1 - 1e-6 && y <= y0 + 1e-6)) {
              const t = Math.abs(y1 - y0) < 1e-6 ? 1 : clamp((y - y0) / (y1 - y0), 0, 1);
              const x = Math.abs(y1 - y0) < 1e-6 ? Math.max(x0, x1) : x0 + (x1 - x0) * t;
              if (x > xMax) xMax = x;
            }
          }
          return xMax;
        };
        const yMin = s0[0][1], yMax = s0[nP - 1][1];
        const NA = 36, NB = 20, pos = [], idx = [];
        for (let j = 0; j <= NB; j++) {
          const v = j / NB, y = yMin + (yMax - yMin) * v;
          const xW = v > 0.995 ? 0 : perimX(y);
          for (let i = 0; i <= NA; i++) {
            const u = (i / NA) * 2 - 1, x = u * xW;
            const p = warp(V3(x, y, ZN));
            // Subtle smooth convex nose crown across the center (zero sharp creases!)
            const edge = Math.min(1, Math.min(1 - Math.abs(u), Math.min(v, 1 - v) * 3.5));
            p.z -= 0.012 * Math.sin(Math.PI * 0.5 * edge);
            pos.push(p.x, p.y, p.z);
          }
        }
        for (let j = 0; j < NB; j++) for (let i = 0; i < NA; i++) {
          const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
        const nf = new THREE.BufferGeometry();
        nf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        nf.setIndex(idx); nf.computeVertexNormals();
        add(body, nf, M.paint, 0, 0, 0);
      }
      // Smooth subdivided 3D rear fascia (replaces the flat 1-vertex triangle fan so zero diagonal V-crease shows across the trunk!)
      {
        const s1 = section(ZT), nP = s1.length;
        const perimX = (y) => {
          let xMax = 0;
          for (let i = 0; i < nP - 1; i++) {
            const [x0, y0] = s1[i], [x1, y1] = s1[i + 1];
            if ((y >= y0 - 1e-6 && y <= y1 + 1e-6) || (y >= y1 - 1e-6 && y <= y0 + 1e-6)) {
              const t = Math.abs(y1 - y0) < 1e-6 ? 1 : clamp((y - y0) / (y1 - y0), 0, 1);
              const x = Math.abs(y1 - y0) < 1e-6 ? Math.max(x0, x1) : x0 + (x1 - x0) * t;
              if (x > xMax) xMax = x;
            }
          }
          return xMax;
        };
        const yMin = s1[0][1], yMax = s1[nP - 1][1];
        const NA = 36, NB = 20, pos = [], idx = [];
        for (let j = 0; j <= NB; j++) {
          const v = j / NB, y = yMin + (yMax - yMin) * v;
          const xW = v > 0.995 ? 0 : perimX(y);
          for (let i = 0; i <= NA; i++) {
            const u = (i / NA) * 2 - 1, x = u * xW;
            const p = warp(V3(x, y, ZT));
            const edge = Math.min(1, Math.min(1 - Math.abs(u), Math.min(v, 1 - v) * 3.5));
            p.z += 0.008 * Math.sin(Math.PI * 0.5 * edge);
            pos.push(p.x, p.y, p.z);
          }
        }
        for (let j = 0; j < NB; j++) for (let i = 0; i < NA; i++) {
          const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
        const bf = new THREE.BufferGeometry();
        bf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        bf.setIndex(idx); bf.computeVertexNormals();
        add(body, bf, M.paint, 0, 0, 0);
      }
      // a point on the skin at (z, t: position round the section) on side sx, and the outward normal there. On the mesh,
      // not the ideal surface: straight between the stations, as the body's panels are (laid on the ideal curve, the
      // headlamps sank under the facets between stations and the paint and carbon showed through them in patches)
      const surf0 = (z, t, sx) => { const P = section(z), i = Math.max(0, Math.min(P.length - 2, Math.floor(t))), f = t - i; return warp(V3(P[i][0], P[i][1], z)).lerp(warp(V3(P[i + 1][0], P[i + 1][1], z)), f).multiply(V3(sx, 1, 1)); };
      const surf = (z, t, sx) => {
        let k = 1; while (k < ST.length - 1 && ST[k] < z) k++;
        const za = ST[k - 1], zb = ST[k];
        return surf0(za, t, sx).lerp(surf0(zb, t, sx), clamp((z - za) / (zb - za), 0, 1));
      };
      // (outward from the way the points run round the section - right side: up the flank and in over the top; a guess
      // from the centre got the inner face of the fender peak backwards and sank the lamps' upper edge into the body)
      const surfN = (z, t, sx) => {
        const p = surf0(z, t, sx), dz = surf0(z + 0.01, t, sx).sub(p), dt = surf0(z, t + 0.05, sx).sub(p);
        return (sx > 0 ? new THREE.Vector3().crossVectors(dt, dz) : new THREE.Vector3().crossVectors(dz, dt)).normalize();
      };
      // a panel laid on the skin (a lamp, a vent): z0..z1, and between tA(z) and tB(z) round the section
      const patch = (sx, z0, z1, tA, tB, off, mat, nz, nt) => {
        nz = nz || 18; nt = nt || 6;
        const pos = [], idx = [];
        // (rows on every station inside it too, so it follows the panels' kinks)
        const zs = [...new Set([...Array.from({ length: nz + 1 }, (_, i) => z0 + (z1 - z0) * i / nz), ...ST.filter((z) => z > z0 && z < z1)])].sort((p, q) => p - q);
        nz = zs.length - 1;
        for (let i = 0; i <= nz; i++) {
          const z = zs[i], a = tA(z), b = tB(z);
          for (let j = 0; j <= nt; j++) { const t = a + (b - a) * j / nt, p = surf(z, t, sx).addScaledVector(surfN(z, t, sx), off); pos.push(p.x, p.y, p.z); }
        }
        for (let i = 0; i < nz; i++) for (let j = 0; j < nt; j++) { const a = i * (nt + 1) + j, b = a + 1, c = a + nt + 1, d = c + 1; if (sx > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
        const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setIndex(idx); pg.computeVertexNormals();
        return add(body, pg, mat, 0, 0, 0, 0, 0, 0, false);
      };
      // a sheet: fn(a, b) -> a point, a and b 0..1 (its uvs in metres over uk); the nose's face and the tail's at (x, y), o proud of it
      const sheet = (fn, na, nb, mat, uk) => {
        const pos = [], uv = [], idx = []; for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { const p = fn(i / na, j / nb); pos.push(p.x, p.y, p.z); uv.push(uk ? p.x / uk : i / na, uk ? p.y / uk : j / nb); }
        for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const a = i * (nb + 1) + j, b = a + 1, c = a + nb + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
        const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals();
        return add(body, q, mat, 0, 0, 0, 0, 0, 0, false);
      };
      const nose = (x, y, o) => {
        const p = warp(V3(x, y, ZN));
        const yMin = yB0(ZN), yMax = yTz(ZN), v = clamp((y - yMin) / Math.max(0.05, yMax - yMin), 0, 1);
        const u = clamp(Math.abs(x) / Math.max(0.1, Wz(ZN)), 0, 1);
        const edge = Math.min(1, Math.min(1 - u, Math.min(v, 1 - v) * 3.5));
        p.z -= 0.012 * Math.sin(Math.PI * 0.5 * edge) + (o || 0.004);
        return p;
      }, tailAt = (x, y, o) => {
        const p = warp(V3(x, y, ZT));
        const yMin = yB0(ZT), yMax = yTz(ZT), v = clamp((y - yMin) / Math.max(0.05, yMax - yMin), 0, 1);
        const u = clamp(Math.abs(x) / Math.max(0.1, Wz(ZT)), 0, 1);
        const edge = Math.min(1, Math.min(1 - u, Math.min(v, 1 - v) * 3.5));
        p.z += 0.008 * Math.sin(Math.PI * 0.5 * edge) + (o || 0.004);
        return p;
      };
      const loop = (pts, r, mat) => add(body, mergeGeos(pts.map((p, i) => { const q = pts[(i + 1) % pts.length], n = 8, c = []; for (let k = 0; k <= n; k++) c.push(nose(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n, 0.006)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 16, r, 8, false); })), mat, 0, 0, 0, 0, 0, 0, false);
      const ds = (m, o) => Object.assign(m.clone(), { side: THREE.DoubleSide }, o || {});
      M.glossD = ds(M.gloss, onTop); M.meshD = ds(M.mesh, onTop); M.ventD = ds(M.vent);
      if (M.meshD.map) { M.meshD.map = M.meshD.map.clone(); M.meshD.map.wrapS = M.meshD.map.wrapT = THREE.RepeatWrapping; M.meshD.map.needsUpdate = true; }
      // wheel-arch liners: black, so the arches read as holes, not the inside of the paint; a thin rolled lip round each arch
      for (const [z, r] of [[zF, RF], [zR, RR]]) for (const sx of [-1, 1]) {
        const lg = new THREE.CylinderGeometry(0.39, 0.39, 0.4, 28, 1, true, 0, Math.PI); lg.rotateZ(Math.PI / 2);
        add(body, lg, M.black, sx * (Wz(z) - 0.24), r, z, 0, 0, 0, false).material = M.linerB || (M.linerB = Object.assign(M.black.clone(), { side: THREE.DoubleSide }));
        add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, k) => { const a = 0.03 + (Math.PI - 0.06) * k / 24, u = z + 0.385 * Math.cos(a); return V3(sx * (Wz(u) - 0.016), RF + 0.3696 * Math.sin(a) + 0.004, u); })), 60, 0.0085, 8, false), M.paint, 0, 0, 0);
      }
      for (const sx of [-1, 1]) {
        // 2024 R35 GT-R swept-back headlamps: deep smoked dark-chrome pod, inner chrome reflector shroud, 3 recessed 3D LED
        // projectors with bright optical lenses, and the crisp iconic R35 LED lightning-bolt DRL + lower corner accent
        const z0 = -2.23, z1 = -1.66, s = (z) => clamp((z - z0) / (z1 - z0), 0, 1);
        const lo = (z) => 13.7 + 2.35 * Math.pow(s(z), 1.15), hi = (z) => 17.55 - 1.5 * Math.pow(s(z), 0.85);
        patch(sx, z0, z1, lo, hi, 0.005, M.lampIn, 24, 10);
        // Inner dark housing recess + metallic silver reflector shroud lining the projector bay
        patch(sx, z0 + 0.03, z1 - 0.14, (z) => lo(z) + 0.45, (z) => hi(z) - 0.55, 0.007, M.black, 14, 6);
        const at = (z, t, o) => surf(z, t, sx).addScaledVector(surfN(z, t, sx), o);
        // Clean gloss-black & dark-chrome outer headlamp frame outlining the smoked pod
        const framePts = [];
        for (let i = 0; i <= 14; i++) { const z = z0 + (z1 - z0) * i / 14; framePts.push(at(z, hi(z), 0.008)); }
        for (let i = 14; i >= 0; i--) { const z = z0 + (z1 - z0) * i / 14; framePts.push(at(z, lo(z), 0.008)); }
        framePts.push(framePts[0].clone());
        add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(framePts, false, 'centripetal'), 56, 0.006, 6, false), M.black, 0, 0, 0, 0, 0, 0, false);
        // Iconic R35 lightning-bolt LED DRL: bold sweeping upper brow hooking cleanly around the inner nose corner
        const drlPts = [
          at(z0 + 0.018, lo(z0 + 0.018) + 0.55, 0.0125),
          at(z0 + 0.035, lo(z0 + 0.035) + 1.5, 0.0125),
          at(z0 + 0.075, hi(z0 + 0.075) - 0.32, 0.0125),
          at(z0 + 0.21, hi(z0 + 0.21) - 0.25, 0.0125),
          at(z0 + 0.38, hi(z0 + 0.38) - 0.22, 0.0125),
          at(z1 - 0.06, hi(z1 - 0.06) - 0.2, 0.0125),
        ];
        add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(drlPts, false, 'centripetal'), 48, 0.0085, 8, false), M.drl, 0, 0, 0, 0, 0, 0, false);
        // Inner lower chrome accent bar inside the headlamp pod
        const botChrome = [at(z0 + 0.06, lo(z0 + 0.06) + 0.32, 0.0105), at(z0 + 0.22, lo(z0 + 0.22) + 0.3, 0.0105), at(z0 + 0.38, lo(z0 + 0.38) + 0.28, 0.0105)];
        add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(botChrome, false, 'centripetal'), 20, 0.0045, 6, false), M.chrome, 0, 0, 0, 0, 0, 0, false);
        // 3 detailed 3D recessed LED projector pods (chrome shroud ring, dark barrel, optical dome lens + bright LED core)
        for (const [z, t, r] of [[-2.14, 15.1, 0.033], [-2.03, 15.55, 0.03], [-1.92, 15.92, 0.026]]) {
          const h = { p: surf(z, t, sx), n: surfN(z, t, sx).lerp(V3(0, 0.06, -1), 0.55).normalize() };
          onSurf(body, new THREE.TorusGeometry(r, 0.007, 10, 26), M.chrome, h, 0.014);
          onSurf(body, new THREE.CircleGeometry(r * 0.92, 22), M.black, h, 0.012).castShadow = false;
          onSurf(body, new THREE.SphereGeometry(r * 0.72, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45).rotateX(Math.PI / 2), M.head, h, 0.012).castShadow = false;
          onSurf(body, new THREE.CircleGeometry(r * 0.32, 16), M.drl, h, 0.018).castShadow = false;
        }
        // Flush amber front fender side marker
        patch(sx, -1.88, -1.72, () => 13.15, (z) => 13.72 - 1.1 * (z + 1.88), 0.004, M.amber, 6, 2);
        // 2024 R35 horizontal hexagonal multi-LED fog/DRL cheek pods inset into sculpted lower outer bumper pockets
        const fp = [[sx * 0.62, 0.355], [sx * 0.785, 0.355], [sx * 0.80, 0.402], [sx * 0.635, 0.408]];
        sheet((a, b) => nose(sx * (0.625 + 0.165 * a + 0.012 * b), 0.355 + 0.052 * b, 0.005), 10, 4, M.glossD);
        loop(fp, 0.0065, M.black);
        for (let k = 0; k < 5; k++) {
          const px = sx * (0.648 + k * 0.03), py = 0.381 + (k % 2 ? 0.004 : -0.004);
          const p = nose(px, py, 0.011);
          add(body, new THREE.CylinderGeometry(0.009, 0.009, 0.006, 6).rotateX(Math.PI / 2), M.drl, p.x, p.y, p.z, 0, sx * -0.28, 0, false);
        }
        // the two ducts in the hood, narrow at the front; the slot behind each front wheel with the blade standing in it
        sheet((a, b) => at(-1.36 + 0.3 * a, 18.95 + (b - 0.5) * (0.12 + 0.95 * a), 0.004), 10, 4, M.ventD);
        add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map((b) => at(-1.055, 18.95 + (b - 0.5) * 1.1, 0.006))), 12, 0.007, 6, false), M.paint, 0, 0, 0);
        const zv = (t) => -0.875 + 0.013 * (t - 6.4);
        sheet((a, b) => { const t = 6.4 + 7.0 * b; return at(zv(t) + 0.055 * a, t, 0.003); }, 3, 20, M.ventD);
        add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, k) => { const t = 6.5 + 6.8 * k / 11; return at(zv(t) + 0.058, t, 0.004); })), 30, 0.009, 8, false), M.paint, 0, 0, 0);
        // the mirrors: body color over a black foot
        tubeAB(body, V3(sx * 0.83, 0.95, -0.42), V3(sx * 0.92, 0.995, -0.45), 0.016, M.black);
        const mr = add(body, new THREE.SphereGeometry(1, 24, 16).scale(0.092, 0.066, 0.085), M.paint, sx * 0.965, 1.03, -0.46, 0, sx * -0.12, 0);
        add(mr, new THREE.CircleGeometry(1, 24).scale(0.08, 0.055, 1), M.black, 0, 0, 0.034, 0, 0, 0, false); add(mr, new THREE.PlaneGeometry(0.115, 0.074), M.chrome, 0, 0, 0.0865, 0, 0, 0, false);
      }
      spots(0.62, 0.68, -2.14);
      // 2024 Nissan GT-R R35 nose: slim horizontal honeycomb upper grille with GT-R badge, smooth painted center bumper beam,
      // wide rectangular lower honeycomb intake with twin gloss-black vertical side dividers & sculpted wrap-around front splitter
      {
        const up = [[-0.43, 0.642], [0.43, 0.642], [0.395, 0.562], [-0.395, 0.562]];
        const lw = [[-0.49, 0.445], [0.49, 0.445], [0.51, 0.205], [-0.51, 0.205]];
        for (const [q, uk] of [[up, 0.72], [lw, 0.72]]) {
          sheet((a, b) => nose((q[3][0] + (q[2][0] - q[3][0]) * a) * (1 - b) + (q[0][0] + (q[1][0] - q[0][0]) * a) * b, q[3][1] + (q[0][1] - q[3][1]) * b, 0.005), 32, 8, M.meshD, uk);
          loop(q, 0.011, M.gloss);
        }
        loop([[-0.43, 0.65], [0.43, 0.65], [0.43, 0.648], [-0.43, 0.648]], 0.0055, M.dchrome);
        // Iconic centered GT-R upper grille emblem
        {
          const bTex = canvasTex(128, 128, (bg, bw, bh) => {
            bg.fillStyle = '#14161a'; bg.fillRect(0, 0, bw, bh);
            bg.strokeStyle = '#d4d8de'; bg.lineWidth = 8; bg.strokeRect(6, 6, bw - 12, bh - 12);
            bg.fillStyle = '#e8ecf0'; bg.font = '900 44px Arial'; bg.textAlign = 'center'; bg.textBaseline = 'middle';
            bg.fillText('GT', bw / 2, bh * 0.34);
            bg.fillStyle = '#d81620'; bg.font = '900 56px Arial'; bg.fillText('R', bw / 2, bh * 0.72);
          });
          const bp = nose(0, 0.602, 0.014);
          add(body, rbox(0.056, 0.056, 0.012, 0.004), M.chrome, bp.x, bp.y, bp.z + 0.004, 0, 0, 0, false);
          add(body, new THREE.PlaneGeometry(0.05, 0.05), new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.25, metalness: 0.4 }), bp.x, bp.y, bp.z - 0.003, 0, Math.PI, 0, false);
        }
        // Clean twin vertical gloss-black divider pillars inside the lower intake (2024 R35 signature)
        for (const sx of [-1, 1]) {
          const pBot = nose(sx * 0.36, 0.205, 0.012), pTop = nose(sx * 0.36, 0.442, 0.012);
          add(body, rodG(pBot, pTop, 0.013, 8), M.gloss, 0, 0, 0, 0, 0, 0, false);
          sheet((a, b) => nose(sx * (0.485 + 0.045 * a + 0.025 * (1 - b)), 0.195 + 0.25 * b, 0.006 + 0.02 * Math.sin(Math.PI * a)), 6, 8, M.glossD);
        }
      }
      // Sculpted wrap-around gloss/carbon lower chin splitter + corner aero kick-ups
      sheet((a, b) => { const x = (a * 2 - 1) * 0.855, p = warp(V3(x, 0.15, ZN + 0.015 * Math.abs(a * 2 - 1))); p.y = 0.152 - 0.014 * b; p.z += 0.02 - 0.095 * b; return p; }, 44, 3, M.glossD);
      sheet((a, b) => { const x = (a * 2 - 1) * 0.855, p = warp(V3(x, 0.15, ZN + 0.015 * Math.abs(a * 2 - 1))); p.y = 0.138 - 0.028 * b; p.z -= 0.075 - 0.022 * b; return p; }, 44, 2, M.glossD);
      sheet((a, b) => { const x = (a * 2 - 1) * 0.82; return nose(x, 0.145 + 0.055 * b, 0.006); }, 44, 2, M.glossD);
      for (const sx of [-1, 1]) add(body, rbox(0.016, 0.065, 0.26, 0.006), M.gloss, sx * 0.885, 0.172, -1.87, 0.08, sx * 0.08, 0);
      // R35 Rear Fascia: iconic 4-ring afterburner taillights with inner jewel rings & reverse cores, centered GT-R trunk
      // emblem, recessed license plate surround, sculpted carbon diffuser & 4 thick-walled hollow burnt-blue titanium cannons
      for (const sx of [-1, 1]) for (const [x, r, inner] of [[0.395, 0.07, true], [0.625, 0.088, false]]) {
        const p = tailAt(sx * x, 0.845, 0.006), t = new THREE.Group(); t.position.copy(p); t.rotation.y = sx * Math.atan(0.259 * Math.pow(x / 0.85, 1.2)); body.add(t);
        add(t, new THREE.CylinderGeometry(r + 0.006, r + 0.01, 0.022, 32).rotateX(Math.PI / 2), M.gloss, 0, 0, -0.004, 0, 0, 0, false);
        add(t, new THREE.TorusGeometry(r, 0.0085, 10, 36), M.gloss, 0, 0, 0.005, 0, 0, 0, false);
        add(t, new THREE.CircleGeometry(r * 0.96, 32), M.lensR, 0, 0, 0.006, 0, 0, 0, false);
        // Primary glowing red afterburner halo + secondary inner glow ring + center reverse/indicator jewel
        add(t, new THREE.TorusGeometry(r * 0.77, 0.0105, 10, 36), M.tail, 0, 0, 0.009, 0, 0, 0, false);
        add(t, new THREE.TorusGeometry(r * 0.48, 0.0045, 8, 28), M.tail, 0, 0, 0.0085, 0, 0, 0, false);
        add(t, new THREE.CircleGeometry(r * 0.34, 22), M.gloss, 0, 0, 0.009, 0, 0, 0, false);
        add(t, new THREE.CircleGeometry(r * 0.18, 18), inner ? M.drl : M.amber, 0, 0, 0.0105, 0, 0, 0, false);
      }
      // Centered GT-R trunk emblem cleanly above the license plate
      {
        const rbTex = canvasTex(128, 128, (bg, bw, bh) => {
          bg.fillStyle = '#14161a'; bg.fillRect(0, 0, bw, bh);
          bg.strokeStyle = '#d4d8de'; bg.lineWidth = 8; bg.strokeRect(6, 6, bw - 12, bh - 12);
          bg.fillStyle = '#e8ecf0'; bg.font = '900 44px Arial'; bg.textAlign = 'center'; bg.textBaseline = 'middle';
          bg.fillText('GT', bw / 2, bh * 0.34);
          bg.fillStyle = '#d81620'; bg.font = '900 56px Arial'; bg.fillText('R', bw / 2, bh * 0.72);
        });
        const bp = tailAt(0, 0.79, 0.007);
        add(body, rbox(0.062, 0.062, 0.012, 0.004), M.chrome, bp.x, bp.y, bp.z, 0, 0, 0, false);
        add(body, new THREE.PlaneGeometry(0.056, 0.056), new THREE.MeshStandardMaterial({ map: rbTex, roughness: 0.25, metalness: 0.4 }), bp.x, bp.y, bp.z + 0.0068, 0, 0, 0, false);
      }
      // Sculpted carbon rear diffuser valance with contoured vertical strakes, rear fog lamp bezel & side reflectors
      sheet((a, b) => tailAt((a * 2 - 1) * (0.82 - 0.05 * b), 0.23 + 0.185 * b, 0.006), 36, 4, ds(M.carbonP, onTop));
      // Crisp gloss-black upper diffuser lip accent line
      add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 19 }, (_, i) => tailAt(((i / 18) * 2 - 1) * 0.77, 0.416, 0.009))), 32, 0.007, 6, false), M.gloss, 0, 0, 0, 0, 0, 0, false);
      // 6 sculpted angled carbon diffuser strakes solidly connected to the under-diffuser floor
      for (const x of [-0.34, -0.21, -0.08, 0.08, 0.21, 0.34]) {
        const zt = tailAt(x, 0.25, 0.008).z;
        add(body, profile([[2.14, 0.17], [zt + 0.045, 0.205], [zt + 0.055, 0.345], [zt - 0.01, 0.39], [2.14, 0.24]], 0.016, 0.003).translate(x, 0, 0), M.carbonP, 0, 0, 0);
      }
      add(body, rbox(1.48, 0.018, 0.38, 0.006), M.carbonP, 0, 0.205, 2.26, -0.18, 0, 0);
      // Center F1/R35 rear fog light in a gloss-black bezel
      {
        const fp = tailAt(0, 0.365, 0.012);
        add(body, rbox(0.118, 0.054, 0.022, 0.007), M.gloss, fp.x, fp.y, fp.z, 0, 0, 0, false);
        const t = add(body, rbox(0.094, 0.036, 0.012, 0.005), M.tail, fp.x, fp.y, fp.z + 0.008, 0, 0, 0, false); t.castShadow = false;
      }
      for (const sx of [-1, 1]) {
        sheet((a, b) => tailAt(sx * (0.62 + 0.14 * a), 0.46 + 0.024 * b, 0.007), 6, 1, ds(M.lensR));
        // Rear bumper outer corner diffuser spats
        const sp = tailAt(sx * 0.78, 0.26, 0.008);
        add(body, rbox(0.018, 0.12, 0.18, 0.005), M.gloss, sp.x, sp.y, sp.z - 0.06, 0, sx * -0.15, 0);
      }
      // Solidly recessed rear license plate pocket + plate
      {
        const pp = tailAt(0, 0.545, 0.008);
        add(body, rbox(0.45, 0.185, 0.024, 0.009), M.gloss, pp.x, pp.y, pp.z, 0, 0, 0, false);
        plateAt(body, pp.x, pp.y, pp.z + 0.016, 0, 1);
      }
      // Quad 3D hollow burnt-blue titanium R35 cannon exhausts (thick beveled outer wall, heat-blued lip, pure pitch-black hollow bore!)
      {
        const tiCanvas = canvasTex(64, 256, (tg, tw, th) => {
          const grd = tg.createLinearGradient(0, 0, 0, th);
          grd.addColorStop(0.00, '#4a6fc4');
          grd.addColorStop(0.18, '#6a5ea6');
          grd.addColorStop(0.36, '#9a8474');
          grd.addColorStop(0.58, '#b4b8c0');
          grd.addColorStop(1.00, '#8d929b');
          tg.fillStyle = grd; tg.fillRect(0, 0, tw, th);
        });
        const tiOuterMat = new THREE.MeshStandardMaterial({ map: tiCanvas, roughness: 0.22, metalness: 0.92 });
        const tiLipMat = new THREE.MeshStandardMaterial({ color: 0x5c82d6, roughness: 0.16, metalness: 0.96 });
        const boreTex = canvasTex(64, 256, (bg, bw, bh) => {
          const grd = bg.createLinearGradient(0, 0, 0, bh);
          grd.addColorStop(0.00, '#16181c');
          grd.addColorStop(0.15, '#060608');
          grd.addColorStop(0.40, '#010102');
          grd.addColorStop(1.00, '#010102');
          bg.fillStyle = grd; bg.fillRect(0, 0, bw, bh);
        });
        const boreMat = new THREE.MeshBasicMaterial({ map: boreTex, side: THREE.BackSide });
        const throatMat = new THREE.MeshBasicMaterial({ color: 0x010102 });
        const pipePts = [[0.056, -0.025], [0.055, 0.082], [0.053, 0.089], [0.048, 0.091]];
        const pipeGeo = new THREE.LatheGeometry(pipePts.map(([r, y]) => new THREE.Vector2(r, y)), 28);
        pipeGeo.rotateX(Math.PI / 2);
        const boreGeo = new THREE.CylinderGeometry(0.048, 0.046, 0.084, 28, 1, true); boreGeo.rotateX(Math.PI / 2);
        for (const x of [-0.60, -0.465, 0.465, 0.60]) {
          const z = tailAt(x, 0.31, 0.006).z;
          const ex = new THREE.Group(); ex.position.set(x, 0.31, z); body.add(ex);
          add(ex, new THREE.TorusGeometry(0.062, 0.007, 8, 24), M.gloss, 0, 0, 0.003, 0, 0, 0, false);
          add(ex, pipeGeo, tiOuterMat, 0, 0, 0);
          add(ex, new THREE.TorusGeometry(0.0515, 0.0042, 10, 28), tiLipMat, 0, 0, 0.089, 0, 0, 0, false);
          add(ex, boreGeo, boreMat, 0, 0, 0.048, 0, 0, 0, false);
          add(ex, new THREE.CircleGeometry(0.047, 24), throatMat, 0, 0, 0.008, 0, 0, 0, false);
          P.tips.push(toRoot(V3(x, 0.31, z + 0.082)));
        }
      }
      // the wing: low over the boot lid, in the car's color, its ends curving down onto the corners; a black flap under its edge
      { const w = [[-0.755, 1.0], [-0.752, 1.06], [-0.735, 1.118], [-0.69, 1.138], [-0.35, 1.147], [0, 1.15], [0.35, 1.147], [0.69, 1.138], [0.735, 1.118], [0.752, 1.06], [0.755, 1.0]];
        for (const [dz, dy, wd, th, m] of [[0, 0, 0.17, 0.02, M.paint], [0.075, 0.013, 0.05, 0.012, M.paint]]) add(body, strapGeo(w.map(([x, y]) => V3(x, y + (y > 1.1 ? dy : 0), 2.285 + dz - 0.05 * Math.pow(Math.abs(x) / 0.75, 2))), V3(0, 0.12, 1), wd, th, 72), m, 0, 0, 0);
        add(body, rbox(1.36, 0.01, 0.05, 0.004), M.gloss, 0, 1.137, 2.33, -0.12, 0, 0); }
      // detail: the wipers at the windscreen's foot, the flush door handles, the fuel door, the shark fin
      // and inside: the rear-view mirror
      wiper(body, g, 0.55, ZW + 0.06, -0.12, ZW + 0.11, V3(0, -1, 0));
      wiper(body, g, -0.05, ZW + 0.06, -0.72, ZW + 0.11, V3(0, -1, 0));
      for (const sx of [-1, 1]) { const h = hitAt(g, V3(-sx, 0, 0), 0.84, 0.42); if (h) onSurf(body, rbox(0.15, 0.03, 0.016, 0.008), M.dchrome, h, 0.004); }
      { const h = hitAt(g, V3(-1, 0, 0), 0.9, 1.5); if (h) { onSurf(body, new THREE.TorusGeometry(0.065, 0.003, 4, 28), M.black, h, 0.002); onSurf(body, new THREE.CircleGeometry(0.064, 28), M.paint, h, 0.0015); } }
      { const h = hitAt(g, V3(0, -1, 0), 0, ZRR - 0.12); if (h) onSurf(body, finGeo(0.16, 0.065), M.paint, h, -0.004, V3(0, 0, 1)); }
      // the shut lines: doors, the hood's edges, the boot lid; the side glass in its black surround, its back edge
      // drawn straight down the C-pillar (it stepped down in three jags)
      {
        const on = (z, t, sx, o) => surf(z, t, sx).addScaledVector(surfN(z, t, sx), o);
        // (patches of one material, as one mesh)
        const fuse = (ms, mat) => { ms.forEach((m) => body.remove(m)); add(body, mergeGeos(ms.map((m) => m.geometry)), mat, 0, 0, 0, 0, 0, 0, false); };
        const line = (q, sx, pts, r) => { const p = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(3, Math.ceil(Math.max(Math.abs(b[0] - a[0]) / 0.05, Math.abs(b[1] - a[1])))); for (let k = i > 1 ? 1 : 0; k <= n; k++) p.push(on(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, sx, 0.0022)); }
          add(q, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, false, 'centripetal'), p.length * 3, r, 4, false), M.black, 0, 0, 0); };
        const cp = (z) => 19 - (z - 0.95) / 0.12;
        fuse([-1, 1].map((sx) => patch(sx, 0.95, 1.33, (z) => Math.max(15.98, cp(z)), () => 19.02, 0.002, M.paint, 14, 4)), M.paint);
        // the cabin's trim: headliner, pillars and door cards over the bare painted shell
        M.trimIn = new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: 0.92, side: THREE.DoubleSide }); M.liner = new THREE.MeshStandardMaterial({ color: 0x85858a, roughness: 0.95, side: THREE.DoubleSide });
        fuse([-1, 1].map((sx) => patch(sx, ZRF + 0.005, ZRR - 0.005, () => 18.95, () => 22, -0.008, M.liner, 14, 4)), M.liner);
        fuse([-1, 1].flatMap((sx) => [patch(sx, ZW + 0.12, ZRF + 0.005, () => 18.95, () => 20.05, -0.006, M.trimIn, 8, 2), patch(sx, -0.84, 0.95, () => 2.2, () => 16.25, -0.018, M.trimIn, 12, 11), patch(sx, 0.7, 0.8, () => 15.9, () => 19, -0.006, M.trimIn, 4, 5)]), M.trimIn);
        gather(body, M.black, (q) => { for (const sx of [-1, 1]) {
          line(q, sx, [[-0.6, 15.9], [-0.61, 7], [-0.55, 6.2], [0.74, 6.2], [0.8, 7], [0.82, 15.9]], 0.0032);
          line(q, sx, [[-2.05, 17.1], [ZW + 0.01, 17]], 0.0035); line(q, sx, [[1.72, 22], [1.72, 18.2], [1.76, 17.6], [2.4, 17.6]], 0.0032);
          line(q, sx, [[ZW + 0.03, 16.02], [1.3, 16.02]], 0.006); line(q, sx, [[1.3, 16.05], [0.95, 19]], 0.005); line(q, sx, [[0.95, 19], [ZW + 0.05, 19]], 0.005);
        } }, false);
      }
      // the rear-view mirror on its stalk off the top of the windscreen
      { const h = hitAt(g, V3(0, -1, 0), 0, ZRF - 0.07); if (h) { const y = h.p.y; add(body, rbox(0.21, 0.058, 0.026, 0.012), M.black, 0, y - 0.07, ZRF + 0.015, 0.12, 0, 0); add(body, new THREE.PlaneGeometry(0.19, 0.044), M.chrome, 0, y - 0.0716, ZRF + 0.0288, 0.12, 0, 0, false);
        tubeAB(body, V3(0, y - 0.004, ZRF - 0.07), V3(0, y - 0.065, ZRF + 0.005), 0.007, M.black); add(body, new THREE.CylinderGeometry(0.018, 0.018, 0.008, 14), M.black, 0, y - 0.006, ZRF - 0.07, 0.45, 0, 0); } }
      // the floor and firewall, the rear seats and the shelf behind them (daylight showed through the floor, and the rear
      // tyres through the back glass)
      gather(body, M.trimIn, (q) => { add(q, rbox(1.84, 0.02, 1.8, 0.008), M.trimIn, 0, 0.165, 0.02); add(q, rbox(1.85, 0.66, 0.02, 0.008), M.trimIn, 0, 0.5, -0.82); add(q, rbox(1.62, 0.02, 0.86, 0.008), M.trimIn, 0, 0.765, 1.24); add(q, rbox(1.7, 0.62, 0.03, 0.01), M.trimIn, 0, 0.47, 0.86, 0.18, 0, 0);
        for (const sx of [-1, 1]) { add(q, rbox(0.5, 0.5, 0.1, 0.04), M.trimIn, sx * 0.34, 0.6, 0.83, 0.18, 0, 0); add(q, rbox(0.5, 0.12, 0.36, 0.04), M.trimIn, sx * 0.34, 0.32, 0.72); add(q, rbox(0.06, 0.045, 0.42, 0.015), M.trimIn, sx * 0.86, 0.66, 0.05); } });
      // inside: red buckets, the dash, the wheel on the left (a US car)
      // (set 6 cm lower than they were: the driver's head stood out through the roof)
      gather(body, M.redSeat, (q) => { for (const sx of [-1, 1]) { const X = sx * 0.38; add(q, rbox(0.44, 0.1, 0.46, 0.04), M.redSeat, X, 0.3, 0.28); const b = new THREE.Group(); b.position.set(X, 0.66, 0.5); b.rotation.x = 0.2; q.add(b);
        add(b, rbox(0.42, 0.66, 0.1, 0.04), M.redSeat, 0, 0, 0); add(b, rbox(0.26, 0.17, 0.09, 0.035), M.redSeat, 0, 0.4, 0.005);
        for (const dx of [-0.19, 0.19]) { add(b, rbox(0.08, 0.5, 0.15, 0.035), M.redSeat, dx, -0.05, -0.045); add(b, rbox(0.07, 0.14, 0.12, 0.03), M.redSeat, dx * 0.95, 0.26, -0.02); add(q, rbox(0.075, 0.11, 0.44, 0.035), M.redSeat, X + dx, 0.345, 0.26); } } });
      gather(body, M.black, (q) => { for (const sx of [-1, 1]) { const X = sx * 0.38, b = new THREE.Group(); b.position.set(X, 0.66, 0.5); b.rotation.x = 0.2; q.add(b);
        for (const x of [-0.07, 0.07]) { add(b, rbox(0.05, 0.028, 0.004, 0.002), M.black, x, 0.22, -0.0515); add(b, rbox(0.012, 0.3, 0.003, 0.001), M.black, x, -0.03, -0.0512); }
        for (const dx of [-0.17, 0.17]) add(q, rbox(0.035, 0.09, 0.42, 0.006), M.black, X + dx, 0.21, 0.28); } });
      // the dash: the binnacle's hood over the display, round vents, the screen and its knobs in the middle; the console with
      // the gear lever in its gaiter, the handbrake and the armrest
      add(body, rbox(1.64, 0.14, 0.34, 0.05), M.black, 0, 0.84, -0.48);
      add(body, rbox(0.26, 0.48, 0.4, 0.05), M.black, 0, 0.54, -0.2);
      gather(body, M.trimIn, (q) => { add(q, rbox(0.36, 0.014, 0.1, 0.006), M.trimIn, -0.38, 0.985, -0.395); for (const x of [-0.176, 0.176]) add(q, rbox(0.014, 0.09, 0.1, 0.005), M.trimIn, -0.38 + x, 0.945, -0.395);
        add(q, rbox(0.24, 0.24, 0.62, 0.03), M.trimIn, 0, 0.3, 0.3); add(q, rbox(0.2, 0.07, 0.32, 0.025), M.trimIn, 0, 0.45, 0.4); add(q, new THREE.CylinderGeometry(0.022, 0.05, 0.09, 14), M.trimIn, 0, 0.81, -0.12); tubeAB(q, V3(0.075, 0.42, 0.2), V3(0.075, 0.5, 0.02), 0.014, M.trimIn, 10);
        tubeAB(q, V3(-0.38, 0.79, -0.32), V3(-0.38, 0.8, -0.25), 0.028, M.trimIn, 12); });
      gather(body, M.alu, (q) => { for (const x of [-0.72, -0.13, 0.13, 0.72]) { add(q, new THREE.TorusGeometry(0.036, 0.005, 6, 24), M.alu, x, 0.85, -0.306); for (const y of [-0.014, 0.004, 0.022]) add(q, new THREE.BoxGeometry(0.062, 0.003, 0.006), M.alu, x, 0.846 + y, -0.306); }
        tubeAB(q, V3(0, 0.84, -0.12), V3(0, 0.9, -0.11), 0.007, M.alu, 8); add(q, new THREE.SphereGeometry(0.024, 14, 10), M.alu, 0, 0.912, -0.109); for (const x of [-0.06, 0, 0.06]) add(q, cylZ(0.016, 0.018, 0.02, 16), M.alu, x, 0.7, 0.004);
        add(q, rbox(0.03, 0.11, 0.016, 0.004), M.alu, -0.33, 0.3, -0.7); add(q, rbox(0.06, 0.05, 0.016, 0.004), M.alu, -0.43, 0.32, -0.7); });
      add(body, rbox(0.2, 0.115, 0.016, 0.006), M.black, 0, 0.935, -0.38, -0.25, 0, 0); add(body, new THREE.PlaneGeometry(0.18, 0.095), new THREE.MeshStandardMaterial({ color: 0x0a1c2c, emissive: 0x16324a, emissiveIntensity: 0.6, roughness: 0.15 }), 0, 0.9372, -0.3715, -0.25, 0, 0, false);
      SW = steering(V3(-0.38, 0.8, -0.24), 0.4, 0.18);
      cluster = { parent: body, pos: V3(-0.38, 0.905, -0.3), rot: -0.35, w: 0.185, h: 0.071 };
      driver = person({ hip: V3(-0.38, 0.36, 0.28), lean: 0.3, hands: [V3(-0.52, 0.82, -0.22), V3(-0.24, 0.82, -0.22)],
        knee: { dx: 0.1, y: 0.53, z: -0.2 }, foot: { dx: 0.1, y: 0.25, z: -0.62 }, helmet: false });
      driver.userData.eye.y += 0.06;                                                                      // (the camera stays where it was)
      lapBelt(driver, V3(-0.38, 0.36, 0.28), 0.36); chestBelt(driver, V3(-0.38, 0.36, 0.28), 0.3, M.black, 0.36, false);
      P.hideCockpit.push(driver);
    };

    // wheelie bars on the back axle, hung from each rear wheel's corner: x out from the middle, y the little wheels' height, L how far back, r their size;
    // y0 where the lower tube starts under the axle, up the gap to the upper one, k how thick it all is
    const wheelieKit = (o) => (corner, side, left) => {
      if (o.tuned) { const g = new THREE.Group(); g.visible = false; corner.add(g); (P.bars = P.bars || []).push(g); corner = g; }          // (only there once the car's tuned for it: setBar)
      const dx = side * (o.x - trackR / 2), yw = o.y - RR, L = o.L, k = o.k, at = (u, up) => V3(dx, o.y0 + (yw + 0.02 * k - o.y0) * u + up * (1 - 0.55 * u), 0.03 + (L - 0.03) * u);
      tubeAB(corner, at(0, 0), at(1, 0), 0.019 * k, o.mat, 12); tubeAB(corner, at(0.02, o.up), at(0.93, o.up), 0.014 * k, o.mat, 10);
      for (const u of [0.3, 0.52, 0.74]) tubeAB(corner, at(u, 0), at(u + 0.07, o.up), 0.009 * k, o.mat, 8);
      add(corner, rbox(0.03 * k, 0.09 + o.up - Math.min(0, o.y0 + 0.05), 0.11 * k, 0.012 * k), M.black, dx, o.y0 / 2 + 0.045, 0);                       // (its bracket on the axle tube)
      if (left) for (const u of [0.45, 0.9]) tubeAB(corner, at(u, 0), at(u, 0).add(V3(-side * 2 * o.x, 0, 0)), 0.012 * k, o.mat, 10);
      add(corner, cylX(o.r, o.r, 0.05 * k, 24), M.rubber, dx, yw, L); add(corner, cylX(o.r * 0.56, o.r * 0.56, 0.054 * k, 16), M.alu, dx, yw, L); add(corner, cylX(0.008 * k, 0.008 * k, 0.09 * k, 8), o.mat, dx, yw, L);
      for (const s of [-0.036, 0.036]) add(corner, rbox(0.008 * k, 0.075 * k, 0.05 * k, 0.003 * k), o.mat, dx + s * k, yw + 0.022 * k, L - 0.008 * k);
    };
    // ---------------------------------------------------------------- Mini Dookie
    B.mini = () => {
      WF = 0.145; WR = 0.145;
      wheelStyle = { rim: 'alloy5', rimR: 0.19, tread: 'road' };
      M.orange = new THREE.MeshStandardMaterial({ color: 0xc8501c, roughness: 0.7 });
      const flare = (z) => { let f = 0; for (const zc of [zF, zR]) { const d = Math.abs(z - zc); if (d < 0.5) f = Math.max(f, 0.035 * Math.pow(1 - (d / 0.5) ** 2, 0.6)); } return f; };
      const Wb0 = tbl([[-1.28, 0.58], [-1.18, 0.68], [-1.0, 0.71], [1.0, 0.71], [1.15, 0.69], [1.22, 0.63]]);
      const W = (z) => Wb0(z) + flare(z);
      const g = carBody({
        stations: stationsOf(-1.28, 1.22, 0.05, [-1.18, -0.45, 0.12, 0.24, 0.8, 1.06, zF - 0.34, zF + 0.34, zR - 0.34, zR + 0.34]),
        W, bulge: () => 0.01,
        yB: archY(tbl([[-1.28, 0.32], [-1.15, 0.2], [1.1, 0.2], [1.22, 0.3]]), [zF, zR], RF, 0.34),
        ySh: tbl([[-1.28, 0.56], [-1.18, 0.68], [-1.0, 0.78], [-0.6, 0.84], [1.22, 0.84]]),
        yBelt: tbl([[-1.28, 0.6], [-1.18, 0.73], [-1.0, 0.8], [-0.62, 0.93], [1.0, 0.95], [1.22, 0.9]]),
        Wb: (z) => W(z) - 0.05 - flare(z),
        yT: tbl([[-1.28, 0.62], [-1.2, 0.76], [-1.0, 1.02], [-0.8, 1.26], [-0.6, 1.46], [-0.4, 1.57], [0, 1.62], [0.8, 1.6], [1.05, 1.52], [1.18, 1.36], [1.22, 1.18]]),
        Wt: tbl([[-1.28, 0.45], [-1.0, 0.58], [-0.6, 0.63], [0.8, 0.64], [1.22, 0.56]]),
        mat: (b, z) => {
          if (b <= 3) return 2;
          if (b >= 11 && b <= 14 && z > -1.18 && z < 1.1 && !(z > 0.12 && z < 0.24)) return 1;   // windscreen, side and rear windows
          if (b >= 15 && (z < -0.45 || (z < 0.8 && z > -0.45))) return 1;                       // the screen's top and the glass roof
          return 0;
        },
      });
      add(body, g, [M.paint, M.glass, M.black], 0, 0, 0);
      for (const sx of [-1, 1]) {
        add(body, cylZ(0.06, 0.06, 0.03, 20), M.head, sx * 0.44, 0.52, -1.285);
        const t = add(body, rbox(0.1, 0.14, 0.03, 0.02), M.tail, sx * 0.48, 0.75, 1.225); t.castShadow = false;
      }
      add(body, rbox(1.1, 0.06, 0.1, 0.02), M.black, 0, 0.3, -1.29);     // bumper strips
      add(body, rbox(1.1, 0.06, 0.1, 0.02), M.black, 0, 0.32, 1.23);
      // detail: the big single wiper, door handles and side repeaters, the plate, a lower grille, the roof fin, the filler;
      // the doors' shut lines and rubbing strips, black lips round the arches, the rubber seals framing the glass, and the
      // hatch: its dark window with the high brake lamp, its shut line, handle and wiper
      wiper(body, g, 0.5, 0.86, -0.12, 0.94);
      const sideAt = (sx, y, z, o) => { const h = hitAt(g, V3(-sx, 0, 0), y, z); return h ? h.p.clone().addScaledVector(h.n, o || 0) : V3(sx * W(z), y, z); };
      const line = (q, pts, r, n) => add(q, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), n || pts.length * 4, r, 5, false), M.black, 0, 0, 0);
      // (mirrors on arms off the doors' top edges - they hung in the air, edge on to the driver - and bezels round the lamps)
      gather(body, M.chrome, (q) => { for (const sx of [-1, 1]) { add(q, new THREE.PlaneGeometry(0.108, 0.075), M.chrome, sx * 0.787, 1.02, -0.5235, 0, sx * -0.12, 0); add(q, new THREE.TorusGeometry(0.062, 0.008, 8, 28), M.chrome, sx * 0.44, 0.52, -1.299); } });
      gather(body, M.amber, (q) => { for (const sx of [-1, 1]) { const rp = hitAt(g, V3(-sx, 0, 0), 0.7, -0.62); if (rp) onSurf(q, rbox(0.06, 0.022, 0.012, 0.006), M.amber, rp, 0.004); } });
      const rearAt = (x, y, o) => { const h = hitAt(g, V3(0, 0, -1), x, y); return h ? h.p.clone().addScaledVector(h.n, o || 0) : V3(x, y, 1.2); };
      gather(body, M.black, (q) => {
        for (const sx of [-1, 1]) {
          tubeAB(q, sideAt(sx, 0.9, -0.52), V3(sx * 0.775, 1.0, -0.54), 0.012, M.black); add(q, rbox(0.13, 0.095, 0.05, 0.018), M.black, sx * 0.79, 1.02, -0.55, 0, sx * -0.12, 0); add(q, rbox(0.12, 0.16, 0.02, 0.02), M.black, sx * 0.48, 0.75, 1.222);
          const hd = hitAt(g, V3(-sx, 0, 0), 0.82, -0.02); if (hd) onSurf(q, rbox(0.13, 0.028, 0.02, 0.009), M.black, hd, 0.009);
          // (the wheel arches' trims: laid on the side all the way round - flat arcs stood off it, where it tucks in lower down)
          for (const [zc, r] of [[zF, RF], [zR, RR]]) {
            const R = []; for (let i = 0; i <= 36; i++) { const a = 0.06 + (Math.PI - 0.12) * i / 36, at = (k) => [r + k * Math.sin(a) * 0.97, zc + k * Math.cos(a)], [y, z] = at(0.362), h = hitAt(g, V3(-sx, 0, 0), y, z); if (!h || h.p.x * sx < 0.5) continue; const x = h.p.x * sx, p = (k, d) => { const [v, w] = at(k); return V3(sx * (x + d), v, w); }; R.push([p(0.338, -0.03), p(0.34, 0.008), p(0.347, 0.013), p(0.358, 0.012), p(0.366, -0.006)]); }
            const v = [], f = (...P3) => { for (const u of sx > 0 ? P3 : [P3[0], P3[2], P3[1]]) v.push(u.x, u.y, u.z); };
            for (let i = 0; i + 1 < R.length; i++) for (let k = 0; k < 4; k++) { const a = R[i][k], b = R[i + 1][k], c = R[i + 1][k + 1], d = R[i][k + 1]; f(a, c, b); f(a, d, c); }
            const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); t.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); t.computeVertexNormals(); add(q, t, M.black, 0, 0, 0);
          }
          add(q, strapGeo([-0.44, -0.3, -0.1, 0.1, 0.15].map((z) => sideAt(sx, 0.5, z, 0.008)), V3(0, 1, 0), 0.045, 0.014, 10), M.black, 0, 0, 0);
          const d = []; for (const y of [0.93, 0.85, 0.75, 0.65, 0.5, 0.4]) d.push(sideAt(sx, y, -0.46, 0.001)); for (const [y, z] of [[0.3, -0.45], [0.27, -0.42], [0.26, -0.3], [0.26, 0], [0.27, 0.13], [0.3, 0.17]]) d.push(sideAt(sx, y, z, 0.001)); for (const y of [0.4, 0.5, 0.65, 0.75, 0.85, 0.94]) d.push(sideAt(sx, y, 0.18, 0.001)); line(q, d, 0.0032);
          line(q, [[0.84, -1.02], [1.0, -0.93], [1.15, -0.83], [1.3, -0.7], [1.42, -0.58], [1.5, -0.46], [1.52, -0.2], [1.53, 0.3], [1.52, 0.78]].map(([y, z]) => sideAt(sx, y, z, 0.002)), 0.008, 40);
          line(q, [-1.0, -0.8, -0.6, -0.3, 0, 0.4, 0.8, 1.08].map((z) => sideAt(sx, z < -0.9 ? 0.83 : z < -0.7 ? 0.895 : 0.962, z, 0.001)), 0.006, 30);
        }
        for (const z of [-0.45, 0.8]) line(q, [-0.52, -0.35, -0.15, 0, 0.15, 0.35, 0.52].map((x) => { const h = hitAt(g, V3(0, -1, 0), x, z); return h.p.clone().add(V3(0, 0.001, 0)); }), 0.005, 24);
        const e = []; for (const [x, y] of [[-0.5, 1.46], [-0.55, 1.3], [-0.565, 1.0], [-0.56, 0.7], [-0.52, 0.52], [-0.3, 0.49], [0, 0.49], [0.3, 0.49], [0.52, 0.52], [0.56, 0.7], [0.565, 1.0], [0.55, 1.3], [0.5, 1.46]]) e.push(rearAt(x, y, 0.001)); line(q, e, 0.0032, 60);
        const hb2 = hitAt(g, V3(0, 0, -1), 0, 0.66); if (hb2) { onSurf(q, rbox(0.3, 0.035, 0.022, 0.009), M.black, hb2, 0.004); }
        const a = rearAt(0.02, 1.0, 0.012), b = rearAt(-0.27, 1.1, 0.014); tubeAB(q, a, b, 0.006, M.black, 6); add(q, new THREE.SphereGeometry(0.018, 10, 8), M.black, a.x, a.y, a.z);
      }, false);
      { const pos = [], P2 = (i, j) => rearAt(-0.42 + i * 0.105, 1.06 + j * 0.058, 0.007); for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) for (const p of [P2(i, j), P2(i + 1, j), P2(i, j + 1), P2(i + 1, j), P2(i + 1, j + 1), P2(i, j + 1)]) pos.push(p.x, p.y, p.z);
        const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.computeVertexNormals(); add(body, wg, M.gloss, 0, 0, 0, 0, 0, 0, false);
        const h = hitAt(g, V3(0, 0, -1), 0, 1.42); if (h) onSurf(body, rbox(0.26, 0.026, 0.02, 0.008), M.tail, h, 0.006); }
      { const h = hitAt(g, V3(0, 0, -1), 0, 0.56); if (h) onSurf(body, plate(0.8), null, h, 0.008); }
      { const h = hitAt(g, V3(0, 0, 1), 0, 0.4); if (h) onSurf(body, new THREE.PlaneGeometry(0.5, 0.07), M.mesh, h, 0.004); }
      { const h = hitAt(g, V3(0, -1, 0), 0, 0.95); if (h) onSurf(body, finGeo(0.15, 0.06), M.black, h, -0.004, V3(0, 0, 1)); }
      { const h = hitAt(g, V3(-1, 0, 0), 0.75, 0.86); if (h) { onSurf(body, new THREE.TorusGeometry(0.052, 0.0035, 5, 28), M.black, h, 0.003); onSurf(body, cylZ(0.05, 0.05, 0.01, 24), M.paint, h, 0.002); } }
      spots(0.44, 0.52, -1.3);
      if (ENGINE === 'twinair') {
        for (const sx of [-1, 1]) {
          // (ahead of the arch: at 0.72 back they hung across the wheel opening)
          const h = hitAt(g, V3(-sx, 0, 0), 0.68, 0.43); if (h) { onSurf(body, new THREE.PlaneGeometry(0.28, 0.1), M.mesh, h, 0.006); onSurf(body, mergeGeos([-0.053, 0.053].map((y) => rbox(0.3, 0.012, 0.014, 0.004).translate(0, y, 0)).concat([-0.144, 0.144].map((x) => rbox(0.012, 0.1, 0.014, 0.004).translate(x, 0, 0)))), M.black, h, 0.004); }
        }
        add(body, cylZ(0.026, 0.029, 0.12, 16), M.chrome, 0.34, 0.2, 1.2); add(body, new THREE.CircleGeometry(0.021, 16), M.black, 0.34, 0.2, 1.2605, 0, 0, 0, false);
        P.tips.push(toRoot(V3(0.34, 0.2, 1.28)));
        P.axleKit = wheelieKit({ x: 0.22, y: 0.11, L: 0.8, r: 0.04, y0: -0.105, up: 0.05, k: 0.8, mat: M.chrome, tuned: true });       // (the physics' tunedBar: only on an Unhinged one, which stands up)
      }
      // inside: the orange seat, a little dash, the wheel - all in the middle
      gather(body, M.orange, (q) => { add(q, rbox(0.5, 0.12, 0.5, 0.05), M.orange, 0, 0.5, 0.15); const b = new THREE.Group(); b.position.set(0, 0.92, 0.42); b.rotation.x = 0.18; q.add(b); add(b, rbox(0.5, 0.7, 0.12, 0.05), M.orange, 0, 0, 0); add(b, rbox(0.28, 0.16, 0.09, 0.035), M.orange, 0, 0.44, 0.01);
        for (const sx of [-1, 1]) { add(b, rbox(0.09, 0.52, 0.14, 0.035), M.orange, sx * 0.205, -0.06, -0.055); add(q, rbox(0.09, 0.11, 0.46, 0.035), M.orange, sx * 0.205, 0.555, 0.13); } });
      // (white stitching down the seat, its pedestal, the floor and the boot's deck, wheel housings - the road and the tyres
      // showed through the open bottom - the shelf under the windscreen, the column, pedals and door pulls)
      gather(body, M.white, (q) => { const b = new THREE.Group(); b.position.set(0, 0.92, 0.42); b.rotation.x = 0.18; q.add(b); for (const x of [-0.1, 0.1]) { tubeAB(b, V3(x, -0.28, -0.0605), V3(x, 0.29, -0.0605), 0.0025, M.white, 5); tubeAB(q, V3(x, 0.5605, -0.05), V3(x, 0.5605, 0.3), 0.0025, M.white, 5); } }, false);
      M.carpet = new THREE.MeshStandardMaterial({ color: 0x26272b, roughness: 0.95, side: THREE.DoubleSide });
      gather(body, M.carpet, (q) => { add(q, rbox(0.78, 0.02, 2.3, 0.008), M.carpet, 0, 0.225, 0); add(q, rbox(1.4, 0.02, 1.03, 0.008), M.carpet, 0, 0.225, 0); add(q, rbox(1.3, 0.02, 0.68, 0.008), M.carpet, 0, 0.64, 0.82); add(q, rbox(1.41, 0.02, 0.54, 0.008), M.carpet, 0, 0.638, 0.77); add(q, rbox(1.41, 0.42, 0.02, 0.008), M.carpet, 0, 0.43, 0.505);
        add(q, rbox(1.18, 0.02, 0.32, 0.008), M.carpet, 0, 0.715, -1.01); add(q, rbox(0.78, 0.5, 0.02, 0.008), M.carpet, 0, 0.47, -1.12);
        // (the side trim: inside the shell from the floor, over the arches, up to the glass)
        for (const sx of [-1, 1]) { const zs = [-1.08, -1.0, -0.92, -0.85, -0.78, -0.7, -0.62, -0.55, -0.516, -0.512, -0.3, 0, 0.3, 0.512, 0.516, 0.55, 0.62, 0.7, 0.78, 0.85, 0.92, 1.0, 1.08], lo = (z) => { const d = Math.min(Math.abs(z - zF), Math.abs(z - zR)); return d < 0.336 ? RF + Math.sqrt(0.336 * 0.336 - d * d) : 0.225; }, hi = (z) => (z < -0.55 ? 0.915 + (z + 0.55) * 0.42 : 0.915), p = [];
          const at = (z, j) => sideAt(sx, lo(z) + (hi(z) - lo(z)) * j / 5, z, -0.016); for (let i = 1; i < zs.length; i++) for (let j = 0; j < 5; j++) for (const v of [at(zs[i - 1], j), at(zs[i], j), at(zs[i - 1], j + 1), at(zs[i], j), at(zs[i], j + 1), at(zs[i - 1], j + 1)]) p.push(v.x, v.y, v.z);
          const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.computeVertexNormals(); add(q, b, M.carpet, 0, 0, 0); }
        for (const sx of [-1, 1]) { const lg = new THREE.CylinderGeometry(0.336, 0.336, 0.335, 20, 1, true, 0, Math.PI); lg.rotateZ(Math.PI / 2); add(q, lg, M.carpet, sx * 0.5595, RF, zF); add(q, new THREE.CircleGeometry(0.336, 20, 0, Math.PI), M.carpet, sx * 0.392, RF, zF, 0, sx * -Math.PI / 2, 0);
          add(q, rbox(0.012, 0.09, 0.67, 0.005), M.carpet, sx * 0.386, 0.255, zF); }
        add(q, new THREE.CylinderGeometry(0.1, 0.16, 0.22, 20), M.carpet, 0, 0.34, 0.15); tubeAB(q, V3(0, 0.8, -0.78), V3(0, 0.945, -0.535), 0.028, M.carpet, 12); });
      gather(body, M.alu, (q) => { for (const [x, w] of [[0.13, 0.06], [-0.13, 0.08]]) { add(q, rbox(w, 0.09, 0.012, 0.004), M.alu, x, 0.33, -0.79, -0.5, 0, 0); tubeAB(q, V3(x, 0.35, -0.8), V3(x, 0.55, -0.88), 0.007, M.alu, 6); }
        for (const x of [-0.46, 0.46]) { add(q, new THREE.TorusGeometry(0.042, 0.005, 6, 24), M.alu, x, 0.8, -0.672, -0.3, 0, 0); for (const y of [-0.016, 0.004, 0.024]) add(q, new THREE.BoxGeometry(0.076, 0.003, 0.005), M.alu, x, 0.797 + y, -0.672 - y * 0.3); }
        for (const sx of [-1, 1]) { const p = sideAt(sx, 0.78, -0.3, -0.04), r = sideAt(sx, 0.78, -0.12, -0.04); tubeAB(q, p, r, 0.009, M.alu, 8); tubeAB(q, p, sideAt(sx, 0.78, -0.3, -0.004), 0.007, M.alu, 6); tubeAB(q, r, sideAt(sx, 0.78, -0.12, -0.004), 0.007, M.alu, 6); } });
      add(body, rbox(1.1, 0.1, 0.3, 0.04), M.black, 0, 0.78, -0.82, -0.3, 0, 0);
      for (const sx of [-1, 1]) dial(body, sx * 0.2, 0.865, -0.755, -0.5, 0.042);
      SW = steering(V3(0, 0.95, -0.52), 0.5, 0.17);
      cluster = { parent: body, pos: V3(0, 0.84, -0.78), rot: -0.5, w: 0.2, h: 0.08 };
      driver = person({ hip: V3(0, 0.56, 0.16), lean: 0.12, hands: [V3(-0.14, 0.97, -0.5), V3(0.14, 0.97, -0.5)],
        knee: { dx: 0.11, y: 0.72, z: -0.25 }, foot: { dx: 0.14, y: 0.31, z: -0.6 }, helmet: false });
      lapBelt(driver, V3(0, 0.56, 0.16), 0.56); chestBelt(driver, V3(0, 0.56, 0.16), 0.12, M.black, 0.36, false);
      P.hideCockpit.push(driver);
    };

    // ---------------------------------------------------------------- Porta Potty
    B.potty = () => {
      WF = 0.076; WR = 0.076;
      wheelStyle = { rim: 'hub', rimR: 0.07, tread: 'ribs' };
      M.potty2 = new THREE.MeshStandardMaterial({ roughness: 0.45 }); P.repaint = (c) => M.potty2.color.setHex(c).lerp(new THREE.Color(0xffffff), 0.07); P.repaint(paintHex);
      spots(0.4, 0.31, -0.65);
      const hw = 0.56, hd = 0.595, y0 = 0.36, y1 = 2.26;
      // the black base tray, walls with their moulded panels and ribs, the white door frame and roof
      add(body, rbox(1.14, 0.1, 1.21, 0.02), M.black, 0, 0.31, 0);
      gather(body, M.paint, (q) => { add(q, new THREE.BoxGeometry(2 * hw, y1 - y0, 0.04), M.paint, 0, (y0 + y1) / 2, hd - 0.02);
        for (const sx of [-1, 1]) add(q, new THREE.BoxGeometry(0.04, y1 - y0, 2 * hd - 0.04), M.paint, sx * (hw - 0.02), (y0 + y1) / 2, -0.02); });
      gather(body, M.potty2, (q) => { for (const sx of [-1, 1]) { add(q, rbox(0.012, 0.2, 0.9, 0.01), M.potty2, sx * hw, 1.95, 0); add(q, rbox(0.012, 0.36, 0.64, 0.01), M.potty2, sx * hw, 1.45, 0);
          for (let k = 0; k < 7; k++) add(q, new THREE.BoxGeometry(0.014, 0.62, 0.035), M.potty2, sx * hw, 0.78, -0.39 + k * 0.13); }
        add(q, rbox(0.64, 0.36, 0.012, 0.01), M.potty2, 0, 1.45, hd); for (let k = 0; k < 7; k++) if (Math.abs(k - 3) > 1) add(q, new THREE.BoxGeometry(0.035, 0.62, 0.014), M.potty2, -0.39 + k * 0.13, 0.78, hd); });
      for (const sx of [-1, 1]) add(body, new THREE.BoxGeometry(0.1, y1 - y0, 0.05), M.white, sx * 0.49, (y0 + y1) / 2, -hd);
      add(body, new THREE.BoxGeometry(2 * hw + 0.008, 0.2, 0.05), M.white, 0, y1 - 0.1, -hd);
      { const sh = new THREE.Shape(); sh.moveTo(-0.62, 0); sh.quadraticCurveTo(0, 0.3, 0.62, 0); sh.lineTo(0.62, -0.04); sh.lineTo(-0.62, -0.04); sh.lineTo(-0.62, 0);
        const rg = new THREE.ExtrudeGeometry(sh, { depth: 1.28, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 16 }); rg.translate(0, 0, -0.64);
        add(body, rg, M.white, 0, y1 + 0.04, 0); }
      add(body, new THREE.BoxGeometry(1.22, 0.06, 1.3), M.white, 0, y1 + 0.01, 0);
      add(body, new THREE.CylinderGeometry(0.05, 0.05, 0.26, 14), M.black, 0.28, y1 + 0.26, 0.4);     // the vent stack - the exhaust
      P.tips.push(Object.assign(toRoot(V3(0.28, y1 + 0.4, 0.4)), { dir: V3(0, 1, 0) }));
      // detail: the vent stack's cap, the moulded vent grilles high on the walls, lamps and a plate on the base tray,
      // rivets down the corners, a rear step
      gather(body, M.black, (q) => { add(q, new THREE.CylinderGeometry(0.08, 0.06, 0.05, 14), M.black, 0.28, y1 + 0.405, 0.4); add(q, new THREE.CylinderGeometry(0.06, 0.1, 0.05, 18), M.black, 0.28, y1 + 0.175, 0.4); });   // (and the flashing where it comes through the roof)
      for (const sx of [-1, 1]) {
        add(body, new THREE.PlaneGeometry(0.42, 0.1), M.mesh, sx * (hw + 0.011), 2.12, -0.2, 0, sx * Math.PI / 2, 0, false);
        add(body, rbox(0.014, 0.13, 0.46, 0.008), M.white, sx * (hw + 0.002), 2.12, -0.2);
        add(body, cylZ(0.04, 0.04, 0.03, 16), M.head, sx * 0.4, 0.31, -0.62);
        const t = add(body, rbox(0.12, 0.05, 0.02, 0.01), M.tail, sx * 0.4, 0.31, 0.615); t.castShadow = false;
      }
      gather(body, M.white, (q) => { for (const sx of [-1, 1]) for (let k = 0; k < 9; k++) for (const sz of [-1, 1]) add(q, new THREE.SphereGeometry(0.009, 6, 4), M.white, sx * (hw + 0.002), 0.5 + k * 0.2, sz * (hd - 0.04)); }, false);
      gather(body, M.chrome, (q) => { for (const sx of [-1, 1]) add(q, new THREE.TorusGeometry(0.043, 0.007, 8, 24), M.chrome, sx * 0.4, 0.31, -0.634); });
      plateAt(body, 0, 0.47, hd + 0.01, 0, 0.8);
      // (the step hangs on two brackets off the tray, with a grip strip along it; lashing rings on the tray's flanks)
      gather(body, M.steel, (q) => { add(q, rbox(0.5, 0.03, 0.14, 0.01), M.steel, 0, 0.24, hd + 0.08); for (const sx of [-1, 1]) { add(q, rbox(0.03, 0.09, 0.1, 0.008), M.steel, sx * 0.2, 0.29, hd + 0.05);
          for (const z of [-0.24, 0.24]) { add(q, rbox(0.012, 0.05, 0.07, 0.005), M.steel, sx * 0.574, 0.32, z); add(q, new THREE.TorusGeometry(0.026, 0.006, 8, 20), M.steel, sx * 0.586, 0.302, z, 0, sx * 1.25, 0); } } });
      add(body, rbox(0.46, 0.006, 0.05, 0.002), M.black, 0, 0.2575, hd + 0.11);
      // under the tray: the go-kart it stands on - two rails, the live rear axle in its bearings with the chain's sprocket
      // and the brake disc, the front beam and track rod
      gather(body, M.steel, (q) => { for (const sx of [-1, 1]) { add(q, cylZ(0.016, 0.016, 1.06, 12), M.steel, sx * 0.3, 0.245, 0); add(q, rbox(0.03, 0.14, 0.05, 0.008), M.steel, sx * 0.3, 0.18, 0.475); add(q, rbox(0.03, 0.14, 0.04, 0.008), M.steel, sx * 0.3, 0.18, -0.475); }
        add(q, cylX(0.014, 0.014, 0.88, 12), M.steel, 0, 0.13, 0.475); add(q, cylX(0.016, 0.016, 0.8, 12), M.steel, 0, 0.13, -0.475); add(q, cylX(0.007, 0.007, 0.74, 8), M.steel, 0, 0.15, -0.41); tubeAB(q, V3(0, 0.27, -0.33), V3(0, 0.15, -0.41), 0.01, M.steel, 8);
        add(q, cylX(0.075, 0.075, 0.006, 28), M.steel, 0.16, 0.13, 0.475); add(q, cylX(0.07, 0.07, 0.006, 28), M.steel, -0.2, 0.13, 0.475); });
      gather(body, M.black, (q) => { add(q, beltGeo([[0, 0.13, 0.078], [-0.17, 0.275, 0.03]].map(([z, y, r]) => [z, y, r]), 0.012, 0), M.black, 0.16, 0, 0.475, 0, -Math.PI / 2, 0); add(q, rbox(0.05, 0.07, 0.05, 0.01), M.black, -0.2, 0.2, 0.475); add(q, rbox(0.02, 0.05, 0.02, 0.004), M.black, -0.2, 0.25, 0.475); });
      { const st = new THREE.MeshStandardMaterial({ map: canvasTex(128, 96, (g, w, h) => { g.fillStyle = '#f4f4ef'; g.fillRect(0, 0, w, h); g.fillStyle = '#c81818'; g.fillRect(0, 0, w, 24);
          g.fillStyle = '#fff'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.fillText('NOTICE', w / 2, 19); g.fillStyle = '#222'; g.font = 'bold 13px sans-serif'; g.fillText('PLEASE KEEP', w / 2, 52); g.fillText('THIS UNIT CLEAN', w / 2, 74); }), roughness: 0.5 });
        add(body, new THREE.PlaneGeometry(0.24, 0.18), st, 0, 1.85, hd + 0.003, 0, 0, 0, false); }
      // the door, swung open on its left hinges
      const door = new THREE.Group(); door.position.set(-0.45, y0 + 0.02, -hd - 0.02); door.rotation.y = 1.75; body.add(door);
      add(door, new THREE.BoxGeometry(0.9, 1.78, 0.04), M.paint, 0.45, 0.89, 0);
      gather(door, M.potty2, (q) => { add(q, rbox(0.7, 0.5, 0.012, 0.01), M.potty2, 0.45, 1.3, -0.02); for (let k = 0; k < 5; k++) add(q, new THREE.BoxGeometry(0.035, 0.6, 0.014), M.potty2, 0.2 + k * 0.125, 0.5, -0.02); add(q, rbox(0.5, 0.06, 0.03, 0.01), M.potty2, 0.45, 1.66, -0.022);
        // (its inner skin: a stiffening frame and two moulded panels - that face was one bare board)
        for (const y of [0.06, 0.9, 1.72]) add(q, rbox(0.84, 0.05, 0.012, 0.006), M.potty2, 0.45, y, 0.022); for (const x of [0.055, 0.845]) add(q, rbox(0.05, 1.7, 0.012, 0.006), M.potty2, x, 0.89, 0.022);
        add(q, rbox(0.62, 0.6, 0.01, 0.006), M.potty2, 0.45, 1.31, 0.021); for (let k = 0; k < 5; k++) add(q, new THREE.BoxGeometry(0.035, 0.6, 0.012), M.potty2, 0.2 + k * 0.125, 0.48, 0.022); });
      gather(door, M.steel, (q) => { for (const y of [1.02, 1.2]) add(q, cylZ(0.008, 0.008, 0.05, 8), M.steel, 0.76, y, 0.05); tubeAB(q, V3(0.76, 1.01, 0.07), V3(0.76, 1.21, 0.07), 0.01, M.steel, 10);   // (pull handle; hinge leaves)
        for (const y of [0.25, 0.9, 1.55]) { add(q, new THREE.CylinderGeometry(0.018, 0.018, 0.12, 10), M.steel, 0, y, -0.03); add(q, rbox(0.1, 0.08, 0.008, 0.002), M.steel, 0.05, y, -0.024); } });
      add(door, new THREE.BoxGeometry(0.04, 0.1, 0.03), M.white, 0.84, 1.0, -0.03);
      add(door, new THREE.BoxGeometry(0.1, 0.04, 0.015), new THREE.MeshStandardMaterial({ color: 0x2a9a3a, roughness: 0.4 }), 0.72, 1.12, -0.03);   // VACANT
      add(door, new THREE.BoxGeometry(0.03, 0.18, 0.05), M.steel, 0.84, 0.62, 0.02);                                              // door closer
      // inside: the floor, the throne (the engine's under it), a paper roll, the steering column
      add(body, new THREE.BoxGeometry(1.06, 0.03, 1.12), M.grey, 0, 0.37, 0);
      add(body, rbox(1.04, 0.46, 0.46, 0.02), M.potty2, 0, 0.6, 0.33);
      gather(body, M.black, (q) => { add(q, new THREE.TorusGeometry(0.15, 0.035, 10, 28), M.black, 0, 0.84, 0.3, Math.PI / 2, 0, 0); add(q, rbox(0.36, 0.42, 0.03, 0.02), M.black, 0, 1.06, 0.53, 0.2, 0, 0); for (const x of [-0.08, 0.08]) add(q, rbox(0.04, 0.03, 0.07, 0.008), M.black, x, 0.845, 0.47);   // (seat, lid, its hinges)
        add(q, new THREE.CylinderGeometry(0.05, 0.05, 1.42, 16), M.black, 0.28, 1.53, 0.4); add(q, new THREE.CylinderGeometry(0.07, 0.075, 0.04, 16), M.black, 0.28, 0.845, 0.4);       // (the vent pipe, up from the tank to the stack)
        add(q, cylZ(0.035, 0.035, 0.025, 16), M.black, 0.4, 0.73, 0.095); add(q, cylX(0.011, 0.011, 0.07, 10), M.black, 0.4, 0.73, 0.075);                                              // (the engine's pull start)
        add(q, new THREE.CylinderGeometry(0.035, 0.035, 0.03, 18), M.black, -0.42, 0.843, 0.2);                                                                                       // (its fuel cap)
        for (let k = 0; k < 9; k++) add(q, rbox(0.9, 0.006, 0.022, 0.002), M.black, 0, 0.387, -0.5 + k * 0.065); });                                                                  // (grip strips over the floor)
      add(body, new THREE.PlaneGeometry(0.5, 0.16), M.mesh, 0, 0.58, 0.097, 0, Math.PI, 0, false); add(body, rbox(0.54, 0.2, 0.012, 0.006), M.black, 0, 0.58, 0.1045);                        // (the vent the engine breathes through)
      // two paper rolls on a bracket, the urinal and its waste pipe into the tank, a steel mirror, coat hooks
      gather(body, M.white, (q) => { for (const z of [-0.0, 0.13]) add(q, cylZ(0.055, 0.055, 0.105, 20), M.white, 0.45, 1.06, z);
        add(q, rbox(0.12, 0.2, 0.07, 0.02), M.white, -0.465, 1.4, -0.1); add(q, rbox(0.02, 0.36, 0.24, 0.01), M.white, 0.512, 0.98, -0.33);
        const bg = new THREE.SphereGeometry(0.11, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); add(q, bg.scale(1, 1.5, 1), M.white, 0.42, 0.95, -0.33); add(q, new THREE.TorusGeometry(0.108, 0.012, 8, 28), M.white, 0.42, 0.95, -0.33, Math.PI / 2, 0, 0);
        pipe(q, [V3(0.42, 0.8, -0.33), V3(0.44, 0.7, -0.29), V3(0.48, 0.64, -0.1), V3(0.48, 0.62, 0.12)], 0.02, M.white); });
      gather(body, M.black, (q) => { add(q, new THREE.CircleGeometry(0.1, 24), M.black, 0.42, 0.945, -0.33, -Math.PI / 2, 0, 0); add(q, rbox(0.04, 0.03, 0.04, 0.01), M.black, -0.455, 1.295, -0.1); }, false);
      gather(body, M.steel, (q) => { add(q, cylZ(0.012, 0.012, 0.28, 10), M.steel, 0.45, 1.06, 0.065); for (const z of [-0.07, 0.2]) add(q, rbox(0.085, 0.03, 0.008, 0.003), M.steel, 0.485, 1.06, z);
        add(q, rbox(0.016, 0.03, 0.2, 0.004), M.steel, -0.513, 1.7, 0.3); for (const z of [0.23, 0.3, 0.37]) tubeAB(q, V3(-0.505, 1.7, z), V3(-0.465, 1.725, z), 0.006, M.steel, 8);
        add(q, new THREE.CylinderGeometry(0.045, 0.05, 0.02, 18), M.steel, 0, 0.394, -0.3); for (const sx of [-1, 1]) tubeAB(q, V3(sx * 0.09, 0.385, -0.42), V3(0, 0.78, -0.285), 0.009, M.steel, 8);
        for (const x of [-0.15, 0.15]) { add(q, rbox(0.08, 0.1, 0.012, 0.004), M.steel, x, 0.47, -0.385, -0.35, 0, 0); tubeAB(q, V3(x, 0.385, -0.44), V3(x, 0.46, -0.392), 0.008, M.steel, 8); } });
      add(body, rbox(0.012, 0.3, 0.22, 0.004), M.chrome, -0.515, 1.74, -0.12);
      pipe(body, [V3(0, 0.38, -0.3), V3(0, 0.7, -0.3), V3(0, 1.0, -0.2)], 0.018, M.grey);
      SW = steering(V3(0, 1.02, -0.18), 0.9, 0.14);
      cluster = { parent: body, pos: V3(0, 0.95, -0.28), rot: -0.9, w: 0.1, h: 0.05 };
      driver = person({ hip: V3(0, 0.88, 0.3), lean: 0.08, hands: [V3(-0.12, 1.04, -0.16), V3(0.12, 1.04, -0.16)],
        knee: { dx: 0.12, y: 0.95, z: -0.08 }, foot: { dx: 0.15, y: 0.455, z: -0.2 }, helmet: true });
      lapBelt(driver, V3(0, 0.88, 0.3), 0.88);
    };

    // ---------------------------------------------------------------- Turbo Scooter 3000
    B.scooter = () => {
      WF = 0.08; WR = 0.09;
      wheelStyle = { rim: 'alloy5', rimR: 0.075, tread: 'ribs' };
      const BUSA = ENGINE === 'busa', V8 = ENGINE === 'v8', sy = V8 ? 0.09 : BUSA ? 0.06 : 0;       // (the seat sits a little higher over the Hayabusa)
      // front fairing with the lamp, the tiller rising from it, the low deck, the rear shell, the seat post and seat
      const nose = loft([{ z: -0.86, w: 0.12, yb: 0.12, yt: 0.34, n: 2.4 }, { z: -0.8, w: 0.24, yb: 0.08, yt: 0.44, n: 3 }, { z: -0.62, w: 0.3, yb: 0.1, yt: 0.48, n: 3.5, tw: 0.7 },
        { z: -0.44, w: 0.26, yb: 0.12, yt: 0.44, n: 3.5, tw: 0.6 }, { z: -0.38, w: 0.18, yb: 0.14, yt: 0.3, n: 3 }], { seg: 32 });
      add(body, nose, M.paint, 0, 0, 0);
      add(body, cylZ(0.04, 0.04, 0.02, 18), M.head, 0, 0.28, -0.86);
      add(body, rbox(0.44, 0.06, 0.1, 0.03), M.black, 0, 0.1, -0.86);    // bumper
      add(body, rbox(0.44, 0.05, 0.62, 0.02), M.black, 0, 0.16, -0.12);  // the deck
      const black = [], chrome = [], grey = [], amber = [], red = [];                                 // (the small parts, merged at the end)
      if (!BUSA && !V8) {
        const tub = loft([{ z: 0.12, w: 0.24, yb: 0.12, yt: 0.34, n: 3 }, { z: 0.2, w: 0.32, yb: 0.1, yt: 0.44, n: 3.5, tw: 0.75 }, { z: 0.6, w: 0.34, yb: 0.12, yt: 0.46, n: 3.5, tw: 0.75 },
          { z: 0.76, w: 0.3, yb: 0.14, yt: 0.4, n: 3 }, { z: 0.82, w: 0.2, yb: 0.18, yt: 0.32, n: 2.5 }], { seg: 32 });
        add(body, tub, M.paint, 0, 0, 0);
        // the tail lamps in their black bezels, lying on the shell's corners; the rubbing strip round its widest line; a
        // plate and two reflectors on the flat of its back; the louvres the motor breathes through; on top the charging
        // socket's cap and the freewheel lever
        for (const sx of [-1, 1]) {
          const h = hitAt(tub, V3(0, 0, -1), sx * 0.2, 0.335); black.push(onG(rbox(0.1, 0.066, 0.014, 0.006), h, 0.003)); red.push(onG(rbox(0.082, 0.048, 0.016, 0.007), h, 0.01));
          red.push(cylZ(0.019, 0.019, 0.008, 16).translate(sx * 0.13, 0.25, 0.823)); black.push(cylZ(0.024, 0.024, 0.006, 16).translate(sx * 0.13, 0.25, 0.821));
          for (let k = 0; k < 6; k++) { const v = hitAt(tub, V3(-sx, 0, 0), 0.345, 0.3 + k * 0.034); if (v) black.push(onG(rbox(0.011, 0.075, 0.008, 0.003), v, 0.001)); }
        }
        black.push(runG([[-0.2, 0.25, 0.82], [-0.3, 0.27, 0.76], [-0.34, 0.29, 0.6], [-0.32, 0.27, 0.2], [-0.24, 0.23, 0.12], [0.24, 0.23, 0.12], [0.32, 0.27, 0.2], [0.34, 0.29, 0.6], [0.3, 0.27, 0.76], [0.2, 0.25, 0.82]].map((p) => V3(...p)), 0.01, 8));
        plateAt(body, 0, 0.25, 0.834, 0, 0.55);
        { const h = hitAt(tub, V3(0, -1, 0), 0.16, 0.64), f = hitAt(tub, V3(0, -1, 0), -0.12, 0.7); black.push(onG(cylZ(0.026, 0.03, 0.014, 18), h, 0.005), onG(rbox(0.014, 0.03, 0.01, 0.003), h, 0.014));
          black.push(onG(rbox(0.03, 0.08, 0.008, 0.003), f, 0.002)); chrome.push(tubeG(f.p, f.p.clone().add(V3(0, 0.05, 0.02)), 0.006, 8)); red.push(put(new THREE.SphereGeometry(0.014, 12, 8), f.p.x, f.p.y + 0.055, f.p.z + 0.022)); }
        add(body, new THREE.CylinderGeometry(0.035, 0.035, 0.24, 14), M.alu, 0, 0.54, 0.36);   // (the seat's post, down into the shell)
      } else if (V8) {
        // The V8, bare where the rear shell was: two motorcycle fours on one crank, across the frame under the seat, a bank leaning
        // each way; the intakes down in the valley between them. The back bank's headers go straight up into one big turbo high on a
        // bracket behind the seat, the front bank's come round both sides to it; two pipes out of the back; the chain to the axle on the left
        const eg = new THREE.Group(); eg.position.set(0, 0, 0.44); body.add(eg);
        const cam = new THREE.MeshStandardMaterial({ color: 0x9a1512, roughness: 0.4, metalness: 0.3 });
        add(eg, rbox(0.46, 0.22, 0.46, 0.04), M.alu, 0, 0.24, 0.02); add(eg, rbox(0.4, 0.05, 0.36, 0.02), M.black, 0, 0.12, 0.02);        // crankcase, sump
        add(eg, cylX(0.105, 0.105, 0.05, 28), M.alu, 0.245, 0.25, 0.08); add(eg, cylX(0.08, 0.08, 0.05, 24), M.alu, -0.245, 0.27, -0.06);
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.2; chrome.push(cylX(0.006, 0.006, 0.01, 6).translate(0.274, 0.25 + Math.cos(a) * 0.09, 0.52 + Math.sin(a) * 0.09)); }
        for (const sd of [-1, 1]) {
          const cy = new THREE.Group(); cy.position.set(0, 0.32, 0.02 + sd * 0.05); cy.rotation.x = sd * 0.66; eg.add(cy);
          add(cy, rbox(0.4, 0.14, 0.15, 0.02), M.alu, 0, 0.07, 0);
          for (let k = 0; k < 4; k++) add(cy, new THREE.BoxGeometry(0.42, 0.006, 0.16), M.alu, 0, 0.03 + k * 0.026, 0);
          add(cy, rbox(0.42, 0.07, 0.17, 0.02), M.alu, 0, 0.165, 0); add(cy, rbox(0.4, 0.05, 0.15, 0.02), cam, 0, 0.222, 0);
          for (let k = 0; k < 4; k++) { const x = -0.15 + k * 0.1; add(cy, cylX(0.012, 0.012, 0.02, 8), M.chrome, x, 0.25, 0); add(cy, cylZ(0.018, 0.02, 0.05, 12), M.black, x, 0.17, -sd * 0.1); }
          const leads = []; for (let k = 0; k < 4; k++) { const x = -0.15 + k * 0.1; leads.push(pathG([V3(x, 0.25, 0), V3(x, 0.268, -sd * 0.03), V3(x * 0.95, 0.24, -sd * 0.085)], 0.005, 6, 12)); } addAll(cy, leads, M.rubber);
        }
        add(eg, rbox(0.36, 0.07, 0.1, 0.03), M.black, 0, 0.56, 0.02);                              // plenum over the valley
        // the turbo: turbine on the left of it, compressor and its filter on the right
        const tb = V3(-0.05, 0.6, 0.95), hot = M.steel;          // (nearly twice the Hayabusa's)
        add(body, new THREE.TorusGeometry(0.1, 0.055, 14, 28), hot, tb.x, tb.y, tb.z, 0, Math.PI / 2, 0); add(body, cylX(0.095, 0.095, 0.05, 24), hot, tb.x, tb.y, tb.z); add(body, cylX(0.062, 0.062, 0.12, 22), hot, tb.x + 0.07, tb.y, tb.z);
        add(body, new THREE.TorusGeometry(0.102, 0.05, 14, 28), M.alu, tb.x + 0.16, tb.y, tb.z, 0, Math.PI / 2, 0); add(body, cylX(0.095, 0.095, 0.075, 26), M.alu, tb.x + 0.175, tb.y, tb.z);
        add(body, cylX(0.075, 0.105, 0.15, 24), new THREE.MeshStandardMaterial({ color: 0x8a1010, roughness: 0.6 }), tb.x + 0.285, tb.y, tb.z); add(body, cylX(0.07, 0.07, 0.014, 22), M.chrome, tb.x + 0.366, tb.y, tb.z);
        for (let k = 0; k < 4; k++) { const x = -0.15 + k * 0.1; pipe(body, [V3(x, 0.45, 0.66), V3(x, 0.44, 0.74), V3(x * 0.55 - 0.01, 0.42, 0.81), V3(tb.x + (k - 1.5) * 0.016, tb.y - 0.11, tb.z - 0.03)], 0.018, hot, 10); }
        for (const sx of [-1, 1]) {
          for (const x of [0.15, 0.05]) pipe(body, [V3(sx * x, 0.45, 0.26), V3(sx * x, 0.41, 0.17), V3(sx * 0.21, 0.34, 0.15), V3(sx * 0.262, 0.3, 0.28)], 0.016, hot, 10);
          pipe(body, [V3(sx * 0.262, 0.3, 0.28), V3(sx * 0.29, 0.3, 0.45), V3(sx * 0.25, 0.38, 0.72), V3(sx * 0.1 + tb.x * 0.5, 0.43, 0.86), V3(tb.x, tb.y - 0.11, tb.z)], 0.024, hot, 18);
          pipe(body, [V3(tb.x - 0.05, tb.y - 0.06, tb.z + 0.02), V3(sx * 0.1 - 0.05, 0.45, 1.03), V3(sx * 0.15, 0.31, 1.02), V3(sx * 0.15, 0.24, 1.04)], 0.032, hot, 14);
          add(body, tipG(0.042, 0.042, 0.08), M.chrome, sx * 0.15, 0.24, 1.06); P.tips.push(toRoot(V3(sx * 0.15, 0.24, 1.1)));
        }
        const cp = [V3(tb.x + 0.16, tb.y + 0.12, tb.z - 0.01), V3(0.2, 0.735, 0.82), V3(0.31, 0.66, 0.62), V3(0.24, 0.57, 0.47), V3(0.16, 0.56, 0.46)];
        pipe(body, cp, 0.036, M.alu, 18);
        { const c = new THREE.CatmullRomCurve3(cp); for (const t of [0.35, 0.72]) { const p = c.getPoint(t), u = c.getTangent(t); black.push(tubeG(p.clone().addScaledVector(u, -0.03), p.clone().addScaledVector(u, 0.03), 0.042, 16)); for (const s of [-0.022, 0.022]) chrome.push(tubeG(p.clone().addScaledVector(u, s - 0.004), p.clone().addScaledVector(u, s + 0.004), 0.044, 16)); } }
        chrome.push(pathG([V3(tb.x + 0.05, tb.y + 0.05, tb.z), V3(0.06, 0.6, 0.8), V3(0.24, 0.5, 0.68), V3(0.235, 0.34, 0.56)], 0.006, 6, 18));          // (its oil feed)
        // the chain and its guard, the subframe, the rear bar and its lamps, as on the Hayabusa one
        add(body, rbox(0.02, 0.1, 0.26, 0.02), M.black, -0.28, 0.2, 0.56); add(body, cylX(0.07, 0.07, 0.008, 24), M.steel, -0.295, RR, zR);
        for (const sx of [-1, 1]) {
          pipe(body, [V3(sx * 0.21, 0.18, 0.1), V3(sx * 0.235, 0.62 + sy, 0.1), V3(sx * 0.235, 0.64 + sy, 0.6), V3(sx * 0.23, 0.36, 0.94)], 0.017, M.black, 8);
          tubeAB(body, V3(sx * 0.23, 0.36, 0.94), V3(sx * 0.22, 0.2, 0.7), 0.014, M.black); tubeAB(body, V3(sx * 0.234, 0.5, 0.78), V3(tb.x + sx * 0.09, tb.y - 0.09, tb.z), 0.01, M.black);
          const t = add(body, rbox(0.08, 0.05, 0.02, 0.01), M.tail, sx * 0.17, 0.37, 0.965); t.castShadow = false; red.push(cylZ(0.016, 0.016, 0.008, 14).translate(sx * 0.236, 0.37, 0.968));
        }
        add(body, rbox(0.52, 0.05, 0.03, 0.01), M.black, 0, 0.37, 0.95); plateAt(body, 0, 0.3, 0.973, 0, 0.55);
      } else {
        // The turbo Hayabusa, bare where the rear shell was: crank across the frame under the seat, the cylinders
        // leaning back, the exhaust side facing the rear - four headers into the turbo on the right-hand corner, its
        // downpipe out the back, a pod filter on the compressor and the charge pipe forward to the plenum under the
        // seat; the chain to the axle on the left; a tube subframe carrying the seat and a rear bar with the lamps
        const eg = new THREE.Group(); eg.position.set(0, 0, 0.46); body.add(eg);
        const cam = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.35, metalness: 0.6 });
        add(eg, rbox(0.44, 0.22, 0.42, 0.04), M.alu, 0, 0.25, 0);                                 // crankcase + gearbox
        add(eg, cylX(0.1, 0.1, 0.05, 28), M.alu, 0.235, 0.26, 0.04); add(eg, cylX(0.075, 0.075, 0.05, 24), M.alu, -0.235, 0.28, -0.06);   // clutch / alternator covers
        const cy = new THREE.Group(); cy.position.set(0, 0.34, 0.04); cy.rotation.x = 0.32; eg.add(cy);
        add(cy, rbox(0.38, 0.16, 0.17, 0.02), M.alu, 0, 0.08, 0);                                  // cylinder block
        for (let k = 0; k < 5; k++) add(cy, new THREE.BoxGeometry(0.4, 0.006, 0.18), M.alu, 0, 0.03 + k * 0.025, 0);   // fins
        add(cy, rbox(0.4, 0.09, 0.2, 0.02), M.alu, 0, 0.2, 0);                                     // head
        add(cy, rbox(0.38, 0.05, 0.18, 0.02), cam, 0, 0.27, 0);                                    // cam cover
        for (let k = 0; k < 4; k++) add(cy, cylX(0.012, 0.012, 0.02, 8), M.chrome, -0.15 + k * 0.1, 0.3, 0);
        add(cy, rbox(0.36, 0.08, 0.1, 0.02), M.black, 0, 0.2, -0.15);                              // throttle bodies / plenum (front)
        // headers from the four ports at the back of the head, down and round into the turbo
        const tb = V3(0.26, 0.4, 0.84);
        for (let k = 0; k < 4; k++) {
          const x = -0.15 + k * 0.1;
          pipe(body, [V3(x, 0.61, 0.62), V3(x, 0.58, 0.72), V3(x * 0.6 + 0.04, 0.44, 0.8), V3(0.14 + k * 0.012, 0.36, 0.86), V3(tb.x - 0.07, tb.y - 0.02, tb.z)], 0.017, M.steel, 8);
        }
        add(body, new THREE.TorusGeometry(0.055, 0.03, 10, 20), M.steel, tb.x, tb.y, tb.z, 0, Math.PI / 2, 0);   // turbine housing
        add(body, cylX(0.07, 0.07, 0.04, 22), M.alu, tb.x + 0.07, tb.y, tb.z);                                  // compressor
        add(body, cylX(0.04, 0.055, 0.1, 18), new THREE.MeshStandardMaterial({ color: 0x8a1010, roughness: 0.6 }), tb.x + 0.15, tb.y, tb.z);   // pod filter
        pipe(body, [V3(tb.x, tb.y - 0.05, tb.z + 0.02), V3(tb.x, 0.26, tb.z + 0.08), V3(tb.x, 0.24, 0.98)], 0.03, M.steel, 12);             // downpipe
        add(body, tipG(0.036, 0.036, 0.06), M.chrome, tb.x, 0.24, 0.99);
        P.tips.push(toRoot(V3(tb.x, 0.24, 1.03)));
        pipe(body, [V3(tb.x + 0.07, tb.y + 0.07, tb.z), V3(0.3, 0.55, 0.6), V3(0.27, 0.592, 0.455), V3(0.15, 0.58, 0.418)], 0.025, M.alu, 10);   // charge pipe, into the plenum's end
        // the chain and its guard on the left, the subframe, the rear bar with the lamps
        add(body, rbox(0.02, 0.1, 0.26, 0.02), M.black, -0.27, 0.2, 0.56);
        add(body, cylX(0.07, 0.07, 0.008, 24), M.steel, -0.285, RR, zR);
        for (const sx of [-1, 1]) {
          pipe(body, [V3(sx * 0.21, 0.18, 0.12), V3(sx * 0.22, 0.62 + sy, 0.12), V3(sx * 0.22, 0.64 + sy, 0.6), V3(sx * 0.22, 0.36, 0.92)], 0.016, M.black, 8);
          tubeAB(body, V3(sx * 0.22, 0.36, 0.92), V3(sx * 0.22, 0.2, 0.7), 0.014, M.black);
          const t = add(body, rbox(0.08, 0.05, 0.02, 0.01), M.tail, sx * 0.16, 0.38, 0.935); t.castShadow = false;
        }
        add(body, rbox(0.5, 0.05, 0.03, 0.01), M.black, 0, 0.38, 0.92);
        // the plate on two tabs under the bar and the reflectors on the bar's ends; the covers' bolts, the plug leads down
        // to the coils on the plenum, silicone couplers and their clamps on the charge pipe, the turbo's braided oil feed
        // and the oil filter on the front of the crankcase
        plateAt(body, 0, 0.305, 0.943, 0, 0.55);
        for (const sx of [-1, 1]) { black.push(rbox(0.02, 0.1, 0.006, 0.002).translate(sx * 0.06, 0.34, 0.929)); red.push(cylZ(0.016, 0.016, 0.008, 14).translate(sx * 0.226, 0.38, 0.938)); }
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.2; chrome.push(cylX(0.006, 0.006, 0.01, 6).translate(0.263, 0.26 + Math.cos(a) * 0.086, 0.5 + Math.sin(a) * 0.086)); if (k & 1) chrome.push(cylX(0.006, 0.006, 0.01, 6).translate(-0.263, 0.28 + Math.cos(a) * 0.062, 0.4 + Math.sin(a) * 0.062)); }
        const leads = []; for (let k = 0; k < 4; k++) { const x = -0.15 + k * 0.1; leads.push(cylX(0.013, 0.013, 0.03, 8).rotateZ(Math.PI / 2).translate(x, 0.31, 0), pathG([V3(x, 0.32, 0), V3(x, 0.345, -0.05), V3(x * 0.95, 0.3, -0.12), V3(x * 0.9, 0.23, -0.15)], 0.0055, 6, 10)); }
        leads.push(rbox(0.32, 0.025, 0.05, 0.008).translate(0, 0.245, -0.15)); addAll(cy, leads, M.rubber);
        // (each coupler along the pipe's own line where it sits, a straight stretch of it)
        const cp = new THREE.CatmullRomCurve3([V3(tb.x + 0.07, tb.y + 0.07, tb.z), V3(0.3, 0.55, 0.6), V3(0.27, 0.592, 0.455), V3(0.15, 0.58, 0.418)]);
        for (const t of [0.36, 0.62]) { const p = cp.getPoint(t), u = cp.getTangent(t); black.push(tubeG(p.clone().addScaledVector(u, -0.04), p.clone().addScaledVector(u, 0.04), 0.031, 16)); for (const s of [-0.03, 0.03]) chrome.push(tubeG(p.clone().addScaledVector(u, s - 0.005), p.clone().addScaledVector(u, s + 0.005), 0.033, 16)); }
        chrome.push(pathG([V3(tb.x, tb.y + 0.05, tb.z), V3(0.24, 0.5, 0.78), V3(0.265, 0.46, 0.66), V3(0.225, 0.37, 0.6)], 0.006, 6, 18));
        black.push(cylZ(0.042, 0.042, 0.075, 18).translate(-0.1, 0.24, 0.225));
      }
      add(body, rbox(0.5, 0.12, 0.48, 0.05), M.seat, 0, 0.7 + sy, 0.34);
      add(body, rbox(0.48, 0.62, 0.12, 0.05), M.seat, 0, 1.06 + sy, 0.58, 0.12, 0, 0);
      add(body, rbox(0.3, 0.18, 0.1, 0.04), M.seat, 0, 1.46 + sy, 0.63, 0.12, 0, 0);
      for (const sx of [-1, 1]) { add(body, rbox(0.07, 0.05, 0.38, 0.02), M.seat, sx * 0.29, 0.92 + sy, 0.28); tubeAB(body, V3(sx * 0.27, 0.72 + sy, 0.45), V3(sx * 0.29, 0.9 + sy, 0.45), 0.014, M.black); }
      // the wide-track kit: stub axles out to the wheels and mudguards over the rears; and a stabiliser caster on an arm
      // out each side beside the seat (they clear the ground by 3 cm and catch it when it leans)
      for (const sx of [-1, 1]) {
        tubeAB(body, V3(sx * 0.22, RF, zF), V3(sx * (trackF / 2 - 0.05), RF, zF), 0.02, M.steel);
        tubeAB(body, V3(sx * 0.2, RR, zR), V3(sx * (trackR / 2 - 0.05), RR, zR), 0.022, M.steel);
        add(body, arcGeo(zR, RR, 0.15, 0.162, 0.25, Math.PI - 0.1, 0.12), M.black, sx * trackR / 2 - 0.06, 0, 0);
        // (the guard's stay ends in the guard's inner edge - it ended inside the tyre's outline, into its sidewall)
        tubeAB(body, V3(sx * (trackR / 2 - 0.055), RR + 0.112, zR + 0.11), V3(sx * 0.2, 0.3, zR + 0.05), 0.01, M.black);
        const ox = sx * 0.74, oz = 0.06;
        tubeAB(body, V3(sx * 0.19, 0.2, oz - 0.08), V3(ox, 0.18, oz), 0.017, M.steel);
        tubeAB(body, V3(sx * 0.19, 0.2, oz + 0.1), V3(ox, 0.18, oz), 0.013, M.steel);
        add(body, new THREE.CylinderGeometry(0.02, 0.02, 0.05, 12), M.black, ox, 0.18, oz);
        for (const dx of [-0.022, 0.022]) tubeAB(body, V3(ox + dx, 0.17, oz), V3(ox + dx, 0.08, oz + 0.03), 0.006, M.steel);
        add(body, cylX(0.05, 0.05, 0.03, 18), M.rubber, ox, 0.08, oz + 0.03);
        add(body, cylX(0.022, 0.022, 0.034, 12), M.alu, ox, 0.08, oz + 0.03);
      }
      // tiller, console, handlebar, mirrors
      tubeAB(body, V3(0, 0.44, -0.56), V3(0, 0.92, -0.4), 0.04, M.paint);
      add(body, rbox(0.22, 0.12, 0.14, 0.04), M.paint, 0, 0.96, -0.38, -0.5, 0, 0);
      for (const sx of [-1, 1]) {
        tubeAB(body, V3(sx * 0.1, 0.98, -0.34), V3(sx * 0.2, 1.0, -0.28), 0.014, M.black);
        tubeAB(body, V3(sx * 0.08, 1.02, -0.4), V3(sx * 0.2, 1.18, -0.44), 0.008, M.black);
        add(body, rbox(0.08, 0.1, 0.02, 0.01), M.chrome, sx * 0.21, 1.2, -0.44);
        black.push(rbox(0.098, 0.118, 0.026, 0.012).translate(sx * 0.21, 1.2, -0.451));                    // (its black shell)
      }
      // detail: the lamp's chrome bezel under its little hood, the amber indicators on the fairing's shoulders, the rubbing
      // strip round it, the tiller's rubber boot, its tilt lever and the cables down it
      chrome.push(new THREE.TorusGeometry(0.044, 0.008, 8, 28).translate(0, 0.28, -0.87));
      { const hs = new THREE.Shape(); hs.absarc(0, 0, 0.057, 0.25, Math.PI - 0.25, false); hs.absarc(0, 0, 0.049, Math.PI - 0.25, 0.25, true); black.push(new THREE.ExtrudeGeometry(hs, { depth: 0.045, bevelEnabled: false, curveSegments: 16 }).translate(0, 0.28, -0.9)); }
      for (const sx of [-1, 1]) { const h = hitAt(nose, V3(0, 0, 1), sx * 0.175, 0.32); black.push(onG(rbox(0.082, 0.044, 0.014, 0.006), h, 0.002)); amber.push(onG(rbox(0.068, 0.03, 0.016, 0.007), h, 0.008)); }
      black.push(runG([[-0.18, 0.22, -0.38], [-0.26, 0.28, -0.44], [-0.3, 0.29, -0.62], [-0.24, 0.26, -0.8], [-0.12, 0.21, -0.86], [0.12, 0.21, -0.86], [0.24, 0.26, -0.8], [0.3, 0.29, -0.62], [0.26, 0.28, -0.44], [0.18, 0.22, -0.38]].map((p) => V3(...p)), 0.01, 8));
      const til = (t, dx, dz) => V3(dx || 0, 0.44 + 0.48 * t, -0.56 + 0.16 * t).add(V3(0, -(dz || 0) * 0.316, (dz || 0) * 0.949)), tilt = Math.atan2(0.16, 0.48);
      black.push(put(new THREE.LatheGeometry([[0.075, 0], [0.07, 0.012], [0.058, 0.02], [0.066, 0.032], [0.054, 0.042], [0.061, 0.054], [0.05, 0.064], [0.055, 0.076], [0.041, 0.086]].map(([r, y]) => new THREE.Vector2(r, y)), 20), ...til(0.04).toArray(), tilt, 0, 0));
      black.push(tubeG(til(0.5, -0.05), til(0.5, 0.05), 0.013, 12)); chrome.push(tubeG(til(0.5, 0.05), til(0.62, 0.075, 0.03), 0.006, 8)); black.push(put(new THREE.SphereGeometry(0.014, 12, 8), ...til(0.63, 0.077, 0.033).toArray()));
      for (const sx of [-1, 1]) black.push(pathG([til(0.95, sx * 0.03, -0.045), til(0.7, sx * 0.022, -0.047), til(0.35, sx * 0.02, -0.046), til(0.12, sx * 0.018, -0.058)], 0.0055, 6, 14));
      // the console's face towards the rider: the display in its surround, under it the speed dial, the key and the
      // buttons; rubber grips with their flanges, the thumb paddles under them, the brake lever and its cable
      { const cg = new THREE.Group(); cg.position.set(0, 0.96, -0.38); cg.rotation.x = -0.5; body.add(cg);
        const kn = [rbox(0.19, 0.105, 0.014, 0.006).translate(0, 0, 0.068), cylZ(0.015, 0.017, 0.016, 16).translate(-0.065, -0.034, 0.08), rbox(0.02, 0.022, 0.012, 0.004).translate(0.005, -0.034, 0.088)];
        addAll(cg, kn, M.black); addAll(cg, [cylZ(0.009, 0.009, 0.008, 14).translate(0.005, -0.034, 0.078), rbox(0.003, 0.012, 0.005, 0.001).translate(-0.065, -0.028, 0.089)], M.chrome);
        addAll(cg, [0, 1, 2].map((k) => cylZ(0.007, 0.007, 0.008, 12).translate(0.038 + k * 0.022, -0.034, 0.077)), M.amber); }
      for (const sx of [-1, 1]) {
        const a = V3(sx * 0.1, 0.98, -0.34), u = V3(sx * 0.1, 0.02, 0.06).normalize(), at = (d) => a.clone().addScaledVector(u, d);
        black.push(tubeG(at(0.05), at(0.185), 0.019, 12), tubeG(at(0.046), at(0.052), 0.028, 14), tubeG(at(0.18), at(0.188), 0.023, 14));
        black.push(put(rbox(0.09, 0.008, 0.03, 0.003), sx * 0.15, 0.957, -0.293, 0.3, -sx * 0.54, sx * 0.17));
      }
      chrome.push(pathG([V3(-0.1, 0.975, -0.365), V3(-0.15, 0.985, -0.372), V3(-0.2, 0.99, -0.35), V3(-0.255, 0.998, -0.315)], 0.0055, 6, 14)); black.push(rbox(0.03, 0.026, 0.035, 0.008).translate(-0.108, 0.975, -0.36));
      // the deck's ribbed mat; the seat's swivel plate and its lever; welts round the cushion's and the backrest's edges,
      // the backrest stitched across in flutes; a nylon pouch on its back, a reflective strip over it, and the tall orange
      // safety flag's whip in a socket strapped up its side
      grey.push(rbox(0.4, 0.008, 0.46, 0.003).translate(0, 0.187, -0.12)); for (let k = 0; k < 11; k++) grey.push(rbox(0.35, 0.006, 0.014, 0.002).translate(0, 0.193, -0.32 + k * 0.04));
      const sy1 = 0.7 + sy; black.push(rbox(0.3, 0.014, 0.3, 0.004).translate(0, sy1 - 0.064, 0.35)); chrome.push(pathG([V3(0.12, sy1 - 0.068, 0.25), V3(0.22, sy1 - 0.075, 0.22), V3(0.3, sy1 - 0.07, 0.2)], 0.006, 6, 10)); black.push(put(new THREE.SphereGeometry(0.015, 12, 8), 0.305, sy1 - 0.07, 0.198));
      const rr = (hw, hh, z, r) => { const p = []; for (const [x, y] of [[-hw + 0.02, -hh], [hw - 0.02, -hh], [hw, -hh + 0.02], [hw, hh - 0.02], [hw - 0.02, hh], [-hw + 0.02, hh], [-hw, hh - 0.02], [-hw, -hh + 0.02]]) p.push(V3(x, y, z)); return pathG(p, r, 6, 64, true); };
      for (const sx of [-1, 1]) black.push(put(rbox(0.012, 0.2, 0.05, 0.005), sx * 0.248, sy1 + 0.1, 0.555, 0.12));   // (the plates the back is hinged on, bolted to the cushion's sides)
      grey.push(put(rr(0.205, 0.195, 0.061, 0.005), 0, sy1, 0.34, -Math.PI / 2));
      { const bkM = new THREE.Matrix4().compose(V3(0, 1.06 + sy, 0.58), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0, 0)), V3(1, 1, 1)), on = (g) => g.applyMatrix4(bkM);
        grey.push(on(rr(0.195, 0.265, 0.061, 0.005)), on(rr(0.195, 0.265, -0.061, 0.005))); for (let k = 0; k < 6; k++) grey.push(on(tubeG(V3(-0.19, -0.19 + k * 0.075, -0.0605), V3(0.19, -0.19 + k * 0.075, -0.0605), 0.003, 5)));
        const nyl = [on(rbox(0.32, 0.24, 0.036, 0.014).translate(0, -0.1, 0.074)), on(rbox(0.33, 0.1, 0.02, 0.008).translate(0, 0.0, 0.088))]; addAll(body, nyl, new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.9 }));
        chrome.push(on(rbox(0.036, 0.03, 0.01, 0.003).translate(0, -0.045, 0.1)));
        add(body, on(rbox(0.34, 0.034, 0.006, 0.002).translate(0, 0.165, 0.062)), new THREE.MeshStandardMaterial({ color: 0xe9e4d2, roughness: 0.35, emissive: 0x34322a }), 0, 0, 0, 0, 0, 0, false);
        const w0 = V3(-0.215, -0.2, 0.074), w1 = V3(-0.215, 0.92, 0.09); black.push(on(tubeG(w0, w0.clone().lerp(w1, 0.17), 0.013, 12)), on(rbox(0.05, 0.02, 0.03, 0.004).translate(-0.208, -0.17, 0.062)), on(rbox(0.05, 0.02, 0.03, 0.004).translate(-0.208, -0.05, 0.062)));
        add(body, on(tubeG(w0, w1, 0.0055, 8)), new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.4 }), 0, 0, 0);
        // (the flag streams back from its sleeve, a ripple in it)
        const fg = new THREE.PlaneGeometry(0.34, 0.24, 12, 4); { const p = fg.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.34 + 0.5; p.setXYZ(i, Math.sin(u * 7.5) * 0.022 * u, p.getY(i) * (1 - u) + 0.79, u * 0.34); } fg.computeVertexNormals(); }
        add(body, on(fg.translate(-0.215, 0, 0.09)), new THREE.MeshStandardMaterial({ color: 0xff6a10, emissive: 0x401000, roughness: 0.6, side: THREE.DoubleSide }), 0, 0, 0, 0, 0, 0, false); }
      // the basket
      const bk = new THREE.Group(); bk.position.set(0, 0.62, -0.9); body.add(bk);
      add(bk, new THREE.BoxGeometry(0.4, 0.02, 0.3), M.black, 0, -0.13, 0);
      for (const sx of [-1, 1]) add(bk, new THREE.BoxGeometry(0.015, 0.26, 0.3), M.mesh, sx * 0.2, 0, 0);
      for (const sz of [-1, 1]) add(bk, new THREE.BoxGeometry(0.4, 0.26, 0.015), M.mesh, 0, 0, sz * 0.15);
      tubeAB(body, V3(0, 0.46, -0.72), V3(0, 0.5, -0.82), 0.02, M.black);
      // (its rolled rim and base wires, and the two arms that hang it from a collar on the tiller)
      for (const [y, r] of [[0.75, 0.0085], [0.49, 0.007], [0.66, 0.0045], [0.575, 0.0045]]) black.push(pathG([[-0.2, -1.05], [-0.19, -1.056], [0.19, -1.056], [0.2, -1.05], [0.207, -1.04], [0.207, -0.76], [0.2, -0.75], [0.19, -0.744], [-0.19, -0.744], [-0.2, -0.75], [-0.207, -0.76], [-0.207, -1.04]].map(([x, z]) => V3(x, y, z)), r, 6, 96, true));
      black.push(tubeG(til(0.36), til(0.44), 0.049, 18)); for (const sx of [-1, 1]) black.push(tubeG(til(0.4, sx * 0.03), V3(sx * 0.08, 0.66, -0.742), 0.009, 8));
      // the anti-tip wheels at the back
      for (const sx of [-1, 1]) { tubeAB(body, V3(sx * 0.16, 0.2, 0.7), V3(sx * 0.18, 0.1, 0.87), 0.012, M.black); add(body, cylX(0.04, 0.04, 0.03, 14), M.rubber, sx * 0.18, 0.08, 0.87); }
      SW = { colG: new THREE.Group(), sw: new THREE.Group() }; model.add(SW.colG); SW.colG.add(SW.sw);
      addAll(body, black, M.black, true); addAll(body, chrome, M.chrome); addAll(body, grey, M.grey); addAll(body, amber, M.amber); addAll(body, red, M.tail);
      cluster = { parent: body, pos: V3(0, 0.96 + 0.016 * 0.878 + 0.0765 * 0.479, -0.382 - 0.016 * 0.479 + 0.0765 * 0.878), rot: -0.5, w: 0.12, h: 0.06 };   // (on the console's face)
      if (!BUSA && !V8) P.tips.push(toRoot(V3(0, 0.2, 0.85)));
      spots(0.05, 0.28, -0.9);
      driver = person({ hip: V3(0, 0.78 + sy, 0.33), lean: 0.1, hands: [V3(-0.2, 1.0, -0.28), V3(0.2, 1.0, -0.28)],
        knee: { dx: 0.12, y: 0.84 + sy * 0.6, z: -0.08 }, foot: { dx: 0.14, y: 0.22, z: -0.26 } });
    };

    // ---------------------------------------------------------------- Razors Edge
    // (small parts as geometries, placed, then merged into one mesh a material: put - moved and turned as add() would;
    // tubeG - a rod from a to b; pathG - a rod bent through points; onG - laid on a surface hit as onSurf would)
    const put = (g, x, y, z, rx, ry, rz) => g.applyMatrix4(new THREE.Matrix4().compose(V3(x || 0, y || 0, z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), V3(1, 1, 1)));
    const tubeG = (a, b, r, seg) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg || 6); return g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1))); };
    const pathG = (pts, r, seg, n, closed) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, !!closed, 'centripetal'), n || pts.length * 5, r, seg || 6, !!closed);
    // (straight runs between the points, a ball at each joint: a strip along a panel's edge)
    const runG = (pts, r, seg) => { const l = []; pts.forEach((p, i) => { if (i) l.push(tubeG(pts[i - 1], p, r, seg)); if (i && i < pts.length - 1) l.push(put(new THREE.SphereGeometry(r, seg || 6, 4), p.x, p.y, p.z)); }); return mergeGeos(l); };
    const onG = (g, h, off, up, spin) => { const o = onSurf(new THREE.Group(), new THREE.Object3D(), null, h, off, up, spin); o.updateMatrix(); return g.applyMatrix4(o.matrix); };
    // (an exhaust's end with a wall to it, r0 at the back, r1 at the front: an open cylinder shows only the outside, so from
    // behind it was half a ring)
    const tipG = (r0, r1, len) => new THREE.LatheGeometry([[r1 - 0.004, 0], [r1, 0], [r0, len], [r0 - 0.004, len], [r1 - 0.004, 0.002]].map(([r, y]) => new THREE.Vector2(r, y - len / 2)), 22).rotateX(Math.PI / 2);
    const addAll = (parent, list, mat, cast) => add(parent, mergeGeos(list), mat, 0, 0, 0, 0, 0, 0, !!cast);
    // (a neon glow round each edge: a camera-facing ribbon, brightest on the line and fading out smoothly to its sides
    // and round its ends - soft, not a see-through tube)
    function glowEdges(edges, w, hex) {
      const pos = [], sd = [], al = [], ax = [], ln = [], idx = [];
      for (const [A, Bv] of edges) {
        const d = Bv.clone().sub(A), L = d.length(); d.normalize();
        const b = pos.length / 3;
        for (const [e, s] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { const P = e ? Bv : A; pos.push(P.x, P.y, P.z); sd.push(s); al.push(e ? L : 0); ax.push(d.x, d.y, d.z); ln.push(L); }
        idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(sd, 1));
      g.setAttribute('aAlong', new THREE.Float32BufferAttribute(al, 1)); g.setAttribute('aAxis', new THREE.Float32BufferAttribute(ax, 3)); g.setAttribute('aLen', new THREE.Float32BufferAttribute(ln, 1));
      g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 4);
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(hex) }, uW: { value: w }, uI: { value: 1 } },
        vertexShader: `attribute float aSide; attribute float aAlong; attribute vec3 aAxis; attribute float aLen;
          uniform float uW; varying vec2 vQ; varying float vLen;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vec3 ax = normalize(mat3(modelMatrix) * aAxis), vd = normalize(cameraPosition - wp.xyz);
            vec3 s = cross(ax, vd); float sl = length(s); s = sl > 1e-4 ? s / sl : vec3(0.0, 1.0, 0.0);
            float ed = aAlong > 0.5 * aLen ? 1.0 : -1.0;
            wp.xyz += s * aSide * uW + ax * ed * uW;
            vQ = vec2(aSide, aAlong + ed * uW); vLen = aLen;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: `uniform vec3 uColor; uniform float uW; uniform float uI; varying vec2 vQ; varying float vLen;
          void main() {
            float da = max(0.0, max(-vQ.y, vQ.y - vLen)) / uW, d = length(vec2(vQ.x, da));
            float a = (exp(-d * d * 9.0) * 0.8 + exp(-d * d * 2.5) * 0.35) * uI;
            gl_FragColor = vec4(uColor, a);
            #include <colorspace_fragment>
          }`,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.castShadow = false; m.receiveShadow = false;
      body.add(m); return mat;
    }
    B.razor = () => {
      WF = 0.215; WR = 0.215;
      wheelStyle = { rim: 'cart', rimR: 0.1, tread: 'road' };
      // The faceted wedge, as in the game: a knife-edge prow, the long diagonal crease from the front corner up to the
      // tail, a flat roof. Right side (the left mirrors it): A prow top (centre), Bc front-bottom corner, C shoulder,
      // E tail top, F tail bottom. All of it black glass (from outside, black as a phone screen)
      // (the front corner at 0.75, out past the front tyres: at 0.66 their outer shoulders came 2 cm out through the side
      // facets standing still and 11 cm at lock - now clear at rest, 4 cm at full lock, inside the body's 0.8 half-width)
      const A = [0, 0.62, -2.44], Bc = [0.75, 0.24, -1.95], Cs = [0.6, 1.22, 0.3], E = [0.66, 1.08, 2.36], F = [0.78, 0.3, 2.28];
      const mir = (p) => [-p[0], p[1], p[2]];
      const v = [A, Bc, Cs, E, F, mir(Bc), mir(Cs), mir(E), mir(F)];   // 0 A, 1-4 right, 5-8 left
      const Fc = [[0, 5, 1],                     // the front face under the prow
        [0, 1, 2], [1, 3, 2], [1, 4, 3],        // right: front facet, upper facet, lower facet
        [0, 6, 5], [5, 6, 7], [5, 7, 8],        // left
        [0, 2, 6], [2, 3, 7, 6],                // hood, roof
        [3, 4, 8, 7], [1, 5, 8, 4]];            // tail, floor
      M.smoke = new THREE.MeshPhysicalMaterial({ color: 0x020203, roughness: 0.1, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.05, envMapIntensity: 0.45, side: THREE.DoubleSide });
      const shell = add(body, facesGeo(v, Fc), M.smoke, 0, 0, 0); shell.castShadow = true;
      // the graveyard on each flank's lower facet: tombstones, crosses and dead trees along the bottom edge - a matte
      // charcoal decal on the gloss black, so it shows as the light catches it
      const gy = canvasTex(1024, 256, (g, w, h) => {
        g.clearRect(0, 0, w, h); g.fillStyle = '#ffffff';
        g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * 0.8 + Math.sin(x * 0.02) * 8); g.lineTo(w, h); g.fill();
        const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
        for (let k = 0; k < 30; k++) {
          const x = 40 + rnd() * (w - 80), bh = 20 + rnd() * 30, y0 = h * 0.82;
          if (rnd() < 0.5) { g.fillRect(x - 9, y0 - bh, 18, bh); g.beginPath(); g.arc(x, y0 - bh, 9, Math.PI, 0); g.fill(); }
          else { g.fillRect(x - 2.5, y0 - bh - 10, 5, bh + 10); g.fillRect(x - 10, y0 - bh - 2, 20, 5); }
        }
        g.strokeStyle = '#ffffff';
        for (const tx of [170, 560, 880]) {
          g.lineWidth = 8; g.beginPath(); g.moveTo(tx, h * 0.82); g.lineTo(tx + 6, h * 0.34); g.stroke();
          g.lineWidth = 3.5; for (let b = 0; b < 6; b++) { const y = h * (0.38 + b * 0.06), d = (b & 1 ? 1 : -1) * (30 + rnd() * 30); g.beginPath(); g.moveTo(tx + 5, y); g.quadraticCurveTo(tx + d * 0.5, y - 20, tx + d, y - 30 - rnd() * 20); g.stroke(); }
        }
        g.beginPath(); g.arc(w * 0.72, h * 0.22, 22, 0, 7); g.fill();          // the moon
      });
      gy.wrapS = gy.wrapT = THREE.ClampToEdgeWrapping;
      const dec = new THREE.MeshStandardMaterial({ color: 0x2a2a2f, alphaMap: gy, transparent: true, roughness: 0.85, metalness: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
      for (const sx of [-1, 1]) {
        // the lower facet (front corner, tail bottom, tail top), mapped along its bottom edge: u along it, v up from it
        const b0 = V3(sx * Bc[0], Bc[1], Bc[2]), f0 = V3(sx * F[0], F[1], F[2]), e0 = V3(sx * E[0], E[1], E[2]);
        const ua = f0.clone().sub(b0), Lb = ua.length(); ua.normalize();
        const nrm = new THREE.Vector3().crossVectors(f0.clone().sub(b0), e0.clone().sub(b0)).normalize().multiplyScalar(sx > 0 ? -1 : 1);
        const up = new THREE.Vector3().crossVectors(nrm, ua).normalize(); if (up.y < 0) up.negate();
        const pos = [], uv = [];
        for (const p of [b0, f0, e0]) { const q = p.clone().sub(b0); pos.push(p.x + nrm.x * 0.004, p.y + nrm.y * 0.004, p.z + nrm.z * 0.004); uv.push(q.dot(ua) / Lb, q.dot(up) / 0.5); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
        const m = add(body, g, dec, 0, 0, 0, 0, 0, 0, false); m.renderOrder = 2;
      }
      // neon along the edges the game lights (the prow, the flanks' creases and edges, the tail - not the roof's):
      // a thin bright core, round at the joints, and the glow round it
      const NE = [[0, 1], [1, 2], [1, 3], [1, 4], [2, 3], [3, 4], [0, 5], [5, 6], [5, 7], [5, 8], [6, 7], [7, 8], [1, 5], [3, 7], [4, 8]];
      const edges = NE.map(([a, b]) => [V3(...v[a]), V3(...v[b])]);
      for (const [a, b] of edges) tubeAB(body, a, b, 0.011, M.paint, 12).castShadow = false;
      for (const i of new Set(NE.flat())) add(body, new THREE.SphereGeometry(0.011, 12, 8), M.paint, ...v[i], 0, 0, 0, false);
      M.halo = glowEdges(edges, 0.08, paintHex); M.halo.uniforms.uI.value = 1.25;
      // lights: two LED slits low on the front face, a red bar across the top of the tail
      const onFront = (sx, t, s) => { const a = V3(...A), b = V3(sx * Bc[0], Bc[1], Bc[2]), c = V3(-sx * Bc[0], Bc[1], Bc[2]); return a.multiplyScalar(1 - t - s).add(b.multiplyScalar(t)).add(c.multiplyScalar(s)); };
      for (const sx of [-1, 1]) {
        const p0 = onFront(sx, 0.78, 0.06), p1 = onFront(sx, 0.5, 0.3);
        const l = tubeAB(body, p0.add(V3(0, 0, -0.006)), p1.add(V3(0, 0, -0.006)), 0.011, M.head, 8); l.castShadow = false;
      }
      { const t = add(body, rbox(1.04, 0.028, 0.02, 0.008), M.tail, 0, 1.0, 2.345); t.castShadow = false; }
      spots(0.3, 0.33, -2.1);
      // detail: underglow - a neon strip in its channel down each side of the floor between the wheels, and its light on the
      // road, soft at every edge
      {
        const gun = new THREE.MeshStandardMaterial({ color: 0x34363c, roughness: 0.55, metalness: 0.45 }), G = [], K = [], N = [], shg = shell.geometry;
        const flY = (z) => 0.24 + 0.06 * (z + 1.95) / 4.23;                                    // (the floor's height)
        for (const sx of [-1, 1]) { const a = V3(sx * 0.62, flY(-0.8) - 0.008, -0.8), b = V3(sx * 0.62, flY(0.82) - 0.008, 0.82); G.push(put(rbox(0.05, 0.016, 1.64, 0.005), sx * 0.62, flY(0.01) - 0.004, 0.01, -0.0142)); N.push(tubeG(a, b, 0.009, 8)); }
        const glow = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, opacity: 0.42, color: M.paint.emissive, map: canvasTex(64, 256, (g, w, h) => {
          const gr = g.createLinearGradient(0, 0, w, 0); for (const [t, a] of [[0, 0], [0.2, 0.12], [0.5, 0.6], [0.8, 0.12], [1, 0]]) gr.addColorStop(t, 'rgba(255,255,255,' + a + ')'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
          g.globalCompositeOperation = 'destination-in'; const gv = g.createLinearGradient(0, 0, 0, h); for (const [t, a] of [[0, 0], [0.12, 0.35], [0.3, 1], [0.7, 1], [0.88, 0.35], [1, 0]]) gv.addColorStop(t, 'rgba(255,255,255,' + a + ')'); g.fillStyle = gv; g.fillRect(0, 0, w, h); }) });
        P.repaint = (c) => glow.color.setHex(c);
        for (const sx of [-1, 1]) { const m = add(body, new THREE.PlaneGeometry(0.9, 4.4), glow, sx * 0.72, 0.015, 0.15, -Math.PI / 2, 0, 0, false); m.renderOrder = 4; m.receiveShadow = false; }
        // the side cameras: a foot on the crease, a blade of an arm, a teardrop pod with a neon ring round its lens
        const c0 = V3(...Cs).sub(V3(...Bc)).normalize();
        for (const sx of [-1, 1]) {
          const f = V3(sx * 0.657, 0.848, -0.555), q = Math.atan2(c0.y, c0.z);
          K.push(put(rbox(0.036, 0.05, 0.12, 0.012), f.x + sx * 0.008, f.y, f.z, -q)); K.push(put(rbox(0.15, 0.014, 0.05, 0.005), f.x + sx * 0.075, f.y + 0.02, f.z - 0.01, 0, 0, sx * 0.22));
          const pod = new THREE.LatheGeometry([[0.001, 0.075], [0.012, 0.06], [0.024, 0.02], [0.028, -0.02], [0.026, -0.045], [0.02, -0.05], [0.001, -0.05]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 18).rotateX(Math.PI / 2).scale(1.25, 0.9, 1);
          K.push(pod.translate(f.x + sx * 0.155, f.y + 0.04, f.z - 0.01)); N.push(new THREE.TorusGeometry(0.018, 0.0032, 6, 20).translate(f.x + sx * 0.155, f.y + 0.04, f.z - 0.061)); }
        // the cabin's floor pan and its toe board up to the dash (the shell clears from the seat, its floor with it: you
        // looked straight down at the road), the ribs of the mats on it
        { const pan = new THREE.Shape(); [[-0.6, -0.72], [-0.4, -0.7], [-0.32, -1.0], [0.32, -1.0], [0.4, -0.7], [0.6, -0.72], [0.62, 0.75], [-0.62, 0.75]].forEach(([x, z], k) => (k ? pan.lineTo(x, -z) : pan.moveTo(x, -z)));
          const P = [new THREE.ExtrudeGeometry(pan, { depth: 0.008, bevelEnabled: false }).rotateX(-Math.PI / 2).rotateX(-0.0142).translate(0, flY(0) + 0.004, 0), put(rbox(0.62, 0.34, 0.01, 0.003), 0, 0.43, -1.0, -0.1)];
          for (const sx of [-1, 1]) for (let k = 0; k < 7; k++) P.push(rbox(0.3, 0.005, 0.014, 0.002).translate(sx * 0.26, flY(-0.7 + k * 0.05) + 0.013, -0.7 + k * 0.05));
          addAll(body, P, new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.95 })); }
        // the light bar on its four feet across the roof's front edge: a finned housing, ten lamps in it
        const p0 = V3(...Cs).lerp(V3(...E), 0.045), led = []; K.push(rbox(1.0, 0.044, 0.05, 0.01).translate(0, p0.y + 0.036, p0.z)); for (const x of [-0.42, -0.14, 0.14, 0.42]) K.push(rbox(0.05, 0.03, 0.07, 0.006).translate(x, p0.y + 0.006, p0.z));
        for (let k = 0; k < 26; k++) K.push(new THREE.BoxGeometry(0.006, 0.036, 0.018).translate(-0.4625 + k * 0.037, p0.y + 0.036, p0.z + 0.031)); for (let k = 0; k < 10; k++) led.push(rbox(0.082, 0.026, 0.01, 0.004).translate(-0.432 + k * 0.096, p0.y + 0.036, p0.z - 0.026));
        addAll(body, led, M.head);
        // the doors: their shut lines down over the crease to the sill, a flush handle, the round filler / charge flap behind;
        // an aerial at the roof's back
        const onSide = (sx, y, z) => { const h = hitAt(shg, V3(-sx, 0, 0), y, z); return h.p.addScaledVector(h.n, 0.0015); }, crY = (z) => 0.24 + 0.84 * (z + 1.95) / 4.31;
        for (const sx of [-1, 1]) {
          const zA = -0.62, zB = 0.86, ln = (z, y0, y1) => [y0, crY(z) - 0.002, crY(z) + 0.002, y1].map((y) => onSide(sx, y, z));
          const l0 = ln(zA, 0.33, 0.80), l1 = ln(zB, 0.36, 1.155); G.push(runG(l0, 0.004, 6), runG(l1, 0.004, 6), tubeG(l0[0], l1[0], 0.004, 6));
          const h = hitAt(shg, V3(-sx, 0, 0), 0.9, 0.62); G.push(onG(rbox(0.19, 0.036, 0.008, 0.003), h, 0.002, V3(0, 1, 0), -sx * 0.06)); K.push(onG(rbox(0.15, 0.018, 0.012, 0.004), h, 0.004, V3(0, 1, 0), -sx * 0.06));
          const f = hitAt(shg, V3(-sx, 0, 0), 1.03, 1.45); if (sx > 0) G.push(onG(new THREE.TorusGeometry(0.058, 0.005, 6, 32), f, 0.001), onG(cylZ(0.052, 0.052, 0.006, 28), f, 0), onG(rbox(0.05, 0.012, 0.012, 0.004), f, 0.004));
        }
        { const h = hitAt(shg, V3(0, -1, 0), 0, 2.05); K.push(onG(finGeo(0.17, 0.055), h, 0, V3(0, 0, 1))); }
        // the tail: a louvred outlet for the motor's heat, the plate in its recess with a lamp over it, reflectors, the hatch's
        // shut line; under it the diffuser, five strakes on a tray
        { const tg = new THREE.Group(); tg.position.set(0, 0.69, 2.32); tg.rotation.x = 0.1022; body.add(tg); const tG = [], tK = [];
          tG.push(rbox(0.78, 0.17, 0.012, 0.004).translate(0, 0.13, 0.002)); for (let k = 0; k < 6; k++) tK.push(put(rbox(0.74, 0.02, 0.018, 0.004), 0, 0.07 + k * 0.024, 0.01, 0.5));
          tG.push(rbox(0.42, 0.24, 0.012, 0.004).translate(0, -0.12, 0.002)); tK.push(rbox(0.2, 0.018, 0.03, 0.006).translate(0, -0.012, 0.014));
          tG.push(runG([[-0.6, 0.27], [0.6, 0.27], [0.64, -0.265], [-0.64, -0.265], [-0.6, 0.27]].map(([x, y]) => V3(x, y, 0.001)), 0.004, 6)); addAll(tg, tG, gun); addAll(tg, tK, M.black);
          plateAt(tg, 0, -0.13, 0.014); addAll(tg, [-1, 1].map((sx) => rbox(0.13, 0.03, 0.01, 0.004).translate(sx * 0.48, -0.2, 0.004)), M.tail); }
        const st = new THREE.Shape(); st.moveTo(1.72, 0.288); st.lineTo(2.33, 0.302); st.lineTo(2.34, 0.215); st.lineTo(2.2, 0.195); st.closePath();
        for (const x of [-0.42, -0.21, 0, 0.21, 0.42]) K.push(new THREE.ExtrudeGeometry(st, { depth: 0.01, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x + 0.005, 0, 0));
        { const t = new THREE.Shape(); t.moveTo(-0.45, -1.71); t.lineTo(0.45, -1.71); t.lineTo(0.45, -2.33); if (ENGINE === 'ls') for (const x of [0.3, -0.3]) { t.lineTo(x + 0.05, -2.33); t.absarc(x, -2.2, 0.05, 0, Math.PI, false); t.lineTo(x - 0.05, -2.33); } t.lineTo(-0.45, -2.33); t.closePath();
          K.push(new THREE.ExtrudeGeometry(t, { depth: 0.012, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, -0.006, -2.02).rotateX(-0.0142).translate(0, 0.29, 2.02)); }   // (notched for the LS's tailpipes)
        // the nose's underside: a grille of bars between the lamps and the prow, a gunmetal bezel round each lamp
        const fr = (x, h, o) => V3(x, 0.24 + 0.38 * h - 0.79 * (o || 0), -1.95 - 0.49 * h - 0.613 * (o || 0));
        for (let k = 0; k < 5; k++) { const h = 0.3 + k * 0.05, w = 0.6 * (1 - h) - 0.02; G.push(tubeG(fr(-w, h, 0.004), fr(w, h, 0.004), 0.007, 8)); } for (const sx of [-1, 0, 1]) G.push(tubeG(fr(sx * 0.4, 0.3, 0.002), fr(sx * 0.28, 0.5, 0.002), 0.008, 8));
        for (const sx of [-1, 1]) { const a = onFront(sx, 0.78, 0.06), b = onFront(sx, 0.5, 0.3), u = b.clone().sub(a).normalize().multiplyScalar(0.02), w = V3(0, 0.026 * 0.613, -0.026 * 0.79); a.sub(u); b.add(u); G.push(runG([a.clone().add(w), b.clone().add(w), b.clone().sub(w), a.clone().sub(w), a.clone().add(w)], 0.006, 6)); }
        // inside: the dash on its legs off the frame rails, the hooded binnacle over the column, a row of switches, the round
        // vents, the pedals on the floor
        const I = [], S = []; for (const sx of [-1, 1]) I.push(tubeG(V3(sx * 0.42, 0.28, -0.78), V3(sx * 0.42, 0.7, -0.53), 0.018, 10));
        const dg = (x, y, z) => V3(x, 0.72 + y * 0.9394 + z * 0.3429, -0.52 - y * 0.3429 + z * 0.9394);
        I.push(put(rbox(0.21, 0.115, 0.1, 0.02), -0.26, 0.815, -0.5, -0.3), put(rbox(0.23, 0.012, 0.14, 0.005), -0.26, 0.881, -0.49, -0.12));
        for (const x of [0.02, 0.36]) { S.push(put(new THREE.TorusGeometry(0.026, 0.004, 8, 24), ...dg(x, 0, 0.152).toArray(), -0.35)); for (const d of [-0.012, 0, 0.012]) S.push(put(new THREE.BoxGeometry(0.044, 0.003, 0.006), ...dg(x, d, 0.151).toArray(), -0.35)); }
        for (let k = 0; k < 6; k++) S.push(put(cylZ(0.0045, 0.006, 0.022, 8), ...dg(0.11 + k * 0.032, 0, 0.158).toArray(), -0.55)); S.push(put(rbox(0.21, 0.04, 0.006, 0.002), ...dg(0.19, 0, 0.1495).toArray(), -0.35));
        for (const [x, w] of [[-0.27, 0.07], [-0.15, 0.05]]) { S.push(put(rbox(w, 0.1, 0.012, 0.004), x, 0.38, -0.95, -0.35)); I.push(tubeG(V3(x, 0.375, -0.956), V3(x, 0.26, -0.985), 0.009, 8)); }
        addAll(body, I, M.black); addAll(body, S, M.alu); addAll(body, K, M.black, true); addAll(body, G, gun); addAll(body, N, M.paint);
      }
      // inside: the cart frame, a low bench and the driver reclined under the roof, the wheel on the left
      for (const sx of [-1, 1]) tubeAB(body, V3(sx * 0.42, 0.28, -1.6), V3(sx * 0.42, 0.28, 1.9), 0.03, M.black);
      add(body, rbox(1.0, 0.1, 0.46, 0.04), M.seat, 0, 0.33, 0.28); add(body, rbox(1.0, 0.5, 0.1, 0.04), M.seat, 0, 0.6, 0.6, 0.62, 0, 0);
      add(body, rbox(0.9, 0.08, 0.3, 0.03), M.black, 0, 0.72, -0.52, -0.35, 0, 0);
      tubeAB(body, V3(-0.26, 0.3, -0.72), V3(-0.26, 0.7, -0.3), 0.02, M.black);
      SW = steering(V3(-0.26, 0.74, -0.24), 0.95, 0.16);
      cluster = { parent: body, pos: V3(-0.26, 0.83, -0.4515), rot: -0.3, w: 0.16, h: 0.08 };   // (on the binnacle's face)
      if (ENGINE === 'ls') {
        // the 5.3 LS behind the bench: the iron block, the heads and valve covers with their coil packs, the truck
        // intake on top, the 4L60E behind it, and headers into two pipes out under the tail
        const eg = new THREE.Group(); eg.position.set(0, 0, 1.25); body.add(eg);
        const orange = new THREE.MeshStandardMaterial({ color: 0xb8561c, roughness: 0.55, metalness: 0.2 });
        add(eg, rbox(0.42, 0.34, 0.62, 0.04), orange, 0, 0.42, 0);
        for (const sx of [-1, 1]) {
          const hd = add(eg, rbox(0.2, 0.12, 0.6, 0.03), M.alu, sx * 0.25, 0.64, 0, 0, 0, sx * 0.78);
          add(hd, rbox(0.16, 0.05, 0.56, 0.02), M.black, 0, 0.08, 0);
          for (let k = 0; k < 4; k++) add(hd, new THREE.BoxGeometry(0.05, 0.06, 0.07), M.black, 0.05, 0.12, -0.2 + k * 0.135);
          for (let k = 0; k < 4; k++) tubeAB(eg, V3(sx * 0.3, 0.5, -0.21 + k * 0.14), V3(sx * 0.4, 0.3, -0.12 + k * 0.1), 0.02, M.steel, 8);
          pipe(body, [V3(sx * 0.4, 0.28, 1.4), V3(sx * 0.36, 0.2, 1.8), V3(sx * 0.3, 0.22, 2.2), V3(sx * 0.3, 0.33, 2.36)], 0.032, M.steel);
          add(body, tipG(0.042, 0.042, 0.08), M.chrome, sx * 0.3, 0.33, 2.36);
          P.tips.push(toRoot(V3(sx * 0.3, 0.33, 2.42)));
        }
        add(eg, rbox(0.3, 0.14, 0.5, 0.05), M.black, 0, 0.74, 0);
        add(eg, cylZ(0.07, 0.07, 0.12, 20), M.alu, 0, 0.72, -0.34);
        add(eg, cylZ(0.14, 0.14, 0.05, 24), M.black, 0, 0.42, -0.34);
        add(eg, cylZ(0.14, 0.09, 0.5, 20), M.steel, 0, 0.36, 0.56);
      } else P.tips.push(toRoot(V3(0, 0.3, 2.3)));
      driver = person({ hip: V3(-0.26, 0.39, 0.3), lean: 0.68, hands: [V3(-0.38, 0.78, -0.26), V3(-0.14, 0.78, -0.26)],
        knee: { dx: 0.1, y: 0.62, z: -0.3 }, foot: { dx: 0.075, y: 0.33, z: -0.78 }, helmet: false });   // (the shoes clear of the floor and of the front tyre at full lock)
    };

    // ---------------------------------------------------------------- Cybertruck
    // Flat stainless panels. The profile is two straight lines: from the light bar across the nose (1.04 m) the hood and
    // the windscreen rise as one plane to the peak over the B-pillar (1.79 m), and from there the glass roof and the
    // vault over the bed fall as one to the tailgate (1.12 m). The sides are flat, leaning out a touch to a crease at the
    // window line; the greenhouse above it leans in. Trapezoid wheel openings with black flares, black rockers and
    // bumpers, a light bar across the nose and one across the tail, frameless glass, the one big wiper, the vault's dark
    // cover. A section at each station, right half, 7 points: underside centre (0), rocker (1), the foot of the side (2),
    // the crease (3: where the side meets the greenhouse - or the hood / vault edge, ahead of and behind the cab), the
    // roof edge (4), a hair in from it (5), the top centre (6)
    // ---------------------------------------------------------------- Ram 1500 Rebel (DT, 2019-24)
    // Crew cab, 5'7" box: 5.92 m long, 2.09 m wide, 1.99 m tall on a 3.67 m wheelbase. The body the Challenger's way - a
    // section at each station - in two pieces: the front clip and cab (the hood with the Rebel's power dome, the
    // windshield, the doors' glass with the black B-pillar, the roof), and the box (its sides, black rail caps, a lined
    // floor with the wheel tubs); the shoulder crease runs from the headlamps back to the tail lamps. Black: the flares,
    // the bumpers (the front one wrapping up under the headlamps, fog lamps and a skid plate in it), the grille (a
    // honeycomb in a heavy frame with the bar across it), the mirrors, handles and running boards. LED headlamps: two
    // projectors each under a DRL strip along the top that turns down the outer end. 18 in black six-spokes on 33 in
    // all-terrains. Inside: the dash with the 12 in portrait screen, buckets, the rear bench
    B.ram = () => {
      WF = 0.275; WR = 0.275;
      wheelStyle = { rim: 'ram', rimR: 0.229, tread: 'at' };
      M.paint.side = THREE.DoubleSide; M.paint.envMapIntensity = 0.55; M.paint.roughness = 0.24;
      M.frame = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0b, roughness: 0.32, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.5 });
      M.tint.color.setHex(0x0a0d10); M.tint.metalness = 0.5;
      M.clad = new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.78, metalness: 0.05 });
      M.cladD = Object.assign(M.clad.clone(), { side: THREE.DoubleSide });
      M.liner = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.96, metalness: 0, side: THREE.DoubleSide });
      M.seam = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.6 });
      M.drl = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 2.4, toneMapped: false });
      M.lampIn = new THREE.MeshStandardMaterial({ color: 0xd4d9df, roughness: 0.16, metalness: 0.95, emissive: 0x20242a });
      M.lampSmoke = new THREE.MeshStandardMaterial({ color: 0x5b6169, roughness: 0.2, metalness: 0.9 });
      M.lampLens = new THREE.MeshPhysicalMaterial({ color: 0x0c0f13, roughness: 0.05, metalness: 0.2, clearcoat: 1 });
      M.trimIn = new THREE.MeshStandardMaterial({ color: 0x1d1e21, roughness: 0.85, side: THREE.DoubleSide });
      M.hidden = new THREE.MeshBasicMaterial({ visible: false });
      const AR = 0.56, zN = zF - 0.955, zC = -1.02, zRF = -0.3, zCB = 1.17, zBF = 1.22, zT = zR + 1.245;
      const ySh = 1.2, yRail = 1.37, yFl = 0.9;
      const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
      const archH = (z, base, zc, R) => { const d = Math.abs(z - zc); return d < R ? Math.max(base, RF + Math.sqrt(R * R - d * d) * 0.98) : base; };
      // (half width at the shoulder: the nose's corners rounded in plan, ~0.2 m radius, body color round them)
      const Wz = (z) => { const u = (zN + 0.2 - z) / 0.2; return u <= 0 ? 1.0 : 0.8 + 0.2 * Math.sqrt(Math.max(0, 1 - u * u)); };
      const hoodEdge = (z) => lerp(1.265, 1.375, (z - zN) / (zC - zN));
      const hoodMid = (z) => hoodEdge(z) + 0.012 + 0.03 * sm((z - zN) / 0.3);
      const dome = (z) => 0.05 * sm((z - zN - 0.1) / 0.3);
      const belt = (z) => 1.405 + 0.02 * clamp((z - zC) / (zCB - zC), 0, 1);
      // the lower side: slightly convex up to the shoulder crease (the points kept above the arches)
      const lower = (W, yb) => { const s = [yb + 0.12, 0.8, 1.05, ySh - 0.02].map((y, i) => Math.max(y, yb + 0.12 + i * 0.02));
        return [[0, yb], [W - 0.12, yb], [W - 0.02, yb + 0.04], [W + 0.005, s[0]], [W + 0.015, s[1]], [W + 0.02, s[2]], [W + 0.012, s[3]], [W, ySh]]; };
      // ---- the front clip and the cab (bands: 0 underside, 1-7 the side up to the crease and the fender / door tops,
      // 8 the hood's edge / the window seal, 9 the hood's flank / the side glass, 10 the dome's edge / the roof edge and
      // A-pillar, 11-12 the hood's dome / the windshield / the roof)
      const secCab = (z) => {
        const W = Wz(z), yb = archH(z, z < zF ? 0.62 : 0.44, zF, AR);
        let P;
        if (z < zC) {
          const he = hoodEdge(z), hm = hoodMid(z), dm = dome(z);
          P = [[W - 0.03, he - 0.012], [W - 0.06, he], [0.6, hm - 0.008], [0.5, hm + dm * 0.2], [0.44, hm + dm], [0, hm + dm + 0.006]];
        } else {
          const t = (z - zC) / (zRF - zC), yb2 = belt(z), back = sm((z - (zCB - 0.14)) / 0.14);
          const yTop = t < 1 ? lerp(hoodMid(zC) + dome(zC) + 0.012, 1.975, t) : 1.975 - 0.045 * back;
          const eY = t < 1 ? lerp(yb2 + 0.035, 1.925, t) : 1.925 - 0.045 * back, wT = lerp(0.9, 0.8, t);
          P = [[W - 0.03, yb2 - 0.012], [0.945, yb2 + 0.012], [wT, eY], [wT - 0.07, Math.max(eY + 0.002, yTop - 0.03)], [0.4, yTop - 0.004], [0, yTop]];
        }
        return lower(W, yb).concat(P);
      };
      const inWin = (z) => (z > -0.95 && z < -0.02) || (z > 0.06 && z < 0.93), inB = (z) => z >= -0.02 && z <= 0.06;
      const ST = stationsOf(zN, zCB, 0.05, [zN + 0.02, zN + 0.06, zN + 0.12, zN + 0.2, zC - 0.012, zC, zC + 0.05, zRF, -0.98, -0.95, -0.02, 0.06, 0.93, 0.95, zCB - 0.14, zCB - 0.07, zCB - 0.02,
        zF - AR, zF - AR + 0.02, zF + AR - 0.02, zF + AR]);
      const cabBody = carBody({
        stations: ST, section: secCab, capMat: 4,
        mat: (b, z) => {
          if (b === 0) return 2;
          if (b <= 7) return 0;
          if (z < zC) return 0;                                                           // the hood
          if (b === 8) return z > -0.98 && z < 0.95 ? 2 : 0;                              // the window seal
          if (b === 9) return inWin(z) ? 1 : inB(z) || (z > -0.98 && z <= -0.95) ? 2 : 0; // the side glass, the B-pillar, the mirror sail
          if (b === 10) return inB(z) ? 2 : 0;                                            // the roof edge / A-pillar
          return z < zRF ? 3 : 0;                                                         // the windshield, the roof
        },
      });
      add(body, cabBody, [M.paint, M.tint, M.black, M.glass, M.hidden], 0, 0, 0);
      // the ends: the nose behind the grille (black), the cab's back (paint) with its big back window and the third
      // brake lamp; the box's ends black (the tailgate covers the back)
      const capGeo = (P) => { const s = new THREE.Shape(); s.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) s.lineTo(P[i][0], P[i][1]); for (let i = P.length - 2; i > 0; i--) s.lineTo(-P[i][0], P[i][1]); s.closePath(); return new THREE.ShapeGeometry(s, 4); };
      add(body, capGeo(secCab(zN)), M.cladD, 0, 0, zN, 0, 0, 0, false);
      add(body, capGeo(secCab(zCB)), M.paint, 0, 0, zCB, 0, 0, 0, false);
      { const rw = new THREE.Shape(); rw.moveTo(-0.6, 1.47); rw.lineTo(0.6, 1.47); rw.lineTo(0.57, 1.86); rw.quadraticCurveTo(0.56, 1.88, 0.53, 1.88); rw.lineTo(-0.53, 1.88); rw.quadraticCurveTo(-0.56, 1.88, -0.57, 1.86); rw.closePath();
        add(body, new THREE.ShapeGeometry(rw, 6), M.tint, 0, 0, zCB + 0.004, 0, 0, 0, false);
        for (const x of [-0.2, 0.2]) add(body, new THREE.BoxGeometry(0.012, 0.4, 0.004), M.black, x, 1.675, zCB + 0.008, 0, 0, 0, false);   // (the sliding centre panel)
        add(body, rbox(0.34, 0.03, 0.02, 0.008), M.tail, 0, 1.92, zCB + 0.01, 0, 0, 0, false); }
      // ---- the box
      const yBb = (z) => archH(z, 0.6, zR, AR);
      const tub = (z) => { const d = Math.abs(z - zR), r = AR + 0.05; return d < r ? Math.min(yRail - 0.12, RR + Math.sqrt(r * r - d * d) + 0.04) : yFl; };
      const secBed = (z) => { const hu = Math.max(yFl, tub(z));
        return lower(1.0, yBb(z)).concat([[0.99, yRail - 0.02], [0.985, yRail], [0.93, yRail + 0.004], [0.92, yRail - 0.02], [0.915, hu], [0.66, hu], [0.6, yFl], [0, yFl]]); };
      const bedBody = carBody({
        stations: stationsOf(zBF, zT, 0.05, [zBF + 0.02, zT - 0.02, zR - AR - 0.05, zR - AR, zR - AR + 0.02, zR + AR - 0.02, zR + AR, zR + AR + 0.05]),
        section: secBed, capMat: 4,
        mat: (b) => (b === 0 ? 2 : b <= 8 ? 0 : b <= 10 ? 5 : 6),
      });
      add(body, bedBody, [M.paint, M.tint, M.black, M.glass, M.hidden, M.clad, M.liner], 0, 0, 0);
      add(body, capGeo(secBed(zBF)), M.cladD, 0, 0, zBF, 0, 0, 0, false);
      add(body, capGeo(secBed(zT)), M.cladD, 0, 0, zT - 0.001, 0, 0, 0, false);
      add(body, rbox(1.83, yRail - yFl, 0.05, 0.01), M.liner, 0, (yRail + yFl) / 2 - 0.005, zBF + 0.03);                        // the box's front wall
      // the tailgate: paint, a black cap along its top, the handle; the tail lamps in the box's corners
      add(body, rbox(1.82, 0.74, 0.06, 0.02), M.paint, 0, 1.0, zT - 0.03);
      add(body, rbox(1.82, 0.03, 0.07, 0.01), M.clad, 0, 1.372, zT - 0.03);
      add(body, rbox(0.3, 0.07, 0.03, 0.012), M.clad, 0, 1.25, zT + 0.005);
      for (const sx of [-1, 1]) {
        const tl = new THREE.Group(); tl.position.set(sx * 0.957, 1.17, zT + 0.004); body.add(tl);
        add(tl, rbox(0.09, 0.4, 0.05, 0.015), M.black, 0, 0, -0.02);
        add(tl, rbox(0.075, 0.26, 0.012, 0.01), M.tail, 0, 0.06, 0.006, 0, 0, 0, false);
        add(tl, rbox(0.075, 0.08, 0.012, 0.01), M.lens || (M.lens = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.1, metalness: 0.4 })), 0, -0.13, 0.006, 0, 0, 0, false);
        add(tl, rbox(0.014, 0.2, 0.014, 0.006), M.drl, -sx * 0.022, 0.06, 0.012, 0, 0, 0, false);   // (the LED bar inside)
      }
      // the rear bumper, its step pad, the plate
      add(body, profile([[zT - 0.12, 0.72], [zT + 0.08, 0.72], [zT + 0.1, 0.68], [zT + 0.1, 0.5], [zT + 0.06, 0.44], [zT - 0.12, 0.44]], 2.0, 0.03), M.clad, 0, 0, 0);
      // (the plate and the step pads on the bumper's skin: they were sunk inside its rounded edges)
      plateAt(body, 0, 0.59, zT + 0.139);
      // ---- the nose: the grille (heavy black frame, the lower corners chamfered, a honeycomb in it, the bar across),
      // the headlamps, the bumper (black, up under the headlamps at the corners) with the fog lamps, the lower grille,
      // tow hooks and the skid plate
      const GZ = zN - 0.012;
      const lampCurve = (u) => {
        const L0 = 0.8 - 0.588, s1 = u * (L0 + 0.2 * 1.15);
        if (s1 <= L0) return { x: 0.588 + s1, z: zN, nx: 0, nz: -1 };
        const f = (s1 - L0) / 0.2; return { x: 0.8 + 0.2 * Math.sin(f), z: zN + 0.2 - 0.2 * Math.cos(f), nx: Math.sin(f), nz: -Math.cos(f) };
      };
      const lampYt = (u) => 1.243 - 0.022 * u * u, lampYb = (u) => 1.078 + 0.055 * u * u;
      function lampStrip(sx, u0, u1, yb, yt, off) {
        const pos = [], idx = [], n = 28;
        for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, c = lampCurve(u), x = sx * (c.x + c.nx * off), z = c.z + c.nz * off; pos.push(x, yb(u), z, x, yt(u), z); }
        for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
      }
      M.lampBezel = new THREE.MeshPhysicalMaterial({ color: 0x08080a, roughness: 0.3, metalness: 0.2, clearcoat: 0.6, side: THREE.DoubleSide });
      M.lampGlass = new THREE.MeshStandardMaterial({ color: 0x353a41, roughness: 0.16, metalness: 0.9, side: THREE.DoubleSide });
      M.lampChrome = new THREE.MeshStandardMaterial({ color: 0xc8cdd3, roughness: 0.14, metalness: 1, side: THREE.DoubleSide });
      M.drlD = Object.assign(M.drl.clone(), { side: THREE.DoubleSide });
      M.amber.side = THREE.DoubleSide; M.amberD = M.amber;
      // (polygons in the front view, (x, y): a point-in test, a path, an inset of a convex anticlockwise one)
      const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
      const polyPath = (P, path) => { path.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) path.lineTo(P[i][0], P[i][1]); path.closePath(); return path; };
      const inset = (P, d) => P.map((_, i) => {
        const n = P.length, a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n];
        const off = (p, q) => { const ex = q[0] - p[0], ey = q[1] - p[1], l = Math.hypot(ex, ey); return { px: p[0] - ey / l * d, py: p[1] + ex / l * d, ex, ey }; };
        const L1 = off(a, b), L2 = off(b, c), den = L1.ex * L2.ey - L1.ey * L2.ex, t = ((L2.px - L1.px) * L2.ey - (L2.py - L1.py) * L2.ex) / den;
        return [L1.px + L1.ex * t, L1.py + L1.ey * t];
      });
      // a honeycomb: a plate cut with hexagonal cells (pointy-topped, radius r, webs w wide) wherever a whole cell fits
      // inside the outline P - real openings with depth, each cell lit on its own
      function honeycomb(P, r, w, depth) {
        const sh = polyPath(P, new THREE.Shape()), dx = Math.sqrt(3) * r, dy = 1.5 * r, hr = r - w / Math.sqrt(3);
        const xs = P.map((q) => q[0]), ys = P.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        for (let row = 0, y = y0 + r * 0.8; y < y1; row++, y += dy) for (let x = x0 - dx + (row & 1 ? dx / 2 : 0); x < x1 + dx; x += dx) {
          const V = [], Vm = [];
          for (let k = 0; k < 6; k++) { const a = Math.PI / 2 + k * Math.PI / 3; V.push([x + Math.cos(a) * hr, y + Math.sin(a) * hr]); Vm.push([x + Math.cos(a) * (hr + w * 0.8), y + Math.sin(a) * (hr + w * 0.8)]); }
          if (Vm.every(([vx, vy]) => inPoly(P, vx, vy))) sh.holes.push(polyPath(V, new THREE.Path()));
        }
        return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 1 });
      }
      // the Rebel's grille: an octagon - straight across the top under the hood lip, straight down the sides, the lower
      // corners cut away at 45 deg to a narrower bottom - in a heavy satin-black surround with a stepped gloss lip inside
      // it, a big open honeycomb recessed behind that, and the radiator's fins dark behind the cells
      const G_OUT = [[-0.44, 0.745], [0.44, 0.745], [0.585, 0.9], [0.585, 1.262], [-0.585, 1.262], [-0.585, 0.9]];
      const G_LIP = inset(G_OUT, 0.046), G_IN = inset(G_OUT, 0.06);
      { const sh = polyPath(G_OUT, new THREE.Shape()); sh.holes.push(polyPath(G_LIP, new THREE.Path()));
        add(body, new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 3 }), M.clad, 0, 0, GZ - 0.058);
        const lip = polyPath(G_LIP, new THREE.Shape()); lip.holes.push(polyPath(G_IN, new THREE.Path()));
        add(body, new THREE.ExtrudeGeometry(lip, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2 }), M.frame, 0, 0, GZ - 0.046);
        add(body, honeycomb(inset(G_OUT, 0.052), 0.032, 0.009, 0.024), M.frame, 0, 0, GZ - 0.042);
        const fin = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#16171a'; g.fillRect(0, 0, w, h); g.fillStyle = '#26282c'; for (let k = 0; k < 8; k++) g.fillRect(k * 8, 0, 3, h); g.fillStyle = '#0b0b0c'; g.fillRect(0, 0, w, 10); });
        fin.wrapS = fin.wrapT = THREE.RepeatWrapping; fin.repeat.set(40, 40);
        add(body, new THREE.ShapeGeometry(polyPath(inset(G_OUT, 0.045), new THREE.Shape())), new THREE.MeshStandardMaterial({ map: fin, roughness: 0.7, metalness: 0.4, side: THREE.DoubleSide }), 0, 0, GZ + 0.005, 0, 0, 0, false);
        // (the surround's top is a heavier beam than its sides)
        add(body, rbox(1.08, 0.046, 0.034, 0.012), M.clad, 0, 1.2, GZ - 0.05); }
      for (const sx of [-1, 1]) {
        // headlamp: one piece wrapping the fender's rounded corner - a black bezel, the smoked lens, the LED light bar
        // along its top all the way round, two projectors on the front, a chrome reflector and the amber signal round
        // the corner (it narrows towards its outer end)
        add(body, lampStrip(sx, 0, 1, (u) => lampYb(u) - 0.013, (u) => lampYt(u) + 0.011, 0.022), M.lampBezel, 0, 0, 0, 0, 0, 0, false);
        add(body, lampStrip(sx, 0, 1, lampYb, lampYt, 0.027), M.lampGlass, 0, 0, 0, 0, 0, 0, false);
        add(body, lampStrip(sx, 0, 1, (u) => lampYt(u) - 0.032, (u) => lampYt(u) - 0.008, 0.031), M.drlD, 0, 0, 0, 0, 0, 0, false);
        add(body, lampStrip(sx, 0.52, 0.97, (u) => lampYb(u) + 0.036, (u) => lampYt(u) - 0.042, 0.03), M.lampChrome, 0, 0, 0, 0, 0, 0, false);
        add(body, lampStrip(sx, 0.55, 0.95, (u) => lampYb(u) + 0.01, (u) => lampYb(u) + 0.028, 0.031), M.amberD, 0, 0, 0, 0, 0, 0, false);
        for (const px of [0.648, 0.748]) {
          add(body, cylZ(0.053, 0.053, 0.008, 28), M.lampBezel, sx * px, 1.142, zN - 0.031);
          add(body, new THREE.TorusGeometry(0.044, 0.007, 8, 28), M.chrome, sx * px, 1.142, zN - 0.036, 0, 0, 0, false);
          add(body, new THREE.SphereGeometry(0.04, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).rotateX(-Math.PI / 2), M.lampLens, sx * px, 1.142, zN - 0.035, 0, 0, 0, false);
          add(body, new THREE.CircleGeometry(0.014, 16), M.head, sx * px, 1.142, zN - 0.052, 0, Math.PI, 0, false);
        }
        add(body, rbox(0.22, 0.29, 0.04, 0.012), M.clad, sx * 0.69, 0.905, zN - 0.004);                                 // (the black under the lamp)
      }
      spots(0.72, 1.15, zN - 0.02);
      // the bumper: a profile across the front, rounded corners wrapping back, the corners rising to the headlamps
      { const bp = new THREE.Shape(), zf = zN - 0.07, zc = zN + 0.2, zb = zF - AR - 0.03, bx = 0.985, bi = bx - 0.1;
        bp.moveTo(-0.72, -zf); bp.lineTo(0.72, -zf); bp.quadraticCurveTo(bx, -zf, bx, -zc); bp.lineTo(bx, -zb); bp.lineTo(bi, -zb); bp.lineTo(bi, -(zN + 0.25));
        bp.lineTo(-bi, -(zN + 0.25)); bp.lineTo(-bi, -zb); bp.lineTo(-bx, -zb); bp.lineTo(-bx, -zc); bp.quadraticCurveTo(-bx, -zf, -0.72, -zf); bp.closePath();
        const bg = new THREE.ExtrudeGeometry(bp, { depth: 0.29, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 12 });
        bg.rotateX(-Math.PI / 2); add(body, bg, M.clad, 0, 0.46, 0); }
      for (const sx of [-1, 1]) {
        add(body, rbox(0.23, 0.1, 0.03, 0.022), M.frame, sx * 0.66, 0.6, zN - 0.094);
        add(body, rbox(0.17, 0.042, 0.012, 0.012), M.lampIn, sx * 0.665, 0.6, zN - 0.109, 0, 0, 0, false);
        add(body, new THREE.PlaneGeometry(0.15, 0.012), M.head, sx * 0.665, 0.6, zN - 0.1155, 0, Math.PI, 0, false);
        add(body, rbox(0.035, 0.07, 0.14, 0.012), M.steel, sx * 0.5, 0.425, zN - 0.05);
      }
      { const L = [[-0.42, 0.515], [0.42, 0.515], [0.42, 0.655], [-0.42, 0.655]];
        add(body, honeycomb(L, 0.021, 0.006, 0.014), M.frame, 0, 0, zN - 0.104);
        const fr = polyPath([[-0.44, 0.498], [0.44, 0.498], [0.44, 0.672], [-0.44, 0.672]], new THREE.Shape()); fr.holes.push(polyPath(L, new THREE.Path()));
        add(body, new THREE.ExtrudeGeometry(fr, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }), M.frame, 0, 0, zN - 0.112); }
      for (const x of [-0.24, 0, 0.24]) add(body, rbox(0.15, 0.042, 0.012, 0.008), M.frame, x, 0.472, zN - 0.095);
      add(body, rbox(1.1, 0.03, 0.4, 0.01), M.steel, 0, 0.38, zN + 0.16, 0.2, 0, 0);                                  // skid plate
      // the hood: its shut lines, the dome's two vents, the wipers
      const seam = (a, b) => tubeAB(body, a, b, 0.0035, M.seam, 5);
      for (const sx of [-1, 1]) {
        for (let k = 0; k < 6; k++) { const z0 = zN + 0.03 + k * (zC - zN - 0.05) / 6, z1 = zN + 0.03 + (k + 1) * (zC - zN - 0.05) / 6;
          seam(V3(sx * (Wz(z0) - 0.045), hoodEdge(z0) + 0.001, z0), V3(sx * (Wz(z1) - 0.045), hoodEdge(z1) + 0.001, z1)); }
        const vz = zN + 0.24, vy = hoodMid(vz) + dome(vz) * 0.75;
        add(body, rbox(0.26, 0.03, 0.08, 0.01), M.gloss, sx * 0.2, vy + 0.004, vz, -0.18, 0, 0);
        tubeAB(body, V3(sx * 0.06, 1.505, zC + 0.045), V3(sx * 0.57, 1.495, zC + 0.05), 0.009, M.black, 6);
      }
      seam(V3(-0.93, hoodEdge(zC - 0.02) + 0.004, zC - 0.02), V3(0.93, hoodEdge(zC - 0.02) + 0.004, zC - 0.02));
      // the flares (square-edged black arches), the wheel liners
      for (const [zc, rr] of [[zF, AR], [zR, AR]]) for (const sx of [-1, 1]) {
        add(body, arcGeo(zc, RF, rr - 0.005, rr + 0.075, 0.1, Math.PI - 0.1, 0.085), M.clad, sx > 0 ? 0.965 : -1.05, 0, 0);
        // (the back ones only up to the bed's floor: they stood up through it, a plank along each wheel tub)
        add(body, rbox(0.02, zc === zF ? 0.5 : 0.32, 1.12, 0.005), M.cladD, sx * 0.62, zc === zF ? 0.78 : 0.735, zc);
      }
      // the sides: door shut lines, black handles, the mirrors on their sails, the running boards
      for (const sx of [-1, 1]) {
        const xs = (y) => sx * (1.0 + (y > 1.0 ? 0.012 : 0.018) + 0.002);
        for (const z of [-0.985, 0.02, 0.95]) { seam(V3(xs(0.5), 0.5, z), V3(sx * 1.014, ySh - 0.01, z)); seam(V3(sx * 0.999, ySh + 0.005, z), V3(sx * 0.973, belt(z) - 0.014, z)); }
        seam(V3(xs(0.5), 0.49, -0.985), V3(xs(0.5), 0.49, 0.95));
        for (const z of [-0.36, 0.56]) add(body, rbox(0.024, 0.045, 0.2, 0.012), M.clad, sx * 1.03, 1.14, z);
        const my = 1.6, mz = -0.84;
        add(body, rbox(0.05, 0.13, 0.14, 0.02), M.clad, sx * 0.975, belt(mz) + 0.04, mz - 0.02);
        add(body, rbox(0.12, 0.05, 0.1, 0.02), M.clad, sx * 1.04, 1.48, mz, 0, 0, sx * 0.35);
        const mh = new THREE.Group(); mh.position.set(sx * 1.16, my, mz + 0.02); mh.rotation.y = -sx * 0.12; body.add(mh);
        add(mh, rbox(0.28, 0.21, 0.1, 0.045), M.clad, sx * 0.03, 0, 0);
        add(mh, new THREE.PlaneGeometry(0.25, 0.18), M.chrome, sx * 0.03, 0, 0.051, 0, 0, 0, false);
        add(mh, rbox(0.1, 0.018, 0.02, 0.006), M.amber, sx * 0.1, -0.06, -0.049, 0, 0, 0, false);
        add(body, rbox(0.2, 0.045, 1.95, 0.015), M.clad, sx * 1.12, 0.395, -0.02);
      }
      // the exhaust: a single tip out to the side behind the right rear wheel, turned down a little (straight back it blew into the bumper)
      { const d = V3(0.86, -0.16, 0.48).normalize(), c = V3(0.86, 0.42, zR + 0.66), t = add(body, tipG(0.045, 0.045, 0.16), M.chrome, c.x, c.y, c.z); t.quaternion.setFromUnitVectors(V3(0, 0, 1), d);
        pipe(body, [V3(0.6, 0.46, zR + 0.42), V3(0.62, 0.455, zR + 0.53), c.clone().addScaledVector(d, -0.04)], 0.036, M.header || M.chrome);
        P.tips.push(Object.assign(toRoot(c.clone().addScaledVector(d, 0.1)), { dir: d })); }
      // detail (the small parts gathered by material and merged)
      { const bl = [], st = [], al = [], sm = [], ln = [], am = [], rd = [], rib = [];
        // the box: a ribbed liner (floor and front wall), tie-down cleats on their plates, caps in the rails' stake pockets
        for (let k = 0; k < 9; k++) rib.push(rbox(0.07, 0.014, zT - zBF - 0.16, 0.005).translate(-0.5 + k * 0.125, yFl + 0.004, (zBF + zT) / 2)); for (let k = 0; k < 12; k++) rib.push(rbox(0.06, 0.36, 0.014, 0.005).translate(-0.77 + k * 0.14, yFl + 0.22, zBF + 0.058));
        for (const sx of [-1, 1]) {
          for (const z of [zBF + 0.14, zT - 0.16]) { al.push(rbox(0.006, 0.06, 0.09, 0.002).translate(sx * 0.913, 1.2, z)); al.push(new THREE.TorusGeometry(0.028, 0.006, 6, 18).rotateY(Math.PI / 2).rotateZ(-sx * 0.35).translate(sx * 0.9, 1.19, z)); }
          for (const z of [zBF + 0.2, zR, zT - 0.2]) bl.push(rbox(0.04, 0.01, 0.09, 0.003).translate(sx * 0.957, yRail + 0.004, z));
        }
        // the tailgate: its stamped panel, the lever in the handle's cup with the lock and the camera under it; the bumper's
        // tread pads, parking sensors and reflectors; the receiver under the bumper with its chain loops and 7-pin socket
        add(body, rbox(1.46, 0.36, 0.014, 0.007), M.paint, 0, 0.965, zT + 0.002, 0, 0, 0, false);
        al.push(rbox(0.22, 0.026, 0.01, 0.004).translate(0, 1.262, zT + 0.022), cylZ(0.011, 0.011, 0.012, 16).translate(0.11, 1.232, zT + 0.018)); st.push(cylZ(0.013, 0.013, 0.016, 16).translate(0, 1.228, zT + 0.018)); bl.push(cylZ(0.009, 0.009, 0.02, 14).translate(0, 1.228, zT + 0.018));
        for (const [x, w] of [[0, 0.52], [-0.74, 0.36], [0.74, 0.36]]) { bl.push(rbox(w, 0.012, 0.11, 0.004).translate(x, 0.753, zT + 0.055)); for (let k = 0; k < 5; k++) st.push(rbox(w - 0.04, 0.005, 0.009, 0.002).translate(x, 0.76, zT + 0.017 + k * 0.019)); }
        for (const x of [-0.78, -0.3, 0.3, 0.78]) { st.push(cylZ(0.017, 0.017, 0.006, 18).translate(x, 0.65, zT + 0.131)); bl.push(cylZ(0.013, 0.013, 0.009, 18).translate(x, 0.65, zT + 0.131)); }
        for (const sx of [-1, 1]) { rd.push(rbox(0.16, 0.026, 0.01, 0.004).translate(sx * 0.76, 0.545, zT + 0.131)); bl.push(rbox(0.024, 0.02, 0.022, 0.005).translate(sx * 0.09, 0.69, zT + 0.137)); ln.push(rbox(0.016, 0.004, 0.012, 0.001).translate(sx * 0.09, 0.679, zT + 0.14)); }
        { const o = new THREE.Shape(); rrPath(o, -0.042, -0.042, 0.042, 0.042, 0.008); const i = new THREE.Path(); rrPath(i, -0.028, -0.028, 0.028, 0.028, 0.004); o.holes.push(i); bl.push(new THREE.ExtrudeGeometry(o, { depth: 0.34, bevelEnabled: false, curveSegments: 3 }).translate(0, 0.375, zT - 0.17)); }
        bl.push(rbox(0.7, 0.06, 0.06, 0.01).translate(0, 0.42, zT - 0.08)); for (const sx of [-1, 1]) { st.push(new THREE.TorusGeometry(0.024, 0.006, 6, 16).rotateY(Math.PI / 2).translate(sx * 0.075, 0.385, zT + 0.115)); st.push(rbox(0.008, 0.05, 0.12, 0.002).translate(sx * 0.075, 0.41, zT + 0.05)); }
        bl.push(cylZ(0.027, 0.027, 0.05, 16).translate(0.2, 0.392, zT + 0.1), rbox(0.05, 0.012, 0.012, 0.003).translate(0.2, 0.422, zT + 0.122), rbox(0.04, 0.03, 0.08, 0.005).translate(0.2, 0.42, zT + 0.05));
        // the sides: the fuel door, side markers in the flares, the running boards' tread strips and the brackets that hold
        // them off the sills
        { const h = hitAt(bedBody, V3(1, 0, 0), 1.09, zBF + 0.19), q = []; for (let k = 0; k < 32; k++) { const a = k / 32 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); q.push(V3(Math.sign(c) * Math.pow(Math.abs(c), 0.35) * 0.082, Math.sign(s) * Math.pow(Math.abs(s), 0.35) * 0.082, 0)); } sm.push(onG(pathG(q, 0.0035, 5, 64, true), h, 0.0005)); }
        for (const sx of [-1, 1]) {
          am.push(put(rbox(0.012, 0.03, 0.11, 0.004), sx * 1.056, RF + 0.33, zF - 0.505, 0.58 - Math.PI / 2)); rd.push(put(rbox(0.012, 0.03, 0.11, 0.004), sx * 1.056, RF + 0.33, zR + 0.505, Math.PI / 2 - 0.58));
          for (const z of [-0.8, -0.02, 0.76]) bl.push(rbox(0.32, 0.05, 0.07, 0.008).translate(sx * 0.98, 0.415, z));
          for (const z of [-0.42, 0.42]) for (let k = 0; k < 4; k++) st.push(rbox(0.012, 0.006, 0.62, 0.002).translate(sx * (1.075 + k * 0.03), 0.4185, z));
          // the roof's ditch mouldings
          bl.push(runG([zRF + 0.02, 0, 0.35, 0.7, zCB - 0.16].map((z) => hitAt(cabBody, V3(0, -1, 0), sx * 0.75, z).p), 0.011, 6));
          // the front tow hooks: a forged loop off each frame end, out under the bumper
          st.push(put(new THREE.TorusGeometry(0.036, 0.011, 8, 18), sx * 0.5, 0.42, zN - 0.13, 0, Math.PI / 2));
        }
        // the cab: a shark-fin aerial, cargo lamps either side of the brake lamp; the bonnet vents' louvres
        { const h = hitAt(cabBody, V3(0, -1, 0), 0, 0.9); add(body, onG(finGeo(0.19, 0.062), h, -0.002, V3(0, 0, 1)), M.paint, 0, 0, 0); }
        for (const sx of [-1, 1]) { ln.push(rbox(0.08, 0.026, 0.016, 0.005).translate(sx * 0.225, 1.92, zCB + 0.01)); const vz = zN + 0.24, vy = hoodMid(vz) + dome(vz) * 0.75 + 0.021;
          for (let k = 0; k < 4; k++) st.push(put(rbox(0.225, 0.004, 0.009, 0.0015), sx * 0.2, vy + (k - 1.5) * 0.016 * 0.18, vz + (k - 1.5) * 0.016, -0.6)); }
        // underneath: the frame's rails and crossmembers, the live back axle on its coils, the shafts, the muffler and its
        // pipe out to the tip, the spare on its winch
        for (const sx of [-1, 1]) { bl.push(rbox(0.07, 0.13, zT - zN - 0.5, 0.01).translate(sx * 0.42, 0.545, (zN + zT) / 2 + 0.1)); bl.push(rbox(0.07, 0.085, zR - zF - 1.25, 0.01).translate(sx * 0.42, 0.447, (zF + zR) / 2)); st.push(new THREE.CylinderGeometry(0.055, 0.055, 0.17, 14).translate(sx * 0.5, 0.52, zR), tubeG(V3(sx * 0.57, RR - 0.01, zR + 0.05), V3(sx * 0.44, 0.59, zR + 0.2), 0.026, 12)); }   // (the rails stepped down under the cab; the dampers from the axle to them)
        for (const z of [zN + 0.75, -0.5, 0.6]) bl.push(rbox(0.8, 0.07, 0.09, 0.01).translate(0, 0.45, z));
        for (const sx of [-1, 1]) st.push(tubeG(V3(sx * 0.42, 0.5, zF - 0.16), V3(sx * 0.68, RF - 0.03, zF), 0.024, 10), tubeG(V3(sx * 0.42, 0.5, zF + 0.16), V3(sx * 0.68, RF - 0.03, zF), 0.024, 10), rbox(0.05, 0.12, 0.07, 0.015).translate(sx * 0.672, RF, zF), tubeG(V3(sx * 0.6, RF + 0.02, zF), V3(sx * 0.46, 0.74, zF), 0.046, 14), rbox(0.1, 0.05, 0.1, 0.01).translate(sx * 0.62, RF, zF)); for (const sx of [-1, 1]) bl.push(rbox(0.12, 0.2, 0.1, 0.01).translate(sx * 0.44, 0.69, zF));   // (the front wishbones, uprights and coil-overs)
        st.push(cylX(0.045, 0.045, 1.42, 16).translate(0, RR, zR), new THREE.SphereGeometry(0.13, 18, 12).translate(0.05, RR, zR), tubeG(V3(0.05, RR + 0.03, zR - 0.1), V3(0.04, 0.5, -0.4), 0.036, 14));
        st.push(rbox(0.26, 0.15, 0.55, 0.06).translate(-0.2, 0.42, 0.2), pathG([V3(-0.2, 0.42, 0.45), V3(0.0, 0.4, 0.75), V3(0.3, 0.4, 0.95), V3(0.32, 0.47, 1.3), V3(0.33, 0.55, zR), V3(0.44, 0.44, zR + 0.42), V3(0.62, 0.43, zR + 0.66)], 0.034, 10, 48));
        add(body, new THREE.LatheGeometry([[0.2, -0.13], [0.35, -0.137], [0.375, -0.12], [0.385, -0.07], [0.385, 0.07], [0.375, 0.12], [0.35, 0.137], [0.2, 0.13]].map(([r, y]) => new THREE.Vector2(r, y)), 40), M.rubber, 0, 0.55, zT - 0.62);
        { const wh = new THREE.Shape(); wh.absarc(0, 0, 0.208, 0, 2 * Math.PI, false); for (let k = 0; k < 8; k++) { const p = new THREE.Path(), a = k * Math.PI / 4; p.absarc(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.026, 0, 2 * Math.PI, true); wh.holes.push(p); }
          st.push(new THREE.ExtrudeGeometry(wh, { depth: 0.012, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, 0.436, zT - 0.62), rbox(0.2, 0.02, 0.05, 0.006).translate(0, 0.418, zT - 0.62), new THREE.CylinderGeometry(0.014, 0.014, 0.21, 10).translate(0, 0.51, zT - 0.62)); }   // (the wheel in the tyre's lower bead, the winch's cable up to the bed)
        // ---- the cab inside: a firewall and the dash's top pad up to the glass (the engine bay and the road showed over and
        // under the dash), vents with their slats, a trim bar, the pedals; door armrests, pulls and speakers; red stitching
        add(body, new THREE.PlaneGeometry(1.9, 0.9), M.trimIn, 0, 1.0, -1.0, 0, 0, 0, false); add(body, rbox(1.74, 0.03, 0.37, 0.012), M.black, 0, 1.392, -0.815, 0.2, 0, 0); addAll(body, [rbox(1.5, 0.27, 0.44, 0.02).translate(0, 0.74, 0.8), rbox(0.42, 0.24, 0.44, 0.02).translate(-0.44, 0.73, 0.03), rbox(0.42, 0.24, 0.44, 0.02).translate(0.44, 0.73, 0.03)], M.trimIn);
        const sil = []; for (const x of [-0.8, 0.27, 0.8]) { const p = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(V3(x + a * 0.075, 1.235 + b * 0.036, -0.607)); sil.push(runG(p.concat([p[0]]), 0.004, 6)); for (let k = 0; k < 4; k++) sil.push(put(rbox(0.14, 0.003, 0.012, 0.001), x, 1.211 + k * 0.016, -0.608, 0.5)); }
        sil.push(rbox(0.68, 0.01, 0.008, 0.003).translate(0.55, 1.172, -0.607), rbox(0.11, 0.05, 0.012, 0.005).rotateX(-0.4).translate(-0.4, 0.74, -0.9), rbox(0.05, 0.11, 0.012, 0.005).rotateX(-0.4).translate(-0.24, 0.74, -0.88)); const db = [tubeG(V3(-0.4, 0.75, -0.91), V3(-0.4, 1.05, -0.97), 0.01, 8), tubeG(V3(-0.24, 0.75, -0.89), V3(-0.24, 1.05, -0.97), 0.01, 8)];
        for (const sx of [-1, 1]) for (const [z, l] of [[-0.42, 0.72], [0.56, 0.62]]) { db.push(rbox(0.07, 0.055, l, 0.02).translate(sx * 0.945, 1.06, z), cylX(0.075, 0.075, 0.014, 22).translate(sx * 0.968, 0.8, z - 0.18)); sil.push(rbox(0.016, 0.03, 0.12, 0.006).translate(sx * 0.962, 1.2, z - 0.2)); }
        add(body, mergeGeos(db), M.seat, 0, 0, 0, 0, 0, 0, false); addAll(body, sil, M.alu);
        const rs = []; for (const sx of [-1, 1]) { const m = new THREE.Matrix4().compose(V3(sx * 0.44, 1.3, 0.3), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0, 0)), V3(1, 1, 1));
          for (const dx of [-0.14, 0.14]) { rs.push(tubeG(V3(dx, -0.28, -0.061), V3(dx, 0.29, -0.061), 0.0035, 5).applyMatrix4(m), tubeG(V3(sx * 0.44 + dx, 0.971, -0.19), V3(sx * 0.44 + dx, 0.971, 0.2), 0.0035, 5)); } rs.push(tubeG(V3(-0.14, 0.12, -0.061), V3(0.14, 0.12, -0.061), 0.0035, 5).applyMatrix4(m)); }
        for (const sx of [-1, 1]) rs.push(tubeG(V3(sx * 0.1, 0.931, -0.47), V3(sx * 0.1, 0.931, 0.27), 0.0035, 5)); addAll(body, rs, new THREE.MeshStandardMaterial({ color: 0x9a1c1c, roughness: 0.7 }));
        addAll(body, bl, M.clad, true); addAll(body, st, M.steel, true); addAll(body, al, M.alu); addAll(body, sm, M.seam); addAll(body, ln, M.lens); addAll(body, am, M.amber); addAll(body, rd, M.tail); addAll(body, rib, M.liner); }
      // ---- inside: the floor, door trims, headliner, the dash (cluster under its hood, the 12 in portrait screen), the
      // console, two buckets and the rear bench
      add(body, rbox(1.9, 0.04, 2.1, 0.01), M.trimIn, 0, 0.6, 0.06);
      for (const sx of [-1, 1]) add(body, new THREE.PlaneGeometry(1.93, 0.8), M.trimIn, sx * 0.975, 1.0, -0.02, 0, sx * Math.PI / 2, 0, false);
      add(body, new THREE.PlaneGeometry(1.6, 1.4), M.trimIn, 0, 1.905, 0.4, Math.PI / 2, 0, 0, false);
      add(body, new THREE.PlaneGeometry(1.9, 0.82), M.trimIn, 0, 1.03, zCB - 0.02, 0, 0, 0, false);
      add(body, rbox(1.92, 0.34, 0.42, 0.08), M.black, 0, 1.2, -0.82);
      add(body, rbox(0.5, 0.1, 0.22, 0.04), M.black, -0.44, 1.41, -0.72);
      add(body, rbox(0.3, 0.36, 0.18, 0.05), M.black, 0.03, 1.12, -0.7);
      const scr = canvasTex(256, 384, (g, w, h) => {
        g.fillStyle = '#0a0f16'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#1b2a3a'; g.fillRect(10, 10, w - 20, h * 0.55);
        g.strokeStyle = '#3d6f9e'; g.lineWidth = 3; g.beginPath(); g.moveTo(30, 180); g.bezierCurveTo(90, 120, 140, 160, 220, 60); g.stroke();
        g.fillStyle = '#e8313a'; g.beginPath(); g.arc(128, 120, 7, 0, 7); g.fill();
        g.fillStyle = '#1c2530'; for (let k = 0; k < 3; k++) g.fillRect(10 + k * 82, h * 0.62, 72, 60);
        g.fillStyle = '#8fb2c6'; g.fillRect(10, h * 0.84, w - 20, 8); g.fillRect(10, h * 0.9, (w - 20) * 0.6, 8);
      });
      add(body, new THREE.PlaneGeometry(0.19, 0.28), new THREE.MeshBasicMaterial({ map: scr, toneMapped: false }), 0.03, 1.15, -0.607, -0.08, 0, 0, false);
      add(body, rbox(0.3, 0.32, 0.85, 0.05), M.seat, 0, 0.77, -0.1);   // (down to the floor)
      for (const sx of [-1, 1]) {
        add(body, rbox(0.52, 0.14, 0.52, 0.05), M.seat, sx * 0.44, 0.9, 0.02);
        add(body, rbox(0.52, 0.7, 0.12, 0.05), M.seat, sx * 0.44, 1.3, 0.3, 0.2, 0, 0);
        add(body, rbox(0.26, 0.16, 0.1, 0.04), M.seat, sx * 0.44, 1.73, 0.37, 0.2, 0, 0);
      }
      add(body, rbox(1.56, 0.14, 0.5, 0.05), M.seat, 0, 0.92, 0.8);
      add(body, rbox(1.56, 0.62, 0.12, 0.05), M.seat, 0, 1.28, 1.02, 0.2, 0, 0);   // (its top was out through the back window)
      SW = steering(V3(-0.44, 1.25, -0.47), 0.45, 0.19);
      tubeAB(body, V3(-0.44, 1.25, -0.48), V3(-0.44, 1.17, -0.64), 0.03, M.black, 10);
      cluster = { parent: body, pos: V3(-0.44, 1.365, -0.59), rot: -0.2, w: 0.36, h: 0.14 };
      driver = person({ hip: V3(-0.44, 1.0, 0.04), lean: 0.22, hands: [V3(-0.6, 1.28, -0.46), V3(-0.28, 1.28, -0.46)],
        knee: { dx: 0.1, y: 1.1, z: -0.42 }, foot: { dx: 0.12, y: 0.66, z: -0.8 }, helmet: false });
      P.hideCockpit.push(driver);
    };

    // ---------------------------------------------------------------- Diesel dually (2nd-gen one-ton, '98-'02)
    // The big-rig front: the hood stands well above the front fenders, which drop away to the headlamps; a tall chrome
    // crosshair grille, big clear headlamps with the park / turn lamps under them, a chrome bumper; a Quad Cab with the
    // front window's sill dropped at its leading corner, five amber cab lights on the roof, towing mirrors; the 8 ft box
    // between the dually fenders, tall tail lamps, a chrome step bumper; polished 16 in 8-lug wheels, duals at the back.
    // Versions: stock (its exhaust out the side ahead of the duals), the built street truck (twin stacks in the bed) and
    // the pulling truck (a short stack up through a primer-grey hood, the hitch)
    B.diesel = () => {
      WF = 0.235; WR = 0.235;
      wheelStyle = { rim: 'dualF', rimRR: 0.2, rimR: 0.2, tread: 'hwy' };
      const PULL = ENGINE === 'pull', BUILT = ENGINE === 'built';
      M.paint.envMapIntensity = 0.7; M.paint.roughness = 0.26; M.paint.side = THREE.DoubleSide;
      M.hood = PULL ? new THREE.MeshStandardMaterial({ color: 0x6b6e72, roughness: 0.82, metalness: 0.05, side: THREE.DoubleSide }) : M.paint;
      M.clad = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.75, metalness: 0.05 });
      M.cladD = Object.assign(M.clad.clone(), { side: THREE.DoubleSide });
      M.chromeD = Object.assign(M.chrome.clone(), { side: THREE.DoubleSide });
      M.liner = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.95, side: THREE.DoubleSide });
      M.seam = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.6 });
      M.trimIn = new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.85, side: THREE.DoubleSide });
      M.hidden = new THREE.MeshBasicMaterial({ visible: false });
      M.tint.color.setHex(0x1a2026); M.tint.metalness = 0.4;
      M.lampRefl = new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.1, metalness: 1, emissive: 0x1a1d22, side: THREE.DoubleSide });
      M.clearLens = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false });
      const AR = 0.5, ARR = 0.53, zN = zF - 0.86, zC = -1.18, zRF = -0.5, zCB = 0.62, zBF = 0.68, zT = zR + 1.22;
      const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1), sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
      const archH = (z, base, zc, R, rw) => { const d = Math.abs(z - zc); return d < R ? Math.max(base, rw + Math.sqrt(R * R - d * d) * 0.98) : base; };
      // the lower side, up to the body's crease (the points kept above the arches)
      const lower = (W, yb) => [[0, yb], [W - 0.1, yb], [W - 0.02, yb + 0.04], [W + 0.005, Math.max(yb + 0.12, 0.86)], [W + 0.012, Math.max(yb + 0.16, 1.0)], [W + 0.01, Math.max(yb + 0.2, 1.12)]];
      // ---- the front clip: the fenders (their tops rise from the headlamps back to the cowl) and the hood above them,
      // the hood's raised centre narrowing to the grille's crossbar (bands: 0 underside, 1-4 the side, 5 above the crease,
      // 6 the fender's edge, 7 its top, 8 the step up, 9 the hood's edge, 10 the hood, 11-12 its raised centre)
      const uF = (z) => clamp((z - zN) / (zC - zN), 0, 1);
      const Wz = (z) => { const u = (zN + 0.07 - z) / 0.07; return u <= 0 ? 1.0 : 0.93 + 0.07 * Math.sqrt(Math.max(0, 1 - u * u)); };
      const fTop = (z) => 1.255 + 0.135 * Math.sqrt(uF(z)) - 0.02 * Math.pow(Math.max(0, 1 - (z - zN) / 0.08), 2);
      const hEdge = (z) => 1.335 + 0.105 * sm(uF(z) * 1.2), xH = 0.78, xr = (z) => lerp(0.075, 0.28, uF(z));
      const secFront = (z) => {
        const W = Wz(z), yb = archH(z, 0.74, zF, AR, RF), ft = fTop(z), he = hEdge(z), hm = he + 0.012;
        return lower(W, yb).concat([[W, ft - 0.03], [W - 0.03, ft], [xH + 0.04, ft + 0.004], [xH + 0.012, he - 0.012], [xH - 0.015, he], [xr(z) + 0.035, hm], [xr(z), hm + 0.026], [0, hm + 0.028]]);
      };
      const front = carBody({
        stations: stationsOf(zN, zC, 0.05, [zN + 0.02, zN + 0.05, zN + 0.1, zF - AR, zF - AR + 0.02, zF + AR - 0.02, zF + AR, zC - 0.02]),
        section: secFront, capMat: 4,
        mat: (b) => (b === 0 ? 2 : b >= 9 ? 5 : 0),
      });
      add(body, front, [M.paint, M.tint, M.black, M.glass, M.hidden, M.hood], 0, 0, 0);
      // ---- the cab: the windshield rising from the cowl to the roof, the side glass over the dropped sill, the roof
      // (bands: 0-5 as the front, 6 the belt, 7 the window seal, 8 the side glass, 9 the drip rail / A-pillar, 10 the roof's
      // edge / the windshield's frame, 11-12 the windshield / roof)
      const cowl = 1.455, roof = 1.98, roofE = 1.95, Wr = 0.83, Wg = 0.945;
      const belt = (z) => 1.395 + 0.04 * sm((z - zC) / 0.32);
      const secCab = (z) => {
        const t = clamp((z - zC) / (zRF - zC), 0, 1), bl = belt(z), back = sm((z - (zCB - 0.12)) / 0.12);
        const rf = roof - 0.04 * back, rE = roofE - 0.04 * back;
        return lower(1.0, 0.62).concat([[1.0, bl - 0.03], [0.97, bl], [Wg, bl + 0.02],
          [lerp(0.935, Wr + 0.015, t), lerp(bl + 0.05, rE - 0.05, t)], [lerp(0.905, Wr, t), lerp(cowl + 0.03, rE, t)],
          [lerp(0.82, Wr - 0.1, t), lerp(cowl + 0.032, rf - 0.01, t)], [0.35, lerp(cowl + 0.036, rf, t)], [0, lerp(cowl + 0.036, rf, t)]]);
      };
      const inWin = (z) => (z > zC + 0.02 && z < -0.09) || (z > 0.0 && z < 0.5), inB = (z) => z >= -0.09 && z <= 0.0;
      const cab = carBody({
        stations: stationsOf(zC, zCB, 0.05, [zC + 0.02, zC + 0.05, zRF, -0.11, -0.09, 0.0, 0.02, 0.5, 0.52, zCB - 0.12, zCB - 0.06, zCB - 0.02]),
        section: secCab, capMat: 4,
        mat: (b, z) => {
          if (b === 0) return 2;
          if (b <= 6) return 0;
          if (b === 7) return 2;                                                             // the window seal
          if (b === 8) return inWin(z) ? 1 : inB(z) ? 2 : 0;                                 // the side glass, the B-pillar
          if (b === 9) return 0;                                                             // the drip rail / A-pillar
          if (b === 10) return z < zRF ? 2 : 0;
          return z < zRF ? 3 : 0;                                                            // the windshield, the roof
        },
      });
      add(body, cab, [M.paint, M.tint, M.black, M.glass, M.hidden], 0, 0, 0);
      const capGeo = (P) => { const sh = new THREE.Shape(); sh.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) sh.lineTo(P[i][0], P[i][1]); for (let i = P.length - 2; i > 0; i--) sh.lineTo(-P[i][0], P[i][1]); sh.closePath(); return new THREE.ShapeGeometry(sh, 4); };
      add(body, capGeo(secFront(zN)), M.paint, 0, 0, zN, 0, 0, 0, false);
      add(body, capGeo(secCab(zCB)), M.paint, 0, 0, zCB, 0, 0, 0, false);
      // (the cowl panel between the hood and the windshield, the wipers)
      add(body, rbox(1.62, 0.02, 0.08, 0.008), M.clad, 0, cowl + 0.012, zC + 0.02, 0.3, 0, 0);
      for (const x of [-0.42, 0.18]) tubeAB(body, V3(x - 0.02, cowl + 0.03, zC + 0.05), V3(x + 0.48, cowl + 0.06, zC + 0.1), 0.008, M.black, 6);
      // the back window (a slider) and the third brake lamp
      { const rw = new THREE.Shape(); rw.moveTo(-0.66, 1.5); rw.lineTo(0.66, 1.5); rw.lineTo(0.62, 1.86); rw.quadraticCurveTo(0.6, 1.88, 0.56, 1.88); rw.lineTo(-0.56, 1.88); rw.quadraticCurveTo(-0.6, 1.88, -0.62, 1.86); rw.closePath();
        add(body, new THREE.ShapeGeometry(rw, 6), M.tint, 0, 0, zCB + 0.004, 0, 0, 0, false);
        for (const x of [-0.22, 0.22]) add(body, new THREE.BoxGeometry(0.014, 0.38, 0.004), M.black, x, 1.69, zCB + 0.008, 0, 0, 0, false);
        add(body, rbox(0.3, 0.035, 0.02, 0.008), M.tail, 0, 1.915, zCB + 0.012, 0, 0, 0, false); }
      // ---- the box between the dually fenders: the fenders bulge out of its lower half round the duals (their outline in
      // side view an ellipse round the axle), the top rail, the liner, the tubs
      const bulge = (z, y) => 0.215 * Math.pow(Math.max(0, 1 - ((z - zR) / 0.93) * ((z - zR) / 0.93) - ((y - 0.62) / 0.6) * ((y - 0.62) / 0.6)), 0.42);
      const yBb = (z) => archH(z, 0.62, zR, ARR, RR), yFl = 0.96;
      const tub = (z) => { const d = Math.abs(z - zR), r = ARR + 0.06; return d < r ? Math.min(1.3, RR + Math.sqrt(r * r - d * d) + 0.04) : yFl; };
      const secBed = (z) => {
        const yb = yBb(z), y3 = Math.max(yb + 0.12, 0.8), y4 = Math.max(yb + 0.16, 0.95), y5 = Math.max(yb + 0.2, 1.1), hu = Math.max(yFl, tub(z));
        const X = (y) => 1.0 + bulge(z, y);
        return [[0, yb], [X(yb) - 0.1, yb], [X(yb) - 0.02, yb + 0.04], [X(y3) + 0.005, y3], [X(y4) + 0.008, y4], [X(y5) + 0.006, y5], [1.0, 1.36], [0.995, 1.385], [0.95, 1.39], [0.94, 1.37], [0.935, hu], [0.66, hu], [0.6, yFl], [0, yFl]];
      };
      const bed = carBody({
        stations: stationsOf(zBF, zT, 0.04, [zBF + 0.02, zT - 0.02, zR - 0.93, zR - 0.9, zR - ARR - 0.02, zR - ARR, zR + ARR, zR + ARR + 0.02, zR + 0.9, zR + 0.93]),
        section: secBed, capMat: 4,
        mat: (b) => (b === 0 ? 2 : b <= 8 ? 0 : b <= 9 ? 5 : 6),
      });
      add(body, bed, [M.paint, M.tint, M.black, M.glass, M.hidden, M.clad, M.liner], 0, 0, 0);
      add(body, capGeo(secBed(zBF)), M.cladD, 0, 0, zBF, 0, 0, 0, false);
      add(body, rbox(1.86, 1.39 - yFl, 0.05, 0.01), M.liner, 0, (1.39 + yFl) / 2 - 0.005, zBF + 0.03);
      // the tailgate (paint), its handle; the tall tail lamps in the box's corners
      add(body, rbox(1.86, 0.62, 0.06, 0.02), M.paint, 0, 1.06, zT - 0.03);
      add(body, rbox(0.26, 0.06, 0.03, 0.012), M.black, 0, 1.3, zT + 0.005);
      for (const sx of [-1, 1]) {
        const tl = new THREE.Group(); tl.position.set(sx * 0.955, 1.13, zT + 0.005); body.add(tl);
        add(tl, rbox(0.1, 0.46, 0.05, 0.015), M.black, 0, 0, -0.02);
        add(tl, rbox(0.085, 0.3, 0.012, 0.008), M.tail, 0, 0.06, 0.006, 0, 0, 0, false);
        add(tl, rbox(0.085, 0.07, 0.012, 0.008), M.lens || (M.lens = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.1, metalness: 0.4 })), 0, -0.13, 0.006, 0, 0, 0, false);
        add(tl, rbox(0.085, 0.04, 0.012, 0.008), M.amber, 0, -0.195, 0.006, 0, 0, 0, false);
        // (the dually fenders' clearance lamps: amber up front, red at the back)
        add(body, rbox(0.012, 0.035, 0.07, 0.006), M.amber, sx * (1.0 + bulge(zR - 0.62, 0.85) + 0.005), 0.85, zR - 0.62, 0, 0, 0, false);
        add(body, rbox(0.012, 0.035, 0.07, 0.006), M.tail, sx * (1.0 + bulge(zR + 0.62, 0.85) + 0.005), 0.85, zR + 0.62, 0, 0, 0, false);
      }
      // the chrome step bumper, the black step pad on it, the plate, the hitch
      add(body, profile([[zT - 0.1, 0.74], [zT + 0.16, 0.74], [zT + 0.2, 0.7], [zT + 0.2, 0.57], [zT + 0.16, 0.53], [zT - 0.1, 0.53]], 2.0, 0.03), M.chrome, 0, 0, 0);
      // (the plate and the step pads on the bumper's skin: they were sunk inside its rounded edges)
      if (!PULL) plateAt(body, 0, 0.638, zT + 0.24, 0, 0.92);
      add(body, rbox(0.08, 0.08, 0.3, 0.01), M.black, 0, 0.46, zT + 0.12);
      if (PULL) {
        // (the pulling hitch: a tall plate behind the bumper, the clevis at its foot)
        add(body, rbox(0.16, 0.42, 0.04, 0.01), M.steel, 0, 0.62, zT + 0.27);
        add(body, new THREE.TorusGeometry(0.05, 0.016, 8, 18), M.steel, 0, 0.44, zT + 0.3, 0, Math.PI / 2, 0);
      } else { add(body, rbox(0.06, 0.05, 0.16, 0.008), M.steel, 0, 0.46, zT + 0.33); add(body, mergeGeos([new THREE.CylinderGeometry(0.02, 0.026, 0.05, 14).translate(0, 0.505, zT + 0.365), new THREE.SphereGeometry(0.032, 18, 12).translate(0, 0.545, zT + 0.365)]), M.chrome, 0, 0, 0); }
      // ---- the nose: the crosshair grille in its chrome surround, the headlamps, the park / turn lamps, the bumper
      const GZ = zN - 0.012;
      { const go = new THREE.Shape(); rrPath(go, -0.4, 0.84, 0.4, 1.335, 0.05);
        const gi = new THREE.Path(); rrPath(gi, -0.35, 0.885, 0.35, 1.29, 0.03); go.holes.push(gi);
        add(body, new THREE.ExtrudeGeometry(go, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 3 }), M.chrome, 0, 0, GZ - 0.05);
        // the crosshair: a chrome bar down the middle and one across, standing proud of the mesh
        add(body, rbox(0.085, 0.42, 0.06, 0.02), M.chrome, 0, 1.087, GZ - 0.035);
        add(body, rbox(0.72, 0.075, 0.055, 0.02), M.chrome, 0, 1.087, GZ - 0.032);
        // (the four openings: a black egg-crate behind)
        const crate = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#050506'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2c30'; for (let k = 0; k < 4; k++) { g.fillRect(k * 16, 0, 3, h); g.fillRect(0, k * 16, w, 3); } });
        crate.wrapS = crate.wrapT = THREE.RepeatWrapping; crate.repeat.set(9, 5);
        add(body, new THREE.PlaneGeometry(0.72, 0.43), new THREE.MeshStandardMaterial({ map: crate, roughness: 0.6, metalness: 0.4 }), 0, 1.087, GZ + 0.004, 0, Math.PI, 0, false); }
      for (const sx of [-1, 1]) {
        // Upgraded 2nd-gen Diesel Dually dual-chamber headlamps: deep black housing, bright chrome reflector bowls, large
        // glowing low/high beam projector lenses inside chrome shrouds, lower DRL accent bar & crystal-clear glass cover
        const hl = new THREE.Group(); hl.position.set(sx * 0.665, 1.115, zN - 0.005); body.add(hl);
        add(hl, rbox(0.51, 0.255, 0.052, 0.02), M.black, 0, 0, 0.015);
        add(hl, rbox(0.475, 0.222, 0.014, 0.014), M.black, 0, 0, -0.012, 0, 0, 0, false);
        const glassCover = new THREE.MeshPhysicalMaterial({ color: 0xeef4ff, roughness: 0.02, metalness: 0.05, transparent: true, opacity: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false });
        for (const [dx, w, pr] of [[-0.115, 0.215, 0.064], [0.12, 0.195, 0.056]]) {
          // Recessed chrome reflector bucket + bright outer chrome shroud + large glowing projector lens & optical dome
          const rs = new THREE.Shape(); rrPath(rs, -w / 2, -0.092, w / 2, 0.092, 0.032);
          const rHole = new THREE.Path(); rHole.absarc(0, 0, pr * 0.96, 0, Math.PI * 2, true); rs.holes.push(rHole);
          add(hl, new THREE.ExtrudeGeometry(rs, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10 }), M.chrome, sx * dx, 0, -0.018);
          add(hl, new THREE.TorusGeometry(pr, 0.008, 10, 28), M.chrome, sx * dx, 0, -0.024, 0, 0, 0, false);
          add(hl, new THREE.CircleGeometry(pr * 0.94, 24).rotateY(Math.PI), M.head, sx * dx, 0, -0.022, 0, 0, 0, false);
          add(hl, new THREE.SphereGeometry(pr * 0.62, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.45).rotateX(-Math.PI / 2), M.head, sx * dx, 0, -0.024, 0, 0, 0, false);
          add(hl, new THREE.TorusGeometry(pr * 0.68, 0.004, 8, 24), M.chrome, sx * dx, 0, -0.028, 0, 0, 0, false);
        }
        // Center divider rib & sleek lower white LED accent bar across the bottom of the dual housing
        add(hl, rbox(0.014, 0.205, 0.022, 0.004), M.black, 0, 0, -0.024);
        add(hl, rbox(0.43, 0.012, 0.01, 0.004), M.head, 0, -0.088, -0.029, 0, 0, 0, false);
        add(hl, rbox(0.48, 0.226, 0.012, 0.016), glassCover, 0, 0, -0.044, 0, 0, 0, false);
        // park / turn lamp under it, wrapping round the corner
        add(body, rbox(0.34, 0.1, 0.032, 0.02), M.black, sx * 0.79, 0.93, zN - 0.002);
        add(body, rbox(0.215, 0.072, 0.014, 0.014), M.amber, sx * 0.85, 0.93, zN - 0.02, 0, 0, 0, false);
        add(body, rbox(0.098, 0.072, 0.014, 0.014), M.head, sx * 0.69, 0.93, zN - 0.02, 0, 0, 0, false);
        add(body, rbox(0.012, 0.072, 0.12, 0.006), M.amber, sx * 1.002, 0.93, zN + 0.09, 0, 0, 0, false);
      }
      spots(0.66, 1.12, zN - 0.04);
      // the bumper: chrome, the face rolled under at the bottom, wrapping back round the corners; the black valance below
      { const bp = new THREE.Shape(), zf = zN - 0.1, zc = zN + 0.12, zb = zN + 0.36, bx = 1.0, bi = bx - 0.1;
        bp.moveTo(-0.85, -zf); bp.lineTo(0.85, -zf); bp.quadraticCurveTo(bx, -zf, bx, -zc); bp.lineTo(bx, -zb); bp.lineTo(bi, -zb); bp.lineTo(bi, -(zN + 0.04));
        bp.lineTo(-bi, -(zN + 0.04)); bp.lineTo(-bi, -zb); bp.lineTo(-bx, -zb); bp.lineTo(-bx, -zc); bp.quadraticCurveTo(-bx, -zf, -0.85, -zf); bp.closePath();
        const bg = new THREE.ExtrudeGeometry(bp, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 4, curveSegments: 14 });
        bg.rotateX(-Math.PI / 2); add(body, bg, M.chrome, 0, 0.57, 0); }
      add(body, rbox(1.7, 0.12, 0.06, 0.02), M.clad, 0, 0.5, zN - 0.04);
      for (const sx of [-1, 1]) add(body, rbox(0.04, 0.08, 0.12, 0.015), M.steel, sx * 0.55, 0.47, zN - 0.08);          // (tow hooks)
      // the hood's shut line round its edge and across the cowl; the fender tops' lines
      const seam = (a, b) => tubeAB(body, a, b, 0.0035, M.seam, 5);
      for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) {
        const z0 = zN + 0.04 + k * (zC - zN - 0.06) / 6, z1 = zN + 0.04 + (k + 1) * (zC - zN - 0.06) / 6;
        seam(V3(sx * (xH + 0.012), hEdge(z0) - 0.01, z0), V3(sx * (xH + 0.012), hEdge(z1) - 0.01, z1));
      }
      // the wheel arches' lips, the wheel-well liners
      for (const sx of [-1, 1]) {
        // (the lip ends where the fender does - it hung on down to the hub - and the back liner at the bed's floor)
        add(body, arcGeo(zF, RF, AR - 0.005, AR + 0.03, 0.72, Math.PI - 0.72, 0.04), M.paint, sx > 0 ? 0.985 : -1.025, 0, 0);
        add(body, rbox(0.02, 0.55, 1.05, 0.005), M.cladD, sx * 0.62, 0.86, zF);
        add(body, rbox(0.02, 0.34, 1.1, 0.005), M.cladD, sx * 0.66, 0.78, zR);
      }
      // the sides: door shut lines, black handles, the towing mirrors, the running boards
      for (const sx of [-1, 1]) {
        for (const z of [zC + 0.05, -0.05, 0.55]) seam(V3(sx * 1.017, 0.66, z), V3(sx * 1.017, belt(z) - 0.03, z));
        seam(V3(sx * 1.017, 0.65, zC + 0.05), V3(sx * 1.017, 0.65, 0.55));
        for (const z of [-0.32, 0.4]) add(body, rbox(0.03, 0.04, 0.17, 0.012), M.black, sx * 1.025, 1.3, z);
        const mz = zC + 0.3;
        tubeAB(body, V3(sx * 0.95, 1.45, mz), V3(sx * 1.2, 1.5, mz + 0.02), 0.014, M.black, 8);
        tubeAB(body, V3(sx * 0.99, 1.36, mz + 0.06), V3(sx * 1.2, 1.4, mz + 0.04), 0.014, M.black, 8);
        const mh = new THREE.Group(); mh.position.set(sx * 1.24, 1.5, mz + 0.03); mh.rotation.y = -sx * 0.1; body.add(mh);
        add(mh, rbox(0.2, 0.36, 0.07, 0.02), M.black, 0, 0, 0);
        add(mh, new THREE.PlaneGeometry(0.17, 0.32), M.chrome, 0, 0, 0.036, 0, 0, 0, false);
        add(body, rbox(0.17, 0.04, 1.75, 0.012), M.black, sx * 1.09, 0.55, -0.24);
      }
      // the five amber cab lights across the roof's front edge (a dually's wide enough to need them): teardrops on black pads
      { const pad = [], am = []; for (const x of [-0.68, -0.15, 0, 0.15, 0.68]) { const h = hitAt(cab, V3(0, -1, 0), x, zRF + 0.075); pad.push(onG(rbox(0.1, 0.085, 0.012, 0.005), h, 0.003, V3(0, 0, -1)));
          am.push(onG(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(0.04, 0.034, 0.032), h, 0.008, V3(0, 0, -1))); }
        addAll(body, pad, M.black); addAll(body, am, M.amber); }
      // ---- the exhaust: stock out the side ahead of the duals; the built truck's twin stacks in the bed; the pulling
      // truck's stack straight up through the hood. (P.soot: where the black smoke comes out, and which way)
      P.soot = [];
      const stack = (x, y0, y1, z, r) => {
        add(body, new THREE.CylinderGeometry(r, r, y1 - y0, 24, 1, true), M.chromeD, x, (y0 + y1) / 2, z);
        // (the slash cut: the top cut at 45 deg, the open side facing back)
        const cut = new THREE.CylinderGeometry(r, r, 0.12, 24, 1, true); const ps = cut.attributes.position;
        for (let i = 0; i < ps.count; i++) { const pz = ps.getZ(i); if (ps.getY(i) > 0) ps.setY(i, 0.06 - 0.12 * clamp((pz + r) / (2 * r), 0, 1)); }
        cut.computeVertexNormals(); add(body, cut, M.chromeD, x, y1 + 0.06, z);
        add(body, new THREE.CircleGeometry(r * 0.92, 20), M.black, x, y1 + 0.03, z, -Math.PI / 2, 0, 0, false);
        P.soot.push({ p: toRoot(V3(x, y1 + 0.1, z + 0.02)), d: V3(0, 1, 0.12).normalize() });
      };
      if (PULL) {
        stack(0.42, 1.4, 1.9, zC - 0.25, 0.064);
        add(body, new THREE.CylinderGeometry(0.085, 0.085, 0.02, 24), M.chrome, 0.42, hEdge(zC - 0.25) + 0.04, zC - 0.25);
      } else if (BUILT) for (const sx of [-1, 1]) {
        stack(sx * 0.8, 0.96, 2.45, zBF + 0.14, 0.076);
        add(body, rbox(0.04, 0.12, 0.06, 0.01), M.steel, sx * 0.8, 1.42, zBF + 0.07);
      } else {
        hollowTip(body, V3(1.01, 0.5, zR - 0.82), V3(1, 0, 0), 0.048, 0.052, 0.24, M.chrome, 20);
        P.soot.push({ p: toRoot(V3(1.02, 0.5, zR - 0.82)), d: V3(1, -0.25, 0.1).normalize() });
      }
      P.tips.push(...P.soot.map((t) => t.p));
      // detail (the small parts gathered by material and merged)
      { const bl = [], st = [], al = [], ch = [], sm = [], rib = [];
        // the box: the ribbed bed, the gooseneck ball on its bolted plate with the chain loops, tie-down rings, the stake pockets
        for (let k = 0; k < 9; k++) rib.push(rbox(0.07, 0.014, zT - zBF - 0.16, 0.005).translate(-0.5 + k * 0.125, yFl + 0.004, (zBF + zT) / 2)); for (let k = 0; k < 12; k++) rib.push(rbox(0.06, 0.32, 0.014, 0.005).translate(-0.77 + k * 0.14, yFl + 0.2, zBF + 0.058));
        st.push(rbox(0.32, 0.012, 0.32, 0.004).translate(0, yFl + 0.016, zR), new THREE.CylinderGeometry(0.022, 0.034, 0.05, 16).translate(0, yFl + 0.045, zR)); ch.push(new THREE.SphereGeometry(0.03, 18, 12).translate(0, yFl + 0.085, zR));
        for (const sx of [-1, 1]) { ch.push(new THREE.TorusGeometry(0.03, 0.006, 6, 18).translate(sx * 0.1, yFl + 0.034, zR)); for (const z of [-0.13, 0.13]) al.push(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 6).translate(sx * 0.13, yFl + 0.026, zR + z));
          for (const z of [zBF + 0.42, zT - 0.16]) { al.push(rbox(0.006, 0.06, 0.09, 0.002).translate(sx * 0.932, 1.22, z), new THREE.TorusGeometry(0.028, 0.006, 6, 18).rotateY(Math.PI / 2).rotateZ(-sx * 0.35).translate(sx * 0.919, 1.21, z)); }
          for (const z of [zBF + 0.3, zR, zT - 0.2]) bl.push(rbox(0.036, 0.01, 0.09, 0.003).translate(sx * 0.972, 1.391, z)); }
        // the tailgate: its stamped panel, the lever in the handle's cup and its lock; the bumper's step pads; the receiver's
        // pin, chain loops and 7-pin socket; the mud flaps behind the duals with their bright weights
        add(body, rbox(1.44, 0.3, 0.014, 0.007), M.paint, 0, 0.985, zT + 0.002, 0, 0, 0, false);
        al.push(rbox(0.19, 0.024, 0.01, 0.004).translate(0, 1.303, zT + 0.021), cylZ(0.011, 0.011, 0.01, 16).translate(0.16, 1.3, zT + 0.002));
        for (const [x, w] of [[0, 0.62], [-0.72, 0.4], [0.72, 0.4]]) { bl.push(rbox(w, 0.012, 0.15, 0.004).translate(x, 0.773, zT + 0.08)); for (let k = 0; k < 6; k++) st.push(rbox(w - 0.04, 0.005, 0.01, 0.002).translate(x, 0.78, zT + 0.027 + k * 0.021)); }
        for (const x of [-0.66, 0.66]) ch.push(cylZ(0.014, 0.016, 0.01, 12).translate(x, 0.638, zT + 0.233));
        if (!PULL) { ch.push(cylX(0.007, 0.007, 0.13, 8).translate(0, 0.46, zT + 0.22), new THREE.TorusGeometry(0.018, 0.0035, 5, 14).translate(0.066, 0.45, zT + 0.22)); }
        for (const sx of [-1, 1]) st.push(rbox(0.01, 0.05, 0.12, 0.003).translate(sx * 0.07, 0.49, zT + 0.08), new THREE.TorusGeometry(0.024, 0.006, 6, 16).rotateY(Math.PI / 2).translate(sx * 0.07, 0.462, zT + 0.15));
        bl.push(cylZ(0.027, 0.027, 0.05, 16).translate(0.2, 0.47, zT + 0.18), rbox(0.05, 0.012, 0.012, 0.003).translate(0.2, 0.5, zT + 0.202), rbox(0.04, 0.03, 0.12, 0.005).translate(0.2, 0.5, zT + 0.12));
        for (const sx of [-1, 1]) { bl.push(rbox(0.5, 0.36, 0.012, 0.004).translate(sx * 0.93, 0.5, zR + 0.62), rbox(0.5, 0.04, 0.05, 0.006).translate(sx * 0.93, 0.655, zR + 0.62)); ch.push(rbox(0.46, 0.035, 0.008, 0.003).translate(sx * 0.93, 0.35, zR + 0.628)); for (const x of [-0.18, 0, 0.18]) ch.push(cylZ(0.009, 0.009, 0.01, 8).translate(sx * 0.93 + x, 0.6, zR + 0.629)); }
        // the sides: a rubbing strip along the fenders, doors and box at the crease, door locks, the fuel door, the running
        // boards' treads and the brackets that hold them off the sills, the aerial on the right fender
        for (const sx of [-1, 1]) {
          for (const [z0, z1] of [[zF + 0.56, zC - 0.01], [zC + 0.065, -0.062], [-0.038, 0.538], [zBF + 0.02, zR - 0.95]]) { const zm = (z0 + z1) / 2, h = hitAt(zm < zC ? front : zm < zCB ? cab : bed, V3(-sx, 0, 0), 1.0, zm); if (z1 > z0) bl.push(rbox(0.018, 0.05, z1 - z0, 0.007).translate(h.p.x + sx * 0.003, 1.0, zm)); }
          bl.push(rbox(0.018, 0.05, zT - 0.03 - zR - 0.95, 0.007).translate(sx * 1.01, 1.0, (zT - 0.03 + zR + 0.95) / 2));
          al.push(cylX(0.011, 0.011, 0.01, 14).translate(sx * 1.013, 1.245, -0.27));
          for (const z of [-0.95, -0.25, 0.45]) bl.push(rbox(0.26, 0.05, 0.06, 0.008).translate(sx * 1.0, 0.59, z));
          for (const z of [-0.62, 0.12]) for (let k = 0; k < 4; k++) st.push(rbox(0.011, 0.006, 0.58, 0.002).translate(sx * (1.055 + k * 0.024), 0.571, z));
          bl.push(rbox(0.05, 0.17, 0.13, 0.015).translate(sx * 0.968, 1.415, zC + 0.32));
        }
        { const h = hitAt(bed, V3(1, 0, 0), 1.2, zBF + 0.2), q = []; for (let k = 0; k < 32; k++) { const a = k / 32 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); q.push(V3(Math.sign(c) * Math.pow(Math.abs(c), 0.35) * 0.08, Math.sign(s) * Math.pow(Math.abs(s), 0.35) * 0.08, 0)); } sm.push(onG(pathG(q, 0.0035, 5, 64, true), h, 0.0005)); }
        { const h = hitAt(front, V3(0, -1, 0), 0.91, zC - 0.16); bl.push(new THREE.CylinderGeometry(0.02, 0.026, 0.025, 16).translate(h.p.x, h.p.y + 0.008, h.p.z), tubeG(h.p, h.p.clone().add(V3(0.02, 0.72, 0.1)), 0.0035, 6)); }
        // the front bumper: the cooling slot through its middle, its bolts, rubber pads along its top
        bl.push(rbox(0.62, 0.075, 0.012, 0.03).translate(0, 0.68, zN - 0.124)); for (const x of [-0.2, 0, 0.2]) ch.push(rbox(0.014, 0.075, 0.012, 0.004).translate(x, 0.68, zN - 0.129)); for (const x of [-0.72, -0.42, 0.42, 0.72]) ch.push(put(cylZ(0.014, 0.017, 0.012, 12), x, 0.68, zN - 0.13, Math.PI));
        for (const sx of [-1, 1]) bl.push(rbox(0.42, 0.014, 0.07, 0.006).translate(sx * 0.63, 0.842, zN - 0.055));
        // underneath: the frame, the live axles on their leaf springs, the shaft, the pipe to the tip and the spare
        for (const sx of [-1, 1]) { bl.push(rbox(0.07, 0.13, zT - zN - 0.5, 0.01).translate(sx * 0.42, 0.56, (zN + zT) / 2 + 0.1)); for (const zc of [zF, zR]) { st.push(pathG([V3(sx * 0.5, 0.53, zc - 0.55), V3(sx * 0.5, RR + 0.07, zc), V3(sx * 0.5, 0.53, zc + 0.55)], 0.026, 6, 18)); st.push(rbox(0.09, 0.09, 0.14, 0.01).translate(sx * 0.5, RR + 0.04, zc)); for (const d of [-0.54, 0.54]) bl.push(rbox(0.09, 0.075, 0.05, 0.008).translate(sx * 0.475, 0.54, zc + d)); } }   // (the springs' shackles on the frame)
        for (const z of [zF + 0.6, -0.5, 0.75]) bl.push(rbox(0.8, 0.07, 0.09, 0.01).translate(0, 0.5, z));
        st.push(cylX(0.05, 0.05, 1.4, 16).translate(0, RR, zR), put(new THREE.SphereGeometry(1, 18, 12).scale(0.15, 0.15, 0.13), 0, RR, zR), cylX(0.042, 0.042, 1.39, 16).translate(0, RF, zF), new THREE.SphereGeometry(0.11, 16, 10).translate(0.24, RF, zF), tubeG(V3(0, RR + 0.03, zR - 0.1), V3(0, 0.52, -0.6), 0.042, 14));
        if (!PULL) st.push(cylZ(0.11, 0.11, 0.62, 20).translate(0.24, 0.5, 0.1), tubeG(V3(0.24, 0.5, -0.2), V3(0.24, 0.52, -1.2), 0.045, 12));
        if (!PULL && !BUILT) st.push(pathG([V3(0.24, 0.5, 0.4), V3(0.26, 0.48, 0.7), V3(0.5, 0.48, zR - 0.84), V3(0.82, 0.5, zR - 0.82)], 0.046, 12, 24));
        if (BUILT) st.push(pathG([V3(0.24, 0.5, 0.38), V3(0.24, 0.46, 0.55), V3(0.24, 0.44, zBF - 0.02)], 0.045, 12, 16), cylX(0.055, 0.055, 1.36, 14).translate(0, 0.44, zBF + 0.02), ...[-1, 1].map((sx) => pathG([V3(sx * 0.62, 0.44, zBF + 0.02), V3(sx * 0.76, 0.46, zBF + 0.06), V3(sx * 0.8, 0.56, zBF + 0.13), V3(sx * 0.8, 0.8, zBF + 0.14)], 0.05, 12, 14)));   // (the muffler's outlet to a cross pipe, and up through the bed to the stacks)
        if (BUILT) for (const sx of [-1, 1]) { st.push(new THREE.CylinderGeometry(0.115, 0.115, 0.012, 24).translate(sx * 0.8, yFl + 0.008, zBF + 0.14)); for (const y of [1.18, 1.52]) { ch.push(new THREE.CylinderGeometry(0.081, 0.081, 0.028, 24, 1, true).translate(sx * 0.8, y, zBF + 0.14)); } for (let k = 0; k < 6; k++) al.push(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6).translate(sx * 0.8 + Math.cos(k * 1.047) * 0.098, yFl + 0.018, zBF + 0.14 + Math.sin(k * 1.047) * 0.098)); }
        if (PULL) for (const sx of [-1, 1]) for (const z of [zN + 0.2, zC - 0.2]) { const h = hitAt(front, V3(0, -1, 0), sx * 0.62, z); ch.push(onG(cylZ(0.026, 0.026, 0.004, 18), h, 0.002), onG(cylZ(0.007, 0.007, 0.05, 8), h, 0.022), onG(new THREE.TorusGeometry(0.02, 0.003, 5, 14).rotateX(Math.PI / 2), h, 0.032)); }   // (the hood pins)
        add(body, new THREE.LatheGeometry([[0.19, -0.115], [0.35, -0.122], [0.375, -0.108], [0.385, -0.06], [0.385, 0.06], [0.375, 0.108], [0.35, 0.122], [0.19, 0.115]].map(([r, y]) => new THREE.Vector2(r, y)), 40), M.rubber, 0, 0.57, zT - 0.6);
        { const wh = new THREE.Shape(); wh.absarc(0, 0, 0.205, 0, 2 * Math.PI, false); for (let k = 0; k < 8; k++) { const p = new THREE.Path(), a = k * Math.PI / 4; p.absarc(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.024, 0, 2 * Math.PI, true); wh.holes.push(p); }
          st.push(new THREE.ExtrudeGeometry(wh, { depth: 0.012, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, 0.47, zT - 0.6), rbox(0.2, 0.02, 0.05, 0.006).translate(0, 0.452, zT - 0.6), new THREE.CylinderGeometry(0.014, 0.014, 0.3, 10).translate(0, 0.59, zT - 0.6)); }
        // ---- the cab inside: a firewall and the dash's top pad up to the glass (the engine bay and the road showed over and
        // under the dash), vents, the radio, the glovebox, the pedals; armrests, pulls and window winders; the bench's stitching
        add(body, new THREE.PlaneGeometry(1.9, 0.8), M.trimIn, 0, 1.05, zC + 0.05, 0, 0, 0, false); addAll(body, [put(rbox(1.76, 0.03, 0.4, 0.012), 0, 1.408, zC + 0.255, 0.14), rbox(1.5, 0.16, 0.45, 0.02).translate(0, 0.81, 0.02)], M.trimIn);   // (and the bench's riser)
        const zd = zC + 0.532, tr = [], db = [], frm = (x, y, w, h) => { const p = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => V3(x + a * w / 2, y + b * h / 2, zd)); return runG(p, 0.0035, 6); };
        for (const x of [-0.8, 0.27, 0.8]) { tr.push(frm(x, 1.26, 0.16, 0.07)); for (let k = 0; k < 4; k++) tr.push(put(rbox(0.15, 0.003, 0.012, 0.001), x, 1.236 + k * 0.016, zd - 0.001, 0.5)); }
        db.push(rbox(0.36, 0.2, 0.01, 0.004).translate(0.62, 1.15, zd - 0.004), rbox(0.2, 0.06, 0.02, 0.005).translate(0, 1.2, zC + 0.522), rbox(0.2, 0.05, 0.02, 0.005).translate(0, 1.12, zC + 0.522)); tr.push(rbox(0.05, 0.012, 0.012, 0.004).translate(0.62, 1.2, zd + 0.004));
        for (const x of [-0.08, 0.08]) tr.push(cylZ(0.011, 0.012, 0.014, 14).translate(x, 1.2, zC + 0.536)); for (const x of [-0.065, 0, 0.065]) tr.push(cylZ(0.015, 0.016, 0.014, 14).translate(x, 1.12, zC + 0.536));
        for (const [x, w, h] of [[-0.46, 0.05, 0.07], [-0.33, 0.07, 0.05], [-0.2, 0.05, 0.12]]) { tr.push(put(rbox(w, h, 0.012, 0.004), x, 0.85, zC + 0.24, -0.4)); db.push(tubeG(V3(x, 0.85, zC + 0.232), V3(x, 1.1, zC + 0.16), 0.009, 8)); }
        for (const sx of [-1, 1]) { db.push(rbox(0.07, 0.05, 0.6, 0.02).translate(sx * 0.945, 1.12, -0.36), cylX(0.07, 0.07, 0.014, 22).translate(sx * 0.968, 0.88, -0.7)); tr.push(rbox(0.016, 0.03, 0.11, 0.006).translate(sx * 0.962, 1.24, -0.5), tubeG(V3(sx * 0.955, 1.02, -0.45), V3(sx * 0.945, 1.0, -0.33), 0.007, 8), cylX(0.012, 0.012, 0.03, 10).translate(sx * 0.93, 1.0, -0.33)); }
        const sw = [], bm = new THREE.Matrix4().compose(V3(0, 1.3, 0.27), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0, 0)), V3(1, 1, 1)); for (const x of [-0.6, -0.42, -0.24, 0, 0.24, 0.42, 0.6]) { sw.push(tubeG(V3(x, -0.26, -0.071), V3(x, 0.27, -0.071), 0.0035, 5).applyMatrix4(bm), tubeG(V3(x, 1.031, -0.21), V3(x, 1.031, 0.18), 0.0035, 5)); } addAll(body, sw, M.grey);
        addAll(body, db, M.black); addAll(body, tr, M.alu); addAll(body, bl, M.clad, true); addAll(body, st, M.steel, true); addAll(body, al, M.alu); addAll(body, ch, M.chrome); addAll(body, sm, M.seam); addAll(body, rib, M.liner); }
      // ---- inside: the floor, door trims, headliner, the dash with its big cluster, the bench, the rear bench
      add(body, rbox(1.9, 0.04, 1.75, 0.01), M.trimIn, 0, 0.72, -0.25);
      for (const sx of [-1, 1]) add(body, new THREE.PlaneGeometry(1.7, 0.75), M.trimIn, sx * 0.975, 1.08, -0.25, 0, sx * Math.PI / 2, 0, false);
      add(body, new THREE.PlaneGeometry(1.62, 1.05), M.trimIn, 0, 1.935, 0.08, Math.PI / 2, 0, 0, false);
      add(body, new THREE.PlaneGeometry(1.9, 0.8), M.trimIn, 0, 1.08, zCB - 0.02, 0, 0, 0, false);
      add(body, rbox(1.9, 0.36, 0.42, 0.08), M.trimIn, 0, 1.22, zC + 0.32);
      add(body, rbox(0.6, 0.18, 0.28, 0.04), M.black, -0.42, 1.425, zC + 0.41);
      add(body, rbox(0.42, 0.34, 0.2, 0.05), M.trimIn, 0.0, 1.12, zC + 0.42);
      if (!ENGINE || ENGINE === 'stock' ? false : true) {
        // (the A-pillar gauge pod a tuned diesel wears: boost, pyrometer, trans temp)
        // (moulded onto the pillar, each can turned to the driver's eyes: they hung clear of it, facing the floor)
        const pA = V3(-0.892, 1.47, zC + 0.02), pB = V3(-0.815, 1.93, zRF), eyeP = V3(-0.42, 1.8, 0.3), can = [tubeG(pA.clone().lerp(pB, 0.1), pA.clone().lerp(pB, 0.66), 0.026, 12)], dial = [], ndl = [];
        for (let k = 0; k < 3; k++) { const c = pA.clone().lerp(pB, 0.2 + k * 0.18).add(V3(0.035, -0.008, 0.035)), n = eyeP.clone().sub(c).normalize(), h = { p: c, n };
          can.push(onG(cylZ(0.031, 0.029, 0.05, 20), h, 0), onG(new THREE.TorusGeometry(0.028, 0.004, 6, 24), h, 0.026)); dial.push(onG(new THREE.CircleGeometry(0.0265, 20), h, 0.0262)); ndl.push(onG(new THREE.BoxGeometry(0.003, 0.021, 0.001).translate(0, 0.008, 0), h, 0.0275, null, 0.9 - k * 0.5), onG(cylZ(0.004, 0.004, 0.003, 10), h, 0.027)); }
        addAll(body, can, M.black); addAll(body, dial, new THREE.MeshBasicMaterial({ color: 0xc4ced6 })); addAll(body, ndl, new THREE.MeshBasicMaterial({ color: 0xc01818 }));
      }
      add(body, rbox(1.6, 0.16, 0.55, 0.06), M.seat, 0, 0.95, 0.0);
      add(body, rbox(1.6, 0.66, 0.14, 0.06), M.seat, 0, 1.3, 0.27, 0.18, 0, 0);
      add(body, rbox(1.56, 0.14, 0.2, 0.06), M.seat, 0, 1.02, 0.5);
      SW = steering(V3(-0.42, 1.27, zC + 0.72), 0.42, 0.19);
      tubeAB(body, V3(-0.42, 1.27, zC + 0.70), V3(-0.42, 1.19, zC + 0.42), 0.034, M.black, 10);
      cluster = { parent: body, pos: V3(-0.42, 1.425, zC + 0.556), rot: -0.22, w: 0.4, h: 0.15, pad: 44 };
      driver = person({ hip: V3(-0.42, 1.05, -0.02), lean: 0.2, hands: [V3(-0.59, 1.33, zC + 0.70), V3(-0.25, 1.33, zC + 0.70)],
        knee: { dx: 0.1, y: 1.14, z: -0.42 }, foot: { dx: 0.12, y: 0.78, z: -0.8 }, helmet: false });
      P.hideCockpit.push(driver);
    };
    B.cyber = () => {
      WF = 0.285; WR = 0.285;
      wheelStyle = { rim: 'cyber', rimR: 0.262, tread: 'gravel' };
      M.paint.side = THREE.DoubleSide;
      // (its glass is near black from outside - it clears from the seat, as all the glass does in the cockpit view)
      M.tint.color.setHex(0x07090b); M.tint.metalness = 0.55; M.tint.opacity = 0.9;
      M.vault = new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide });
      M.drl = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f6ff, emissiveIntensity: 2.2, toneMapped: false });
      M.clad = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.78, metalness: 0.05 });
      M.seam = new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.6, metalness: 0.4 });
      const zN = -2.83, zT = 2.85, zA = -0.25, yN = 1.04, yA = 1.79, yTl = 1.12, yBe = 1.2;
      const zWs = -1.48, zSg0 = -1.33, zSg1 = 0.55, zCab = 0.62, zBp = -0.3;
      // (straight lines: a lookup through (z, value) points, linear between them - flat panels, crisp creases)
      const lin = (T) => (x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return T[T.length - 1][1]; };
      const yTop = lin([[zN, yN], [zA, yA], [zT, yTl]]);
      // the underside: the nose's chisel face runs down and back from the light bar to the bumper; the tailgate stands
      // on the rear bumper; trapezoid wheel openings (flat tops, angled sides)
      const yUnder = lin([[zN, 0.99], [zN + 0.12, 0.64], [zN + 0.38, 0.47], [zT - 0.2, 0.47], [zT - 0.05, 0.55], [zT, 0.56]]);
      const arch = (z) => { let y = yUnder(z); for (const zc of [zF, zR]) { const d = Math.abs(z - zc); if (d < 0.4) y = Math.max(y, 1.0); else if (d < 0.6) y = Math.max(y, 1.0 - (d - 0.4) / 0.2 * 0.53); } return y; };
      const Wlo = 0.975, Wc = 1.012;
      const section = (z) => {
        const yt = yTop(z), yb = Math.min(arch(z), yt - 0.06), yc = Math.max(yb + 0.03, Math.min(yBe, yt - 0.016));
        // (the greenhouse leans in ~23 degrees; ahead of and behind the cab the top edge is just a chamfer)
        const wr = Math.max(0.7, Wc - Math.max(0, yt - 0.012 - yc) * 0.42);
        return [[0, yb], [Wlo - 0.04, yb], [Wlo, Math.min(yb + 0.02, yc - 0.01)], [Wc, yc], [wr, yt - 0.012], [wr - 0.018, yt], [0, yt]];
      };
      const ST = stationsOf(zN, zT, 0.05, [zN + 0.12, zN + 0.38, zT - 0.2, zT - 0.05, zA, zWs, zSg0, zSg1, zCab, zBp - 0.04, zBp + 0.04,
        zF - 0.6, zF - 0.4, zF + 0.4, zF + 0.6, zR - 0.6, zR - 0.4, zR + 0.4, zR + 0.6]);
      const sideGlass = (z) => z > zSg0 && z < zSg1 && Math.abs(z - zBp) > 0.04;
      const gi = carBody({
        stations: ST,
        section,
        mat: (b, z) => {
          if (b === 0) return z < zN + 0.12 ? 0 : 2;                     // the chisel nose, else the (black) underside
          if (b <= 2) return 0;                                            // the flat sides
          if (b === 3) return sideGlass(z) ? 1 : z > zSg0 && z < zCab ? 2 : 0;   // frameless side glass, the B-pillar / window surround
          if (b === 4) return z > zWs && z < zCab ? 2 : 0;                // the black edge round the glass roof
          return z < zWs ? 0 : z < zCab ? 1 : 3;                           // hood, the windscreen / glass roof / rear glass, the vault
        },
      });
      // (flat panels: every face its own normal)
      const g = gi.toNonIndexed(); g.computeVertexNormals();
      { const p = g.attributes.position, uv = new Float32Array(p.count * 2);
        for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getZ(i) * 1.5; uv[i * 2 + 1] = (p.getY(i) + Math.abs(p.getX(i))) * 1.5; }
        g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
      add(body, g, [M.paint, M.tint, M.black, M.vault], 0, 0, 0);
      // the wheel openings' insides, black
      // (the openings' inner walls, inboard of the tyres: the underside over them is the arch's roof)
      for (const zc of [zF, zR]) for (const sx of [-1, 1]) add(body, rbox(0.02, 0.56, 1.24, 0.005), M.linerB || (M.linerB = Object.assign(M.black.clone(), { side: THREE.DoubleSide })), sx * 0.69, 0.74, zc);
      // the flares: a black band round each opening, standing proud of the side
      const band = (zc) => [[zc - 0.68, 0.47], [zc - 0.46, 1.07], [zc + 0.46, 1.07], [zc + 0.68, 0.47], [zc + 0.6, 0.47], [zc + 0.4, 1.0], [zc - 0.4, 1.0], [zc - 0.6, 0.47]];
      for (const zc of [zF, zR]) for (const sx of [-1, 1]) add(body, profile(band(zc), 0.06, 0.008), M.clad, sx * (Wlo + 0.02), 0, 0);
      // the rockers between the openings, the bumpers
      for (const sx of [-1, 1]) add(body, rbox(0.05, 0.16, zR - zF - 1.28, 0.012), M.clad, sx * (Wlo + 0.012), 0.55, 0);
      add(body, profile([[zN + 0.02, 0.64], [zN + 0.16, 0.64], [zN + 0.44, 0.46], [zN + 0.44, 0.36], [zN + 0.12, 0.36], [zN - 0.02, 0.5]], 1.96, 0.02), M.clad, 0, 0, 0);
      add(body, rbox(1.6, 0.04, 0.3, 0.01), M.steel, 0, 0.36, zN + 0.3);                                   // the bash plate
      for (const sx of [-1, 1]) add(body, rbox(0.05, 0.05, 0.08, 0.01), M.steel, sx * 0.45, 0.42, zN + 0.05); // tow points
      add(body, profile([[zT - 0.32, 0.56], [zT + 0.03, 0.56], [zT + 0.03, 0.4], [zT - 0.1, 0.38], [zT - 0.32, 0.38]], 1.98, 0.02), M.clad, 0, 0, 0);
      plateAt(body, 0, 0.475, zT + 0.06, 0, 0.9);                                                            // the plate (on the bumper's face: it was inside it)
      // the light bar across the nose (the headlamps are in its ends) and across the tail, running down the corners
      add(body, rbox(1.98, 0.022, 0.02, 0.006), M.drl, 0, yN - 0.03, zN - 0.004, 0, 0, 0, false);
      add(body, rbox(1.98, 0.03, 0.02, 0.006), M.tail, 0, yTl - 0.035, zT + 0.004, 0, 0, 0, false);
      for (const sx of [-1, 1]) add(body, rbox(0.03, 0.2, 0.02, 0.006), M.tail, sx * 0.985, yTl - 0.13, zT + 0.004, 0, 0, 0, false);
      spots(0.78, yN - 0.03, zN - 0.02);
      // the panel seams: the doors' edges, the tailgate's, the hood's; all frameless - no handles
      const seam = (a, b) => tubeAB(body, a, b, 0.0035, M.seam, 5);
      for (const sx of [-1, 1]) {
        const xs = (y) => sx * (Wlo + (Wc - Wlo) * clamp((y - 0.5) / (yBe - 0.5), 0, 1) + 0.002);
        for (const z of [zF + 0.64, zBp, zSg1 + 0.14]) seam(V3(xs(0.6), 0.6, z), V3(xs(yBe - 0.01), yBe - 0.01, z));
        seam(V3(xs(0.6), 0.6, zF + 0.64), V3(xs(0.6), 0.6, zSg1 + 0.14));
        // the hood's shut line along each side, and the mirror on its black stalk
        seam(V3(sx * 0.92, yTop(zN + 0.05) + 0.004, zN + 0.05), V3(sx * 0.9, yTop(zWs - 0.04) + 0.004, zWs - 0.04));
        const my = yBe + 0.1, mz = zSg0 + 0.08;
        // (the stalk from a foot on the window's front corner - it stopped short of the glass)
        add(body, mergeGeos([tubeG(V3(sx * 0.955, my - 0.02, mz), V3(sx * 1.1, my + 0.03, mz + 0.02), 0.016, 10), put(rbox(0.026, 0.06, 0.1, 0.01), sx * 0.972, my - 0.03, mz, 0, 0, sx * 0.4)]), M.black, 0, 0, 0);
        const mh = add(body, facesGeo([[0, -0.05, -0.06], [0, 0.05, -0.06], [0, 0.06, 0.05], [0, -0.05, 0.06], [0.2, -0.04, 0.02], [0.2, 0.05, 0.02]], [[0, 1, 5, 4], [1, 2, 5], [2, 3, 4, 5], [3, 0, 4], [0, 3, 2, 1]]), M.paint, sx * 1.08, my + 0.04, mz + 0.02);
        if (sx < 0) mh.scale.x = -1;
        add(body, new THREE.PlaneGeometry(0.16, 0.08), M.chrome, sx * 1.16, my + 0.045, mz + 0.069, 0, sx * 0.19, 0, false);
      }
      seam(V3(-0.9, yTop(zN + 0.05) + 0.004, zN + 0.05), V3(0.9, yTop(zN + 0.05) + 0.004, zN + 0.05));
      seam(V3(-0.96, yTl - 0.08, zT + 0.002), V3(0.96, yTl - 0.08, zT + 0.002));
      // the one big wiper, parked along the bottom of the windscreen
      { const y0 = yTop(zWs + 0.06) + 0.012; tubeAB(body, V3(-0.86, y0, zWs + 0.06), V3(0.62, y0 + 0.01, zWs + 0.1), 0.01, M.black, 6);
        tubeAB(body, V3(0.62, y0 + 0.01, zWs + 0.1), V3(0.7, y0 - 0.01, zWs + 0.02), 0.012, M.black, 6); }
      // detail (the small parts gathered by material and merged)
      { const bl = [], st = [], sm = [], hd = [], am = [], rd = [], gl = [];
        // the vault's tonneau: its slats, each no wider than the bed is there, the rails they run in and the pull at the back
        const wT = (z) => section(z)[5][0];
        for (let z = zCab + 0.1; z < zT - 0.06; z += 0.075) { const w = wT(z) - 0.05; sm.push(put(new THREE.BoxGeometry(2 * w, 0.006, 0.011), 0, yTop(z) + 0.001, z, 0.2127)); }
        for (const sx of [-1, 1]) bl.push(tubeG(V3(sx * (wT(zCab + 0.05) - 0.03), yTop(zCab + 0.05) + 0.004, zCab + 0.05), V3(sx * (wT(1.4) - 0.03), yTop(1.4) + 0.004, 1.4), 0.011, 6), tubeG(V3(sx * (wT(1.4) - 0.03), yTop(1.4) + 0.004, 1.4), V3(sx * (wT(zT - 0.04) - 0.03), yTop(zT - 0.04) + 0.004, zT - 0.04), 0.011, 6));
        bl.push(put(rbox(0.3, 0.014, 0.05, 0.005), 0, yTop(zT - 0.1) + 0.006, zT - 0.1, 0.2127));
        // the front: the headlamps and a cooling slot in the bumper, the camera under the light bar, parking sensors; a
        // dark reveal under each light bar
        const f = (x, y) => hb(V3(0, 0, 1), x, y), b = (x, y) => hb(V3(0, 0, -1), x, y);
        for (const sx of [-1, 1]) {
          const h = f(sx * 0.72, 0.575); bl.push(onG(rbox(0.34, 0.082, 0.02, 0.008), h, 0.004)); for (const dx of [-0.075, 0.075]) { const q = f(sx * 0.72 + dx, 0.575); hd.push(onG(rbox(0.125, 0.042, 0.012, 0.005), q, 0.012)); }
          for (const x of [0.46, 0.9]) { const q = f(sx * x, x > 0.6 ? 0.6 : 0.575); gl.push(onG(cylZ(0.016, 0.016, 0.006, 16), q, 0.002)); }
        }
        { const h = f(0, 0.575); gl.push(onG(rbox(0.74, 0.072, 0.012, 0.005), h, 0.002)); for (let k = 0; k < 3; k++) st.push(onG(rbox(0.7, 0.007, 0.016, 0.002), f(0, 0.557 + k * 0.018), 0.006)); }
        { const h = f(0, 0.93); bl.push(onG(rbox(0.09, 0.05, 0.02, 0.006), h, 0.002)); gl.push(onG(cylZ(0.013, 0.013, 0.012, 18), h, 0.011)); bl.push(rbox(1.94, 0.012, 0.012, 0.003).translate(0, yN - 0.047, zN + 0.004)); }
        // the tail: the shut lines down the gate's sides, its release and camera, reflectors, sensors and the gate's step in
        // the bumper, the receiver under it with its chain loops
        bl.push(rbox(1.9, 0.012, 0.012, 0.003).translate(0, yTl - 0.057, zT + 0.002)); for (const sx of [-1, 1]) sm.push(tubeG(V3(sx * 0.955, yTl - 0.08, zT + 0.002), V3(sx * 0.94, 0.6, zT + 0.002), 0.0035, 5));
        { const h = b(0, 0.99); bl.push(onG(rbox(0.16, 0.034, 0.012, 0.005), h, 0.002)); gl.push(onG(cylZ(0.01, 0.01, 0.012, 16), h, 0.007)); }
        for (const sx of [-1, 1]) { rd.push(onG(rbox(0.2, 0.03, 0.01, 0.004), b(sx * 0.72, 0.47), 0.003)); for (const x of [0.34, 0.9]) gl.push(onG(cylZ(0.016, 0.016, 0.006, 16), b(sx * x, 0.5), 0.002)); st.push(new THREE.TorusGeometry(0.024, 0.006, 6, 16).rotateY(Math.PI / 2).translate(sx * 0.07, 0.335, zT + 0.0)); }
        for (const x of [-0.5, 0, 0.5]) bl.push(rbox(0.4, 0.012, 0.045, 0.004).translate(x, 0.584, zT + 0.018)); for (let k = 0; k < 3; k++) for (const x of [-0.5, 0, 0.5]) st.push(rbox(0.36, 0.004, 0.007, 0.0015).translate(x, 0.591, zT + 0.006 + k * 0.012));
        { const o = new THREE.Shape(); rrPath(o, -0.04, -0.04, 0.04, 0.04, 0.008); const i = new THREE.Path(); rrPath(i, -0.027, -0.027, 0.027, 0.027, 0.004); o.holes.push(i); bl.push(new THREE.ExtrudeGeometry(o, { depth: 0.24, bevelEnabled: false, curveSegments: 3 }).translate(0, 0.325, zT - 0.2)); bl.push(rbox(0.17, 0.03, 0.2, 0.005).translate(0, 0.372, zT - 0.1)); }
        // the sides: the repeater cameras over the front flares, side markers in the flares, the charge port's door behind the
        // left back wheel, bolts along the rockers' sliders
        for (const sx of [-1, 1]) {
          const h = hb(V3(-sx, 0, 0), 1.135, zF + 0.3); bl.push(onG(rbox(0.1, 0.04, 0.03, 0.012), h, 0.006)); gl.push(onG(cylZ(0.0095, 0.0095, 0.012, 16), h, 0.018)); am.push(onG(rbox(0.05, 0.011, 0.01, 0.003), { p: h.p.clone().add(V3(0, 0, -0.056)), n: h.n }, 0.0));
          const lg = (z, y, s) => put(rbox(0.012, 0.09, 0.03, 0.004), sx * (Wlo + 0.05), y, z, s * 0.351); am.push(lg(zF - 0.53, 0.77, 1)); rd.push(lg(zR + 0.53, 0.77, -1));
          for (let k = 0; k < 7; k++) st.push(cylX(0.011, 0.011, 0.008, 6).translate(sx * (Wlo + 0.038), 0.55, zF + 0.86 + k * (zR - zF - 1.72) / 6));
          sm.push(tubeG(V3(sx * (Wlo + 0.037), 0.498, zF + 0.7), V3(sx * (Wlo + 0.037), 0.498, zR - 0.7), 0.004, 5));
        }
        { const h = hb(V3(1, 0, 0), 0.86, zR + 0.78), p = [[-0.075, -0.055], [0.075, -0.055], [0.075, 0.055], [-0.075, 0.055], [-0.075, -0.055]].map(([x, y]) => V3(x, y, 0)); sm.push(onG(runG(p, 0.0035, 5), h, 0.0005)); st.push(onG(rbox(0.05, 0.005, 0.004, 0.001), h, 0.001)); }
        // inside: headrests, the console with its pad and cup rings; a firewall and the dash's deep shelf up to the glass (the
        // nose and the wheels showed over the dash), a bright line and the air slot along the dash, door cards and armrests
        const sh = [], tr = []; for (const sx of [-1, 1]) bl.push(put(rbox(0.28, 0.2, 0.1, 0.04), sx * 0.44, 1.5, 0.22, 0.2));
        bl.push(rbox(0.32, 0.2, 0.9, 0.04).translate(0, 0.86, -0.2)); gl.push(rbox(0.12, 0.01, 0.16, 0.004).translate(0, 0.965, -0.3)); for (const z of [-0.08, 0.04]) tr.push(new THREE.TorusGeometry(0.038, 0.005, 8, 26).rotateX(Math.PI / 2).translate(0, 0.962, z));
        sh.push(rbox(1.92, 0.03, 0.42, 0.01).translate(0, 1.145, -1.28)); { const fw = new THREE.Shape(); [[-0.95, 0.63], [0.95, 0.63], [0.96, 1.19], [0.87, 1.415], [-0.87, 1.415], [-0.96, 1.19]].forEach(([x, y], k) => (k ? fw.lineTo(x, y) : fw.moveTo(x, y))); sh.push(new THREE.ExtrudeGeometry(fw, { depth: 0.01, bevelEnabled: false }).translate(0, 0, zWs + 0.015)); } for (const sx of [-1, 1]) { sh.push(new THREE.BoxGeometry(0.01, 0.55, 2.0).translate(sx * 0.955, 0.92, -0.46), rbox(0.08, 0.06, 0.6, 0.02).translate(sx * 0.92, 1.0, -0.2)); tr.push(rbox(0.014, 0.02, 0.14, 0.005).translate(sx * 0.945, 1.12, -0.42)); }
        // the roof rails' and B-pillars' trims (from the seats the pillars were see-through slits of daylight: the shell has no inside)
        for (const sx of [-1, 1]) { const e = (z, i) => { const s = section(z)[i]; return V3(sx * (s[0] - 0.02), s[1] - 0.014, z); }; for (const [z0, z1] of [[zWs + 0.02, zA], [zA, zCab - 0.02]]) sh.push(tubeG(e(z0, 4), e(z1, 4), 0.017, 8)); sh.push(tubeG(e(zBp, 4), V3(sx * (section(zBp)[3][0] - 0.03), section(zBp)[3][1], zBp), 0.038, 10)); }
        tr.push(rbox(1.78, 0.006, 0.008, 0.002).translate(0, 1.122, -0.758)); gl.push(rbox(1.7, 0.016, 0.008, 0.003).translate(0, 1.092, -0.758));
        addAll(body, sh, M.black); addAll(body, tr, M.alu); addAll(body, bl, M.black, true); addAll(body, st, M.steel); addAll(body, sm, M.seam); addAll(body, hd, M.head); addAll(body, am, M.amber); addAll(body, rd, M.tail); addAll(body, gl, M.visor); }
      // inside: the seats, the dash across the cab with the big screen in the middle, the squircle wheel on the left
      // (the seats sit low and forward: the glass roof over the front row is ~1.74 m up)
      for (const sx of [-1, 1]) {
        add(body, rbox(0.52, 0.12, 0.52, 0.05), M.seat, sx * 0.44, 0.78, -0.16);
        add(body, rbox(0.52, 0.62, 0.12, 0.05), M.seat, sx * 0.44, 1.1, 0.12, 0.2, 0, 0);
        add(body, rbox(0.52, 0.12, 0.52, 0.05), M.seat, sx * 0.44, 0.8, 0.62);
      }
      add(body, rbox(1.9, 0.16, 0.4, 0.04), M.black, 0, 1.08, -0.96);
      add(body, rbox(1.9, 0.3, 1.0, 0.04), M.black, 0, 0.72, -0.9);
      add(body, rbox(1.9, 0.04, 3.2, 0.02), M.black, 0, 0.64, 0.1);
      SW = steering(V3(-0.44, 1.1, -0.66), 0.45, 0.17, 'squircle');
      cluster = { parent: body, pos: V3(0.05, 1.26, -0.86), rot: -0.35, w: 0.44, h: 0.26 };
      add(body, rbox(0.46, 0.28, 0.02, 0.01), M.black, 0.05, 1.26, -0.87, -0.35, 0, 0);
      driver = person({ hip: V3(-0.44, 0.84, -0.12), lean: 0.28, hands: [V3(-0.58, 1.12, -0.6), V3(-0.3, 1.12, -0.6)],
        knee: { dx: 0.1, y: 0.98, z: -0.6 }, foot: { dx: 0.12, y: 0.7, z: -1.05 }, helmet: false });
      P.hideCockpit.push(driver);
    };

    // ---------------------------------------------------------------- Golf Cart (std / lsv / hot / busa)
    // A two-seat cart: the rounded front cowl over the front wheels with the dash behind it, a rubber-matted floorboard,
    // the seat pod and the rear body over the back wheels, and (standard / LSV) a roof on four struts. Standard: a bag
    // rack with two golf bags; LSV: windscreen, lights, mirrors, bigger wheels; Hot Rod: no roof, a chrome roll hoop,
    // racing buckets, fat tyres on deep-dish wheels; Record: stretched and lowered, the Hayabusa bare behind the seat
    // with its headers into a megaphone, a wheelie bar; Jet: stretched, lowered and widened, a turbojet on a cradle over
    // the back axle (bellmouth, spinning compressor face, afterburner can, a flame out of it), a tail fin, a nose cone
    B.golf = () => {
      const V = ENGINE, STD = V === 'std' || V === 'ev', LSV = V === 'lsv', HOT = V === 'hot', REC = V === 'busa', JET = V === 'jet' || V === 'mega';
      WF = REC ? 0.22 : HOT ? 0.225 : JET ? 0.205 : 0.215; WR = REC ? 0.3 : HOT ? 0.27 : JET ? 0.225 : 0.215;
      wheelStyle = STD ? { rim: 'cart', rimR: 0.1, tread: 'road' } : LSV || JET ? { rim: 'alloy5', rimR: 0.152, tread: 'road' }
        : HOT ? { rim: 'deepdish', rimR: 0.165, tread: 'slick' } : { rim: 'steel5', rimR: 0.15, tread: 'slick' };
      const low = REC || JET ? 0.1 : HOT ? 0.06 : 0;          // (dropped)
      const wyF = 2 * RF + 0.03, wyR = 2 * RR + 0.03;          // clearance over the tyres
      M.seatC = new THREE.MeshStandardMaterial({ color: STD ? 0xd8cdb4 : LSV ? 0x2a2a2c : 0x151517, roughness: 0.65 });
      M.mat = new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: 0.95 });
      // the front cowl, over the front wheels
      const cw = loft([{ z: zF - 0.47, w: 0.3, yb: 0.3 - low, yt: 0.5 - low * 0.5, n: 3 }, { z: zF - 0.4, w: 0.46, yb: 0.26 - low, yt: 0.62 - low * 0.5, n: 3.2 },
        { z: zF - 0.26, w: 0.6, yb: Math.max(0.4, wyF - 0.08), yt: 0.72 - low * 0.5, n: 3.5 }, { z: zF - 0.08, w: 0.64, yb: wyF, yt: 0.77 - low * 0.5, n: 4 },
        { z: zF + 0.2, w: 0.64, yb: wyF, yt: 0.84 - low * 0.5, n: 4 }, { z: zF + 0.27, w: 0.6, yb: Math.max(0.32 - low, 2 * RF - 0.15), yt: 0.86 - low * 0.5, n: 4 }], { seg: 36 });
      add(body, cw, M.paint, 0, 0, 0);
      // (the trailing lip no lower than the tyre lets it: on the bigger wheels it came down through the tyres' rear tops)
      add(body, rbox(0.9, 0.1, 0.1, 0.04), M.black, 0, 0.3 - low, zF - 0.47);          // bumper
      // (the front beam into the hubs and its transverse leaf on it, inboard of the tyres: under the cowl the front wheels
      // were held by nothing)
      tubeAB(body, V3(-(trackF / 2 - 0.05), RF, zF), V3(trackF / 2 - 0.05, RF, zF), 0.025, M.black, 10);
      add(body, rbox(trackF - WF - 0.2, 0.03, 0.06, 0.01), M.black, 0, RF + 0.05, zF);
      // the dash, floorboard, seat pod, seat, the rear body over the back wheels
      // (the seat pod's back 2 cm clear of the rear tyre, as on the standard cart - the LSV's and Hot Rod's bigger tyres ran
      // 3 and 1.5 cm into its back corners)
      const zD = zF + 0.28, zS1 = REC ? zR - 0.45 : JET ? zR - 0.72 : zR - Math.max(0.25, RR + 0.02), zS0 = zS1 - 0.58;
      add(body, rbox(1.12, 0.14, 0.1, 0.03), M.black, 0, 0.8 - low * 0.5, zD);
      add(body, rbox(1.02, 0.05, zS0 - zD, 0.02), M.mat, 0, 0.3 - low, (zD + zS0) / 2);
      add(body, rbox(1.12, 0.32, zS1 - zS0, 0.05), M.paint, 0, 0.46 - low, (zS0 + zS1) / 2);
      const seats = HOT || REC || JET ? [-0.26, 0.26] : [0];
      for (const x of seats) {
        const w = seats.length > 1 ? 0.46 : 1.06;
        add(body, rbox(w, 0.1, 0.48, 0.04), M.seatC, x, 0.67 - low, (zS0 + zS1) / 2);
        add(body, rbox(w, seats.length > 1 ? 0.6 : 0.42, 0.09, 0.04), M.seatC, x, (seats.length > 1 ? 1.0 : 0.95) - low, zS1 - 0.02, 0.18, 0, 0);
        if (seats.length > 1) for (const dx of [-0.2, 0.2]) add(body, rbox(0.07, 0.36, 0.14, 0.03), M.seatC, x + dx, 0.88 - low, zS1 - 0.08, 0.18, 0, 0);
      }
      if (!REC && !JET) {
        add(body, rbox(0.72, 0.26, 0.7, 0.04), M.black, 0, 0.4 - low, zR + 0.05);
        add(body, rbox(1.22, 0.24, 0.76, 0.06), M.paint, 0, wyR + 0.1, zR + 0.05);
      } else for (const sx of [-1, 1]) add(body, arcGeo(zR, RR, RR + 0.03, RR + 0.07, 0.15, Math.PI - 0.1, WR + 0.04), M.paint, sx * trackR / 2 - (WR + 0.04) / 2, 0, 0);
      add(body, rbox(1.1, 0.1, 0.12, 0.04), M.black, 0, 0.3 - low, zR + 0.45);          // rear bumper
      if (JET) {
        // the jet carts' back end, one piece with the seat pod: a deck in the body color from the seat back to the
        // bumper, out to just inside the back tyres (the fenders' ends sit on it), and two posts at the back carrying
        // the tail lights - the engine's pylon stands on the deck
        const dh = trackR / 2 - WR / 2 - 0.012, dz0 = zS1 - 0.03, dz1 = zR + 0.44;
        add(body, rbox(dh * 2, 0.12, dz1 - dz0, 0.03), M.paint, 0, 0.3, (dz0 + dz1) / 2);
        for (const sx of [-1, 1]) add(body, rbox(0.14, 0.27, 0.05, 0.015), M.paint, sx * 0.45, 0.43, zR + 0.42);
      }
      const yTl = REC || JET ? 0.62 - low : Math.max(0.62 - low, wyR + 0.07);   // (up on the body's back: on the bigger tyres' higher bodies they hung off its bottom edge)
      for (const sx of [-1, 1]) { const t = add(body, rbox(0.12, 0.05, 0.02, 0.01), M.tail, sx * 0.45, yTl, zR + 0.44); t.castShadow = false; }
      // the steering column and wheel (on the left), the driver
      tubeAB(body, V3(-0.24, 0.32 - low, zD - 0.05), V3(-0.24, 0.9 - low, zD + 0.2), 0.025, M.black);
      SW = steering(V3(-0.24, 0.93 - low, zD + 0.23), 0.95, 0.19);
      cluster = { parent: body, pos: V3(-0.24, 0.8 - low * 0.5, zD + 0.056), rot: 0, w: 0.14, h: 0.07 };   // (on the dash's face - it was inside the cowl)
      driver = person({ hip: V3(-0.26, 0.72 - low, zS0 + 0.3), lean: 0.14, hands: [V3(-0.38, 0.97 - low, zD + 0.25), V3(-0.1, 0.97 - low, zD + 0.25)],
        knee: { dx: 0.11, y: 0.8 - low, z: zD + 0.3 }, foot: { dx: 0.14, y: 0.345 - low, z: zD + 0.215 }, helmet: REC || HOT || JET });
      // detail (the small parts gathered by material and merged): the toe board that closes the cowl off from the cabin
      // (you looked through under the dash at the road), the pedals on it, the mat's ribs and the sills' bright edges
      const bl = [], ch = [], st = [], sq = [], am = [], rd = [], race = HOT || REC || JET, dY = 0.8 - low * 0.5, zd = zD + 0.05, fY = 0.325 - low, wyT = wyR + 0.22;
      // (the display in its bezel on the dash; the frame's two rails from the floor forward over the front beam to the bumper,
      // so the axle, the bumper and the cowl all hang on something, and the back axle out to the hubs)
      bl.push(rbox(0.166, 0.094, 0.012, 0.005).translate(-0.24, dY, zd + 0.001)); for (const sx of [-1, 1]) bl.push(rbox(0.05, 0.046, zD - zF + 0.56, 0.008).translate(sx * 0.15, Math.max(0.3 - low, RF - 0.005), (zD + zF - 0.4) / 2));
      if (!REC && !JET) st.push(cylX(0.026, 0.026, trackR - WR + 0.004, 14).translate(0, RR, zR)); if (STD) for (const sx of [-1, 1]) bl.push(rbox(0.06, 0.05, 0.12, 0.006).translate(sx * 0.26, RR + 0.036, zR));   // (its pads under the body)
      bl.push(rbox(1.06, dY - 0.05 - fY + 0.02, 0.012, 0.004).translate(0, (dY - 0.05 + fY) / 2 - 0.01, zD + 0.042));
      for (const [x, w, h] of [[-0.31, 0.09, 0.07], [-0.15, 0.06, 0.12]]) { st.push(put(rbox(w, h, 0.012, 0.004), x, 0.43 - low, zD + 0.085, -0.5)); for (const d of [-0.02, 0, 0.02]) bl.push(put(rbox(w - 0.014, 0.006, 0.006, 0.002), x, 0.433 - low + d * 0.88, zD + 0.091 - d * 0.48, -0.5)); bl.push(tubeG(V3(x, 0.43 - low, zD + 0.08), V3(x, 0.4 - low, zD + 0.04), 0.009, 8)); }
      for (let k = 0; k < 12; k++) bl.push(rbox(0.92, 0.007, 0.014, 0.002).translate(0, fY + 0.002, zD + 0.07 + (k + 0.5) * (zS0 - zD - 0.09) / 12)); for (const sx of [-1, 1]) st.push(rbox(0.018, 0.03, zS0 - zD - 0.02, 0.004).translate(sx * 0.512, 0.312 - low, (zD + zS0) / 2));
      // the seat pod's face: the forward / reverse switch on its plate, the key with its tag; louvres in its sides
      bl.push(rbox(0.12, 0.075, 0.014, 0.006).translate(0.28, 0.5 - low, zS0 - 0.005), cylZ(0.024, 0.026, 0.014, 18).translate(0.28, 0.5 - low, zS0 - 0.016)); ch.push(put(rbox(0.016, 0.056, 0.016, 0.005), 0.29, 0.518 - low, zS0 - 0.028, 0, 0, -0.5));
      ch.push(cylZ(0.017, 0.017, 0.014, 16).translate(0.12, 0.5 - low, zS0 - 0.006), rbox(0.004, 0.026, 0.024, 0.001).translate(0.12, 0.5 - low, zS0 - 0.022)); bl.push(rbox(0.03, 0.045, 0.004, 0.002).translate(0.12, 0.468 - low, zS0 - 0.03));
      if (!race) for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) bl.push(put(rbox(0.008, 0.012, 0.26, 0.003), sx * 0.561, 0.41 - low + k * 0.024, (zS0 + zS1) / 2, 0, 0, sx * 0.4));
      const num = (n, fg, bg) => new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c, w) => { c.fillStyle = bg; c.fillRect(0, 0, w, w); c.lineWidth = 6; c.strokeStyle = fg; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 5, 0, 7); c.stroke(); c.fillStyle = fg; c.font = 'bold 70px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, w / 2, w / 2 + 4); }), roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
      if (race) { const nm = num(HOT ? '9' : REC ? '27' : '1', '#f2f2ee', '#141416'), ng = new THREE.CircleGeometry(0.115, 28); for (const sx of [-1, 1]) add(body, ng, nm, sx * 0.5625, 0.46 - low, (zS0 + zS1) / 2, 0, sx * Math.PI / 2, 0, false); }
      // the seats: piping round the cushions and backs and stitched seams across; the bench's back on two flat bars; in the
      // buckets a harness - its shoulder straps over the backs, laid down over the empty seat to the buckle
      const pcol = STD ? 0x8c7a55 : LSV ? 0x6a6c70 : 0xb01818, w2 = race ? 0.23 : 0.53, bh = race ? 0.3 : 0.21, by = (race ? 1.0 : 0.95) - low, loop = (hw, hh, z, r) => pathG([[-hw + 0.02, -hh], [hw - 0.02, -hh], [hw, -hh + 0.02], [hw, hh - 0.02], [hw - 0.02, hh], [-hw + 0.02, hh], [-hw, hh - 0.02], [-hw, -hh + 0.02]].map(([x, y]) => V3(x, y, z)), r, 6, 56, true);
      const red = []; for (const x of seats) {
        const bm = new THREE.Matrix4().compose(V3(x, by, zS1 - 0.02), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0, 0)), V3(1, 1, 1)), on = (g) => g.applyMatrix4(bm);
        sq.push(put(loop(w2 - 0.04, 0.2, 0, 0.0045), x, 0.721 - low, (zS0 + zS1) / 2, -Math.PI / 2), on(loop(w2 - 0.04, bh - 0.04, -0.045, 0.0045)), on(loop(w2 - 0.04, bh - 0.04, 0.045, 0.0045)));
        for (const dx of race ? [-0.07, 0.07] : [-0.25, 0, 0.25]) sq.push(...(race && x > 0 ? [] : [on(tubeG(V3(dx, -bh + 0.045, -0.0455), V3(dx, bh - 0.045, -0.0455), 0.003, 5))]), tubeG(V3(x + dx, 0.7205 - low, zS0 + 0.1), V3(x + dx, 0.7205 - low, zS1 - 0.1), 0.003, 5));
        if (race) for (const dx of [-0.075, 0.075]) { red.push(on(rbox(0.045, 0.34, 0.005, 0.002).translate(dx, bh - 0.16, 0.049)), on(rbox(0.045, 0.005, 0.098, 0.002).translate(dx, bh + 0.003, 0))); if (x > 0) { red.push(on(rbox(0.045, bh * 2 - 0.02, 0.005, 0.002).translate(dx, 0.01, -0.049))); red.push(put(rbox(0.045, 0.005, 0.2, 0.002), x + dx * 0.6, 0.7245 - low, zS1 - 0.2, 0, Math.sign(dx) * 0.22)); red.push(rbox(0.13, 0.005, 0.045, 0.002).translate(x + Math.sign(dx) * 0.1, 0.7245 - low, zS1 - 0.3)); } }
        else for (const dx of [-0.32, 0.32]) bl.push(on(rbox(0.045, 0.4, 0.01, 0.003).translate(dx, -0.1, 0.05)));
      }
      if (race) { ch.push(new THREE.CylinderGeometry(0.03, 0.03, 0.014, 20).translate(0.26, 0.732 - low, zS1 - 0.3)); addAll(body, red, new THREE.MeshStandardMaterial({ color: 0xa81616, roughness: 0.85 })); }
      addAll(body, sq, new THREE.MeshStandardMaterial({ color: pcol, roughness: 0.7 }));
      // the cowl: the fleet number on its nose over a slatted air slot; in the dash, cup holders and a locker - or the racers'
      // switches and the red kill button
      if (!JET) { if (!race) onSurf(body, new THREE.CircleGeometry(0.075, 28), num(STD ? '14' : '3', '#1d5a2a', '#ffffff'), hitAt(cw, V3(0, 0, 1), 0, 0.53), 0.004);
        for (let k = 0; k < 4; k++) for (let j = 0; j < 5; j++) { const h = hitAt(cw, V3(0, 0, 1), -0.14 + j * 0.07, 0.385 - low * 0.8 + k * 0.022); if (h) bl.push(onG(rbox(0.066, 0.009, 0.01, 0.003), h, 0.001)); } }
      if (!race) { for (const x of [0.12, 0.26]) { bl.push(new THREE.CylinderGeometry(0.034, 0.034, 0.008, 20).translate(x, dY + 0.069, zD)); st.push(new THREE.TorusGeometry(0.036, 0.005, 8, 26).rotateX(Math.PI / 2).translate(x, dY + 0.073, zD)); }
        st.push(runG([[-0.02, -0.045], [0.38, -0.045], [0.38, 0.04], [-0.02, 0.04], [-0.02, -0.045]].map(([x, y]) => V3(x + 0.05, dY + y, zd + 0.0005)), 0.003, 5), rbox(0.05, 0.012, 0.01, 0.003).translate(0.23, dY + 0.015, zd + 0.003)); }
      else { st.push(rbox(0.3, 0.07, 0.006, 0.002).translate(0.12, dY, zd + 0.001)); for (let k = 0; k < 4; k++) ch.push(put(cylZ(0.0045, 0.006, 0.026, 8), 0.02 + k * 0.045, dY + 0.004, zd + 0.014, k & 1 ? 0.35 : -0.35)); rd.push(cylZ(0.016, 0.018, 0.016, 18).translate(0.225, dY, zd + 0.01)); }
      if (STD) add(SW.sw, new THREE.BoxGeometry(0.11, 0.08, 0.003), [M.steel, M.steel, M.steel, M.steel, new THREE.MeshStandardMaterial({ roughness: 0.7, map: canvasTex(176, 128, (c, w, h) => { c.fillStyle = '#f4f2ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d5a2a'; c.fillRect(0, 0, w, 20); c.strokeStyle = '#8a9a8a'; c.lineWidth = 2; for (let k = 1; k < 10; k++) { c.beginPath(); c.moveTo(k * w / 10, 20); c.lineTo(k * w / 10, h); c.stroke(); } for (let k = 1; k < 6; k++) { c.beginPath(); c.moveTo(0, 20 + k * 18); c.lineTo(w, 20 + k * 18); c.stroke(); } }) }), M.steel], 0, 0, 0.0285, 0, 0, 0, false);   // (the scorecard in the wheel's hub)
      // the lamps' round shells and bright rims; the tail lamps' bezels; ribbed deck strips and the lid's shut line on the back
      const lx = LSV ? 0.34 : 0.3, ly = LSV ? 0.58 : 0.55 - low, lz = LSV ? zF - 0.44 : zF - 0.45, lr = LSV ? 0.055 : 0.05; if (LSV || HOT || JET) for (const sx of [-1, 1]) { bl.push(cylZ(lr + 0.006, lr + 0.006, 0.09, 22).translate(sx * lx, ly, lz + 0.036)); ch.push(new THREE.TorusGeometry(lr + 0.001, 0.007, 8, 26).translate(sx * lx, ly, lz - 0.014)); for (const d of [-0.02, 0, 0.02]) st.push(rbox(0.0025, 2 * lr * 0.88, 0.003, 0.001).translate(sx * lx + d, ly, lz - 0.0155 - (LSV ? 0.005 : 0))); }
      for (const sx of [-1, 1]) bl.push(rbox(0.14, 0.07, 0.014, 0.006).translate(sx * 0.45, yTl, zR + 0.434));
      if (!REC && !JET) {
        bl.push(runG([[-0.55, zR - 0.27], [0.55, zR - 0.27], [0.55, zR + 0.37], [-0.55, zR + 0.37], [-0.55, zR - 0.27]].map(([x, z]) => V3(x, wyT + 0.0005, z)), 0.0035, 5)); for (const sx of [-1, 1]) { st.push(rbox(0.05, 0.035, 0.012, 0.004).translate(sx * 0.25, wyT - 0.05, zR + 0.434)); bl.push(rbox(0.06, 0.05, 0.12, 0.008).translate(sx * 0.28, 0.34 - low, zR + 0.4)); rd.push(rbox(0.008, 0.03, 0.08, 0.003).translate(sx * 0.611, wyT - 0.12, zR + 0.3)); am.push(rbox(0.008, 0.03, 0.08, 0.003).translate(sx * 0.561, 0.55 - low, zS0 + 0.08)); }
        if (!STD) for (let k = 0; k < 9; k++) bl.push(rbox(0.035, 0.009, 0.54, 0.003).translate(-0.44 + k * 0.11, wyT + 0.002, zR + 0.05));
        if (LSV) { plateAt(body, 0, wyT - 0.13, zR + 0.442, 0, 0.62); for (const sx of [-1, 1]) am.push(rbox(0.05, 0.05, 0.02, 0.008).translate(sx * 0.35, yTl, zR + 0.44)); }
      }
      if (STD || LSV) for (const sx of [-1, 1]) pipe(body, [V3(sx * 0.53, 0.7, zS0 + 0.05), V3(sx * 0.56, 0.9, zS0 + 0.15), V3(sx * 0.56, 0.92, zS0 + 0.4), V3(sx * 0.53, 0.72, zS1 - 0.04)], 0.014, M.chrome, 8);   // (hip-restraint hoops)
      if (STD) {
        // the ball washer on its post by the rear corner, a ball in it and its plunger's knob; the sand bottle in its ring by the bags
        bl.push(tubeG(V3(0.53, wyT, zR + 0.36), V3(0.53, wyT + 0.4, zR + 0.36), 0.014, 10), new THREE.CylinderGeometry(0.035, 0.04, 0.012, 18).translate(0.53, wyT + 0.005, zR + 0.36), new THREE.SphereGeometry(0.018, 12, 8).translate(0.53, wyT + 0.655, zR + 0.36));
        add(body, mergeGeos([rbox(0.085, 0.15, 0.085, 0.02).translate(0.53, wyT + 0.47, zR + 0.36), new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20).translate(0.53, wyT + 0.55, zR + 0.36)]), new THREE.MeshStandardMaterial({ color: 0x1d5a2a, roughness: 0.5 }), 0, 0, 0); st.push(new THREE.CylinderGeometry(0.007, 0.007, 0.1, 10).translate(0.53, wyT + 0.6, zR + 0.36));
        add(body, mergeGeos([new THREE.LatheGeometry([[0.001, 0], [0.043, 0], [0.045, 0.02], [0.045, 0.2], [0.03, 0.235], [0.018, 0.245], [0.018, 0.27]].map(([r, y]) => new THREE.Vector2(r, y)), 20).translate(-0.535, wyT, zR + 0.3)]), new THREE.MeshStandardMaterial({ color: 0xc8a050, roughness: 0.8 }), 0, 0, 0);
        bl.push(new THREE.CylinderGeometry(0.021, 0.021, 0.035, 14).translate(-0.535, wyT + 0.28, zR + 0.3), new THREE.TorusGeometry(0.048, 0.006, 6, 22).rotateX(Math.PI / 2).translate(-0.535, wyT + 0.13, zR + 0.3), new THREE.CylinderGeometry(0.052, 0.052, 0.03, 20).translate(-0.535, wyT + 0.012, zR + 0.3), tubeG(V3(-0.49, wyT + 0.13, zR + 0.3), V3(-0.44, wyT + 0.02, zR + 0.3), 0.006, 6));
        // the bag stand: a hoop up behind the seat, a strap round each bag to it
        bl.push(pathG([V3(-0.4, wyT + 0.02, zR + 0.12), V3(-0.4, wyT + 0.56, zR + 0.3), V3(-0.36, wyT + 0.6, zR + 0.315), V3(0.36, wyT + 0.6, zR + 0.315), V3(0.4, wyT + 0.56, zR + 0.3), V3(0.4, wyT + 0.02, zR + 0.12)], 0.014, 8, 60));
      }
      if (LSV) for (const sx of [-1, 1]) {
        // the road version's lap-and-shoulder belts off the back struts, and its indicators
        bl.push(tubeG(V3(sx * 0.5, 1.42, zS1 + 0.13), V3(sx * 0.48, 0.74, zS1 - 0.08), 0.011, 6), rbox(0.05, 0.07, 0.03, 0.008).translate(sx * 0.5, 1.42, zS1 + 0.15), rbox(0.03, 0.06, 0.03, 0.006).translate(sx * 0.478, 0.75, zS1 - 0.085));
        { const h = hitAt(cw, V3(0, 0, 1), sx * 0.44, 0.52); bl.push(onG(rbox(0.09, 0.05, 0.014, 0.006), h, 0.002)); am.push(onG(rbox(0.074, 0.034, 0.016, 0.006), h, 0.008)); }
      }
      if (REC) {
        // the back end's frame, all in the open: two rails from the seat pod past the engine to the bumper, its mounts, the
        // axle's bearing plates and the final sprocket, stays up to the fenders, the lamps' bar on its posts, the pipe's strap,
        // and the braking parachute's pack on the bumper
        for (const sx of [-1, 1]) {
          bl.push(pathG([V3(sx * 0.3, 0.29, zS1 - 0.06), V3(sx * 0.3, 0.29, zR + 0.1), V3(sx * 0.3, 0.28, zR + 0.36), V3(sx * 0.3, 0.22, zR + 0.44)], 0.021, 10, 24)); for (const z of [zR - 0.32, zR - 0.08]) st.push(rbox(0.1, 0.03, 0.05, 0.005).translate(sx * 0.265, 0.29, z));
          st.push(rbox(0.016, 0.13, 0.11, 0.006).translate(sx * 0.325, RR, zR), tubeG(V3(sx * 0.24, RR, zR), V3(sx * (trackR / 2 - WR / 2 + 0.002), RR, zR), 0.022, 14));
          for (const d of [-1, 1]) bl.push(tubeG(V3(sx * 0.3, 0.29, zR + d * 0.2), V3(sx * (trackR / 2 - WR / 2 - 0.016), RR + (RR + 0.05) * 0.707, zR + d * (RR + 0.05) * 0.707), 0.012, 8));
          bl.push(tubeG(V3(sx * 0.42, 0.22, zR + 0.45), V3(sx * 0.42, 0.52, zR + 0.43), 0.013, 8));
        }
        bl.push(rbox(1.0, 0.03, 0.02, 0.006).translate(0, 0.505, zR + 0.426), tubeG(V3(0.3, 0.23, zR + 0.47), V3(0.3, 0.37, zR + 0.5), 0.009, 8)); st.push(cylX(0.105, 0.105, 0.008, 32).translate(-0.37, RR, zR));
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.2; ch.push(cylX(0.006, 0.006, 0.01, 6).translate(0.273, 0.3 + Math.cos(a) * 0.086, zR - 0.14 + Math.sin(a) * 0.086)); }
        add(body, rbox(0.24, 0.13, 0.13, 0.035), new THREE.MeshStandardMaterial({ color: 0x30343c, roughness: 0.9 }), -0.1, 0.31, zR + 0.47); addAll(body, [rbox(0.03, 0.136, 0.136, 0.004).translate(-0.16, 0.31, zR + 0.47), rbox(0.03, 0.136, 0.136, 0.004).translate(-0.04, 0.31, zR + 0.47), rbox(0.05, 0.02, 0.05, 0.004).translate(-0.1, 0.31, zR + 0.55)], new THREE.MeshStandardMaterial({ color: 0xa81616, roughness: 0.8 }));
      }
      if (JET) for (const sx of [-1, 1]) {
        // the jets' deck: its bolts, the fuel fillers, the fender stays' plates
        for (let k = 0; k < 5; k++) ch.push(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 6).translate(sx * (trackR / 2 - WR / 2 - 0.045), 0.362, zS1 + 0.06 + k * (zR + 0.32 - zS1) / 4)); ch.push(new THREE.CylinderGeometry(0.036, 0.04, 0.018, 22).translate(sx * 0.37, 0.367, zS1 + 0.13)); bl.push(new THREE.CylinderGeometry(0.05, 0.05, 0.008, 22).translate(sx * 0.37, 0.361, zS1 + 0.13));
      }
      addAll(body, bl, M.black, true); addAll(body, ch, M.chrome); addAll(body, st, M.steel); addAll(body, rd, M.tail); if (am.length) addAll(body, am, M.amber);
      if (STD || LSV) {
        // the roof on its struts
        const yR = 1.88;
        for (const sx of [-1, 1]) {
          tubeAB(body, V3(sx * 0.5, 0.82, zF + 0.24), V3(sx * 0.5, yR, zF + 0.2), 0.02, M.black);
          tubeAB(body, V3(sx * 0.5, 0.62, zS1 + 0.08), V3(sx * 0.5, yR, zS1 + 0.2), 0.02, M.black);
        }
        add(body, rbox(1.22, 0.05, zS1 - zF + 0.2, 0.025), STD ? M.white : M.black, 0, yR + 0.02, (zF + 0.1 + zS1 + 0.3) / 2);
        // (its moulded crown and gutters, the grab handles under its back edge, the struts' feet)
        { const zm = (zF + 0.1 + zS1 + 0.3) / 2, rl = zS1 - zF + 0.2, cr = [rbox(0.96, 0.03, rl - 0.22, 0.014).translate(0, yR + 0.052, zm)]; for (const x of [-0.3, 0, 0.3]) cr.push(rbox(0.05, 0.02, rl - 0.32, 0.008).translate(x, yR + 0.069, zm)); addAll(body, cr, STD ? M.white : M.black, true);
          const ft = []; for (const sx of [-1, 1]) { ft.push(rbox(0.012, 0.022, rl - 0.06, 0.004).translate(sx * 0.612, yR + 0.004, zm), pathG([V3(sx * 0.5, yR - 0.35, zS1 + 0.165), V3(sx * 0.5, yR - 0.33, zS1 + 0.21), V3(sx * 0.5, yR - 0.12, zS1 + 0.235), V3(sx * 0.5, yR - 0.1, zS1 + 0.19)], 0.011, 8, 20)); ft.push(rbox(0.08, 0.014, 0.09, 0.004).translate(sx * 0.5, 0.875, zF + 0.245), rbox(0.08, 0.05, 0.08, 0.006).translate(sx * 0.5, wyT + 0.02, zS1 + 0.09)); } addAll(body, ft, M.black, true); }
      }
      if (STD) {
        // the bag rack: two golf bags and their clubs
        add(body, rbox(0.9, 0.04, 0.4, 0.02), M.black, 0, wyR + 0.24, zR + 0.3);
        const bagM = [new THREE.MeshStandardMaterial({ color: 0x1d3160, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0x9c1b1b, roughness: 0.6 })];
        // (the wedges the bags stand on: leaning, their feet met the tray at one edge only)
        { const wd = new THREE.Shape(); wd.moveTo(-zR - 0.4, wyR + 0.25); wd.lineTo(-zR - 0.4, wyR + 0.252); wd.lineTo(-zR - 0.16, wyR + 0.338); wd.lineTo(-zR - 0.16, wyR + 0.25); wd.closePath(); addAll(body, [-0.2, 0.2].map((x) => new THREE.ExtrudeGeometry(wd, { depth: 0.2, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x - 0.1, 0, 0)), M.black); }
        [-0.2, 0.2].forEach((x, k) => {
          const bag = new THREE.Group(); bag.position.set(x, wyR + 0.29, zR + 0.28); bag.rotation.x = 0.35; body.add(bag);   // (its foot on the tray: a corner went through it)
          // (the bag with its pockets; the collar, base ring, shoulder strap, the stand's strap round it; zips and buckles)
          addAll(bag, [new THREE.CylinderGeometry(0.12, 0.13, 0.876, 24).translate(0, 0.442, 0), rbox(0.17, 0.3, 0.07, 0.025).translate(0, 0.27, 0.125), rbox(0.14, 0.17, 0.06, 0.022).translate(0, 0.6, 0.12), rbox(0.05, 0.36, 0.12, 0.02).translate(k ? 0.125 : -0.125, 0.34, 0.02)], bagM[k], true);
          addAll(bag, [new THREE.TorusGeometry(0.12, 0.013, 8, 26).rotateX(Math.PI / 2).translate(0, 0.88, 0), new THREE.CylinderGeometry(0.135, 0.135, 0.04, 24, 1).translate(0, 0.02, 0), new THREE.CylinderGeometry(0.112, 0.112, 0.008, 24).translate(0, 0.879, 0), pathG([V3(k ? -0.1 : 0.1, 0.8, 0.07), V3(k ? -0.16 : 0.16, 0.66, 0.1), V3(k ? -0.17 : 0.17, 0.42, 0.1), V3(k ? -0.11 : 0.11, 0.26, 0.08)], 0.012, 6, 20), new THREE.CylinderGeometry(0.126, 0.1265, 0.03, 26, 1, true).translate(0, 0.51, 0), rbox(0.05, 0.03, 0.09, 0.006).translate(0, 0.51, -0.155)], M.black);
          addAll(bag, [rbox(0.13, 0.006, 0.006, 0.002).translate(0, 0.385, 0.16), rbox(0.11, 0.006, 0.006, 0.002).translate(0, 0.665, 0.15), rbox(0.036, 0.036, 0.008, 0.003).translate(0.0, 0.51, 0.13)], M.chrome);
          for (let c = 0; c < 5; c++) { const a = c * 1.26; tubeAB(bag, V3(Math.cos(a) * 0.06, 0.8, Math.sin(a) * 0.06), V3(Math.cos(a) * 0.07, 1.06, Math.sin(a) * 0.07), 0.008, M.steel, 6);
            add(bag, rbox(0.07, 0.035, 0.04, 0.01), c < 3 ? M.steel : M.black, Math.cos(a) * 0.075, 1.07, Math.sin(a) * 0.075); }
        });
      }
      if (LSV) {
        const ws = add(body, new THREE.PlaneGeometry(1.1, 0.95), M.glass, 0, 1.36, zF + 0.2, -0.04, 0, 0, false); ws.castShadow = false;
        // (its frame, clips on the struts, the wiper)
        const wf = new THREE.Group(); wf.position.copy(ws.position); wf.rotation.copy(ws.rotation); body.add(wf);
        addAll(wf, [runG([[-0.55, -0.475], [0.55, -0.475], [0.55, 0.475], [-0.55, 0.475], [-0.55, -0.475]].map(([x, y]) => V3(x, y, 0)), 0.011, 8), ...[-1, 1].flatMap((sx) => [-0.3, 0.3].map((y) => rbox(0.05, 0.04, 0.05, 0.006).translate(sx * 0.51, y, 0.012))), tubeG(V3(-0.3, -0.45, -0.014), V3(-0.02, -0.4, -0.016), 0.006, 6), tubeG(V3(-0.27, -0.44, -0.007), V3(0.05, -0.385, -0.007), 0.006, 6), new THREE.CylinderGeometry(0.018, 0.018, 0.03, 14).rotateX(Math.PI / 2).translate(-0.3, -0.45, -0.01)], M.black);
        for (const sx of [-1, 1]) {
          add(body, cylZ(0.055, 0.055, 0.04, 20), M.head, sx * 0.34, 0.58, zF - 0.44);
          tubeAB(body, V3(sx * 0.5, 1.15, zF + 0.2), V3(sx * 0.62, 1.2, zF + 0.16), 0.01, M.black);
          // (the mirrors face back along the cart: they were turned side on)
          add(body, rbox(0.15, 0.095, 0.03, 0.012), M.black, sx * 0.68, 1.2, zF + 0.16); add(body, new THREE.PlaneGeometry(0.13, 0.075), M.chrome, sx * 0.68, 1.2, zF + 0.1765, 0, 0, 0, false);
        }
        spots(0.34, 0.58, -0.4 + zF);
      }
      if (STD || REC) {
        // (a round lamp let into each side of the cowl's face)
        for (const sx of [-1, 1]) { const h = hitAt(cw, V3(0, 0, 1), sx * 0.27, 0.5 - low), z = h ? h.p.z : zF - 0.42; add(body, cylZ(0.05, 0.05, 0.06, 22), M.head, sx * 0.27, 0.5 - low, z + 0.016); add(body, new THREE.TorusGeometry(0.051, 0.007, 8, 26), M.chrome, sx * 0.27, 0.5 - low, z - 0.014); }
        if (STD) spots(0.27, 0.5 - low, zF - 0.5);
      }
      if (HOT || JET) {
        // chrome roll hoop behind the buckets, a black stripe down the cowl
        const hp = [V3(-0.5, 0.62 - low, zS1 + 0.06), V3(-0.48, 1.3, zS1 + 0.1), V3(0.48, 1.3, zS1 + 0.1), V3(0.5, 0.62 - low, zS1 + 0.06)];
        add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp, false, 'centripetal'), 30, 0.03, 10, false), M.chrome, 0, 0, 0);
        // (laid on the cowl's own curve: a flat plank, it stood off the front of it)
        { const pos = [], idx = [], n = 16, xs = [-0.15, -0.075, 0, 0.075, 0.15]; for (let i = 0; i <= n; i++) for (const x of xs) { const h = hitAt(cw, V3(0, -1, 0), x, zF - 0.34 + i / n * 0.565); pos.push(h.p.x + h.n.x * 0.003, h.p.y + h.n.y * 0.003, h.p.z + h.n.z * 0.003); }
          for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(body, g, M.gloss, 0, 0, 0, 0, 0, 0, false); }
        for (const sx of [-1, 1]) add(body, cylZ(0.05, 0.05, 0.03, 18), M.head, sx * 0.3, 0.55 - low, zF - 0.45);
        spots(0.3, 0.55 - low, zF - 0.5);
      }
      if (REC) {
        // the Hayabusa behind the seats, cylinders forward, headers down into one megaphone; the wheelie bar
        const eg = new THREE.Group(); eg.position.set(0, 0.16, zR - 0.18); body.add(eg);
        const camM = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.35, metalness: 0.6 });
        add(eg, rbox(0.46, 0.22, 0.44, 0.04), M.alu, 0, 0.12, 0);
        add(eg, cylX(0.1, 0.1, 0.05, 28), M.alu, 0.245, 0.14, 0.04);
        const cy = new THREE.Group(); cy.position.set(0, 0.22, -0.08); cy.rotation.x = -0.35; eg.add(cy);
        add(cy, rbox(0.38, 0.16, 0.17, 0.02), M.alu, 0, 0.08, 0);
        for (let k = 0; k < 5; k++) add(cy, new THREE.BoxGeometry(0.4, 0.006, 0.18), M.alu, 0, 0.03 + k * 0.025, 0);
        add(cy, rbox(0.4, 0.09, 0.2, 0.02), M.alu, 0, 0.2, 0); add(cy, rbox(0.38, 0.05, 0.18, 0.02), camM, 0, 0.27, 0);
        const mega = V3(0.3, 0.42, zR + 0.62);
        for (let k = 0; k < 4; k++) { const x = -0.15 + k * 0.1; pipe(body, [V3(x, 0.52, zR - 0.4), V3(x, 0.4, zR - 0.5), V3(0.1 + k * 0.03, 0.3, zR - 0.2), V3(0.26, 0.34, zR + 0.3), mega.clone().add(V3(0, 0, -0.25))], 0.016, M.steel, 8); }
        add(body, tipG(0.07, 0.035, 0.3), M.steel, mega.x, mega.y, mega.z - 0.12);   // (opening to the back)
        P.tips.push(toRoot(mega.clone().add(V3(0, 0, 0.05))));
        for (const sx of [-1, 1]) tubeAB(body, V3(sx * 0.3, 0.3, zR + 0.3), V3(sx * 0.3, 0.12, zR + 0.55 + 0.1), 0.018, M.steel);
        add(body, cylX(0.04, 0.04, 0.66, 14), M.rubber, 0, 0.08, zR + 0.65);
        spots(0.3, 0.45, zF - 0.5);
      } else if (!HOT && !LSV && !JET) P.tips.push(toRoot(V3(0, 0.3, zR + 0.45)));
      if (JET) {
        // the turbojet on its cradle over the back axle: a bellmouth intake behind the buckets, the compressor face (it
        // spins with the spool), a brushed case with its bands and fuel lines, the afterburner can and its nozzle, the tail
        // fin on top and the flame out of the back - all in one group that grows with the thrust tune (setJetSize)
        const ey = 0.6, er = 0.16, ez0 = zS1 + 0.12, eL = 0.9, abL = 0.55;
        const jg = new THREE.Group(); jg.position.set(0, ey, ez0); body.add(jg);
        const aluD = M.alu.clone(); aluD.side = THREE.DoubleSide;
        const heat = new THREE.MeshStandardMaterial({ color: 0x7a6a78, roughness: 0.3, metalness: 1 });
        const bell = new THREE.LatheGeometry([[0.235, 0], [0.225, 0.02], [0.2, 0.05], [0.18, 0.1], [0.17, 0.158], [0.156, 0.185]].map(([r, y]) => new THREE.Vector2(r, y)), 32);
        bell.rotateX(Math.PI / 2); add(jg, bell, aluD, 0, 0, 0);
        jetFan = new THREE.Group(); jetFan.position.set(0, 0, 0.15); jg.add(jetFan);
        add(jetFan, new THREE.CircleGeometry(0.165, 32), M.black, 0, 0, 0.005, 0, Math.PI, 0);
        add(jetFan, cylZ(0.001, 0.05, 0.08, 18), M.alu, 0, 0, -0.035, Math.PI, 0, 0);
        for (let k = 0; k < 13; k++) { const b = add(jetFan, new THREE.BoxGeometry(0.012, 0.13, 0.03), M.steel, 0, 0, 0); b.geometry.translate(0, 0.095, 0); b.rotation.set(0, 0.5, k * 2 * Math.PI / 13, 'ZYX'); }
        add(jg, cylZ(er, er, eL, 36), M.alu, 0, 0, 0.16 + eL / 2);
        for (const dz of [0.05, 0.32, 0.6, 0.86]) add(jg, new THREE.TorusGeometry(er + 0.004, 0.009, 8, 36), M.steel, 0, 0, 0.16 + dz);
        for (const sx of [-1, 1]) pipe(jg, [V3(sx * 0.12, -0.1, 0.3), V3(sx * 0.17, -0.02, 0.5), V3(sx * 0.17, 0.02, 0.9)], 0.008, M.steel, 6);
        const zA = 0.16 + eL;
        add(jg, cylZ(er - 0.012, er - 0.02, abL, 36), heat, 0, 0, zA + abL / 2);
        const zN = zA + abL;
        add(jg, cylZ(0.14, 0.13, 0.1, 30, true), new THREE.MeshStandardMaterial({ color: 0x3a3436, roughness: 0.5, metalness: 0.8, side: THREE.DoubleSide }), 0, 0, zN + 0.05);
        add(jg, new THREE.CircleGeometry(0.12, 24), M.black, 0, 0, zN - 0.02);
        // the mount: two frame rails run back from the seat pod under the engine (past the back axle, and on under a big
        // engine's afterburner), a pylon in the body color stands from them to the case's belly along its length, and
        // four struts brace the case from the rails - all re-sized and re-aimed with the engine (jetSize)
        const strutGeo = new THREE.CylinderGeometry(0.026, 0.026, 1, 10), struts = [];
        for (const sx of [-1, 1]) for (const dz of [0.25, 0.8]) struts.push({ m: add(body, strutGeo, M.steel, 0, 0, 0), sx, dz });
        const unit = new THREE.BoxGeometry(1, 1, 1);
        const rails = [-1, 1].map((sx) => ({ m: add(body, unit, M.steel, 0, 0, 0), sx })), cross = add(body, unit, M.steel, 0, 0, 0), pylon = add(body, unit, M.paint, 0, 0, 0);
        // the tail fin on top of the afterburner can, swept back
        const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.lineTo(0.62, 0); fs.lineTo(0.78, 0.5); fs.lineTo(0.5, 0.52); fs.closePath();
        const fin = new THREE.ExtrudeGeometry(fs, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
        fin.rotateY(-Math.PI / 2); fin.translate(0.011, 0, 0);
        add(jg, fin, M.paint, 0, er - 0.03, zA - 0.2);
        // the nose cone on the front cowl
        const cone = new THREE.LatheGeometry([[0.17, 0], [0.16, 0.08], [0.13, 0.18], [0.08, 0.29], [0.02, 0.37], [0.001, 0.38]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
        cone.rotateX(-Math.PI / 2); cone.scale(1.3, 0.8, 1);
        add(body, cone, M.paint, 0, 0.42 - low, zF - 0.44);
        // the fire (jetfire.js): a clean turbojet's, blue at the nozzle with its shock diamonds, orange further back
        jetFx = window.HCJetFire.make(THREE, { R: 0.128, rich: ENGINE === 'mega' ? 0.12 : 0.3, len: ENGINE === 'mega' ? 21 : 19, deep: 0.09 }); jetFx.g.position.set(0, 0, zN + 0.1); jg.add(jetFx.g);
        // a bigger engine (s: its diameter against stock): fatter by s, longer by less, sat a little higher to clear the axle -
        // and a huge one high enough that its intake clears the back tyres and its belly the frame rails
        const up = V3(0, 1, 0), dv = V3(0, 0, 0), RY = 0.2815, RH = 0.077;   // (their undersides just inside the deck's: level with it, they flickered)
        jetSize = (sz) => {
          const bell = 0.235 * sz, sa = 1 + (sz - 1) * 0.6, zb = ez0 + Math.max(0, sz - 1.4) * 0.3;
          const y = Math.max(ey + Math.max(0, sz - 1) * 0.07, RY + RH / 2 + (er - 0.01) * sz, 0.58 + Math.sqrt(Math.max(0, bell * bell - 0.47 * 0.47)));
          jg.scale.set(sz, sz, sa); jg.position.set(0, y, zb);
          // (the rails: from the seat pod back past the axle, or to the afterburner of a long engine; the pylon: rail top to
          // the case's belly, from just behind the intake to the rails' end)
          const caseBot = y - (er - 0.01) * sz, zAb = zb + (0.16 + eL) * sa, r0 = zS1 - 0.05, r1 = Math.max(zR + 0.5, zAb);
          for (const r of rails) { r.m.scale.set(0.06, RH, r1 - r0); r.m.position.set(r.sx * 0.3, RY, (r0 + r1) / 2); }
          cross.scale.set(0.66, 0.06, 0.06); cross.position.set(0, RY, r1 - 0.03);
          const p0 = zb + 0.2 * sa, p1 = Math.min(zAb, r1 - 0.04), ph = caseBot - (RY + RH / 2) + 0.03;
          pylon.scale.set(0.12 + 0.05 * sz, Math.max(0.02, ph), Math.max(0.1, p1 - p0)); pylon.position.set(0, RY + RH / 2 + ph / 2 - 0.01, (p0 + p1) / 2);
          for (const st of struts) {
            const a = V3(st.sx * 0.3, RY + RH / 2, zb + st.dz * sa), b = V3(st.sx * 0.1 * sz, y - (er - 0.02) * sz, zb + (st.dz + 0.05) * sa);
            dv.subVectors(b, a); const len = dv.length();
            st.m.position.addVectors(a, b).multiplyScalar(0.5); st.m.quaternion.setFromUnitVectors(up, dv.normalize()); st.m.scale.set(1, len, 1);
          }
        };
        jetSize(1);
      }
    };

    // ---------------------------------------------------------------- small helpers of the cars from here to the Superbird:
    // geometry set in place for merging (many small parts of one material made one mesh), all in the body's coordinates
    // (g turned and moved into place; a rod from a to b; g laid on a surface hit h the way onSurf does)
    const mvG = (g, x, y, z, rx, ry, rz) => { if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0))); return g.translate(x || 0, y || 0, z || 0); };
    const rodG = (a, b, r, seg, r2) => {
      const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r2 || r, r, l, seg || 8);
      return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    };
    const hitG = (g, h, off, upHint, spin) => { const o = onSurf(new THREE.Group(), new THREE.Object3D(), null, h, off, upHint, spin); o.updateMatrix(); return g.applyMatrix4(o.matrix); };
    // (a line through surface hits - a shut line - standing off them a touch; a bent rod through points)
    const lineG = (hs, r, off) => { const P2 = hs.filter(Boolean).map((h) => h.p.clone().addScaledVector(h.n, off === undefined ? 0.001 : off)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P2), P2.length * 3, r || 0.003, 5, false); };
    const bentG = (pts, r, seg) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 6, r, seg || 8, false);
    // (a shut line's (z, t) points filled in close enough to follow the panel's curve: with a handful of points the line
    // cut inside the skin between them and came and went)
    const fineLn = (pts) => pts.slice(1).reduce((o, b, i) => { const a = pts[i], n = Math.ceil(Math.max(Math.abs(b[0] - a[0]) / 0.09, Math.abs(b[1] - a[1]) / 0.5, 1)); for (let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); return o; }, [pts[0]]);
    // (a list of geometries as one mesh)
    const addM = (parent, list, mat, cast) => add(parent, mergeGeos(list), mat, 0, 0, 0, 0, 0, 0, !!cast);
    // a wiper parked on a screen of geo: the pivot q, the arm to the blade's middle, the blade from a to b (points across d)
    const wiperG = (geo, q, a, b, d) => {
      const at = (p, off) => { const h = hitAt(geo, d, p[0], p[1]); return h && h.p.addScaledVector(h.n, off); };
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Q = at(q, 0.012), A = at(a, 0.007), Bq = at(b, 0.007), Mb = at(m, 0.02); if (!Q || !A || !Bq || !Mb) return [];
      return [rodG(A, Bq, 0.0055, 6), rodG(Q, Mb, 0.0045, 6), rodG(Q.clone().add(V3(0, -0.016, 0)), Q.clone().add(V3(0, 0.008, 0)), 0.012, 10)];
    };
    // tuck-and-roll: n padded rolls down a seat back's front (centre x, y, z, leaning rx) or along a cushion's top
    const rollsG = (x, y, z, rx, w, h, d, n, top) => Array.from({ length: n }, (_, k) => { const r = (w - 0.09) / n / 2, g = new THREE.CylinderGeometry(r, r, h - 0.1, 10); g.scale(1, 1, 0.45); if (top) g.rotateX(-Math.PI / 2); g.translate(-(w - 0.09) / 2 + r * (2 * k + 1), top ? d / 2 : 0, top ? 0 : -d / 2); return mvG(g, x, y, z, rx, 0, 0); });
    // belts over a seated person's chest (hip and lean as given to person): a racing harness, or a road car's three-point belt
    const beltsG = (hip, lean, race) => {
      const L2 = [], strap = (x, pts) => { for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]), g = new THREE.BoxGeometry(0.044, l + 0.004, 0.005); g.rotateX(Math.atan2(b[1] - a[1], b[0] - a[0])); L2.push(g.translate(x, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)); } };
      const over = [[0.15, -0.118], [0.2235, -0.0885], [0.253, -0.015], [0.253, 0.015], [0.2235, 0.0885]];
      if (race) { for (const s of [-1, 1]) strap(s * 0.058, [[-0.12, -0.118]].concat(over)); L2.push(new THREE.BoxGeometry(0.055, 0.055, 0.016).translate(0, -0.11, -0.121)); }
      else { const g = new THREE.BoxGeometry(0.044, 0.34, 0.005); g.rotateZ(-0.42); L2.push(g.translate(0, 0, -0.118)); }
      L2.push(new THREE.BoxGeometry(0.17, 0.044, 0.005).translate(0, -0.13, -0.118));
      return L2.map((g) => mvG(g, hip.x, hip.y + 0.25 * Math.cos(lean) + 0.04, hip.z + 0.25 * Math.sin(lean), lean, 0, 0));
    };
    // the wheel wells' inner walls (at x either side, y0..y1, hw ahead of and behind each axle): daylight showed right through
    // under the body from one arch to the other
    const wellsG = (x, y0, y1, hw) => [zF, zR].flatMap((z) => [-1, 1].map((s) => new THREE.BoxGeometry(0.02, y1 - y0, hw * 2).translate(s * x, (y0 + y1) / 2, z)));
    // a number plate with its own registration in a black frame, facing +z
    function regPlate(parent, text, x, y, z, rx, ry) {
      const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.set(rx || 0, ry || 0, 0, 'YXZ'); parent.add(grp);
      add(grp, mergeGeos([rbox(0.325, 0.165, 0.012, 0.005).translate(0, 0, -0.005), ...[-0.1, 0.1].map((a) => cylZ(0.006, 0.006, 0.006, 8).translate(a, 0.062, 0.003))]), M.black, 0, 0, 0, 0, 0, 0, false);
      add(grp, new THREE.PlaneGeometry(0.305, 0.148), new THREE.MeshStandardMaterial({ roughness: 0.45, map: canvasTex(256, 124, (c, w, h) => {
        c.fillStyle = '#f0eee4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#26406e'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
        c.fillStyle = '#26406e'; c.textAlign = 'center'; c.font = 'bold 18px sans-serif'; c.fillText('CRUSH COUNTY', w / 2, 27); c.font = 'bold 62px monospace'; c.fillText(text, w / 2, 92); }) }), 0, 0, 0.0025, 0, 0, 0, false);
      return grp;
    }
    // the grille mesh's pattern repeating over a ShapeGeometry (its uvs are metres: the clamped texture filled only a corner)
    const gridMat = () => { const m = M.mesh.clone(); m.map = M.mesh.map.clone(); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(6, 12); m.map.needsUpdate = true; return m; };
    // an instrument's face: ticks round it and a needle (dark: white on black, else black on cream)
    const dialMat = (dark) => { const ink = dark ? '#e8e8e0' : '#16161a'; return new THREE.MeshStandardMaterial({ roughness: 0.4, map: canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = dark ? '#0b0c0e' : '#efece0'; c.fillRect(0, 0, w, h); c.strokeStyle = ink; c.translate(64, 64);
      for (let k = 0; k <= 20; k++) { const a = 2.36 + k * 4.71 / 20, l = k % 5 ? 8 : 15; c.lineWidth = k % 5 ? 2 : 4; c.beginPath(); c.moveTo(58 * Math.cos(a), 58 * Math.sin(a)); c.lineTo((58 - l) * Math.cos(a), (58 - l) * Math.sin(a)); c.stroke(); }
      if (dark) c.strokeStyle = '#ff5a1e'; c.lineWidth = 4; c.beginPath(); c.moveTo(10, -10); c.lineTo(-38, 38); c.stroke(); c.fillStyle = ink; c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill(); }) }); };
    // a panel with a round opening cut clean out of it across the car (everything within r of (y, z) = (yc, zc) gone): each
    // triangle clipped at the circle, not dropped whole
    function cutRound(geo, zc, yc, r) {
      const g = geo.toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, op = [], on = [];
      for (let i = 0; i < p.count; i += 3) {
        const v = [0, 1, 2].map((k) => { const a = [p.getX(i + k), p.getY(i + k), p.getZ(i + k), n.getX(i + k), n.getY(i + k), n.getZ(i + k)]; a.d = Math.hypot(a[2] - zc, a[1] - yc) - r; return a; }), q = [];
        for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if (a.d >= 0) q.push(a); if ((a.d >= 0) !== (b.d >= 0)) { const t = a.d / (a.d - b.d); q.push(a.map((s, j) => s + (b[j] - s) * t)); } }
        for (let k = 1; k < q.length - 1; k++) for (const s of [q[0], q[k], q[k + 1]]) { op.push(s[0], s[1], s[2]); on.push(s[3], s[4], s[5]); }
      }
      const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(op, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(on, 3)); return o;
    }
    // a muscle car's cabin in tr: two buckets and a rear bench in pleated rolls, headrests on their posts, door cards with
    // armrest, crank, handle and a bright strip, a radio and glovebox in the dash face; the mirror hung off a button on the
    // windshield (skin g), the parcel shelf behind the bench. o: sz the buckets' z, cy/ct/c0/c1 the cards' foot, top and
    // ends, rz the bench's z, dz/dy the dash's face, mz where the mirror's button is, py/p0/p1 the shelf
    function muscleIn(g, tr, o) {
      const t = [], c = [], b = [];
      for (const sx of [-1, 1]) {
        const x = sx * 0.42, bz = o.sz + 0.28, S = (k) => mvG(k, x, 0.71, bz, 0.3, 0, 0);
        t.push(rbox(0.5, 0.12, 0.5, 0.05).translate(x, 0.37, o.sz), S(rbox(0.5, 0.62, 0.12, 0.05)), S(rbox(0.27, 0.15, 0.085, 0.038).translate(0, 0.42, 0)), ...rollsG(x, 0.37, o.sz, 0, 0.5, 0.5, 0.12, 7, true), ...rollsG(x, 0.71, bz, 0.3, 0.5, 0.62, 0.12, 7));
        for (const a of [-0.07, 0.07]) c.push(S(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 8).translate(a, 0.33, 0)));
        c.push(rbox(0.006, 0.03, 0.4, 0.003).translate(sx * 0.17, 0.36, o.sz));          // (the seat's hinge side trim)
        const cx = sx * 0.825, cm = (o.c0 + o.c1) / 2, L = o.c1 - o.c0, I = sx * 0.81;
        t.push(rbox(0.03, o.ct - o.cy, L, 0.012).translate(cx, (o.ct + o.cy) / 2, cm), rbox(0.03, o.ct - o.cy, o.rz + 0.12 - o.c1, 0.012).translate(cx, (o.ct + o.cy) / 2, (o.c1 + 0.01 + o.rz + 0.12) / 2), rbox(0.075, 0.05, 0.36, 0.02).translate(sx * 0.785, 0.61, cm + 0.08));
        for (const y of [o.ct - 0.12, o.cy + 0.13]) c.push(rbox(0.006, 0.008, L - 0.08, 0.002).translate(I, y, cm));
        c.push(rodG(V3(I, 0.69, cm - 0.24), V3(sx * 0.785, 0.69, cm - 0.24), 0.012, 12), rodG(V3(sx * 0.787, 0.69, cm - 0.24), V3(sx * 0.785, 0.63, cm - 0.16), 0.0065, 8), rbox(0.014, 0.018, 0.09, 0.006).translate(sx * 0.8, 0.735, cm - 0.05));
        b.push(new THREE.SphereGeometry(0.014, 10, 8).translate(sx * 0.773, 0.63, cm - 0.16));
      }
      t.push(rbox(1.26, 0.12, 0.42, 0.05).translate(0, 0.45, o.rz), mvG(rbox(0.98, 0.5, 0.12, 0.05), 0, 0.72, o.rz + 0.24, 0.32, 0, 0), ...rollsG(0, 0.45, o.rz, 0, 1.26, 0.42, 0.12, 14, true), ...rollsG(0, 0.72, o.rz + 0.24, 0.32, 0.98, 0.5, 0.12, 12));
      b.push(rbox(1.24, 0.02, o.p1 - o.p0, 0.006).translate(0, o.py, (o.p0 + o.p1) / 2));
      // (the radio: a black face in a bright frame, its two knobs, the dial; the glovebox lid and its lock)
      c.push(rbox(0.2, 0.062, 0.01, 0.004).translate(0.02, o.dy, o.dz), rbox(0.42, 0.006, 0.008, 0.002).translate(0.5, o.dy + 0.045, o.dz), rbox(0.42, 0.006, 0.008, 0.002).translate(0.5, o.dy - 0.055, o.dz), cylZ(0.011, 0.011, 0.012, 14).translate(0.5, o.dy + 0.02, o.dz));
      b.push(rbox(0.188, 0.05, 0.012, 0.003).translate(0.02, o.dy, o.dz + 0.001)); for (const a of [-0.072, 0.072]) c.push(cylZ(0.011, 0.013, 0.02, 14).translate(0.02 + a, o.dy, o.dz + 0.014));
      const h = hitAt(g, V3(0, -1, 0), 0, o.mz); if (h) { const y = h.p.y; b.push(hitG(cylZ(0.016, 0.016, 0.012, 14), h, -0.007), rbox(0.23, 0.058, 0.022, 0.01).translate(0, y - 0.07, o.mz + 0.06)); c.push(rodG(V3(0, y - 0.006, o.mz), V3(0, y - 0.066, o.mz + 0.055), 0.006, 8)); add(body, new THREE.PlaneGeometry(0.212, 0.044), M.alu, 0, y - 0.07, o.mz + 0.072, 0, 0, 0, false); }
      addM(body, t, tr, true); addM(body, c, M.chrome); addM(body, b, M.black);
    }
    // a twin exhaust under the floor (underside at yf): pipes from the engine, an oval muffler either side ahead of the
    // rear wheels, over where the axle runs and out to the tips at x, y, z
    const twinPipe = (yf, z0, x, y, z) => [-1, 1].flatMap((s) => [bentG([V3(s * 0.2, yf - 0.03, z0), V3(s * 0.28, yf - 0.03, z0 + 0.4), V3(s * 0.3, yf - 0.03, zR - 0.95)], 0.026, 10), new THREE.CylinderGeometry(0.1, 0.1, 0.4, 20).rotateX(Math.PI / 2).scale(1, 0.48, 1).translate(s * 0.3, yf - 0.036, zR - 0.75),
      bentG([V3(s * 0.32, yf - 0.03, zR - 0.56), V3(s * 0.36, yf - 0.01, zR - 0.42), V3(s * 0.41, yf + 0.12, zR - 0.18), V3(s * 0.42, yf + 0.14, zR + 0.06), V3(s * 0.44, yf + 0.05, zR + 0.3), V3(s * 0.47, yf - 0.03, zR + 0.48), V3(s * (x - 0.02), yf - 0.022, z - 0.3), V3(s * x, y, z)], 0.026, 10)]);
    // where the eyes of a person sat at hip, leaning lean, are (to seat one lower or further back and keep the camera's place)
    const eyeOf = (hip, lean) => V3(hip.x, hip.y + 0.46 * Math.cos(lean) + 0.29, hip.z + 0.46 * Math.sin(lean) - 0.12);

    // ---------------------------------------------------------------- Rally Car (r4 / r2 / gb)
    // A gravel rally hatch on its long-travel suspension: bumpers and skirts in black, a contrasting stripe down each
    // flank and over the roof, the number panel on each door, a four-lamp pod on the bonnet for the night stages, a roof
    // scoop, mud flaps behind every wheel, gravel wheels, the cage inside and both crew in helmets. Rally4: a small hatch
    // with a roof spoiler; Rally2: flared arches, a big wing; Group B: wider still, the engine behind the seats (intakes
    // in the rear quarters, a louvred back window), a huge wing
    B.rally = () => {
      const V = ENGINE, R2 = V === 'r2', GB = V === 'gb';
      WF = 0.2; WR = GB ? 0.23 : 0.2;
      wheelStyle = { rim: 'rally', rimR: 0.19, tread: 'gravel', rimColor: R2 ? 0xc49a45 : 0xeeeee8 };     // (white; Rally2 in gold)
      const lvOf = (c) => ((c & 0xffffff) > 0xd0d0d0 || (((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255)) > 600 ? 0x1b2f63 : 0xf2f2ee), lv = lvOf(paintHex);
      M.livery = new THREE.MeshPhysicalMaterial({ color: lv, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide });
      const flareA = GB ? 0.07 : R2 ? 0.055 : 0.02;
      const flare = (z) => { let f = 0; for (const zc of [zF, zR]) { const d = Math.abs(z - zc); if (d < 0.6) f = Math.max(f, flareA * Math.pow(1 - (d / 0.6) ** 2, 0.7)); } return f; };
      const N0 = -2.0, T0 = 1.95, ZW = -0.62, ZRF = -0.05, ZRR = 1.05, ZH = 1.2;
      const Wb0 = tbl([[N0, 0.72], [N0 + 0.08, 0.8], [N0 + 0.25, 0.855], [-1.2, 0.87], [1.2, 0.87], [T0 - 0.15, 0.86], [T0, 0.8]]);
      const W = (z) => Wb0(z) + flare(z);
      const g = carBody({
        stations: stationsOf(N0, T0, 0.05, [ZW, ZRF, ZRR, ZH, zF - 0.42, zF + 0.42, zR - 0.42, zR + 0.42, -0.35, 0.45, 0.55]),
        W, bulge: () => 0.014,
        yB: archY(tbl([[N0, 0.3], [N0 + 0.2, 0.22], [T0 - 0.2, 0.22], [T0, 0.32]]), [zF, zR], RF, 0.41),
        ySh: tbl([[N0, 0.6], [N0 + 0.2, 0.7], [-1.2, 0.78], [0, 0.8], [1.4, 0.82], [T0, 0.8]]),
        yBelt: tbl([[N0, 0.64], [N0 + 0.2, 0.74], [-1.2, 0.82], [ZW, 0.88], [0.5, 0.9], [1.4, 0.93], [T0, 0.9]]),
        Wb: (z) => W(z) - 0.08 - flare(z),
        yT: tbl([[N0, 0.66], [N0 + 0.1, 0.72], [-1.3, 0.84], [ZW, 0.92], [-0.3, 1.2], [ZRF, 1.38], [0.5, 1.43], [ZRR, 1.41], [ZH, 1.38], [1.72, 1.12], [T0 - 0.08, 1.0], [T0, 0.94]]),
        Wt: tbl([[N0, 0.45], [ZW, 0.55], [ZRF, 0.62], [ZRR, 0.63], [T0, 0.56]]),
        mat: (b, z) => {
          if (b <= 3) return 2;                                                           // underbody, skirts
          if (b >= 5 && b <= 6 && z > zF + 0.42 && z < zR - 0.42) return 3;               // the stripe down each flank
          if (z > ZW && z < ZH && b >= 11 && b <= 14) return GB && z > ZRR ? 2 : 1;       // windows (Group B: louvred back)
          if (z > ZRR && z < 1.72 && b >= 11) return 1;                                   // the hatch glass
          if (z > ZW && z < ZRF && b >= 15) return 1;                                     // windscreen
          if (b >= 15 && z > ZRF && z < ZRR) return 3;                                    // stripe over the roof
          return 0;
        },
      });
      // (both sides: from the seat the floor, the footwell and the doors' insides closed the car in only from outside)
      M.paint.side = THREE.DoubleSide; M.linerB = Object.assign(M.black.clone(), { side: THREE.DoubleSide });
      M.livery.side = THREE.FrontSide;
      add(body, g, [M.paint, M.tint, M.linerB, M.livery], 0, 0, 0);
      // (the stripe's panels seen from the cabin in the body color: the white band ran on across the doors' insides)
      M.paintB = Object.assign(M.paint.clone(), { side: THREE.BackSide }); P.repaint = (c) => { M.paintB.color.setHex(c); M.livery.color.setHex(lvOf(c)); };
      { const gr = g.groups.find((q) => q.materialIndex === 3), ig = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) ig.setAttribute(k, g.attributes[k]); ig.setIndex(Array.from(g.index.array.slice(gr.start, gr.start + gr.count))); add(body, ig, M.paintB, 0, 0, 0, 0, 0, 0, false); }
      addM(body, wellsG(0.43, 0.22, 0.72, 0.4), M.rubber);
      const blk = [], chr = [], X = V3(1, 0, 0), side = (sx, y, z) => hitAt(g, V3(-sx, 0, 0), y, z), down = (x, z) => hitAt(g, V3(0, -1, 0), x, z), aft = (x, y) => hitAt(g, V3(0, 0, -1), x, y);
      // bumpers, the nose's intakes, lamps; the light pod on the bonnet
      add(body, rbox(1.62, 0.2, 0.14, 0.04), M.black, 0, 0.36, N0 + 0.02);
      add(body, new THREE.PlaneGeometry(0.9, 0.16), M.mesh, 0, 0.36, N0 - 0.055, 0, Math.PI, 0, false);
      for (const sx of [-1, 1]) {
        add(body, new THREE.PlaneGeometry(0.2, 0.1), M.mesh, sx * 0.62, 0.34, N0 - 0.05, 0, Math.PI, 0, false);
        // (the headlamps: a black panel let into the nose, a round lamp and a smaller one each in a chrome bezel)
        blk.push(rbox(0.31, 0.112, 0.03, 0.012).translate(sx * 0.545, 0.565, N0 - 0.002));
        for (const [x, r] of [[0.475, 0.042], [0.62, 0.036]]) { chr.push(new THREE.TorusGeometry(r, 0.0055, 8, 24).translate(sx * x, 0.565, N0 - 0.019)); add(body, new THREE.SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, 0.7).scale(1.5, 0.7, 1.5).rotateX(-Math.PI / 2).translate(0, 0, r * 0.54), M.head, sx * x, 0.565, N0 - 0.019, 0, 0, 0, false); }
      }
      add(body, rbox(1.66, 0.18, 0.12, 0.04), M.black, 0, 0.34, T0 - 0.02);
      for (const sx of [-1, 1]) { const t = add(body, rbox(0.3, 0.1, 0.03, 0.01), M.tail, sx * 0.56, 0.78, T0 + 0.01); t.castShadow = false; }
      // (the tail lamps' black surrounds, their amber ends and clear reversing segments, the bumper's reflectors)
      for (const sx of [-1, 1]) blk.push(rbox(0.33, 0.13, 0.02, 0.008).translate(sx * 0.56, 0.78, T0 + 0.004));
      addM(body, [-1, 1].map((s) => rbox(0.07, 0.092, 0.034, 0.008).translate(s * 0.668, 0.78, T0 + 0.011)), M.amber);
      addM(body, [-1, 1].map((s) => rbox(0.05, 0.092, 0.034, 0.008).translate(s * 0.45, 0.78, T0 + 0.011)), M.rev);
      addM(body, [-1, 1].map((s) => rbox(0.14, 0.03, 0.01, 0.004).translate(s * 0.68, 0.36, T0 + 0.041)), M.tail);
      const pod = new THREE.Group(); pod.position.set(0, 0.868, N0 + 0.42); pod.rotation.x = -0.05;   // (up on the bonnet: at 0.8 its lamps were sunk to their middles)
      body.add(pod);
      add(pod, rbox(1.0, 0.2, 0.1, 0.04), M.black, 0, 0, 0);
      for (let k = 0; k < 4; k++) { const x = -0.36 + k * 0.24; add(pod, cylZ(0.085, 0.085, 0.03, 20), M.chrome, x, 0, -0.05); add(pod, new THREE.CircleGeometry(0.075, 20), M.head, x, 0, -0.066, 0, Math.PI, 0, false); }
      // (a stone guard over each: a ring and a cross of wire, for the gravel the car ahead throws up)
      add(pod, mergeGeos([0, 1, 2, 3].flatMap((k) => { const x = -0.36 + k * 0.24; return [new THREE.TorusGeometry(0.081, 0.004, 6, 28).translate(x, 0, -0.07), ...[-0.03, 0.03].flatMap((a) => [new THREE.BoxGeometry(0.148, 0.0035, 0.0035).translate(x, a, -0.072), new THREE.BoxGeometry(0.0035, 0.148, 0.0035).translate(x + a, 0, -0.072)])]; })), M.black, 0, 0, 0, 0, 0, 0, false);
      spots(0.36, 0.868, N0 + 0.3);
      // roof scoop, mirrors, the spoiler / wing
      add(body, rbox(0.3, 0.06, 0.3, 0.03), M.black, 0, 1.43, ZRF + 0.25);
      add(body, new THREE.PlaneGeometry(0.22, 0.04), M.mesh, 0, 1.44, ZRF + 0.1, 0, Math.PI, 0, false);
      for (const sx of [-1, 1]) { add(body, rbox(0.1, 0.07, 0.14, 0.02), M.paint, sx * 0.93, 0.99, ZW + 0.2); tubeAB(body, V3(sx * 0.775, 0.9, ZW + 0.22), V3(sx * 0.9, 0.98, ZW + 0.2), 0.01, M.black); }
      addM(body, [-1, 1].map((s) => new THREE.PlaneGeometry(0.082, 0.052).translate(s * 0.93, 0.99, ZW + 0.271)), M.chrome);   // (the mirrors' glass)
      if (!R2 && !GB) add(body, rbox(1.1, 0.03, 0.26, 0.012), M.black, 0, 1.38, ZH + 0.1, -0.18, 0, 0);
      else {
        const span = GB ? 1.7 : 1.5, yW = GB ? 1.48 : 1.44, zW = GB ? T0 - 0.28 : ZH + 0.22;
        add(body, rbox(span, 0.035, GB ? 0.36 : 0.28, 0.014), M.black, 0, yW, zW, 0.12, 0, 0);
        for (const sx of [-1, 1]) {
          add(body, rbox(0.012, GB ? 0.24 : 0.16, GB ? 0.42 : 0.32, 0.006), M.black, sx * span / 2, yW - 0.04, zW);
          if (GB) tubeAB(body, V3(sx * 0.4, 1.06, T0 - 0.3), V3(sx * 0.4, yW - 0.02, zW), 0.018, M.black);
          else { const h = down(sx * 0.42, zW); if (h) blk.push(rodG(h.p, V3(sx * 0.42, yW - 0.008, zW), 0.013, 10), hitG(rbox(0.06, 0.12, 0.01, 0.004), h, 0.003, V3(0, 0, -1))); }   // (Rally2's stood on nothing: a foot each side on the hatch)
        }
      }
      // mud flaps behind every wheel; tow hooks
      const flapM = new THREE.MeshStandardMaterial({ color: GB ? 0x1a1a1c : 0xb3121a, roughness: 0.8, side: THREE.DoubleSide });
      for (const sx of [-1, 1]) for (const [z, tr] of [[zF, trackF], [zR, trackR]]) {
        const f = add(body, new THREE.PlaneGeometry(0.26, 0.27), flapM, sx * (tr / 2), 0.185, z + 0.4, 0, 0, 0, false); f.castShadow = false;
      }
      for (const z of [N0 - 0.05, T0 + 0.05]) add(body, new THREE.TorusGeometry(0.035, 0.01, 6, 14), M.tow || (M.tow = new THREE.MeshStandardMaterial({ color: 0xdd2222, roughness: 0.6 })), -0.4, 0.3, z, 0, Math.PI / 2, 0);
      // the number on each door
      const num = V === 'gb' ? '1' : V === 'r2' ? '7' : '23';
      const nt = canvasTex(256, 160, (c, w, h) => { c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 26); c.fill(); c.fillStyle = '#111'; c.font = 'bold 120px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(num, w / 2, h / 2 + 6); });
      const nm = new THREE.MeshStandardMaterial({ map: nt, alphaTest: 0.5, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
      for (const sx of [-1, 1]) { const p = add(body, new THREE.PlaneGeometry(0.34, 0.21), nm, sx * (W(0.1) + 0.012), 0.6, 0.1, 0, sx * Math.PI / 2, 0, false); p.castShadow = false; }
      if (GB) {
        // the engine behind the seats breathes through the rear quarters
        // (set clear of the wheel arch, on the panel's own slope: their back halves hung out over the opening)
        for (const sx of [-1, 1]) { const h = side(sx, 0.765, 0.88); if (h) { onSurf(body, new THREE.PlaneGeometry(0.26, 0.085), M.mesh, h, 0.004).castShadow = false; blk.push(hitG(rbox(0.28, 0.012, 0.02, 0.005).translate(0, 0.046, 0), h, 0.004), hitG(rbox(0.28, 0.012, 0.02, 0.005).translate(0, -0.046, 0), h, 0.004)); } }
        for (let k = 0; k < 6; k++) add(body, rbox(1.0, 0.012, 0.03, 0.004), M.black, 0, 1.33 - k * 0.055, ZRR + 0.12 + k * 0.1, 0.9, 0, 0);
      }
      // exhaust: the anti-lag's flames come out here
      const ex = GB ? V3(0, 0.3, T0 + 0.02) : V3(0.45, 0.24, T0 + 0.02);
      hollowTip(body, V3(ex.x, ex.y, ex.z + 0.052), V3(0, 0, 1), 0.048, 0.052, 0.26, M.steel, 22);
      P.tips.push(toRoot(ex.clone().add(V3(0, 0, 0.07))));
      // detail: wipers, a rear wiper on the hatch, the event plates front and back, the bonnet pins, the stage-start sun
      // strip across the windscreen's top, the kill switch's blue triangle, the roof aerial
      blk.push(...wiperG(g, [0.12, ZW - 0.01], [-0.02, ZW + 0.035], [0.56, ZW + 0.03], V3(0, -1, 0)), ...wiperG(g, [-0.5, ZW - 0.01], [-0.6, ZW + 0.03], [-0.06, ZW + 0.035], V3(0, -1, 0)));
      blk.push(...wiperG(g, [0, 1.7], [-0.42, 1.665], [0.06, 1.68], V3(0, -1, 0)));
      const evM = new THREE.MeshStandardMaterial({ alphaTest: 0.5, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, 40); c.fill(); c.lineWidth = 5; c.strokeStyle = '#c81818'; c.stroke();
        c.fillStyle = '#c81818'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.fillText('FOREST STAGES', w / 2, 36); c.fillStyle = '#111'; c.font = 'bold 40px sans-serif'; c.fillText('RALLY ' + num, w / 2, 80); }) });
      add(body, new THREE.PlaneGeometry(0.4, 0.15), evM, 0, 0.548, N0 - 0.004, 0, Math.PI, 0, false);
      { const h = aft(GB || R2 ? 0.13 : 0.3, 1.27); if (h) onSurf(body, new THREE.PlaneGeometry(0.4, 0.15), evM, h, 0.006); }
      for (const sx of [-1, 1]) { const h = down(sx * 0.55, N0 + 0.3); if (h) { blk.push(hitG(cylZ(0.026, 0.026, 0.004, 16), h, 0.002)); chr.push(hitG(cylZ(0.006, 0.006, 0.03, 8), h, 0.012), hitG(rodG(V3(-0.022, 0, 0), V3(0.022, 0, 0), 0.0025, 5), h, 0.02)); } }
      { const h = hb(V3(0, -1, 0), 0, ZRF - 0.07); if (h) onSurf(body, new THREE.PlaneGeometry(1.0, 0.1), new THREE.MeshStandardMaterial({ map: canvasTex(512, 48, (c, w, h) => { c.fillStyle = '#0b0b0d'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2f2f2'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('GRAVEL  ·  CREW  ·  ' + num, w / 2, 35); }), roughness: 0.4 }), h, 0.006); }
      { const h = hb(V3(0, -1, 0), -0.62, ZW + 0.03); if (h) { const s = new THREE.Shape(); s.moveTo(-0.04, -0.03); s.lineTo(0.04, -0.03); s.lineTo(0, 0.04); s.lineTo(-0.04, -0.03);
        onSurf(body, new THREE.ShapeGeometry(s), new THREE.MeshStandardMaterial({ color: 0x1a46c8, roughness: 0.5 }), h, 0.006); } }
      { const h = down(0.3, ZRR - 0.1); if (h) blk.push(rodG(h.p, h.p.clone().add(V3(0, 0.45, 0.12)), 0.003, 5), hitG(cylZ(0.016, 0.022, 0.014, 14), h, 0.006)); }
      // the doors' shut lines and pull handles, the tailgate's lines round between the lamps and up to the glass, the fuel
      // filler's flap on the left rear quarter, the bonnet's back edge and its vents (louvres over black), the bonnet lines
      { const L2 = [], zd0 = -0.52, zd1 = 0.66;
        for (const sx of [-1, 1]) {
          for (const z of [zd0, zd1]) L2.push(lineG([0.29, 0.4, 0.52, 0.64, 0.74, 0.81, 0.845].map((y) => side(sx, y, z))));
          L2.push(lineG([0, 1, 2, 3, 4, 5].map((k) => side(sx, 0.29, zd0 + k * (zd1 - zd0) / 5))));
          const h = side(sx, 0.755, 0.52); if (h) blk.push(hitG(rbox(0.15, 0.042, 0.008, 0.003), h, 0.001), hitG(rbox(0.13, 0.014, 0.02, 0.006), h, 0.008));
          L2.push(lineG([0.5, 0.6, 0.7, 0.8, 0.88, 0.92].map((y) => aft(sx * 0.37, y)).concat([1.94, 1.92, 1.895, 1.87, 1.84, 1.81, 1.78, 1.75].map((z) => down(sx * (0.37 + (1.95 - z) * 0.4), z))), 0.003, 0.0025));
          L2.push(lineG(Array.from({ length: 24 }, (_, k) => down(sx * (0.62 + 0.03 * Math.min(1, k / 8)), -1.88 + k * 1.2 / 23)), 0.003, 0.0025));
          const v = down(sx * 0.33, -0.98); if (v) { blk.push(hitG(rbox(0.26, 0.2, 0.004, 0.0015), v, 0.0015, V3(0, 0, -1))); for (let k = 0; k < 5; k++) blk.push(hitG(new THREE.BoxGeometry(0.24, 0.036, 0.003).rotateX(-0.45).translate(0, 0.075 - k * 0.038, 0.012), v, 0, V3(0, 0, -1))); }
        }
        L2.push(lineG([-0.37, -0.18, 0, 0.18, 0.37].map((x) => aft(x, 0.5))));
        const f = side(-1, 0.77, GB ? 0.98 : 1.56); if (f && !GB) L2.push(hitG(new THREE.TorusGeometry(0.06, 0.003, 5, 28), f, 0.001));
        addM(body, L2, M.seam || (M.seam = new THREE.MeshStandardMaterial({ color: 0x0c1118, roughness: 0.7 }))); }
      // the aluminium sump guard under the nose, bolted up to the bumper and back under the engine
      addM(body, [rbox(0.86, 0.012, 0.42, 0.004).applyMatrix4(new THREE.Matrix4().makeRotationX(0.18)).translate(0, 0.225, N0 + 0.2), ...[-0.36, -0.12, 0.12, 0.36].flatMap((x) => [0.05, 0.36].map((z) => cylZ(0.012, 0.012, 0.012, 6).rotateX(Math.PI / 2 + 0.18).translate(x, 0.222 - (z - 0.2) * 0.18 - 0.004, N0 + z)))], M.alu, true);
      // inside: the cage, two buckets, the crew (co-driver with the pace notes), the wheel on the left
      for (const sx of [-1, 1]) {
        add(body, rbox(0.46, 0.12, 0.48, 0.05), M.seat, sx * 0.37, 0.36, 0.25);
        add(body, rbox(0.46, 0.7, 0.1, 0.05), M.seat, sx * 0.37, 0.74, 0.5, 0.15, 0, 0);
        tubeAB(body, V3(sx * 0.68, 0.35, 0.72), V3(sx * 0.6, 1.33, 0.72), 0.022, M.steel, 8);
        tubeAB(body, V3(sx * 0.76, 0.5, ZW + 0.06), V3(sx * 0.58, 1.3, ZRF + 0.1), 0.018, M.steel, 8);
        tubeAB(body, V3(sx * 0.58, 1.3, ZRF + 0.1), V3(sx * 0.6, 1.33, 0.72), 0.018, M.steel, 8);
      }
      tubeAB(body, V3(-0.6, 1.33, 0.72), V3(0.6, 1.33, 0.72), 0.022, M.steel, 8);
      tubeAB(body, V3(-0.6, 1.33, 0.72), V3(0.58, 1.3, ZRF + 0.1), 0.018, M.steel, 8);
      add(body, rbox(1.5, 0.14, 0.32, 0.05), M.black, 0, 0.84, ZW + 0.12);
      SW = steering(V3(-0.37, 0.84, -0.22), 0.42, 0.17);
      cluster = { parent: body, pos: V3(-0.37, 0.965, ZW + 0.05), rot: -0.35, w: 0.24, h: 0.1 };
      // (the seats' wrap-round shells: head wings and pads either side of the helmets, thigh bolsters; the column, the tall
      // sequential lever and the hydraulic handbrake beside it; the switch panel in the dash's middle and the co-driver's
      // trip meter; the extinguisher strapped to the floor between the seats)
      addM(body, [-0.37, 0.37].flatMap((x) => [rbox(0.3, 0.24, 0.08, 0.03).translate(x, 1.15, 0.555), ...[-1, 1].flatMap((s) => [mvG(rbox(0.032, 0.17, 0.13, 0.014), x + s * 0.175, 1.13, 0.475, 0, s * 0.12, 0), rbox(0.05, 0.12, 0.42, 0.02).translate(x + s * 0.215, 0.44, 0.24), mvG(rbox(0.045, 0.42, 0.13, 0.018), x + s * 0.215, 0.7, 0.43, 0.15, 0, 0)])]), M.seat, true);
      blk.push(rodG(V3(-0.37, 0.835, -0.24), V3(-0.37, 0.79, -0.36), 0.024, 12), rodG(V3(-0.03, 0.23, 0.0), V3(-0.07, 0.62, -0.08), 0.009), new THREE.SphereGeometry(0.024, 12, 8).translate(-0.07, 0.635, -0.082),
        rodG(V3(0.04, 0.23, 0.04), V3(0.02, 0.56, 0.0), 0.011), rbox(0.14, 0.05, 0.22, 0.012).translate(0, 0.245, 0.0), rbox(0.17, 0.085, 0.04, 0.01).translate(0.37, 0.86, -0.335), rbox(0.03, 0.014, 0.13, 0.004).translate(0, 0.228, 0.28), rbox(0.03, 0.014, 0.13, 0.004).translate(0, 0.228, 0.48),
        ...[0.28, 0.48].map((z) => cylZ(0.0535, 0.0535, 0.025, 18).translate(0, 0.285, z)));
      addM(body, [cylZ(0.05, 0.05, 0.32, 18).translate(0, 0.285, 0.38), new THREE.SphereGeometry(0.05, 16, 8).scale(1, 1, 0.5).translate(0, 0.285, 0.54)], new THREE.MeshStandardMaterial({ color: 0xc81414, roughness: 0.4 }));
      addM(body, [rbox(0.26, 0.085, 0.012, 0.003).translate(0, 0.84, -0.337), cylZ(0.013, 0.02, 0.05, 12).translate(0, 0.285, 0.2)], M.alu);
      blk.push(...Array.from({ length: 8 }, (_, k) => rodG(V3(-0.1 + k * 0.0285, 0.835 + (k & 1) * 0.022, -0.33), V3(-0.1 + k * 0.0285, 0.842 + (k & 1) * 0.022, -0.31), 0.004, 6)));
      driver = person({ hip: V3(-0.37, 0.43, 0.26), lean: 0.3, hands: [V3(-0.5, 0.85, -0.2), V3(-0.24, 0.85, -0.2)],
        knee: { dx: 0.1, y: 0.58, z: -0.22 }, foot: { dx: 0.13, y: 0.3, z: -0.64 } });
      const co = person({ hip: V3(0.37, 0.43, 0.26), lean: 0.3, hands: [V3(0.28, 0.66, 0.02), V3(0.46, 0.66, 0.02)], knee: { dx: 0.1, y: 0.58, z: -0.22 }, foot: { dx: 0.13, y: 0.3, z: -0.64 } });
      add(co, rbox(0.2, 0.012, 0.15, 0.004), M.white, 0.37, 0.67, 0.02, -0.5, 0, 0);
      const beltM = new THREE.MeshStandardMaterial({ color: 0xc41a1a, roughness: 0.75 });
      addM(driver, beltsG(V3(-0.37, 0.43, 0.26), 0.3, true), beltM); addM(co, beltsG(V3(0.37, 0.43, 0.26), 0.3, true), beltM);
      addM(body, blk, M.black); addM(body, chr, M.chrome);
      body.add(co); P.hideCockpit.push(driver);
    };

    // ---------------------------------------------------------------- Toyota Prius (XW20, 2004-09)
    // The second-generation Prius side on is one arc: a short hood sloping on into a long, steeply raked windshield, the
    // roof peaking just behind the B-pillar and falling in a straight line over the hatch to the spoiler - and there the
    // tail cut off near-vertical (the Kammback), a strip of glass in it under the spoiler. The beltline rises towards the
    // back over a character line; swept-back headlamps along the fender tops, a slot of a grille between them, a wide lower
    // intake with the fog lamps at its ends; a small fixed window at the foot of each A-pillar, black B-pillars, a quarter
    // window behind the rear doors; tall tail lamps wrapping the rear corners; body-color mirrors and handles, the mast
    // aerial at the back of the roof; 15 in ten-spoke alloys. Inside: the display centred on top of the dash, the joystick
    // shifter on the centre stack, cloth seats
    B.prius = () => {
      WF = 0.185; WR = 0.185;
      wheelStyle = { rim: 'prius', rimR: 0.19, tread: 'road' };
      M.paint.side = THREE.DoubleSide;
      // (panels laid on the skin draw in front of it: a depth bias, so the body's facets can't poke through them)
      const onTop = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
      M.lampIn = new THREE.MeshPhysicalMaterial(Object.assign({ color: 0x9aa2ab, roughness: 0.1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide }, onTop));
      M.lampRim = new THREE.MeshStandardMaterial(Object.assign({ color: 0x15171a, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide }, onTop));
      Object.assign(M.tail, onTop, { side: THREE.DoubleSide }); Object.assign(M.amber, onTop, { side: THREE.DoubleSide });
      M.trimIn = new THREE.MeshStandardMaterial({ color: 0x45484e, roughness: 0.85, side: THREE.DoubleSide });
      M.cloth = new THREE.MeshStandardMaterial({ color: 0x5b5e64, roughness: 0.95 });
      M.seam = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.6 });
      M.linerB = Object.assign(M.black.clone(), { side: THREE.DoubleSide });
      // stations: the nose and tail, the windshield's foot and top, the roof's back (the hatch glass), the spoiler
      const ZN = -2.27, ZT = 2.18, ZW = -1.24, ZRF = -0.33, ZH = 0.95, ZSp = 2.05;
      const Wz = tbl([[ZN, 0.34], [-2.255, 0.52], [-2.23, 0.63], [-2.19, 0.71], [-2.12, 0.77], [-2.02, 0.815], [-1.85, 0.85], [-1.4, 0.862], [0, 0.862], [1.5, 0.858], [1.9, 0.846], [2.04, 0.826], [2.12, 0.79], [2.16, 0.75], [ZT, 0.7]]);
      const yBz = archY(tbl([[ZN, 0.36], [-2.255, 0.27], [-2.22, 0.21], [-2.12, 0.18], [-2.0, 0.17], [2.0, 0.18], [2.12, 0.25], [ZT, 0.3]]), [zF, zR], RF, 0.365);
      const yCr = tbl([[ZN, 0.43], [-2.255, 0.48], [-2.2, 0.56], [-2.1, 0.63], [-1.6, 0.72], [-0.5, 0.76], [0.8, 0.8], [1.8, 0.85], [ZT, 0.86]]);
      const ySh = tbl([[ZN, 0.5], [-2.255, 0.58], [-2.21, 0.65], [-2.12, 0.71], [-1.8, 0.81], [ZW, 0.93], [-0.5, 0.96], [0.5, 0.99], [1.3, 1.02], [1.9, 1.045], [ZT, 1.03]]);
      const yBe = tbl([[ZN, 0.52], [-2.255, 0.6], [-2.21, 0.675], [-2.12, 0.74], [-1.9, 0.82], [-1.6, 0.885], [ZW, 0.975], [-0.6, 0.995], [0.3, 1.02], [1.0, 1.045], [1.5, 1.07], [1.95, 1.095], [ZT, 1.07]]);
      const yTz = tbl([[ZN, 0.54], [-2.255, 0.62], [-2.21, 0.695], [-2.12, 0.765], [-2.0, 0.815], [-1.6, 0.9], [ZW, 0.985], [-0.95, 1.12], [-0.65, 1.26], [ZRF, 1.41], [-0.05, 1.465], [0.2, 1.488], [0.5, 1.48],
        [ZH, 1.43], [1.3, 1.36], [1.65, 1.27], [ZSp, 1.155], [2.12, 1.125], [ZT, 1.085]]);
      const Wtz = tbl([[ZN, 0.24], [-2.22, 0.46], [-2.1, 0.58], [-1.8, 0.64], [ZW, 0.64], [-0.8, 0.58], [ZRF, 0.6], [0.3, 0.62], [ZH, 0.6], [1.6, 0.58], [ZSp, 0.56], [ZT, 0.5]]);
      // the section at z, right half, 23 points: underbody 0-3, the sill 4-6, the side up to the character line 7-11, its
      // step and the panel above 12-15, 16 the belt (the hood's edge ahead of the windshield), 17-20 the glass (the hood,
      // the tail's top), 21-22 roof / hood centre
      const section = (z) => {
        const W = Wz(z), yb = yBz(z), ysh = Math.max(ySh(z), yb + 0.2), ybe = Math.max(yBe(z), ysh + 0.012), yt = Math.max(yTz(z), ybe + 0.012), wt = Math.min(Wtz(z), W - 0.12);
        const wb = W - (z < ZW ? 0.055 : 0.07);
        const ycr = clamp(yCr(z), yb + 0.08, ysh - 0.04), ysk = Math.max(yb + 0.03, Math.min(yb + 0.1, ycr - 0.04));
        const P = [[0, yb], [W * 0.55, yb], [W - 0.08, yb], [W - 0.04, yb + 0.012], [W - 0.016, yb + Math.min(0.04, (ysk - yb) * 0.4)], [W - 0.01, ysk], [W - 0.012, ysk + 0.008]];
        for (let k = 1; k <= 4; k++) { const t = k / 5; P.push([W - 0.012 * (1 - t) + 0.014 * Math.sin(Math.PI * t), ysk + 0.008 + (ycr - ysk - 0.008) * t]); }
        P.push([W, ycr], [W - 0.006, ycr + 0.01], [W - 0.016, ycr + (ysh - ycr) * 0.55], [W - 0.03, ysh], [W - 0.046, ysh + 0.008]);
        P.push([wb, ybe]);
        for (let k = 1; k <= 4; k++) { const t = k / 4; P.push([wb + (wt - wb) * Math.pow(t, 0.9), ybe + (yt - 0.02 - ybe) * (1 - Math.pow(1 - t, 1.6))]); }
        P.push([wt * 0.55, yt - 0.004], [0, yt]);
        return P;
      };
      // the glass: a small fixed window at the foot of the A-pillar, the front and rear door glass, the quarter window -
      // the black pillars between them, the D-pillar body color
      const pillar = (z) => (z > -0.99 && z < -0.945) || (z > -0.02 && z < 0.07) || (z > 1.0 && z < 1.045);
      const ST = stationsOf(ZN, ZT, 0.05, [ZW, ZRF, ZH, ZSp, -0.99, -0.945, -0.02, 0.07, 1.0, 1.045, 1.62, zF - 0.365, zF + 0.365, zR - 0.365, zR + 0.365, -2.265, -2.255, -2.245, -2.23, -2.21, -2.19, -2.16, 2.12, 2.15]);
      const g = carBody({
        stations: ST, section,
        mat: (b, z) => {
          if (b <= 3) return 2;                                                           // underbody
          if (b <= 15) return 0;                                                          // the sides
          if (z < ZW || z > ZSp) return 0;                                                // the hood, the tail's top
          if (b <= 18) return z > ZW + 0.05 && z < 1.62 ? (pillar(z) ? 2 : 1) : 0;        // side glass and pillars
          if (b === 19) return 0;                                                         // A-pillar / roof rail
          return z < ZRF ? 3 : z > ZH ? 1 : 0;                                            // windshield, roof, hatch glass
        },
      });
      add(body, g, [M.paint, M.tint, M.linerB, M.glass], 0, 0, 0);          // (the pillars both sides: from inside they were gaps)
      addM(body, wellsG(0.45, 0.19, 0.65, 0.34), M.rubber);
      const blk = [], sm2 = [], trim = [], X = V3(1, 0, 0), down = (x, z) => hitAt(g, V3(0, -1, 0), x, z);
      // (a point on the skin at z, t round the section, side sx - on the mesh, straight between the stations - and the
      // outward normal there; a panel laid on the skin between tA(z) and tB(z): see the GTR)
      const surf0 = (z, t, sx) => { const P = section(z), i = Math.max(0, Math.min(P.length - 2, Math.floor(t))), f = t - i; return V3(sx * (P[i][0] + (P[i + 1][0] - P[i][0]) * f), P[i][1] + (P[i + 1][1] - P[i][1]) * f, z); };
      const surf = (z, t, sx) => {
        let k = 1; while (k < ST.length - 1 && ST[k] < z) k++;
        const za = ST[k - 1], zb = ST[k], f = clamp((z - za) / (zb - za), 0, 1);
        return surf0(za, t, sx).lerp(surf0(zb, t, sx), f).setZ(z);
      };
      const surfN = (z, t, sx) => {
        const p = surf0(z, t, sx), dz = surf0(z + 0.01, t, sx).sub(p), dt = surf0(z, t + 0.05, sx).sub(p);
        return (sx > 0 ? new THREE.Vector3().crossVectors(dt, dz) : new THREE.Vector3().crossVectors(dz, dt)).normalize();
      };
      const patch = (sx, z0, z1, tA, tB, off, mat, nz, nt) => {
        nz = nz || 18; nt = nt || 6;
        const pos = [], idx = [];
        const zs = [...new Set([...Array.from({ length: nz + 1 }, (_, i) => z0 + (z1 - z0) * i / nz), ...ST.filter((z) => z > z0 && z < z1)])].sort((p, q) => p - q);
        nz = zs.length - 1;
        for (let i = 0; i <= nz; i++) {
          const z = zs[i], a = tA(z), b = tB(z);
          for (let j = 0; j <= nt; j++) { const t = a + (b - a) * j / nt, p = surf(z, t, sx).addScaledVector(surfN(z, t, sx), off); pos.push(p.x, p.y, p.z); }
        }
        for (let i = 0; i < nz; i++) for (let j = 0; j < nt; j++) { const a = i * (nt + 1) + j, b = a + 1, c = a + nt + 1, d = c + 1; if (sx > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
        const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setIndex(idx); pg.computeVertexNormals();
        return add(body, pg, mat, 0, 0, 0, 0, 0, 0, false);
      };
      // a line along the skin (a shut line): through (z, t) points, standing off it a touch
      const seamAlong = (sx, pts, r) => {
        const P = fineLn(pts).map(([z, t]) => surf(z, t, sx).addScaledVector(surfN(z, t, sx), 0.0022));
        add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), P.length * 2, r || 0.0035, 5, false), M.seam, 0, 0, 0, 0, 0, 0, false);
      };
      // wheel-arch liners: black, so the arches read as holes
      for (const z of [zF, zR]) for (const sx of [-1, 1]) {
        const lg = new THREE.CylinderGeometry(0.36, 0.36, 0.36, 28, 1, true, 0, Math.PI); lg.rotateZ(Math.PI / 2);
        add(body, lg, M.linerB, sx * (Wz(z) - 0.22), RF, z, 0, 0, 0, false);
      }
      for (const sx of [-1, 1]) {
        // headlamps: laid on the front corners, tall at the nose and sweeping back along the fender top to a point - a
        // silver reflector, the projector and the low beam, the amber signal along the bottom edge, a dark rim
        const s = (z) => Math.pow(clamp((z + 2.235) / 0.6, 0, 1), 1.2);
        const lo = (z) => 10.6 + 4.6 * s(z), hi = (z) => 17.4 - 1.1 * s(z);
        patch(sx, -2.24, -1.63, (z) => lo(z) - 0.25, (z) => hi(z) + 0.12, 0.003, M.lampRim, 26, 9);
        patch(sx, -2.232, -1.65, lo, hi, 0.005, M.lampIn, 26, 9);
        for (const [z, t, r] of [[-2.08, 14.4, 0.038], [-2.17, 12.4, 0.032]]) {
          const p = surf(z, t, sx), n = surfN(z, t, sx);
          const ring = add(body, new THREE.TorusGeometry(r, 0.006, 8, 22), M.lampRim, p.x + n.x * 0.012, p.y + n.y * 0.012, p.z + n.z * 0.012, 0, 0, 0, false);
          const l = add(body, new THREE.CircleGeometry(r - 0.004, 20), M.head, p.x + n.x * 0.014, p.y + n.y * 0.014, p.z + n.z * 0.014, 0, 0, 0, false);
          for (const o of [ring, l]) o.quaternion.setFromUnitVectors(V3(0, 0, 1), n);
        }
        patch(sx, -2.225, -1.9, (z) => lo(z) + 0.06, (z) => lo(z) + 0.55, 0.008, M.amber, 10, 3);
        // the fog lamps in the bumper's corners
        { const p = surf(-2.215, 7.4, sx), n = surfN(-2.215, 7.4, sx);
          const ring = add(body, new THREE.TorusGeometry(0.042, 0.009, 8, 22), M.lampRim, p.x + n.x * 0.006, p.y + n.y * 0.006, p.z + n.z * 0.006, 0, 0, 0, false);
          const l = add(body, new THREE.CircleGeometry(0.036, 20), M.lampIn, p.x + n.x * 0.005, p.y + n.y * 0.005, p.z + n.z * 0.005, 0, 0, 0, false);
          for (const o of [ring, l]) o.quaternion.setFromUnitVectors(V3(0, 0, 1), n); }
        // the tail lamps wrapping round the rear corners
        patch(sx, 1.975, ZT - 0.004, (z) => 11.3 + 0.6 * clamp((2.06 - z) / 0.09, 0, 1), () => 15.4, 0.005, M.tail, 12, 6);
        // shut lines: the hood's edges, the front door's leading edge, the B-pillar, the rear door's back edge, the hatch
        seamAlong(sx, Array.from({ length: 9 }, (_, i) => { const z = -2.17 + i * (ZW - 0.02 + 2.17) / 8; return [z, 16.35]; }));
        for (const z of [-0.965, 0.025]) seamAlong(sx, [[z, 4.6], [z, 7], [z, 10], [z, 12.5], [z, 15.4]]);
        seamAlong(sx, [[0.99, 15.4], [0.995, 12.5], [0.99, 11.2], [zR - 0.4, 9.6]]);
        seamAlong(sx, [[2.0, 11.3], [1.995, 10], [1.99, 9]]);          // (from the lamp's foot down: it ran on up over the lens)
        // handles, body color
        for (const z of [-0.28, 0.72]) { const p = surf(z, 12.9, sx); add(body, rbox(0.026, 0.034, 0.17, 0.012), M.paint, p.x + sx * 0.012, p.y, z); }
        // mirrors on the doors at the window's front corner: a black base, the body-color housing, the glass
        const mz = -0.9, by = yBe(mz), mx = Wz(mz);
        add(body, rbox(0.05, 0.07, 0.13, 0.02), M.black, sx * (mx - 0.045), by + 0.035, mz);
        tubeAB(body, V3(sx * (mx - 0.03), by + 0.05, mz), V3(sx * (mx + 0.05), by + 0.075, mz + 0.01), 0.016, M.black);
        const mh = new THREE.Group(); mh.position.set(sx * (mx + 0.1), by + 0.085, mz + 0.015); mh.rotation.y = -sx * 0.1; body.add(mh);
        add(mh, rbox(0.17, 0.11, 0.09, 0.035), M.paint, 0, 0, 0);
        add(mh, new THREE.PlaneGeometry(0.15, 0.088), M.chrome, 0, 0, 0.047, 0, 0, 0, false);
      }
      // (the fuel door on the left rear fender)
      { const p = surf(1.55, 13.2, -1), n = surfN(1.55, 13.2, -1); const r = add(body, new THREE.TorusGeometry(0.075, 0.003, 4, 28), M.seam, p.x + n.x * 0.002, p.y + n.y * 0.002, p.z + n.z * 0.002, 0, 0, 0, false); r.quaternion.setFromUnitVectors(V3(0, 0, 1), n); }
      spots(0.62, 0.66, -2.2);
      // the nose: a slot of a grille under the hood's edge, the wide lower intake with its slats
      const onNose = (pts, mat, z) => { const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) sh.lineTo(q[0], q[1]); return add(body, new THREE.ShapeGeometry(sh), mat, 0, 0, z, 0, Math.PI, 0, false); };
      onNose([[-0.24, 0.585], [0.24, 0.585], [0.21, 0.61], [-0.21, 0.61]], M.gloss, -2.262);
      onNose([[-0.34, 0.44], [0.34, 0.44], [0.27, 0.29], [-0.27, 0.29]], gridMat(), -2.274);
      for (const y of [0.33, 0.39]) { const hw = 0.27 + (y - 0.29) / 0.15 * 0.07; add(body, new THREE.BoxGeometry(hw * 2 - 0.03, 0.012, 0.02), M.black, 0, y, -2.276); }
      { const q = [[-0.34, 0.44], [0.34, 0.44], [0.27, 0.29], [-0.27, 0.29], [-0.34, 0.44]].map(([x, y]) => V3(x, y, -2.276)); for (let i = 0; i < 4; i++) tubeAB(body, q[i], q[i + 1], 0.008, M.lampRim, 8); }
      // the cowl: the black louvred panel between the hood and the glass, the wipers lying at the windshield's foot; the
      // hatch's own wiper on its glass
      for (const sx of [-1, 1]) patch(sx, ZW - 0.05, ZW + 0.045, () => 16.6, () => 22, 0.003, M.lampRim, 4, 10);
      blk.push(...wiperG(g, [-0.6, ZW - 0.005], [-0.64, ZW + 0.075], [-0.06, ZW + 0.06], V3(0, -1, 0)), ...wiperG(g, [0.0, ZW - 0.005], [-0.02, ZW + 0.075], [0.54, ZW + 0.07], V3(0, -1, 0)), ...wiperG(g, [0, 2.02], [0.05, 1.975], [-0.38, 1.955], V3(0, -1, 0)));
      // the tail: the strip of glass under the spoiler, the tail lamps' faces, the hatch's shut line and the plate in its
      // recess, the bumper's black lower lip and its reflectors, the spoiler's lip with the third brake lamp
      const onTail = (pts, mat, dz) => { const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) sh.lineTo(q[0], q[1]); return add(body, new THREE.ShapeGeometry(sh), mat, 0, 0, ZT + (dz || 0.003), 0, 0, 0, false); };
      onTail([[-0.47, 0.93], [0.47, 0.93], [0.47, 1.045], [-0.47, 1.045]], M.tint);
      for (const sx of [-1, 1]) {
        onTail([[sx * 0.47, 0.78], [sx * 0.62, 0.765], [sx * 0.665, 0.82], [sx * 0.665, 1.0], [sx * 0.635, 1.05], [sx * 0.47, 1.05]], M.tail);
        add(body, rbox(0.12, 0.03, 0.012, 0.006), M.tail, sx * 0.6, 0.47, ZT + 0.008, 0, 0, 0, false);
      }
      add(body, rbox(0.38, 0.16, 0.02, 0.02), M.black, 0, 0.62, ZT + 0.004);
      regPlate(body, 'HYB 046', 0, 0.615, ZT + 0.017);
      // (the body-color garnish over the plate with its two lamps under it; the tail lamps' dark edges and clear reversing
      // lenses at their feet)
      add(body, rbox(0.56, 0.04, 0.045, 0.014), M.paint, 0, 0.72, ZT + 0.008);
      addM(body, [-0.1, 0.1].map((x) => rbox(0.05, 0.012, 0.016, 0.004).translate(x, 0.703, ZT + 0.018)), M.lampIn);
      for (const sx of [-1, 1]) {
        const q = [[0.47, 0.78], [0.62, 0.765], [0.665, 0.82], [0.665, 1.0], [0.635, 1.05], [0.47, 1.05], [0.47, 0.78]].map(([x, y]) => V3(sx * x, y, ZT + 0.004));
        for (let i = 0; i < 6; i++) sm2.push(rodG(q[i], q[i + 1], 0.0045, 6));
        for (const y of [0.88, 0.94, 1.0]) sm2.push(rodG(V3(sx * 0.47, y, ZT + 0.004), V3(sx * 0.665, y, ZT + 0.004), 0.002, 5));
        onTail([[sx * 0.485, 0.792], [sx * 0.612, 0.779], [sx * 0.65, 0.826], [sx * 0.65, 0.866], [sx * 0.485, 0.866]], M.rev, 0.006);
      }
      for (const [a, b] of [[V3(-0.47, 0.74, ZT + 0.004), V3(0.47, 0.74, ZT + 0.004)], [V3(-0.47, 0.74, ZT + 0.004), V3(-0.47, 1.05, ZT + 0.004)], [V3(0.47, 0.74, ZT + 0.004), V3(0.47, 1.05, ZT + 0.004)]]) tubeAB(body, a, b, 0.0035, M.seam, 5);
      add(body, rbox(1.24, 0.1, 0.05, 0.02), M.black, 0, 0.335, ZT - 0.005);
      add(body, rbox(1.2, 0.03, 0.12, 0.012), M.paint, 0, yTz(2.12) + 0.006, 2.13, -0.08, 0, 0);
      add(body, rbox(0.3, 0.014, 0.01, 0.004), M.tail, 0, yTz(2.12) + 0.008, ZT + 0.012, 0, 0, 0, false);
      // the exhaust: a small 3D hollow tip under the left of the bumper
      hollowTip(body, V3(-0.48, 0.27, ZT + 0.005), V3(0, 0, 1), 0.025, 0.028, 0.12, M.steel, 18);
      P.tips.push(toRoot(V3(-0.48, 0.27, ZT + 0.02)));
      // the mast aerial at the back of the roof
      tubeAB(body, V3(0, yTz(0.82) - 0.01, 0.82), V3(0, yTz(0.82) + 0.3, 1.2), 0.004, M.black, 5);
      add(body, rbox(0.04, 0.025, 0.07, 0.01), M.black, 0, yTz(0.82) + 0.005, 0.83);
      // detail: the rear-view mirror under the roof's front edge, parking sensors along the rear bumper
      // (the mirror hangs from a button on the windshield's inside; its glass faces the driver)
      { const h = down(0, -0.4); if (h) { const p = h.p, y = p.y - 0.085;
          blk.push(hitG(cylZ(0.016, 0.016, 0.01, 14), h, -0.004), rodG(p, V3(0, y, -0.375), 0.007), mvG(rbox(0.215, 0.062, 0.028, 0.012), 0, y - 0.012, -0.36, 0.1, -0.2, 0));
          const mg = add(body, new THREE.PlaneGeometry(0.196, 0.046), M.chrome, 0, y - 0.012, -0.36, 0.1, -0.2, 0, false); mg.translateZ(0.0146); } }
      addM(body, [-0.45, -0.15, 0.15, 0.45].flatMap((x) => { const h = hitAt(g, V3(0, 0, -1), x, 0.42); return h ? [hitG(cylZ(0.015, 0.015, 0.006, 16), h, 0.001), hitG(new THREE.TorusGeometry(0.0155, 0.002, 5, 18), h, 0.002)] : []; }), M.grey);
      // ---- inside: the floor, the dash (the display in its pod centred along the top, facing the driver), the centre
      // stack with the joystick shifter, cloth seats and the rear bench
      add(body, rbox(1.56, 0.04, 1.88, 0.01), M.trimIn, 0, 0.27, -0.03);       // (between the wheel wells: it ran on into the rear one)
      // (the dash inside the glass: its front edge and the black top stood out over the cowl)
      add(body, rbox(1.56, 0.26, 0.42, 0.07), M.trimIn, 0, 0.855, -0.97);
      add(body, rbox(1.36, 0.03, 0.3, 0.012), M.black, 0, 0.99, -1.0, -0.1, 0, 0);
      add(body, rbox(0.42, 0.1, 0.15, 0.03), M.black, 0, 1.045, -0.985);
      cluster = { parent: body, pos: V3(0, 1.056, -0.9), rot: -0.15, w: 0.36, h: 0.062 };
      add(body, rbox(0.32, 0.36, 0.24, 0.05), M.trimIn, 0, 0.76, -0.74);
      add(body, rbox(0.2, 0.13, 0.012, 0.01), new THREE.MeshBasicMaterial({ color: 0x1d3a52, toneMapped: false }), 0, 0.84, -0.615, -0.25, 0, 0, false);
      tubeAB(body, V3(0.13, 0.86, -0.63), V3(0.13, 0.9, -0.57), 0.008, M.black, 6);
      add(body, new THREE.SphereGeometry(0.018, 10, 8), M.black, 0.13, 0.905, -0.565);
      for (const sx of [-1, 1]) {
        add(body, rbox(0.5, 0.12, 0.5, 0.05), M.cloth, sx * 0.38, 0.47, -0.02);
        add(body, rbox(0.5, 0.62, 0.11, 0.05), M.cloth, sx * 0.38, 0.82, 0.22, 0.2, 0, 0);
        add(body, rbox(0.25, 0.15, 0.09, 0.04), M.cloth, sx * 0.38, 1.2, 0.3, 0.2, 0, 0);
      }
      add(body, rbox(1.3, 0.12, 0.45, 0.05), M.cloth, 0, 0.5, 0.82);
      add(body, rbox(1.3, 0.55, 0.11, 0.05), M.cloth, 0, 0.82, 1.08, 0.25, 0, 0);
      // (the rear headrests, the front ones' chrome posts, the seats' darker centre panels; the load cover behind the rear seat,
      // the door cards with their armrests and pulls, the front belts' reels on the B-pillars and the buckles)
      addM(body, [-0.42, 0, 0.42].map((x) => mvG(rbox(0.24, 0.13, 0.08, 0.035), x, 1.13, 1.165, 0.25, 0, 0)), M.cloth);
      addM(body, [-1, 1].flatMap((s) => [-0.06, 0.06].map((a) => rodG(V3(s * 0.38 + a, 1.08, 0.27), V3(s * 0.38 + a, 1.16, 0.29), 0.006, 6))), M.chrome);
      for (const sx of [-1, 1]) {
        trim.push(mvG(rbox(0.28, 0.48, 0.02, 0.009).translate(0, 0, -0.051), sx * 0.38, 0.82, 0.22, 0.2, 0, 0), rbox(0.28, 0.02, 0.4, 0.009).translate(sx * 0.38, 0.526, -0.03));
        for (const [a, b] of [[-0.9, -0.04], [0.09, 0.86]]) {
          patch(sx, a, b, () => 7.4, () => 14.6, -0.014, M.trimIn, 8, 6);
          const zc = (a + b) / 2, p = surf(zc, 11, sx), q = surf(zc - 0.22, 13.6, sx); trim.push(rbox(0.085, 0.05, 0.5, 0.02).translate(p.x - sx * 0.068, p.y, zc), rbox(0.03, 0.03, 0.16, 0.01).translate(q.x - sx * 0.04, q.y, zc - 0.22));
        }
        { const p = surf(0.03, 18.6, sx), q = surf(0.03, 16.4, sx); blk.push(rbox(0.03, 0.06, 0.035, 0.01).translate(p.x - sx * 0.022, p.y, 0.03), mvG(new THREE.BoxGeometry(0.004, p.distanceTo(q), 0.045), (p.x + q.x) / 2 - sx * 0.022, (p.y + q.y) / 2, 0.03, 0, 0, Math.atan2(-(p.x - q.x), p.y - q.y))); }
        blk.push(rbox(0.03, 0.09, 0.03, 0.01).translate(sx * 0.105, 0.53, 0.14));
      }
      trim.push(rbox(1.5, 0.018, 0.84, 0.006).translate(0, 1.03, 1.6), rbox(1.48, 0.04, 0.05, 0.015).translate(0, 1.035, 1.19));
      addM(body, trim, M.trimIn); addM(body, sm2, M.seam); addM(body, blk, M.black);
      SW = steering(V3(-0.38, 0.96, -0.56), 0.5, 0.185);
      tubeAB(body, V3(-0.38, 0.96, -0.57), V3(-0.38, 0.86, -0.78), 0.03, M.black, 10);
      driver = person({ hip: V3(-0.38, 0.55, -0.02), lean: 0.22, hands: [V3(-0.54, 0.99, -0.55), V3(-0.22, 0.99, -0.55)],
        knee: { dx: 0.08, y: 0.7, z: -0.5 }, foot: { dx: 0.1, y: 0.34, z: -0.8 }, helmet: false });
      addM(driver, beltsG(V3(-0.38, 0.55, -0.02), 0.22), M.black);
      P.hideCockpit.push(driver);
    };

    // smooth normals for a non-indexed geometry: each corner takes the mean of the faces meeting there whose normals lie
    // within ang of its own (a bevelled edge rounds off, a crisp one stays crisp)
    function smoothNormals(g, ang) {
      const p = g.attributes.position, n = p.count, fn = new Float32Array(n * 3), cmax = Math.cos(ang || 0.7), map = new Map();
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      for (let i = 0; i < n; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
        b.sub(a); c.sub(a); b.cross(c); b.normalize();
        for (let k = 0; k < 3; k++) { fn[(i + k) * 3] = b.x; fn[(i + k) * 3 + 1] = b.y; fn[(i + k) * 3 + 2] = b.z; }
      }
      for (let i = 0; i < n; i++) { const key = Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4); let L = map.get(key); if (!L) map.set(key, L = []); L.push(i); }
      const out = new Float32Array(n * 3);
      for (const L of map.values()) for (const i of L) {
        let x = 0, y = 0, z = 0;
        for (const j of L) if (fn[i * 3] * fn[j * 3] + fn[i * 3 + 1] * fn[j * 3 + 1] + fn[i * 3 + 2] * fn[j * 3 + 2] > cmax) { x += fn[j * 3]; y += fn[j * 3 + 1]; z += fn[j * 3 + 2]; }
        const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
      }
      g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
    }
    // a side-view shape (z, y) extruded across the car from x0 to x1, its edges bevelled b (rounded off, smooth)
    function slab(shape, x0, x1, b, seg) {
      const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-3, x1 - x0 - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: seg || 48 });
      g.rotateY(Math.PI / 2); g.scale(1, 1, -1);
      // (the mirror turned the faces inside out: swap each triangle's winding back)
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k += 3) for (const at of [p, g.attributes.uv]) { const sz = at.itemSize; for (let cc = 0; cc < sz; cc++) { const t = at.array[(k + 1) * sz + cc]; at.array[(k + 1) * sz + cc] = at.array[(k + 2) * sz + cc]; at.array[(k + 2) * sz + cc] = t; } }
      g.translate(x0 + b, 0, 0);
      return smoothNormals(g, 0.75);
    }

    // ---------------------------------------------------------------- 67
    // A custom supercar whose body is the numerals 6 and 7, side on (traced from the car): the 6's bowl sits over the front
    // wheels with its counter a black oval in the flank, its hook sweeping up and back into the roof; the 7's bar is the
    // rest of the roof and its stroke slants down ahead of the rear wheels. The numerals stand proud on each side - satin
    // silver slabs, their edges rounded off - a smoked canopy between them, a recessed door panel where they meet, the
    // window the sliver between the hook and the bowl. Under them a carbon chassis: the low nose with its LED lamps and a
    // splitter, eyebrows over the wheels, the tail behind the rear wheels; black ten-spoke wheels round red calipers; a wing
    // on two pairs of stalks off the 7's bar
    B.sixseven = () => {
      WF = 0.275; WR = 0.3;
      wheelStyle = { rim: 'lb', rimR: 0.254, tread: 'road' };
      M.paint.side = THREE.DoubleSide; M.paint.metalness = 0.82; M.paint.roughness = 0.34; M.paint.clearcoat = 0.7; M.paint.clearcoatRoughness = 0.12;
      const weave = canvasTex(256, 256, (gx, w, h) => {
        gx.fillStyle = '#08090a'; gx.fillRect(0, 0, w, h);
        const n = 16, c = w / n;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const d = ((i + j) >> 1) & 1, gr = d ? gx.createLinearGradient(i * c, 0, (i + 1) * c, 0) : gx.createLinearGradient(0, j * c, 0, (j + 1) * c);
          gr.addColorStop(0, '#08090a'); gr.addColorStop(0.5, '#1d1f23'); gr.addColorStop(1, '#070809');
          gx.fillStyle = gr; gx.fillRect(i * c + 0.6, j * c + 0.6, c - 1.2, c - 1.2);
        }
      });
      weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(6, 6);
      M.carbon = new THREE.MeshPhysicalMaterial({ map: weave, color: 0xffffff, roughness: 0.4, metalness: 0.25, clearcoat: 0.75, clearcoatRoughness: 0.06, envMapIntensity: 0.5, side: THREE.DoubleSide });
      M.tint.color.setHex(0x06080b); M.tint.metalness = 0.6;
      M.drl = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef4ff, emissiveIntensity: 2, toneMapped: false });
      M.cab = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.5, side: THREE.DoubleSide });
      // the picture's pixels -> model (z, y): its wheels' centres 925 px apart for the 2.94 m wheelbase, the ground at 830
      const K = L / 925, Q = (x, y) => new THREE.Vector2((x - 827.5) * K, (830 - y) * K);
      const Qs = (pts) => pts.map(([x, y]) => Q(x, y));
      // (round the front wheel its edge an arch 140 px / 0.445 m out from the hub, like the eyebrow's and the nose's: it ran
      // 0.15 m behind the hub, and the steered tyre's back edge cut through the 6 and the canopy behind it)
      const SIX_FRONT = [[800, 315], [660, 325], [540, 370], [455, 450], [410, 540], [464, 621], [500, 684], [503, 744], [520, 782], [650, 788], [790, 783], [880, 755], [940, 690], [962, 600], [955, 530]];
      const start = (x, y) => { const s = new THREE.Shape(), q = Q(x, y); s.moveTo(q.x, q.y); return s; };
      const lines = (s, pts) => { for (const q of Qs(pts)) s.lineTo(q.x, q.y); return s; };
      // the 6: the hook's top from its tip, round the front and the bowl's bottom, up its back and over its top to the
      // window's foot, then back up the hook's underside; the counter an oval hole
      const counter = (P) => { const c = Q(727, 578); P.absellipse(c.x, c.y, 103 * K, 63 * K, 0, Math.PI * 2, P instanceof THREE.Shape ? false : true, 0.1); return P; };
      const six = start(905, 318); six.splineThru(Qs(SIX_FRONT.concat([[915, 490], [850, 462], [760, 452], [670, 462], [600, 485], [572, 500]])));
      six.splineThru(Qs([[600, 445], [660, 400], [740, 370], [820, 356], [905, 350]])); six.closePath();
      six.holes.push(counter(new THREE.Path()));
      // the 7: its bar along the roof, the stroke slanting down to the ground ahead of the rear wheels
      const seven = lines(start(885, 318), [[1440, 318], [1456, 323], [1462, 336], [1112, 782], [976, 782], [1298, 372], [885, 362]]); seven.closePath();
      // the door panel between them under the window (set back from the numerals' faces)
      const door = lines(start(945, 505), [[1203, 496], [976, 782], [905, 782]]); door.splineThru(Qs([[940, 690], [962, 600], [955, 530]])); door.closePath();
      // the core between the slabs: a smoked canopy (the 6 and the window), the 7 and the door behind it solid
      const canopy = start(905, 318); canopy.splineThru(Qs(SIX_FRONT.slice(0, 12).concat([[975, 782], [1008, 690], [1026, 600], [1022, 520]]))); lines(canopy, [[1205, 490], [1298, 372], [905, 352]]); canopy.closePath();
      // (its front the cabin's back wall, behind the seats: on the 6's own line it stood ahead of their backs, through the driver)
      const core7 = lines(start(885, 318), [[1440, 318], [1456, 323], [1462, 336], [1112, 782], [975, 782]]); core7.splineThru(Qs([[1008, 690], [1026, 600], [1022, 520]]));
      lines(core7, [[1205, 490], [1298, 372], [885, 362]]); core7.closePath();
      const canopyG = slab(canopy, -0.6, 0.6, 0.03), glo = [], alu = [], sat = [];      // (glo: gloss black parts, sat: satin black trim)
      add(body, canopyG, M.tint, 0, 0, 0, 0, 0, 0, false);
      add(body, slab(core7, -0.6, 0.6, 0.03), M.paint, 0, 0, 0);
      for (const sx of [-1, 1]) {
        const xr = (a, b) => (sx > 0 ? [a, b] : [-b, -a]);
        add(body, slab(six, ...xr(0.58, 0.7), 0.03), M.paint, 0, 0, 0);
        add(body, slab(seven, ...xr(0.58, 0.7), 0.03), M.paint, 0, 0, 0);
        add(body, slab(door, ...xr(0.58, 0.67), 0.015), M.paint, 0, 0, 0);
        add(body, slab(counter(new THREE.Shape()), ...xr(0.6, 0.62), 0), M.cab, 0, 0, 0, 0, 0, 0, false);   // (the counter: black behind)
        // a slanted LED marker on the 6's face behind the front wheel
        tubeAB(body, V3(sx * 0.705, 0.31, -1.0), V3(sx * 0.705, 0.48, -0.93), 0.009, M.drl, 6);
      }
      // ---- the chassis: the nose (its back an arch round the front tyres), the eyebrows over the wheels, the tail behind
      // the rear ones (its front an arch too), the floor and the side skirts, the boxes between the wheels
      const nose = new THREE.Shape(); nose.moveTo(-2.18, 0.12); nose.lineTo(-2.235, 0.2); nose.quadraticCurveTo(-2.25, 0.3, -2.18, 0.36); nose.quadraticCurveTo(-2.05, 0.47, -1.93, 0.57);
      for (let k = 0; k <= 12; k++) { const a = 2.55 + k * (3.62 - 2.55) / 12; nose.lineTo(zF + 0.49 * Math.cos(a), RF + 0.49 * Math.sin(a)); }   // (0.49: 0.43 past the bevel)
      nose.lineTo(-1.84, 0.1); nose.closePath();
      const noseG = slab(nose, -0.9, 0.9, 0.06, 16); add(body, noseG, M.paint, 0, 0, 0);
      const tail = new THREE.Shape(); tail.moveTo(1.86, 0.1);
      for (let k = 0; k <= 12; k++) { const a = -0.45 + k * (0.62 + 0.45) / 12; tail.lineTo(zR + 0.43 * Math.cos(a), RR + 0.43 * Math.sin(a)); }
      tail.lineTo(1.95, 0.64); tail.lineTo(2.02, 0.6); tail.lineTo(2.035, 0.3); tail.lineTo(2.0, 0.1); tail.closePath();
      add(body, slab(tail, -0.88, 0.88, 0.03, 12), M.carbon, 0, 0, 0);
      for (const sx of [-1, 1]) {
        add(body, arcGeo(zF, RF, 0.43, 0.47, 0.35, 2.6, 0.3), M.paint, sx > 0 ? 0.68 : -0.98, 0, 0);
        add(body, arcGeo(zR, RR, 0.43, 0.47, 0.5, 2.8, 0.3), M.carbon, sx > 0 ? 0.66 : -0.96, 0, 0);
        for (const z of [zF, zR]) { const lg = new THREE.CylinderGeometry(0.44, 0.44, 0.3, 28, 1, true, 0, Math.PI); lg.rotateZ(Math.PI / 2); add(body, lg, M.cab, sx * 0.82, RF, z, 0, 0, 0, false); }
        add(body, rbox(0.3, 0.07, 2.16, 0.02), M.carbon, sx * 0.76, 0.115, 0);
      }
      add(body, rbox(1.3, 0.05, 3.7, 0.01), M.carbon, 0, 0.12, 0);
      add(body, rbox(1.1, 0.42, 0.5, 0.04), M.carbon, 0, 0.33, -1.55);
      add(body, rbox(1.1, 0.42, 0.95, 0.04), M.carbon, 0, 0.35, 1.38);
      // the splitter and the nose's black intake, the diffuser's fins under the tail
      add(body, rbox(1.8, 0.03, 0.34, 0.012), M.carbon, 0, 0.075, -2.1);
      add(body, rbox(1.7, 0.08, 0.12, 0.02), M.carbon, 0, 0.13, -2.16);
      { const sh = new THREE.Shape(); sh.moveTo(-0.6, 0.19); sh.lineTo(0.6, 0.19); sh.lineTo(0.55, 0.29); sh.lineTo(-0.55, 0.29); sh.closePath();
        add(body, new THREE.ShapeGeometry(sh), gridMat(), 0, 0, -2.312, 0, Math.PI, 0, false);
        // (its frame, and two bars across it)
        const q = [[-0.6, 0.19], [0.6, 0.19], [0.55, 0.29], [-0.55, 0.29], [-0.6, 0.19]].map(([x, y]) => V3(x, y, -2.314)); for (let i = 0; i < 4; i++) glo.push(rodG(q[i], q[i + 1], 0.007, 8));
        for (const x of [-0.2, 0.2]) glo.push(rodG(V3(x, 0.19, -2.315), V3(x, 0.29, -2.315), 0.006, 6)); }
      // (the diffuser's fins, out past the tail's face)
      addM(body, [-3, -2, -1, 0, 1, 2, 3].map((k) => profile([[1.86, 0.062], [2.16, 0.1], [2.17, 0.19], [2.06, 0.235], [1.95, 0.2]], 0.012, 0.002).translate(k * 0.18, 0, 0)), M.gloss, true);
      // lamps: an LED blade along the nose's top edge, the headlamps in its corners; the tail's red bar
      add(body, rbox(1.3, 0.014, 0.014, 0.006), M.drl, 0, 0.37, -2.255, 0, 0, 0, false);
      for (const sx of [-1, 1]) {
        // (laid on the nose's slope: they were buried inside it) a gloss black pod, two square projectors in bright
        // bezels, the running light under them
        const h = hitAt(noseG, V3(0, 0, 1), sx * 0.66, 0.42); if (!h) continue;
        const hl = new THREE.Group(); onSurf(body, hl, null, h, 0);
        add(hl, rbox(0.36, 0.105, 0.03, 0.012), M.gloss, 0, 0, 0.004, 0, 0, 0, false);
        addM(hl, [-0.08, 0.08].map((x) => rbox(0.125, 0.05, 0.012, 0.005).translate(x, 0.014, 0.018)), M.chrome);
        addM(hl, [-0.08, 0.08].map((x) => rbox(0.108, 0.034, 0.012, 0.005).translate(x, 0.014, 0.022)), M.head);
        add(hl, rbox(0.32, 0.01, 0.01, 0.004), M.drl, 0, -0.034, 0.019, 0, 0, 0, false);
      }
      spots(0.62, 0.42, -2.2);
      // (the tail's lamps on its face - they were inside it: the bar across, its turned-down ends, a high brake lamp under
      // the 7's bar - with the black louvred panel over the engine on the stroke's back, and the plate)
      { const f = hb(V3(0, 0, -1), 0.5, 0.57), zt = f ? f.p.z : 2.05; addM(body, [rbox(1.66, 0.024, 0.016, 0.006).translate(0, 0.572, zt + 0.003), ...[-1, 1].map((s) => rbox(0.024, 0.15, 0.016, 0.006).translate(s * 0.818, 0.5, zt + 0.008))], M.tail);
        regPlate(body, '67 0067', 0, 0.468, zt + 0.018);
        const hp = hb(V3(0, 0, -1), 0, 1.15); if (hp) {
          glo.push(hitG(rbox(0.96, 0.62, 0.012, 0.005), hp, 0.002)); addM(body, Array.from({ length: 9 }, (_, k) => hitG(new THREE.BoxGeometry(0.88, 0.04, 0.006).rotateX(-0.5).translate(0, 0.25 - k * 0.062, 0.018), hp, 0)), M.paint);
          add(body, hitG(rbox(0.5, 0.016, 0.012, 0.005).translate(0, 0.35, 0.004), hp, 0), M.tail, 0, 0, 0, 0, 0, 0, false); }
        // (the quad tips in a black surround through the tail, titanium burnt blue; the outer pair joins the two the flames
        // come from)
        glo.push(rbox(0.72, 0.125, 0.014, 0.006).translate(0, 0.3, zt + 0.004));
        M.ti = new THREE.MeshStandardMaterial({ color: 0x8b7b9a, roughness: 0.25, metalness: 1 });
        const xs = [-0.27, -0.13, 0.13, 0.27]; for (const x of [-0.13, 0.13]) P.tips.push(toRoot(V3(x, 0.3, 2.08)));
        for (const x of xs) hollowTip(body, V3(x, 0.3, zt + 0.072), V3(0, 0, 1), 0.044, 0.046, 0.12, M.ti, 24); }
      // the wing: an inverted foil 1 m in chord on two pairs of stalks off the 7's bar
      { const foil = new THREE.Shape(); foil.moveTo(0, 0); foil.bezierCurveTo(0.12, -0.075, 0.55, -0.085, 1.0, -0.01); foil.bezierCurveTo(0.6, 0.02, 0.2, 0.02, 0, 0);
        const wg = new THREE.ExtrudeGeometry(foil, { depth: 1.7, bevelEnabled: false, curveSegments: 20 }); wg.rotateY(-Math.PI / 2); wg.translate(0.85, 0, 0);
        add(body, wg, M.paint, 0, 1.96, 1.3, -0.167, 0, 0);
        for (const sx of [-1, 1]) {
          tubeAB(body, V3(sx * 0.4, 1.6, 1.47), V3(sx * 0.4, 1.97, 1.66), 0.02, M.paint, 10);
          tubeAB(body, V3(sx * 0.4, 1.6, 1.65), V3(sx * 0.4, 2.0, 1.87), 0.02, M.paint, 10);
        } }
      // detail: the wing's gurney lip and its stalks' bolted feet; a red tow eye screwed into the nose beside the intake;
      // the nose's lift-off panel with its two louvred
      // outlets and fasteners; the big single wiper on the canopy's front; the doors' flush handles, the fuel cap
      glo.push(rbox(1.68, 0.028, 0.008, 0.003).translate(0, 2.124, 2.284));
      for (const sx of [-1, 1]) { alu.push(rbox(0.075, 0.012, 0.31, 0.004).translate(sx * 0.4, 1.662, 1.592)); for (const [a, z] of [[-1, 1.45], [1, 1.45], [-1, 1.735], [1, 1.735]]) alu.push(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 6).translate(sx * 0.4 + a * 0.026, 1.672, z)); }
      { const h = hitAt(noseG, V3(0, 0, 1), 0.7, 0.235); if (h) addM(body, [rodG(h.p.clone().add(V3(0, 0, 0.03)), h.p.clone().add(V3(0, 0, -0.024)), 0.009, 10), new THREE.TorusGeometry(0.027, 0.0075, 8, 20).rotateY(Math.PI / 2).translate(h.p.x, h.p.y, h.p.z - 0.05)], new THREE.MeshStandardMaterial({ color: 0xd01818, roughness: 0.5 })); }
      for (const sx of [-1, 1]) {
// (the door mirrors below)
        const top = (x, z) => hitAt(noseG, V3(0, -1, 0), x, z), v = top(sx * 0.24, -2.035);
        if (v) { sat.push(hitG(rbox(0.3, 0.13, 0.006, 0.002), v, 0.001)); for (let k = 0; k < 4; k++) sat.push(hitG(new THREE.BoxGeometry(0.28, 0.034, 0.003).rotateX(-0.45).translate(0, 0.045 - k * 0.032, 0.011), v, 0)); }
        for (const z of [-2.14, -1.945]) { const f = top(sx * 0.44, z); if (f) alu.push(hitG(cylZ(0.011, 0.011, 0.006, 14), f, 0.002)); }
        sat.push(lineG([-2.17, -2.12, -2.05, -1.98, -1.92].map((z) => top(sx * 0.47, z)), 0.003), lineG([0, 0.12, 0.24, 0.36, 0.47].map((x) => top(sx * x, -2.17)), 0.003), lineG([0, 0.12, 0.24, 0.36, 0.47].map((x) => top(sx * x, -1.92)), 0.003));
        const d = hb(V3(-sx, 0, 0), 0.86, 0.8); if (d) { glo.push(hitG(rbox(0.17, 0.04, 0.008, 0.003), d, 0.001)); alu.push(hitG(rbox(0.13, 0.018, 0.014, 0.005), d, 0.006)); }
        // (side markers on the eyebrows' outer faces: amber ahead, red behind)
        for (const [z, a, m] of [[zF, 2.25, M.amber], [zR, 0.8, M.tail]]) add(body, mvG(rbox(0.012, 0.02, 0.1, 0.004), sx * (z === zF ? 0.987 : 0.967), (z === zF ? RF : RR) + 0.45 * Math.sin(a), z + 0.45 * Math.cos(a), Math.atan2(-Math.cos(a), -Math.sin(a)), 0, 0), m, 0, 0, 0, 0, 0, 0, false);
      }
      { const h = hb(V3(-1, 0, 0), 1.11, 1.44); if (h) { alu.push(hitG(cylZ(0.05, 0.05, 0.014, 28), h, 0.004), hitG(cylZ(0.022, 0.022, 0.02, 6), h, 0.01)); for (let k = 0; k < 6; k++) glo.push(hitG(cylZ(0.004, 0.004, 0.018, 6).translate(0.039 * Math.cos(k * 1.047), 0.039 * Math.sin(k * 1.047), 0), h, 0.004)); } }
      sat.push(...wiperG(canopyG, [0, 0.755], [-0.4, 0.805], [0.2, 0.8], V3(0, 0, 1)));
      // ---- the mirrors, and they work (drawn from the driver's seat, one a frame: game.js, drawMirror). A big one each side on two
      // arms off the 6's shoulder, up level with the window; what they see is on a screen at each end of the dash as well, and what's
      // behind - there's no seeing out through the 7 - on a wide one along the top, from a camera under the wing
      P.mirrors = []; P.mirCover = [];
      {
        const cam = (x, y, z, yaw, fov, asp) => { const c = new THREE.PerspectiveCamera(fov, asp, 0.2, 700); c.position.set(x, y, z); c.rotation.set(-0.04, Math.PI + yaw, 0); body.add(c); return c; };
        const live = (parent, w, h, rt, x, y, z, rx, ry) => add(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: rt.texture }), x, y, z, rx || 0, ry || 0, 0, false);
        const target = (w, h) => { const rt = new THREE.WebGLRenderTarget(w, h); rt.texture.repeat.x = -1; rt.texture.offset.x = 1; return rt; };
        const sq = (v) => Math.sign(v) * Math.abs(v) ** 0.72;
        for (const sx of [-1, 1]) {
          const w = 0.2, hh = 0.104, g = new THREE.Group(); g.position.set(sx * 0.9, 1.255, -0.62); g.rotation.y = -sx * 0.22; body.add(g);
          // Sculpted aerodynamic supercar mirror shell (superellipse profile, tapered forward)
          const cap = new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2); cap.rotateX(-Math.PI / 2);
          const cp = cap.attributes.position;
          for (let i = 0; i < cp.count; i++) {
            const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
            cp.setXYZ(i, sq(x) * (w / 2 + 0.014), sq(y) * (hh / 2 + 0.014), z * 0.105 * (1 - 0.22 * sx * x));
          }
          cap.computeVertexNormals();
          add(g, cap, M.paint, 0, 0, 0);
          // Gloss-black contoured bezel rim + superellipse mirror glass with exact [0..1] UVs
          const rimSh = new THREE.Shape(), glSh = new THREE.Shape();
          for (let i = 0; i < 40; i++) {
            const an = (i / 40) * Math.PI * 2, cx = sq(Math.cos(an)), cy = sq(Math.sin(an));
            const rx = cx * (w / 2 + 0.014), ry = cy * (hh / 2 + 0.014), gx = cx * (w / 2), gy = cy * (hh / 2);
            i ? (rimSh.lineTo(rx, ry), glSh.lineTo(gx, gy)) : (rimSh.moveTo(rx, ry), glSh.moveTo(gx, gy));
          }
          add(g, new THREE.ExtrudeGeometry(rimSh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }), M.gloss, 0, 0, 0);
          const glGeo = new THREE.ShapeGeometry(glSh, 16);
          const guv = glGeo.attributes.uv, gp = glGeo.attributes.position;
          for (let i = 0; i < gp.count; i++) guv.setXY(i, gp.getX(i) / w + 0.5, gp.getY(i) / hh + 0.5);
          const rt = target(384, 200), glass = add(g, glGeo, new THREE.MeshBasicMaterial({ map: rt.texture }), 0, 0, 0.0145, 0, 0, 0, false), c = cam(sx * 0.98, 1.255, -0.52, sx * 0.17, 22, w / hh);
          const cover = add(g, glGeo.clone(), M.chrome, 0, 0, 0.016, 0, 0, 0, false); P.mirCover.push(cover);
          // Subtle thin LED turn-signal blade on outer housing face
          add(g, rbox(0.065, 0.008, 0.01, 0.003), M.drl, sx * (w * 0.28), 0, -0.072, 0, -sx * 0.35, 0, false);
          // Single clean aerodynamic stalk anchored strictly to the FRONT-BOTTOM of the mirror shell (never pierces glass!)
          const f = hb(V3(-sx, 0, 0), 1.075, -0.59);
          if (f) {
            const p0 = f.p.clone().add(V3(-sx * 0.006, 0, 0)), p1 = V3(sx * 0.885, 1.215, -0.67);
            const mid = p0.clone().lerp(p1, 0.5).add(V3(sx * 0.035, -0.012, -0.024));
            const armCurve = new THREE.CatmullRomCurve3([p0, mid, p1]);
            const armFront = new THREE.CatmullRomCurve3([p0.clone().add(V3(0, 0, -0.018)), mid.clone().add(V3(0, 0, -0.016)), p1.clone().add(V3(0, 0, -0.012))]);
            glo.push(
              hitG(rbox(0.08, 0.034, 0.018, 0.008), f, 0.002),
              new THREE.TubeGeometry(armCurve, 16, 0.012, 10, false),
              new THREE.TubeGeometry(armFront, 16, 0.0095, 10, false)
            );
          }
          // (its screen at that end of the dash)
          const x = sx < 0 ? -0.5 : 0.33, sg = new THREE.Group(); sg.position.set(x, 1.0, -0.5); sg.rotation.set(-0.1, sx < 0 ? 0.25 : -0.65, 0); body.add(sg);
          add(sg, rbox(0.182, 0.115, 0.018, 0.007), M.gloss, 0, 0, -0.011, 0, 0, 0, false); add(sg, new THREE.PlaneGeometry(0.166, 0.0996), glass.material, 0, 0, 0.0005, 0, 0, 0, false); add(sg, rbox(0.03, 0.11, 0.02, 0.006), M.cab, 0, -0.1, -0.02);
          P.mirrors.push({ mesh: glass, cam: c, rt });
        }
        // Frameless-style center rearview mirror cleanly bonded to the top canopy windshield glass (no floating stub!)
        const w = 0.29, h = 0.072, rt = target(640, 160), g = new THREE.Group(); g.position.set(-0.04, 1.465, -0.44); g.rotation.set(0.06, -0.18, 0); body.add(g);
        add(g, rbox(w + 0.018, h + 0.018, 0.018, 0.008), M.gloss, 0, 0, -0.01, 0, 0, 0, false);
        const mr = hitAt(canopyG, V3(0, -1, 0), -0.04, -0.50), topY = mr ? mr.p.y - 0.006 : 1.605;
        glo.push(
          rbox(0.056, 0.016, 0.068, 0.006).translate(-0.04, topY, -0.50),
          rodG(V3(-0.04, 1.475, -0.455), V3(-0.04, topY - 0.004, -0.50), 0.0085, 10),
          new THREE.SphereGeometry(0.013, 12, 8).translate(-0.04, 1.475, -0.455)
        );
        P.mirrors.push({ mesh: live(g, w, h, rt, 0, 0, 0.0005), cam: cam(0, 1.42, 2.1, 0, 17, w / h), rt });
      }
      // ---- inside the canopy: a carbon tub, two black buckets, the dash, the wheel on the left
      for (const sx of [-1, 1]) { add(body, rbox(0.42, 0.1, 0.46, 0.04), M.cab, sx * 0.3, 0.42, 0.3); add(body, rbox(0.42, 0.62, 0.1, 0.04), M.cab, sx * 0.3, 0.78, 0.53, 0.3, 0, 0); }
      add(body, rbox(1.1, 0.16, 0.36, 0.05), M.cab, 0, 0.82, -0.6);
      // (the seats on their bases - they hung in the air - with shoulder and thigh wings, grey suede panels and red piping;
      // the dash carried on the 6's inner walls and a central spine, the tunnel with the shifter and a screen; the pedals)
      { const cab = [rbox(0.17, 0.3, 1.45, 0.03).translate(0, 0.29, 0.02), rbox(0.15, 0.36, 0.16, 0.03).translate(0, 0.6, -0.6)], grey = [];
        for (const sx of [-1, 1]) {
          cab.push(rbox(0.05, 0.12, 0.3, 0.012).translate(sx * 0.565, 0.82, -0.6), rbox(0.32, 0.25, 0.38, 0.02).translate(sx * 0.3, 0.255, 0.31), mvG(rbox(0.24, 0.17, 0.08, 0.03), sx * 0.3, 1.14, 0.645, 0.3, 0, 0));
          for (const a of [-0.185, 0.185]) cab.push(rbox(0.05, 0.12, 0.42, 0.02).translate(sx * 0.3 + a, 0.475, 0.29), mvG(rbox(0.05, 0.46, 0.15, 0.02).translate(0, -0.02, -0.05), sx * 0.3 + a, 0.78, 0.53, 0.3, 0, 0));
          grey.push(mvG(rbox(0.27, 0.46, 0.02, 0.008).translate(0, 0.02, -0.046), sx * 0.3, 0.78, 0.53, 0.3, 0, 0), rbox(0.27, 0.02, 0.38, 0.008).translate(sx * 0.3, 0.468, 0.28));
        }
        for (const x of [-0.38, -0.24]) cab.push(rodG(V3(x, 0.38, -0.86), V3(x, 0.17, -0.9), 0.008), mvG(rbox(0.055, 0.08, 0.012, 0.004), x, 0.36, -0.85, -0.4, 0, 0));
        cab.push(rodG(V3(0, 0.43, 0.0), V3(0, 0.55, -0.01), 0.008), new THREE.SphereGeometry(0.022, 12, 8).translate(0, 0.56, -0.01));
        addM(body, cab, M.cab, true); addM(body, grey, M.grey);
        glo.push(mvG(rbox(0.19, 0.13, 0.014, 0.005), 0.02, 0.87, -0.405, -0.3, 0, 0));
        add(body, new THREE.PlaneGeometry(0.17, 0.11), new THREE.MeshBasicMaterial({ color: 0x173246, toneMapped: false }), 0.02, 0.872, -0.397, -0.3, 0, 0, false); }
      addM(body, glo, M.gloss); addM(body, sat, M.black); addM(body, alu, M.alu);
      SW = steering(V3(-0.3, 0.93, -0.3), 0.45, 0.17);
      tubeAB(body, V3(-0.3, 0.93, -0.31), V3(-0.3, 0.86, -0.5), 0.025, M.black);
      cluster = { parent: body, pos: V3(-0.3, 0.92, -0.42), rot: -0.4, w: 0.24, h: 0.09 };
      driver = person({ hip: V3(-0.3, 0.55, 0.28), lean: 0.3, hands: [V3(-0.44, 0.97, -0.3), V3(-0.16, 0.97, -0.3)],
        knee: { dx: 0.1, y: 0.68, z: -0.25 }, foot: { dx: 0.12, y: 0.3, z: -0.78 }, helmet: false });
      addM(driver, beltsG(V3(-0.3, 0.55, 0.28), 0.3, true), new THREE.MeshStandardMaterial({ color: 0xc41a1a, roughness: 0.75 }));
      P.hideCockpit.push(driver);
    };

    // ---------------------------------------------------------------- Silver Bullet (Sunbeam, 1930)
    // Kaye Don's land-speed car: a long silver cigar, the nose drawn out low to a point far ahead of the front wheels, the
    // body rising to its highest at the cockpit, far back just ahead of the rear wheels; the wheels out in the wind with
    // aluminium discs over them, a curved fairing behind each front wheel and a long streamlined fairing down each side
    // between the wheels; two tall fins side by side on the tail; the V12's exhaust stubs along the bonnet; a Union flag
    // on each side of the nose. The driver sits up in the open behind a little aero screen, in a leather helmet
    B.silverbullet = () => {
      WF = 0.18; WR = 0.18;
      wheelStyle = { rim: 'discAlu', rimR: 0.33, tread: 'slick' };
      M.paint.metalness = 0.72; M.paint.roughness = 0.32; M.paint.clearcoat = 0.25; M.paint.clearcoatRoughness = 0.3;
      const S = [[-5.2, 0.05, 0.38, 0.5], [-5.13, 0.15, 0.31, 0.58], [-4.98, 0.24, 0.27, 0.66], [-4.65, 0.32, 0.245, 0.75], [-4.1, 0.39, 0.232, 0.835], [-3.3, 0.445, 0.225, 0.9],
        [-2.3, 0.475, 0.222, 0.95], [-1.2, 0.495, 0.222, 0.995], [-0.2, 0.51, 0.222, 1.03], [0.55, 0.515, 0.225, 1.055], [1.3, 0.505, 0.232, 1.065], [1.9, 0.485, 0.245, 1.045],
        [2.5, 0.44, 0.27, 0.99], [2.95, 0.37, 0.31, 0.92], [3.2, 0.29, 0.36, 0.86], [3.3, 0.2, 0.42, 0.8]];
      // (the body's surface: its section at z, a point on it at ring position k, its half-width at height y - the Blue
      // Bird's way)
      const sbAt = (z) => { let i = 1; while (i < S.length - 1 && S[i][0] < z) i++; const a = S[i - 1], b = S[i], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]; };
      const ringPt = (z, k) => {
        const [w, yb, yt] = sbAt(z), a = -Math.PI / 2 + k / 40 * 2 * Math.PI, c = Math.cos(a), sn = Math.sin(a), e = 2 / 2.6;
        const sx = Math.sign(c) * Math.pow(Math.abs(c), e), sy = Math.sign(sn) * Math.pow(Math.abs(sn), e);
        return V3(w * (sy > 0 ? 1 - 0.18 * sy : 1) * sx, (yb + yt) / 2 + (yt - yb) / 2 * sy, z);
      };
      const sbX = (z, y) => { const [w, yb, yt] = sbAt(z), yc = (yb + yt) / 2, hh = (yt - yb) / 2, sy = clamp((y - yc) / hh, -0.999, 0.999), sn = Math.pow(Math.abs(sy), 1.3);
        return w * (sy > 0 ? 1 - 0.18 * sy : 1) * Math.pow(Math.sqrt(1 - sn * sn), 2 / 2.6); };
      // (on the body at (z, y), side sx: the point and the outward normal, along the car too)
      const onSkin = (sx, z, y) => {
        const x = sbX(z, y), fy = (sbX(z, y + 0.01) - sbX(z, y - 0.01)) / 0.02, fz = (sbX(z + 0.01, y) - sbX(z - 0.01, y)) / 0.02;
        return { p: V3(sx * x, y, z), n: V3(sx, -fy, -fz).normalize() };
      };
      // the cockpit is a real opening in the skin (ring bands 17-22 between the stations at 0.55 and 1.3 m)
      const CK0 = 0.55, CK1 = 1.3;
      const skinG = loft(S.map(([z, w, yb, yt]) => ({ z, w, yb, yt, n: 2.6, tw: 0.82 })), { seg: 40, mat: (x, y, z, k) => (k >= 17 && k <= 22 && z > CK0 && z < CK1 ? -1 : 0) });
      add(body, skinG, M.paint, 0, 0, 0);
      const alu = [], blk = [], stl = [];      // (alu: small parts in the body's own metal; stl: steel)
      for (const sx of [-1, 1]) {
        // the side fairing: a long cigar between the wheels at hub height, pointed at the front, rounded off at the back
        const secs = [];
        for (let i = 0; i <= 20; i++) {
          const u = i / 20, z = -1.46 + 2.91 * u, r = 0.13 * Math.pow(Math.sin(Math.PI / 2 * Math.min(1, u / 0.14)), 0.6) * (u > 0.9 ? Math.sqrt(Math.max(0.04, 1 - ((u - 0.9) / 0.1) ** 2)) : 1);
          secs.push({ z, xc: sx * 0.6, w: r + 0.004, yb: 0.47 - r, yt: 0.47 + r, n: 2 });
        }
        add(body, loft(secs, { seg: 24 }), M.paint, 0, 0, 0);
        // the curved fairing behind each front wheel, from the side fairing's nose up round the back of the tyre (its foot
        // at hub height on the cigar's nose, its inner edge in at the body: it hung 20 cm under the nose, 15 cm off the body)
        add(body, arcGeo(zF, RF, 0.52, 0.56, 0, 1.45, 0.2), M.paint, sx > 0 ? 0.5 : -0.7, 0, 0);
        // the V12's exhaust stubs: a row of short pipes out of each side of the bonnet, raked back
        for (let k = 0; k < 6; k++) {
          const z = -3.1 + k * 0.22, q = onSkin(sx, z, 0.76), dir = q.n.clone().add(k > 4 ? V3(0, 1, 0.1) : V3(0, 0.1, 0.6)).normalize();       // (the last one up over the wheel fairing behind it)
          const a = q.p.clone().addScaledVector(q.n, -0.02), b = q.p.clone().addScaledVector(dir, 0.08);
          stl.push(rodG(a, b, 0.022, 14), hitG(rbox(0.075, 0.062, 0.008, 0.003), q, 0.002)); blk.push(new THREE.CircleGeometry(0.017, 12).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), dir)).translate(b.x + dir.x * 0.001, b.y + dir.y * 0.001, b.z + dir.z * 0.001)); P.tips.push(Object.assign(toRoot(b), { dir }));
        }
        // (the wheel fairing's two stays off the body)
        for (const a of [0.45, 1.05]) { const z = zF + 0.535 * Math.cos(a), y = RF + 0.535 * Math.sin(a); stl.push(rodG(V3(sx * (sbX(z, y - 0.03) - 0.01), y - 0.03, z), V3(sx * 0.52, y, z), 0.011, 8)); }
        // the tail fins: two tall ones side by side, their tops rounded
        add(body, profile([[2.25, 0.88], [2.42, 1.48], [2.53, 1.57], [3.1, 1.57], [3.23, 1.49], [3.3, 0.74], [2.25, 0.78]], 0.1, 0.03), M.paint, sx * 0.27, 0, 0);
      }
      // (the axles, through the body into the hubs: the wheels stood 16-19 cm out from the cigar with nothing to them)
      for (const [z, tr, r] of [[zF, trackF, RF], [zR, trackR, RR]]) tubeAB(body, V3(-(tr / 2 - 0.06), r, z), V3(tr / 2 - 0.06, r, z), 0.035, M.steel, 12);
      // a Union flag on each side of the nose, laid on the skin
      { const flag = canvasTex(256, 128, (gx, w, h) => {
          gx.fillStyle = '#012169'; gx.fillRect(0, 0, w, h);
          const X = (c, lw) => { gx.strokeStyle = c; gx.lineWidth = lw; gx.beginPath(); gx.moveTo(0, 0); gx.lineTo(w, h); gx.moveTo(w, 0); gx.lineTo(0, h); gx.stroke(); };
          X('#ffffff', h * 0.2); X('#c8102e', h * 0.067);
          gx.fillStyle = '#ffffff'; gx.fillRect(0, h / 2 - h / 6, w, h / 3); gx.fillRect(w / 2 - h / 6, 0, h / 3, h);
          gx.fillStyle = '#c8102e'; gx.fillRect(0, h / 2 - h / 10, w, h / 5); gx.fillRect(w / 2 - h / 10, 0, h / 5, h);
        });
        const fm = new THREE.MeshStandardMaterial({ map: flag, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
        for (const sx of [-1, 1]) {
          const q = onSkin(sx, -3.7, 0.6), fl = add(body, new THREE.PlaneGeometry(0.4, 0.2), fm, q.p.x + q.n.x * 0.01, q.p.y + q.n.y * 0.01, q.p.z + q.n.z * 0.01, 0, 0, 0, false);
          fl.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(q.n, V3(0, 0, 0), V3(0, 1, 0)));   // (facing out, upright)
        } }
      // the cockpit: a padded leather roll round the opening, a tub inside it (walls, floor, a leather seat), the dash with
      // its dials, a wood-rimmed wheel and a little aero screen in front
      M.leather = new THREE.MeshStandardMaterial({ color: 0x4a2a16, roughness: 0.65 });
      M.tub = new THREE.MeshStandardMaterial({ color: 0x24201c, roughness: 0.9, side: THREE.DoubleSide });
      {
        const edge = [];
        for (let k = 17; k <= 23; k++) edge.push(ringPt(CK0, k));
        for (let k = 23; k >= 17; k--) edge.push(ringPt(CK1, k));
        // (points along the straight sides too: without them the roll bowed out and light showed between it and the tub)
        for (let k = 1; k < 6; k++) { edge.splice(6 + k, 0, ringPt(CK0 + (CK1 - CK0) * k / 6, 23)); edge.push(ringPt(CK1 - (CK1 - CK0) * k / 6, 17)); }
        const roll = new THREE.CatmullRomCurve3(edge.map((v) => v.clone().add(V3(0, 0.012, 0))), true, 'centripetal');
        add(body, new THREE.TubeGeometry(roll, 90, 0.024, 10, true), M.leather, 0, 0, 0);
        const floorY = 0.34, xR = ringPt(CK0, 17).x, xR1 = ringPt(CK1, 17).x;
        for (const sx of [-1, 1]) {
          const a = ringPt(CK0, sx > 0 ? 17 : 23), b = ringPt(CK1, sx > 0 ? 17 : 23);
          add(body, facesGeo([[a.x, floorY, CK0], [b.x, floorY, CK1], [b.x, b.y, CK1], [a.x, a.y, CK0]], [[0, 1, 2, 3]]), M.tub, 0, 0, 0, 0, 0, 0, false);
        }
        for (const z of [CK0, CK1]) {
          const top = []; for (let k = 17; k <= 23; k++) { const q = ringPt(z, k); top.push([q.x, q.y, z]); }
          const v = [[top[0][0], floorY, z]].concat(top).concat([[top[top.length - 1][0], floorY, z]]);
          add(body, facesGeo(v, [v.map((_, i) => i)]), M.tub, 0, 0, 0, 0, 0, 0, false);
        }
        add(body, facesGeo([[-xR, floorY, CK0], [xR, floorY, CK0], [xR1, floorY, CK1], [-xR1, floorY, CK1]], [[0, 1, 2, 3]]), M.tub, 0, 0, 0, 0, 0, 0, false);
        add(body, rbox(0.44, 0.1, 0.4, 0.04), M.leather, 0, 0.44, 1.08);
        add(body, rbox(0.44, 0.5, 0.08, 0.04), M.leather, 0, 0.72, 1.27, 0.2, 0, 0);
        add(body, rbox(0.5, 0.16, 0.03, 0.02), M.black, 0, 0.98, CK0 + 0.03, -0.2, 0, 0);
        // (the dials: white faces with their ticks and needles - the rev counter and air speed either side of the display,
        // oil and water below them - in chrome bezels; the hand pump for the fuel's air pressure; the seat's padded pleats)
        const dial = dialMat(), bez = []; for (const sx of [-1, 1]) for (const [x, y, r] of [[0.17, 0.99, 0.038], [0.105, 0.93, 0.019]]) {
          bez.push(mvG(new THREE.TorusGeometry(r, r * 0.16, 8, 24), sx * x, y, CK0 + 0.05 + (0.98 - y) * 0.2, -0.2, 0, 0)); add(body, new THREE.CircleGeometry(r * 0.96, 24), dial, sx * x, y, CK0 + 0.049 + (0.98 - y) * 0.2, -0.2, 0, 0, false); }
        bez.push(rodG(V3(0.235, 0.9, 0.7), V3(0.235, 0.9, 0.86), 0.016, 12), rodG(V3(0.235, 0.9, 0.86), V3(0.235, 0.9, 0.93), 0.006), rodG(V3(0.205, 0.9, 0.93), V3(0.265, 0.9, 0.93), 0.008));
        addM(body, bez, M.chrome);
        addM(body, rollsG(0, 0.72, 1.27, 0.2, 0.44, 0.5, 0.08, 7).concat(rollsG(0, 0.44, 1.08, 0, 0.44, 0.4, 0.1, 7, true)), M.leather);
      }
      // the aero screen: a pane standing on the scuttle and raked back over the roll, its foot cut to the body's curve, in
      // a chrome channel down its sides and along the foot - its top edge bare glass, under the driver's sight line
      { const wg = new THREE.Group(), sh = new THREE.Shape(), h0 = hitAt(skinG, V3(0, -1, 0), 0, 0.42), hx = hitAt(skinG, V3(0, -1, 0), 0.22, 0.42), dy = h0 && hx ? hx.p.y - h0.p.y : -0.03;
        wg.position.set(0, (h0 ? h0.p.y : 1.05) + 0.004, 0.42); wg.rotation.x = 0.42; body.add(wg);
        sh.moveTo(-0.22, dy); sh.quadraticCurveTo(0, -dy, 0.22, dy); sh.lineTo(0.185, 0.115); sh.quadraticCurveTo(0.18, 0.13, 0.16, 0.13); sh.lineTo(-0.16, 0.13); sh.quadraticCurveTo(-0.18, 0.13, -0.185, 0.115); sh.closePath();
        add(wg, new THREE.ShapeGeometry(sh, 10), M.glass, 0, 0, 0, 0, 0, 0, false);
        const foot = []; for (let k = 0; k <= 8; k++) { const t = k / 8; foot.push(V3(-0.22 + 0.44 * t, (1 - t) * (1 - t) * dy - 2 * t * (1 - t) * dy + t * t * dy, 0)); }
        addM(wg, [bentG(foot, 0.006, 6)].concat([-1, 1].flatMap((s) => [rodG(V3(s * 0.22, dy, 0), V3(s * 0.185, 0.115, 0), 0.006, 8), rbox(0.03, 0.014, 0.06, 0.004).translate(s * 0.215, dy + 0.002, 0.0)])), M.chrome); }
      // detail: the panel joints round the body and the bonnet's hinge down its spine, double rows of rivets; two banks of
      // louvres pressed in the bonnet's shoulders over the V12, two leather bonnet straps and their buckles, the rivet lines
      // and the foot beads of the fins; the filler caps on the scuttle, the name
      {
        const seam = new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.5, metalness: 0.6 }), sL = [];
        // (the skin at ring position k, z: the point and the normal)
        const at = (z, k) => { const p = ringPt(z, k), a = ringPt(z, k + 0.05).sub(ringPt(z, k - 0.05)), b = ringPt(z + 0.01, k).sub(ringPt(z - 0.01, k)), n = a.cross(b).normalize(); if (n.dot(V3(p.x, p.y - 0.6, 0)) < 0) n.negate(); return { p, n }; };
        const rivet = (h) => alu.push(hitG(cylZ(0.006, 0.0085, 0.005, 6), h, 0.0015));
        for (const [z, k0, k1] of [[-4.62, 1, 39], [-1.6, 1, 39], [0.36, 1, 39], [2.02, 1, 39]]) {
          const hs = []; for (let k = k0 - 1; k <= k1 + 1; k += 0.5) hs.push(at(z, k)); sL.push(lineG(hs, 0.0035, 0.0015));
          for (const dz of [-0.03, 0.03]) for (let k = k0 + 1; k < k1; k += 1.5) rivet(at(z + dz, k));
        }
        for (const k of [20, 10.6, 29.4]) sL.push(lineG(Array.from({ length: 24 }, (_, i) => at(-4.6 + i * 2.99 / 23, k)), 0.0035, 0.0005));
        for (const k of [16.4, 23.6]) for (let i = 0; i < 24; i++) {
          const h = at(-4.05 + i * 0.09, k), F = V3(0, 0, -1);
          alu.push(hitG(new THREE.BoxGeometry(0.16, 0.05, 0.004).rotateX(-0.36).translate(0, 0, 0.007), h, 0, F)); blk.push(hitG(new THREE.BoxGeometry(0.15, 0.004, 0.012).translate(0, -0.022, 0.006), h, 0, F));
        }
        // (a strap: a band round the skin over the bonnet from hinge line to hinge line, a buckle on its left)
        const ld = Object.assign(M.leather.clone(), { side: THREE.DoubleSide }), bk = [];
        addM(body, [-4.35, -1.76].map((z) => { const pos = [], idx = [], n = 44; for (let i = 0; i <= n; i++) { const k = 9.6 + 20.8 * i / n; for (const [dz, o] of [[-0.024, 0], [-0.022, 0.006], [0.022, 0.006], [0.024, 0]]) { const h = at(z + dz, k), q = h.p.addScaledVector(h.n, o); pos.push(q.x, q.y, q.z); } }
          for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); }
          const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals();
          for (const k of [12.6, 27.4]) { const h = at(z, k); for (const a of [-1, 1]) bk.push(hitG(rodG(V3(a * 0.031, -0.026, 0), V3(a * 0.031, 0.026, 0), 0.0035, 6), h, 0.01, V3(0, 1, 0)), hitG(rodG(V3(-0.031, a * 0.026, 0), V3(0.031, a * 0.026, 0), 0.0035, 6), h, 0.01, V3(0, 1, 0))); bk.push(hitG(rodG(V3(0, -0.026, 0), V3(0, 0.03, 0), 0.003, 6), h, 0.011, V3(0, 1, 0))); }
          return bg; }), ld);
        for (const sx of [-1, 1]) {
          for (const s of [-1, 1]) {
            const x = sx * 0.27 + s * 0.0505, F = { n: V3(s, 0, 0) };
            for (let k = 0; k < 9; k++) for (const [z, y] of [[2.62 + k * 0.06, 1.5], [2.5 + k * 0.011, 0.98 + k * 0.06], [2.85, 0.98 + k * 0.06], [3.16, 0.98 + k * 0.06]]) rivet({ p: V3(x, y, z), n: F.n });
          }
          alu.push(lineG(Array.from({ length: 11 }, (_, i) => hitAt(skinG, V3(0, -1, 0), sx * 0.327, 2.32 + i * 0.05)), 0.013, 0.002), lineG(Array.from({ length: 15 }, (_, i) => hitAt(skinG, V3(0, -1, 0), sx * 0.213, 2.32 + i * 0.06)), 0.013, 0.002));
        }
        addM(body, sL, seam);
        for (const [z, r] of [[-1.2, 0.05], [-0.95, 0.034]]) { const q = ringPt(z, 20); bk.push(new THREE.CylinderGeometry(r, r * 1.08, 0.022, 22).translate(0, q.y + 0.008, z), rbox(r * 2.5, 0.008, 0.016, 0.003).translate(0, q.y + 0.022, z), rodG(V3(-r * 0.5, q.y + 0.01, z + r + 0.008), V3(r * 0.5, q.y + 0.01, z + r + 0.008), 0.007, 8)); }
        addM(body, bk, M.chrome); addM(body, alu, M.paint); addM(body, blk, M.black); addM(body, stl, M.steel);
        const nm = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.4, map: canvasTex(512, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#1c1c20'; g.font = 'italic bold 62px serif'; g.textAlign = 'center'; g.fillText('SILVER BULLET', w / 2, 70); }) });
        for (const sx of [-1, 1]) { const q = onSkin(sx, -1.0, 0.72); onSurf(body, new THREE.PlaneGeometry(0.5, 0.093), nm, q, 0.012); }
      }
      // (a low headrest fairing behind the seat, running back into the tail)
      add(body, loft([{ z: 1.32, w: 0.05, yb: 1.04, yt: 1.1 }, { z: 1.4, w: 0.14, yb: 1.03, yt: 1.24 }, { z: 1.62, w: 0.14, yb: 1.03, yt: 1.22 }, { z: 2.2, w: 0.07, yb: 1.0, yt: 1.06 }, { z: 2.5, w: 0.02, yb: 0.97, yt: 0.99 }].map((q) => Object.assign(q, { n: 2.2 })), { seg: 24 }), M.paint, 0, 0, 0);
      SW = steering(V3(0, 0.98, 0.74), 0.45, 0.17, 'wood');
      tubeAB(body, V3(0, 0.93, CK0 + 0.03), V3(0, 0.96, 0.71), 0.016, M.black);
      cluster = { parent: body, pos: V3(0, 0.99, CK0 + 0.05), rot: -0.2, w: 0.14, h: 0.07 };
      driver = person({ hip: V3(0, 0.48, 1.08), lean: 0.25, hands: [V3(-0.13, 1.01, 0.76), V3(0.13, 1.01, 0.76)],
        knee: { dx: 0.11, y: 0.66, z: 0.62 }, foot: { dx: 0.13, y: 0.42, z: 0.15 }, goggles: true });
    };

    // ---------------------------------------------------------------- Hot Rod (a chopped 1934 Ford five-window coupe)
    // The body from the firewall back: the rounded cowl, the doors hinged at the back (their handles at the front), the
    // chopped top - a short near-upright windshield, door and quarter windows with round corners, a small back window - the
    // back curving down over the deck to the tail, bulbous rear fenders over the big tyres. Fenderless at the front: the
    // tall grille shell over the dropped axle on its transverse leaf, the frame rails, and the engine out in the open - a red
    // big-block, polished valve covers, a polished 8-71 blower with its drive belt, two carbs under a big flat hat - and the
    // zoomies, four polished pipes a side down from the ports and turning back and up into flared tips ahead of the cowl. Polished wheels
    let flaps = null; const setFlaps = (t, dt) => { if (!flaps) return; const a = -0.1 - 1.32 * Math.max(0, Math.min(1, t)); flaps.rotation.x += (a - flaps.rotation.x) * (dt ? 1 - Math.exp(-22 * dt) : 1); };       // (the scoop's butterflies: shut but for a crack at idle, edge on flat out)
    B.hotrod = () => {
      WF = 0.225; WR = 0.42;
      wheelStyle = { rim: 'rod', rimR: 0.19, rimRR: 0.19, tread: 'road' };
      M.paint.side = THREE.DoubleSide; M.paint.metalness = 0.2; M.paint.roughness = 0.2; M.paint.clearcoat = 1;
      M.polish = M.polish || new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.08, metalness: 1 });
      M.block = new THREE.MeshStandardMaterial({ color: 0xa0161c, roughness: 0.35, metalness: 0.3 });
      M.hose = new THREE.MeshStandardMaterial({ color: 0x111112, roughness: 0.7 });
      M.trimIn = new THREE.MeshStandardMaterial({ color: 0x2a1a14, roughness: 0.8, side: THREE.DoubleSide });
      M.linerB = Object.assign(M.black.clone(), { side: THREE.DoubleSide });
      M.seam = new THREE.MeshStandardMaterial({ color: 0x220405, roughness: 0.6 });
      const ZC = -0.45, ZT = 2.32, ZWT = -0.34, ZB = 0.62, ZD = 1.22;      // the cowl, the tail, the windshield's top, the roof's back, the deck
      const sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
      // ---- the body: cross-sections from the cowl to the tail (the coupe's round-shouldered, tumbled-in sides)
      const Wz = tbl([[ZC, 0.62], [-0.38, 0.66], [-0.2, 0.69], [0.6, 0.71], [1.4, 0.7], [1.9, 0.67], [2.15, 0.6], [2.27, 0.5], [ZT, 0.36]]);
      // (the underside raised in an arch over the rear tyres, a tub for them: with none the body's side and floor ran through
      // the inner 16 cm of each - over the arch the shoulder kept where it was, the side only 0.1 deep there)
      const yB0 = tbl([[ZC, 0.36], [1.6, 0.36], [2.0, 0.4], [2.25, 0.48], [ZT, 0.56]]), yBz = archY(yB0, [zR], RR, RR + 0.05);
      const ySh = tbl([[ZC, 0.96], [-0.3, 0.99], [0.6, 1.0], [1.3, 0.99], [1.9, 0.9], [2.2, 0.76], [ZT, 0.66]]);
      const yTop = tbl([[ZC, 1.0], [-0.42, 1.03], [-0.4, 1.06], [ZWT, 1.35], [-0.2, 1.375], [0.3, 1.385], [ZB, 1.355], [0.85, 1.27], [1.05, 1.13], [ZD, 1.06], [1.6, 1.0], [1.95, 0.9], [2.2, 0.76], [ZT, 0.66]]);
      const Wtz = tbl([[ZC, 0.5], [ZWT, 0.56], [0.3, 0.58], [ZB, 0.56], [ZD, 0.52], [ZT, 0.3]]);
      const section = (z) => {
        const W = Wz(z), yb = yBz(z), ysh = Math.max(ySh(z), yB0(z) + 0.15, yb + 0.1), yt = Math.max(yTop(z), ysh + 0.02), Wb = W - 0.035, wt = Math.min(Wtz(z), Wb - 0.02);
        const e = Math.min(0.03, (yt - ysh) * 0.4);          // (the shoulder's step fades out at the tail: it folded over itself there)
        const P = [[0, yb], [W * 0.6, yb], [W - 0.06, yb + 0.005], [W - 0.02, yb + 0.03]];
        for (let k = 1; k <= 5; k++) { const t = k / 5; P.push([W - 0.02 * (1 - t) + 0.025 * Math.sin(Math.PI * t), yb + 0.03 + (ysh - yb - 0.03) * t]); }
        P.push([W - 0.012, ysh + e * 0.4], [Wb, ysh + e]);
        for (let k = 1; k <= 4; k++) { const t = k / 4; P.push([Wb + (wt - Wb) * Math.pow(t, 0.8), ysh + e + (yt - e - ysh - e) * (1 - Math.pow(1 - t, 1.8))]); }
        P.push([wt * 0.55, yt - Math.min(0.006, e * 0.2)], [0, yt]);
        return P;
      };
      // (the glass: the windshield, the door window, the quarter window; a small back window on the slope)
      const ST = stationsOf(ZC, ZT, 0.05, [-0.42, -0.4, ZWT, -0.3, -0.26, 0.45, 0.52, 0.8, ZB, 0.92, 1.02, zR - RR - 0.05, zR + RR + 0.05]);
      const g = carBody({
        stations: ST, section, capMat: 0,
        mat: (b, z) => {
          if (b <= 2) return z > zR + RR + 0.06 ? 0 : 2;                                                     // (black under the floor; the tail's pan rolls under in the paint)
          if (b <= 10) return 0;
          if (b <= 13) return (z > -0.26 && z < 0.45) || (z > 0.52 && z < 0.8 - (b - 11) * 0.04) ? 1 : 0;   // door and quarter windows
          if (z > -0.4 && z < ZWT - 0.01 && b >= 14) return 1;                                               // the windshield
          if (z > 0.92 && z < 1.02 && b >= 15) return 1;                                                     // the back window
          return 0;
        },
      });
      add(body, g, [M.paint, M.tint, M.linerB], 0, 0, 0);          // (the floor pan seen from both sides: daylight showed past the carpet's edges)
      const down = (x, z) => hitAt(g, V3(0, -1, 0), x, z), side = (sx, y, z) => hitAt(g, V3(-sx, 0, 0), y, z), chr = [], red = [], blk = [], sL = [];
      const surf0 = (z, t, sx) => { const P = section(z), i = Math.max(0, Math.min(P.length - 2, Math.floor(t))), f = t - i; return V3(sx * (P[i][0] + (P[i + 1][0] - P[i][0]) * f), P[i][1] + (P[i + 1][1] - P[i][1]) * f, z); };
      const seamAlong = (sx, pts, r, mat) => { const Pp = fineLn(pts).map(([z, t]) => surf0(z, t, sx).add(V3(sx * 0.0035, 0, 0))); add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Pp), Pp.length * 2, r || 0.0035, 5, false), mat || M.seam, 0, 0, 0, 0, 0, 0, false); };
      // the windshield's frame, the doors (hinged at the back, the handles at the front), the drip rail
      for (const sx of [-1, 1]) {
        for (const z of [-0.3, 0.47]) seamAlong(sx, [[z, 3.5], [z, 6], [z, 9], [z, 11.5]]);
        seamAlong(sx, [[-0.3, 3.4], [0.1, 3.4], [0.47, 3.4]]);
        const p = surf0(-0.22, 9.4, sx); add(body, rbox(0.025, 0.02, 0.1, 0.008), M.chrome, p.x + sx * 0.024, p.y, -0.22);
        // (the drip rail over the side glass, point for point on the body's stations so it lies on the roof's edge)
        { const rail = ST.filter((z) => z >= ZWT - 0.001 && z <= 0.85).map((z) => surf0(z, 14.02, sx).add(V3(sx * 0.004, 0.003, 0))); chr.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), rail.length * 2, 0.006, 5, false)); }
      }
      // the windshield's chrome frame round its opening, the back window's rubber (the old frame was two posts standing
      // off the glass)
      { const loop = (zs, t0, r, off) => { const R0 = []; for (let k = 0; k <= 5; k++) R0.push(surf0(zs[0], 16 - (16 - t0) * k / 5, 1)); for (const z of zs.slice(1, -1)) R0.push(surf0(z, t0, 1)); for (let k = 0; k <= 5; k++) R0.push(surf0(zs[zs.length - 1], t0 + (16 - t0) * k / 5, 1));
          const all = R0.concat(R0.slice(1, -1).reverse().map((p) => V3(-p.x, p.y, p.z))).map((p) => p.add(off)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(all, true, 'centripetal'), all.length * 3, r, 6, true); };
        chr.push(loop([-0.398, -0.37, ZWT - 0.004], 14, 0.0085, V3(0, 0.002, -0.004)));
        blk.push(loop([0.92, 0.97, 1.02], 15, 0.007, V3(0, 0.002, 0.001))); }
      // ---- the rear fenders: bulbous pontoons over the big tyres, the openings cut round them
      for (const sx of [-1, 1]) {
        const secs = [];
        for (let i = 0; i <= 44; i++) {
          const u = i / 44, z = 0.62 + 1.66 * u, top = 0.66 + 0.36 * Math.sin(Math.PI * Math.pow(u, 0.85)), w = 0.07 + 0.2 * Math.sin(Math.PI * Math.min(1, u * 1.05));
          secs.push({ z, xc: sx * 0.78, w, yb: 0.34, yt: Math.max(0.4, top), n: 2.4, bw: 0.9 });
        }
        // (the opening cut clean, its edge rolled over a wire like the real pressing: the lip follows the fender's skin)
        const fg = loft(secs, { seg: 64 }), RO = RR + 0.045; add(body, cutRound(fg, zR, RR, RO), M.paint, 0, 0, 0);
        { const lip = []; for (let a = -0.16; a <= Math.PI + 0.161; a += 0.09) { const h = hitAt(fg, V3(-sx, 0, 0), RR + RO * Math.sin(a), zR + RO * Math.cos(a)); if (h && h.p.x * sx > 0.8) lip.push(h.p); }
          add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), lip.length * 2, 0.0095, 5, false), M.paint, 0, 0, 0); }
        const lg = new THREE.CylinderGeometry(RO, RO, 0.38, 36, 1, true, 0, Math.PI); lg.rotateZ(Math.PI / 2);
        add(body, lg, M.linerB, sx * 0.72, RR, zR, 0, 0, 0, false);
        // (a small teardrop tail lamp on each fender's back, in a chrome ring on its chrome shell)
        add(body, new THREE.SphereGeometry(0.045, 14, 10).scale(1, 0.75, 1.5), M.tail, sx * 0.78, 0.72, 2.18, 0, 0, 0, false);
        chr.push(new THREE.TorusGeometry(0.046, 0.006, 8, 28).scale(1, 0.77, 1).translate(sx * 0.78, 0.72, 2.186), new THREE.SphereGeometry(0.0475, 18, 10).scale(1, 0.77, 1.6).translate(sx * 0.78, 0.72, 2.15));
      }
      // the nerf bar across the back, the plate standing on it on two tabs with its lamp
      tubeAB(body, V3(-0.62, 0.42, ZT - 0.02), V3(0.62, 0.42, ZT - 0.02), 0.022, M.chrome, 12);
      for (const sx of [-1, 1]) tubeAB(body, V3(sx * 0.45, 0.42, ZT - 0.02), V3(sx * 0.45, 0.4, ZT - 0.3), 0.018, M.chrome, 10);
      regPlate(body, 'ROD 034', 0, 0.532, ZT + 0.02);
      for (const x of [-0.1, 0.1]) chr.push(rbox(0.022, 0.05, 0.005, 0.002).translate(x, 0.452, ZT + 0.007));
      chr.push(rbox(0.09, 0.022, 0.035, 0.008).translate(0, 0.625, ZT + 0.02));
      // the wheelie bars, on the back axle and not the body (they stay where they are when it squats): a ladder of two chrome tubes a side, back
      // under the tail to a small wheel in a fork, a cross tube between the two sides (the physics' wheelieBar)
      P.axleKit = wheelieKit({ x: 0.3, y: 0.17, L: 1.3, r: 0.05, y0: -0.05, up: 0.11, k: 1, mat: M.chrome });
      // the deck lid: its shut lines, two strap hinges at the top, the T handle at the bottom
      for (const sx of [-1, 1]) {
        sL.push(lineG(Array.from({ length: 15 }, (_, i) => down(sx * (0.4 - 0.07 * i / 14), 1.2 + i * 0.054)), 0.0035, 0.0015), lineG([0, 0.1, 0.2, 0.3, 0.4].map((x) => down(sx * x, 1.2)), 0.0035, 0.0015), lineG([0, 0.11, 0.22, 0.33].map((x) => down(sx * x, 1.956)), 0.0035, 0.0015));
        const h = down(sx * 0.27, 1.2); if (h) chr.push(hitG(rodG(V3(-0.035, 0, 0), V3(0.035, 0, 0), 0.008, 10), h, 0.006, V3(0, 0, -1)), hitG(rbox(0.024, 0.13, 0.008, 0.003).translate(0, -0.06, 0), h, 0.003, V3(0, 0, -1)));
      }
      { const h = down(0, 1.9); if (h) chr.push(hitG(cylZ(0.014, 0.02, 0.03, 14), h, 0.012), hitG(rbox(0.1, 0.018, 0.014, 0.006), h, 0.03)); }
      // ---- the frame rails and the front end: the dropped tube axle on its transverse leaf, hairpins back to the frame,
      // the shocks; the grille shell over the axle (red, its chrome bars, the radiator behind it) and the hose to the engine
      for (const sx of [-1, 1]) tubeAB(body, V3(sx * 0.38, 0.36, zF - 0.25), V3(sx * 0.42, 0.36, zR + 0.75), 0.04, M.black, 8);
      for (const zz of [zF - 0.2, -0.6, 0.6]) tubeAB(body, V3(-0.38, 0.36, zz), V3(0.38, 0.36, zz), 0.03, M.black, 8);
      // (the rear axle into the hubs and its diff, under the tubs - seen now the body's no longer down round the tyres)
      tubeAB(body, V3(-(trackR / 2 - 0.06), RR, zR), V3(trackR / 2 - 0.06, RR, zR), 0.045, M.chrome, 12);
      add(body, new THREE.SphereGeometry(0.13, 18, 12), M.polish, 0, RR, zR);
      tubeAB(body, V3(-0.62, RF - 0.04, zF), V3(0.62, RF - 0.04, zF), 0.03, M.chrome, 12);
      for (const sx of [-1, 1]) {
        tubeAB(body, V3(sx * 0.6, RF - 0.04, zF), V3(sx * 0.62, RF + 0.04, zF), 0.03, M.chrome, 10);
        tubeAB(body, V3(sx * 0.6, RF - 0.03, zF + 0.02), V3(sx * 0.36, 0.37, zF + 0.75), 0.016, M.chrome, 8);
        tubeAB(body, V3(sx * 0.6, RF - 0.06, zF + 0.02), V3(sx * 0.36, 0.33, zF + 0.75), 0.016, M.chrome, 8);
        tubeAB(body, V3(sx * 0.55, RF - 0.02, zF - 0.05), V3(sx * 0.42, 0.62, zF + 0.05), 0.02, M.chrome, 10);
      }
      // (the steering: the drag link from the box on the left rail, the tie rod across behind the axle to both arms)
      // (all inside the tyres' sweep at full lock)
      chr.push(rodG(V3(-0.47, RF - 0.055, zF + 0.13), V3(0.47, RF - 0.055, zF + 0.13), 0.011, 10), rodG(V3(-0.33, RF - 0.055, zF + 0.13), V3(-0.33, 0.3, zF + 0.62), 0.011, 10)); blk.push(rbox(0.09, 0.13, 0.12, 0.02).translate(-0.335, 0.34, zF + 0.66));
      for (const sx of [-1, 1]) chr.push(rodG(V3(sx * 0.565, RF - 0.035, zF + 0.01), V3(sx * 0.47, RF - 0.05, zF + 0.13), 0.013, 8), new THREE.SphereGeometry(0.018, 10, 8).translate(sx * 0.47, RF - 0.055, zF + 0.13));
      { const lf = new THREE.TorusGeometry(0.9, 0.025, 6, 40, 0.75); lf.rotateZ(Math.PI / 2 - 0.375); lf.scale(1.3, 0.12, 1); add(body, lf, M.black, 0, RF + 0.05 - 0.12 * 0.9 * 0.93, zF + 0.04, 0, 0, 0); }
      { // the grille shell: tall, its top round, a chrome surround and bars; the radiator behind
        const gz = zF + 0.08, sh = new THREE.Shape();
        sh.moveTo(-0.2, 0.45); sh.lineTo(0.2, 0.45); sh.lineTo(0.235, 0.95); sh.quadraticCurveTo(0.235, 1.08, 0, 1.1); sh.quadraticCurveTo(-0.235, 1.08, -0.235, 0.95); sh.closePath();
        const hole = new THREE.Path(); hole.moveTo(-0.16, 0.5); hole.lineTo(0.16, 0.5); hole.lineTo(0.19, 0.94); hole.quadraticCurveTo(0.19, 1.04, 0, 1.055); hole.quadraticCurveTo(-0.19, 1.04, -0.19, 0.94); hole.closePath();
        sh.holes.push(hole);
        const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 3, curveSegments: 16 });
        add(body, sg, M.paint, 0, 0, gz - 0.06);
        const ins = new THREE.Shape(); ins.moveTo(-0.16, 0.5); ins.lineTo(0.16, 0.5); ins.lineTo(0.19, 0.94); ins.quadraticCurveTo(0.19, 1.04, 0, 1.055); ins.quadraticCurveTo(-0.19, 1.04, -0.19, 0.94); ins.closePath();
        add(body, new THREE.ShapeGeometry(ins), M.linerB, 0, 0, gz - 0.03, 0, Math.PI, 0, false);
        for (let k = -6; k <= 6; k++) { const x = k * 0.028, top = 1.04 - Math.pow(Math.abs(x) / 0.19, 2.2) * 0.1; add(body, new THREE.BoxGeometry(0.008, top - 0.52, 0.02), M.chrome, x, (top + 0.52) / 2, gz - 0.045); }
        add(body, rbox(0.42, 0.5, 0.08, 0.02), M.black, 0, 0.78, gz + 0.12);
        pipe(body, [V3(0.1, 0.98, gz + 0.16), V3(0.15, 1.0, gz + 0.32), V3(0.12, 0.92, gz + 0.5)], 0.03, M.hose, 10);
      }
      // ---- the engine: the red block and heads, polished valve covers, the blower with its ribs and belt drive, two carbs
      // under the flat hat
      const ez = -0.82, eg = new THREE.Group(); eg.position.set(0, 0, ez); body.add(eg);
      add(eg, rbox(0.42, 0.36, 0.74, 0.04), M.block, 0, 0.52, 0);
      add(eg, rbox(0.46, 0.08, 0.6, 0.02), M.black, 0, 0.32, 0.02);
      for (const sx of [-1, 1]) {
        const hd = new THREE.Group(); hd.position.set(sx * 0.2, 0.7, 0); hd.rotation.z = -sx * 0.6; eg.add(hd);
        add(hd, rbox(0.16, 0.14, 0.7, 0.02), M.block, 0, 0, 0);
        add(hd, rbox(0.15, 0.09, 0.68, 0.03), M.polish, sx * 0.0, 0.1, 0);
        // the zoomies: a polished pipe from each port, out and down outboard of the frame rail, then turning back and UP into a
        // flared tip - the front pipe the longest and outermost, each tip passing outside the next pipe's bend, so the four
        // tips step up and back in a row ahead of the cowl. They're turned out: what comes out of them clears the cab
        add(hd, rbox(0.014, 0.07, 0.6, 0.004), M.polish, sx * 0.084, -0.02, 0);
        M.polish2 = M.polish2 || Object.assign(M.polish.clone(), { side: THREE.DoubleSide });
        for (let k = 0; k < 4; k++) {
          const Z = ez - 0.21 + k * 0.115, xk = 0.47 + (3 - k) * 0.055, yb = 0.25 + k * 0.05;
          const pts = [V3(sx * 0.255, 0.66, Z), V3(sx * 0.31, 0.626, Z), V3(sx * (xk - 0.02), 0.52, Z + 0.012), V3(sx * xk, yb + 0.07, Z + 0.032),
            V3(sx * (xk + 0.012), yb, Z + 0.068), V3(sx * (xk + 0.085), yb + 0.03, Z + 0.112)];
          const cv = new THREE.CatmullRomCurve3(pts), e = pts[5], d = cv.getTangent(1);
          add(body, new THREE.TubeGeometry(cv, 72, 0.027, 14, false), M.polish, 0, 0, 0);
          hollowTip(body, e.clone().addScaledVector(d, 0.08), d, 0.0275, 0.042, 0.085, M.polish, 20);
          P.tips.push(Object.assign(toRoot(e.clone().addScaledVector(d, 0.11)), { dir: d }));
        }
      }
      // (the intake, the blower case with its ribs, the drive belt and pulleys at the front, the carbs and the hat)
      add(eg, rbox(0.3, 0.1, 0.55, 0.02), M.polish, 0, 0.84, 0);
      add(eg, rbox(0.26, 0.2, 0.6, 0.04), M.polish, 0, 0.98, 0);
      for (let k = 0; k < 9; k++) add(eg, rbox(0.29, 0.008, 0.6, 0.003), M.alu, 0, 0.9 + k * 0.022, 0, 0, 0, 0, false);
      add(eg, cylZ(0.07, 0.07, 0.05, 24), M.polish, 0, 0.98, -0.33);
      add(eg, cylZ(0.08, 0.08, 0.05, 24), M.polish, 0, 0.56, -0.4);
      add(eg, rbox(0.06, 0.48, 0.02, 0.01), M.black, 0, 0.77, -0.39);
      for (const dz of [-0.13, 0.13]) add(eg, rbox(0.17, 0.1, 0.18, 0.02), M.alu, 0, 1.12, dz);
      // the hat: a scoop open to the front - its floor on the carbs, the sides and the top coming down to the back, a rolled lip
      // round the mouth, and the three butterflies on their shaft across it with the dark behind them
      { const W2 = 0.23, y0 = 1.17, yf = 1.315, yb = 1.235, zf = -0.35, zb = 0.33, sd = new THREE.Shape([[zf, y0], [zb, y0], [zb, yb], [zf, yf]].map(([z, y]) => new THREE.Vector2(-z, y))), an = Math.atan2(yf - yb, zb - zf), ln = Math.hypot(yf - yb, zb - zf);
        for (const sx of [-1, 1]) add(eg, new THREE.ExtrudeGeometry(sd, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }).rotateY(Math.PI / 2), M.polish, sx * (W2 - 0.006) - 0.006, 0, 0);
        add(eg, rbox(W2 * 2, 0.016, zb - zf, 0.006), M.polish, 0, y0, (zf + zb) / 2);
        add(eg, rbox(W2 * 2, 0.016, ln, 0.006), M.polish, 0, (yf + yb) / 2, (zf + zb) / 2, an);
        add(eg, rbox(W2 * 2, yb - y0 + 0.012, 0.016, 0.006), M.polish, 0, (y0 + yb) / 2, zb);
        add(eg, rbox(W2 * 2 - 0.03, 0.13, 0.01, 0.003), M.black, 0, y0 + 0.066, zf + 0.16, 0, 0, 0, false);
        for (const y of [y0, yf]) add(eg, cylX(0.0125, 0.0125, W2 * 2 + 0.02, 14), M.polish, 0, y, zf);
        for (const sx of [-1, 1]) add(eg, rodG(V3(sx * (W2 + 0.002), y0, zf), V3(sx * (W2 + 0.002), yf, zf), 0.0125, 14), M.polish, 0, 0, 0);
        // (the plate has its three holes, and the butterflies turn in them with the throttle, all on the one shaft)
        { const s = new THREE.Shape([[-W2 + 0.01, -0.064], [W2 - 0.01, -0.064], [W2 - 0.01, 0.064], [-W2 + 0.01, 0.064]].map(([x, y]) => new THREE.Vector2(x, y))); for (const x of [-0.142, 0, 0.142]) { const h = new THREE.Path(); h.absarc(x, 0, 0.056, 0, Math.PI * 2, true); s.holes.push(h); } add(eg, new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, curveSegments: 28 }), M.alu, 0, y0 + 0.07, zf + 0.062); }
        const fl = new THREE.Group(); fl.position.set(0, y0 + 0.07, zf + 0.06); eg.add(fl); flaps = fl;
        for (const x of [-0.142, 0, 0.142]) { add(eg, new THREE.TorusGeometry(0.058, 0.005, 8, 30), M.polish, x, y0 + 0.07, zf + 0.064); add(fl, cylZ(0.053, 0.053, 0.004, 28), M.alu, x, 0, 0); for (const s of [-0.03, 0.03]) add(fl, cylZ(0.005, 0.005, 0.008, 6), M.polish, x + s, 0, -0.004); }
        add(eg, cylX(0.006, 0.006, W2 * 2 + 0.03, 10), M.polish, 0, y0 + 0.07, zf + 0.06); }
      // detail: the headlamps - a chrome stand bolted to each frame rail, bowed out past the shock's top (which it carries)
      // to the bullet lamp on it, a stay in to the grille shell's side; the lamps with their reflectors and glass, the beams
      // from them. The radiator cap on the shell
      { const zs = zF + 0.1, zl = zF + 0.085; M.chromeD = M.chromeD || Object.assign(M.chrome.clone(), { side: THREE.DoubleSide });
        M.lensT = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false });
        const refl = [];
        for (const sx of [-1, 1]) {
          chr.push(bentG([V3(sx * 0.383, 0.38, zs), V3(sx * 0.39, 0.48, zs), V3(sx * 0.415, 0.6, zs), V3(sx * 0.442, 0.72, zs), V3(sx * 0.45, 0.83, zl + 0.01)], 0.0145, 12), rodG(V3(sx * 0.42, 0.62, zF + 0.04), V3(sx * 0.42, 0.62, zs + 0.012), 0.015, 10),
            rodG(V3(sx * 0.434, 0.685, zs), V3(sx * 0.225, 0.685, zs), 0.009, 10), mvG(cylX(0.02, 0.02, 0.012, 12), sx * 0.24, 0.685, zs), rbox(0.075, 0.012, 0.1, 0.004).translate(sx * 0.383, 0.4, zs));
          for (const dz of [-0.036, 0.036]) chr.push(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 6).translate(sx * 0.383 + sx * 0.024, 0.41, zs + dz));
          chr.push(latheGeo([[0.001, 0.125], [0.02, 0.12], [0.045, 0.095], [0.066, 0.05], [0.077, 0], [0.08, -0.022]]).rotateX(Math.PI / 2).translate(sx * 0.45, 0.9, zl), new THREE.TorusGeometry(0.0805, 0.0075, 10, 32).translate(sx * 0.45, 0.9, zl - 0.022));
          refl.push(latheGeo([[0.004, 0.035], [0.03, 0.031], [0.055, 0.02], [0.074, 0]]).rotateX(Math.PI / 2).translate(sx * 0.45, 0.9, zl - 0.02));
          add(body, new THREE.SphereGeometry(0.018, 12, 8), M.head, sx * 0.45, 0.9, zl, 0, 0, 0, false);
          add(body, new THREE.SphereGeometry(0.076, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.22, 1).rotateX(-Math.PI / 2), M.lensT, sx * 0.45, 0.9, zl - 0.024, 0, 0, 0, false);
        }
        addM(body, refl, M.chromeD); spots(0.45, 0.9, zl - 0.03);
        const ht = hb(V3(0, -1, 0), 0, zF + 0.09); if (ht) chr.push(new THREE.CylinderGeometry(0.028, 0.034, 0.028, 18).translate(0, ht.p.y + 0.01, ht.p.z), rbox(0.075, 0.016, 0.014, 0.005).translate(0, ht.p.y + 0.03, ht.p.z), new THREE.SphereGeometry(0.012, 12, 8).translate(0, ht.p.y + 0.04, ht.p.z)); }
      // the suicide doors' hinges at their back edges (a barrel between two leaves), round peep mirrors on the doors, the
      // fuel cap on the quarter beside the deck lid
      for (const sx of [-1, 1]) {
        for (const y of [0.56, 0.93]) { const h = side(sx, y, 0.47); if (h) chr.push(hitG(rodG(V3(0, -0.035, 0), V3(0, 0.035, 0), 0.0095, 12), h, 0.0105), hitG(rbox(0.085, 0.045, 0.006, 0.002), h, 0.0045), ...[-0.03, 0.03].map((a) => hitG(cylZ(0.0055, 0.0055, 0.004, 8).translate(a, 0, 0), h, 0.007))); }
        const m = side(sx, 0.985, -0.17); if (m) { const c = m.p.clone().add(V3(sx * 0.115, 0.085, -0.005)); chr.push(hitG(cylZ(0.013, 0.015, 0.012, 12), m, 0.0085), rodG(m.p.clone().addScaledVector(m.n, 0.01), c, 0.0055, 8), mvG(cylZ(0.05, 0.036, 0.022, 28), c.x, c.y, c.z)); add(body, new THREE.CircleGeometry(0.045, 24), M.alu, c.x, c.y, c.z + 0.0115, 0, 0, 0, false); }
      }
      { const h = down(0.5, 1.2); if (h) chr.push(hitG(cylZ(0.042, 0.046, 0.018, 22), h, 0.007), hitG(cylZ(0.022, 0.028, 0.014, 16), h, 0.02)); }
      // the engine's dressing: finned tops and breathers on the valve covers, the magneto behind the blower and its red leads
      // looping round the covers' backs down to the plugs, the fuel log and its lines beside the carbs, the blower's
      // snout, the idler on the belt, wing nuts on the hat
      { const E = (x, y, z) => V3(x, y, ez + z), cap = 0.335;
        for (const sx of [-1, 1]) {
          const H = (g0) => mvG(g0, sx * 0.2, 0.7, ez, 0, 0, -sx * 0.6);
          for (let k = -2; k <= 2; k++) chr.push(H(rbox(0.008, 0.012, 0.58, 0.003).translate(k * 0.021, 0.148, 0)));
          chr.push(H(new THREE.CylinderGeometry(0.021, 0.021, 0.045, 14).translate(0, 0.17, 0.27 * -sx))); blk.push(H(new THREE.CylinderGeometry(0.0235, 0.0235, 0.016, 14).translate(0, 0.185, 0.27 * -sx)));
          for (let k = 0; k < 4; k++) { const zk = -0.268 + k * 0.115, o = k * 0.0085; red.push(bentG([E(sx * 0.018, 1.01, cap - 0.012 + (k - 1.5) * 0.009), E(sx * 0.11, 0.99 - o, cap + 0.005), E(sx * (0.3 + o), 0.845, cap + 0.014), E(sx * (0.362 + o), 0.755 - o, 0.29), E(sx * (0.362 + o), 0.735 - o, zk + 0.07), E(sx * 0.295, 0.687, zk)], 0.0042, 4)); blk.push(rodG(E(sx * 0.31, 0.692, zk), E(sx * 0.275, 0.672, zk), 0.0085, 8)); }
          chr.push(rodG(E(sx * 0.108, 1.105, -0.24), E(sx * 0.108, 1.105, 0.24), 0.0095, 10), ...[-0.13, 0.13].map((z) => rodG(E(sx * 0.112, 1.105, z), E(sx * 0.07, 1.105, z), 0.0075, 8)));
        }
        blk.push(rodG(E(0, 0.86, cap), E(0, 0.985, cap), 0.026, 16), rodG(E(0, 0.985, cap), E(0, 1.02, cap), 0.029, 16, 0.024), bentG([E(0.108, 1.105, -0.24), E(0.15, 1.08, -0.31), E(0.21, 0.92, -0.35), E(0.215, 0.7, -0.36), E(0.19, 0.56, -0.365)], 0.0085, 8));
        chr.push(mvG(cylZ(0.05, 0.062, 0.05, 20), 0, 0.98, ez - 0.31), mvG(cylZ(0.032, 0.032, 0.045, 18), 0.062, 0.76, ez - 0.39), rodG(E(0.062, 0.76, -0.385), E(0.13, 0.72, -0.36), 0.012, 8), mvG(cylZ(0.03, 0.03, 0.012, 6), 0, 0.98, ez - 0.36), mvG(cylZ(0.035, 0.035, 0.012, 6), 0, 0.56, ez - 0.428));
        for (const z of [-0.13, 0.13]) chr.push(new THREE.CylinderGeometry(0.009, 0.013, 0.014, 10).translate(0, 1.284 - z * 0.12, ez + z), rbox(0.05, 0.012, 0.008, 0.003).translate(0, 1.294 - z * 0.12, ez + z));
      }
      addM(body, red, new THREE.MeshStandardMaterial({ color: 0xc8202a, roughness: 0.5 })); addM(body, sL, M.seam);
      // ---- the firewall (red, the cowl's front), the seat, the dash and the wheel, the driver in a helmet
      add(body, rbox(1.2, 0.6, 0.03, 0.02), M.paint, 0, 0.68, ZC + 0.01);
      add(body, rbox(1.2, 0.04, 1.45, 0.01), M.trimIn, 0, 0.4, 0.225);          // (the floor to the tubs: on to 1.5 it ran through the tyres)
      // (the bench low on the floor and laid back under the chopped roof - the driver's head stood up through it - in
      // tuck-and-roll; the shifter on the tunnel, the dials ahead of the driver)
      addM(body, [rbox(1.1, 0.14, 0.5, 0.05).translate(0, 0.44, 0.45), mvG(rbox(1.1, 0.62, 0.12, 0.05), 0, 0.75, 0.705, 0.37, 0, 0), ...rollsG(0, 0.75, 0.705, 0.37, 1.1, 0.62, 0.12, 14), ...rollsG(0, 0.44, 0.45, 0, 1.1, 0.5, 0.14, 14, true)], M.trimIn, true);
      chr.push(rodG(V3(0, 0.42, 0.1), V3(0, 0.67, 0.03), 0.008, 10)); blk.push(new THREE.SphereGeometry(0.025, 14, 10).translate(0, 0.685, 0.026), new THREE.CylinderGeometry(0.03, 0.06, 0.05, 16).translate(0, 0.44, 0.095));
      { const dm = dialMat(); for (const [x, r] of [[-0.4, 0.043], [-0.29, 0.043], [-0.195, 0.028], [0.2, 0.028]]) { chr.push(new THREE.TorusGeometry(r, 0.006, 8, 26).translate(x, 0.945, -0.258)); add(body, new THREE.CircleGeometry(r, 24), dm, x, 0.945, -0.2585, 0, 0, 0, false); } }
      addM(body, chr, M.chrome); addM(body, blk, M.black);
      add(body, rbox(1.2, 0.16, 0.2, 0.04), M.paint, 0, 0.94, -0.36);
      SW = steering(V3(-0.32, 0.98, -0.1), 0.6, 0.17);
      tubeAB(body, V3(-0.32, 0.98, -0.11), V3(-0.32, 0.86, -0.38), 0.022, M.chrome);
      cluster = { parent: body, pos: V3(0.0, 0.97, -0.255), rot: -0.25, w: 0.2, h: 0.08 };
      driver = person({ hip: V3(-0.32, 0.49, 0.4), lean: 0.42, hands: [V3(-0.46, 1.0, -0.08), V3(-0.18, 1.0, -0.08)],
        knee: { dx: 0.1, y: 0.67, z: 0.0 }, foot: { dx: 0.12, y: 0.46, z: -0.36 }, helmet: false });
      driver.userData.eye = eyeOf(V3(-0.32, 0.56, 0.42), 0.25); addM(driver, beltsG(V3(-0.32, 0.49, 0.4), 0.42), M.black);
      P.hideCockpit.push(driver);
    };

    // ---------------------------------------------------------------- Chevrolet Chevelle SS 454 (1970)
    // The 1970 sport coupe to its real dimensions (5.01 m long, 1.92 wide, 1.34 tall, 2.85 m wheelbase): the long hood with
    // the cowl-induction bulge (and the flap at its back); the V-nose - a point in plan and dipping in the middle - its
    // leading edge a lip over the quad headlamps (sunk in the fenders' ends behind deep chrome bezels) and the two-tier
    // grille; the chrome bumper round the front and its corners dipping under the grille, the plate under its middle;
    // one crisp shoulder crease the whole length of the body; round wheel openings with bright lips, the rear one under the
    // coke-bottle hips; the hardtop - no B-pillar, chrome round the glass - with the semi-fastback roof: the backlight set
    // down between sail panels that run on to the deck, the black vinyl top over both; the tail lamps in the rear bumper;
    // two red stripes over the hood bulge and the deck lid; a red interior. Polished five-spokes on redline radials
    B.chevelle = () => {
      WF = 0.235; WR = 0.255;
      wheelStyle = { rim: 'chev', rimR: 0.216, tread: 'road' };
      M.paint.side = THREE.DoubleSide; M.paint.metalness = 0.15; M.paint.roughness = 0.22; M.paint.clearcoat = 1;
      M.vinyl = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide });
      M.stripe = new THREE.MeshPhysicalMaterial({ color: 0xe0141f, roughness: 0.25, metalness: 0.1, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      M.redIn = new THREE.MeshStandardMaterial({ color: 0x9a0c12, roughness: 0.6, side: THREE.DoubleSide });
      M.chromeD = M.chromeD || Object.assign(M.chrome.clone(), { side: THREE.DoubleSide });
      M.seam = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.6 });
      M.linerB = Object.assign(M.black.clone(), { side: THREE.DoubleSide });
      M.lampLens = new THREE.MeshPhysicalMaterial({ color: 0xdfe6ee, roughness: 0.05, metalness: 0.3, clearcoat: 1 });
      M.tint.color.setHex(0x1a2026);
      const ZN = -2.4, ZT = 2.61, ZW = -0.62, ZH = 0.03, ZB0 = 1.0, ZB1 = 1.62, ZS1 = 2.0;
      const sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
      const Wz = tbl([[ZN, 0.89], [-2.385, 0.918], [-2.35, 0.935], [-2.2, 0.943], [-1.4, 0.95], [-0.6, 0.945], [0.4, 0.94], [0.9, 0.948], [1.4, 0.958], [2.0, 0.953], [2.4, 0.94], [2.53, 0.918], [ZT, 0.88]]);
      const yBz = archY(tbl([[ZN, 0.36], [-2.3, 0.27], [-2.12, 0.22], [2.2, 0.22], [2.45, 0.27], [ZT, 0.36]]), [zF, zR], RF, 0.415);
      const ySh = tbl([[ZN, 0.815], [-2.33, 0.836], [-2.2, 0.845], [-1.4, 0.86], [ZW, 0.875], [0.4, 0.885], [1.2, 0.9], [1.9, 0.91], [2.45, 0.905], [ZT, 0.88]]);
      const yH = tbl([[ZN, 0.848], [-2.36, 0.858], [-2.3, 0.865], [-2.2, 0.872], [-1.6, 0.886], [ZW, 0.905]]);               // the hood
      const bulge = (z) => 0.06 * sm((z + 2.27) / 0.28) * (z < ZW - 0.04 ? 1 : 0);                        // its cowl-induction bulge
      const yRoof = tbl([[ZW, 0.91], [-0.3, 1.105], [ZH, 1.305], [0.5, 1.335], [ZB0, 1.31]]);                // windshield, roof
      const yBL = tbl([[ZB0, 1.31], [1.3, 1.155], [ZB1, 0.98]]);                                          // the backlight
      const ySail = tbl([[ZB0, 1.31], [ZB1, 1.12], [ZS1, 0.97]]);                                        // the sail panels
      // (the nose's V: dZ(x) back from the body's end - its middle 2 cm ahead, the corners 7 cm back - and eV(x) down, the
      // point in its middle; the body's front ramps into both over its last 35 cm, and its parts on the front are bent to them)
      const kV = 0.1, dZ = (x) => -0.02 + kV * Math.abs(x), eV = (x) => 0.045 * Math.max(0, 1 - Math.abs(x) / 0.5);
      const wZ = (z) => sm((-2.05 - z) / 0.35), wY = (z) => sm((-2.15 - z) / 0.25);
      const warp = (x, y, z) => [y - eV(x) * wY(z) * clamp((y - 0.6) / 0.2, 0, 1), z + wZ(z) * dZ(x)];
      const yDeck = tbl([[ZB1, 0.975], [ZS1, 0.97], [2.45, 0.958], [2.56, 0.946], [ZT, 0.925]]);
      // the section at z, right half, 20 points: underbody 0-3, the rocker 4, the side up to the crease 5-9, the crease
      // 10-11, the shoulder 12, 13 the belt (the hood's edge ahead of the windshield), 14-19 by zone: the hood and its
      // bulge / the glass up to the roof / the sail up its slope and the backlight set down inside it / the sail and the
      // deck lid / the deck
      const section = (z) => {
        const W = Wz(z), yb = yBz(z), ysh = Math.max(ySh(z), yb + 0.09), ycr = ysh - 0.022, ybe = ysh + 0.022;   // (just clear of the wheel openings' tops)
        const hip = 0.03 * sm((z - 0.65) / 0.55) * sm((2.35 - z) / 0.45);                    // (the rear hips swell a touch more)
        const P = [[0, yb], [W * 0.55, yb], [W - 0.09, yb], [W - 0.04, yb + 0.015], [W - 0.012, yb + 0.05]];
        for (let k = 1; k <= 5; k++) { const t = k / 5; P.push([W - 0.012 * (1 - t) + (0.016 + hip) * Math.sin(Math.PI * t * 0.9), yb + 0.05 + (ycr - yb - 0.05) * t]); }
        P.push([W + 0.006, ycr + 0.006], [W - 0.004, ycr + 0.016], [W - 0.03, ysh + 0.012]);
        if (z < ZW) {
          const h = yH(z), bu = bulge(z);
          P.push([W - 0.075, ybe - 0.005], [0.66, h + 0.004], [0.5, h + 0.008], [0.475, h + 0.01 + bu * 0.85], [0.445, h + 0.012 + bu], [0.3, h + 0.016 + bu], [0, h + 0.02 + bu]);
        } else if (z < ZB0) {
          const yt = yRoof(z), Wb = W - 0.1, Wt = 0.64;
          P.push([Wb, ybe]);
          for (let k = 1; k <= 4; k++) { const t = k / 4; P.push([Wb + (Wt - Wb) * Math.pow(t, 0.9), ybe + (yt - 0.02 - ybe) * (1 - Math.pow(1 - t, 1.6))]); }
          P.push([0.56, yt - 0.006], [0, yt]);
        } else {
          // (the sail rising from the belt to its top, then down into the recess: the backlight, then the deck lid)
          const ys = z < ZS1 ? ySail(z) : yDeck(z), yin = z < ZB1 ? yBL(z) : yDeck(z), Wb = W - 0.1, Ws = lerp(0.64, 0.66, (z - ZB0) / 1.0);
          P.push([Wb, ybe]);
          for (let k = 1; k <= 3; k++) { const t = k / 3; P.push([Wb + (Ws - Wb) * Math.pow(t, 0.9), ybe + (ys - 0.02 - ybe) * (1 - Math.pow(1 - t, 1.6))]); }
          P.push([0.6, ys], [0.565, Math.min(ys, yin + 0.004)], [0, yin + 0.014]);
        }
        return P;
      };
      const quarterGlass = (z) => z > 0.645 && z < ZB0 - 0.02, doorGlass = (z) => z > ZW + 0.07 && z < 0.615;
      const ST = stationsOf(ZN, ZT, 0.05, [ZW - 0.05, ZW - 0.01, ZW, ZW + 0.02, ZW + 0.07, ZH, 0.615, 0.645, ZB0 - 0.02, ZB0, ZB0 + 0.02, ZB1, ZB1 + 0.02, ZS1, ZS1 + 0.03,
        zF - 0.43, zF + 0.43, zR - 0.43, zR + 0.43, -2.39, -2.37, -2.33, 2.55, 2.59]);
      const g = carBody({
        stations: ST, section, noBackCap: true,
        mat: (b, z) => {
          if (b <= 3) return 2;                                                   // underbody
          if (b <= 12) return 0;                                                  // the sides, the crease, the shoulder
          if (z < ZW) return 0;                                                   // the hood
          if (z < ZB0) {
            if (b <= 15) return doorGlass(z) || quarterGlass(z) ? 1 : z > 0.6 ? 4 : 0;  // the side glass (a vinyl sail behind it)
            if (b === 16) return z < ZH ? 0 : 4;                                  // the A-pillar / the roof's edge
            return z < ZH ? 3 : 4;                                                // windshield / the vinyl roof
          }
          if (z < ZS1 && b <= 17) return 4;                                       // the sail panels (vinyl), their inner walls
          if (z < ZB1 && b >= 18) return 3;                                       // the backlight
          return 0;                                                               // the deck lid, the tail
        },
      });
      { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [y, z] = warp(p.getX(i), p.getY(i), p.getZ(i)); p.setY(i, y); p.setZ(i, z); } g.computeVertexNormals(); }
      add(body, g, [M.paint, M.tint, M.black, M.glass, M.vinyl], 0, 0, 0);
      // Smooth subdivided rear tail panel (replaces the flat 1-vertex triangle fan so zero diagonal V-crease shows across the trunk!)
      {
        const s1 = section(ZT), nP = s1.length;
        const perimX = (y) => {
          let xMax = 0;
          for (let i = 0; i < nP - 1; i++) {
            const [x0, y0] = s1[i], [x1, y1] = s1[i + 1];
            if ((y >= y0 - 1e-6 && y <= y1 + 1e-6) || (y >= y1 - 1e-6 && y <= y0 + 1e-6)) {
              const t = Math.abs(y1 - y0) < 1e-6 ? 1 : clamp((y - y0) / (y1 - y0), 0, 1);
              const x = Math.abs(y1 - y0) < 1e-6 ? Math.max(x0, x1) : x0 + (x1 - x0) * t;
              if (x > xMax) xMax = x;
            }
          }
          return xMax;
        };
        const yMin = s1[0][1], yMax = s1[nP - 1][1];
        const NA = 32, NB = 16, pos = [], idx = [];
        for (let j = 0; j <= NB; j++) {
          const v = j / NB, y = yMin + (yMax - yMin) * v;
          const xW = v > 0.995 ? 0 : perimX(y);
          for (let i = 0; i <= NA; i++) {
            const u = (i / NA) * 2 - 1, x = u * xW;
            pos.push(x, y, ZT);
          }
        }
        for (let j = 0; j < NB; j++) for (let i = 0; i < NA; i++) {
          const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
        const bf = new THREE.BufferGeometry();
        bf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        bf.setIndex(idx); bf.computeVertexNormals();
        add(body, bf, M.paint, 0, 0, 0);
      }
      // (a point on the skin at z, t round the section, side sx, and the outward normal; a line along the skin; the
      // height of the top surface at (z, |x|) - for the stripes)
      const surf0 = (z, t, sx) => { const P = section(z), i = Math.max(0, Math.min(P.length - 2, Math.floor(t))), f = t - i; return V3(sx * (P[i][0] + (P[i + 1][0] - P[i][0]) * f), P[i][1] + (P[i + 1][1] - P[i][1]) * f, z); };
      const surfN = (z, t, sx) => {
        const p = surf0(z, t, sx), dz = surf0(z + 0.01, t, sx).sub(p), dt = surf0(z, t + 0.05, sx).sub(p);
        return (sx > 0 ? new THREE.Vector3().crossVectors(dt, dz) : new THREE.Vector3().crossVectors(dz, dt)).normalize();
      };
      const seamAlong = (sx, pts, r, mat) => {
        const Pp = (mat ? pts : fineLn(pts)).map(([z, t]) => { const p = surf0(z, t, sx).addScaledVector(surfN(z, t, sx), mat ? 0.0015 : 0.0022), [y, wz] = warp(p.x, p.y, p.z); return p.set(p.x, y, wz); });
        add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Pp), Pp.length * (mat ? 4 : 2), r || 0.0035, 5, false), mat || M.seam, 0, 0, 0, 0, 0, 0, false);
      };
      const topY = (z, x) => { const P = section(z); x = Math.abs(x); for (let i = 12; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if (x <= a[0] && x >= b[0]) return a[1] + (b[1] - a[1]) * (a[0] - x) / Math.max(1e-6, a[0] - b[0]); } return P[P.length - 1][1]; };
      // the stripes: two red ones over the hood's bulge and the deck lid, a thin black line between them
      const stripe = (z0, z1, x0, x1) => {
        const nz = Math.ceil((z1 - z0) / 0.025), nx = 6, pos = [], idx = [];
        for (let i = 0; i <= nz; i++) { const z = z0 + (z1 - z0) * i / nz; for (let j = 0; j <= nx; j++) { const x = x0 + (x1 - x0) * j / nx, [y, wz] = warp(x, topY(z, x) + 0.0025, z); pos.push(x, y, wz); } }
        for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const a = i * (nx + 1) + j, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg.computeVertexNormals();
        add(body, sg, M.stripe, 0, 0, 0, 0, 0, 0, false);
      };
      for (const sx of [-1, 1]) {
        stripe(-2.39, ZW - 0.05, sx > 0 ? 0.03 : -0.37, sx > 0 ? 0.37 : -0.03);
        stripe(ZB1 + 0.04, 2.57, sx > 0 ? 0.03 : -0.37, sx > 0 ? 0.37 : -0.03);
      }
      // wheel-arch liners, and the bright lips round the openings
      for (const [z, r] of [[zF, RF], [zR, RR]]) for (const sx of [-1, 1]) {
        const lg = new THREE.CylinderGeometry(0.405, 0.405, 0.42, 28, 1, true, 0, Math.PI); lg.rotateZ(Math.PI / 2);
        add(body, lg, M.linerB, sx * (Wz(z) - 0.24), r, z, 0, 0, 0, false);
        const lip = new THREE.TorusGeometry(0.415 * 0.97, 0.009, 6, 40, Math.PI * 0.92); lip.rotateY(Math.PI / 2); lip.rotateX(Math.PI * 0.04);
        add(body, lip, M.chrome, sx * (Wz(z) + 0.004), RF, z, 0, 0, 0, false);
      }
      // ---- the front, the 1970's: the nose a V in plan - its middle ahead, the corners swept back - and dipping to a point
      // in the middle; the hood's and fenders' leading edge a lip right across, over the quad lamps (sunk in the fenders'
      // ends behind deep chrome bezels) and the grille between them: two tiers of black egg-crate in a bright surround, a
      // body-color bar between them; the chrome bumper round the front and its corners, dipping under the grille's point,
      // the parking lamps in its lower face, the plate under its middle. (Built flat a few cm ahead of the body's end, then
      // bent to the V whole - the body's end is warped to the same V)
      const ZF = ZN - 0.045, yL = 0.705, LX = [0.585, 0.775], GX = 0.48, yG0 = 0.598, yG1 = 0.81, yB0 = 0.664, yB1 = 0.69;
      const S0 = section(ZN), yTopF = (x) => {
        x = Math.abs(x);
        for (let i = 10; i < S0.length - 1; i++) { const a = S0[i], b = S0[i + 1]; if (x <= a[0] && x >= b[0]) return a[1] + (b[1] - a[1]) * (a[0] - x) / Math.max(1e-6, a[0] - b[0]); }
        return S0[S0.length - 1][1];
      };
      const fr = new THREE.Group(), frP = new THREE.Group(); body.add(fr, frP);
      // (a profile [[out, y], ...] carried along a plan path [[x, z], ...] - out along the path's outward normal - its ends
      // pinched shut)
      const sweep = (path, prof, pinch) => {
        const pos = [], idx = [], n = path.length; let m = 0;
        for (let i = 0; i < n; i++) {
          const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1;
          const nx = tz / tl, nz = -tx / tl, Pr = prof(path[i][0], nz), f = pinch ? Math.min(1, 0.08 + 0.92 * Math.min(i, n - 1 - i) / pinch) : 1;
          const cy = Pr.reduce((s, q) => s + q[1], 0) / Pr.length; m = Pr.length;
          for (const [d, y] of Pr) pos.push(path[i][0] + nx * d * f, cy + (y - cy) * f, path[i][1] + nz * d * f);
        }
        for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, c = a + m; idx.push(a, c, a + 1, a + 1, c, c + 1); }
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg.computeVertexNormals(); return sg;
      };
      // the leading edge: the hood's lip, on round the fenders' tops over the lamps
      { const xs = []; for (let k = -35; k <= 35; k++) xs.push([k * 0.025, ZF]);
        add(fr, sweep(xs, (x) => { const t = yTopF(x); return [[-0.07, t - 0.004], [-0.035, t], [0, t + 0.003], [0.02, t + 0.001], [0.033, t - 0.006], [0.038, t - 0.016], [0.035, t - 0.026], [0.022, t - 0.032], [-0.005, t - 0.034], [-0.07, t - 0.034]]; }, 3), M.paint, 0, 0, 0); }
      M.grB = new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.32, metalness: 0.8 });
      M.lensT = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false });
      for (const sx of [-1, 1]) {
        const half = (w, h, d, x, y) => new THREE.BoxGeometry(w, h, d).translate(sx * x, y, 0);
        // the grille: black behind, the egg-crate's bars, the bright surround along the top and down the ends, the
        // body-color bar between the tiers with bright edges
        add(fr, half(GX + 0.01, yG1 - yG0 + 0.06, 0.01, (GX + 0.01) / 2, (yG0 + yG1) / 2 + 0.01), M.linerB, 0, 0, ZF + 0.035, 0, 0, 0, false);
        const bars = [];
        for (const [y0, y1, nH] of [[yG0, yB0, 2], [yB1, yG1, 3]]) {
          for (let j = 1; j <= nH; j++) bars.push(half(GX, 0.005, 0.03, GX / 2, y0 + (y1 - y0) * j / (nH + 1)));
          for (let x = 0.021; x < GX; x += 0.042) bars.push(half(0.006, y1 - y0, 0.03, x, (y0 + y1) / 2));
        }
        add(fr, mergeGeos(bars), M.grB, 0, 0, ZF + 0.015, 0, 0, 0, false);
        add(fr, half(GX + 0.012, 0.008, 0.014, (GX + 0.012) / 2, yG1 + 0.004), M.chrome, 0, 0, ZF + 0.002, 0, 0, 0, false);
        add(fr, half(0.008, yG1 - yG0, 0.014, GX + 0.004, (yG0 + yG1) / 2), M.chrome, 0, 0, ZF + 0.002, 0, 0, 0, false);
        add(fr, half(GX, yB1 - yB0, 0.04, GX / 2, (yB0 + yB1) / 2), M.paint, 0, 0, ZF + 0.004);
        for (const y of [yB0, yB1]) add(fr, half(GX, 0.004, 0.008, GX / 2, y), M.chrome, 0, 0, ZF - 0.014, 0, 0, 0, false);
        // the fender's end with the two lamps sunk in it: a deep chrome bezel, the bright bowl of the reflector with the
        // bulb, a clear lens
        const xi = GX + 0.008, xo = 0.872, sh = new THREE.Shape();
        sh.moveTo(sx * xi, yG0); sh.lineTo(sx * xo, yG0);
        for (let k = 0; k <= 12; k++) { const x = xo - (xo - xi) * k / 12; sh.lineTo(sx * x, yTopF(x) - 0.03); }
        sh.closePath();
        for (const lx of LX) sh.holes.push(new THREE.Path().absarc(sx * lx, yL, 0.075, 0, Math.PI * 2, false));
        add(fr, new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false, curveSegments: 28 }), M.paint, 0, 0, ZF - 0.008);
        for (const lx of LX) {
          const hx = sx * lx;
          add(fr, cylZ(0.0745, 0.0745, 0.04, 28, true), M.chromeD, hx, yL, ZF + 0.012, 0, 0, 0, false);
          add(fr, new THREE.TorusGeometry(0.081, 0.0095, 10, 36), M.chrome, hx, yL, ZF - 0.012, 0, 0, 0, false);
          add(fr, latheGeo([[0.004, 0.035], [0.03, 0.031], [0.055, 0.02], [0.074, 0]]).rotateX(Math.PI / 2), M.chromeD, hx, yL, ZF + 0.006, 0, 0, 0, false);
          add(fr, new THREE.SphereGeometry(0.016, 12, 8), M.head, hx, yL, ZF + 0.03, 0, 0, 0, false);
          add(fr, new THREE.SphereGeometry(0.074, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.22, 1).rotateX(-Math.PI / 2), M.lensT, hx, yL, ZF + 0.006, 0, 0, 0, false);
        }
      }
      spots(0.68, yL, ZF);
      // the bumper: a chrome blade round the front and its corners and back along the sides - its top rolled, its face down
      // to a step, the lower face sloping back under; the parking lamps in that lower face
      { const zb = ZF + 0.005, R0 = 0.16, xc = 0.775, zc = zb + R0, path = [], yT = 0.598;
        for (let z = zb + 0.33; z > zc + 1e-6; z -= 0.04) path.push([-(xc + R0), z]);
        for (let k = 0; k <= 8; k++) { const a = Math.PI - k / 8 * Math.PI / 2; path.push([-xc + R0 * Math.cos(a), zc - R0 * Math.sin(a)]); }
        for (let k = -30; k <= 30; k++) path.push([k * 0.025, zb]);
        for (let k = 0; k <= 8; k++) { const a = Math.PI / 2 - k / 8 * Math.PI / 2; path.push([xc + R0 * Math.cos(a), zc - R0 * Math.sin(a)]); }
        for (let z = zc + 0.04; z < zb + 0.33 + 1e-6; z += 0.04) path.push([xc + R0, z]);
        add(fr, sweep(path, (x, nz) => {
          const s = 0.62 + 0.38 * Math.abs(nz);
          return [[-0.03, yT - 0.014], [0, yT], [0.028 * s, yT + 0.003], [0.048 * s, yT - 0.004], [0.062 * s, yT - 0.02], [0.068 * s, yT - 0.045], [0.067 * s, yT - 0.082],
            [0.06 * s, yT - 0.097], [0.046 * s, yT - 0.108], [0.03 * s, yT - 0.132], [0.014 * s, yT - 0.148], [-0.03, yT - 0.152]];
        }, 3), M.chromeD, 0, 0, 0);
        for (const sx of [-1, 1]) add(fr, rbox(0.15, 0.026, 0.012, 0.005), M.amber, sx * 0.63, yT - 0.12, zb - 0.04, -0.75, 0, 0, false);
        // (the valance behind and under it, black; the plate on its bracket under the bumper's middle)
        for (const sx of [-1, 1]) add(frP, new THREE.BoxGeometry(0.84, 0.15, 0.03).translate(sx * 0.42, 0.385, 0), M.black, 0, 0, ZF + 0.03, 0, 0, 0, false);
        regPlate(body, 'HWY 454', 0, 0.335, ZF - 0.028 + dZ(0), 0, Math.PI); }
      // (bend it all to the nose's V: each part's vertices moved back by dZ(x) - and the grille, the lip, the bumper down by
      // eV(x) - their normals sheared to match)
      const bend = (grp, dip) => {
        for (const m of grp.children) {
          m.updateMatrix(); const gg = m.geometry; gg.applyMatrix4(m.matrix); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.updateMatrix();
          const p = gg.attributes.position, nn = gg.attributes.normal;
          for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), s = Math.sign(x), k = s * kV, e = dip && Math.abs(x) < 0.5 ? s * 0.09 : 0;
            p.setZ(i, p.getZ(i) + dZ(x)); if (dip) p.setY(i, p.getY(i) - eV(x));
            if (nn) { const nx = nn.getX(i) - e * nn.getY(i) - k * nn.getZ(i), ny = nn.getY(i), nz = nn.getZ(i), l = Math.hypot(nx, ny, nz) || 1; nn.setXYZ(i, nx / l, ny / l, nz / l); }
          }
          gg.computeBoundingSphere();
        }
      };
      bend(fr, true); bend(frP, false);
      for (const sx of [-1, 1]) {
        add(body, rbox(0.012, 0.035, 0.12, 0.006), M.amber, sx * (Wz(-1.97) + 0.004), 0.52, -1.97, 0, 0, 0, false);    // side markers
        add(body, rbox(0.012, 0.035, 0.1, 0.006), M.tail, sx * (Wz(2.42) + 0.004), 0.68, 2.42, 0, 0, 0, false);
      }
      // ---- the hood: the cowl-induction flap at the bulge's back, the shut lines; the wipers
      add(body, rbox(0.7, 0.04, 0.05, 0.01), M.black, 0, yH(ZW - 0.07) + 0.04, ZW - 0.07, 0.25, 0, 0);
      for (const sx of [-1, 1]) {
        seamAlong(sx, Array.from({ length: 9 }, (_, i) => [-2.36 + i * (ZW - 0.02 + 2.36) / 8, 12.6]));
      }
      seamAlong(1, [[ZW - 0.02, 12.9], [ZW - 0.02, 16], [ZW - 0.02, 19]]); seamAlong(-1, [[ZW - 0.02, 12.9], [ZW - 0.02, 16], [ZW - 0.02, 19]]);
      // ---- the sides: the door's shut lines, its handle, the bright trim round the glass and up the A-pillars, the
      // driver's mirror; the trunk lid's shut lines
      for (const sx of [-1, 1]) {
        for (const z of [-0.56, 0.72]) seamAlong(sx, [[z, 4.3], [z, 6.5], [z, 9.5], [z, 12.3]]);
        seamAlong(sx, [[-0.56, 4.3], [0.1, 4.3], [0.72, 4.3]]);
        { const p = surf0(0.6, 10.6, sx); add(body, rbox(0.024, 0.026, 0.13, 0.01), M.chrome, p.x + sx * 0.012, p.y - 0.02, 0.6); }
        // (the glass's bright surround: along the belt, up the A-pillar and over along the roof's edge, down behind the
        // quarter window, the post between the two)
        seamAlong(sx, Array.from({ length: 14 }, (_, i) => { const z = ZW + 0.04 + i * (ZB0 - 0.06 - ZW) / 13; return [z, 13.02]; }), 0.006, M.chrome);
        seamAlong(sx, Array.from({ length: 16 }, (_, i) => { const z = ZW + 0.03 + i * (ZB0 - 0.05 - ZW) / 15; return [z, 15.95]; }), 0.006, M.chrome);
        seamAlong(sx, [[0.63, 13.05], [0.63, 14.5], [0.63, 15.9]], 0.007, M.chrome);
        seamAlong(sx, [[ZB0 - 0.04, 13.05], [ZB0 - 0.05, 15.0], [ZB0 - 0.08, 15.9]], 0.006, M.chrome);
        seamAlong(sx, Array.from({ length: 8 }, (_, i) => [ZB1 + 0.02 + i * (2.57 - ZB1 - 0.02) / 7, 17.6]));
      }
      { const mz = -0.48, by = ySh(mz) + 0.06, mx = -(Wz(mz) - 0.05);
        tubeAB(body, V3(mx, by - 0.03, mz), V3(mx - 0.06, by + 0.03, mz + 0.01), 0.01, M.chrome);
        const mh = new THREE.Group(); mh.position.set(mx - 0.08, by + 0.05, mz + 0.02); mh.rotation.y = 0.12; body.add(mh);
        add(mh, new THREE.SphereGeometry(0.06, 18, 12).scale(1.2, 0.85, 0.6), M.chrome, 0, 0, 0);
        add(mh, new THREE.CircleGeometry(0.058, 20).scale(1.18, 0.82, 1), M.glass, 0, 0, 0.037, 0, 0, 0, false); }
      // ---- the tail: iconic 1970 Chevelle SS blacked-out tail inlay with chrome trim & SS badge, deep chrome bumper with
      // recessed rectangular tail lamps, rear valance, and 3D thick-walled hollow chrome dual exhaust tips
      {
        // 1970 SS satin-black rear cove framed in bright chrome molding + metallic SS badge + chrome trunk lock cylinder
        add(body, rbox(1.56, 0.245, 0.012, 0.004), M.vinyl, 0, 0.745, ZT + 0.004, 0, 0, 0, false);
        add(body, rbox(1.62, 0.014, 0.018, 0.004), M.chrome, 0, 0.872, ZT + 0.006, 0, 0, 0, false);
        add(body, rbox(1.62, 0.014, 0.018, 0.004), M.chrome, 0, 0.62, ZT + 0.006, 0, 0, 0, false);
        for (const sx of [-1, 1]) add(body, rbox(0.016, 0.264, 0.018, 0.004), M.chrome, sx * 0.805, 0.746, ZT + 0.006, 0, 0, 0, false);
        const ssTex = canvasTex(192, 96, (sg, sw, sh) => {
          sg.fillStyle = '#0c0c0d'; sg.fillRect(0, 0, sw, sh);
          sg.strokeStyle = '#d8dce2'; sg.lineWidth = 6; sg.strokeRect(5, 5, sw - 10, sh - 10);
          sg.fillStyle = '#f2f4f8'; sg.font = 'italic 900 66px Impact, Arial'; sg.textAlign = 'center'; sg.textBaseline = 'middle';
          sg.fillText('SS', sw / 2, sh / 2 + 3);
        });
        add(body, rbox(0.125, 0.064, 0.014, 0.004), M.chrome, 0, 0.745, ZT + 0.009, 0, 0, 0, false);
        add(body, new THREE.PlaneGeometry(0.114, 0.055), new THREE.MeshStandardMaterial({ map: ssTex, roughness: 0.22, metalness: 0.35 }), 0, 0.745, ZT + 0.0165, 0, 0, 0, false);
        add(body, cylZ(0.018, 0.02, 0.014, 18), M.chrome, 0, 0.838, ZT + 0.008, 0, 0, 0, false);
        add(body, rbox(0.005, 0.016, 0.006, 0.001), M.black, 0, 0.838, ZT + 0.015, 0, 0, 0, false);
      }
      { const bp = new THREE.Shape(), zf = ZT + 0.07, zc = ZT - 0.14, zb = zR + 0.5, bx = 0.935, bi = bx - 0.05;
        bp.moveTo(-0.7, -zf); bp.lineTo(0.7, -zf); bp.quadraticCurveTo(bx, -zf, bx, -zc); bp.lineTo(bx, -zb); bp.lineTo(bi, -zb); bp.lineTo(bi, -(ZT - 0.03));
        bp.lineTo(-bi, -(ZT - 0.03)); bp.lineTo(-bi, -zb); bp.lineTo(-bx, -zb); bp.lineTo(-bx, -zc); bp.quadraticCurveTo(-bx, -zf, -0.7, -zf); bp.closePath();
        const bg = new THREE.ExtrudeGeometry(bp, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.022, bevelSegments: 7, curveSegments: 12 });
        bg.rotateX(-Math.PI / 2); add(body, bg, M.chrome, 0, 0.475, 0); }
      {
        // True 3D thick-walled hollow chrome muscle-car dual exhausts (rolled lip + unlit pitch-black hollow bore!)
        const boreTex = canvasTex(64, 256, (bg, bw, bh) => {
          const grd = bg.createLinearGradient(0, 0, 0, bh);
          grd.addColorStop(0.00, '#16181c');
          grd.addColorStop(0.15, '#060608');
          grd.addColorStop(0.40, '#010102');
          grd.addColorStop(1.00, '#010102');
          bg.fillStyle = grd; bg.fillRect(0, 0, bw, bh);
        });
        const boreMat = new THREE.MeshBasicMaterial({ map: boreTex, side: THREE.BackSide });
        const throatMat = new THREE.MeshBasicMaterial({ color: 0x010102 });
        const pipePts = [[0.047, -0.14], [0.046, 0.072], [0.044, 0.08], [0.039, 0.082]];
        const pipeGeo = new THREE.LatheGeometry(pipePts.map(([r, y]) => new THREE.Vector2(r, y)), 28);
        pipeGeo.rotateX(Math.PI / 2);
        const boreGeo = new THREE.CylinderGeometry(0.039, 0.037, 0.09, 24, 1, true); boreGeo.rotateX(Math.PI / 2);
        for (const sx of [-1, 1]) {
          add(body, rbox(0.42, 0.088, 0.018, 0.007), M.chrome, sx * 0.55, 0.53, ZT + 0.095);
          add(body, rbox(0.4, 0.074, 0.014, 0.005), M.black, sx * 0.55, 0.53, ZT + 0.102);
          add(body, rbox(0.295, 0.06, 0.012, 0.006), M.tail, sx * 0.585, 0.53, ZT + 0.108, 0, 0, 0, false);
          add(body, rbox(0.082, 0.06, 0.012, 0.006), M.lampLens, sx * 0.39, 0.53, ZT + 0.108, 0, 0, 0, false);
          const ex = new THREE.Group(); ex.position.set(sx * 0.55, 0.30, ZT + 0.002); body.add(ex);
          add(ex, pipeGeo, M.chrome, 0, 0, 0);
          add(ex, new THREE.TorusGeometry(0.0425, 0.004, 10, 28), M.chrome, 0, 0, 0.08, 0, 0, 0, false);
          add(ex, boreGeo, boreMat, 0, 0, 0.036, 0, 0, 0, false);
          add(ex, new THREE.CircleGeometry(0.038, 22), throatMat, 0, 0, -0.008, 0, 0, 0, false);
          add(ex, rbox(0.014, 0.055, 0.016, 0.003), M.black, 0, 0.052, -0.055);
          P.tips.push(toRoot(V3(sx * 0.55, 0.30, ZT + 0.076)));
        }
      }
      regPlate(body, 'HWY 454', 0, 0.52, ZT + 0.104);
      add(body, rbox(1.62, 0.08, 0.05, 0.02), M.black, 0, 0.34, ZT - 0.05);
      // detail: the mast aerial on its base on the right front fender, the rocker mouldings, the bumper guards with their
      // rubber faces front and rear, the tail lamps' bright frames and ribs, the trunk lid's back shut line, the wipers
      // parked at the windshield's foot; under the floor the twin exhaust and the fuel tank on its straps
      { const c = [], b = [], sm2 = [], side = (sx, y, z) => hitAt(g, V3(-sx, 0, 0), y, z), dn = (x, z) => hitAt(g, V3(0, -1, 0), x, z);
        const h = dn(0.78, ZW - 0.25); if (h) c.push(hitG(cylZ(0.009, 0.016, 0.022, 14), h, 0.009), rodG(h.p.clone(), h.p.clone().add(V3(0, 0.75, 0.04)), 0.0032, 6, 0.0018), new THREE.SphereGeometry(0.005, 8, 6).translate(h.p.x, h.p.y + 0.75, h.p.z + 0.04));
        for (const sx of [-1, 1]) {
          c.push(lineG(Array.from({ length: 14 }, (_, i) => side(sx, 0.283, -0.96 + i * 1.92 / 13)), 0.012, 0.001));
          const f = hb(V3(0, 0, 1), sx * 0.33, 0.55), r = hb(V3(0, 0, -1), sx * 0.27, 0.52);
          if (f) { c.push(rbox(0.05, 0.17, 0.06, 0.018).translate(f.p.x, 0.5, f.p.z)); b.push(rbox(0.026, 0.13, 0.014, 0.005).translate(f.p.x, 0.5, f.p.z - 0.031)); }
          if (r) { c.push(rbox(0.05, 0.17, 0.06, 0.018).translate(r.p.x, 0.53, r.p.z)); b.push(rbox(0.026, 0.13, 0.014, 0.005).translate(r.p.x, 0.53, r.p.z + 0.031)); }
          for (const y of [0.494, 0.566]) c.push(rbox(0.392, 0.007, 0.012, 0.003).translate(sx * 0.542, y, ZT + 0.107)); for (const x of [0.347, 0.737]) c.push(rbox(0.007, 0.079, 0.012, 0.003).translate(sx * x, 0.53, ZT + 0.107));
          for (const x of [0.435, 0.51, 0.585, 0.66]) c.push(rbox(0.005, 0.06, 0.008, 0.002).translate(sx * x, 0.53, ZT + 0.108));
          b.push(...wiperG(g, [sx < 0 ? -0.58 : 0.08, ZW + 0.015], [sx < 0 ? -0.53 : 0.13, ZW + 0.04], [sx < 0 ? -0.07 : 0.59, ZW + 0.04], V3(0, -1, 0)));
        }
        sm2.push(lineG(Array.from({ length: 13 }, (_, i) => dn(-0.585 + i * 0.0975, 2.575)), 0.0035, 0.002), lineG(Array.from({ length: 13 }, (_, i) => dn(-0.555 + i * 0.0925, ZB1 + 0.022)), 0.0035, 0.002));
        addM(body, c, M.chrome); addM(body, b, M.black); addM(body, sm2, M.seam);
        addM(body, twinPipe(0.22, -0.9, 0.55, 0.3, ZT - 0.06).concat([rbox(0.76, 0.11, 0.42, 0.035).translate(0, 0.2, 2.08), ...[-0.22, 0.22].map((x) => rbox(0.03, 0.118, 0.43, 0.01).translate(x, 0.2, 2.08))]), M.steel);
        addM(body, wellsG(0.5, 0.24, 0.8, 0.415).slice(2).concat(wellsG(0.43, 0.24, 0.8, 0.415).slice(0, 2)), M.rubber); }   // (the front ones clear of the tyres at full lock)
      // ---- inside: red - the buckets and the rear bench, the door panels, the console with its shifter; a black dash
      // with its round gauges and the wheel
      // (the carpet from the toe board to the rear wells' front; the firewall, the kick panels, the pedals)
      add(body, rbox(1.66, 0.04, 1.93, 0.01), M.redIn, 0, 0.3, 0.02);
      { const b = [mvG(rbox(1.62, 0.03, 0.3, 0.01), 0, 0.4, -0.92, 0.95, 0, 0), rbox(1.66, 0.5, 0.03, 0.01).translate(0, 0.62, -0.99), ...[-1, 1].map((s) => rbox(0.03, 0.55, 0.46, 0.01).translate(s * 0.82, 0.58, -0.76))];
        for (const [x, w] of [[-0.28, 0.05], [-0.42, 0.09], [-0.58, 0.07]]) b.push(mvG(rbox(w, w < 0.06 ? 0.13 : 0.06, 0.015, 0.006), x, 0.46, -0.88, -0.6, 0, 0), rodG(V3(x, 0.47, -0.89), V3(x, 0.72, -0.96), 0.008, 6));
        addM(body, b, M.black); }
      add(body, rbox(1.62, 0.22, 0.4, 0.06), M.black, 0, 0.772, -0.66);
      add(body, rbox(0.5, 0.12, 0.08, 0.03), M.black, -0.4, 0.88, -0.48);
      const dm = dialMat(true);
      for (const dx of [-0.13, 0.0, 0.13]) { add(body, new THREE.TorusGeometry(0.045, 0.006, 6, 20), M.chrome, -0.4 + dx, 0.89, -0.437, 0, 0, 0, false); add(body, new THREE.CircleGeometry(0.042, 24), dm, -0.4 + dx, 0.89, -0.438, 0, 0, 0, false); }
      add(body, rbox(0.22, 0.2, 0.7, 0.04), M.black, 0, 0.42, -0.05);
      tubeAB(body, V3(0, 0.52, 0.0), V3(0, 0.62, 0.04), 0.012, M.chrome); add(body, new THREE.SphereGeometry(0.022, 12, 8), M.black, 0, 0.63, 0.045);
      muscleIn(g, M.redIn, { sz: 0.02, cy: 0.33, ct: 0.855, c0: -0.53, c1: 0.71, rz: 0.79, dz: -0.459, dy: 0.785, mz: -0.17, py: 0.955, p0: 1.1, p1: 1.62 });
      // (low and far enough back that the rim's clear of the windshield)
      SW = steering(V3(-0.4, 0.855, -0.19), 0.45, 0.19);
      tubeAB(body, V3(-0.4, 0.855, -0.2), V3(-0.4, 0.79, -0.56), 0.03, M.black, 10);
      driver = person({ hip: V3(-0.42, 0.44, 0.06), lean: 0.32, hands: [V3(-0.57, 0.865, -0.17), V3(-0.23, 0.865, -0.17)],
        knee: { dx: 0.08, y: 0.62, z: -0.45 }, foot: { dx: 0.1, y: 0.32, z: -0.85 }, helmet: false });
      // (seated low enough that his hair clears the roof lining; the eyes where they were)
      driver.userData.eye = eyeOf(V3(-0.42, 0.48, 0.06), 0.32); addM(driver, beltsG(V3(-0.42, 0.44, 0.06), 0.32), M.black);
      P.hideCockpit.push(driver);
    };

    // (a table through a monotone cubic - smooth in slope as well as value, so a long panel's reflections run clean instead of
    // rippling at every key: the Viper's and the Superbird's)
    const ctbl = (T) => {
      const n = T.length, d = [], m = [];
      for (let i = 0; i < n - 1; i++) d.push((T[i + 1][1] - T[i][1]) / (T[i + 1][0] - T[i][0]));
      m[0] = d[0]; m[n - 1] = d[n - 2];
      for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
      for (let i = 0; i < n - 1; i++) {
        if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
        const a = m[i] / d[i], b = m[i + 1] / d[i], q = a * a + b * b;
        if (q > 9) { const k = 3 / Math.sqrt(q); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
      }
      return (x) => {
        if (x <= T[0][0]) return T[0][1];
        if (x >= T[n - 1][0]) return T[n - 1][1];
        let i = 0; while (x > T[i + 1][0]) i++;
        const h = T[i + 1][0] - T[i][0], t = (x - T[i][0]) / h, t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * T[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * T[i + 1][1] + (t3 - t2) * h * m[i + 1];
      };
    };

    // ---------------------------------------------------------------- Culara STX (Car Crushers 2)
    // A single-seater for the road: a needle of a nose between two fenders of their own over the front wheels, the lamps
    // tall in their fronts, a low smoked screen lying along the cockpit's front, open behind it, an air scoop over the
    // driver's head running back down the engine cover, side pods with their mouths behind the front wheels sweeping up into
    // the rear fenders, and a black wing between two uprights off those. ~4.1 m long, 2 m wide, 1.08 m tall, a 2.9 m wheelbase
    B.culara = () => {
      WF = 0.255; WR = 0.295;
      wheelStyle = { rim: 'culara', rimR: 0.2286, tread: 'road' };
      M.paint.side = THREE.DoubleSide; M.paint.roughness = 0.25;
      const D2 = { side: THREE.DoubleSide };
      M.carb = new THREE.MeshPhysicalMaterial(Object.assign({ color: 0x101113, roughness: 0.38, metalness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.1, envMapIntensity: 0.6 }, D2));
      M.dark = new THREE.MeshStandardMaterial(Object.assign({ color: 0x0a0a0b, roughness: 0.85 }, D2));
      M.trimIn = new THREE.MeshStandardMaterial(Object.assign({ color: 0x17181a, roughness: 0.9 }, D2));
      M.seam = new THREE.MeshStandardMaterial({ color: 0x1a0d04, roughness: 0.8 });
      M.lampG = new THREE.MeshPhysicalMaterial(Object.assign({ color: 0x39434e, roughness: 0.08, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.03 }, D2));
      M.tint.color.setHex(0x10151a); M.caliper = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.4, metalness: 0.4 });
      const sq = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
      // (a skin of rows of points, any number of patches, one material slot to a quad: smooth but for its real edges)
      const store = () => [], patch = (S, rows, slot, flip) => {
        const tri = (B0, a, b, c) => { if (a.distanceToSquared(b) < 1e-10 || b.distanceToSquared(c) < 1e-10 || a.distanceToSquared(c) < 1e-10) return; for (const q of flip ? [a, c, b] : [a, b, c]) B0.push(q.x, q.y, q.z); };
        for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < rows[r].length - 1; i++) { const m = slot ? slot(i, r) : 0; if (m < 0) continue; const B0 = S[m] || (S[m] = []); tri(B0, rows[r][i], rows[r][i + 1], rows[r + 1][i]); tri(B0, rows[r][i + 1], rows[r + 1][i + 1], rows[r + 1][i]); }
      };
      const bake = (S, mats, ang) => { const pos = [], g = new THREE.BufferGeometry(); let st = 0; S.forEach((b, m) => { if (!b) return; for (const v of b) pos.push(v); g.addGroup(st, b.length / 3, m); st += b.length / 3; }); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); smoothNormals(g, ang || 0.75); add(body, g, mats, 0, 0, 0); return g; };
      const cap = (row, z) => { const c = V3(0, 0, 0); for (const p of row) c.add(p); c.multiplyScalar(1 / row.length); if (z !== undefined) c.z = z; return row.map(() => c); };
      const sheetG = (fn, na, nb) => { const S = store(), rows = []; for (let i = 0; i <= na; i++) { const r = []; for (let j = 0; j <= nb; j++) r.push(fn(i / na, j / nb)); rows.push(r); } patch(S, rows); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(S[0], 3)); return smoothNormals(g, 0.8); };
      const RAF = RF + 0.047, RAR = RR + 0.038, arch = (z, zc, R, ra) => { const d = Math.abs(z - zc); return d < ra ? R + Math.sqrt(ra * ra - d * d) : 0; };
      const ring = (zc, ra) => Array.from({ length: 21 }, (_, k) => +(zc - ra * Math.cos(k * Math.PI / 20)).toFixed(5));

      // ---- the tub: nose, screen, the cockpit's rim, the deck behind it
      const ZN = -2.17, G0 = -1.27, G1 = -0.1, C1 = 0.44, ZT = 1.86;
      const W = ctbl([[ZN, 0.07], [-2.155, 0.1], [-2.12, 0.125], [-2.0, 0.155], [-1.8, 0.195], [-1.5, 0.255], [-1.2, 0.32], [-0.9, 0.39], [-0.6, 0.455], [-0.3, 0.5], [0.1, 0.515], [0.5, 0.5], [1.0, 0.42], [1.4, 0.35], [ZT, 0.31]]);
      const yB = ctbl([[ZN, 0.262], [-2.12, 0.225], [-1.9, 0.185], [-1.5, 0.145], [-1.0, 0.1], [1.05, 0.1], [1.5, 0.34], [ZT, 0.47]]);
      const Wc = ctbl([[ZN, 0.03], [-2.1, 0.06], [-1.8, 0.075], [-1.45, 0.06], [G0, 0.035], [-1.255, 0.075], [-1.22, 0.115], [-1.15, 0.16], [-1.0, 0.215], [-0.7, 0.28], [-0.4, 0.322], [G1, 0.345], [C1, 0.35], [0.7, 0.32], [1.1, 0.26], [ZT, 0.2]]);
      const yC = ctbl([[ZN, 0.29], [-2.12, 0.317], [-1.9, 0.36], [-1.6, 0.415], [G0, 0.478], [-1.0, 0.528], [-0.7, 0.575], [-0.4, 0.61], [G1, 0.632], [C1, 0.645], [1.0, 0.64], [1.5, 0.6], [ZT, 0.555]]);
      const yT = ctbl([[ZN, 0.296], [-2.12, 0.328], [-1.9, 0.373], [-1.6, 0.428], [G0, 0.486], [-1.2, 0.51], [-1.0, 0.582], [-0.7, 0.675], [-0.4, 0.75], [G1, 0.8], [C1, 0.665], [1.0, 0.658], [1.5, 0.618], [ZT, 0.57]]);
      const NS = 12, ND = 10, tub = (z) => {
        const w = W(z), b = yB(z), wc = Math.min(Wc(z), w * 0.9), c = yC(z), t = yT(z), m = b + (c - b) * 0.52, Q = [V3(0, b, z), V3(w * 0.5, b, z), V3(w * 0.84, b + 0.004, z), V3(w * 0.95, b + 0.03 * (c - b) / 0.4, z)];
        for (let k = 1; k <= NS; k++) { const a = k / NS * Math.PI / 2; Q.push(V3(wc + (w - wc) * sq(Math.cos(a), 0.8), m + (c - m) * sq(Math.sin(a), 0.85), z)); }
        for (let k = 1; k <= ND; k++) { const a = k / ND * Math.PI / 2; Q.push(V3(wc * Math.cos(a), c + (t - c) * Math.sin(a), z)); }
        return Q;
      };
      const mir = (row) => row.map((p) => V3(-p.x, p.y, p.z)), RIMI = 3 + NS;
      const ST = stationsOf(ZN, ZT, 0.045, [-2.165, -2.155, -2.14, -2.12, G0, -1.262, -1.25, -1.235, -1.2, G1, C1]), T0 = store();
      { const rows = ST.map(tub), slot = (i, r) => { const z = (ST[r] + ST[r + 1]) / 2; if (i < 3) return z > -1 ? 2 : 0; if (i < RIMI) return 0; return z > G1 && z < C1 ? -1 : z > G0 && z < G1 ? 1 : 0; };
        patch(T0, rows, slot); patch(T0, rows.map(mir), slot, true);
        for (const [a, b] of [[cap(rows[0], ZN - 0.008), rows[0]]]) { const c0 = V3(0, a[0].y, a[0].z); patch(T0, [a.map(() => c0), b]); patch(T0, [a.map(() => c0), mir(b)], null, true); }
        const e = rows[rows.length - 1], c = V3(0, 0.51, ZT); patch(T0, [e, e.map(() => c)], () => 2); patch(T0, [mir(e), e.map(() => c)], () => 2, true); }
      const tubG = bake(T0, [M.paint, M.tint, M.dark]);

      // ---- the front fenders, each a shell of its own over its wheel; the lamps up their fronts
      const pT = ctbl([[-2.15, 0.17], [-2.14, 0.215], [-2.11, 0.285], [-2.05, 0.375], [-1.95, 0.485], [-1.84, 0.58], [-1.7, 0.664], [-1.55, 0.713], [-1.4, 0.735], [-1.2, 0.733], [-1.0, 0.715], [-0.84, 0.69]]);
      const pH = ctbl([[-1.45, 0.045], [-1.25, 0.058], [-1.0, 0.09], [-0.84, 0.125]]);
      const pO = ctbl([[-2.15, 0.9], [-2.11, 0.945], [-2.0, 0.985], [-1.85, 1.0], [-1.1, 1.0], [-0.84, 0.985]]), pI = ctbl([[-2.15, 0.79], [-2.11, 0.755], [-2.0, 0.725], [-1.8, 0.7], [-1.1, 0.7], [-0.84, 0.715]]);
      const podS = (z, front) => { const t = pT(z), o = pO(z), i = pI(z), b = front ? 0.085 : Math.max(arch(z, zF, RF, RAF), z > zF ? t - pH(z) : 0), xc = (o + i) / 2, hw = (o - i) / 2, yc = (t + b) / 2, hh = (t - b) / 2, n = 40, e = 0.36, R = [];
        for (let k = 0; k <= n; k++) { const a = -Math.PI / 2 + k / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), up = s > 0 ? 0.012 * (1 - c * c) : 0; R.push(V3(xc + hw * sq(c, e), yc + (hh - 0.012 * (hh > 0.03 ? 1 : 0)) * sq(s, e) + up, z)); } return R; };
      const zA = zF - RAF, P0 = store();
      { const F = stationsOf(-2.15, zA, 0.05, [-2.14, -2.125, -2.11, -2.08]).map((z) => podS(z, true)), Bk = [...new Set(ring(zF, RAF).filter((z) => z <= -1.2).concat(stationsOf(-1.2, -0.84, 0.05)))].sort((a, b) => a - b).map((z) => podS(z, false));
        const slot = (i) => (i < 4 || i > 35 ? 1 : 0);
        for (const s of [1, -1]) { const X = (rows) => (s > 0 ? rows : rows.map(mir)), fl = s < 0; const f = X(F), k = X(Bk);
          patch(P0, [cap(f[0]), f[0]], null, fl); patch(P0, f, slot, fl); patch(P0, [f[f.length - 1], k[0]], () => 1, fl); patch(P0, k, slot, fl); patch(P0, [k[k.length - 1], cap(k[k.length - 1], -0.826)], null, fl); } }
      const podG = bake(P0, [M.paint, M.dark], 0.7);
      const podHit = (x, z) => hitAt(podG, V3(0, -1, 0), x, z), podFront = (x, y) => hitAt(podG, V3(0, 0, 1), x, y);
      // (the lamp: a dark glass up the fender's front from its foot to near its brow, two round lenses and a strip in it)
      { const gl = [], lens = [], bez = [], drl = [], rimL = [];
        for (const sx of [-1, 1]) {
          const at = (a, b, o) => { const y = 0.2 + 0.36 * a, x0 = 0.765 + 0.015 * a, x1 = 0.955 + 0.03 * Math.min(1, a * 2) - 0.02 * a, h = podFront(sx * (x0 + (x1 - x0) * b), y + 0.035 * b * (1 - a * 0.5)); return h ? h.p.addScaledVector(h.n, o) : V3(sx * 0.86, y, -2); };
          gl.push(sheetG((a, b) => at(a, b, 0.004), 14, 8));
          const q = []; for (let i = 0; i <= 10; i++) q.push(at(i / 10, 0, 0.004)); for (let i = 1; i <= 6; i++) q.push(at(1, i / 6, 0.004)); for (let i = 9; i >= 0; i--) q.push(at(i / 10, 1, 0.004)); for (let i = 5; i >= 0; i--) q.push(at(0, i / 6, 0.004)); rimL.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q, false, 'centripetal'), 90, 0.0045, 5));
          for (const [y, x, r] of [[0.445, 0.865, 0.05], [0.3, 0.86, 0.042]]) { const h = podFront(sx * x, y); if (!h) continue; lens.push(hitG(new THREE.SphereGeometry(r * 0.74, 20, 8, 0, Math.PI * 2, 0, 1.0).rotateX(Math.PI / 2).translate(0, 0, -r * 0.36), h, 0.006)); bez.push(hitG(new THREE.TorusGeometry(r, r * 0.13, 8, 28), h, 0.009), hitG(new THREE.TorusGeometry(r * 0.76, r * 0.06, 6, 24), h, 0.012)); }
          drl.push(sheetG((a, b) => at(0.08 + 0.84 * a, 0.9 + 0.05 * b, 0.007), 12, 1));
        }
        addM(body, gl, M.lampG); addM(body, lens, M.head); addM(body, bez, M.chrome); addM(body, rimL, M.dark);
        M.led = new THREE.MeshStandardMaterial({ color: 0xf4f7ff, emissive: 0xeaf2ff, emissiveIntensity: 0.35, side: THREE.DoubleSide }); addM(body, drl, M.led); }
      // (vents cut in the tops of the fenders, over the tyre)
      { const v = []; for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) v.push(sheetG((a, b) => { const h = podHit(sx * (0.765 + 0.17 * b), -1.36 + k * 0.055 + 0.026 * a + 0.03 * b); return h.p.add(V3(0, 0.0025, 0)); }, 1, 6)); addM(body, v, M.dark); }

      // ---- the side pods, sweeping up and out into the rear fenders
      const S0 = -0.42, S1 = 1.88, zB = zR - RAR;
      const sO = ctbl([[S0, 0.79], [-0.3, 0.825], [0, 0.855], [0.4, 0.885], [0.8, 0.935], [1.1, 0.978], [1.45, 0.998], [1.7, 0.988], [S1, 0.96]]), sH = ctbl([[S0, 0.475], [-0.1, 0.487], [0.3, 0.52], [0.65, 0.585], [0.95, 0.67], [1.2, 0.732], [1.42, 0.758], [1.6, 0.752], [1.75, 0.722], [S1, 0.672]]);
      const sN = ctbl([[S0, 0.5], [0, 0.545], [0.5, 0.585], [1.0, 0.61], [1.45, 0.6], [S1, 0.555]]), sX = ctbl([[S0, 0.45], [0.3, 0.45], [0.7, 0.4], [1.1, 0.33], [S1, 0.28]]);
      const sideS = (z, back) => { const o = sO(z), h = sH(z), n = sN(z), x0 = sX(z), b = Math.max(back === undefined ? 0.1 : back, arch(z, zR, RR, RAR)), r = Math.min(0.085, (h - b) * 0.6), tuck = 0.045 * (1 - sm(0.4, 1.0, z)), wh = sm(0.8, 1.05, z), Q = [V3(x0, Math.min(b, n - 0.05), z), V3((x0 + o) / 2 * (1 - wh) + 0.655 * wh, b, z), V3(o - tuck - 0.03, b, z), V3(o - tuck - 0.006, b + 0.012, z)];
        for (let k = 1; k <= 7; k++) { const t = k / 7; Q.push(V3(o - tuck * (1 - t) ** 2 - 0.006 * (1 - t) + 0.006 * Math.sin(t * Math.PI) - 0.012 * t, b + 0.012 + (h - r - b - 0.012) * t, z)); }
        const e = Q[Q.length - 1].x; for (let k = 1; k <= 6; k++) { const a = k / 6 * Math.PI / 2; Q.push(V3(e - r * 1.25 * (1 - Math.cos(a)), h - r + r * Math.sin(a), z)); }
        const c = Q[Q.length - 1], sag = -0.035 * sm(-0.4, 0.2, z) * sm(1.1, 0.7, z) + 0.018 * sm(0.9, 1.15, z); for (let k = 1; k <= 10; k++) { const t = k / 10; Q.push(V3(c.x + (x0 - c.x) * t, h + (n - h) * (t * t * (3 - 2 * t)) + sag * Math.sin(Math.PI * t), z)); }
        return Q; };
      const D0 = store(), mouth = [];
      { const A = stationsOf(S0, zB, 0.05).map((z) => sideS(z)), Bk = [...ring(zR, RAR).filter((z) => z < S1 && z > zB), S1].map((z) => sideS(z, z > zR ? 0.5 : 0.1)), rows = A.concat(Bk), slot = (i) => (i < 3 ? 1 : 0);
        for (const s of [1, -1]) { const X = (q) => (s > 0 ? q : q.map(mir)), fl = s < 0, R = X(rows);
          patch(D0, R, slot, fl);
          // (the mouth: a lip rolled in, a dark duct behind it; the tail's end closed in black)
          const f = R[0], c = cap(f)[0], inn = (k, z) => f.map((p) => V3(c.x + (p.x - c.x) * k, c.y + (p.y - c.y) * k, z)); patch(D0, [inn(0.7, S0 + 0.3), inn(0.9, S0 + 0.012), inn(0.96, S0 - 0.012), f], (i, r) => (r < 1 ? 1 : 0), fl); patch(D0, [inn(0.01, S0 + 0.3), inn(0.7, S0 + 0.3)], () => 1, fl);
          const e = R[R.length - 1]; patch(D0, [e, cap(e, S1 + 0.004)], () => 1, fl); } }
      const sideG = bake(D0, [M.paint, M.dark]);
      const hitTop = (x, z) => hitAt(sideG, V3(0, -1, 0), x, z), hitSide = (sx, y, z) => hitAt(sideG, V3(-sx, 0, 0), y, z);

      // ---- the scoop over the driver's head and the engine cover behind it
      const cW = ctbl([[0.43, 0.215], [0.6, 0.225], [0.9, 0.2], [1.2, 0.15], [1.5, 0.1], [1.74, 0.05]]), cT = ctbl([[0.43, 1.035], [0.52, 1.055], [0.66, 1.05], [0.85, 0.985], [1.1, 0.87], [1.35, 0.75], [1.55, 0.665], [1.74, 0.6]]);
      const cov = (z, k) => { const w = cW(z) * (k || 1), t = cT(z) - (k ? (1 - k) * 0.24 : 0), b = 0.58, Q = []; for (let i = 0; i <= 26; i++) { const a = Math.PI * i / 26, c = Math.cos(a), s = Math.max(0, Math.sin(a)); Q.push(V3(w * sq(c, 0.62) + Math.sign(c) * (k ? 0 : 0.1) * Math.pow(1 - s, 5), b + (t - b) * Math.pow(s, 0.72), z)); } return Q; };
      const C0 = store();
      { const rows = stationsOf(0.445, 1.74, 0.05).map((z) => cov(z)), at = (k, z) => cov(0.43, k).map((p) => V3(p.x, p.y, z)); patch(C0, [at(0.5, 0.62), at(0.84, 0.6), at(0.88, 0.445), at(0.94, 0.43), rows[0]], (i, r) => (r < 2 ? 1 : 0)); patch(C0, rows); }
      const covG = bake(C0, [M.paint, M.dark]);

      // ---- aggressive full-width LMP/track-prototype dual-element carbon swan-neck rear wing
      const foilG = (c, th, cam, w) => { const s = new THREE.Shape(), up = [], dn = []; for (let i = 0; i <= 14; i++) { const x = (1 - Math.cos(i / 14 * Math.PI)) / 2, t = 5 * th * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4), m = -cam * 4 * x * (1 - x); up.push([x * c, (m + t) * c]); dn.push([x * c, (m - t) * c]); } up.concat(dn.reverse()).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.rotateY(-Math.PI / 2); return smoothNormals(g.translate(w / 2, 0, 0), 0.6); };
      {
        const wCarb = [], wAlu = [], wPaint = [];
        // Full-width dual-element carbon airfoils (1.88 m span) + subtle Gurney trailing lip
        wCarb.push(
          mvG(foilG(0.34, 0.11, 0.065, 1.88), 0, 1.075, 1.64, -0.10, 0, 0),
          mvG(foilG(0.15, 0.11, 0.075, 1.86), 0, 1.155, 1.93, -0.34, 0, 0),
          mvG(rbox(1.86, 0.018, 0.008, 0.002), 0, 1.212, 2.065, -0.15, 0, 0)
        );
        // Sculpted carbon swan-neck pylons rising from the rear engine deck & hooking cleanly onto the top of the main plane
        const pSh = new THREE.Shape();
        pSh.moveTo(1.38, 0.60); pSh.quadraticCurveTo(1.52, 0.78, 1.56, 1.04); pSh.quadraticCurveTo(1.57, 1.13, 1.66, 1.135);
        pSh.lineTo(1.85, 1.12); pSh.lineTo(1.84, 1.075); pSh.lineTo(1.68, 1.08);
        pSh.quadraticCurveTo(1.65, 0.90, 1.74, 0.60); pSh.closePath();
        // Aggressive swept LMP carbon endplates capturing BOTH main plane and upper flap solidly
        const eSh = new THREE.Shape();
        eSh.moveTo(1.55, 0.96); eSh.lineTo(1.62, 1.16); eSh.lineTo(2.08, 1.265); eSh.lineTo(2.12, 1.05);
        eSh.lineTo(2.02, 0.90); eSh.lineTo(1.76, 0.88); eSh.closePath();
        for (const sx of [-1, 1]) {
          wCarb.push(
            slab(pSh, sx * 0.38 - 0.012, sx * 0.38 + 0.012, 0.004),
            slab(eSh, sx * 0.942 - 0.008, sx * 0.942 + 0.008, 0.003),
            // Twin mid-span carbon flap-to-main-plane separator brackets (double-connects upper flap solidly!)
            mvG(rbox(0.012, 0.095, 0.14, 0.003), sx * 0.38, 1.14, 1.93, -0.18, 0, 0)
          );
          // Billet aluminum swan-neck clevis mounts & bolts on top of the main plane + endplate accent trim
          wAlu.push(
            mvG(rbox(0.032, 0.026, 0.14, 0.005), sx * 0.38, 1.11, 1.74, -0.10, 0, 0),
            mvG(rbox(0.026, 0.016, 0.10, 0.004), sx * 0.38, 1.165, 1.96, -0.32, 0, 0)
          );
          wPaint.push(rodG(V3(sx * 0.952, 1.16, 1.62), V3(sx * 0.952, 1.262, 2.08), 0.007, 6));
        }
        addM(body, wCarb, M.carb, true);
        addM(body, wAlu, M.alu, true);
        addM(body, wPaint, M.paint, true);
      }

      // ---- underneath: the floor, the front wing under the nose on its pylons, the splitters, the diffuser's strakes
      { const f = new THREE.Shape(); [[0.2, -1.05], [0.42, -0.98], [0.66, -0.78], [0.8, -0.5], [0.885, -0.3], [0.9, 0.5], [0.93, 1.0], [0.66, 1.08], [0.62, 1.75], [0, 1.75]].forEach(([x, z], i) => (i ? f.lineTo(x, z) : f.moveTo(x, z))); f.lineTo(0, -1.05); f.closePath();
        const half = new THREE.ExtrudeGeometry(f, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }); half.rotateX(Math.PI / 2); half.translate(0, 0.094, 0); const h2 = half.clone(); h2.scale(-1, 1, 1);
        const p = h2.attributes.position; for (let k = 0; k < p.count; k += 3) for (let c = 0; c < 3; c++) { const t = p.array[(k + 1) * 3 + c]; p.array[(k + 1) * 3 + c] = p.array[(k + 2) * 3 + c]; p.array[(k + 2) * 3 + c] = t; } h2.computeVertexNormals();
        const L = [half, h2, mvG(foilG(0.3, 0.09, 0.05, 1.46), 0, 0.105, -2.06, -0.06, 0, 0), mvG(foilG(0.14, 0.1, 0.06, 1.44), 0, 0.135, -1.8, -0.35, 0, 0)];
        for (const sx of [-1, 1]) { L.push(rbox(0.29, 0.018, 0.36, 0.006).translate(sx * 0.853, 0.076, -1.99), mvG(rbox(0.014, 0.075, 0.62, 0.005), sx * 0.885, 0.125, -0.12, 0.03, sx * 0.05, 0)); for (const x of [0.12, 0.32, 0.54]) L.push(mvG(rbox(0.01, 0.2, 0.5, 0.004), sx * x, 0.2, 1.62, -0.25, 0, 0)); }
        L.push(mvG(rbox(1.22, 0.014, 0.62, 0.005), 0, 0.2, 1.6, -0.3, 0, 0)); addM(body, L, M.carb, true);
        addM(body, [-1, 1].map((sx) => mvG(rbox(0.026, 0.14, 0.2, 0.01), sx * 0.055, 0.175, -1.98, 0.25, 0, 0)), M.paint, true); }

      // ---- the running gear in the open: wishbones, push rods, the gearbox, the drive shafts, the exhaust
      { const st = [], al = [];
        for (const sx of [-1, 1]) {
          for (const [y0, y1] of [[0.2, 0.2], [0.38, 0.43]]) for (const dz of [-0.2, 0.2]) st.push(rodG(V3(sx * (W(zF + dz) - 0.03), y0, zF + dz), V3(sx * 0.7, y1, zF), 0.011, 8));
          st.push(rodG(V3(sx * 0.23, 0.36, zF - 0.02), V3(sx * 0.67, 0.22, zF), 0.012, 8), rodG(V3(sx * 0.23, 0.3, zF - 0.14), V3(sx * 0.69, 0.32, zF - 0.12), 0.009, 8));
          for (const [y0, y1] of [[0.2, 0.2], [0.42, 0.46]]) for (const dz of [-0.24, 0.12]) st.push(rodG(V3(sx * 0.15, y0, zR + dz), V3(sx * 0.67, y1, zR), 0.012, 8));
          al.push(rodG(V3(sx * 0.12, RR, zR), V3(sx * 0.68, RR, zR), 0.018, 12), cylX(0.045, 0.045, 0.06, 14).translate(sx * 0.17, RR, zR));
          st.push(mvG(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 14), sx * 0.24, 0.42, zR + 0.05, 0, 0, sx * 0.9));
        }
        al.push(rbox(0.26, 0.3, 0.62, 0.05).translate(0, 0.33, 1.42), rbox(0.2, 0.22, 0.14, 0.03).translate(0, 0.33, 1.78)); addM(body, st, M.carb, true); addM(body, al, M.alu, true);
        const ex = []; for (const sx of [-1, 1]) { ex.push(bentG([V3(sx * 0.2, 0.36, 1.3), V3(sx * 0.21, 0.42, 1.6), V3(sx * 0.15, 0.415, 1.78), V3(sx * 0.12, 0.415, 1.88)], 0.034, 14)); hollowTip(body, V3(sx * 0.12, 0.415, 1.935), V3(0, 0, 1), 0.035, 0.039, 0.12, M.steel, 22); P.tips.push(toRoot(V3(sx * 0.12, 0.415, 1.94))); }
        addM(body, ex, M.steel); addM(body, wellsG(0.44, 0.1, 0.53, 0.36).filter((g) => { g.computeBoundingBox(); return g.boundingBox.min.z > 0; }), M.dark); }

      // ---- the tail: a tall lamp at each fender's end, the rain light over the gearbox, the plate
      { const l = []; for (const sx of [-1, 1]) for (const y of [0.545, 0.585, 0.625]) l.push(rbox(0.15 - (y - 0.545) * 0.4, 0.016, 0.012, 0.004).translate(sx * 0.845, y, S1 + 0.006)); addM(body, l, M.tail); add(body, rbox(0.1, 0.05, 0.02, 0.006), M.tail, 0, 0.51, ZT + 0.012);
        addM(body, [-1, 1].map((sx) => rbox(0.07, 0.02, 0.012, 0.004).translate(sx * 0.68, 0.56, S1 + 0.006)), M.rev); addM(body, [-1, 1].map((sx) => rbox(0.05, 0.018, 0.012, 0.004).translate(sx * 0.68, 0.6, S1 + 0.006)), M.amber); }

      // ---- shut lines, fasteners, louvres in the pods' flanks, the tow eye
      { const sl = [], fs = [], v = [], up = V3(0, -1, 0);
        const T = (x, z) => hitAt(tubG, up, x, z), S = (sx, y, z) => hitAt(tubG, V3(-sx, 0, 0), y, z), ln = (fn, n) => sl.push(lineG(Array.from({ length: n + 1 }, (_, i) => fn(i / n)), 0.0026));
        ln((a) => T(-0.15 + 0.3 * a, -1.72), 14);
        for (const sx of [-1, 1]) {
          ln((a) => S(sx, 0.2 + 0.2 * a, -1.72), 8); ln((a) => hitTop(sx * (0.5 + 0.4 * a), 0.32 + 0.1 * a), 14); ln((a) => hitSide(sx, 0.12 + 0.36 * a, 0.42 - 0.03 * (1 - a)), 10); ln((a) => podHit(sx * (0.72 + 0.26 * a), -1.02), 8);
          for (const [x, z] of [[0.55, 0.42], [0.72, 0.45], [0.86, 0.48], [0.55, 0.24], [0.72, 0.27], [0.84, 0.3]]) { const h = hitTop(sx * x, z); if (h) fs.push(hitG(cylZ(0.009, 0.009, 0.004, 12), h, 0.001)); } for (const z of [-1.06, -0.98]) for (const x of [0.76, 0.93]) { const h = podHit(sx * x, z); if (h) fs.push(hitG(cylZ(0.008, 0.008, 0.004, 12), h, 0.001)); }
          for (let k = 0; k < 5; k++) v.push(sheetG((a, b) => { const h = hitSide(sx, 0.2 + 0.17 * b, 0.6 + k * 0.06 + 0.03 * a + 0.05 * b); return h.p.addScaledVector(h.n, 0.003); }, 1, 5));
        }
        addM(body, sl, M.seam); addM(body, fs, M.alu); addM(body, v, M.dark); }

      // ---- the cockpit: black inside, the rim trimmed, the driver's seat in the car's color, the other one black and lower
      { const rim = [], ti = [], dk = [], zs = Array.from({ length: 13 }, (_, k) => G1 + (C1 - G1) * k / 12);
        const arc = tub(G1).slice(RIMI), ar2 = arc.concat(mir(arc).reverse().slice(1)); rim.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ar2), 60, 0.008, 6));
        for (const sx of [-1, 1]) { rim.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zs.map((z) => V3(sx * Wc(z), yC(z) + 0.002, z))), 24, 0.012, 8)); ti.push(sheetG((a, b) => { const z = -1.24 + (C1 + 1.24) * a, w = Math.min(Wc(z), W(z) * 0.9) + 0.012; return V3(sx * (w - 0.01 * b), (z < G1 ? yC(z) - 0.02 : yC(z)) - (yC(z) - 0.16) * b, z); }, 18, 6)); rim.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, k) => { const z = G0 + 0.01 + (G1 - G0 - 0.01) * k / 15; return V3(sx * (Wc(z) + 0.002), yC(z) + 0.003, z); })), 40, 0.0055, 5)); }
        ti.push(rbox(0.66, 0.012, 1.3, 0.004).translate(0, 0.15, -0.2), rbox(0.4, 0.012, 0.5, 0.004).translate(0, 0.17, -1.05), sheetG((a, b) => V3((b * 2 - 1) * 0.355, 0.66 - 0.5 * a, C1 + 0.003), 2, 2));
        // (the dash under the screen's back edge; the bulkhead's pad under the scoop; the belts' bar)
        ti.push(mvG(rbox(0.6, 0.09, 0.2, 0.03), 0, 0.64, -0.17, 0.12, 0, 0), mvG(rbox(0.05, 0.16, 0.4, 0.015), 0, 0.24, 0.15, 0, 0, 0)); dk.push(rbox(0.42, 0.05, 0.05, 0.02).translate(0, 0.68, C1 - 0.02));
        const shell = (x, h, w, y0) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2 - 0.004, h * 0.42); s.quadraticCurveTo(-w / 2 + 0.005, h * 0.62, -w * 0.3, h * 0.72); s.lineTo(-w * 0.22, h * 0.94); s.quadraticCurveTo(-w * 0.18, h, 0, h); s.quadraticCurveTo(w * 0.18, h, w * 0.22, h * 0.94); s.lineTo(w * 0.3, h * 0.72); s.quadraticCurveTo(w / 2 - 0.005, h * 0.62, w / 2 + 0.004, h * 0.42); s.lineTo(w / 2, 0); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 3, curveSegments: 10 }); return mvG(smoothNormals(g, 0.7), x, y0, 0.17, 0.33, 0, 0); };
        add(body, shell(-0.17, 0.8, 0.3, 0.19), M.paint, 0, 0, 0); add(body, mvG(rbox(0.31, 0.09, 0.4, 0.03), -0.17, 0.2, 0.0, 0.12, 0, 0), M.paint, 0, 0, 0);
        dk.push(shell(0.17, 0.7, 0.3, 0.18), mvG(rbox(0.31, 0.09, 0.4, 0.03), 0.17, 0.19, 0.0, 0.12, 0, 0)); for (const sx of [-1, 1]) for (const q of [[0.2, 0.36, 0.26], [0.13, 0.14, 0.62]]) dk.push(mvG(rbox(q[0], q[1], 0.03, 0.012).translate(0, q[2], -0.012), sx * 0.17, 0.19, 0.17, 0.33, 0, 0)); dk.push(rbox(0.22, 0.02, 0.32, 0.008).translate(-0.17, 0.25, 0.0));
        addM(body, ti, M.trimIn); addM(body, dk, M.black, true); addM(body, rim, M.dark);
        const sw2 = []; for (const x of [0.06, 0.1, 0.14, 0.18]) sw2.push(cylZ(0.009, 0.009, 0.02, 10).translate(x, 0.64, -0.065)); sw2.push(rodG(V3(0, 0.4, 0.0), V3(0, 0.55, -0.03), 0.008, 8), new THREE.SphereGeometry(0.02, 12, 10).translate(0, 0.56, -0.032)); for (const x of [-0.24, -0.17, -0.1]) sw2.push(mvG(rbox(0.045, 0.08, 0.01, 0.003), x, 0.3, -0.72, -0.3, 0, 0)); addM(body, sw2, M.alu); }
      SW = steering(V3(-0.17, 0.605, -0.01), 0.4, 0.115, 'squircle');
      cluster = { parent: body, pos: V3(-0.17, 0.738, -0.078), rot: -0.5, w: 0.155, h: 0.07 };
      add(body, mvG(rbox(0.172, 0.086, 0.018, 0.008), -0.17, 0.7345, -0.0875, -0.5, 0, 0), M.black, 0, 0, 0);
      driver = person({ hip: V3(-0.17, 0.24, 0.13), lean: 0.36, hands: [V3(-0.29, 0.62, 0.01), V3(-0.05, 0.62, 0.01)], knee: { dx: 0.07, y: 0.42, z: -0.32 }, foot: { dx: 0.06, y: 0.24, z: -0.68 }, helmet: true, torsoW: 0.3 });
      addM(driver, beltsG(V3(-0.17, 0.2, 0.13), 0.4, true), M.black);
      P.hideCockpit.push(driver); spots(0.86, 0.42, -2.12);
    };

    // ---------------------------------------------------------------- Dodge Viper ACR (2016)
    // The last Viper, in its track-day dress, to its real dimensions (4.46 m long, 1.94 m wide, 1.25 m to the roof, a 2.51 m
    // wheelbase, 295s and 355s): the long clamshell hood with its scoop and louvres, louvres over the front wheels, slim lamps
    // swept back into the fenders, the cabin set back against the rear axle under a double-bubble roof, the great vent behind
    // each front wheel running out along the door, the rear haunches, the cut-off tail; and the ACR's carbon: the splitter on
    // its two rods, dive planes, sills, the two-element wing across the whole car, the diffuser's strakes. Black stripes nose to
    // tail, side pipes ahead of the rear wheels, black ten-spoke wheels round big red brakes.
    // One skin: a section at every station (32 points round the right half), the stations bowed in plan round the windscreen
    // and the back glass and slid along where a line slants - the vent's edge, the end of the side glass - so every edge is clean
    B.viper = () => {
      WF = 0.295; WR = 0.355;
      wheelStyle = { rim: 'viper', rimR: 0.2413, tread: 'road' };
      M.paint.side = THREE.DoubleSide; M.paint.roughness = 0.22;
      const weave = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#08090a'; g.fillRect(0, 0, w, h); const n = 16, c = w / n;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const d = ((i + j) >> 1) & 1, gr = d ? g.createLinearGradient(i * c, 0, (i + 1) * c, 0) : g.createLinearGradient(0, j * c, 0, (j + 1) * c);
          gr.addColorStop(0, '#08090a'); gr.addColorStop(0.5, '#1d1f23'); gr.addColorStop(1, '#070809'); g.fillStyle = gr; g.fillRect(i * c + 0.6, j * c + 0.6, c - 1.2, c - 1.2);
        } });
      weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(6, 6);
      M.carbonP = new THREE.MeshPhysicalMaterial({ map: weave, roughness: 0.4, metalness: 0.25, clearcoat: 0.75, clearcoatRoughness: 0.06, envMapIntensity: 0.6, side: THREE.DoubleSide });
      const onTop = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide };
      M.stripe = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0c, metalness: 0.1, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
      M.edge = M.stripe.clone(); M.edge.color.setHex(0xb8101a);
      M.vent = new THREE.MeshStandardMaterial(Object.assign({ color: 0x050506, roughness: 0.75 }, onTop));
      M.lampIn = new THREE.MeshPhysicalMaterial(Object.assign({ color: 0x4a5058, roughness: 0.18, metalness: 0.85, clearcoat: 1, clearcoatRoughness: 0.03 }, onTop));
      M.lensR = new THREE.MeshPhysicalMaterial(Object.assign({ color: 0x4a0408, roughness: 0.12, metalness: 0.2, clearcoat: 1 }, onTop));
      M.drl = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef4ff, emissiveIntensity: 1.6, toneMapped: false });
      M.seam = new THREE.MeshStandardMaterial({ color: 0x060606, roughness: 0.7 });
      M.linerB = Object.assign(M.black.clone(), { side: THREE.DoubleSide });
      M.trimIn = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.9, side: THREE.DoubleSide });
      M.redIn = new THREE.MeshStandardMaterial({ color: 0x9c1218, roughness: 0.75 });
      M.grille = M.mesh.clone(); M.grille.map = M.mesh.map.clone(); M.grille.map.wrapS = M.grille.map.wrapT = THREE.RepeatWrapping; M.grille.map.repeat.set(5, 2); M.grille.map.needsUpdate = true;
      M.tint.color.setHex(0x14181c);
      // (dark paint: the stripes go silver, or there'd be none to see)
      P.repaint = (c) => { const l = 0.3 * (c >> 16 & 255) + 0.59 * (c >> 8 & 255) + 0.11 * (c & 255); const red = (c >> 16 & 255) > 120 && (c >> 8 & 255) < 70; M.stripe.color.setHex(l < 26 ? 0xa9adb2 : 0x0a0a0c); M.edge.color.setHex(red ? 0xb4b8bd : 0xb8101a); };

      M.glass.color.setHex(0x2a3138); M.glass.opacity = 0.55;
      const ZN = -2.23, ZT = 2.17, UW = -0.34, UH = 0.08, UB = 0.7, UG = 1.35, UV = -0.72, UQ = 0.95, RAF = 0.362, RAR = 0.392;
      const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), hump = (d, r) => (Math.abs(d) < r ? (1 - (d / r) ** 2) ** 2 : 0);
      const Wz = ctbl([[ZN, 0.5], [-2.225, 0.548], [-2.21, 0.6], [-2.17, 0.672], [-2.1, 0.752], [-2.0, 0.82], [-1.8, 0.888], [-1.6, 0.925], [-1.4, 0.952], [-1.255, 0.958], [-1.0, 0.952], [-0.7, 0.935], [-0.3, 0.918], [0.1, 0.915], [0.5, 0.93], [0.85, 0.955],
        [1.1, 0.969], [1.255, 0.972], [1.5, 0.963], [1.7, 0.932], [1.85, 0.892], [1.98, 0.84], [2.06, 0.792], [2.11, 0.742], [2.145, 0.68], [2.163, 0.615], [ZT, 0.56]]);
      const yB0 = ctbl([[ZN, 0.16], [-2.215, 0.146], [-2.1, 0.13], [-1.7, 0.13], [1.65, 0.13], [1.9, 0.21], [2.1, 0.32], [ZT, 0.36]]);
      const yBz = (z) => { let y = yB0(z); for (const [zc, r, a] of [[zF, RF, RAF], [zR, RR, RAR]]) { const d = Math.abs(z - zc); if (d < a) y = Math.max(y, r + Math.sqrt(a * a - d * d) * 0.99); } return y; };
      const ySh = ctbl([[ZN, 0.34], [-2.225, 0.375], [-2.21, 0.42], [-2.17, 0.455], [-2.1, 0.497], [-2.0, 0.55], [-1.9, 0.6], [-1.7, 0.69], [-1.4, 0.772], [-1.1, 0.782], [-0.8, 0.765], [-0.4, 0.78], [0, 0.795], [0.4, 0.808], [0.8, 0.835], [1.1, 0.858], [1.5, 0.868], [1.9, 0.855], [2.12, 0.835], [ZT, 0.8]]);
      const yBe = ctbl([[ZN, 0.385], [-2.225, 0.425], [-2.21, 0.475], [-2.17, 0.505], [-2.1, 0.56], [-2.0, 0.627], [-1.9, 0.687], [-1.75, 0.765], [-1.55, 0.838], [-1.3, 0.876], [-0.9, 0.868], [-0.6, 0.867], [UW, 0.878], [0, 0.897], [0.5, 0.917], [0.9, 0.938], [1.2, 0.95], [1.5, 0.948], [1.9, 0.924], [2.12, 0.905], [ZT, 0.86]]);
      const Wbz = ctbl([[ZN, 0.375], [-2.21, 0.42], [-2.1, 0.53], [-1.9, 0.63], [-1.6, 0.715], [-1.25, 0.752], [-0.6, 0.756], [UW, 0.762], [0.2, 0.77], [0.6, 0.748], [1.0, 0.69], [1.4, 0.645], [1.8, 0.635], [2.0, 0.59], [2.11, 0.53], [2.15, 0.47], [ZT, 0.4]]);
      // (the centre line - cowl, screen, roof, back glass, deck - and the roof rail's half width)
      const yTz = ctbl([[ZN, 0.405], [-2.225, 0.45], [-2.21, 0.505], [-2.17, 0.54], [-2.1, 0.588], [-2.0, 0.638], [-1.9, 0.68], [-1.7, 0.747], [-1.4, 0.815], [-1.1, 0.855], [-0.8, 0.876], [UW, 0.892], [-0.2, 1.0], [-0.05, 1.1], [UH, 1.176], [0.2, 1.222], [0.34, 1.241], [0.48, 1.238], [UB, 1.196], [0.9, 1.137], [1.1, 1.07], [UG, 0.998],
        [1.6, 0.965], [1.85, 0.945], [2.0, 0.94], [2.1, 0.944], [2.14, 0.946], [2.16, 0.93], [ZT, 0.905]]);
      const Wtz = ctbl([[ZN, 0.345], [-2.1, 0.42], [-1.6, 0.52], [-0.8, 0.62], [UW, 0.655], [UH, 0.565], [0.4, 0.55], [UB, 0.515], [1.0, 0.455], [UG, 0.42], [1.7, 0.45], [2.05, 0.42], [ZT, 0.35]]);
      const bow = ctbl([[-1.25, 0], [-0.8, 0.1], [UW, 0.28], [UH, 0.13], [0.5, 0.0], [0.78, -0.05], [UG, -0.2], [1.6, -0.15], [2.1, 0]]);
      const swp = (z, x) => 0.1 * (x / 0.7) ** 2 * sm(-1.6, -2.2, z);      // (the nose's sides sweep back)
      const cabin = (z) => Math.min(sm(UW, UW + 0.1, z), sm(UG, UG - 0.1, z)), door = (z) => 0.036 * sm(-1.0, -0.4, z) * sm(1.0, 0.45, z);
      // the side's x at height y; how deep the vent behind the front wheel is (u: the station, 0 at the vent's edge)
      const vent = (u, s) => (u < UV + 0.001 ? 0 : 0.095 * sm(0.1, 0.24, s) * sm(0.97, 0.76, s) * (u < UV + 0.09 ? 1 : Math.pow(sm(UV + 0.8, UV + 0.09, u), 1.15)));
      const sideX = (z, y, u) => {
        const y0 = yB0(z), s = clamp((y - y0) / (ySh(z) - y0), 0, 1);
        return Wz(z) - 0.03 * Math.max(0, 1 - s / 0.5) ** 2 - 0.05 * Math.max(0, (s - 0.68) / 0.32) ** 2 - 0.085 * sm(1.62, 2.12, z) * (1 - s) ** 2 + 0.03 * sm(0.2, 0.04, s) * sm(-0.62, -0.4, z) * sm(0.9, 0.7, z) - door(z) * bell(s, 0.56, 0.24) - (u === undefined ? 0 : vent(u, s));
      };
      const topAt = (z, x) => {      // (the top's height at x: the hood and the deck, or the roof and the glass between its rails)
        x = Math.abs(x); const wb = Wbz(z), wt = Wtz(z), yb = yBe(z), yt = yTz(z), c = cabin(z), s = Math.min(1, x / wb);
        const hood = yt + (yb - yt) * s * s - 0.017 * bell(x, 0.52, 0.1) * sm(-2.0, -1.6, z) * sm(-0.45, -0.75, z) + 0.011 * (1 - sm(0.2, 0.34, x)) * sm(-2.1, -1.8, z) * sm(UW, -0.6, z);
        if (c <= 0) return hood;
        const drop = 0.052 * sm(UW, UH, z) * sm(1.45, 0.8, z), yr = yt - drop;
        const roof = x <= wt ? yt - drop * Math.pow(x / wt, 2.6) + 0.013 * (bell(x, 0.31, 0.15) - bell(0, 0.31, 0.15) * (1 - x / wt)) * sm(UH - 0.1, 0.25, z) * sm(1.0, 0.6, z) * sm(wt, wt * 0.8, x)
          : yb + (yr - yb) * (1 - Math.pow(1 - clamp((wb - x) / (wb - wt), 0, 1), 1.3));
        return hood + (roof - hood) * c;
      };
      const section = (z, u) => {
        const yb = yBz(u), W = Wz(z), y0 = yb + 0.03, ysh = Math.max(ySh(z), y0 + 0.05), wb = Wbz(z), wt = Wtz(z), ybe = Math.max(yBe(z), ysh + 0.01), Q = [[0, yb], [W * 0.55, yb], [W - 0.12, yb], [sideX(z, yb, u) - 0.022, yb + 0.004]];
        for (let k = 0; k <= 10; k++) { const y = y0 + (ysh - y0) * k / 10; Q.push([sideX(z, y, u), y]); }
        const xs = Q[14][0];
        for (let k = 1; k <= 5; k++) { const a = k / 5 * Math.PI / 2; Q.push([xs - (xs - wb) * (1 - Math.cos(a)), ysh + (ybe - ysh) * Math.sin(a)]); }
        for (let k = 1; k <= 4; k++) { const x = wb + (wt - wb) * k / 5; Q.push([x, topAt(z, x)]); }
        for (const x of [wt, (wt + 0.3) / 2, 0.3, 0.235, 0.22, 0.15, 0.055, 0]) Q.push([x, topAt(z, x)]);
        return Q;                                                                        // 0-3 under, 4-14 the side, 15-19 its shoulder, 20-23 the side glass, 24 the roof rail, 25-31 in to the middle
      };
      // where station u's point t really is along the car, and that point (t anything between 0 and 31)
      const slide = (u, t) => 0.3 * sm(5, 13.5, t) * sm(19, 14.5, t) * hump(u - UV, 0.52) + 0.17 * (t < 19 ? sm(15, 19, t) : t < 24 ? 1 - 2 * (t - 19) / 5 : -sm(29, 24, t)) * hump(u - UQ, 0.4);
      const sec = new Map(), ptI = (u, t) => {
        const z = u + slide(u, t), key = z.toFixed(5) + '|' + u.toFixed(5); let S = sec.get(key); if (!S) sec.set(key, S = section(z, u));
        const i = Math.min(30, Math.floor(t)), f = t - i, A = S[i], B0 = S[i + 1]; let x = A[0] + (B0[0] - A[0]) * f, y = A[1] + (B0[1] - A[1]) * f;
        if (f > 1e-6) { if (i >= 4 && i < 14) x = sideX(z, y, u); else if (i >= 14 && i < 19) { const a = (t - 14) / 5 * Math.PI / 2, P0 = S[14], P1 = S[19]; x = P0[0] - (P0[0] - P1[0]) * (1 - Math.cos(a)); y = P0[1] + (P1[1] - P0[1]) * Math.sin(a); } else if (i >= 19) y = topAt(z, x); }
        return V3(x, y, (t > 19 ? z - bow(z) * (1 - Math.min(1, x / Wbz(z)) ** 2) : z) + swp(z, x));
      };
      const pt = (u, t, sx) => { const p = ptI(u, clamp(t, 0, 31)); p.x *= sx; return p; };
      const nm = (u, t, sx) => { const a = pt(u - 0.006, t, sx), b = pt(u + 0.006, t, sx).sub(a), c = pt(u, Math.min(31, t + 0.12), sx).sub(pt(u, Math.max(0, t - 0.12), sx)); return (sx > 0 ? c.cross(b) : b.cross(c)).normalize(); };
      const uAt = (z, t) => { let u = z; for (let k = 0; k < 9; k++) u += (z - pt(u, t, 1).z) * 0.8; return u; };
      const on = (z, t, sx, o) => { const u = uAt(z, t); return pt(u, t, sx).addScaledVector(nm(u, t, sx), o || 0); };        // (a point on the skin at z)
      // the skin
      const arcs = [[zF, RAF], [zR, RAR]].flatMap(([z, r]) => Array.from({ length: 19 }, (_, k) => +(z + r * Math.cos(k * Math.PI / 18)).toFixed(5)));
      const NOSE = [0.0015, 0.004, 0.008, 0.013, 0.02, 0.029, 0.04, 0.053, 0.068, 0.086, 0.106].map((d) => ZN + d);
      let ST = stationsOf(ZN, ZT, 0.04, [...NOSE, UW, UH, UB, UG, 0.62, 0.65, UQ, UV - 0.012, UV, UV + 0.0012, UV + 0.09, 2.06, 2.085, 2.11, 2.13, 2.145, 2.156, 2.164, ...arcs]);
      { const keep = new Set([...NOSE, UW, UH, UB, UG, 0.62, 0.65, UQ, UV - 0.012, UV, UV + 0.0012, UV + 0.09, ...arcs]); ST = ST.filter((z, i) => keep.has(z) || !ST.some((q, j) => j !== i && (keep.has(q) || j < i) && Math.abs(q - z) < 0.006)); }
      const slot = (b, u) => {
        if (b <= 2) return 2;
        if (b <= 18) return 0;
        const band = b >= 27 && b <= 29 ? 4 : 0;
        if (u < UW || u > UG) return band;
        if (b <= 22) return u < UQ ? (u > 0.62 && u < 0.65 ? 2 : 1) : 0;
        if (b === 23) return 0;
        if (u < UH) return 3; if (u < UB) return band;
        return b === 24 ? 0 : 3;
      };
      const g = new THREE.BufferGeometry();
      { const TT = []; for (let t = 0; t < 31; t++) { TT.push(t); if (t >= 14 && t < 19 || t === 24 || t === 28) TT.push(t + 0.5); } TT.push(31); const pos = [], bk = [], N = TT.length;
        for (const u of ST) for (const sx of [1, -1]) for (let i = 0; i < N; i++) { const p = ptI(u, TT[i]); pos.push(sx * p.x, p.y, p.z); }
        for (let r = 0; r < ST.length - 1; r++) for (let i = 0; i < N - 1; i++) {
          const B0 = bk[slot(Math.floor(TT[i]), (ST[r] + ST[r + 1]) / 2)] || (bk[slot(Math.floor(TT[i]), (ST[r] + ST[r + 1]) / 2)] = []);
          for (const s of [0, 1]) { const a = (r * 2 + s) * N + i, b = a + 1, c = a + 2 * N, d = c + 1; if (s) B0.push(a, c, b, b, c, d); else B0.push(a, b, c, b, d, c); }
        }
        for (const [r, f] of [[0, 1], [ST.length - 1, -1]]) {                              // (the two ends: a fan each)
          const o = pos.length / 3, c = o + 2 * N; for (let k = 0; k < 2 * N * 3; k++) pos.push(pos[r * 2 * N * 3 + k]); pos.push(0, (pos[o * 3 + 1] + pos[(o + N - 1) * 3 + 1]) / 2, ST[r]);     // (its own points: a hard edge)
         
          for (const s of [0, 1]) for (let i = 0; i < N - 1; i++) { const a = o + s * N + i; if ((s ? -1 : 1) * f > 0) bk[0].push(c, a + 1, a); else bk[0].push(c, a, a + 1); }
        }
        const idx = []; let st = 0; bk.forEach((b, m) => { for (const i of b) idx.push(i); g.addGroup(st, b.length, m); st += b.length; });
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); }
      add(body, g, [M.paint, M.tint, M.black, M.glass, M.stripe, M.vent, M.edge], 0, 0, 0);
      // sheets laid on it: fn(a, b) -> a point, a and b 0..1. And the skin met from the front or the back at (x, y)
      const sheetG = (fn, na, nb, uvk) => {
        const pos = [], uv = [], idx = []; for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { const p = fn(i / na, j / nb); pos.push(p.x, p.y, p.z); uv.push(i / na * (uvk || 1), j / nb * (uvk || 1)); }
        for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const a = i * (nb + 1) + j, b = a + 1, c = a + nb + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
        const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); return q;
      };
      const sheet = (fn, na, nb, mat) => add(body, sheetG(fn, na, nb), mat, 0, 0, 0, 0, 0, 0, false);
      const ends = (back) => (x, y, o) => {
        const ax = Math.abs(x), inside = (z) => y >= yB0(z) && y <= topAt(z, Math.min(ax, Wbz(z))) - (ax > Wbz(z) ? (yBe(z) - ySh(z)) * (1 - Math.sqrt(Math.max(0, 1 - ((ax - Wbz(z)) / Math.max(0.01, sideX(z, ySh(z)) - Wbz(z))) ** 2))) : 0) && ax <= (y < ySh(z) ? sideX(z, y) : sideX(z, ySh(z)));
        let a = back ? ZT : ZN, b = back ? 1.6 : -1.4; if (!inside(a)) for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (inside(m)) b = m; else a = m; } else b = a;
        return V3(x, y, b + (back ? 1 : -1) * (o || 0.004) + (back ? 0 : swp(b, x)));
      };
      const front = ends(false), back = ends(true);
      const tubeG0 = (P0, r, seg) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P0, false, 'centripetal'), P0.length * 3, r, seg || 5, false);
      const seams = [], seam = (sx, pts, r) => { const q = []; pts.forEach(([z, t], i) => { if (!i) return q.push(on(z, t, sx, 0.0022)); const [z0, t0] = pts[i - 1], n = Math.ceil(Math.max(Math.abs(z - z0) / 0.06, Math.abs(t - t0) / 0.7)); for (let k = 1; k <= n; k++) q.push(on(z0 + (z - z0) * k / n, t0 + (t - t0) * k / n, sx, 0.0022)); }); seams.push(tubeG0(q, r || 0.003, 4)); };

      // ---- wheel arches: black liners
      for (const [z, r, a] of [[zF, RF, RAF], [zR, RR, RAR]]) for (const sx of [-1, 1]) { const lg = new THREE.CylinderGeometry(a + 0.012, a + 0.012, 0.42, 30, 1, true, 0, Math.PI); lg.rotateZ(Math.PI / 2); add(body, lg, M.linerB, sx * (Wz(z) - 0.235), r, z, 0, 0, 0, false); }

      // ---- the nose: the mouth sunk behind a rounded lip - a black strut down its middle, two bars across - the lamps, the
      // splitter
      { const XM = 0.55, hi = (x) => { const q = Math.abs(x) / XM; return 0.452 - 0.012 * q * q - 0.1 * q ** 7; }, lo = (x) => 0.288 + 0.012 * (x / XM) ** 2;
        // round the mouth: s 0..1 along its top, 1..1.2 the corner, 1.2..2.2 back along its foot, 2.2..2.4 the other corner
        const nrm = (f, x, d) => { const k = (f(Math.min(XM, x + 0.004)) - f(Math.max(-XM, x - 0.004))) / (Math.min(XM, x + 0.004) - Math.max(-XM, x - 0.004)), l = Math.hypot(k, 1); return [-k / l * d, d / l]; };
        const ring = (s) => {
          if (s <= 1) { const x = XM * Math.sin((s * 2 - 1) * Math.PI / 2); return [x, hi(x), ...nrm(hi, x, 1)]; }
          if (s >= 1.2 && s <= 2.2) { const x = -XM * Math.sin(((s - 1.2) * 2 - 1) * Math.PI / 2); return [x, lo(x), ...nrm(lo, x, -1)]; }
          const e = s < 1.2 ? 1 : -1, f = s < 1.2 ? (s - 1) / 0.2 : (2.4 - s) / 0.2, A = nrm(hi, e * XM, 1), B1 = nrm(lo, e * XM, -1), a0 = Math.atan2(A[1], A[0] * e), a1 = Math.atan2(B1[1], B1[0] * e), a = a0 + (a1 - a0) * f;
          return [e * XM, hi(XM) + (lo(XM) - hi(XM)) * f, Math.cos(a) * e, Math.sin(a)];
        };
        const lipAt = (s, b, o) => { const [x, y, nx, ny] = ring(s), d = 0.052 * (1 - b) + 0.004, w = Math.sin(b * Math.PI / 2) ** 1.5; return front(x + nx * d, y + ny * d, 0.0015 + 0.024 * w + (o || 0)); };
        const SM = 120; add(body, sheetG((a, b) => lipAt(a * 2.4, b), SM, 8), M.paint, 0, 0, 0);
        const sOf = (x) => (Math.asin(clamp(x / XM, -1, 1)) / (Math.PI / 2) + 1) / 2, lay = (x0, x1, n) => [0, 1].map((low) => sheetG((a, b) => lipAt(low ? 1.2 + sOf(-(x0 + (x1 - x0) * a)) : sOf(x0 + (x1 - x0) * a), b, 0.0016), n, 8));
        addM(body, [...lay(0.055, 0.235, 8), ...lay(-0.235, -0.055, 8)], M.stripe, true);
        // (the stripes carry on down the chin)
        const chin = (x0, x1, n) => sheetG((a, b) => { const x = x0 + (x1 - x0) * a; return front(x, 0.162 + (lo(x) - 0.05 - 0.162) * b, 0.0025); }, n, 3);
        addM(body, [chin(0.055, 0.235, 6), chin(-0.235, -0.055, 6)], M.stripe);
        const dark = M.gloss1 || (M.gloss1 = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0c, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.1, side: THREE.DoubleSide }));
        add(body, sheetG((a, b) => { const [x, y, nx, ny] = ring(a * 2.4), d = 0.004 * (1 - b); return front(x + nx * d, y + ny * d, 0.0275 - 0.0245 * b); }, SM, 2), dark, 0, 0, 0);
        const P0 = []; for (let i = 0; i <= 90; i++) { const [x, y] = ring(i / 90 * 2.4); P0.push(front(x, y, 0.0265)); } addM(body, [tubeG0(P0, 0.0055, 6)], dark);
        sheet((a, b) => { const x = (a * 2 - 1) * XM, l = lo(x); return front(x, l + (hi(x) - l) * b, 0.0035); }, 44, 8, M.grille);
        const bar = (y0, h, w) => sheetG((a, b) => { const x = (a * 2 - 1) * w, q = b * Math.PI; return front(x, y0 - 0.018 * (x / XM) ** 2 - Math.cos(q) * h / 2, 0.004 + 0.012 * Math.sin(q)); }, 36, 6);
        addM(body, [bar(0.372, 0.013, 0.52),
          sheetG((a, b) => { const y = 0.284 + 0.172 * a, w = 0.012 + 0.022 * a ** 1.6, q = b * 2 - 1; return front(q * w, y, 0.006 + 0.018 * Math.pow(1 - q ** 4, 0.5)); }, 12, 10)], dark, true); }
      for (const sx of [-1, 1]) {
        // (the lamp: a clear lens over a bright bowl, from a low point by the mouth up over the corner to a point on the fender;
        // the light strip along its top edge, two projectors in dark rings)
        const Z0 = -2.165, ZL = 0.42, f = (z) => clamp((z - Z0) / ZL, 0, 1), mid = (q) => 18.3 - 2.3 * q, wd = (q) => 1.7 * Math.pow(Math.sin(Math.PI * Math.pow(q, 1.1)), 0.7), lo = (z) => mid(f(z)) - wd(f(z)) * 0.95, hi = (z) => mid(f(z)) + wd(f(z)) * 1.1;
        const P1 = (a, b, o) => { const z = Z0 + ZL * a, l = lo(z); return on(z, l + (hi(z) - l) * b, sx, o); };
        sheet((a, b) => P1(a, b, 0.0035), 30, 12, M.lampIn);
        const strip = [], brow = []; for (let i = 0; i <= 20; i++) strip.push(P1(0.06 + 0.88 * i / 20, 0.9, 0.007)); for (let i = 0; i <= 26; i++) brow.push(P1(i / 26, 1, 0.003)); for (let i = 25; i > 0; i--) brow.push(P1(i / 26, 0, 0.003));
        add(body, tubeG0(strip, 0.0048, 6), M.drl, 0, 0, 0, 0, 0, 0, false); seams.push(tubeG0(brow, 0.004, 5));
        for (const [a, b, r] of [[0.34, 0.47, 0.03], [0.55, 0.5, 0.027]]) { const z = Z0 + ZL * a, t = lo(z) + (hi(z) - lo(z)) * b, u = uAt(z, t), p = pt(u, t, sx), n = nm(u, t, sx), h = { p, n: n.clone().lerp(V3(0, 0, -1), 0.35).normalize() }; onSurf(body, new THREE.CylinderGeometry(r * 1.22, r * 1.22, 0.012, 26).rotateX(Math.PI / 2), M.black, h, 0.008); onSurf(body, new THREE.TorusGeometry(r, 0.005, 8, 26), M.chrome, h, 0.015); onSurf(body, new THREE.CircleGeometry(r * 0.94, 24), M.head, h, 0.016); }
      }
      { const q = []; for (let i = 0; i <= 28; i++) { const x = (i / 14 - 1) * 0.555; q.push(front(x, 0.512 - 0.03 * (x / 0.555) ** 2, 0.002)); } seams.push(tubeG0(q, 0.0026, 4)); }        // (the hood's cut over the nose)
      spots(0.6, 0.62, -2.12);
      // the splitter: a carbon blade out past the nose all the way round to the wheels, a dark step under the bumper, the two rods
      // that hold it, an upturned fence at each end
      { const edge = (o) => { const R0 = []; for (let i = 0; i <= 22; i++) { const z = i < 6 ? ZN + 0.04 * (i / 6) ** 2 : ZN + 0.04 + (i - 6) / 16 * 0.56; if (!i) for (const x of [0, 0.15, 0.3, 0.42]) R0.unshift([x, z - o + swp(z, x)]); const x = Wz(z) + o * 0.55; R0.push([x, z - o * Math.sqrt(Math.max(0, 1 - i / 22)) + swp(z, x)]); } return R0; };
        const plan = (o, y0, y1) => { const E = edge(o).sort((p, q) => p[0] - q[0] || p[1] - q[1]), n = E.length - 1, s = new THREE.Shape(); s.moveTo(-E[n][0], -E[n][1]); for (let i = n - 1; i > 0; i--) s.lineTo(-E[i][0], -E[i][1]); for (let i = 0; i <= n; i++) s.lineTo(E[i][0], -E[i][1]); const q = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }); q.rotateX(-Math.PI / 2); return q.translate(0, y0, 0); };
        add(body, plan(0.105, 0.09, 0.104), M.carbonP, 0, 0, 0); add(body, plan(-0.016, 0.1, 0.165), M.black, 0, 0, 0);
        const E = edge(0.105).slice(4), rods = []; for (const sx of [-1, 1]) { const top = front(sx * 0.385, 0.395, 0.012), foot = ZN - 0.09 + swp(ZN, 0.41); rods.push(rodG(V3(sx * 0.41, 0.104, foot), top, 0.0055, 8), new THREE.SphereGeometry(0.01, 10, 8).translate(top.x, top.y, top.z), cylZ(0.012, 0.012, 0.012, 10).rotateX(Math.PI / 2).translate(sx * 0.41, 0.108, foot));
          add(body, sheetG((a, b) => { const k = 12 + a * 10, i = Math.min(21, Math.floor(k)), q = k - i, x = E[i][0] + (E[i + 1][0] - E[i][0]) * q, z = E[i][1] + (E[i + 1][1] - E[i][1]) * q; return V3(sx * (x + 0.012 * b), 0.1 + b * 0.085 * Math.sin(Math.PI * (0.12 + a * 0.6)), z); }, 14, 3), M.carbonP, 0, 0, 0); }
        addM(body, rods, M.alu, true); }
      // two dive planes a side: low at the front, hooking up toward the wheel
      for (const sx of [-1, 1]) for (const [y0, z0, z1, w, r] of [[0.255, -1.985, -1.675, 0.09, 0.085], [0.395, -2.0, -1.68, 0.085, 0.105]]) {
        const pf = (a, b, o) => { const z = z0 + (z1 - z0) * a, y = y0 + r * (0.35 * a + 0.65 * a * a), x = sideX(z, y) - 0.01; return V3(sx * (x + (w * Math.pow(Math.sin(Math.PI * Math.min(1, a * 0.62 + 0.08)), 0.7) + 0.01) * b), y + o + 0.026 * b * b, z + swp(z, x)); };
        addM(body, [sheetG((a, b) => pf(a, b, 0), 16, 5, 1), sheetG((a, b) => pf(a, b, 0.007), 16, 5, 1), sheetG((a, b) => pf(a, 1, 0.007 * b), 16, 1, 1), sheetG((a, b) => pf(1, a, 0.007 * b), 5, 1, 1)], M.carbonP, true); }

      // ---- the hood: a small scoop between the stripes, three slots cut across it either side, each under its own raised lip, the
      // louvred panel over each wheel in the body's color; the clamshell's cut
      { const h = (z, x) => { let u = z; for (let k = 0; k < 6; k++) u = z + bow(u) * (1 - Math.min(1, Math.abs(x) / Wbz(u)) ** 2); return topAt(u, x); };
        const topP = (x, z, o) => V3(x, h(z, x) + o, z);
        const bump = (a, b, o) => { const x = (b * 2 - 1) * (0.105 - 0.05 * a), e = 1 - (b * 2 - 1) ** 2; return topP(x, -1.74 + 0.42 * a, (o || 0) + 0.036 * Math.pow(Math.max(0, e), 0.5) * sm(1, 0.2, a) - 0.0015); };
        add(body, sheetG((a, b) => bump(a, b), 18, 16), M.paint, 0, 0, 0);
        addM(body, [-1, 1].map((sx) => sheetG((a, b) => { const w = 0.105 - 0.05 * a, x = Math.min(1, 0.055 / w); return bump(a, (1 + sx * (x + (1 - x) * b)) / 2, 0.0016); }, 14, 5)), M.stripe);
        sheet((a, b) => { const t = bump(0.0, b), x = t.x; return V3(x, h(-1.74, x) + (t.y - h(-1.74, x)) * a, -1.7405); }, 3, 16, M.vent);
        sheet((a, b) => { const x = (b * 2 - 1) * (0.03 + 0.072 * a); return topP(x, -1.9 + 0.162 * a, 0.0035); }, 10, 6, M.vent);
        const lips = [], lou = [], sx01 = [-1, 1];
        for (const sx of sx01) {
          // (a slot: dark, a finger long, slanting back as it goes out; the lip ahead of it stands up over it like a nostril)
          for (let k = 0; k < 3; k++) { const X = (b) => sx * (0.29 + 0.018 * k + 0.23 * b), Z = (a, b) => -1.6 + 0.19 * k + 0.1 * a * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * b)), 0.6) + 0.085 * b;
            sheet((a, b) => topP(X(b), Z(a, b), 0.0035), 5, 12, M.vent);
            lips.push(sheetG((a, b) => topP(X(b), Z(0, b) - 0.085 + 0.092 * a, 0.001 + 0.021 * a * a * Math.pow(Math.sin(Math.PI * b), 0.55)), 7, 14)); }
          sheet((a, b) => on(-1.3 + 0.36 * a + 0.05 * b, 16.5 + 3.1 * b, sx, 0.0022), 14, 8, M.vent);
          for (let k = 0; k < 9; k++) { const z0 = -1.3 + k * 0.04; lou.push(sheetG((a, b) => on(z0 + 0.037 * a + 0.05 * b, 16.4 + 3.3 * b, sx, 0.0035 + 0.009 * a), 2, 8)); }
          seam(sx, [[-1.6, 13.2], [-1.2, 13.2], [-0.62, 13.6]], 0.003);
        }
        addM(body, lips, M.paint, true); addM(body, lou, M.paint, true); }

      // ---- the side: the vent's blade, the door, its handle, the fuel cap, mirrors, sills, the pipes
      for (const sx of [-1, 1]) {
        seam(sx, [[-0.29, 18.6], [-0.3, 14.5], [-0.36, 11], [-0.4, 7], [-0.36, 5.2], [0.5, 5.2], [0.62, 7], [0.68, 11], [0.67, 15], [0.62, 18.6]], 0.0032);
        seam(sx, [[-0.3, 18.95], [0.9, 18.95]], 0.005); seam(sx, [[1.635, 5.5], [1.66, 10], [1.72, 13]], 0.003); seam(sx, [[1.5, 23.5], [1.8, 22.6], [2.03, 22.4], [2.09, 24], [2.095, 27], [2.095, 31]], 0.003);
        { const u = uAt(0.5, 14.6), h = { p: pt(u, 14.6, sx), n: nm(u, 14.6, sx) }; onSurf(body, rbox(0.15, 0.026, 0.012, 0.005), M.vent, h, 0.003); }
        // (the door mirror: a pod on a thin arm off the door's top)
        // (a half pod, open to the back, the glass set in its mouth)
        const mr = add(body, new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), M.paint, sx * 0.985, 0.955, -0.11); mr.scale.set(0.105, 0.062, 0.12); mr.rotation.y = sx * -0.18;
        add(body, new THREE.CylinderGeometry(1, 1, 0.012, 32).rotateX(Math.PI / 2).scale(0.105, 0.062, 1), M.black, sx * 0.985, 0.955, -0.106, 0, sx * -0.18, 0);
        add(body, new THREE.CircleGeometry(1, 32).scale(0.094, 0.052, 1), M.chrome, sx * 0.985, 0.955, -0.0985, 0, sx * -0.18, 0, false);
        tubeAB(body, V3(sx * 0.82, 0.885, -0.2), V3(sx * 0.93, 0.93, -0.17), 0.014, M.black);
        // (the carbon sill with a winglet up at its back end; the side pipe under it)
        add(body, sheetG((a, b) => { const z = -0.85 + 1.68 * a; return b < 0.5 ? V3(sx * (0.8 + (sideX(z, 0.17) - 0.8 + 0.028) * b * 2), 0.1, z) : V3(sx * (sideX(z, 0.17) + 0.028), 0.1 + (b - 0.5) * 2 * 0.018, z); }, 34, 4), M.carbonP, 0, 0, 0);
        { const ov = (k, o) => { const a = k * Math.PI * 2, y = 0.2 + Math.sin(a) * 0.04, z = 0.64 + Math.cos(a) * 0.075 + (y - 0.2) * 0.5; return V3(sx * (sideX(z, y) + o), y, z); }, c = ov(0, 0).add(ov(0.5, 0)).multiplyScalar(0.5), q = []; for (let i = 0; i <= 28; i++) q.push(ov(i / 28, 0.004));
          sheet((a, b) => ov(b, 0.004).lerp(V3(c.x + sx * 0.006, c.y, c.z), a), 2, 28, M.vent); add(body, tubeG0(q, 0.0065, 6), M.steel, 0, 0, 0, 0, 0, 0, false); }
        P.tips.push(toRoot(V3(sx * 0.98, 0.2, 0.67)));
      }
      { const u = uAt(1.2, 17.2), h = { p: pt(u, 17.2, 1), n: nm(u, 17.2, 1) }; onSurf(body, cylZ(0.062, 0.066, 0.01, 28).scale(1.15, 0.9, 1), M.black, h, 0.002); onSurf(body, new THREE.TorusGeometry(0.05, 0.004, 6, 28), M.steel, h, 0.008); for (let k = 0; k < 6; k++) { const q = cylZ(0.004, 0.004, 0.006, 8).translate(Math.cos(k * 1.047) * 0.056, Math.sin(k * 1.047) * 0.056, 0); onSurf(body, q, M.steel, h, 0.006); } }

      // ---- the tail: the deck's lip over a dark panel with the plate in it, a big honeycomb lamp each end of that wrapping round
      // the corner, the bumper bulging out below with the stripes down it, a slot with the reflectors, the diffuser's deep strakes
      { M.tail.emissiveMap = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#2a0000'; c.fillRect(0, 0, w, h); for (let j = 0; j < 6; j++) for (let i = -1; i < 23; i++) { const x = i * 11.6 + (j & 1 ? 5.8 : 0) + 4, y = j * 11 + 5; c.fillStyle = '#ff5a4a'; c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(x + Math.sin(k * 1.0472) * 5.1, y + Math.cos(k * 1.0472) * 5.4); c.fill(); } });
        M.tail.roughness = 0.12; M.tail.side = THREE.DoubleSide; Object.assign(M.tail, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
        const XE = 0.79, lamp = (a) => { const x = 0.36 + 0.42 * a; return [x, 0.668 + 0.02 * a + 0.03 * a ** 4 + 0.012 * (1 - a) ** 6, 0.8 - 0.012 * a - 0.052 * a ** 3 - 0.02 * (1 - a) ** 6]; };
        const pan = (x) => { const q = Math.abs(x) / XE; return [0.632 + 0.045 * q ** 6, 0.822 - 0.03 * q ** 4]; };
        sheet((a, b) => { const x = (a * 2 - 1) * XE, [l, h] = pan(x); return back(x, l + (h - l) * b, 0.003); }, 60, 6, M.gloss2 || (M.gloss2 = new THREE.MeshPhysicalMaterial(Object.assign({ color: 0x08080a, roughness: 0.3, clearcoat: 0.7 }, onTop))));
        for (const sx of [-1, 1]) {
          add(body, sheetG((a, b) => { const [x, l, h] = lamp(a); return back(sx * x, l + (h - l) * b, 0.01 + 0.014 * Math.sin(Math.PI * b) * Math.min(1, a * 6, (1 - a) * 6)); }, 24, 8), M.tail, 0, 0, 0, 0, 0, 0, false);
          const ring = []; for (let i = 0; i <= 20; i++) { const [x, , h] = lamp(i / 20); ring.push(back(sx * x, h, 0.009)); } for (let i = 20; i >= 0; i--) { const [x, l] = lamp(i / 20); ring.push(back(sx * x, l, 0.009)); } ring.push(ring[0].clone()); add(body, tubeG0(ring, 0.0055, 6), M.black, 0, 0, 0, 0, 0, 0, false);
          // (the gill at the panel's outer end, below the lamp; the slim reversing lamp and reflector in the slot under the bumper)
          sheet((a, b) => back(sx * (0.7 + 0.075 * a), 0.585 + 0.055 * b + 0.02 * a, 0.0045), 5, 4, M.vent);
          sheet((a, b) => back(sx * (0.33 + 0.12 * a), 0.408 + 0.034 * b, 0.02), 5, 2, M.rev2 || (M.rev2 = new THREE.MeshStandardMaterial(Object.assign({ color: 0xe6e8ea, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.15 }, onTop)))); sheet((a, b) => back(sx * (0.455 + 0.17 * a), 0.408 + 0.034 * b - 0.01 * a * b, 0.02), 6, 2, M.lensR);
        }
        // (the bumper: out from the panel's foot, round, and back in to the slot; and the lip along the deck's end)
        const bmp = (x, b, o) => { const q = Math.min(1, Math.abs(x) / 0.8), y0 = 0.452 - 0.02 * q * q, y1 = 0.638 - 0.05 * q ** 6, y = y0 + (y1 - y0) * b, p = back(x, y, o + (0.05 * Math.pow(Math.sin(Math.PI * Math.min(1, b * 0.86 + 0.07)), 0.7)) * (1 - q ** 4) - 0.002); return p; };
        const lip = (x, b, o) => { const m = 1 - (Math.abs(x) / 0.56) ** 3, e = 0.036 * m, q = back(x, 0.84, 0), yT = topAt(2.06, x), P0 = [[2.03, yT + 0.001], [q.z - 0.02 + e * 0.8, yT + 0.013 * m - 0.004 * (1 - m)], [q.z + e + 0.001, yT + 0.004 * m - 0.02 * (1 - m)], [q.z + e * 0.8 + 0.001, yT - 0.026], [q.z + 0.003, 0.835]], k = Math.min(3, Math.floor(b * 4)), f = b * 4 - k; return V3(x, P0[k][1] + (P0[k + 1][1] - P0[k][1]) * f + (k < 2 ? o : 0), P0[k][0] + (P0[k + 1][0] - P0[k][0]) * f + (k >= 2 ? o : 0)); };
        const both = (fn, w, na, nb) => { add(body, sheetG((a, b) => fn((a * 2 - 1) * w, b, 0), na, nb), M.paint, 0, 0, 0); addM(body, [0.055, -0.235].map((x) => sheetG((a, b) => fn(x + 0.18 * a, b, 0.0016), 8, nb)), M.stripe); };
        both(bmp, 0.8, 56, 14); both(lip, 0.56, 52, 8);
        sheet((a, b) => back((a * 2 - 1) * 0.72, 0.368 + b * 0.086, 0.006), 40, 3, M.vent);
        add(body, sheetG((a, b) => { const x = (a * 2 - 1) * 0.3; return back(x, 0.878 + 0.012 * b, 0.0).add(V3(0, 0, 0.034)); }, 10, 1), M.tail, 0, 0, 0, 0, 0, 0, false);
        { const pm = new THREE.MeshStandardMaterial({ roughness: 0.45, map: canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#0b0b0d'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d8dadd'; c.lineWidth = 7; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#eceef0'; c.font = 'bold 66px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('VIPER', w / 2, h / 2 + 4, w - 36); }) });
          add(body, rbox(0.33, 0.155, 0.014, 0.006), M.black, 0, 0.727, ZT + 0.01, 0, 0, 0, false); add(body, new THREE.PlaneGeometry(0.305, 0.135), pm, 0, 0.727, ZT + 0.0185, 0, 0, 0, false); }
        // (the diffuser: its floor sweeping up to the slot, a wall each side, six deep strakes with rounded ends)
        add(body, sheetG((a, b) => { const x = (b * 2 - 1) * 0.72; return V3(x, 0.115 + 0.25 * a ** 1.4, 1.62 + (back(x, 0.37, 0).z - 1.62) * a); }, 10, 16, 2), M.carbonP, 0, 0, 0);
        const df = []; for (const [x, d] of [[0.13, 0], [0.38, 0], [0.6, 0], [0.735, 1]]) for (const sx of [-1, 1]) { const z = back(x, 0.37, 0).z, s = new THREE.Shape(); s.moveTo(d ? 1.66 : 1.6, 0.095); s.lineTo(z - 0.06, 0.112); s.quadraticCurveTo(z + 0.035, 0.125, z + 0.05, 0.21); s.quadraticCurveTo(z + 0.052, 0.31, z + 0.004, 0.375); s.lineTo(z - 0.08, 0.36); s.lineTo(1.66, 0.13); s.closePath(); const q = new THREE.ExtrudeGeometry(s, { depth: 0.009, bevelEnabled: false, curveSegments: 8 }); q.rotateY(-Math.PI / 2); df.push(q.translate(sx * x + 0.0045, 0, 0)); }
        df.push(sheetG((a, b) => { const x = (a * 2 - 1) * 0.735, z = back(x, 0.37, 0).z; return V3(x, 0.118 + 0.012 * b, z - 0.12 + 0.07 * b); }, 24, 1)); for (const q of df) add(body, q, M.carbonP, 0, 0, 0); }

      // ---- the wing, in the body's color: one blade bowed up over its middle, a flap behind it, end plates raked back and hanging
      // below it, on a pair of black struts each side
      { const YW = 1.2, arc = (x) => 0.062 * (1 - (x / 0.9) ** 2), foil = (c, th, cam, y0, z0, rx, gap) => { const up = [], dn = []; for (let i = 0; i <= 14; i++) { const x = (1 - Math.cos(i / 14 * Math.PI)) / 2, t = 5 * th * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4), m = -cam * 4 * x * (1 - x); up.push([x * c, (m + t) * c]); dn.push([x * c, (m - t) * c]); }
          const P0 = up.concat(dn.reverse()), cs = Math.cos(rx), sn = Math.sin(rx); return sheetG((a, b) => { const x = (a * 2 - 1) * 0.905, i = Math.min(P0.length - 1, Math.round(b * (P0.length - 1))), [z, y] = P0[i]; return V3(x, y0 + arc(x) + y * cs - z * sn, z0 + z * cs + y * sn); }, 30, P0.length - 1); };
        M.paint.side = THREE.DoubleSide;
        addM(body, [foil(0.31, 0.1, 0.05, YW, 1.95, -0.08), foil(0.11, 0.11, 0.07, YW + 0.036, 2.245, -0.42)], M.paint, true);
        const ep = new THREE.Shape(); ep.moveTo(1.9, YW + 0.02); ep.lineTo(2.36, YW + 0.105); ep.quadraticCurveTo(2.392, YW + 0.106, 2.396, YW + 0.07); ep.lineTo(2.4, YW - 0.12); ep.quadraticCurveTo(2.4, YW - 0.16, 2.36, YW - 0.158); ep.lineTo(2.2, YW - 0.14); ep.quadraticCurveTo(2.05, YW - 0.06, 1.9, YW - 0.025); ep.closePath();
        for (const sx of [-1, 1]) add(body, slab(ep, sx * 0.915 - 0.008, sx * 0.915 + 0.008, 0.003), M.paint, 0, 0, 0);
        const st = []; for (const sx of [-1, 1]) { for (const [z0, z1] of [[1.76, 2.0], [1.98, 2.13]]) { const s = new THREE.Shape(); s.moveTo(z0, 0.92); s.lineTo(z0 + 0.07, 0.92); s.quadraticCurveTo((z0 + z1) / 2 + 0.05, 1.08, z1 + 0.045, YW + 0.03); s.lineTo(z1 - 0.01, YW + 0.03); s.quadraticCurveTo((z0 + z1) / 2 - 0.02, 1.08, z0, 0.92); st.push(slab(s, sx * 0.4 - 0.007, sx * 0.4 + 0.007, 0.002)); }
          st.push(rbox(0.05, 0.012, 0.36, 0.004).translate(sx * 0.4, topAt(1.9, 0.4) + 0.004, 1.9)); } addM(body, st, M.black, true); }

      // ---- the glass's trim, the wipers, the seams
      for (const sx of [-1, 1]) { seam(sx, [[-0.24, 23.05], [0.55, 23.05]], 0.005); }
      wiperG0: { const w = (x0, x1) => { const q = []; for (let i = 0; i <= 8; i++) { const x = x0 + (x1 - x0) * i / 8, z = UW + 0.035 + 0.045 * i / 8, zz = z - bow(z) * (1 - (Math.abs(x) / Wbz(z)) ** 2); q.push(V3(x, topAt(z, x) + 0.012, zz)); } return tubeG0(q, 0.006, 5); }; addM(body, [w(-0.55, 0.06), w(0.0, 0.58)], M.black); break wiperG0; }
      addM(body, seams, M.seam);

      // ---- inside: the floor, the firewall, the tub, black buckets with red middles, the dash and console
      const ti = [], bi = [], ri = [], ai = [];
      ti.push(rbox(1.7, 0.02, 1.7, 0.006).translate(0, 0.17, 0.1), rbox(1.5, 0.62, 0.02, 0.006).translate(0, 0.48, -0.7), mvG(rbox(1.5, 0.68, 0.03, 0.01), 0, 0.52, 0.86, 0.2, 0, 0), rbox(1.3, 0.02, 0.62, 0.006).translate(0, 0.86, 1.16));
      ti.push(sheetG((a, b) => V3((b * 2 - 1) * (0.72 - 0.06 * a), 0.872 - 0.03 * (b * 2 - 1) ** 2 - 0.035 * a, UW - 0.27 * (1 - (b * 2 - 1) ** 2) + (0.24 + 0.27 * (1 - (b * 2 - 1) ** 2)) * a), 6, 12), rbox(1.38, 0.17, 0.12, 0.05).translate(0, 0.775, -0.12), rbox(0.24, 0.3, 1.1, 0.05).translate(0, 0.36, 0.28), mvG(rbox(0.25, 0.3, 0.1, 0.03), 0, 0.6, -0.09, -0.25, 0, 0));
      for (const sx of [-1, 1]) ti.push(sheetG((a, b) => { const z = -0.34 + 1.2 * a; return V3(sx * (sideX(z, 0.3 + 0.45 * b) - 0.115), 0.18 + 0.655 * b, z); }, 12, 6), rbox(0.09, 0.05, 0.34, 0.02).translate(sx * 0.74, 0.62, 0.22));
      for (const sx of [-1, 1]) { const X = sx * 0.36, S = (q) => mvG(q, X, 0.6, 0.62, 0.32, 0, 0);
        bi.push(rbox(0.44, 0.1, 0.48, 0.04).translate(X, 0.24, 0.34), S(rbox(0.42, 0.62, 0.1, 0.045)), S(rbox(0.25, 0.2, 0.09, 0.04).translate(0, 0.37, 0.01))); ri.push(rbox(0.24, 0.02, 0.38, 0.008).translate(X, 0.29, 0.32), S(rbox(0.23, 0.44, 0.02, 0.008).translate(0, -0.03, -0.05)));
        for (const d of [-0.18, 0.18]) { bi.push(rbox(0.08, 0.12, 0.44, 0.035).translate(X + d, 0.29, 0.34), S(rbox(0.08, 0.46, 0.14, 0.035).translate(d, -0.04, -0.045))); } }
      ai.push(rodG(V3(0, 0.5, 0.14), V3(0, 0.63, 0.11), 0.008, 8), new THREE.SphereGeometry(0.026, 14, 10).translate(0, 0.645, 0.107)); bi.push(new THREE.CylinderGeometry(0.02, 0.055, 0.09, 14).translate(0, 0.54, 0.135), rodG(V3(0.07, 0.5, 0.36), V3(0.07, 0.56, 0.2), 0.013, 8), rodG(V3(-0.36, 0.73, -0.16), V3(-0.36, 0.75, -0.02), 0.028, 12), mvG(rbox(0.32, 0.02, 0.13, 0.008), -0.36, 0.905, -0.11, 0.05, 0, 0));
      for (const x of [-0.62, -0.1, 0.1, 0.62]) ai.push(new THREE.TorusGeometry(0.035, 0.005, 6, 22).translate(x, 0.785, -0.056)); for (const x of [-0.05, 0, 0.05]) ai.push(cylZ(0.015, 0.017, 0.02, 14).translate(x, 0.64, -0.03));
      for (const x of [-0.46, -0.38, -0.3]) ai.push(mvG(rbox(0.05, 0.07, 0.012, 0.004), x, 0.28, -0.52, -0.35, 0, 0));
      addM(body, ti, M.trimIn); addM(body, bi, M.black); addM(body, ri, M.redIn); addM(body, ai, M.alu);
      add(body, new THREE.PlaneGeometry(0.17, 0.1), new THREE.MeshStandardMaterial({ color: 0x0a1c2c, emissive: 0x16324a, emissiveIntensity: 0.6, roughness: 0.15 }), 0, 0.735, -0.052, -0.12, 0, 0, false);
      { const y = topAt(UH - 0.02, 0); add(body, rbox(0.22, 0.055, 0.024, 0.01), M.black, 0, y - 0.075, 0.03, 0.1, 0, 0); add(body, new THREE.PlaneGeometry(0.2, 0.042), M.chrome, 0, y - 0.0765, 0.0428, 0.1, 0, 0, false); tubeAB(body, V3(0, y - 0.012, UH - 0.15), V3(0, y - 0.06, 0.02), 0.006, M.black); }
      SW = steering(V3(-0.36, 0.755, 0.02), 0.38, 0.178);
      cluster = { parent: body, pos: V3(-0.36, 0.85, -0.04), rot: -0.25, w: 0.25, h: 0.092 };
      driver = person({ hip: V3(-0.36, 0.27, 0.42), lean: 0.36, hands: [V3(-0.5, 0.78, 0.04), V3(-0.22, 0.78, 0.04)], knee: { dx: 0.1, y: 0.5, z: -0.04 }, foot: { dx: 0.09, y: 0.25, z: -0.44 }, helmet: true });
      addM(driver, beltsG(V3(-0.36, 0.23, 0.42), 0.4), M.black);
      P.hideCockpit.push(driver); P.repaint(paintHex);
    };

    // ---------------------------------------------------------------- Plymouth Superbird (1970)
    // The Road Runner with the aero package, to its real dimensions (5.62 m long, 1.94 m wide, 1.33 m to the roof, the
    // wing's top at 1.56 m, a 2.95 m wheelbase): the long nose cone - its top running down from the cowl in one line, a
    // raked face with the two black headlamp doors and the Plymouth badge on the left one, the parking lamps in the slot
    // under it, the chin - the hood with its power bulge and pins, the reverse scoops on the fender tops, one crease the
    // length of the side, the fuselage sides, the quarter's dummy scoop; the hardtop's chrome-framed glass, the flush back
    // window, the black vinyl top over the roof and the sails; the wing on its two swept uprights at the quarters' tops with
    // the Road Runner on them, PLYMOUTH in script down the quarters; the tail - two louvred lamps a side and the spaced
    // letters across the panel over a slim chrome bumper; a white interior; Rallye wheels on F70-14s
    B.superbird = () => {
      WF = 0.21; WR = 0.21;
      wheelStyle = { rim: 'rallye', rimR: 0.19, tread: 'road' };
      M.paint.side = THREE.DoubleSide; M.paint.metalness = 0.12; M.paint.roughness = 0.24; M.paint.clearcoat = 1;
      M.vinyl = new THREE.MeshStandardMaterial({ color: 0x0d0d0f, roughness: 0.66, metalness: 0.04, side: THREE.DoubleSide });
      M.whiteIn = new THREE.MeshStandardMaterial({ color: 0xd9d5ca, roughness: 0.55, side: THREE.DoubleSide });
      M.chromeD = M.chromeD || Object.assign(M.chrome.clone(), { side: THREE.DoubleSide });
      M.seam = new THREE.MeshStandardMaterial({ color: 0x060606, roughness: 0.6 });
      M.linerB = Object.assign(M.black.clone(), { side: THREE.DoubleSide });
      M.tint.color.setHex(0x1a2026);
      const ZN = -2.93, ZT = 2.68, ZW = -0.82, ZH = -0.16, ZB0 = 0.5, ZB1 = 1.38, ZHF = -2.02;
      const sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
      const Wz = ctbl([[ZN, 0.6], [-2.915, 0.632], [-2.895, 0.648], [-2.85, 0.668], [-2.7, 0.7], [-2.5, 0.75], [-2.2, 0.83], [-1.95, 0.895], [-1.7, 0.935], [-1.4, 0.952], [-1.0, 0.956],
        [-0.4, 0.95], [0.4, 0.95], [0.9, 0.958], [1.4, 0.968], [2.0, 0.966], [2.4, 0.955], [2.58, 0.935], [ZT, 0.9]]);
      const yBase = ctbl([[ZN, 0.245], [-2.915, 0.222], [-2.89, 0.21], [-2.8, 0.205], [-2.5, 0.21], [-2.1, 0.22], [-1.95, 0.225], [2.2, 0.225], [2.45, 0.3], [ZT, 0.38]]);
      const yBz = (z) => { let y = yBase(z); for (const [zc, rA] of [[zF, 0.425], [zR, 0.41]]) { const d = Math.abs(z - zc); if (d < rA) y = Math.max(y, RF + Math.sqrt(rA * rA - d * d) * 0.97); } return y; };
      const ySh = ctbl([[ZN, 0.33], [-2.88, 0.36], [-2.8, 0.43], [-2.7, 0.51], [-2.6, 0.58], [-2.4, 0.66], [-2.1, 0.74], [-1.8, 0.8], [-1.4, 0.845], [-0.8, 0.885], [0, 0.903], [1.0, 0.913],
        [1.8, 0.922], [2.45, 0.922], [2.6, 0.915], [ZT, 0.902]]);
      // (the top's centre line: the nose and hood, the windshield, the roof, the flush back window, the deck)
      const yT = ctbl([[ZN, 0.39], [-2.915, 0.4], [-2.88, 0.43], [-2.8, 0.515], [-2.7, 0.612], [-2.64, 0.655], [-2.6, 0.68], [-2.5, 0.706], [-2.1, 0.795], [-1.7, 0.862], [-1.2, 0.912], [ZW, 0.942],
        [-0.66, 1.03], [-0.46, 1.14], [-0.28, 1.238], [ZH, 1.287], [0.05, 1.318], [0.3, 1.327], [ZB0, 1.31], [0.75, 1.236], [1.0, 1.162], [1.2, 1.098], [ZB1, 1.046],
        [1.8, 1.036], [2.3, 1.026], [2.55, 1.012], [2.64, 0.992], [ZT, 0.958]]);
      const WtT = ctbl([[ZN, 0.46], [-2.6, 0.6], [-2.2, 0.72], [ZW, 0.72], [ZH, 0.64], [0.3, 0.62], [ZB0, 0.63], [ZB1, 0.7], [2.2, 0.76], [ZT, 0.72]]);
      const bulge = (z) => z < ZW ? 0.022 * sm((z - ZHF - 0.05) / 0.3) : 0;                       // the hood's power bulge
      // the section at z, right half, 20 points: underbody 0-3, the tuck under 4, the side 5-9, the crease 10-11, the
      // shoulder 12, 13 the belt (the fender's top edge), 14-16 the glass up to the roof's edge (the fender tops, the
      // sails), 17-19 the roof (the hood, the windshield, the back window, the deck)
      const section = (z) => {
        const W = Wz(z), yb = yBz(z), ysh = Math.max(ySh(z), yb + 0.09), ycr = ysh - 0.022, ybe = ysh + 0.022;
        const yt = Math.max(yT(z), ybe + 0.035), Wt = Math.min(WtT(z), W * 0.78), Wb = W - (z > ZW && z < ZB1 ? 0.1 : 0.08), bu = bulge(z);
        const hip = 0.02 * sm((z - 0.7) / 0.5) * sm((2.4 - z) / 0.4);
        const P = [[0, yb], [W * 0.55, yb], [W - 0.1, yb], [W - 0.05, yb + 0.018], [W - 0.022, yb + 0.055]];
        for (let k = 1; k <= 5; k++) { const t = k / 5; P.push([W - 0.022 * (1 - t) + (0.02 + hip) * Math.sin(Math.PI * t * 0.85), yb + 0.055 + (ycr - yb - 0.055) * t]); }
        P.push([W + 0.004, ycr + 0.006], [W - 0.006, ycr + 0.017], [W - 0.032, ysh + 0.013], [Wb, ybe]);
        for (let k = 1; k <= 2; k++) { const t = k / 3; P.push([Wb + (Wt - Wb) * Math.pow(t, 0.9), ybe + (yt - 0.025 - ybe) * (1 - Math.pow(1 - t, 1.6))]); }
        P.push([Wt, yt - 0.025], [Wt - 0.07, yt - 0.007], [Wt * 0.45, yt - 0.001 + bu * 0.8], [0, yt + bu]);
        return P;
      };
      const ST = stationsOf(ZN, ZT, 0.04, [-2.925, -2.92, -2.915, -2.91, -2.905, -2.9, ...Array.from({ length: 45 }, (_, i) => +(-2.89 + i * 0.02).toFixed(3)), ZW, ZW + 0.02, ZH, ZB0, ZB1, ZHF,
        zF - 0.425, zF + 0.425, zR - 0.41, zR + 0.41, 2.6, 2.64, 2.66]);
      const g = carBody({
        stations: ST, section,
        mat: (b, z) => {
          if (b <= 1) return 2;                                                   // underbody
          if (b <= 12) return 0;                                                  // the sides, the crease, the shoulder
          if (z < ZW || z > ZB1) return 0;                                        // the hood, the deck
          if (b <= 15) return 1;                                                  // the side glass (the pillars are laid over it)
          if (b === 16) return z < ZH ? 0 : 4;                                    // the A-pillar / the vinyl's edge
          return z < ZH ? 3 : z < ZB0 ? 4 : 3;                                    // windshield / the vinyl roof / the back window
        },
      });
      add(body, g, [M.paint, M.tint, M.black, M.glass, M.vinyl], 0, 0, 0);
      // (a point on the skin at z, t round the section, side sx; the outward normal; a line along the skin; a patch of skin
      // between z0(t) and z1(t) for t0..t1 - the pillars; the height of the top at (z, |x|); the side's x at (z, y))
      const surf0 = (z, t, sx) => { const P = section(z), i = Math.max(0, Math.min(P.length - 2, Math.floor(t))), f = t - i; return V3(sx * (P[i][0] + (P[i + 1][0] - P[i][0]) * f), P[i][1] + (P[i + 1][1] - P[i][1]) * f, z); };
      const surfN = (z, t, sx) => {
        const p = surf0(z, t, sx), dz = surf0(z + 0.01, t, sx).sub(p), dt = surf0(z, t + 0.05, sx).sub(p);
        return (sx > 0 ? new THREE.Vector3().crossVectors(dt, dz) : new THREE.Vector3().crossVectors(dz, dt)).normalize();
      };
      const onSkin = (z, t, sx, off) => surf0(z, t, sx).addScaledVector(surfN(z, t, sx), off);
      const seamAlong = (sx, pts, r, mat) => {
        const Pp = (mat ? pts : fineLn(pts)).map(([z, t]) => onSkin(z, t, sx, mat ? 0.0015 : 0.0022));
        add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Pp), Pp.length * (mat ? 4 : 2), r || 0.0035, 5, false), mat || M.seam, 0, 0, 0, 0, 0, 0, false);
      };
      const patch = (sx, t0, t1, z0, z1, mat, off) => {
        const nt = 8, nz = 24, pos = [], idx = [];
        for (let i = 0; i <= nt; i++) { const t = t0 + (t1 - t0) * i / nt; for (let j = 0; j <= nz; j++) { const p = onSkin(z0(t) + (z1(t) - z0(t)) * j / nz, t, sx, off || 0.002); pos.push(p.x, p.y, p.z); } }
        for (let i = 0; i < nt; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + 1, c = a + nz + 1, d = c + 1; if (sx > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
        const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setIndex(idx); pg.computeVertexNormals();
        add(body, pg, mat, 0, 0, 0, 0, 0, 0, false);
      };
      const topY = (z, x) => { const P = section(z); x = Math.abs(x); for (let i = 12; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if (x <= a[0] && x >= b[0]) return a[1] + (b[1] - a[1]) * (a[0] - x) / Math.max(1e-6, a[0] - b[0]); } return P[P.length - 1][1]; };
      const sideX = (z, y) => { const P = section(z); for (let i = 2; i < 12; i++) { const a = P[i], b = P[i + 1]; if (y >= a[1] && y <= b[1]) return a[0] + (b[0] - a[0]) * (y - a[1]) / Math.max(1e-6, b[1] - a[1]); } return y < P[2][1] ? P[2][0] : P[12][0]; };
      // ---- the vinyl sails over the glass, from the quarter window's curved back edge to the deck; the chrome round the
      // glass, the drip rail, the post between the door and quarter glass (band 16 ahead of the roof is the A-pillar)
      const cEdge = (t) => 0.8 - 0.36 * Math.pow(clamp((t - 13) / 3, 0, 1), 1.25);
      for (const sx of [-1, 1]) {
        patch(sx, 12.95, 16.02, cEdge, () => ZB1 + 0.01, M.vinyl, 0.004);
        seamAlong(sx, [13.03, 13.6, 14.3, 15.0, 15.6, 15.97].map((t) => [cEdge(t), t]), 0.0065, M.chrome);
        seamAlong(sx, Array.from({ length: 16 }, (_, i) => [ZW + 0.02 + i * (cEdge(13) - ZW - 0.02) / 15, 13.03]), 0.006, M.chrome);
        seamAlong(sx, Array.from({ length: 22 }, (_, i) => [ZW + 0.02 + i * (ZB1 - 0.02 - ZW) / 21, 16.0]), 0.007, M.chrome);
        seamAlong(sx, [[0.22, 13.05], [0.21, 14.5], [0.2, 15.95]], 0.008, M.chrome);
        // (the windshield's and the back window's chrome)
        seamAlong(sx, Array.from({ length: 10 }, (_, i) => [ZW + 0.01 + i * (ZH - ZW - 0.02) / 9, 17.04]), 0.008, M.chrome);
        seamAlong(sx, Array.from({ length: 12 }, (_, i) => [ZB0 + 0.01 + i * (ZB1 - ZB0 - 0.02) / 11, 17.04]), 0.008, M.chrome);
        for (const z of [ZW + 0.012, ZH - 0.01, ZB0 + 0.012, ZB1 - 0.012]) seamAlong(sx, [[z, 17.0], [z, 18.0], [z, 19.0]], 0.008, M.chrome);
        // the vinyl's chrome edge down the sail to the belt
        seamAlong(sx, Array.from({ length: 6 }, (_, i) => [ZB1 - 0.005, 13.0 + i * 0.6]), 0.005, M.chrome);
      }
      // wheel-arch liners
      for (const [z, rA] of [[zF, 0.425], [zR, 0.41]]) for (const sx of [-1, 1]) {
        const lg = new THREE.CylinderGeometry(rA - 0.015, rA - 0.015, 0.4, 28, 1, true, 0, Math.PI); lg.rotateZ(Math.PI / 2);
        add(body, lg, M.linerB, sx * (Wz(z) - 0.23), RF, z, 0, 0, 0, false);
      }
      // ---- the nose: the face - the top falling steeply over the last 30 cm - with the two black headlamp doors laid on it,
      // their outer edges following the face's rounded corners, the body color between them, the Plymouth badge on the left
      // one; below them the short upright front with the slot and its parking lamps at the ends; the headlamps behind the doors
      const topN = (z, x) => { const y0 = topY(z, x), d = 0.004, ya = topY(z + d, x), yb2 = topY(z, x + d); return [y0, new THREE.Vector3(-(yb2 - y0) / d, 1, -(ya - y0) / d).normalize()]; };
      const ZD0 = -2.912, ZD1 = -2.655, HY = topY(ZD1, 0.3), hinge = V3(0, HY, ZD1);
      M.doorB = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0b, roughness: 0.55, metalness: 0.05, clearcoat: 0.25, clearcoatRoughness: 0.45, side: THREE.DoubleSide });
      const doors = [], lamps = new THREE.Group(); lamps.visible = false; body.add(lamps);
      for (const sx of [-1, 1]) {
        // (the door: a skin over the face from its bottom edge up to the hinge along its top, the outer corners rounded to
        // the face's; it swings up on that hinge with the lights - the pocket under it and the lamps in it then show)
        const doorGeo = (off) => {
          const nu = 18, nv = 14, pos = [], idx = [];
          for (let i = 0; i <= nv; i++) {
            const v = i / nv, z = ZD0 + (ZD1 - ZD0) * v, xo = Math.min(0.64, Wz(z) - 0.075), r = 0.05, cv = Math.min(v, 1 - v) * (ZD1 - ZD0);
            const xr = xo - (cv < r ? r - Math.sqrt(Math.max(0, r * r - (r - cv) * (r - cv))) : 0), xi = 0.042 + (cv < 0.02 ? 0.02 - Math.sqrt(Math.max(0, 0.0004 - (0.02 - cv) * (0.02 - cv))) : 0);
            for (let j = 0; j <= nu; j++) { const x = xi + (xr - xi) * j / nu, [y, n] = topN(z, x); pos.push(sx * (x + n.x * off), y + n.y * off - HY, z + n.z * off - ZD1); }
          }
          for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * (nu + 1) + j, b = a + 1, c = a + nu + 1, d = c + 1; if (sx > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
          const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); dg.setIndex(idx); dg.computeVertexNormals(); return dg;
        };
        const door = new THREE.Group(); door.position.copy(hinge); body.add(door); doors.push(door);
        add(door, doorGeo(0.009), M.doorB, 0, 0, 0, 0, 0, 0, false);
        add(lamps, doorGeo(0.005), M.linerB, hinge.x, hinge.y, hinge.z, 0, 0, 0, false);
        // two 5 3/4 in lamps a side, sunk in the pocket: a black can, the chrome ring, the reflector, the lens
        for (const lx of [0.2, 0.46]) {
          // (each lamp set in the face, standing out of it a little: aimed halfway between the face's normal and ahead)
          const lz = -2.79, [ly, n] = topN(lz, lx), nn = V3(sx * n.x, n.y, n.z), lg = new THREE.Group();
          lg.position.set(sx * lx, ly, lz).addScaledVector(nn, 0.014); lg.quaternion.setFromUnitVectors(V3(0, 0, -1), nn.clone().multiplyScalar(0.55).add(V3(0, 0, -0.45)).normalize()); lamps.add(lg);
          add(lg, cylZ(0.078, 0.078, 0.08, 28, true), M.linerB, 0, 0, 0.03, 0, 0, 0, false);
          add(lg, new THREE.TorusGeometry(0.076, 0.009, 10, 32), M.chrome, 0, 0, -0.012, 0, 0, 0, false);
          add(lg, latheGeo([[0.004, 0.035], [0.03, 0.031], [0.055, 0.02], [0.072, 0]]).rotateX(Math.PI / 2), M.chromeD, 0, 0, -0.006, 0, 0, 0, false);
          add(lg, new THREE.SphereGeometry(0.071, 28, 8, 0, Math.PI * 2, 0, 0.5).rotateX(-Math.PI / 2), M.head, 0, 0, 0.055, 0, 0, 0, false);
        }
      }
      // (the doors' vacuum motors: ~0.6 s up or down, timed off the clock - setLights runs every frame)
      let doorF = 0, doorT = null;
      P.lampDoors = (on) => {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now(), dt = doorT === null ? 0 : Math.min(0.1, (now - doorT) / 1000); doorT = now;
        doorF = clamp(doorF + (on ? dt : -dt) / 0.6, 0, 1);
        const e = doorF * doorF * (3 - 2 * doorF); for (const d of doors) d.rotation.x = 1.2 * e;
        lamps.visible = doorF > 0.3;
      };
      for (const sx of [-1, 1]) {
        // the slot under the doors and its parking lamps
        const sl = new THREE.Shape(); rrPath(sl, sx > 0 ? 0 : -0.56, 0.262, sx > 0 ? 0.56 : 0, 0.33, 0.018);
        add(body, new THREE.ShapeGeometry(sl, 6), M.linerB, 0, 0, ZN - 0.003, 0, 0, 0, false);
        add(body, rbox(0.11, 0.045, 0.012, 0.01), M.amber, sx * 0.48, 0.296, ZN - 0.004, 0, 0, 0, false);
      }
      { const ex = -0.3, ez = -2.83, [ey, n] = topN(ez, -ex), em = new THREE.Group(); em.position.set(ex, ey + 0.008 - HY, ez - ZD1); em.quaternion.setFromUnitVectors(V3(0, 0, -1), V3(-n.x, n.y, n.z)); doors[0].add(em);
        add(em, new THREE.TorusGeometry(0.034, 0.006, 8, 28), M.chrome, 0, 0, 0, 0, 0, 0, false);
        add(em, new THREE.CircleGeometry(0.032, 24), M.alu, 0, 0, -0.001, 0, Math.PI, 0, false);
        add(em, new THREE.BoxGeometry(0.044, 0.008, 0.004), M.black, 0, 0, -0.003, 0, 0, 0.5, false); }
      spots(0.33, 0.52, -2.84);
      // ---- the hood: its shut lines, the nose cone's joint across the top and down the fenders ahead of the wheels, the two
      // hood pins; the reverse scoops on the fenders over the front wheels; the wipers; the aerial on the right fender
      for (const sx of [-1, 1]) {
        seamAlong(sx, Array.from({ length: 10 }, (_, i) => [ZHF + i * (ZW - 0.02 - ZHF) / 9, 16.45]));
        seamAlong(sx, [[ZHF, 16.45], [ZHF, 16.8], [ZHF, 17.0], [ZHF, 17.4], [ZHF, 18.0], [ZHF, 18.4], [ZHF, 19]]);
        seamAlong(sx, [[ZHF - 0.06, 19], [ZHF - 0.06, 18.0], [ZHF - 0.06, 17.4], [ZHF - 0.06, 17.0], [ZHF - 0.06, 16.5], [ZHF - 0.06, 16.1], [ZHF - 0.06, 15.9], [ZHF - 0.06, 15.4], [ZHF - 0.06, 15.0], [ZHF - 0.06, 14.0], [ZHF - 0.06, 13.2], [ZHF - 0.062, 12.4], [ZHF - 0.058, 10.0], [ZHF + 0.02, 7.0], [zF - 0.43, 4.6]]);
        seamAlong(sx, [[ZW - 0.02, 16.45], [ZW - 0.02, 16.8], [ZW - 0.02, 17.0], [ZW - 0.02, 17.4], [ZW - 0.02, 18.0], [ZW - 0.02, 18.4], [ZW - 0.02, 19]]);
        const px = sx * 0.55, pz = ZHF + 0.05, py = topY(pz, px);
        add(body, cylZ(0.016, 0.016, 0.008, 16).rotateX(Math.PI / 2), M.chrome, px, py + 0.003, pz);
        // (its lanyard, looped on the hood to a screw)
        addM(body, [bentG([V3(px, py + 0.007, pz), ...[[0.035, 0.05], [0.015, 0.11], [-0.04, 0.12]].map(([a, d]) => V3(px - sx * a, topY(pz + d, px - sx * a) + 0.0035, pz + d))], 0.0024, 5), cylZ(0.007, 0.007, 0.006, 10).rotateX(Math.PI / 2).translate(px + sx * 0.04, topY(pz + 0.12, px + sx * 0.04) + 0.002, pz + 0.12)], M.chrome);
        // (the scoop: a half-teardrop on the fender's top, open at the back)
        const sx0 = sx * 0.8, sz = -1.2, syb = topY(sz, sx0);
        const sc = new THREE.SphereGeometry(1, 20, 10, Math.PI, Math.PI, 0, Math.PI / 2); sc.scale(0.085, 0.068, 0.38);
        const scm = add(body, sc, M.paint, sx0, syb - 0.004, sz); scm.rotation.x = -0.09;
        const op = new THREE.CircleGeometry(1, 16, 0, Math.PI); op.scale(0.078, 0.06, 1);
        const opm = add(body, op, M.linerB, sx0, syb - 0.002, sz + 0.002, 0, 0, 0, false); opm.rotation.x = -0.09;
      }
      { const az = ZW - 0.12, ax = 0.84, ay = topY(az, ax);
        tubeAB(body, V3(ax, ay, az), V3(ax, ay + 0.85, az + 0.1), 0.0028, M.chrome, 5); add(body, new THREE.SphereGeometry(0.006, 8, 6), M.chrome, ax, ay + 0.85, az + 0.1); }
      // ---- the sides: the doors' shut lines and handles, the quarter's dummy scoop, the side markers, the driver's mirror
      for (const sx of [-1, 1]) {
        for (const z of [ZW + 0.02, 0.4]) seamAlong(sx, [[z, 4.3], [z, 6.5], [z, 9.5], [z, 12.4]]);
        seamAlong(sx, [[ZW + 0.02, 4.3], [-0.2, 4.3], [0.4, 4.3]]);
        { const p = surf0(0.3, 10.4, sx); add(body, rbox(0.02, 0.024, 0.12, 0.008), M.chrome, p.x + sx * 0.008, p.y - 0.02, 0.3); }
        { const y = 0.76, x = sideX(0.6, y); add(body, rbox(0.03, 0.17, 0.075, 0.012), M.paint, sx * (x - 0.002), y, 0.6); add(body, rbox(0.01, 0.13, 0.04, 0.006), M.linerB, sx * (x + 0.012), y, 0.605, 0, 0, 0, false); }
        add(body, rbox(0.012, 0.03, 0.1, 0.006), M.amber, sx * (sideX(-2.2, 0.47) + 0.004), 0.47, -2.2, 0, 0, 0, false);
        add(body, rbox(0.012, 0.035, 0.1, 0.006), M.tail, sx * (sideX(2.42, 0.56) + 0.004), 0.56, 2.42, 0, 0, 0, false);
      }
      { const mz = -0.62, by = ySh(mz) + 0.07, mx = -(Wz(mz) - 0.07);
        tubeAB(body, V3(mx, by - 0.04, mz), V3(mx - 0.05, by + 0.03, mz + 0.01), 0.009, M.chrome);
        const mh = new THREE.Group(); mh.position.set(mx - 0.07, by + 0.05, mz + 0.02); mh.rotation.y = 0.12; body.add(mh);
        add(mh, rbox(0.13, 0.075, 0.05, 0.025), M.chrome, 0, 0, 0);
        add(mh, new THREE.PlaneGeometry(0.115, 0.06), M.glass, 0, 0, 0.026, 0, 0, 0, false); }
      // ---- the decals: PLYMOUTH in script down each quarter (white on the oranges and reds, black on the rest) - laid on
      // the skin - and the Road Runner in a ring on the uprights' outer faces
      const scriptTex = canvasTex(1024, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineWidth = 12; c.lineJoin = 'round';
        c.font = 'italic bold 196px "Brush Script MT", "Segoe Script", "Lucida Handwriting", "URW Chancery L", cursive';
        c.textBaseline = 'alphabetic'; c.textAlign = 'center';
        c.save(); c.translate(w / 2, h * 0.7); c.transform(1, 0, -0.12, 1, 0, 0); c.strokeText('Plymouth', 0, 0); c.fillText('Plymouth', 0, 0); c.restore();
      });
      M.decal = new THREE.MeshStandardMaterial({ color: 0xffffff, map: scriptTex, transparent: true, roughness: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      for (const sx of [-1, 1]) {
        const z0 = 1.56, z1 = 2.56, y0 = 0.635, y1 = 0.91, nz = 30, ny = 6, pos = [], uv = [], idx = [];
        for (let i = 0; i <= ny; i++) { const y = y0 + (y1 - y0) * i / ny; for (let j = 0; j <= nz; j++) { const z = z0 + (z1 - z0) * j / nz; pos.push(sx * (sideX(z, y) + 0.003), y, z); uv.push(sx > 0 ? 1 - j / nz : j / nz, i / ny); } }
        for (let i = 0; i < ny; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + 1, c = a + nz + 1, d = c + 1; if (sx > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
        const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); dg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); dg.setIndex(idx); dg.computeVertexNormals();
        add(body, dg, M.decal, 0, 0, 0, 0, 0, 0, false);
      }
      const birdTex = canvasTex(256, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h); c.lineWidth = 9; c.strokeStyle = '#141414'; c.beginPath(); c.arc(128, 128, 116, 0, Math.PI * 2); c.stroke();
        // (the cartoon bird: a long tail up behind, the body, the neck up to the head with its crest, the beak, the legs)
        c.fillStyle = '#4a3a6e'; c.strokeStyle = '#141414'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(150, 140); c.quadraticCurveTo(205, 120, 222, 62); c.quadraticCurveTo(200, 110, 158, 158); c.closePath(); c.fill(); c.stroke();
        c.beginPath(); c.ellipse(128, 150, 40, 26, -0.4, 0, Math.PI * 2); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(102, 140); c.quadraticCurveTo(84, 110, 96, 74); c.lineTo(112, 78); c.quadraticCurveTo(104, 112, 120, 132); c.closePath(); c.fill(); c.stroke();
        c.beginPath(); c.ellipse(98, 70, 20, 17, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(102, 54); c.lineTo(130, 30); c.lineTo(114, 56); c.lineTo(136, 44); c.lineTo(112, 62); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#e8a21a'; c.beginPath(); c.moveTo(80, 66); c.lineTo(28, 76); c.lineTo(80, 80); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#fff'; c.beginPath(); c.ellipse(94, 66, 7, 9, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(92, 67, 3.5, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#e8a21a'; c.lineWidth = 6; c.beginPath(); c.moveTo(120, 172); c.lineTo(110, 222); c.lineTo(88, 226); c.moveTo(138, 172); c.lineTo(150, 220); c.lineTo(172, 222); c.stroke();
      });
      M.bird = new THREE.MeshStandardMaterial({ map: birdTex, transparent: true, roughness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      // ---- the wing: two uprights on the quarters' tops - the leading edge swept back 45 degrees, the trailing edge leaning
      // back a little - and the airfoil across their tops
      { const xu = 0.815, tu = 0.05, yb0 = 0.92, yw = 1.535, up = [[1.55, yb0], [2.52, yb0], [2.6, yw + 0.02], [2.3, yw + 0.02], [2.22, yw - 0.03]];
        for (const sx of [-1, 1]) {
          add(body, profile(up, tu, 0.012), M.paint, sx * xu, 0, 0);
          const pl = new THREE.PlaneGeometry(0.2, 0.2); pl.rotateY(sx * Math.PI / 2);
          add(body, pl, M.bird, sx * (xu + tu / 2 + 0.002), 1.3, 2.44, 0, 0, 0, false);
        }
        const af = [[2.21, yw - 0.002], [2.24, yw + 0.018], [2.32, yw + 0.03], [2.46, yw + 0.028], [2.62, yw + 0.012], [2.63, yw - 0.004], [2.46, yw - 0.006], [2.3, yw - 0.016], [2.23, yw - 0.018]];
        add(body, profile(af, 2 * xu + tu, 0.008), M.paint, 0, 0, 0); }
      // ---- the tail: the panel's two lamps a side (louvred, in black bezels), PLYMOUTH spaced across it, the lock; the slim
      // chrome bumper wrapping the corners, the black valance under it with the plate and the exhaust tips
      const lettersTex = canvasTex(1024, 96, (c, w, h) => {
        c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'bold 76px Arial, Helvetica, sans-serif'; c.textBaseline = 'middle';
        const L = 'PLYMOUTH'; for (let i = 0; i < L.length; i++) c.fillText(L[i], 20 + i * 128, h / 2);
      });
      add(body, new THREE.PlaneGeometry(0.66, 0.062), new THREE.MeshStandardMaterial({ map: lettersTex, transparent: true, color: 0xe8e8e8, metalness: 0.9, roughness: 0.15, depthWrite: false }), 0, 0.76, ZT + 0.004, 0, 0, 0, false);
      for (const sx of [-1, 1]) {
        add(body, rbox(0.44, 0.125, 0.02, 0.014), M.black, sx * 0.6, 0.76, ZT);
        add(body, rbox(0.41, 0.1, 0.012, 0.012), M.tail, sx * 0.6, 0.76, ZT + 0.008, 0, 0, 0, false);
        for (const y of [0.742, 0.778]) add(body, new THREE.BoxGeometry(0.41, 0.009, 0.01), M.paint, sx * 0.6, y, ZT + 0.016, 0, 0, 0, false);
        hollowTip(body, V3(sx * 0.55, 0.3, ZT + 0.024), V3(0, 0, 1), 0.035, 0.039, 0.14, M.chrome, 22); P.tips.push(toRoot(V3(sx * 0.55, 0.3, ZT + 0.03)));
      }
      add(body, cylZ(0.018, 0.018, 0.01, 16), M.chrome, 0, 0.915, ZT + 0.002);
      { const bp = new THREE.Shape(), zf = ZT + 0.065, zc = ZT - 0.1, zb = ZT - 0.4, bx = 0.925, bi = bx - 0.045;
        bp.moveTo(-0.7, -zf); bp.lineTo(0.7, -zf); bp.quadraticCurveTo(bx, -zf, bx, -zc); bp.lineTo(bx, -zb); bp.lineTo(bi, -zb); bp.lineTo(bi, -(ZT - 0.03));
        bp.lineTo(-bi, -(ZT - 0.03)); bp.lineTo(-bi, -zb); bp.lineTo(-bx, -zb); bp.lineTo(-bx, -zc); bp.quadraticCurveTo(-bx, -zf, -0.7, -zf); bp.closePath();
        const bg = new THREE.ExtrudeGeometry(bp, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.018, bevelSegments: 6, curveSegments: 12 });
        bg.rotateX(-Math.PI / 2); add(body, bg, M.chrome, 0, 0.47, 0); }
      add(body, rbox(1.62, 0.12, 0.05, 0.025), M.black, 0, 0.39, ZT - 0.03);
      regPlate(body, 'WNG 070', 0, 0.352, ZT + 0.03);
      // detail: the chin spoiler - a black blade under the nose, bent round it in plan, its foot turned forward; the trunk
      // lid's shut lines between the wing's uprights and the uprights' bolts, the back bumper's guards, the wipers parked at
      // the windshield's foot, bright rocker mouldings; the twin exhaust and the fuel tank under the floor
      { const c = [], b = [], s = [], dn = (x, z) => hitAt(g, V3(0, -1, 0), x, z), side = (sx, y, z) => hitAt(g, V3(-sx, 0, 0), y, z);
        const blade = (d, h, y) => { const sh = new THREE.Shape(), zc = (x) => -2.872 + 0.36 * x * x; for (let k = 0; k <= 20; k++) { const x = -0.56 + k * 0.056; k ? sh.lineTo(x, -zc(x) + d) : sh.moveTo(x, -zc(x) + d); } for (let k = 20; k >= 0; k--) { const x = -0.56 + k * 0.056; sh.lineTo(x, -zc(x) - 0.012); } sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0); };
        b.push(blade(0, 0.085, 0.14), blade(0.028, 0.01, 0.132));
        for (const sx of [-1, 1]) {
          s.push(lineG(Array.from({ length: 18 }, (_, i) => dn(sx * 0.68, 1.43 + i * 1.215 / 17)), 0.0035, 0.0015));
          for (const z of [1.72, 1.92, 2.12, 2.32]) c.push(cylX(0.011, 0.011, 0.008, 12).translate(sx * 0.843, 0.972, z), cylX(0.011, 0.011, 0.008, 12).translate(sx * 0.787, 0.985, z));
          const r = hb(V3(0, 0, -1), sx * 0.3, 0.505); if (r) { c.push(rbox(0.05, 0.16, 0.06, 0.018).translate(r.p.x, 0.505, r.p.z - 0.004)); b.push(rbox(0.026, 0.12, 0.014, 0.005).translate(r.p.x, 0.505, r.p.z + 0.027)); }
          c.push(lineG(Array.from({ length: 14 }, (_, i) => side(sx, 0.288, -1.02 + i * 2.05 / 13)), 0.011, 0.001));
          b.push(...wiperG(g, [sx < 0 ? -0.58 : 0.08, ZW + 0.025], [sx < 0 ? -0.53 : 0.13, ZW + 0.05], [sx < 0 ? -0.07 : 0.59, ZW + 0.05], V3(0, -1, 0)));
        }
        for (const z of [1.43, 2.645]) s.push(lineG(Array.from({ length: 13 }, (_, i) => dn(-0.68 + i * 1.36 / 12, z)), 0.0035, 0.0015));
        addM(body, c, M.chrome); addM(body, b, M.black); addM(body, s, M.seam);
        addM(body, twinPipe(0.225, -1.0, 0.55, 0.3, ZT - 0.08).concat([rbox(0.76, 0.11, 0.4, 0.035).translate(0, 0.205, 2.13), ...[-0.22, 0.22].map((x) => rbox(0.03, 0.118, 0.41, 0.01).translate(x, 0.205, 2.13))]), M.steel);
        addM(body, [-1, 1].flatMap((q) => [new THREE.BoxGeometry(0.02, 0.6, 0.76).translate(q * 0.455, 0.52, -1.515), new THREE.BoxGeometry(0.02, 0.62, 0.82).translate(q * 0.53, 0.55, zR)]), M.rubber); }
      // ---- inside: white buckets and rear bench, white door panels, a console; the black dash with its round gauges, the
      // wheel
      add(body, rbox(1.66, 0.04, 1.87, 0.01), M.black, 0, 0.3, 0.115);
      // (the footwells: the carpet runs on under the dash to the toe board and up the firewall, the kick panels each side
      // and the tunnel down the middle close them in - there was a hole there onto the road and the front tyres - and the
      // pedals stand on the toe board)
      add(body, rbox(1.66, 0.04, 0.3, 0.01), M.black, 0, 0.3, -0.92);
      add(body, rbox(1.62, 0.03, 0.32, 0.01), M.black, 0, 0.4, -1.03, 0.95, 0, 0);
      add(body, rbox(1.66, 0.42, 0.03, 0.01), M.black, 0, 0.63, -1.12);       // (these all kept under the fenders' tops: their corners stood out through them)
      add(body, rbox(1.6, 0.03, 0.26, 0.01), M.black, 0, 0.845, -1.0);
      for (const sx of [-1, 1]) add(body, rbox(0.03, 0.55, 0.4, 0.01), M.black, sx * 0.81, 0.575, -0.93);
      add(body, rbox(0.24, 0.22, 0.42, 0.05), M.black, 0, 0.42, -0.8);
      for (const [x, w] of [[-0.3, 0.05], [-0.48, 0.09]]) { add(body, rbox(w, 0.11, 0.015, 0.006), M.black, x, 0.46, -0.98, -0.6, 0, 0); tubeAB(body, V3(x, 0.52, -1.0), V3(x, 0.72, -1.06), 0.008, M.steel, 6); }
      add(body, rbox(1.62, 0.22, 0.42, 0.06), M.black, 0, 0.785, -0.7);
      add(body, rbox(0.5, 0.12, 0.08, 0.03), M.black, -0.4, 0.9, -0.5);
      const dm = dialMat(true);
      for (const dx of [-0.13, 0.0, 0.13]) { add(body, new THREE.TorusGeometry(0.045, 0.006, 6, 20), M.chrome, -0.4 + dx, 0.91, -0.457, 0, 0, 0, false); add(body, new THREE.CircleGeometry(0.042, 24), dm, -0.4 + dx, 0.91, -0.458, 0, 0, 0, false); }
      add(body, rbox(0.22, 0.2, 0.7, 0.04), M.black, 0, 0.42, -0.1);
      tubeAB(body, V3(0, 0.52, -0.05), V3(0, 0.62, -0.01), 0.012, M.chrome); add(body, new THREE.SphereGeometry(0.022, 12, 8), M.black, 0, 0.63, -0.005);
      muscleIn(g, M.whiteIn, { sz: -0.03, cy: 0.33, ct: 0.88, c0: -0.745, c1: 0.4, rz: 0.8, dz: -0.489, dy: 0.795, mz: -0.36, py: 0.955, p0: 1.1, p1: 1.4 });
      SW = steering(V3(-0.4, 0.91, -0.4), 0.45, 0.2);
      tubeAB(body, V3(-0.4, 0.91, -0.41), V3(-0.4, 0.82, -0.62), 0.03, M.black, 10);
      driver = person({ hip: V3(-0.42, 0.44, 0.01), lean: 0.32, hands: [V3(-0.58, 0.92, -0.38), V3(-0.22, 0.92, -0.38)],
        knee: { dx: 0.08, y: 0.62, z: -0.5 }, foot: { dx: 0.1, y: 0.37, z: -0.85 }, helmet: false });
      // (seated low enough that his hair clears the roof lining; the eyes where they were)
      driver.userData.eye = eyeOf(V3(-0.42, 0.48, 0.01), 0.32); addM(driver, beltsG(V3(-0.42, 0.44, 0.01), 0.32), M.black);
      P.hideCockpit.push(driver);
    };
    // ---------------------------------------------------------------- RC monster truck (1/10)
    // A 1/10 4WD basher to its real size (0.47 m long, 0.37 m wide over the 150 mm tyres): the pickup shell - the blue
    // polycarbonate with its white flash and SAND STORM on the quarters, a black hood and grille with round red-ringed
    // lamps, the cab's tinted glass with the banner across the windshield - over the black tub chassis: the bumpers with
    // their two LED lamps, the shock towers, A-arms and dogbones, four oil-filled coil-overs that work with the wheels, the
    // big wing on its struts; chunky chevron tyres on black spokes in blue beadlock rings. And inside the cab: two seats,
    // the dash, a little wheel and a 1/12 driver - the camera rides in his head
    B.rc = () => {
      WF = 0.07; WR = 0.07;
      wheelStyle = { rim: 'rcbl', rimR: 0.044, tread: 'rc' };
      const cylY = (r0, r1, len, seg) => new THREE.CylinderGeometry(r0, r1, len, seg || 8);
      M.rcBlack = new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide });
      M.rcPlast = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.5, metalness: 0.1 });
      M.rcHood = new THREE.MeshPhysicalMaterial({ color: 0x141518, roughness: 0.25, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide });
      M.rcShock = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.3, metalness: 0.6 });
      M.rcSpring = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.2, metalness: 1 });
      M.led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: 1.6, roughness: 0.2 });
      M.redRing = new THREE.MeshStandardMaterial({ color: 0xc81820, emissive: 0x600808, emissiveIntensity: 0.4, roughness: 0.35 });
      M.tint.color.setHex(0x101418);
      // ---- the shell: sections along z with a livery mapped onto its sides (painted on a canvas - the paint color is
      // its base, redrawn when the paint changes)
      const ZN = -0.222, ZT = 0.215, ZW = -0.075, ZH = -0.02, ZB0 = 0.066, ZB1 = 0.082;
      const Wz = tbl([[ZN, 0.106], [-0.212, 0.116], [-0.2, 0.121], [-0.165, 0.128], [-0.12, 0.126], [-0.06, 0.121], [0.06, 0.121], [0.12, 0.126], [0.165, 0.131], [0.2, 0.126], [ZT, 0.116]]);
      const yBase = tbl([[ZN, 0.118], [-0.2, 0.112], [0.2, 0.112], [ZT, 0.12]]);
      // (the arches: 88 mm high, the front one's leading edge drawn in short of the nose - the shell comes down to a bumper
      // line there, just clear of the tyre, with the grille in it)
      const yBz = (z) => { let y = yBase(z); for (const zc of [zF, zR]) { const d = z - zc, rz = zc === zF && d < 0 ? 0.066 : 0.088; if (Math.abs(d) < rz) y = Math.max(y, RF + 0.012 + 0.088 * Math.sqrt(1 - (d / rz) * (d / rz))); } return y; };
      const ySh = tbl([[ZN, 0.18], [-0.205, 0.188], [-0.165, 0.197], [ZW, 0.205], [0.06, 0.209], [0.11, 0.221], [0.19, 0.222], [ZT, 0.213]]);
      const yT = tbl([[ZN, 0.188], [-0.21, 0.196], [-0.17, 0.203], [ZW, 0.213], [-0.045, 0.248], [ZH, 0.277], [0.0, 0.283], [0.05, 0.284], [ZB0, 0.277], [ZB1, 0.229], [0.12, 0.23], [0.2, 0.228], [ZT, 0.221]]);
      const WtT = tbl([[ZN, 0.085], [-0.2, 0.1], [ZW, 0.108], [ZH, 0.097], [ZB0, 0.097], [ZB1, 0.11], [ZT, 0.1]]);
      const section = (z) => {
        const W = Wz(z), yb = yBz(z), ysh = Math.max(ySh(z), yb + 0.012), ybe = ysh + 0.006, yt = Math.max(yT(z), ybe + 0.005);
        const cab = z > ZW && z < ZB1, Wb = W - (cab ? 0.009 : 0.006), Wt = Math.min(WtT(z), Wb - 0.004);
        const P = [[0, yb], [W * 0.6, yb], [W - 0.006, yb], [W, yb + 0.006]];
        for (let k = 1; k <= 4; k++) { const t = k / 4; P.push([W + 0.003 * Math.sin(Math.PI * t), yb + 0.006 + (ysh - yb - 0.006) * t]); }
        P.push([W - 0.004, ysh + 0.004], [Wb, ybe]);
        for (let k = 1; k <= 2; k++) { const t = k / 3; P.push([Wb + (Wt - Wb) * t, ybe + (yt - 0.004 - ybe) * (1 - Math.pow(1 - t, 1.6))]); }
        P.push([Wt, yt - 0.004], [Wt - 0.009, yt - 0.0014], [Wt * 0.45, yt - 0.0004], [0, yt]);
        return P;
      };
      // (the side glass runs forward to the windshield's edge - that strip is the A-pillar, sloping up with the glass)
      const sideGlass = (z, b) => { const t = (b - 9 + 0.5) / 3; return z > ZW + 0.004 && z < ZB1 - 0.012 - t * (ZB1 - ZB0 - 0.01) && !(z > 0.0 && z < 0.008); };
      const ST = stationsOf(ZN, ZT, 0.006, [ZW, ZH, ZB0, ZB1, zF - 0.066, zF + 0.088, zR - 0.088, zR + 0.088]), ZE = ST[ST.length - 1];   // (the rear arch's end is the tail: 4 cm behind ZT)
      const shellMat = (b, z) => {
        if (b <= 1) return -1;                                                  // (open underneath, like the real shell)
        if (b <= 2) return 3;                                                   // the shell's edge, black round the arches
        if (b <= 7) return 0;                                                   // the sides: the livery
        if (z < ZW) return 3;                                                   // the black hood and fender tops
        if (z > ZB1) return b <= 8 ? 0 : 2;                                     // the bed
        if (b === 8) return 0;
        if (b <= 11) return sideGlass(z, b) ? 1 : 2;                             // the side windows, the pillars
        if (b === 12) return 2;                                                 // the A- and C-pillars' edge strip
        if (z < ZH || z > ZB0) return 1;                                        // the windshield, the back window
        return 2;                                                               // the roof
      };
      const pos = [], uv = [], buckets = [], secs = ST.map((z) => ({ z, P: section(z) })), nP = secs[0].P.length;
      const vid = (r, i, sd) => r * nP * 2 + (sd > 0 ? i : nP + i);
      for (const s of secs) for (const sd of [1, -1]) for (const [x, y] of s.P) { pos.push(sd * x, y, s.z); uv.push(sd > 0 ? (ZT - s.z) / (ZT - ZN) : (s.z - ZN) / (ZT - ZN), (y - 0.105) / 0.125); }
      for (let r = 0; r < secs.length - 1; r++) {
        const zm = (secs[r].z + secs[r + 1].z) / 2;
        for (let i = 0; i < nP - 1; i++) {
          const m0 = shellMat(i, zm); if (m0 < 0) continue;
          for (const sd of [1, -1]) {
            const m = m0 === 0 && sd < 0 ? 4 : m0, B2 = buckets[m] || (buckets[m] = []);   // (each side its own livery)
            const a = vid(r, i, sd), b = vid(r, i + 1, sd), c = vid(r + 1, i, sd), d = vid(r + 1, i + 1, sd); if (sd > 0) B2.push(a, b, c, b, d, c); else B2.push(a, c, b, b, c, d);
          }
        }
      }
      // (the tail's end panel; the nose is the grille, built below)
      { const r = secs.length - 1, ci = pos.length / 3; pos.push(0, (secs[r].P[2][1] + secs[r].P[nP - 1][1]) / 2, ZE); uv.push(0, 0.5);   // (in the panel's own plane - at ZT it dished the tail in 4 cm and buried the lamps)
        // (with its own edge points: sharing the flanks', the two faces' normals averaged there and a grey band ran round the tail)
        const B2 = buckets[2] || (buckets[2] = []), e0 = ci + 1, ev = (i, sd) => e0 + (sd > 0 ? 0 : nP) + i; for (const sd of [1, -1]) for (let i = 0; i < nP; i++) { const v = vid(r, i, sd); pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); uv.push(0, 0.5); }
        for (const sd of [1, -1]) for (let i = 2; i < nP - 1; i++) { const a = ev(i, sd), b = ev(i + 1, sd); if (sd > 0) B2.push(ci, a, b); else B2.push(ci, b, a); }
        B2.push(ci, ev(2, -1), ev(2, 1)); }                             // (closed along the bottom too)
      const sg = new THREE.BufferGeometry(), idx = [];
      sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      let st0 = 0; buckets.forEach((b, m) => { if (!b) return; for (const i of b) idx.push(i); sg.addGroup(st0, b.length, m); st0 += b.length; });
      sg.setIndex(idx); sg.computeVertexNormals();
      const livCv = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; return c; });
      const livTex = livCv.map((c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
      // (a side as you see it - the right side's rear at the left, the left side's at the right, so the graphics sit in the
      // same places on both and the lettering reads: the base color, a black sill, the white-and-silver flash from the
      // front fender back across the door, black slashes through it, SAND STORM in red on a white box on the quarter)
      const drawLivery = (hex) => { for (let k = 0; k < 2; k++) drawSide(livCv[k].getContext('2d'), hex, k === 1); for (const t of livTex) t.needsUpdate = true; };
      const drawSide = (g, hex, mir) => {
        const w = 1024, h = 256, base = '#' + new THREE.Color(hex).getHexString();
        g.setTransform(1, 0, 0, 1, 0, 0); if (mir) g.setTransform(-1, 0, 0, 1, w, 0);
        g.fillStyle = base; g.fillRect(0, 0, w, h);
        const grd = g.createLinearGradient(0, h, 0, 0); grd.addColorStop(0, 'rgba(0,0,0,0.45)'); grd.addColorStop(0.5, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(255,255,255,0.12)'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
        g.fillStyle = '#0d0d10'; g.fillRect(0, 0, w, 12);
        // (the black of the hood dipping onto the front fender's top)
        g.beginPath(); g.moveTo(w, 12); g.lineTo(w, 70); g.lineTo(900, 40); g.lineTo(840, 12); g.closePath(); g.fill();
        const flash = (fill, d) => { g.fillStyle = fill; g.beginPath(); g.moveTo(940 + d, 150 - d); g.lineTo(760, 200); g.lineTo(560, 236); g.lineTo(700, 170); g.lineTo(520, 150); g.lineTo(690, 130);
          g.lineTo(600, 62); g.lineTo(760, 118); g.lineTo(925 + d, 100 + d); g.closePath(); g.fill(); };
        flash('#0b0b0e', 10); flash('#e8ebef', 0);
        const sv = g.createLinearGradient(560, 0, 1000, 0); sv.addColorStop(0, 'rgba(150,160,175,0.7)'); sv.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sv;
        g.beginPath(); g.moveTo(560, 236); g.lineTo(700, 170); g.lineTo(760, 200); g.closePath(); g.fill();
        g.fillStyle = '#0b0b0e'; for (const [x, y] of [[640, 150], [720, 120], [830, 160]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 70, y - 22); g.lineTo(x + 76, y - 14); g.lineTo(x + 6, y + 8); g.closePath(); g.fill(); }
        // (the door moulded into the shell: its shut line and the crease under the window)
        { const X = (z) => (ZT - z) / (ZT - ZN) * w, Y = (y) => (1 - (y - 0.105) / 0.125) * h;
          g.strokeStyle = 'rgba(4,6,14,0.75)'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(X(-0.066), Y(0.206)); g.lineTo(X(-0.066), Y(0.15)); g.lineTo(X(-0.056), Y(0.127)); g.lineTo(X(0.03), Y(0.127)); g.lineTo(X(0.046), Y(0.142)); g.lineTo(X(0.046), Y(0.206)); g.stroke();
          g.strokeStyle = 'rgba(4,6,14,0.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(-0.062), Y(0.196)); g.lineTo(X(0.043), Y(0.196)); g.stroke(); }
        // (SAND STORM across the bed side, over the rear arch - the panel there runs 0.18-0.22 m up, canvas rows ~20-100)
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.save(); g.translate(mir ? w - 226 : 226, 62); g.rotate(mir ? 0.05 : -0.05);
        g.fillStyle = '#f4f4f4'; g.fillRect(-150, -32, 300, 64); g.strokeStyle = '#0b0b0e'; g.lineWidth = 5; g.strokeRect(-150, -32, 300, 64);
        g.font = 'italic 900 52px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5; g.strokeStyle = '#fff'; g.fillStyle = '#d4151c';
        g.strokeText('SAND STORM', 0, 3); g.fillText('SAND STORM', 0, 3); g.restore();
        g.fillStyle = '#fff'; g.font = 'bold 22px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('4WD', mir ? w - 470 : 470, 200); g.fillText(ENGINE === 'brushed' ? 'BRUSHED 2S' : ENGINE === 'bl6s' ? 'BRUSHLESS 6S' : 'BRUSHLESS 3S', mir ? w - 440 : 440, 228);
      };
      drawLivery(paintHex);
      M.rcLivery = livTex.map((t) => new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.22, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 }));
      // (the sides' inner face plain - from the cab or through the glass the lettering mustn't show through backwards)
      M.shellIn = new THREE.MeshStandardMaterial({ color: 0x0d1430, roughness: 0.7, side: THREE.BackSide });
      const noDraw = new THREE.MeshBasicMaterial({ visible: false });
      P.repaint = (hex) => drawLivery(hex);
      add(body, sg, [M.rcLivery[0], M.tint, M.paint, M.rcHood, M.rcLivery[1]], 0, 0, 0);
      add(body, sg, [M.shellIn, noDraw, noDraw, noDraw, M.shellIn], 0, 0, 0, 0, 0, 0, false);
      M.paint.side = THREE.DoubleSide;
      // (the windshield banner)
      { const bt = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e8e8'; g.font = 'bold 38px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SANDSTORM', w / 2, h / 2 + 2); });
        const zb = ZH - 0.008, yb = yT(zb) + 0.0006, bw = WtT(zb) * 1.6;
        const pl = add(body, new THREE.PlaneGeometry(bw, 0.012), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.4 }), 0, yb, zb, 0, 0, 0, false);   // (a sticker on the outside: from the cab you look through it)
        // (lying on the glass, its face out and forward - so it reads from the front)
        const sl = (yT(zb + 0.004) - yT(zb - 0.004)) / 0.008;
        pl.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(-1, 0, 0), V3(0, sl, 1).normalize(), V3(0, 1, -sl).normalize())); }
      // ---- the nose: the fender fronts in the body color, the grille between them - a black frame, two lamps in red rings
      // at its outer corners (dark lenses, a bulb that lights with the headlights), slats between, a badge over it
      { const S0 = section(ZN), sh = new THREE.Shape();
        sh.moveTo(S0[2][0], S0[2][1]); for (let i = 3; i < S0.length; i++) sh.lineTo(S0[i][0], S0[i][1]);
        for (let i = S0.length - 2; i >= 2; i--) sh.lineTo(-S0[i][0], S0[i][1]);
        sh.closePath();
        add(body, new THREE.ShapeGeometry(sh, 4), M.paint, 0, 0, ZN - 0.0004, 0, 0, 0, false);
        const gf = new THREE.Shape(); rrPath(gf, -0.076, 0.136, 0.076, 0.182, 0.008);
        add(body, new THREE.ExtrudeGeometry(gf, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 2, curveSegments: 6 }), M.rcHood, 0, 0, ZN - 0.0045, 0, 0, 0, false);
        M.rcLens = M.rcLens || new THREE.MeshPhysicalMaterial({ color: 0x15171b, roughness: 0.1, metalness: 0.4, clearcoat: 1 });
        for (const sx of [-1, 1]) {
          const lx = sx * 0.055, ly = 0.159, lz = ZN - 0.008;
          add(body, new THREE.TorusGeometry(0.0145, 0.0034, 10, 28), M.redRing, lx, ly, lz, 0, 0, 0, false);
          add(body, new THREE.CircleGeometry(0.0125, 24), M.rcLens, lx, ly, lz + 0.0012, 0, Math.PI, 0, false);
          add(body, new THREE.CircleGeometry(0.0045, 16), M.head, lx, ly, lz + 0.0006, 0, Math.PI, 0, false);
        }
        for (let k = -3; k <= 3; k++) add(body, rbox(0.0045, 0.03, 0.003, 0.0015), M.rcPlast, k * 0.0085, 0.159, ZN - 0.0075, 0, 0, 0, false);
        for (const y of [0.143, 0.175]) add(body, rbox(0.068, 0.003, 0.003, 0.0012), M.rcPlast, 0, y, ZN - 0.0075, 0, 0, 0, false);
        add(body, rbox(0.03, 0.009, 0.003, 0.002), M.chrome, 0, 0.187, ZN + 0.004, -0.3, 0, 0, false); }
      // (the tail: a black panel across it, red lamps at its corners)
      add(body, rbox(0.17, 0.03, 0.003, 0.004), M.rcHood, 0, 0.175, ZE + 0.0012, 0, 0, 0, false);
      for (const sx of [-1, 1]) add(body, rbox(0.03, 0.016, 0.003, 0.003), M.tail, sx * 0.066, 0.175, ZE + 0.0028, 0, 0, 0, false);
      // ---- the chassis: the tub, the bumpers with their skid plates and two LED lamps up front, the shock towers, the
      // motor and its heat-sink fan, the servo, the battery strap
      add(body, rbox(0.1, 0.03, 0.38, 0.008), M.rcPlast, 0, 0.06, 0);
      add(body, rbox(0.075, 0.024, 0.13, 0.006), M.rcBlack, 0, 0.087, 0.04);
      add(body, cylZ(0.019, 0.019, 0.05, 20), M.alu, 0.0, 0.092, 0.11);
      add(body, cylZ(0.016, 0.016, 0.008, 16), M.rcPlast, 0.0, 0.092, 0.08);
      add(body, rbox(0.046, 0.026, 0.14, 0.005), new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.5 }), -0.07, 0.083, -0.02);      // the LiPo in its tray
      add(body, rbox(0.05, 0.004, 0.012, 0.002), M.rcBlue || (M.rcBlue = new THREE.MeshStandardMaterial({ color: 0x1f4fd8, roughness: 0.3, metalness: 0.35 })), -0.07, 0.097, -0.06);   // its strap
      add(body, rbox(0.04, 0.022, 0.05, 0.005), M.rcBlack, 0.068, 0.08, -0.05);                                          // the speed controller
      add(body, cylX(0.009, 0.009, 0.006, 16), M.alu, 0.09, 0.083, -0.05);                                               // its fan
      for (const fz of [-1, 1]) {
        const bz = fz * 0.235;
        add(body, rbox(0.17, 0.026, 0.03, 0.008), M.rcPlast, 0, 0.075, bz);
        const sk = add(body, rbox(0.11, 0.005, 0.05, 0.002), M.rcPlast, 0, 0.062, fz * 0.214); sk.rotation.x = -fz * 0.5;     // (the skid plate, angled up into the bumper)
        add(body, rbox(0.15, 0.09, 0.008, 0.004), M.rcPlast, 0, 0.115, (fz < 0 ? zF : zR) + fz * 0.008);       // shock tower (just outboard of the axle line: the upper arms pivot on its inner face, the shocks bolt to its outer - at 0.142 both were in mid-air)
        add(body, rbox(0.04, 0.035, 0.05, 0.006), M.rcBlack, 0, 0.078, fz * 0.17);         // diff case
      }
      for (const sx of [-1, 1]) { add(body, rbox(0.022, 0.016, 0.01, 0.004), M.rcPlast, sx * 0.05, 0.08, -0.252); add(body, new THREE.CircleGeometry(0.006, 16), M.led, sx * 0.05, 0.08, -0.258, 0, Math.PI, 0, false); }
      spots(0.05, 0.08, -0.26, 20);
      // ---- the wing: on two struts off the rear of the chassis, end plates
      { const wy = 0.288, wz = 0.215;
        const wg = profile([[wz - 0.06, wy], [wz - 0.05, wy + 0.008], [wz + 0.01, wy + 0.012], [wz + 0.055, wy + 0.016], [wz + 0.06, wy + 0.004], [wz + 0.01, wy], [wz - 0.04, wy - 0.003]], 0.24, 0.002);
        add(body, wg, M.rcBlack, 0, 0, 0);
        for (const sx of [-1, 1]) {
          add(body, profile([[wz - 0.065, wy - 0.012], [wz + 0.065, wy - 0.006], [wz + 0.07, wy + 0.03], [wz - 0.05, wy + 0.02]], 0.003, 0.0008), M.rcBlack, sx * 0.121, 0, 0);
          tubeAB(body, V3(sx * 0.03, 0.1, 0.19), V3(sx * 0.04, wy - 0.002, wz + 0.005), 0.004, M.rcPlast, 8);
        }
        add(body, rbox(0.1, 0.004, 0.012, 0.002), M.rcPlast, 0, wy - 0.004, wz + 0.005); }
      // ---- the suspension: per corner an upper and a lower A-arm, a dogbone to the hub and a coil-over from the tower to the
      // lower arm - all following the wheel up and down (afterWheels)
      const susp = [];
      for (let i = 0; i < 4; i++) {
        const fr = i < 2, sx = (i & 1) === 0 ? -1 : 1, z0 = fr ? zF : zR, fz = fr ? -1 : 1;
        const mk = (r, len, mat) => { const gg = new THREE.Group(); body.add(gg); const m = add(gg, cylY(r, r, 1, 8), mat, 0, 0.5, 0); return { g: gg, m, len }; };
        const s = {
          i, sx, z0, fz,
          lo: mk(0.006, 1, M.rcPlast), up: mk(0.004, 1, M.rcPlast), dog: mk(0.0035, 1, M.steel),
          shBody: mk(0.0075, 1, M.rcShock), shRod: mk(0.0022, 1, M.chrome), spring: new THREE.Group(),
          top: V3(sx * 0.068, 0.153, z0 + fz * 0.02),
        };
        // (the spring: a helix along its own y, scaled to the shock's length)
        const hp = []; for (let k = 0; k <= 96; k++) { const a = k / 96 * Math.PI * 2 * 9; hp.push(V3(Math.cos(a) * 0.0105, k / 96, Math.sin(a) * 0.0105)); }
        if (fr) { s.tie = mk(0.0022, 1, M.rcBlue); s.arm = add(body, mergeGeos([gAt(rbox(0.008, 0.007, 0.03, 0.002), -sx * 0.03, 0, -0.013), gAt(new THREE.SphereGeometry(0.0046, 10, 8), -sx * 0.03, 0, -0.026)]), M.rcPlast, 0, 0, 0); }   // (the turnbuckle, the knuckle's steering arm with the ball it snaps onto - without it the rod ended in the air inside the rim; it hangs on the wheel's corner, so it steers with it)
        s.springM = add(s.spring, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 300, 0.0016, 5, false), M.rcSpring, 0, 0, 0, 0, 0, 0, false);
        body.add(s.spring);
        susp.push(s);
      }
      const place = (o, a, b) => { const d = new THREE.Vector3().subVectors(b, a), l = d.length(); o.g.position.copy(a); o.g.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); o.g.scale.set(1, l, 1); };
      const placeS = (g, a, b) => { const d = new THREE.Vector3().subVectors(b, a), l = d.length(); g.position.copy(a); g.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); g.scale.set(1, l, 1); };
      const _hp = V3(0, 0, 0);
      P.rcSusp = (wheels) => {
        for (const s of susp) {
          const c = wheels[s.i].corner.position; _hp.set(c.x, c.y + cgH, c.z - zOff);             // the hub, in model space
          const inX = s.sx * 0.05, hubIn = V3(_hp.x - s.sx * 0.03, _hp.y, _hp.z);
          const loA = V3(inX, 0.058, s.z0), loB = V3(hubIn.x, hubIn.y - 0.018, hubIn.z);
          place(s.lo, loA, loB);
          place(s.up, V3(s.sx * 0.045, 0.1, s.z0), V3(hubIn.x, hubIn.y + 0.016, hubIn.z));
          place(s.dog, V3(s.sx * 0.02, 0.078, s.z0 + s.fz * 0.005), hubIn);
          // (the shock's lower eye on the lower arm's side, 80% out along it - it rides with the arm, not 4 mm off it)
          const low = loA.clone().lerp(loB, 0.8); low.z += s.fz * 0.009;
          const mid = s.top.clone().lerp(low, 0.45);
          if (s.tie) { const a = wheels[s.i].corner.rotation.y; if (s.arm.parent === body) wheels[s.i].corner.add(s.arm); place(s.tie, V3(s.sx * 0.018, 0.08, s.z0 - 0.026), V3(_hp.x - s.sx * 0.03 * Math.cos(a) - 0.026 * Math.sin(a), _hp.y, _hp.z + s.sx * 0.03 * Math.sin(a) - 0.026 * Math.cos(a))); }   // (the steering turnbuckle, out to its arm on the hub)
          place(s.shBody, s.top, mid); place(s.shRod, mid, low); placeS(s.spring, s.top.clone().lerp(low, 0.06), low.clone().lerp(s.top, 0.12));
        }
      };
      // detail: the body posts up through the shell with an R-clip through each, the receiver's antenna tube out of the bed
      // behind the cab, a light bar on the roof, door mirrors and handles, the tail's latch and lamp guards; on the chassis the
      // battery's red and black leads, the motor's wires and cooling fins, the shocks' blue caps, the towers' and bumpers' bolts
      { const red = [], blk = [], alu = [], plast = [], bolts = [];
        for (const [x, z] of [[-0.035, ZN + 0.05], [0.035, ZN + 0.05], [-0.048, 0.125], [0.048, 0.125]]) { const h = hitAt(sg, V3(0, -1, 0), x, z); if (!h) continue;
          plast.push(gRod(V3(x, z < 0 ? 0.15 : 0.07, z), V3(x, h.p.y + 0.0095, z), 0.0032, 10));
          // (the clip lies back along the shell: one leg straight through the post, the loop, the other leg bowed round it)
          const sl = -h.n.z / h.n.y, c = (dx, dz) => V3(x + dx, h.p.y + 0.0052 + sl * dz, z + dz);
          alu.push(gPipe([c(0, -0.009), c(0, 0), c(0, 0.012), c(0.0014, 0.0168), c(0.005, 0.0185), c(0.0078, 0.0155), c(0.0066, 0.0118), c(0.0045, 0.0075), c(0.0046, 0.001), c(0.0028, -0.0065)], 0.0008, 5, 36)); }
        { const at = V3(-0.034, 0.335, 0.112), h = hitAt(sg, V3(0, -1, 0), -0.0325, 0.1065);
          blk.push(gRod(V3(-0.03, 0.07, 0.1), at, 0.0024, 8)); red.push(gAt(new THREE.SphereGeometry(0.0042, 10, 8), at.x, at.y + 0.002, at.z)); if (h) blk.push(gOn(new THREE.TorusGeometry(0.0042, 0.0014, 6, 14), h, 0.0006, V3(0, 0, 1))); }
        // (the light bar: a pod of six LEDs on two feet at the roof's front edge)
        const ly = yT(-0.012) + 0.0085; plast.push(gAt(rbox(0.128, 0.0125, 0.011, 0.003), 0, ly, -0.012)); for (const sx of [-1, 1]) { const h = hitAt(sg, V3(0, -1, 0), sx * 0.046, -0.011); if (h) plast.push(gOn(rbox(0.008, 0.011, 0.0075, 0.002), h, 0.0041)); }   // (standing on the roof's slope - level, they came through its lining)
        add(body, mergeGeos([-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((k) => gAt(new THREE.CircleGeometry(0.0046, 14), k * 0.0196, ly, -0.0179, 0, Math.PI, 0))), M.led, 0, 0, 0, 0, 0, 0, false);
        for (const sx of [-1, 1]) {
          plast.push(gAt(rbox(0.015, 0.0165, 0.009, 0.003), sx * 0.132, 0.217, -0.054, 0, -sx * 0.18, 0), gRod(V3(sx * 0.108, 0.209, -0.052), V3(sx * 0.13, 0.212, -0.053), 0.0022, 6));   // the door mirrors
          alu.push(gAt(new THREE.PlaneGeometry(0.011, 0.0125), sx * 0.1318, 0.217, -0.0492, 0, -sx * 0.18, 0));
          const hd = hitAt(sg, V3(-sx, 0, 0), 0.189, 0.03); if (hd) plast.push(gOn(rbox(0.017, 0.0048, 0.005, 0.002), hd, 0.0012));
        }
        plast.push(gAt(rbox(0.026, 0.0065, 0.005, 0.002), 0, 0.203, ZE + 0.001)); for (const sx of [-1, 1]) for (const dx of [-0.005, 0.005]) plast.push(gAt(rbox(0.0016, 0.018, 0.0022, 0.0007), sx * 0.066 + dx, 0.175, ZE + 0.0058));   // (the tailgate's latch, the bars over its lamps)
        for (const [w, h, x, y] of [[0.17, 0.0014, 0, 0.128], [0.0014, 0.032, -0.085, 0.144], [0.0014, 0.032, 0.085, 0.144]]) plast.push(gAt(new THREE.BoxGeometry(w, h, 0.0012), x, y, ZE));   // (its shut line)
        // (the battery's leads out of its front end and across the tub to the speed controller, their plug halfway)
        red.push(gPipe([V3(-0.076, 0.088, -0.088), V3(-0.07, 0.09, -0.1), V3(-0.03, 0.086, -0.103), V3(0.02, 0.084, -0.1), V3(0.06, 0.084, -0.088), V3(0.064, 0.084, -0.073)], 0.0017, 6, 30));
        blk.push(gPipe([V3(-0.064, 0.088, -0.088), V3(-0.06, 0.09, -0.094), V3(-0.03, 0.082, -0.099), V3(0.02, 0.08, -0.096), V3(0.066, 0.08, -0.088), V3(0.071, 0.08, -0.073)], 0.0017, 6, 30), gAt(rbox(0.017, 0.012, 0.012, 0.002), -0.006, 0.083, -0.1));
        for (let k = 0; k < 3; k++) blk.push(gPipe([V3(0.056 + k * 0.009, 0.086, -0.028), V3(0.055 + k * 0.007, 0.1, 0.0), V3(0.04 + k * 0.004, 0.106, 0.045), V3(0.008 + k * 0.005, 0.102 - k * 0.003, 0.08)], 0.0014, 5, 18));
        if (ENGINE !== 'brushed') for (let k = 0; k < 7; k++) alu.push(gAt(new THREE.TorusGeometry(0.0194, 0.0009, 4, 24), 0, 0.092, 0.09 + k * 0.0065));                    // (a brushless can's fins; a brushed one's is smooth)
        const caps = []; for (const s of susp) caps.push(gAt(new THREE.CylinderGeometry(0.0088, 0.0088, 0.009, 14), s.top.x - s.sx * 0.0008, s.top.y + 0.002, s.top.z, 0, 0, s.sx * 0.35));
        add(body, mergeGeos(caps), M.rcBlue, 0, 0, 0, 0, 0, 0, false);
        for (const [zc, f] of [[zF, -1], [zR, 1]]) { for (const [x, y] of [[-0.05, 0.146], [0.05, 0.146], [-0.022, 0.146], [0.022, 0.146], [-0.05, 0.092], [0.05, 0.092]]) bolts.push(gAt(cylZ(0.0028, 0.0028, 0.003, 6), x, y, zc + f * 0.0132)); for (const x of [-0.074, -0.02, 0.02, 0.074]) bolts.push(gAt(cylZ(0.003, 0.003, 0.003, 6), x, 0.075, f * 0.2508)); }
        // (the passenger's harness: two red shoulder straps and the lap belt)
        for (const dx of [-0.012, 0.012]) red.push(gAt(gAt(new THREE.BoxGeometry(0.006, 0.054, 0.0012), dx, 0.001, -0.0055), 0.045, 0.222, 0.058, -0.2, 0, 0)); red.push(gAt(new THREE.BoxGeometry(0.056, 0.0012, 0.007), 0.045, 0.1964, 0.04));
        add(body, mergeGeos(plast), M.rcPlast, 0, 0, 0); add(body, mergeGeos(blk), M.black, 0, 0, 0); add(body, mergeGeos(alu), M.chrome, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(bolts), M.steel, 0, 0, 0, 0, 0, 0, false);
        add(body, mergeGeos(red), new THREE.MeshStandardMaterial({ color: 0xd01818, roughness: 0.5 }), 0, 0, 0, 0, 0, 0, false);
        const pl = plate(0.17); pl.position.set(0, 0.145, ZE + 0.0032); pl.scale.z = 0.2; body.add(pl); }
      // ---- inside the cab: the floor under the windows, the dash, two seats, the wheel, the driver
      add(body, rbox(0.2, 0.004, 0.15, 0.002), M.grey, 0, 0.184, -0.005);
      add(body, rbox(0.21, 0.016, 0.018, 0.004), M.rcPlast, 0, 0.205, ZW + 0.012);
      // (the gauges: two dials on the dash's face behind the wheel - turned to the driver)
      add(body, new THREE.PlaneGeometry(0.036, 0.0135), new THREE.MeshStandardMaterial({ roughness: 0.4, map: canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#0c0d10'; g.fillRect(0, 0, w, h);
        for (const [cx, a] of [[w * 0.27, 2.6], [w * 0.73, 4.0]]) { g.fillStyle = '#e9ecef'; g.beginPath(); g.arc(cx, h / 2, 42, 0, 7); g.fill(); g.fillStyle = '#14161a'; g.beginPath(); g.arc(cx, h / 2, 37, 0, 7); g.fill();
          g.strokeStyle = '#e9ecef'; g.lineWidth = 3; for (let k = 0; k <= 8; k++) { const t = 2.3 + k * 0.59; g.beginPath(); g.moveTo(cx + Math.cos(t) * 27, h / 2 + Math.sin(t) * 27); g.lineTo(cx + Math.cos(t) * 34, h / 2 + Math.sin(t) * 34); g.stroke(); }
          g.strokeStyle = '#ff3020'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx, h / 2); g.lineTo(cx + Math.cos(a) * 30, h / 2 + Math.sin(a) * 30); g.stroke(); } }) }), -0.045, 0.207, ZW + 0.0214, 0, 0, 0, false);
      for (const sx of [-1, 1]) {
        add(body, rbox(0.06, 0.012, 0.05, 0.004), M.seat, sx * 0.045, 0.19, 0.03);
        add(body, rbox(0.06, 0.06, 0.01, 0.004), M.seat, sx * 0.045, 0.222, 0.058, -0.2, 0, 0);
      }
      { const colG = new THREE.Group(); colG.position.set(-0.045, 0.222, -0.022); colG.rotation.x = -0.6; body.add(colG);
        const sw = new THREE.Group(); colG.add(sw);
        add(sw, new THREE.TorusGeometry(0.013, 0.0018, 8, 24), M.black, 0, 0, 0, 0, 0, 0, false);
        for (let k = 0; k < 3; k++) { const sp = add(sw, new THREE.BoxGeometry(0.0018, 0.013, 0.0012), M.alu, 0, 0, 0, 0, 0, k * 2.094 + Math.PI, false); sp.geometry.translate(0, 0.0065, 0); }
        tubeAB(body, V3(-0.045, 0.222, -0.021), V3(-0.045, 0.207, -0.045), 0.002, M.black, 6);
        SW = { colG, sw }; }
      { const SC = 0.085, dg = new THREE.Group(); dg.position.set(-0.045, 0.192, 0.026); dg.scale.setScalar(SC);
        const pp = person({ hip: V3(0, 0.0, 0), lean: 0.22, hands: [V3(-0.15, 0.33, -0.52), V3(0.15, 0.33, -0.52)], knee: { dx: 0.1, y: 0.1, z: -0.42 }, foot: { dx: 0.12, y: -0.12, z: -0.7 }, helmet: true });
        dg.add(pp); const e = pp.userData.eye; dg.userData.eye = V3(e.x * SC + dg.position.x, e.y * SC + dg.position.y, e.z * SC + dg.position.z);
        driver = dg; P.hideCockpit.push(driver); }
    };
    // ---------------------------------------------------------------- the buses' shared helpers
    // a body from sections along z - o.section(z): the right half's points, the same count at every station - mirrored,
    // with uvs for a side livery (u along z as each side is seen, rear at the left; v up the height from o.y0 over o.yH)
    // and a material slot per band (o.mat(b, z); below 0 leaves it open; o.leftSlot maps a right-side slot to the left's)
    function shellGeo(o) {
      const secs = o.stations.map((z) => ({ z, P: o.section(z) })), nP = secs[0].P.length, pos = [], uv = [], buckets = [];
      const vid = (r, i, sd) => r * nP * 2 + (sd > 0 ? i : nP + i);
      for (const s of secs) for (const sd of [1, -1]) for (const [x, y] of s.P) { pos.push(sd * x, y, s.z); uv.push(sd > 0 ? (o.z1 - s.z) / (o.z1 - o.z0) : (s.z - o.z0) / (o.z1 - o.z0), (y - o.y0) / o.yH); }
      for (let r = 0; r < secs.length - 1; r++) {
        const zm = (secs[r].z + secs[r + 1].z) / 2;
        for (let i = 0; i < nP - 1; i++) {
          const m0 = o.mat(i, zm); if (m0 < 0) continue;
          for (const sd of [1, -1]) {
            const m = sd < 0 && o.leftSlot ? o.leftSlot(m0) : m0, B2 = buckets[m] || (buckets[m] = []);
            const a = vid(r, i, sd), b = vid(r, i + 1, sd), c = vid(r + 1, i, sd), d = vid(r + 1, i + 1, sd); if (sd > 0) B2.push(a, b, c, b, d, c); else B2.push(a, c, b, b, c, d);
          }
        }
      }
      const g = new THREE.BufferGeometry(), idx = [];
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      let st0 = 0; buckets.forEach((b, m) => { if (!b) return; for (const i of b) idx.push(i); g.addGroup(st0, b.length, m); st0 += b.length; });
      g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    // (detail parts built straight into place, so a set of them can be merged into one mesh: a geometry moved and turned,
    // a rod from a to b, a bent pipe, a part laid on a surface hit the way onSurf does it)
    function gAt(g, x, y, z, rx, ry, rz) { return g.applyMatrix4(new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), V3(1, 1, 1))); }
    function gRod(a, b, r, seg) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg || 8); return g.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1))); }
    function gPipe(pts, r, seg, n, closed) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, !!closed, 'centripetal'), n || pts.length * 6, r, seg || 6, !!closed); }
    function gOn(g, h, off, up, spin) { const m = onSurf(new THREE.Group(), new THREE.Mesh(g), null, h, off, up, spin); m.updateMatrix(); return g.applyMatrix4(m.matrix); }
    // (stations a hair apart - two lists meeting on the same z - split the skin's normals there: ripples down the panel)
    // (d: the least gap to keep; the last one always stays)
    const apart = (S, d) => { let p = -1e9; return S.filter((z, i) => { const k = z - p > (d || 1e-3) && (i === S.length - 1 || S[S.length - 1] - z > (d || 1e-3)) || i === S.length - 1; if (k) p = z; return k; }); };
    // the outline of a section (both halves) as a polygon, and that polygon clipped to the band y0..y1 - for the flat end
    // faces, split into the glass, the panel and the header
    const outlineOf = (P, from) => { const out = []; for (let i = from; i < P.length; i++) out.push([P[i][0], P[i][1]]); for (let i = P.length - 2; i >= from; i--) out.push([-P[i][0], P[i][1]]); return out; };
    function clipY(poly, y0, y1) {
      const half = (pts, keep, yc) => { const out = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], ia = keep(a[1]), ib = keep(b[1]);
        if (ia) out.push(a); if (ia !== ib) { const t = (yc - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, yc]); } } return out; };
      return half(half(poly, (y) => y >= y0, y0), (y) => y <= y1, y1);
    }
    const polyGeo = (poly) => { const sh = new THREE.Shape(); poly.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); return new THREE.ShapeGeometry(sh, 1); };
    // a livery canvas for each side, drawn in body coordinates (z, y): X / Y put a point where it lands on that side's
    // canvas, so shapes sit at the same places on both sides and the lettering reads on both
    function sideCanvas(wpx, hpx, z0, z1, y0, yH, draw) {
      const cvs = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = wpx; c.height = hpx; return c; });
      const tex = cvs.map((c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
      const redraw = (...a) => { cvs.forEach((c, k) => { const left = k === 1, X = (z) => (left ? (z - z0) : (z1 - z)) / (z1 - z0) * wpx, Y = (y) => (1 - (y - y0) / yH) * hpx;
        draw(c.getContext('2d'), X, Y, left, wpx, hpx, ...a); }); tex.forEach((t) => { t.needsUpdate = true; }); };
      return { tex, redraw };
    }

    // ---------------------------------------------------------------- Tour coach (MCI J4500 kind)
    // A 45 ft three-axle motorcoach to its real size (13.84 m long, 2.59 m wide, 3.5 m tall): the white body with the black
    // glass band from the window line up over the roof's edge, the front cap's curve over the big two-piece windshield and
    // its header with the fleet number, the headlamp clusters in the white front, the rabbit-ear mirrors out on their arms,
    // the entry door ahead of the front axle on the right, the baggage bays between the axles, the brush-stroke swoosh down
    // each side - purple, red, orange, yellow - and the company's name on the quarters; polished aluminium wheels - the steer
    // axle, the drive axle on duals, the tag axle behind it. Inside: the driver's seat, the dash and the wheel, rows of seats
    B.coach = () => {
      WF = 0.315; WR = 0.315;
      wheelStyle = { rim: 'alcoa', rimR: 0.29, tread: 'hwy' };
      const ZN = zF - 2.3, ZT = zR + 0.685 + 3.17, DZ = 0.685, zD = zR - DZ, zG = zR + DZ, BAY = (zD - 0.78 - zF - 0.8) / 4, YW = 1.86, YG0 = 1.5, YG1 = 2.98;
      M.cWhite = new THREE.MeshPhysicalMaterial({ color: 0xf2f2ee, roughness: 0.25, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.1 });
      M.cBlack = new THREE.MeshPhysicalMaterial({ color: 0x0b0c0e, roughness: 0.2, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide });
      M.cIn = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.8, side: THREE.BackSide });
      M.cSeat = new THREE.MeshStandardMaterial({ color: 0x24305a, roughness: 0.75 });
      M.tint.color.setHex(0x182028);
      const arch = (z) => { let y = 0.42; for (const [zc, r] of [[zF, 0.66], [zD, 0.64], [zG, 0.64]]) { const d = Math.abs(z - zc); if (d < r) y = Math.max(y, RF + Math.sqrt(r * r - d * d) * 0.95); } if (z > zD && z < zG) y = Math.max(y, RF + 0.64 * 0.95); return y; };
      const section = (z) => {
        const d = z - ZN, e = ZT - z, rF = 0.45, rR = 0.22;
        let W = 1.295; if (d < rF) W -= rF - Math.sqrt(Math.max(0, rF * rF - (rF - d) * (rF - d))); if (e < rR) W -= rR - Math.sqrt(Math.max(0, rR * rR - (rR - e) * (rR - e)));
        const yR = d < 0.45 ? 3.25 + 0.25 * Math.sqrt(Math.max(0, 1 - Math.pow((0.45 - d) / 0.45, 2))) : e < 0.3 ? 3.35 + 0.15 * Math.sqrt(Math.max(0, 1 - Math.pow((0.3 - e) / 0.3, 2))) : 3.5;
        const yb = arch(z), top = (y) => (y <= 2.9 ? y : 2.9 + (y - 2.9) * (yR - 2.9) / 0.6);
        const P = [[0, yb], [W - 0.1, yb], [W - 0.015, yb + 0.04], [W, yb + 0.12]];
        for (let k = 1; k <= 3; k++) P.push([W, yb + 0.12 + (YW - yb - 0.12) * k / 4]);
        P.push([W, YW], [W - 0.04, 2.5], [W - 0.08, top(3.15)], [W - 0.16, top(3.36)], [W - 0.32, top(3.45)], [W * 0.4, top(3.49)], [0, top(3.5)]);
        return P;
      };
      const ST = stationsOf(ZN, ZT, 0.1, [...Array.from({ length: 12 }, (_, i) => ZN + i * 0.04), ...Array.from({ length: 8 }, (_, i) => ZT - i * 0.04),
        ...[zF, zD, zG].flatMap((zc) => Array.from({ length: 15 }, (_, i) => zc - 0.7 + i * 0.1))].filter((z) => z >= ZN && z <= ZT)), STA = apart(ST, 0.035);
      const liv = sideCanvas(2048, 512, ZN, ZT, 0.3, 3.25, (g, X, Y, left, w, h, hex) => {
        g.fillStyle = '#' + new THREE.Color(hex).getHexString(); g.fillRect(0, 0, w, h);
        // the black glass band, down over the windshield's wrap at the front corner and (right side) the entry door's glass
        g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, w, Y(YW));
        const xa = X(ZN), xb = X(ZN + 0.5); g.fillRect(Math.min(xa, xb), Y(YW), Math.abs(xb - xa), Y(YG0) - Y(YW));
        if (!left) { g.fillRect(Math.min(X(ZN + 0.62), X(zF - 0.72)), Y(2.98), Math.abs(X(zF - 0.72) - X(ZN + 0.62)), Y(0.95) - Y(2.98)); }
        // (the window posts: faint dark-grey lines through the band)
        g.strokeStyle = '#26282c'; g.lineWidth = 3; for (let z = ZN + 1.6; z < ZT - 0.6; z += 1.45) { g.beginPath(); g.moveTo(X(z), Y(YW + 0.05)); g.lineTo(X(z + 0.04), Y(3.15)); g.stroke(); }
        // baggage bays and the shut lines round them, the entry door's outline (right), the fuel door
        // (four bays between the axle arches - the fourth ran into the drive axle's - and the engine's side doors at the back)
        g.strokeStyle = '#75777b'; g.lineWidth = 2.5; const pane = (za, zb, y0, y1) => g.strokeRect(Math.min(X(za), X(zb)), Y(y1), Math.abs(X(zb) - X(za)), Y(y0) - Y(y1));
        for (let k = 0; k < 4; k++) pane(zF + 0.8 + k * BAY, zF + 0.8 + (k + 1) * BAY - 0.05, 0.6, 1.62);
        pane(5.32, 6.98, 0.5, 1.02); pane(7.04, 7.44, 0.5, 1.62);
        if (!left) { g.strokeStyle = '#1a1c1e'; g.lineWidth = 4; g.strokeRect(Math.min(X(ZN + 0.58), X(zF - 0.68)), Y(3.02), Math.abs(X(zF - 0.68) - X(ZN + 0.58)), Y(0.48) - Y(3.02)); }
        // the swoosh: four fat brush strokes from the back - purple, red, orange, yellow - overlapping, tapering at their
        // ends, riding a wave that peaks up at the window line and dips to the bays; a black shadow edge under each
        const path = (t) => [ZT - 0.9 - t * 10.4, 1.22 + 0.28 * t + 0.33 * (0.35 + 0.65 * Math.min(1, t / 0.4)) * Math.sin(t * Math.PI * 4.3 - 0.5)];
        const strokes = [['#5a2a8a', 0, 0.17, 0.12], ['#cf1d3a', 0.12, 0.46, 0.17], ['#f07a12', 0.42, 0.74, 0.17], ['#f8bc1c', 0.7, 1.0, 0.15]];
        for (const [col, t0, t1, hw] of strokes) for (const [fill, dy, k] of [['#0b0c0e', -0.07, 1.0], [col, 0, 1.0]]) {
          g.fillStyle = fill; g.beginPath();
          const N = 60, hAt = (t) => hw * k * Math.pow(Math.sin(Math.PI * (t - t0) / (t1 - t0)), 0.45);
          for (let n = 0; n <= N; n++) { const t = t0 + (t1 - t0) * n / N, [z, y] = path(t); g.lineTo(X(z), Y(y + dy + hAt(t))); }
          for (let n = N; n >= 0; n--) { const t = t0 + (t1 - t0) * n / N, [z, y] = path(t); g.lineTo(X(z), Y(y + dy - hAt(t) * 0.8)); }
          g.closePath(); g.fill();
        }
        g.fillStyle = 'rgba(255,255,255,0.22)';
        for (let n = 0; n < 70; n++) { const t = n / 70, [z, y] = path(t); g.fillRect(X(z) - 22, Y(y + 0.05 - (n % 4) * 0.035), 34, 2); }   // (the brush's dry streaks)
        // the name, on the quarter behind the swoosh
        g.save(); g.translate(X(ZT - 1.85), Y(1.71)); g.transform(1, 0, -0.18, 1, 0, 0);
        g.font = '900 50px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#0b0c0e';
        g.fillText('D&F TRAVEL', 0, 0); g.restore();
        g.font = 'bold 15px Arial, sans-serif'; g.fillStyle = '#0b0c0e'; g.textAlign = 'center';
        if (!left) g.fillText('SEATS 57', X(zF - 0.95), Y(1.72));
      });
      liv.redraw(paintHex); P.repaint = (hex) => { liv.redraw(hex); M.cWhite.color.setHex(hex); for (const m of M.cWhiteD) m.color.setHex(hex); };
      M.cWhite.color.setHex(paintHex); M.cWhiteD = [];
      M.cLiv = liv.tex.map((t) => new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.25, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.1 }));
      // (the window band is real tinted glass - the seats show through it, and from the driver's seat you see out of it -
      // from the windshield's wrap at the front corner back to the engine bay; the entry door's glass too)
      const glassBand = (b, z) => (b === 7 || b === 8) && z < ZT - 0.75 || (b === 6 && z < ZN + 0.48);
      const g0 = shellGeo({ stations: STA, section, z0: ZN, z1: ZT, y0: 0.3, yH: 3.25, leftSlot: (m) => (m === 0 ? 4 : m),
        mat: (b, z) => (b === 0 ? 2 : glassBand(b, z) ? 1 : b <= 9 ? 0 : 3) });
      add(body, g0, [M.cLiv[0], M.tint, M.black, M.cWhite, M.cLiv[1]], 0, 0, 0);
      add(body, g0, [M.cIn, new THREE.MeshBasicMaterial({ visible: false }), M.cIn, M.cIn, M.cIn], 0, 0, 0, 0, 0, 0, false);
      // (the window posts, black, between the panes)
      { const L = []; for (let z = ZN + 1.6; z < ZT - 0.8; z += 1.45) for (const sx of [-1, 1]) L.push(gAt(new THREE.BoxGeometry(0.03, 1.3, 0.07), sx * (section(z)[8][0] + 0.003), 2.505, z, 0, 0, sx * 0.062));
        add(body, mergeGeos(L), M.cBlack, 0, 0, 0, 0, 0, 0, false); }
      // a band round the front's curved corners from one flank to the other (off: how far it stands out of the skin, tapering
      // to nothing where it ends on the flanks), y0 to y1 high
      const wrap = (y0, y1, off, bev, on) => {
        const plan = [], R = 0.45, x0 = 1.295 - R, N = 14; for (const sd of [1, -1]) for (let k = 0; k <= N; k++) { const a = (sd > 0 ? k : N - k) / N * Math.PI / 2; plan.push([sd, a, 0]); }
        if (on) { plan.unshift([1, 0, on]); plan.push([-1, 0, on]); }   // (on: carried on that far straight down the flanks)
        const prof = [[-0.09, y0], [off - bev, y0], [off, y0 + bev], [off, y1 - bev], [off - bev, y1], [-0.02, y1]], list = [];
        for (let i = 0; i < prof.length - 1; i++) { const pos = [], idx = []; for (const [sd, a, dz] of plan) for (const [o, y] of [prof[i], prof[i + 1]]) { const oo = o < 0 ? o : o * Math.min(1, a / 0.22) + 0.001; pos.push(sd * (x0 + (R + oo) * Math.cos(a)), y, ZN + R + dz - (R + oo) * Math.sin(a)); }
          for (let k = 0; k < plan.length - 1; k++) { const p = k * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); list.push(g); }
        return mergeGeos(list); };
      // ---- the front: the white panel, the windshield (two pieces, a post between), the black header with the number;
      // headlamp clusters at the corners, the turn signals, the grille slot, the bumper and the plate
      { const F = outlineOf(section(ZN), 1);
        M.cWhiteD.push(Object.assign(M.cWhite.clone(), { side: THREE.DoubleSide }));
        add(body, polyGeo(clipY(F, 0, YG0)), M.cWhiteD[0], 0, 0, ZN - 0.002, 0, 0, 0, false);
        add(body, polyGeo(clipY(F, YG0, YG1)), M.tint, 0, 0, ZN - 0.002, 0, 0, 0, false);
        const hdr = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, w, h); g.fillStyle = '#f0f0f0'; g.font = 'bold 44px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('2033', w * 0.28, h / 2 + 2); });
        const hg = polyGeo(clipY(F, YG1, 4)); { const p = hg.attributes.position, u = []; for (let i = 0; i < p.count; i++) u.push((0.9 - p.getX(i)) / 1.8, (p.getY(i) - YG1) / 0.27); hg.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); }
        add(body, hg, new THREE.MeshStandardMaterial({ map: hdr, roughness: 0.3, side: THREE.BackSide }), 0, 0, ZN - 0.002, 0, 0, 0, false);   // (seen from outside only)
        add(body, hg, M.black, 0, 0, ZN + 0.004, 0, 0, 0, false);          // (and its back, over the windshield from the driver's seat)
        add(body, new THREE.BoxGeometry(0.05, YG1 - YG0, 0.03), M.cBlack, 0, (YG0 + YG1) / 2, ZN - 0.01, 0, 0, 0, false);
        // (a band of black under the glass, round the wipers)
        const blk = [wrap(YG0 - 0.045, YG0 + 0.075, 0.018, 0.006, 0.05), wrap(0.402, 0.65, 0.07, 0.025)], chr = [], hd = [], gls = [];   // (that band and the bumper, both carried round the corners)
        for (const sx of [-1, 1]) {
          // (the wipers: a pivot low at each side, the arm in to its blade, the blades parked side by side along the glass)
          const wz = ZN - 0.034, pv = V3(sx * 0.74, YG0 + 0.03, wz), md = V3(sx * 0.4, YG0 + 0.155, wz - 0.008);
          blk.push(gRod(pv, md, 0.0095, 8), gRod(pv.clone().add(V3(-sx * 0.09, 0, 0)), md.clone().add(V3(-sx * 0.09, 0, 0)), 0.0055, 6), gAt(cylZ(0.018, 0.02, 0.03, 12), pv.x - sx * 0.09, pv.y, pv.z + 0.008), gAt(cylZ(0.026, 0.03, 0.035, 14), pv.x, pv.y, pv.z + 0.006), gAt(new THREE.BoxGeometry(0.68, 0.02, 0.014), sx * 0.41, YG0 + 0.155, ZN - 0.03, 0, 0, sx * 0.02), gAt(new THREE.BoxGeometry(0.7, 0.026, 0.008), sx * 0.41, YG0 + 0.149, ZN - 0.013, 0, 0, sx * 0.02));
          // (the lamp clusters: a black bezel, three chrome-rimmed reflectors with their projector lenses)
          add(body, rbox(0.46, 0.19, 0.04, 0.05), M.cBlack, sx * 0.58, 0.98, ZN - 0.012, 0, 0, 0, false);
          for (const lx of [0.435, 0.58, 0.725]) { chr.push(gAt(new THREE.TorusGeometry(0.059, 0.007, 6, 22), sx * lx, 0.98, ZN - 0.034), gAt(new THREE.CircleGeometry(0.058, 24), sx * lx, 0.98, ZN - 0.0335, 0, Math.PI, 0));
            const dg = new THREE.SphereGeometry(0.04, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2); dg.scale(1, 0.4, 1); hd.push(gAt(dg, sx * lx, 0.98, ZN - 0.034, -Math.PI / 2, 0, 0)); }
          hd.push(gAt(cylZ(0.05, 0.05, 0.02, 20), sx * 0.7, 0.535, ZN - 0.072)); chr.push(gAt(new THREE.TorusGeometry(0.052, 0.006, 8, 24), sx * 0.7, 0.535, ZN - 0.082));   // the fog lamps in the bumper
          add(body, rbox(0.2, 0.055, 0.03, 0.015), M.amber, sx * 0.62, 1.125, ZN - 0.012, 0, 0, 0, false);
          // the rabbit-ear mirrors: an arm out of the roof's front corner, sweeping forward and down, the head at the glass
          const p1 = V3(sx * 1.25, 3.0, ZN - 0.15), fh = hit(g0, p1, V3(sx * 0.95, 3.15, ZN + 0.3).sub(p1)), p0 = fh.p.clone().addScaledVector(fh.n, 0.004), p2 = V3(sx * 1.32, 2.36, ZN - 0.45);   // (its foot on the skin - it ran on 25 cm through the corner's glass into the cab; its end inside the head: it stopped short and the head hung in the air)
          pipe(body, [p0, p1, V3(sx * 1.3, 2.62, ZN - 0.4), p2], 0.025, M.cBlack, 8);
          const mh = add(body, rbox(0.2, 0.42, 0.09, 0.04), M.cBlack, sx * 1.32, 2.2, ZN - 0.45); mh.rotation.y = -sx * 0.3;
          // (its two glasses, the flat one over the wide-angle one; the arm's foot on the roof's corner)
          for (const [h, y] of [[0.235, 0.065], [0.105, -0.125]]) gls.push(gAt(gAt(new THREE.PlaneGeometry(0.165, h), 0, y, 0.0465), sx * 1.32, 2.2, ZN - 0.45, 0, -sx * 0.3, 0));
          blk.push(gOn(cylZ(0.055, 0.062, 0.022, 18), fh, 0.007));
        }
        for (let k = 0; k < 4; k++) chr.push(gAt(new THREE.BoxGeometry(0.62, 0.012, 0.014), 0, 0.775 + k * 0.03, ZN - 0.03));                       // (the slot's bars)
        add(body, rbox(0.7, 0.14, 0.03, 0.03), M.cBlack, 0, 0.82, ZN - 0.012, 0, 0, 0, false);
        add(body, mergeGeos(blk), M.cBlack, 0, 0, 0); add(body, mergeGeos(chr), M.chrome, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(hd), M.head, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(gls), M.chrome, 0, 0, 0, 0, 0, 0, false);
        plateAt(body, 0, 0.535, ZN - 0.084, Math.PI, 0.95);
        spots(0.6, 0.98, ZN - 0.05);
        // the front name plate
        const np = canvasTex(256, 48, (g, w, h) => { g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, w, h); g.fillStyle = '#f0f0f0'; g.font = 'italic 900 30px "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('D&F TRAVEL', w / 2, h / 2 + 1); });
        add(body, new THREE.PlaneGeometry(0.62, 0.11), new THREE.MeshStandardMaterial({ map: np, roughness: 0.3 }), 0.55, 1.3, ZN - 0.004, 0, Math.PI, 0, false); }
      // ---- the back: white, the black band, the engine grille, the tail lamps up the corners
      { const R = outlineOf(section(ZT), 1);
        add(body, polyGeo(clipY(R, 0, YW)), M.cWhiteD[0], 0, 0, ZT + 0.002, 0, 0, 0, false);
        add(body, polyGeo(clipY(R, YW, 4)), M.cBlack, 0, 0, ZT + 0.002, 0, 0, 0, false);
        add(body, rbox(1.6, 0.55, 0.03, 0.03), M.cBlack, 0, 1.15, ZT + 0.01);
        for (let k = 0; k < 7; k++) add(body, new THREE.BoxGeometry(1.5, 0.02, 0.01), M.steel, 0, 0.92 + k * 0.07, ZT + 0.028, 0, 0, 0, false);
        for (const sx of [-1, 1]) for (const y of [0.85, 1.1, 1.35]) add(body, rbox(0.14, 0.14, 0.03, 0.05), y === 0.85 ? M.amber : M.tail, sx * 0.98, y, ZT + 0.008, 0, 0, 0, false);
        add(body, rbox(2.2, 0.22, 0.1, 0.05), M.cBlack, 0, 0.55, ZT + 0.03);
        plateAt(body, 0, 0.55, ZT + 0.094, 0, 0.95);
        // (the exhaust under the back, angled down: the diesel's smoke - P.soot - comes out there)
        P.soot = [{ p: toRoot(V3(0.85, 0.36, ZT - 0.25)), d: V3(0.1, -0.5, 1).normalize() }];
        P.tips.push(toRoot(V3(0.85, 0.36, ZT - 0.25))); }
      // the arch liners (well inside the skin's own arches: 2 cm short of the radius they cut up through the lip as black slivers)
      for (const [z, r] of [[zF, 0.66], [zD, 0.64], [zG, 0.64]]) for (const sx of [-1, 1]) {
        const lg = z === zF ? new THREE.CylinderGeometry(r - 0.055, r - 0.055, 0.5, 28, 1, true, 0, Math.PI) : new THREE.CylinderGeometry(r - 0.055, r - 0.055, 0.5, 14, 1, true, z === zD ? Math.PI / 2 : 0, Math.PI / 2);   // (the tandem's: a quarter each, fore and aft - the inner quarters hung down between the wheels like claws)
        lg.rotateZ(Math.PI / 2);
        add(body, lg, M.linerB || (M.linerB = Object.assign(M.black.clone(), { side: THREE.DoubleSide })), sx * 1.0, RF, z, 0, 0, 0, false);
      }
      // detail: the baggage doors' latches in their black cups (two to a door, by the painted shut lines), the bright moulding
      // under the windows and the rub strip along the skirt with its side markers, the engine bay's louvres in the rear
      // quarters, turn repeaters, the entry door's grab handle and lock; mud flaps; on the roof the air-conditioning pod with its
      // two condenser fans, the escape hatches on their hinges, the clearance lamps
      { const blk = [], chr = [], alu = [], amb = [], red = [], wht = [], hdR = [], XW = 1.295;
        for (const sx of [-1, 1]) {
          for (let k = 0; k < 4; k++) for (const f of [0.22, 0.78]) { const z = zF + 0.8 + (k + f) * BAY; blk.push(gAt(new THREE.BoxGeometry(0.014, 0.075, 0.17), sx * XW, 0.7, z)); chr.push(gAt(new THREE.BoxGeometry(0.014, 0.036, 0.12), sx * (XW + 0.008), 0.705, z)); }
          const zb = sx > 0 ? zF - 0.6 : ZN + 0.5; alu.push(gAt(new THREE.BoxGeometry(0.014, 0.022, ZT - 0.26 - zb), sx * XW, YW - 0.004, (ZT - 0.26 + zb) / 2));
          for (const [a, b] of [[zF + 0.72, zD - 0.7], [zG + 0.72, ZT - 0.26]]) alu.push(gAt(rbox(0.022, 0.034, b - a, 0.008), sx * XW, 0.565, (a + b) / 2));
          for (const z of [zF + 0.9, -0.3, zD - 0.9]) amb.push(gAt(new THREE.BoxGeometry(0.016, 0.028, 0.1), sx * (XW + 0.011), 0.565, z)); red.push(gAt(new THREE.BoxGeometry(0.016, 0.028, 0.1), sx * (XW + 0.011), 0.565, ZT - 0.4));
          blk.push(gAt(new THREE.BoxGeometry(0.014, 0.075, 0.17), sx * XW, 1.36, zF - 0.4)); amb.push(gAt(rbox(0.02, 0.05, 0.14, 0.008), sx * (XW + 0.006), 1.36, zF - 0.4));                       // the turn repeaters, ahead of the steer axle
          // (the louvres: a black opening in the rear quarter, its slats turned down)
          blk.push(gAt(new THREE.BoxGeometry(0.012, 0.36, 1.5), sx * XW, 0.79, 6.15)); for (let k = 0; k < 7; k++) blk.push(gAt(new THREE.BoxGeometry(0.006, 0.034, 1.46), sx * (XW + 0.014), 0.65 + k * 0.047, 6.15, 0, 0, sx * 0.75));
          for (const z of [5.42, 5.78, 6.15, 6.52, 6.88]) blk.push(gAt(new THREE.BoxGeometry(0.026, 0.36, 0.022), sx * (XW + 0.008), 0.79, z));
          blk.push(gAt(new THREE.BoxGeometry(0.014, 0.075, 0.17), sx * XW, 1.0, 7.24)); chr.push(gAt(new THREE.BoxGeometry(0.014, 0.036, 0.12), sx * (XW + 0.008), 1.005, 7.24));                              // the side door's latch
          for (const z of [zF + 0.745, zG + 0.73]) blk.push(gAt(new THREE.BoxGeometry(0.38, 0.4, 0.014), sx * 1.05, 0.35, z)), alu.push(gAt(new THREE.BoxGeometry(0.38, 0.03, 0.006), sx * 1.05, 0.17, z + 0.009));   // the mud flaps, a bright strip weighting them
        }
        // (the entry door, right side: the handle by it, the rubber down its middle between the two leaves, its lock)
        const dz = (ZN + 0.62 + zF - 0.72) / 2; blk.push(gAt(new THREE.BoxGeometry(0.012, 1.34, 0.028), XW, 1.18, dz)); chr.push(gAt(new THREE.BoxGeometry(0.012, 0.09, 0.05), XW + 0.005, 0.76, dz + 0.12));
        chr.push(gPipe([V3(XW - 0.01, 1.62, zF - 0.62), V3(XW + 0.045, 1.6, zF - 0.62), V3(XW + 0.05, 1.5, zF - 0.62), V3(XW + 0.05, 1.2, zF - 0.62), V3(XW + 0.045, 1.1, zF - 0.62), V3(XW - 0.01, 1.08, zF - 0.62)], 0.013, 8, 30));
        // (the roof)
        const top = (x, z) => hitAt(g0, V3(0, -1, 0), x, z), zP = ZT - 2.2, yP = top(0, zP).p.y;
        wht.push(gAt(rbox(1.7, 0.2, 1.8, 0.08), 0, yP + 0.08, zP));
        for (const dz2 of [-0.42, 0.42]) { const y = yP + 0.181; blk.push(gAt(new THREE.CylinderGeometry(0.32, 0.33, 0.012, 32), 0, y, zP + dz2)); for (const r of [0.08, 0.16, 0.24, 0.32]) alu.push(gAt(new THREE.TorusGeometry(r, 0.005, 4, 22), 0, y + 0.012, zP + dz2, Math.PI / 2, 0, 0)); for (let k = 0; k < 4; k++) alu.push(gAt(new THREE.BoxGeometry(0.64, 0.006, 0.01), 0, y + 0.012, zP + dz2, 0, k * Math.PI / 4, 0)); }
        for (const sx of [-1, 1]) { blk.push(gAt(new THREE.BoxGeometry(0.012, 0.1, 1.4), sx * 0.85, yP + 0.075, zP)); for (let k = 0; k < 3; k++) alu.push(gAt(new THREE.BoxGeometry(0.004, 0.026, 1.36), sx * 0.86, yP + 0.045 + k * 0.03, zP, 0, 0, sx * 0.5)); }
        for (const z of [ZN + 3.2, ZN + 7.5]) { const y = top(0, z).p.y; blk.push(gAt(rbox(0.72, 0.05, 0.72, 0.02), 0, y + 0.01, z)); wht.push(gAt(rbox(0.64, 0.05, 0.64, 0.022), 0, y + 0.045, z)); for (const x of [-0.2, 0.2]) blk.push(gAt(new THREE.BoxGeometry(0.09, 0.022, 0.07), x, y + 0.066, z + 0.31)); }
        for (const x of [-0.8, -0.17, 0, 0.17, 0.8]) { const h = top(x, ZN + (Math.abs(x) > 0.5 ? 0.3 : 0.14)); if (h) amb.push(gOn(rbox(0.1, 0.042, 0.04, 0.014), h, 0.012, V3(0, 0, 1))); }
        for (const x of [-0.85, 0.85]) { const h = top(x, ZT - 0.2); if (h) red.push(gOn(rbox(0.1, 0.042, 0.04, 0.014), h, 0.012, V3(0, 0, 1))); }
        // (the back: the engine door's shut line, its two hinges and latches; dark bezels behind the lamps, white reversing lamps
        // over them, the high brake lamp, the reversing camera; the diesel's tailpipe down to its tip)
        for (const [w, h, x, y] of [[1.74, 0.01, 0, 1.79], [1.74, 0.01, 0, 0.7], [0.01, 1.09, -0.87, 1.245], [0.01, 1.09, 0.87, 1.245]]) blk.push(gAt(new THREE.BoxGeometry(w, h, 0.006), x, y, ZT + 0.003));
        for (const sx of [-1, 1]) { blk.push(gAt(rbox(0.2, 0.92, 0.018, 0.04), sx * 0.98, 1.21, ZT + 0.004), gAt(cylX(0.016, 0.016, 0.2, 10), sx * 0.55, 1.795, ZT + 0.016)); chr.push(gAt(rbox(0.13, 0.04, 0.02, 0.008), sx * 0.68, 0.765, ZT + 0.01));
          chr.push(gAt(new THREE.TorusGeometry(0.058, 0.007, 8, 24), sx * 0.98, 1.57, ZT + 0.014)); hdR.push(gAt(cylZ(0.055, 0.055, 0.014, 22), sx * 0.98, 1.57, ZT + 0.012)); }
        red.push(gAt(rbox(0.7, 0.035, 0.024, 0.01), 0, 1.955, ZT + 0.01)); blk.push(gAt(rbox(0.12, 0.05, 0.05, 0.014), 0, 1.83, ZT + 0.022));
        add(body, mergeGeos(hdR), M.rev, 0, 0, 0, 0, 0, 0, false);
        add(body, mergeGeos([gPipe([V3(0.85, 0.52, ZT - 0.95), V3(0.85, 0.45, ZT - 0.7), V3(0.85, 0.42, ZT - 0.45), V3(0.85, 0.365, ZT - 0.26)], 0.055, 14, 20)]), M.steelD || (M.steelD = Object.assign(M.steel.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
        add(body, mergeGeos(wht), M.cWhite, 0, 0, 0); add(body, mergeGeos(blk), M.cBlack, 0, 0, 0); for (const [L, m] of [[chr, M.chrome], [alu, M.alu], [amb, M.amber], [red, M.tail]]) add(body, mergeGeos(L), m, 0, 0, 0, 0, 0, 0, false); }
      // ---- inside: the floor, the driver's seat and the dash, a big flat wheel; seats in rows down the aisle
      add(body, new THREE.BoxGeometry(2.4, 0.06, ZT - ZN - 0.6), M.grey, 0, 1.38, (ZN + ZT) / 2);
      // (the dash, its front corners rounded with the body's - square, they came out through the skin at both corners)
      { const sh = new THREE.Shape(), R = 0.4, x1 = 1.235, z0 = 0.06, z1 = 0.57; sh.moveTo(-x1, -z1); sh.lineTo(x1, -z1); sh.lineTo(x1, -z0 - R); sh.absarc(x1 - R, -z0 - R, R, 0, Math.PI / 2, false); sh.lineTo(-x1 + R, -z0); sh.absarc(-x1 + R, -z0 - R, R, Math.PI / 2, Math.PI, false); sh.closePath();
        const dg = new THREE.ExtrudeGeometry(sh, { depth: 0.31, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelOffset: -0.02, bevelSegments: 3, curveSegments: 10 }); dg.rotateX(-Math.PI / 2); add(body, dg, M.black, 0, YG0 - 0.255, ZN); }
      // (the instrument binnacle standing off the dash, its live display over the wheel's hub, and a row of rocker switches beside it)
      add(body, rbox(0.5, 0.4, 0.14, 0.04), M.black, -0.62, 1.74, ZN + 0.42, -0.35, 0, 0); cluster = { parent: body, pos: V3(-0.62, 1.74 + 0.1 * Math.cos(0.35) + 0.071 * Math.sin(0.35), ZN + 0.42 - 0.1 * Math.sin(0.35) + 0.071 * Math.cos(0.35)), rot: -0.35, w: 0.34, h: 0.15 };
      { const L = []; for (let k = 0; k < 7; k++) L.push(gAt(new THREE.BoxGeometry(0.024, 0.012, 0.04), -0.27 + k * 0.034, 1.581, ZN + 0.45)); add(body, mergeGeos(L), M.grey, 0, 0, 0, 0, 0, 0, false); }
      add(body, rbox(0.55, 0.12, 0.55, 0.05), M.seat, -0.62, 1.62, ZN + 1.25);
      add(body, rbox(0.55, 0.75, 0.12, 0.05), M.seat, -0.62, 2.0, ZN + 1.52, 0.15, 0, 0);
      add(body, mergeGeos([gAt(rbox(0.32, 0.2, 0.1, 0.04), -0.62, 2.48, ZN + 1.6, 0.15, 0, 0), gAt(new THREE.CylinderGeometry(0.17, 0.2, 0.18, 20), -0.62, 1.485, ZN + 1.27), ...[-0.33, -0.91].map((x) => gAt(rbox(0.07, 0.05, 0.36, 0.02), x, 1.86, ZN + 1.36))]), M.seat, 0, 0, 0);   // (its headrest, air-ride pedestal and armrests)
      // (the passengers' seats, merged: cushions and backs, white headrest covers, their pedestals; the luggage racks over them;
      // a rail behind the driver and a stanchion at the stairs)
      { const st = [], cv = [], leg = [], alu = []; let zE1 = 0;
        for (let z = ZN + 2.3; z < ZT - 1.5; z += 0.82) { zE1 = z; for (const x of [-0.95, -0.5, 0.5, 0.95]) {
          st.push(gAt(rbox(0.42, 0.1, 0.45, 0.04), x, 1.85, z), gAt(rbox(0.42, 0.7, 0.1, 0.04), x, 2.2, z + 0.25, 0.12, 0, 0)); cv.push(gAt(gAt(new THREE.BoxGeometry(0.32, 0.2, 0.112), 0, 0.256, 0), x, 2.2, z + 0.25, 0.12, 0, 0)); }
          for (const sx of [-1, 1]) { leg.push(gAt(new THREE.BoxGeometry(0.5, 0.4, 0.05), sx * 0.72, 1.61, z)); alu.push(gAt(new THREE.BoxGeometry(0.035, 0.035, 0.34), sx * 0.27, 2.08, z + 0.08), gAt(new THREE.BoxGeometry(0.03, 0.2, 0.04), sx * 0.27, 1.97, z + 0.2)); } }
        const z0 = ZN + 2.1, L2 = zE1 + 0.4 - z0; for (const sx of [-1, 1]) { leg.push(gAt(rbox(0.42, 0.045, L2, 0.015), sx * 0.96, 2.92, z0 + L2 / 2)); alu.push(gAt(cylZ(0.014, 0.014, L2, 8), sx * 0.76, 2.985, z0 + L2 / 2)); for (let k = 0; k <= 8; k++) alu.push(gAt(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6), sx * 0.76, 2.955, z0 + 0.05 + k * (L2 - 0.1) / 8)); }
        alu.push(gPipe([V3(-1.15, 1.41, ZN + 1.86), V3(-1.15, 2.2, ZN + 1.86), V3(-1.1, 2.3, ZN + 1.86), V3(-0.4, 2.3, ZN + 1.86), V3(-0.32, 2.2, ZN + 1.86), V3(-0.32, 1.41, ZN + 1.86)], 0.017, 8, 40), gRod(V3(0.36, 1.41, ZN + 1.75), V3(0.36, 3.42, ZN + 1.75), 0.017, 8));
        add(body, mergeGeos(st), M.cSeat, 0, 0, 0); add(body, mergeGeos(cv), M.white, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(leg), M.grey, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(alu), M.alu, 0, 0, 0, 0, 0, 0, false); }
      SW = steering(V3(-0.62, 2.0, ZN + 0.75), 1.05, 0.25);
      driver = person({ hip: V3(-0.62, 1.7, ZN + 1.28), lean: 0.2, hands: [V3(-0.82, 2.03, ZN + 0.8), V3(-0.42, 2.03, ZN + 0.8)],
        knee: { dx: 0.1, y: 1.82, z: ZN + 0.9 }, foot: { dx: 0.12, y: 1.45, z: ZN + 0.62 }, helmet: false });
      P.hideCockpit.push(driver);
      // ---- the tandem: the physics' rear wheel is the pair - the drive axle (duals) drawn ahead of it, the tag axle behind
      P.tandem = { dz: DZ };
      // (the three axles between the wheels, up and down with them: the steer axle's beam, the drive axle with its differential,
      // the tag axle's tube - the tag wheels turning with the drivers')
      { const ax = [[gAt(rbox(1.72, 0.1, 0.1, 0.02), 0, -0.02, 0)], [gAt(cylX(0.08, 0.08, 1.9, 14), 0, 0, 0), gAt(new THREE.SphereGeometry(0.22, 18, 12), 0, 0, 0)], [gAt(cylX(0.075, 0.075, 1.6, 14), 0, 0, 0)]].map((L) => { for (const sx of [-1, 1]) L.push(gAt(new THREE.CylinderGeometry(0.13, 0.13, 0.34, 18), sx * 0.5, 0.44, 0), gAt(new THREE.CylinderGeometry(0.09, 0.1, 0.28, 16), sx * 0.5, 0.15, 0), gAt(new THREE.TorusGeometry(0.125, 0.03, 8, 20), sx * 0.5, 0.4, 0, Math.PI / 2, 0, 0)); return add(body, mergeGeos(L), M.black, 0, 0, 0); });   // (on their air springs, up to the body)
        P.rcSusp = (wheels) => { ax.forEach((m, r) => { const a = wheels[r ? 2 : 0].corner.position, b = wheels[r ? 3 : 1].corner.position; m.position.set(0, (a.y + b.y) / 2 + cgH, (a.z + b.z) / 2 - zOff + (r === 1 ? -DZ : r === 2 ? DZ : 0)); m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x); });
          for (const w of wheels) if (w.tag) w.tag.rotation.x = w.spin.rotation.x; }; }
    };
    // ---------------------------------------------------------------- Demolition-derby school bus
    // A conventional school bus stripped for the derby (10.6 m over the cowcatcher, 2.44 m wide, 3.05 m to the roof): the
    // hood and black fenders out front, the body box behind with every pane knocked out - open windows on black posts, a
    // steel mesh over the windshield - the faded yellow-orange paint under a green band and a black skirt, sprayed all over
    // with the crew's graffiti (GFP 95, the drivers' names, a phone number, smileys); orange steel wheels, duals at the
    // back. Inside: green seats, a roll cage round the driver in their helmet. The cowcatcher (opts.cow): a solid welded
    // V-plow of steel plate on a pipe frame, braced off the bumper
    B.busderby = () => {
      WF = 0.28; WR = 0.28;
      wheelStyle = { rim: 'busOrange', rimR: 0.29, tread: 'hwy' };
      const ZW = -2.3, ZT = 4.5, W0 = 1.22, YS = 1.78, YT = 2.48, ZB = -4.25, COW = opts.cow !== false;
      M.dBase = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide });
      M.dBlack = new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide });
      M.dSteel = new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.55, metalness: 0.7, side: THREE.DoubleSide });
      M.dRust = new THREE.MeshStandardMaterial({ color: 0x6a4a34, roughness: 0.8, metalness: 0.3, side: THREE.DoubleSide });
      M.dSeat = new THREE.MeshStandardMaterial({ color: 0x2f6a3e, roughness: 0.6 });
      M.dIn = new THREE.MeshStandardMaterial({ color: 0x3a3a36, roughness: 0.8, side: THREE.BackSide });
      M.dInD = new THREE.MeshStandardMaterial({ color: 0x3a3a36, roughness: 0.8, side: THREE.DoubleSide });
      // ---- the body box: sections with the window band open between the posts (and the entry door on the right)
      const arch = (z) => { const d = Math.abs(z - zR), r = 0.64; return d < r ? Math.max(0.78, RR + Math.sqrt(r * r - d * d) * 0.96) : 0.78; };
      const section = (z) => {
        const e = ZT - z, W = W0 - (e < 0.12 ? 0.12 - Math.sqrt(Math.max(0, 0.0144 - (0.12 - e) * (0.12 - e))) : 0), yb = arch(z);
        return [[0, yb], [W - 0.05, yb], [W, yb + 0.05], [W, 1.15], [W, 1.45], [W, YS], [W - 0.03, YT], [W - 0.05, 2.62], [W - 0.15, 2.85], [W - 0.4, 2.98], [W * 0.4, 3.04], [0, 3.05]];
      };
      const posts = []; for (let z = ZW + 0.55; z < ZT - 0.3; z += 0.76) posts.push(z);
      const isPost = (z) => posts.some((p) => Math.abs(z - p) < 0.045) || z < ZW + 0.12 || z > ZT - 0.25;
      const ST = stationsOf(ZW, ZT, 0.08, [...posts.flatMap((p) => [p - 0.045, p + 0.045]), ZW + 0.12, ZT - 0.25, ZT - 0.12, -2.25, -1.52, ...Array.from({ length: 15 }, (_, i) => zR - 0.7 + i * 0.1)]);
      const STA = apart(ST), liv = sideCanvas(2048, 512, ZW, ZT, 0.7, 2.45, (g, X, Y, left, w, h, hex) => {
        const base = '#' + new THREE.Color(hex).getHexString(), Rx = (z0, z1, y0, y1) => [Math.min(X(z0), X(z1)), Y(y1), Math.abs(X(z1) - X(z0)), Y(y0) - Y(y1)];
        g.fillStyle = base; g.fillRect(0, 0, w, h);
        g.fillStyle = '#121214'; g.fillRect(...Rx(ZW, ZT, 0.6, 1.16));
        g.fillStyle = '#2c7a38'; g.fillRect(...Rx(ZW, ZT, 1.16, 1.45));
        g.fillStyle = '#121214'; for (const y of [1.16, 1.45, 1.77]) g.fillRect(...Rx(ZW, ZT, y - 0.02, y + 0.02));
        g.fillRect(...Rx(ZW, ZT, YT, YT + 0.08));
        // (the posts black, the window band behind them dark - the open windows show the inside)
        for (const p of posts) g.fillRect(...Rx(p - 0.05, p + 0.05, YS, YT));
        // the graffiti: big GFP 95 across the green band, names and numbers round it, smileys, NAR up on the roof's edge
        const tag = (txt, z, y, px, fill, stroke, rot, font) => { g.save(); g.translate(X(z), Y(y)); g.rotate(rot || 0); g.font = (font || 'bold') + ' ' + px + 'px "Comic Sans MS", "Marker Felt", "Segoe Print", cursive';
          g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (stroke) { g.lineWidth = Math.max(4, px * 0.12); g.strokeStyle = stroke; g.strokeText(txt, 0, 0); } g.fillStyle = fill; g.fillText(txt, 0, 0); g.restore(); };
        const smile = (z, y, r, col) => { g.save(); g.strokeStyle = col; g.lineWidth = 5; g.beginPath(); g.arc(X(z), Y(y), r, 0, Math.PI * 2); g.stroke();
          g.beginPath(); g.arc(X(z), Y(y) + 3, r * 0.6, 0.2, Math.PI - 0.2); g.stroke(); g.fillStyle = col; g.fillRect(X(z) - r * 0.4, Y(y) - r * 0.35, 5, 7); g.fillRect(X(z) + r * 0.3, Y(y) - r * 0.35, 5, 7); g.restore(); };
        tag('GFP', 1.6, 1.42, 150, '#f2dd2a', '#121214', -0.05, '900');
        tag('95', -0.35, 1.47, 160, '#f2dd2a', '#121214', 0.04, '900');
        tag('Dave', 0.55, 1.64, 54, '#f4f4f4', '#121214');
        tag('Lawn', 0.6, 1.25, 52, '#f4f4f4', '#121214');
        tag('Nick 69', -1.35, 1.64, 50, '#f4f4f4', '#121214');
        tag('Davis', -1.25, 1.33, 40, '#f2dd2a', null);
        tag('Corey', -1.5, 1.2, 36, '#f2dd2a', null);
        tag('724 448 ' + (left ? '1095' : '6612'), 0.4, 1.02, 40, '#f4f4f4', null);
        tag('ANMJ', 3.45, 1.3, 70, '#f4f4f4', '#121214'); smile(2.75, 1.3, 22, '#f4f4f4');
        tag('TMJ', 3.6, 1.0, 58, '#f4f4f4', null); smile(3.05, 1.0, 20, '#f4f4f4');
        tag('ONS', 4.0, 1.6, 54, '#f2dd2a', '#121214'); smile(2.0, 0.95, 18, '#f2dd2a');
        tag('NAR', 2.5, 2.7, 64, '#121214', null, 0, '900');
        g.strokeStyle = 'rgba(30,140,60,0.8)'; g.lineWidth = 8; g.beginPath(); g.moveTo(X(1.9), Y(1.55)); g.quadraticCurveTo(X(1.5), Y(1.3), X(1.2), Y(1.55)); g.stroke();
      });
      liv.redraw(paintHex); P.repaint = (hex) => { liv.redraw(hex); M.dBase.color.setHex(hex); };
      M.dLiv = liv.tex.map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.05 }));
      const door = (z, b) => z > -2.25 && z < -1.52 && b >= 3 && b <= 5;
      const g0 = shellGeo({ stations: STA, section, z0: ZW, z1: ZT, y0: 0.7, yH: 2.45, leftSlot: (m) => (m === 0 ? 4 : m),
        mat: (b, z) => { if (b === 0) return 2; if (b === 5 && !isPost(z)) return -1; return b <= 8 ? 0 : 3; } });
      // (the entry door: the right side only - its bands are left open by a second pass that drops those faces, down to the
      // skirt for the step: cut at y 1.0 only every other triangle of that band went, a row of teeth along the sill)
      { const idx = g0.index.array, pos = g0.attributes.position, keep = [], groups = g0.groups.map((gr) => Object.assign({}, gr));
        let o = 0; const ng = [];
        for (const gr of groups) { const st = keep.length;
          for (let k = gr.start; k < gr.start + gr.count; k += 3) {
            const a = idx[k], b = idx[k + 1], c = idx[k + 2], cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3, cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
            if (cx > 0.5 && cz > -2.25 && cz < -1.52 && cy > 0.9 && cy < YT) continue; keep.push(a, b, c);
          }
          ng.push({ start: st, count: keep.length - st, materialIndex: gr.materialIndex }); }
        g0.setIndex(keep); g0.clearGroups(); for (const gr of ng) g0.addGroup(gr.start, gr.count, gr.materialIndex); void o; void door; }
      add(body, g0, [M.dLiv[0], M.tint, M.dBlack, M.dBase, M.dLiv[1]], 0, 0, 0);
      add(body, g0, [M.dIn, M.dIn, M.dIn, M.dIn, M.dIn], 0, 0, 0, 0, 0, 0, false);
      // ---- the front wall (the windshield's two openings behind a mesh) and the back (the emergency door, its window
      // out, tail lamps); the roof's warning lamps, front and back
      // (the screen: welded wire, 10 cm squares of 8 mm rod - it keeps the debris out and you see through it)
      const screen = (w, h) => { const L = [];
        for (let x = -w / 2; x <= w / 2 + 1e-6; x += 0.1) { const b = new THREE.BoxGeometry(0.008, h, 0.008); b.translate(x, 0, 0); L.push(b); }
        for (let y = -h / 2 + 0.05; y < h / 2; y += 0.1) { const b = new THREE.BoxGeometry(w, 0.008, 0.008); b.translate(0, y, 0.006); L.push(b); }
        return mergeGeos(L); };
      const scr = screen(2.2, YT - YS);
      for (const [z, f] of [[ZW, -1], [ZT, 1]]) {
        const O = outlineOf(section(z), 1), lower = clipY(O, 0, YS), upper = clipY(O, YT, 4);
        add(body, polyGeo(lower), M.dBase, 0, 0, z, 0, 0, 0, false); add(body, polyGeo(upper), M.dBase, 0, 0, z, 0, 0, 0, false);
        // (inside, the walls are the interior's grey, not the paint)
        add(body, polyGeo(lower), M.dInD, 0, 0, z - f * 0.012, 0, 0, 0, false); add(body, polyGeo(upper), M.dInD, 0, 0, z - f * 0.012, 0, 0, 0, false);
        for (const sx of [-1, 1]) add(body, new THREE.BoxGeometry(f < 0 ? 0.12 : 0.3, YT - YS, 0.04), M.dBlack, sx * (f < 0 ? 1.12 : 1.0), (YS + YT) / 2, z, 0, 0, 0, false);
        add(body, new THREE.BoxGeometry(0.08, YT - YS, 0.04), M.dBlack, 0, (YS + YT) / 2, z, 0, 0, 0, false);
        add(body, scr, M.dSteel, 0, (YS + YT) / 2, z + f * 0.035, 0, f < 0 ? Math.PI : 0, 0, false);
        for (const sx of [-1, -0.6, 0.6, 1]) add(body, cylZ(0.07, 0.07, 0.06, 14), Math.abs(sx) > 0.8 ? M.tail : M.amber, sx * 0.95, 2.78, z + f * 0.03);
        const pl = canvasTex(256, 48, (g, w, h) => { g.fillStyle = '#f2c21b'; g.fillRect(0, 0, w, h); g.fillStyle = '#121214'; g.font = 'bold 34px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SCHOOL BUS', w / 2, h / 2 + 1); g.strokeStyle = 'rgba(30,140,60,0.9)'; g.lineWidth = 7; g.beginPath(); g.moveTo(20, 38); g.lineTo(230, 12); g.stroke(); });
        add(body, new THREE.PlaneGeometry(1.1, 0.21), new THREE.MeshStandardMaterial({ map: pl, roughness: 0.5 }), 0, 2.72, z + f * 0.035, 0, f < 0 ? Math.PI : 0, 0, false);
      }
      for (const sx of [-1, 1]) add(body, rbox(0.12, 0.3, 0.03, 0.03), M.tail, sx * 0.95, 1.25, ZT + 0.02, 0, 0, 0, false);
      add(body, rbox(2.35, 0.24, 0.16, 0.05), M.dBlack, 0, 0.72, ZT + 0.06);
      // (the diesel's exhaust out the right side behind the duals; the V8s' headers dump there too)
      hollowTip(body, V3(1.23, 0.62, zR + 0.95), V3(1, 0, 0), 0.058, 0.064, 0.24, M.dSteel, 20);
      P.soot = [{ p: toRoot(V3(1.24, 0.62, zR + 0.95)), d: V3(1, -0.2, 0.15).normalize() }];
      P.tips.push(Object.assign(toRoot(V3(1.24, 0.62, zR + 0.95)), { dir: P.soot[0].d }));
      // ---- the hood, the grille and its lamps, the black fenders, the bumper
      let hoodG = null;
      { const hood = new THREE.Shape(); hood.moveTo(ZB + 0.13, 0.9); hood.lineTo(ZB + 0.13, 1.42); hood.quadraticCurveTo(ZB + 0.25, 1.52, ZB + 0.6, 1.53); hood.lineTo(ZW, 1.66); hood.lineTo(ZW, 0.9); hood.closePath();
        const hg = new THREE.ExtrudeGeometry(hood, { depth: 1.2, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 4, curveSegments: 8 });
        hg.rotateY(Math.PI / 2); hg.scale(1, 1, -1); hg.translate(-0.6, 0, 0); { const p = hg.attributes.position; for (let k = 0; k < p.count; k += 3) { const t = p.getX(k + 1), u = p.getY(k + 1), v = p.getZ(k + 1); p.setXYZ(k + 1, p.getX(k + 2), p.getY(k + 2), p.getZ(k + 2)); p.setXYZ(k + 2, t, u, v); } } hg.computeVertexNormals();
        hoodG = hg; add(body, hg, M.dBase, 0, 0, 0);
        add(body, rbox(1.12, 0.55, 0.04, 0.03), M.dBlack, 0, 1.15, ZB + 0.08);
        for (let k = 0; k < 6; k++) add(body, new THREE.BoxGeometry(1.0, 0.025, 0.02), M.chrome, 0, 0.95 + k * 0.08, ZB + 0.055, 0, 0, 0, false);
        for (const sx of [-1, 1]) {
          // (the fender: a black shell over the front wheel, the round lamps on its nose; the half from theta 0 is the top
          // half once it's turned - from -90 deg it covered the wheel's back half and ran 12 cm into the ground under the axle)
          // (one pressing 4 cm thick now, off the cowl over the tyre and out flat to the nose, its inner edge on the hood's side)
          const pr = [], a0 = 0.72, a1 = 2.44, yA = RF + 0.02; for (let k = 0; k <= 16; k++) { const a = a0 + (a1 - a0) * k / 16; pr.push([zF + 0.69 * Math.cos(a), yA + 0.69 * Math.sin(a)]); }
          pr.push([zF - 0.62, 0.968], [zF - 1.16, 0.955], [zF - 1.19, 0.94], [zF - 1.19, 0.86], [zF - 1.16, 0.86], [zF - 1.14, 0.912], [zF - 0.62, 0.925]); for (let k = 16; k >= 0; k--) { const a = a0 + (a1 - a0) * k / 16; pr.push([zF + 0.65 * Math.cos(a), yA + 0.65 * Math.sin(a)]); }
          add(body, profile(pr, 0.58, 0.012), M.dBlack, sx * 0.92, 0, 0);
          // (the headlamp: a bucket on its stalk off the fender, the rim, a domed lens)
          add(body, mergeGeos([gAt(latheX([[0.001, 0.13], [0.05, 0.12], [0.095, 0.06], [0.108, 0], [0.108, -0.03]], 24), sx * 0.85, 1.22, zF - 0.95, 0, -Math.PI / 2, 0), gRod(V3(sx * 0.85, 0.95, zF - 0.91), V3(sx * 0.85, 1.13, zF - 0.91), 0.022, 10), gAt(new THREE.CylinderGeometry(0.045, 0.05, 0.016, 14), sx * 0.85, 0.968, zF - 0.91)]), M.dBlack, 0, 0, 0);
          add(body, new THREE.TorusGeometry(0.1, 0.014, 10, 32), M.chrome, sx * 0.85, 1.22, zF - 0.985, 0, 0, 0, false);
          { const dg = new THREE.SphereGeometry(0.096, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2); dg.scale(1, 0.26, 1); add(body, dg, M.head, sx * 0.85, 1.22, zF - 0.98, -Math.PI / 2, 0, 0, false); }
        }
        add(body, rbox(2.38, 0.24, 0.16, 0.05), M.dBlack, 0, 0.72, ZB);
        add(body, rbox(0.3, 0.15, 0.012, 0.006), M.white, 0, 0.72, ZB - 0.085, 0, 0, 0, false);
        spots(0.85, 1.22, zF - 1.0); }
      // ---- the cowcatcher: a solid V of 10 mm steel plate off the bumper to a point 0.8 m ahead - the two plates welded up
      // the point, a pipe along their top and bottom edges and down the point and the ends, two stiffeners welded across
      // the face, braces back to the frame behind. The plate scraped bright, rusting, a tag sprayed on it
      if (COW) {
        // (raked: the bottom edge 0.35 m further out than the top, both a V to the point)
        const yT0 = 1.08, yB0 = 0.2, tipT = ZB - 0.62, tipB = ZB - 0.98, wT = 1.2, wB = 1.15, zT0 = ZB - 0.04, zB0 = ZB - 0.32, TH = 0.04;
        const top = (u) => V3(u * wT, yT0 + 0.05 * (1 - Math.abs(u)), zT0 + (tipT - zT0) * (1 - Math.abs(u))), bot = (u) => V3(u * wB, yB0, zB0 + (tipB - zB0) * (1 - Math.abs(u)));
        const plateTex = canvasTex(1024, 256, (g, w, h) => {
          g.fillStyle = '#4e4b47'; g.fillRect(0, 0, w, h);
          // (mill scale in blotches, rust bleeding down from the top edge and round the welds, bright scrapes from hits)
          for (let k = 0; k < 90; k++) { const x = Math.random() * w, y = Math.random() * h, r = 8 + Math.random() * 40, v = 62 + Math.random() * 30;
            g.fillStyle = `rgba(${v},${v - 4},${v - 9},0.35)`; g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2); g.fill(); }
          for (let k = 0; k < 26; k++) { const x = Math.random() * w, y = Math.random() * h * 0.9, r = 10 + Math.random() * 46, gr = g.createRadialGradient(x, y, 0, x, y, r);
            gr.addColorStop(0, 'rgba(126,64,28,0.75)'); gr.addColorStop(1, 'rgba(126,64,28,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
          for (let k = 0; k < 40; k++) { const x = Math.random() * w; g.strokeStyle = 'rgba(120,62,26,0.45)'; g.lineWidth = 2 + Math.random() * 4; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (Math.random() - 0.5) * 10, 30 + Math.random() * 120); g.stroke(); }
          for (let k = 0; k < 34; k++) { const x = Math.random() * w, y = 30 + Math.random() * (h - 40), l = 40 + Math.random() * 140, a = (Math.random() - 0.5) * 0.22;
            g.strokeStyle = `rgba(${150 + Math.random() * 40},${148 + Math.random() * 40},${140 + Math.random() * 40},${0.18 + Math.random() * 0.22})`; g.lineWidth = 1 + Math.random() * 2;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
          // (the weld bead up the point, and a tag in the bus's yellow)
          g.strokeStyle = '#2e2b28'; g.lineWidth = 7; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke(); g.setLineDash([]);
          g.save(); g.translate(w * 0.3, h * 0.55); g.rotate(-0.06); g.font = '900 86px "Comic Sans MS", "Marker Felt", "Segoe Print", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#121214'; g.strokeText('GFP', 0, 0); g.fillStyle = '#f2dd2a'; g.fillText('GFP', 0, 0); g.restore();
          g.save(); g.translate(w * 0.72, h * 0.5); g.rotate(0.05); g.font = 'bold 54px "Comic Sans MS", "Marker Felt", "Segoe Print", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 6; g.strokeStyle = '#121214'; g.strokeText('95', 0, 0); g.fillStyle = '#f4f4f4'; g.fillText('95', 0, 0); g.restore();
        });
        M.dPlate = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.72, metalness: 0.45, side: THREE.DoubleSide });
        for (const sx of [-1, 1]) {
          // (the face, mapped across the whole V as you look at it from ahead: u from its right end (-x) to its left)
          const A = top(sx), B = top(0), C = bot(0), D = bot(sx), uv = (p) => [0.5 - 0.5 * p.x / wT, (p.y - yB0) / (yT0 + 0.05 - yB0)];
          const fg = new THREE.BufferGeometry(), P4 = sx < 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C];
          fg.setAttribute('position', new THREE.Float32BufferAttribute(P4.flatMap((p) => [p.x, p.y, p.z]), 3));
          fg.setAttribute('uv', new THREE.Float32BufferAttribute(P4.flatMap(uv), 2)); fg.computeVertexNormals();
          add(body, fg, M.dPlate, 0, 0, 0);
          // (its back and its edges: the plate's thickness and the shadowed back, 4 cm behind)
          const v8 = [A, B, C, D].map((p) => [p.x, p.y, p.z]).concat([A, B, C, D].map((p) => [p.x, p.y, p.z + TH]));
          add(body, facesGeo(v8, [[4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4]]), M.dSteel, 0, 0, 0);
          pipe(body, [top(sx), top(sx * 0.5), top(0)], 0.055, M.dSteel, 8);
          pipe(body, [bot(sx), bot(sx * 0.5), bot(0)], 0.05, M.dSteel, 8);
          tubeAB(body, top(sx), bot(sx), 0.045, M.dSteel, 8);
          for (const t of [0.35, 0.68]) { const a = top(sx).lerp(bot(sx), t), b = top(0).lerp(bot(0), t); pipe(body, [a, a.clone().lerp(b, 0.5).setZ((a.z + b.z) / 2 - 0.02), b], 0.025, M.dRust, 6); }
          tubeAB(body, V3(sx * 0.55, 0.62, ZB - 0.05), V3(sx * 0.3, 0.45, tipB + 0.4), 0.045, M.dSteel, 8);
          tubeAB(body, V3(sx * 0.9, 1.0, ZB - 0.05), V3(sx * 0.9, 0.72, ZB + 0.08), 0.05, M.dSteel, 8);
        }
        tubeAB(body, top(0), bot(0), 0.06, M.dSteel, 10);
        // (a skid plate along the bottom of the V)
        for (const sx of [-1, 1]) add(body, facesGeo([[sx * wB, yB0 - 0.02, zB0], [sx * wB, yB0 + 0.16, zB0 + 0.05], [0, yB0 + 0.16, tipB + 0.05], [0, yB0 - 0.02, tipB]], [[0, 1, 2, 3]]), M.dSteel, 0, 0, 0, 0, 0, 0, true);
      }
      // detail: the pressed rub rails down both sides, on the livery's own black lines and sprayed over with it like the panels
      // between them; the stop arm folded on the left flank under the driver's window, the crossview mirrors on the fenders
      { const rail = (sd, za, zb) => { const pos = [], uv = [], X0 = W0 - 0.004, X1 = W0 + 0.02, h = 0.022;
          const quad = (a, b, c, d) => { for (const p of sd > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) { pos.push(sd * p[0], p[1], p[2]); uv.push(sd > 0 ? (ZT - p[2]) / (ZT - ZW) : (p[2] - ZW) / (ZT - ZW), (p[1] - 0.7) / 2.45); } };
          for (const y of [1.16, 1.45, YS - 0.022]) { const q = (x, dy, z) => [x, y + dy, z];
            quad(q(X1, -h * 0.7, zb), q(X1, -h * 0.7, za), q(X1, h * 0.7, za), q(X1, h * 0.7, zb)); quad(q(X1, h * 0.7, zb), q(X1, h * 0.7, za), q(X0, h, za), q(X0, h, zb)); quad(q(X0, -h, zb), q(X0, -h, za), q(X1, -h * 0.7, za), q(X1, -h * 0.7, zb));
            quad(q(X1, -h * 0.7, za), q(X0, -h, za), q(X0, h, za), q(X1, h * 0.7, za)); quad(q(X0, -h, zb), q(X1, -h * 0.7, zb), q(X1, h * 0.7, zb), q(X0, h, zb)); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
        add(body, rail(1, -1.46, ZT - 0.14), M.dLiv[0], 0, 0, 0, 0, 0, 0, false); add(body, rail(-1, ZW + 0.02, ZT - 0.14), M.dLiv[1], 0, 0, 0, 0, 0, 0, false); }
      const blk = [], stl = [], chr = [], red = [], red2 = [], amb = [], yel = [], cage = [];
      { const xs = -W0 - 0.05, ys = 1.5, zs = -1.97, oc = new THREE.Shape(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; k ? oc.lineTo(Math.cos(a) * 0.22, Math.sin(a) * 0.22) : oc.moveTo(Math.cos(a) * 0.22, Math.sin(a) * 0.22); }
        const sg = new THREE.ShapeGeometry(oc), uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.44 + 0.5, uv.getY(i) / 0.44 + 0.5);
        const sm = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g, w) => { g.fillStyle = '#f0f0ee'; g.fillRect(0, 0, w, w); g.fillStyle = '#b81616'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; g.lineTo(w / 2 + Math.cos(a) * w * 0.465, w / 2 + Math.sin(a) * w * 0.465); } g.closePath(); g.fill();
          g.fillStyle = '#f0f0ee'; g.font = 'bold 76px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', w / 2, w / 2 + 4); g.strokeStyle = 'rgba(70,50,40,0.5)'; g.lineWidth = 3; for (const [a, b, c, d] of [[40, 190, 120, 214], [150, 40, 214, 66], [60, 70, 96, 60]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); } }), roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
        add(body, sg, sm, xs - 0.008, ys, zs, 0, -Math.PI / 2, 0, false);
        const bk = new THREE.ExtrudeGeometry(oc, { depth: 0.01, bevelEnabled: false }); blk.push(gAt(bk, xs - 0.006, ys, zs, 0, Math.PI / 2, 0));
        // (its motor's box on the panel at the front edge, the two hinge arms out of it behind the sign; its own red lamps)
        blk.push(gAt(rbox(0.07, 0.24, 0.07, 0.015), -W0 - 0.025, ys, ZW + 0.075)); for (const y of [-0.07, 0.07]) blk.push(gAt(new THREE.BoxGeometry(0.016, 0.03, 0.3), xs + 0.012, ys + y, zs - 0.14)); blk.push(gAt(rbox(0.05, 0.08, 0.05, 0.01), -W0 - 0.018, ys, zs + 0.12));
        for (const y of [-0.14, 0.14]) { red.push(gAt(cylX(0.032, 0.032, 0.014, 16), xs - 0.012, ys + y, zs)); blk.push(gAt(cylX(0.038, 0.038, 0.01, 16), xs - 0.008, ys + y, zs)); } }
      for (const sx of [-1, 1]) {
        // (a crossview mirror: the deep chrome dome turned back and down to the driver, its black shell, two braces to the fender)
        const c = V3(sx * 1.13, 1.52, zF - 1.02), d = V3(-0.62, 1.9, ZW + 1).sub(c).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d), mk = (k, up) => { const g = new THREE.SphereGeometry(0.13, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, k, 1); if (up < 0) g.rotateX(Math.PI); return g.applyMatrix4(new THREE.Matrix4().compose(c, q, V3(1, 1, 1))); };
        chr.push(mk(0.55, 1)); blk.push(mk(0.3, -1), new THREE.TorusGeometry(0.13, 0.009, 6, 32).rotateX(Math.PI / 2).applyMatrix4(new THREE.Matrix4().compose(c, q, V3(1, 1, 1))));
        const bk = c.clone().addScaledVector(d, -0.03); blk.push(gRod(V3(sx * 1.13, 0.95, zF - 1.1), bk, 0.011, 8), gRod(V3(sx * 1.02, 0.95, zF - 0.8), bk, 0.009, 8), gAt(new THREE.BoxGeometry(0.05, 0.014, 0.05), sx * 1.13, 0.97, zF - 1.1), gAt(new THREE.BoxGeometry(0.05, 0.014, 0.05), sx * 1.02, 0.972, zF - 0.8));
        // (the hood's side louvres: a dark slot, seven pressed slats)
        blk.push(gAt(new THREE.BoxGeometry(0.01, 0.26, 0.56), sx * 0.66, 1.3, -3.16)); for (let k = 0; k < 7; k++) yel.push(gAt(gAt(new THREE.BoxGeometry(0.014, 0.25, 0.05), 0, 0, 0), sx * 0.668, 1.3, -3.4 + k * 0.08, 0, sx * 0.45, 0));
        // (the hood held down the derby way: threaded rod up through it from the frame, a square plate and two nuts on each)
        for (const z of [ZB + 0.5, ZW - 0.32]) { const h = hitAt(hoodG, V3(0, -1, 0), sx * 0.44, z); if (!h) continue; const y = h.p.y; stl.push(gAt(new THREE.BoxGeometry(0.11, 0.012, 0.11), sx * 0.44, y + 0.007, z), gRod(V3(sx * 0.44, y - 0.02, z), V3(sx * 0.44, y + 0.1, z), 0.0095, 8)); for (const dy of [0.024, 0.044]) stl.push(gAt(new THREE.CylinderGeometry(0.021, 0.021, 0.018, 6), sx * 0.44, y + dy, z)); }
      }
      // (the entry: the step down inside the skirt with its bright nosing, the opening's black edge, a grab rail up its back edge)
      blk.push(gAt(new THREE.BoxGeometry(0.44, 0.03, 0.72), 0.985, 0.8, -1.885), gAt(new THREE.BoxGeometry(0.03, 0.18, 0.72), 0.763, 0.9, -1.885)); for (const z of [-2.245, -1.525]) blk.push(gAt(new THREE.BoxGeometry(0.44, 0.22, 0.02), 0.985, 0.905, z)); stl.push(gAt(new THREE.BoxGeometry(0.05, 0.012, 0.7), 1.17, 0.82, -1.885));
      for (const z of [-2.255, -1.515]) blk.push(gAt(new THREE.BoxGeometry(0.03, YS - 0.83, 0.03), W0, (YS + 0.83) / 2, z), gAt(new THREE.BoxGeometry(0.03, YT - YS, 0.03), W0 - 0.015, (YS + YT) / 2, z, 0, 0, 0.043)); blk.push(gAt(new THREE.BoxGeometry(0.03, 0.03, 0.75), W0, 0.835, -1.885), gAt(new THREE.BoxGeometry(0.03, 0.03, 0.75), W0 - 0.03, YT, -1.885));
      stl.push(gPipe([V3(1.19, 1.0, -1.47), V3(1.1, 1.03, -1.46), V3(1.09, 1.2, -1.46), V3(1.09, 1.8, -1.46), V3(1.1, 1.92, -1.46), V3(1.19, 1.95, -1.47)], 0.015, 8, 30));
      // (the back: the emergency door's shut line, strap hinges and lever, its name over the handle; amber and red round lamps in
      // black bezels beside the bars, the bumper's brackets; hoods over the roof's warning lamps)
      for (const x of [-0.46, 0.46]) blk.push(gAt(new THREE.BoxGeometry(0.014, 0.93, 0.01), x, 1.315, ZT + 0.004)); blk.push(gAt(new THREE.BoxGeometry(0.934, 0.014, 0.01), 0, 0.856, ZT + 0.004));
      for (const y of [1.0, 1.55]) blk.push(gAt(new THREE.BoxGeometry(0.3, 0.05, 0.014), 0.36, y, ZT + 0.009), gAt(new THREE.CylinderGeometry(0.016, 0.016, 0.075, 10), 0.47, y, ZT + 0.016));
      chr.push(gAt(rbox(0.2, 0.026, 0.018, 0.007), -0.32, 1.36, ZT + 0.036, 0, 0, 0.12), gAt(cylZ(0.02, 0.024, 0.04, 14), -0.39, 1.352, ZT + 0.018));
      { const t = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#' + new THREE.Color(paintHex).getHexString(); g.fillRect(0, 0, w, h); g.fillStyle = '#121214'; g.font = 'bold 40px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EMERGENCY DOOR', w / 2, h / 2 + 2); }), tm = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.55 });
        { const c = t.image, g = c.getContext('2d'); g.clearRect(0, 0, 512, 64); g.fillText('EMERGENCY DOOR', 256, 34); t.needsUpdate = true; } add(body, new THREE.PlaneGeometry(0.6, 0.075), tm, 0, 1.7, ZT + 0.003, 0, 0, 0, false); }
      for (const sx of [-1, 1]) { for (const [y, L] of [[1.34, red], [1.13, amb]]) { L.push(gAt(cylZ(0.066, 0.07, 0.03, 22), sx * 0.7, y, ZT + 0.016)); blk.push(gAt(new THREE.TorusGeometry(0.075, 0.012, 6, 20), sx * 0.7, y, ZT + 0.01)); }
        blk.push(gAt(rbox(0.15, 0.33, 0.02, 0.03), sx * 0.95, 1.25, ZT + 0.008)); stl.push(gAt(rbox(0.1, 0.14, 0.2, 0.01), sx * 0.45, 0.72, ZT - 0.04)); }
      for (const [z, f] of [[ZW, -1], [ZT, 1]]) for (const x of [-0.95, -0.57, 0.57, 0.95]) { const hg = new THREE.CylinderGeometry(0.084, 0.084, 0.11, 16, 1, true, 0, Math.PI); hg.rotateZ(Math.PI / 2); hg.rotateY(Math.PI / 2); blk.push(gAt(hg, x, 2.785, z + f * 0.05)); }
      // (the roof: its bows' riveted seams across, the escape hatch in its frame)
      { const ribs = [], zs = []; for (const p of posts) if (p > ZW + 0.6 && p < ZT - 0.5) zs.push(p + 0.02); for (const z of zs) { const P2 = section(z).slice(7), pts = P2.map(([x, y]) => V3(x, y, z)).concat(P2.slice(0, -1).reverse().map(([x, y]) => V3(-x, y, z)));
          for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = a.distanceTo(b); ribs.push(gAt(new THREE.BoxGeometry(l + 0.004, 0.007, 0.035), (a.x + b.x) / 2 + (a.y - b.y) / l * -0.004, (a.y + b.y) / 2 + Math.abs(a.x - b.x) / l * 0.004, z, 0, 0, Math.atan2(b.y - a.y, b.x - a.x))); } }
        const hz = zs[4] - 0.38; ribs.push(gAt(rbox(0.62, 0.05, 0.62, 0.02), 0, 3.085, hz)); blk.push(gAt(rbox(0.72, 0.075, 0.72, 0.012), 0, 3.037, hz));   // (its frame right through the skin, so it shows whole from inside: shallower, only two of its edges came through)
        for (const x of [-0.2, 0.2]) blk.push(gAt(cylX(0.013, 0.013, 0.1, 8), x, 3.09, hz + 0.32)); add(body, mergeGeos(ribs), M.dBase, 0, 0, 0, 0, 0, 0, false); }
      // (underneath: the frame's two rails and its crossmembers, the exhaust across to its tip)
      { const L = []; for (const sx of [-1, 1]) { L.push(gAt(rbox(0.07, 0.15, ZT - ZB - 0.1, 0.01), sx * 0.43, 0.72, (ZB + ZT) / 2)); for (const z of [zF, zR]) for (const dz of [-0.6, 0.6]) L.push(gAt(rbox(0.09, z === zF ? 0.17 : 0.1, 0.06, 0.01), sx * 0.43, z === zF ? 0.6 : 0.64, z + dz)); } for (const z of [-3.6, -1.6, -0.1, 1.5, 3.4, 4.3]) L.push(gAt(rbox(0.82, 0.1, 0.08, 0.01), 0, 0.72, z)); L.push(gPipe([V3(0.3, 0.64, zR - 1.8), V3(0.34, 0.63, zR - 1.0), V3(0.36, 0.7, zR), V3(0.42, 0.65, zR + 0.75), V3(0.6, 0.62, zR + 0.94), V3(1.06, 0.62, zR + 0.95)], 0.05, 10, 40)); add(body, mergeGeos(L), M.dSteel, 0, 0, 0); }
      // (the axles, moving with their wheels: the front's I-beam, the rear's housing with its differential - each on its springs)
      { const ax = [0, 1].map((r) => { const g = new THREE.Group(); body.add(g); const L = r ? [gAt(cylX(0.075, 0.075, 1.54, 14), 0, 0, 0), gAt(new THREE.SphereGeometry(0.2, 18, 12), 0, 0, 0)] : [gAt(rbox(1.62, 0.09, 0.09, 0.02), 0, -0.04, 0)];
          for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) L.push(gAt(new THREE.BoxGeometry(0.075, 0.013, 1.2 - k * 0.24), sx * 0.43, (r ? 0.1 : 0.03) - k * 0.014, 0)); add(g, mergeGeos(L), M.dSteel, 0, 0, 0); return g; });
        P.rcSusp = (wheels) => { for (const r of [0, 1]) { const a = wheels[r * 2].corner.position, b = wheels[r * 2 + 1].corner.position; ax[r].position.set(0, (a.y + b.y) / 2 + cgH, (a.z + b.z) / 2 - zOff); ax[r].rotation.z = Math.atan2(b.y - a.y, b.x - a.x); } }; }
      // ---- inside: the floor (cut away over the step), green seats in rows on their legs (the front ones pulled for the cage), the
      // driver's seat, the dash, the wheel, the cage round them; the derby's fuel tank and battery box strapped down where the
      // front right seats were; the driver in a helmet
      add(body, mergeGeos([gAt(new THREE.BoxGeometry(1.94, 0.05, 0.75), -0.18, 1.0, ZW + 0.425), ...[[ZW + 0.8, zR - 0.42], [zR + 0.42, ZT - 0.05]].map(([a, b]) => gAt(new THREE.BoxGeometry(2.3, 0.05, b - a), 0, 1.0, (a + b) / 2))]), M.grey, 0, 0, 0);   // (and over the rear axle, where the body's own hump stands above it: it ran through the tyres' tops there)
      { const st = []; for (let z = -0.6; z < ZT - 0.6; z += 0.78) for (const sx of [-1, 1]) {
          st.push(gAt(rbox(0.95, 0.12, 0.42, 0.05), sx * 0.62, 1.42, z), gAt(rbox(0.95, 0.6, 0.12, 0.05), sx * 0.62, 1.72, z + 0.24, 0.1, 0, 0));
          for (const x of [0.2, 1.04]) for (const dz of [-0.15, 0.19]) stl.push(gRod(V3(sx * x, Math.max(1.02, arch(z + dz)), z + dz), V3(sx * x, 1.4, z + dz), 0.014, 6)); }
        add(body, mergeGeos(st), M.dSeat, 0, 0, 0); }
      add(body, rbox(2.2, 0.32, 0.4, 0.05), M.dBlack, 0, 1.62, ZW + 0.25);
      add(body, rbox(0.5, 0.12, 0.5, 0.05), M.seat, -0.62, 1.4, ZW + 1.0);
      add(body, rbox(0.5, 0.7, 0.12, 0.05), M.seat, -0.62, 1.78, ZW + 1.27, 0.12, 0, 0);
      blk.push(gAt(rbox(0.34, 0.33, 0.36, 0.02), -0.62, 1.18, ZW + 1.0));
      // (the gauge pod on the dash: water, oil, volts; the ignition and starter switches in their plate beside it)
      blk.push(gAt(rbox(0.36, 0.13, 0.08, 0.02), -0.62, 1.825, ZW + 0.3, -0.25, 0, 0));
      { const t = canvasTex(384, 128, (g, w, h) => { g.fillStyle = '#101113'; g.fillRect(0, 0, w, h); [[64, 3.6], [192, 4.9], [320, 5.3]].forEach(([x, a], i) => { g.fillStyle = '#c9ccd0'; g.beginPath(); g.arc(x, 64, 56, 0, 7); g.fill(); g.fillStyle = '#0c0d0f'; g.beginPath(); g.arc(x, 64, 49, 0, 7); g.fill();
          g.strokeStyle = '#eceff2'; g.lineWidth = 4; for (let k = 0; k <= 6; k++) { const b = 2.4 + k * 0.76; g.beginPath(); g.moveTo(x + Math.cos(b) * 36, 64 + Math.sin(b) * 36); g.lineTo(x + Math.cos(b) * 46, 64 + Math.sin(b) * 46); g.stroke(); } g.strokeStyle = '#ff7a20'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 64); g.lineTo(x + Math.cos(a) * 38, 64 + Math.sin(a) * 38); g.stroke();
          g.fillStyle = '#c9ccd0'; g.font = 'bold 15px Arial'; g.textAlign = 'center'; g.fillText(['WATER', 'OIL', 'VOLTS'][i], x, 98); }); });
        add(body, new THREE.PlaneGeometry(0.33, 0.11), new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 }), -0.62, 1.835, ZW + 0.3405, -0.25, 0, 0, false); }
      stl.push(gAt(new THREE.BoxGeometry(0.22, 0.012, 0.1), -0.25, 1.782, ZW + 0.36)); for (const [x, L] of [[-0.31, stl], [-0.25, stl], [-0.19, red]]) L.push(gAt(new THREE.CylinderGeometry(L === red ? 0.018 : 0.006, L === red ? 0.018 : 0.004, 0.04, 10), x, 1.8, ZW + 0.36, L === red ? 0 : 0.5, 0, 0));
      // (the cage, its legs inside the roof's curve: further out the top bar came through the skin)
      for (const [x, z] of [[-1.03, ZW + 0.3], [-0.15, ZW + 0.3], [-1.03, ZW + 1.6], [-0.15, ZW + 1.6]]) cage.push(gRod(V3(x, 1.02, z), V3(x, 2.78, z), 0.04, 12), gAt(new THREE.BoxGeometry(0.16, 0.012, 0.16), x, 1.03, z));
      for (const z of [ZW + 0.3, ZW + 1.6]) cage.push(gRod(V3(-1.03, 2.78, z), V3(-0.15, 2.78, z), 0.04, 12)); cage.push(gRod(V3(-1.03, 1.1, ZW + 1.6), V3(-0.15, 2.74, ZW + 1.6), 0.034, 12));
      for (const x of [-1.03, -0.15]) { cage.push(gRod(V3(x, 2.78, ZW + 0.3), V3(x, 2.78, ZW + 1.6), 0.04, 12), gRod(V3(x, 1.5, ZW + 0.3), V3(x, 1.5, ZW + 1.6), 0.04, 12)); for (const z of [ZW + 0.3, ZW + 1.6]) cage.push(gAt(new THREE.SphereGeometry(0.041, 12, 8), x, 2.78, z)); }
      add(body, mergeGeos(cage), M.dSteel, 0, 0, 0);
      // (the tank: a red marine cell on the floor, two straps over it, its line to the front; the battery box by it)
      red2.push(gAt(rbox(0.52, 0.3, 0.36, 0.05), 0.72, 1.18, -1.08)); blk.push(gAt(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 16), 0.72, 1.342, -1.08), gAt(rbox(0.3, 0.24, 0.2, 0.015), 0.2, 1.145, -1.08)); for (const x of [0.55, 0.89]) stl.push(gAt(rbox(0.035, 0.315, 0.375, 0.01), x, 1.18, -1.08)); stl.push(gAt(new THREE.BoxGeometry(0.05, 0.255, 0.212), 0.2, 1.147, -1.08));
      blk.push(gPipe([V3(0.6, 1.33, -1.15), V3(0.58, 1.36, -1.22), V3(0.5, 1.2, -1.32), V3(0.42, 1.035, -1.4), V3(0.3, 1.035, -1.75), V3(0.25, 1.035, ZW + 0.05)], 0.01, 6, 36));
      add(body, mergeGeos(red2), new THREE.MeshStandardMaterial({ color: 0xb01c14, roughness: 0.5 }), 0, 0, 0);
      for (const [L, m, c] of [[blk, M.dBlack, true], [stl, M.alu, false], [chr, M.chrome, false], [red, M.tail, false], [amb, M.amber, false], [yel, M.dBase, false]]) add(body, mergeGeos(L), m, 0, 0, 0, 0, 0, 0, c);
      SW = steering(V3(-0.62, 1.86, ZW + 0.55), 0.95, 0.24);
      driver = person({ hip: V3(-0.62, 1.48, ZW + 1.03), lean: 0.15, hands: [V3(-0.82, 1.88, ZW + 0.6), V3(-0.42, 1.88, ZW + 0.6)],
        knee: { dx: 0.1, y: 1.6, z: ZW + 0.62 }, foot: { dx: 0.12, y: 1.08, z: ZW + 0.38 }, helmet: true });
      P.hideCockpit.push(driver);
    };
    // ---------------------------------------------------------------- X-34 landspeeder
    // Luke's X-34 the way the film and its museum prop have it: a long low body with a blunt rounded bullet of a nose and
    // a flat deck; a long grille of chrome slats down each flank in a recess rounded at its front end, two vents behind
    // it at the back of each flank, another grille across the nose; a big clear bubble far back over the two seats (the
    // pilot on the right); three turbines - two low on stalks off the back corners
    // and one up on a swept pylon on the centre line behind the bubble - their intakes facing
    // forward round red lips, the fans inside turning with the spool, the exhausts dark, the cowlings red-orange worn to
    // grey. Dusty tan-brown paint under a dark red stripe, sand-scoured down to grey primer, and to bare metal
    // round the nose. It floats on its repulsors half a metre up: no wheels (the physics' four pads are invisible)
    B.landspeeder = () => {
      P.noWheels = true; WF = 0.2; WR = 0.2;
      const ZN = -1.62, ZT = 1.33, W0 = 0.84, YB0 = 0.5, YT0 = 1.12, RN = 0.6, YC = YB0 + 0.42 * (YT0 - YB0);
      const CK0 = -0.18, CK1 = 0.84, CKW = 0.48;     // (the cockpit opening, inside the bubble's rim)
      // the body's section at z: half-width, bottom, top - the nose rounds off blunt in plan and in profile to a tip a
      // little below half height, the tail rounds a little
      const dims = (z) => {
        const t = clamp((ZN + RN - z) / RN, 0, 1), f = Math.sqrt(Math.max(0, 1 - t * t));
        const tt = clamp((z - (ZT - 0.16)) / 0.16, 0, 1), ft = Math.sqrt(Math.max(0, 1 - tt * tt));
        const W = W0 * (0.06 + 0.94 * Math.pow(f, 0.7)) * (0.9 + 0.1 * ft);
        const yt = YC + (YT0 - YC) * Math.pow(f, 0.5) - 0.04 * (1 - ft), yb = YC - (YC - YB0) * Math.pow(f, 0.42) + 0.05 * (1 - ft);
        return [W, yb, yt];
      };
      // the right half's points (bottom centre round to the deck's centre): a flat bottom, its edge rounded, the flank
      // straight up to the crease over the grille, stepped in a little above it, the top edge rounded into the deck
      const NB = 5, NT = 6;
      const section = (z) => {
        const [W, yb, yt] = dims(z), h = yt - yb, rb = Math.min(0.12, 0.25 * h), rt = Math.min(0.17, 0.32 * h), yS = yb + 0.75 * h, Wi = W - 0.016;
        const P2 = [[0, yb], [0.5 * (W - rb), yb]];
        for (let k = 0; k <= NB; k++) { const a = -Math.PI / 2 + k / NB * Math.PI / 2; P2.push([W - rb + rb * Math.cos(a), yb + rb + rb * Math.sin(a)]); }
        P2.push([W, yb + rb + (yS - yb - rb) * 0.5], [W, yS], [Wi, yS + 0.014], [Wi, yS + 0.014 + (yt - rt - yS - 0.014) * 0.5]);
        for (let k = 0; k <= NT; k++) { const a = k / NT * Math.PI / 2; P2.push([Wi - rt + rt * Math.cos(a), yt - rt + rt * Math.sin(a)]); }
        const x1 = Math.min(CKW, 0.92 * (Wi - rt)); P2.push([x1, yt], [x1 / 2, yt], [0, yt]);
        return P2;
      };
      // v: how far round the section a point is (0 bottom centre, 1 the deck's centre) - the livery is drawn unwrapped on it
      const arcV = (P2) => { const L = [0]; for (let i = 1; i < P2.length; i++) L.push(L[i - 1] + Math.hypot(P2[i][0] - P2[i - 1][0], P2[i][1] - P2[i - 1][1])); return L.map((l) => l / L[L.length - 1]); };
      const SEC0 = section(0), V0 = arcV(SEC0), nP = SEC0.length;
      // (v at a height, mid-body - where the grille, the vents and the stripe go on the livery: the section climbs all the
      // way round, so the first point at that height)
      const vAt = (y) => { for (let i = 1; i < nP; i++) if (SEC0[i][1] >= y) { const a = SEC0[i - 1], b = SEC0[i], t = clamp((y - a[1]) / (b[1] - a[1] || 1), 0, 1); return V0[i - 1] + (V0[i] - V0[i - 1]) * t; } return 1; };
      const uAt = (z) => (z - ZN) / (ZT - ZN);
      const ST = stationsOf(ZN, ZT, 0.07, [ZN + 0.01, ZN + 0.025, ZN + 0.05, ZN + 0.09, ZN + 0.14, ZN + 0.2, ZN + 0.28, ZN + 0.38, ZN + 0.5, CK0, CK1, ZT - 0.05, ZT - 0.1]);
      {
        const pos = [], uv = [], idx = [];
        const secs = ST.map((z) => { const P2 = section(z); return { z, P2, V: arcV(P2) }; });
        for (const s of secs) for (const sd of [1, -1]) for (let i = 0; i < nP; i++) { pos.push(sd * s.P2[i][0], s.P2[i][1], s.z); uv.push(uAt(s.z), s.V[i]); }
        const vid = (r, i, sd) => r * nP * 2 + (sd > 0 ? 0 : nP) + i;
        for (let r = 0; r < secs.length - 1; r++) {
          const zm = (secs[r].z + secs[r + 1].z) / 2;
          for (let i = 0; i < nP - 1; i++) {
            // (the deck is open over the cockpit, under the bubble)
            if (zm > CK0 && zm < CK1 && i >= nP - 3) continue;
            for (const sd of [1, -1]) {
              const a = vid(r, i, sd), b = vid(r, i + 1, sd), c = vid(r + 1, i, sd), d = vid(r + 1, i + 1, sd);
              if (sd > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
            }
          }
        }
        // the end caps: the nose's tip and the flat back, fans from their middles
        for (const [r, f] of [[0, -1], [secs.length - 1, 1]]) {
          const s = secs[r], ci = pos.length / 3; pos.push(0, (s.P2[0][1] + s.P2[nP - 1][1]) / 2, s.z); uv.push(uAt(s.z), 0.5);
          for (const sd of [1, -1]) for (let i = 0; i < nP - 1; i++) { const a = vid(r, i, sd), b = vid(r, i + 1, sd); if (f * sd > 0) idx.push(ci, a, b); else idx.push(ci, b, a); }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeVertexNormals();
        // the livery, unwrapped (u along the body from the nose, v round it from the belly to the deck's centre line):
        // dusty tan-brown paint, faded and sand-scoured - tan dust, grey primer showing through, bare metal worn
        // through at the nose - the dark red stripe along the crease, the dark recesses of the grille and the vents
        const vG0 = vAt(0.64), vG1 = vAt(0.93), vS0 = vAt(0.975), vS1 = vAt(1.02), vCr = vAt(0.965);
        const zG0 = -1.36, zG1 = 0.9;
        let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        const livery = canvasTex(2048, 1024, () => {});
        const drawLivery = (hex) => {
          const cv = livery.image, g2 = cv.getContext('2d'), w = cv.width, h = cv.height, X = (z) => uAt(z) * w, Y = (v) => (1 - v) * h;
          // (sRGB components for the canvas - a THREE.Color holds them linear: drawn as they were, the paint came out dark and red)
          const base = new THREE.Color(hex).convertLinearToSRGB(), css = (c, k, a) => `rgba(${Math.round(clamp(c.r * k, 0, 1) * 255)},${Math.round(clamp(c.g * k, 0, 1) * 255)},${Math.round(clamp(c.b * k, 0, 1) * 255)},${a === undefined ? 1 : a})`;
          seed = 7;
          g2.fillStyle = css(base, 1); g2.fillRect(0, 0, w, h);
          // (the belly darker and dirtier, the deck sun-faded)
          let gr = g2.createLinearGradient(0, Y(0), 0, Y(0.32)); gr.addColorStop(0, css(base, 0.5)); gr.addColorStop(1, css(base, 0.95)); g2.fillStyle = gr; g2.fillRect(0, Y(0.32), w, Y(0) - Y(0.32));
          gr = g2.createLinearGradient(0, Y(0.78), 0, Y(1)); gr.addColorStop(0, css(base, 1)); gr.addColorStop(1, css(base, 1.14)); g2.fillStyle = gr; g2.fillRect(0, Y(1), w, Y(0.78) - Y(1));
          // mottling: the paint faded unevenly, in soft patches a shade lighter and darker, and dust in broad clouds
          for (let k = 0; k < 220; k++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 90;
            gr = g2.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() < 0.35 ? 'rgba(201,169,122,0.3)' : css(base, rnd() < 0.5 ? 0.9 : 1.1, 0.3)); gr.addColorStop(1, css(base, 1, 0));
            g2.fillStyle = gr; g2.fillRect(x - r, y - r, 2 * r, 2 * r); }
          // wear: scuffs worn to grey primer and to tan filler, small and ragged, along the edges and low down
          const scuff = (x, y, r, col) => { g2.fillStyle = col; g2.beginPath(); const n = 7 + (rnd() * 5 | 0);
            for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr = r * (0.45 + rnd() * 0.75); g2.lineTo(x + Math.cos(a) * rr * 1.7, y + Math.sin(a) * rr); } g2.closePath(); g2.fill(); };
          for (let k = 0; k < 170; k++) { const y = rnd() < 0.6 ? Y(0.15 + rnd() * 0.55) : rnd() * h, x = rnd() * w, r = 2 + rnd() * rnd() * 16, pr = rnd();
            scuff(x, y, r, pr < 0.55 ? `rgba(${132 + rnd() * 20},${126 + rnd() * 16},${114 + rnd() * 14},${0.3 + rnd() * 0.35})` : pr < 0.9 ? `rgba(${190 + rnd() * 20},${160 + rnd() * 20},${118 + rnd() * 20},${0.3 + rnd() * 0.3})` : `rgba(${70 + rnd() * 20},${42 + rnd() * 12},${26 + rnd() * 8},0.45)`); }
          // the nose worn through to bare metal and primer
          gr = g2.createLinearGradient(X(ZN), 0, X(ZN + 0.6), 0); gr.addColorStop(0, 'rgba(150,146,136,0.85)'); gr.addColorStop(0.5, 'rgba(150,146,136,0.45)'); gr.addColorStop(1, 'rgba(150,146,136,0)');
          g2.fillStyle = gr; g2.fillRect(X(ZN), 0, X(ZN + 0.6) - X(ZN), h);
          for (let k = 0; k < 120; k++) scuff(X(ZN) + rnd() * (X(ZN + 0.7) - X(ZN)), rnd() * h, 4 + rnd() * 14, rnd() < 0.5 ? css(base, 0.95, 0.75) : `rgba(${176 + rnd() * 20},${172 + rnd() * 20},${160 + rnd() * 20},0.7)`);
          // the stripe: dark red along the flank just over the crease, chipped
          g2.fillStyle = '#6e2219'; g2.fillRect(X(-1.3), Y(vS1), X(ZT) - X(-1.3), Y(vS0) - Y(vS1));
          for (let k = 0; k < 140; k++) scuff(X(-1.3) + rnd() * (X(ZT) - X(-1.3)), Y(vS1) + rnd() * (Y(vS0) - Y(vS1)), 1.5 + rnd() * 6, rnd() < 0.6 ? css(base, 1) : 'rgba(140,136,126,0.85)');
          // the crease's shadow
          g2.fillStyle = 'rgba(36,20,12,0.5)'; g2.fillRect(0, Y(vCr) - 2, w, 4);
          // the grille's recess: dark, rounded at the front, square at the back; the two vents behind it
          const stad = (z0, z1, v0, v1, roundBack) => { const y0 = Y(v1), y1 = Y(v0), r = (y1 - y0) / 2; g2.beginPath();
            g2.moveTo(X(z0) + r, y0); g2.lineTo(X(z1) - (roundBack ? r : 0), y0); if (roundBack) g2.arc(X(z1) - r, y0 + r, r, -Math.PI / 2, Math.PI / 2); else g2.lineTo(X(z1), y1);
            g2.lineTo(X(z0) + r, y1); g2.arc(X(z0) + r, y0 + r, r, Math.PI / 2, Math.PI * 1.5); g2.closePath(); };
          stad(zG0, zG1, vG0, vG1, false); g2.fillStyle = '#12100e'; g2.fill(); g2.lineWidth = 6; g2.strokeStyle = 'rgba(40,22,14,0.85)'; g2.stroke();
          stad(0.94, 1.18, vAt(0.74), vAt(0.93), true); g2.fillStyle = '#0e0c0a'; g2.fill();
          stad(1.2, 1.36, vAt(0.8), vAt(0.95), true); g2.fill();
          // grime streaks back along the flanks from the grille and the nose
          for (let k = 0; k < 110; k++) { const x = rnd() * w, y = Y(vG1) + rnd() * (Y(0.18) - Y(vG1)); g2.strokeStyle = `rgba(52,30,18,${0.07 + rnd() * 0.12})`; g2.lineWidth = 2 + rnd() * 7;
            g2.beginPath(); g2.moveTo(x, y); g2.lineTo(x + 30 + rnd() * 140, y + (rnd() - 0.3) * 10); g2.stroke(); }
          // sand settled on the deck
          for (let k = 0; k < 160; k++) { const x = rnd() * w, y = Y(0.82 + rnd() * 0.18), r = 10 + rnd() * 40; gr = g2.createRadialGradient(x, y, 0, x, y, r);
            gr.addColorStop(0, 'rgba(201,169,122,0.28)'); gr.addColorStop(1, 'rgba(201,169,122,0)'); g2.fillStyle = gr; g2.fillRect(x - r, y - r, 2 * r, 2 * r); }
          // (the back panel between the turbines, darker)
          g2.fillStyle = css(base, 0.55); g2.fillRect(X(ZT - 0.03), 0, w - X(ZT - 0.03), h);
          // (the nose's blunt face is the first few centimetres of u spread over it all: anything with detail there smears
          // into a starburst - so it gets a plain wash, worn metal into the paint by height, faded into the rest)
          const xN = X(ZN + 0.14);
          for (let y = 0; y < h; y += 4) { const v = 1 - y / h, c = new THREE.Color(hex).lerp(new THREE.Color(0x968f84), 0.45 + 0.25 * Math.sin(v * 9.0) * Math.sin(v * 3.1)).convertLinearToSRGB();
            gr = g2.createLinearGradient(0, 0, xN, 0); gr.addColorStop(0, css(c, v < 0.25 ? 0.6 : 1)); gr.addColorStop(0.75, css(c, v < 0.25 ? 0.6 : 1)); gr.addColorStop(1, css(c, 1, 0));
            g2.fillStyle = gr; g2.fillRect(0, y, xN, 4); }
          livery.needsUpdate = true;
        };
        drawLivery(paintHex);
        P.repaint = (hex) => drawLivery(hex);
        M.lsBody = new THREE.MeshStandardMaterial({ map: livery, roughness: 0.78, metalness: 0.05 });
        add(body, g, M.lsBody, 0, 0, 0);
        // (the body's inside, seen through the cockpit opening)
        M.lsIn = new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.9, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
        add(body, g, M.lsIn, 0, 0, 0, 0, 0, 0, false);
        // the grille: chrome slats across its recess, standing a little proud of the flank, each following the body's
        // curve round the nose and stopping where the recess rounds off
        M.lsSlat = new THREE.MeshStandardMaterial({ color: 0xb4b2aa, roughness: 0.32, metalness: 0.9 });
        const yG0 = 0.64, yG1 = 0.93, rG = (yG1 - yG0) / 2, NS = 12;
        for (const sx of [-1, 1]) for (let k = 0; k < NS; k++) {
          const y = yG0 + 0.012 + k * (yG1 - yG0 - 0.024) / (NS - 1), dy = Math.abs(y - (yG0 + rG)) / rG, z0 = zG0 + rG * (1 - Math.sqrt(Math.max(0, 1 - dy * dy))) + 0.012;
          const pts = []; for (let i = 0; i <= 12; i++) { const z = z0 + (zG1 - 0.012 - z0) * i / 12; pts.push(V3(sx * (dims(z)[0] + 0.006), y, z)); }
          add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0075, 6, false), M.lsSlat, 0, 0, 0);
        }
        // the front grille, across the blunt nose: a dark recess, chrome slats and a lip round it, all laid on the nose's
        // curve (the skin at (x, y): the first station back from the tip whose section reaches out that far)
        const halfAt = (z, y) => { const P2 = section(z); let best = -1; for (let i = 1; i < P2.length; i++) { const a = P2[i - 1], b = P2[i];
          if (a[1] !== b[1] && (a[1] - y) * (b[1] - y) <= 0) best = Math.max(best, a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); } return best; };
        const skinZ = (x, y) => { let lo = ZN, hi = ZN + RN; if (halfAt(lo, y) >= Math.abs(x)) return lo;
          for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (halfAt(m, y) >= Math.abs(x)) hi = m; else lo = m; } return hi; };
        const onNose = (x, y, off) => { const z = skinZ(x, y), e = 0.004, dx = (skinZ(x + e, y) - skinZ(x - e, y)) / (2 * e), dy = (skinZ(x, y + e) - skinZ(x, y - e)) / (2 * e);
          const n = V3(dx, dy, -1).normalize(); return V3(x, y, z).addScaledVector(n, off); };
        const XG = 0.46, YG0 = 0.67, YG1 = 0.85, RG = (YG1 - YG0) / 2, YGC = (YG0 + YG1) / 2;
        const xmax = (y) => XG - RG + Math.sqrt(Math.max(0, RG * RG - (y - YGC) * (y - YGC)));
        { const NX = 28, NY = 8, pos = [];
          const pt = (i, j) => { const y = YG0 + (YG1 - YG0) * j / NY, xm = xmax(y), x = -xm + 2 * xm * i / NX; return onNose(x, y, 0.003); };
          for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i, j + 1), d = pt(i + 1, j + 1); for (const q of [a, c, b, b, c, d]) pos.push(q.x, q.y, q.z); }
          const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.computeVertexNormals();
          add(body, rg, M.lsDuct || (M.lsDuct = new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.8, metalness: 0.3, side: THREE.DoubleSide })), 0, 0, 0, 0, 0, 0, false); }
        for (let k = 0; k < 6; k++) { const y = YG0 + 0.018 + k * (YG1 - YG0 - 0.036) / 5, xm = xmax(y) - 0.012, pts = [];
          for (let i = 0; i <= 20; i++) pts.push(onNose(-xm + 2 * xm * i / 20, y, 0.011));
          add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0075, 6, false), M.lsSlat, 0, 0, 0); }
        { const ring = []; for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
            ring.push(onNose(Math.sign(c) * (XG - RG + RG * Math.abs(c)) * 1.02 + (Math.abs(c) < 1e-6 ? 0 : 0), YGC + sn * RG * 1.06, 0.008)); }
          M.lsLip2 = new THREE.MeshStandardMaterial({ color: 0x6a4630, roughness: 0.6, metalness: 0.35 });
          add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 128, 0.014, 6, true), M.lsLip2, 0, 0, 0); }
      }
      // detail: the pressed lip round each flank's grille, slats in the vent behind it, the nose deck's access panel with its
      // hinges and turn-latches, two louvred vents either side of the pylon; on the flat back the service hatch between two
      // finned vents; under the hull the four repulsor pads, their glow on them
      { const lip = [], slat = [], dark = [], seam = [], alu = [], YK = (z) => dims(z)[2];
        const yA = 0.632, yB = 0.938, rA = (yB - yA) / 2, zA = -1.368, zB = 0.908, yC2 = (yA + yB) / 2;
        for (const sx of [-1, 1]) {
          const pts = [], q = (z, y) => pts.push(V3(sx * (dims(z)[0] + 0.003), y, z));
          for (let k = 0; k <= 12; k++) { const a = Math.PI / 2 + k / 12 * Math.PI; q(zA + rA + rA * Math.cos(a), yC2 + rA * Math.sin(a)); }
          for (let k = 1; k <= 14; k++) q(zA + rA + (zB - zA - rA) * k / 14, yA); q(zB, yA + 0.012); q(zB, yC2); q(zB, yB - 0.012); for (let k = 14; k >= 1; k--) q(zA + rA + (zB - zA - rA) * k / 14, yB);
          lip.push(gPipe(pts, 0.009, 5, 96, true));
          for (let k = 0; k < 5; k++) { const y = 0.835 + (k - 2) * 0.033, dy = Math.abs(y - 0.835) / 0.095, z0 = 0.94 + 0.12 * (1 - Math.sqrt(1 - dy * dy)) + 0.01, x = (z) => sx * (dims(z)[0] + 0.003); slat.push(gRod(V3(x(z0), y, z0), V3(x(2.12 - z0), y, 2.12 - z0), 0.0065, 6)); }
        }
        // (the nose deck's panel: its seam round, following the deck down to the nose)
        { const pts = [], x1 = 0.42, z0 = -1.24, z1 = -0.36, r = 0.07; for (const [cx, cz, a0] of [[x1 - r, z1 - r, 0], [-x1 + r, z1 - r, Math.PI / 2], [-x1 + r, z0 + r, Math.PI], [x1 - r, z0 + r, Math.PI * 1.5]]) for (let k = 0; k <= 5; k++) { const a = a0 + k / 5 * Math.PI / 2, x = cx + r * Math.cos(a), z = cz + r * Math.sin(a); pts.push(V3(x, YK(z) + 0.0005, z)); if (k === 5 && (a0 === Math.PI / 2 || a0 > 4.5)) for (let i = 1; i < 6; i++) { const zz = z + (z0 + z1 - 2 * z) * i / 6; pts.push(V3(x, YK(zz) + 0.0005, zz)); } }
          seam.push(gPipe(pts, 0.0045, 4, 90, true));
          for (const [x, z] of [[-0.35, -1.12], [0.35, -1.12], [0, -1.17], [-0.36, -0.8], [0.36, -0.8]]) { const t = (YK(z + 0.02) - YK(z - 0.02)) / 0.04; alu.push(gAt(new THREE.CylinderGeometry(0.02, 0.022, 0.008, 16), x, YK(z) + 0.002, z, -Math.atan(t), 0, 0)); seam.push(gAt(new THREE.BoxGeometry(0.028, 0.004, 0.005), x, YK(z) + 0.0055, z, -Math.atan(t), 0.6, 0)); }
          for (const x of [-0.26, 0.26]) { alu.push(gAt(rbox(0.12, 0.01, 0.05, 0.004), x, YT0 + 0.002, z1 + 0.004), gAt(cylX(0.009, 0.009, 0.12, 8), x, YT0 + 0.006, z1)); } }
        // (the deck's vents by the pylon)
        for (const sx of [-1, 1]) { dark.push(gAt(rbox(0.26, 0.008, 0.17, 0.003), sx * 0.44, YT0 + 0.001, 1.085)); for (let k = 0; k < 5; k++) slat.push(gAt(new THREE.BoxGeometry(0.24, 0.004, 0.026), sx * 0.44, YT0 + 0.009, 1.021 + k * 0.032, -0.5, 0, 0)); }
        // (the back: a finned vent each side, the hatch between them on its eight bolts, its handle, the panel's lip)
        const zB2 = ZT + 0.002;
        for (const sx of [-1, 1]) { dark.push(gAt(rbox(0.36, 0.28, 0.01, 0.004), sx * 0.4, 0.83, zB2)); for (let k = 0; k < 8; k++) slat.push(gAt(new THREE.BoxGeometry(0.34, 0.022, 0.006), sx * 0.4, 0.72 + k * 0.0315, ZT + 0.014, 0.6, 0, 0));
          for (const [w, h, x, y] of [[0.39, 0.018, 0, 0.145], [0.39, 0.018, 0, -0.145], [0.018, 0.3, 0.187, 0], [0.018, 0.3, -0.187, 0]]) lip.push(gAt(rbox(w, h, 0.022, 0.006), sx * 0.4 + x, 0.83 + y, ZT + 0.008)); }
        lip.push(gAt(rbox(0.32, 0.34, 0.016, 0.02), 0, 0.82, ZT + 0.004)); for (const x of [-0.135, 0, 0.135]) for (const y of [0.675, 0.965]) alu.push(gAt(cylZ(0.009, 0.009, 0.01, 6), x, y, ZT + 0.014)); for (const x of [-0.135, 0.135]) alu.push(gAt(cylZ(0.009, 0.009, 0.01, 6), x, 0.82, ZT + 0.014));
        alu.push(gPipe([V3(-0.06, 0.86, ZT + 0.01), V3(-0.055, 0.86, ZT + 0.034), V3(0, 0.86, ZT + 0.038), V3(0.055, 0.86, ZT + 0.034), V3(0.06, 0.86, ZT + 0.01)], 0.007, 6, 20));
        // (the repulsors: a dished pad and its ring in the belly at each corner)
        const pads = [[-0.46, ZN + 0.42], [0.46, ZN + 0.42], [-0.46, ZT - 0.34], [0.46, ZT - 0.34]];
        for (const [x, z] of pads) { const y = dims(z)[1]; dark.push(gAt(new THREE.CylinderGeometry(0.17, 0.15, 0.03, 28), x, y - 0.008, z)); lip.push(gAt(new THREE.TorusGeometry(0.172, 0.014, 6, 24), x, y - 0.008, z, Math.PI / 2, 0, 0)); }
        add(body, mergeGeos(lip), M.lsLip2, 0, 0, 0); add(body, mergeGeos(slat), M.lsSlat, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(dark), M.lsDuct, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(alu), M.alu, 0, 0, 0, 0, 0, 0, false);
        add(body, mergeGeos(seam), M.black, 0, 0, 0, 0, 0, 0, false);
        const gm = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, color: 0x6ab8ff, map: canvasTex(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }) });
        for (const [x, z] of pads) { const m = add(body, new THREE.CircleGeometry(0.27, 24), gm, x, dims(z)[1] - 0.026, z, Math.PI / 2, 0, 0, false); m.renderOrder = 4; } }
      // ---- the bubble: a clear half-ellipsoid on a thin dark frame, over the cockpit
      const BZ = (CK0 + CK1) / 2, BL = 0.8, BW = 0.66, BH = 0.58;
      M.lsGlass = new THREE.MeshPhysicalMaterial({ color: 0xdfe8ee, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 2.4, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide, depthWrite: false });
      { const bg = new THREE.SphereGeometry(1, 48, 18, 0, Math.PI * 2, 0, Math.PI / 2); bg.scale(BW, BH, BL);
        const bm = add(body, bg, M.lsGlass, 0, YT0 - 0.005, BZ, 0, 0, 0, false); bm.renderOrder = 3;
        const ring = []; for (let k = 0; k <= 64; k++) { const a = k / 64 * Math.PI * 2; ring.push(V3(Math.cos(a) * BW, YT0 + 0.006, BZ + Math.sin(a) * BL)); }
        add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 128, 0.016, 6, true), M.grey, 0, 0, 0);
        // (the glint of the bubble's two catch-lights is the environment's: no frame bars across it)
      }
      // ---- the cockpit: down inside the body, two grey seats side by side, the dash across the front with its readout,
      // the wheel in front of the driver (the right seat)
      M.lsSeat = new THREE.MeshStandardMaterial({ color: 0x6e6a64, roughness: 0.8 });
      M.lsTub = new THREE.MeshStandardMaterial({ color: 0x4a4540, roughness: 0.9, side: THREE.DoubleSide });
      const FL = 0.58;
      add(body, new THREE.BoxGeometry(1.5, 0.03, 1.6), M.lsTub, 0, FL, 0.2);
      add(body, mergeGeos([-1, 1].map((sx) => gAt(new THREE.BoxGeometry(0.016, YT0 - FL - 0.02, CK1 - CK0 + 0.3), sx * 0.53, (YT0 + FL) / 2 - 0.01, (CK0 + CK1) / 2 - 0.1)).concat(gAt(new THREE.BoxGeometry(1.076, YT0 - FL - 0.02, 0.016), 0, (YT0 + FL) / 2 - 0.01, CK1 + 0.05))), M.lsTub, 0, 0, 0, 0, 0, 0, false);   // (the tub's sides and back: without them the backs of the flank grilles' slats showed through the hull)
      const seatZ = 0.4;
      for (const sx of [-1, 1]) {
        add(body, rbox(0.42, 0.12, 0.44, 0.05), M.lsSeat, sx * 0.24, 0.66, seatZ);
        add(body, rbox(0.42, 0.56, 0.12, 0.05), M.lsSeat, sx * 0.24, 0.94, seatZ + 0.25, 0.16, 0, 0);
      }
      add(body, rbox(2 * CKW + 0.2, 0.2, 0.26, 0.06), M.lsTub, 0, 1.0, CK0 + 0.06);
      add(body, rbox(0.4, 0.05, 0.14, 0.02), M.black, -0.18, 1.1, CK0 + 0.1, -0.35, 0, 0);
      for (let k = 0; k < 5; k++) add(body, new THREE.CylinderGeometry(0.016, 0.016, 0.02, 12), k % 2 ? M.amber : M.tail, -0.34 + k * 0.05, 1.105, CK0 + 0.05);
      const DX = 0.24;
      // (the cockpit's trim: a padded coaming round its edge, stitched seats with the passenger's harness, the round scope and
      // two dials in the dash's face, a row of toggles, the console between the seats with its two levers)
      { const pts = [], r = 0.06, x1 = CKW - 0.004, z0 = CK0 + 0.004, z1 = CK1 - 0.004; for (const [cx, cz, a0] of [[x1 - r, z1 - r, 0], [-x1 + r, z1 - r, Math.PI / 2], [-x1 + r, z0 + r, Math.PI], [x1 - r, z0 + r, Math.PI * 1.5]]) { for (let k = 0; k <= 4; k++) { const a = a0 + k / 4 * Math.PI / 2; pts.push(V3(cx + r * Math.cos(a), YT0 + 0.003, cz + r * Math.sin(a))); } }
        M.lsPad = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.75 }); add(body, gPipe(pts, 0.022, 7, 76, true), M.lsPad, 0, 0, 0);
        const st = [], bk = [], al = [];
        for (const sx of [-1, 1]) for (const dx of [-0.105, 0, 0.105]) { st.push(gAt(gAt(new THREE.BoxGeometry(0.006, 0.43, 0.006), dx, 0, -0.0595), sx * 0.24, 0.94, seatZ + 0.25, 0.16, 0, 0), gAt(new THREE.BoxGeometry(0.006, 0.006, 0.33), sx * 0.24 + dx, 0.7195, seatZ - 0.02)); }
        for (const dx of [-0.075, 0.075]) bk.push(gAt(gAt(new THREE.BoxGeometry(0.045, 0.5, 0.008), dx, 0.02, -0.064), -0.24, 0.94, seatZ + 0.25, 0.16, 0, 0)); bk.push(gAt(new THREE.BoxGeometry(0.4, 0.008, 0.05), -0.24, 0.7235, seatZ + 0.1)); al.push(gAt(rbox(0.06, 0.02, 0.06, 0.006), -0.24, 0.728, seatZ + 0.1));
        const zD2 = CK0 + 0.19; for (const [x, y, R] of [[-0.22, 0.995, 0.062], [-0.06, 1.0, 0.034], [0.03, 1.0, 0.034]]) al.push(gAt(new THREE.TorusGeometry(R, 0.007, 6, 28), x, y, zD2 + 0.002));
        for (let k = 0; k < 6; k++) al.push(gAt(new THREE.CylinderGeometry(0.004, 0.003, 0.026, 6), -0.4 + k * 0.022, 0.955 + (k % 2) * 0.006, zD2 + 0.012, k % 2 ? 1.1 : 1.9, 0, 0));
        const dial = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#0a0c0b'; g.fillRect(0, 0, w, h);
          g.strokeStyle = 'rgba(90,230,150,0.75)'; g.lineWidth = 1.6; for (const r2 of [18, 36, 54]) { g.beginPath(); g.arc(64, 64, r2, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(8, 64); g.lineTo(120, 64); g.moveTo(64, 8); g.lineTo(64, 120); g.stroke();
          g.fillStyle = 'rgba(90,230,150,0.28)'; g.beginPath(); g.moveTo(64, 64); g.arc(64, 64, 54, -1.2, -0.5); g.fill(); g.fillStyle = '#b8ffd6'; for (const [x, y] of [[84, 40], [46, 84], [92, 72]]) g.fillRect(x, y, 5, 5);
          for (const [x, y, a] of [[160, 32, 2.6], [160, 96, 4.4]]) { g.strokeStyle = '#d8cdb0'; g.lineWidth = 2; for (let k = 0; k <= 10; k++) { const t = 2.3 + k * 0.47; g.beginPath(); g.moveTo(x + Math.cos(t) * 20, y + Math.sin(t) * 20); g.lineTo(x + Math.cos(t) * 27, y + Math.sin(t) * 27); g.stroke(); } g.strokeStyle = '#ff7a30'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22); g.stroke(); } });
        const dm = new THREE.MeshStandardMaterial({ map: dial, emissive: 0xffffff, emissiveMap: dial, emissiveIntensity: 0.6, roughness: 0.25 });
        for (const [x, y, R, u, v, k] of [[-0.22, 0.995, 0.06, 0.25, 0.5, 0.23], [-0.06, 1.0, 0.032, 0.625, 0.75, 0.115], [0.03, 1.0, 0.032, 0.625, 0.25, 0.115]]) { const g2 = new THREE.CircleGeometry(R, 28), a = g2.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u + (a.getX(i) - 0.5) * 2 * k, v + (a.getY(i) - 0.5) * 4 * k); add(body, g2, dm, x, y, zD2 + 0.0015, 0, 0, 0, false); }
        add(body, rbox(0.052, 0.2, 0.42, 0.012), M.lsTub, 0, 0.69, 0.24); bk.push(gAt(rbox(0.156, 0.086, 0.04, 0.008), DX, 1.066, CK0 + 0.197, -0.75, 0, 0));   // (the driver's display in its housing - a bare sheet stood off the dash)
        for (const [z, h, a] of [[0.12, 0.13, -0.25], [0.2, 0.11, 0.2]]) { al.push(gRod(V3(0, 0.78, z), V3(0, 0.78 + h, z + Math.tan(a) * h), 0.006, 8)); bk.push(gAt(new THREE.SphereGeometry(0.018, 12, 8), 0, 0.79 + h, z + Math.tan(a) * h)); }
        add(body, mergeGeos(st), M.lsTub, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(bk), M.black, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(al), M.alu, 0, 0, 0, 0, 0, 0, false); }
      SW = steering(V3(DX, 1.0, CK0 + 0.36), 0.75, 0.13, 'thin');
      tubeAB(body, V3(DX, 0.98, CK0 + 0.22), V3(DX, 1.0, CK0 + 0.33), 0.018, M.black);
      cluster = { parent: body, pos: V3(DX, 1.08, CK0 + 0.21), rot: -0.75, w: 0.14, h: 0.07 };
      M.hair.color.setHex(0xb08a46); M.pants.color.setHex(0xcfc6b2);
      driver = person({ hip: V3(DX, 0.72, seatZ + 0.02), lean: 0.2, hands: [V3(DX - 0.12, 1.0, CK0 + 0.4), V3(DX + 0.12, 1.0, CK0 + 0.4)],
        knee: { dx: 0.1, y: 0.82, z: CK0 + 0.18 }, foot: { dx: 0.12, y: 0.62, z: CK0 + 0.0 }, helmet: false, torsoW: 0.34 });
      P.hideCockpit.push(driver);
      // ---- the turbines: a nacelle each, its intake facing forward round a red lip, the fan inside turning with the
      // spool, the case weathered like the body, tapering back to a dark exhaust; on their stalks and pylon
      // (the cowlings: red-orange, worn through to grey, a darker red band behind the intake; v runs along the nacelle)
      // (in the car's own color once it's been painted another; the film's red-orange with the brown it comes in)
      const podTex = canvasTex(512, 256, () => {});
      const podPaint = (hex) => {
        const own = hex === DEF_PAINT.landspeeder, base = own ? new THREE.Color(0xa0503a) : new THREE.Color(hex), css = (k) => { const c = base.clone().convertLinearToSRGB(), q = (v) => Math.round(clamp(v * k, 0, 1) * 255); return `rgb(${q(c.r)},${q(c.g)},${q(c.b)})`; };
        const g2 = podTex.image.getContext('2d'), w = 512, h = 256;
        g2.fillStyle = css(1); g2.fillRect(0, 0, w, h);
        let s2 = 3; const r2 = () => { s2 = (s2 * 16807) % 2147483647; return s2 / 2147483647; };
        for (let k = 0; k < 200; k++) { const x = r2() * w, y = r2() * h, r = 2 + r2() * r2() * 22;
          g2.fillStyle = r2() < 0.45 ? `rgba(${140 + r2() * 30},${136 + r2() * 26},${128 + r2() * 20},${0.45 + r2() * 0.45})` : r2() < 0.75 ? (own ? 'rgba(96,60,44,0.45)' : css(0.6)) : own ? 'rgba(190,120,80,0.45)' : css(1.18);
          g2.beginPath(); g2.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2); g2.fill(); }
        g2.fillStyle = own ? '#6e2219' : css(0.5); g2.fillRect(0, h * (1 - 0.56), w, h * 0.1);
        for (let k = 0; k < 40; k++) { const x = r2() * w, y = h * (1 - 0.56) + r2() * h * 0.1; g2.fillStyle = own ? 'rgba(160,80,58,0.8)' : css(0.95); g2.fillRect(x, y, 3 + r2() * 10, 2 + r2() * 5); }
        podTex.needsUpdate = true; if (M.lsLip) M.lsLip.color.set(own ? 0xb02a20 : hex);
      };
      podTex.wrapS = podTex.wrapT = THREE.RepeatWrapping;
      M.lsPod = new THREE.MeshStandardMaterial({ map: podTex, roughness: 0.7, metalness: 0.3 });
      M.lsLip = new THREE.MeshStandardMaterial({ color: 0xb02a20, roughness: 0.55, metalness: 0.2 });
      podPaint(paintHex); { const deck = P.repaint; P.repaint = (hex) => { deck(hex); podPaint(hex); }; }
      M.lsDuct = new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: 0.8, metalness: 0.3, side: THREE.DoubleSide });
      const latheZ = (pts, seg) => { const g2 = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg || 32); g2.rotateX(Math.PI / 2); return g2; };
      const PL = 0.66, PR = 0.155;
      const podGeo = latheZ([[PR - 0.035, 0.03], [PR - 0.012, 0.0], [PR, 0.04], [PR + 0.012, 0.14], [PR + 0.012, 0.38], [PR - 0.01, 0.52], [PR - 0.05, PL - 0.04], [PR - 0.07, PL]], 36);
      const ductGeo = latheZ([[PR - 0.035, 0.03], [PR - 0.045, 0.16]], 32);
      P.jetFans = [];
      // (up to speed the eye can't follow eleven blades: a disc with three streaks in it takes over, going round as fast as it can be followed)
      const fanBlur = new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g, w) => { const c = w / 2; g.fillStyle = 'rgba(70,72,78,0.8)'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,32,36,0.5)'; g.lineWidth = 2; for (let q = 20; q < 64; q += 11) { g.beginPath(); g.arc(c, c, q, 0, 7); g.stroke(); }
        for (let k = 0; k < 3; k++) { g.strokeStyle = 'rgba(225,228,234,0.85)'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 20; i++) { const q = 14 + i * 2.4, a = k * 2.094 + i * 0.06; g.lineTo(c + Math.cos(a) * q, c + Math.sin(a) * q); } g.stroke(); } }), transparent: true, depthWrite: false, roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide });
      M.lsPyl = new THREE.MeshStandardMaterial({ color: 0x6a6660, roughness: 0.6, metalness: 0.55 });
      const nozzle = () => { const L2 = [gAt(new THREE.TorusGeometry(PR - 0.071, 0.009, 6, 24), 0, 0, PL)]; for (let k = 0; k < 10; k++) L2.push(gAt(gAt(new THREE.BoxGeometry(0.005, 0.05, 0.012), 0, 0.058, 0), 0, 0, PL + 0.002, 0, 0, k * Math.PI / 5)); return L2; };
      const cowlGeo = mergeGeos(nozzle().concat([0.15, 0.37].map((z) => gAt(new THREE.TorusGeometry(PR + 0.0125, 0.0055, 5, 32), 0, 0, z)), Array.from({ length: 16 }, (_, k) => gAt(new THREE.SphereGeometry(0.006, 5, 3), Math.cos(k * Math.PI / 8) * (PR + 0.012), Math.sin(k * Math.PI / 8) * (PR + 0.012), 0.345))));
      const pod = (x, y, z) => {
        const pg = new THREE.Group(); pg.position.set(x, y, z); body.add(pg);
        add(pg, podGeo, M.lsPod, 0, 0, 0);
        add(pg, ductGeo, M.lsDuct, 0, 0, 0, 0, 0, 0, false);
        const lip = new THREE.TorusGeometry(PR - 0.022, 0.022, 10, 36); add(pg, lip, M.lsLip, 0, 0, 0.012);
        // (the fan: a dark disc and its blades, with the spinner)
        const fan = new THREE.Group(); fan.position.z = 0.16; pg.add(fan);
        add(fan, new THREE.CircleGeometry(PR - 0.045, 28), M.black, 0, 0, 0.002, 0, Math.PI, 0, false);
        const bl = new THREE.Group(); fan.add(bl); for (let k = 0; k < 11; k++) { const b2 = add(bl, new THREE.BoxGeometry(0.01, PR - 0.06, 0.02), M.steel, 0, 0, -0.004, 0, 0, 0, false); b2.geometry.translate(0, (PR - 0.06) / 2, 0); b2.rotation.set(0, 0.45, k * 2 * Math.PI / 11, 'ZYX'); }
        add(fan, new THREE.ConeGeometry(0.035, 0.06, 14), M.lsSlat, 0, 0, -0.03, -Math.PI / 2, 0, 0, false);
        const blur = add(pg, new THREE.CircleGeometry(PR - 0.047, 32), fanBlur, 0, 0, 0.144, 0, 0, 0, false); blur.visible = false; Object.assign(fan.userData, { bl, blur });
        P.jetFans.push(fan);
        // (the cowling's two bands and its ring of fasteners; the nozzle's rim and the vanes round its cone)
        add(pg, cowlGeo, M.lsPyl, 0, 0, 0, 0, 0, 0, false);
        // (the exhaust: a dark ring and a cone in it)
        add(pg, new THREE.CircleGeometry(PR - 0.07, 24), M.lsDuct, 0, 0, PL - 0.002, 0, 0, 0, false);
        add(pg, new THREE.ConeGeometry(0.04, 0.08, 14), M.steel, 0, 0, PL - 0.03, Math.PI / 2, 0, 0, false);
        return pg;
      };
      // the two low ones off the back corners, each on a flat stalk from the back of the flank
      const hoses = [], fl = [];
      for (const sx of [-1, 1]) {
        // (the fuel hose from the back panel round under the stalk into the pod)
        hoses.push(gPipe([V3(sx * 0.62, 0.7, ZT - 0.01), V3(sx * 0.63, 0.69, ZT + 0.05), V3(sx * 0.7, 0.68, ZT + 0.13), V3(sx * 0.8, 0.71, ZT + 0.22), V3(sx * 0.9, 0.775, ZT + 0.3)], 0.013, 8, 26));
        fl.push(gAt(cylZ(0.024, 0.024, 0.03, 12), sx * 0.62, 0.7, ZT + 0.008)); for (const [dx, dz] of [[-0.05, 0.05], [0.05, 0.05], [-0.05, 0.2], [0.05, 0.2]]) fl.push(gAt(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 6), sx * (W0 - 0.1) + dx, 0.857, ZT + dz));
        const x = sx * (W0 + 0.12), y = 0.82, z = ZT - 0.02;
        pod(x, y, z);
        add(body, rbox(0.3, 0.07, 0.36, 0.03), M.lsPyl, sx * (W0 - 0.04), y, ZT + 0.08);
      }
      // the third up on the centre line on a swept pylon, behind the bubble
      { const x = 0, y = YT0 + 0.56, z = 1.06;
        pod(x, y, z);
        const sh = new THREE.Shape(); sh.moveTo(1.312, -0.02); sh.lineTo(1.15, -0.02); sh.lineTo(1.194, 0.44); sh.lineTo(1.41, 0.44); sh.closePath();   // (up to the cowling: any taller and it came up through the intake)
        const pyl = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
        pyl.rotateY(-Math.PI / 2); pyl.translate(0.025, YT0 - 0.02, 0);
        add(body, pyl, M.lsPyl, x, 0, 0);
        // (the pylon's foot, bolted to the deck; a hose up each side of it into the pod)
        fl.push(gAt(rbox(0.17, 0.014, 0.2, 0.005), 0, YT0 + 0.002, 1.215)); for (const sx of [-1, 1]) { for (const z of [1.14, 1.215, 1.29]) fl.push(gAt(new THREE.CylinderGeometry(0.01, 0.01, 0.014, 6), sx * 0.065, YT0 + 0.013, z));
          hoses.push(gPipe([V3(sx * 0.045, YT0, 1.25), V3(sx * 0.045, YT0 + 0.1, 1.262), V3(sx * 0.045, YT0 + 0.3, 1.287), V3(sx * 0.05, YT0 + 0.45, 1.3)], 0.009, 7, 18)); }
        fl.push(gAt(rbox(0.12, 0.018, 0.026, 0.004), 0, YT0 + 0.22, 1.277));
        add(body, mergeGeos(hoses), M.black, 0, 0, 0, 0, 0, 0, false); add(body, mergeGeos(fl), M.alu, 0, 0, 0, 0, 0, 0, false);
      }
    };
    // (the wish list's 26: their shapes are in wishlist.js and wishcars*.js)
    if (!B[CAR] && root.HCWishlist) Object.assign(B, root.HCWishlist({ THREE, CAR, M, P, body, model, add, addM, rbox, tubeAB, cylX, cylZ, latheX, mergeGeos, canvasTex, V3, toRoot, clamp, slab, mvG, rodG, bentG, smoothNormals, person, steering, spots, ctbl, regPlate, coilover, beltsG, zF, zR, RF, RR, trackF, trackR, paintHex,
      set: (o) => { if (o.WF) WF = o.WF; if (o.WR) WR = o.WR; if (o.wheelStyle) { wheelStyle = o.wheelStyle; if (wheelStyle.fn) wheelStyle.rim = 'wish'; } if (o.SW) SW = o.SW; if (o.cluster) cluster = o.cluster; if (o.driver) driver = o.driver; }, get: () => driver }));
    (B[CAR] || B.couch)();
    model.add(driver);
    const eye = driver.userData.eye;

    // ---------------------------------------------------------------- the display on the dash
    if (cluster) add(cluster.parent, new THREE.PlaneGeometry(cluster.w, cluster.h), M_cluster, cluster.pos.x, cluster.pos.y, cluster.pos.z + 0.002, cluster.rot, 0, 0, false);
    const EV = CAR === 'golf' ? ENGINE !== 'busa' && ENGINE !== 'jet' && ENGINE !== 'mega' : CAR === 'cyber' || (opts.engine || 'ev') === 'ev' && (CAR === 'mini' || CAR === 'scooter' || CAR === 'razor');
    const JETC = CAR === 'golf' && (ENGINE === 'jet' || ENGINE === 'mega') || CAR === 'landspeeder';

    // ---------------------------------------------------------------- wheels
    function carcass(R, W, rim) {
      const h = W / 2, c = R - 0.004, sh = Math.min(0.05, W * 0.2);
      return latheX([[rim, -h + 0.01], [rim + 0.015, -h], [rim + (R - rim) * 0.6, -h + 0.002], [c - sh * 0.5, -h + sh * 0.16], [c - sh * 0.12, -h + sh * 0.56], [c, -h + sh],
        [c, h - sh], [c - sh * 0.12, h - sh * 0.56], [c - sh * 0.5, h - sh * 0.16], [rim + (R - rim) * 0.6, h - 0.002], [rim + 0.015, h], [rim, h - 0.01]], 48);
    }
    function tread(R, W, kind) {
      if (kind === 'slick' || kind === 'road') return null;     // (road tyres read best smooth - sipes showed as saw teeth)
      const list = [], h = W / 2, c = R - 0.004;
      if (kind === 'hwy') {
        // a highway truck tyre: five ribs round the tread between its grooves, the shoulders notched
        for (const f of [-0.8, -0.4, 0, 0.4, 0.8]) { const t = new THREE.TorusGeometry(c - 0.002, 0.0055, 4, 72); t.rotateY(Math.PI / 2); t.translate(f * h, 0, 0); list.push(t); }
        const N = Math.round(2 * Math.PI * c / 0.05);
        for (let k = 0; k < N; k++) for (const sx of [-1, 1]) { const b = new THREE.BoxGeometry(W * 0.12, 0.008, 0.025); b.translate(sx * h * 0.93, c - 0.004, 0); b.rotateX(k * 2 * Math.PI / N); list.push(b); }
        return mergeGeos(list);
      }
      if (kind === 'ribs') {
        // (a small street tyre: fine ribs between the grooves round it, nothing sticking out)
        for (const f of [-0.62, -0.21, 0.21, 0.62]) { const t = new THREE.TorusGeometry(c - 0.0006, W * 0.075, 6, 56); t.scale(1, 1, 1.15); t.rotateY(Math.PI / 2); t.translate(f * h, -0, 0); list.push(t); }
        return mergeGeos(list);
      }
      if (kind === 'knob') {
        const N = Math.round(2 * Math.PI * c / 0.05);
        for (let k = 0; k < N; k++) for (const f of (k & 1 ? [-0.55, 0.55] : [-0.85, 0, 0.85])) { const b = new THREE.BoxGeometry(W * 0.24, 0.018, 0.03); b.translate(f * h, c + 0.007, 0); b.rotateX(k * 2 * Math.PI / N); list.push(b); }
      } else {
        const N = Math.round(2 * Math.PI * c / 0.035);
        for (let k = 0; k < N; k++) for (const f of (k & 1 ? [-0.5, 0.5] : [-0.8, 0, 0.8])) { const b = new THREE.BoxGeometry(W * 0.2, 0.006, 0.018); b.translate(f * h, c + 0.002, 0); b.rotateX(k * 2 * Math.PI / N); list.push(b); }
      }
      return mergeGeos(list);
    }
    // block treads (gravel: the rally car's gravel tyres; mud: every car's knobby package) - the blocks stand proud of a
    // carcass built smaller by their depth, so their tops are the tyre's real rolling radius and they sit on the rubber
    // instead of floating round it. Gravel: small tight blocks four and three across, staggered, shoulder blocks turned
    // down the shoulder; mud: big staggered knobs with wide voids and lugs running down each sidewall
    function blockTread(R, W, rimR, kind, left) {
      const mud = kind === 'mud', at = kind === 'at', rcT = kind === 'rc', depth = mud ? 0.02 : at ? 0.017 : rcT ? 0.0075 : 0.012, rc = R - depth, h = W / 2, list = [];
      const box = (w, ht, l, x, r, ang, tilt) => { const b = new THREE.BoxGeometry(w, ht, l); if (tilt) b.rotateZ(tilt); b.translate(x, r, 0); b.rotateX(ang); list.push(b); };
      const pitch = mud ? 0.062 : at ? 0.052 : rcT ? 0.021 : 0.042, N = Math.round(2 * Math.PI * R / pitch), bl = pitch * (mud ? 0.55 : at ? 0.62 : rcT ? 0.6 : 0.6);
      for (let k = 0; k < N; k++) {
        const a = k * 2 * Math.PI / N, odd = k & 1;
        if (rcT) {
          // (an RC monster-truck tyre: big chevron blocks two a row, staggered and angled, and lugs down each sidewall. A left one's
          // drawn turned round, so its chevrons are laid the other way: they all point forwards over the top)
          for (const sx of [-1, 1]) {
            const b = new THREE.BoxGeometry(W * 0.4, depth + 0.002, bl); b.rotateY((left ? 1 : -1) * sx * (odd ? 0.45 : 0.3)); b.translate(sx * W * (odd ? 0.27 : 0.21), rc + depth / 2 - 0.001, 0); b.rotateX(a); list.push(b);
            const lg = (k + (sx > 0 ? 1 : 0)) & 1; box(0.005, 0.012 + 0.006 * lg, bl * 0.8, sx * (h - 0.0015), rc - 0.004 - 0.003 * lg, a);
          }
        } else if (at) {
          // all-terrain (the Rebel's): three blocks across and two, staggered, big shoulder blocks, lugs down the sidewalls
          for (const f of odd ? [-0.64, 0, 0.64] : [-0.34, 0.34]) box(W * (odd ? 0.24 : 0.28), depth + 0.004, bl, f * h, rc + depth / 2 - 0.002, a);
          for (const sx of [-1, 1]) { const lg = (k + (sx > 0 ? 1 : 0)) & 1; box(0.012, 0.022 + 0.012 * lg, bl * 0.8, sx * (h - 0.003), rc - 0.009 - 0.006 * lg, a); }
        } else if (mud) {
          for (const f of odd ? [-0.5, 0.14] : [-0.14, 0.5]) box(W * 0.34, depth + 0.004, bl, f * h, rc + depth / 2 - 0.002, a);
          for (const sx of [-1, 1]) { const lg = (k + (sx > 0 ? 1 : 0)) & 1; box(0.014, 0.026 + 0.018 * lg, bl * 0.85, sx * (h - 0.003), rc - 0.01 - 0.009 * lg, a); }
        } else {
          for (const f of odd ? [-0.44, 0, 0.44] : [-0.66, -0.22, 0.22, 0.66]) box(W * (odd ? 0.19 : 0.16), depth + 0.004, bl, f * h, rc + depth / 2 - 0.002, a);
          for (const sx of [-1, 1]) box(W * 0.1, depth, bl * 0.85, sx * (h - W * 0.07), rc - 0.008 + depth / 2, a + (odd ? Math.PI / N : 0), -sx * 0.55);
        }
      }
      return { carc: carcass(rc + 0.004, W, rimR), tr: mergeGeos(list) };
    }
    function rcSlick(R, W, rimR) {
      const h = W / 2, c = R - 0.001, sh = W * 0.32, list = [];
      const carc = latheX([[rimR, -h + 0.003], [rimR + 0.004, -h], [rimR + (R - rimR) * 0.55, -h - 0.002], [c - sh * 0.45, -h + sh * 0.12], [c - sh * 0.1, -h + sh * 0.55], [c, -h + sh],
        [c, h - sh], [c - sh * 0.1, h - sh * 0.55], [c - sh * 0.45, h - sh * 0.12], [rimR + (R - rimR) * 0.55, h + 0.002], [rimR + 0.004, h], [rimR, h - 0.003]], 64);
      // (the grooves: dark rings sunk a hair into the crown either side of the centre)
      for (const f of [-0.28, 0.28]) { const t = new THREE.TorusGeometry(c - 0.0003, 0.0011, 4, 64); t.rotateY(Math.PI / 2); t.translate(f * h, 0, 0); list.push(t); }
      return { carc, tr: mergeGeos(list) };
    }
    const RIM = {
      steel: new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.45, metalness: 0.6 }),
      steel5: new THREE.MeshStandardMaterial({ color: 0x9a9da2, roughness: 0.35, metalness: 0.7 }),
      copper: new THREE.MeshStandardMaterial({ color: 0xd4884c, roughness: 0.25, metalness: 0.9 }),
      disc: new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.35, metalness: 0.1, side: THREE.DoubleSide }),
      deepdish: new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.3, metalness: 0.6 }),
      alloy5: new THREE.MeshStandardMaterial({ color: 0xc4c8ce, roughness: 0.22, metalness: 0.9 }),
      hub: new THREE.MeshStandardMaterial({ color: 0x8a8d92, roughness: 0.4, metalness: 0.6 }),
      cart: new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.3, metalness: 0.85 }),
      gtr: new THREE.MeshStandardMaterial({ color: 0x8a6236, roughness: 0.3, metalness: 0.85 }),
      lb: new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.32, metalness: 0.55 }),
      rally: new THREE.MeshStandardMaterial({ color: 0xf0f0ec, roughness: 0.35, metalness: 0.2 }),
    };
    // (an open surface - a rim's barrel - drawn on both sides: single-sided, it vanished seen from inside it)
    const dbl = (m) => m.side === THREE.DoubleSide ? m : m.userData.dbl || (m.userData.dbl = Object.assign(m.clone(), { side: THREE.DoubleSide }));
    function rim(g, R, W, rimR, style) {
      if (style === 'wish' && wheelStyle.raw) { wheelStyle.fn(g, R, W, rimR); return; }
      const mat = RIM[style] || RIM.steel;
      // the barrel, bead to bead, both sides of it, and a dark backing plate across its inboard end - the brake's backing
      // plate the axle runs into. Seen from inside the car, the single-sided barrel and the tyre's inside vanished: the
      // wheel was a tyre ring with daylight round the face, the axle running into nothing
      const bw = W - Math.min(0.02, W * 0.08);
      const barrel = new THREE.CylinderGeometry(rimR, rimR, bw, 32, 1, true); barrel.rotateZ(Math.PI / 2); add(g, barrel, dbl(style === 'deepdish' || style === 'lb' ? M.black : mat), 0, 0, 0);
      add(g, cylX(rimR * 0.98, rimR * 0.98, Math.min(0.008, W * 0.04), 32), M.black, -bw / 2 + Math.min(0.01, W * 0.05), 0, 0);
      add(g, cylX(rimR * 0.3, rimR * 0.3, Math.min(0.04, W * 0.2), 20), M.black, -bw / 2 + Math.min(0.01, W * 0.05) - Math.min(0.02, W * 0.1), 0, 0);
      const fx = W * 0.3;
      if (style === 'wish') { wheelStyle.fn(g, R, W, rimR); return; }
      if (style === 'disc' || style === 'discAlu') {
        // a flat white disc, domed a little, with a small hubcap (the Silver Bullet's: polished aluminium, a dark ring
        // round its hub)
        const dm = style === 'disc' ? mat : M.discAlu || (M.discAlu = new THREE.MeshStandardMaterial({ color: 0xd6d8d8, roughness: 0.22, metalness: 0.9, side: THREE.DoubleSide }));
        add(g, latheX([[0.001, fx + 0.03], [rimR * 0.4, fx + 0.025], [rimR * 0.95, fx + 0.004], [rimR, fx]], 36), dm, 0, 0, 0);
        add(g, cylX(0.05, 0.06, 0.04, 20), M.chrome, fx + 0.04, 0, 0);
        if (style === 'discAlu') add(g, new THREE.TorusGeometry(0.075, 0.008, 8, 28), M.black, fx + 0.03, 0, 0, 0, Math.PI / 2, 0);
        return;
      }
      if (style === 'rod') {
        // a polished drag wheel: a dished face with a ring of ten round holes, the lip and the centre polished
        const m = M.polish || (M.polish = new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.08, metalness: 1 }));
        const face = new THREE.Shape(); face.absarc(0, 0, rimR * 0.95, 0, Math.PI * 2, false);
        for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5, hole = new THREE.Path(); hole.absellipse(Math.cos(a) * rimR * 0.6, Math.sin(a) * rimR * 0.6, rimR * 0.2, rimR * 0.13, 0, Math.PI * 2, true, a); face.holes.push(hole); }
        const fg = new THREE.ExtrudeGeometry(face, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2, curveSegments: 18 });
        fg.rotateY(Math.PI / 2); add(g, fg, m, fx - 0.05, 0, 0);
        add(g, latheX([[rimR, fx + 0.004], [rimR * 0.97, fx - 0.015], [rimR * 0.94, fx - 0.04]], 44), M.chromeD || (M.chromeD = Object.assign(M.chrome.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
        add(g, new THREE.TorusGeometry(rimR * 0.985, 0.012, 8, 44), m, fx + 0.004, 0, 0, 0, Math.PI / 2, 0);
        add(g, cylX(rimR * 0.92, rimR * 0.92, 0.01, 36), M.black, fx - 0.09, 0, 0);
        add(g, latheX([[rimR * 0.3, fx - 0.04], [rimR * 0.24, fx - 0.01], [rimR * 0.12, fx + 0.005], [0.001, fx + 0.01]], 24), m, 0, 0, 0);
        return;
      }
      if (style === 'chev') {
        // polished five-spokes: the spokes and the lip bright, dark between them, a centre cap on five lugs
        const m = M.chevRim || (M.chevRim = new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.12, metalness: 1 }));
        const face = new THREE.Shape(); face.absarc(0, 0, rimR * 0.94, 0, Math.PI * 2, false);
        for (let j = 0; j < 5; j++) {
          const c = j * 2 * Math.PI / 5 + Math.PI / 5, hole = new THREE.Path();
          hole.absarc(0, 0, rimR * 0.82, c - 0.42, c + 0.42, false); hole.absarc(0, 0, rimR * 0.36, c + 0.24, c - 0.24, true); hole.closePath(); face.holes.push(hole);
        }
        const fg = new THREE.ExtrudeGeometry(face, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 3, curveSegments: 20 });
        fg.rotateY(Math.PI / 2);
        add(g, fg, m, fx - 0.04, 0, 0);
        add(g, latheX([[rimR, fx + 0.005], [rimR * 0.97, fx - 0.012], [rimR * 0.93, fx - 0.03]], 44), M.chromeD || (M.chromeD = Object.assign(M.chrome.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
        add(g, new THREE.TorusGeometry(rimR * 0.985, 0.011, 8, 44), m, fx + 0.004, 0, 0, 0, Math.PI / 2, 0);
        add(g, cylX(rimR * 0.92, rimR * 0.92, 0.01, 36), new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.5, metalness: 0.4 }), fx - 0.07, 0, 0);
        add(g, cylX(rimR * 0.2, rimR * 0.22, 0.03, 24), m, fx - 0.012, 0, 0);
        for (let j = 0; j < 5; j++) { const a = j * 2 * Math.PI / 5; add(g, cylX(0.009, 0.009, 0.022, 8), M.chrome, fx + 0.006, Math.cos(a) * rimR * 0.14, Math.sin(a) * rimR * 0.14); }
        add(g, cylX(0.028, 0.028, 0.012, 16), M.black, fx + 0.01, 0, 0);
        return;
      }
      if (style === 'busOrange') {
        // a derby bus's steel wheel, sprayed orange: a dished disc with its hand holes, the hub and its nuts dark
        const m = M.busRim || (M.busRim = new THREE.MeshStandardMaterial({ color: 0xe0501a, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }));
        const face = new THREE.Shape(); face.absarc(0, 0, rimR * 0.96, 0, Math.PI * 2, false);
        for (let j = 0; j < 5; j++) { const a = j * 2 * Math.PI / 5, hole = new THREE.Path(); hole.absarc(Math.cos(a) * rimR * 0.6, Math.sin(a) * rimR * 0.6, rimR * 0.14, 0, Math.PI * 2, true); face.holes.push(hole); }
        const fg = new THREE.ExtrudeGeometry(face, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 18 });
        fg.rotateY(Math.PI / 2); add(g, fg, m, fx - 0.06, 0, 0);
        add(g, latheX([[rimR, fx + 0.002], [rimR * 0.97, fx - 0.03], [rimR * 0.95, fx - 0.06]], 40), m, 0, 0, 0);
        add(g, cylX(rimR * 0.3, rimR * 0.34, 0.06, 20), M.black, fx - 0.03, 0, 0);
        for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5; add(g, cylX(0.014, 0.014, 0.03, 6), M.steel, fx - 0.03, Math.cos(a) * rimR * 0.4, Math.sin(a) * rimR * 0.4); }
        return;
      }
      if (style === 'alcoa') {
        // a polished aluminium truck wheel: the dished face with ten hand holes round it, the hub, ten lug nuts, a chrome cap
        const pol = M.polish || (M.polish = new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.08, metalness: 1 }));
        const face = new THREE.Shape(); face.absarc(0, 0, rimR * 0.86, 0, Math.PI * 2, false);
        for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5 + Math.PI / 10, hole = new THREE.Path(); hole.absellipse(Math.cos(a) * rimR * 0.62, Math.sin(a) * rimR * 0.62, rimR * 0.1, rimR * 0.07, 0, Math.PI * 2, true, a); face.holes.push(hole); }
        const fg = new THREE.ExtrudeGeometry(face, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 20 });
        fg.rotateY(Math.PI / 2); add(g, fg, pol, fx - 0.05, 0, 0);
        add(g, latheX([[rimR, fx + 0.004], [rimR * 0.96, fx - 0.01], [rimR * 0.88, fx - 0.045]], 44), M.chromeD || (M.chromeD = Object.assign(M.chrome.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
        add(g, new THREE.TorusGeometry(rimR * 0.99, 0.012, 8, 44), pol, fx + 0.004, 0, 0, 0, Math.PI / 2, 0);
        add(g, cylX(rimR * 0.86, rimR * 0.86, 0.01, 36), M.black, fx - 0.09, 0, 0);
        add(g, latheX([[rimR * 0.36, fx - 0.04], [rimR * 0.34, fx - 0.005], [rimR * 0.24, fx + 0.04], [0.001, fx + 0.06]], 28), pol, 0, 0, 0);
        for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5; add(g, cylX(0.014, 0.014, 0.035, 6), M.chrome, fx - 0.03, Math.cos(a) * rimR * 0.42, Math.sin(a) * rimR * 0.42); }
        return;
      }
      if (style === 'rcbl') {
        // an RC truck's wheel: six black spokes, a blue beadlock ring bolted round the face, a black nut in the middle
        const blue = M.rcBlue || (M.rcBlue = new THREE.MeshStandardMaterial({ color: 0x1f4fd8, roughness: 0.3, metalness: 0.35 }));
        const face = new THREE.Shape(); face.absarc(0, 0, rimR * 0.86, 0, Math.PI * 2, false);
        for (let j = 0; j < 6; j++) { const c = j * Math.PI / 3 + Math.PI / 6, hole = new THREE.Path(); hole.absarc(0, 0, rimR * 0.76, c - 0.36, c + 0.36, false); hole.absarc(0, 0, rimR * 0.3, c + 0.2, c - 0.2, true); hole.closePath(); face.holes.push(hole); }
        const fg = new THREE.ExtrudeGeometry(face, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 16 });
        fg.rotateY(Math.PI / 2); add(g, fg, M.rcPlast, fx - 0.008, 0, 0);
        add(g, latheX([[rimR * 1.04, fx - 0.004], [rimR * 1.04, fx + 0.002], [rimR * 0.84, fx + 0.002], [rimR * 0.84, fx - 0.004]], 40), blue, 0, 0, 0);
        for (let j = 0; j < 12; j++) { const a = j * Math.PI / 6; add(g, cylX(0.0018, 0.0018, 0.003, 6), M.steel, fx + 0.003, Math.cos(a) * rimR * 0.94, Math.sin(a) * rimR * 0.94); }
        add(g, cylX(rimR * 0.86, rimR * 0.86, 0.002, 28), M.black, fx - 0.02, 0, 0);
        add(g, cylX(0.006, 0.006, 0.008, 6), M.rcPlast, fx - 0.002, 0, 0);
        return;
      }
      if (style === 'rallye') {
        // Chrysler's Rallye wheel: an argent-silver face with five slots round it and five small lug-hole windows, a chrome
        // trim ring out to the lip, a chrome centre cap on its five lugs
        const m = M.rallyeRim || (M.rallyeRim = new THREE.MeshStandardMaterial({ color: 0xa4a8ae, roughness: 0.32, metalness: 0.7 }));
        const face = new THREE.Shape(); face.absarc(0, 0, rimR * 0.8, 0, Math.PI * 2, false);
        for (let j = 0; j < 5; j++) {
          const c = j * 2 * Math.PI / 5 + Math.PI / 5, hole = new THREE.Path();
          hole.absarc(0, 0, rimR * 0.72, c - 0.22, c + 0.22, false); hole.absarc(0, 0, rimR * 0.5, c + 0.3, c - 0.3, true); hole.closePath(); face.holes.push(hole);
          const a = j * 2 * Math.PI / 5, lh = new THREE.Path(); lh.absarc(Math.cos(a) * rimR * 0.4, Math.sin(a) * rimR * 0.4, rimR * 0.06, 0, Math.PI * 2, true); face.holes.push(lh);
        }
        const fg = new THREE.ExtrudeGeometry(face, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 20 });
        fg.rotateY(Math.PI / 2);
        add(g, fg, m, fx - 0.035, 0, 0);
        add(g, latheX([[rimR * 1.0, fx + 0.004], [rimR * 0.96, fx + 0.006], [rimR * 0.88, fx - 0.008], [rimR * 0.8, fx - 0.025]], 44), M.chromeD || (M.chromeD = Object.assign(M.chrome.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
        add(g, new THREE.TorusGeometry(rimR * 0.99, 0.009, 8, 44), M.chrome, fx + 0.002, 0, 0, 0, Math.PI / 2, 0);
        add(g, cylX(rimR * 0.8, rimR * 0.8, 0.01, 36), M.black, fx - 0.08, 0, 0);
        add(g, latheX([[rimR * 0.3, fx - 0.02], [rimR * 0.28, fx - 0.005], [rimR * 0.2, fx + 0.01], [0.001, fx + 0.016]], 24), M.chrome, 0, 0, 0);
        for (let j = 0; j < 5; j++) { const a = j * 2 * Math.PI / 5 + Math.PI / 5; add(g, cylX(0.009, 0.009, 0.02, 6), M.chrome, fx - 0.012, Math.cos(a) * rimR * 0.33, Math.sin(a) * rimR * 0.33); }
        return;
      }
      if (style === 'gtr') {
        // the R35's 20s in bronze: ten slim spokes a little nearer in pairs, straight out from the hub to the lip; five lugs
        const m = dbl(mat), sp = [], at = (r, a, x) => V3(x, Math.cos(a) * r, Math.sin(a) * r);
        for (let k = 0; k < 5; k++) for (const d of [-1, 1]) {
          const c = k * 2 * Math.PI / 5, sh = [], pos = [], tri = (p, q, s) => pos.push(p.x, p.y, p.z, q.x, q.y, q.z, s.x, s.y, s.z);
          for (const [r, a, w, x] of [[rimR * 0.2, c + d * 0.33, 0.017, fx - 0.03], [rimR * 0.6, c + d * 0.275, 0.0115, fx - 0.012], [rimR * 0.96, c + d * 0.265, 0.0135, fx + 0.014]]) sh.push([at(r, a - w / r, x - 0.005), at(r, a, x + 0.004), at(r, a + w / r, x - 0.005), at(r, a + w / r * 0.8, x - 0.032), at(r, a - w / r * 0.8, x - 0.032)]);
          for (let i = 0; i < 2; i++) for (let j = 0; j < 5; j++) { const n = (j + 1) % 5; tri(sh[i][j], sh[i][n], sh[i + 1][j]); tri(sh[i][n], sh[i + 1][n], sh[i + 1][j]); }
          const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); q.computeVertexNormals(); sp.push(q);
        }
        add(g, mergeGeos(sp), m, 0, 0, 0);
        add(g, latheX([[rimR * 1.0, fx + 0.022], [rimR * 0.965, fx + 0.02], [rimR * 0.94, fx + 0.004], [rimR * 0.92, fx - 0.05]], 48), m, 0, 0, 0);
        add(g, latheX([[rimR * 0.3, fx - 0.055], [rimR * 0.27, fx - 0.024], [rimR * 0.14, fx - 0.018], [rimR * 0.125, fx + 0.002], [0.001, fx + 0.004]], 28), m, 0, 0, 0); add(g, cylX(rimR * 0.1, rimR * 0.1, 0.006, 20), M.black, fx + 0.004, 0, 0);
        for (let j = 0; j < 5; j++) { const a = j * 2 * Math.PI / 5; add(g, cylX(0.009, 0.009, 0.016, 6), M.chrome, fx - 0.016, Math.cos(a) * rimR * 0.2, Math.sin(a) * rimR * 0.2); }
        return;
      }
      if (style === 'culara') {
        // nine slim black spokes straight out to the lip, dished a little, dark behind them; one big nut in the middle
        const m = M.cularaRim || (M.cularaRim = new THREE.MeshPhysicalMaterial({ color: 0x121315, roughness: 0.3, metalness: 0.6, clearcoat: 0.6, clearcoatRoughness: 0.15 })), sp = [];
        for (let k = 0; k < 9; k++) { const s = new THREE.Shape(); s.moveTo(-0.017, rimR * 0.18); s.lineTo(-0.011, rimR * 0.6); s.lineTo(-0.02, rimR * 0.96); s.lineTo(0.02, rimR * 0.96); s.lineTo(0.011, rimR * 0.6); s.lineTo(0.017, rimR * 0.18); s.closePath(); const q = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2 }); q.rotateY(Math.PI / 2); q.rotateZ(-0.12); q.translate(fx - 0.03, 0, 0); q.rotateX(k * Math.PI * 2 / 9); sp.push(q); }
        add(g, mergeGeos(sp), m, 0, 0, 0);
        add(g, latheX([[rimR * 1.0, fx + 0.02], [rimR * 0.965, fx + 0.018], [rimR * 0.94, fx], [rimR * 0.92, fx - 0.05]], 48), dbl(m), 0, 0, 0);
        add(g, latheX([[rimR * 0.26, fx - 0.05], [rimR * 0.24, fx - 0.02], [rimR * 0.17, fx - 0.008], [0.001, fx - 0.006]], 28), m, 0, 0, 0);
        add(g, cylX(0.026, 0.03, 0.03, 6), M.alu, fx + 0.006, 0, 0);
        return;
      }
      if (style === 'viper') {
        // the ACR's 19s: twelve slim black spokes in pairs from the hub, dished back from the lip, dark behind them; six lugs
        const m = M.viperRim || (M.viperRim = new THREE.MeshPhysicalMaterial({ color: 0x0e0e10, roughness: 0.3, metalness: 0.6, clearcoat: 0.6, clearcoatRoughness: 0.15 })), sp = [];
        for (let k = 0; k < 6; k++) for (const d of [-1, 1]) {
          const c = k * Math.PI / 3, at = (r, a, x) => V3(x, Math.cos(a) * r, Math.sin(a) * r), sh = [];
          // (each a tapered bar with a ridge down its middle: root, bend, tip)
          for (const [r, a, w, x] of [[rimR * 0.2, c + d * 0.27, 0.014, fx - 0.03], [rimR * 0.55, c + d * 0.16, 0.0105, fx - 0.02], [rimR * 0.95, c + d * 0.21, 0.0115, fx + 0.012]]) sh.push([at(r, a - w / r, x - 0.006), at(r, a, x + 0.004), at(r, a + w / r, x - 0.006), at(r, a + w / r * 0.8, x - 0.03), at(r, a - w / r * 0.8, x - 0.03)]);
          const pos = [], tri = (p, q, s) => pos.push(p.x, p.y, p.z, q.x, q.y, q.z, s.x, s.y, s.z); for (let i = 0; i < 2; i++) for (let j = 0; j < 5; j++) { const n = (j + 1) % 5; tri(sh[i][j], sh[i][n], sh[i + 1][j]); tri(sh[i][n], sh[i + 1][n], sh[i + 1][j]); }
          const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); q.computeVertexNormals(); sp.push(q);
        }
        add(g, mergeGeos(sp), dbl(m), 0, 0, 0);
        add(g, latheX([[rimR * 1.0, fx + 0.02], [rimR * 0.965, fx + 0.018], [rimR * 0.94, fx], [rimR * 0.92, fx - 0.05]], 48), dbl(m), 0, 0, 0);
        add(g, latheX([[rimR * 0.27, fx - 0.05], [rimR * 0.25, fx - 0.025], [rimR * 0.13, fx - 0.018], [rimR * 0.11, fx + 0.002], [0.001, fx + 0.004]], 28), m, 0, 0, 0);
        for (let j = 0; j < 6; j++) { const a = j * Math.PI / 3; add(g, cylX(0.009, 0.009, 0.016, 6), M.chrome, fx - 0.016, Math.cos(a) * rimR * 0.19, Math.sin(a) * rimR * 0.19); }
        return;
      }
      if (style === 'prius') {
        // the XW20's 15 in alloy: ten slim spokes in pairs from a small centre out to the lip, silver, dark behind
        const m = M.priusRim || (M.priusRim = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.25, metalness: 0.85 }));
        const face = new THREE.Shape(); face.absarc(0, 0, rimR * 0.96, 0, Math.PI * 2, false);
        for (let j = 0; j < 5; j++) {
          const c = j * 2 * Math.PI / 5 + Math.PI / 5, hole = new THREE.Path();
          hole.absarc(0, 0, rimR * 0.85, c - 0.42, c + 0.42, false); hole.absarc(0, 0, rimR * 0.38, c + 0.3, c - 0.3, true); hole.closePath(); face.holes.push(hole);
          const c2 = j * 2 * Math.PI / 5, sl = new THREE.Path();
          sl.absarc(0, 0, rimR * 0.8, c2 - 0.045, c2 + 0.045, false); sl.absarc(0, 0, rimR * 0.46, c2 + 0.06, c2 - 0.06, true); sl.closePath(); face.holes.push(sl);
        }
        const fg = new THREE.ExtrudeGeometry(face, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 20 });
        fg.rotateY(Math.PI / 2);
        add(g, fg, m, fx - 0.03, 0, 0);
        add(g, new THREE.TorusGeometry(rimR * 0.975, 0.01, 8, 44), m, fx - 0.012, 0, 0, 0, Math.PI / 2, 0);
        add(g, cylX(rimR * 0.96, rimR * 0.96, 0.01, 36), M.black, fx - 0.1, 0, 0);
        add(g, cylX(rimR * 0.2, rimR * 0.21, 0.025, 24), m, fx - 0.008, 0, 0);
        for (let j = 0; j < 5; j++) { const a = j * 2 * Math.PI / 5 + Math.PI / 5; add(g, cylX(0.008, 0.008, 0.02, 8), M.chrome, fx + 0.008, Math.cos(a) * rimR * 0.3, Math.sin(a) * rimR * 0.3); }
        add(g, cylX(0.026, 0.026, 0.01, 16), M.black, fx + 0.01, 0, 0);
        return;
      }
      if (style === 'copper') {
        add(g, cylX(rimR * 0.98, rimR * 0.98, 0.012, 32), mat, fx - 0.03, 0, 0);
        add(g, new THREE.TorusGeometry(rimR * 0.98, 0.012, 8, 36), mat, fx, 0, 0, 0, Math.PI / 2, 0);
        add(g, cylX(rimR * 0.55, rimR * 0.6, 0.03, 28), mat, fx - 0.01, 0, 0);
        add(g, cylX(0.04, 0.05, 0.05, 16), mat, fx + 0.01, 0, 0);
        return;
      }
      if (style === 'rally') {
        // a flat-faced 15 in gravel wheel: six wide spokes cut from one face, a lip round it, a centre cap on five studs;
        // dark behind the face (the brake disc shows through the windows)
        const m = wheelStyle.rimColor !== undefined ? (M.rallyRim || (M.rallyRim = new THREE.MeshStandardMaterial({ color: wheelStyle.rimColor, roughness: 0.32, metalness: wheelStyle.rimColor === 0xeeeee8 ? 0.15 : 0.75 }))) : mat;
        const face = new THREE.Shape(); face.absarc(0, 0, rimR * 0.95, 0, Math.PI * 2, false);
        for (let j = 0; j < 6; j++) {
          const c = j * Math.PI / 3 + Math.PI / 6, hole = new THREE.Path();
          hole.absarc(0, 0, rimR * 0.8, c - 0.34, c + 0.34, false); hole.absarc(0, 0, rimR * 0.36, c + 0.2, c - 0.2, true); hole.closePath();
          face.holes.push(hole);
        }
        const fg = new THREE.ExtrudeGeometry(face, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.005, bevelSegments: 2, curveSegments: 20 });
        fg.rotateY(Math.PI / 2);
        add(g, fg, m, fx - 0.03, 0, 0);
        add(g, new THREE.TorusGeometry(rimR * 0.975, 0.011, 8, 44), m, fx - 0.012, 0, 0, 0, Math.PI / 2, 0);
        add(g, cylX(rimR * 0.96, rimR * 0.96, 0.01, 36), M.black, fx - 0.1, 0, 0);
        add(g, cylX(rimR * 0.2, rimR * 0.22, 0.03, 24), m, fx - 0.005, 0, 0);
        for (let j = 0; j < 5; j++) { const a = j * 2 * Math.PI / 5; add(g, cylX(0.009, 0.009, 0.022, 8), M.chrome, fx + 0.012, Math.cos(a) * rimR * 0.13, Math.sin(a) * rimR * 0.13); }
        add(g, cylX(0.018, 0.018, 0.014, 14), M.black, fx + 0.014, 0, 0);
        return;
      }
      if (style === 'cyber') {
        // the Cybertruck's 20 in wheel: a flat dark face cut into six wide spokes, a black centre, dark behind the windows
        const m = M.cyberRim || (M.cyberRim = new THREE.MeshStandardMaterial({ color: 0x2e3033, roughness: 0.42, metalness: 0.55 }));
        const face = new THREE.Shape(); face.absarc(0, 0, rimR * 0.97, 0, Math.PI * 2, false);
        for (let j = 0; j < 6; j++) {
          const c = j * Math.PI / 3 + Math.PI / 6, hole = new THREE.Path();
          hole.absarc(0, 0, rimR * 0.84, c - 0.3, c + 0.3, false); hole.absarc(0, 0, rimR * 0.42, c + 0.17, c - 0.17, true); hole.closePath();
          face.holes.push(hole);
        }
        const fg = new THREE.ExtrudeGeometry(face, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2, curveSegments: 20 });
        fg.rotateY(Math.PI / 2);
        add(g, fg, m, fx - 0.035, 0, 0);
        add(g, new THREE.TorusGeometry(rimR * 0.975, 0.012, 8, 44), m, fx - 0.012, 0, 0, 0, Math.PI / 2, 0);
        add(g, cylX(rimR * 0.96, rimR * 0.96, 0.01, 36), M.black, fx - 0.13, 0, 0);
        add(g, cylX(rimR * 0.2, rimR * 0.21, 0.03, 20), M.black, fx - 0.008, 0, 0);
        return;
      }
      if (style === 'dualF' || style === 'dualR') {
        // polished 16 in 8-lug dually wheels. Front: the face dished out to a big domed hub (the hub pilot sticks out past
        // the tyre) with eight hand holes round it; rear outer: the face set deep inside a polished cone, the lugs at its
        // bottom. (the rear inner wheel: a plain face, only its edge shows)
        const pol = M.polish || (M.polish = new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.08, metalness: 1 }));
        const front = style === 'dualF', fz = front ? fx + 0.02 : fx - 0.12;
        const face = new THREE.Shape(); face.absarc(0, 0, rimR * 0.82, 0, Math.PI * 2, false);
        for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4 + Math.PI / 8, hole = new THREE.Path(); hole.absellipse(Math.cos(a) * rimR * 0.6, Math.sin(a) * rimR * 0.6, 0.026, 0.017, 0, Math.PI * 2, false, a); face.holes.push(hole); }
        const fg = new THREE.ExtrudeGeometry(face, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 18 });
        fg.rotateY(Math.PI / 2); add(g, fg, pol, fz - 0.004, 0, 0);
        add(g, cylX(rimR * 0.82, rimR * 0.82, 0.008, 32), M.black, fz - 0.03, 0, 0);
        if (front) {
          // the cone from the lip out to the face, the domed hub pilot with its lugs
          add(g, latheX([[rimR, fx - 0.005], [rimR * 0.97, fx + 0.004], [rimR * 0.84, fz]], 40), M.chromeD || (M.chromeD = Object.assign(M.chrome.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
          add(g, latheX([[rimR * 0.38, fz], [rimR * 0.36, fz + 0.04], [rimR * 0.3, fz + 0.075], [rimR * 0.18, fz + 0.095], [0.001, fz + 0.1]], 32), pol, 0, 0, 0);
          for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4; add(g, cylX(0.011, 0.011, 0.03, 6), M.chrome, fz + 0.015, Math.cos(a) * rimR * 0.46, Math.sin(a) * rimR * 0.46); }
        } else {
          add(g, latheX([[rimR, fx + 0.002], [rimR * 0.96, fx - 0.03], [rimR * 0.84, fz]], 40), M.chromeD || (M.chromeD = Object.assign(M.chrome.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
          add(g, cylX(rimR * 0.3, rimR * 0.32, 0.03, 24), pol, fz + 0.012, 0, 0);
          for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4; add(g, cylX(0.011, 0.011, 0.03, 6), M.chrome, fz + 0.012, Math.cos(a) * rimR * 0.42, Math.sin(a) * rimR * 0.42); }
        }
        add(g, new THREE.TorusGeometry(rimR * 0.99, 0.011, 8, 44), pol, fx - 0.004, 0, 0, 0, Math.PI / 2, 0);
        return;
      }
      if (style === 'ram') {
        // the Rebel's 18 in: six wide spokes, each split down its middle, satin black; a black cap on six lugs
        const m = M.ramRim || (M.ramRim = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.38, metalness: 0.5 }));
        const face = new THREE.Shape(); face.absarc(0, 0, rimR * 0.96, 0, Math.PI * 2, false);
        for (let j = 0; j < 6; j++) {
          const c = j * Math.PI / 3 + Math.PI / 6, hole = new THREE.Path();
          hole.absarc(0, 0, rimR * 0.86, c - 0.36, c + 0.36, false); hole.absarc(0, 0, rimR * 0.42, c + 0.2, c - 0.2, true); hole.closePath(); face.holes.push(hole);
          const sa = j * Math.PI / 3, sl = new THREE.Path();
          sl.absarc(0, 0, rimR * 0.82, sa - 0.035, sa + 0.035, false); sl.absarc(0, 0, rimR * 0.5, sa + 0.05, sa - 0.05, true); sl.closePath(); face.holes.push(sl);
        }
        const fg = new THREE.ExtrudeGeometry(face, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2, curveSegments: 20 });
        fg.rotateY(Math.PI / 2);
        add(g, fg, m, fx - 0.035, 0, 0);
        add(g, new THREE.TorusGeometry(rimR * 0.975, 0.012, 8, 44), m, fx - 0.012, 0, 0, 0, Math.PI / 2, 0);
        add(g, cylX(rimR * 0.96, rimR * 0.96, 0.01, 36), M.black, fx - 0.13, 0, 0);
        add(g, cylX(rimR * 0.22, rimR * 0.23, 0.03, 24), m, fx - 0.008, 0, 0);
        for (let j = 0; j < 6; j++) { const a = j * Math.PI / 3 + Math.PI / 6; add(g, cylX(0.009, 0.009, 0.022, 8), M.chrome, fx + 0.012, Math.cos(a) * rimR * 0.15, Math.sin(a) * rimR * 0.15); }
        add(g, cylX(0.03, 0.03, 0.012, 16), M.black, fx + 0.014, 0, 0);
        return;
      }
      if (style === 'lb') {
        // deep concave, all black: a gloss lip stepping down into the barrel, ten spokes in pairs dished from the
        // centre cap back to the rim, the cap
        add(g, new THREE.TorusGeometry(rimR, 0.016, 10, 44), M.gloss, fx + 0.02, 0, 0, 0, Math.PI / 2, 0);
        add(g, latheX([[rimR, fx + 0.02], [rimR * 0.93, fx - 0.02], [rimR * 0.9, fx - 0.07]], 44), M.gloss, 0, 0, 0);
        for (let k = 0; k < 5; k++) for (const da of [-0.11, 0.11]) {
          const a0 = k * 2 * Math.PI / 5 + da, a1 = k * 2 * Math.PI / 5 + da * 2.4;
          tubeAB(g, V3(fx, Math.cos(a0) * 0.06, Math.sin(a0) * 0.06), V3(fx - 0.07, Math.cos(a1) * rimR * 0.9, Math.sin(a1) * rimR * 0.9), 0.012, mat, 8);
        }
        add(g, cylX(0.066, 0.072, 0.05, 24), mat, fx - 0.015, 0, 0);
        add(g, cylX(0.028, 0.028, 0.02, 16), M.gloss, fx + 0.012, 0, 0);
        return;
      }
      if (style === 'deepdish') {
        // a polished lip, then black spokes set deep, and the centre cap
        add(g, new THREE.TorusGeometry(rimR, 0.018, 10, 44), M.chrome, fx + 0.02, 0, 0, 0, Math.PI / 2, 0);
        add(g, latheX([[rimR, fx + 0.02], [rimR * 0.9, fx - 0.04], [rimR * 0.86, fx - 0.08]], 44), M.chromeD || (M.chromeD = Object.assign(M.chrome.clone(), { side: THREE.DoubleSide })), 0, 0, 0);
        for (let k = 0; k < 10; k++) { const s = add(g, new THREE.BoxGeometry(0.02, rimR * 0.86, 0.022), mat, fx - 0.08, 0, 0); s.rotation.x = k * Math.PI / 5; s.geometry.translate(0, rimR * 0.43, 0); }
        add(g, cylX(0.05, 0.06, 0.05, 20), mat, fx - 0.06, 0, 0);
        return;
      }
      add(g, cylX(rimR, rimR, 0.012, 32), style === 'steel' ? RIM.steel : M.black, fx - 0.02, 0, 0);
      const nSp = style === 'alloy5' || style === 'steel5' ? 5 : style === 'cart' ? 8 : style === 'hub' || style === 'rally' ? 6 : 0;
      for (let k = 0; k < nSp; k++) { const s = add(g, new THREE.BoxGeometry(0.014, rimR * 0.9, style === 'alloy5' ? rimR * 0.34 : style === 'rally' ? rimR * 0.4 : rimR * 0.2), mat, fx - 0.005, 0, 0); s.rotation.x = k * 2 * Math.PI / nSp; s.geometry.translate(0, rimR * 0.45, 0); }
      add(g, new THREE.TorusGeometry(rimR * 0.99, 0.008, 6, 36), mat, fx - 0.005, 0, 0, 0, Math.PI / 2, 0);
      add(g, cylX(rimR * 0.28, rimR * 0.3, 0.035, 20), style === 'steel' ? M.chrome : mat, fx + 0.005, 0, 0);
    }
    const geo = {};
    for (const front of [true, false]) {
      const R = front ? RF : RR, W = front ? WF : WR, rimR = Math.min(R - 0.03, (!front && wheelStyle.rimRR) || wheelStyle.rimR || R * 0.6);
      const st = wheelStyle.tread === 'gravel' || wheelStyle.tread === 'at' || wheelStyle.tread === 'rc' ? blockTread(R, W, rimR, wheelStyle.tread) : { carc: carcass(R, W, rimR), tr: tread(R, W, wheelStyle.tread) };
      // (the package tyres: every car's mud knobbies - the RC truck's are its belted slicks, a smooth round-shouldered
      // carcass with the two thin grooves round the crown its speed-run slicks have)
      geo[front] = { R, W, rimR, carc: st.carc, tr: st.tr, trL: wheelStyle.tread === 'rc' ? blockTread(R, W, rimR, 'rc', true).tr : st.tr, pk: CAR === 'rc' ? rcSlick(R, W, rimR) : blockTread(R + 0.006, W * 1.04, rimR, 'mud') };
    }
    const wheels = [];
    for (let i = 0; i < 4; i++) {
      const frontW = i < 2, left = (i & 1) === 0, side = left ? -1 : 1, G = geo[frontW];
      const corner = new THREE.Group();
      corner.position.set(side * (frontW ? trackF : trackR) / 2, (frontW ? RF : RR) - cgH, (frontW ? -cgToFront : cgToRear));
      rootG.add(corner);
      const flip = new THREE.Group(); if (left) flip.rotation.y = Math.PI; corner.add(flip);
      const spin = new THREE.Group(); flip.add(spin);
      // (the landspeeder has none: its four corners are the repulsors' pads, invisible)
      if (P.noWheels || (P.single === (frontW ? 'F' : 'R') && left)) { wheels.push({ corner, flip, spin, left, front: frontW, side, stock: [], pkg: [] }); continue; }
      const stock = [add(spin, G.carc, M.rubber, 0, 0, 0)].concat(G.tr ? [add(spin, left ? G.trL : G.tr, M.rubber, 0, 0, 0)] : []);
      const pkg = [add(spin, G.pk.carc, M.rubber, 0, 0, 0), add(spin, G.pk.tr, M.rubber, 0, 0, 0)]; for (const m of pkg) m.visible = false;
      rim(spin, G.R, G.W, G.rimR, CAR === 'diesel' && !frontW ? 'dualR' : wheelStyle.rim);
      // (the valve stem: on whatever of the wheel's face stands furthest out near its lip - a spoke, the barrel's edge)
      if (CAR !== 'rc' && G.rimR > 0.1 && !wheelStyle.raw) {
        let vb = null; for (const f of [0.9, 0.82, 0.74]) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + 0.13, h = hb(V3(-1, 0, 0), Math.cos(a) * G.rimR * f, Math.sin(a) * G.rimR * f, spin); if (h && h.n.x > 0.5 && (!vb || h.p.x > vb.p.x + 0.004)) vb = h; }
        if (vb) add(spin, cylX(0.005, 0.0065, 0.036, 6), M.chrome, vb.p.x + 0.012, vb.p.y, vb.p.z, 0, 0, 0, false);
      }
      if (frontW && CAR !== 'rc' && !wheelStyle.raw) add(flip, cylX(0.02, 0.02, 0.08, 8), M.steel, -G.W / 2 - 0.03, 0, 0);
      if (CAR === 'rc') add(flip, rbox(0.012, 0.03, 0.026, 0.004), M.rcPlast, -G.W / 2 - 0.008, 0, 0);    // (the hub carrier)
      if (CAR === 'rally') {
        add(spin, cylX(0.15, 0.15, 0.026, 36), M.steel, -0.03, 0, 0);
        add(spin, cylX(0.075, 0.075, 0.03, 20), M.black, -0.03, 0, 0);
        const ph = left ? Math.PI - 0.8 : 0.8, cal = add(flip, rbox(0.055, 0.13, 0.08, 0.018), M.caliper || (M.caliper = new THREE.MeshStandardMaterial({ color: 0xc01818, roughness: 0.4 })), -0.012, 0.12 * Math.sin(ph), 0.12 * Math.cos(ph));
        cal.rotation.x = -ph; cal.userData.caliper = true;
      }
      if (CAR === 'chevelle') {
        // (redline radials: a thin red ring round the outer sidewall)
        const rl = new THREE.TorusGeometry(G.R - 0.055, 0.0045, 4, 48); rl.rotateY(Math.PI / 2);
        stock.push(add(spin, rl, M.redline || (M.redline = new THREE.MeshStandardMaterial({ color: 0xb01018, roughness: 0.6 })), G.W / 2 + 0.001, 0, 0, 0, 0, 0, false));
      }
      if (CAR === 'gtr' || CAR === 'sixseven' || CAR === 'viper' || CAR === 'culara' || wheelStyle.brakes) {
        // the big brakes behind the spokes: a drilled-look disc turning with the wheel, the caliper fixed at its trailing top
        add(spin, cylX(0.19, 0.19, 0.03, 40), M.steel, -0.02, 0, 0);
        add(spin, cylX(0.1, 0.1, 0.034, 24), M.black, -0.02, 0, 0);
        // (the caliper astride the disc, behind the dished spokes: 2.5 cm further out, the spokes swept through its face)
        const ph = left ? Math.PI - 0.8 : 0.8, cal = add(flip, rbox(0.06, 0.17, 0.09, 0.02), M.caliper || (M.caliper = new THREE.MeshStandardMaterial({ color: 0xc01818, roughness: 0.4 })), -0.02, 0.15 * Math.sin(ph), 0.15 * Math.cos(ph));
        cal.rotation.x = -ph; cal.userData.caliper = true;
      }
      wheels.push({ corner, flip, spin, left, front: frontW, side, stock, pkg });
      if (P.axleKit && !frontW) P.axleKit(corner, side, left);
    }
    // the dually: two tyres each end of the rear axle - the physics' wheel is the pair, the outer tyre drawn outboard of its
    // centre with the deep-dished wheel, the inner one inboard (its tyre and a plain wheel)
    if (CAR === 'diesel' || CAR === 'busderby' || wheelStyle.duals) for (const w of wheels) if (!w.front || wheelStyle.duals) {
      const off = wheelStyle.duals || (CAR === 'busderby' ? 0.15 : 0.137); w.dual = [off, geo[w.front].W];
      for (const m of w.spin.children.slice()) m.position.x += off;
      const inner = new THREE.Group(); inner.position.x = -off; w.spin.add(inner);
      for (const m of w.stock.slice()) { const c = add(inner, m.geometry, M.rubber, 0, 0, 0); w.stock.push(c); }
      for (const m of w.pkg.slice()) { const c = add(inner, m.geometry, M.rubber, 0, 0, 0); c.visible = false; w.pkg.push(c); }
      add(inner, cylX(geo[false].rimR, geo[false].rimR, geo[false].W * 0.9, 32, true), dbl(M.steel), 0, 0, 0);
      add(inner, cylX(geo[false].rimR * 0.9, geo[false].rimR * 0.9, 0.01, 28), M.steel, 0.02, 0, 0);
    }
    // the coach's tandem: the physics' rear wheel is the drive axle (duals) and the tag axle together - the drive axle
    // drawn DZ ahead of it on two tyres, the tag axle DZ behind on one, turning with it (afterWheels)
    if (P.tandem) for (const w of wheels) if (!w.front) {
      const dz = P.tandem.dz, G = geo[false], off = 0.17; w.dual = [off, G.W];
      w.spin.position.z = w.left ? dz : -dz;
      for (const m of w.spin.children.slice()) m.position.x += off;
      const inner = new THREE.Group(); inner.position.x = -off; w.spin.add(inner);
      const knob = w.pkg.slice(), more = (to) => { for (const m of knob) { const c = add(to, m.geometry, M.rubber, 0, 0, 0); c.visible = false; w.pkg.push(c); } };       // (the off-road tyres on every wheel of the pair as well)
      for (const m of w.stock.slice()) w.stock.push(add(inner, m.geometry, M.rubber, 0, 0, 0)); more(inner);
      add(inner, cylX(G.rimR, G.rimR, G.W * 0.9, 32, true), dbl(M.steel), 0, 0, 0);
      const tag = new THREE.Group(); tag.position.z = w.left ? -dz : dz; w.flip.add(tag); tag.position.x = off;          // (out flush with the drive axle's outer tyre)
     
      w.stock.push(add(tag, G.carc, M.rubber, 0, 0, 0)); if (G.tr) w.stock.push(add(tag, G.tr, M.rubber, 0, 0, 0));
      more(tag); rim(tag, G.R, G.W, G.rimR, wheelStyle.rim);
      w.tag = tag;
    }
    // the Blue Bird ran twin wheels at the back: a second one inboard of each rear
    if (CAR === 'bluebird') for (const w of wheels) if (!w.front) {
      const s2 = new THREE.Group(); s2.position.x = -0.2; w.spin.add(s2); w.dual = [0.1, geo[false].W, -0.1];
      for (const l of [w.stock, w.pkg]) for (const m of l.slice()) { const c = add(s2, m.geometry, M.rubber, 0, 0, 0); c.visible = l === w.stock; l.push(c); } rim(s2, geo[false].R, geo[false].W, geo[false].rimR, 'disc');
    }

    // ---------------------------------------------------------------- the display
    const cgx = clusterCanvas.getContext('2d', { willReadFrequently: true });
    function drawCluster(t) {
      const g = cgx, w = 512, h = 256, pad = (cluster && cluster.pad) || 16;
      g.fillStyle = '#07090b'; g.fillRect(0, 0, w, h);
      const r = clamp(t.rpm / (t.redline || 7000), 0, 1.1);
      for (let k = 0; k < 10; k++) { g.fillStyle = r > (EV ? k * 0.1 : 0.55 + k * 0.045) ? (EV ? '#35c6ff' : k < 5 ? '#29ff5a' : k < 8 ? '#ffd21a' : '#ff2a1a') : '#1b1f22'; g.fillRect(16 + k * 48, 12, 40, 22); }
      g.fillStyle = '#e8f0f4'; g.font = 'bold 120px Arial'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(String(Math.round(t.speedMph)), pad, pad > 16 ? 112 : 128);
      g.font = 'bold 36px Arial'; g.fillStyle = '#8fb2c6'; g.fillText('MPH', pad + 4, pad > 16 ? 194 : 214);
      g.fillStyle = '#ffffff'; g.font = 'bold 90px Arial'; g.textAlign = 'right'; g.fillText(t.gear.replace(/^[DM](?=\d)/, '') || 'D', w - pad, pad > 16 ? 122 : 140);
      g.font = 'bold 30px Arial'; g.fillStyle = '#8fb2c6'; g.fillText(JETC ? Math.round(t.rpm / 100) + '% N1' : EV ? Math.round(clamp(t.rpm / (t.redline || 1), 0, 1) * 100) + '% MOTOR' : Math.round(t.rpm) + ' RPM', w - pad, pad > 16 ? 194 : 214);
      clusterTex.needsUpdate = true;
    }
    function drawScreen() {}
    function setPaint(name) {
      const c = PAINTS[name]; if (c === undefined) return;
      if (CAR === 'razor') { M.paint.emissive.setHex(c); M.halo.uniforms.uColor.value.setHex(c); } else M.paint.color.setHex(c);
      if (M.decal) decalFor(c);
      if (P.repaint) P.repaint(c);
    }
    // (the Superbird's decals: white on the oranges and reds and on the darkest paints, black on everything else)
    function decalFor(c) {
      const r = (c >> 16 & 255) / 255, g = (c >> 8 & 255) / 255, b = (c & 255) / 255, lum = 0.3 * r + 0.59 * g + 0.11 * b;
      M.decal.color.setHex((r > 0.5 && g < 0.6 * r && b < 0.35 * r) || lum < 0.12 ? 0xf4f4f0 : 0x0c0c0c);
    }
    if (M.decal) decalFor(paintHex);
    function setLights(o) {
      M.tail.emissiveIntensity = o.brake ? 4 : (o.headlights ? 1.4 : 0.4); if (M.led) M.led.emissiveIntensity = o.headlights ? 3 : 0.35; for (const m of [M.rev, M.rev2]) if (m) m.emissiveIntensity = o.reverse ? 2.6 : 0;
      M.head.emissiveIntensity = o.headlights ? 3.5 : 0; M.amber.emissiveIntensity = o.headlights ? 1.2 : 0.25;
      for (const s of P.spots) { s.visible = !!o.headlights; s.intensity = o.headlights ? 220 : 0; }
      if (P.lampDoors) P.lampDoors(!!o.headlights);   // (the Superbird's headlamp doors)
    }
    // cockpit view: the driver goes (the camera sits in their head) and the glass clears, as it does from inside
    function setInteriorVisible(v, cockpit) {
      driver.visible = !cockpit; if (P.mirCover) for (const m of P.mirCover) m.visible = !cockpit;
      M.tint.opacity = cockpit ? 0.14 : CAR === 'cyber' || CAR === 'sixseven' ? 0.9 : CAR === 'prius' ? 0.7 : CAR === 'ram' ? 0.84 : CAR === 'diesel' ? 0.72 : 0.62; M.glass.opacity = cockpit ? (CAR === 'tricera' ? 0.24 : 0.1) : CAR === 'ram' || CAR === 'diesel' || CAR === 'viper' ? 0.55 : 0.32;
      // (the Razors Edge's black glass is black only from outside: from the seat you see out through it)
      if (M.smoke && M.smoke.transparent !== !!cockpit) {
        M.smoke.transparent = !!cockpit; M.smoke.opacity = cockpit ? 0.28 : 1; M.smoke.depthWrite = !cockpit; M.smoke.needsUpdate = true;
      }
    }
    function setTransmission() {}
    function setTires(front, rear) {
      for (const w of wheels) {
        const t = w.front ? front : rear, on = t === 'ccKnob' || t === 'carKnob' || t === 'truckMud' || t === 'semiMud' || t === 'rallyKnob' || t === 'rallyKnobW' || t === 'offroad' || t === 'rcSlick';
        for (const m of w.stock) m.visible = !on; for (const m of w.pkg) m.visible = on;
      }
    }
    function setChute() {}
    // the jet golf cart: the compressor face spins with the spool, the flame follows the thrust and the afterburner
    // (the thrust tune grows the engine: the game hands over its diameter against stock)
    function setJetSize(sz) { if (jetSize && Math.abs(sz - jetSz) > 1e-3) { jetSz = sz; jetSize(sz); } }
    function setJet(N, ab, thr, dt) {
      if (P.jetFans) for (const f of P.jetFans) {        // (the landspeeder's three turbines. Under half a blade's pitch a frame, or they seem to stand still)
        const u = f.userData, fast = N > 0.42; f.rotation.z += Math.min(N * 60 * dt, 0.25); u.blur.rotation.z += Math.min(N * 38, 30) * Math.min(dt, 0.03); u.bl.visible = !fast; u.blur.visible = fast;
      }
      if (!jetFx) return;
      if (jetFan) jetFan.rotation.z += N * 45 * dt;
      jetFx.set(ab, thr, dt);
    }

    if (P.rcSusp) P.rcSusp(wheels);
    // (the couch's compressor wheel, every frame: its speed follows the turbo's spool - a lazy turn off boost on the
    // exhaust flow, up to ~1,000 rad/s spooled - through the shaft's inertia; it blurs into a disc as it gets up to speed)
    function setEngine(v, dt) {
      const c = P.couchTurbo; if (!c || !(dt > 0)) return;
      const s = v.spec || {}, tgt = v.running ? 12 + 40 * clamp(v.rpm() / (s.redlineRpm || 8000), 0, 1.2) + 950 * clamp(v.spool || 0, 0, 1.2) : 0;
      c.w += (tgt - c.w) * Math.min(1, dt / (tgt > c.w ? 0.12 : 0.5));
      // (a frame's turn kept under half the pattern's pitch - the twelve blades' 30 deg, the blur's three streaks' 120 -
      // past which the frame rate's strobe would freeze it or run it backwards)
      c.cw.rotation.z = (c.cw.rotation.z + Math.min(c.w * dt, 0.24)) % (Math.PI * 2);
      c.blur.rotation.z = (c.blur.rotation.z + Math.min(c.w, 30) * Math.min(dt, 0.03)) % (Math.PI * 2);
      // idle: the blades turning; spooling: they fade into a disc with its streaks whirling; past ~half boost the disc
      // evens out and brightens, but the streaks stay: without them it looked as if it stood still (and they turn at a speed the eye can follow)
      const b = clamp((c.w - 20) / 160, 0, 1), sm = clamp((c.w - 250) / 550, 0, 1);
      c.bladeMat.opacity = 1 - b; c.blades.visible = b < 0.98;
      c.blur.material.opacity = 0.95 * b * (1 - 0.15 * sm); c.blur.visible = b > 0.01;
      c.smooth.material.opacity = 0.3 * sm; c.smooth.visible = sm > 0.01;
    }
    rootG.traverse((o) => { if (o.isMesh && o.material && (o.material.transparent || (Array.isArray(o.material) && false))) o.castShadow = false; });
    return {
      root: rootG, model, exterior: model, interior: model, wheels, steerWheel: SW.sw, eye: toRoot(eye),
      exhaustTips: P.tips, sootTips: P.soot || null, materials: M, headlights: P.spots, tailLens: [], mirrors: P.mirrors || [],
      setPaint, setLights, setTires, setInteriorVisible, setTransmission, drawCluster, drawScreen, setChute, setBar: P.bars ? (on) => { for (const g of P.bars) g.visible = !!on; } : undefined, setJet, setJetSize, setFlaps: flaps ? setFlaps : null, jetFire: jetFx, variant: 'cc', cls: CAR, shutIn: CAR === 'bluebird',
      setEngine: P.couchTurbo ? setEngine : undefined,
      setTurbo: P.setTurbo,
      afterWheels: P.rcSusp ? () => P.rcSusp(wheels) : P.tandem ? () => { for (const w of wheels) if (w.tag) w.tag.rotation.x = w.spin.rotation.x; } : undefined,
    };
  }

  root.HCCrushers = { build };
})(typeof self !== 'undefined' ? self : this);
