/* Hellcat Drive — from the light in the scene to the picture on the screen.
   The scene is drawn into a buffer that can hold more than white. What glows in it - lamps, flames, hot metal, the sun and
   its glints - spreads a soft halo (bloom), and then the whole picture goes through one ACES filmic curve, the way film takes
   it: bright colors ease off towards white instead of stopping dead. (It used to go on each surface by itself, before the
   smoke, glass and flames were laid over it.)
   What glows is known, not guessed at from brightness: each solid surface writes how much of its light is its own into the
   buffer's alpha, and smoke or glass in front covers it as it covers the rest. */
(function (root) {
  'use strict';
  const VS = 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }';
  // the buffer holds gamma-coded light, so everything see-through blends the way it always did - only it doesn't stop at 1
  const CODE = `
vec3 dec(vec3 c){ c = max(c, vec3(0.0)); return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, vec3(lessThanEqual(c, vec3(0.04045)))); }
vec3 enc(vec3 c){ c = max(c, vec3(0.0)); return mix(1.055 * pow(c, vec3(0.41666)) - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }`;
  // ACES, as three.js has it (Stephen Hill's fit), and the way back
  const IN = [0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777], OUT = [1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602];
  const mat = (m) => 'mat3(' + m.map((x) => x.toFixed(6)).join(', ') + ')';
  const ACES = `
vec3 aces(vec3 c){ vec3 v = ${mat(IN)} * (c / 0.6); v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081); return clamp(${mat(OUT)} * v, 0.0, 1.0); }`;

  function create(THREE, renderer, scene, AO) {
    const inv = (m) => new THREE.Matrix3().fromArray(m).invert().toArray();
    const C = THREE.ShaderChunk, ext = renderer.extensions, HDR = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float');
    renderer.toneMapping = HDR ? THREE.CustomToneMapping : THREE.ACESFilmicToneMapping;
    if (!HDR) root.HCPost.DISP = 'vec3 hcDisp(vec3 c){ return c; }';
    if (HDR) {
      C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', 'vec3 CustomToneMapping( vec3 color ) { return toneMappingExposure * color; }');
      // (a screen or a gauge face is to come out the color it was drawn: taken back through the curve that's to come)
      C.colorspace_pars_fragment += `
#ifdef HC_RAW
vec3 hcBack(vec3 c){ vec3 y = clamp(${mat(inv(OUT))} * min(c, vec3(0.88)), 0.0, 0.9), a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.4329510 * y, k = -0.000090537 - 0.238081 * y; return max(vec3(0.0), 0.6 * (${mat(inv(IN))} * ((-b + sqrt(max(b * b - 4.0 * a * k, 0.0))) / (2.0 * a)))); }
#endif`;
      C.tonemapping_fragment += '\n#ifdef HC_RAW\n\tgl_FragColor.rgb = hcBack( gl_FragColor.rgb );\n#endif';
      C.opaque_fragment += `
#if defined( OPAQUE ) && ( defined( STANDARD ) || defined( LAMBERT ) ) && !defined( HC_LIT )
  { float hcE = max(totalEmissiveRadiance.r, max(totalEmissiveRadiance.g, totalEmissiveRadiance.b)); gl_FragColor.a = 1.0 - clamp(hcE / max(max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), 1e-3), 0.0, 1.0); }
#endif`;
    }
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: HDR ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4, depthBuffer: true, generateMipmaps: false });
    rt.texture.colorSpace = THREE.SRGBColorSpace; rt.texture.internalFormat = HDR ? 'RGBA16F' : 'RGBA8';
    rt.isXRRenderTarget = true;           // (what tells three.js to finish its colors here as it would on the canvas)
    const N = 6, lev = []; for (let i = 0; i < N; i++) lev.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));

    const pass = (fs, u, o) => new THREE.ShaderMaterial(Object.assign({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }, o || {}));
    const first = pass(`uniform sampler2D tS; ${CODE}
vec4 glow(vec2 uv){ vec4 t = texture2D(tS, uv); if (!(t.r + t.g + t.b + t.a < 1e4)) return vec4(0.0); vec3 c = min(dec(t.rgb), vec3(24.0)); float m = max(c.r, max(c.g, c.b)), e = clamp(1.0 - t.a, 0.0, 1.0);
  c *= e * smoothstep(0.35, 1.6, m) + 0.4 * (1.0 - e) * max(0.0, m - 4.0) / max(m, 1e-3); return vec4(c, 1.0) / (1.0 + max(c.r, max(c.g, c.b))); }
void main(){ vec2 p = 1.0 / vec2(textureSize(tS, 0)), uv = gl_FragCoord.xy * 2.0 * p;       // (each look weighed down by its brightness: one hot pixel doesn't twinkle)
  vec4 s = glow(uv + p * vec2(-1, -1)) + glow(uv + p * vec2(1, -1)) + glow(uv + p * vec2(-1, 1)) + glow(uv + p * vec2(1, 1)); gl_FragColor = vec4(s.rgb / max(s.a, 1e-4), 1.0); }`, { tS: { value: rt.texture } });
    const down = pass(`uniform sampler2D tS; uniform vec2 uS; void main(){ vec2 uv = gl_FragCoord.xy / uS, p = 1.0 / vec2(textureSize(tS, 0));
  gl_FragColor = (texture2D(tS, uv) * 4.0 + texture2D(tS, uv + p) + texture2D(tS, uv - p) + texture2D(tS, uv + vec2(p.x, -p.y)) + texture2D(tS, uv - vec2(p.x, -p.y))) / 8.0; }`, { tS: { value: null }, uS: { value: new THREE.Vector2() } });
    const up = pass(`uniform sampler2D tS; uniform vec2 uS; void main(){ vec2 uv = gl_FragCoord.xy / uS, p = 1.0 / vec2(textureSize(tS, 0)); vec2 q = vec2(p.x, -p.y) * 0.5, h = p * 0.5;
  gl_FragColor = (texture2D(tS, uv + vec2(p.x, 0.0)) + texture2D(tS, uv - vec2(p.x, 0.0)) + texture2D(tS, uv + vec2(0.0, p.y)) + texture2D(tS, uv - vec2(0.0, p.y)) + 2.0 * (texture2D(tS, uv + h) + texture2D(tS, uv - h) + texture2D(tS, uv + q) + texture2D(tS, uv - q))) / 12.0; }`,
      { tS: { value: null }, uS: { value: new THREE.Vector2() } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    // The sun's rays: the bright sky round it, wherever nothing's in the way, smeared outwards from it - what's in front of it leaves dark
    // streaks between. A few short passes, each reaching further than the last, are as good as one long one: each step so many
    // times nearer the sun than the last, and the pass before fills in just that much (evenly spaced ones left gaps nearer the sun: lines across the light)
    const rt3 = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    const U = { tS: { value: rt.texture }, tD: { value: AO.targets.rtD.depthTexture }, uV: { value: new THREE.Vector4() }, uSun: { value: new THREE.Vector3() } };
    const sky = pass(`uniform sampler2D tS; uniform highp sampler2D tD; uniform vec4 uV; uniform vec3 uSun; uniform vec2 uS; ${CODE}
void main(){ vec2 uv = gl_FragCoord.xy / uS; vec3 c = min(dec(texture2D(tS, uv).rgb), vec3(3.0)); if (!(c.r + c.g + c.b < 1e4) || texture2D(tD, uv).r < 1.0) c = vec3(0.0);
  float sd = dot(normalize(vec3((uv * 2.0 - 1.0) * uV.xy, -1.0)), uSun), l = dot(c, vec3(0.3, 0.6, 0.1)); gl_FragColor = vec4(c * smoothstep(0.3, 0.9, l) * (0.35 * smoothstep(0.86, 0.985, sd) + 0.65 * smoothstep(0.97, 0.9985, sd)), 1.0); }`, { tS: U.tS, tD: U.tD, uV: U.uV, uSun: U.uSun, uS: { value: new THREE.Vector2() } });
    const smear = pass(`uniform sampler2D tS; uniform vec2 uS, uC; uniform float uL; uniform int uN;
void main(){ vec2 uv = gl_FragCoord.xy / uS, d = uv - uC; vec3 s = vec3(0.0); float w = 0.0, k = 1.0, z = 1.0, f = pow(uL, 1.3);
  for (int i = 0; i < 16; i++) { if (i >= uN) break; vec2 q = uC + d * z; z *= uL; if (q.x >= 0.0 && q.y >= 0.0 && q.x <= 1.0 && q.y <= 1.0) s += texture2D(tS, q).rgb * k; w += k; k *= f; } gl_FragColor = vec4(s / w, 1.0); }`, { tS: { value: null }, uS: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector2() }, uL: { value: 1 }, uN: { value: 8 } });
    const last = pass(`uniform sampler2D tS, tB; uniform float uB; ${CODE} ${ACES}
uniform highp sampler2D tD; uniform sampler2D tM, tR; uniform vec4 uV, uRay, uFl; uniform mat4 uWas; uniform float uMB, uAsp; varying float vSee;
vec3 at(ivec2 p){ vec3 c = texelFetch(tS, p, 0).rgb; if (!(c.r + c.g + c.b < 1e4)) c = vec3(0.0); return dec(c); }
// what a lens does with the sun in the picture: a bloom of spikes round it, and its ghosts - the iris, over and over - on the line through the middle
float iris(vec2 p, float r, float soft){ float a = atan(p.y, p.x), k = cos(3.14159265 / 7.0) / cos(mod(a, 6.2831853 / 7.0) - 3.14159265 / 7.0); float d = length(p) / (r * mix(1.0, k, 0.8)); return smoothstep(1.0, 1.0 - soft, d) * (0.45 + 0.55 * smoothstep(0.3, 1.0, d)); }
vec3 flare(vec2 uv){ vec2 a = vec2(uAsp, 1.0), p = (uv - 0.5) * a, s = (uFl.xy - 0.5) * a, q = p - s; float d = length(q), an = atan(q.y, q.x); vec3 c = vec3(0.0);
  c += vec3(1.0, 0.86, 0.66) * (0.05 / (1.0 + 260.0 * d * d) + 0.5 * pow(abs(cos(an * 3.0 + 0.4)), 60.0) * exp(-9.0 * d) * 0.5 + 0.35 * exp(-abs(q.y) * 320.0 - abs(q.x) * 3.2));
  if (uFl.w > 1.5) { c += vec3(0.5, 0.75, 0.35) * 0.05 * iris(p + s * 0.32, 0.035, 0.12) + vec3(0.9, 0.5, 0.25) * 0.045 * iris(p + s * 0.62, 0.075, 0.08) + vec3(0.3, 0.5, 0.9) * 0.04 * iris(p + s * 1.15, 0.05, 0.1); }
  if (uFl.w > 2.5) { c += vec3(0.35, 0.8, 0.75) * 0.05 * iris(p - s * 0.45, 0.022, 0.2) + vec3(0.8, 0.35, 0.6) * 0.03 * iris(p + s * 1.55, 0.14, 0.06) + vec3(0.9, 0.8, 0.4) * 0.05 * iris(p + s * 0.85, 0.016, 0.3);
    float r = length(p + s * 0.5); c += 0.028 * vec3(smoothstep(0.03, 0.0, abs(r - 0.47)), smoothstep(0.03, 0.0, abs(r - 0.455)), smoothstep(0.03, 0.0, abs(r - 0.44))); }
  return c; }
void main(){ vec2 sz = vec2(textureSize(tS, 0)), uv = gl_FragCoord.xy / sz; vec3 c = at(ivec2(gl_FragCoord.xy));
  // (how far what's here has moved across the picture since the last frame, from how far off it is: that way, the colors along it. Vehicles stay sharp)
  // (the pictures of the depths and the vehicles are half the size: what's nearest of a few round about, or its edges come out in dots)
  if (uMB > 0.0) { vec2 h = 2.0 / sz; float car = texture2D(tM, uv).r, d = texture2D(tD, uv).r;
    for (int i = 0; i < 4; i++) { vec2 u = uv + h * vec2(i < 2 ? -1.0 : 1.0, (i & 1) == 0 ? -1.0 : 1.0); d = min(d, texture2D(tD, u).r); car = max(car, texture2D(tM, u).r); }
    if (car < 0.5) { float z = d >= 1.0 ? 2000.0 : uV.z * uV.w / (uV.w - d * (uV.w - uV.z)); vec4 q = uWas * vec4((uv * 2.0 - 1.0) * uV.xy * z, -z, 1.0);
    vec2 v = q.w > 0.05 ? (uv - (q.xy / q.w * 0.5 + 0.5)) * uMB : vec2(0.0); float l = length(v * sz), most = 0.03 * sz.x; if (l > most) { v *= most / l; l = most; }
    if (l > 1.0) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), w = 0.0; vec3 s = vec3(0.0); int n = l < 7.0 ? 5 : 9;
      // (added up as squares, near enough to light, and turned into it once at the end: a fraction of the work)
      for (int i = 0; i < 9; i++) { if (i >= n) break; vec2 u = uv + v * ((float(i) + j) / float(n) - 0.5); if (u.x < 0.0 || u.y < 0.0 || u.x >= 1.0 || u.y >= 1.0 || texture2D(tM, u).r > 0.02) continue; vec3 t = texelFetch(tS, ivec2(u * sz), 0).rgb; if (t.r + t.g + t.b < 1e3) { t = min(t, vec3(3.0)); s += t * t; w += 1.0; } } if (w > 0.5) c = dec(sqrt(s / w)); } } }
  #ifdef HDR
    if (uRay.w > 0.0) c += texture2D(tR, uv).rgb * uRay.w * uRay.rgb;
    if (uFl.z > 0.0 && vSee > 0.002) c += flare(uv) * uRay.rgb * uFl.z * vSee;
    if (uB > 0.0) c += texture2D(tB, gl_FragCoord.xy / vec2(textureSize(tS, 0))).rgb * uB; c = enc(aces(c));
    c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;      // (no bands in a night sky)
  #endif
  #ifndef HDR
    c = enc(c);
  #endif
  gl_FragColor = vec4(c, 1.0); }`, { tS: { value: rt.texture }, tB: { value: lev[0].texture }, uB: { value: 0 }, tD: U.tD, tM: { value: AO.targets.rtD.texture }, tR: { value: null }, tK: { value: rt3[0].texture }, uV: U.uV, uRay: { value: new THREE.Vector4(1, 1, 1, 0) }, uFl: { value: new THREE.Vector4() }, uWas: { value: new THREE.Matrix4() }, uMB: { value: 0 }, uAsp: { value: 1 } }, { defines: HDR ? { HDR: '' } : {},
      // (how much of the sun can be seen, once for the whole picture: a few looks at the sky round it)
      vertexShader: `uniform sampler2D tK; uniform vec4 uFl; uniform float uAsp; varying float vSee;
void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); vSee = 0.0; if (uFl.z > 0.0) { for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 u = uFl.xy + vec2(float(x) / uAsp, float(y)) * 0.007; if (u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0) vSee += smoothstep(0.3, 1.2, textureLod(tK, u, 0.0).g) / 9.0; } } }` });
    const RAYS = { low: { cut: 2, n: 8, L: 2, k: 0.22, fl: 1, f: 0.35 }, medium: { cut: 2, n: 12, L: 2, k: 0.38, fl: 2, f: 0.55 }, high: { cut: 1, n: 12, L: 3, k: 0.65, fl: 3, f: 0.9 } };
    const was = { on: false, vp: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion() }, _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector3();
    const quad = new THREE.Mesh(new THREE.BufferGeometry(), null), qs = new THREE.Scene(), qc = new THREE.Camera();
    quad.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); quad.frustumCulled = false; qs.add(quad);
    const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); };

    // screens and gauge faces (materials that ask for no tone mapping): marked now and then, cars come and go
    let n = 0; const seen = new WeakSet();
    // (and what's added on to the picture - flames, a jet's fire, neon on the ground - takes the alpha down as it goes on: it glows)
    const mark = () => scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isSprite) for (const m of [].concat(o.material)) if (m && !seen.has(m)) { seen.add(m);
      if (m.blending === THREE.AdditiveBlending && !m.premultipliedAlpha) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; }
      if (m.isMeshBasicMaterial && m.toneMapped === false && !m.userData.mirror && m.blending === THREE.NormalBlending) { m.defines = Object.assign({ HC_RAW: '' }, m.defines); m.needsUpdate = true; } } });
    // a mirror's picture, drawn just as the main one is (gamma-coded, tone mapping still to come), so it uses the very same
    // shaders: on three.js's own terms a buffer needs its own version of every one of them, and compiling those stopped the
    // game for seconds the first time you got in the driver's seat
    const mirrored = new WeakSet();
    const mirror = (rt, mat) => {
      if (mirrored.has(rt)) return; mirrored.add(rt); rt.dispose(); rt.isXRRenderTarget = true; rt.texture.colorSpace = THREE.SRGBColorSpace; rt.texture.internalFormat = 'RGBA8';
      mat.toneMapped = false; mat.userData.mirror = true; delete (mat.defines || {}).HC_RAW;
      mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + CODE).replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = dec(diffuseColor.rgb);'); };
      mat.customProgramCacheKey = () => 'mirror'; mat.needsUpdate = true;
    };
    const size = new THREE.Vector2();
    renderer.debug.checkShaderErrors = /[?&]debug/.test(root.location ? root.location.search : '');       // (asking waits for each one to finish)
    // every shader the scene needs, all at once and in the background (one by one, as things are first drawn, is seconds of waiting)
    const compile = (camera) => { if (HDR) mark(); return renderer.compileAsync(scene, camera); };
    return {
      mirror, compile,
      on: true, strength: 0.42, HDR, targets: { rt, lev, rays: rt3 }, blur: false, rays: 'off', sun: null, sunCol: new THREE.Color(1, 1, 1), shutter: 0.013,
      // dt: how long since the last picture, s (none: one drawn for some other reason, that nothing's blurred in)
      render(camera, dt) {
        renderer.getDrawingBufferSize(size); const w = size.x, h = size.y; if (w < 1 || h < 1) return;          // (the window squeezed away to nothing)
        if (rt.width !== w || rt.height !== h) { rt.setSize(w, h); lev.forEach((t, i) => t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)))); }
        if (HDR && n++ % 20 === 0) mark();
        const R = HDR && this.sun ? RAYS[this.rays] : null, blur = this.blur && dt > 0; AO.need = !!R || this.blur; AO.render(camera, rt);
        const e = camera.projectionMatrix.elements, L = last.uniforms; U.uV.value.set(1 / e[0], 1 / e[5], camera.near, AO.FAR); L.uAsp.value = w / h; L.uMB.value = 0; L.uRay.value.w = 0; L.uFl.value.z = 0;
        // (from one frame to the next; a cut to another camera isn't a movement)
        camera.matrixWorld.decompose(_p, _q, _s);
        if (blur && was.on && _p.distanceTo(was.p) < 7 && Math.abs(_q.dot(was.q)) > 0.992) { L.uWas.value.multiplyMatrices(was.vp, camera.matrixWorld); L.uMB.value = Math.min(2.2, this.shutter / dt); }
        if (this.blur && dt > 0) { was.on = true; was.p.copy(_p); was.q.copy(_q); was.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); } else if (!this.blur) was.on = false;
        const sh = renderer.shadowMap.autoUpdate, ac = renderer.autoClear; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
        if (R) {
          _v.copy(this.sun).transformDirection(camera.matrixWorldInverse); const x = _v.x * e[0] / -_v.z, y = _v.y * e[5] / -_v.z, out = Math.max(Math.abs(x), Math.abs(y)), k = _v.z < -0.05 ? 1 - THREE.MathUtils.smoothstep(out, 1.05, 1.9) : 0;
          if (k > 0) {
            const rw = Math.max(2, w >> (R.cut + 0)), rh = Math.max(2, h >> (R.cut + 0)); if (rt3[0].width !== rw || rt3[0].height !== rh) rt3.forEach((t) => t.setSize(rw, rh));
            U.uSun.value.copy(_v); sky.uniforms.uS.value.set(rw, rh); draw(sky, rt3[0]); const S = smear.uniforms; S.uS.value.set(rw, rh); S.uC.value.set(x * 0.5 + 0.5, y * 0.5 + 0.5); S.uN.value = R.n;
            let a = 0; for (let i = 0; i < R.L; i++) { const to = i & 1 ? 2 : 1; S.tS.value = rt3[a].texture; S.uL.value = Math.pow(0.08, 1 / Math.pow(R.n, R.L - i)); draw(smear, rt3[to]); a = to; }
            L.tR.value = rt3[a].texture; L.uRay.value.set(this.sunCol.r, this.sunCol.g, this.sunCol.b, R.k * k); L.uFl.value.set(x * 0.5 + 0.5, y * 0.5 + 0.5, R.f * (1 - THREE.MathUtils.smoothstep(out, 0.95, 1.08)), R.fl);
          }
        }
        const bloom = HDR && this.on; last.uniforms.uB.value = bloom ? this.strength : 0;
        if (bloom) {
          draw(first, lev[0]);
          for (let i = 1; i < N; i++) { down.uniforms.tS.value = lev[i - 1].texture; down.uniforms.uS.value.set(lev[i].width, lev[i].height); draw(down, lev[i]); }
          for (let i = N - 2; i >= 0; i--) { up.uniforms.tS.value = lev[i + 1].texture; up.uniforms.uS.value.set(lev[i].width, lev[i].height); draw(up, lev[i]); }
        }
        draw(last, null); renderer.shadowMap.autoUpdate = sh; renderer.autoClear = ac;
      },
    };
  }
  // (for a shader that mixes its colors as they'll look on the screen, like the smoke's: laid out so they still do)
  const DISP = 'vec3 hcDisp(vec3 c){ c = clamp(c, 0.0, 1.0); vec3 d = c * c; d *= d; d *= d; return c * 0.93 + 0.95 * d * d; }';
  root.HCPost = { create, DISP };
})(typeof self !== 'undefined' ? self : this);
