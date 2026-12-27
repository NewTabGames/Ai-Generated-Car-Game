/* Hellcat Drive — normal maps: small tileable textures of surface slope, worked out here from height functions (leather's
   creases, a weave, brushed metal, planks, tin roofing ...), and the shader patch that lays them on any material.
   Most of the models' parts have no texture coordinates (lofted bodies, merged parts), where three.js's own normalMap does
   nothing - so a map is projected on from three sides, in the part's own space and in metres: it stays put on a turning
   wheel, and a stitch is as big on a kart's seat as on a coach's. */
(function (root) {
  'use strict';

  const N = 256, TAU = Math.PI * 2;
  const wrap = (a, n) => ((a % n) + n) % n;
  const h2 = (x, y, s) => { let h = Math.imul(x + 374761 * s, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // tileable noises on the unit square, cx by cy cells
  function vn(u, v, cx, cy, s) {
    const x = u * cx, y = v * cy, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
    const p = (q, r) => h2(wrap(i + q, cx), wrap(j + r, cy), s);
    return (p(0, 0) * (1 - a) + p(1, 0) * a) * (1 - b) + (p(0, 1) * (1 - a) + p(1, 1) * a) * b;
  }
  const fbm = (u, v, c, s) => vn(u, v, c, c, s) * 0.55 + vn(u, v, c * 2, c * 2, s + 1) * 0.28 + vn(u, v, c * 4, c * 4, s + 2) * 0.17;
  // (Worley: the distances to the nearest and the second nearest of the points scattered one to a cell)
  function cells(u, v, c, s) {
    const x = u * c, y = v * c, i = Math.floor(x), j = Math.floor(y); let d1 = 9, d2 = 9;
    for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) {
      const a = wrap(i + q, c), b = wrap(j + r, c), dx = i + q + 0.15 + 0.7 * h2(a, b, s) - x, dy = j + r + 0.15 + 0.7 * h2(a, b, s + 7) - y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    return [d1, d2];
  }
  // each kind: its height over one tile (u, v: 0..1, v up), the tile's size in metres, how steep it is (rms slope) on the
  // surface itself and on a clear coat over it
  const KINDS = {
    peel: { tile: 0.16, k: 0, coat: 0.0028, h: (u, v) => vn(u, v, 26, 26, 1) + 0.5 * vn(u, v, 47, 47, 2) },                       // sprayed paint's orange peel
    plastic: { tile: 0.14, k: 0.17, h: (u, v) => { const c = cells(u, v, 40, 3); return sm(0, 0.45, c[1] - c[0]); } },           // moulded grain
    leather: { tile: 0.2, k: 0.27, h: (u, v) => { const c = cells(u + 0.02 * vn(u, v, 9, 9, 4), v + 0.02 * vn(u, v, 9, 9, 5), 34, 6); return sm(0, 0.3, c[1] - c[0]) + 0.5 * vn(u, v, 12, 12, 8); } },   // creases round pebbles
    fabric: { tile: 0.09, k: 0.26, h: (u, v) => { const x = u * 24, y = v * 24, over = (Math.floor(x) + Math.floor(y)) & 1, a = Math.sin((x % 1) * Math.PI), b = Math.sin((y % 1) * Math.PI); return over ? a * (0.6 + 0.4 * b) : b * (0.6 + 0.4 * a) * 0.85; } },   // over and under
    carpet: { tile: 0.12, k: 0.3, h: (u, v) => vn(u, v, 60, 60, 9) + 0.6 * vn(u, v, 18, 18, 10) },
    rubber: { tile: 0.2, k: 0.2, h: (u, v) => fbm(u, v, 28, 11) },
    cast: { tile: 0.12, k: 0.17, h: (u, v) => fbm(u, v, 20, 14) + 0.25 * sm(0.5, 0.1, cells(u, v, 22, 15)[0]) },                 // sand-cast metal
    brushed: { tile: 0.16, k: 0.045, h: (u, v) => vn(u, v, 3, 110, 17) + 0.6 * vn(u, v, 5, 64, 18) },                            // one way
    carbon: { tile: 0.08, k: 0.1, h: (u, v) => { const x = u * 16, y = v * 16, i = Math.floor(x), j = Math.floor(y), over = wrap(i + j, 4) < 2; return Math.sin((over ? x % 1 : y % 1) * Math.PI); } },    // 2x2 twill
    concrete: { tile: 1.5, k: 0.13, h: (u, v) => fbm(u, v, 24, 20) + 0.7 * vn(u, v, 6, 6, 23) - 0.9 * sm(0.2, 0.08, cells(u, v, 22, 24)[0]) * sm(0.55, 0.75, vn(u, v, 20, 20, 25)) },   // air holes in it
    clay: { tile: 1.6, k: 0.2, h: (u, v) => fbm(u, v, 20, 26) + 0.8 * vn(u, v, 7, 7, 29) + 0.5 * sm(0.35, 0.1, cells(u, v, 34, 30)[0]) * sm(0.45, 0.8, vn(u, v, 26, 26, 31)) },          // crumbs and scuffs
    straw: { tile: 0.5, k: 0.4, h: (u, v) => Math.max(vn(u, v, 7, 90, 32), vn(u + 0.31, v, 9, 70, 33)) + 0.3 * vn(u, v, 30, 30, 34) },
    boards: { tile: 1.6, k: 0.2, h: (u, v) => { const x = u * 8, i = Math.floor(x), f = x - i; return 3 * sm(0, 0.05, Math.min(f, 1 - f)) + 0.35 * vn(u, v, 96, 5, 36) + 0.5 * h2(i, 1, 37); } },            // upright planks, the grain down them
    tin: { tile: 1.2, k: 0.45, h: (u) => 0.5 + 0.5 * Math.cos(u * 12 * TAU) },                                                  // corrugated sheet
    shingle: { tile: 2.4, k: 0.24, h: (u, v) => { const y = v * 12, j = Math.floor(y), x = u * 8 + (j % 2) * 0.5, f = x - Math.floor(x); return (1 - (y - j)) * 1.4 * sm(0, 0.12, y - j) * sm(0, 0.04, Math.min(f, 1 - f)) + 0.25 * vn(u, v, 80, 80, 40); } },
    treadplate: { tile: 0.6, k: 0.34, h: (u, v) => { const x = u * 8, y = v * 8, i = Math.floor(x), j = Math.floor(y), a = ((i + j) & 1 ? 1 : -1) * Math.PI / 4, p = x - i - 0.5, q = y - j - 0.5, s = p * Math.cos(a) + q * Math.sin(a), t = -p * Math.sin(a) + q * Math.cos(a); return sm(1, 0.6, Math.hypot(s / 0.42, t / 0.13)); } },
  };

  // which of a vehicle's materials get what: by the name its model gives them
  const NONE = /glass|lens|lamp|chrome|polish|tail|^head|header|skin|hair|visor|^led|drl|amber|halo|mirror|screen|gauge|decal|hole|hidden|smoke|tint|reverse|flash|^rim|livery|plate|gold|pipe|exhaust|^num$|rotor|disc/i, RIM = /[a-z]Rim$/;
  const NAMED = [
    [/carbon/i, 'carbon'], [/alcantara|cloth|fabric|suit|jeans|pants|shirt|harness|belt|strap|tape/i, 'fabric'], [/carpet|^pad$/i, 'carpet'],
    [/leather|seat|vinyl|jacket|potty/i, 'leather'], [/rubber|slick|hose|boot|sole|tire|tyre/i, 'rubber'],
    [/cast|iron|engine|block|^hat$|^mag|caliper|gun|rust|weight|chassis|hull|^tur$/i, 'cast'], [/^alu|steel|sheet|silver|^ti$|brass/i, 'brushed'],
    [/black|trim|dash|plast|clad|grey|liner|inner|guard|flare|dark|grille|bumper|^[cdl]s?In|whiteIn|shellIn|redIn|under|cab$|bezel/i, 'plastic'],
  ];
  // (a model can say so itself, where the name misleads: material.userData.nmap)
  function kindOf(name, m) {
    if (m.userData.nmap) return m.userData.nmap;
    if (!m.isMeshStandardMaterial || m.transparent || m.normalMap || m.flatShading || NONE.test(name) || RIM.test(name)) return null;
    if (m.emissive && m.emissive.getHex() && m.emissiveIntensity > 0) return null;
    for (const [re, k] of NAMED) if (re.test(name)) return k === 'plastic' && (m.roughness < 0.35 || m.clearcoat > 0.5) ? (m.clearcoat > 0.5 ? 'peel' : null) : k;
    if (m.clearcoat > 0.5) return 'peel';
    if (name || m.map) return null;                         // (one with its own texture - a brake disc, a tyre's lettered wall - is as drawn)
    // (a part's own material, with no name to go by: by how it shines)
    const c = m.color, dark = Math.max(c.r, c.g, c.b) < 0.06;
    if (m.metalness > 0.55) return m.roughness >= 0.28 && m.roughness < 0.7 ? 'brushed' : null;
    if (m.metalness > 0.25 || !dark) return null;
    return m.roughness >= 0.5 ? 'plastic' : null;
  }

  function create(THREE) {
    const on = { value: 1 }, texs = {}, done = new WeakSet(), scaled = [];
    // heights -> slopes, evened out to a set steepness -> a texture. (sign -1: the way three.js's own normalMap has them)
    function bake(h, W, H, rms, sign) {
      const z = new Float32Array(W * H), gx = new Float32Array(W * H), gy = new Float32Array(W * H), px = new Uint8Array(W * H * 4); let s = 0;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) z[j * W + i] = h((i + 0.5) / W, (j + 0.5) / H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i; gx[k] = z[j * W + (i + 1) % W] - z[j * W + (i + W - 1) % W]; gy[k] = z[((j + 1) % H) * W + i] - z[((j + H - 1) % H) * W + i]; s += gx[k] * gx[k] + gy[k] * gy[k];
      }
      const f = rms / Math.sqrt(s / (W * H) || 1);
      for (let k = 0; k < W * H; k++) {
        const a = gx[k] * f * sign, b = gy[k] * f * sign, l = 1 / Math.sqrt(a * a + b * b + 1);
        px[k * 4] = Math.round((a * l * 0.5 + 0.5) * 255); px[k * 4 + 1] = Math.round((b * l * 0.5 + 0.5) * 255); px[k * 4 + 2] = Math.round((l * 0.5 + 0.5) * 255); px[k * 4 + 3] = 255;
      }
      const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
      return t;
    }
    const texOf = (kind) => texs[kind] || (texs[kind] = bake(KINDS[kind].h, N, N, 0.35, 1));

    // lay a map on a material (once). strength: times the kind's own
    function apply(m, kind, strength) {
      const K = KINDS[kind]; if (!K || done.has(m)) return m; done.add(m);
      const g = strength === undefined ? 1 : strength, was = m.onBeforeCompile, own = was !== THREE.Material.prototype.onBeforeCompile;
      const U = { uNmOn: on, uNmMap: { value: texOf(kind) }, uNmK: { value: new THREE.Vector3(1 / K.tile, (K.k || 0) * g / 0.35, (K.coat || 0) * g / 0.35) } };
      m.onBeforeCompile = function (sh, r) {
        if (own) was.call(this, sh, r);
        Object.assign(sh.uniforms, U);
        // (the part's own axes in view space, instanced or not, and its position in metres however it's scaled)
        sh.vertexShader = 'varying vec3 vNmP;\nvarying vec3 vNmN;\nvarying mat3 vNmM;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  { mat3 nm = mat3(modelMatrix);
  #ifdef USE_INSTANCING
    nm = nm * mat3(instanceMatrix);
  #endif
    vec3 sc = vec3(length(nm[0]), length(nm[1]), length(nm[2]));
    vNmP = transformed * sc; vNmN = objectNormal / max(sc, vec3(1e-6));
    nm = mat3(viewMatrix) * nm; vNmM = mat3(nm[0] / max(sc.x, 1e-6), nm[1] / max(sc.y, 1e-6), nm[2] / max(sc.z, 1e-6)); }`);
        sh.fragmentShader = 'uniform float uNmOn;\nuniform sampler2D uNmMap;\nuniform vec3 uNmK;\nvarying vec3 vNmP;\nvarying vec3 vNmN;\nvarying mat3 vNmM;\nvec3 nmTilt;\nvec2 nmS(vec2 p){ vec3 t = texture2D(uNmMap, p).xyz * 2.0 - 1.0; return t.xy / max(t.z, 0.25); }\n' + sh.fragmentShader
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  nmTilt = vec3(0.0);
  if (uNmOn > 0.5) {
    vec3 np = vNmP * uNmK.x, nw = pow(abs(normalize(vNmN)), vec3(6.0)); nw /= nw.x + nw.y + nw.z;
    vec2 a = nmS(np.zy), b = nmS(np.zx), c = nmS(np.xy);
    nmTilt = vNmM * (nw.x * vec3(0.0, a.y, a.x) + nw.y * vec3(b.y, 0.0, b.x) + nw.z * vec3(c.x, c.y, 0.0));
    nmTilt -= normal * dot(nmTilt, normal);
    normal = normalize(normal - nmTilt * uNmK.y);
  }`)
          .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
  #ifdef USE_CLEARCOAT
    clearcoatNormal = normalize(clearcoatNormal - nmTilt * uNmK.z);
  #endif`);
      };
      const key = own ? was.toString() : '';
      m.customProgramCacheKey = () => 'nmap' + key;       // (one program for them all: the kinds differ only in their uniforms)
      m.needsUpdate = true;
      return m;
    }
    // a vehicle: every material its model names, then the unnamed ones on its parts
    function dress(model) {
      const M = model.materials || {};
      for (const n in M) if (M[n] && M[n].isMaterial) { const k = kindOf(n, M[n]); if (k) apply(M[n], k); else done.add(M[n]); }
      model.root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && !done.has(m)) { const k = kindOf('', m); if (k) apply(m, k); else done.add(m); } });
      return model;
    }
    // a map drawn to go with a texture, on parts that do have texture coordinates: three.js's own normalMap
    function own(m, h, W, H, rms) { m.normalMap = bake(h, W, H, 0.35, -1); scaled.push([m, rms / 0.35]); m.normalScale.setScalar(on.value * rms / 0.35); return m; }
    function share(m, from) { const e = scaled.find((q) => q[0] === from); scaled.push([m, e[1]]); m.normalScale.setScalar(on.value * e[1]); return m; }
    function set(v) { on.value = v ? 1 : 0; for (const [m, s] of scaled) m.normalScale.setScalar(on.value * s); }
    return { apply, dress, own, share, set, KINDS };
  }

  let one = null;
  root.HCNormalMap = { get: (THREE) => one || (one = create(THREE)), kindOf, KINDS };
})(typeof self !== 'undefined' ? self : this);
