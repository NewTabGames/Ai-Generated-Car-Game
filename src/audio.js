/* Hellcat Drive — real-time procedural audio.
   Source-filter engine model: every cylinder firing (HEMI firing order 1-8-4-3-6-5-7-2, cross-plane crank)
   injects a pressure pulse into a per-bank exhaust resonator bank -> uneven per-bank pulse spacing gives
   the V8 burble, pulse rate gives the pitch, fixed formants give the Hellcat's timbre.
   Plus: twin-screw supercharger whine, intake roar, overrun crackles, rev-limiter stutter, tyre squeal,
   burnout roar, wind, road/gravel noise, starter, shift clunks, impacts, horn.
   Small engines: 4-stroke and 2-stroke singles, 90-deg V-twins (vt: fires 270 / 450 deg apart - the potato-potato),
   inline triples (every 240 deg, the off-beat thrum) and inline fours (flat-plane crank, 4-into-1), all into one pipe;
   even-fire V6s (a bank each side, every 120 deg); a centrifugal blower's surge chirp on a lift (surge).
   Turbochargers (turbo): the shaft has its own speed - it winds up with the boost and coasts down after a lift. A breathy
   whistle at the shaft's rate (a small turbo ~3 kHz flat out, a big one ~1.3 kHz: tsz), the air it gulps in time with the cylinders, and on a
   lift a blow-off valve (bov) or the compressor surging (surge: the flutter); diesels (diesel): the
   injection knock, a hard tick through the block on every firing, loudest at idle and light load (the clatter).
   Electric motors (ev): no combustion at all - the motor's whine (its pole-pass frequency, rising with speed, louder under
   load and regen), a gear-mesh whine an octave and a bit above it, and a faint inverter hiss.
   RC cars (rc, with ev: 1 for no combustion; 2 = a brushed motor): a small brushless motor's note - its pole-pass whine,
   buzzy with harmonics from the speed controller's chopped drive, rising to ~1.5 kHz flat out - the spur and pinion's
   whirr above it, the controller's switching squeal at part throttle and low speed, brush crackle on a brushed can, and
   the little tyres' tread buzz in place of a car's road roar and wind.
   Turbojet (jet: the jet golf cart): no pistons - the compressor's whine (its blade-pass tone and a turbine tone above it,
   rising with the spool), a broadband roar that deepens and swells with the thrust, and the afterburner's ragged,
   crackling rumble. Nitrous (nos): the solenoids' hiss and a harder, louder engine while it sprays.
   Multi-engine mode (pulling tractor): up to 4 V8s or V12s geared onto one crankline, each with its own firing
   sequence and exhaust, fired a few degrees apart so they hit like one enormous engine; deeper, longer exhaust pulses,
   a sub-bass layer and a hotter output stage for sheer volume.
   Runs inside an AudioWorklet (falls back to ScriptProcessor). */
