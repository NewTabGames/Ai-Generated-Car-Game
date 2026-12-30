/* Hellcat Drive — two things about sunlight.
   Soft shadows: the sun has a size, so a shadow is sharp where it touches what casts it and blurs with distance. For every
   pixel: a look round the shadow map for what's in the way and how far off it is, then a blur as wide as that calls for.
   Subsurface scattering: light goes into a leaf, a cactus, a cheek or a flag, spreads, and comes out somewhere else: a tree
   with the sun behind it glows at its edges, skin has no hard line where the light stops. How far the light had to come
   through is read off the same shadow map.
   Both go into three.js's own shader chunks, so every material gets them. */
(function (root) {
  'use strict';
  // tint of the light that's been through; how far it gets (m), size of the thing (m), how far it creeps round past the
  // edge of the light, strength; map: how thick it is comes from the shadow map (a crown of leaves), or from its size
  const KINDS = {
    leaf: { t: [1.25, 1.3, 0.4], p: [0.9, 1.5, 0.3, 1.9], map: true },
    bush: { t: [1.2, 1.3, 0.45], p: [0.45, 0.5, 0.3, 1.7], map: true },
    cactus: { t: [0.95, 1.25, 0.5], p: [0.1, 0.18, 0.25, 1.6] },
    skin: { t: [1.0, 0.34, 0.2], p: [0.05, 0.08, 0.4, 1.2] },
    cloth: { t: [1.05, 1.0, 0.95], p: [0.05, 0.001, 0.1, 1.9] },
  };
  const api = { clouds: null, hill: null, hillAt: null, HILLS: 256 };
  const f = (x) => { const s = String(+x.toFixed(6)); return /[.e]/.test(s) ? s : s + '.0'; };

  // BOX: the shadow camera's width and depth in metres (worldrender's)
  function patch(THREE, BOX, DEEP) {
    const C = THREE.ShaderChunk; if (C.hcSoft) return; C.hcSoft = '1';
    // The clouds' shadows: patches a couple of hundred metres across, drifting over the land with the wind. (uHcCl: how far they've
    // drifted x, z; how dark; one over their size)
    const cl = new THREE.Vector4(0, 0, 0, 1 / 170); cl.clone = () => cl; api.clouds = cl;
    for (const k of ['standard', 'physical', 'lambert']) THREE.ShaderLib[k].uniforms.uHcCl = { value: cl };
    C.shadowmap_pars_fragment += `
#if defined( STANDARD ) || defined( LAMBERT )
uniform vec4 uHcCl; varying float vHcHill;
float hcClH(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hcClN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hcClH(i), hcClH(i + vec2(1.0, 0.0)), f.x), mix(hcClH(i + vec2(0.0, 1.0)), hcClH(i + vec2(1.0, 1.0)), f.x), f.y); }
float hcClouds(vec3 v){ if (uHcCl.z <= 0.0) return 1.0; vec3 w = cameraPosition - (vec4(v, 0.0) * viewMatrix).xyz; vec2 p = (w.xz - uHcCl.xy) * uHcCl.w;
  return 1.0 - uHcCl.z * smoothstep(0.5, 0.62, hcClN(p) * 0.7 + hcClN(p * 3.1 + 5.0) * 0.3); }
#endif`;
    // The hills' shadows: a map of the land round about, and for each spot of it how high up the sun's light passes over it - what's lower is in the
    // shade of a hill (worldrender fills it in: hills()). Looked up at each corner of a thing, not each pixel: it changes over metres.
    // (uHcHb: the map's corner x, z; one over its width, 0: none; the height it counts from)
    const N = api.HILLS, hill = new THREE.DataTexture(new Uint16Array(N * N), N, N, THREE.RedFormat, THREE.HalfFloatType), hb = new THREE.Vector4(0, 0, 0, 0);
    hill.minFilter = hill.magFilter = THREE.LinearFilter; hill.needsUpdate = true; hill.clone = () => hill; hb.clone = () => hb; api.hill = hill; api.hillAt = hb;
    for (const k of ['standard', 'physical', 'lambert']) Object.assign(THREE.ShaderLib[k].uniforms, { uHcHill: { value: hill }, uHcHb: { value: hb } });
    C.shadowmap_pars_vertex += `
#if defined( STANDARD ) || defined( LAMBERT )
uniform sampler2D uHcHill; uniform vec4 uHcHb; varying float vHcHill;
#endif`;
    C.shadowmap_vertex += `
#if defined( STANDARD ) || defined( LAMBERT )
  vHcHill = 1.0;
  if (uHcHb.z > 0.0) {
    vec4 hcW = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      hcW = instanceMatrix * hcW;
    #endif
    hcW = modelMatrix * hcW; vec2 hcU = (hcW.xz - uHcHb.xy) * uHcHb.z, hcE = abs(hcU * 2.0 - 1.0);
    vHcHill = mix(1.0, smoothstep(-0.25, 0.55, hcW.y - uHcHb.w - texture2D(uHcHill, hcU).r), 1.0 - smoothstep(0.85, 0.97, max(hcE.x, hcE.y)));
  }
#endif`;
    C.shadowmap_pars_fragment += `
float hcThick = 0.0, hcIn = 0.0;      // what the light came through on its way here (m); 1 inside the shadow map, 0 out of it
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
float hcSun(sampler2D map, vec2 size, float bias, float soft, vec4 sc) {
  vec3 p = sc.xyz / sc.w, dx = dFdx(p), dy = dFdy(p); vec2 e = abs(p.xy * 2.0 - 1.0); float edge = max(e.x, e.y);
  hcIn = 0.0; hcThick = 0.0;
  if (edge >= 1.0 || p.z > 1.0) return 1.0;
  hcIn = 1.0 - smoothstep(0.86, 1.0, edge);
  if (soft <= 0.0) {
    #ifdef HC_SSS_T
      hcThick = max(0.0, p.z - unpackRGBAToDepth(texture2D(map, p.xy))) * ${f(DEEP)};
    #endif
    return getShadow(map, size, bias, 1.0, sc);
  }
  // how the surface itself runs through the map: or it shades itself wherever the blur is wide
  float det = dx.x * dy.y - dx.y * dy.x; vec2 g = abs(det) > 1e-16 ? vec2(dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z) / det : vec2(0.0);
  float gl = length(g) * ${f(DEEP / BOX)}; g *= min(1.0, 9.0 / max(gl, 1e-6));
  float z = p.z + bias, a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, a = a0;
  float sr = min(soft * 9.0, 0.65) / ${f(BOX)}, n = 0.0, far = 0.0, th = 0.0; vec2 tx = 1.5 / size;
  for (int k = 0; k < 16; k++) {
    vec2 o = k < 12 ? vec2(cos(a), sin(a)) * sr * sqrt((float(k) + 0.5) / 12.0) : (k < 14 ? vec2(float(k * 2 - 25) * tx.x, 0.0) : vec2(0.0, float(k * 2 - 29) * tx.y));
    a += 2.3999632; float d = unpackRGBAToDepth(texture2D(map, p.xy + o)), q = z + dot(g, o);
    if (d < q) { n += 1.0; far += q - d; } th += max(0.0, p.z - d);
  }
  hcThick = th / 16.0 * ${f(DEEP)};
  if (n < 0.5) return 1.0;
  if (n > 15.5) return 1.0 - hcIn;
  float r = min(soft * far / n * ${f(DEEP)}, 0.65) / ${f(BOX)}, wide = smoothstep(1.0, 3.0, r * size.x), s = 0.0;
  if (wide < 1.0) s = getShadow(map, size, bias, 1.0, sc);          // (close to: the map's own resolution, smoothed)
  if (wide > 0.0) {
    float t = 0.0; a = a0 + 1.0;
    for (int k = 0; k < 20; k++) { vec2 o = vec2(cos(a), sin(a)) * r * sqrt((float(k) + 0.5) / 20.0); a += 2.3999632; t += step(z + dot(g, o), unpackRGBAToDepth(texture2D(map, p.xy + o))); }
    s = mix(s, t / 20.0, wide);
  }
  return mix(1.0, s, hcIn);
}
#endif
#ifdef HC_SSS_T
// sun: the light before any shadow; L, V: towards it and towards the eye
vec3 hcScatter(vec3 sun, vec3 L, vec3 N, vec3 V, vec3 albedo) {
  vec4 P = HC_SSS_P; float nl = dot(N, L), chord = 2.0 * P.y * max(0.0, -nl);
  #ifdef HC_SSS_MAP
    float th = mix(chord, hcThick, hcIn);
  #else
    float th = chord + hcIn * max(0.0, hcThick - 2.0 * P.y - 0.1);
  #endif
  float T = exp(-th / P.x), ahead = pow(saturate(dot(V, -normalize(L + N * 0.25))), 3.0);
  float through = smoothstep(0.35, -0.5, nl) * (0.3 + 1.1 * ahead) * P.w;
  float creep = max(0.0, saturate((nl + P.z) / ((1.0 + P.z) * (1.0 + P.z))) - saturate(nl));
  return sun * T * (through + creep) * HC_SSS_T * albedo * RECIPROCAL_PI;
}
#endif`;
    const was = C.lights_fragment_begin;
    C.lights_fragment_begin = ('#if defined( STANDARD ) || defined( LAMBERT )\n\tfloat hcCl = hcClouds( vViewPosition ) * vHcHill;\n#else\n\tconst float hcCl = 1.0;\n#endif\n' + was)
      .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= hcCl;')
      .replace(/getShadow\( directionalShadowMap\[ i \]/, 'hcSun( directionalShadowMap[ i ]')
      .replace(/(directionalLightShadow\.shadowRadius, vDirectionalShadowCoord\[ i \] \) : 1\.0;\s*#endif\s*RE_Direct\([^;]*;)/, `$1
		#if defined( HC_SSS_T ) && ( defined( STANDARD ) || defined( LAMBERT ) )
		reflectedLight.directDiffuse += hcScatter( directionalLight.color * hcCl, directLight.direction, geometryNormal, geometryViewDir, material.diffuseColor );
		#endif`);
    if (!/hcSun/.test(C.lights_fragment_begin) || !/hcScatter/.test(C.lights_fragment_begin) || !/color \*= hcCl/.test(C.lights_fragment_begin)) console.warn('softlight: the light chunk has changed');
  }

  let on = true; const kept = [];
  function lay(m) {
    const K = KINDS[m.userData.sss]; m.defines = m.defines || {};
    if (on) {
      m.defines.HC_SSS_T = 'vec3(' + K.t.map(f).join(', ') + ')'; m.defines.HC_SSS_P = 'vec4(' + K.p.map(f).join(', ') + ')';
      if (K.map) m.defines.HC_SSS_MAP = '';
    } else { delete m.defines.HC_SSS_T; delete m.defines.HC_SSS_P; delete m.defines.HC_SSS_MAP; }
    m.needsUpdate = true;
  }
  // light gets into this one. keep: a material of the world's own (it may not be on anything just now)
  function apply(THREE, m, kind, keep) {
    if (m.userData.sss) return m;
    m.userData.sss = kind; if (KINDS[kind].map) m.shadowSide = THREE.FrontSide;       // (the map has to hold where the light goes in)
    if (keep) kept.push(m); lay(m); return m;
  }
  function dress(THREE, model) { const M = model.materials || {}; if (M.skin && M.skin.isMeshStandardMaterial) apply(THREE, M.skin, 'skin'); return model; }
  function set(v, scene) {
    if (on === !!v) return; on = !!v; const all = new Set(kept);
    scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && m.userData.sss) all.add(m); });
    all.forEach(lay);
  }
  root.HCSoftLight = Object.assign(api, { patch, apply, dress, set, KINDS });
})(typeof self !== 'undefined' ? self : this);
