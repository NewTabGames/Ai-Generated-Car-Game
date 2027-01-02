/* Hellcat Drive — Scuderia V12 Mega-Scooter:
   A stretched heavy-duty billet scooter built around an exposed 6.5 L 65-degree Ferrari V12 right in the deck,
   twin pleated red K&N cone air filters on gloss-carbon plenums, clean 6-into-2-into-1 titanium headers into
   quad 3D hollow burnt-blue titanium cannons, wide CNC billet cruiser floorboards with heat shields, solid 3D
   molded carbon fenders on curved flush-bolted billet stays, bolted USD front forks, twin helical Ohlins rear
   coilovers with piggyback reservoirs, ZonDoo-style tall twin-spar stem with red-halo spotlights & amber light
   bar, and a stretched billet swingarm carrying a 320 mm rear tyre.
   Model space: origin on the ground under the wheelbase centre, +X right, +Y up, forward = -Z. */
(function (root) {
  'use strict';
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function build(THREE, opts) {
    opts = opts || {};
    const PAINTS = (root.HCCarModel && root.HCCarModel.PAINTS) || { TorRed: 0xd80e16 };
    const paintHex = PAINTS[opts.paint] !== undefined ? PAINTS[opts.paint] : 0xd80e16;
    const cgH = opts.cgHeight !== undefined ? opts.cgHeight : 0.46;
    const mZ = (opts.zOff || 0) - 0.07; // model wheelbase centre is at z = +0.07 (-0.98..+1.12)
    const RF = opts.wheelRadiusF || 0.24;
    const RR = opts.wheelRadiusR || 0.30;
    const WF = 0.16, WR = 0.32;
    const zF = -(opts.cgToFront || 0.98) - mZ;
    const zR = (opts.cgToRear || 1.12) - mZ;
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const toRoot = (v) => v.clone().add(V3(0, -cgH, mZ));

    const rootG = new THREE.Group(); rootG.name = 'v12scooter';
    const model = new THREE.Group(); model.position.set(0, -cgH, mZ); rootG.add(model);
    const body = new THREE.Group(); model.add(body);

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
      return add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps || pts.length * 14, r, seg || 12, false), m, 0, 0, 0);
    }
    function cylX(r0, r1, len, seg, open) { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 28, 1, !!open); g.rotateZ(Math.PI / 2); return g; }
    function cylZ(r0, r1, len, seg, open) { const g = new THREE.CylinderGeometry(r0, r1, len, seg || 28, 1, !!open); g.rotateX(Math.PI / 2); return g; }
    function canvasTex(w, h, fn) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      fn(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    }

    // Materials
    const carbonTex = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#16181d'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#252a33';
      for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) if (((x + y) / 8) % 2 === 0) g.fillRect(x, y, 4, 8);
    });
    carbonTex.wrapS = carbonTex.wrapT = THREE.RepeatWrapping; carbonTex.repeat.set(6, 6);

    const M = {
      paint: new THREE.MeshPhysicalMaterial({ color: paintHex, roughness: 0.22, metalness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }),
      crinkleRed: new THREE.MeshStandardMaterial({ color: 0xc81018, roughness: 0.50, metalness: 0.18 }),
      red: new THREE.MeshPhysicalMaterial({ color: 0xd80e16, roughness: 0.22, metalness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06 }),
      black: new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.45, metalness: 0.38 }),
      blackD: new THREE.MeshStandardMaterial({ color: 0x13151a, roughness: 0.45, metalness: 0.45, side: THREE.DoubleSide }),
      matteBlk: new THREE.MeshStandardMaterial({ color: 0x1e2128, roughness: 0.70, metalness: 0.22 }),
      carb: new THREE.MeshPhysicalMaterial({ map: carbonTex, roughness: 0.26, metalness: 0.24, clearcoat: 0.9, clearcoatRoughness: 0.09, side: THREE.DoubleSide }),
      alu: new THREE.MeshStandardMaterial({ color: 0xd4dae2, roughness: 0.24, metalness: 0.90 }),
      cast: new THREE.MeshStandardMaterial({ color: 0x8b929e, roughness: 0.56, metalness: 0.65 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xf2f5f9, roughness: 0.10, metalness: 0.96 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xdca830, roughness: 0.22, metalness: 0.90 }),
      ti: new THREE.MeshStandardMaterial({ color: 0xb6a594, roughness: 0.26, metalness: 0.92 }),
      tiWeld: new THREE.MeshStandardMaterial({ color: 0x7c6e9c, roughness: 0.24, metalness: 0.94 }),
      tiBlue: new THREE.MeshStandardMaterial({ color: 0x6176b0, roughness: 0.20, metalness: 0.96 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x151619, roughness: 0.88, side: THREE.DoubleSide }),
      groove: new THREE.MeshStandardMaterial({ color: 0x060608, roughness: 1.0 }),
      seat: new THREE.MeshStandardMaterial({ color: 0x1c1d22, roughness: 0.78 }),
      caliper: new THREE.MeshPhysicalMaterial({ color: 0xf2c218, roughness: 0.24, metalness: 0.2, clearcoat: 0.85 }),
      head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef5ff, emissiveIntensity: 1.4, roughness: 0.1 }),
      amber: new THREE.MeshStandardMaterial({ color: 0xffc830, emissive: 0xff9a10, emissiveIntensity: 1.4, roughness: 0.15 }),
      halo: new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff1616, emissiveIntensity: 1.8, roughness: 0.15 }),
      tail: new THREE.MeshStandardMaterial({ color: 0x5a0808, emissive: 0xff1810, emissiveIntensity: 0.5, roughness: 0.2 }),
      bore: new THREE.MeshBasicMaterial({ color: 0x050507, side: THREE.BackSide }),
      throat: new THREE.MeshBasicMaterial({ color: 0x010102 }),
    };

    const ferTex = canvasTex(512, 96, (g, w, h) => {
      g.fillStyle = '#c81018'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#eef2f6'; g.fillRect(8, 12, w - 16, 6); g.fillRect(8, h - 18, w - 16, 6);
      g.font = 'italic bold 56px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('FERRARI  V12', w / 2, h / 2 + 2);
    });
    const ferMat = new THREE.MeshStandardMaterial({ map: ferTex, roughness: 0.32, metalness: 0.42 });

    const shieldTex = canvasTex(128, 160, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#f2c818';
      g.beginPath(); g.moveTo(14, 10); g.lineTo(114, 10); g.lineTo(114, 96); g.quadraticCurveTo(114, 140, 64, 152); g.quadraticCurveTo(14, 140, 14, 96); g.closePath(); g.fill();
      g.lineWidth = 6; g.strokeStyle = '#111'; g.stroke();
      g.fillStyle = '#008c45'; g.fillRect(18, 14, 30, 14);
      g.fillStyle = '#ffffff'; g.fillRect(48, 14, 32, 14);
      g.fillStyle = '#cd212a'; g.fillRect(80, 14, 30, 14);
      g.fillStyle = '#111'; g.font = 'bold 46px Georgia, serif'; g.textAlign = 'center'; g.fillText('V12', 64, 98);
    });
    const shieldMat = new THREE.MeshStandardMaterial({ map: shieldTex, transparent: true, roughness: 0.25, metalness: 0.2 });

    // Glass-smooth solid 3D molded fender builder (exact partial-derivative normals + UVs + point API)
    function buildSolidFender(R, W, thick, a0, a1, crown, mat) {
      const segA = 44, segB = 16;
      const pt = (u, v, isOut) => {
        const an = a0 + (a1 - a0) * u, s = v * 2 - 1;
        const taper = 1 - 0.12 * Math.pow(Math.abs(u * 2 - 1), 3);
        const x = s * (W / 2) * taper, drop = crown * s * s;
        const r = (isOut ? R + thick : R) - drop;
        return V3(x, Math.sin(an) * r, Math.cos(an) * r);
      };
      const eps = 1e-4;
      const nAt = (u, v, isOut) => {
        const p = pt(u, v, isOut);
        const pu = pt(Math.min(1, u + eps), v, isOut).sub(pt(Math.max(0, u - eps), v, isOut));
        const pv = pt(u, Math.min(1, v + eps), isOut).sub(pt(u, Math.max(0, v - eps), isOut));
        const n = pu.cross(pv).normalize();
        if (n.dot(p) < 0) n.negate();
        return isOut ? n : n.negate();
      };
      const pos = [], nor = [], uvs = [];
      const pushQ = (a, b, c, d, flip, na, nb, nc, nd, ua, ub, uc, ud) => {
        const pv = (v, n, uv) => { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uvs.push(uv[0], uv[1]); };
        if (flip) { pv(a,na,ua); pv(c,nc,uc); pv(b,nb,ub); pv(b,nb,ub); pv(c,nc,uc); pv(d,nd,ud); }
        else { pv(a,na,ua); pv(b,nb,ub); pv(c,nc,uc); pv(b,nb,ub); pv(d,nd,ud); pv(c,nc,uc); }
      };
      const flatN = (a, b, c, flip) => {
        const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
        return flip ? n.negate() : n;
      };
      for (let i = 0; i < segA; i++) {
        const u0 = i / segA, u1 = (i + 1) / segA;
        for (let j = 0; j < segB; j++) {
          const v0 = j / segB, v1 = (j + 1) / segB;
          const t00 = [u0 * 3, v0 * 1.5], t10 = [u1 * 3, v0 * 1.5], t01 = [u0 * 3, v1 * 1.5], t11 = [u1 * 3, v1 * 1.5];
          pushQ(pt(u0, v0, true), pt(u1, v0, true), pt(u0, v1, true), pt(u1, v1, true), false, nAt(u0,v0,true), nAt(u1,v0,true), nAt(u0,v1,true), nAt(u1,v1,true), t00, t10, t01, t11);
          pushQ(pt(u0, v0, false), pt(u1, v0, false), pt(u0, v1, false), pt(u1, v1, false), true, nAt(u0,v0,false), nAt(u1,v0,false), nAt(u0,v1,false), nAt(u1,v1,false), t00, t10, t01, t11);
        }
        const nL = V3(-1, 0, 0), nR = V3(1, 0, 0), t0 = [u0 * 3, 0], t1 = [u1 * 3, 0], t2 = [u0 * 3, 0.1], t3 = [u1 * 3, 0.1];
        pushQ(pt(u0, 0, true), pt(u1, 0, true), pt(u0, 0, false), pt(u1, 0, false), true, nL, nL, nL, nL, t0, t1, t2, t3);
        pushQ(pt(u0, 1, true), pt(u1, 1, true), pt(u0, 1, false), pt(u1, 1, false), false, nR, nR, nR, nR, t0, t1, t2, t3);
      }
      for (let j = 0; j < segB; j++) {
        const v0 = j / segB, v1 = (j + 1) / segB, t0 = [0, v0], t1 = [0, v1], t2 = [0.1, v0], t3 = [0.1, v1];
        const n0 = flatN(pt(0,v0,true), pt(0,v1,true), pt(0,v0,false), true);
        const n1 = flatN(pt(1,v0,true), pt(1,v1,true), pt(1,v0,false), false);
        pushQ(pt(0, v0, true), pt(0, v1, true), pt(0, v0, false), pt(0, v1, false), true, n0, n0, n0, n0, t0, t1, t2, t3);
        pushQ(pt(1, v0, true), pt(1, v1, true), pt(1, v0, false), pt(1, v1, false), false, n1, n1, n1, n1, t0, t1, t2, t3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.userData = { pt, nAt };
      return mesh;
    }

    // 3D hollow exhaust tip helper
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
      tips.push(Object.assign(toRoot(mouth.clone().addScaledVector(d, 0.015)), { dir: d }));
    }

    // =========================================================================
    // 1. STRETCHED BILLET SCOOTER DECK & RED TRELLIS
    // =========================================================================
    for (const sx of [-1, 1]) {
      add(body, rbox(0.056, 0.11, 1.24, 0.014), M.black, sx * 0.255, 0.23, 0.04);
      add(body, rbox(0.012, 0.072, 1.14, 0.005), M.carb, sx * 0.283, 0.23, 0.04);
      add(body, rbox(0.010, 0.018, 1.06, 0.004), M.halo, sx * 0.289, 0.23, 0.04, 0, 0, 0, false);
      // Neck twin gussets + trellis cage rails tucked inside the titanium headers
      rod(body, V3(sx * 0.235, 0.265, -0.52), V3(sx * 0.07, 0.60, -0.78), 0.026, M.black, 12);
      rod(body, V3(sx * 0.235, 0.195, -0.52), V3(sx * 0.07, 0.48, -0.82), 0.024, M.black, 12);
      rod(body, V3(sx * 0.07, 0.60, -0.78), V3(sx * 0.22, 0.54, -0.44), 0.016, M.paint, 10);
      rod(body, V3(sx * 0.22, 0.54, -0.44), V3(sx * 0.22, 0.54, 0.48), 0.016, M.paint, 10);
      rod(body, V3(sx * 0.22, 0.54, 0.48), V3(sx * 0.23, 0.26, 0.62), 0.018, M.paint, 10);
      rod(body, V3(sx * 0.22, 0.54, -0.06), V3(sx * 0.24, 0.26, -0.26), 0.014, M.paint, 10);
      rod(body, V3(sx * 0.22, 0.54, 0.16), V3(sx * 0.24, 0.26, 0.36), 0.014, M.paint, 10);
    }
    add(body, rbox(0.49, 0.028, 1.18, 0.01), M.matteBlk, 0, 0.172, 0.04);
    add(body, rbox(0.52, 0.12, 0.13, 0.02), M.black, 0, 0.24, 0.62);
    for (const sx of [-1, 1]) add(body, rbox(0.026, 0.27, 0.12, 0.008), M.paint, sx * 0.185, 0.34, -0.58, 0.32, 0, 0);

    // =========================================================================
    // 2. ARTICULATED FRONT STEERING ASSEMBLY (USD FORKS, STEM, LIGHTS, DASH)
    // =========================================================================
    const headBot = V3(0, 0.47, -0.83), headTop = V3(0, 0.72, -0.73);
    const forkDir = headTop.clone().sub(headBot).normalize();
    const RAKE = Math.atan2(forkDir.z, forkDir.y);
    const forkQ = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), forkDir);
    // Central steering head tube fixed to chassis
    rod(body, headBot.clone().addScaledVector(forkDir, -0.02), headTop.clone().addScaledVector(forkDir, 0.03), 0.044, M.black, 18);

    const headPivot = headBot.clone().lerp(headTop, 0.5);
    const front = new THREE.Group(); front.position.copy(headPivot); body.add(front);
    const atF = (v) => v.clone().sub(headPivot);
    const slide = new THREE.Group(); front.add(slide); // lower fork sliders + front fender travel with suspension

    for (const sx of [-1, 1]) {
      const ax = atF(V3(sx * 0.118, RF, zF));
      const fTop = ax.clone().addScaledVector(forkDir, 0.55);
      const fMid = ax.clone().addScaledVector(forkDir, 0.24);
      // Lower CNC billet dropout + gold slider (on slide so it moves with front wheel bump)
      const drop = add(slide, rbox(0.048, 0.072, 0.064, 0.012), M.alu, ax.x, ax.y + 0.012, ax.z);
      drop.quaternion.copy(forkQ);
      add(slide, cylX(0.012, 0.012, 0.056, 12), M.black, ax.x, ax.y, ax.z);
      rod(slide, ax.clone().addScaledVector(forkDir, 0.02), ax.clone().addScaledVector(forkDir, 0.44), 0.022, M.gold, 18);
      // Upper black USD tube + seal + red preload cap (on front)
      rod(front, fMid, fTop, 0.030, M.black, 18);
      const seal = add(front, new THREE.CylinderGeometry(0.033, 0.032, 0.024, 18), M.black, fMid.x, fMid.y, fMid.z);
      seal.quaternion.copy(forkQ);
      const cap = add(front, new THREE.CylinderGeometry(0.026, 0.026, 0.018, 18), M.paint, fTop.x, fTop.y, fTop.z);
      cap.quaternion.copy(forkQ);
    }
    // Front axle + yellow Ferrari Brembo caliper bolted to right fork dropout
    rod(slide, atF(V3(-0.145, RF, zF)), atF(V3(0.145, RF, zF)), 0.016, M.alu, 16);
    {
      const cP = atF(V3(0.088, RF + 0.055, zF - 0.088));
      add(slide, rbox(0.046, 0.095, 0.068, 0.014), M.caliper, cP.x, cP.y, cP.z, 0.52, 0, 0);
      rod(slide, atF(V3(0.116, RF + 0.015, zF - 0.015)), atF(V3(0.095, RF + 0.055, zF - 0.075)), 0.012, M.alu, 10);
    }
    // Triple clamps
    for (const d of [0.27, 0.50]) {
      const cp = atF(V3(0, RF, zF)).addScaledVector(forkDir, d);
      const cl = add(front, rbox(0.31, 0.038, 0.092, 0.012), M.black, cp.x, cp.y, cp.z);
      cl.quaternion.copy(forkQ);
    }
    // Tall raked twin-spar billet steering column + Scuderia shield + twin red-halo spotlights + amber light bar
    const stemBot = atF(headBot).addScaledVector(forkDir, 0.04);
    const stemTop = atF(headBot).addScaledVector(forkDir, 0.96);
    for (const sx of [-1, 1]) {
      rod(front, stemBot.clone().add(V3(sx * 0.072, 0, 0)), stemTop.clone().add(V3(sx * 0.068, 0, 0)), 0.024, M.black, 14);
      rod(front, stemBot.clone().addScaledVector(forkDir, 0.12).add(V3(sx * 0.083, 0, 0)), stemTop.clone().addScaledVector(forkDir, -0.06).add(V3(sx * 0.079, 0, 0)), 0.007, M.halo, 8);
    }
    {
      const sMid = stemBot.clone().lerp(stemTop, 0.5), sLen = stemTop.distanceTo(stemBot);
      const pl = add(front, rbox(0.145, sLen * 0.92, 0.032, 0.008), M.carb, sMid.x, sMid.y, sMid.z);
      pl.quaternion.copy(forkQ);
      const shP = stemBot.clone().addScaledVector(forkDir, 0.72).add(V3(0, 0, -0.022));
      const sh = add(front, new THREE.PlaneGeometry(0.11, 0.135), shieldMat, shP.x, shP.y, shP.z, 0, 0, 0, false);
      sh.quaternion.copy(forkQ); sh.rotateY(Math.PI);
    }
    for (const sx of [-1, 1]) {
      const sp = stemBot.clone().addScaledVector(forkDir, 0.52);
      const lx = sx * 0.142, ly = sp.y, lz = sp.z - 0.03;
      rod(front, V3(sx * 0.07, ly, sp.z), V3(lx, ly, lz + 0.02), 0.012, M.alu, 10);
      add(front, cylZ(0.056, 0.048, 0.086, 26), M.black, lx, ly, lz);
      add(front, new THREE.TorusGeometry(0.051, 0.007, 8, 28), M.halo, lx, ly, lz - 0.044, 0, 0, 0, false);
      add(front, new THREE.CircleGeometry(0.039, 24).rotateY(Math.PI), M.head, lx, ly, lz - 0.045, 0, 0, 0, false);
      const sl = new THREE.SpotLight(0xf2f6ff, 0, 90, 0.48, 0.45, 1.4);
      sl.position.copy(toRoot(headPivot.clone().add(V3(lx, ly, lz - 0.06))));
      sl.target.position.copy(toRoot(V3(sx * 0.4, 0, zF - 40)));
      rootG.add(sl); rootG.add(sl.target); sl.visible = false; spots.push(sl);
    }
    {
      const lb = atF(V3(0, RF, zF)).addScaledVector(forkDir, 0.30).add(V3(0, 0.01, -0.068));
      add(front, rbox(0.22, 0.052, 0.056, 0.012), M.black, lb.x, lb.y, lb.z);
      add(front, rbox(0.19, 0.032, 0.014, 0.005), M.amber, lb.x, lb.y, lb.z - 0.030, 0, 0, 0, false);
      for (const sx of [-1, 1]) rod(front, V3(sx * 0.10, lb.y, lb.z + 0.02), V3(sx * 0.10, lb.y - 0.015, lb.z + 0.065), 0.008, M.alu, 8);
    }
    // Handlebars, grips, levers & live TFT digital dash
    const barC = stemTop.clone().add(V3(0, 0.02, 0.02));
    add(front, rbox(0.14, 0.055, 0.065, 0.014), M.alu, stemTop.x, stemTop.y, stemTop.z);
    rod(front, barC.clone().add(V3(-0.41, 0, 0)), barC.clone().add(V3(0.41, 0, 0)), 0.016, M.black, 14);
    for (const sx of [-1, 1]) {
      rod(front, barC.clone().add(V3(sx * 0.25, 0, 0)), barC.clone().add(V3(sx * 0.42, 0, 0)), 0.022, M.rubber, 14);
      add(front, rbox(0.092, 0.012, 0.016, 0.004), M.alu, sx * 0.28, barC.y - 0.015, barC.z - 0.045, 0, sx * 0.22, 0);
      add(front, rbox(0.042, 0.022, 0.022, 0.006), M.amber, sx * 0.21, barC.y - 0.025, barC.z - 0.035, 0, 0, 0, false);
    }
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    const cTex = new THREE.CanvasTexture(cv); cTex.colorSpace = THREE.SRGBColorSpace;
    const cg = cv.getContext('2d', { willReadFrequently: true });
    add(front, rbox(0.165, 0.095, 0.028, 0.010), M.black, barC.x, barC.y + 0.05, barC.z - 0.015, -0.55, 0, 0);
    add(front, new THREE.PlaneGeometry(0.146, 0.076), new THREE.MeshBasicMaterial({ map: cTex, toneMapped: false }), barC.x, barC.y + 0.056, barC.z - 0.002, -0.55, 0, 0, false);

    // =========================================================================
    // 3. EXPOSED FERRARI 6.5L 65-DEGREE V12 + PLEATED RED CONE FILTERS + HEADERS
    // =========================================================================
    const eng = new THREE.Group(); eng.position.set(0, 0.22, 0.02); body.add(eng);
    add(eng, rbox(0.30, 0.09, 0.80, 0.02), M.cast, 0, 0.03, 0);
    for (let k = -3; k <= 3; k++) add(eng, rbox(0.31, 0.008, 0.018, 0.002), M.alu, 0, 0.0, k * 0.09);
    add(eng, rbox(0.28, 0.20, 0.78, 0.03), M.cast, 0, 0.16, 0);
    add(eng, rbox(0.24, 0.22, 0.22, 0.035), M.cast, 0, 0.14, 0.48);
    add(eng, cylX(0.055, 0.055, 0.04, 24), M.alu, -0.14, 0.10, 0.49);

    const bankAng = 32.5 * Math.PI / 180;
    for (const sx of [-1, 1]) {
      const bank = new THREE.Group(); bank.position.set(sx * 0.07, 0.21, 0); bank.rotation.z = -sx * bankAng; eng.add(bank);
      add(bank, rbox(0.16, 0.19, 0.76, 0.02), M.cast, sx * 0.04, 0.10, 0);
      add(bank, rbox(0.18, 0.08, 0.78, 0.016), M.alu, sx * 0.045, 0.22, 0);
      add(bank, rbox(0.17, 0.076, 0.77, 0.022), M.crinkleRed, sx * 0.045, 0.292, 0);
      for (let r = -1; r <= 1; r++) add(bank, rbox(0.012, 0.008, 0.72, 0.003), M.alu, sx * 0.045 + r * 0.042, 0.332, 0);
      const badge = add(bank, new THREE.PlaneGeometry(0.46, 0.072), ferMat, sx * 0.132, 0.296, 0, 0, 0, 0, false);
      badge.rotation.y = sx * Math.PI / 2;

      for (let c = 0; c < 6; c++) {
        const cz = -0.30 + c * 0.12;
        pipe(eng, [V3(sx * 0.11, 0.44, cz), V3(sx * 0.075, 0.56, cz), V3(sx * 0.115, 0.61, cz)], 0.019, M.alu, 10, 14);
        add(eng, new THREE.CylinderGeometry(0.009, 0.009, 0.045, 10), M.red, sx * 0.145, 0.49, cz, 0, 0, -sx * 0.35);
      }
      rod(eng, V3(sx * 0.15, 0.51, -0.33), V3(sx * 0.15, 0.51, 0.33), 0.011, M.red, 10);

      // Gloss-carbon V12 plenum + throttle body + twin 24-pleat crimson K&N cone air filter!
      add(eng, rbox(0.115, 0.088, 0.74, 0.032), M.carb, sx * 0.115, 0.61, 0.01);
      add(eng, cylZ(0.042, 0.044, 0.08, 22), M.alu, sx * 0.115, 0.61, -0.38);
      add(eng, cylZ(0.048, 0.046, 0.028, 22), M.rubber, sx * 0.115, 0.61, -0.425);
      add(eng, new THREE.TorusGeometry(0.048, 0.004, 8, 24), M.chrome, sx * 0.115, 0.61, -0.422);
      const fx = sx * 0.115, fy = 0.61, fz0 = -0.438, fLen = 0.145, r0 = 0.056, r1 = 0.040;
      add(eng, cylZ(r0 * 0.92, r1 * 0.92, fLen, 24), M.crinkleRed, fx, fy, fz0 - fLen / 2);
      for (let p = 0; p < 24; p++) {
        const a = (p / 24) * Math.PI * 2;
        rod(eng, V3(fx + Math.cos(a) * r0, fy + Math.sin(a) * r0, fz0 - 0.004), V3(fx + Math.cos(a) * r1, fy + Math.sin(a) * r1, fz0 - fLen + 0.004), 0.0055, M.red, 6);
      }
      add(eng, cylZ(r0 + 0.003, r0 + 0.003, 0.012, 24), M.black, fx, fy, fz0 - 0.002);
      add(eng, cylZ(r1 + 0.003, r1 - 0.003, 0.014, 24), M.chrome, fx, fy, fz0 - fLen - 0.004);
      add(eng, new THREE.CircleGeometry(r1 * 0.68, 20).rotateY(Math.PI), M.carb, fx, fy, fz0 - fLen - 0.0115, 0, 0, 0, false);
    }
    add(eng, rbox(0.18, 0.022, 0.055, 0.006), M.red, 0, 0.635, -0.18);
    add(eng, rbox(0.18, 0.022, 0.055, 0.006), M.red, 0, 0.635, 0.18);
    add(eng, new THREE.CylinderGeometry(0.024, 0.024, 0.022, 18), M.gold, 0.16, 0.55, -0.31);
    for (const [x, y, r] of [[0, 0.14, 0.068], [-0.11, 0.22, 0.038], [0, 0.29, 0.044], [0.11, 0.22, 0.038]]) {
      add(eng, cylZ(r, r, 0.028, 24), M.alu, x, y, -0.415);
      add(eng, cylZ(r * 0.35, r * 0.35, 0.036, 12), M.black, x, y, -0.42);
    }
    pipe(eng, [V3(0, 0.072, -0.415), V3(-0.142, 0.22, -0.415), V3(0, 0.334, -0.415), V3(0.142, 0.22, -0.415), V3(0, 0.072, -0.415)], 0.009, M.rubber, 6, 36);
    add(body, rbox(0.34, 0.26, 0.044, 0.01), M.alu, 0, 0.34, -0.58, 0.32, 0, 0);
    add(body, rbox(0.31, 0.22, 0.048, 0.006), M.black, 0, 0.34, -0.58, 0.32, 0, 0);

    // Clean 6-into-2-into-1 titanium headers & quad 3D hollow burnt-blue Ti cannons (bolted solidly to rear subframe!)
    for (const sx of [-1, 1]) {
      add(body, rbox(0.016, 0.056, 0.72, 0.004), M.alu, sx * 0.228, 0.44, 0.02, 0, 0, -sx * bankAng);
      for (let c = 0; c < 6; c++) {
        const cz = -0.28 + c * 0.12, isRear = c >= 3, colY = isRear ? 0.390 : 0.305, colX = sx * (isRear ? 0.340 : 0.335), colZ = isRear ? 0.46 : 0.34, lane = isRear ? (c - 3) : c;
        pipe(body, [V3(sx * 0.235, 0.435, cz), V3(sx * (0.315 + lane * 0.014), 0.43 - lane * 0.018, cz + 0.03), V3(sx * (0.345 + lane * 0.010), colY + (1 - lane) * 0.018, (cz + colZ) * 0.52), V3(colX, colY + (1 - lane) * 0.008, colZ)], 0.0145, M.ti, 12, 24);
      }
      for (const [cy, cx, cz0, czEnd, tipY] of [[0.390, 0.340, 0.46, 0.88, 0.425], [0.305, 0.335, 0.34, 0.84, 0.335]]) {
        add(body, cylZ(0.025, 0.032, 0.09, 20), M.tiWeld, sx * cx, cy, cz0 + 0.03);
        pipe(body, [V3(sx * cx, cy, cz0 + 0.06), V3(sx * (cx - 0.015), (cy + tipY) * 0.5, (cz0 + czEnd) * 0.52), V3(sx * 0.315, tipY, czEnd - 0.04)], 0.025, M.ti, 14, 18);
        add(body, new THREE.TorusGeometry(0.027, 0.004, 8, 22), M.tiWeld, sx * 0.318, tipY - 0.008, czEnd - 0.05);
        hollowTip(body, V3(sx * 0.315, tipY + 0.012, czEnd + 0.085), V3(0, 0.10, 1), 0.028, 0.035, 0.135, M.tiBlue);
      }
      add(body, rbox(0.030, 0.032, 0.034, 0.006), M.alu, sx * 0.150, 0.674, 0.72);
      rod(body, V3(sx * 0.150, 0.674, 0.72), V3(sx * 0.315, 0.415, 0.74), 0.008, M.alu, 10);
      rod(body, V3(sx * 0.315, 0.415, 0.74), V3(sx * 0.315, 0.325, 0.74), 0.008, M.alu, 10);
    }

    // =========================================================================
    // 4. ARTICULATED BILLET SWINGARM, HELICAL OHLINS SHOCKS, 3D HUGGER & TAIL
    // =========================================================================
    const pivot = V3(0, 0.24, 0.62), ay = RR - pivot.y, az = zR - pivot.z, swLen = Math.hypot(ay, az), swAng = Math.atan2(ay, az);
    const swing = new THREE.Group(); swing.position.copy(pivot); body.add(swing);
    const atS = (v) => v.clone().sub(pivot);

    const shocks = [];
    for (const sx of [-1, 1]) {
      add(swing, rbox(0.038, 0.088, 0.58, 0.012), M.alu, sx * 0.215, 0.035, 0.25, -0.09, 0, 0);
      add(swing, rbox(0.044, 0.044, 0.44, 0.008), M.black, sx * 0.218, 0.035, 0.25, -0.09, 0, 0);
      // Lower clevis bracket welded solidly onto swingarm; upper clevis welded onto rear subframe
      add(swing, rbox(0.048, 0.062, 0.052, 0.008), M.alu, sx * 0.215, 0.080, 0.32);
      add(body, rbox(0.048, 0.052, 0.052, 0.008), M.alu, sx * 0.165, 0.655, 0.62);

      // Articulated helical Ohlins coilover with solidly bridged piggyback nitrogen reservoir
      const lo = V3(sx * 0.215, 0.100, 0.32), hi = V3(sx * 0.165, 0.650, 0.62);
      const len = hi.clone().sub(lo.clone().add(pivot)).length();
      const sG = new THREE.Group(); body.add(sG);
      const topPart = new THREE.Group(); sG.add(topPart);
      add(sG, cylX(0.017, 0.017, 0.036, 16), M.alu, 0, 0, 0);
      add(sG, cylX(0.008, 0.008, 0.048, 10), M.chrome, 0, 0, 0);
      add(sG, new THREE.CylinderGeometry(0.009, 0.009, len * 0.72, 14), M.chrome, 0, len * 0.36, 0);
      add(sG, new THREE.CylinderGeometry(0.033, 0.030, 0.014, 20), M.black, 0, len * 0.16, 0);
      add(topPart, cylX(0.017, 0.017, 0.036, 16), M.alu, 0, len, 0);
      add(topPart, cylX(0.008, 0.008, 0.048, 10), M.chrome, 0, len, 0);
      add(topPart, new THREE.CylinderGeometry(0.018, 0.018, len * 0.54, 18), M.gold, 0, len * 0.70, 0);
      add(topPart, new THREE.CylinderGeometry(0.033, 0.033, 0.016, 20), M.paint, 0, len * 0.82, 0);
      add(topPart, rbox(0.024, 0.036, 0.064, 0.008), M.black, 0, len * 0.89, -0.024);
      add(topPart, new THREE.CylinderGeometry(0.016, 0.016, len * 0.34, 18), M.gold, 0, len * 0.74, -0.044);
      add(topPart, new THREE.CylinderGeometry(0.017, 0.017, 0.014, 18), M.black, 0, len * 0.57, -0.044);
      const hPts = [], N = 8 * 16;
      for (let i = 0; i <= N; i++) { const t = i / N, a = t * 8 * Math.PI * 2; hPts.push(V3(Math.cos(a) * 0.028, len * (0.17 + 0.64 * t), Math.sin(a) * 0.028)); }
      add(topPart, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hPts), N, 0.006, 8, false), M.paint);
      shocks.push({ G: sG, top: topPart, lo, hi, l: len });
    }
    rod(swing, V3(-0.245, ay, az), V3(0.245, ay, az), 0.018, M.alu, 16);
    add(swing, rbox(0.044, 0.096, 0.072, 0.014), M.caliper, 0.184, ay + 0.085, az - 0.072, 0.48, 0, 0);
    rod(swing, V3(0.212, ay + 0.01, az - 0.06), V3(0.186, ay + 0.075, az - 0.07), 0.012, M.alu, 10);
    pipe(swing, [V3(-0.155, 0.09, -0.12), V3(-0.186, ay + 0.115, az), V3(-0.186, ay - 0.115, az), V3(-0.155, 0.0, -0.12)], 0.0085, M.gold, 6, 36);

    // Rear subframe, sculpted Ferrari aero tail cowl, telescoping seat post, bolstered saddle & twin round LED taillights
    for (const sx of [-1, 1]) {
      rod(body, V3(sx * 0.235, 0.26, 0.62), V3(sx * 0.155, 0.66, 0.60), 0.020, M.black, 12);
      rod(body, V3(sx * 0.155, 0.66, 0.60), V3(sx * 0.145, 0.68, 0.90), 0.018, M.black, 12);
    }
    add(body, rbox(0.32, 0.064, 0.34, 0.022), M.paint, 0, 0.685, 0.74);
    add(body, rbox(0.24, 0.024, 0.30, 0.010), M.carb, 0, 0.715, 0.74);
    rod(body, V3(0, 0.68, 0.68), V3(0, 0.87, 0.66), 0.026, M.black, 18);
    rod(body, V3(0, 0.87, 0.66), V3(0, 1.01, 0.65), 0.019, M.chrome, 18);
    add(body, new THREE.CylinderGeometry(0.031, 0.031, 0.026, 20), M.paint, 0, 0.87, 0.66);
    // Sculpted Ferrari carbon-shell racing bucket seat (bolstered base + tall curved backrest + headrest + struts)
    add(body, rbox(0.18, 0.028, 0.22, 0.008), M.alu, 0, 0.995, 0.66);
    add(body, rbox(0.32, 0.042, 0.37, 0.018), M.carb, 0, 1.018, 0.67, 0.05, 0, 0);
    add(body, rbox(0.28, 0.062, 0.35, 0.028), M.seat, 0, 1.044, 0.66, 0.05, 0, 0);
    for (const sx of [-1, 1]) {
      add(body, rbox(0.056, 0.072, 0.33, 0.024), M.seat, sx * 0.142, 1.055, 0.67, 0.05, 0, 0);
      add(body, rbox(0.024, 0.054, 0.30, 0.010), M.paint, sx * 0.164, 1.040, 0.68, 0.05, 0, 0);
      // Tall racing backrest side bolsters + painted outer trim
      add(body, rbox(0.058, 0.45, 0.095, 0.024), M.seat, sx * 0.140, 1.265, 0.842, 0.20, 0, 0);
      add(body, rbox(0.024, 0.41, 0.066, 0.010), M.paint, sx * 0.164, 1.265, 0.858, 0.20, 0, 0);
      // Harness slot bezels + twin billet rear support struts from tail cowl to seat shell
      add(body, rbox(0.052, 0.032, 0.054, 0.008), M.alu, sx * 0.058, 1.435, 0.902, 0.20, 0, 0);
      add(body, rbox(0.036, 0.018, 0.060, 0.004), M.black, sx * 0.058, 1.435, 0.902, 0.20, 0, 0);
      rod(body, V3(sx * 0.105, 0.71, 0.84), V3(sx * 0.105, 1.20, 0.885), 0.012, M.alu, 12);
    }
    // Continuous curved carbon back shell + lumbar/upper Alcantara cushion + integrated headrest
    add(body, rbox(0.32, 0.52, 0.048, 0.022), M.carb, 0, 1.265, 0.882, 0.20, 0, 0);
    add(body, rbox(0.26, 0.44, 0.050, 0.022), M.seat, 0, 1.268, 0.852, 0.20, 0, 0);
    add(body, rbox(0.31, 0.078, 0.088, 0.034), M.carb, 0, 1.032, 0.822, 0.12, 0, 0);
    add(body, rbox(0.22, 0.145, 0.074, 0.034), M.seat, 0, 1.545, 0.922, 0.16, 0, 0);
    add(body, rbox(0.23, 0.150, 0.042, 0.020), M.carb, 0, 1.545, 0.942, 0.16, 0, 0);
    add(body, new THREE.PlaneGeometry(0.062, 0.078), shieldMat, 0, 1.555, 0.965, 0.16, 0, 0, false);
    add(body, rbox(0.29, 0.076, 0.032, 0.014), M.black, 0, 0.685, 0.905);
    for (const sx of [-1, 1]) {
      add(body, new THREE.TorusGeometry(0.027, 0.0065, 8, 26), M.tail, sx * 0.084, 0.685, 0.922, 0, 0, 0, false);
      add(body, new THREE.CircleGeometry(0.015, 18), M.tail, sx * 0.084, 0.685, 0.923, 0, 0, 0, false);
    }

    // =========================================================================
    // 5. SOLID 3D WHEELS (NON-SEE-THROUGH BARRELS + STOCK STREET & OFF-ROAD PKG)
    //    Drag Slick / Road / Sand Paddle tyres are fitted automatically by HCDragWheels!
    // =========================================================================
    function buildWheel(g, R, W, rimR, isF) {
      const hW = W * 0.42;
      const rimPts = [
        new THREE.Vector2(rimR - 0.012, -hW), new THREE.Vector2(rimR + 0.008, -hW), new THREE.Vector2(rimR + 0.008, -hW + 0.016),
        new THREE.Vector2(rimR - 0.002, -hW + 0.022), new THREE.Vector2(rimR - 0.002, hW - 0.022), new THREE.Vector2(rimR + 0.008, hW - 0.016),
        new THREE.Vector2(rimR + 0.008, hW), new THREE.Vector2(rimR - 0.012, hW), new THREE.Vector2(rimR - 0.014, hW - 0.018),
        new THREE.Vector2(rimR - 0.018, 0), new THREE.Vector2(rimR - 0.014, -hW + 0.018), new THREE.Vector2(rimR - 0.012, -hW),
      ];
      add(g, new THREE.LatheGeometry(rimPts, 48).rotateZ(-Math.PI / 2), M.blackD);
      for (const sx of [-1, 1]) add(g, new THREE.TorusGeometry(rimR + 0.001, 0.0045, 8, 48).rotateY(Math.PI / 2), M.paint, sx * (hW + 0.002), 0, 0);
      add(g, cylX(0.052, 0.052, W * 0.84, 28), M.black);
      add(g, cylX(0.028, 0.028, W * 0.94, 22), M.alu);
      for (const sx of [-1, 1]) add(g, cylX(0.022, 0.018, 0.016, 6), M.paint, sx * (W * 0.44), 0, 0);
      for (let k = 0; k < 5; k++) {
        const A = k * Math.PI * 2 / 5;
        for (const f of [-1, 1]) {
          const xIn = f * (!isF ? W * 0.16 : 0.016), xOut = f * (!isF ? W * 0.30 : W * 0.18);
          rod(g, V3(xIn, Math.cos(A) * 0.044, Math.sin(A) * 0.044), V3(xOut, Math.cos(A + f * 0.21) * (rimR - 0.008), Math.sin(A + f * 0.21) * (rimR - 0.008)), !isF ? 0.013 : 0.010, M.matteBlk, 10);
        }
      }
      const discR = !isF ? 0.148 : 0.132, discX = !isF ? 0.180 : W * 0.42 + 0.016;
      add(g, cylX(discR, discR, 0.007, 40), M.alu, discX, 0, 0);
      add(g, cylX(discR * 0.60, discR * 0.60, 0.010, 28), M.black, discX, 0, 0);
      for (let b = 0; b < 8; b++) { const a = b * Math.PI / 4; add(g, cylX(0.006, 0.006, 0.013, 10), M.gold, discX, Math.cos(a) * discR * 0.62, Math.sin(a) * discR * 0.62); }
      if (!isF) {
        add(g, cylX(0.115, 0.115, 0.009, 36), M.gold, -0.186, 0, 0);
        add(g, cylX(0.068, 0.068, 0.013, 24), M.black, -0.186, 0, 0);
      }

      const makeCarcass = (pw, rScale) => {
        const rUse = R * (rScale || 1), halfW = W / 2, y0 = rimR + (rUse - rimR) * 0.24, pts = [];
        pts.push(new THREE.Vector2(rimR - 0.004, -halfW * 0.82));
        for (let k = 0; k <= 4; k++) pts.push(new THREE.Vector2(rimR + (y0 - rimR) * k / 4, -halfW * (0.84 + 0.16 * Math.sin(k / 4 * Math.PI / 2))));
        for (let k = 0; k <= 24; k++) { const a = (k / 24 - 0.5) * Math.PI; pts.push(new THREE.Vector2(y0 + (rUse - y0) * Math.pow(Math.max(0, Math.cos(a)), pw), Math.sin(a) * halfW)); }
        for (let k = 4; k >= 0; k--) pts.push(new THREE.Vector2(rimR + (y0 - rimR) * k / 4, halfW * (0.84 + 0.16 * Math.sin(k / 4 * Math.PI / 2))));
        pts.push(new THREE.Vector2(rimR - 0.004, halfW * 0.82));
        return new THREE.LatheGeometry(pts, 64).rotateZ(-Math.PI / 2);
      };

      // Stock street sport semi-slick
      const stockG = new THREE.Group(); g.add(stockG);
      add(stockG, makeCarcass(!isF ? 0.52 : 0.78, 1), M.rubber);
      for (const sx of [-1, 1]) {
        add(stockG, new THREE.TorusGeometry(R - 0.004, 0.004, 6, 52).rotateY(Math.PI / 2), M.groove, sx * W * 0.14, 0, 0, 0, 0, 0, false);
        add(stockG, new THREE.TorusGeometry(R - 0.011, 0.004, 6, 52).rotateY(Math.PI / 2), M.groove, sx * W * 0.30, 0, 0, 0, 0, 0, false);
      }

      // Off-road knobby package (contoured tapered motocross/Baja blocks aligned to exact crown normal)
      const pkgG = new THREE.Group(); pkgG.visible = false; g.add(pkgG);
      const pwK = !isF ? 0.56 : 0.78, rBase = R * 0.945, halfW = W / 2, y0K = rimR + (rBase - rimR) * 0.24;
      add(pkgG, makeCarcass(pwK, 0.945), M.rubber);
      const upK = (b) => y0K + (rBase - y0K) * Math.pow(Math.max(0, Math.cos(b)), pwK);
      const knGeos = [], Nkn = !isF ? 34 : 28;
      const rows = isF ? [[-0.60, -0.20, 0.20, 0.60], [-0.40, 0, 0.40]] : [[-0.72, -0.44, -0.15, 0.15, 0.44, 0.72], [-0.58, -0.29, 0, 0.29, 0.58]];
      const bw = isF ? 0.024 : 0.036, bh = 0.030, bd = isF ? 0.020 : 0.024;
      for (let k = 0; k < Nkn; k++) {
        for (const t of rows[k & 1]) {
          const b = t * Math.PI / 2, cb = Math.max(0.05, Math.cos(b)), sb = Math.sin(b);
          const r = upK(b) + 0.002;
          const dx = halfW * cb, dy = -(rBase - y0K) * pwK * Math.pow(cb, pwK - 1) * sb;
          const tiltZ = Math.atan2(dy, dx);
          const q = new THREE.BoxGeometry(bw, bh, bd);
          const p = q.attributes.position;
          for (let j = 0; j < p.count; j++) if (p.getY(j) > 0) { p.setX(j, p.getX(j) * 0.70); p.setZ(j, p.getZ(j) * 0.72); }
          q.computeVertexNormals();
          if (Math.abs(t) > 0.25) q.rotateY((t > 0 ? -1 : 1) * 0.20);
          q.rotateZ(tiltZ);
          q.translate(sb * halfW * 0.94, r, 0);
          q.rotateX((k / Nkn) * Math.PI * 2);
          knGeos.push(q);
        }
      }
      // Merge tapered knobby blocks into one clean BufferGeometry
      let nv = 0, ni = 0;
      for (const q of knGeos) { nv += q.attributes.position.count; ni += q.index ? q.index.count : q.attributes.position.count; }
      const P = new Float32Array(nv * 3), Nor = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni);
      let vo = 0, io = 0;
      for (const q of knGeos) {
        const c = q.attributes.position.count;
        P.set(q.attributes.position.array, vo * 3); Nor.set(q.attributes.normal.array, vo * 3);
        if (q.attributes.uv) U.set(q.attributes.uv.array, vo * 2);
        if (q.index) for (let j = 0; j < q.index.count; j++) I[io++] = q.index.array[j] + vo;
        else for (let j = 0; j < c; j++) I[io++] = j + vo;
        vo += c; q.dispose();
      }
      const knMerged = new THREE.BufferGeometry();
      knMerged.setAttribute('position', new THREE.BufferAttribute(P, 3));
      knMerged.setAttribute('normal', new THREE.BufferAttribute(Nor, 3));
      knMerged.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      knMerged.setIndex(new THREE.BufferAttribute(I, 1));
      add(pkgG, knMerged, M.rubber);
      return { stock: [stockG], pkg: [pkgG] };
    }

    const wheels = [];
    for (let i = 0; i < 4; i++) {
      const F = i < 2, left = (i & 1) === 0, side = left ? -1 : 1;
      const corner = new THREE.Group(); corner.position.set(side * 0.01, (F ? RF : RR) - cgH, F ? -opts.cgToFront : opts.cgToRear); rootG.add(corner);
      const flip = new THREE.Group(); corner.add(flip);
      const spin = new THREE.Group(); spin.position.x = -side * 0.01; flip.add(spin);
      const T = left ? buildWheel(spin, F ? RF : RR, F ? WF : WR, F ? 0.145 : 0.185, F) : { stock: [], pkg: [] };
      wheels.push({ corner, flip, spin, left: false, front: F, side, stock: T.stock, pkg: T.pkg });
    }

    // Live Ferrari TFT cluster drawing
    function drawCluster(t) {
      const w = cv.width, h = cv.height, r = clamp(t.rpm / (t.redline || 9500), 0, 1.08), gear = t.gear.replace(/^[DM](?=\d)/, '') || 'N';
      cg.fillStyle = '#090b10'; cg.fillRect(0, 0, w, h);
      const nBars = 14;
      for (let k = 0; k < nBars; k++) {
        cg.fillStyle = r > (k + 0.5) / nBars ? (k < 8 ? '#22e060' : k < 11 ? '#f2c818' : '#ff2222') : '#1c2028';
        cg.fillRect(10 + k * 17, 10, 13, 18);
      }
      cg.fillStyle = '#ffffff'; cg.font = 'bold 54px monospace'; cg.textAlign = 'left'; cg.textBaseline = 'middle';
      cg.fillText(String(Math.round(t.speedMph)), 14, 72);
      cg.fillStyle = '#9aa4b2'; cg.font = 'bold 18px sans-serif'; cg.fillText('MPH', 132, 76);
      cg.fillStyle = '#ff3838'; cg.font = 'bold 34px monospace'; cg.textAlign = 'right'; cg.fillText(gear, w - 16, 72);
      cg.fillStyle = '#ff5244'; cg.font = 'bold 18px monospace'; cg.textAlign = 'left'; cg.fillText(Math.round(t.rpm) + ' RPM · V12', 14, 112);
      cTex.needsUpdate = true;
    }

    // Per-frame front steering + suspension articulation
    const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
    const AX = atF(V3(0, RF, zF)), UP = V3(0, 1, 0);
    const eye = toRoot(V3(0, 1.54, 0.36));
    function afterWheels() {
      _q.setFromAxisAngle(forkDir, Math.atan(Math.tan(wheels[0].corner.rotation.y) / Math.cos(RAKE)));
      front.quaternion.copy(_q);
      const dF = wheels[0].corner.position.y - (RF - cgH), dR = wheels[2].corner.position.y - (RR - cgH);
      slide.position.set(0, dF, dF * Math.tan(RAKE));
      swing.rotation.x = -(Math.asin(clamp((RR - pivot.y + dR) / swLen, -1, 1)) - swAng);
      for (const s of shocks) {
        _a.copy(s.lo).applyQuaternion(swing.quaternion).add(pivot);
        s.G.position.copy(_a);
        s.G.quaternion.setFromUnitVectors(UP, _b.copy(s.hi).sub(_a).normalize());
        s.top.position.y = _a.distanceTo(s.hi) - s.l;
      }
      _a.copy(AX).add(_b.set(0, dF, dF * Math.tan(RAKE)));
      _b.copy(_a).applyQuaternion(_q).sub(_a);
      _b.z += dF * Math.tan(RAKE);
      for (const w of [wheels[0], wheels[1]]) { w.corner.quaternion.copy(_q); w.corner.position.add(_b); }
    }
    for (const s of shocks) {
      _a.copy(s.lo).add(pivot); s.G.position.copy(_a);
      s.G.quaternion.setFromUnitVectors(UP, _b.copy(s.hi).sub(_a).normalize());
      s.top.position.y = _a.distanceTo(s.hi) - s.l;
    }

    const SW = new THREE.Group();
    const noop = () => {};
    return {
      root: rootG, model, exterior: model, interior: model, wheels, steerWheel: SW, eye, exhaustTips: tips, materials: M, headlights: spots, tailLens: [], mirrors: [], hugged: true,
      setPaint(name) { const c = PAINTS[name]; if (c !== undefined) M.paint.color.setHex(c); },
      setLights(o) {
        M.tail.emissiveIntensity = o.brake ? 4.0 : (o.headlights ? 1.8 : 0.5);
        M.head.emissiveIntensity = o.headlights ? 3.8 : 1.4;
        M.amber.emissiveIntensity = o.headlights ? 3.2 : 1.2;
        M.halo.emissiveIntensity = o.headlights ? 3.5 : 1.6;
        for (const s of spots) { s.visible = !!o.headlights; s.intensity = o.headlights ? 180 : 0; }
      },
      setInteriorVisible: noop,
      setTires(f, r) {
        const T = (root.HCVehicle && root.HCVehicle.TIRES) || {};
        for (const w of wheels) {
          const n = w.front ? f : r, on = n === 'ccKnob', r0 = w.front ? RF : RR;
          for (const m of w.stock) m.visible = !on;
          for (const m of w.pkg) m.visible = on;
          w.spin.scale.setScalar(((T[n] && T[n].radius) || r0) / r0);
        }
      },
      setTransmission: noop, drawCluster, drawScreen: noop, setChute: noop, afterWheels, setRider: noop, variant: 'bike', cls: 'v12scooter',
    };
  }
  root.HCV12Scooter = { build };
})(typeof self !== 'undefined' ? self : this);
