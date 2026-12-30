/* Draw call batching for the other cars (players online and the computer's). A car model is some 200 little meshes, each
   its own draw call; with a field of them that's what the frame goes on. Here the ones that never move by themselves are
   merged, one mesh per material, on the body and on each wheel. What moves, lights up or gets shown and hidden is found by
   trying it (exercise: a list of things to do to the model) and left as it is, and so is glass - but parts that move as one (all
   there is on a motorcycle's fork, on a swingarm) are merged with each other, on whatever it is that moves. The parts merged stay where
   they are, on a layer nothing draws, so the model's own code goes on working. */
(function () {
  'use strict';
  const OFF = 30;                // (the layer no camera looks at)
  // (what a car's fixed parts throw their shadow with, and lie in the depth pass as: all of them in one mesh whatever they're
  // made of. Never drawn itself - its material only shows while the shadow map's being made)
  let SHADE = null;
  const shade = (THREE, side) => (SHADE = SHADE || [0, 1, 2].map((s) => new THREE.MeshBasicMaterial({ visible: false, side: s })))[side];
  function hook(renderer) { const sm = renderer.shadowMap, was = sm.render; sm.render = function () { if (SHADE) for (const m of SHADE) m.visible = true; const lg = window.HCLog; if (lg) lg.lap('drawing, scene'); try { return was.apply(this, arguments); } finally { if (lg) lg.lap('drawing, shadows'); if (SHADE) for (const m of SHADE) m.visible = false; } }; }
  // one mesh of nothing but positions out of L [{ g: geometry, m: where it goes (none: where it is) }]
  function shadeMesh(THREE, L, side, cast) {
    let nv = 0, ni = 0; for (const { g } of L) { const c = g.attributes.position.count; nv += c; ni += g.index ? g.index.count : c; }
    const pos = new Float32Array(nv * 3), idx = new Uint32Array(ni), v = new THREE.Vector3(); let at = 0, ii = 0;
    for (const { g, m } of L) {
      const p = g.attributes.position, n = g.index ? g.index.count : p.count, i0 = ii;
      if (m) for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos[(at + i) * 3] = v.x; pos[(at + i) * 3 + 1] = v.y; pos[(at + i) * 3 + 2] = v.z; } else pos.set(p.array, at * 3);
      for (let i = 0; i < n; i++) idx[ii++] = at + (g.index ? g.index.getX(i) : i);
      if (m && m.determinant() < 0) for (let i = i0; i + 2 < ii; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
      at += p.count;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, shade(THREE, side)); mesh.castShadow = cast; mesh.matrixAutoUpdate = false; mesh.userData.batch = { shade: true, cast }; return mesh;
  }
  const shadeable = (mt) => !mt.alphaTest && !mt.alphaMap && mt.shadowSide == null && mt.depthWrite && mt.colorWrite && mt.visible;
  // Your own car: drawn as it is, every part by itself, but its shadow and its place in the depth pass come from its fixed parts
  // in one mesh each. What's fixed is found out by watching it: learn() a few times, then build(); check() now and again
  // finds anything that's moved or been swapped since and gives it its own shadow back (true: so much that it wants doing again)
  function own(THREE, model) {
    const root = model.root, anchors = new Set([root]), M4 = THREE.Matrix4, moves = new Set(), t = new M4();
    for (const w of model.wheels || []) if (w) { if (w.corner) anchors.add(w.corner); if (w.spin) anchors.add(w.spin); }
    const all = []; root.traverse((o) => {
      const g = o.geometry, m = o.material; if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || anchors.has(o) || !g || !m || Array.isArray(m) || m.transparent || m.isShaderMaterial || !g.attributes.position || g.attributes.position.isInterleavedBufferAttribute || o.customDepthMaterial || g.drawRange.start || g.drawRange.count !== Infinity || !shadeable(m)) return;
      let p = o.parent; while (p && !anchors.has(p)) p = p.parent; if (p) all.push({ o, a: p, m: new M4(), v: false, cast: o.castShadow });
    });
    const shown = (o) => { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; };
    const each = (f) => { const inv = new Map(); for (const a of anchors) inv.set(a, new M4().copy(a.matrixWorld).invert()); for (const e of all) f(e, t.multiplyMatrices(inv.get(e.a), e.o.matrixWorld), shown(e.o)); };
    const same = (a, b) => { for (let i = 0; i < 16; i++) if (Math.abs(a.elements[i] - b.elements[i]) > 2e-3) return false; return true; };
    const out = { on: false, built: false, shade: [], parts: [], all }; let first = true;
    out.learn = () => { root.updateMatrixWorld(); each((e, m, v) => { if (!first && (v !== e.v || !same(m, e.m))) moves.add(e); e.m.copy(m); e.v = v; }); first = false; };
    out.build = () => {
      const S = new Map(); for (const e of all) if (e.v && !moves.has(e)) { const side = sideOf(e.o.material), k = e.a.uuid + side + e.cast; (S.get(k) || S.set(k, { a: e.a, side, cast: e.cast, L: [] }).get(k)).L.push(e); }
      for (const { a, side, cast, L } of S.values()) { if (L.length < 2) continue; const m = shadeMesh(THREE, L.map((e) => ({ g: e.o.geometry, m: e.m })), side, cast); a.add(m); out.shade.push(m); out.parts.push(...L); }
      out.built = true; out.use(true);
    };
    out.use = (on) => { if (on === out.on) return false; out.on = on; for (const m of out.shade) { m.visible = on; m.castShadow = on && m.userData.batch.cast; } for (const e of out.parts) { e.o.userData.shaded = on; e.o.castShadow = e.cast && !on; } return true; };
    out.check = () => {
      root.updateMatrixWorld(); const odd = new Set(); let seen = 0;
      // (moved: left out from now on. Shown or hidden - other tyres, another view: only noted, and done again if there's much of it)
      each((e, m, v) => { if (v !== e.v) { odd.add(e); e.v = v; e.m.copy(m); seen++; } else if (v && !same(m, e.m)) { odd.add(e); moves.add(e); } }); if (!odd.size) return false;
      const P = out.parts.filter((e) => odd.has(e)); // (a merged part that's gone or moved is still in the merged shape, and so in its shadow: made again. One that keeps on
      // coming and going is left out of it)
      for (const e of P) if ((e.flips = (e.flips || 0) + 1) > 2) moves.add(e);
      if (seen > 8 || P.length) { out.undo(); out.build(); return true; } return false;
    };
    out.undo = () => { out.use(false); for (const m of out.shade) { m.parent.remove(m); m.geometry.dispose(); } out.shade = []; out.parts = []; out.built = false; };
    return out;
  }
  // A little way off nobody sees the grain on a bracket: there, everything on a car that's plain - one color, no pictures on
  // it, not lit up, not lacquered - is one mesh, with each part's color, roughness and metalness laid on its points
  const plainMat = (THREE, m) => {
    if (!m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.transparent || m.alphaTest || m.flatShading || m.vertexColors || m.wireframe || !m.visible || !m.depthWrite || !m.colorWrite || m.side === THREE.BackSide || m.emissive.getHex() || m.toneMapped === false || m.polygonOffset || m.opacity < 1) return false;
    for (const k in m) if (/[mM]ap$/.test(k) && m[k]) return false;
    return m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile || /^(nmap(\|hollow)?)?(\|dirt)?$/.test(m.customProgramCacheKey());
  };
  const LITES = new WeakMap(), ALL = {};
  function liteMat(THREE, side, env, dirt) {
    const LITE = LITES.get(dirt || ALL) || LITES.set(dirt || ALL, new Map()).get(dirt || ALL), k = side + '|' + env; if (LITE.has(k)) return LITE.get(k);
    const m = new THREE.MeshStandardMaterial({ side, roughness: 1, metalness: 1, envMapIntensity: env }); if (side === THREE.DoubleSide) m.shadowSide = THREE.BackSide;
    m.onBeforeCompile = (s) => {
      s.vertexShader = 'attribute vec4 aCol;\nattribute vec4 aRm;\nvarying vec3 vLc;\nvarying vec3 vLr;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLc = aCol.rgb * aCol.rgb; vLr = aRm.rgb;');
      s.fragmentShader = 'varying vec3 vLc;\nvarying vec3 vLr;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= vLc;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor *= vLr.x;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor *= vLr.y;' + (side === THREE.DoubleSide ? '\n  bool hcBore = !gl_FrontFacing && vLr.z > 0.5; if (hcBore) { diffuseColor.rgb = diffuseColor.rgb * 0.1 + 0.004; roughnessFactor = 0.92; metalnessFactor *= 0.15; }' : ''));
      if (side === THREE.DoubleSide) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if (hcBore) outgoingLight *= 0.3;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'hclite' + side; m.userData.hcLite = true; if (dirt && window.HCDirt) window.HCDirt.lay(THREE, m, dirt, 1); LITE.set(k, m); return m;
  }
  function liteMesh(THREE, L, side, env, dirt) {
    L.sort((a, b) => b.r - a.r); let nv = 0, ni = 0; for (const { o } of L) { const g = o.geometry, c = g.attributes.position.count; nv += c; ni += g.index ? g.index.count : c; }
    const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), R = new Uint8Array(nv * 4), idx = new Uint32Array(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3(), q = (x) => Math.round(255 * Math.min(1, Math.max(0, x))); let at = 0, ii = 0, far = 0;
    for (const { o, m, r } of L) {
      const g = o.geometry, p = g.attributes.position, h = g.attributes.normal, c = p.count, t = o.material, col = [q(Math.sqrt(t.color.r)), q(Math.sqrt(t.color.g)), q(Math.sqrt(t.color.b))], rm = [q(t.roughness), q(t.metalness), t.userData.hollow ? 255 : 0], i0 = ii; nm.getNormalMatrix(m);
      for (let i = 0; i < c; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m); P[(at + i) * 3] = v.x; P[(at + i) * 3 + 1] = v.y; P[(at + i) * 3 + 2] = v.z;
        v.fromBufferAttribute(h, i).applyMatrix3(nm).normalize(); const k = (at + i) * 4; N[k] = Math.round(v.x * 127); N[k + 1] = Math.round(v.y * 127); N[k + 2] = Math.round(v.z * 127); for (let j = 0; j < 3; j++) { C[k + j] = col[j]; R[k + j] = rm[j]; }
      }
      const n = g.index ? g.index.count : c; for (let i = 0; i < n; i++) idx[ii++] = at + (g.index ? g.index.getX(i) : i);
      if (m.determinant() < 0) for (let i = i0; i + 2 < ii; i += 3) { const x = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = x; }
      at += c; if (r > 0.16) far = ii;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); geo.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true)); geo.setAttribute('aRm', new THREE.BufferAttribute(R, 4, true));
    geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, liteMat(THREE, side, env, dirt)); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.userData.batch = { far, lite: true }; mesh.userData.shaded = true; return mesh;
  }
  // (hollow metal - hollow.js - is only drawn on its inside too for the eye: its shadow's the same as ever)
  const sideOf = (m) => (m.userData.hollow ? 0 : m.side);
  // opt (your own car): { lite: false - it's never far off; apart: a Set of parts to leave as they are, found out the hard way }
  function make(THREE, model, exercise, opt) {
    const root = model.root, anchors = new Set([root]), M4 = THREE.Matrix4;
    for (const w of model.wheels || []) if (w) { if (w.corner) anchors.add(w.corner); if (w.spin) anchors.add(w.spin); }
    const anchorOf = (o) => { let p = o.parent; while (p && !anchors.has(p)) p = p.parent; return p; };
    const plain = (o) => {
      const g = o.geometry, m = o.material;
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || anchors.has(o) || o.children.length || !g || !m || Array.isArray(m) || m.transparent || (opt && opt.apart && opt.apart.has(o)) || o.renderOrder || !o.layers.isEnabled(0) || o.customDepthMaterial) return false;
      if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || g.isInstancedBufferGeometry || Object.keys(g.morphAttributes || {}).length || g.drawRange.start || g.drawRange.count !== Infinity) return false;
      for (const k in g.attributes) if (g.attributes[k].isInterleavedBufferAttribute || k === 'tangent') return false;
      return !!g.attributes.position && !!g.attributes.normal;
    };
    const all = []; root.traverse((o) => { if (plain(o)) { const a = anchorOf(o); if (a) all.push({ o, a }); } });
    const shown = (o) => { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; };
    const look = () => { root.updateMatrixWorld(true); const inv = new Map(); for (const a of anchors) inv.set(a, new M4().copy(a.matrixWorld).invert()); return all.map((e) => ({ m: new M4().multiplyMatrices(inv.get(e.a), e.o.matrixWorld), v: shown(e.o), mat: e.o.material })); };
    const base = look(), moves = new Set(), swaps = new Set();
    // (and every group on the way down to a part: where it sits on the one it's in, and whether that ever changes)
    const links = new Map(); for (const { o, a } of all) for (let p = o; p !== a; p = p.parent) if (!links.has(p)) links.set(p, { m: p.matrix.clone(), v: p.visible, moves: false, hides: !p.visible });
    const differ = (now) => {
      now.forEach((n, i) => { const b = base[i]; if (n.mat !== b.mat) swaps.add(i); if (n.v !== b.v || n.mat !== b.mat || n.m.elements.some((x, k) => Math.abs(x - b.m.elements[k]) > 1e-3)) moves.add(i); });
      for (const [p, l] of links) { if (p.visible !== l.v) l.hides = true; if (!l.moves && p.matrix.elements.some((x, k) => Math.abs(x - l.m.elements[k]) > 1e-3)) l.moves = true; }
    };
    for (const f of exercise || []) { try { f(); } catch (e) { continue; } differ(look()); }
    // one that moves, but only because something it's fixed to does: fixed to that, then
    const rides = new Set();
    for (const i of moves) {
      if (swaps.has(i)) continue; const e = all[i], m = new M4(); let p = e.o; while (p !== e.a && !links.get(p).moves && !links.get(p).hides) { m.premultiply(links.get(p).m); p = p.parent; }
      if (p === e.o || p === e.a || !links.get(p).moves) continue; e.a = p; base[i].m = m; base[i].v = true; rides.add(p); moves.delete(i);
    }
    // ---- grouped by where they're fixed, what they're made of and what their geometry has
    const sets = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
    all.forEach((e, i) => {
      if (moves.has(i) || !base[i].v) return;
      const g = e.o.geometry, key = [e.a.uuid, e.o.material.uuid, e.o.castShadow, e.o.receiveShadow, Object.keys(g.attributes).sort().map((k) => k + g.attributes[k].itemSize)].join('|');
      if (!g.boundingSphere) g.computeBoundingSphere();
      (sets.get(key) || sets.set(key, []).get(key)).push({ o: e.o, a: e.a, m: base[i].m, r: g.boundingSphere.radius * base[i].m.getMaxScaleOnAxis() });
    });
    const out = { meshes: [], hid: [], moves: moves.size, rides: rides.size, shade: [] }, casts = new Map(), fixed = [];
    // (the plain ones, for a little way off: by where they're fixed. In place of the merged ones below and of the odd ones out)
    const lite = new Map(), odd = []; out.lite = []; out.near = [];
    for (const S of sets.values()) {
      const mt = S[0].o.material, one = S.length < 2; if (one && shadeable(mt)) odd.push(S[0]);
      if ((opt && opt.lite === false) || !plainMat(THREE, mt)) continue; const k = S[0].a.uuid + '|' + mt.side + '|' + mt.envMapIntensity, G = lite.get(k) || lite.set(k, { a: S[0].a, side: mt.side, env: mt.envMapIntensity, sets: new Set(), L: [] }).get(k);
      G.sets.add(S); G.L.push(...S); S.lite = G;
    }
    for (const G of lite.values()) { if (G.sets.size < 2) { for (const S of G.sets) S.lite = null; continue; } const m = liteMesh(THREE, G.L, G.side, G.env, model.dirt); G.a.add(m); out.lite.push(m); G.mesh = m; for (const S of G.sets) if (S.length < 2) out.near.push(S[0].o); }
    for (const S of sets.values()) {
      if (S.length < 2) continue;
      S.sort((a, b) => b.r - a.r);                // (biggest first: far off, only the first so many of them are drawn)
      const G0 = S[0].o.geometry, names = Object.keys(G0.attributes); let nv = 0, ni = 0;
      for (const e of S) { const g = e.o.geometry, c = g.attributes.position.count; nv += c; ni += g.index ? g.index.count : c; }
      const arr = {}, idx = new Uint32Array(ni), geo = new THREE.BufferGeometry(); for (const k of names) arr[k] = new Float32Array(nv * G0.attributes[k].itemSize);
      let at = 0, ii = 0, far = 0;
      for (const e of S) {
        const g = e.o.geometry, c = g.attributes.position.count, flip = e.m.determinant() < 0, i0 = ii; nm.getNormalMatrix(e.m);
        for (const k of names) {
          const s = g.attributes[k], n = s.itemSize, d = arr[k];
          for (let i = 0; i < c; i++) {
            if (k === 'position' || k === 'normal') { v.fromBufferAttribute(s, i); if (k === 'position') v.applyMatrix4(e.m); else v.applyMatrix3(nm).normalize(); d[(at + i) * 3] = v.x; d[(at + i) * 3 + 1] = v.y; d[(at + i) * 3 + 2] = v.z; }
            else for (let q = 0; q < n; q++) d[(at + i) * n + q] = s.getComponent ? s.getComponent(i, q) : s.array[i * n + q];
          }
        }
        const m = g.index ? g.index.count : c; for (let i = 0; i < m; i++) idx[ii++] = at + (g.index ? g.index.getX(i) : i);
        if (flip) for (let i = i0; i + 2 < ii; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }       // (a mirrored part: its faces the right way out)
        at += c; if (e.r > 0.16) far = ii;
      }
      for (const k of names) geo.setAttribute(k, new THREE.BufferAttribute(arr[k], G0.attributes[k].itemSize));
      geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, S[0].o.material); mesh.castShadow = S[0].o.castShadow; mesh.receiveShadow = S[0].o.receiveShadow; mesh.matrixAutoUpdate = false; mesh.userData.batch = { far, all: ni, cast: mesh.castShadow, near: !!S.lite, rides: rides.has(S[0].a) };
      S[0].a.add(mesh); out.meshes.push(mesh);
      const mt = mesh.material; if (shadeable(mt)) { const k = S[0].a.uuid + sideOf(mt) + mesh.castShadow; (casts.get(k) || casts.set(k, { a: S[0].a, side: sideOf(mt), cast: mesh.castShadow, L: [] }).get(k)).L.push(mesh); }
      for (const e of S) { e.o.layers.set(OFF); e.o.matrixWorldAutoUpdate = false; out.hid.push(e.o); fixed.push({ o: e.o, a: e.a, m: e.m, mat: e.o.material }); }
    }
    // (an odd one out that's fixed as well throws its shadow with the rest)
    out.odd = []; for (const e of odd) { const o = e.o, C = casts.get(e.a.uuid + sideOf(o.material) + o.castShadow); if (C) { (C.odd = C.odd || []).push(e); out.odd.push({ o, c: o.castShadow }); } }
    for (const { a, side, cast, L, odd: O } of casts.values()) {
      for (const m of L) { m.castShadow = false; m.userData.batch.cast = false; m.userData.shaded = true; }
      const mesh = shadeMesh(THREE, L.map((m) => ({ g: m.geometry })).concat((O || []).map((e) => ({ g: e.o.geometry, m: e.m }))), side, cast); mesh.userData.batch.rides = rides.has(a); a.add(mesh); out.shade.push(mesh);
    }
    for (const e of out.odd) { e.o.castShadow = false; e.o.userData.shaded = true; }
    // (a plain one with something in it that no merged mesh stands in for - a wheel already made one mesh to a material, a motorcycle's or
    // a tractor's - goes in the depth pass itself: left out, the motion blur took the wheel for road and smeared it)
    { const stood = new Set(out.odd.map((e) => e.o)); for (const G of lite.values()) if (G.mesh) for (const S of G.sets) if (S.length < 2 ? !stood.has(S[0].o) : !shadeable(S[0].o.material)) { G.mesh.userData.shaded = false; break; } }
    // the rest of it, for a car a long way off: the small bits left over
    out.loose = []; const gone = new Set(out.hid), sc = new THREE.Vector3(); root.traverse((o) => { if (!o.isMesh || gone.has(o) || o.userData.batch || o.isInstancedMesh || !o.geometry || !o.geometry.attributes.position) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o.getWorldScale(sc); out.loose.push({ o, r: o.geometry.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z), c: o.castShadow }); });
    // (the merged parts are taken off their parents' lists of children too, though they still know whose they are: three.js goes
    // through everything on those lists some four times a frame, and with a field of cars most of it was these)
    const kids = new Map(), un = new Set(out.hid);
    const away = () => { for (const o of out.hid) if (!kids.has(o.parent)) kids.set(o.parent, o.parent.children); for (const [p, L] of kids) p.children = L.filter((c) => !un.has(c)); }; away();
    const back = () => { for (const [p, L] of kids) { const now = p.children, had = new Set(L), is = new Set(now); p.children = L.filter((c) => is.has(c) || (un.has(c) && c.parent === p)).concat(now.filter((c) => !had.has(c))); } kids.clear(); };
    out.level = -1;
    const oddOnes = new Set(out.odd.map((e) => e.o)), nearOnes = new Set(out.near);
    // 0: all of it; 1: the plain parts in one, the bits that move throw no shadow; 2: no shadow at all; 3: none of the small parts either
    out.detail = (n) => {
      if (n === out.level) return; out.level = n;
      for (const m of out.meshes) { const u = m.userData.batch; m.castShadow = u.cast && n < (u.rides ? 1 : 2); m.geometry.setDrawRange(0, n > 2 ? u.far : Infinity); m.visible = !(n && u.near) && (n < 3 || u.far > 0); }
      for (const m of out.lite) { const u = m.userData.batch; m.visible = n > 0 && (n < 3 || u.far > 0); m.geometry.setDrawRange(0, n > 2 ? u.far : Infinity); }
      for (const m of out.shade) m.castShadow = n < (m.userData.batch.rides ? 1 : 2) && m.userData.batch.cast;
      for (const e of out.loose) { if (!oddOnes.has(e.o)) { e.o.castShadow = e.c && !n && e.r > 0.14; e.o.userData.shaded = n > 0 && e.r < (n > 1 ? 0.2 : 0.12); } e.o.layers.set((n > 2 && e.r < 0.16) || (n && nearOnes.has(e.o)) ? OFF : 0); }
    };
    // its parts by themselves again for a while, or merged again (your own car: from the driver's seat, in the menu). true: changed
    let using = true;
    out.use = (on) => {
      if (on === using) return false; using = on; if (on) away(); else back();
      for (const o of out.hid) { o.layers.set(on ? OFF : 0); o.matrixWorldAutoUpdate = !on; } for (const m of out.meshes) m.visible = on; for (const m of out.shade) { m.visible = on; m.castShadow = on && m.userData.batch.cast; }
      for (const e of out.odd) { e.o.castShadow = e.c && !on; e.o.userData.shaded = on; } return true;
    };
    // is everything that's been merged still where it was, and as it was? The next n parts of them at a time. The one that isn't, or null
    let at = 0; const c4 = new M4();
    out.check = (n) => {
      for (n = Math.min(n, fixed.length); n > 0 && using; n--) {
        const e = fixed[at = (at + 1) % fixed.length], o = e.o; o.updateMatrix(); c4.copy(o.matrix); let see = o.visible, p = o.parent;
        for (; p && p !== e.a; p = p.parent) { c4.premultiply(p.matrix); see = see && p.visible; } if (!rides.has(e.a)) for (; p && p !== root; p = p.parent) see = see && p.visible;
        if (!p || !see || o.material !== e.mat || c4.elements.some((x, i) => Math.abs(x - e.m.elements[i]) > 2e-3)) return o;
      }
      return null;
    };
    // back to how it was (new paint can mean new materials)
    out.undo = () => { back(); if (!opt) { out.detail(0); for (const e of out.loose) if (!oddOnes.has(e.o)) e.o.castShadow = e.c; } for (const e of out.odd) { e.o.castShadow = e.c; e.o.userData.shaded = false; } for (const m of out.meshes.concat(out.shade, out.lite)) { m.parent.remove(m); m.geometry.dispose(); } for (const o of out.hid) { o.layers.set(0); o.matrixWorldAutoUpdate = true; } out.meshes = []; out.shade = []; out.lite = []; out.hid = []; };
    return out;
  }
  const api = { make, own, hook };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.HCBatch = api;
})();
