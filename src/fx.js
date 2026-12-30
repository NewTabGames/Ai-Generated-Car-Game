/* Hellcat Drive — effects: burnout smoke & dust (instanced soft billboards), skid marks, exhaust flames. */
(function (root) {
  'use strict';
  const DISP = () => (root.HCPost ? root.HCPost.DISP : 'vec3 hcDisp(vec3 c){ return c; }');

  // Four billowing puffs, drawn once: each a heap of round lobes with smaller ones budding off them, like a cauliflower.
  // rg: which way the surface faces there (so the light can come from where the sun is), a: how thick it is.
  function smokeTexture(THREE) {
    const S = 128, N = S * 2, px = new Uint8Array(N * N * 4), h = new Float32Array(S * S), b = new Float32Array(S * S);
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let q = 0; q < 4; q++) {
      const L = [];
      for (let i = 0; i < 9; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * S * 0.2; L.push([S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, S * (0.13 + 0.08 * rnd()), 0]); }
      for (let i = 0; i < 46; i++) { const p = L[i % 9], a = rnd() * 6.283, r = p[2] * (0.55 + 0.5 * rnd()); L.push([p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, S * (0.035 + 0.055 * rnd()), p[2] * 0.45 * rnd()]); }
      h.fill(0);
      for (const [x, y, r, z] of L) for (let j = Math.max(0, Math.floor(y - r)); j < Math.min(S, y + r + 1); j++) for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(S, x + r + 1); i++) {
        const d = r * r - (i - x) * (i - x) - (j - y) * (j - y); if (d <= 0) continue;
        const v = z + Math.sqrt(d), k = j * S + i, o = h[k], m = Math.max(o, v), n = Math.min(o, v); h[k] = m + 2.5 * Math.exp(-(m - n) / 4) * Math.min(1, n / 6); }
      // (nothing in smoke has a skin: the heap's blurred, twice over, or every lobe reads as a ball)
      for (let pass = 0; pass < 2; pass++) for (const st of [1, S]) { b.set(h); for (let j = 4; j < S - 4; j++) for (let i = 4; i < S - 4; i++) { const k = j * S + i; h[k] = (b[k - 4 * st] + b[k - 3 * st] + b[k - 2 * st] + b[k - st] + b[k] + b[k + st] + b[k + 2 * st] + b[k + 3 * st] + b[k + 4 * st]) / 9; } }
      const at = (i, j) => h[Math.max(0, Math.min(S - 1, j)) * S + Math.max(0, Math.min(S - 1, i))];
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        let gx = 0, gy = 0; for (let e = -1; e < 2; e++) { gx += at(i + 2, j + e) - at(i - 2, j + e); gy += at(i, j + 2 + e) - at(i, j - 2 + e); }
        gx /= -12; gy /= -12; const l = 1 / Math.sqrt(gx * gx + gy * gy + 1.4), r = Math.hypot(i - S / 2 + 0.5, j - S / 2 + 0.5) / (S / 2), k = (((q >> 1) * S + j) * N + (q & 1) * S + i) * 4;
        px[k] = 127.5 + 127 * gx * l; px[k + 1] = 127.5 + 127 * gy * l; px[k + 2] = 255;
        px[k + 3] = 255 * (1 - Math.exp(-at(i, j) / (S * 0.13))) * (r < 1 ? Math.min(1, 1.5 * (1 - r * r)) ** 1.5 : 0);
      }
    }
    const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  // the wisps: a tiling noise that eats into a puff, more as it ages (one channel)
  function wispTexture(THREE) {
    const S = 128, px = new Uint8Array(S * S * 4), hash = (x, y, s) => { let n = Math.imul(x + s * 131, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
    const vn = (u, v, c) => { const x = u * c, y = v * c, i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const g = (p, q) => hash((i + p) % c, (j + q) % c, c); return (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b; };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = i / S, v = j / S, w = 0.06 * vn(u, v, 4), n = 0.5 * vn((u + w) % 1, v, 5) + 0.3 * (1 - Math.abs(2 * vn(u, (v + w) % 1, 11) - 1)) + 0.2 * vn(u, v, 23), k = (j * S + i) * 4;
      px[k] = px[k + 1] = px[k + 2] = 255 * Math.max(0, Math.min(1, (n - 0.2) / 0.6)); px[k + 3] = 255; }
    const t = new THREE.DataTexture(px, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }

  // Smoke, dust and soot. Each puff is a billboard, but lit like a volume: its own lobes by which way they face the sun, and
  // the whole puff by how much of the cloud lies between it and the sun (worked out on a coarse grid every frame) - so a
  // thick cloud has a bright side and a dark side, and glows round its thin edges when the sun's behind it. The air moves
  // them: they curl and roll, get dragged along behind a passing car, and come apart into wisps. Hot smoke rises and slows
  // as it cools; dust hangs and settles.
  class Particles {
    constructor(THREE, scene, max) {
      this.max = max; this.n = 0;
      this.P = new Float32Array(max * 3); this.V = new Float32Array(max * 3);
      this.age = new Float32Array(max); this.life = new Float32Array(max);
      this.s0 = new Float32Array(max); this.gr = new Float32Array(max); this.a0 = new Float32Array(max);
      this.rot = new Float32Array(max); this.rv = new Float32Array(max); this.shade = new Float32Array(max); this.gnd = new Float32Array(max);
      // (carried round by a tyre for a moment before it's let go: which wheel, where round it, how fast, till when, how far along the axle)
      this.W = new Array(max).fill(null); this.th = new Float32Array(max); this.om = new Float32Array(max); this.hold = new Float32Array(max); this.off = new Float32Array(max);
      this.lit = new Float32Array(max); this.sky = new Float32Array(max); this.sd = new Float32Array(max); this.T = 0;
      // (an eight-sided billboard: the puffs are round, and a square's corners - a sixth of it - would be shaded for nothing)
      const base = new THREE.BufferGeometry(); { const p = [0, 0, 0], u = [0.5, 0.5], ix = [], r = 0.5 / Math.cos(Math.PI / 8); for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, x = Math.cos(a) * r, y = Math.sin(a) * r; p.push(x, y, 0); u.push(x + 0.5, y + 0.5); ix.push(0, k + 1, (k + 1) % 8 + 1); } base.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); base.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); base.setIndex(ix); }
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.uv = base.attributes.uv;
      this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.iPos.setUsage(THREE.DynamicDrawUsage);
      this.iData = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.iData.setUsage(THREE.DynamicDrawUsage);
      this.iGnd = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); this.iGnd.setUsage(THREE.DynamicDrawUsage);
      this.iLit = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.iLit.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iLit', this.iLit);   // sun reaching it, sky reaching it, how far gone, seed
      g.setAttribute('iPos', this.iPos); g.setAttribute('iData', this.iData); g.setAttribute('iGnd', this.iGnd);
      g.instanceCount = 0;
      this.geo = g;
      this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: smokeTexture(THREE) }, uWisp: { value: wispTexture(THREE) }, uLight: { value: new THREE.Color(0.6, 0.6, 0.6) }, uAmb: { value: new THREE.Color(0.5, 0.54, 0.6) }, uGnd: { value: new THREE.Color(0.34, 0.34, 0.33) }, uSun: { value: new THREE.Vector3(0, 1, 0) },
        // lamps on it, for the dark: position + reach, color, and (the headlights) the way they point and their beam's edge
        uLp: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 1)) }, uLc: { value: [0, 1, 2].map(() => new THREE.Color(0, 0, 0)) }, uLd: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, -1)) },
        // the car's tyres (centre, axle direction, radius + half width) for soft intersections, see setWheel
        uWc: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uWa: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(1, 0, 0)) },
        uWr: { value: [0, 1, 2, 3].map(() => new THREE.Vector2()) },
        // (cockpit view: puffs this close to the camera - in the cab with you - fade out; 0 = off)
        uNear: { value: 0 } }]);
      this.mat = new THREE.ShaderMaterial({
        uniforms: this.uniforms, transparent: true, depthWrite: false, fog: true,
        // Soft particles: a flat billboard that slices through a tyre or the ground leaves a hard straight edge (it read
        // as the tyre sinking into the track), so each fragment fades out as it nears a tyre's surface or the pavement
        vertexShader: `attribute vec3 iPos; attribute vec4 iData; attribute float iGnd; attribute vec4 iLit; varying vec4 vLit; varying vec2 vRot; varying vec2 vNuv; varying vec3 vLamp; uniform vec4 uLp[3]; uniform vec3 uLc[3]; uniform vec4 uLd[3]; varying vec2 vUv; varying float vA; varying float vShade;
varying vec3 vWp; varying float vGnd; varying vec4 vNear;
uniform vec3 uWc[4]; uniform vec2 uWr[4];
#include <fog_pars_vertex>
void main(){ float cell = floor(iLit.w * 4.0); vUv = (uv * 0.98 + 0.01 + vec2(mod(cell, 2.0), floor(cell * 0.5))) * 0.5; vLit = iLit; vA = iData.y; vShade = iData.w; vGnd = iGnd;
  float c = cos(iData.z), s = sin(iData.z); vRot = vec2(c, s);
  vNuv = (uv - 0.5) * 0.62 + vec2(iLit.w * 17.3, iLit.w * 5.1 - iLit.z * 0.35);
  vLamp = vec3(0.0);
  for (int k = 0; k < 3; k++) { vec3 lv = iPos - uLp[k].xyz; float ld = length(lv); vLamp += uLc[k] / (1.0 + 5.0 * ld * ld / (uLp[k].w * uLp[k].w)) * smoothstep(uLd[k].w, uLd[k].w + 0.12, uLd[k].w < 0.0 ? 1.0 : dot(lv / max(ld, 0.01), uLd[k].xyz)); }
  vec2 p = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * iData.x;
  // world position of this corner of the billboard (camera right / up from the view matrix)
  vWp = iPos + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * p.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * p.y;
  // which tyres this puff is close enough to touch (the per-pixel tyre test is the expensive part: most puffs skip it)
  for (int k = 0; k < 4; k++) vNear[k] = uWr[k].x > 0.0 && distance(iPos, uWc[k]) < uWr[k].x + uWr[k].y + 0.35 + 0.72 * iData.x ? 1.0 : 0.0;
  vec4 mvPosition = viewMatrix * vec4(iPos, 1.0); mvPosition.xy += p;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
        fragmentShader: `uniform sampler2D map; uniform sampler2D uWisp; uniform vec3 uGnd; uniform vec3 uSun; varying vec4 vLit; varying vec2 vRot; varying vec2 vNuv; varying vec3 vLamp; uniform vec3 uLight; uniform vec3 uAmb; varying vec2 vUv; varying float vA; varying float vShade;
uniform vec3 uWc[4]; uniform vec3 uWa[4]; uniform vec2 uWr[4]; uniform float uNear; varying vec3 vWp; varying float vGnd; varying vec4 vNear;
#include <fog_pars_fragment>
// distance along the view ray from the camera to tyre k (a cylinder: tread + both sidewalls), 1e9 if the ray misses it
float tyreHit(vec3 ro, vec3 rd, int k) {
  vec3 ax = uWa[k]; vec2 rw = uWr[k]; vec3 o = ro - uWc[k];
  float oa = dot(o, ax), da = dot(rd, ax);
  vec3 op = o - ax * oa, dp = rd - ax * da;
  float A = dot(dp, dp), B = dot(op, dp), C = dot(op, op) - rw.x * rw.x, th = 1e9;
  float disc = B * B - A * C;
  if (A > 1e-6 && disc > 0.0) { float t0 = (-B - sqrt(disc)) / A; if (t0 > 0.0 && abs(oa + t0 * da) <= rw.y) th = t0; }
  if (abs(da) > 1e-5) for (int s = 0; s < 2; s++) {
    float t1 = ((s == 0 ? -rw.y : rw.y) - oa) / da; vec3 q = op + dp * t1;
    if (t1 > 0.0 && dot(q, q) <= rw.x * rw.x) th = min(th, t1);
  }
  return th;
}
${DISP()}
void main(){ vec4 t = texture2D(map, vUv); if (t.a * vA < 0.004) discard;
  // (it doesn't just fade: the wisps' noise eats it away from its thin parts in)
  float w = texture2D(uWisp, vNuv).r, d = t.a * (0.35 + 1.15 * w), er = 0.02 + 0.26 * vLit.z, a = min(1.0, smoothstep(er, er + (vShade < 0.0 ? 0.5 : 0.85), d) * vA * (vShade < 0.0 ? 1.35 : 1.15));   // (soot's denser)
  if (a < 0.004) discard;
  // soft particles: fade a puff by how far it sits in front of whatever is behind it on this view ray - the pavement
  // or one of the car's tyres - so it never cuts a hard line through them
  vec3 rd = vWp - cameraPosition; float tf = length(rd); rd /= tf;
  if (uNear > 0.0) a *= smoothstep(uNear * 0.6, uNear * 1.5, tf);
  if (rd.y < -1e-4) a *= smoothstep(0.0, 0.45, (vGnd - cameraPosition.y) / rd.y - tf);
  for (int k = 0; k < 4; k++) {
    if (vNear[k] < 0.5) continue;
    float th = tyreHit(cameraPosition, rd, k);
    if (th < 1e8) a *= smoothstep(0.0, 0.3, th - tf);
  }
  if (a < 0.004) discard;
  // (shade: 0 tyre smoke white-grey .. 1 soil brown, 0.9 the grey dust off crushed stone; below 0 a diesel's soot, -1 black)
  vec3 base = vShade < 0.0 ? mix(vec3(0.9, 0.9, 0.92), vec3(0.07, 0.068, 0.066), min(1.0, -vShade)) : mix(vec3(0.9, 0.9, 0.92), vec3(0.72, 0.62, 0.49), min(vShade, 1.3)); if (vShade > 1.5) base = vec3(0.34, 0.25, 0.17); if (abs(vShade - 0.9) < 0.03) base = vec3(0.67, 0.665, 0.655);     // (over 1.5: a spray of mud)
  vec2 q = t.rg * 2.0 - 1.0; q = vec2(q.x * vRot.x - q.y * vRot.y, q.x * vRot.y + q.y * vRot.x);
  float nz = sqrt(max(0.0, 1.0 - dot(q, q)));
  vec3 n = (vec4(q, nz, 0.0) * viewMatrix).xyz;                       // (the lobe's own facing, in the world)
  float l = 0.5 + 0.5 * dot(n, uSun); l = mix(l, 0.6, 0.25) * (0.86 + 0.28 * w);       // (light gets round and through it: no hard edge)
  float thin = 1.0 - smoothstep(0.1, 0.75, d), fwd = pow(max(dot(rd, uSun), 0.0), 5.0);
  vec3 col = base * (mix(uGnd, uAmb, 0.5 + 0.5 * n.y) * vLit.y + uLight * vLit.x * (0.92 * l + 1.1 * fwd * (0.35 + thin)) + vLamp * (0.6 + 0.4 * nz));
  gl_FragColor = vec4(col, a);
  #include <fog_fragment>
  gl_FragColor.rgb = hcDisp(gl_FragColor.rgb);
}`,
      });
      this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
      scene.add(this.mesh);
      // the veil: a puff that has swallowed the camera is just an even haze over the whole view, but drawn as a
      // billboard it fills every pixel on screen once per puff (a dense cloud around the camera = hundreds of
      // full-screen layers, the lag in a monster truck's dirt roost). Those puffs are handed to one flat full-screen
      // layer instead (a child of the puffs, so it hides with them in the cockpit)
      this.veilU = { uCol: { value: new THREE.Color() }, uA: { value: 0 } };
      this.veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.veilU, transparent: true, depthTest: false, depthWrite: false,
        vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: DISP() + ' uniform vec3 uCol; uniform float uA; void main(){ gl_FragColor = vec4(hcDisp(uCol), uA); }' }));
      this.veil.frustumCulled = false; this.veil.renderOrder = 6; this.veil.visible = false;
      this.mesh.add(this.veil);
      this.coverage = 0; this.budget = 1;
      this.fill = 20;           // screens' worth of puff pixels drawn per frame at most (the game trims it on a slow GPU)
    }
    // the camera the puffs are seen from (screen coverage, the veil)
    setCamera(cam) { this.cam = cam; }
    // seen from inside a cab: puffs within ~r m of the camera fade away (they'd be in the cab) and there's no veil
    setNear(r) { this.uniforms.uNear.value = r || 0; }
    emit(x, y, z, vx, vy, vz, size, grow, life, alpha, shade) {
      let i;
      if (this.n < this.max) i = this.n++;
      else { i = Math.floor(Math.random() * this.max); }
      this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z;
      this.V[i * 3] = vx; this.V[i * 3 + 1] = vy; this.V[i * 3 + 2] = vz;
      this.age[i] = 0; this.life[i] = life; this.s0[i] = size; this.gr[i] = grow; this.a0[i] = alpha;
      this.rot[i] = Math.random() * 6.28; this.rv[i] = (Math.random() - 0.5) * 2.2; this.lit[i] = -1; this.sd[i] = Math.random(); this.shade[i] = shade;
      this.gnd[i] = this.groundY !== undefined ? this.groundY : y - 0.2; this.W[i] = null; return i;
    }
    // puff i goes round with wheel R (see Clods) for hold seconds: from th (0 where it touches the ground, going up the back of it) at om rad/s, off m along the axle
    ride(i, R, th, om, hold, off) { this.W[i] = R; this.th[i] = th; this.om[i] = om; this.hold[i] = hold; this.off[i] = off; }
    // ground height under the next emissions (the particles fade out into it rather than cutting a hard line)
    setGround(h) { this.groundY = h; }
    // tyre k (0..3) for the soft intersections: centre, axle direction, radius, half width (r = 0 disables it)
    setWheel(k, c, axis, r, hw) { const u = this.uniforms; u.uWc.value[k].copy(c); u.uWa.value[k].copy(axis); u.uWr.value[k].set(r, hw); }
    update(dt, windX, windZ, groundFn) {
      const P = this.P, V = this.V, seen = this.dr, T = this.T += dt, K = this.wake && this.wake.v > 3 ? this.wake : null;
      for (let i = 0; i < this.n; i++) {
        this.age[i] += dt;
        if (this.age[i] >= this.life[i]) {
          const j = --this.n;
          if (i !== j) {
            P[i * 3] = P[j * 3]; P[i * 3 + 1] = P[j * 3 + 1]; P[i * 3 + 2] = P[j * 3 + 2];
            V[i * 3] = V[j * 3]; V[i * 3 + 1] = V[j * 3 + 1]; V[i * 3 + 2] = V[j * 3 + 2];
            this.age[i] = this.age[j]; this.life[i] = this.life[j]; this.s0[i] = this.s0[j]; this.gr[i] = this.gr[j];
            this.a0[i] = this.a0[j]; this.rot[i] = this.rot[j]; this.rv[i] = this.rv[j]; this.shade[i] = this.shade[j]; this.gnd[i] = this.gnd[j]; this.lit[i] = this.lit[j]; this.sky[i] = this.sky[j]; this.sd[i] = this.sd[j];
            this.W[i] = this.W[j]; this.th[i] = this.th[j]; this.om[i] = this.om[j]; this.hold[i] = this.hold[j]; this.off[i] = this.off[j];
          }
          i--; continue;
        }
        if (this.W[i]) {
          const R = this.W[i], k = i * 3, th = this.th[i] += this.om[i] * dt, s = Math.sin(th), c = Math.cos(th), r = R.r + 0.22 * (this.s0[i] + this.gr[i] * Math.pow(this.age[i], 0.65)), v = this.om[i] * r, o = this.off[i];
          P[k] = R.x - (R.fx * s + R.ux * c) * r + R.ax * o; P[k + 1] = Math.max(this.gnd[i] + 0.05, R.y - (R.fy * s + R.uy * c) * r + R.ay * o); P[k + 2] = R.z - (R.fz * s + R.uz * c) * r + R.az * o;
          V[k] = R.vx + (R.ux * s - R.fx * c) * v; V[k + 1] = R.vy + (R.uy * s - R.fy * c) * v; V[k + 2] = R.vz + (R.uz * s - R.fz * c) * v; this.rot[i] += this.om[i] * dt * 0.6;
          if (this.age[i] > this.hold[i]) this.W[i] = null; continue;
        }
        const k = i * 3, age = this.age[i], sh = this.shade[i], x = P[k], y = P[k + 1], z = P[k + 2], o = this.sd[i] * 1.5;
        // (thrown out fast, it's stopped by the air within a second and then goes where the air goes)
        const drag = Math.exp(-dt * (0.9 + 2.4 * Math.exp(-2.2 * age)));
        // eddies: a slow swirl a few metres across and a quicker one about a metre, the same air for neighbouring puffs
        // (the ones nobody can see only drift)
        const w = dt * Math.min(1, age * 3) * (sh > 0 ? 0.7 : 1);
        if (seen && !seen[i] && age > 0.1) { V[k] = V[k] * drag + windX * (1 - drag); V[k + 2] = V[k + 2] * drag + windZ * (1 - drag); V[k + 1] = V[k + 1] * drag + dt * (sh > 0 ? 0.35 - 0.55 * Math.min(1, age * 0.7) : 0.3 + 1.7 * Math.exp(-0.7 * age)); } else {
        V[k] = V[k] * drag + windX * (1 - drag) + w * (1.5 * Math.sin(0.9 * y + 0.7 * z + 0.8 * T) + 1.7 * Math.sin(2.3 * z - 1.9 * y + 1.7 * T + o));
        V[k + 2] = V[k + 2] * drag + windZ * (1 - drag) + w * (1.5 * Math.sin(0.8 * x - 0.9 * y - 0.7 * T) + 1.7 * Math.sin(2.1 * x + 2.0 * y - 1.5 * T + o));
        V[k + 1] = V[k + 1] * drag + w * (0.7 * Math.sin(0.8 * x + 0.6 * z + 0.9 * T) + 1.1 * Math.sin(2.2 * x - 2.0 * z + 1.9 * T + o))
          + dt * (sh > 0 ? 0.35 - 0.55 * Math.min(1, age * 0.7) : 0.3 + 1.7 * Math.exp(-0.7 * age)); }
        if (K) {          // (the hole a moving car leaves in the air: what's near its tail is pulled along and rolled up)
          const dx = x - K.x, dy = y - K.y, dz = z - K.z, f = Math.exp(-(dx * dx + dy * dy + dz * dz) / (K.r * K.r)) * Math.min(1, dt * 3.5);
          V[k] += (K.vx * 0.5 - V[k]) * f; V[k + 2] += (K.vz * 0.5 - V[k + 2]) * f; V[k + 1] += K.v * 0.05 * f;
        }
        P[k] += V[k] * dt; P[k + 1] += V[k + 1] * dt; P[k + 2] += V[k + 2] * dt;
        const low = this.gnd[i] + 0.16 * (this.s0[i] + this.gr[i] * Math.pow(age, 0.65)); if (P[k + 1] < low && sh >= 0) { P[k + 1] += (low - P[k + 1]) * Math.min(1, dt * 6); if (V[k + 1] < 0) V[k + 1] *= 0.8; }
        this.rot[i] += this.rv[i] * dt * (0.25 + Math.exp(-1.2 * age));
      }
      // (hidden altogether, in most cockpits: nothing more to work out)
      if (!this.mesh.visible) { this.geo.instanceCount = 0; this.coverage = this.coverageAll = 0; this.budget = 1; if (seen) seen.fill(1); return; }
      const cam = this.cam, szA = this.szA || (this.szA = new Float32Array(this.max)), alA = this.alA || (this.alA = new Float32Array(this.max)), dA = this.dA || (this.dA = new Float32Array(this.max)), dr = this.dr || (this.dr = new Uint8Array(this.max)), inCab = this.uniforms.uNear.value > 0;
      // Fill budget. Each puff costs the pixels it covers, and a cloud around the camera covers the whole screen
      // hundreds of times over (a monster truck's dirt roost: 900+ screens a frame, a slideshow). So: find how big on
      // screen (ph, half-height in half-screens) a puff may be for the drawn ones to fill at most FILL screens; bigger
      // ones - the nearest, blurriest ones, which are an even haze by then anyway - fade into the veil instead
      const e = cam ? cam.matrixWorldInverse.elements : null, th = cam ? Math.tan(cam.fov * Math.PI / 360) : 1, asp = cam ? cam.aspect : 1;
      const phA = this.phA || (this.phA = new Float32Array(this.max)), arA = this.arA || (this.arA = new Float32Array(this.max));
      const hist = this.hist || (this.hist = new Float32Array(Particles.NB));
      hist.fill(0);
      let covAll = 0;
      for (let i = 0; i < this.n; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        const size = this.s0[i] + this.gr[i] * Math.pow(this.age[i], 0.65);
        // (soot is thick right out of the pipe: it fades in at once)
        szA[i] = size; alA[i] = this.a0[i] * Math.min(1, this.age[i] * (this.shade[i] < 0 ? 30 : 12)) * Math.pow(1 - this.age[i] / this.life[i], 1.25)
          * (this.shade[i] >= 0 ? 1 / (1 + (this.shade[i] === 0 ? 0.7 : 0.45) * Math.max(0, size / this.s0[i] - 1)) : 1);     // (tyre smoke, and dust not quite as much: the same smoke in a bigger puff is thinner - dense at the tyre, see-through a few metres on)
        phA[i] = -1;
        const d = e ? -(e[2] * x + e[6] * y + e[10] * z + e[14]) : -1e9;
        dA[i] = d; dr[i] = d > -0.5 * size || inCab ? 1 : 0;      // (what's behind the camera isn't drawn - but from a cab it's in the mirrors)
        if (d <= -0.5 * size) continue;                     // behind the camera
        const dd = Math.max(0.25, d), ph = 0.5 * size / (dd * th), pw = ph / asp;
        const cx = (e[0] * x + e[4] * y + e[8] * z + e[12]) / (dd * th * asp), cy = (e[1] * x + e[5] * y + e[9] * z + e[13]) / (dd * th);
        const area = Math.max(0, Math.min(1, cx + pw) - Math.max(-1, cx - pw)) * Math.max(0, Math.min(1, cy + ph) - Math.max(-1, cy - ph)) / 4;
        phA[i] = ph; arA[i] = area; covAll += area;
        hist[Particles.bin(ph)] += area;
      }
      // the size cut-off: smallest on-screen puffs first until the budget is spent (never past ~1.4: a puff that
      // big covers the whole view), eased so puffs don't flicker across it
      let cut = 1.4, sum = 0;
      for (let b = 0; b < Particles.NB; b++) {
        if (sum + hist[b] > this.fill) { cut = Math.min(cut, Particles.edge(b) * Math.pow(Particles.edge(b + 1) / Particles.edge(b), (this.fill - sum) / hist[b])); break; }
        sum += hist[b];
      }
      this.cut = this.cut === undefined ? cut : this.cut + (cut - this.cut) * Math.min(1, dt * (cut < this.cut ? 8 : 2));
      const c0 = this.cut;
      let cov = 0, clear = 1, vw = 0, vs = 0;
      for (let i = 0; i < this.n; i++) {
        const ph = phA[i];
        if (ph < 0) continue;
        const f = Math.max(0, Math.min(1, (c0 - ph) / (0.3 * c0)));
        if (f < 1) { const c = (1 - f) * alA[i] * 0.45 * arA[i]; clear *= 1 - c; vw += c; vs += c * (Math.abs(this.shade[i] - 0.9) < 0.03 ? 0.25 : this.shade[i]); }
        alA[i] *= f; if (f <= 0 || (alA[i] < 0.005 && this.age[i] > 0.2)) dr[i] = 0;               // (not drawn at all)
        cov += arA[i] * f;
      }
      if (this.n) this.shadeCloud(dt);
      // drawn from the back to the front (in 256 steps of depth: near enough, and quick)
      const ip = this.iPos.array, id = this.iData.array, ig = this.iGnd.array, il = this.iLit.array, NQ = 256, cnt = this.cnt || (this.cnt = new Int32Array(NQ + 1)), bk = this.bk || (this.bk = new Uint8Array(this.max));
      let d0 = 1e9, d1 = -1e9, out = 0; for (let i = 0; i < this.n; i++) if (dr[i]) { if (dA[i] < d0) d0 = dA[i]; if (dA[i] > d1) d1 = dA[i]; out++; }
      cnt.fill(0); const sc = (NQ - 1) / Math.max(1e-3, d1 - d0);
      for (let i = 0; i < this.n; i++) if (dr[i]) { const b = (d1 - dA[i]) * sc | 0; bk[i] = b; cnt[b + 1]++; }
      for (let b = 0; b < NQ; b++) cnt[b + 1] += cnt[b];
      for (let i = 0; i < this.n; i++) {
        if (!dr[i]) continue;
        const k = cnt[bk[i]]++, a = k * 4; ip[k * 3] = P[i * 3]; ip[k * 3 + 1] = P[i * 3 + 1]; ip[k * 3 + 2] = P[i * 3 + 2]; ig[k] = this.gnd[i];
        id[a] = szA[i]; id[a + 1] = alA[i]; id[a + 2] = this.rot[i]; id[a + 3] = this.shade[i];
        il[a] = this.lit[i]; il[a + 1] = this.sky[i]; il[a + 2] = this.age[i] / this.life[i]; il[a + 3] = this.sd[i];
      }
      for (const a of [this.iPos, this.iData, this.iGnd, this.iLit]) { if (a.addUpdateRange) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, out) * a.itemSize); } a.needsUpdate = true; }       // (only the ones drawn go to the graphics card)
      this.geo.instanceCount = out;
      this.coverage = cov; this.coverageAll = covAll;
      // emission budget: a cloud already much bigger than the fill budget gets fewer (denser) new puffs
      this.budget = Math.max(0.08, Math.min(1, (90 - covAll) / 60));
      // (eased a little: the camera crossing a puff's edge shouldn't pop the whole view)
      const va = this.veilA = (this.veilA || 0) + (Math.min(0.85, 1 - clear) - (this.veilA || 0)) * Math.min(1, dt * 12);
      this.veil.visible = va > 0.003 && !(this.uniforms.uNear.value > 0);
      if (this.veil.visible) {
        // the puffs' own color (tyre smoke white-grey .. soil brown) under the same light, texture brightness ~0.8
        if (vw > 0) this.veilSh = vs / vw;
        const sh = this.veilSh || 0, u = this.uniforms, col = this.veilU.uCol.value;
        const lit = this._lit || (this._lit = col.clone());
        lit.copy(u.uLight.value).multiplyScalar(0.4).add(u.uAmb.value).multiplyScalar(0.92);
        if (sh < 0) { const k = Math.min(1, -sh); col.setRGB(0.9 - 0.83 * k, 0.9 - 0.832 * k, 0.92 - 0.854 * k).multiply(lit); }
        else if (sh > 1.5) col.setRGB(0.34, 0.25, 0.17).multiply(lit);
        else { const k = Math.min(sh, 1.3); col.setRGB(0.9 - 0.18 * k, 0.9 - 0.28 * k, 0.92 - 0.43 * k).multiply(lit); }
        this.veilU.uA.value = va;
      }
      void groundFn;
    }
    // how much sun and sky gets to each puff through the rest of the cloud: the smoke's thickness gathered into a coarse
    // grid of 1.2 m cells round it, then looked through from each puff - three steps towards the sun, two straight up
    shadeCloud(dt) {
      const NX = 28, NY = 10, C = 1.2, P = this.P, G = this.grid || (this.grid = new Float32Array(NX * NX * NY)), S = this.uniforms.uSun.value, n = this.n;
      let cx = 0, cz = 0, y0 = 1e9, m = 0; for (let i = 0; i < n; i++) { const a = this.alA[i] + 0.01; cx += P[i * 3] * a; cz += P[i * 3 + 2] * a; m += a; if (this.gnd[i] < y0) y0 = this.gnd[i]; }
      const ox = cx / m - NX * C / 2, oz = cz / m - NX * C / 2, oy = y0 - 0.6;
      G.fill(0);
      const at = (x, y, z, add) => {
        const gx = (x - ox) / C - 0.5, gy = (y - oy) / C - 0.5, gz = (z - oz) / C - 0.5, i = Math.floor(gx), j = Math.floor(gy), k = Math.floor(gz);
        if (i < 0 || j < 0 || k < 0 || i > NX - 2 || j > NY - 2 || k > NX - 2) return 0;
        const a = gx - i, b = gy - j, c = gz - k, q = (k * NY + j) * NX + i, u = q + NX, v = q + NX * NY, w = v + NX, a1 = 1 - a, b1 = 1 - b, c1 = 1 - c;
        if (add) { G[q] += add * a1 * b1 * c1; G[q + 1] += add * a * b1 * c1; G[u] += add * a1 * b * c1; G[u + 1] += add * a * b * c1; G[v] += add * a1 * b1 * c; G[v + 1] += add * a * b1 * c; G[w] += add * a1 * b * c; G[w + 1] += add * a * b * c; return 0; }
        return ((G[q] * a1 + G[q + 1] * a) * b1 + (G[u] * a1 + G[u + 1] * a) * b) * c1 + ((G[v] * a1 + G[v + 1] * a) * b1 + (G[w] * a1 + G[w + 1] * a) * b) * c;
      };
      for (let i = 0; i < n; i++) at(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], this.alA[i] * Math.min(9, this.szA[i] * this.szA[i]) * 0.3 / (C * C));
      const e = Math.min(1, dt * 9);
      for (let i = 0; i < n; i++) {
        if (!this.dr[i]) continue;
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let t = 0;
        for (const s of STEPS) t += at(x + S.x * s, y + S.y * s, z + S.z * s, 0);
        const L = 0.36 + 0.64 * Math.exp(-0.4 * t), U = 0.76 + 0.24 * Math.exp(-0.3 * (at(x, y + 1.1, z, 0) + at(x, y + 2.4, z, 0)));
        if (this.lit[i] < 0) { this.lit[i] = L; this.sky[i] = U; } else { this.lit[i] += (L - this.lit[i]) * e; this.sky[i] += (U - this.sky[i]) * e; }
      }
    }
    // a car going through it: its tail's place and speed, and how far it stirs the air
    setWake(x, y, z, vx, vz, r) { const w = this.wake || (this.wake = {}); w.x = x; w.y = y; w.z = z; w.vx = vx; w.vz = vz; w.v = Math.hypot(vx, vz); w.r = r; }
    // lamp k (0..2) on the smoke: where, its color times its strength, its reach (m); dir and edge (a cosine) for a beam
    setLamp(k, pos, color, i, reach, dir, edge) { const u = this.uniforms; u.uLp.value[k].set(pos.x, pos.y, pos.z, reach); u.uLc.value[k].set(color).multiplyScalar(i); if (dir) u.uLd.value[k].set(dir.x, dir.y, dir.z, edge); }
    // on-screen size bins for the fill budget: log-spaced half-heights 0.01 .. 3 half-screens
    static bin(ph) { return Math.max(0, Math.min(Particles.NB - 1, Math.floor(Math.log(ph / 0.01) / Math.log(300) * Particles.NB))); }
    static edge(b) { return 0.01 * Math.pow(300, b / Particles.NB); }
    // the light on it: the sun's color, strength and direction, and the sky's and the ground's glow by the time of day
    setLight(sunColor, sunI, preset, dir) {
      const u = this.uniforms; u.uLight.value.copy(sunColor).lerp(WHITE || (WHITE = sunColor.clone().setRGB(1, 1, 1)), 0.4).multiplyScalar(Math.min(0.54, sunI * 0.23)); u.uSun.value.copy(dir);
      if (preset === 'night') { u.uAmb.value.setRGB(0.05, 0.056, 0.078); u.uGnd.value.setRGB(0.026, 0.028, 0.034); }
      else if (preset === 'sunset') { u.uAmb.value.setRGB(0.47, 0.435, 0.47); u.uGnd.value.setRGB(0.3, 0.255, 0.245); }
      else { u.uAmb.value.setRGB(0.6, 0.625, 0.66); u.uGnd.value.setRGB(0.47, 0.465, 0.455); }
    }
  }

  Particles.NB = 48;
  const STEPS = [0.9, 2.1, 3.8]; let WHITE = null;

  class Skids {
    constructor(THREE, scene, max) {
      this.max = max; this.k = 0;
      const g = new THREE.BufferGeometry();
      this.pos = new Float32Array(max * 4 * 3); this.col = new Float32Array(max * 4 * 4);
      const idx = new Uint32Array(max * 6);
      for (let q = 0; q < max; q++) { const b = q * 4; idx.set([b, b + 2, b + 1, b + 1, b + 2, b + 3], q * 6); }
      g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      this.geo = g;
      // double-sided: a mark laid while reversing winds the other way
      this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
      scene.add(this.mesh);
      this.last = [null, null, null, null];
      this.patchT = [0, 0, 0, 0, 0, 0, 0, 0];
    }
    _quad(pts, rgb, h) {
      const q = this.k; this.k = (this.k + 1) % this.max;
      const P = this.pos, Cc = this.col, b = q * 4;
      for (let v = 0; v < 4; v++) {
        const [x, z, al] = pts[v];
        P[(b + v) * 3] = x; P[(b + v) * 3 + 1] = h(x, z) + 0.012; P[(b + v) * 3 + 2] = z;
        Cc[(b + v) * 4] = rgb[0]; Cc[(b + v) * 4 + 1] = rgb[1]; Cc[(b + v) * 4 + 2] = rgb[2]; Cc[(b + v) * 4 + 3] = Math.min(0.85, al * 0.8);
      }
      this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
    }
    // p: contact point, (fx,fz): wheel forward dir (XZ), w: tyre width, a: intensity 0..1, h(x,z): ground height,
    // rgb: mark color (rubber by default; soil for ruts on dirt / grass / gravel)
    add(wi, px, pz, fx, fz, w, a, h, rgb) {
      const L = this.last[wi];
      const rx = -fz, rz = fx; // lateral
      const cur = { x: px, z: pz, lx: px - rx * w / 2, lz: pz - rz * w / 2, rx: px + rx * w / 2, rz: pz + rz * w / 2, a };
      if (!L || a <= 0.02) { this.last[wi] = a > 0.02 ? cur : null; return; }
      const dx = px - L.x, dz = pz - L.z, d2 = dx * dx + dz * dz;
      if (d2 < 0.04) return;
      if (d2 > 9) { this.last[wi] = cur; return; }
      this._quad([[L.lx, L.lz, L.a], [L.rx, L.rz, L.a], [cur.lx, cur.lz, a], [cur.rx, cur.rz, a]], rgb || Skids.RUBBER, h);
      this.last[wi] = cur;
    }
    // burnout: a tyre spinning on the spot lays rubber right where it sits. Translucent patches stack up, so the
    // longer you hold it the blacker the spot gets (and it smears forward as the car creeps)
    patch(wi, px, pz, fx, fz, w, a, h, dt) {
      this.patchT[wi] += dt;
      if (this.patchT[wi] < 0.05) return;
      this.patchT[wi] = 0;
      const j = () => Math.random() - 0.5;
      const ang = j() * 0.08, c = Math.cos(ang), s = Math.sin(ang);
      const ux = fx * c - fz * s, uz = fx * s + fz * c, rx = -uz, rz = ux;
      const cx = px + ux * j() * 0.12 + rx * j() * 0.03, cz = pz + uz * j() * 0.12 + rz * j() * 0.03;
      const hl = 0.16 + Math.random() * 0.08, hw = w * (0.46 + Math.random() * 0.06), al = a * 0.2;
      this._quad([[cx - ux * hl - rx * hw, cz - uz * hl - rz * hw, al], [cx - ux * hl + rx * hw, cz - uz * hl + rz * hw, al],
        [cx + ux * hl - rx * hw, cz + uz * hl - rz * hw, al], [cx + ux * hl + rx * hw, cz + uz * hl + rz * hw, al]], Skids.RUBBER, h);
    }
    break(wi) { this.last[wi] = this.last[wi + 4] = null; }      // (wi + 4: the other tyre of a twin)
    static get RUBBER() { return [0.018, 0.018, 0.02]; }
    clear() { this.pos.fill(0); this.col.fill(0); this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true; this.last = [null, null, null, null]; }
  }

  // Exhaust fire: backfires, and the nitro cars' burning zoomies. A backfire is a slug of burning gas shot out along the
  // pipe: a run of small fireballs leaving one after another, the first fastest, that swell, slow in the air (and are left
  // behind by a moving car), and tear apart into ragged red ends within a tenth of a second or so - with a glow round the
  // tip, and on the hard ones a few bits of hot carbon thrown out. Everything is one instanced draw, and nothing is drawn
  // when nothing's burning. Each ball faces the camera and is stretched the way it's going, so from the side it's a tongue
  // and from straight behind (the chase camera) a round burst.
  const FLAME_V = `attribute vec4 iP; attribute vec4 iQ; attribute vec3 iV; varying vec2 vP; varying vec4 vQ;
void main(){ vP = position.xy * 2.0; vQ = iQ;
  vec4 mv = modelViewMatrix * vec4(iP.xyz, 1.0); vec2 d = (modelViewMatrix * vec4(iV, 0.0)).xy; float l = length(d);
  vec2 ay = l > 1e-4 ? d / l : vec2(0.0, 1.0), ax = vec2(ay.y, -ay.x);
  mv.xy += (ax * position.x + ay * position.y * (1.0 + l)) * iP.w;
  gl_Position = projectionMatrix * mv; }`;
  // iQ: age 0..1, seed, brightness, kind (0 fire, 1 spark, 2 glow)
  const FLAME_F = `varying vec2 vP; varying vec4 vQ;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){ float r = length(vP), age = vQ.x;
  if (r > 1.0) discard;
  if (vQ.w > 1.5) { float g = (1.0 - r); gl_FragColor = vec4(vec3(1.0, 0.42, 0.12) * g * g * vQ.z, 0.0); return; }
  if (vQ.w > 0.5) { float g = smoothstep(1.0, 0.1, r) * vQ.z * (1.0 - age); gl_FragColor = vec4(mix(vec3(1.0, 0.3, 0.05), vec3(1.0, 0.85, 0.5), 1.0 - age) * g, g * 0.5); return; }
  vec2 q = vP * 1.7 + vec2(vQ.y * 61.0, vQ.y * 37.0 - age * 1.6);
  float n = n2(q) * 0.6 + n2(q * 2.3 + 7.0) * 0.4;
  float body = 1.0 - r - (n - 0.25) * (0.5 + 0.9 * age);            // (eaten away from the outside as it burns out)
  float a = smoothstep(0.0, 0.3, body) * (1.0 - smoothstep(0.55, 1.0, age));
  if (a < 0.004) discard;
  float t = clamp(body * 1.7 * (1.25 - age) * vQ.z + 0.1, 0.0, 1.2);  // how hot: white-yellow at the heart, orange, dull red edges
  vec3 c = mix(vec3(0.62, 0.07, 0.015), vec3(1.0, 0.4, 0.06), smoothstep(0.08, 0.42, t));
  c = mix(c, vec3(1.0, 0.8, 0.36), smoothstep(0.4, 0.75, t)); c = mix(c, vec3(1.0, 0.97, 0.88), smoothstep(0.72, 1.05, t));
  c = mix(c, vec3(0.35, 0.5, 1.0), 0.45 * smoothstep(0.16, 0.0, age) * smoothstep(0.25, 0.75, r));   // (blue where it leaves the pipe)
  gl_FragColor = vec4(c * a * 0.82, a * 0.62); }`;                          // (mostly added on, but it covers too: it has to show against a bright sky)
  class Flames {
    // size: 1 for a big V8's pipes. light: a flash that lights the ground (only the player's own: a light joining the scene
    // recompiles every material)
    constructor(THREE, parent, tips, opt) {
      const o = opt || {}, MAX = this.max = Math.min(260, 60 + tips.length * 16);
      this.tips = tips.map((t) => ({ p: t.clone(), d: (t.dir ? t.dir.clone() : new THREE.Vector3(0, 0, 1)).normalize() }));
      this.size = o.size || 1; this.n = 0; this.lvl = 0; this.acc = 0; this.flash = 0; this.next = 0;
      this.S = new Float32Array(MAX * 12);        // x y z  vx vy vz  age life  size0 size1  bright kind
      this.seed = new Float32Array(MAX);
      const base = new THREE.PlaneGeometry(1, 1), g = this.geo = new THREE.InstancedBufferGeometry();
      g.index = base.index; g.attributes.position = base.attributes.position;
      const at = (name, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
      this.iP = at('iP', 4); this.iQ = at('iQ', 4); this.iV = at('iV', 3); g.instanceCount = 0;
      this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: FLAME_V, fragmentShader: FLAME_F, transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
      this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false; parent.add(this.mesh);
      if (o.light) { this.light = new THREE.PointLight(0xff7a2a, 0, 8, 2); if (this.tips.length) this.light.position.copy(this.tips[0].p); parent.add(this.light); }
    }
    _add(t, speed, spread, age, life, s0, s1, bright, kind) {
      if (this.n >= this.max) return;
      const i = this.n++, S = this.S, k = i * 12, r = () => (Math.random() - 0.5) * 2 * spread * speed;
      S[k] = t.p.x; S[k + 1] = t.p.y; S[k + 2] = t.p.z; S[k + 3] = t.d.x * speed + r(); S[k + 4] = t.d.y * speed + r(); S[k + 5] = t.d.z * speed + r();
      S[k + 6] = age; S[k + 7] = life; S[k + 8] = s0; S[k + 9] = s1; S[k + 10] = bright; S[k + 11] = kind; this.seed[i] = Math.random();
    }
    // one backfire: v ~0.3 a crackle's spit of flame, 1 a bang, more on a wild tune. Out of one pipe or, the hard ones,
    // several (of a row of short stacks, two or three)
    pop(v) {
      const T = this.tips; if (!T.length) return;
      v = Math.min(2, v || 1); const z = this.size * (0.55 + 0.45 * v), few = v < 0.6;
      const m = few ? 1 : Math.min(T.length, T.length > 4 ? 2 + (Math.random() * 2 | 0) : Math.random() < 0.6 ? T.length : 1);
      this.next = (this.next + 1 + (Math.random() * T.length | 0)) % T.length;
      for (let q = 0; q < m; q++) {
        const t = T[(this.next + q * Math.max(1, Math.floor(T.length / m))) % T.length], N = few ? 4 : 7 + Math.round(3 * v);
        for (let i = 0; i < N; i++) {
          const f = i / N;
          this._add(t, (9 - 5.5 * f) * z * (0.8 + 0.4 * Math.random()), 0.05 + 0.08 * f, -f * (few ? 0.02 : 0.05) - q * 0.012, (few ? 0.07 : 0.1) + 0.07 * v * Math.random(), 0.1 * z, (few ? 0.26 : 0.36) * z * (0.8 + 0.5 * Math.random()), 0.75 + 0.35 * v * (1 - 0.5 * f), 0);
        }
        this._add(t, 1, 0, 0, few ? 0.07 : 0.13, 0.7 * z, 1.1 * z, 0.32 * Math.min(1.3, v), 2);
        if (v > 0.85) for (let i = 0, k = 2 + Math.random() * 4 * v; i < k; i++) this._add(t, (4 + 7 * Math.random()) * Math.sqrt(this.size), 0.22, 0, 0.25 + 0.4 * Math.random(), 0.02 * Math.sqrt(this.size), 0.012 * Math.sqrt(this.size), 1.3, 1);
        if (this.light) this.light.position.copy(t.p).addScaledVector(t.d, 0.3 + 0.35 * z);
      }
      this.flash = Math.max(this.flash, v);
    }
    // continuous burn 0..1 (nitro: every pipe lit under power, flickering up and back out of the zoomies)
    burn(v) { this.lvl = v; }
    // back: how fast the air goes by, m/s (the car's own speed: the fire's left behind it)
    update(dt, back) {
      const S = this.S, lvl = this.lvl, w = 0.6 * Math.max(0, back || 0);
      if (lvl > 0.04) for (const t of this.tips) for (let c = dt * 75 + Math.random(); c >= 1; c--) {
        const z = (0.5 + 0.8 * lvl) * (0.7 + 0.6 * Math.random());
        this._add(t, 7 * z, 0.07, -Math.random() * dt, 0.07 + 0.08 * lvl * Math.random(), 0.09, 0.3 * z, 0.7 + 0.4 * lvl, 0);
      }
      if (this.flash > 0 || lvl > 0.04) {
        this.flash = this.flash > 0.02 ? this.flash * Math.exp(-dt / 0.05) : 0;
        if (this.light) this.light.intensity = Math.max(14 * Math.pow(this.flash, 1.6) * this.size * (0.75 + 0.5 * Math.random()), lvl > 0.04 ? lvl * (5 + Math.random() * 5) : 0);
      } else if (this.light) this.light.intensity = 0;
      if (!this.n) { this.mesh.visible = false; return; }
      const P = this.iP.array, Q = this.iQ.array, V = this.iV.array, kF = 1 - Math.exp(-dt * 9), kS = 1 - Math.exp(-dt * 2.5); let out = 0;
      for (let i = 0; i < this.n; i++) {
        const k = i * 12, sp = S[k + 11] === 1; let a = S[k + 6] += dt;
        if (a >= S[k + 7]) { const j = --this.n; if (j !== i) { S.copyWithin(k, j * 12, j * 12 + 12); this.seed[i] = this.seed[j]; } i--; continue; }
        if (a < 0) continue;                                       // (not out of the pipe yet)
        if (S[k + 11] !== 2) {
          const f = sp ? kS : kF;
          S[k + 3] -= S[k + 3] * f; S[k + 4] += -S[k + 4] * f + (sp ? -9.8 : 2.5) * dt; S[k + 5] += (w - S[k + 5]) * f;
          for (let q = 0; q < 3; q++) S[k + q] += S[k + 3 + q] * dt;
        }
        a /= S[k + 7]; const size = S[k + 8] + (S[k + 9] - S[k + 8]) * Math.sqrt(a), l = Math.hypot(S[k + 3], S[k + 4], S[k + 5]), st = S[k + 11] === 2 || l < 1e-3 ? 0 : (sp ? Math.min(7, l * 0.6) : Math.min(1.3, l * 0.13)) / l;
        P[out * 4] = S[k]; P[out * 4 + 1] = S[k + 1]; P[out * 4 + 2] = S[k + 2]; P[out * 4 + 3] = size;
        Q[out * 4] = a; Q[out * 4 + 1] = this.seed[i]; Q[out * 4 + 2] = S[k + 10] * (S[k + 11] === 2 ? 1 - a : 1); Q[out * 4 + 3] = S[k + 11];
        V[out * 3] = S[k + 3] * st; V[out * 3 + 1] = S[k + 4] * st; V[out * 3 + 2] = S[k + 5] * st; out++;
      }
      this.geo.instanceCount = out; this.mesh.visible = out > 0;
      if (out) this.iP.needsUpdate = this.iQ.needsUpdate = this.iV.needsUpdate = true;
    }
  }

  // Sparks: metal on metal, or on the road. Hot bits thrown off the way it was going, that fall, bounce once or twice and burn out;
  // one draw for all there are, everybody's. ground(x, z): how high the ground is there
  class Sparks {
    constructor(THREE, scene, max) {
      const MAX = this.max = max || 700, base = new THREE.PlaneGeometry(1, 1), g = this.geo = new THREE.InstancedBufferGeometry(); this.n = 0; this.S = new Float32Array(MAX * 12);      // x y z  vx vy vz  age life  size bright ground kind
      g.index = base.index; g.attributes.position = base.attributes.position;
      const at = (name, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
      this.iP = at('iP', 4); this.iQ = at('iQ', 4); this.iV = at('iV', 3); g.instanceCount = 0;
      this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: FLAME_V, fragmentShader: FLAME_F, transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
      this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false; scene.add(this.mesh);
    }
    _add(x, y, z, vx, vy, vz, life, size, bright, gy, kind) {
      if (this.n >= this.max) return; const k = this.n++ * 12, S = this.S;
      S[k] = x; S[k + 1] = y; S[k + 2] = z; S[k + 3] = vx; S[k + 4] = vy; S[k + 5] = vz; S[k + 6] = 0; S[k + 7] = life; S[k + 8] = size; S[k + 9] = bright; S[k + 10] = gy; S[k + 11] = kind;
    }
    // n of them at (x, y, z), carried along at (vx, vz) and thrown about at up to v m/s; gy: the ground there; flash: how big a one
    burst(x, y, z, vx, vz, v, n, gy, flash) {
      for (let i = 0; i < n; i++) {
        const r = Math.random, a = r() * 6.283, s = v * (0.25 + 0.75 * r()), c = 0.35 + 0.6 * r();
        this._add(x + (r() - 0.5) * 0.15, y + (r() - 0.5) * 0.1, z + (r() - 0.5) * 0.15, vx * c + Math.cos(a) * s * 0.55, s * (0.15 + 0.6 * r()), vz * c + Math.sin(a) * s * 0.55, 0.18 + 0.6 * r() * r() + 0.12 * r(), 0.016 + 0.014 * r(), 1.6 + 1.8 * r(), gy, 1);
      }
      if (flash > 0.05) this._add(x, y, z, vx * 0.6, 0, vz * 0.6, 0.09, 0.5 + 0.7 * flash, 0.5 + 0.5 * flash, gy, 2);
    }
    update(dt, cam) {
      if (!this.n) { this.mesh.visible = false; return; }
      const S = this.S, P = this.iP.array, Q = this.iQ.array, V = this.iV.array, drag = Math.exp(-1.1 * dt);
      for (let i = 0; i < this.n; i++) {
        const k = i * 12; if ((S[k + 6] += dt) >= S[k + 7]) { const j = --this.n; if (j !== i) S.copyWithin(k, j * 12, j * 12 + 12); i--; continue; }
        const sp = S[k + 11] === 1; if (sp) { S[k + 3] *= drag; S[k + 5] *= drag; S[k + 4] = S[k + 4] * drag - 9.81 * dt; }
        for (let q = 0; q < 3; q++) S[k + q] += S[k + 3 + q] * dt;
        if (sp && S[k + 1] < S[k + 10] + 0.02) { S[k + 1] = S[k + 10] + 0.02; S[k + 4] = Math.abs(S[k + 4]) * (0.25 + 0.3 * Math.random()); S[k + 3] *= 0.7; S[k + 5] *= 0.7; }
        // (never thinner than a pixel or so, or far off they'd only twinkle)
        const d = Math.hypot(S[k] - cam.x, S[k + 1] - cam.y, S[k + 2] - cam.z), size = sp ? Math.max(S[k + 8], d * 0.0011) : S[k + 8], l = Math.hypot(S[k + 3], S[k + 4], S[k + 5]), st = sp && l > 1e-3 ? Math.min(24, 0.02 * l / size) / l : 0, a = S[k + 6] / S[k + 7];
        P[i * 4] = S[k]; P[i * 4 + 1] = S[k + 1]; P[i * 4 + 2] = S[k + 2]; P[i * 4 + 3] = size; Q[i * 4] = a; Q[i * 4 + 1] = 0; Q[i * 4 + 2] = S[k + 9] * (sp ? 1 : 1 - a); Q[i * 4 + 3] = S[k + 11]; V[i * 3] = S[k + 3] * st; V[i * 3 + 1] = S[k + 4] * st; V[i * 3 + 2] = S[k + 5] * st;
      }
      this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; this.iP.needsUpdate = this.iQ.needsUpdate = this.iV.needsUpdate = true;
    }
  }

  // What a tyre digs up: clods of earth, mud, gravel and torn turf, and a lot of crumbs. Little lumps with a shape and a light side, a dark
  // one. The tread carries each one up its back and flings it off along the way it's going there: they fly, tumble, land, skip and lie
  // about for a moment. A wheel's a record (wheel()): its middle, the way it rolls, up and its axle, its radius, its own speed, its spin
  class Clods {
    constructor(THREE, scene, max) {
      const MAX = this.max = max || 1600, base = new THREE.IcosahedronGeometry(1, 0), p = base.attributes.position, g = this.geo = new THREE.InstancedBufferGeometry(); this.n = 0; this.S = new Float32Array(MAX * 16); this.q = 0;   // x y z  vx vy vz  age life  size ground turn turn-speed  r g b  kind
      // (a lump, not a gem: each corner pushed in or out - the same corner the same way, or it comes apart)
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.78 + 0.34 * (0.5 + 0.5 * Math.sin(x * 12.9 + y * 78.2 + z * 37.7)); p.setXYZ(i, x * k * 1.15, y * k * 0.8, z * k); }
      base.computeVertexNormals(); g.attributes.position = p; g.attributes.normal = base.attributes.normal;
      const at = (name, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
      this.iP = at('iP', 4); this.iV = at('iV', 4); this.iC = at('iC', 4); g.instanceCount = 0;
      this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uLight: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uGnd: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) } }]);
      this.mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, fog: true,
        vertexShader: `attribute vec4 iP; attribute vec4 iV; attribute vec4 iC; varying vec3 vN; varying vec4 vC;
#include <fog_pars_vertex>
mat3 turn(vec3 a, float t){ float s = sin(t), c = cos(t), o = 1.0 - c; return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.x*a.z-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.x*a.z+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
void main(){ mat3 R = turn(normalize(vec3(sin(iC.w * 91.0), cos(iC.w * 57.0), sin(iC.w * 33.0) + 0.3)), iV.w); vec3 p = R * position * iP.w; vN = R * normal; vC = iC;
  p += iV.xyz * dot(p, iV.xyz) / max(1e-6, dot(iV.xyz, iV.xyz)) * length(iV.xyz);      // (the crumbs drawn out along the way they fly)
  vec4 mvPosition = viewMatrix * vec4(iP.xyz + p, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
        fragmentShader: `varying vec3 vN; varying vec4 vC; uniform vec3 uLight; uniform vec3 uAmb; uniform vec3 uGnd; uniform vec3 uSun;
#include <fog_pars_fragment>
${DISP()}
void main(){ vec3 n = normalize(vN); gl_FragColor = vec4(vC.rgb * (mix(uGnd, uAmb, 0.5 + 0.5 * n.y) * 1.25 + uLight * 2.6 * max(0.0, dot(n, uSun))), 1.0);
  #include <fog_fragment>
  gl_FragColor.rgb = hcDisp(gl_FragColor.rgb);
}` });
      this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
    }
    add(x, y, z, vx, vy, vz, size, life, gy, c, kind) {
      let k = this.n < this.max ? this.n++ : (this.q = (this.q + 7) % this.max); k *= 16; const S = this.S, l = 0.72 + 0.56 * Math.random();
      S[k] = x; S[k + 1] = y; S[k + 2] = z; S[k + 3] = vx; S[k + 4] = vy; S[k + 5] = vz; S[k + 6] = 0; S[k + 7] = life; S[k + 8] = size; S[k + 9] = gy; S[k + 10] = Math.random() * 6.28; S[k + 11] = (Math.random() - 0.5) * 30; S[k + 12] = c[0] * l; S[k + 13] = c[1] * l; S[k + 14] = c[2] * l; S[k + 15] = kind;
    }
    // n of them off wheel R. T: { c: color, big: m, the biggest; lump: the share of them that are lumps; fine: how small the crumbs are, 1 as a rule; stick: how long it hangs on to the tread }
    fling(R, n, T, gy, dt, scale) {
      const w = R.w * R.r, r = Math.random, z = scale || 1; if (Math.abs(w) < 0.5) return;
      for (; n > 0; n--) {
        const lump = r() < T.lump, th = Math.sign(w) * (0.12 + (lump ? 0.75 : 1.15) * T.stick * r() * r() + 0.25 * r()), s = Math.sin(th), c = Math.cos(th), o = (r() - 0.5) * 2 * R.hw, k = Math.min(1, 34 / Math.abs(w)) * w * (lump ? 0.4 + 0.4 * r() : 0.35 + 0.6 * r()), u = r() * dt, a = (r() - 0.5) * 0.16 * Math.abs(k) + o * 1.5, up = 0.05 * Math.abs(k) * r();
        const size = (lump ? T.big * (0.35 + 0.65 * r() * r()) : (0.004 + 0.007 * r()) * (T.fine || 1)) * z;
        this.add(R.x - (R.fx * s + R.ux * c) * R.r + R.ax * o - R.vx * u, Math.max(gy + 0.02, R.y - (R.fy * s + R.uy * c) * R.r + R.ay * o), R.z - (R.fz * s + R.uz * c) * R.r + R.az * o - R.vz * u,
          R.vx + (R.ux * s - R.fx * c) * k + R.ax * a, R.vy + (R.uy * s - R.fy * c) * k + up, R.vz + (R.uz * s - R.fz * c) * k + R.az * a, size, lump ? 2 + 1.4 * r() : 0.7 + 0.7 * r(), gy, T.c, lump ? 1 : 0);
      }
    }
    update(dt, cam, ground) {
      if (!this.n) { this.mesh.visible = false; return; }
      const S = this.S, P = this.iP.array, V = this.iV.array, C = this.iC.array;
      for (let i = 0; i < this.n; i++) {
        const k = i * 16; if ((S[k + 6] += dt) >= S[k + 7]) { const j = --this.n; if (j !== i) S.copyWithin(k, j * 16, j * 16 + 16); i--; continue; }
        const lump = S[k + 15] > 0, v = Math.hypot(S[k + 3], S[k + 4], S[k + 5]);
        if (S[k + 15] < 2) {
          const drag = Math.exp(-dt * (lump ? 0.12 : 0.9 + 0.05 * v)); S[k + 3] *= drag; S[k + 4] = S[k + 4] * drag - 9.81 * dt; S[k + 5] *= drag;
          for (let q = 0; q < 3; q++) S[k + q] += S[k + 3 + q] * dt; S[k + 10] += S[k + 11] * dt;
          if (S[k + 4] < 0 && S[k + 1] < S[k + 9] + 0.6 && ground) S[k + 9] += (ground(S[k], S[k + 2]) - S[k + 9]) * (S[k + 1] < S[k + 9] + 0.25 ? 1 : 0);
          if (S[k + 1] < S[k + 9] + S[k + 8] * 0.5) {          // (down: a skip or two, and it lies there)
            S[k + 1] = S[k + 9] + S[k + 8] * 0.5; if (!lump) S[k + 7] = Math.min(S[k + 7], S[k + 6] + 0.12);
            if (S[k + 4] < -1.2 && lump) { S[k + 4] *= -0.24; S[k + 3] *= 0.5; S[k + 5] *= 0.5; S[k + 11] *= 0.6; } else { S[k + 3] = S[k + 4] = S[k + 5] = 0; S[k + 15] = 2 + S[k + 15]; }
          }
        }
        // (never thinner than most of a pixel, nor a great slab right in front of the camera; it goes by sinking into the ground, not by fading)
        const d = Math.hypot(S[k] - cam.x, S[k + 1] - cam.y, S[k + 2] - cam.z), size = Math.min(Math.max(S[k + 8], d * (S[k + 8] < 0.004 ? 0.0004 : 0.0007)), d * 0.012) * Math.min(1, (S[k + 7] - S[k + 6]) * 3), st = !lump && v > 1 ? Math.min(S[k + 8] < 0.004 ? 1 : 3.5, 0.0045 * v / S[k + 8]) / v : 0;      // (sand: grains, not flakes)
        P[i * 4] = S[k]; P[i * 4 + 1] = S[k + 1]; P[i * 4 + 2] = S[k + 2]; P[i * 4 + 3] = size; V[i * 4] = S[k + 3] * st; V[i * 4 + 1] = S[k + 4] * st; V[i * 4 + 2] = S[k + 5] * st; V[i * 4 + 3] = S[k + 10]; C[i * 4] = S[k + 12]; C[i * 4 + 1] = S[k + 13]; C[i * 4 + 2] = S[k + 14]; C[i * 4 + 3] = S[k + 11] * 0.031;
      }
      this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of [this.iP, this.iV, this.iC]) { if (a.addUpdateRange) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, this.n) * 4); } a.needsUpdate = true; }       // (only the ones there are)
    }
    // the light the smoke's in
    light(U) { for (const k of ['uLight', 'uAmb', 'uGnd', 'uSun']) this.uniforms[k].value.copy(U[k].value); }
  }
  // a wheel, for what comes off it. corner: where it's drawn (its middle, its axle), root: the vehicle; steer: how far it's turned; w: rad/s, r, hw: its radius and half its width; v: how fast it's going
  function wheel(THREE, R, corner, root, steer, w, r, hw, vx, vy, vz) {
    const T = wheel.T || (wheel.T = { v: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Quaternion(), Y: new THREE.Vector3(0, 1, 0) });
    corner.getWorldPosition(T.v); R.x = T.v.x; R.y = T.v.y; R.z = T.v.z; T.q.copy(root.quaternion).multiply(T.s.setFromAxisAngle(T.Y, -steer));
    T.v.set(0, 0, -1).applyQuaternion(T.q); R.fx = T.v.x; R.fy = T.v.y; R.fz = T.v.z; T.v.set(0, 1, 0).applyQuaternion(T.q); R.ux = T.v.x; R.uy = T.v.y; R.uz = T.v.z; T.v.set(1, 0, 0).applyQuaternion(T.q); R.ax = T.v.x; R.ay = T.v.y; R.az = T.v.z;
    R.w = w; R.r = r; R.hw = hw; R.vx = vx; R.vy = vy; R.vz = vz; R.back = w * r - (vx * R.fx + vy * R.fy + vz * R.fz); return R;
  }

  root.HCFx = { Particles, Skids, Flames, Sparks, Clods, wheel };
})(typeof self !== 'undefined' ? self : this);
