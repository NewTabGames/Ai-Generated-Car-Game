/* Hellcat Drive — from the light in the scene to the picture on the screen.
   The scene is drawn into a buffer that can hold more than white. What glows in it - lamps, flames, hot metal, the sun and
   its glints - spreads a soft halo (bloom), and then the whole picture goes through one ACES filmic curve, the way film takes
   it: bright colours ease off towards white instead of stopping dead. (It used to go on each surface by itself, before the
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
      // (a screen or a gauge face is to come out the colour it was drawn: taken back through the curve that's to come)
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
    rt.isXRRenderTarget = true;           // (what tells three.js to finish its colours here as it would on the canvas)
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
    const last = pass(`uniform sampler2D tS, tB; uniform float uB; ${CODE} ${ACES}
void main(){ vec3 c = texelFetch(tS, ivec2(gl_FragCoord.xy), 0).rgb; if (!(c.r + c.g + c.b < 1e4)) c = vec3(0.0);
  #ifdef HDR
    c = dec(c); if (uB > 0.0) c += texture2D(tB, gl_FragCoord.xy / vec2(textureSize(tS, 0))).rgb * uB; c = enc(aces(c));
    c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;      // (no bands in a night sky)
  #endif
  gl_FragColor = vec4(c, 1.0); }`, { tS: { value: rt.texture }, tB: { value: lev[0].texture }, uB: { value: 0 } }, { defines: HDR ? { HDR: '' } : {} });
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
      on: true, strength: 0.42, HDR, targets: { rt, lev },
      render(camera) {
        renderer.getDrawingBufferSize(size); const w = size.x, h = size.y;
        if (rt.width !== w || rt.height !== h) { rt.setSize(w, h); lev.forEach((t, i) => t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)))); }
        if (HDR && n++ % 20 === 0) mark();
        AO.render(camera, rt);
        const sh = renderer.shadowMap.autoUpdate, ac = renderer.autoClear; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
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
  // (for a shader that mixes its colours as they'll look on the screen, like the smoke's: laid out so they still do)
  const DISP = 'vec3 hcDisp(vec3 c){ c = clamp(c, 0.0, 1.0); vec3 d = c * c; d *= d; d *= d; return c * 0.93 + 0.95 * d * d; }';
  root.HCPost = { create, DISP };
})(typeof self !== 'undefined' ? self : this);
