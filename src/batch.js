/* Draw call batching for the other cars (players online and the computer's). A car model is some 200 little meshes, each
   its own draw call; with a field of them that's what the frame goes on. Here the ones that never move by themselves are
   merged, one mesh per material, on the body and on each wheel. What moves, lights up or gets shown and hidden is found by
   trying it (exercise: a list of things to do to the model) and left as it is, and so is glass. The parts merged stay where
   they are, on a layer nothing draws, so the model's own code goes on working. */
(function () {
  'use strict';
  const OFF = 30;                // (the layer no camera looks at)
  // (what a car's fixed parts throw their shadow with, and lie in the depth pass as: all of them in one mesh whatever they're
  // made of. Never drawn itself - its material only shows while the shadow map's being made)
  let SHADE = null;
  const shade = (THREE, side) => (SHADE = SHADE || [0, 1, 2].map((s) => new THREE.MeshBasicMaterial({ visible: false, side: s })))[side];
  function hook(renderer) { const sm = renderer.shadowMap, was = sm.render; sm.render = function () { if (SHADE) for (const m of SHADE) m.visible = true; try { return was.apply(this, arguments); } finally { if (SHADE) for (const m of SHADE) m.visible = false; } }; }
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
      const P = out.parts.filter((e) => odd.has(e)); if (seen > 8) { out.undo(); out.build(); return true; }
      for (const e of P) { e.o.userData.shaded = false; e.o.castShadow = e.cast; } if (P.length) out.parts = out.parts.filter((e) => !odd.has(e)); return false;
    };
    out.undo = () => { out.use(false); for (const m of out.shade) { m.parent.remove(m); m.geometry.dispose(); } out.shade = []; out.parts = []; out.built = false; };
    return out;
  }
  // (hollow metal - hollow.js - is only drawn on its inside too for the eye: its shadow's the same as ever)
  const sideOf = (m) => (m.userData.hollow ? 0 : m.side);
  function make(THREE, model, exercise) {
    const root = model.root, anchors = new Set([root]), M4 = THREE.Matrix4;
    for (const w of model.wheels || []) if (w) { if (w.corner) anchors.add(w.corner); if (w.spin) anchors.add(w.spin); }
    const anchorOf = (o) => { let p = o.parent; while (p && !anchors.has(p)) p = p.parent; return p; };
    const plain = (o) => {
      const g = o.geometry, m = o.material;
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || anchors.has(o) || o.children.length || !g || !m || Array.isArray(m) || m.transparent || o.renderOrder || !o.layers.isEnabled(0) || o.customDepthMaterial) return false;
      if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || g.isInstancedBufferGeometry || Object.keys(g.morphAttributes || {}).length || g.drawRange.start || g.drawRange.count !== Infinity) return false;
      for (const k in g.attributes) if (g.attributes[k].isInterleavedBufferAttribute || k === 'tangent') return false;
      return !!g.attributes.position && !!g.attributes.normal;
    };
    const all = []; root.traverse((o) => { if (plain(o)) { const a = anchorOf(o); if (a) all.push({ o, a }); } });
    const shown = (o) => { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; };
    const look = () => { root.updateMatrixWorld(true); const inv = new Map(); for (const a of anchors) inv.set(a, new M4().copy(a.matrixWorld).invert()); return all.map((e) => ({ m: new M4().multiplyMatrices(inv.get(e.a), e.o.matrixWorld), v: shown(e.o), mat: e.o.material })); };
    const base = look(), moves = new Set();
    const differ = (now) => now.forEach((n, i) => { const b = base[i]; if (n.v !== b.v || n.mat !== b.mat || n.m.elements.some((x, k) => Math.abs(x - b.m.elements[k]) > 1e-3)) moves.add(i); });
    for (const f of exercise || []) { try { f(); } catch (e) { continue; } differ(look()); }
    // ---- grouped by where they're fixed, what they're made of and what their geometry has
    const sets = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
    all.forEach((e, i) => {
      if (moves.has(i) || !base[i].v) return;
      const g = e.o.geometry, key = [e.a.uuid, e.o.material.uuid, e.o.castShadow, e.o.receiveShadow, Object.keys(g.attributes).sort().map((k) => k + g.attributes[k].itemSize)].join('|');
      if (!g.boundingSphere) g.computeBoundingSphere();
      (sets.get(key) || sets.set(key, []).get(key)).push({ o: e.o, a: e.a, m: base[i].m, r: g.boundingSphere.radius * base[i].m.getMaxScaleOnAxis() });
    });
    const out = { meshes: [], hid: [], moves: moves.size, shade: [] }, casts = new Map();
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
      const mesh = new THREE.Mesh(geo, S[0].o.material); mesh.castShadow = S[0].o.castShadow; mesh.receiveShadow = S[0].o.receiveShadow; mesh.matrixAutoUpdate = false; mesh.userData.batch = { far, all: ni, cast: mesh.castShadow };
      S[0].a.add(mesh); out.meshes.push(mesh);
      const mt = mesh.material; if (shadeable(mt)) { const k = S[0].a.uuid + sideOf(mt) + mesh.castShadow; (casts.get(k) || casts.set(k, { a: S[0].a, side: sideOf(mt), cast: mesh.castShadow, L: [] }).get(k)).L.push(mesh); }
      for (const e of S) { e.o.layers.set(OFF); e.o.matrixWorldAutoUpdate = false; out.hid.push(e.o); }
    }
    for (const { a, side, cast, L } of casts.values()) {
      for (const m of L) { m.castShadow = false; m.userData.batch.cast = false; m.userData.shaded = true; }
      const mesh = shadeMesh(THREE, L.map((m) => ({ g: m.geometry })), side, cast); a.add(mesh); out.shade.push(mesh);
    }
    // the rest of it, for a car a long way off: the small bits left over
    out.loose = []; const gone = new Set(out.hid), sc = new THREE.Vector3(); root.traverse((o) => { if (!o.isMesh || gone.has(o) || o.userData.batch || o.isInstancedMesh || !o.geometry || !o.geometry.attributes.position) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o.getWorldScale(sc); out.loose.push({ o, r: o.geometry.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z), c: o.castShadow }); });
    out.level = -1;
    // 0: all of it; 1: the bits that move throw no shadow; 2: no shadow at all; 3: none of the small parts either
    out.detail = (n) => {
      if (n === out.level) return; out.level = n;
      for (const m of out.meshes) { const u = m.userData.batch; m.castShadow = u.cast && n < 2; m.geometry.setDrawRange(0, n > 2 ? u.far : Infinity); m.visible = n < 3 || u.far > 0; }
      for (const m of out.shade) m.castShadow = n < 2 && m.userData.batch.cast;
      for (const e of out.loose) { e.o.castShadow = e.c && !n && e.r > 0.14; e.o.userData.shaded = n > 0 && e.r < 0.3; e.o.layers.set(n > 2 && e.r < 0.16 ? OFF : 0); }
    };
    // back to how it was (new paint can mean new materials)
    out.undo = () => { out.detail(0); for (const m of out.meshes.concat(out.shade)) { m.parent.remove(m); m.geometry.dispose(); } for (const o of out.hid) { o.layers.set(0); o.matrixWorldAutoUpdate = true; } out.meshes = []; out.shade = []; out.hid = []; };
    return out;
  }
  const api = { make, own, hook };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.HCBatch = api;
})();
