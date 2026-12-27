/* Hellcat Drive — effects: burnout smoke & dust (instanced soft billboards), skid marks, exhaust flames. */
(function (root) {
  'use strict';

  function smokeTexture(THREE) {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), img = g.createImageData(S, S);
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const blobs = [];
    for (let i = 0; i < 14; i++) blobs.push([S / 2 + (rnd() - 0.5) * S * 0.4, S / 2 + (rnd() - 0.5) * S * 0.4, S * (0.12 + rnd() * 0.18)]);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let a = 0, lit = 0;
      for (const b of blobs) { const d = Math.hypot(x - b[0], y - b[1]) / b[2]; if (d < 1) { const v = (1 - d * d); a += v * 0.5; lit += v * (1 - (y - b[1]) / b[2] * 0.5); } }
      const r = Math.hypot(x - S / 2, y - S / 2) / (S / 2);
      a *= Math.max(0, 1 - r * r);
      const i = (y * S + x) * 4;
      img.data[i] = Math.min(255, 150 + lit * 60); img.data[i + 1] = 255; img.data[i + 2] = 255; img.data[i + 3] = Math.min(255, a * 255);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); return t;
  }

  class Particles {
    constructor(THREE, scene, max) {
      this.max = max; this.n = 0;
      this.P = new Float32Array(max * 3); this.V = new Float32Array(max * 3);
      this.age = new Float32Array(max); this.life = new Float32Array(max);
      this.s0 = new Float32Array(max); this.gr = new Float32Array(max); this.a0 = new Float32Array(max);
      this.rot = new Float32Array(max); this.rv = new Float32Array(max); this.shade = new Float32Array(max); this.gnd = new Float32Array(max);
      const base = new THREE.PlaneGeometry(1, 1);
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.uv = base.attributes.uv;
      this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.iPos.setUsage(THREE.DynamicDrawUsage);
      this.iData = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.iData.setUsage(THREE.DynamicDrawUsage);
      this.iGnd = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); this.iGnd.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('iPos', this.iPos); g.setAttribute('iData', this.iData); g.setAttribute('iGnd', this.iGnd);
      g.instanceCount = 0;
      this.geo = g;
      this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: smokeTexture(THREE) }, uLight: { value: new THREE.Color(0.9, 0.9, 0.9) }, uAmb: { value: new THREE.Color(0.55, 0.58, 0.62) },
        // the car's tyres (centre, axle direction, radius + half width) for soft intersections, see setWheel
        uWc: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uWa: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(1, 0, 0)) },
        uWr: { value: [0, 1, 2, 3].map(() => new THREE.Vector2()) },
        // (cockpit view: puffs this close to the camera - in the cab with you - fade out; 0 = off)
        uNear: { value: 0 } }]);
      this.mat = new THREE.ShaderMaterial({
        uniforms: this.uniforms, transparent: true, depthWrite: false, fog: true,
        // Soft particles: a flat billboard that slices through a tyre or the ground leaves a hard straight edge (it read
        // as the tyre sinking into the track), so each fragment fades out as it nears a tyre's surface or the pavement
        vertexShader: `attribute vec3 iPos; attribute vec4 iData; attribute float iGnd; varying vec2 vUv; varying float vA; varying float vShade;
varying vec3 vWp; varying float vGnd; varying vec4 vNear;
uniform vec3 uWc[4]; uniform vec2 uWr[4];
#include <fog_pars_vertex>
void main(){ vUv = uv; vA = iData.y; vShade = iData.w; vGnd = iGnd;
  float c = cos(iData.z), s = sin(iData.z);
  vec2 p = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * iData.x;
  // world position of this corner of the billboard (camera right / up from the view matrix)
  vWp = iPos + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * p.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * p.y;
  // which tyres this puff is close enough to touch (the per-pixel tyre test is the expensive part: most puffs skip it)
  for (int k = 0; k < 4; k++) vNear[k] = uWr[k].x > 0.0 && distance(iPos, uWc[k]) < uWr[k].x + uWr[k].y + 0.35 + 0.72 * iData.x ? 1.0 : 0.0;
  vec4 mvPosition = viewMatrix * vec4(iPos, 1.0); mvPosition.xy += p;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
        fragmentShader: `uniform sampler2D map; uniform vec3 uLight; uniform vec3 uAmb; varying vec2 vUv; varying float vA; varying float vShade;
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
void main(){ vec4 t = texture2D(map, vUv); float a = t.a * vA;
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
  // (shade: 0 tyre smoke white-grey .. 1 soil brown; below 0 a diesel's soot, -1 black)
  vec3 base = vShade < 0.0 ? mix(vec3(0.9, 0.9, 0.92), vec3(0.07, 0.068, 0.066), min(1.0, -vShade)) : mix(vec3(0.9, 0.9, 0.92), vec3(0.52, 0.43, 0.32), vShade);
  vec3 col = base * (uAmb + uLight * (t.r * 0.6));
  gl_FragColor = vec4(col, a);
  #include <fog_fragment>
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
        fragmentShader: 'uniform vec3 uCol; uniform float uA; void main(){ gl_FragColor = vec4(uCol, uA); }' }));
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
      this.rot[i] = Math.random() * 6.28; this.rv[i] = (Math.random() - 0.5) * 0.6; this.shade[i] = shade;
      this.gnd[i] = this.groundY !== undefined ? this.groundY : y - 0.2;
    }
    // ground height under the next emissions (the particles fade out into it rather than cutting a hard line)
    setGround(h) { this.groundY = h; }
    // tyre k (0..3) for the soft intersections: centre, axle direction, radius, half width (r = 0 disables it)
    setWheel(k, c, axis, r, hw) { const u = this.uniforms; u.uWc.value[k].copy(c); u.uWa.value[k].copy(axis); u.uWr.value[k].set(r, hw); }
    update(dt, windX, windZ, groundFn) {
      const P = this.P, V = this.V;
      for (let i = 0; i < this.n; i++) {
        this.age[i] += dt;
        if (this.age[i] >= this.life[i]) {
          const j = --this.n;
          if (i !== j) {
            P[i * 3] = P[j * 3]; P[i * 3 + 1] = P[j * 3 + 1]; P[i * 3 + 2] = P[j * 3 + 2];
            V[i * 3] = V[j * 3]; V[i * 3 + 1] = V[j * 3 + 1]; V[i * 3 + 2] = V[j * 3 + 2];
            this.age[i] = this.age[j]; this.life[i] = this.life[j]; this.s0[i] = this.s0[j]; this.gr[i] = this.gr[j];
            this.a0[i] = this.a0[j]; this.rot[i] = this.rot[j]; this.rv[i] = this.rv[j]; this.shade[i] = this.shade[j]; this.gnd[i] = this.gnd[j];
          }
          i--; continue;
        }
        const drag = Math.exp(-dt * 1.6);
        V[i * 3] = V[i * 3] * drag + windX * (1 - drag);
        V[i * 3 + 1] = V[i * 3 + 1] * drag + (0.35 + 0.25 * Math.min(2, 1 - this.shade[i])) * dt * 3;
        V[i * 3 + 2] = V[i * 3 + 2] * drag + windZ * (1 - drag);
        P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
        this.rot[i] += this.rv[i] * dt;
      }
      const ip = this.iPos.array, id = this.iData.array, ig = this.iGnd.array, cam = this.cam;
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
        ip[i * 3] = x; ip[i * 3 + 1] = y; ip[i * 3 + 2] = z; ig[i] = this.gnd[i];
        const size = this.s0[i] + this.gr[i] * Math.pow(this.age[i], 0.65);
        // (soot is thick right out of the pipe: it fades in at once)
        id[i * 4] = size; id[i * 4 + 1] = this.a0[i] * Math.min(1, this.age[i] * (this.shade[i] < 0 ? 30 : 6)) * Math.pow(1 - this.age[i] / this.life[i], 1.6);
        id[i * 4 + 2] = this.rot[i]; id[i * 4 + 3] = this.shade[i];
        phA[i] = -1;
        const d = e ? -(e[2] * x + e[6] * y + e[10] * z + e[14]) : -1e9;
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
        if (f < 1) { const c = (1 - f) * id[i * 4 + 1] * 0.6 * arA[i]; clear *= 1 - c; vw += c; vs += c * this.shade[i]; }
        id[i * 4 + 1] *= f; if (f <= 0) id[i * 4] = 0;       // (zero size: no pixels at all)
        cov += arA[i] * f;
      }
      this.iPos.needsUpdate = true; this.iData.needsUpdate = true; this.iGnd.needsUpdate = true;
      this.geo.instanceCount = this.n;
      this.coverage = cov; this.coverageAll = covAll;
      // emission budget: a cloud already much bigger than the fill budget gets fewer (denser) new puffs
      this.budget = Math.max(0.08, Math.min(1, (90 - covAll) / 60));
      // (eased a little: the camera crossing a puff's edge shouldn't pop the whole view)
      const va = this.veilA = (this.veilA || 0) + (Math.min(0.85, 1 - clear) - (this.veilA || 0)) * Math.min(1, dt * 12);
      this.veil.visible = va > 0.003 && !(this.uniforms.uNear.value > 0);
      if (this.veil.visible) {
        // the puffs' own colour (tyre smoke white-grey .. soil brown) under the same light, texture brightness ~0.8
        if (vw > 0) this.veilSh = vs / vw;
        const sh = this.veilSh || 0, u = this.uniforms, col = this.veilU.uCol.value;
        const lit = this._lit || (this._lit = col.clone());
        lit.copy(u.uLight.value).multiplyScalar(0.48).add(u.uAmb.value);
        if (sh < 0) { const k = Math.min(1, -sh); col.setRGB(0.9 - 0.83 * k, 0.9 - 0.832 * k, 0.92 - 0.854 * k).multiply(lit); }
        else col.setRGB(0.9 - 0.38 * sh, 0.9 - 0.47 * sh, 0.92 - 0.6 * sh).multiply(lit);
        this.veilU.uA.value = va;
      }
      void groundFn;
    }
    // on-screen size bins for the fill budget: log-spaced half-heights 0.01 .. 3 half-screens
    static bin(ph) { return Math.max(0, Math.min(Particles.NB - 1, Math.floor(Math.log(ph / 0.01) / Math.log(300) * Particles.NB))); }
    static edge(b) { return 0.01 * Math.pow(300, b / Particles.NB); }
    setLight(sunColor, sunI, amb) {
      this.uniforms.uLight.value.copy(sunColor).multiplyScalar(Math.min(1.2, sunI * 0.32));
      this.uniforms.uAmb.value.setScalar(amb);
    }
  }

  Particles.NB = 48;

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
      this.patchT = [0, 0, 0, 0];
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
    // rgb: mark colour (rubber by default; soil for ruts on dirt / grass / gravel)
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
    break(wi) { this.last[wi] = null; }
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
  gl_FragColor = vec4(c * a, a * 0.62); }`;                          // (mostly added on, but it covers too: it has to show against a bright sky)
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
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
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

  root.HCFx = { Particles, Skids, Flames };
})(typeof self !== 'undefined' ? self : this);
