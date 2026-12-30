/* Hellcat Drive - dirty cars. What the wheels throw up sticks where they'd throw it: fans of streaks back and up from behind each one, onto the
   doors and the corners of the tail, a film along the sills and up the back, next to none on the hood, the roof or the nose; the color of
   whatever ground it came off. Each vehicle has its own (model.dirt), laid over all its
   materials but the seats' and the lights that glow: under the dirt nothing shines. The tyres, in it all the time, get it first, and all
   the way round. Water washes it off, a new race starts clean. */
(function (root) {
  'use strict';
  const on = { value: 1 }, INSIDE = /^[a-z]+In$/, NOT = /leather|seat|vinyl|jacket|fabric|cloth|alcantara|carpet|belt|harness|dash|gauge|screen|mirror|skin|hair|headliner|steerw|flame|smoke/i, CLEAR = /glass|lens|lamp|^head|visor|led|drl/i;
  const PARS = `uniform vec4 uDirt; uniform float uDirtOn, uDirtK; uniform float uDirtT; varying vec3 vDtP; varying vec3 vDtR; varying float vDtW; varying vec3 vDtC; uniform vec4 uDirtS[4]; uniform float uDirtF;
float dtH(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float dtN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dtH(i), dtH(i + vec3(1, 0, 0)), f.x), mix(dtH(i + vec3(0, 1, 0)), dtH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(dtH(i + vec3(0, 0, 1)), dtH(i + vec3(1, 0, 1)), f.x), mix(dtH(i + vec3(0, 1, 1)), dtH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// what the wheels have thrown at the bodywork there. c: where on the vehicle, nm: how far that faces up and back, m: how much of it there is, 0 to 1.
// Each wheel (uDirtS: where it sits, its radius) flings it back and up off the foot of the tyre, in streaks that spread as they go, thinning out into spots;
// more of it, further and higher, the dirtier it gets. A lip of it round the arch. Everything's in wheel radii: an RC truck's is as good as a monster truck's
vec2 dtSpray(vec3 c, vec2 nm, float m){
  float best = 0.0, lip = 0.0, any = 0.0; vec3 q = vec3(0.0); float R = 0.35;
  for (int k = 0; k < 4; k++) { vec4 W = uDirtS[k]; if (W.w < 0.02) continue; any = 1.0; vec3 d = (c - W.xyz) / W.w; float side = 1.0 - smoothstep(1.0, 2.1, abs(d.x)); if (side <= 0.0) continue;
    vec2 p = vec2(d.z - 0.45, d.y + 0.85); float l = length(p), el = p.y / (max(p.x, 0.0) + 0.12), far = mix(8.5, 5.4, clamp(el * 0.8, 0.0, 1.0)) * (0.5 + 0.5 * m);
    float f = side * smoothstep(0.0, 0.5, p.x) * (1.0 - smoothstep(0.85, 1.8, el)) * (1.0 - smoothstep(0.05, 1.0, l / far)); if (f > best) { best = f; q = vec3(atan(p.y, p.x + 0.12), l, (k < 2 ? 2.0 : 12.6) + (abs(uDirtS[0].x - uDirtS[1].x) < 0.1 ? 0.0 : float(k) * 5.3)); R = W.w; }
    lip = max(lip, side * (1.0 - smoothstep(1.12, 1.5, length(d.yz))) * mix(0.45, 1.0, smoothstep(-0.75, 0.15, d.z))); }
  if (any < 0.5) return vec2(0.0, 0.0);
  float open = (1.0 - 0.9 * smoothstep(0.45, 0.85, nm.x)) * (1.0 - 0.85 * smoothstep(0.35, 0.8, -nm.y)), out1 = 0.0; best *= open;
  // (long thin streaks along the way it flew, some reaching a lot further than others, and drops of it off the ends)
  if (best > 0.01) { float s1 = dtN(vec3(q.x * 9.0, q.y * 0.22, q.z)), s2 = dtN(vec3(q.x * 30.0, q.y * 0.4, q.z + 9.0)), s3 = dtN(vec3(q.x * 80.0, q.y * 0.9, q.z + 4.0)), s = 0.34 * s1 + 0.4 * s2 + 0.26 * s3 + 0.1 * (dtN(c / R * 14.0) - 0.5);
    float dots = smoothstep(0.68, 0.76, dtN(vec3(q.x * 74.0, q.y * 8.0, q.z + 1.0))) * smoothstep(0.03, 0.25, best);
    out1 = max(smoothstep(0.0, 0.24, s - 0.8 + best * (0.36 + 0.5 * m)), 0.7 * dots * smoothstep(0.1, 0.6, m)); }
  // (the film: along the sills, and the tail, where it all swirls round and settles; the nose only right down low)
  float g = dtN(c / R * 2.3) * 0.6 + dtN(c / R * 8.0) * 0.4, back = smoothstep(0.3, 0.8, nm.y), up = 1.0 - smoothstep(0.0, mix(0.55, 1.9, back) * (0.6 + 0.4 * m), (c.y - uDirtF) / 0.4 + (g - 0.5) * 0.7);
  return vec2(max(out1, lip * open * smoothstep(0.25, 0.75, g + 0.45 * m - 0.1) * 0.7), up * (0.45 + 0.55 * g) * mix(1.0, 0.75, back)); }
`;
  function lay(THREE, m, D, k) {
    m.userData.dirt = D; const was = m.onBeforeCompile, P = THREE.Material.prototype, own = was !== P.onBeforeCompile, key = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null, K = { value: k };
    m.onBeforeCompile = function (s, r) {
      if (own) was.call(this, s, r);
      s.uniforms.uDirt = D.u; s.uniforms.uDirtM = D.m; s.uniforms.uDirtB = D.b; s.uniforms.uDirtOn = on; s.uniforms.uDirtK = K; s.uniforms.uDirtW = D.w; s.uniforms.uDirtA = D.a; s.uniforms.uDirtS = D.s; s.uniforms.uDirtF = D.f; s.uniforms.uDirtT = D.t;
      // (vDtP: where on the part, for the pattern: it goes round with a wheel. vDtR: how high up the vehicle, 0 to 1, and which way it faces, up and back)
      // (vDtW: on a wheel, by how far out on it: the rim .5, the tread 1. A part's on a wheel if it's hung on its middle: height says nothing on
      // something going round - the bottom third of it was always the dirty one. Measured round its own axle (uDirtA), whichever way that's steered
      // or tipped: measured square to the vehicle, the outside of a wide tyre on full lock was off the wheel, and its dirt went out along a line.
      // And the pattern stays put on it: it isn't moved along by the suspension's going up and down)
      s.vertexShader = 'uniform mat4 uDirtM; uniform vec2 uDirtB; uniform vec4 uDirtW[4]; uniform vec3 uDirtA[4]; varying vec3 vDtP; varying vec3 vDtR; varying float vDtW; varying vec3 vDtC; uniform float uDirtT;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  { mat4 dm = uDirtM * modelMatrix; vec3 dn = objectNormal;
  #ifdef USE_INSTANCING
    dm = dm * instanceMatrix;
  #endif
    vec3 dq = (dm * vec4(transformed, 1.0)).xyz; vDtC = dq; float ds = length(dm[0].xyz); vDtP = transformed * ds + dm[3].xyz * vec3(0.37, 0.0, 0.37); dn = normalize(mat3(dm) * dn); vDtR = vec3((dq.y - uDirtB.x) / uDirtB.y, dn.y, dn.z);
    vDtW = 0.0; if (uDirtT > 0.002) for (int k = 0; k < 4; k++) if (uDirtW[k].w > 0.0 && distance(dm[3].xyz, uDirtW[k].xyz) < 0.8 * uDirtW[k].w) {
      float r = length(cross(dq - uDirtW[k].xyz, uDirtA[k])) / uDirtW[k].w; if (r < 1.012) vDtW = max(vDtW, 0.45 + 0.55 * smoothstep(0.55, 0.9, r));
      vDtP = transformed * ds + float(k) * 3.7;
  #ifdef USE_INSTANCING
      vDtP += instanceMatrix[3].xyz * 0.37;
  #endif
    } }`);
      s.fragmentShader = PARS + s.fragmentShader.replace('#include <lights_physical_fragment>', `float dtA = 0.0;
  if (max(uDirt.w, uDirtT) * uDirtOn > 0.002) {
    float n = dtN(vDtP * 3.3) * 0.5 + dtN(vDtP * 11.0 + 7.0) * 0.3 + dtN(vDtP * 37.0) * 0.2, m = clamp(uDirt.w * 1.33, 0.0, 1.0), tw = smoothstep(0.02, 0.3, vDtW);
    if (m > 0.003 && tw < 1.0) {
      if (uDirtS[0].w + uDirtS[1].w + uDirtS[2].w + uDirtS[3].w > 0.02) { vec2 g = dtSpray(vDtC, vDtR.yz, m); dtA = uDirtK * max(0.86 * g.x * smoothstep(0.0, 0.22, m), 0.6 * g.y * smoothstep(0.0, 0.8, m)); }
      // (nothing with wheels to throw it - tracks, repulsors: from the bottom up, in patches)
      else { float low = 1.0 - smoothstep(0.08, 0.62, vDtR.x), a = uDirt.w * uDirtK * (0.2 + 0.84 * low + 0.2 * max(vDtR.z, 0.0)); dtA = max(0.74 * smoothstep(0.0, 0.36, a - 0.13 - 0.95 * (n - 0.12)), 0.22 * smoothstep(0.05, 0.8, a) * (0.7 + 0.6 * n)); }
    }
    // (a tyre: a film of dust on black rubber, thicker in blotches, never a coat of it - that looked like a doughnut)
    dtA = mix(dtA, uDirtT * (0.45 + 0.55 * vDtW) * clamp(0.08 + 0.62 * (n - 0.12), 0.08, 0.46), tw);
    diffuseColor.rgb = mix(diffuseColor.rgb, uDirt.rgb * (0.62 + 0.76 * n) * (1.0 - 0.25 * tw), dtA); roughnessFactor = mix(roughnessFactor, 0.97, dtA); metalnessFactor *= 1.0 - dtA;
    #ifndef OPAQUE
      diffuseColor.a = max(diffuseColor.a, dtA);
    #endif
  }
  #include <lights_physical_fragment>
  #ifdef USE_CLEARCOAT
    material.clearcoat *= 1.0 - dtA;
  #endif`);
    };
    const id = (own && !key ? was.toString() : ''); m.customProgramCacheKey = function () { return (key ? key.call(this) : id) + '|dirt'; }; m.needsUpdate = true; return m;
  }
  // s: the vehicle's spec. Again later is fine: only what's new gets it
  function dress(THREE, model, s) {
    // (a motorcycle's all wheels and low down: a little less of it, but it reaches further up)
    const all = s.bike ? 0.95 : 1, D = model.dirt || (model.dirt = { u: { value: new THREE.Vector4(0.27, 0.19, 0.11, 0) }, m: { value: new THREE.Matrix4() }, b: { value: new THREE.Vector2(-(s.cgHeight || 0.5) - (s.cgDrop || 0), Math.max(0.3, (s.cgHeight || 0.5) + (s.bodyTop || 0.8)) * (s.bike ? 1.7 : 1)) },
      w: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, a: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(1, 0, 0)) }, f: { value: (s.bodyBottom === undefined ? -0.7 * (s.cgHeight || 0.5) : s.bodyBottom) - (s.cgDrop || 0) }, s: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, t: { value: 0 }, fast: s.bike ? 1.6 : 1, spec: s }), names = new Map(), M = model.materials || {};
    for (const n in M) if (M[n] && M[n].isMaterial) names.set(M[n], n);
    model.root.traverse((o) => { if (!o.isMesh || (o.userData.batch && o.userData.batch.shade)) return; for (const m of [].concat(o.material)) {
      if (!m || !m.isMeshStandardMaterial || m.userData.dirt || m.userData.hcLite) continue; const n = names.get(m) || m.name || '';
      // (the inside's: trimIn, dIn. Not paintPlain - the arches' lips, the mirrors - which stayed spotless among all that mud)
      if (NOT.test(n) || INSIDE.test(n) || (m.emissive && m.emissive.getHex() && m.emissiveIntensity > 0) || m.blending !== THREE.NormalBlending) continue;
      lay(THREE, m, D, (CLEAR.test(n) || m.transparent ? 0.5 : 1) * all);
    } });
    return model;
  }
  // how fast it gets dirty, a second at 20 m/s: gravel, grass, dirt, mud, sand; and the color of it
  const RATE = { 1: 0.003, 2: 0.0022, 3: 0.006, 4: 0.02, 6: 0.0036 }, MOST = 0.75, COL = { 1: [0.34, 0.335, 0.325], 2: [0.2, 0.17, 0.08], 3: [0.3, 0.2, 0.11], 4: [0.12, 0.075, 0.04], 6: [0.56, 0.43, 0.26] };
  // dt s on that ground at v m/s. wet: in water; mud: the wet ground is mud
  // (kick: how hard its tyres are digging, all of them together, 0 rolling .. 3 or so with every wheel spinning: what they throw up lands on it)
  function drive(D, dt, surf, v, wet, mud, kick) {
    const c = D.u.value, t = D.t; if (wet) { c.w = Math.max(0, c.w - 0.5 * dt); t.value = Math.max(0, t.value - 0.9 * dt); return; }
    if (surf === 4 && !mud) surf = 3; const k0 = Math.min(1.7, kick || 0), r = (RATE[surf] || 0) * Math.min(2, Math.max(v / 20, k0 * 0.6)) * D.fast * (0.7 + 1.4 * k0);
    // (the tyres: brown all round within a few hundred yards; on the road they come clean again, but for a trace)
    if (r) t.value += (0.92 - t.value) * (1 - Math.exp(-r * 9 * dt)); else if (v > 1) t.value += (0.1 * Math.min(1, t.value * 10) - t.value) * (1 - Math.exp(-0.035 * Math.min(2, v / 20) * dt));
    if (r) { const add = Math.max(0, MOST - c.w) * (1 - Math.exp(-r * dt)), q = c.w < 0.02 ? 1 : Math.min(1, (add + 0.25 * r * dt) / Math.max(0.05, c.w)), k = COL[surf]; c.x += (k[0] - c.x) * q; c.y += (k[1] - c.y) * q; c.z += (k[2] - c.z) * q; c.w += add; }
    else if (c.w > 0.4) c.w -= 0.0025 * Math.min(2, v / 20) * dt;             // (on the road the loose of it blows off again, never all)
  }
  // (a gravel road through grass, crushed stone: it's the stone's grey dust on everything there, whatever's next to the road. Desert gravel is as tan as the rest of it)
  const COL0 = JSON.stringify(COL), ground = (kind) => { Object.assign(COL, JSON.parse(COL0)); if (kind === 'stone') { COL[2] = [0.27, 0.265, 0.245]; COL[3] = [0.31, 0.3, 0.285]; } else if (kind === 'desert') { COL[1] = [0.4, 0.35, 0.28]; COL[3] = [0.42, 0.35, 0.26]; } };
  const clean = (D) => { D.u.value.w = 0; D.t.value = 0; };
  const follow = (model) => { const D = model.dirt; if (!D || Math.max(D.u.value.w, D.t.value) < 0.002) return; D.m.value.copy(model.root.matrixWorld).invert();
    for (let i = 0; i < 4; i++) { const w = model.wheels && model.wheels[i]; if (!w || !w.corner) continue; if (!w.dirtR) w.dirtR = radius(w);
      w.spin.updateWorldMatrix(true, false); const e = w.spin.matrixWorld.elements, q = D.w.value[i], a = D.a.value[i]; a.set(e[12], e[13], e[14]).applyMatrix4(D.m.value); q.set(a.x, a.y, a.z, w.dirtR); a.set(e[0], e[1], e[2]).transformDirection(D.m.value);
      // (where it sits, once and for all: what's stuck to the doors doesn't move when the wheels go up and down)
      if (!D.s.value[i].w && w.dirtR > 0.02) D.s.value[i].set(q.x, D.b.value.x + w.dirtR, q.z, w.dirtR); } };
  // (a wheel's own radius, as drawn: its furthest point from the axle. One with nothing in it - the other side of a motorcycle's - none)
  function radius(w) { let R = 0; w.corner.updateWorldMatrix(true, true); const T = w.corner.position.constructor, v = new T(), c = new T(), x = new T(); w.spin.getWorldPosition(c); w.spin.matrixWorld.extractBasis(x, new T(), new T()); x.normalize();
    w.spin.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; const p = o.geometry.attributes.position, one = o.isInstancedMesh ? new (o.matrixWorld.constructor)() : null; for (let k = 0; k < (one ? o.count : 1); k++) { const N = one ? (o.getMatrixAt(k, one), one.premultiply(o.matrixWorld)) : o.matrixWorld; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(N).sub(c); const a = v.dot(x), q = v.lengthSq() - a * a; if (q > R) R = q; } } }); return Math.sqrt(R) || 1e-4; }
  root.HCDirt = { dress, lay, drive, ground, clean, follow, set: (v) => { on.value = v ? 1 : 0; } };
})(typeof module !== 'undefined' && module.exports ? module.exports : (typeof self !== 'undefined' ? self : this));
