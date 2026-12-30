/* Hellcat Drive — a jet engine's fire: the afterburner's flame as a volume of burning gas, not a painted cone. Every pixel
   looks along its own line through the plume and adds up the light of the gas it passes: a tight, blue-white core with the
   shock diamonds standing in it, a hot sheath tearing up into turbulence the further back it gets, and ragged orange ends.
   Dry, a jet has no flame to speak of: only the glow of the hot end inside the nozzle. One shader, and one small block of
   noise, for all of them.
   make(THREE, { R: the nozzle's radius (m), rich: 0 a clean burn, blue with diamonds .. 1 a show truck's, thick and yellow,
   len: how long it gets lit, in nozzle radii }) -> { g: the group (the nozzle at its origin, the fire along +z), set(ab, thr, dt) } */
(function (root) {
  'use strict';
  const VS = `varying vec3 vP; varying vec3 vC;
void main() { vP = position; vC = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  // (p: x and y in nozzle radii, z 0..1 along the flame. uL: its length in nozzle radii)
  const FS = `precision highp sampler3D;
uniform sampler3D uN; uniform float uAB; uniform float uDry; uniform float uT; uniform float uL; uniform float uRich; varying vec3 vP; varying vec3 vC;
void main() {
  vec3 ro = vC, d = vP - vC; float seg = length(d * vec3(1.0, 1.0, uL)); d /= seg;       // (one unit of the way: one nozzle radius)
  // where the line's inside the hull: a cylinder of radius H between the flame's two ends
  const float H = 1.9; float a = dot(d.xy, d.xy), b = dot(ro.xy, d.xy), c = dot(ro.xy, ro.xy) - H * H, q = b * b - a * c, t0 = 0.0, t1 = 1e4;
  if (a > 1e-7) { if (q <= 0.0) discard; q = sqrt(q); t0 = (-b - q) / a; t1 = (-b + q) / a; } 
  if (abs(d.z) > 1e-7) { float u = -ro.z / d.z, v = (1.0 - ro.z) / d.z; t0 = max(t0, min(u, v)); t1 = min(t1, max(u, v)); }
  t0 = max(t0, 0.0); if (t1 <= t0) discard;
  const int N = 22; float ds = (t1 - t0) / float(N), t = t0 + ds * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 sum = vec3(0.0); float thick = 0.0;
  for (int i = 0; i < N; i++, t += ds) {
    vec3 p = ro + d * t; float z = p.z, zr = z * uL, r = length(p.xy);
    if (r > H) continue;
    float n = texture(uN, vec3(p.xy * 0.17, zr * 0.075 - uT * 1.9)).r, m = texture(uN, vec3(p.xy * 0.41 + 0.3, zr * 0.19 - uT * 4.3)).r;
    float w = 0.12 + 0.95 * smoothstep(0.0, 0.8, z), q1 = r + ((n - 0.5) * 1.5 + (m - 0.5) * 0.7) * w;
    // the sheath: off the nozzle's lip, swelling a little, then torn away
    float E = (0.97 + 0.42 * smoothstep(0.0, 0.35, z)) * (1.0 - 0.72 * pow(z, 1.5));
    float body = smoothstep(E, E * 0.3, q1) * (1.0 - smoothstep(0.42, 0.98, z + (m - 0.5) * 0.55 + (n - 0.5) * 0.4)) * (0.45 + 1.1 * m) * (1.0 - smoothstep(0.84, 1.0, z));
    // the core, and the shocks that stand in it: a bright lens every couple of nozzle widths, with a cone running into each
    float rc = 0.5 * (1.0 - 0.55 * z), core = exp(-r * r / (rc * rc)) * exp(-3.4 * z) * (0.85 + 0.3 * m) * (1.0 - smoothstep(0.5, 0.85, z));
    float s = zr / 2.7 + 0.18, k = floor(s), f = s - k, lens = exp(-pow((f - 0.5) / 0.13, 2.0)) * exp(-r * r / 0.13), cone = exp(-pow((r - 0.62 * abs(2.0 * f - 1.0)) / 0.1, 2.0)) * 0.22;
    float dia = (lens + cone) * exp(-0.36 * k) * smoothstep(0.0, 0.05, z) * (1.0 - smoothstep(0.55, 0.8, z)) * (1.0 - 0.55 * uRich);
    float cool = clamp(z * 1.25 + r * 0.22 + (n - 0.5) * 0.5, 0.0, 1.0), blue = (1.0 - uRich) * (1.0 - smoothstep(0.05, 0.42, z));
    vec3 cb = mix(vec3(1.0, 0.66, 0.24), vec3(1.0, 0.36, 0.07), smoothstep(0.15, 0.6, cool)); cb = mix(cb, vec3(0.72, 0.12, 0.025), smoothstep(0.6, 1.0, cool)); cb = mix(cb, vec3(0.3, 0.38, 1.0), blue * 0.8);
    vec3 cc = mix(vec3(0.62, 0.76, 1.15), vec3(1.15, 0.86, 0.5), clamp(uRich + z * 1.6, 0.0, 1.0));
    sum += (cb * body * mix(0.42, 1.15, uRich) * (1.0 - 0.35 * z) + cc * core * mix(0.3, 0.7, uRich) + vec3(1.15, 1.0, 0.88) * dia * 2.6) * ds; thick += body * (1.0 - z) * (1.0 - z) * ds;
  }
  float dry = uDry * 0.05, g = uAB * 0.9 + dry; sum *= g;
  float al = (1.0 - exp(-thick * (0.25 + 0.45 * uRich))) * min(1.0, uAB * 1.3);
  if (max(sum.r, max(sum.g, sum.b)) < 0.002) discard;
  gl_FragColor = vec4(sum, al * 0.5);
  #include <colorspace_fragment>
}`;
  const GV = 'varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  // (down the nozzle: the hot end - dull red dry, with the turbine's dark hub in it; white-hot and the flame's rings lit)
  const GF = `uniform float uAB; uniform float uDry; uniform float uT; uniform float uRich; varying vec2 vU;
void main() { float r = length(vU); if (r > 1.0) discard; float a = atan(vU.y, vU.x), v = 0.75 + 0.25 * pow(abs(cos(a * 9.0)), 2.0), hub = smoothstep(0.2, 0.3, r), ring = exp(-pow((r - 0.42) / 0.06, 2.0)) + exp(-pow((r - 0.74) / 0.06, 2.0));
  vec3 dry = mix(vec3(0.5, 0.05, 0.008), vec3(1.0, 0.25, 0.04), smoothstep(1.0, 0.35, r)) * v * hub * uDry * 0.75;
  vec3 lit = (mix(vec3(0.7, 0.8, 1.3), vec3(1.5, 0.95, 0.45), uRich) * (0.55 + 0.9 * ring) + vec3(0.6, 0.3, 0.1)) * (0.92 + 0.08 * sin(uT * 61.0));
  gl_FragColor = vec4(mix(dry, lit * 1.6, clamp(uAB * 1.4, 0.0, 1.0)), 1.0);
  #include <colorspace_fragment>
}`;
  let tex = null;
  function noise(THREE) {
    if (tex) return tex; const N = 32, a = new Uint8Array(N * N * N); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, L = [4, 8, 16].map((n) => ({ n, v: Float32Array.from({ length: n * n * n }, rnd) }));
    const at = (q, x, y, z) => { const n = q.n, X = x * n, Y = y * n, Z = z * n, i = X | 0, j = Y | 0, k = Z | 0, e = (t) => t * t * (3 - 2 * t), u = e(X - i), v = e(Y - j), w = e(Z - k), g = (p, r, c) => q.v[((c % n) * n + (r % n)) * n + (p % n)], l = (p, r, t) => p + (r - p) * t;
      return l(l(l(g(i, j, k), g(i + 1, j, k), u), l(g(i, j + 1, k), g(i + 1, j + 1, k), u), v), l(l(g(i, j, k + 1), g(i + 1, j, k + 1), u), l(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), u), v), w); };
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = L.reduce((t, q, i) => t + at(q, x / N, y / N, z / N) * [0.5, 0.32, 0.18][i], 0); a[(z * N + y) * N + x] = Math.max(0, Math.min(255, Math.round(255 * (0.5 + (v - 0.5) * 1.7)))); }
    tex = new THREE.Data3DTexture(a, N, N, N); tex.format = THREE.RedFormat; tex.type = THREE.UnsignedByteType; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true;
    return tex;
  }
  function make(THREE, o) {
    const R = o.R, U = { uN: { value: noise(THREE) }, uAB: { value: 0 }, uDry: { value: 0 }, uT: { value: Math.random() * 9 }, uL: { value: 10 }, uRich: { value: o.rich || 0 } }, g = new THREE.Group();
    // (the hull the plume's looked for in: a tube a bit wider than the flame ever gets, closed at both ends)
    const hull = new THREE.CylinderGeometry(1.9, 1.9, 1, 20, 1, false); hull.translate(0, -0.5, 0); hull.rotateX(-Math.PI / 2);
    const fire = new THREE.Mesh(hull, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
    // (the camera inside it: its near side's behind you, so it's drawn by its far side)
    const eye = new THREE.Vector3(); fire.scale.setScalar(1e-3);
    fire.onBeforeRender = function (r, sc, cam) { eye.setFromMatrixPosition(cam.matrixWorld); fire.worldToLocal(eye); fire.material.side = Math.hypot(eye.x, eye.y) < 2.1 && eye.z > -0.05 && eye.z < 1.05 ? THREE.BackSide : THREE.FrontSide; };
    const hot = new THREE.Mesh(new THREE.CircleGeometry(R * 0.97, 28), new THREE.ShaderMaterial({ uniforms: U, vertexShader: GV, fragmentShader: GF, toneMapped: false }));
    hot.position.z = -(o.deep === undefined ? 0.35 * R : o.deep); fire.renderOrder = 6; fire.castShadow = hot.castShadow = false; fire.visible = hot.visible = false; g.add(fire, hot);
    const J = { g, fire, hot, R, size: 1, ab: 0, thr: 0,
      set(ab, thr, dt) {
        U.uT.value = (U.uT.value + (dt || 0)) % 1000; J.ab = ab; J.thr = thr; U.uAB.value = ab; U.uDry.value = thr;
        // (it flutters in length; lighting it, the flame runs out in a moment)
        const T = U.uT.value, fl = 1 + 0.035 * Math.sin(T * 47) + 0.03 * Math.sin(T * 29 + 1), L = (o.len || 17) * (0.22 + 0.78 * Math.sqrt(Math.max(0, ab))) * fl;
        fire.visible = ab > 0.02 || thr > 0.35; hot.visible = ab > 0.02 || thr > 0.06; U.uL.value = L; const k = R * J.size; fire.scale.set(k, k, k * L);
      } };
    return J;
  }
  root.HCJetFire = { make };
})(typeof self !== 'undefined' ? self : this);
