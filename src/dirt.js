/* Hellcat Drive - dirty cars. What the wheels throw up sticks: mud and dust from the sills and the wheels up, most on the tail, in
   patches first and then all over, the color of whatever ground it came off. Each vehicle has its own (model.dirt), laid over all its
   materials but the seats' and the lights that glow: under the dirt nothing shines. Water washes it off, a new race starts clean. */
(function (root) {
  'use strict';
  const on = { value: 1 }, NOT = /leather|seat|vinyl|jacket|fabric|cloth|alcantara|carpet|belt|harness|dash|gauge|screen|mirror|skin|hair|^[a-z]+In$|headliner|steerw|flame|smoke/i, CLEAR = /glass|lens|lamp|^head|visor|led|drl/i;
  const PARS = `uniform vec4 uDirt; uniform float uDirtOn, uDirtK; varying vec3 vDtP; varying vec3 vDtR;
float dtH(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float dtN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dtH(i), dtH(i + vec3(1, 0, 0)), f.x), mix(dtH(i + vec3(0, 1, 0)), dtH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(dtH(i + vec3(0, 0, 1)), dtH(i + vec3(1, 0, 1)), f.x), mix(dtH(i + vec3(0, 1, 1)), dtH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
`;
  function lay(THREE, m, D, k) {
    m.userData.dirt = D; const was = m.onBeforeCompile, P = THREE.Material.prototype, own = was !== P.onBeforeCompile, key = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null, K = { value: k };
    m.onBeforeCompile = function (s, r) {
      if (own) was.call(this, s, r);
      s.uniforms.uDirt = D.u; s.uniforms.uDirtM = D.m; s.uniforms.uDirtB = D.b; s.uniforms.uDirtOn = on; s.uniforms.uDirtK = K;
      // (vDtP: where on the part, for the pattern: it goes round with a wheel. vDtR: how high up the vehicle, 0 to 1, and which way it faces, up and back)
      s.vertexShader = 'uniform mat4 uDirtM; uniform vec2 uDirtB; varying vec3 vDtP; varying vec3 vDtR;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  { mat4 dm = uDirtM * modelMatrix; vec3 dn = objectNormal;
  #ifdef USE_INSTANCING
    dm = dm * instanceMatrix;
  #endif
    vDtP = transformed * length(dm[0].xyz) + dm[3].xyz * 0.37; dn = normalize(mat3(dm) * dn); vDtR = vec3(((dm * vec4(transformed, 1.0)).y - uDirtB.x) / uDirtB.y, dn.y, dn.z); }`);
      s.fragmentShader = PARS + s.fragmentShader.replace('#include <lights_physical_fragment>', `float dtA = 0.0;
  if (uDirt.w * uDirtOn > 0.002) {
    float n = dtN(vDtP * 3.3) * 0.5 + dtN(vDtP * 11.0 + 7.0) * 0.3 + dtN(vDtP * 37.0) * 0.2, low = 1.0 - smoothstep(0.08, 0.62, vDtR.x);
    float a = uDirt.w * uDirtK * (0.26 + 0.78 * low + 0.2 * max(vDtR.z, 0.0) + 0.05 * max(vDtR.y, 0.0));
    // (splashes and patches, with the paint showing between them and a little through them)
    dtA = max(0.74 * smoothstep(0.0, 0.36, a - 0.13 - 0.95 * (n - 0.12)), 0.22 * smoothstep(0.05, 0.8, a) * (0.7 + 0.6 * n));
    diffuseColor.rgb = mix(diffuseColor.rgb, uDirt.rgb * (0.62 + 0.76 * n), dtA); roughnessFactor = mix(roughnessFactor, 0.97, dtA); metalnessFactor *= 1.0 - dtA;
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
    // (a motorcycle's all wheels and low down: it would be nothing but mud)
    const all = s.bike ? 0.72 : 1, D = model.dirt || (model.dirt = { u: { value: new THREE.Vector4(0.27, 0.19, 0.11, 0) }, m: { value: new THREE.Matrix4() }, b: { value: new THREE.Vector2(-(s.cgHeight || 0.5) - (s.cgDrop || 0), Math.max(0.3, (s.cgHeight || 0.5) + (s.bodyTop || 0.8))) } }), names = new Map(), M = model.materials || {};
    for (const n in M) if (M[n] && M[n].isMaterial) names.set(M[n], n);
    model.root.traverse((o) => { if (!o.isMesh || (o.userData.batch && o.userData.batch.shade)) return; for (const m of [].concat(o.material)) {
      if (!m || !m.isMeshStandardMaterial || m.userData.dirt || m.userData.hcLite) continue; const n = names.get(m) || m.name || '';
      if (NOT.test(n) || (m.emissive && m.emissive.getHex() && m.emissiveIntensity > 0) || m.blending !== THREE.NormalBlending) continue;
      lay(THREE, m, D, (CLEAR.test(n) || m.transparent ? 0.5 : 1) * all);
    } });
    return model;
  }
  // how fast it gets dirty, a second at 20 m/s: gravel, grass, dirt, mud, sand; and the color of it
  const RATE = { 1: 0.003, 2: 0.0022, 3: 0.006, 4: 0.02, 6: 0.0036 }, MOST = 0.75, COL = { 1: [0.36, 0.33, 0.28], 2: [0.2, 0.17, 0.08], 3: [0.3, 0.2, 0.11], 4: [0.12, 0.075, 0.04], 6: [0.56, 0.43, 0.26] };
  // dt s on that ground at v m/s. wet: in water; mud: the wet ground is mud
  function drive(D, dt, surf, v, wet, mud) {
    const c = D.u.value; if (wet) { c.w = Math.max(0, c.w - 0.5 * dt); return; }
    if (surf === 4 && !mud) surf = 3; const r = (RATE[surf] || 0) * Math.min(2, v / 20);
    if (r) { const add = Math.max(0, MOST - c.w) * (1 - Math.exp(-r * dt)), q = c.w < 0.02 ? 1 : Math.min(1, (add + 0.25 * r * dt) / Math.max(0.05, c.w)), k = COL[surf]; c.x += (k[0] - c.x) * q; c.y += (k[1] - c.y) * q; c.z += (k[2] - c.z) * q; c.w += add; }
    else if (c.w > 0.4) c.w -= 0.0025 * Math.min(2, v / 20) * dt;             // (on the road the loose of it blows off again, never all)
  }
  const clean = (D) => { D.u.value.w = 0; };
  const follow = (model) => { const D = model.dirt; if (D && D.u.value.w > 0.002) D.m.value.copy(model.root.matrixWorld).invert(); };
  root.HCDirt = { dress, lay, drive, clean, follow, set: (v) => { on.value = v ? 1 : 0; } };
})(typeof module !== 'undefined' && module.exports ? module.exports : (typeof self !== 'undefined' ? self : this));
