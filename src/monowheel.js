/* Hellcat Drive — Monowheel (Orbital Giant One-Wheel Vehicle):
   One massive 2.1 m (R = 1.05 m, W = 0.62 m) hollow orbital ring-wheel with an entire rectangular tubular-frame
   cockpit cab riding upright inside on 4 billet orbital roller bogies.
   Inside the cab: sculpted L-shaped racing bucket seat, working steering wheel on a telescoping column, live TFT
   digital cluster, twin drilled aluminum gas & brake pedals, and mode-specific powertrains:
     - ev : Electric direct rim-drive motors + HV battery pack with cyan status bar (weakest, 120 hp)
     - i6 : 3.0 L Twin-Turbo Inline-6 with 6 intake runners, turbo snail & twin 3D hollow titanium exhausts (500 hp)
     - v8 : 6.2 L Supercharged V8 with chrome blower snout, 4-into-1 headers & quad 3D hollow exhaust cannons (700 hp)
   Supports Street Sport and contoured Baja Off-Road Knobby (ccKnob) tyres. No people/drivers.
   Model space: origin on the ground under the wheel centre, +X right, +Y up, forward = -Z. */
(function (root) {
  'use strict';
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function build(THREE, opts) {
    opts = opts || {};
    const ENG = opts.engine || 'ev'; // 'ev' | 'i6' | 'v8'
    const PAINTS = (root.HCCarModel && root.HCCarModel.PAINTS) || { TorRed: 0xd80e16 };
    const paintHex = PAINTS[opts.paint] !== undefined ? PAINTS[opts.paint] : (ENG === 'v8' ? 0xd80e16 : ENG === 'i6' ? 0x1b68d8 : 0xeef2f6);
    const cgH = opts.cgHeight !== undefined ? opts.cgHeight : 0.88;
    const zOff = opts.zOff || 0;
    const cgToFront = opts.cgToFront || 0.225;
    const cgToRear = opts.cgToRear || 0.225;
    const R = opts.wheelRadiusF || opts.wheelRadius || 1.05;
    const W = 0.62;
    const rRim = R * 0.735;     // 0.772 m outer rim bead
    const rTrack = R * 0.690;   // 0.725 m inner orbital roller track

    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const toRoot = (v) => v.clone().add(V3(0, -cgH, zOff));

    const rootG = new THREE.Group(); rootG.name = 'monowheel';
    const model = new THREE.Group(); model.position.set(0, -cgH, zOff); rootG.add(model);
    const body = new THREE.Group(); model.add(body);
    const hub = new THREE.Group(); hub.position.set(0, R, 0); model.add(hub);
    const spin = new THREE.Group(); hub.add(spin);

    function add(p, g, m, x, y, z, rx, ry, rz, cast) {
      const o = new THREE.Mesh(g, m);
      o.position.set(x || 0, y || 0, z || 0);
      if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0);
      o.castShadow = cast !== false; o.receiveShadow = true;
      p.add(o); return o;
    }
    function rbox(w, h, d, r) {
      r = Math.max(0.002, Math.min(r || 0.01, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
      const s = new THREE.Shape(), x0 = -w / 2 + r, y0 = -h / 2 + r, x1 = w / 2 - r, y1 = h / 2 - r;
      s.moveTo(x0, y0); s.lineTo(x0, y1); s.lineTo(x1, y1); s.lineTo(x1, y0); s.lineTo(x0, y0);
      const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-3, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 4 });
      g.translate(0, 0, -(d - 2 * r) / 2); return g;
    }
    function rod(p, a, b, r, m, seg) {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      if (len < 1e-5) return null;
      const o = add(p, new THREE.CylinderGeometry(r, r, len, seg || 12), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
      return o;
    }
    function pipe(p, pts, r, m, seg, steps) {
      return add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps || pts.length * 14, r, seg || 10, false), m, 0, 0, 0);
    }
    function cylX(r0, r1, len, seg, open) { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 28, 1, !!open); g.rotateZ(Math.PI / 2); return g; }
    function cylZ(r0, r1, len, seg, open) { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 28, 1, !!open); g.rotateX(Math.PI / 2); return g; }
    function canvasTex(w, h, fn) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      fn(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    }
    function mergeGeos(list) {
      let nv = 0, ni = 0;
      for (const q of list) { nv += q.attributes.position.count; ni += q.index ? q.index.count : q.attributes.position.count; }
      const P = new Float32Array(nv * 3), Nor = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni);
      let vo = 0, io = 0;
      for (const q of list) {
        const c = q.attributes.position.count;
        P.set(q.attributes.position.array, vo * 3); Nor.set(q.attributes.normal.array, vo * 3);
        if (q.attributes.uv) U.set(q.attributes.uv.array, vo * 2);
        if (q.index) for (let j = 0; j < q.index.count; j++) I[io++] = q.index.array[j] + vo;
        else for (let j = 0; j < c; j++) I[io++] = j + vo;
        vo += c; q.dispose();
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(Nor, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      g.setIndex(new THREE.BufferAttribute(I, 1));
      return g;
    }

    // Materials
    const carbonTex = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#15181e'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#242934';
      for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) if (((x + y) / 8) % 2 === 0) g.fillRect(x, y, 4, 8);
    });
    carbonTex.wrapS = carbonTex.wrapT = THREE.RepeatWrapping; carbonTex.repeat.set(8, 8);

    const M = {
      paint: new THREE.MeshPhysicalMaterial({ color: paintHex, roughness: 0.22, metalness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 }),
      black: new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.45, metalness: 0.40 }),
      blackD: new THREE.MeshStandardMaterial({ color: 0x14171e, roughness: 0.36, metalness: 0.62, side: THREE.DoubleSide }),
      gunmetal: new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.28, metalness: 0.82, side: THREE.DoubleSide }),
      matte: new THREE.MeshStandardMaterial({ color: 0x1f232b, roughness: 0.72, metalness: 0.20 }),
      carb: new THREE.MeshPhysicalMaterial({ map: carbonTex, roughness: 0.26, metalness: 0.24, clearcoat: 0.85, clearcoatRoughness: 0.08 }),
      alu: new THREE.MeshStandardMaterial({ color: 0xd4dae2, roughness: 0.22, metalness: 0.90, side: THREE.DoubleSide }),
      cast: new THREE.MeshStandardMaterial({ color: 0x8a929e, roughness: 0.54, metalness: 0.65 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.10, metalness: 0.96, side: THREE.DoubleSide }),
      copper: new THREE.MeshStandardMaterial({ color: 0xd07436, roughness: 0.28, metalness: 0.88 }),
      hvOrange: new THREE.MeshStandardMaterial({ color: 0xff6610, roughness: 0.45, metalness: 0.1 }),
      red: new THREE.MeshStandardMaterial({ color: 0xc8141c, roughness: 0.35, metalness: 0.25 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xdca830, roughness: 0.24, metalness: 0.88 }),
      ti: new THREE.MeshStandardMaterial({ color: 0xb6a594, roughness: 0.26, metalness: 0.92 }),
      tiBlue: new THREE.MeshStandardMaterial({ color: 0x5c74b4, roughness: 0.20, metalness: 0.96 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x18191d, roughness: 0.86, metalness: 0.04, side: THREE.DoubleSide }),
      groove: new THREE.MeshStandardMaterial({ color: 0x060608, roughness: 1.0 }),
      seat: new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.78 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x99b8d8, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.22, side: THREE.DoubleSide }),
      cyan: new THREE.MeshStandardMaterial({ color: 0x30e8ff, emissive: 0x18d4ff, emissiveIntensity: 2.2, roughness: 0.15 }),
      head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef6ff, emissiveIntensity: 1.6, roughness: 0.1 }),
      amber: new THREE.MeshStandardMaterial({ color: 0xffc830, emissive: 0xff9a10, emissiveIntensity: 1.4, roughness: 0.15 }),
      tail: new THREE.MeshStandardMaterial({ color: 0x5a0808, emissive: 0xff1810, emissiveIntensity: 0.5, roughness: 0.2 }),
      bore: new THREE.MeshBasicMaterial({ color: 0x050507, side: THREE.BackSide }),
      throat: new THREE.MeshBasicMaterial({ color: 0x010102 }),
    };

    const tips = [], spots = [];
    function hollowTip(parent, mouth, dir, rBack, rMouth, len, mat) {
      const d = dir.clone().normalize(), wall = Math.max(0.004, rMouth * 0.14), ri = rMouth - wall;
      const g = new THREE.Group(); g.position.copy(mouth); g.quaternion.setFromUnitVectors(V3(0, 1, 0), d);
      const prof = [new THREE.Vector2(rBack * 0.96, -len), new THREE.Vector2(rBack, -len * 0.8), new THREE.Vector2(rMouth, -0.005), new THREE.Vector2(rMouth - wall * 0.3, 0), new THREE.Vector2(ri, -0.002)];
      add(g, new THREE.LatheGeometry(prof, 24), mat);
      add(g, new THREE.TorusGeometry((rMouth + ri) * 0.5, wall * 0.45, 8, 24).rotateX(Math.PI / 2), mat, 0, -0.002, 0);
      const bLen = len * 0.9;
      add(g, new THREE.CylinderGeometry(ri, ri * 0.94, bLen, 22, 1, true), M.bore, 0, -bLen * 0.5 - 0.002, 0, 0, 0, 0, false);
      add(g, new THREE.CircleGeometry(ri * 0.95, 20).rotateX(-Math.PI / 2), M.throat, 0, -bLen - 0.002, 0, 0, 0, 0, false);
      parent.add(g);
      tips.push(Object.assign(toRoot(mouth.clone().addScaledVector(d, 0.02)), { dir: d }));
    }

    // =========================================================================
    // 1. GIANT 2.1 M HOLLOW ORBITAL RING WHEEL — 4 ULTRA-DETAILED WHEEL MODELS
    //    (Street Sport | Off-Road Baja Knobby | Drag Beadlock Slick | Sand Paddle)
    // =========================================================================
    const hW = W * 0.5;

    // High-resolution procedural tire sidewall + tread texture generator (2048x512)
    function makeTyreMat(kind) {
      const tex = canvasTex(2048, 512, (g, w, h) => {
        // Base rubber compound + subtle micro-grain
        g.fillStyle = kind === 'drag' ? '#17171a' : '#1b1c20';
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 1600; i++) {
          const s = 18 + (i * 29) % 16;
          g.fillStyle = `rgba(${s},${s},${s + 2},0.45)`;
          g.fillRect((i * 547) % w, (i * 193) % h, 18 + (i * 17) % 70, 2);
        }
        // Molded concentric sidewall trim rings & subtle radial texture (v ∈ [0,0.28] & [0.72,1.0])
        for (const baseY of [0, h - 144]) {
          const top = baseY === 0;
          g.fillStyle = '#141518';
          g.fillRect(0, top ? 12 : h - 22, w, 10);
          g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 2;
          for (const ry of [36, 114]) {
            const y = top ? ry : h - ry;
            g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
          }
          // Subtle molded sidewall blocks on shoulder edge
          g.fillStyle = '#25272d';
          for (let x = 0; x < w; x += 32) {
            g.fillRect(x + 4, top ? 120 : h - 142, 18, 22);
          }
          // Sidewall branding (repeats 4x around the giant 2.1 m ring)
          const labelA = kind === 'drag' ? 'ORBITAL' : kind === 'knobby' ? 'BAJA ORBITAL' : kind === 'sand' ? 'DUNE PRO' : 'ORBITAL SPORT';
          const labelB = kind === 'drag' ? 'DRAG SLICK' : kind === 'knobby' ? 'MUD-TERRAIN M/T' : kind === 'sand' ? 'SAND PADDLE' : '620/35 ZR60';
          g.fillStyle = kind === 'drag' ? '#f2f2ec' : kind === 'knobby' ? '#e4e7ec' : kind === 'sand' ? '#f2ca48' : '#cfd6e0';
          g.font = 'italic 900 34px Arial, sans-serif';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          const ly = top ? 76 : h - 76;
          for (let k = 0; k < 4; k++) {
            g.save();
            g.translate(256 + k * 512, ly);
            if (!top) g.scale(1, -1);
            g.fillText(k & 1 ? labelB : labelA, 0, 0);
            g.restore();
          }
        }
        // Tread band (y ∈ [144, 368])
        if (kind === 'street') {
          g.fillStyle = '#22242a'; g.fillRect(0, 144, w, 224);
          // Swept directional V-chevron tread cuts + micro-sipes
          g.strokeStyle = '#08090c'; g.lineWidth = 7;
          for (let x = -64; x < w + 64; x += 32) {
            g.beginPath();
            g.moveTo(x, 144); g.lineTo(x + 26, 200);
            g.moveTo(x + 12, 214); g.lineTo(x + 28, 250);
            g.moveTo(x + 28, 262); g.lineTo(x + 12, 298);
            g.moveTo(x + 26, 312); g.lineTo(x, 368);
            g.stroke();
          }
          g.strokeStyle = '#111216'; g.lineWidth = 3;
          for (let x = -48; x < w + 48; x += 32) {
            g.beginPath();
            g.moveTo(x + 16, 152); g.lineTo(x + 30, 194);
            g.moveTo(x + 30, 318); g.lineTo(x + 16, 360);
            g.stroke();
          }
          // 4 deep circumferential rain channels
          g.fillStyle = '#050608';
          for (const gy of [196, 238, 268, 310]) g.fillRect(0, gy, w, 11);
        } else if (kind === 'drag') {
          // Scuffed smooth hot-rubber drag slick with subtle longitudinal heat bands
          g.fillStyle = '#1c1d21'; g.fillRect(0, 144, w, 224);
          for (let i = 0; i < 900; i++) {
            const s = 26 + (i * 19) % 18;
            g.fillStyle = `rgba(${s},${s},${s},0.35)`;
            g.fillRect((i * 733) % w, 150 + (i * 61) % 210, 40 + (i * 23) % 140, 2);
          }
        } else {
          // Dark textured mud/sand carcass underneath 3D blocks/paddles
          g.fillStyle = '#15161a'; g.fillRect(0, 144, w, 224);
        }
      });
      tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = 8;
      return new THREE.MeshStandardMaterial({ map: tex, roughness: kind === 'drag' ? 0.78 : 0.86, metalness: 0.04, side: THREE.DoubleSide });
    }

    // CNC forged orbital ring rim builder (shared geometry architecture, styled per wheel type!)
    function buildOrbitalRim(parent, wHalf, style) {
      const rB = rRim, rT = rTrack;
      // Multi-step deep dish CNC forged barrel + inner twin-flange roller channel
      const rimPts = [
        new THREE.Vector2(rT, -wHalf * 0.70),
        new THREE.Vector2(rT + 0.018, -wHalf * 0.76),
        new THREE.Vector2(rT + 0.036, -wHalf * 0.79),
        new THREE.Vector2(rB - 0.014, -wHalf * 0.82),
        new THREE.Vector2(rB + 0.012, -wHalf * 0.84),
        new THREE.Vector2(rB + 0.012, -wHalf * 0.77),
        new THREE.Vector2(rB - 0.005, -wHalf * 0.73),
        new THREE.Vector2(rB - 0.005, wHalf * 0.73),
        new THREE.Vector2(rB + 0.012, wHalf * 0.77),
        new THREE.Vector2(rB + 0.012, wHalf * 0.84),
        new THREE.Vector2(rB - 0.014, wHalf * 0.82),
        new THREE.Vector2(rT + 0.036, wHalf * 0.79),
        new THREE.Vector2(rT + 0.018, wHalf * 0.76),
        new THREE.Vector2(rT, wHalf * 0.70),
        new THREE.Vector2(rT + 0.008, wHalf * 0.50),
        new THREE.Vector2(rT + 0.008, -wHalf * 0.50),
        new THREE.Vector2(rT, -wHalf * 0.70),
      ];
      const barrelMat = style === 'drag' ? M.chrome : style === 'sand' ? M.alu : style === 'knobby' ? M.blackD : M.gunmetal;
      add(parent, new THREE.LatheGeometry(rimPts, 96).rotateZ(-Math.PI / 2), barrelMat);

      // 36 machined CNC turbine cooling ribs + recessed hex bolts around BOTH sides of the orbital ring
      const ribGeos = [], boltGeos = [];
      const nRibs = style === 'drag' ? 48 : 36;
      for (const sx of [-1, 1]) {
        // Outer bead ring / accent lip
        if (style === 'drag') {
          // Black anodized outer beadlock clamp ring + 48 chrome beadlock bolts!
          add(parent, new THREE.RingGeometry(rB - 0.022, rB + 0.034, 96).rotateY(sx > 0 ? Math.PI / 2 : -Math.PI / 2), M.blackD, sx * (wHalf * 0.855), 0, 0);
          add(parent, new THREE.TorusGeometry(rB + 0.032, 0.008, 8, 96).rotateY(Math.PI / 2), M.chrome, sx * (wHalf * 0.85), 0, 0);
          add(parent, new THREE.TorusGeometry(rT + 0.012, 0.009, 10, 96).rotateY(Math.PI / 2), M.chrome, sx * (wHalf * 0.76), 0, 0);
        } else {
          add(parent, new THREE.TorusGeometry(rB + 0.006, 0.010, 10, 96).rotateY(Math.PI / 2), style === 'sand' ? M.gold : M.paint, sx * (wHalf * 0.835), 0, 0);
          add(parent, new THREE.TorusGeometry(rT + 0.012, 0.009, 10, 96).rotateY(Math.PI / 2), style === 'knobby' ? M.gunmetal : M.alu, sx * (wHalf * 0.755), 0, 0);
        }
        for (let k = 0; k < nRibs; k++) {
          const a = (k / nRibs) * Math.PI * 2;
          const bR = style === 'drag' ? rB + 0.008 : rT + 0.034;
          const bX = sx * (style === 'drag' ? wHalf * 0.865 : wHalf * 0.815);
          const b = cylX(0.0085, 0.0085, 0.015, 6);
          b.translate(bX, Math.cos(a) * bR, Math.sin(a) * bR);
          boltGeos.push(b);
          if (style !== 'drag') {
            const rb = new THREE.BoxGeometry(0.014, 0.042, 0.016);
            rb.rotateX(0.28 * sx);
            rb.translate(sx * (wHalf * 0.795), rT + 0.030, 0);
            rb.rotateX(a);
            ribGeos.push(rb);
          }
        }
      }
      if (ribGeos.length) add(parent, mergeGeos(ribGeos), style === 'sand' ? M.blackD : M.alu);
      add(parent, mergeGeos(boltGeos), style === 'sand' ? M.gold : M.chrome);
    }

    // UV-mapped closed hollow tyre carcass generator with verified outward normals
    function makeCarcass(pw, rScale, wHalf, square) {
      const rUse = R * (rScale || 1), y0 = rRim + (rUse - rRim) * (square ? 0.34 : 0.28);
      const half = [];
      half.push([rRim - 0.006, wHalf * 0.78, 0.00]);
      for (let k = 1; k <= 5; k++) {
        const f = k / 5;
        half.push([rRim + (y0 - rRim) * f, wHalf * (0.80 + 0.20 * Math.sin(f * Math.PI / 2)), f * 0.28]);
      }
      const nHalf = 14;
      for (let k = 1; k <= nHalf; k++) {
        const f = k / nHalf, a = (1 - f) * Math.PI / 2;
        const r = square
          ? y0 + (rUse - y0) * Math.pow(Math.max(0, Math.cos(a)), 0.24)
          : y0 + (rUse - y0) * Math.pow(Math.max(0, Math.cos(a)), pw);
        half.push([r, Math.sin(a) * wHalf, 0.28 + f * 0.22]);
      }
      const pts = [];
      for (const p of half) pts.push([p[0], -p[1], p[2]]);
      for (let i = half.length - 2; i >= 0; i--) pts.push([half[i][0], half[i][1], 1 - half[i][2]]);
      const N = 96;
      const lathe = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), N);
      const uv = lathe.attributes.uv;
      for (let i = 0; i <= N; i++) for (let j = 0; j < pts.length; j++) uv.setXY(i * pts.length + j, i / N, pts[j][2]);
      lathe.rotateZ(-Math.PI / 2);
      // Guarantee outward-facing normals & winding
      const id = lathe.index, pos = lathe.attributes.position, nor = lathe.attributes.normal, mid = Math.floor(pts.length / 2);
      if (pos.getY(mid) * nor.getY(mid) + pos.getZ(mid) * nor.getZ(mid) < 0) {
        for (let i = 0; i < nor.count; i++) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
      }
      const A = id.getX(0), B = id.getX(1), C = id.getX(2);
      const vAt = (q) => new THREE.Vector3().fromBufferAttribute(pos, q);
      const fN = vAt(B).sub(vAt(A)).cross(vAt(C).sub(vAt(A)));
      const mN = new THREE.Vector3().fromBufferAttribute(nor, A);
      if (fN.lengthSq() > 0 && fN.dot(mN) < 0) {
        for (let i = 0; i < id.count; i += 3) { const tmp = id.getX(i + 1); id.setX(i + 1, id.getX(i + 2)); id.setX(i + 2, tmp); }
      }
      return lathe;
    }

    // --- MODEL 1: STREET SPORT (stock) ---
    const wheelStreet = new THREE.Group(); spin.add(wheelStreet);
    buildOrbitalRim(wheelStreet, hW, 'street');
    add(wheelStreet, makeCarcass(0.44, 1.0, hW, false), makeTyreMat('street'));

    // --- MODEL 2: OFF-ROAD BAJA KNOBBY (ccKnob) ---
    const wheelKnob = new THREE.Group(); wheelKnob.visible = false; spin.add(wheelKnob);
    buildOrbitalRim(wheelKnob, hW, 'knobby');
    {
      const pwK = 0.48, rBase = R * 0.955, y0K = rRim + (rBase - rRim) * 0.28;
      add(wheelKnob, makeCarcass(pwK, 0.955, hW, false), makeTyreMat('knobby'));
      const upK = (b) => y0K + (rBase - y0K) * Math.pow(Math.max(0, Math.cos(b)), pwK);
      const knGeos = [], Nkn = 56;
      const rows = [[-0.76, -0.46, -0.15, 0.15, 0.46, 0.76], [-0.61, -0.30, 0, 0.30, 0.61]];
      const bw = 0.068, bh = 0.062, bd = 0.046;
      for (let k = 0; k < Nkn; k++) {
        for (const t of rows[k & 1]) {
          const b = t * Math.PI / 2, cb = Math.max(0.05, Math.cos(b)), sb = Math.sin(b);
          const r = upK(b) + 0.015;
          const dx = hW * cb, dy = -(rBase - y0K) * pwK * Math.pow(cb, pwK - 1) * sb;
          const tiltZ = Math.atan2(dy, dx);
          const q = new THREE.BoxGeometry(bw, bh, bd);
          const p = q.attributes.position;
          for (let j = 0; j < p.count; j++) if (p.getY(j) > 0) { p.setX(j, p.getX(j) * 0.68); p.setZ(j, p.getZ(j) * 0.70); }
          q.computeVertexNormals();
          if (Math.abs(t) > 0.25) q.rotateY((t > 0 ? -1 : 1) * 0.24);
          q.rotateZ(tiltZ);
          q.translate(sb * hW * 0.95, r, 0);
          q.rotateX((k / Nkn) * Math.PI * 2);
          knGeos.push(q);
        }
        // Alternating sculpted sidewall rock-biter lugs on shoulders
        if (k % 2 === 0) {
          for (const sx of [-1, 1]) {
            const sb = new THREE.BoxGeometry(0.022, 0.052, 0.036);
            const p = sb.attributes.position;
            for (let j = 0; j < p.count; j++) if (p.getX(j) * sx > 0) { p.setY(j, p.getY(j) * 0.72); p.setZ(j, p.getZ(j) * 0.72); }
            sb.computeVertexNormals();
            sb.translate(sx * (hW * 0.97), rRim + (rBase - rRim) * 0.56, 0);
            sb.rotateX((k / Nkn) * Math.PI * 2);
            knGeos.push(sb);
          }
        }
      }
      add(wheelKnob, mergeGeos(knGeos), M.rubber);
    }

    // --- MODEL 3: DRAG BEADLOCK SLICK (monoW~F / monoW~R) ---
    const wheelDrag = new THREE.Group(); wheelDrag.visible = false; spin.add(wheelDrag);
    {
      const dHW = hW * 1.06; // beefier 655 mm wide wrinkle-wall drag slick
      buildOrbitalRim(wheelDrag, dHW, 'drag');
      add(wheelDrag, makeCarcass(0.24, 1.0, dHW, true), makeTyreMat('drag'));
    }

    // --- MODEL 4: DUNE SAND PADDLE (monoW~S / monoW~P) ---
    const wheelSand = new THREE.Group(); wheelSand.visible = false; spin.add(wheelSand);
    buildOrbitalRim(wheelSand, hW, 'sand');
    {
      const rCarc = R * 0.93;
      add(wheelSand, makeCarcass(0.42, 0.93, hW, false), makeTyreMat('sand'));
      const pGeos = [], Np = 28, pH = R - rCarc + 0.015;
      for (let k = 0; k < Np; k++) {
        const a = (k / Np) * Math.PI * 2;
        for (const s of [-1, 0, 1]) {
          const segW = s ? hW * 0.64 : hW * 0.74;
          const b = new THREE.BoxGeometry(segW, pH, 0.028);
          const p = b.attributes.position;
          // Thick flared root at bottom + cupped scoop curve toward the tip
          for (let j = 0; j < p.count; j++) {
            if (p.getY(j) < 0) p.setZ(j, p.getZ(j) * 2.1);
            else p.setZ(j, p.getZ(j) - 0.014);
          }
          b.computeVertexNormals();
          if (s) { b.rotateZ(-s * 0.24); b.rotateY(s * 0.28); }
          b.translate(s * hW * 0.56, rCarc + pH * 0.44 - (s ? 0.022 : 0), s ? -0.026 : 0);
          b.rotateX(a);
          pGeos.push(b);
        }
      }
      add(wheelSand, mergeGeos(pGeos), M.rubber);
    }

    // =========================================================================
    // 2. INNER RECTANGULAR COCKPIT CAB & 4 ORBITAL ROLLER BOGIES
    //    Wheel center is (0, R=1.05, 0); inner track radius rTrack = 0.725 m
    //    Cab spans y ∈ [0.46, 1.56], z ∈ [-0.49, +0.47], x ∈ [-0.28, +0.28]
    // =========================================================================
    const yC = R; // 1.05 m wheel center height
    const cabW = 0.56, cabZ0 = -0.49, cabZ1 = 0.47, cabY0 = 0.48, cabY1 = 1.55;

    // 4 heavy-duty orbital roller bogies connecting cab corners flush onto inner rim track (rTrack = 0.725 m)
    const bogieAngles = [-0.62, 0.62, Math.PI - 0.62, Math.PI + 0.62]; // top-front, top-rear, bot-rear, bot-front
    for (const ang of bogieAngles) {
      const sy = Math.cos(ang), sz = Math.sin(ang);
      const rRoll = 0.044, rCenter = rTrack - rRoll + 0.004;
      const py = yC + sy * rCenter, pz = sz * rCenter;
      const anchorY = sy > 0 ? cabY1 - 0.03 : cabY0 + 0.03;
      const anchorZ = sz > 0 ? cabZ1 - 0.03 : cabZ0 + 0.03;
      // Twin billet yoke arms from cab corner to roller axle
      for (const sx of [-1, 1]) {
        rod(body, V3(sx * 0.24, anchorY, anchorZ), V3(sx * 0.23, py, pz), 0.018, M.alu, 12);
        add(body, rbox(0.030, 0.056, 0.056, 0.010), M.black, sx * 0.23, py, pz);
      }
      // Wide orbital urethane/steel guide roller riding flush inside inner wheel channel
      add(body, cylX(rRoll, rRoll, 0.40, 24), M.black, 0, py, pz);
      for (const sx of [-1, 1]) add(body, cylX(rRoll + 0.006, rRoll + 0.006, 0.055, 24), M.gold, sx * 0.145, py, pz);
      add(body, cylX(0.018, 0.018, 0.50, 14), M.chrome, 0, py, pz);
    }
    // Bottom center friction/pinion drive roller directly under floor pan (at bottom dead center)
    add(body, cylX(0.054, 0.054, 0.36, 26), M.alu, 0, yC - rTrack + 0.050, 0);
    add(body, rbox(0.46, 0.068, 0.16, 0.014), M.black, 0, cabY0 - 0.045, 0);

    // Rectangular tubular steel/carbon roll-cage cab frame (clean open side view matching user sketch!)
    const cPts = [
      V3(0, cabY0, cabZ0), V3(0, cabY0, cabZ1),
      V3(0, cabY1, cabZ1), V3(0, cabY1, cabZ0),
    ];
    for (const sx of [-1, 1]) {
      const x = sx * (cabW / 2);
      // 4 perimeter side frame tubes forming the clean rectangular cab window
      rod(body, V3(x, cabY0, cabZ0), V3(x, cabY0, cabZ1), 0.022, M.black, 14);
      rod(body, V3(x, cabY1, cabZ0), V3(x, cabY1, cabZ1), 0.020, M.black, 14);
      rod(body, V3(x, cabY0, cabZ0), V3(x, cabY1, cabZ0), 0.021, M.black, 14);
      rod(body, V3(x, cabY0, cabZ1), V3(x, cabY1, cabZ1), 0.021, M.black, 14);
      // Painted outer lower rocker sill panels + painted roof header accent strips
      add(body, rbox(0.036, 0.105, cabZ1 - cabZ0 + 0.02, 0.012), M.paint, sx * (cabW / 2 + 0.008), cabY0 + 0.045, (cabZ0 + cabZ1) / 2);
      add(body, rbox(0.032, 0.042, cabZ1 - cabZ0 + 0.02, 0.010), M.paint, sx * (cabW / 2 + 0.006), cabY1 + 0.005, (cabZ0 + cabZ1) / 2);
      // Subtle clear tinted polycarbonate side-window glass panes (open feel, glass sheen)
      add(body, new THREE.PlaneGeometry(cabZ1 - cabZ0 - 0.06, cabY1 - cabY0 - 0.14), M.glass, sx * (cabW / 2), (cabY0 + cabY1) / 2 + 0.03, (cabZ0 + cabZ1) / 2, 0, sx > 0 ? Math.PI / 2 : -Math.PI / 2, 0, false);
    }
    // Crossbars (front & rear top/bottom) + carbon floor pan & carbon roof panel
    for (const p of cPts) rod(body, V3(-cabW / 2, p.y, p.z), V3(cabW / 2, p.y, p.z), 0.020, M.black, 12);
    add(body, rbox(cabW, 0.046, cabZ1 - cabZ0, 0.012), M.carb, 0, cabY0, (cabZ0 + cabZ1) / 2);
    add(body, rbox(cabW - 0.02, 0.034, cabZ1 - cabZ0 - 0.02, 0.010), M.carb, 0, cabY1, (cabZ0 + cabZ1) / 2);
    // Front lower toe-box bulkhead & sleek dash cowl (leaving upper front windshield view wide open!)
    add(body, rbox(cabW - 0.02, 0.44, 0.044, 0.012), M.matte, 0, cabY0 + 0.22, cabZ0);
    add(body, rbox(cabW - 0.04, 0.075, 0.18, 0.018), M.carb, 0, 0.96, cabZ0 + 0.08, -0.10, 0, 0);
    // Clear front windshield panel (upper half) so first-person view sees forward cleanly through the ring
    add(body, new THREE.PlaneGeometry(cabW - 0.06, 0.54), M.glass, 0, 1.26, cabZ0, 0, 0, 0, false);

    // =========================================================================
    // 3. INTERIOR: SCULPTED RACING BUCKET SEAT, WORKING STEERING WHEEL, PEDALS & TFT DASH
    // =========================================================================
    // L-shaped racing bucket seat (positioned in rear half of cab, facing forward -Z)
    add(body, rbox(0.38, 0.056, 0.40, 0.022), M.seat, 0, cabY0 + 0.075, 0.14, 0.05, 0, 0);
    add(body, rbox(0.39, 0.032, 0.42, 0.014), M.carb, 0, cabY0 + 0.048, 0.15, 0.05, 0, 0);
    add(body, rbox(0.36, 0.62, 0.062, 0.026), M.seat, 0, 0.87, 0.345, 0.18, 0, 0);
    add(body, rbox(0.38, 0.64, 0.034, 0.016), M.carb, 0, 0.87, 0.375, 0.18, 0, 0);
    add(body, rbox(0.24, 0.16, 0.076, 0.034), M.seat, 0, 1.25, 0.405, 0.14, 0, 0);
    for (const sx of [-1, 1]) {
      add(body, rbox(0.062, 0.088, 0.38, 0.024), M.seat, sx * 0.175, cabY0 + 0.095, 0.14, 0.05, 0, 0);
      add(body, rbox(0.064, 0.54, 0.11, 0.026), M.seat, sx * 0.172, 0.88, 0.32, 0.18, 0, 0);
      add(body, rbox(0.022, 0.46, 0.065, 0.010), M.paint, sx * 0.198, 0.88, 0.34, 0.18, 0, 0);
    }

    // Working Steering Wheel (SW) on angled steering column from front bulkhead
    rod(body, V3(0, 0.90, cabZ0 + 0.02), V3(0, 0.97, -0.26), 0.022, M.alu, 16);
    const swMount = new THREE.Group();
    swMount.position.set(0, 0.975, -0.255);
    swMount.rotation.x = -0.32;
    body.add(swMount);
    const SW = new THREE.Group();
    swMount.add(SW);
    add(SW, new THREE.TorusGeometry(0.145, 0.017, 12, 36), M.seat);
    add(SW, new THREE.TorusGeometry(0.145, 0.0185, 8, 12, 0.42), M.paint, 0, 0, 0, 0, 0, Math.PI / 2 - 0.21); // top center marker
    add(SW, cylZ(0.044, 0.044, 0.032, 20), M.black);
    add(SW, cylZ(0.024, 0.024, 0.036, 16), M.paint);
    for (const a of [0, Math.PI, -Math.PI / 2]) {
      const sp = add(SW, rbox(0.026, 0.11, 0.014, 0.005), M.alu, Math.cos(a) * 0.072, Math.sin(a) * 0.072, 0);
      sp.rotation.z = a - Math.PI / 2;
    }

    // Gas & Brake Pedals (angled aluminum arms + drilled pads in front footwell, matching sketch!)
    rod(body, V3(-0.06, 0.64, cabZ0 + 0.03), V3(-0.06, 0.55, cabZ0 + 0.12), 0.009, M.alu, 10);
    add(body, rbox(0.072, 0.065, 0.014, 0.005), M.alu, -0.06, 0.545, cabZ0 + 0.125, -0.55, 0, 0);
    add(body, rbox(0.056, 0.045, 0.016, 0.003), M.rubber, -0.06, 0.545, cabZ0 + 0.128, -0.55, 0, 0);
    rod(body, V3(0.08, 0.65, cabZ0 + 0.03), V3(0.08, 0.555, cabZ0 + 0.115), 0.009, M.alu, 10);
    add(body, rbox(0.048, 0.095, 0.014, 0.005), M.alu, 0.08, 0.555, cabZ0 + 0.122, -0.55, 0, 0);

    // Live Digital TFT Dash Cluster on front cowl
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    const cg = cv.getContext('2d', { willReadFrequently: true });
    const cTex = new THREE.CanvasTexture(cv); cTex.colorSpace = THREE.SRGBColorSpace;
    const dashG = new THREE.Group();
    dashG.position.set(0, 1.045, cabZ0 + 0.10);
    dashG.rotation.x = -0.28;
    body.add(dashG);
    add(dashG, rbox(0.24, 0.125, 0.024, 0.010), M.black, 0, 0, -0.012);
    add(dashG, new THREE.PlaneGeometry(0.215, 0.105), new THREE.MeshBasicMaterial({ map: cTex, toneMapped: false }), 0, 0, 0.001, 0, 0, 0, false);

    // =========================================================================
    // 4. MODE-SPECIFIC POWERTRAINS (EV | I6 500 HP | V8 700 HP)
    // =========================================================================
    if (ENG === 'ev') {
      // Electric: under-floor & rear HV battery pack + glowing cyan charge bar + twin copper rim-drive motors + orange HV leads
      add(body, rbox(0.44, 0.16, 0.24, 0.018), M.black, 0, 0.62, 0.42);
      add(body, rbox(0.38, 0.024, 0.016, 0.006), M.cyan, 0, 0.67, 0.542, 0, 0, 0, false);
      for (const sx of [-1, 1]) {
        add(body, cylX(0.068, 0.068, 0.12, 22), M.copper, sx * 0.20, 0.42, 0.02);
        add(body, cylX(0.074, 0.074, 0.04, 22), M.alu, sx * 0.26, 0.42, 0.02);
        pipe(body, [V3(sx * 0.18, 0.60, 0.40), V3(sx * 0.24, 0.50, 0.22), V3(sx * 0.22, 0.44, 0.05)], 0.011, M.hvOrange, 8, 16);
      }
    } else if (ENG === 'i6') {
      // 3.0 L Twin-Turbo Inline-6 (500 hp): transverse-compact/rear engine block + red cam cover + 6 chrome runners + turbo + twin 3D hollow titanium exhausts
      add(body, rbox(0.42, 0.28, 0.22, 0.018), M.cast, 0, 0.64, 0.44);
      add(body, rbox(0.44, 0.065, 0.14, 0.016), M.red, 0, 0.80, 0.45);
      for (let k = 0; k < 6; k++) {
        const x = -0.175 + k * 0.070;
        add(body, new THREE.CylinderGeometry(0.016, 0.016, 0.10, 12), M.chrome, x, 0.86, 0.46);
        add(body, new THREE.CylinderGeometry(0.022, 0.017, 0.022, 12), M.alu, x, 0.91, 0.46);
      }
      // Twin-scroll turbo snail + gold charge pipe
      add(body, new THREE.TorusGeometry(0.055, 0.028, 12, 24), M.alu, 0.24, 0.72, 0.44);
      add(body, cylZ(0.044, 0.036, 0.07, 18), M.cast, 0.24, 0.72, 0.49);
      pipe(body, [V3(0.24, 0.77, 0.44), V3(0.24, 0.88, 0.44), V3(0.18, 0.90, 0.46)], 0.020, M.gold, 10, 14);
      // Twin 3D hollow titanium rear-side exhaust cannons clearing the outer wheel width (±0.38 m)
      for (const sx of [-1, 1]) {
        pipe(body, [V3(sx * 0.20, 0.62, 0.46), V3(sx * 0.36, 0.58, 0.52), V3(sx * 0.39, 0.56, 0.62)], 0.026, M.ti, 12, 18);
        hollowTip(body, V3(sx * 0.39, 0.56, 0.74), V3(0, 0, 1), 0.028, 0.040, 0.14, M.tiBlue);
      }
    } else {
      // 6.2 L Supercharged V8 (700 hp): V-block behind seat + twin aluminum valve covers + chrome supercharger blower + pulley belt + quad 3D hollow exhaust cannons!
      add(body, rbox(0.46, 0.30, 0.28, 0.020), M.cast, 0, 0.64, 0.44);
      for (const sx of [-1, 1]) {
        add(body, rbox(0.14, 0.085, 0.30, 0.016), M.red, sx * 0.175, 0.78, 0.45, 0, 0, -sx * 0.58);
        add(body, rbox(0.10, 0.014, 0.26, 0.004), M.chrome, sx * 0.195, 0.815, 0.45, 0, 0, -sx * 0.58);
        // 4 curved header primaries merging into twin stacked 3D hollow side-exit cannons (quad tips!)
        for (let c = 0; c < 4; c++) {
          const z0 = 0.34 + c * 0.068;
          pipe(body, [V3(sx * 0.23, 0.72, z0), V3(sx * 0.35, 0.66, z0 + 0.04), V3(sx * 0.40, 0.58, 0.54)], 0.015, M.ti, 8, 12);
        }
        hollowTip(body, V3(sx * 0.41, 0.615, 0.76), V3(0, 0.04, 1), 0.027, 0.042, 0.20, M.tiBlue);
        hollowTip(body, V3(sx * 0.41, 0.525, 0.74), V3(0, 0.02, 1), 0.027, 0.042, 0.18, M.tiBlue);
      }
      // Chrome supercharger blower + snout + belt pulley
      add(body, rbox(0.22, 0.13, 0.26, 0.028), M.chrome, 0, 0.88, 0.45);
      add(body, rbox(0.20, 0.055, 0.18, 0.018), M.black, 0, 0.96, 0.44);
      add(body, cylZ(0.036, 0.036, 0.08, 18), M.alu, 0, 0.89, 0.59);
      add(body, cylZ(0.042, 0.042, 0.024, 20), M.gold, 0, 0.89, 0.625);
    }

    // =========================================================================
    // 5. OUTRIGGER HEADLIGHTS & TAILLIGHTS (CLEAR OF THE SPINNING 0.62 M TYRE!)
    // =========================================================================
    for (const sx of [-1, 1]) {
      // Front billet headlight pod arms clearing outside the spinning wheel (±0.38 m)
      rod(body, V3(sx * 0.28, 0.84, cabZ0), V3(sx * 0.39, 0.86, cabZ0 - 0.12), 0.016, M.black, 12);
      add(body, cylZ(0.046, 0.052, 0.095, 22), M.black, sx * 0.39, 0.86, cabZ0 - 0.14);
      add(body, new THREE.CircleGeometry(0.038, 22), M.head, sx * 0.39, 0.86, cabZ0 - 0.189, 0, Math.PI, 0, false);
      add(body, new THREE.TorusGeometry(0.044, 0.006, 8, 26), M.amber, sx * 0.39, 0.86, cabZ0 - 0.187, 0, 0, 0, false);
      const sl = new THREE.SpotLight(0xf2f7ff, 0, 85, 0.52, 0.45, 1.35);
      sl.position.copy(toRoot(V3(sx * 0.39, 0.86, cabZ0 - 0.22)));
      sl.target.position.copy(toRoot(V3(sx * 0.35, 0, -45)));
      rootG.add(sl); rootG.add(sl.target); sl.visible = false; spots.push(sl);

      // Rear billet taillight pod arms
      rod(body, V3(sx * 0.28, 0.88, cabZ1), V3(sx * 0.39, 0.90, cabZ1 + 0.12), 0.016, M.black, 12);
      add(body, cylZ(0.044, 0.048, 0.08, 22), M.black, sx * 0.39, 0.90, cabZ1 + 0.14);
      add(body, new THREE.TorusGeometry(0.034, 0.008, 8, 26), M.tail, sx * 0.39, 0.90, cabZ1 + 0.181, 0, 0, 0, false);
      add(body, new THREE.CircleGeometry(0.018, 18), M.tail, sx * 0.39, 0.90, cabZ1 + 0.182, 0, 0, 0, false);
    }

    // =========================================================================
    // 6. HIDDEN PHYSICS WHEELS (4 VIRTUAL CORNERS -> SINGLE GIANT WHEEL HUB)
    // =========================================================================
    const wheels = [];
    for (let i = 0; i < 4; i++) {
      const F = i < 2, left = (i & 1) === 0, side = left ? -1 : 1;
      const corner = new THREE.Group(); corner.position.set(side * 0.02, R - cgH, F ? -cgToFront : cgToRear); rootG.add(corner);
      const flip = new THREE.Group(); corner.add(flip);
      const sp = new THREE.Group(); flip.add(sp);
      wheels.push({ corner, flip, spin: sp, left: false, front: F, side, stock: [], pkg: [] });
    }

    const modeTag = ENG === 'v8' ? 'V8 · 700 HP' : ENG === 'i6' ? 'I6 · 500 HP' : 'EV · 120 HP';
    function drawCluster(t) {
      const w = cv.width, h = cv.height, r = clamp(t.rpm / (t.redline || 7000), 0, 1.08), gear = t.gear.replace(/^[DM](?=\d)/, '') || 'N';
      cg.fillStyle = '#090c12'; cg.fillRect(0, 0, w, h);
      const nBars = 14;
      for (let k = 0; k < nBars; k++) {
        cg.fillStyle = r > (k + 0.5) / nBars ? (ENG === 'ev' ? '#24e2ff' : k < 8 ? '#22e060' : k < 11 ? '#f2c818' : '#ff2222') : '#1c222c';
        cg.fillRect(10 + k * 17, 10, 13, 18);
      }
      cg.fillStyle = '#ffffff'; cg.font = 'bold 52px monospace'; cg.textAlign = 'left'; cg.textBaseline = 'middle';
      cg.fillText(String(Math.round(t.speedMph)), 14, 70);
      cg.fillStyle = '#9aa6b8'; cg.font = 'bold 18px sans-serif'; cg.fillText('MPH', 132, 74);
      cg.fillStyle = ENG === 'ev' ? '#28e4ff' : '#ff3a3a'; cg.font = 'bold 34px monospace'; cg.textAlign = 'right'; cg.fillText(gear, w - 14, 70);
      cg.fillStyle = ENG === 'ev' ? '#28e4ff' : '#ff6444'; cg.font = 'bold 17px monospace'; cg.textAlign = 'left';
      cg.fillText(Math.round(t.rpm) + ' RPM  ' + modeTag, 14, 110);
      cTex.needsUpdate = true;
    }

    const _a = new THREE.Vector3();
    function afterWheels() {
      _a.set(0, 0, 0);
      for (const w of wheels) _a.add(w.corner.position);
      _a.multiplyScalar(0.25).add(V3(0, cgH, -zOff));
      hub.position.copy(_a);
      spin.rotation.x = wheels[0].spin.rotation.x;
    }
    afterWheels();

    const eye = toRoot(V3(0.35, 1.24, 0.08));
    const noop = () => {};
    return {
      root: rootG, model, exterior: model, interior: model, wheels, steerWheel: SW, eye, exhaustTips: tips, materials: M, headlights: spots, tailLens: [], mirrors: [],
      setPaint(name) { const c = PAINTS[name]; if (c !== undefined) M.paint.color.setHex(c); },
      setLights(o) {
        M.tail.emissiveIntensity = o.brake ? 4.2 : (o.headlights ? 1.8 : 0.5);
        M.head.emissiveIntensity = o.headlights ? 3.8 : 1.4;
        M.amber.emissiveIntensity = o.headlights ? 3.2 : 1.2;
        for (const s of spots) { s.visible = !!o.headlights; s.intensity = o.headlights ? 190 : 0; }
      },
      setInteriorVisible: noop,
      setTires(f, r) {
        const n = r || f || '';
        const isKnob = n === 'ccKnob' || f === 'ccKnob';
        const isDrag = /~[FR]$/.test(n) || /~[FR]$/.test(f || '');
        const isSand = /~[PS]$/.test(n) || /~[PS]$/.test(f || '');
        wheelStreet.visible = !isKnob && !isDrag && !isSand;
        wheelKnob.visible = isKnob;
        wheelDrag.visible = isDrag;
        wheelSand.visible = isSand;
      },
      setTransmission: noop, drawCluster, drawScreen: noop, setChute: noop, afterWheels, setRider: noop, variant: 'unicycle', cls: ENG,
    };
  }

  root.HCMonowheel = { build };
})(typeof self !== 'undefined' ? self : this);
