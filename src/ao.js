/* Hellcat Drive — ambient occlusion: the light from the sky and the surroundings can't get everywhere. Under a car, in its
   wheel arches, along the seams, where a tree meets the grass, some of it is blocked, and it's darker there.
   Done on the screen: a depth-only pass of what's near (half size, solid things only - no glass, no smoke), then for every
   pixel a dozen looks around it at how much stands up in front of its surface, then a blur that keeps to its own surface.
   The result goes into three.js's own lighting (its shader chunks), not over the finished picture: it takes away from the
   light it should - the sky's and the reflections', a little of the sun's in the tightest corners - and glass, smoke, lamps
   and the sky stay clean. */
(function (root) {
  'use strict';
  const LAYER = 7, FAR = 160, lap = (k) => { if (root.HCLog) root.HCLog.lap(k); };
  // distance in 16 bits (as its log: 0.05 m .. 3 km), beside the occlusion in 8
  const PACK = `
vec2 aoPk(float z){ float l = clamp(log2(z * 20.0) / 16.0, 0.0, 1.0) * 255.0; return vec2(floor(l) / 255.0, fract(l)); }
float aoUz(vec2 p){ return exp2((floor(p.x * 255.0 + 0.5) + p.y) / 255.0 * 16.0) / 20.0; }`;
  const VS = 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }';

  function create(THREE, renderer, scene) {
    // (three.js copies a material's uniforms when it compiles it. These copy as themselves: one set, shared by them all)
    const same = (o) => { o.clone = () => o; return o; };
    const opt = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: false };
    const rtD = new THREE.WebGLRenderTarget(4, 4, Object.assign({}, opt, { depthBuffer: true }));
    rtD.texture.minFilter = rtD.texture.magFilter = THREE.LinearFilter;          // (its color marks the vehicles, soft-edged: any of one in a pixel counts)
    rtD.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    const rtA = new THREE.WebGLRenderTarget(4, 4, opt), rtB = new THREE.WebGLRenderTarget(4, 4, opt);
    rtB.texture.isRenderTargetTexture = false;          // (or the copying above drops it)
    const uTex = same(rtB.texture), uAO = same(new THREE.Vector4(1, 1, 0, 0));      // half-size pixels per pixel x, y; strength (0: off)

    const C = THREE.ShaderChunk, IF = '#if defined( STANDARD ) || defined( LAMBERT )\n';
    C.aomap_pars_fragment += '\n' + IF + `uniform sampler2D tScrAO;
uniform vec4 uScrAO;
${PACK}
float scrAO(float z) {
  vec2 p = gl_FragCoord.xy * uScrAO.xy - 0.5, f = fract(p); ivec2 i = ivec2(floor(p)), m = textureSize(tScrAO, 0) - 1;
  float s = 0.0, w = 0.0, tol = 0.02 + 0.02 * z + 2.5 * fwidth(z);
  for (int k = 0; k < 4; k++) {
    ivec2 o = ivec2(k & 1, k >> 1); vec4 t = texelFetch(tScrAO, clamp(i + o, ivec2(0), m), 0);
    float q = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) + 0.02;
    q *= max(0.0, 1.0 - abs(aoUz(t.gb) - z) / tol); s += q * t.r; w += q;
  }
  return w > 0.004 ? s / w : 1.0;      // (nothing of its own there - a window, something past the pass's reach: open)
}
#endif`;
    C.aomap_fragment += '\n' + IF + `  if (uScrAO.z > 0.0) {
    float ao = mix(1.0, scrAO(vViewPosition.z), uScrAO.z);
    reflectedLight.indirectDiffuse *= ao;
    reflectedLight.directDiffuse *= mix(1.0, ao, 0.4);
    #ifdef STANDARD
      reflectedLight.indirectSpecular *= mix(1.0, ao, 0.85);
      #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect *= mix(1.0, ao, 0.7);
      #endif
    #endif
  }
#endif`;
    for (const k of ['standard', 'physical', 'lambert']) { const u = THREE.ShaderLib[k].uniforms; u.tScrAO = { value: uTex }; u.uScrAO = { value: uAO }; }

    const quad = new THREE.Mesh(new THREE.BufferGeometry(), null), qs = new THREE.Scene(), qc = new THREE.Camera();
    quad.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); quad.frustumCulled = false; qs.add(quad);
    const pass = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    const aoMat = pass(`uniform highp sampler2D tD; uniform vec4 uP; uniform vec2 uNF; uniform float uScale;   // uP: size, tan of half the view across and up
${PACK}
float zAt(ivec2 p){ float d = texelFetch(tD, p, 0).r; return d >= 1.0 ? 1e4 : uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
vec3 pos(vec2 p, float z){ return vec3((p / uP.xy * 2.0 - 1.0) * uP.zw * z, -z); }
void main(){
  ivec2 ip = ivec2(gl_FragCoord.xy), m = ivec2(uP.xy) - 1; vec2 fp = gl_FragCoord.xy; float z = zAt(ip);
  if (z > 150.0) { gl_FragColor = vec4(1.0, aoPk(min(z, 3000.0)), 1.0); return; }
  vec3 P = pos(fp, z);
  // which way the surface faces: from its neighbours in depth, on whichever side is the same surface
  float zl = zAt(max(ip - ivec2(1, 0), ivec2(0))), zr = zAt(min(ip + ivec2(1, 0), m)), zd = zAt(max(ip - ivec2(0, 1), ivec2(0))), zu = zAt(min(ip + ivec2(0, 1), m));
  vec3 dx = abs(zl - z) < abs(zr - z) ? P - pos(fp - vec2(1, 0), zl) : pos(fp + vec2(1, 0), zr) - P;
  vec3 dy = abs(zd - z) < abs(zu - z) ? P - pos(fp - vec2(0, 1), zd) : pos(fp + vec2(0, 1), zu) - P;
  vec3 N = normalize(cross(dx, dy));
  float R = 0.85 + 0.022 * z, pr = min(R * uScale / z, uP.y * 0.22), sum = 0.0;
  if (pr < 1.5) { gl_FragColor = vec4(1.0, aoPk(z), 1.0); return; }
  // twelve looks, spiralling out - most of them close in - turned by a different angle in each pixel of a 4 x 4 tile
  ivec2 t = ip & 3; float j = (float((t.x * 5 + t.y * 7 + ((t.x ^ t.y) << 2)) & 15) + 0.5) / 16.0, a = j * 6.2832;
  for (int k = 0; k < 12; k++) {
    float r = (float(k) + 0.35 + 0.6 * fract(j * 7.0)) / 12.0; r = r * r * pr + 1.0; a += 2.3999632;
    ivec2 q = ip + ivec2(round(vec2(cos(a), sin(a)) * r));
    if (q.x < 0 || q.y < 0 || q.x > m.x || q.y > m.y) continue;
    vec3 v = pos(vec2(q) + 0.5, zAt(q)) - P; float vv = dot(v, v), l = sqrt(vv) + 1e-4;
    sum += max(0.0, (dot(v, N) - 0.003 - 0.0012 * z) / l - 0.06) * max(0.0, 1.0 - vv / (R * R));
  }
  float o = clamp(1.0 - 3.6 * sum / 12.0, 0.0, 1.0); o = pow(o, 1.4);
  gl_FragColor = vec4(mix(o, 1.0, smoothstep(80.0, 150.0, z)), aoPk(z), 1.0);
}`, { tD: { value: rtD.depthTexture }, uP: { value: new THREE.Vector4() }, uNF: { value: new THREE.Vector2() }, uScale: { value: 1 } });
    // (the blur: the 4 x 4 tile's sixteen angles together, leaving out what's at another depth)
    const blMat = pass(`uniform sampler2D tA;
${PACK}
void main(){
  ivec2 ip = ivec2(gl_FragCoord.xy), m = textureSize(tA, 0) - 1; vec4 c = texelFetch(tA, ip, 0); float z = aoUz(c.gb), s = 0.0, w = 0.0;
  // (how steeply the depth runs here, so a road seen edge-on is still one surface)
  float gx = aoUz(texelFetch(tA, min(ip + ivec2(1, 0), m), 0).gb) - z, gX = z - aoUz(texelFetch(tA, max(ip - ivec2(1, 0), ivec2(0)), 0).gb), gy = aoUz(texelFetch(tA, min(ip + ivec2(0, 1), m), 0).gb) - z, gY = z - aoUz(texelFetch(tA, max(ip - ivec2(0, 1), ivec2(0)), 0).gb);
  vec2 g = vec2(abs(gx) < abs(gX) ? gx : gX, abs(gy) < abs(gY) ? gy : gY);
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
    vec4 t = texelFetch(tA, clamp(ip + ivec2(x, y), ivec2(0), m), 0);
    float q = max(0.0, 1.0 - abs(aoUz(t.gb) - z - dot(g, vec2(x, y))) / (0.02 + 0.012 * z)); s += q * t.r; w += q; }
  gl_FragColor = vec4(w > 0.0 ? s / w : c.r, c.gb, 1.0);
}`, { tA: { value: rtA.texture } });

    // what goes in the depth pass: solid meshes, marked with a layer of their own (looked over every so often: cars come and go)
    let n = 0;
    const solid = (m) => !!m && !m.transparent && m.depthWrite !== false && m.visible !== false && m.colorWrite !== false && !m.isShaderMaterial && !m.wireframe;
    // (one-sided things only from their own side: from the driver's seat the outer skin isn't there)
    // (a body in one mesh with its glass: only the parts of it that are solid)
    // (each thing takes its depth material for the pass and gives its own back: one kind each for one- and two-sided, single and
    // instanced things. One material for the lot, three.js had to work its shader out again at every change from one to the other)
    const none = new THREE.MeshBasicMaterial({ visible: false }), list = [];
    // (its color: white where there's a vehicle, black for the rest - the motion blur leaves vehicles alone)
    const dep = (side, color) => new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false, side }), pair = (c) => [0, 1].map(() => [dep(THREE.FrontSide, c), dep(THREE.DoubleSide, c)]), WORLD = pair(0x000000), CARS = pair(0xffffff); let swayD = null;
    // (a vehicle's windows, and the name over it: marked as well, but not in the depths. transparent: drawn after everything solid, or the grass and trees behind went over the mark)
    const PANE = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false, depthWrite: false, transparent: true, forceSinglePass: true, side: THREE.DoubleSide }), TAG = new THREE.SpriteMaterial({ color: 0xffffff, fog: false, toneMapped: false, depthWrite: false, transparent: true });
    const pane = (m) => !!m && m.isMeshStandardMaterial && m.transparent && m.visible !== false && m.colorWrite !== false && m.blending === THREE.NormalBlending;
    const shadeI = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });      // (and the same for instanced things in the shadow map)
    const mark = () => { list.length = 0; const go = (o, car) => { look(o, car); car = car || !!o.userData.vehicle; for (const c of o.children) go(c, car); }; go(scene, false); };
    const look = (o, car) => {
      const D = car || o.userData.vehicle ? CARS : WORLD;
      // (the lights come along though nothing here is lit: a pass with a different number of them, and three.js goes over every
      // material in the game again, there and back, every frame)
      if (o.isLight) o.layers.enable(LAYER);
      if (o.isSprite && o.userData.nameTag) { o.layers.enable(LAYER); list.push({ o, m: null, t: TAG }); return; }
      if (!o.isMesh) return;
      if (o.material.userData && o.material.userData.sway && o.isInstancedMesh) { swayD = swayD || o.material.userData.sway(dep(THREE.FrontSide, 0x000000)); if (!o.customDepthMaterial) o.customDepthMaterial = shadeI; o.layers.enable(LAYER); list.push({ o, m: null, t: swayD }); return; }
      const m = o.material, I = D[o.isInstancedMesh ? 1 : 0], d = (x) => (!solid(x) || x.side === THREE.BackSide ? null : I[x.side === THREE.DoubleSide ? 1 : 0]);
      // (another car's fixed parts: the one mesh with all of them in stands in for them - batch.js)
      // (and the small bits of one that move are left out of it but for close to)
      // (nor is anything that isn't drawn at all: the parts that went into a merged one, on batch.js's layer 30)
      if (o.userData.shaded || o.layers.mask & 0x40000000) { o.layers.disable(LAYER); return; }
      if (o.userData.batch && o.userData.batch.shade) { if (m.side !== THREE.BackSide) { o.layers.enable(LAYER); list.push({ o, m: null, t: D[0][m.side === THREE.DoubleSide ? 1 : 0] }); } return; }
      if (o.isInstancedMesh && !o.customDepthMaterial) o.customDepthMaterial = shadeI;
      const t = Array.isArray(m) ? (m.some(d) ? m.map((x) => d(x) || none) : null) : d(m) || (D === CARS && pane(m) && !(o.layers.mask & 0x40000000) ? PANE : null);
      if (t) { o.layers.enable(LAYER); list.push({ o, m: null, t }); } else o.layers.disable(LAYER);
    };

    const size = new THREE.Vector2(), was = new THREE.Color();
    return {
      on: true, need: false, FAR, strength: 1, targets: { rtD, rtA, rtB }, uniform: uAO, mark,
      // draw the scene for this camera with it (into the canvas, or the target given)
      render(camera, to) {
        to = to || null;
        if (!(this.on || this.need) || !camera.isPerspectiveCamera) { uAO.z = 0; renderer.setRenderTarget(to); renderer.render(scene, camera); renderer.setRenderTarget(null); return; }
        renderer.getDrawingBufferSize(size);
        const w = Math.max(2, size.x >> 1), h = Math.max(2, size.y >> 1);
        if (rtA.width !== w || rtA.height !== h) { rtD.setSize(w, h); rtA.setSize(w, h); rtB.setSize(w, h); }
        if (n++ % 20 === 0) mark();
        const mask = camera.layers.mask, far = camera.far, bg = scene.background, sh = renderer.shadowMap.autoUpdate, mu = scene.matrixWorldAutoUpdate, ca = renderer.getClearAlpha(); renderer.getClearColor(was);
        uAO.z = 0;
        camera.layers.set(LAYER); camera.far = FAR; camera.updateProjectionMatrix(); scene.background = null; renderer.shadowMap.autoUpdate = false;
        for (const x of list) { x.m = x.o.material; x.o.material = x.t; }
        renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rtD); renderer.render(scene, camera); lap('drawing, depth');
        scene.matrixWorldAutoUpdate = false;
        for (const x of list) x.o.material = x.m;
        const e = camera.projectionMatrix.elements;
        aoMat.uniforms.uP.value.set(w, h, 1 / e[0], 1 / e[5]); aoMat.uniforms.uNF.value.set(camera.near, FAR); aoMat.uniforms.uScale.value = h * 0.5 * e[5];
        camera.layers.mask = mask; camera.far = far; camera.updateProjectionMatrix(); scene.background = bg;
        if (this.on) { quad.material = aoMat; renderer.setRenderTarget(rtA); renderer.render(qs, qc);
          quad.material = blMat; renderer.setRenderTarget(rtB); renderer.render(qs, qc); }
        renderer.setRenderTarget(to); renderer.shadowMap.autoUpdate = sh; renderer.setClearColor(was, ca);
        uAO.set(w / size.x, h / size.y, this.on ? this.strength : 0, 0);
        renderer.render(scene, camera); lap('drawing, scene');                 // (its matrices were worked out for the depth pass)
        renderer.setRenderTarget(null);
        scene.matrixWorldAutoUpdate = mu; uAO.z = 0;      // (the mirrors and anything else drawn go without)
      },
    };
  }
  root.HCAO = { create };
})(typeof self !== 'undefined' ? self : this);
