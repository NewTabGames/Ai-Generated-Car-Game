/* Draw call batching for the other cars (players online and the computer's). A car model is some 200 little meshes, each
   its own draw call; with a field of them that's what the frame goes on. Here the ones that never move by themselves are
   merged, one mesh per material, on the body and on each wheel. What moves, lights up or gets shown and hidden is found by
   trying it (exercise: a list of things to do to the model) and left as it is, and so is glass. The parts merged stay where
   they are, on a layer nothing draws, so the model's own code goes on working. */
(function () {
  'use strict';
  const OFF = 30;                // (the layer no camera looks at)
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
    const out = { meshes: [], hid: [], moves: moves.size };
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
      for (const e of S) { e.o.layers.set(OFF); e.o.matrixWorldAutoUpdate = false; out.hid.push(e.o); }
    }
    // the rest of it, for a car a long way off: the small bits left over
    out.loose = []; const gone = new Set(out.hid), sc = new THREE.Vector3(); root.traverse((o) => { if (!o.isMesh || gone.has(o) || o.userData.batch || o.isInstancedMesh || !o.geometry || !o.geometry.attributes.position) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o.getWorldScale(sc); out.loose.push({ o, r: o.geometry.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z), c: o.castShadow }); });
    out.level = -1;
    // 0: all of it; 1: no shadow; 2: no shadow and none of the small parts
    out.detail = (n) => {
      if (n === out.level) return; out.level = n;
      for (const m of out.meshes) { const u = m.userData.batch; m.castShadow = u.cast && !n; m.geometry.setDrawRange(0, n > 1 ? u.far : Infinity); m.visible = n < 2 || u.far > 0; }
      for (const e of out.loose) { e.o.castShadow = e.c && !n; e.o.layers.set(n > 1 && e.r < 0.16 ? OFF : 0); }
    };
    // back to how it was (new paint can mean new materials)
    out.undo = () => { out.detail(0); for (const m of out.meshes) { m.parent.remove(m); m.geometry.dispose(); } for (const o of out.hid) { o.layers.set(0); o.matrixWorldAutoUpdate = true; } out.meshes = []; out.hid = []; };
    return out;
  }
  const api = { make };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.HCBatch = api;
})();