(function (root) {
  'use strict';

  const SYNTH_SRC = String.raw`
class CarSynth {
  constructor(sr) {
    this.sr = sr;
    this.tgt = { rpm: 0, load: 0, thr: 0, cut: 0, boost: 0, run: 0, crank: 0, squeal: 0, sqPitch: 0.5, spin: 0,
      speed: 0, surf: 0, interior: 0, horn: 0, vol: 0.8, engVol: 1, fxVol: 1, rough: 0, whine: 1,
      rpmRef: 6200, boostRef: 11.6, race: 0, hum: 0,   // race: 0 street exhaust, 1 open-header race engine (big cam, no mufflers)
      // nEng engines of cyl cylinders; fmul scales the exhaust formants (big engines, big pipes = lower); deep adds
      // longer pulses + sub-bass; loud drives the output stage harder; open: open cockpit (no cabin muffling);
      // whK: supercharger whine Hz per rpm, whPure 1 = a centrifugal blower's breathy whistle instead of a roots or screw blower's lobes
      nEng: 1, cyl: 8, fmul: 1, deep: 0, loud: 0, open: 0, whK: 0.118, whPure: 0,
      pipe: 0,     // (2-strokes) 0 off the pipe .. 1 in the expansion chamber's tuned band
      vt: 0,       // cyl 2 with vt > 0: a 4-stroke V-twin with that V angle instead of a 2-stroke single
      surge: 0,    // 1: centrifugal supercharger - lifting off at boost makes the compressor surge (a fluttering chirp)
      ev: 0,       // 1: an electric motor (whK = its whine Hz per rpm)
      jet: 0, ab: 0, jsz: 1,   // 1: a turbojet (rpm = its spool x 10,000, load = its thrust); ab: the afterburner, 0..1; jsz: its size
      nos: 0,      // nitrous spraying, 0..1
      turbo: 0,    // 1: a turbocharger instead of a blower's whine
      tsz: 1, tn: 1, bov: 0,   // its size (bigger = lower, slower to wind up and down); 1 single, 2 twins, 3 compound (a big one feeding a small one); 1: a blow-off valve
      diesel: 0,   // a diesel's injection knock, 0..1
      rc: 0,       // an RC car's motor and drivetrain (1 brushless, 2 brushed)
      road: 1,     // the tyres' roar on the road and the gravel's patter (a repulsor: a little air under it)
      treads: 0, tspd: 0,
      // what tells one engine from another of the same kind (see voice, below): odd - how unevenly it fires, 0..1; bri - how much of the
      // sharp top end its exhaust lets out; low - how much bottom end; len - how long each pulse is; glide - how slowly it picks up revs
      odd: 0, bri: 1, low: 1, len: 1, glide: 1 }; // a tracked vehicle: its links' pitch, m (their clank comes round at the speed over that)
    this.cur = Object.assign({}, this.tgt);
    this.seed = 22222;
    this.ca = 0; this.fi = 0;
    this.order = [1, 8, 4, 3, 6, 5, 7, 2];
    // per-engine crank phase (deg): geared together a few degrees apart, so the pulses bunch up instead of
    // interleaving - several engines sound like one colossal one, not a buzzing 32-cylinder
    this.phase = [0, 23, 41, 64];
    this.cylAmp = new Float64Array(48);
    for (let i = 0; i < 48; i++) this.cylAmp[i] = 0.86 + 0.28 * this.rnd();
    this.weakIdx = [2, 2, 2, 2]; this.strongIdx = [5, 5, 5, 5]; this.patLeft = [0, 0, 0, 0];
    this.evA = new Float64Array(48); this.evE = new Int8Array(48); this.evK = new Int8Array(48); this.evB = new Int8Array(48); this.nev = 0;
    this.env = new Float64Array(8); this.slow = new Float64Array(8);
    this.bank = []; this.panL = new Float64Array(8); this.panR = new Float64Array(8);
    this.tuneBanks(1, 1);
    this.newCycle();
    this.whPh2 = 0; this.whPh3 = 0; this.prevRpm = 0; this.revUp = 0;
    this.hiss = this.bp(2500, 3);
    this.subLP = 0; this.subLP2 = 0;
    this.intake = this.bp(420, 1.3);
    this.whBP = this.bp(1000, 9);
    this.sq1 = this.bp(900, 16); this.sq2 = this.bp(1380, 20); this.sq3 = this.bp(2200, 12);
    this.grav = this.bp(2600, 1.5);
    this.hum1 = this.bp(420, 5); this.hum2 = this.bp(850, 7);
    this.clank = this.bp(1250, 14);
    this.lpInt = 0; this.lpIntR = 0; this.brown = 0; this.brown2 = 0; this.windLP = 0; this.windLP2 = 0; this.roarLP = 0;
    this.whPh = 0; this.stPh = 0; this.hornPh1 = 0; this.hornPh2 = 0; this.lfo = 0; this.sqDrift = 0;
    this.hpL = [0, 0]; this.hpR = [0, 0];
    this.pops = [];
    this.clunk = 0; this.clunkPh = 0; this.grind = 0; this.imp = 0; this.impLP = 0; this.impRing = 0;
    this.trPh = 0; this.trPh2 = 0; this.trHit = 0; this.trThPh = 0;
    this.t = 0; this.cnt = 0; this.lastSet = 0; this.alive = 0; this.roarLP1 = 0; this.roarLP2 = 0; this.bodyLP = 0;
  }
  rnd() { let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.seed = x >>> 0; return this.seed / 4294967296; }
  bp(f, Q) { const o = { b0: 0, a1: 0, a2: 0, x1: 0, x2: 0, y1: 0, y2: 0 }; this.setBP(o, f, Q); return o; }
  setBP(o, f, Q) {
    const w = 2 * Math.PI * Math.min(f, this.sr * 0.45) / this.sr, al = Math.sin(w) / (2 * Q), a0 = 1 + al;
    o.b0 = al / a0; o.a1 = -2 * Math.cos(w) / a0; o.a2 = (1 - al) / a0;
  }
  run(o, x) {
    const y = o.b0 * (x - o.x2) - o.a1 * o.y1 - o.a2 * o.y2;
    o.x2 = o.x1; o.x1 = x; o.y2 = o.y1; o.y1 = y; return y;
  }
  // exhaust resonator banks: one pair (left / right bank) per engine, each engine's headers a little different
  tuneBanks(nE, fm) {
    const fL = [56, 116, 245, 540, 1180], fR = [60, 123, 262, 575, 1260], q = [1.05, 1.7, 2.3, 2.1, 1.5];
    for (let e = 0; e < nE; e++) {
      const d = fm * (1 + (nE > 1 ? 0.045 * (e - (nE - 1) / 2) : 0));
      // stereo: engines side by side (V12 pair: left / right; four: left / right pairs), banks spread a little more
      const side = nE === 1 ? 0 : (e & 1 ? 1 : -1);
      for (let b = 0; b < 2; b++) {
        const f = b ? fR : fL, i = e * 2 + b;
        if (!this.bank[i]) this.bank[i] = f.map((x, r) => this.bp(x * d, q[r]));
        else for (let r = 0; r < 5; r++) this.setBP(this.bank[i][r], f[r] * d, q[r]);
        const pan = Math.max(-1, Math.min(1, 0.5 * side + (b ? 0.22 : -0.22)));
        this.panL[i] = Math.sqrt(0.5 * (1 - pan)) * 1.25; this.panR[i] = Math.sqrt(0.5 * (1 + pan)) * 1.25;
      }
    }
    this.nESet = nE; this.fmSet = fm;
  }
  newCycle() {
    const c = this.cur, race = c.race || 0, idleN = Math.max(0, 1 - c.rpm / (2300 + 1500 * race));
    // (singles: a 4-stroke fires once per 720 deg, a 2-stroke every turn - cyl 1 / cyl 2; an inline four every 180;
    // a V-twin (vt) fires its second cylinder 180 + V deg after the first, then waits 540 - V: 270 / 450 for a 90 deg V)
    const nE = this.nESet || 1, nc = c.cyl === 12 ? 12 : c.cyl === 1 ? 1 : c.cyl === 2 ? 2 : c.cyl === 3 ? 3 : c.cyl === 4 ? 4 : c.cyl === 6 ? 6 : 8, sp = 720 / nc;
    const vt = nc === 2 && c.vt > 0 ? c.vt : 0;
    // lopey cam: timing scatter at idle, and a weak/strong firing pattern that repeats for a few cycles (the chop)
    const lope = (3 + 6 * idleN) * (1 + 1.2 * race);
    let n = 0;
    for (let e = 0; e < nE; e++) {
      if (--this.patLeft[e] <= 0) {
        this.patLeft[e] = 3 + Math.floor(this.rnd() * 4);
        this.weakIdx[e] = Math.floor(this.rnd() * nc);
        this.strongIdx[e] = (this.weakIdx[e] + 3 + Math.floor(this.rnd() * 3)) % nc;
      }
      const ph = nE > 1 ? this.phase[e] : 0;
      for (let k = 0; k < nc; k++) {
        // (not every four fires evenly: a cross-plane one goes 270-180-90-180, a T-plane triple 180-270-270, an odd-fire V6 or
        // a V8 with unequal headers has one bank late)
        const od = c.odd || 0, un = !od || vt ? 0 : nc === 4 ? (k === 1 || k === 2 ? 90 : 0) * od : nc === 3 ? (k === 1 ? -60 : k === 2 ? -30 : 0) * od : nc >= 6 && (nc === 8 ? !(this.order[k] & 1) : k & 1) ? (nc === 6 ? 30 : nc === 8 ? 26 : 14) * od : 0;
        let a = (vt && k ? 180 + vt : k * sp) + un + ph + (this.rnd() - 0.5) * lope;
        if (a < 0) a = 0; else if (a >= 720) a -= 720;
        // (kept sorted by crank angle: insertion)
        let j = n++;
        while (j > 0 && this.evA[j - 1] > a) { this.evA[j] = this.evA[j - 1]; this.evE[j] = this.evE[j - 1]; this.evK[j] = this.evK[j - 1]; this.evB[j] = this.evB[j - 1]; j--; }
        // V8: cross-plane, banks by cylinder number (uneven per-bank spacing = the burble); V12 / V6: banks alternate evenly
        this.evA[j] = a; this.evE[j] = e; this.evK[j] = k; this.evB[j] = nc === 12 || nc <= 6 ? (k & 1) : ((this.order[k] & 1) ? 0 : 1);
      }
    }
    this.nev = n;
  }
  set(p) { for (const k in p) if (typeof p[k] !== 'number' || Number.isFinite(p[k])) this.tgt[k] = p[k];       // (never a bad number: one would silence it for good)
    // (the first it hears of its car: straight to how that's running. Gliding up from 0 rpm, a car that only came within earshot
    // sounded like one being started)
    if (!this.on) { this.on = true; Object.assign(this.cur, this.tgt); this.prevRpm = this.cur.rpm; }
    this.lastSet = this.t; }
  event(e) {
    if (e.t === 'pop') {
      // a crackle is a dry snap; a bang is a shot - the crack, a thump that drops in pitch and a rush of gas after
      // it - a hard one torn into two or three, so close they're one sound. No two the same: pitch, length and which pipe differ
      const v = Math.min(2, e.v || 1), n = v < 1 ? 0 : Math.floor(this.rnd() * 3);
      this.addPop(0, v);
      for (let i = 0; i < n; i++) this.addPop(0.012 + this.rnd() * 0.035, v * (0.18 + 0.27 * this.rnd()));
    } else if (e.t === 'shift') { this.clunk = 1; this.clunkPh = 0; }
    else if (e.t === 'grind') { this.grind = 1; }
    else if (e.t === 'impact') { this.imp = Math.min(2.5, (e.v || 1)); this.impRing = this.imp * 0.4; }
    else if (e.t === 'crunch') { this.crunch = Math.min(1.6, (this.crunch || 0) + (e.v || 1)); this.crThump = Math.min(1.2, (e.v || 1)); }
    else if (e.t === 'glass') { this.glass = Math.min(1.5, (this.glass || 0) + (e.v || 1)); }
  }
  // d: when, s from now; a: how hard (~0.2 a snap .. 1 a bang .. 2)
  addPop(d, a) {
    if (this.pops.length > 13) return;
    const sr = this.sr, big = Math.min(1, Math.max(0, (a - 0.3) / 0.7)), f = this.cur.fmul || 1, r = this.rnd();
    this.pops.push({ d: Math.floor(d * sr), on: 0, a, big, bank: this.rnd() < 0.5 ? 0 : 1, lp: 0, lp2: 0, ph: 0,
      c: 1, cD: Math.exp(-1 / (sr * (0.0012 + 0.003 * big + 0.001 * r))), cK: 0.75 - 0.35 * big,                       // the crack: noise, duller the bigger
      g: big, gD: Math.exp(-1 / (sr * (0.03 + 0.05 * big * (0.6 + 0.8 * r)))), gK: 1 - Math.exp(-2 * Math.PI * (420 + 300 * r) * f / sr),   // the rush
      b: 0.25 + 0.75 * big, bD: Math.exp(-1 / (sr * (0.012 + 0.045 * big))), f0: (190 - 60 * big + 50 * r) * f, f1: (62 - 14 * big) * f, fK: 1 - Math.exp(-1 / (sr * 0.018)) });   // the thump
  }
  fire(i) {
    const c = this.cur, e = this.evE[i], k = this.evK[i];
    let a;
    if (c.run > 0.5) {
      a = 0.38 + 0.62 * Math.pow(Math.max(0, c.load), 0.85);
      if (c.cut > 0.5) a *= 0.04;
    } else if (c.crank > 0.5) a = 0.1;
    else a = 0.05 * Math.min(1, c.rpm / 300);
    const smoothN = Math.min(1, c.rpm / 5000);
    const race = c.race || 0, idleN = Math.max(0, 1 - c.rpm / (2300 + 1500 * race));
    if (k === this.weakIdx[e]) a *= 1 - 0.3 * idleN * (1 + 0.8 * race);
    else if (k === this.strongIdx[e]) a *= 1 + 0.25 * idleN * (1 + 0.8 * race);
    // (a 2-stroke single fires the same cylinder every turn: no cylinder-to-cylinder pattern)
    a *= (1 + (this.cylAmp[e * 12 + (c.cyl === 2 && !(c.vt > 0) ? 0 : k)] - 1) * (1 - 0.75 * smoothN)) * (1 + (this.rnd() - 0.5) * (0.18 - 0.1 * smoothN + 0.25 * c.rough));
    if (c.diesel > 0 && c.run > 0.5) this.knk = Math.min(3, (this.knk || 0) + a * c.diesel);
    if (c.cyl === 1 || c.cyl === 2 || c.cyl === 3 || c.cyl === 4) {
      // a single has one exhaust: every pulse goes down the same pipe (through both resonator banks, for width).
      // Handing alternate pulses to the two banks made a 2-stroke warble at half its firing rate, like a twin
      const hA = a * 0.62;
      this.env[0] += hA; this.env[1] += hA; this.slow[0] += hA * 0.55; this.slow[1] += hA * 0.55;
    } else {
      const bi = e * 2 + this.evB[i];
      this.env[bi] += a;
      this.slow[bi] += a * 0.55;
    }
  }
  render(L, R, n) {
    const c = this.cur, t = this.tgt, sr = this.sr;
    // rpm glides (~55 ms) like a heavy crank + flywheel; load a touch quicker so throttle stabs still bark
    const kr = 1 - Math.exp(-n / (sr * 0.055 * (t.glide || 1))), kf = 1 - Math.exp(-n / (sr * 0.035)), ks = 1 - Math.exp(-n / (sr * 0.06));
    for (const key in t) {
      if (key === 'cut' || key === 'horn' || key === 'run' || key === 'crank' || key === 'nEng' || key === 'cyl' || key === 'fmul' || key === 'open' || key === 'whPure' || key === 'vt' || key === 'surge' || key === 'ev' || key === 'jet' || key === 'turbo' || key === 'tn' || key === 'bov' || key === 'rc' || key === 'treads' || key === 'odd') c[key] = t[key];
      else c[key] += (t[key] - c[key]) * (key === 'rpm' ? kr : key === 'load' ? kf : ks);
    }
    const nE = Math.max(1, Math.min(4, c.nEng | 0 || 1));
    const reb = nE !== this.nESet || c.cyl !== this.cySet || (c.vt || 0) !== this.vtSet; if (nE !== this.nESet || (c.fmul || 1) !== this.fmSet) this.tuneBanks(nE, c.fmul || 1);
    // (another engine altogether: its own firing order from here on, not from the next time round)
    if (reb) { this.cySet = c.cyl; this.vtSet = c.vt || 0; this.newCycle(); this.fi = 0; while (this.fi < this.nev && this.evA[this.fi] < this.ca) this.fi++; }
    const nB = nE * 2, deep = c.deep || 0, loud = c.loud || 0;
    const rpm = Math.max(0, c.rpm), rpmN = Math.min(1.2, rpm / (c.rpmRef || 6200)), load = c.load, race = c.race || 0;
    const dca = rpm * 6 / sr;
    // big-bore engines: longer, fatter exhaust pulses (more low end)
    const eDecay = Math.exp(-1 / (sr * (0.0019 - 0.0008 * rpmN) * (1 + 0.9 * deep) * (c.len || 1))), sDecay = Math.exp(-1 / (sr * 0.007 * (1 + 0.6 * deep) * (c.len || 1)));
    const bright = 0.25 + 0.95 * load * Math.min(1, rpm / 4800);
    const g = [(3.1 - 0.7 * rpmN) * (1 + 0.7 * deep), 2.1 * (1 + 0.35 * deep), 1.15 + 0.2 * race, 0.3 + 0.55 * bright + 0.4 * race * bright, 0.06 + 0.3 * bright + 0.28 * race * bright];
    { const lo = c.low === undefined ? 1 : c.low, br = c.bri === undefined ? 1 : c.bri; if (lo !== 1 || br !== 1) { g[0] *= lo; g[1] *= Math.sqrt(lo); g[2] *= Math.sqrt(br); g[3] *= br; g[4] *= br * br; } }
    // (2-strokes) coming on the pipe: in the expansion chamber's tuned band the returning pressure wave rams the charge
    // back in - the note hardens into a bright, ringing scream and gets louder; below it the engine burbles, soft and hollow
    const two = c.cyl === 2 && !(c.vt > 0);
    const pp = two ? Math.min(1, Math.max(0, c.pipe || 0)) : -1;
    if (pp >= 0) { g[0] *= 1.3 - 0.5 * pp; g[1] *= 1.1 - 0.2 * pp; g[3] *= 0.65 + 0.95 * pp; g[4] *= 0.5 + 1.5 * pp; }
    const bodyOrd = c.cyl === 12 ? 6 : c.cyl === 1 ? 1 : c.cyl === 2 ? 2 : c.cyl === 3 || c.cyl === 6 ? 3 : 4;   // firing order per bank (V8 bank: 2/rev, V12 bank: 3/rev; singles 1 or 2 per cycle; a triple / a V6 bank 3 per cycle)
    const aSub = 1 - Math.exp(-2 * Math.PI * 85 / sr);
    const rasp = 0.12 + 0.4 * load * rpmN + race * (0.22 + 0.45 * load * rpmN) + (pp > 0 ? 0.25 * pp * load : 0) + 0.15 * c.nos;   // open headers crackle
    // tonal crank-order body (firing order 4, plus orders 2 and 1 for the cross-plane lope) and a load roar
    const ev = c.ev > 0.5, jet = c.jet > 0.5;
    const bodyAmp = (c.run > 0.5 && !ev && !jet ? 0.05 + 0.1 * load : 0) * c.engVol * (1 + 1.5 * deep);
    const roarAmp = (c.run > 0.5 && !ev && !jet ? 0.02 + 0.16 * load * Math.pow(Math.max(0, rpmN), 0.8) : 0) * c.engVol;
    const aRoar = 1 - Math.exp(-2 * Math.PI * (160 + rpm * 0.1) / sr);
    let engGain = (c.run > 0.5 ? 0.5 + 0.5 * load : 0.3) * (0.62 + 0.38 * rpmN) * c.engVol * 0.55 * (1 + 0.3 * race) * (1 + loud * (0.1 + 0.9 * load)) / Math.sqrt(nE);
    if (pp >= 0) engGain *= 0.82 + 0.4 * pp * (0.4 + 0.6 * load);
    if (ev || jet) engGain = 0;
    engGain *= 1 + 0.35 * c.nos;                       // (nitrous: every firing hits harder)
    const interior = c.open ? 0 : c.interior;
    // open cockpit: you sit right behind the engines, nothing in between
    if (c.open && c.interior > 0.5) engGain *= 1.2;
    // a stripped race car has no sound deadening: far less muffling inside
    const aInt = 1 - Math.exp(-2 * Math.PI * (interior > 0.5 ? 850 + 900 * race : 2900 + 1500 * race) / sr);
    // supercharger. IHI 2.4L twin-screw: rotor speed = 2.36 x crank, 3-lobe mesh -> 0.118*rpm Hz (~730 Hz at the redline);
    // a big roots blower on top of a drag engine comes out about the same (six pockets a turn, driven a little over the crank).
    // Always a faint whine at idle, loud under boost and on every rev-up as the rotors spin up.
    const boostN = Math.min(1, c.boost / (c.boostRef || 11.6));
    const dRpm = (rpm - this.prevRpm) / (n / sr); this.prevRpm = rpm;
    this.revUp += (Math.min(1, Math.max(0, dRpm / 9000)) - this.revUp) * (dRpm > 0 ? 0.25 : 0.06);
    const whPure = c.whPure > 0.5, tb = c.turbo > 0.5 && !ev && !jet;
    // (a centrifugal blower's scream bends over above ~3.5 kHz: any higher and it's a dentist's drill, not a blower)
    // (and nothing spins perfectly true: the belt slips and shivers, so the note's never quite still)
    const blown = !ev && !jet && !tb && c.rc < 0.5;
    let whF = rpm * (c.whK || 0.118) + 20; if (whPure && !ev && whF > 3500) whF = 3500 + (whF - 3500) * 0.3;
    if (blown) { this.whW = (this.whW || 0) * 0.97 + (this.rnd() - 0.5) * 0.0035; whF *= 1 + this.whW; }
    // turbocharger: the exhaust winds the shaft up with the boost, and with nothing but its bearings to slow it, it coasts down
    // after a lift. What you hear is the shaft's own rate (~140,000 rpm = 2.3 kHz on a small one; the blades passing are
    // up beyond hearing), unsteady and breathy, under the rush of the air it's moving
    const chg = tb ? Math.max(boostN, 0.8 * (this.tSh || 0)) : boostN;      // (what's in the pipes to let go of on a lift)
    let tF = 0, tF2 = 0, tA = 0, tN = 0; const tw = tb ? Math.pow(Math.max(0, c.whine), 0.7) : 0;
    if (tb) {
      if (!this.tBP) { this.tBP = this.bp(1000, 16); this.tBP2 = this.bp(1000, 16); this.tHs = this.bp(1200, 0.7); this.tBl = this.bp(5000, 2.5); this.tSh = 0; this.tPh = 0; this.tPh2 = 0; this.tJ = 0; this.tW = 0; this.bv = 0; this.bvA = 0; this.bvBP = this.bp(2500, 0.8); }
      // (it's the gas going through it that spins it, load or no load: revved out in neutral, with the limiter chopping the
      // fuel and next to no boost made, the shaft's still up there - and there to flutter or vent when you lift)
      const thrF = Math.max(c.thr, Math.min(1, this.thrSlow || 0)), ldT = Math.max(load, 0.9 * thrF * Math.min(1, rpmN));
      const z = Math.max(0.5, c.tsz || 1), tg = c.run > 0.5 ? Math.max(0.1 + 0.16 * Math.min(1, rpmN) * (0.4 + 0.6 * load), Math.pow(Math.max(0, boostN), 0.55), 0.87 * thrF * Math.pow(Math.max(0, Math.min(1, rpmN)), 1.4)) : 0;
      const s0 = this.tSh; this.tSh += (tg - s0) * (1 - Math.exp(-n / (sr * (tg > s0 ? 0.1 : 0.45) * z)));
      this.tR = (this.tR || 0) + (Math.min(1, Math.max(0, (this.tSh - s0) * sr / n / 0.9)) - (this.tR || 0)) * (1 - Math.exp(-n / (sr * 0.12)));   // (winding up: when you hear it most)
      this.tW = this.tW * 0.985 + (this.rnd() - 0.5) * 0.0022;
      const sh = this.tSh, top = 2300 / Math.pow(z, 0.8);
      // (at full boost the shaft still climbs with the revs, as there's more air to move: the note never just sits there)
      tF = top * (0.14 + 0.86 * sh) * (0.8 + 0.2 * Math.min(1.1, rpmN)) * (1 + this.tW); tF2 = tF * (c.tn > 2.5 ? 0.57 : 1.017);
      // (the whistle sits back as it climbs - the ear's at its sharpest up there - and the air takes over)
      const lv = 4.2 * c.engVol * tw * (interior > 0.5 ? 1.15 : 1) * (1 + 0.9 * this.tR);
      tA = lv * (0.003 + 0.05 * Math.pow(Math.max(0, sh), 1.6)) * (0.45 + 0.55 * ldT) * Math.min(1, 1500 / tF) * (0.8 + 0.5 * this.tR);
      // (the air: a deep gulp in time with the cylinders filling, most of it while it's winding up. A wide steady rush of it
      // is a hair dryer)
      tN = lv * (0.002 + 0.05 * sh * sh * (0.2 + 0.8 * ldT)) * (0.5 + 1.1 * this.tR);
      this.tPd = rpm / 120 * Math.max(1, Math.min(8, c.cyl === 2 && !(c.vt > 0) ? 2 : c.cyl || 6)) / sr;
      this.setBP(this.tBP, tF, 22); this.setBP(this.tBP2, tF2, 22); this.setBP(this.tHs, (260 + 520 * sh) / Math.sqrt(z), 1.1); this.setBP(this.tBl, Math.min(5200, tF * 2), 5);
      if (c.bov > 0.5 && (this.thrSlow || 0) - t.thr > 0.35 && chg > 0.3 && c.run > 0.5 && !(this.bv > 0.05)) this.bv = chg;
      if (this.bv > 1e-3) this.setBP(this.bvBP, (700 + 2300 * this.bv) / Math.sqrt(z), 0.8);
      if (this.flut > 1e-3 && this.flT) { const f = (900 + 900 * this.flut) / Math.sqrt(z); this.setBP(this.flT, f, 1.8); this.setBP(this.flT2, f * 2.1, 3); }
    }
    const bvDecay = Math.exp(-1 / (sr * 0.13 * Math.sqrt(Math.max(0.5, c.tsz || 1))));
    // centrifugal blower surge: shut the throttle at boost and the compressed air backs up through the impeller in
    // pulses - a fluttering chirp that dies away in a few tenths
    // (against a throttle trace lagging ~80 ms, so a pedal eased shut over a few frames counts as a lift too)
    if (c.surge > 0.5 && (this.thrSlow || 0) - t.thr > 0.35 && chg > 0.3 && c.run > 0.5 && !(this.flut > 0.05)) { this.flut = chg; this.flPh = 0; }
    this.thrSlow = (this.thrSlow || 0) + (t.thr - (this.thrSlow || 0)) * (1 - Math.exp(-n / (sr * 0.08)));
    const flDecay = Math.exp(-1 / (sr * (tb ? 0.24 * Math.sqrt(Math.max(0.5, c.tsz || 1)) : 0.28)));
    // (an electric motor: its whine rides the current - loud under power, quieter coasting, back up under regen - and
    // fades out towards a standstill)
    const rcM = c.rc > 0.5;
    const whAmp = jet || rcM || tb ? 0 : ev ? (0.012 + 0.075 * load + 0.02 * this.revUp) * Math.min(1, rpm / 900) * (0.35 + 0.65 * rpmN) * (interior > 0.5 ? 1.4 : 1) * c.engVol * c.whine
      : c.run > 0.5 ? 1.4 * (0.009 + 0.018 * Math.min(1, rpmN) * Math.min(1, rpmN) + 0.085 * Math.pow(Math.max(0, boostN), 1.2) + 0.05 * this.revUp) * (0.3 + 0.7 * rpmN) * (interior > 0.5 ? 1.6 : 1) * c.engVol * c.whine * (whPure ? Math.min(1, 1500 / whF) : 1) : 0;
    this.setBP(this.whBP, whPure ? whF : whF * 2, whPure ? (blown ? 16 : 14) : blown ? 4.5 : 7);
    if (blown) this.setBP(this.hiss, whPure ? 1500 + 0.5 * whF : 1100 + 1.2 * whF, 0.9); else this.setBP(this.hiss, 2600 + rpm * 0.45, 2.5);
    this.setBP(this.intake, 280 + rpm * 0.09, 1.2);
    const intakeAmp = ev || jet ? 0 : (interior > 0.5 ? 0.16 : 0.07) * c.thr * rpmN * (c.run > 0.5 ? 1 : 0) * c.engVol;
    // tyres
    this.sqDrift += (this.rnd() - 0.5) * 0.08; this.sqDrift *= 0.97;
    const sqF = 760 + 380 * c.sqPitch + 60 * this.sqDrift;
    this.setBP(this.sq1, sqF, 16); this.setBP(this.sq2, sqF * 1.53, 20); this.setBP(this.sq3, sqF * 2.45, 10);
    const sqAmp = Math.pow(Math.max(0, Math.min(1, c.squeal)), 1.25) * 0.55 * c.fxVol;
    const spin = Math.min(1, c.spin);
    const spd = c.speed;
    // (treads: a tracked vehicle's link pitch, m - every link that comes round a sprocket knocks: a dull steel clank at the
    // link rate, two tracks' worth a little out of step, louder the faster they run)
    // (another car's: how fast it's going comes by itself, tspd - it makes no wind or road noise for you)
    const trS = Math.max(spd, c.tspd || 0), trR = c.treads > 0 ? trS / c.treads : 0, trAmp = c.treads > 0 ? Math.min(1, trS / 3) * c.fxVol * (c.interior > 0.5 ? 0.6 : 1) : 0;
    const roadAmp = Math.min(1.3, spd / 45) * (c.surf === 0 ? 0.10 : c.surf === 1 ? 0.24 : 0.2) * c.fxVol * (interior > 0.5 ? 1.25 : 0.8) * (rcM ? 0.3 : 1) * c.road;
    // all-terrain tread blocks slapping the pavement: a howl that rises with road speed (~64 mm block pitch),
    // wobbling once per wheel turn; mostly drowned out on dirt
    const hard = c.surf < 0.5 || (c.surf > 4.5 && c.surf < 5.5);
    // (an RC truck's ~10 mm blocks buzz, higher and quieter, from walking pace)
    const humAmp = (c.hum || 0) * (hard ? 1 : 0.3) * (rcM ? Math.min(1, spd / 8) * 0.35 : Math.min(1, Math.pow(Math.max(0, spd) / 28, 1.5)) * 0.9) * c.fxVol * (interior > 0.5 ? 1.2 : 0.75);
    if (humAmp > 1e-4) { const hf = rcM ? 80 + spd * 95 : 40 + spd * 15.6; this.setBP(this.hum1, hf, 5); this.setBP(this.hum2, hf * 2.03, 7); }
    const gravelRate = (c.surf === 1 || c.surf === 3 ? Math.min(0.02, spd * 0.0009) : c.surf === 2 ? spd * 0.00015 : 0) * (c.road < 0.5 ? 0 : 1);
    const windAmp = Math.min(1.4, Math.pow(spd / 75, 2)) * 0.28 * c.fxVol * (interior > 0.5 ? 0.55 : 1) * (rcM ? 0.35 : 1);
    // an RC motor: its note rides the current (louder on the throttle, a little on every rev-up) and fades out to a stop;
    // the controller's switching squeal is loudest pulling away at part throttle and gone by half speed
    let rcAmp = 0, rcPwm = 0;
    if (rcM) {
      if (!this.rcGB) { this.rcGB = this.bp(3000, 3); this.rcPh = 0; this.rcPh2 = 0; }
      rcAmp = 2.6 * (0.025 + 0.11 * load + 0.035 * this.revUp) * Math.min(1, rpm / 1200) * (0.45 + 0.55 * Math.min(1, rpmN)) * c.engVol * (c.whine || 1) * (interior > 0.5 ? 1.25 : 1);
      rcPwm = Math.min(1, c.thr) * Math.pow(Math.max(0, 1 - rpmN * 1.8), 2) * 0.06 * c.engVol;
      this.setBP(this.rcGB, Math.min(9000, 400 + whF * 3.1), 3);
    }
    // turbojet: the compressor's blade-pass tone rises from ~1.3 kHz at idle to ~3.2 kHz flat out; the roar's band opens
    // up and swells with the thrust (load); the afterburner is a deep rumble with crackle on top
    let jF = 0, jWh = 0, jRoar = 0, aJ = 0;
    if (jet) {
      if (!this.jtB1) { this.jtB1 = this.bp(1300, 10); this.jtB2 = this.bp(1900, 6); this.jtCr = this.bp(700, 1.3); this.jtLP = 0; this.jtLP2 = 0; this.abLP = 0; this.abLP2 = 0; this.jPh1 = 0; this.jPh2 = 0; }
      const jN = Math.min(1.1, rpm / (c.rpmRef || 10000));
      const jz = Math.max(0.5, c.jsz || 1);
      jF = (250 + 2900 * jN) / Math.sqrt(jz);                         // (a bigger turbine turns slower)
      jWh = (0.03 + 0.07 * jN * jN) * (c.whine || 1) * c.engVol * (interior > 0.5 ? 1.2 : 1);
      jRoar = (0.08 + 1.9 * Math.pow(Math.max(0, load), 1.2)) * (0.3 + 0.7 * Math.min(1, jN)) * c.engVol * Math.sqrt(jz);
      aJ = 1 - Math.exp(-2 * Math.PI * (220 + 2400 * load) / sr);
      this.setBP(this.jtB1, jF, 10); this.setBP(this.jtB2, jF * 1.47, 6);
    }
    const aAB = 1 - Math.exp(-2 * Math.PI * 150 / sr);
    const aWind = 1 - Math.exp(-2 * Math.PI * (180 + spd * 22) / sr);
    // diesel knock: each firing's tick rings a few bands of the block and head - sharp at idle and light load, buried
    // under the exhaust and the turbo flat out
    const dsl = c.diesel > 0.01 && c.run > 0.5, kDecay = Math.exp(-1 / (sr * 0.0011));
    const kAmp = dsl ? c.diesel * (1.1 + 1.8 * (1 - load)) * (0.7 + 0.3 * Math.min(1, rpmN)) * c.engVol * (interior > 0.5 ? 0.7 : 1) : 0;
    if (dsl && !this.kBP1) { this.kBP1 = this.bp(1700, 3); this.kBP2 = this.bp(3300, 4); this.kBP3 = this.bp(700, 2); }
    // watchdog: if the game loop stops feeding us (tab hidden, hitch), fade out instead of droning on one note
    const aliveTgt = this.t - this.lastSet < 0.3 ? 1 : 0;
    const vol = c.vol;
    for (let i = 0; i < n; i++) {
      this.alive += (aliveTgt - this.alive) * 0.0005;
      // ---- crank & firing
      if (dca > 0) {
        this.ca += dca;
        while (this.fi < this.nev && this.ca >= this.evA[this.fi]) { this.fire(this.fi); this.fi++; }
        if (this.ca >= 720) { this.ca -= 720; this.fi = 0; this.newCycle(); }
      }
      // ---- pops / backfires
      if (this.pops.length) {
        for (let p = this.pops.length - 1; p >= 0; p--) {
          const po = this.pops[p];
          if (po.on || --po.d > 0) continue;
          // (the pressure step down the pipe: its own resonance gives the shot the engine's voice)
          po.on = 1; const hit = 2.4 * po.a;
          if (po.big > 0.5) for (let b = 0; b < nB; b++) this.env[b] += hit * (b % 2 === po.bank ? 1 : 0.6); else this.env[po.bank] += hit;
        }
      }
      const w1 = this.rnd() * 2 - 1, w2 = this.rnd() * 2 - 1;
      let eL = 0, eR = 0;
      for (let b = 0; b < nB; b++) {
        const ex = this.env[b] * (1 + rasp * 1.1 * ((b & 1) ? w2 : w1)) + this.slow[b] * 0.6;
        this.env[b] *= eDecay; this.slow[b] *= sDecay;
        const rs = this.bank[b];
        let y = ex * 0.35;
        for (let r = 0; r < 5; r++) y += g[r] * this.run(rs[r], ex);
        if (nB === 2) { if (b) eR = y; else eL = y; } else { eL += y * this.panL[b]; eR += y * this.panR[b]; }
      }
      let oL, oR;
      if (nB === 2) { oL = (eL + 0.6 * eR) * engGain; oR = (eR + 0.6 * eL) * engGain; } else { oL = eL * engGain; oR = eR * engGain; }
      {
        const th = this.ca * Math.PI / 360;   // crank angle in radians (ca runs 0-720 deg per cycle)
        // (the lope orders: once per cycle - two turns on a 4-stroke, one on a 2-stroke, which has no half order)
        const tl = two ? 2 * th : th;
        const body = (Math.sin(bodyOrd * th) * 0.55 + Math.sin(2 * tl + 0.7) * 0.3 * (1 + deep) + Math.sin(tl + 1.9) * 0.16 * (1 + 2 * deep)) * bodyAmp;
        this.bodyLP += 0.25 * (body - this.bodyLP);
        this.roarLP1 += aRoar * (w1 - this.roarLP1); this.roarLP2 += aRoar * (this.roarLP1 - this.roarLP2);
        const roar = this.roarLP2 * roarAmp * 4 * (0.65 + 0.35 * Math.sin(4 * th));
        oL += this.bodyLP + roar; oR += this.bodyLP + roar * 0.95;
        // sub-bass: the low end you feel in your chest (two-pole low-pass of the exhaust, added back)
        if (deep > 0) {
          this.subLP += aSub * ((oL + oR) * 0.5 - this.subLP); this.subLP2 += aSub * (this.subLP - this.subLP2);
          const sub = this.subLP2 * deep * 2.2 * (0.4 + 0.6 * load);
          oL += sub; oR += sub;
        }
      }
      // crack & boom from pops (not load-scaled)
      for (let p = this.pops.length - 1; p >= 0; p--) {
        const po = this.pops[p]; if (!po.on) continue;
        po.lp += po.cK * (w1 - po.lp); po.lp2 += po.gK * (w2 - po.lp2);
        po.f0 += (po.f1 - po.f0) * po.fK; po.ph += 6.283185307 * po.f0 / sr;
        const s = (po.lp * po.c * 0.95 + po.lp2 * po.g * 0.8 + Math.sin(po.ph) * po.b * 0.62) * po.a * c.engVol;
        po.c *= po.cD; po.g *= po.gD; po.b *= po.bD;
        oL += s * (po.bank ? 0.8 : 1); oR += s * (po.bank ? 1 : 0.8);
        if (po.c + po.g + po.b < 0.003) this.pops.splice(p, 1);
      }
      if (dsl && this.knk > 1e-4) {
        const kx = this.knk * w2; this.knk *= kDecay;
        const kn = (this.run(this.kBP1, kx) + 0.7 * this.run(this.kBP2, kx) + 0.5 * this.run(this.kBP3, kx)) * kAmp;
        oL += kn; oR += kn * 0.9;
      }
      // interior muffling of exhaust
      this.lpInt += aInt * (oL - this.lpInt); this.lpIntR += aInt * (oR - this.lpIntR);
      oL = this.lpInt; oR = this.lpIntR;
      // supercharger whine + intake
      this.whPh += 2 * Math.PI * whF / sr; if (this.whPh > 6.283185307) this.whPh -= 6.283185307;
      // a roots or twin-screw blower: each lobe's pocket of air let go into the manifold, so the note's the lobes' own rate and
      // the ones above it, strongest at the bottom, throbbing as the rotors go round, with the air's rush over it.
      // a centrifugal one: like a turbo, a breathy whistle - but on a belt, so it goes up and down with the revs
      let wh;
      if (blown) {
        if (whAmp > 1e-5) {
          this.whPh2 += 2 * Math.PI * whF / 3 / sr; if (this.whPh2 > 6.283185307) this.whPh2 -= 6.283185307;
          this.whJ = (this.whJ || 0) + 0.004 * (w2 - (this.whJ || 0));
          const p = this.whPh, th = (1 + 0.2 * Math.sin(this.whPh2) + 0.1 * Math.sin(2 * this.whPh2 + 1)) * (1 + 6 * this.whJ);
          wh = whPure ? ((Math.sin(p) + 0.12 * Math.sin(2 * p)) * (1 + 7 * this.whJ) + 1.9 * this.run(this.whBP, w1) + this.run(this.hiss, w2) * (0.3 + 0.9 * boostN)) * whAmp
            : ((0.72 * Math.sin(p) + 0.78 * Math.sin(2 * p + 0.6) + 0.34 * Math.sin(3 * p + 1.7) + 0.13 * Math.sin(4 * p + 0.4) + 0.05 * Math.sin(6 * p)) * th + this.run(this.whBP, w1) * 1.3 + this.run(this.hiss, w2) * (0.15 + 0.6 * boostN)) * whAmp;
        } else wh = 0;
      } else wh = (whPure ? Math.sin(this.whPh) + 0.22 * Math.sin(2 * this.whPh)
        : 0.3 * Math.sin(this.whPh) + 0.85 * Math.sin(2 * this.whPh) + 0.5 * Math.sin(3 * this.whPh) + 0.18 * Math.sin(4 * this.whPh)) * whAmp
        + this.run(this.whBP, w1) * whAmp * 0.9 + this.run(this.hiss, w2) * whAmp * 0.25 * boostN;
      const ik = this.run(this.intake, w2) * intakeAmp;
      oL += wh + ik; oR += wh + ik;
      if (ev && whAmp > 1e-5) {
        // the reduction gear's mesh whine (~2.3x the motor's note) and the inverter's switching hiss
        this.whPh2 += 2 * Math.PI * whF * 2.31 / sr; if (this.whPh2 > 6.283185307) this.whPh2 -= 6.283185307;
        if (!this.evHs) this.evHs = this.bp(6500, 1.5);
        const gm = Math.sin(this.whPh2) * whAmp * 0.35 + this.run(this.evHs, w1) * whAmp * 0.1;
        oL += gm; oR += gm;
      }
      if (rcM && (rcAmp > 1e-5 || rcPwm > 1e-5)) {
        this.rcPh += 2 * Math.PI * whF / sr; if (this.rcPh > 6.283185307) this.rcPh -= 6.283185307;
        const p = this.rcPh;
        const note = Math.sin(p) + 0.5 * Math.sin(2 * p) + 0.33 * Math.sin(3 * p) + 0.22 * Math.sin(4 * p) + 0.12 * Math.sin(6 * p);
        const whirr = this.run(this.rcGB, w1) * (0.5 + 0.8 * Math.min(1, rpmN));
        const brush = c.rc > 1.5 && this.rnd() < 0.12 ? w2 * (0.3 + load) : 0;      // (a brushed can's arcing)
        this.rcPh2 += 2 * Math.PI * (3900 + 60 * Math.sin(this.t * 7)) / sr; if (this.rcPh2 > 6.283185307) this.rcPh2 -= 6.283185307;
        const o = (note * 0.45 + whirr * 1.1 + brush * 0.5) * rcAmp + Math.sin(this.rcPh2) * rcPwm;
        oL += o; oR += o * 0.96;
      }
      if (jet && (jWh > 1e-5 || jRoar > 1e-5)) {
        this.jPh1 += 2 * Math.PI * jF / sr; if (this.jPh1 > 6.283185307) this.jPh1 -= 6.283185307;
        this.jPh2 += 2 * Math.PI * jF * 1.47 / sr; if (this.jPh2 > 6.283185307) this.jPh2 -= 6.283185307;
        const wh = (Math.sin(this.jPh1) * 0.6 + Math.sin(this.jPh2) * 0.22) * jWh + this.run(this.jtB1, w1) * jWh * 1.4 + this.run(this.jtB2, w2) * jWh * 0.9;
        this.jtLP += aJ * (w1 - this.jtLP); this.jtLP2 += aJ * (this.jtLP - this.jtLP2);
        let js = wh + this.jtLP2 * jRoar;
        if (c.ab > 0.01) {
          this.abLP += aAB * (w2 - this.abLP); this.abLP2 += aAB * (this.abLP - this.abLP2);
          const tick = this.rnd() < 0.006 * c.ab ? (this.rnd() - 0.5) * 7 : 0;
          js += (this.abLP2 * 11 + this.run(this.jtCr, tick) * 0.6) * c.ab * c.engVol;
        }
        oL += js; oR += js * 0.97;
      }
      // nitrous: the solenoids' hiss while it sprays
      if (c.nos > 1e-3) {
        if (!this.nosBP) this.nosBP = this.bp(5200, 0.9);
        const hs = this.run(this.nosBP, w2) * 0.1 * c.nos * c.engVol;
        oL += hs; oR += hs;
      }
      if (tb) {
        this.tPh += 6.283185307 * tF / sr; if (this.tPh > 6.283185307) this.tPh -= 6.283185307;
        this.tJ += 0.004 * (w2 - this.tJ);
        // (every cylinder's puff kicks the turbine round, and every one that fills takes a gulp through the compressor)
        this.tPu = (this.tPu || 0) + this.tPd; if (this.tPu >= 1) this.tPu -= 1;
        const gulp = 0.5 - 0.5 * Math.cos(6.283185307 * this.tPu), beat = 0.78 + 0.44 * gulp;
        let ts = Math.sin(this.tPh) + 0.2 * Math.sin(2 * this.tPh + 0.5) + 0.05 * Math.sin(3 * this.tPh) + 1.3 * this.run(this.tBP, w1), fl = 0, k = (1 + 7 * this.tJ) * beat;
        if (c.tn > 1.5) {
          this.tPh2 += 6.283185307 * tF2 / sr; if (this.tPh2 > 6.283185307) this.tPh2 -= 6.283185307;
          ts = 0.66 * (ts + (c.tn > 2.5 ? 0.75 : 1) * (Math.sin(this.tPh2) + 1.3 * this.run(this.tBP2, w2)));
        }
        // surge: the air stalls and bursts back through the wheel, over and over - each time a sharp chuff, quick at first and
        // slowing as the pressure bleeds away
        if (this.flut > 1e-3) {
          if (!this.flT) { this.flT = this.bp(1500, 1.8); this.flT2 = this.bp(3100, 3); }
          this.flPh += (10 + 17 * this.flut) / sr; if (this.flPh >= 1) this.flPh -= 1;
          const p = this.flPh, am = (1 - Math.exp(-p * 45)) * Math.exp(-p * 5.5);
          fl = (this.run(this.flT, w1) + 0.4 * this.run(this.flT2, w2)) * Math.sqrt(this.flut) * am * 1.875 * c.engVol * tw; k *= 1 - 0.6 * am;
          this.flut *= flDecay; if (this.flut < 0.02) this.flut = 0;
        }
        // the blow-off valve: the charge dumped all at once, a hard rush that drops in pitch as it empties
        if (this.bv > 1e-3) { this.bvA += (this.bv - this.bvA) * 0.004; fl += this.run(this.bvBP, w1) * this.bvA * 1.05 * c.engVol * tw; this.bv *= bvDecay; }
        const o = ts * tA * k + (this.run(this.tHs, w2) * (0.15 + 1.7 * gulp * gulp) + 0.12 * this.run(this.tBl, w1)) * tN * (1 + 3 * this.tJ) + fl;
        oL += o; oR += o * 0.94;
      } else if (this.flut > 1e-3) {
        if (!this.flBP) { this.flBP = this.bp(1900, 2.2); this.flBP2 = this.bp(3400, 4); }
        this.flPh += 2 * Math.PI * (17 + 12 * this.flut) / sr;
        const am = Math.max(0, Math.sin(this.flPh)), fl = (this.run(this.flBP, w1) + 0.5 * this.run(this.flBP2, w2)) * this.flut * am * am * 0.55 * c.engVol * c.whine;
        this.flut *= flDecay;
        oL += fl; oR += fl;
      }
      // starter motor
      if (c.crank > 0.5) {
        this.stPh += 2 * Math.PI * 1150 / sr;
        const st = (Math.sin(this.stPh) * 0.05 + w1 * 0.03) * (0.6 + 0.4 * Math.sin(this.t * 2 * Math.PI * 13));
        oL += st; oR += st;
      }
      // tyres
      if (sqAmp > 1e-4 || spin > 1e-3) {
        const chatter = 1 + 0.35 * Math.sin(this.t * 2 * Math.PI * (18 + 10 * spin));
        const sq = (this.run(this.sq1, w1) + 0.7 * this.run(this.sq2, w2) + 0.3 * this.run(this.sq3, w1)) * sqAmp * chatter;
        this.roarLP += 0.12 * (w2 - this.roarLP);
        const roar = this.roarLP * spin * 0.5 * c.fxVol;
        oL += sq + roar; oR += sq * 0.9 + roar;
      }
      // road & gravel
      this.brown = this.brown * 0.996 + w1 * 0.02; this.brown2 = this.brown2 * 0.985 + w2 * 0.03;
      let rd = (this.brown * 1.6 + this.brown2 * 0.5) * roadAmp;
      if (gravelRate > 0 && this.rnd() < gravelRate) this.grav.x1 += 1.5 + this.rnd() * 2;
      rd += this.run(this.grav, 0) * 0.18 * c.fxVol;
      if (humAmp > 1e-4) rd += (this.run(this.hum1, w1) + 0.45 * this.run(this.hum2, w2)) * humAmp * (1 + 0.3 * Math.sin(this.t * 2 * Math.PI * (spd * 0.4 + 0.3)));
      // wind
      this.windLP += aWind * (w2 - this.windLP); this.windLP2 += aWind * (this.windLP - this.windLP2);
      const wd = this.windLP2 * windAmp * 3;
      oL += rd + wd; oR += rd + wd * 0.95;
      if (trAmp > 1e-4) {
        if (!this.trBP) { this.trBP = this.bp(480, 5); this.trBP2 = this.bp(1700, 8); }
        this.trPh += trR / sr; this.trPh2 += trR * 1.07 / sr;
        if (this.trPh >= 1) { this.trPh -= 1; this.trHit = Math.max(this.trHit, 0.7 + this.rnd() * 0.5); }
        if (this.trPh2 >= 1) { this.trPh2 -= 1; this.trHit = Math.max(this.trHit, 0.5 + this.rnd() * 0.5); }
        this.trThPh += 2 * Math.PI * 42 / sr; if (this.trThPh > 6.283185307) this.trThPh -= 6.283185307;
        const k = (this.run(this.trBP, w1 * this.trHit) * 0.9 + this.run(this.trBP2, w2 * this.trHit) * 0.3 + Math.sin(this.trThPh) * this.trHit * 0.3) * trAmp;
        this.trHit *= 0.9975;
        oL += k; oR += k * 0.95;
      }
      // horn (two-tone)
      if (c.horn > 0.5) {
        this.hornPh1 += 405 / sr; this.hornPh2 += 492 / sr;
        const h = ((this.hornPh1 % 1) < 0.5 ? 1 : -1) * 0.07 + ((this.hornPh2 % 1) < 0.5 ? 1 : -1) * 0.06;
        oL += h; oR += h;
      }
      // shift clunk, gear grind, impacts
      if (this.clunk > 1e-3) {
        this.clunkPh += 2 * Math.PI * 62 / sr;
        const s = (Math.sin(this.clunkPh) * 0.22 + w1 * 0.04) * this.clunk * c.fxVol; this.clunk *= 0.9985;
        oL += s; oR += s;
      }
      if (this.grind > 1e-3) {
        const s = this.run(this.clank, w1) * this.grind * 0.9 * (0.5 + 0.5 * Math.sin(this.t * 2 * Math.PI * 70)) * c.fxVol; this.grind *= 0.99985;
        oL += s; oR += s;
      }
      // crumpling sheet metal: a dense run of random crackles through a mid band with a dull thump under it
      if (this.crunch > 1e-3) {
        if (!this.crk) { this.crk = this.bp(1500, 2.5); this.crk2 = this.bp(420, 1.5); }
        const tick = this.rnd() < 0.05 * this.crunch ? (this.rnd() - 0.5) * 7 : 0;
        const s = (this.run(this.crk, tick + w1 * 0.25 * this.crunch) * 0.55 + this.run(this.crk2, w2 * this.crThump) * 0.5) * this.crunch * c.fxVol;
        this.crunch *= 0.99992; this.crThump *= 0.9997;
        oL += s; oR += s;
      }
      // breaking glass: sparse bright tinkles, high up
      if (this.glass > 1e-3) {
        if (!this.gls) this.gls = this.bp(5200, 5);
        const tick = this.rnd() < 0.012 * this.glass ? (this.rnd() - 0.5) * 9 : 0;
        const s = this.run(this.gls, tick + w2 * 0.06 * this.glass) * this.glass * 0.6 * c.fxVol; this.glass *= 0.99991;
        oL += s * 0.9; oR += s;
      }
      if (this.imp > 1e-3) {
        this.impLP += 0.08 * (w1 - this.impLP);
        const s = (this.impLP * 1.2 + this.run(this.clank, w2 * this.impRing)) * this.imp * c.fxVol; this.imp *= 0.9993; this.impRing *= 0.9996;
        oL += s; oR += s;
      }
      // DC block & soft clip
      const hl = oL - this.hpL[0] + 0.9975 * this.hpL[1]; this.hpL[0] = oL; this.hpL[1] = hl;
      const hr = oR - this.hpR[0] + 0.9975 * this.hpR[1]; this.hpR[0] = oR; this.hpR[1] = hr;
      const drive = vol * 1.1 * (1 + 0.45 * loud);
      L[i] = Math.tanh(hl * drive) * 0.92 * this.alive;
      R[i] = Math.tanh(hr * drive) * 0.92 * this.alive;
      this.t += 1 / sr;
    }
  }
}
`;

  const WORKLET_SRC = SYNTH_SRC + String.raw`
class HellcatProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.s = new CarSynth(sampleRate);
    this.port.onmessage = (e) => { const d = e.data; if (d.t === 'p') this.s.set(d.p); else if (d.t === 'end') this.end = true; else if (d.t === 'seed') this.s.seed = d.v; else this.s.event(d); };
  }
  process(inputs, outputs) {
    const o = outputs[0];
    // (told to stop: false lets the browser drop it. While this says true it goes on running for ever, plugged in or not)
    if (this.end) return false;
    this.s.render(o[0], o[1] || o[0], o[0].length);
    // (one bad number would get stuck in the compressor after it and silence everything for good: a fresh synth instead)
    const n = o[0].length - 1; if (!(Math.abs(o[0][n]) < 1e3)) { const t = this.s.tgt; for (const c of o) c.fill(0); this.s = new CarSynth(sampleRate); for (const k in t) if (Number.isFinite(t[k])) this.s.tgt[k] = t[k]; }
    return true;
  }
}
registerProcessor('hellcat-synth', HellcatProcessor);
`;

  class CarAudio {
    constructor() { this.ready = false; this.params = {}; }
    async init() {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC({ latencyHint: 'interactive' });
      let ok = false;
      if (this.ctx.audioWorklet && window.isSecureContext !== false) {
        try {
          const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }));
          try { await this.ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
          this.node = new AudioWorkletNode(this.ctx, 'hellcat-synth', { numberOfInputs: 0, outputChannelCount: [2] });
          this.send = (m) => this.node.port.postMessage(m);
          ok = true;
        } catch (e) { console.warn('AudioWorklet unavailable, falling back', e); }
      }
      this.worklet = ok;
      if (!ok) {
        const q = this.plain(); this.node = q.node; this.send = q.send;
      }
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -8; this.comp.knee.value = 8; this.comp.ratio.value = 3;
      this.comp.attack.value = 0.004; this.comp.release.value = 0.15;
      this.master = this.ctx.createGain();
      this.master.gain.value = 1;
      // (everything the vehicles make goes through eng: hush() shuts it off, and the start lights' beeps still sound)
      this.eng = this.ctx.createGain(); this.eng.gain.value = this.hushed ? 0 : 1;
      this.node.connect(this.comp).connect(this.eng).connect(this.master).connect(this.ctx.destination);
      this.ready = true;
    }
    // (no AudioWorklet - opened as a file, or over plain http: a synth on the page's own thread. The code's only compiled once)
    plain() {
      const Synth = this.Synth || (this.Synth = new Function(SYNTH_SRC + '\nreturn CarSynth;')()), sr = this.ctx.sampleRate, node = this.ctx.createScriptProcessor(1024, 0, 2); let synth = new Synth(sr);
      node.onaudioprocess = (ev) => {
        const b = ev.outputBuffer, l = b.getChannelData(0), r = b.getChannelData(1); synth.render(l, r, b.length);
        // (one bad number: a fresh synth, as in the worklet)
        if (!(Math.abs(l[b.length - 1]) < 1e3)) { const t = synth.tgt; l.fill(0); r.fill(0); synth = new Synth(sr); for (const k in t) if (Number.isFinite(t[k])) synth.tgt[k] = t[k]; }
      };
      return { node, send: (m) => { if (m.t === 'p') synth.set(m.p); else if (m.t === 'end') node.onaudioprocess = null; else if (m.t === 'seed') synth.seed = m.v; else synth.event(m); } };
    }
    // online play: another car's engine - its own synth, placed in 3D (a panner: it sits where the car is, fading with
    // distance and panning as it passes). update / event as the car's own; at(x, y, z) each frame; remove() when it goes
    addVoice() {
      if (!this.ready) return null;
      let node, send;
      if (this.worklet) {
        node = new AudioWorkletNode(this.ctx, 'hellcat-synth', { numberOfInputs: 0, outputChannelCount: [2] });
        send = (m) => node.port.postMessage(m);
      } else {
        const q = this.plain(); node = q.node; send = q.send;
      }
      // (its own noise: two cars making the very same noise blur into one)
      send({ t: 'seed', v: 1 + Math.floor(Math.random() * 4e9) });
      const pan = this.ctx.createPanner();
      pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = 7; pan.rolloffFactor = 1.2; pan.maxDistance = 3000;
      // (faded in and out: cut off or started dead it clicks)
      const fade = this.ctx.createGain(), now = this.ctx.currentTime; fade.gain.setValueAtTime(0, now); fade.gain.linearRampToValueAtTime(1, now + 0.15);
      node.connect(pan).connect(fade).connect(this.comp);
      let gone = false;
      return {
        update: (p) => send({ t: 'p', p }), event: (t, v) => send({ t, v }),
        at: (x, y, z) => { if (pan.positionX) { pan.positionX.value = x; pan.positionY.value = y; pan.positionZ.value = z; } else pan.setPosition(x, y, z); },
        // (how far off it's as loud as it gets: something 37 m long is heard from a lot further away than a kart)
        reach: (r) => { if (r > 0 && Math.abs(pan.refDistance / r - 1) > 0.02) pan.refDistance = r; },
        remove: () => {
          if (gone) return; gone = true; const t = this.ctx.currentTime; fade.gain.cancelScheduledValues(t); fade.gain.setValueAtTime(fade.gain.value, t); fade.gain.linearRampToValueAtTime(0, t + 0.12);
          setTimeout(() => { send({ t: 'end' }); try { node.disconnect(); pan.disconnect(); fade.disconnect(); } catch (e) { /* gone */ } }, 200);
        },
      };
    }
    // where the ears are (the camera), for the other cars' voices
    setListener(x, y, z, fx, fy, fz, ux, uy, uz) {
      if (!this.ready) return;
      const L = this.ctx.listener;
      if (L.positionX) { L.positionX.value = x; L.positionY.value = y; L.positionZ.value = z; L.forwardX.value = fx; L.forwardY.value = fy; L.forwardZ.value = fz; L.upX.value = ux; L.upY.value = uy; L.upZ.value = uz; }
      else { L.setPosition(x, y, z); L.setOrientation(fx, fy, fz, ux, uy, uz); }
    }
    // paused: not a sound out of any of them
    hush(on) { if (!this.ready || this.hushed === on) return; this.hushed = on; this.eng.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, on ? 0.05 : 0.1); }
    resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }
    suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
    update(p) { if (this.ready) this.send({ t: 'p', p }); }
    event(t, v) { if (this.ready) this.send({ t, v }); }
  }

  // Whose engine is that? The whole sound of it is played slower or faster - the beat of it, its note, its blower and all, like a
  // record at the wrong speed: slower for something big and heavy, a diesel or a lazy V8, quicker for something light, a kart or
  // a bike's screaming four. And with several of a kind about (slot: 0, 1, 2 ... among them) each has a voice of its own: its speed,
  // how open its exhaust is, how much bottom end there is to it, how evenly it fires
  const KINDS = [[1, 1, 1, 0], [0.82, 0.7, 1.35, 1], [1.21, 1.4, 0.75, 0], [0.91, 1.5, 0.85, 0.6], [1.1, 0.6, 1.25, 1], [0.75, 1.1, 1.4, 0.3], [1.32, 0.85, 0.7, 0.8], [0.97, 0.45, 1.5, 0.5]];
  function baseSpeed(o, mass) {
    if (o.ev || o.jet || o.rc || o.fmul < 0.5) return 1;       // (a motor or a turbine's note is what it is; the Sandcrawler's as slow as they come already)
    const size = Math.min(1.18, Math.max(0.82, Math.pow(1600 / (mass || 1600), 0.075)));
    return size * (o.diesel ? 0.94 : o.vt ? 0.95 : o.cyl <= 4 ? 1.03 : o.cyl === 8 ? 0.97 : 1);
  }
  // o: the synth's parameters for it, changed on the spot. who: { mass, slot }
  function voice(o, who) {
    const slot = who.slot || 0, K = KINDS[slot % KINDS.length], q = 1 + 0.045 * (Math.floor(slot / KINDS.length) % 3) * (slot & 1 ? -1 : 1), ev = o.ev || o.jet || o.rc, own = K[0] * q, s = baseSpeed(o, who.mass) * (ev ? 1 + (own - 1) * 0.7 : own);
    o.rpm *= s; o.rpmRef *= s; o.fmul = (o.fmul || 1) * Math.pow(s, 0.85); o.len = 1 / s; o.tsz = (o.tsz || 1) / Math.pow(own, 1.2);
    o.bri = K[1]; o.low = K[2]; o.odd = K[3]; o.glide = Math.min(2.4, Math.max(0.6, Math.pow((who.mass || 1600) / 1600, 0.3)));
    if (o.vt && K[3] > 0.5) o.vt = o.vt > 60 ? o.vt * 0.55 : o.vt * 1.7;       // (a narrower V, or a wider one: another beat altogether)
    return o;
  }
  // which engines are of a kind, near enough to be taken for each other
  const family = (o) => (o.rc ? 'rc' : o.jet ? 'jet' : o.ev ? 'ev' : o.cyl === 2 ? (o.vt ? 'vt' : '2s') : (o.diesel ? 'd' : '') + (o.cyl || 8));

  root.HCAudio = { CarAudio, SYNTH_SRC, voice, family };
})(typeof self !== 'undefined' ? self : this);
