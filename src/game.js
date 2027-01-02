/* Hellcat Drive — main: wires world, physics, model, audio, input, HUD, menus and cameras together. */
(async function () {
  'use strict';
  const W = window.HCWorld, CPUM = window.HCCpu, VEH = window.HCVehicle, AUD = window.HCAudio, INP = window.HCInput;
  const CAR = window.HCCarModel, WR = window.HCWorldRender, FX = window.HCFx, NMAPS = window.HCNormalMap, HUDM = window.HCHud, PULL = window.HCPuller, DRAGM = window.HCDragster, MON = window.HCMonster, KRT = window.HCKart, MOW = window.HCMower, CRU = window.HCCrushers, TANKM = window.HCTank, BIKEM = window.HCBike, OFFR = window.HCOffroad, ATVM = window.HCAtv, UNIM = window.HCUnicycle, SANDC = window.HCSandcrawler;
  const $ = (id) => document.getElementById(id);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const MPH = 2.23694;

  const LOG = window.HCLog || { add() {}, begin() {}, lap() {}, end() {}, setup() {}, still() {}, show() {}, copy() {} };        // (logger.js)
  let THREE;
  try {
    THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
  } catch (e) {
    $('padstatus').innerHTML = '<b style="color:#f55">Could not load the 3D engine (three.js) from cdn.jsdelivr.net — an internet connection is required.</b>';
    $('startBtn').disabled = true;
    return;
  }

  // ------------------------------------------------------------------ settings
  const DEFAULTS = {
    car: 'hellcat', fuel: 'e85', tree: 'pro', rollout: true, pullerEng: 'hemi4', dragClass: 'tf', kartClass: 'tag', mowerClass: 'bp',
    miniEng: 'ev', scooterEng: 'ev', razorEng: 'ev', golfEng: 'std', rallyEng: 'r4', cyberEng: 'awd', tankEng: 'gov', bikeEng: 'stock', monoEng: 'ev', trophyEng: 'tt', buggyEng: 'vw', ramEng: 'hemi', atvEng: 'sport', dieselEng: 'stock', uniEng: 'pedal', sbirdEng: 'c440', rcEng: 'bl3s', coachEng: 'stock', derbyEng: 'dt466', busCow: true,
    trans: 'auto', shift: 'auto', rearTire: 'street', dpRear: 'etdrag', offroad: {}, tcMode: 0, ver: 2, abs: true, paint: 'TorRed', time: 'day', units: 'mph',
    viewDist: 1700, treeDensity: 1, shadows: true, softShadows: true, sss: true, bloom: true, ao: true, relief: true, dirt: true, motionBlur: true, rays: 'medium', resScale: 1, fov: 66, seatY: 0, seatZ: 0, chaseFov: 62, showHud: true, showInputs: true, showPerf: true,
    map: 'country', rsMode: 'crab', rsCrab: false, airAssist: true, cpu: 'off', cpuCar: 'same', cpuLaps: 2, autoSpec: false, vol: 0.8, engVol: 1, fxVol: 1, camMode: 0, cockpitWheel: 'match', wheelDeg: 180, clutchPedal: false, arcadeReverse: true, cockpitHud: false,
  };
  const BIKES = ['bike', 'superbike', 'dragbike', 'nitrobike', 'fatbike', 'v12scooter', 'monowheel'];
  let S;
  try { S = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem('hc_settings')) || {}); } catch (e) { S = Object.assign({}, DEFAULTS); }
  if (!S.rsCrab) { if (S.rsMode === 'auto') S.rsMode = 'crab'; S.rsCrab = true; }       // (the monster trucks start in crab now: once, for those still on the old default)
  if (S.ver !== DEFAULTS.ver) { S.tcMode = DEFAULTS.tcMode; S.ver = DEFAULTS.ver; }
  // (once: the racing mowers used to start with traction control Off; and CPU cars' versions go by their level now, so the ones dealt before that)
  if (!S.fixA) { S.fixA = 1; if (S.car === 'mower' && S.tcMode > 1) S.tcMode = 1; for (const L of [S.cpus, S.champ && S.champ.field]) if (Array.isArray(L)) for (const e of L) if (e) delete e.o; }
  // (once: a championship is points for where you finish, everybody in the same car all season. What's left of the one you're in goes that way too)
  if (!S.fixB) { S.fixB = 1; const C = S.champ; if (C && Array.isArray(C.races)) { C.cars = 'same'; C.races.forEach((r, k) => { if (r && !(C.done && C.done[k])) r.kind = 'laps'; }); if (C.live && C.races[C.at] && C.races[C.at].kind === 'laps') S.raceKind = 'laps'; } }
  const saveS = () => { try { localStorage.setItem('hc_settings', JSON.stringify(S)); } catch (e) { /* storage unavailable */ } };
  // (the game modes' generated race tracks - Offroad Racing's courses, the Road Course's circuits and Unicycle Racing's BMX tracks: where their
  // settings are kept, their course codes)
  const GMODES = {
    offroad: { key: 'offCfg', draft: 'offDraft', set: W.setOffroad, cfg: () => W.offroad, code: W.offCode, parse: W.offParse, norm: W.offNormalize, name: 'Offroad Race', what: 'offroad course' },
    uni: { key: 'uniCfg', draft: 'uniDraft', set: W.setUni, cfg: () => W.uni, code: W.uniCode, parse: W.uniParse, norm: W.uniNormalize, name: 'Unicycle Racing', what: 'BMX track' },
    road: { key: 'roadCfg', draft: 'roadDraft', set: W.setRoad, cfg: () => W.road, code: W.roadCode, parse: W.roadParse, norm: W.roadNormalize, name: 'Road Course', what: 'road course' },
  };
  // (Unicycle Racing: everyone on a unicycle - the version the race was set up with - your own vehicle kept for after;
  // anywhere else, it comes back)
  if (S.map === 'uni') {
    // (a guest in a room has their own car kept already - netOwn - so it's only yours when you're not one)
    if (S.car !== 'unicycle' && !S.netOwn && !S.carBeforeUni) S.carBeforeUni = { car: S.car, uniEng: S.uniEng, tcMode: S.tcMode };
    S.car = 'unicycle'; S.uniEng = W.uniNormalize(S.uniCfg || null).ver;
  } else if (S.carBeforeUni && !S.netOwn) { Object.assign(S, S.carBeforeUni); delete S.carBeforeUni; }
  // (how far: miles and feet, or kilometres and metres if that's what your speed's in)
  function dist(m) { return S.units === 'kmh' ? (m < 1000 ? Math.max(1, Math.round(m)) + ' m' : +(m / 1000).toFixed(1) + ' km') : m < 400 ? Math.max(1, Math.round(m * 3.28084)).toLocaleString() + ' ft' : +(m / 1609.344).toFixed(m < 1600 ? 2 : 1) + ' mi'; }
  // (watching the CPUs with the first of them in a car of its own: that's the car that's loaded, on its stock tune, and
  // yours is kept here till you've stopped watching. seat: { c: what was asked for, id: the car that is, opt: your own car's version, own: your settings })
  function ownBack() { if (S.seat) { const o = S.seat.own; for (const k in o) if (o[k] === null) delete S[k]; else S[k] = o[k]; delete S.seat; } }
  if (S.seat && !(S.cpuWatch && S.cpu && S.cpu !== 'off' && S.map !== 'uni' && !S.netOwn && S.seat.id === S.car)) ownBack();
  const SEAT = S.seat || null; let seatTyres = null, handTyres = false; const tyreSet = () => JSON.stringify([S.offroad && S.offroad[S.car], S.rearTire, S.dpRear, S.ccTyre && S.ccTyre[S.car]]);

  // ------------------------------------------------------------------ renderer / scene
  const canvas = $('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; HCBatch.hook(renderer);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(S.chaseFov, 1, 0.1, 6000);
  const AO = window.HCAO.create(THREE, renderer, scene); AO.on = S.ao !== false;      // (before any material compiles: it goes into three.js's own lighting)
  const POST = window.HCPost.create(THREE, renderer, scene, AO); POST.on = S.bloom !== false;      // (bloom, then ACES tone mapping; smooth edges come from its buffer, not the canvas)
  function resize() {
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1) * S.resScale);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  // (an offroad race, a unicycle race: its track from the settings - the room's, online)
  if (GMODES[S.map]) GMODES[S.map].set(S[GMODES[S.map].key] || null);
  // (a drag strip: a lane for every car in the race - three for the Sandcrawler, it's that wide - and two when there's no race. In a room,
  // two: everyone there has to have the same strip)
  const laneNeed = (id) => { const q = VEH.CARS[id]; return q && q.spec.bodyHalfW > 3 ? 3 : 1; };
  const lanesFor = (map, on, cpus, watch) => { if (!/drag/.test(map) || !on) return 2; const L = (Array.isArray(cpus) ? cpus : []).map((e) => laneNeed(e && e.c !== 'same' && VEH.CARS[e.c] ? e.c : e && e.c === 'random' ? '' : S.car)); return Math.max(2, Math.min(60, (watch ? 0 : laneNeed(S.car)) + L.reduce((a, b) => a + b, 0))); };
  const myLane = () => W.DRAG.N - (laneNeed(S.car) > 1 && W.DRAG.N > 2 ? 2 : 1);
  W.setLanes(lanesFor(S.map, !S.netRoom && S.cpu && S.cpu !== 'off', S.cpus, S.cpuWatch));
  W.setMap(S.map);
  const NMAP = NMAPS.get(THREE);
  const world = WR.create(THREE, scene, W, { viewDist: S.viewDist, treeDensity: S.treeDensity, shadows: S.shadows, soft: S.softShadows, sss: S.sss, relief: S.relief });
  world.setTime(S.time, renderer);
  // (sun rays and motion blur: post.js. At night there's only the moon)
  const DIRT = window.HCDirt; DIRT.set(S.dirt !== false);
  // (the gravel tracks: the rally stages and the mountain. What comes up off them is grey - dust, stones, ruts, and what sticks to the cars and their tires)
  const DESERT = S.map === 'offroad' && W.offroad.biome === 'desert', STONE = !!W.track && (W.track.kind === 'rally' || W.track.biome === 'mountain'); DIRT.ground(STONE ? 'stone' : DESERT ? 'desert' : '');
  // (the color of the dust off each kind of ground, see fx.js)
  const dustShade = (surf) => surf === 1 ? (DESERT ? 1 : 0.9) : STONE && (surf === 2 || surf === 3) ? 0.9 : surf === 3 ? 1.15 : surf === 6 ? 0.55 : 1;
  const sunFx = () => { POST.sun = world.sunDir; POST.sunCol.copy(world.sun.color); POST.rays = world.preset === 'night' ? 'off' : S.rays || 'medium'; POST.blur = S.motionBlur !== false; }; sunFx();

  // ------------------------------------------------------------------ vehicle
  // "More cars" (the tractor, and whatever joins it) build their entry from their options, e.g. the engine package
  // The Car Crushers 2 cars: a More Cars card each. Per car: its card title / button, paint, the traction-control
  // mode it starts on (tc) and home map (map) where it has them, chase-camera scale [distance, height], the start hint,
  // the Drive-tab line, the HUD's gearbox / tyre chips and its engine sound (see ENG_SND). The electric ones have petrol
  // alternatives: optKey / options as the More cars' (a button each on the card) and eng: per engine, what it changes
  const CC_CARS = {
    golf: { btn: 'GOLF CART', sub: 'A standard 19 mph cart, a street LSV, an electric hot rod, a 120 mph Hayabusa record cart and two jet carts', paint: 'White Knuckle', cam: [0.72, 0.95],
      hint: 'Golf cart: shift up (E) for DRIVE - a standard 48 V cart, governed to 19 mph, with drum brakes on the back wheels only. The quicker ones are on its More Cars card (or Esc → Car).',
      info: 'A standard two-seat electric golf cart (Club Car / E-Z-GO type) · 48 V series-wound motor, ~4 kW, through a 12.44:1 rear axle · 18 x 8.50-8 tyres, leaf springs, drum brakes on the rears · a bag rack with two golf bags · 380 kg with the driver · governed to 19 mph',
      trans: 'Electric · forward / reverse', tyres: 'Cart tyres',
      snd: { nEng: 1, cyl: 8, ev: 1, whK: 0.12, whPure: 0, whine: 2.4, rpmRef: 4500, open: 1, fmul: 1, deep: 0, loud: 0, race: 0 },
      optKey: 'golfEng', optLabel: 'Version', options: [
        ['std', 'Standard', '48 V, ~4 kW · governed to 19 mph · a bag rack with two golf bags', 'White Knuckle'],
        ['lsv', 'Street LSV', 'A 72 V AC motor, 12 kW · 35 mph · 12 in wheels, windscreen, lights and mirrors', 'Pitch Black'],
        ['hot', 'Hot Rod', 'A 45 kW / 160 Nm AC motor and a lithium pack · lowered, roof off, a roll hoop · 0-60 ~6 s · ~84 mph', 'Plum Crazy', 1],
        ['busa', 'Record (Hayabusa)', 'Built like the 118 mph world-record cart: a Hayabusa 1,340 cc four behind the seats, a 6-speed on a quickshifter · 0-60 ~4.8 s · ~120 mph', 'Go Mango', 1],
        ['jet', 'Jet', 'A surplus turbojet slung low behind the seats · 590 lbf of thrust, 810 with the afterburner · no driven wheels · 0-60 ~4 s · ~185 mph · built to stay straight flat out', 'B5 Blue', 1],
        ['mega', 'Mega Jet', 'An afterburning fighter-trainer turbojet, half as big again as the Unhinged jet, on a longer, wider cart · 3,300 lbf dry, 4,600 lit · 0-60 in 0.8 s once spooled · 600 mph (Stage 2 700, Unhinged 800) · built to stay straight flat out', 'TorRed', 1],
      ],
      eng: {
        lsv: { hint: 'Golf cart (Street LSV): shift up (E) for DRIVE - a 72 V AC conversion, 12 kW, 35 mph, with brakes on all four wheels, lights, mirrors and a windscreen.',
          info: 'A street-legal low-speed-vehicle build of the cart · 72 V AC motor and controller, 12 kW / 70 Nm · 12 in alloy wheels on low-profile tyres · four-wheel brakes, headlights, mirrors, windscreen · 420 kg · 35 mph',
          trans: 'Electric · single speed', snd: { nEng: 1, cyl: 8, ev: 1, whK: 0.1, whPure: 0, whine: 3, rpmRef: 6000, open: 1, fmul: 1, deep: 0, loud: 0, race: 0 } },
        hot: { hint: 'Golf cart (Hot Rod): shift up (E) for DRIVE - a 45 kW AC motor on a lithium pack in a lowered cart with the roof off: 0-60 in ~6 s and ~84 mph. Stability control is on (Sport).',
          info: 'A hot-rodded cart · 45 kW / 160 Nm AC motor, a lithium pack under the seats, a 5.8:1 axle · lowered, roof off, a chrome roll hoop, two racing buckets · fat tyres on 13 in deep-dish wheels, four-wheel discs · 440 kg · 0-60 ~6 s, ~84 mph',
          trans: 'Electric · single speed', tyres: 'Street tyres', snd: { nEng: 1, cyl: 8, ev: 1, whK: 0.09, whPure: 1, whine: 3.4, rpmRef: 8000, open: 1, fmul: 1, deep: 0, loud: 0, race: 0 } },
        jet: { hint: 'Jet golf cart: shift up (E) for DRIVE. The throttle spools a turbojet, and it takes ~3 s to wind up from idle - so at a stop hold SPACE (the brakes), floor it, and let go once it howls - the afterburner lights as you go. Nothing drives the wheels: it rolls free (brake early - it keeps pushing for a second after you lift), and in R the cart\'s old electric motor backs it up. Stability control is on (Sport).',
          info: 'A jet-powered cart for the drag-strip shows: a surplus target-drone turbojet (~590 lbf of thrust dry, ~810 lbf with a homebuilt afterburner) slung low behind the seats so its thrust runs through the centre of gravity, a stretched, lowered and widened frame, 12 in wheels on low-profile radials (wider at the back), four-wheel discs with ABS, a nose cone and a tail fin · 480 kg · 0-60 ~4 s, ~185 mph',
          trans: 'Jet thrust · electric reverse', tyres: 'Cart radials', snd: { jet: 1, nEng: 1, cyl: 8, ev: 0, whK: 0.3, whPure: 1, whine: 1, rpmRef: 10000, open: 1, fmul: 1, deep: 0, loud: 0.6, race: 0 } },
        mega: { hint: 'Mega Jet golf cart: shift up (E) for DRIVE. The throttle spools an afterburning fighter-trainer turbojet (~3 s from idle) - hold SPACE (the brakes), floor it and let go as it howls: the brakes only hold it about halfway up the spool, and then it drags the locked tyres. The afterburner lights as you go - 0-60 in under a second. Nothing drives the wheels; reverse (R) is an electric motor. Stability control is on (Sport).',
          info: 'The jet cart with an engine half as big again as the Unhinged one - 2.4 times the stock turbojet across: an afterburning fighter-trainer turbojet, ~3,300 lbf of thrust dry and ~4,600 lbf lit, on a longer, wider frame with the thrust through the centre of gravity, half its weight on the nose, a big fin on the afterburner can and a slippery streamliner body held down (~1,800 lb from 150 mph up - no more, so it never crushes itself onto its belly) · 700 kg · 0-60 in 0.8 s once spooled, 0-400 in ~8 s, 600 mph - Stage 2 ~700 mph, Unhinged 800 mph. Flat out it flies off crests for seconds and lands on its wheels',
          trans: 'Jet thrust · electric reverse', tyres: 'Cart radials', cam: [1.3, 1.75],          // (the chase camera back and up: over the engine and its fin)
          snd: { jet: 1, nEng: 1, cyl: 8, ev: 0, whK: 0.3, whPure: 1, whine: 1, rpmRef: 10000, open: 1, fmul: 1, deep: 0, loud: 0.8, race: 0 } },
        busa: { hint: 'Golf cart (Record): shift up (E) for DRIVE and floor it - a Hayabusa 1,340 cc four behind the seats, ~190 hp through the bike\'s 6-speed, a stretched, lowered frame and a wheelie bar. The real one did 118.76 mph. Stability control is on (Sport).',
          info: 'Built like the world\'s fastest golf cart (118.76 mph): a stretched, lowered cart frame with a Suzuki Hayabusa 1,340 cc inline-four (~190 hp at 9,700) bare behind the seats, the bike\'s 6-speed on a quickshifter, a chain to the rear axle, a wheelie bar · slicks · 500 kg · 0-60 ~4.8 s, ~120 mph',
          trans: '6-speed sequential · quickshifter', tyres: 'Cart slicks', snd: { nEng: 1, cyl: 4, fmul: 1.5, deep: 0, loud: 0.5, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 11000, race: 0.9, rough: 0.06 } },
      } },
    rally: { btn: 'RALLY CAR', sub: 'Rally4, Rally2 and Group B · gravel tyres, sequential boxes · 208-530 hp · its own gravel stages', paint: 'B5 Blue', cam: [1.0, 1.0], map: 'rally',
      hint: 'Rally4: shift up (E) for DRIVE - front-wheel drive, a 1.2 turbo triple with 208 hp and a 5-speed sequential that flat-shifts. SPACE is the hydraulic handbrake for the hairpins. Its home is the gravel of the Rally Stage (and the Windy Rally Stage: Esc → Play).',
      info: 'A Rally4 hatch · front-wheel drive, a plated front diff · 1.2 L turbo triple on a 30 mm restrictor, 208 hp at 5,500, 290 Nm · 5-speed sequential dog box · long-travel dampers, hydraulic handbrake, roll cage · 195/65R15 gravel tyres · 1,240 kg with the crew · 0-60 ~6 s',
      trans: '5-speed sequential · FWD', tyres: 'Gravel rally tyres',
      snd: { nEng: 1, cyl: 3, fmul: 1.25, deep: 0.05, loud: 0.45, open: 0, whK: 0.45, whPure: 1, whine: 0.9, rpmRef: 6600, race: 0.8, rough: 0.12, surge: 1, turbo: 1, tsz: 0.8 },
      optKey: 'rallyEng', optLabel: 'Class', options: [
        ['r4', 'Rally4', 'Front-wheel drive · a 1.2 turbo triple, 208 hp · 5-speed sequential · 1,240 kg · 0-60 ~6 s', 'B5 Blue'],
        ['r2', 'Rally2', 'Four-wheel drive · a 1.6 turbo four, 290 hp · 5-speed sequential · 1,390 kg · 0-60 ~4 s', 'White Knuckle'],
        ['gb', 'Group B', 'The 1986 monsters: mid-engined, four-wheel drive, a twin-charged 1.8 four at ~530 hp and an anti-lag that bangs on every lift · 0-60 ~3 s', 'TorRed'],
      ],
      eng: {
        r2: { hint: 'Rally2: shift up (E) for DRIVE - four-wheel drive, a 1.6 turbo four with 290 hp, a 5-speed sequential. SPACE is the hydraulic handbrake. Launch: hold SPACE, floor it, let go.',
          info: 'A Rally2 car · four-wheel drive with no centre diff, plated front and rear diffs · 1.6 L turbo four on a 32 mm restrictor, 290 hp at 5,500, 420 Nm · 5-speed sequential · long-travel dampers, hydraulic handbrake, roll cage · gravel tyres · 1,390 kg with the crew · 0-60 ~4 s',
          trans: '5-speed sequential · 4WD', snd: { nEng: 1, cyl: 4, fmul: 1.3, deep: 0.05, loud: 0.55, open: 0, whK: 0.42, whPure: 1, whine: 1.0, rpmRef: 7000, race: 0.85, rough: 0.1, surge: 1, turbo: 1, tsz: 0.9 } },
        gb: { hint: 'Group B: shift up (E) for DRIVE - mid-engined, four-wheel drive, ~530 hp from a twin-charged 1.8. The turbo takes a moment to wake up, then it goes; the anti-lag bangs on every lift. Launch: hold SPACE, floor it, let go. Traction control Off is the real thing.',
          info: 'A 1986 Group B car · the engine behind the seats, four-wheel drive with a rear-biased centre diff · twin-charged 1.8 L four, ~530 hp at 8,000, 490 Nm, big turbo lag, anti-lag · 5-speed · a huge wing · gravel tyres · 1,150 kg with the crew · 0-60 ~3 s',
          trans: '5-speed · 4WD', snd: { nEng: 1, cyl: 4, fmul: 1.15, deep: 0.1, loud: 0.8, open: 0, whK: 0.5, whPure: 1, whine: 1.3, rpmRef: 8400, race: 1, rough: 0.12, surge: 1, turbo: 1, tsz: 1.15 } },
      } },
    couch: { btn: 'COUCH CAR', sub: '850 hp turbo four · 190 mph sofa', paint: 'Saddle', tc: 2, cam: [0.75, 0.85],
      hint: 'Couch Car: shift up (E) for DRIVE and floor it - an 850 hp turbo four out in the open beside you and a 5-speed sequential. The turbo needs a moment to spool: hold SPACE, floor it and let go for a launch-control start. Traction control is on Track, and wheelie bars keep the front down - and on its short wheelbase it is twitchy at speed.',
      info: 'Half a leather sofa on a tube chassis, the other half cut away for the engine · 1.6 L turbo four built like a drag engine, ~850 hp on 40 psi and E85, a big single turbo over its headers · 5-speed sequential with a quickshifter, locked diff · R-compound tyres in the softest compound, sticky from cold - small 10 in fronts, wide 13.5 in rears · wheelie bars · 520 kg with the driver · 0-60 ~2.4 s, ~190 mph',
      trans: '5-speed sequential · quickshifter', tyres: 'R-compound 10 / 13 in',
      snd: { nEng: 1, cyl: 4, fmul: 1.3, deep: 0.15, loud: 0.5, open: 1, whK: 0.42, whPure: 1, whine: 1.4, rpmRef: 8300, race: 1, rough: 0.15, surge: 1, turbo: 1, tsz: 1.35 } },
    eggrod: { btn: 'EGG ROD', sub: '350 small-block hot rod · 142 mph', paint: 'White Knuckle', cam: [0.95, 0.95],
      hint: 'Egg Rod: shift up (E) for DRIVE and floor it - a 350 small-block behind the egg, a 3-speed automatic, fat rear tyres and a big wing. No stability control on a hot rod: ease into the throttle out of a turn.',
      info: 'The Mork & Mindy egg car as a hot rod · 350 cu in small-block V8, ~360 hp · TH350 3-speed automatic, posi rear · street tyres on copper wheels, a rear wing · 1,450 kg · 0-60 ~4.4 s, ~142 mph',
      trans: '3-speed automatic', tyres: 'Street tyres',
      snd: { nEng: 1, cyl: 8, fmul: 1.02, deep: 0.2, loud: 0.3, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 5800, race: 0.7, rough: 0.25 } },
    banana: { btn: 'BANANA CAR', sub: 'F-150 5.0 V8 · floats · 100 mph', paint: 'Buttercup', cam: [1.25, 1.1],
      hint: 'Banana Car: shift up (E) for DRIVE - a 1993 F-150 under the fibreglass: 185 hp, four speeds, 100 mph. And it floats: drive into a lake and the rear tyres paddle it along while the fronts steer like rudders.',
      info: 'The Big Banana Car · a fibreglass banana on a 1993 Ford F-150 frame · 5.0 L V8, 185 hp · 4-speed automatic · five seats · 1,730 kg · governed to 100 mph · amphibious, as in the game: the sealed hull floats with ~0.4 m of draft and the spinning rear tyres paddle it at ~6 mph',
      trans: '4-speed automatic', tyres: 'All-season tyres',
      snd: { nEng: 1, cyl: 8, fmul: 1.0, deep: 0.1, loud: 0, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 4500, race: 0, rough: 0.05 } },
    bluebird: { btn: 'BLUE BIRD', sub: '2,350 hp Rolls-Royce V12 · 300 mph', paint: 'Bluebird', tc: 2, map: 'straight', cam: [1.35, 0.95],
      hint: 'Blue Bird: shift up (E) for DRIVE - a 36.7 L supercharged Rolls-Royce V12, 2,350 hp, three gears. In 1935 it needed Bonneville\'s whole course to reach 301 mph: give it miles, keep the wheel still (it steers like a ship) and brake early.',
      info: 'Campbell\'s 1935 Campbell-Napier-Railton Blue Bird · 36.7 L supercharged Rolls-Royce R V12, 2,350 hp at 3,200 rpm · 3-speed gearbox, twin rear wheels · Dunlop 37 x 7 tyres · ~4.9 t · 301.129 mph at Bonneville on 3 September 1935, the first car over 300',
      trans: '3-speed · multi-plate clutch', tyres: 'Dunlop 37 x 7',
      snd: { nEng: 1, cyl: 12, fmul: 0.55, deep: 0.9, loud: 1, open: 1, whK: 0.52, whPure: 1, whine: 1.0, rpmRef: 3300, race: 0.8, rough: 0.2 } },
    gtr: { btn: 'NISSAN GTR', sub: '565 hp twin-turbo V6 · AWD · 196 mph', paint: 'Millennium Jade', cam: [1.0, 1.0],
      hint: 'Nissan GTR: shift up (E) for DRIVE - a 565 hp twin-turbo V6, a 6-speed dual-clutch and all-wheel drive. Launch control: hold SPACE, floor it, let go.',
      info: 'Nissan GT-R (R35), the 2024 car: the slim grille over a wide lower intake, tall headlamps drawn back up the fenders, a low wing, four round tail lamps, bronze ten-spoke wheels · VR38DETT 3.8 L twin-turbo V6, 565 hp at 6,800, 467 lb-ft · GR6 6-speed dual-clutch · ATTESA E-TS all-wheel drive, rear-biased · 1,752 kg · 0-60 ~3.5 s floored, ~196 mph',
      trans: '6-speed dual-clutch · AWD', tyres: 'Summer tyres',
      snd: { nEng: 1, cyl: 6, fmul: 1.2, deep: 0, loud: 0.15, open: 0, whK: 0.55, whPure: 1, whine: 0.7, rpmRef: 7000, race: 0.35, rough: 0.05, turbo: 1, tsz: 0.9, tn: 2, bov: 1 } },
    viper: { btn: 'VIPER ACR', sub: 'The 2016 Dodge Viper ACR · 8.4 L V10, 645 hp · 6-speed · the big wing and the splitter · 177 mph', paint: 'Viper Red', cam: [1.0, 1.0],
      hint: 'Viper ACR: shift up (E) for DRIVE - an 8.4 L V10 with no turbo and no supercharger, 645 hp and 600 lb-ft to the back wheels through a 6-speed (the clutch is worked for you). The wing and the splitter hold it down harder the faster it goes: it corners best flat out, and it is lively below that. Warm the tyres first.',
      info: '2016 Dodge Viper ACR with the Extreme Aero package, to its real dimensions (4.46 m long, 1.94 m wide, 1.25 m tall, a 2.51 m wheelbase): the long low hood with its scoop and its slots, twin black stripes from the grille to the tail, slim swept-back lamps, the double-bubble roof, the scallop behind each front wheel running into the door, side pipes, the carbon splitter on its rods, dive planes, a two-element wing and the diffuser · 8.4 L V10, 645 hp at 6,200, 600 lb-ft at 5,000 · Tremec TR6060 6-speed, 3.55s, limited-slip · carbon-ceramic brakes · Kumho Ecsta V720s, 295 front, 355 rear · ~1,535 kg · 0-60 ~3.5 s, the quarter in the low 11s, ~1,900 lb of downforce at 177 mph. It held the lap record at 13 race tracks',
      trans: '6-speed manual (auto-clutch) · RWD', tyres: 'Kumho Ecsta V720',
      snd: { nEng: 1, cyl: 10, fmul: 0.95, deep: 0.45, loud: 0.75, open: 0.45, whK: 0.118, whPure: 0, whine: 0, rpmRef: 6300, race: 0.45, rough: 0.22 } },
    culara: { btn: 'CULARA STX', sub: 'Car Crushers 2\'s road-going racing car · 3.5 L V8, 575 hp at 10,500 rpm · 620 kg · downforce past its own weight · 202 mph', paint: 'Tangerine', cam: [0.95, 0.85],
      hint: 'Culara STX: shift up (E) for DRIVE - a 3.5 L V8 that wants 9,000 rpm and more, 575 hp through a 6-speed sequential to the back wheels, and only 620 kg to push. Launch control: hold SPACE, floor it, let go. The wings hold it down harder the faster it goes: at 150 mph they press with more than it weighs, so fast corners are its thing. In slow ones there\'s only the tyres - feed the power in.',
      info: 'The Culara STX from Car Crushers 2, built as it would have to be for real - a racing single-seater\'s layout with a number plate on it: a needle nose between two fenders of their own over the front wheels, tall lamps in their fronts, a low smoked screen along the open cockpit, two seats, the air scoop over the driver\'s head running back down the engine cover, side pods sweeping up into the rear fenders, a black wing between two uprights, the front wishbones out in the open · 3.5 L V8, 575 hp at 10,500, 310 lb-ft at 9,000, no turbo · 6-speed sequential, limited-slip · nine-spoke 18s · 4.1 m long, 1.08 m tall, a 2.9 m wheelbase, ~620 kg with somebody in it · 0-60 ~2.5 s, ~202 mph, ~1,700 lb of downforce at 150 mph',
      trans: '6-speed sequential · RWD', tyres: '255 / 295 track-day 18s',
      snd: { nEng: 1, cyl: 8, fmul: 1.35, deep: 0.05, loud: 0.8, open: 0.95, whK: 0.118, whPure: 0, whine: 0, rpmRef: 10700, race: 0.95, rough: 0.05 } },
    // ---- the wish list: twenty-six in one go (models: wishlist.js and wishcars1-3.js; how they drive: wish() in vehicle.js)
    modulo: { btn: 'FERRARI 512 S MODULO', sub: '1970 Pininfarina concept · 5.0 L V12, 550 hp · 900 kg · 215 mph', paint: 'Pearl White', cam: [0.95, 0.85],
      hint: 'Ferrari 512 S Modulo: shift up (E) for DRIVE - Pininfarina\'s 1970 space-age wedge on a 512 S race chassis: 550 hp from a 5.0 L V12 screaming to 9,000 rpm and only 900 kg to move. Feather the throttle out of slow corners.',
      info: '1970 Ferrari 512 S Modulo by Pininfarina (Paolo Martin): a single low-slung white wedge just 93.5 cm tall, crimson beltline groove, canopy greenhouse, covered front & rear wheel fairings and 24 circular cooling holes over the V12 · 5.0 L 60° V12, 550 hp at 8,500, 380 lb-ft · 5-speed gated · RWD · 900 kg · 0-60 ~3.0 s, ~215 mph',
      trans: '5-speed gated · RWD', tyres: '205 / 270 track-day 15s',
      snd: { nEng: 1, cyl: 12, fmul: 1.08, deep: 0.12, loud: 0.85, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 9000, race: 0.75, rough: 0.08 } },
    vigot: { btn: 'FERRARI VIGOT', sub: '6.3 L V12 and an electric motor, 950 hp · rear-wheel drive · 211 mph', paint: 'Viper Red', cam: [0.95, 0.85],
      hint: 'Ferrari Vigot: shift up (E) for DRIVE - it sings to 9,300 rpm and does its best work above 7,000. Everything goes to the back wheels, so feed it in out of slow corners; the faster it goes, the harder the air holds it down.',
      info: 'A mid-engined V12 hybrid · 950 hp at 9,000, 660 lb-ft · 7-speed dual-clutch · 1,480 kg · 0-60 2.7 s, 211 mph',
      trans: '7-speed dual-clutch · RWD', tyres: '265 / 345 track-day tyres',
      snd: { nEng: 1, cyl: 12, fmul: 1.12, deep: 0.05, loud: 0.8, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 9300, race: 0.7, rough: 0.03 } },
    centio: { btn: 'LAMBORGHINI CENTIO', sub: '6.5 L V12, 770 hp · all-wheel drive · 211 mph', paint: 'Buttercup', cam: [0.95, 0.85],
      hint: 'Lamborghini Centio: shift up (E) for DRIVE - four driven wheels and a V12 that wants 8,500 rpm. Launch control: hold SPACE, floor it, let go.',
      info: 'Sharp-edged, all vents, mid-engined · 6.5 L V12, 770 hp at 8,500, 531 lb-ft, no turbo · 7-speed · all-wheel drive · 1,575 kg · 0-60 2.7 s, 211 mph',
      trans: '7-speed automated · AWD', tyres: '265 / 355 track-day tyres',
      snd: { nEng: 1, cyl: 12, fmul: 0.98, deep: 0.22, loud: 0.8, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 8800, race: 0.5, rough: 0.12 } },
    estopia: { btn: 'LAMBORGHINI ESTOPIA', sub: 'V12 hybrid, 1,001 hp · all-wheel drive · 210 mph', paint: 'Lime Light', cam: [0.95, 0.85],
      hint: 'Lamborghini Estopia: shift up (E) for DRIVE - the heavy one of the three and the strongest: 1,001 hp to four wheels, off the line in one bite.',
      info: 'A V12 with electric motors on top · 1,001 hp at 9,000, 700 lb-ft · 7-speed dual-clutch · all-wheel drive · 1,890 kg · 0-60 2.5 s, 210 mph',
      trans: '7-speed dual-clutch · AWD', tyres: '265 / 355 track-day tyres',
      snd: { nEng: 1, cyl: 12, fmul: 1.05, deep: 0.12, loud: 0.7, open: 0.9, whK: 0.09, whPure: 0, whine: 0.8, rpmRef: 9500, race: 0.6, rough: 0.1 } },
    exelsio: { btn: 'LAMBORGHINI EXELSIO', sub: '6.5 L V12, 960 hp · carbon and light · 225 mph', paint: 'Pearl White', cam: [0.95, 0.85],
      hint: 'Lamborghini Exelsio: shift up (E) for DRIVE - the lightest of the three V12s, the quickest, and the one that likes corners best.',
      info: 'All wings, fins and holes · 6.5 L V12, 960 hp at 8,600, 640 lb-ft · 7-speed · all-wheel drive · 1,400 kg · 0-60 2.2 s, 225 mph',
      trans: '7-speed automated · AWD', tyres: '265 / 355 track-day tyres',
      snd: { nEng: 1, cyl: 12, fmul: 0.9, deep: 0.3, loud: 0.95, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 8700, race: 0.65, rough: 0.2 } },
    arego: { btn: 'KOENIGSEGG AREGO', sub: '5.0 L twin-turbo V8, 1,140 hp · 253 mph', paint: 'Pearl White', cam: [0.95, 0.85],
      hint: 'Koenigsegg Arego: shift up (E) for DRIVE - 1,140 hp through two tyres. It\'ll spin them in third if you let it - roll the power on and it just keeps pulling, past 250.',
      info: 'Agera RS spec: wraparound visor screen, carbon V-bonnet & aggressive front splitter edged in crimson, swept triple-projector LED headlamps, glass rear V8 engine showcase, twin-halo taillights, twin hollow titanium cannon exhausts and top-mounted swan-neck rear wing · 5.0 L twin-turbo V8, 1,140 hp at 7,100, 885 lb-ft · 7-speed · 1,510 kg · 0-60 2.9 s, 0-200 14.9 s, 253 mph',
      trans: '7-speed · RWD', tyres: '265 / 345 track-day tyres',
      snd: { nEng: 1, cyl: 8, fmul: 1.08, deep: 0.15, loud: 0.8, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 7500, race: 0.55, rough: 0.1, turbo: 1, tsz: 1.05, bov: 0.7 } },
    jesko: { btn: 'KOENIGSEGG JESKO', sub: '5.1 L twin-turbo V8, 1,280 hp · nine speeds · 272 mph', paint: 'Gunmetal', cam: [0.95, 0.85],
      hint: 'Koenigsegg Jesko: shift up (E) for DRIVE - nine short gears and a huge wing: 0-200 in under 13 seconds, and more hold the faster it goes. Mind the wheelspin below 80.',
      info: 'Jesko Attack spec: dark gunmetal over an exposed carbon-fiber center spine, dorsal roof scoop, Acid Green aero pinstripes, stacked front dive canards, machined 5-spoke Aircore wheels and a towering dual-element carbon boomerang wing · flat-plane 5.1 L twin-turbo V8, 1,280 hp at 7,800, 960 lb-ft · 9-speed · 1,520 kg · 0-60 2.9 s, 0-200 12.6 s, 272 mph',
      trans: '9-speed · RWD', tyres: '265 / 345 track-day tyres',
      snd: { nEng: 1, cyl: 8, fmul: 1.2, deep: 0.05, loud: 0.9, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 8500, race: 0.75, rough: 0.1, turbo: 1, tsz: 1.2, bov: 0.9 } },
    spider: { btn: 'MCLAREN SPIDER', sub: 'Open-top · 3.8 L twin-turbo V8, 592 hp · 197 mph', paint: 'Highlighter', cam: [0.95, 0.88],
      hint: 'McLaren Spider: shift up (E) for DRIVE - light, flat through corners and easy on the wheel - a good one to learn fast driving in.',
      info: 'A roofless mid-engined two-seater · 3.8 L twin-turbo V8, 592 hp at 7,500, 457 lb-ft · 7-speed dual-clutch · 1,400 kg · 0-60 3.4 s, 197 mph',
      trans: '7-speed dual-clutch · RWD', tyres: '245 / 315 track-day tyres',
      snd: { nEng: 1, cyl: 8, fmul: 1.02, deep: 0.12, loud: 0.6, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 8500, race: 0.35, rough: 0.1, turbo: 1, tsz: 0.8, bov: 0.4 } },
    sunny: { btn: 'MCLAREN SUNNY', sub: '4.0 L twin-turbo V8, 789 hp · track car · 202 mph', paint: 'Sky Blue', cam: [0.95, 0.85],
      hint: 'McLaren Sunny: shift up (E) for DRIVE - a track car first: stiff, light and pressed to the road by its wing. Brake later than you think.',
      info: 'Long tail, big wing · 4.0 L twin-turbo V8, 789 hp at 7,250, 590 lb-ft · 7-speed dual-clutch · 1,330 kg · 202 mph',
      trans: '7-speed dual-clutch · RWD', tyres: '245 / 315 track-day tyres',
      snd: { nEng: 1, cyl: 8, fmul: 0.94, deep: 0.2, loud: 0.95, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 8250, race: 0.7, rough: 0.2, turbo: 1, tsz: 0.95, bov: 0.6 } },
    hyero: { btn: 'PAGANI HYERO', sub: '6.0 L twin-turbo V12, 791 hp · 225 mph', paint: 'Pearl White', cam: [0.95, 0.85],
      hint: 'Pagani Hyero: shift up (E) for DRIVE - 811 lb-ft from 2,200 rpm: it doesn\'t need revs, it leans on you at any speed.',
      info: 'Four pipes in the middle of the tail · 6.0 L twin-turbo V12, 791 hp at 6,200, 811 lb-ft · 7-speed · 1,370 kg · 0-60 2.9 s, 225 mph',
      trans: '7-speed automated · RWD', tyres: '265 / 355 track-day tyres',
      snd: { nEng: 1, cyl: 12, fmul: 0.82, deep: 0.35, loud: 0.75, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 6700, race: 0.35, rough: 0.1, turbo: 1, tsz: 1.15, bov: 0.8 } },
    merc: { btn: 'MERCEDES LONG', sub: '5.4 L supercharged V8, 641 hp · a very long nose · 212 mph', paint: 'Pearl White', cam: [0.95, 0.85],
      hint: 'Mercedes Long: shift up (E) for DRIVE - a big fast cruiser: a supercharged V8 out in front, the back wheels a long way behind it. Summer tyres, so brake in good time.',
      info: 'Side pipes, long nose · 5.4 L supercharged V8, 641 hp at 6,500, 605 lb-ft · 5-speed automatic · 1,650 kg · 0-60 3.6 s, 212 mph',
      trans: '5-speed automatic · RWD', tyres: '265 / 315 summer tyres',
      snd: { nEng: 1, cyl: 8, fmul: 0.86, deep: 0.45, loud: 0.85, open: 0.9, whK: 0.13, whPure: 0, whine: 0.9, rpmRef: 7000, race: 0.2, rough: 0.1 } },
    darkhorse: { btn: 'MUSTANG DARK HORSE', sub: '5.0 L V8, 500 hp · 161 mph', paint: 'Alpine White', cam: [0.95, 0.9],
      hint: 'Mustang Dark Horse: shift up (E) for DRIVE - a proper muscle car: no turbo, no blower, revs to 7,500, and slides its tail if you ask it to.',
      info: 'Stripes, a black grille and hood vents · 5.0 L V8, 500 hp at 7,250, 418 lb-ft · 6-speed · 1,850 kg · 0-60 4.1 s, 161 mph',
      trans: '6-speed · RWD', tyres: '265 / 315 summer tyres',
      snd: { nEng: 1, cyl: 8, fmul: 0.95, deep: 0.4, loud: 0.85, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 7500, race: 0.25, rough: 0.3 } },
    beat: { btn: 'HONDA BEAT', sub: 'Wide-body roadster · 2.0 L VTEC four, 240 hp · 146 mph', paint: 'Buttercup', cam: [0.9, 0.92],
      hint: 'Honda Beat: shift up (E) for DRIVE - keep it above 6,000 rpm: that\'s where the engine comes alive. Short, light on its feet and quick to turn.',
      info: 'A little mid-engined roadster on wide arches · 2.0 L four, 240 hp at 8,300, 153 lb-ft · 6-speed · 0-60 6.4 s, 146 mph',
      trans: '6-speed · RWD', tyres: '215 / 245 summer tyres',
      snd: { nEng: 1, cyl: 4, fmul: 1.1, deep: 0, loud: 0.6, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 9000, race: 0.3, rough: 0.15 } },
    porsch: { btn: 'PORSCHUHHH', sub: '4.0 L flat six, 493 hp · 191 mph', paint: 'Buttercup', cam: [0.92, 0.88],
      hint: 'Porschuhhh: shift up (E) for DRIVE - the engine hangs out behind the back axle: brake in a straight line, turn, then get on the power early - it digs in and goes.',
      info: 'A big wing and a flat six at the very back · 4.0 L, 493 hp at 8,400, 331 lb-ft · 7-speed dual-clutch · 1,490 kg · 0-60 3.7 s, 191 mph',
      trans: '7-speed dual-clutch · RWD', tyres: '245 / 295 track-day tyres',
      snd: { nEng: 1, cyl: 6, fmul: 1.05, deep: 0.15, loud: 0.85, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 9000, race: 0.6, rough: 0.3 } },
    tricera: { btn: 'TRICERA', sub: 'Track-only V12, 1,000 hp, 1,030 kg · a fin and a wing · 219 mph', paint: 'Pearl White', cam: [1.0, 0.8],
      hint: 'Tricera: shift up (E) for DRIVE - a racing car on slicks: 1,000 hp, barely a ton. Get heat in the tyres, keep the speed up and it corners like nothing else here - slow and cold, it bites.',
      info: 'A shark fin down its back · 6.5 L V12, 1,000 hp at 10,500, 550 lb-ft · 7-speed sequential · slicks · 0-60 2.6 s, 0-150 7 s, 219 mph',
      trans: '7-speed sequential · RWD', tyres: '290 / 330 slicks',
      snd: { nEng: 1, cyl: 12, fmul: 1.28, deep: 0, loud: 0.95, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 11000, race: 1, rough: 0.02 } },
    tpeak: { btn: 'T-PEAK', sub: 'Hill-climb racer · two electric motors, 671 hp · all-wheel drive · 164 mph', paint: 'Tangerine', cam: [1.0, 0.82],
      hint: 'T-Peak: shift up (E) for DRIVE - electric, four-wheel drive, slicks and the biggest wings here: full power from standing still, no gears, and grip that grows with speed.',
      info: 'Built to climb a mountain · two motors, 500 kW / 479 lb-ft · single speed · 1,100 kg · slicks · 0-60 2.7 s, 164 mph',
      trans: 'Electric · single speed · AWD', tyres: '310 slicks',
      snd: { nEng: 1, cyl: 8, fmul: 1, deep: 0, loud: 0, open: 0, whK: 0.085, whPure: 0, whine: 3.4, rpmRef: 16000, race: 0, rough: 0.1, ev: 1 } },
    vision: { btn: 'VISION', sub: 'Concept car · V12 hybrid, 1,000 hp · 224 mph', paint: 'Alpine White', cam: [1.0, 0.82],
      hint: 'Vision: shift up (E) for DRIVE - a show car that runs: 1,000 hp to the back wheels, 0-150 in a little over eight seconds.',
      info: 'Blades, a glass canopy and light strips · V12 hybrid, 1,000 hp at 8,200, 700 lb-ft · 7-speed · 1,300 kg · 0-60 2.9 s, 224 mph',
      trans: '7-speed dual-clutch · RWD', tyres: '280 / 340 track-day tyres',
      snd: { nEng: 1, cyl: 12, fmul: 1.18, deep: 0.02, loud: 0.7, open: 0.9, whK: 0.1, whPure: 0, whine: 1.4, rpmRef: 8800, race: 0.45, rough: 0.1 } },
    hoonbow: { btn: 'HOONBOW', sub: 'Slab-sided drift build · twin-turbo V8, 1,400 hp · all-wheel drive · 186 mph', paint: 'Pitch Black', cam: [0.95, 0.9],
      hint: 'Hoonbow: shift up (E) for DRIVE - 1,400 hp to four wheels, and it\'ll light up all of them. Turn in, floor it, steer with your right foot.',
      info: 'Box flares, green stripes, turbos through the hood · 6.7 L twin-turbo V8, 1,400 hp at 6,900, 1,250 lb-ft · 6-speed sequential · 1,450 kg · 0-60 2.4 s, ¼ mile 9.1 s, 186 mph',
      trans: '6-speed sequential · AWD', tyres: '295 track-day tyres',
      snd: { nEng: 1, cyl: 8, fmul: 0.9, deep: 0.3, loud: 1, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 7400, race: 0.6, rough: 0.45, turbo: 1, tsz: 1.4, bov: 1 } },
    hoover: { btn: 'HOOVERTRUCK', sub: 'Slammed drift pickup · twin-turbo V6, 914 hp · all-wheel drive · 167 mph', paint: 'Gunmetal', cam: [1.05, 0.92],
      hint: 'Hoovertruck: shift up (E) for DRIVE - a pickup that\'s an inch off the ground: big boost from 4,000 rpm, all four wheels driven. Not one for the dirt.',
      info: 'A scoop of a nose, camouflage sides, a wing off the tailgate · 3.5 L twin-turbo V6, 914 hp at 7,200, 702 lb-ft · 6-speed sequential · 1,700 kg · 0-60 3.2 s, 167 mph',
      trans: '6-speed sequential · AWD', tyres: '315 track-day tyres',
      snd: { nEng: 1, cyl: 6, fmul: 0.92, deep: 0.25, loud: 0.9, open: 0.9, whK: 0.118, whPure: 0, whine: 0, rpmRef: 7700, race: 0.5, rough: 0.35, turbo: 1, tsz: 1.5, bov: 1 } },
    storm: { btn: 'STORMWINDER', sub: 'Vintage racing coupe · 6.2 L supercharged V8, 755 hp · 179 mph', paint: 'Gunmetal', cam: [1.0, 0.88],
      hint: 'Stormwinder: shift up (E) for DRIVE - an old shape with a new engine: 715 lb-ft and only 1,250 kg, so the back tyres are always a question.',
      info: 'Long nose, round fenders, side pipes · 6.2 L supercharged V8, 755 hp at 6,400, 715 lb-ft · 6-speed · 0-60 3.0 s, 179 mph',
      trans: '6-speed · RWD', tyres: '285 / 360 track-day tyres',
      snd: { nEng: 1, cyl: 8, fmul: 0.8, deep: 0.55, loud: 0.95, open: 0.9, whK: 0.15, whPure: 0, whine: 1.3, rpmRef: 6700, race: 0.3, rough: 0.35 } },
    raptor: { btn: 'FORD RAPTOR', sub: 'Off-road pickup · 5.2 L supercharged V8, 700 hp · 4x4 · 115 mph', paint: 'Viper Red', cam: [1.25, 1.1],
      hint: 'Ford Raptor: shift up (E) for DRIVE - four-wheel drive, 35-inch all-terrains and a foot of wheel travel: point it at dirt, ruts and jumps.',
      info: 'A crew-cab pickup on long-travel suspension · 5.2 L supercharged V8, 700 hp at 6,000, 640 lb-ft · 10-speed automatic · 2,720 kg · 0-60 3.9 s, 115 mph',
      trans: '10-speed automatic · 4x4', tyres: '35-inch all-terrains',
      snd: { nEng: 1, cyl: 8, fmul: 0.78, deep: 0.5, loud: 0.8, open: 0.9, whK: 0.17, whPure: 0, whine: 1.5, rpmRef: 6500, race: 0.15, rough: 0.2 } },
    exo: { btn: 'EXO SPEEDER', sub: 'Electric three-wheeler on hoop wheels · 295 hp, 480 kg · 147 mph', paint: 'Pearl White', cam: [0.9, 0.85],
      hint: 'Exo Speeder: shift up (E) for DRIVE - two wheels in front, one behind, nothing in the middle of any of them. Very light: quick, but it\'s one tyre putting the power down.',
      info: 'From Car Crushers 2 · one 220 kW motor, 221 lb-ft, single speed · 480 kg · 0-60 3.4 s, 147 mph',
      trans: 'Electric · single speed', tyres: 'Narrow track-day tyres',
      snd: { nEng: 1, cyl: 8, fmul: 1, deep: 0, loud: 0, open: 0, whK: 0.11, whPure: 0, whine: 3.8, rpmRef: 14000, race: 0, rough: 0.1, ev: 1 } },
    osiris: { btn: 'OSIRIS BOLT', sub: 'Electric streamliner on hubless wheels · 1,207 hp · all-wheel drive · 223 mph', paint: 'Alpine White', cam: [1.05, 0.85],
      hint: 'Osiris Bolt: shift up (E) for DRIVE - 1,207 hp from nothing, on all four wheels, without a gear change. The nose is a long way ahead of you, so turn in early.',
      info: 'Hubless wheels lit across the middle · 900 kW, 1,100 lb-ft, single speed · 1,650 kg · 0-60 2.5 s, ¼ mile 9.3 s, 223 mph',
      trans: 'Electric · single speed · AWD', tyres: '240 / 280 track-day tyres',
      snd: { nEng: 1, cyl: 8, fmul: 1, deep: 0, loud: 0, open: 0, whK: 0.06, whPure: 0, whine: 3.0, rpmRef: 15000, race: 0, rough: 0.1, ev: 1 } },
    peel: { btn: 'PEEL P50', sub: 'The smallest car ever made · 49 cc, 4.2 hp · 37 mph', paint: 'Viper Red', cam: [0.62, 1.0],
      hint: 'Peel P50: shift up (E) for DRIVE - one seat, one door, three wheels, 4.2 hp. Give it time - about 12 seconds to 30 mph - and slow down for corners.',
      info: '1.4 m long, 1 m wide · 49 cc single, 4.2 hp · 3-speed · 140 kg with somebody in it · 37 mph',
      trans: '3-speed · one rear wheel', tyres: 'Tiny tyres',
      snd: { nEng: 1, cyl: 1, fmul: 1, deep: 0, loud: 0.35, open: 0.6, whK: 0.118, whPure: 0, whine: 0, rpmRef: 7200, race: 0, rough: 0.4 } },
    quadv8: { btn: 'QUADV8', sub: 'Four V8s, 4,000 hp · eight tyres · all-wheel drive · 215 mph', paint: 'Electric Purple', cam: [1.25, 1.05],
      hint: 'QuadV8: shift up (E) for DRIVE - four engines, two tyres on every corner. It sits down and leaves: 60 in under two seconds. Then remember it weighs 3.3 tons.',
      info: 'Four 8.4 L V8s in one frame · 4,000 hp at 6,000, 3,500 lb-ft · 3-speed · all-wheel drive · duals all round · 0-60 1.9 s, ¼ mile 8.4 s, 215 mph',
      trans: '3-speed automatic · AWD', tyres: 'Dual drag radials, all four corners',
      snd: { nEng: 4, cyl: 8, fmul: 0.76, deep: 0.6, loud: 1, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 6500, race: 0.4, rough: 0.5 } },
    triple: { btn: 'TRIPLE THREAT', sub: 'Drag trike · blown 6.6 L V8, 720 hp, 720 kg · 160 mph', paint: 'Liquid Silver', cam: [0.95, 1.0],
      hint: 'Triple Threat: shift up (E) for DRIVE - one wheel in front, two fat ones behind and a horsepower for every kilo. Straight lines are its thing; ease off well before a corner.',
      info: 'Handlebars behind a blown V8 · 6.6 L, 720 hp at 6,200, 640 lb-ft · 3-speed · 0-60 2.4 s, ¼ mile 9.6 s, 160 mph',
      trans: '3-speed automatic · RWD', tyres: '260 front / 420 rear',
      snd: { nEng: 1, cyl: 8, fmul: 0.88, deep: 0.4, loud: 1, open: 1, whK: 0.14, whPure: 0, whine: 1.8, rpmRef: 6800, race: 0.35, rough: 0.6 } },
    nightmare: { btn: 'NIGHTMARE', sub: 'Show truck · four blowers, 24 cylinders, 20,000 hp · 292 mph', paint: 'Plum Crazy', cam: [1.7, 1.25],
      hint: 'Nightmare: shift up (E) for DRIVE - eight tons, eleven yards long, and 60 in a second and a half. It keeps pulling to nearly 300. It does not corner like it accelerates: brake early, swing wide, and take tight corners slowly.',
      info: 'A stretched sleeper-cab truck · a 24-cylinder with four blowers, 20,000 hp at 4,000, 29,000 lb-ft · 6-speed · twin rear axles on duals · 8,200 kg · 0-60 1.5 s, ¼ mile 6.8 s, 292 mph',
      trans: '6-speed automatic · twin rear axles', tyres: 'Truck tyres in front, soft show-truck duals behind',
      snd: { nEng: 2, cyl: 12, fmul: 0.48, deep: 1.45, loud: 1.4, open: 1, whK: 0.28, whPure: 0, whine: 2.6, rpmRef: 4000, race: 1, rough: 0.88 } },
    mini: { btn: 'MINI DOOKIE', sub: '15 kW electric city pod · 55 mph', paint: 'Bronze Yellow', cam: [0.8, 1.0],
      hint: 'Mini Dookie: shift up (E) for DRIVE - an electric one-seat city pod: 20 hp, one gear, 55 mph and in no hurry getting there. Silent at a standstill; lift off and it regenerates.',
      info: 'The game\'s Pamingo Mini (the Fiat Pongo concept) · 15 kW / 60 Nm electric motor, a single 9:1 reduction · 145/70R15 eco tyres · 670 kg · ~55 mph',
      trans: 'Electric · single speed', tyres: 'Eco tyres',
      snd: { nEng: 1, cyl: 8, ev: 1, whK: 0.067, whPure: 0, whine: 3.2, rpmRef: 8000, open: 0, fmul: 1, deep: 0, loud: 0, race: 0 },
      optKey: 'miniEng', options: [
        ['ev', 'Electric', '15 kW / 60 Nm motor · single speed · ~55 mph'],
        ['twinair', '0.9 TwinAir', 'Fiat\'s 0.9 L turbo two-cylinder under the rear floor · 85 hp · 5-speed automated manual · 0-60 ~7 s · ~105 mph'],
      ],
      eng: { twinair: {
        hint: 'Mini Dookie (0.9 TwinAir): shift up (E) for DRIVE - Fiat\'s little turbo two-cylinder under the rear floor, 85 hp, and a 5-speed automated manual that takes its time over every shift. ~105 mph.',
        info: 'The game\'s Pamingo Mini with a petrol engine: the Fiat 0.9 TwinAir turbo two-cylinder, 85 hp at 5,500, 145 Nm at 1,900, mounted across under the rear floor behind the seat · 5-speed automated manual (a robot works the clutch) · 145/70R15 eco tyres · 670 kg · 0-60 ~7 s, ~105 mph',
        trans: '5-speed automated manual',
        snd: { nEng: 1, cyl: 2, vt: 180, fmul: 1.35, deep: 0, loud: 0.1, open: 0, whK: 0.5, whPure: 1, whine: 0.45, rpmRef: 6000, race: 0.1, rough: 0.2, turbo: 1, tsz: 0.75, bov: 1 } } } },
    potty: { btn: 'PORTA POTTY', sub: '22 hp V-twin toilet · 45 mph', paint: 'Potty Blue', cam: [0.75, 1.25],
      hint: 'Porta Potty: shift up (E) for DRIVE and floor it - a 22 hp V-twin under the throne, 45 mph flat out. The centre of gravity is at hip height on a 1 m track: take a turn quickly and over it goes (once it has stopped, steer left or right to flip it back).',
      info: 'A portable toilet (PolyJohn PJP3-type, 2.3 m tall) on a go-kart frame, the door open · 670 cc V-twin, 22 hp, under the seat · torque-converter drive · 10 in wheels · 290 kg with the driver · ~45 mph · tips over at ~0.75 g',
      trans: 'Torque converter', tyres: '10 in tyres',
      snd: { nEng: 1, cyl: 2, vt: 90, fmul: 1.25, deep: 0.05, loud: 0.2, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 4000, race: 0.5, rough: 0.35 } },
    scooter: { btn: 'TURBO SCOOTER 3000', sub: '100 kW mobility scooter · 119 mph', paint: 'Crimson', tc: 1, cam: [0.6, 0.95],
      hint: 'Turbo Scooter 3000: shift up (E) for DRIVE - a mobility scooter with a 100 kW motor, ~119 mph. Wheelie control and the anti-tip wheels stop it looping over on the launch; the wide-track kit and a stabiliser wheel out each side keep it upright in a turn - it leans onto one and slides instead. Stability control is on (Sport).',
      info: 'A four-wheel mobility scooter (Shoprider Venturer-type) with its 1 hp motor swapped for a 100 kW axial-flux motor and a lithium pack · 220 Nm through a 2.42:1 belt · soft 10 in tyres on a wide-track kit, a stabiliser wheel on an arm out each side · 215 kg with the rider · 0-60 ~3.4 s, ~119 mph · wheelie control (off with TC Off), anti-tip wheels, stability control',
      trans: 'Electric · direct drive', tyres: 'Soft 10 in tyres',
      snd: { nEng: 1, cyl: 8, ev: 1, whK: 0.167, whPure: 1, whine: 3.5, rpmRef: 10000, open: 1, fmul: 1, deep: 0, loud: 0, race: 0 },
      optKey: 'scooterEng', options: [
        ['ev', 'Electric', '100 kW / 220 Nm motor · direct drive · 0-60 ~3.4 s · ~119 mph'],
        ['busa', 'Turbo Hayabusa', 'Suzuki Hayabusa 1,340 cc four with a turbo, where the rear shell was · ~260 hp · 6-speed + quickshifter · ~150 mph'],
        ['v8', 'Turbo V8', 'A 2.8 L V8 made of two motorcycle fours, one big turbo · ~340 hp · 5-speed + quickshifter · heavier: quicker in a straight line, slower in the corners · ~170 mph'],
      ],
      eng: { busa: {
        hint: 'Turbo Scooter 3000 (Turbo Hayabusa): shift up (E) for DRIVE and floor it - a Hayabusa four with a turbo bolted where the rear shell was, ~260 hp, the bike\'s 6-speed on a quickshifter. Wheelie control holds the front down; the outriggers catch it in a hard turn. ~150 mph on 10 in wheels.',
        info: 'The mobility scooter with its rear shell thrown away for a Suzuki Hayabusa 1,340 cc inline-four and a turbo on ~10 psi: ~260 hp at 10,000, 206 Nm at 7,500 · the bike\'s 6-speed with a quickshifter, chain to the rear axle · wide-track kit, side stabiliser wheels, anti-tip wheels · soft 10 in tyres · 250 kg with the rider · 0-60 ~4.2 s, ~150 mph',
        trans: '6-speed sequential · quickshifter',
        snd: { nEng: 1, cyl: 4, fmul: 1.5, deep: 0, loud: 0.5, open: 1, whK: 0.5, whPure: 1, whine: 1.3, rpmRef: 11000, race: 0.85, rough: 0.07, surge: 1, turbo: 1, tsz: 1 } },
      v8: {
        hint: 'Turbo Scooter 3000 (Turbo V8): shift up (E) for DRIVE and squeeze it - a 2.8 L V8 with one big turbo behind the seat, ~340 hp on 10 in tyres. The boost comes in all at once: traction and wheelie control hold on to it. It carries 80 kg more than the Hayabusa one, so brake early.',
        info: 'The mobility scooter with a V8: two motorcycle fours\' top ends on one crank, 2.8 L, and a single big turbo on ~8 psi · ~340 hp at 9,000, 309 Nm at 6,000 · 5-speed with a quickshifter, chain to the rear axle · stiffer springs and bigger brakes, the wide-track kit, side stabiliser wheels, anti-tip wheels · soft 10 in tyres · 330 kg with the rider · 0-60 ~3.0 s, ~170 mph',
        trans: '5-speed sequential · quickshifter',
        snd: { nEng: 1, cyl: 8, fmul: 1.32, deep: 0.12, loud: 0.8, open: 1, whK: 0.38, whPure: 1, whine: 1.5, rpmRef: 9400, race: 0.95, rough: 0.16, surge: 1, turbo: 1, tsz: 1.45 } } } },
    razor: { btn: 'RAZORS EDGE', sub: '110 kW electric glass wedge · 142 mph', paint: 'Go Mango', cam: [1.0, 0.95],
      hint: 'Razors Edge: shift up (E) for DRIVE - a golf cart under a wedge of smoked glass, 110 kW electric, ~142 mph. The paint color is its neon (Esc → Car → Paint).',
      info: 'The game\'s Halloween special after the Lo Res Car: a golf-cart chassis under a faceted body of smoked glass edged in neon, a graveyard on its flanks · 110 kW / 250 Nm electric motor, a single 4.95:1 reduction · 18 x 8.50-8 cart tyres · 530 kg · 0-60 ~4.4 s, ~142 mph',
      trans: 'Electric · single speed', tyres: 'Cart tyres',
      snd: { nEng: 1, cyl: 8, ev: 1, whK: 0.1, whPure: 0, whine: 3.4, rpmRef: 12000, open: 0, fmul: 1, deep: 0, loud: 0, race: 0 },
      optKey: 'razorEng', options: [
        ['ev', 'Electric', '110 kW / 250 Nm motor · single speed · 0-60 ~4.4 s · ~142 mph'],
        ['ls', '5.3 LS V8', 'A junkyard 5.3 L LS V8 behind the bench · 285 hp · 4-speed automatic · 0-60 ~4.2 s · ~165 mph'],
      ],
      eng: { ls: {
        hint: 'Razors Edge (5.3 LS V8): shift up (E) for DRIVE - a junkyard 5.3 L LS V8 behind the bench, 285 hp through a 4-speed automatic. Below ~70 mph it will light up the cart tyres: squeeze the throttle. ~165 mph.',
        info: 'The glass wedge on its golf-cart frame with the cart builder\'s favourite swap: a junkyard 5.3 L LS V8, 285 hp at 5,200, 325 lb-ft at 4,000, behind the bench · 4L60E 4-speed automatic, a 9-inch rear axle on 3.08 gears · 18 x 8.50-8 cart tyres · 690 kg · 0-60 ~4.2 s, ~165 mph',
        trans: '4-speed automatic',
        snd: { nEng: 1, cyl: 8, fmul: 1.05, deep: 0.1, loud: 0.3, open: 0, whK: 0.118, whPure: 0, whine: 0, rpmRef: 5800, race: 0.55, rough: 0.12 } } } },
    trophy: { btn: 'TROPHY TRUCK', sub: 'A Baja 1000-type desert racer · ~900 hp V8 · 27-33 in of wheel travel on bypass shocks · 39 in desert tyres · floats over whoops at 80 mph · Spec, Trophy Truck and an unlimited 4WD', paint: 'TorRed', tc: 1, cam: [1.35, 1.45],
      hint: 'Trophy Truck: shift up (E) for DRIVE - a ~900 hp V8 through a 3-speed automatic, 0-60 in ~4.2 s, ~136 mph. Its suspension is the point: ~27 in of travel up front and ~33 in at the back on bypass shocks - take it off the road and flat out over the rough stuff (the Rally Stage, the country hills, the arena whoops): the wheels do the work and the body just floats.',
      info: 'Built like a Baja 1000 Trophy Truck: a chromoly tube chassis under a fiberglass pickup body · ~900 hp, 850 lb-ft big-block V8 · Turbo 400 3-speed automatic, locked rear · long-travel A-arms (~27 in) and a 4-link solid axle (~33 in) on coil-overs and bypass shocks - soft in mid-stroke, stiff at the end · 39x13.5R17 desert tyres on beadlocks · ~2,900 kg, 3.3 m wheelbase, 2.2 m track · 0-60 ~4.2 s, ~136 mph',
      trans: '3-speed automatic · locked rear', tyres: '39 in desert tyres',
      snd: { nEng: 1, cyl: 8, fmul: 0.95, deep: 0.35, loud: 0.8, open: 1, whK: 0.118, whPure: 0, whine: 0.3, rpmRef: 7000, race: 0.9, rough: 0.2 },
      optKey: 'trophyEng', optLabel: 'Version', options: [
        ['spec', 'Trophy Truck Spec', 'The spec class: a sealed ~525 hp LS V8, the same long-travel suspension · 0-60 ~5.5 s · ~125 mph'],
        ['tt', 'Trophy Truck', '~900 hp big-block V8 · rear drive · 0-60 ~4.2 s · ~136 mph'],
        ['awd', 'Unlimited 4WD', '~1,050 hp and all-wheel drive · 0-60 ~3.1 s · ~142 mph'],
      ],
      eng: {
        spec: { hint: 'Trophy Truck Spec: shift up (E) for DRIVE - the spec class: a sealed ~525 hp LS V8, 0-60 in ~5.5 s, ~125 mph, and the same long-travel suspension - flat out over the rough stuff, the body just floats.',
          info: 'The Trophy Truck Spec class: the same tube chassis, long-travel suspension (~27 / 33 in) and 39 in desert tyres with a sealed ~525 hp, 500 lb-ft 6.2 L LS V8 · 3-speed automatic · ~2,800 kg · 0-60 ~5.5 s, ~125 mph',
          snd: { nEng: 1, cyl: 8, fmul: 1.05, deep: 0.2, loud: 0.6, open: 1, whK: 0.118, whPure: 0, whine: 0.2, rpmRef: 6500, race: 0.7, rough: 0.15 } },
        awd: { hint: 'Unlimited 4WD trophy truck: shift up (E) for DRIVE - ~1,050 hp to all four wheels, 0-60 in ~3.1 s, ~142 mph, on ~30 in of wheel travel - it pulls out of the corners and over the whoops like nothing else.',
          info: 'An unlimited 4WD trophy truck (the new breed): ~1,050 hp, 960 lb-ft V8 · 3-speed automatic, all-wheel drive with a centre diff · long-travel suspension (~27 / 33 in), 39 in desert tyres · ~3,080 kg · 0-60 ~3.1 s, ~142 mph',
          trans: '3-speed automatic · 4WD',
          snd: { nEng: 1, cyl: 8, fmul: 0.92, deep: 0.4, loud: 0.9, open: 1, whK: 0.118, whPure: 0, whine: 0.4, rpmRef: 7000, race: 1, rough: 0.2 } },
      } },
    buggy: { btn: 'DUNE BUGGY', sub: 'A VW sand rail · tube frame, diamond-plate floor, two buckets and a roll cage · a 1600 VW, a built 2276 on dual Webers, or an LS V8 · sand paddles or off-road knobbies · its own sand dunes', paint: 'Crimson', tc: 1, cam: [0.95, 1.05], map: 'dunes',
      hint: 'Dune Buggy: shift up (E) for DRIVE - a stock 1600 VW flat-four, ~60 hp through the VW 4-speed (it shifts for you), 560 kg, ~80 mph. Light, rear-engined and loose on its skinny fronts - it slides in the dirt. Tyres (Esc → Car): sand paddles for the dunes, or off-road knobbies.',
      info: 'A VW-based sand rail: a chromoly tube frame on a diamond-plate floor, a roll cage with two lamps, two high-back buckets, the battery on the nose · 1600 cc VW flat-four (dual-port), ~60 hp, 82 lb-ft · VW 4-speed transaxle · VW beam front end on coil-overs, trailing arms at the back · 5.60-15 fronts, 235/75R15 rears on polished five-spokes · ~560 kg with the driver, 38 / 62 · 0-60 ~10 s, ~80 mph',
      trans: 'VW 4-speed', tyres: 'Buggy tyres',
      snd: { nEng: 1, cyl: 4, fmul: 1.25, deep: 0.1, loud: 0.35, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 5000, race: 0.3, rough: 0.35 },
      optKey: 'buggyEng', optLabel: 'Engine', options: [
        ['vw', '1600 VW', 'Stock 1600 flat-four · ~60 hp · VW 4-speed · 0-60 ~10 s · ~80 mph'],
        ['built', 'Built 2276 VW', 'A 2276 cc stroker on dual Webers · ~150 hp · 0-60 ~4.8 s · ~110 mph'],
        // (5th: it starts on STREET stability control - 480 hp in 790 kg on street tyres swaps ends at any real throttle)
        ['ls', 'LS3 V8 sand rail', 'A 6.2 L LS3 V8, ~480 hp · sequential 4-speed · long-travel arms · 0-60 ~4.4 s · ~135 mph', undefined, 0],
      ],
      eng: {
        built: { hint: 'Dune Buggy (built 2276 VW): shift up (E) for DRIVE - a stroked VW on dual Webers, ~150 hp in a 575 kg buggy: 0-60 in ~4.8 s, ~110 mph. Rear-engined and light - it slides in the dirt.',
          info: 'The sand rail with a built VW: a 2276 cc stroker on dual Weber 48s, ~150 hp at 5,800, 150 lb-ft · VW 4-speed (4.125 ring and pinion) · ~575 kg · 0-60 ~4.8 s, ~110 mph',
          snd: { nEng: 1, cyl: 4, fmul: 1.15, deep: 0.15, loud: 0.6, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 6300, race: 0.7, rough: 0.3 } },
        ls: { hint: 'LS3 V8 sand rail: shift up (E) for DRIVE - ~480 hp in 790 kg, a sequential 4-speed, long-travel arms: 0-60 in ~4.4 s (it spins its street tyres), ~135 mph. It starts on STREET stability control - switch it off for the full, sideways thing.',
          info: 'A long-travel sand rail with an LS swap: a 6.2 L LS3 V8, ~480 hp, 475 lb-ft, the radiator up on the cage · 4-speed sequential race transaxle · long-travel trailing arms (~19 in at the back) · ~790 kg · 0-60 ~4.4 s, ~135 mph',
          trans: '4-speed sequential',
          snd: { nEng: 1, cyl: 8, fmul: 1.05, deep: 0.25, loud: 0.7, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 6500, race: 0.8, rough: 0.2 } },
      } },
    superbike: { btn: 'SUPERBIKE', sub: 'A litre-class V4 track bike · 216 hp at 13,500 · full fairing, winglets, gold forks · leans past 50 degrees · a slick-shod track version and a 310 hp supercharged one', paint: 'TorRed', tc: 1, cam: [0.85, 1.0],
      hint: 'Superbike: shift up (E) for DRIVE - a 1,103 cc V4, 216 hp, 280 kg with you on it. Steer and it leans; it leans a long way. Wheelie control keeps the front down in the low gears: squeeze it on. Brake before the turn, not in it. ~190 mph.',
      info: 'A modern litre-class superbike: a 1,103 cc 90-degree V4, 216 hp at 13,500 and 91 lb-ft at 11,000 · a 6-speed with a quickshifter · upside-down forks, radial brakes, winglets, the exhaust in the belly · 120/70 and 200/55 supersport tyres · ~280 kg with the rider · 0-60 ~2.4 s, ~190 mph',
      trans: '6-speed · quickshifter', tyres: 'Supersport tyres',
      snd: { nEng: 1, cyl: 4, vt: 90, fmul: 1.2, deep: 0.12, loud: 0.65, open: 1, whK: 0.155, whPure: 0, whine: 0.15, rpmRef: 13500, race: 0.9, rough: 0.2 },
      optKey: 'sbVer', optLabel: 'Version', options: [
        ['street', 'V4', '1,103 cc V4 · 216 hp · supersport tyres, mirrors · 0-60 ~2.4 s · ~190 mph'],
        ['track', 'Track bike', 'A race pipe and slicks, 20 kg lighter · 240 hp · leans 58 degrees · ~195 mph'],
        ['sc', 'Supercharged', 'A supercharged 998 cc four, ~310 hp · slicks · as fast as you can keep the front wheel down · ~215 mph'],
      ],
      eng: {
        track: { hint: 'Track superbike: shift up (E) for DRIVE - 240 hp, slicks, 260 kg with you on it. It leans 58 degrees. Get the slicks warm before you believe them.',
          info: 'The V4 as a track bike: a race pipe and mapping (~240 hp at 14,000), race slicks, no lights or mirrors to carry, ~20 kg lighter · 0-60 ~2.4 s, ~195 mph',
          trans: '6-speed · quickshifter', tyres: 'Race slicks', snd: { nEng: 1, cyl: 4, vt: 90, fmul: 1.15, deep: 0.1, loud: 0.95, open: 1, whK: 0.155, whPure: 0, whine: 0.1, rpmRef: 14400, race: 1, rough: 0.2 } },
        sc: { hint: 'Supercharged superbike: shift up (E) for DRIVE - ~310 hp from a blown 998 cc four. In the first four gears the only thing in its way is the front wheel. Listen to it chirp when you shut the gas.',
          info: 'A track-only supercharged superbike: a 998 cc inline-four with a gear-driven centrifugal blower, ~310 hp at 14,000 and 122 lb-ft · slicks · ~298 kg with the rider · 0-60 ~2.4 s, ~215 mph',
          trans: '6-speed · quickshifter', tyres: 'Race slicks', snd: { nEng: 1, cyl: 4, fmul: 1.6, deep: 0, loud: 0.75, open: 1, whK: 0.155, whPure: 1, whine: 1.5, rpmRef: 14000, race: 0.9, rough: 0.08, surge: 1 } },
      } },
    dragbike: { btn: 'DRAG BIKE', sub: 'A stretched street-shaped drag bike · 1,640 cc four · trellis frame, long swingarm, a tail like a spear · 230 hp on motor, 450 with a turbo, 700 as a Pro Street bike', paint: 'Pitch Black', tc: 1, map: 'drag', cam: [0.95, 0.9],
      hint: 'Drag Bike: shift up (E) for DRIVE - a 1,640 cc four in a swingarm stretched to 1.78 m. Do a burnout to warm the tyre (hold B), then hold SPACE, floor it, let go. It goes round corners when it has to. ¼ mile in ~8.9 s.',
      info: 'A street-shaped drag bike: a big-bore 1,640 cc inline-four, ~230 hp and 118 lb-ft on motor · an air-shifted 6-speed · the swingarm stretched to 1.78 m, slammed front and back · a 200/50 drag radial · ~300 kg with the rider · 0-60 ~2.1 s, ¼ mile ~8.9 s @ 161 mph',
      trans: '6-speed · air shifter', tyres: 'Drag radial rear',
      snd: { nEng: 1, cyl: 4, fmul: 1.35, deep: 0.2, loud: 0.85, open: 1, whK: 0.155, whPure: 0, whine: 0, rpmRef: 11000, race: 0.9, rough: 0.22 },
      optKey: 'dbVer', optLabel: 'Version', options: [
        ['street', 'Big-bore', '1,640 cc four on motor · ~230 hp · drag radial · ¼ mile ~8.9 s @ 161 mph'],
        ['turbo', 'Turbo', 'The same motor on 18 psi · ~450 hp · ¼ mile ~7.5 s @ 199 mph on a prepped strip'],
        ['pro', 'Pro Street', '40 psi, ~700 hp and a slick · 0-60 in 1.5 s · ¼ mile ~7.1 s @ 221 mph on a prepped strip'],
      ],
      eng: {
        turbo: { hint: 'Turbo drag bike: shift up (E) for DRIVE - ~450 hp. Burnout first (hold B), then hold SPACE, floor it, let go: it leaves on boost, and wheelie control holds the front just off the ground.',
          info: 'The 1,640 cc four with a turbo in front of it on 18 psi: ~450 hp, 235 lb-ft · a drag radial, wheelie control · ~312 kg with the rider · ¼ mile ~7.5 s @ 199 mph on a prepped strip',
          trans: '6-speed · air shifter', tyres: 'Drag radial rear', snd: { nEng: 1, cyl: 4, fmul: 1.3, deep: 0.2, loud: 0.85, open: 1, whK: 0.45, whPure: 1, whine: 1.0, rpmRef: 11000, race: 0.9, rough: 0.2, surge: 1, turbo: 1, tsz: 0.9 } },
        pro: { hint: 'Pro Street drag bike: shift up (E) for DRIVE - ~700 hp on two wheels. Warm the slick (hold B), hold SPACE, floor it, let go. Then hold on.',
          info: 'A Pro Street bike: 40 psi through a 1,640 cc four, ~700 hp and 350 lb-ft · a drag slick on a 1.83 m wheelbase, no wheelie bars, wheelie control · ~318 kg with the rider · ¼ mile ~7.1 s @ 221 mph on a prepped strip',
          trans: '6-speed · air shifter', tyres: 'Drag slick rear', snd: { nEng: 1, cyl: 4, fmul: 1.25, deep: 0.25, loud: 1, open: 1, whK: 0.45, whPure: 1, whine: 1.2, rpmRef: 11000, race: 1, rough: 0.2, surge: 1, turbo: 1, tsz: 1.1 } },
      } },
    nitrobike: { btn: 'NITRO V-TWIN', sub: 'A V-twin drag bike with everything showing · 2.2 m between the wheels, a fat slick, wheelie bars, a parachute pack · 360 hp on gas, 1,160 on nitro', paint: 'Pitch Black', tc: 1, map: 'drag', cam: [1.1, 0.95],
      hint: 'Nitro V-Twin: shift up (E) for DRIVE - a 160 ci V-twin, 360 hp, three gears. Warm the slick (hold B), then hold SPACE, floor it, let go: it goes off down the strip sitting on its wheelie bars, the front wheel in the air. Don\'t ask much of it in a corner. ¼ mile in ~8.2 s.',
      info: 'A V-twin drag bike: a 160 ci (2,622 cc) pushrod twin on petrol, ~360 hp and 330 lb-ft, out in the open under two arching frame rails · 3-speed, air-shifted · 2.2 m wheelbase, a 13 in slick, wheelie bars · ~400 kg · 0-60 ~1.7 s, ¼ mile ~8.2 s @ 174 mph',
      trans: '3-speed · air shifter', tyres: 'Drag slick rear',
      snd: { nEng: 1, cyl: 2, vt: 45, fmul: 1.12, deep: 0.45, loud: 1, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 6500, race: 0.95, rough: 0.6 },
      optKey: 'nbVer', optLabel: 'Version', options: [
        ['gas', 'Gas', '160 ci V-twin on petrol · ~360 hp · 3-speed · slick and wheelie bars · ¼ mile ~8.2 s @ 174 mph'],
        ['nitro', 'Nitro', 'Blown, on nitromethane · ~1,160 hp · 2-speed, a slipping clutch · ¼ mile ~6.4 s @ 246 mph'],
      ],
      eng: {
        nitro: { hint: 'Nitro V-Twin: shift up (E) for DRIVE - ~1,160 hp from two cylinders. Warm the slick (hold B), hold SPACE, floor it, let go, and hold it straight. 246 mph at the end of the strip: brake in good time.',
          info: 'The V-twin supercharged and on nitromethane: ~1,160 hp, 985 lb-ft · a 2-speed behind a slipping clutch · a 13 in nitro slick, wheelie bars · ~440 kg · ¼ mile ~6.4 s @ 246 mph',
          trans: '2-speed · slipper clutch', tyres: 'Nitro slick rear', snd: { nEng: 1, cyl: 2, vt: 45, fmul: 0.98, deep: 0.6, loud: 1.2, open: 1, whK: 0.3, whPure: 0.4, whine: 0.5, rpmRef: 6500, race: 1, rough: 0.8 } },
      } },
    fatbike: { btn: 'FAT-TIRE CRUISER', sub: 'A long, low muscle cruiser in black · a 420 mm back tyre and a fat front, in the softest rubber there is · crazy grip · 165 hp V-twin, or 320 with a turbo', paint: 'Pitch Black', tc: 1, cam: [0.95, 1.05],
      hint: 'Fat-Tire Cruiser: shift up (E) for DRIVE - a 1,500 cc V-twin, 165 hp, on a 420 mm back tyre. It holds on like nothing else: turn in, keep turning in, get on the gas early. ~155 mph.',
      info: 'A muscle cruiser: a liquid-cooled 1,500 cc 60-degree V-twin, 165 hp at 8,250 and 118 lb-ft · 6-speed, belt drive · 150 mm front and 420 mm rear soft-compound tyres, close to 2 g in a corner · twin shocks, drag bars, no rear fender · 1.7 m wheelbase, ~385 kg · 0-60 ~2.7 s, ~155 mph',
      trans: '6-speed · belt drive', tyres: 'Fat soft-compound tyres',
      snd: { nEng: 1, cyl: 2, vt: 60, fmul: 1.5, deep: 0.3, loud: 0.75, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 8700, race: 0.65, rough: 0.35 },
      optKey: 'fbVer', optLabel: 'Version', options: [
        ['stock', 'V-twin', '1,500 cc V-twin · 165 hp · crazy grip · 0-60 ~2.7 s · ~155 mph'],
        ['turbo', 'Turbo', 'The same with a turbo on 14 psi · ~320 hp · crazy grip · ~190 mph'],
      ],
      eng: {
        turbo: { hint: 'Turbo Fat-Tire Cruiser: shift up (E) for DRIVE - 320 hp, and tyres that can take it. ~190 mph.',
          info: 'The muscle cruiser with a turbo in front of its engine on 14 psi: ~320 hp, 232 lb-ft · the same 150 and 420 mm soft-compound tyres, close to 2 g in a corner · ~398 kg · ~190 mph',
          trans: '6-speed · belt drive', tyres: 'Fat soft-compound tyres', snd: { nEng: 1, cyl: 2, vt: 60, fmul: 1.4, deep: 0.35, loud: 0.8, open: 1, whK: 0.45, whPure: 1, whine: 0.8, rpmRef: 8700, race: 0.75, rough: 0.35, surge: 1, turbo: 1, tsz: 0.9 } },
      } },
    v12scooter: { btn: 'SCUDERIA V12 SCOOTER', sub: 'A stretched billet mega-scooter packed with an exposed 6.5 L Ferrari V12 · 1,080 hp at 8,500 rpm, quad titanium cannons, 320 mm rear tyre · ~315 mph', paint: 'TorRed', tc: 1, cam: [1.02, 1.12],
      hint: 'Scuderia V12 Mega-Scooter: shift up (E) for DRIVE - an exposed 1,080 hp 6.5 L Ferrari V12 bolted straight into a stretched scooter deck, screaming to 9,500 rpm. Deep lean clearance, Ohlins shocks, and a 320 mm sticky rear tyre. Hold on.',
      info: 'Scuderia V12 Mega-Scooter: a stretched heavy-duty billet scooter built around an exposed 6.5 L 65-degree Ferrari V12, 1,080 hp at 8,500 and 690 lb-ft · twin pleated red K&N cone intakes on carbon plenums · 6-into-2-into-1 titanium headers into quad burnt-blue cannons · 6-speed sequential · USD forks, twin Ohlins piggyback coilovers, 160 mm front & 320 mm rear tyres · 2.1 m wheelbase, ~465 kg · 0-60 ~1.4 s, ~315 mph',
      trans: '6-speed sequential · chain drive', tyres: '160 / 320 soft-compound tyres',
      snd: { nEng: 1, cyl: 12, fmul: 1.18, deep: 0.04, loud: 1.05, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 9500, race: 0.92, rough: 0.06 } },
    monowheel: { btn: 'ORBITAL MONOWHEEL', sub: 'One giant 7-foot hollow wheel with a full cockpit cab inside (seat, steering wheel & pedals) · Electric (120 hp), 500 hp Twin-Turbo I6, or 700 hp Supercharged V8', paint: 'Pearl White', tc: 1, cam: [1.35, 1.35],
      hint: 'Orbital Monowheel (Electric): shift up (E) for DRIVE - a full cockpit riding upright inside one giant 2.1 m spinning wheel. Smooth 120 hp electric rim-drive, ~85 mph; switch to the 500 hp I6 or 700 hp V8 for serious speed.',
      info: 'Orbital Monowheel: a 2.1 m (7 ft) hollow ring-wheel with a tubular-frame cockpit riding inside on four billet orbital roller bogies · bucket seat, working steering wheel, gas & brake pedals, live TFT dash · Electric rim-drive: 120 hp, 180 lb-ft, single-speed · 520 kg · ~85 mph',
      trans: 'Electric · single-speed rim-drive', tyres: '620 mm orbital ring tyre',
      snd: { nEng: 1, cyl: 8, fmul: 1, deep: 0, loud: 0, open: 0, whK: 0.14, whPure: 0, whine: 2.2, rpmRef: 4500, race: 0, rough: 0.04, ev: 1 },
      optKey: 'monoEng', optLabel: 'Powertrain', options: [
        ['ev', 'Electric', 'Electric rim-drive (weakest) · 120 hp / 180 lb-ft · smooth & quiet · ~85 mph'],
        ['i6', 'I6 500 hp', '3.0 L Twin-Turbo Inline-6 · 500 hp / 440 lb-ft · 6-speed · twin titanium exhausts · ~165 mph', 'B5 Blue'],
        ['v8', 'V8 700 hp', '6.2 L Supercharged V8 · 700 hp / 650 lb-ft · 6-speed · chrome blower & quad cannons · ~205 mph', 'TorRed'],
      ],
      eng: {
        i6: { hint: 'Orbital Monowheel (I6 500 hp): shift up (E) for DRIVE - a 500 hp twin-turbo Inline-6 tucked right behind the seat inside a 7-foot wheel. Turbo spool, twin titanium pipes, ~165 mph.',
          info: 'Orbital Monowheel I6: 3.0 L twin-turbo Inline-6 with 6 intake runners & twin 3D hollow titanium exhausts · 500 hp, 440 lb-ft, 18 psi boost · 6-speed sequential · 590 kg · ~165 mph',
          trans: '6-speed sequential · rim-drive', tyres: '620 mm orbital ring tyre',
          snd: { nEng: 1, cyl: 6, fmul: 1.05, deep: 0.18, loud: 0.85, open: 0.9, whK: 0.42, whPure: 1, whine: 0.75, rpmRef: 7500, race: 0.72, rough: 0.12, turbo: 1, tsz: 0.95, bov: 1 } },
        v8: { hint: 'Orbital Monowheel (V8 700 hp): shift up (E) for DRIVE - 700 hp supercharged V8 with a chrome blower & quad exhaust cannons inside one giant wheel. ~205 mph.',
          info: 'Orbital Monowheel V8: 6.2 L supercharged V8 with chrome blower snout, 4-into-1 headers & quad 3D hollow exhaust cannons · 700 hp, 650 lb-ft, 14 psi boost · 6-speed sequential · 645 kg · ~205 mph',
          trans: '6-speed sequential · rim-drive', tyres: '620 mm orbital ring tyre',
          snd: { nEng: 1, cyl: 8, fmul: 1.0, deep: 0.45, loud: 1.05, open: 1, whK: 0.28, whPure: 0.6, whine: 0.95, rpmRef: 7000, race: 0.85, rough: 0.28 } },
      } },
    bike: { btn: 'TOURING BAGGER', sub: 'A Street Glide-type touring bike · 117 ci V-twin · batwing fairing, hard bags · leans into the turns · stock, a 190 hp race bagger and a 400 hp turbo drag bagger', paint: 'Smoke Show', tc: 1, cam: [0.95, 1.25],
      hint: 'Touring Bagger: shift up (E) for DRIVE - a 117 ci V-twin, 105 hp and 130 lb-ft through a 6-speed (it shifts for you). You ride it like a bike: steer and it leans into the turn, and a foot goes down when you stop. Lean it too far and the floorboards scrape. ~125 mph.',
      info: 'Built like a Street Glide: a 117 ci (1,923 cc) 45-degree V-twin, 105 hp at 5,020, 130 lb-ft at 3,500 · a 6-speed and a belt final drive · the batwing fairing on the forks with its short smoked screen and LED headlamp · hard saddlebags, floorboards, black pipes · 130/60B19 front, 180/55B18 rear · 368 kg wet + the rider · leans ~32 degrees before the floorboards touch · 0-60 ~4.0 s, ~125 mph',
      trans: '6-speed · belt drive', tyres: 'Touring tyres',
      snd: { nEng: 1, cyl: 2, vt: 45, fmul: 1.3, deep: 0.35, loud: 0.55, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 5500, race: 0.4, rough: 0.45 },
      optKey: 'bikeEng', optLabel: 'Version', options: [
        ['stock', 'Stock 117', '117 ci V-twin · 105 hp / 130 lb-ft · 6-speed · 0-60 ~4.0 s · ~125 mph'],
        ['race', 'Race bagger', 'A King of the Baggers-type race bike · 131 ci, ~190 hp · race suspension, slicks, leans 50 degrees · 0-60 ~3.2 s · ~160 mph'],
        ['turbo', 'Turbo drag bagger', 'A turbocharged V-twin, ~400 hp · stretched swingarm, wheelie control · 0-60 ~3.1 s · ~180 mph'],
      ],
      eng: {
        race: { hint: 'Race bagger: shift up (E) for DRIVE - a 131 ci race V-twin, ~190 hp, on slicks with race suspension: it leans 50 degrees before anything touches. Squeeze the throttle out of the turns. ~160 mph.',
          info: 'A King of the Baggers-type race bagger: the bags and the fairing kept, a 131 ci race motor (~190 hp, 155 lb-ft), a quickshifter, race forks and shocks for the clearance to lean 50 degrees, 17 in wheels on race slicks, big brakes · ~370 kg with the rider · 0-60 ~3.2 s, ~160 mph',
          trans: '6-speed · quickshifter', tyres: 'Race slicks',
          snd: { nEng: 1, cyl: 2, vt: 45, fmul: 1.2, deep: 0.25, loud: 0.8, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 7400, race: 0.8, rough: 0.35 } },
        turbo: { hint: 'Turbo drag bagger: shift up (E) for DRIVE - a turbocharged V-twin, ~400 hp, a stretched swingarm and wheelie control to keep the front down. It launches on boost; hold on. 0-60 in ~3.1 s, ~180 mph.',
          info: 'A turbo drag bagger: the V-twin with a turbo hung off the right side on 16 psi, ~400 hp and 280 lb-ft · a stretched swingarm (1.85 m wheelbase), a drag slick on the back, wheelie control · ~430 kg with the rider · 0-60 ~3.1 s, ~180 mph',
          trans: '6-speed · air shifter', tyres: 'Touring front · drag slick rear',
          snd: { nEng: 1, cyl: 2, vt: 45, fmul: 1.25, deep: 0.3, loud: 0.85, open: 1, whK: 0.5, whPure: 1, whine: 1.1, rpmRef: 6800, race: 0.7, rough: 0.35, turbo: 1, tsz: 1, bov: 1 } },
      } },
    tank: { btn: 'MAIN BATTLE TANK', sub: 'A 62 t Abrams-type tank · 1,500 hp gas turbine · steers on its tracks, pivots in place · the turret follows where you look · governed, ungoverned and a 3,000 hp hot rod', paint: 'Sand', tc: 3, cam: [2.1, 2.0],
      hint: 'Main battle tank (governed): shift up (E) for DRIVE - a 1,500 hp gas turbine, 42 mph. It steers on its tracks: steer and one track runs faster than the other; at a stop in NEUTRAL it pivots on the spot. The turret and gun follow the camera - drag the mouse to look round (the view button puts the camera back behind). No shooting.',
      info: 'Built like an M1A2 Abrams: ~62 t · a 1,500 hp gas turbine, 3,950 lb-ft at its output shaft · a 4-speed automatic cross-drive transmission with a torque converter and hydrostatic steering · seven dual road wheels a side on torsion bars, rubber-padded steel tracks 635 mm wide · the 120 mm gun, the commander\'s .50 cal, the loader\'s M240 · 0-20 mph in ~6 s, governed to 42 mph',
      trans: 'Turbine · 4-speed automatic · skid steer', tyres: 'Steel tracks',
      snd: { jet: 1, nEng: 1, cyl: 8, ev: 0, whK: 0.35, whPure: 1, whine: 1.3, rpmRef: 3000, open: 1, fmul: 1, deep: 0.5, loud: 0.9, race: 0 },
      optKey: 'tankEng', optLabel: 'Version', options: [
        ['gov', 'Governed', 'As it serves: the turbine governed to 42 mph · 0-20 mph in ~6 s'],
        ['ungov', 'Ungoverned', 'The governor off and the final drive taller · ~55 mph'],
        ['hot', '3,000 hp hot rod', 'A turbine turned up to 3,000 hp · 0-20 mph in 3 s · ~68 mph'],
      ],
      eng: {
        ungov: { hint: 'Main battle tank (ungoverned): shift up (E) for DRIVE - the governor off and taller gearing, ~55 mph. It steers on its tracks and pivots in NEUTRAL. The turret follows the camera - drag the mouse to look round.' },
        hot: { hint: 'Main battle tank (3,000 hp hot rod): shift up (E) for DRIVE - the turbine turned up to 3,000 hp: 0-20 in 3 s and ~68 mph in 62 t. It steers on its tracks and pivots in NEUTRAL. The turret follows the camera - drag the mouse to look round.',
          info: 'The Abrams-type tank with its gas turbine turned up to 3,000 hp (7,900 lb-ft at the output shaft) and geared taller · ~62 t · 0-20 mph in ~3 s, ~68 mph', snd: { jet: 1, nEng: 1, cyl: 8, ev: 0, whK: 0.35, whPure: 1, whine: 1.5, rpmRef: 3000, open: 1, fmul: 1, deep: 0.6, loud: 1, race: 0 } },
      } },
    ram: { btn: 'RAM 1500 HEMI', sub: 'The Rebel: crew cab, 5.7 HEMI V8, 8-speed, 4x4 on 33 in all-terrains, air suspension · the 5.7 HEMI, a supercharged 5.7 or a 6.2 Hellcat HEMI swap', paint: 'Diamond Black', tc: 0, cam: [1.2, 1.25], road: true,
      hint: 'Ram 1500 Rebel: shift up (E) for DRIVE - the 5.7 HEMI V8, 395 hp through an 8-speed automatic, 4x4 in 4-Auto: 0-60 in ~6 s, governed at 106 mph. A big truck on air suspension and all-terrains - brake early, it weighs 5,500 lb.',
      info: 'Ram 1500 Rebel (2019-24): crew cab, 5\'7" box · 5.7 L HEMI V8 with eTorque, 395 hp at 5,600, 410 lb-ft at 3,950 · 8-speed TorqueFlite automatic, 3.92 axles, on-demand 4WD (4-Auto) · 4-corner air suspension · 275/70R18 all-terrains (33 in) on black 18 in wheels · 5.92 m long, 3.67 m wheelbase · ~2,550 kg · 0-60 ~6 s, 106 mph governed',
      trans: '8-speed auto · 4x4', tyres: '33 in all-terrain',
      snd: { nEng: 1, cyl: 8, fmul: 1.0, deep: 0.3, loud: 0.5, open: 0.3, whK: 0.118, whPure: 0, whine: 0, rpmRef: 5800, race: 0.2, rough: 0.1 },
      optKey: 'ramEng', optLabel: 'Engine', options: [
        ['hemi', '5.7 HEMI', 'The Rebel\'s 5.7 HEMI V8 · 395 hp · 410 lb-ft · 0-60 ~6 s · 106 mph governed'],
        ['blown', 'Supercharged 5.7', 'A bolt-on blower kit on the 5.7 HEMI · ~575 hp · 0-60 ~4.4 s · 120 mph'],
        ['hellcat', '6.2 Hellcat swap', 'The Hellcat\'s 6.2 supercharged HEMI · ~710 hp · 650 lb-ft · 0-60 ~3.7 s · 118 mph'],
      ],
      eng: {
        blown: { hint: 'Ram 1500 Rebel, supercharged 5.7 HEMI: shift up (E) for DRIVE - a bolt-on blower kit, ~575 hp, the 8-speed and 4x4: 0-60 in ~4.4 s, 120 mph. It whines.',
          info: 'The Rebel with a supercharger kit on its 5.7 HEMI (~8 psi): ~575 hp, 540 lb-ft · 8-speed TorqueFlite, 4-Auto · ~2,580 kg · 0-60 ~4.4 s, 120 mph',
          snd: { nEng: 1, cyl: 8, fmul: 1.0, deep: 0.35, loud: 0.65, open: 0.5, whK: 0.118, whPure: 0.4, whine: 1.2, rpmRef: 5800, race: 0.35, rough: 0.1 } },
        hellcat: { hint: 'Ram 1500 Rebel, 6.2 Hellcat HEMI swap: shift up (E) for DRIVE - the Hellcat\'s supercharged 6.2, ~710 hp and 650 lb-ft through the 8-speed to all four wheels: 0-60 in ~3.7 s, 118 mph. Stability control is on (Street) - it\'ll light up the rears.',
          info: 'The Rebel with the Hellcat\'s supercharged 6.2 HEMI: ~710 hp, 650 lb-ft · 2.4 L blower, 11.6 psi · 8-speed TorqueFlite, 4-Auto · ~2,590 kg · 0-60 ~3.7 s, 118 mph',
          snd: { nEng: 1, cyl: 8, fmul: 0.97, deep: 0.35, loud: 0.8, open: 0.8, whK: 0.118, whPure: 0.5, whine: 1.6, rpmRef: 6200, race: 0.5, rough: 0.1 } },
      } },
    cyber: { btn: 'CYBERTRUCK', sub: 'The stainless-steel electric pickup · Long Range RWD, All-Wheel Drive and the 845 hp Cyberbeast · 35 in all-terrains, four-wheel steering', paint: 'Stainless', tc: 1, cam: [1.25, 1.3],
      hint: 'Cybertruck (All-Wheel Drive): shift up (E) for DRIVE - two motors, ~600 hp, 0-60 in 4.1 s, governed to 112 mph. The rear wheels steer too: against the fronts at low speed (a tight turn for 5.7 m of truck), a touch with them at speed. Stability control is on (Sport).',
      info: 'The stainless-steel wedge: flat unpainted panels, a light bar across the nose and the tail, frameless glass, the vault over the bed · two motors, ~600 hp, all-wheel drive · adaptive air suspension, four-wheel steering (the rears up to 10 degrees), steer-by-wire · 35 in all-terrains on 20 in wheels · 5.68 m long, 3.81 m wheelbase · 3,000 kg (6,603 lb) · 0-60 4.1 s, 112 mph',
      trans: 'Electric · single speed · AWD', tyres: '35 in all-terrain',
      snd: { nEng: 1, cyl: 8, ev: 1, whK: 0.07, whPure: 1, whine: 2.2, rpmRef: 12000, open: 0, fmul: 1, deep: 0, loud: 0, race: 0 },
      optKey: 'cyberEng', optLabel: 'Version', options: [
        ['rwd', 'Long Range RWD', 'One motor at the back · ~350 hp · 0-60 ~6.2 s · 112 mph · 2,850 kg'],
        ['awd', 'All-Wheel Drive', 'Two motors · ~600 hp · 0-60 4.1 s · 112 mph · 3,000 kg'],
        ['beast', 'Cyberbeast', 'Three motors · 845 hp · 0-60 2.6 s · an 11.2 s quarter mile · 130 mph · 3,104 kg'],
      ],
      eng: {
        rwd: { hint: 'Cybertruck (Long Range RWD): shift up (E) for DRIVE - one motor at the back, ~350 hp, 0-60 in ~6.2 s, 112 mph. The rear wheels steer too. Stability control is on (Sport).',
          info: 'The stainless-steel wedge with one motor, driving the back wheels · ~350 hp · adaptive air suspension, four-wheel steering, steer-by-wire · 35 in all-terrains on 20 in wheels · 2,850 kg · 0-60 ~6.2 s, 112 mph',
          trans: 'Electric · single speed · RWD' },
        beast: { hint: 'Cyberbeast: shift up (E) for DRIVE - three motors, 845 hp, 0-60 in 2.6 s and 130 mph, in a 3.1 t stainless pickup. The rear wheels steer too. Stability control is on (Sport).',
          info: 'The stainless-steel wedge with three motors - one at the front, two at the back - 845 hp, all-wheel drive · adaptive air suspension, four-wheel steering, steer-by-wire · 35 in all-terrains on 20 in wheels · 3,104 kg (6,843 lb) · 0-60 2.6 s, an 11.2 s quarter mile, 130 mph',
          trans: 'Electric · single speed · tri-motor AWD', snd: { nEng: 1, cyl: 8, ev: 1, whK: 0.08, whPure: 1, whine: 2.7, rpmRef: 14000, open: 0, fmul: 1, deep: 0, loud: 0, race: 0 } },
      } },
    atv: { btn: 'ATV', sub: 'A sport quad · a 200 cc on a CVT, a 450 race quad or a 140 hp turbo drag quad · knobbies (or sand paddles) · you ride it: lean into the turns', paint: 'Crimson', tc: 1, cam: [0.62, 0.78],
      hint: 'ATV (200 Sport): shift up (E) for DRIVE - an air-cooled 200 cc single on a CVT: twist and go, ~48 mph. A solid rear axle and a high seat: it pushes wide in a turn and the inside rear lifts - the rider hangs off the inside to keep it down, but turn hard enough on pavement and it will go over. Tyres (Esc → Car): sand paddles for the dunes.',
      info: 'A full-size sport quad: a steel frame under red plastics, a tube front bumper, a rear rack · 200 cc air-cooled 4-stroke single, ~12 hp · CVT automatic with reverse, a chain to a solid rear axle · double A-arms and a swingarm on red coil-overs · 21x7-10 / 22x10-10 knobbies on 10 in alloys · ~195 kg + the rider · 0-30 ~7 s, ~48 mph',
      trans: 'CVT automatic', tyres: 'ATV knobbies',
      snd: { nEng: 1, cyl: 1, fmul: 1.45, deep: 0, loud: 0.3, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 8000, race: 0.35, rough: 0.35 },
      optKey: 'atvEng', optLabel: 'Version', options: [
        ['sport', '200 Sport', 'Air-cooled 200 cc single, ~12 hp · CVT · front bumper and rear rack · 0-30 ~7 s · ~48 mph'],
        ['race', '450 race quad', 'A 449 cc race single, ~47 hp · 5-speed · long-travel race suspension, a wider stance · 0-60 ~6 s · ~77 mph'],
        // (5th: it starts on STREET traction control)
        ['turbo', 'Turbo drag quad', 'The 450 turbocharged on race fuel, ~140 hp · a stretched swingarm, a wheelie bar, drag slicks · 0-60 ~3.6 s · ~117 mph', undefined, 0],
      ],
      eng: {
        race: { hint: 'ATV (450 race quad): shift up (E) for DRIVE - a 449 cc race single, ~47 hp through a 5-speed (it shifts for you): 0-60 in ~6 s, ~77 mph. A wider stance and long-travel race suspension - it corners flat, and it will wheelie in first.',
          info: 'A 450 race quad: a 449 cc DOHC single, ~47 hp at 9,000, 30 lb-ft · 5-speed, a manual clutch worked for you, a chain to a solid axle · long-travel A-arms and a swingarm on piggyback shocks (~9 / 10 in), a wider stance, nerf bars · 21x7-10 / 20x11-9 knobbies · ~185 kg + the rider · 0-60 ~6 s, ~77 mph',
          trans: '5-speed', tyres: 'ATV knobbies',
          snd: { nEng: 1, cyl: 1, fmul: 1.25, deep: 0.1, loud: 0.65, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 10500, race: 0.9, rough: 0.3 } },
        turbo: { hint: 'ATV (turbo drag quad): shift up (E) for DRIVE - the 450 turbocharged on race fuel, ~140 hp, a swingarm stretched 10 in with a wheelie bar, drag slicks: 0-60 in ~3.6 s, ~117 mph. Hold SPACE to stage it on the boost. The slicks are hopeless in the dirt - fit the sand paddles (Esc → Car) for that. Traction control starts on Street.',
          info: 'A turbo drag quad: the 450 single with a turbo on race fuel, ~140 hp at 9,500, 78 lb-ft · 5-speed with an air shifter · the swingarm stretched 10 in, a wheelie bar, lowered · 21x7-10 front, 21x11-8 drag slicks · ~205 kg + the rider · 0-60 ~3.6 s, 1/4 mile ~11.5 s, ~117 mph',
          trans: '5-speed · air shifter', tyres: 'Knobby fronts · drag slick rears',
          snd: { nEng: 1, cyl: 1, fmul: 1.2, deep: 0.15, loud: 0.8, open: 1, whK: 0.118, whPure: 1, whine: 1.3, rpmRef: 10500, race: 1, rough: 0.3, turbo: 1, surge: 1, tsz: 0.85 } },
      } },
    diesel: { btn: 'DIESEL DUALLY', sub: 'A 2nd-gen one-ton Quad Cab dually · 5.9 inline-six turbo diesel · stock, a built street truck or the pulling truck - black smoke out of the stack', paint: 'Patriot Blue', tc: 0, cam: [1.25, 1.3], road: true,
      hint: 'Diesel Dually (stock 5.9): shift up (E) for DRIVE - the inline-six turbo diesel, 235 hp and 460 lb-ft through a 4-speed automatic, ~3,300 kg on duals. It pulls from nothing and runs out of breath at 3,000; floor it from low revs and it puffs smoke until the turbo spools. 0-60 ~13 s, governed at 100 mph.',
      info: 'A 2nd-gen (1998-2002) one-ton Quad Cab long bed 4x4 dually: the big-rig hood, the crosshair grille, cab lights, towing mirrors, an 8 ft box between the dually fenders · 5.9 L inline-six turbo diesel (24-valve), 235 hp at 2,700, 460 lb-ft at 1,600 · 4-speed automatic, 4.10 axles, 2-Hi · LT235/85R16s, duals at the back, on polished 16 in wheels · 6.34 m long, 3.92 m wheelbase · ~3,300 kg · 0-60 ~13 s, 100 mph governed',
      trans: '4-speed auto · 2WD', tyres: 'LT highway · duals', soot: 0.35,
      snd: { nEng: 1, cyl: 6, fmul: 0.82, deep: 0.45, loud: 0.45, open: 0.2, whK: 0.118, whPure: 1, whine: 0.9, rpmRef: 3200, race: 0.15, rough: 0.2, turbo: 1, diesel: 1, tsz: 1.15 },
      optKey: 'dieselEng', optLabel: 'Version', options: [
        ['stock', 'Stock 5.9', 'The 5.9 inline-six turbo diesel, 235 hp / 460 lb-ft · 4-speed auto · 0-60 ~13 s · 100 mph governed'],
        ['built', 'Built street truck', 'Compound turbos, injectors and a tune, ~650 hp / 1,250 lb-ft · built transmission · twin stacks in the bed, black smoke · 0-60 ~6.8 s · ~135 mph', undefined, 1],
        ['pull', 'Pulling truck', 'Triple turbos, ~1,600 hp / 2,400 lb-ft · a stack through the hood · 4WD · 0-60 ~4.4 s · rolls coal', undefined, 1],
      ],
      eng: {
        built: { hint: 'Diesel Dually (built street truck): shift up (E) for DRIVE - compound turbos, injectors and a tune, ~650 hp and 1,250 lb-ft, rear drive on duals: it rolls black smoke out of the twin bed stacks every time you floor it, and spins the duals if you let it. 0-60 ~6.8 s, ~135 mph. Stability control starts on Sport.',
          info: 'The dually built for the street: the 5.9 with compound turbos (~60 psi), big injectors and a tune - ~650 hp at 3,600, 1,250 lb-ft at 2,400 · a built 4-speed automatic and converter, 3.54 axles, 2WD · twin 6 in stacks in the bed · ~3,270 kg · 0-60 ~6.8 s, ~135 mph',
          trans: '4-speed auto (built) · 2WD', soot: 1.0,
          snd: { nEng: 1, cyl: 6, fmul: 0.78, deep: 0.6, loud: 0.75, open: 0.8, whK: 0.118, whPure: 1, whine: 1.5, rpmRef: 3800, race: 0.45, rough: 0.25, turbo: 1, diesel: 0.85, surge: 1, tsz: 1.4, tn: 3 } },
        pull: { hint: 'Diesel Dually (pulling truck): shift up (E) for DRIVE - a billet-head 5.9 on triple turbos, ~1,600 hp and 2,400 lb-ft to 5,000 rpm, locked in 4WD - and a stack through the hood that rolls coal. 0-60 ~4.4 s, ~160 mph. Try the Dirt Drag strip. Stability control starts on Sport.',
          info: 'A street-diesel-class pulling truck: a billet-head 5.9 on triple turbos (~110 psi), ~1,600 hp at 4,200, 2,400 lb-ft at 3,400, to 5,000 rpm · a built 4-speed automatic, locked 4WD · a 5 in stack straight up through the (primer-grey) hood, the hitch · ~3,350 kg · 0-60 ~4.4 s, ~160 mph',
          trans: '4-speed auto (built) · 4WD', soot: 1.7,
          snd: { nEng: 1, cyl: 6, fmul: 0.74, deep: 0.8, loud: 1, open: 1, whK: 0.118, whPure: 1, whine: 2.1, rpmRef: 5000, race: 0.75, rough: 0.3, turbo: 1, diesel: 0.7, surge: 1, tsz: 2, tn: 3 } },
      } },
    prius: { btn: 'TOYOTA PRIUS', sub: 'The 2nd-gen (2004-09) hybrid liftback · a 1.5 L Atkinson four and an electric motor, 110 hp together · power-split eCVT · front-wheel drive', paint: 'Magnetic Gray', tc: 0, cam: [1.0, 1.02], road: true,
      hint: 'Toyota Prius: shift up (E) for DRIVE - the electric motor pulls it away on its own torque while the 1.5 L four starts up, then the engine drones at ~5,000 rpm floored as the speed comes up under it (no gears: the power-split drive is a CVT). 0-60 in ~10 s, governed at 104 mph. Low-rolling-resistance tyres: brake early, it lets go gently.',
      info: 'Toyota Prius (XW20, 2004-09): the five-door liftback with the arched roof and the cut-off tail · 1.5 L 1NZ-FXE Atkinson-cycle four, 76 hp at 5,000, 82 lb-ft at 4,200, and a 50 kW (67 hp), 400 Nm motor on the final drive - 110 hp combined, the battery giving ~21 kW · power-split hybrid drive (an eCVT), front-wheel drive · 185/65R15 low-rolling-resistance tyres on 15 in alloys · Cd 0.26 · 4.45 m long, 2.70 m wheelbase · ~1,390 kg · 0-60 ~10 s, 104 mph governed',
      trans: 'Power-split hybrid (eCVT) · FWD', tyres: '185/65R15 low-rolling-resistance',
      snd: { nEng: 1, cyl: 4, fmul: 1.12, deep: 0, loud: 0.15, open: 0, whK: 0.6, whPure: 1, whine: 0.5, rpmRef: 5200, race: 0, rough: 0.12 } },
    sixseven: { btn: '67', sub: 'A custom supercar shaped like the numerals 6 and 7 · a 6.7 L twin-turbo V8, 670 hp and 670 lb-ft · 7-speed dual-clutch · rear drive · a big wing', paint: 'Liquid Silver', tc: 0, cam: [1.05, 1.15], road: true,
      hint: '67: shift up (E) for DRIVE - a 6.7 L twin-turbo V8 behind the seats, 670 hp and 670 lb-ft through a 7-speed dual-clutch to the back wheels: 0-60 in ~3 s. Launch control: hold SPACE, floor it, let go. The numerals are no shape for the wind - it tops out near 185 mph. Stability control is on (Street).',
      info: 'A custom supercar whose body is the numerals 6 and 7, side on - the 6 over the front wheels, its counter a black oval in the flank, its hook curling back into the roof; the 7\'s bar the rest of the roof, its stroke slanting down ahead of the rear wheels - satin silver over a carbon chassis, a smoked canopy between the numerals, a wing on two pairs of stalks · 6.7 L twin-turbo V8, 670 hp from 5,250 to 6,400, 670 lb-ft from 3,000 · 7-speed dual-clutch, rear drive · 20 in black ten-spokes round red calipers · ~1,754 kg · 0-60 ~3.1 s, ~185 mph',
      trans: '7-speed dual-clutch · RWD', tyres: '275/40ZR20 performance',
      snd: { nEng: 1, cyl: 8, fmul: 0.95, deep: 0.35, loud: 0.85, open: 0.6, whK: 0.118, whPure: 1, whine: 1.3, rpmRef: 7200, race: 0.6, rough: 0.1, turbo: 1, surge: 1, tsz: 1.1, tn: 2 } },
    silverbullet: { btn: 'SILVER BULLET', sub: 'Sunbeam\'s 1930 land-speed car · a 24 L V12 with two superchargers, ~960 hp · built to beat 231 mph', paint: 'Racing Silver', tc: 2, map: 'straight', cam: [1.35, 0.95],
      hint: 'Silver Bullet: shift up (E) for DRIVE - a 24 L V12 with two superchargers, ~960 hp, three gears, on 37 in tyres no wider than a hand. Built in 1930 to beat 231 mph; its blowers never ran right and it managed 186 at Daytona - here the engine runs as designed, ~230 mph. Give it room, keep the wheel still (it steers like a ship) and brake early.',
      info: 'Sunbeam\'s 1930 land-speed car for Kaye Don: a long silver cigar with a pointed nose, the wheels out in the wind behind aluminium discs, a fairing down each side between them, the cockpit far back, two tall fins on the tail · 24 L V12 with two superchargers, ~960 hp at 3,300 rpm, ~1,700 lb-ft · 3-speed gearbox to the rear wheels · Dunlop 37 x 7 tyres · ~8.5 m long, ~2.4 t · built to beat 231 mph; at Daytona in March 1930 it managed 186',
      trans: '3-speed · multi-plate clutch', tyres: 'Dunlop 37 x 7',
      snd: { nEng: 1, cyl: 12, fmul: 0.6, deep: 0.85, loud: 1, open: 1, whK: 0.52, whPure: 1, whine: 0.9, rpmRef: 3500, race: 0.8, rough: 0.25 } },
    hotrod: { btn: 'HOT ROD', sub: 'A chopped 1934 Ford five-window coupe · a blown 540 big-block out in the open, zoomie headers · ~900 hp · 3-speed automatic · fat street tyres', paint: 'Crimson', tc: 0, cam: [1.0, 1.0],
      hint: 'Hot Rod: shift up (E) for DRIVE - a 540 ci big-block under an 8-71 blower, ~900 hp through a 3-speed automatic and a 3,500 rpm converter, straight out of the zoomies. It lights the rear tyres up in any gear: squeeze it on, or let traction control (Street) do it for you. Hold SPACE, floor it and let go to launch off the converter.',
      info: 'A chopped 1934 Ford five-window coupe, fenderless up front: a 540 ci big-block Chevy under a polished 8-71 blower and two four-barrels, ~900 hp at 6,200, 820 lb-ft at 4,500 on pump gas, zoomie headers (a pipe from every port, swept down and back) · TH400 3-speed automatic behind a 3,500 rpm converter, a 9-inch rear on 3.89s · a dropped front axle on a transverse leaf · polished wheels, 225/70R15 fronts, 33x16.5-15 street tyres at the back · ~1,330 kg · 0-60 ~3.9 s, ~11.2 s quarter mile, ~150 mph',
      trans: '3-speed auto (TH400)', tyres: '33x16.5-15 street · 225/70R15 fronts',
      snd: { nEng: 1, cyl: 8, fmul: 0.92, deep: 0.55, loud: 1, open: 1, whK: 0.118, whPure: 0, whine: 1.7, rpmRef: 6800, race: 0.9, rough: 0.3 } },
    chevelle: { btn: 'CHEVELLE SS', sub: 'A 1970 Chevelle SS 454 sport coupe · the LS6 454, 450 hp, 500 lb-ft · Turbo 400 3-speed · black with red stripes', paint: 'Pitch Black', tc: 0, cam: [1.08, 1.0], road: true,
      hint: 'Chevelle SS: shift up (E) for DRIVE - the LS6 454, 450 hp and 500 lb-ft through a Turbo Hydra-Matic 400 and a posi rear on 3.77s: 0-60 in ~5.5 s, a ~13.7 s quarter mile. No ABS, no stability control in 1970 - traction control is the game\'s (Street), and it\'ll go up in smoke without it.',
      info: '1970 Chevrolet Chevelle SS 454 sport coupe: the long hood with the cowl-induction bulge, the full-width grille with its quad headlamps and the bar across, a chrome bumper wrapping the corners with the parking lamps in it, the semi-fastback roof with its sail panels and black vinyl top, the rear wheels under the coke-bottle hips, tail lamps in the rear bumper, red stripes over the hood and the deck, a red interior · LS6 454 V8, 450 hp at 5,600, 500 lb-ft at 3,600 · TH400 3-speed automatic, 12-bolt posi on 3.77s · 17 in five-spokes on redline radials · 5.01 m long, 2.85 m wheelbase · ~1,830 kg · 0-60 ~5.4 s, ~13.8 s quarter mile, ~130 mph',
      trans: '3-speed auto (TH400)', tyres: 'Redline radials',
      snd: { nEng: 1, cyl: 8, fmul: 0.9, deep: 0.5, loud: 0.75, open: 0.5, whK: 0.118, whPure: 0, whine: 0, rpmRef: 6000, race: 0.35, rough: 0.15 } },
    superbird: { btn: 'SUPERBIRD', sub: 'The 1970 Plymouth Superbird · the nose cone and the wing NASCAR banned · a 440 four-barrel, the 440 Six Barrel or the 426 Hemi · TorqueFlite 3-speed', paint: 'Vitamin C', tc: 0, cam: [1.12, 1.05], road: true,
      hint: 'Superbird: shift up (E) for DRIVE - the 440 Super Commando, 375 hp and 480 lb-ft through a TorqueFlite 3-speed and a Sure-Grip on 3.23s: 0-60 in ~6 s, a ~14.7 s quarter. Bias-belted tyres and no ABS - it was built for Talladega, not for corners. The nose and the wing hold it down the faster it goes. Lights (L) swing the headlamp doors up.',
      info: '1970 Plymouth Superbird: a Road Runner with the aero package that won Petty and the others 8 races in 1970 - the pointed nose cone 19 in out ahead of the fenders with the headlamps hidden behind flip-up doors, the reverse scoops on the front fenders, the flush back window under a black vinyl top, the wing up on two swept uprights over the deck, PLYMOUTH in script down the quarters and the Road Runner on the uprights · 440 Super Commando V8, 375 hp at 4,600, 480 lb-ft at 3,200 · 727 TorqueFlite 3-speed, 8 3/4 Sure-Grip on 3.23s · F70-14 Polyglas on Rallye wheels · 5.62 m long, 2.95 m wheelbase · ~1,800 kg · 0-60 ~6.3 s, ~14.7 s quarter mile, ~125 mph',
      trans: '3-speed auto (TorqueFlite)', tyres: 'F70-14 Polyglas GT',
      snd: { nEng: 1, cyl: 8, fmul: 0.9, deep: 0.5, loud: 0.75, open: 0.5, whK: 0.118, whPure: 0, whine: 0, rpmRef: 5600, race: 0.35, rough: 0.15 },
      optKey: 'sbirdEng', optLabel: 'Engine', options: [
        ['c440', '440 Super Commando', 'The 440 four-barrel · 375 hp · 480 lb-ft · 3.23s · 0-60 ~6.3 s · ~125 mph'],
        ['six', '440 Six Barrel', 'Three two-barrels on the 440 · 390 hp · 490 lb-ft · 3.55s · 0-60 ~6.3 s · ~14.6 s quarter'],
        ['hemi', '426 Hemi', 'The Street Hemi, two four-barrels · 425 hp · 490 lb-ft · 3.55s · ~14.5 s quarter at 107 mph · ~130 mph'],
      ],
      eng: {
        six: { hint: 'Superbird, 440 Six Barrel: shift up (E) for DRIVE - three Holley two-barrels on the 440, 390 hp and 490 lb-ft, the TorqueFlite and 3.55s: it pulls harder off the line and runs out of revs sooner. The outer two carbs open when you floor it.',
          info: 'The Superbird with the 440 Six Barrel: three Holley two-barrels on an Edelbrock aluminium manifold, 390 hp at 4,700, 490 lb-ft at 3,200 · 727 TorqueFlite, Sure-Grip on 3.55s · ~1,800 kg · 0-60 ~6.3 s, ~14.6 s quarter mile',
          snd: { nEng: 1, cyl: 8, fmul: 0.9, deep: 0.5, loud: 0.8, open: 0.55, whK: 0.118, whPure: 0, whine: 0, rpmRef: 5900, race: 0.4, rough: 0.15 } },
        hemi: { hint: 'Superbird, 426 Hemi: shift up (E) for DRIVE - the Street Hemi, two Carter four-barrels, 425 hp at 5,000 and 490 lb-ft, revving to 6,500 through the TorqueFlite and 3.55s: a ~14.5 s quarter at 107 mph on bias-belted tyres. 135 of them were built.',
          info: 'The Superbird with the 426 Street Hemi: hemispherical heads, two Carter AFB four-barrels, 425 hp at 5,000, 490 lb-ft at 4,000 · 727 TorqueFlite with a 2,300 rpm converter, Sure-Grip on 3.55s · ~1,830 kg · 0-60 ~6.3 s, ~14.5 s quarter mile at 107 mph, ~130 mph',
          snd: { nEng: 1, cyl: 8, fmul: 0.88, deep: 0.55, loud: 0.9, open: 0.7, whK: 0.118, whPure: 0, whine: 0, rpmRef: 6400, race: 0.55, rough: 0.2 } },
      } },
    rc: { btn: 'RC TRUCK', sub: 'A 1/10 4WD monster-truck RC car · brushed 2S, brushless 3S or a 6S speed-run build · drive it on the real roads - or from the little driver\'s seat (C)', paint: 'Bay Blue', tc: 1, cam: [0.17, 0.18], scale: 0.12, noPkg: true,
      hint: 'RC truck (Brushless 3S): shift up (E) for DRIVE - a 3,200 kV brushless on a 3S LiPo, 4WD: 0-30 in ~1.7 s, ~45 mph, at the size of a shoebox. It turns like a kart and rolls over like an RC truck: its gyro and the stability control are on (Sport, T for Off) - the steering is scaled to the speed, like a transmitter\'s dual rate. Slicks or knobbies: Esc → Car → Tyres. Press C for the view from the cab.',
      info: 'A 1/10-scale 4WD monster-truck basher like the Sandstorm: a blue polycarbonate pickup shell with a black hood, the white flash and SAND STORM on the quarters, tinted glass, a big rear wing; a plastic tub chassis with front and rear bumpers (LED lamps up front), A-arms, dogbones and four oil-filled coil-overs that work with the wheels; 150 mm chevron tyres on blue beadlock wheels; gear diffs front and rear on a centre slipper · a 3660 3,200 kV brushless on 3S (11.1 V), ~0.9 kW, 12.5:1 overall · 0.47 m long, 0.37 m wide · 2.6 kg · 0-30 ~1.7 s, ~45 mph · a tiny cab inside with two seats, the dash, a wheel and a 1/12 driver',
      trans: 'Single speed · 4WD', tyres: '150 mm RC knobbies',
      tyreOpts: [['rcKnob', 'Knobbies', '150 mm RC knobbies'], ['rcSlick', 'Belted slicks', '150 mm belted slicks']],
      tyreNote: 'Knobbies: tall chevron blocks - they dig into dirt, grass and sand and grip pavement about like a road tyre · Belted slicks: smooth, soft and belted for speed runs - a lot more grip on pavement, they skate on anything loose',
      snd: { nEng: 1, cyl: 1, ev: 1, rc: 1, whK: 0.0333, whPure: 1, whine: 1, rpmRef: 35500, open: 1, fmul: 1, deep: 0, loud: 0, race: 0 },
      optKey: 'rcEng', optLabel: 'Power', options: [
        ['brushed', 'Brushed 2S', 'The ready-to-run motor: a 550 can on 2S, ~180 W · 0-20 ~1.2 s · ~27 mph'],
        ['bl3s', 'Brushless 3S', 'A 3,200 kV brushless on 3S, ~0.9 kW · 0-30 ~1.7 s · ~45 mph'],
        ['bl6s', 'Brushless 6S', 'A 4074 2,050 kV on 6S, ~2.5 kW, speed-run gearing · 0-40 ~2.4 s · ~62 mph'],
      ],
      eng: {
        brushed: { hint: 'RC truck (Brushed 2S): shift up (E) for DRIVE - the ready-to-run brushed 550 motor on a 2S pack, ~180 W through the same 4WD: ~27 mph, gentle enough to learn it on. The gyro and the stability control are on (Sport, T for Off). C for the view from the cab.',
          info: 'The RC truck with its stock brushed motor: a 550-size can on 2S (7.4 V), ~20,000 rpm, ~180 W, 12:1 overall · 2.35 kg · 0-20 ~1.2 s, ~27 mph',
          trans: 'Single speed · 4WD', snd: { nEng: 1, cyl: 1, ev: 1, rc: 2, whK: 0.05, whPure: 1, whine: 1, rpmRef: 20000, open: 1, fmul: 1, deep: 0, loud: 0, race: 0 } },
        bl6s: { hint: 'RC truck (Brushless 6S): shift up (E) for DRIVE - a 4074 2,050 kV brushless on 6S, ~2.5 kW in a 3.4 kg truck: ~62 mph. Feed the throttle in - its gyro catches the tail, but with the stability control off (T) the gyro is off too: it spins the wheels at any speed and swaps ends in a turn. C for the view from the cab.',
          info: 'The RC truck built for speed runs: a 4074 2,050 kV brushless on 6S (22.2 V), ~45,500 rpm, ~2.5 kW, 11.5:1 overall, stiffer springs · 3.4 kg · 0-40 ~2.4 s, ~62 mph',
          trans: 'Single speed · 4WD', snd: { nEng: 1, cyl: 1, ev: 1, rc: 1, whK: 0.0333, whPure: 1, whine: 1.15, rpmRef: 45500, open: 1, fmul: 1, deep: 0, loud: 0, race: 0 } },
      } },
    coach: { btn: 'TOUR COACH', sub: 'A 45 ft three-axle motorcoach · 12 L turbo diesel, Allison 6-speed · stock and governed, an X15 swap with a tune, or a 1,500 hp race coach', paint: 'Alpine White', tc: 0, cam: [2.2, 1.9], road: true, noPkg: true, soot: 0.35,
      hint: 'Tour coach: shift up (E) for DRIVE - 18 t and 410 hp: 0-60 in ~36 s, governed at 75 mph. It takes the whole road to turn (a 7.7 m wheelbase - swing wide), and the air brakes need room. The tag axle behind the drive axle scrubs in tight turns.',
      info: 'A 45 ft motorcoach of the MCI J4500 kind: 13.84 m long, 2.59 m wide, 3.5 m tall · the white body with the black glass band, the front cap over the big two-piece windshield with the fleet number, rabbit-ear mirrors, the entry door, baggage bays, the D&F Travel brush-stroke swoosh · a steer axle, the drive axle on duals and a tag axle, all on polished aluminium wheels · 12 L inline-six turbo diesel at the back, 410 hp, 1,450 lb-ft · Allison 6-speed automatic, 3.58 gears · air suspension, air brakes with ABS · ~18 t loaded · 0-60 ~36 s, governed at 75 mph',
      trans: '6-speed auto (Allison)', tyres: '315/80R22.5',
      snd: { nEng: 1, cyl: 6, fmul: 0.7, deep: 0.5, loud: 0.45, open: 0.2, whK: 0.118, whPure: 1, whine: 0.7, rpmRef: 2100, race: 0.1, rough: 0.2, turbo: 1, diesel: 0.75, tsz: 1.7 },
      optKey: 'coachEng', optLabel: 'Engine', options: [
        ['stock', 'Stock 410 hp', 'The 12 L turbo diesel, 410 hp, 1,450 lb-ft · 6-speed auto · 0-60 ~36 s · governed at 75 mph'],
        ['tuned', 'X15 swap + tune', 'A 15 L swapped in and turned up, 605 hp, 2,050 lb-ft · the governor off · 0-60 ~27 s · ~95 mph'],
        ['race', 'Race coach', 'A built 15 L on compound turbos, 1,500 hp, 3,900 lb-ft · 0-60 ~13 s · ~135 mph - in an 18 t coach'],
      ],
      eng: {
        tuned: { hint: 'Tour coach, X15 swap: shift up (E) for DRIVE - a 15 L in the back turned up to 605 hp and 2,050 lb-ft, the governor off: 0-60 in ~27 s and ~95 mph. Still 18 t: brake early, turn wide.',
          info: 'The coach with a 15 L inline-six swapped in and tuned - 605 hp, 2,050 lb-ft - taller 3.36 gears and the speed governor off · ~18.3 t · 0-60 ~27 s, ~95 mph', soot: 0.8,
          snd: { nEng: 1, cyl: 6, fmul: 0.68, deep: 0.6, loud: 0.65, open: 0.35, whK: 0.118, whPure: 1, whine: 0.95, rpmRef: 2100, race: 0.25, rough: 0.2, turbo: 1, diesel: 0.65, tsz: 1.9 } },
        race: { hint: 'Race coach: shift up (E) for DRIVE - a built 15 L on compound turbos, 1,500 hp and 3,900 lb-ft through the Allison: 0-60 in ~13 s, ~135 mph, in 18 t of coach. It rolls coal off the line. Leave a LOT of room to stop.',
          info: 'The coach built to race: a 15 L inline-six on compound turbos (~80 psi), 1,500 hp, 3,900 lb-ft, revving to 2,800 · a built Allison, 3.08 gears, a locked rear diff, bigger brakes · ~18.5 t · 0-60 ~13 s, 1/4 mile ~20 s at 81 mph, ~135 mph', soot: 1.4,
          snd: { nEng: 1, cyl: 6, fmul: 0.66, deep: 0.75, loud: 0.95, open: 0.6, whK: 0.118, whPure: 1, whine: 1.45, rpmRef: 2800, race: 0.7, rough: 0.25, turbo: 1, diesel: 0.55, surge: 1, tsz: 2.3, tn: 3 } },
      } },
    busderby: { btn: 'DERBY BUS', sub: 'A school bus stripped for the demolition derby · graffiti, the glass out, a cage · the DT466 diesel, a 454 big-block or a blown 572 · the cowcatcher on or off · its own arena', paint: 'Bus Yellow', tc: 3, cam: [1.75, 1.6], map: 'arena', noPkg: true, soot: 0.5,
      toggle: { key: 'busCow', label: 'Cowcatcher', on: 'Bolted on', off: 'Off', note: 'A welded V-plow of bars off the front bumper: 350 kg on the nose, and it reaches 0.8 m further - it takes the hits and shoves the junk aside' },
      hint: 'Derby bus: shift up (E) for DRIVE - the stock DT466 diesel, 210 hp in 7.8 t: 0-60 in ~40 s, ~68 mph. Traction control is off - it\'s a derby. Hit things with the cowcatcher (Esc → Car to take it off). It brought you to the arena: the junk cars are there to be crushed.',
      info: 'A conventional school bus (an International 3800 kind: the hood out front, a 5.6 m wheelbase) stripped for the demolition derby: every pane knocked out, a mesh over the windshield, most of the seats pulled, a roll cage round the driver, the crew\'s graffiti sprayed all over the faded yellow - GFP 95, Dave, Lawn, Nick 69 - orange steel wheels, duals at the back · the cowcatcher: a welded V of steel bars off the bumper · the DT466 diesel, 210 hp, 520 lb-ft · Allison 5-speed, 5.29 gears · ~7.8 t · 0-60 ~40 s, ~68 mph',
      trans: '5-speed auto (Allison)', tyres: '11R22.5 recaps',
      snd: { nEng: 1, cyl: 6, fmul: 0.78, deep: 0.35, loud: 0.6, open: 0.7, whK: 0.118, whPure: 1, whine: 0.8, rpmRef: 2800, race: 0.3, rough: 0.3, turbo: 1, diesel: 0.9, tsz: 1.5 },
      optKey: 'derbyEng', optLabel: 'Engine', options: [
        ['dt466', 'DT466 diesel', 'The stock 7.6 L inline-six diesel, 210 hp, 520 lb-ft · 5-speed auto · 0-60 ~40 s · ~68 mph'],
        ['bigblock', '454 big-block', 'A junkyard 454 big-block gas V8, 390 hp, 500 lb-ft, open headers · 0-60 ~20 s · ~89 mph'],
        ['blown', 'Blown 572', 'A 572 big-block under a roots blower, 900 hp, 850 lb-ft · 0-60 ~11 s · ~114 mph - it smokes the duals'],
      ],
      eng: {
        bigblock: { hint: 'Derby bus, 454 big-block: shift up (E) for DRIVE - a junkyard 454 gas V8 on open headers, 390 hp: 0-60 in ~20 s, ~89 mph. Traction control is off. The cowcatcher comes off in Esc → Car.',
          info: 'The derby bus with a 454 big-block gas V8 swapped in: 390 hp, 500 lb-ft, open headers out the side · the 5-speed on 4.33s · ~7.55 t · 0-60 ~20 s, ~89 mph', soot: 0,
          snd: { nEng: 1, cyl: 8, fmul: 0.86, deep: 0.5, loud: 0.85, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 5200, race: 0.75, rough: 0.35 } },
        blown: { hint: 'Derby bus, blown 572: shift up (E) for DRIVE - a 572 big-block under a roots blower, 900 hp: 0-60 in ~11 s, ~114 mph, and it lights up the duals in the first three gears. Traction control is off.',
          info: 'The derby bus with a blown 572 big-block: a roots blower, 900 hp, 850 lb-ft · a locked rear, bigger brakes, 4.10s · ~7.6 t · 0-60 ~11 s, 1/4 mile ~17.8 s at 81 mph, ~114 mph', soot: 0,
          snd: { nEng: 1, cyl: 8, fmul: 0.84, deep: 0.6, loud: 1, open: 1, whK: 0.118, whPure: 0, whine: 1.6, rpmRef: 6000, race: 1, rough: 0.35 } },
      } },
    landspeeder: { btn: 'LANDSPEEDER', sub: 'Luke\'s X-34 · it floats half a metre up on its repulsors, no wheels · three turbines push it · ~155 mph', paint: 'Landspeeder Brown', tc: 1, cam: [0.95, 0.95], noPkg: true, road: true,
      hint: 'Landspeeder: shift up (E) for DRIVE and open the throttle - the three turbines on the back spool up in a second and push it along on its repulsors, half a metre off the ground: no wheels, so it carves and slides the same over tarmac, dirt, sand and water. ~0.5 g off the line, ~155 mph flat out. The repulsors brake it (S) and back it up (X). It floats over the bumps - and off a jump, keep the throttle open and it glides: a few seconds of it, and you can steer.',
      info: 'The X-34 landspeeder, Luke\'s: a long low body with a blunt rounded nose and a flat deck, a long chrome grille down each flank in its recess, two vents behind it, a slot in the nose; a clear bubble far back over the two seats; three turbines on the back - two low on stalks off the corners (the left one\'s cowling long gone, its bare engine showing), one up on a swept pylon on the centre line - their intakes forward round red lips, the fans inside turning with the spool; the pilot on the right. Dusty tan-brown under a dark red stripe, sand-scoured to grey primer and to bare metal round the nose, a grille across the nose · repulsorlift: ~0.5 m off the ground, the same hold on any surface and over water · three turbines, ~2,600 N (585 lbf) between them · 2.95 m long (3.5 m over the turbines), 1.7 m wide · ~470 kg with the pilot · 0-60 ~6 s, ~155 mph',
      trans: 'Repulsorlift · turbine thrust', tyres: 'Repulsor field',
      snd: { jet: 1, nEng: 1, cyl: 8, ev: 0, whK: 0.3, whPure: 1, whine: 1.5, rpmRef: 10000, open: 1, fmul: 1.6, deep: 0, loud: 0.3, race: 0 } },
    sandcrawler: { btn: 'SANDCRAWLER', sub: 'The Jawas\' mobile fortress · 36.8 m long, 20 m tall, ~1,200 t on four track units that all steer · a reactor-fed 8 MW drive · 30 km/h · its own sand dunes', paint: 'Sandcrawler Rust', tc: 3, cam: [7.2, 8.5], noPkg: true, map: 'dunes',
      hint: 'Sandcrawler: shift up (E) for DRIVE - 1,200 tonnes of rusting digger crawler, 36.8 m long and 20 m tall, on four track units that all swing to steer (a ~24 m turning circle at a crawl). The reactor-fed drive pulls it to 30 km/h (18.6 mph) in ~15 s in sand and governs there; it walks up the long windward faces of the dunes, not the steep slip faces - go round those. Trees and posts go down under it. The view button (C) puts you on the bridge, 18 m up.',
      info: 'The Jawas\' sandcrawler, an old Corellia Mining Corporation digger crawler: the tall slab-sided hull leaning in a little towards the roof, the bridge\'s face with its row of small windows up front and the long bow sloping back under it to the tracks, the loading ramp let into it, the roof stepping down twice towards the sloped stern; a ledge round the lower hull with its ports, the dark hatch in the side, plates of every shade of rust riveted over each other, rust run down from the rivets, machinery, masts and a sensor dish on the roof, a crane over the stern, floodlights on the bow and lamps behind the windows at night · 36.8 m long (the Databank says 40 m), 20 m tall, ~15 m wide · ~1,200 t (no figure is given anywhere: NASA\'s crawler-transporter, near the same footprint but a third as tall, is 2,700 t) · four track units of 3.6 m steel shoes round 3.4 m sprockets, a short pair forward and a long pair aft, every one swinging to steer · a reactor feeding an ~8 MW (~10,700 hp) drive through a 4-speed drive transmission · 0-30 km/h in ~15 s in sand, governed at 30 km/h',
      trans: 'Reactor drive · 4-speed · four-unit steering', tyres: 'Crawler tracks',
      snd: { nEng: 2, cyl: 12, fmul: 0.35, deep: 1, loud: 1, open: 1, whK: 0.118, whPure: 0, whine: 0.3, rpmRef: 1900, race: 0.2, rough: 0.6, diesel: 0.4, treads: 0.75 } },
    firetruck: { btn: 'JET FIRE TRUCK', sub: 'ABLAZE - ALL STAR FIRE DEPT\'s monster fire truck · a J34 turbojet in the box, ~4,900 lbf with the afterburner and a flame out of the back · 66 in flotation tyres, four-wheel steer · 103 mph', paint: 'Fire Engine Red', tc: 3, cam: [1.5, 1.85], map: 'arena',
      hint: 'Jet fire truck: shift up (E) for DRIVE and open the throttle - the J34 in the box spools up in a couple of seconds and shoves; floor it and the afterburner lights, a long flame out of the tailpipe. Nothing drives the wheels: it rolls on them and brakes and steers with them - G cycles the rear steering (OPPOSITE / CRAB / MANUAL with , and .). 0-60 ~12 s, 103 mph, so brake early: it\'s 13,000 lb. R backs it up on a hydraulic motor.',
      info: 'ABLAZE, the All Star Monster Truck Tour\'s jet-powered, flame-throwing monster fire truck: a cab-forward fire engine\'s cab - the big two-pane windshield, ALLSTAR on the doors, a gold Maltese cross, the light bar - an open crew step, and the tall red box with its ribbed hose-bed band, the ABLAZE flame logo and ALL STAR FIRE DEPT. in gold leaf, a red ladder rack and a polished hood at the back; a Westinghouse J34 turbojet with an afterburner lies in the box, its grey tailpipe a metre out of the back · ~3,400 lbf dry, ~4,900 lbf lit · the monster truck\'s chassis on a 3.3 m wheelbase: 4-link, nitrogen shocks with yellow coils, planetary axles, four-wheel steer, 66 in flotation tyres on plain grey steel wheels · nothing drives the wheels forwards; a hydraulic motor backs it up · ~13,000 lb · 0-60 ~12 s, 103 mph',
      trans: 'Jet thrust · hydraulic reverse · 4WS', tyres: '66 in flotation tyres',
      snd: { jet: 1, nEng: 1, cyl: 8, ev: 0, whK: 0.3, whPure: 1, whine: 0.9, rpmRef: 10000, open: 1, fmul: 0.9, deep: 0.5, loud: 1, race: 0 } },
    unicycle: { btn: 'UNICYCLE', sub: 'A 24 in unicycle · pedal it (~14 mph), pedal a geared-hub one (~35 mph) or strap a jet engine behind the saddle (~85 mph) · lean into the turns', paint: 'Pitch Black', tc: 0, cam: [0.55, 0.85],
      hint: 'Unicycle: shift up (E) for DRIVE and pedal (the gas) - the cranks are on the hub, no gears: ~14 mph flat out. The rider keeps it balanced, leaning into the turns; it can\'t brake or turn hard (back-pedalling, ~0.25 g). R goes backwards.',
      info: 'A 24 in unicycle: a silver rim on 36 spokes, a 24 x 2.125 tyre, a black frame, the saddle with its yellow bumpers, cranks straight on the hub and platform pedals · the rider is the engine (~70 Nm at the cranks from a standstill, ~540 W at 100 rpm) and the balance - fore and aft over the one wheel, leaning into the turns · 81 kg with the rider · 0-10 mph ~2.3 s, ~14 mph',
      trans: 'Direct drive (no gears)', tyres: '24 x 2.125',
      snd: { nEng: 1, cyl: 1, ev: 1, whK: 0.1, whPure: 1, whine: 0, rpmRef: 200, open: 1, fmul: 1, deep: 0, loud: 0, race: 0 },
      optKey: 'uniEng', optLabel: 'Version', options: [
        ['pedal', 'Pedal', 'Leg power: ~0.7 hp · no gears · ~14 mph'],
        ['improved', 'Improved pedal', 'A geared hub (the wheel turns 3.3 times a pedal stroke) and a sprinter\'s legs, ~2 hp · 0-30 ~12 s · ~35 mph'],
        ['jet', 'Jet unicycle', 'A model-jet turbojet behind the saddle, 124 lbf of thrust · 0-60 ~9 s · ~85 mph'],
      ],
      eng: {
        improved: { hint: 'Improved pedal unicycle: shift up (E) for DRIVE and pedal (the gas) - a geared hub turns the wheel 3.3 times for every turn of the cranks, and the rider is a track sprinter: 0-30 in ~12 s, ~35 mph. It takes a while to wind up; the rider keeps it balanced, leaning into the turns, and only the legs brake it.',
          info: 'The 24 in unicycle with a geared hub - the wheel turns 3.3 times to the cranks\' once, a Schlumpf-type hub geared far past any real one - clipless pedals and a track sprinter tucked down on it (~1.6 kW at 130 rpm, ~160 Nm off the line) · 80 kg with the rider · 0-30 ~12 s, ~35 mph',
          trans: 'Geared hub, 3.3:1 overdrive' },
        jet: { hint: 'Jet unicycle: shift up (E) for DRIVE and open the throttle - a model-aircraft turbojet on a rack behind the saddle, 124 lbf of thrust. It takes a couple of seconds to spool, then shoves: 0-60 in ~9 s, ~85 mph on a bicycle tyre. Turns are held to what the rider can lean into; the legs are the only brake. R pedals backwards.',
          info: 'The 24 in unicycle with a model-aircraft-class turbojet strapped on a rack behind the saddle (~550 N, 124 lbf), a fuel tank under it, its thrust line through the rider\'s centre of gravity · no brake but the legs · 95 kg · 0-60 ~9 s, ~84 mph',
          trans: 'Jet thrust · pedals for reverse',
          snd: { jet: 1, nEng: 1, cyl: 8, ev: 0, whK: 0.3, whPure: 1, whine: 1.2, rpmRef: 10000, open: 1, fmul: 1.4, deep: 0, loud: 0.5, race: 0 } },
      } },
  };
  // (CCD: the car's entry with its engine's changes over it)
  const CC = !!CC_CARS[S.car], CCD = CC ? Object.assign({}, CC_CARS[S.car], (CC_CARS[S.car].eng || {})[S[CC_CARS[S.car].optKey]] || {}) : null;
  const PULLER = S.car === 'puller', DRAGSTER = S.car === 'dragster', MONSTER = S.car === 'monster' || S.car === 'avenger' || S.car === 'firetruck', KART = S.car === 'kart', MOWER = S.car === 'mower';
  const BIG = PULLER || DRAGSTER || MONSTER || KART || MOWER || CC;     // race engines: their own sound set-up, rumble and shake
  const ROADCC = CC && !!CCD.road;                                        // (...but a road car among them - the Ram - doesn't shake)
  const CARDEF = PULLER ? VEH.CARS.puller.make(S.pullerEng) : DRAGSTER ? VEH.CARS.dragster.make(S.dragClass) : MONSTER ? VEH.CARS[S.car]
    : KART ? VEH.CARS.kart.make(S.kartClass) : MOWER ? VEH.CARS.mower.make(S.mowerClass)
    : CC && VEH.CARS[S.car].make ? VEH.CARS[S.car].make(S[CCD.optKey])
    : (VEH.CARS[S.car] && !VEH.CARS[S.car].more ? VEH.CARS[S.car] : VEH.CARS.hellcat);
  const DEMON = S.car === 'demon', DRAGPAK = S.car === 'dragpak';
  const NITROB = S.car === 'nitrobike' && CARDEF.engine === 'nitro';       // (the V-twin on nitro: its two pipes alight as well)
  const NITRO = DRAGSTER && CARDEF.cls !== 'tad', FUNNY = DRAGSTER && CARDEF.cls === 'fc';   // (Top Fuel and the Funny Car burn nitro)
  const FIXED = DEMON || DRAGPAK || PULLER || DRAGSTER || MONSTER || KART || MOWER || CC;   // factory-fixed driveline and tyres
  // chase camera: distance / height scale (the tractor is 7 m long and 2.4 m tall; a dragster is 9 m long with its
  // wing 2.2 m up, so the camera sits further back and higher to see over it)
  // (the monster truck is 12 ft tall and 12.5 ft wide: further back and well up)
  // (a kart is 6 ft long and sits a foot off the ground: in close and low)
  // (a racing mower is 7 ft long with its driver sitting up 4 ft off the ground)
  const CAMK = CC ? CCD.cam[0] : PULLER ? 1.65 : FUNNY ? 1.15 : DRAGSTER ? 1.3 : MONSTER ? 1.55 : KART ? 0.55 : MOWER ? 0.68 : 1, CAMH = CC ? CCD.cam[1] : PULLER ? 1.65 : FUNNY ? 1.2 : DRAGSTER ? 1.45 : MONSTER ? 2.05 : KART ? 0.55 : MOWER ? 0.8 : 1;
  // (MINI: a scale model's size against a real car - the RC truck's 0.12: the chase camera's minimums, the cockpit's head
  // movement and near plane, and the smoke and dust come down with it)
  const MINI = CC && CCD.scale ? CCD.scale : 1;
  const FINISH = CARDEF.finishFt === 1000 ? 1000 : 1320;   // Top Fuel races to 1,000 ft
  const carSpec = Object.assign({}, CARDEF.spec);
  // (a car's on/off fitting - the derby bus's cowcatcher: its spec changes when it's off)
  if (CC && CCD.toggle && S[CCD.toggle.key] === false && VEH.CARS[S.car].cow) Object.assign(carSpec, VEH.CARS[S.car].cow.off);
  if (DEMON && S.fuel === 'e10' && !SEAT) carSpec.torqueScale = (carSpec.torqueScale || 1) * 0.865;
  const veh = new VEH.Vehicle({ C: W.C, ground: W.ground, collidersNear: W.collidersNear }, carSpec);
  veh.setTransmission(FIXED ? 'auto' : S.trans);
  // off-road package, saved per car: KO2 all-terrains + lift on the road cars; each of the More Cars gets its own
  // (the dune buggy has two packages: its dune tyres - true - or off-road knobbies - 'knobby')
  // (or drag wheels - 'drag' - which go on anything with wheels)
  const DRAGW = () => VEH.DRAG_OK(S.car) && !!S.offroad && S.offroad[S.car] === 'drag';
  // (or road tyres - 'road' - for the ones built for the dirt)
  const roadPkg = () => VEH.ROAD_PKG(carSpec.frontTire, carSpec.rearTire), ROADW = () => !!S.offroad && S.offroad[S.car] === 'road' && !!roadPkg();
  // (or sand paddles - 'sand' - on whatever hasn't a set of its own)
  const SANDW = () => VEH.SAND_OK(S.car) && !!S.offroad && S.offroad[S.car] === 'sand';
  const OFFROAD = () => !(CC && CCD.noPkg) && !!(S.offroad && S.offroad[S.car]) && !['drag', 'road', 'sand'].includes(S.offroad[S.car]);
  // (the trophy truck too: its mud-terrains - true - or sand paddles - 'paddle')
  const PKG_KIND = () => { const v = S.offroad && S.offroad[S.car]; return typeof v === 'string' ? v : null; };
  const pkg = () => VEH.OFFROAD_PKG(S.car, CARDEF.cls, PKG_KIND());
  const PKG_UI = PULLER ? ['R-2 deep lugs', 'R-2 deep lugs + lug fronts', 'Firestone R-2 30.5L-32 "cane & rice" rears left uncut (lugs twice as deep as a farm tyre, never sharpened) and lugged 11L-15 fronts. '
      + 'Off the pavement they out-dig the cut pullers everywhere - they paddle through mud, dig into turf and bite deeper into loose dirt (traction control lets them spin up to where they bite), and it steers in the soft stuff · on pavement the tall lugs squirm and thump. ~2 in taller (re-geared to match), ~130 lb heavier each']
    : DRAGSTER ? ['Sand-drag paddles', 'Paddles + rib fronts', 'The sand-drag setup: paddle tyres (a smooth carcass with ~1.5 in rubber paddles across the tread) and ribbed sand fronts. The paddles shovel the ground - huge bite on dirt and gravel '
      + '(the quickest sand dragster does 300 ft in 2.16 s @ 156 mph) - but next to none on pavement or a prepped strip, and little side grip anywhere. Try the Dirt Drag map']
    : MONSTER ? ['Full-depth lugs', 'Full-depth lugs', 'The BKTs left full-depth, as moulded, instead of shaved and hand-cut for a stadium floor: ~1 in more lug and ~100 lb more rubber each. '
      + 'More grip in mud, turf and loose dirt (it corners harder off the pavement), about the same bite on the arena clay, less on pavement, and a touch slower to spin up']
    : KART ? ['Knobbies', 'Knobbies + sprocket', 'Knobby off-road tyres on 6 in rims (12x5.00-6 front, 13x6.50-6 rear) with a bigger rear sprocket to match: an inch more ground clearance and three times the grip '
      + 'on dirt and grass - and a lot less on pavement, where the knobs squirm and it slides']
    : ['ram', 'cyber', 'diesel'].includes(S.car) || /Mud$/.test(CARDEF.wish || '') ? ['Mud-terrains', 'Mud-terrains', 'Open-lugged mud-terrain truck tyres: they dig into dirt, mud and grass, and give up some grip on pavement']
    : S.car === 'trophy' ? ['40 in mud-terrains', '40 in mud-terrains', '40x13.5R17 mud-terrains in place of the desert tyres: open lugs that dig into mud and grass, a touch more height, less grip on tarmac and a bit less in the gravel']
    : S.car === 'buggy' ? ['Sand paddles', 'Sand paddles + rib fronts', 'Dune tyres: paddles on the back (rubber scoops across a smooth carcass - huge bite in sand, dirt and mud, next to none on pavement) and ribbed sand fronts']
    : S.car === 'atv' ? ['Sand paddles', 'Sand paddles + rib fronts', 'ATV dune tyres: paddles on the back (rubber scoops across a smooth carcass - huge bite in sand, dirt and mud, next to none on pavement) and ribbed sand fronts that steer in the sand. Take it to the Sand Dunes']
    : BIKES.includes(S.car) ? ['Knobbies', 'Dual-sport knobbies', 'Dual-sport knobby tyres: they bite in dirt, gravel and grass where road tyres just slide, and give up a lot of grip (and lean) on pavement']
    : S.car === 'tank' ? ['Steel grousers', 'Bare steel grousers', 'The rubber pads off the track shoes: bare steel grousers dig into dirt, mud and grass for more bite, and slide on pavement (and chew it up)']
    : S.car === 'rally' ? ['Mud tyres', 'Rally mud tyres', 'Rally mud tyres (205/70R15): big, open knobs that bite in grass, dirt and mud - ~1 g round a corner in the grass against ~0.75 g on the gravel tyres, '
      + 'and nearly twice the grip in mud - about the same on gravel, where the gravel tyres are made for it, and a lot less on tarmac. Heavier, and a touch of lift']
    : CC ? ['Knobbies', 'Knobby tyres', 'Knobby off-road tyres in the car\'s own size and a touch of lift: far more bite on dirt, gravel and grass, a lot less on pavement, where the knobs squirm']
    : MOWER ? ['Bar lugs', 'Bar-lug tyres', 'Ag bar-lug tyres (the chevron tread of a garden tractor that pulls a plough) in place of the race tyres: they dig into dirt and mud, '
      + 'grip about the same on grass (the bars tear it up) and squirm on pavement']
    : ['KO2 all-terrains · 2" lift', 'KO2 all-terrains + 2" lift', 'BFGoodrich All-Terrain T/A KO2 LT285/55R20 on all four corners (32 in tall, ~70 lb each)' + (DRAGPAK ? ' on 20 in wheels' : '') + ' + 2 in lift and extra droop. '
      + 'Far more bite on dirt, gravel and grass, more ground clearance and gentle, catchable slides · on pavement: close to the street tyres with a little less grip, tread hum, and taller effective gearing'];
  // (a Car Crushers car with a choice of tyres - the RC truck's knobbies or slicks: S.ccTyre[car], the first the stock ones)
  const ccTyre = () => (CC && CCD.tyreOpts && S.ccTyre && CCD.tyreOpts.find((t) => t[0] === S.ccTyre[S.car])) || null;
  const dragW = () => VEH.DRAG_PKG(ccTyre() ? ccTyre()[0] : FIXED ? carSpec.frontTire || VEH.SPEC.frontTire : 'street', ccTyre() ? ccTyre()[0] : FIXED ? carSpec.rearTire || VEH.SPEC.rearTire : 'street');
  const sandW = () => { const d = dragW(); return VEH.SAND_PKG(d.front, d.rear, carSpec); };
  const tireF = () => (seatTyres ? seatTyres.front : SANDW() ? sandW().front : ROADW() ? roadPkg().front : DRAGW() ? dragW().front : OFFROAD() ? pkg().front : FIXED ? (ccTyre() ? ccTyre()[0] : carSpec.frontTire) : 'street');
  const tireR = () => (seatTyres ? seatTyres.rear : SANDW() ? sandW().rear : ROADW() ? roadPkg().rear : DRAGW() ? dragW().rear : OFFROAD() ? pkg().rear : DRAGPAK ? (S.dpRear || 'etdrag') : FIXED ? (ccTyre() ? ccTyre()[0] : carSpec.rearTire) : S.rearTire);
  veh.setTires(tireF(), tireR());
  veh.tcMode = S.tcMode; veh.absOn = S.abs;
  const DRAGMAP = S.map === 'drag' || S.map === 'dirtdrag', DIRTSTRIP = S.map === 'dirtdrag', ARENAMAP = S.map === 'arena', MOWTRACK = S.map === 'mowtrack';
  const RAMPSMAP = S.map === 'ramps', FREESTYLE = ARENAMAP || RAMPSMAP;   // (All Ramps: tricks score there too)
  const DUNESMAP = S.map === 'dunes';
  // (the game modes: a generated track - Offroad Racing's course, Unicycle Racing's BMX track - raced in laps, against the
  // clock or the room)
  const OFFMODE = !!GMODES[S.map], UNIMODE = S.map === 'uni', GM = GMODES[S.map] || null;
  // (the closed-loop tracks: the Rally Stage, the Windy Rally Stage and the Windy Mower Track)
  const TRKMAP = !!W.track, MOWCOURSE = MOWTRACK || S.map === 'mowwind';
  // (online, the two rally stages and the two mower tracks are race courses - points, walls, the 30 s reset: the course's
  // centre line, points every ~2 m - the track's own, or the Mower Track's oval)
  const COURSE_MAPS = ['rallywind', 'rally', 'mowwind', 'mowtrack', 'offroad', 'road', 'uni'], COURSE = COURSE_MAPS.includes(S.map);
  const CRS_T = COURSE ? W.track || CPUM.ovalLine(W.MOWT) : null;
  function coursePoint(s, o) {
    const T = CRS_T, L = T.L;
    s = ((s % L) + L) % L;
    const f = s / L * T.n, i = Math.floor(f) % T.n, j = (i + 1) % T.n, u = f - Math.floor(f);
    const tx = T.tx[i] * (1 - u) + T.tx[j] * u, tz = T.tz[i] * (1 - u) + T.tz[j] * u, tl = Math.hypot(tx, tz) || 1;
    o.x = T.x[i] + (T.x[j] - T.x[i]) * u; o.z = T.z[i] + (T.z[j] - T.z[i]) * u; o.tx = tx / tl; o.tz = tz / tl;
    return o;
  }
  // a start-grid slot behind the line (k 0..7: two across, rows 10 m apart; on the BMX track's gate, eight across it)
  function gridSpot(k) {
    if (UNIMODE) {
      const p = coursePoint(-1.6 - 2.4 * Math.floor(k / 8), {}), lat = ((k % 8) - 3.5) * Math.min(0.85, (CRS_T.W - 1) / 8);
      const x = p.x - p.tz * lat, z = p.z + p.tx * lat;
      return { x, y: W.ground(x, z, {}).h, z, tx: p.tx, tz: p.tz };
    }
    const p = coursePoint(-10 - 10 * (k >> 1), {}), lat = (k & 1 ? 1 : -1) * Math.min(2, CRS_T.W / 2 - 1.3);
    const x = p.x - p.tz * lat, z = p.z + p.tx * lat;
    return { x, y: W.ground(x, z, {}).h, z, tx: p.tx, tz: p.tz };
  }
  const DUNES_HINT = 'Sand Dunes: an endless sea of sand. The wind blows the way you face at the start - head that way and you climb the long, gentle faces and go over the brinks, the steep slip faces drop away on the far side (coming back, you climb those). Sand eats street tyres and bogs skinny ones down: paddles (the dune buggy\'s dune tyres), big all-terrains and four-wheel drive are the way to go.';
  const TRACK_HINT = { rally: 'Rally Stage: ' + dist(4000) + ' of fast gravel through the woods - long sweepers, crests you fly over flat out, chevron boards on the outside of the tighter corners. Laps are timed at the start / finish arch.',
    rallywind: 'Windy Rally Stage: ' + dist(2400) + ' of narrow, twisting gravel through dense forest - esses, kinks and four hairpins (SPACE is the handbrake). Laps are timed at the start / finish arch.',
    mowwind: 'Windy Mower Track: a twisting dirt road course cut into a mown field, straw bales both sides, turns every which way. Laps are timed at the start / finish arch.' };
  if (UNIMODE) {
    const T = W.track, U = W.uni;
    TRACK_HINT.uni = 'Unicycle Racing: a ' + dist(T.L) + ' BMX track, ' + U.laps + (U.laps > 1 ? ' laps' : ' lap') + ' - down the start hill when the gate drops, over the rollers, doubles and tabletops, round the berms'
      + (U.bank === 'flat' ? '' : ' (lean into them high up the bowl - the bank carries you round faster)') + '. Press Start race (or Enter) when you\'re ready; Backspace puts you back on the track. Esc → Play for a new track.';
  } else if (S.map === 'road') {
    const T = W.track, O = W.road;
    TRACK_HINT.road = 'Road Course: ' + dist(T.L) + ' of ' + (T.prep ? 'prepped, sticky asphalt' : 'street asphalt') + ', ' + O.laps + (O.laps > 1 ? ' laps' : ' lap') + ' - curbs through the corners, gravel traps on the outside. Press Start race (or Enter) when you\'re ready; Backspace puts you back on the track. Esc → Play for a new course.';
  } else if (OFFMODE) {
    const T = W.track, O = W.offroad, J = T.feats.filter((f) => f.kind === 'jump').length;
    TRACK_HINT.offroad = 'Offroad Race · ' + T.B.name + ': ' + dist(T.L) + ', ' + O.laps + (O.laps > 1 ? ' laps' : ' lap') + ' - follow the marker stakes' + (O.biome === 'dunes' ? ' (the orange flags)' : '')
      + (J ? ', ' + J + ' jump' + (J > 1 ? 's' : '') + ' (a JUMP sign before each)' : '') + '. Press Start race (or Enter) when you\'re ready; Backspace puts you back on the course. Esc → Play for a new course.';
  }
  const spawn = S.netRoom && COURSE ? gridSpot(Math.floor(Math.random() * 8))        // (back in a room: somewhere on the grid)
    : DRAGMAP ? { x: W.DRAG.laneX(myLane()), y: 0, z: W.DRAG.SPAWN_Z, tx: 0, tz: -1 }
    : ARENAMAP ? W.nearestRoadSpot(W.ARENA.SPAWN_X, W.ARENA.SPAWN_Z, 0, -1)
    : RAMPSMAP ? { x: W.RAMPS_SPAWN.x, y: 0, z: W.RAMPS_SPAWN.z, tx: 0, tz: -1 }
    : MOWTRACK ? { x: W.MOWT.SPAWN_X, y: 0, z: W.MOWT.SPAWN_Z, tx: 0, tz: -1 }
    : DUNESMAP ? { x: W.DUNES.SPAWN_X, y: W.ground(W.DUNES.SPAWN_X, W.DUNES.SPAWN_Z, {}).h, z: W.DUNES.SPAWN_Z, tx: 1, tz: 0 }
    : OFFMODE ? gridSpot(0) : TRKMAP ? W.trackSpawn()
    : S.map === 'straight' ? W.nearestRoadSpot(0, 0, 0, -1) : W.map === 'tarmac' ? W.nearestRoadSpot(W.TARMAC.SPAWN_X, W.TARMAC.SPAWN_Z, 0, -1)
    : W.nearestRoadSpot(30, 40, 0, -1);
  veh.reset(spawn.x, spawn.y, spawn.z, spawn.tx, spawn.tz);
  // (an offroad race's grid isn't always dead level - the car's put down level, so let it settle onto its wheels before
  // the title shows it sitting there)
  if (OFFMODE) { veh.input.brake = 1; for (let i = 0; i < 180; i++) veh.step(1 / 120); veh.input.brake = 0; }
  const sp = veh.spec;

  // ------------------------------------------------------------------ Tune tab: live tuning (saved per car)
  const STOCK = JSON.parse(JSON.stringify(veh.spec));
  const JET = !!STOCK.jet;                      // (the jet golf cart: thrust, no driven wheels)
  const HOVER = !!STOCK.hover;                  // (the landspeeder: repulsors for wheels)
  const tuneFor = (b) => ({
    power: 1, boost: b.boostMax, stretch: 1, limiter: b.limiterRpm, nolimit: false, idle: b.idleRpm, inertia: 1, nos: 0, pops: b.popScale !== undefined ? b.popScale : 1, whine: 1,
    finalAuto: b.autoFinal, finalManual: b.manualFinal, shiftTime: b.shiftTimeWOT || 0.22, launch: b.launchRpm || 4000, gov: true,
    mass: b.mass, grip: 1, tyreTemp: false, turboSize: 1, downforce: 0, drag: 1, brakes: 1, stiff: 1, steer: 1, gravity: 1, smoke: 1,
  }), tuneDefaults = () => tuneFor(STOCK);
  // (a CPU's car: q - its entry, cpuEnt - on top of the stock b. More grip brings better brakes, unless they're set)
  const cpuTuneOf = (b, q) => Object.assign(tuneFor(b), { nos: b.nosHp || 0, gravity: b.gravScale || 1, power: (q.w || 1) * (q.f === 'e10' ? 0.865 : 1), gov: (q.w || 1) <= 1, grip: q.g || 1, brakes: Math.max(1, q.g || 1) }, q.u || {});
  S.tune = S.tune || {};
  const TKEY = PULLER ? 'puller_' + CARDEF.engine : DRAGSTER ? 'dragster_' + CARDEF.cls : KART ? 'kart_' + CARDEF.cls : MOWER ? 'mower_' + CARDEF.cls
    : CC && CARDEF.engine && CARDEF.engine !== 'ev' ? S.car + '_' + CARDEF.engine : S.car;
  // (settings left at the car's stock follow the stock when the car changes: a saved tune carries the stock it was made
  // against, _stock, and only what differs from that is the owner's. One saved before that held every setting as it was
  // the first time the car was driven - the stock of the day, so a later change to the car, its limiter, its gearing, its
  // weight, never reached it: with every one of its sliders that isn't a stock figure still at its default, it's taken
  // as never tuned)
  const TUNE_NEUTRAL = ['power', 'stretch', 'nolimit', 'inertia', 'nos', 'whine', 'gov', 'grip', 'tyreTemp', 'turboSize', 'downforce', 'drag', 'brakes', 'stiff', 'steer', 'gravity', 'smoke'];
  function loadTune(saved) {
    const d = tuneDefaults(), t = Object.assign({}, d);
    if (saved && saved._stock) { for (const k in saved) if (k !== '_stock' && saved[k] !== saved._stock[k]) t[k] = saved[k]; }
    else if (saved && !TUNE_NEUTRAL.every((k) => saved[k] === undefined || saved[k] === d[k])) Object.assign(t, saved);
    t._stock = d;
    return t;
  }
  const tune = loadTune(SEAT ? null : S.tune[TKEY]);
  if (SEAT && SEAT.set) { const q = JSON.parse(SEAT.set); if (q.w || q.g || q.u || q.f) Object.assign(tune, cpuTuneOf(STOCK, q)); }          // (CPU 1's own tune)
  if (!SEAT) S.tune[TKEY] = tune;
  let onTune = null;                           // (the car's model, once it's built: its turbo drawn at the tune's size)
  function applyTune() {
    VEH.tuneSpec(veh.spec, STOCK, tune);
    if (onTune) onTune();
    veh.launchRpm = tune.launch;
    veh.applySpec();
  }
  applyTune();
  // peak figures for the readout, scaled to the car's rated numbers
  function peakFigures(s) {
    let hp = 0, tq = 0; const st = Math.min(50, s.limiterRpm / 60);          // (a unicycle's all done by 480 rpm)
    for (let r = Math.min(800, s.limiterRpm / 5); r <= s.limiterRpm; r += st) {
      const lbft = VEH.curveAt(s.torqueCurve, r / (s.rpmStretch || 1)) * (s.torqueScale || 1) - VEH.windage(s, r) / VEH.LBFT;
      tq = Math.max(tq, lbft); hp = Math.max(hp, lbft * r / 5252);
    }
    return { hp, tq };
  }
  const STOCK_PEAK = peakFigures(STOCK);
  // headless quarter-mile run with the current tune (same physics, flat track)
  function simulateQuarter() {
    const surf = DIRTSTRIP ? 3 : DRAGMAP || W.prep ? 5 : 0;
    const flat = { C: { WATER_LEVEL: -1e4 }, ground(x, z, o) { o.h = 0; o.nx = 0; o.ny = 1; o.nz = 0; o.surface = surf; return o; }, collidersNear(x, z, r, c, b) { c.length = 0; b.length = 0; } };
    const v = new VEH.Vehicle(flat, JSON.parse(JSON.stringify(veh.spec)));
    v.setTransmission(veh.transType); v.setTires(veh.spec.frontTire, veh.spec.rearTire); v.applySpec();
    v.reset(0, 0, 0, 0, -1); v.running = true; v.eOmega = veh.spec.idleRpm / VEH.RAD2RPM; v.park = false; v.gear = 1; v.tcMode = veh.tcMode; v.launchRpm = veh.launchRpm;
    if (v.spec.jet) v.jetN = v.spec.jet.idle;
    for (let i = 0; i < 60; i++) { v.input.brake = 1; v.step(1 / 60); }
    v.input.brake = 0;
    for (const w of v.wheels) if (!w.front) w.temp = 75;
    v.input.handbrake = 1; v.input.throttle = 1;
    for (let i = 0; i < (v.spec.jet ? 440 : 150); i++) v.step(1 / 120);        // (a jet: ~3.5 s to spool up against the brakes)
    v.input.handbrake = 0;
    const dt = 1 / 120, z0 = v.pz, MPHc = 2.23694, res = {};
    let t = 0, tStart = null, prevD = 0, trapT = {};
    const marks = [[18.288, 'ft60'], [201.168, 'e8'], [304.8, 'k1'], [402.336, 'q']];
    for (; t < 30; t += dt) {
      if (v.transType === 'manual' && (v.rpm() > v.spec.limiterRpm - 150 || (v.farLimiter() && v.upshiftGain(v.rpm()) >= 1)) && v.gear > 0 && v.gear < v.nGears && v.shiftTimer <= 0) v.shiftUp();
      v.step(dt);
      const moved = z0 - v.pz;
      if (tStart === null && moved >= 0.3048) tStart = t;
      if (tStart === null) continue;
      const d = moved - 0.3048, cross = (m) => (t - dt) + dt * (m - prevD) / Math.max(1e-6, d - prevD);
      for (const [m, k] of marks) {
        if (trapT[k] === undefined && d >= m - 20.117) trapT[k] = cross(m - 20.117);
        if (res[k] === undefined && d >= m) { const tc = cross(m); res[k] = tc - tStart; res[k + 'mph'] = 20.117 / (tc - trapT[k]) * MPHc; }
      }
      if (res.z60 === undefined && v.forwardSpeed * MPHc >= 60) res.z60 = t - tStart;
      prevD = d;
      if (res.q !== undefined) break;
    }
    if (res.q === undefined) return 'Did not reach the ¼ mile in 30 s — too much wheelspin or not enough power.';
    const k1 = `1,000 ft ${res.k1.toFixed(3)} s @ ${res.k1mph.toFixed(1)} mph`;
    return `${surf === 5 ? 'Prepped strip' : surf === 3 ? 'Dirt strip' : 'Street asphalt'}: 60 ft ${res.ft60.toFixed(3)} s · 0-60 ${res.z60 ? res.z60.toFixed(2) : '--'} s · ⅛ ${res.e8.toFixed(3)} s @ ${res.e8mph.toFixed(1)} mph · `
      + (FINISH === 1000 ? `<b>${k1}</b> · ¼ ${res.q.toFixed(3)} s @ ${res.qmph.toFixed(1)} mph` : (DRAGSTER ? k1 + ' · ' : '') + `<b>¼ ${res.q.toFixed(3)} s @ ${res.qmph.toFixed(1)} mph</b>`);
  }
  function presetsFor(STOCK, id) {
  const tuneDefaults = () => tuneFor(STOCK), TUNE_PRESETS = {
    stock: () => tuneDefaults(),
    stage2: () => Object.assign(tuneDefaults(), { power: 1.2, boost: STOCK.boostMax + 3, limiter: STOCK.limiterRpm + 300, inertia: 0.85, grip: 1.1, shiftTime: (STOCK.shiftTimeWOT || 0.22) * 0.8, pops: 1.5 }),
    unhinged: () => Object.assign(tuneDefaults(), { power: 1.9, boost: STOCK.boostMax + 10, stretch: 1.2, limiter: STOCK.limiterRpm + 1500, inertia: 0.7, grip: 1.5, downforce: 1200,
      gov: false, nos: 300, pops: 3, whine: 1.6, smoke: 2, shiftTime: 0.1, brakes: 1.6, stiff: 1.3,
      finalAuto: STOCK.autoFinal * 0.88, finalManual: STOCK.manualFinal * 0.88 }),     // taller gearing for all that power
    moon: () => Object.assign(tuneDefaults(), { gravity: 0.17, smoke: 2 }),
  };
  // (the Couch Car's turbo, drawn to its size: Stage 2's ~1,000 hp on a bigger one, Unhinged's ~2,200 on a huge one)
  if (id === 'couch') for (const [p, k] of [['stage2', 1.25], ['unhinged', 1.55]]) { const f = TUNE_PRESETS[p]; TUNE_PRESETS[p] = () => Object.assign(f(), { turboSize: k }); }
  // (the jet cart: thrust is all there is to turn up - Stage 2 a slightly bigger engine, Unhinged a much bigger one
  // and the wings to keep 270 mph on the ground; the engine on the cart grows with the thrust setting)
  if (STOCK.jet) {
    TUNE_PRESETS.stage2 = () => Object.assign(tuneDefaults(), { power: 1.35, grip: 1.1, brakes: 1.2, whine: 1.2 });
    TUNE_PRESETS.unhinged = () => Object.assign(tuneDefaults(), { power: 2.5, grip: 1.5, downforce: 2500, brakes: 1.6, stiff: 1.3, whine: 1.6, smoke: 2 });
    // (the Mega Jet, a streamliner: 600 mph stock, Stage 2 ~700 (a touch sleeker), Unhinged 800 - its wings cost drag)
    // (the landspeeder: no wings - downforce would only press its pads into the ground)
    if (STOCK.hover) {
      TUNE_PRESETS.stage2 = () => Object.assign(tuneDefaults(), { power: 1.35, grip: 1.1, brakes: 1.2, whine: 1.2 });
      TUNE_PRESETS.unhinged = () => Object.assign(tuneDefaults(), { power: 2.2, grip: 1.35, brakes: 1.5, whine: 1.5, smoke: 2 });
    }
    if (STOCK.jet.size > 2 && id !== 'firetruck') {      // (the Mega Jet - not the fire truck's J34, as big but no streamliner)
      TUNE_PRESETS.stage2 = () => Object.assign(tuneDefaults(), { power: 1.35, grip: 1.1, brakes: 1.2, whine: 1.2, drag: 0.95 });
      TUNE_PRESETS.unhinged = () => Object.assign(tuneDefaults(), { power: 2.5, grip: 1.5, downforce: 2500, drag: 1.27, brakes: 1.6, stiff: 1.3, whine: 1.6, smoke: 2 });
    }
  }
  return TUNE_PRESETS;
  }
  const TUNE_PRESETS = presetsFor(STOCK, S.car);
  const jetSize = () => clamp(Math.sqrt(tune.power), 0.75, 1.8) * ((STOCK.jet && STOCK.jet.size) || 1);   // (engine diameter against stock: airflow ~ area)
  // the model for any vehicle, from its id, its CARS entry and its (constructed) spec - the other players' cars in online
  // play are built by the same
  // (bolts and the like: too small for the shadow map to show, so they aren't drawn into it)
  const smallParts = (m) => { m.root.updateMatrixWorld(true); m.root.traverse((o) => { if (!o.isMesh || !o.castShadow || o.isInstancedMesh) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < 0.035) o.castShadow = false; }); };
  // (nobody on them: whoever a model has sitting in it or on it - marked, userData.person - comes out, whosever car it is)
  const nobody = (m) => { const L = []; m.root.traverse((o) => { if (o.userData.person) L.push(o); }); for (const o of L) if (o.parent) o.parent.remove(o); return m; };
  const buildModel = (id, def, s, paint) => { const m = window.HCHollow.dress(THREE, window.HCSoftLight.dress(THREE, NMAP.dress(nobody(buildModelOf(id, def, s, paint))))); smallParts(m); m.root.userData.vehicle = true; const q = VEH.DRAG_OK(id) && id !== 'monowheel' ? window.HCDragWheels.fit(THREE, m, { VEH, round: BIKES.includes(id) }) || m : m; return DIRT.dress(THREE, q, s); };   // (its leather, rubber, castings ... given their normal maps)
  function buildModelOf(id, def, s, paint) {
    const o = { variant: id === 'dragpak' ? 'dragpak' : id === 'demon' ? 'demon' : 'hellcat', paint, cgHeight: s.cgHeight, zOff: (s.cgToRear - s.cgToFront) / 2, cgToFront: s.cgToFront, cgToRear: s.cgToRear, trackF: s.trackF, trackR: s.trackR };
    if (id === 'tank') return TANKM.build(THREE, Object.assign(o, { wheelRadius: s.wheelRadius }));
    if (id === 'sandcrawler') return SANDC.build(THREE, Object.assign(o, { wheelRadius: s.wheelRadius }));
    if (id === 'trophy' || id === 'buggy') return OFFR.build(THREE, Object.assign(o, { car: id, engine: def.engine, wheelRadiusF: s.wheelRadiusF || s.wheelRadius, wheelRadiusR: s.wheelRadiusR || s.wheelRadius }));
    if (id === 'atv') return ATVM.build(THREE, Object.assign(o, { engine: def.engine || 'sport', wheelRadiusF: s.wheelRadiusF, wheelRadiusR: s.wheelRadiusR }));
    if (id === 'unicycle') return UNIM.build(THREE, Object.assign(o, { engine: def.engine || 'pedal', wheelRadiusF: s.wheelRadiusF || s.wheelRadius }));
    if (id === 'superbike' || id === 'dragbike') return window.HCSportBike.build(THREE, Object.assign(o, { car: id, engine: def.engine || 'street', wheelRadiusF: s.wheelRadiusF, wheelRadiusR: s.wheelRadiusR }));
    if (id === 'nitrobike' || id === 'fatbike') return window.HCTwinBike.build(THREE, Object.assign(o, { car: id, engine: def.engine, wheelRadiusF: s.wheelRadiusF, wheelRadiusR: s.wheelRadiusR }));
    if (id === 'v12scooter') return window.HCV12Scooter.build(THREE, Object.assign(o, { wheelRadiusF: s.wheelRadiusF, wheelRadiusR: s.wheelRadiusR }));
    if (id === 'monowheel') return window.HCMonowheel.build(THREE, Object.assign(o, { engine: def.engine || 'ev', wheelRadiusF: s.wheelRadiusF || s.wheelRadius }));
    if (id === 'bike') return BIKEM.build(THREE, Object.assign(o, { engine: def.engine || 'stock', wheelRadiusF: s.wheelRadiusF, wheelRadiusR: s.wheelRadiusR }));
    if (id === 'modulo') return window.HCModulo.build(THREE, Object.assign(o, { wheelRadiusF: s.wheelRadiusF, wheelRadiusR: s.wheelRadiusR }));
    return id === 'puller' ? PULL.build(THREE, Object.assign(o, { engine: def.engine })) : id === 'dragster' ? DRAGM.build(THREE, Object.assign(o, { cls: def.cls }))
      : id === 'monster' || id === 'avenger' || id === 'firetruck' ? MON.build(THREE, Object.assign(o, { body: id })) : id === 'kart' ? KRT.build(THREE, Object.assign(o, { cls: def.cls }))
      : id === 'mower' ? MOW.build(THREE, Object.assign(o, { cls: def.cls, wheelRadiusF: s.wheelRadiusF, wheelRadiusR: s.wheelRadiusR }))
      : CC_CARS[id] ? CRU.build(THREE, Object.assign(o, { car: id, engine: def.engine || 'ev', wheelRadiusF: s.wheelRadiusF || s.wheelRadius, wheelRadiusR: s.wheelRadiusR || s.wheelRadius, cow: id !== S.car || S.busCow !== false })) : CAR.build(THREE, o);
  }
  // (a vehicle's CARS entry from its id and option key - engine, class or version)
  function defOf(id, opt) {
    const C = VEH.CARS;
    if (id === 'puller') return C.puller.make(opt || 'hemi4');
    if (id === 'dragster') return C.dragster.make(opt || 'tf');
    if (id === 'kart') return C.kart.make(opt || 'tag');
    if (id === 'mower') return C.mower.make(opt || 'bp');
    if (id === 'monster' || id === 'avenger') return C[id];
    if (C[id] && C[id].make) return C[id].make(opt || undefined);
    return C[id] && !C[id].more ? C[id] : C.hellcat;
  }
  // every pair of tyres the game can put on a vehicle (with that option): its own, the off-road package in each of its
  // kinds, a Car Crushers car's tyre options, the Hellcat's drag radials, the Drag Pak's rears. test/tyre-look-test.js
  // builds every vehicle's model and checks each pair is drawn differently - a menu that offers tyres lists them here
  function tyreChoices(id, opt) {
    const def = defOf(id, opt), cc = CC_CARS[id], out = [];
    const add = (f, r) => { if (!out.some((o) => o[0] === f && o[1] === r)) out.push([f, r]); };
    const f0 = def.spec.frontTire || VEH.SPEC.frontTire, r0 = def.spec.rearTire || VEH.SPEC.rearTire;
    add(f0, r0);
    if (id === 'hellcat') add('street', 'drag');
    if (id === 'dragpak') { add(f0, 'etdrag'); add(f0, 'etdragpro'); }
    if (cc && cc.tyreOpts) for (const t of cc.tyreOpts) add(t[0], t[0]);
    if (VEH.DRAG_OK(id)) { const d = VEH.DRAG_PKG(f0, r0); add(d.front, d.rear); }
    { const d = VEH.ROAD_PKG(f0, r0); if (d) add(d.front, d.rear); }
    if (VEH.SAND_OK(id)) { const d = VEH.SAND_PKG(f0, r0, def.spec); add(d.front, d.rear); }
    if (!(cc && cc.noPkg)) for (const k of id === 'trophy' ? [null, 'paddle'] : id === 'buggy' || id === 'dragster' || id === 'atv' ? [null, 'knobby'] : [null]) { const p = VEH.OFFROAD_PKG(id, def.cls, k); add(p.front, p.rear); }
    return out;
  }
  const car = buildModel(S.car, CARDEF, sp, S.paint);
  scene.add(car.root);
  car.setTires(tireF(), tireR()); car.setTransmission(veh.transType);
  if (car.setTurbo) { car.setTurbo(tune.turboSize || 1); onTune = () => { ownDrop(); car.setTurbo(tune.turboSize || 1); }; }
  if (car.setBar) { car.setBar(veh.spec.wheelieBar); onTune = () => { ownDrop(); car.setBar(veh.spec.wheelieBar); }; }          // (a wheelie bar that's only on it with an Unhinged tune)

  const smoke = new FX.Particles(THREE, scene, 2800), sparks = new FX.Sparks(THREE, scene, 700), clods = new FX.Clods(THREE, scene, 1600);
  smoke.setCamera(camera);
  const skids = new FX.Skids(THREE, scene, 9000);
  const SOIL = [null, DESERT ? [0.3, 0.27, 0.22] : [0.25, 0.245, 0.235], [0.2, 0.19, 0.09], [0.27, 0.19, 0.11], null, null, [0.44, 0.32, 0.18]];   // rut colors: gravel, grass (torn turf), dirt, sand
  // (a backfire's size goes with the engine's: a kart spits, a big V8 throws a yard of fire)
  function flameSize(s) { if (s.flameSize) return s.flameSize; let T = 0; for (const [, t] of s.torqueCurve || []) T = Math.max(T, t); return clamp(Math.cbrt(T / 650), 0.4, 1.5); }
  const flames = new FX.Flames(THREE, car.root, car.exhaustTips, { light: true, size: flameSize(sp) });
  const audio = new AUD.CarAudio();
  const input = new INP.Input();
  // (keyboard steering: a car that tips over well short of 1 g - the scooter, the porta potty - is steered to its own limit)
  if (CC && CARDEF.kbLat) input.kbGeom = { wb: sp.wheelbase, maxSteer: sp.maxSteer, aLat: CARDEF.kbLat };
  input.rawSteer = !!sp.steerAScale;           // (the RC truck and the unicycle scale their own lock with speed: the keys and the stick go in raw)
  // (...a held key still turns only as hard as kbAScale, m/s^2 - the unicycle's rider can't lean past ~0.35 g - but at a
  // walking pace, where both limits are past full lock, it still gets the whole lock: the cut is the ratio of the two)
  if (sp.steerAScale && sp.kbAScale) input.rawKb = { wb: sp.wheelbase, maxSteer: sp.maxSteer, a: sp.kbAScale, A: sp.steerAScale };
  const hud = new HUDM.HUD(W); hud.units = S.units;
  // the log (F8): what it's told about the game with every stutter and error; every message on the screen's in it too
  { const say = hud.toast.bind(hud); hud.toast = (m, s) => { try { if (m && !inRoom() && !/room|online|joined|invite/i.test(m)) LOG.add('game', m); } catch (e) { /* still starting */ } say(m, s); }; }       // (online: other people's names and the room's code are nobody's business)
  canvas.addEventListener('webglcontextlost', () => LOG.add('crash', 'the graphics card dropped the game (context lost): out of memory, a driver restart, or the computer slept')); canvas.addEventListener('webglcontextrestored', () => LOG.add('game', 'graphics card back'));
  LOG.setup({ renderer,
    // (whose it is, something that was slow to draw)
    owner: (o) => { for (let p = o; p; p = p.parent) { if (p === car.root) return 'the car you\'re in'; if (smoke && p === smoke.mesh) return 'smoke and dust'; for (const g of ONLINE.ghosts.values()) { if (p === g.model.root) return g.cpu ? g.cpu.n + '\'s ' + carLabel(g.prof.c, g.prof.o) : 'another player\'s car'; if (p === g.tag) return 'a name tag'; } } return o && (o.isScene || !o.parent) ? 'screen effects' : 'the world'; },
    state: () => { const E = CPU.auto && CPU.eye && CPU.eye.v ? CPU.eye : null, v = E ? E.v : veh; return MAP_NAMES[S.map] + ', ' + (!G.started ? 'title' : G.menu ? 'menu' : RACE.on ? 'racing ' + (ORACE && ORACE.on ? (veh.time - ORACE.t0).toFixed(1) + ' s' : '') : 'driving') + ', ' + (CPU.auto ? 'watching ' : '') + (E ? carLabel(E.prof.c, E.prof.o) : carLabel(S.car, optOf())) + ' ' + Math.round(Math.abs(v.forwardSpeed) * MPH) + ' mph at ' + Math.round(v.px) + ',' + Math.round(v.pz) + ', ' + ['chase', 'far chase', 'cockpit'][cam.mode] + ' view, ' + (CPU.list.length + (CPU.auto ? 1 : 0)) + ' CPUs'; },
    info: () => { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return ['Graphics ' + (x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)), 'Settings: resolution ' + Math.round(S.resScale * 100) + '%, view ' + S.viewDist + ' m, trees ' + S.treeDensity + ', shadows ' + (!S.shadows ? 'off' : S.softShadows === false ? 'sharp' : 'soft') + ', bloom ' + S.bloom + ', AO ' + S.ao + ', detail ' + S.relief + ', scattering ' + S.sss, 'Race: ' + (S.cpu === 'off' || !S.cpu ? 'no CPUs' : (S.cpuWatch ? 'watching, ' : '') + S.cpu + (S.cpus || []).map((e) => ' | ' + (e.l || '') + ' ' + (e.c || 'same')).join('')) + (S.map === 'offroad' ? '; course ' + JSON.stringify(S.offCfg || {}) : ''), 'Car: ' + S.car + ' ' + (optOf() || '') + ', ' + (veh.transType || '')]; } });
  const perf = new HUDM.PerfTimers(S.car + '|' + (CARDEF.key || CARDEF.cls || CARDEF.car || '')); perf.rollout = S.rollout;

  // ------------------------------------------------------------------ state
  const G = { started: false, paused: true, menu: false, lightsOn: false, horn: false, arcadeT: 0, time: 0, rearMan: 0, flipHintT: 0, lastEv: { shift: 0, backfire: 0, grind: 0 }, emitAcc: [0, 0, 0, 0], rumbleT: 0, loadDone: false, shake: 0,
    smk: [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]] };
  const cam = { mode: S.camMode | 0, fwd: new THREE.Vector3(0, 0, -1), off: new THREE.Vector3(), yS: 0, vyS: 0, orbitYaw: 0, orbitPitch: 0, orbitT: 0, dragging: false, hold: false, headYaw: 0, head: new THREE.Vector3(), zoom: 1, init: false };
  const TC_NAMES = ['STREET', 'SPORT', 'TRACK', 'OFF'];
  // (your own setting is yours: a CPU at the wheel turns the back wheels against the front)
  const rsNow = () => (S.rsMode === 'auto' || CPU.auto ? 'OPPOSITE' : S.rsMode.toUpperCase());
  const RS_NAMES = { auto: 'OPPOSITE (back wheels against the front)', crab: 'CRAB', manual: 'MANUAL (, and .)', front: 'FRONT ONLY' };
  const VIEW_NAMES = ['CHASE CAM', 'FAR CHASE CAM', 'COCKPIT'];

  // ------------------------------------------------------------------ helpers
  const tmpG = { h: 0, nx: 0, ny: 1, nz: 0, surface: 0 };
  const groundH = (x, z) => { W.ground(x, z, tmpG); return tmpG.h; };
  const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _e = new THREE.Euler();
  function carAxes(v) {
    const { qx, qy, qz, qw } = v || veh;
    return {
      fx: -2 * (qx * qz + qy * qw), fy: -2 * (qy * qz - qx * qw), fz: -(1 - 2 * (qx * qx + qy * qy)),
      rx: 1 - 2 * (qy * qy + qz * qz), ry: 2 * (qx * qy + qz * qw), rz: 2 * (qx * qz - qy * qw),
      ux: 2 * (qx * qy - qz * qw), uy: 1 - 2 * (qx * qx + qz * qz), uz: 2 * (qy * qz + qx * qw),
    };
  }
  // (the car put down at a spot: on its wheels, the engine kept running, the camera caught up)
  function putCar(spot) {
    const keepRunning = veh.running, clock = veh.time;
    veh.reset(spot.x, spot.y, spot.z, spot.tx, spot.tz);
    veh.time = clock;              // (a race's clock runs on it: a reset costs time, it doesn't give any back)
    veh.running = keepRunning;
    if (!keepRunning) veh.startEngine();
    // (back at the line with the engine at idle: a jet still wound up from the run pushed it over the line, and it never got the lights)
    if (DRAGMAP) { if (sp.jet) { veh.jetN = sp.jet.idle; veh.jetAB = 0; veh.jetF = 0; } if (veh.running) veh.eOmega = Math.min(veh.eOmega, sp.idleRpm / 9.549); veh.input.throttle = 0; }
    if (veh.transType === 'auto') { veh.park = false; veh.gear = 1; }
    skids.last = [null, null, null, null];
    if (!watched()) cam.init = false;          // (or it cut the shot of whatever car you're watching)
  }
  function resetCar(auto) {
    // racing online: once every 30 s, back on the centre line where you are on the course (auto: thrown off the course -
    // that one's free)
    if (RACE.on) {
      if (raceHolding()) return;
      if (!auto) {
        const wait = resetWait() - (veh.time - RACE.resetT);
        const over = 1 - 2 * (veh.qx * veh.qx + veh.qz * veh.qz) < 0.35;            // (on its roof or its side: free)
        if (wait > 0 && !over) { hud.toast('Reset in ' + Math.ceil(wait) + ' s', 1.2); return; }
        RACE.resetT = veh.time; raceLost();
      }
      putCar(raceSpot()); RACE.hayOn.clear(); LAP.armed = false;
      hud.toast(auto ? 'Back on the course' : 'Back on the track');
      return;
    }
    const a = carAxes();
    const spot = DRAGMAP ? spawn : W.nearestRoadSpot(veh.px, veh.pz, a.fx, a.fz);
    putCar(spot);
    hud.toast(DIRTSTRIP ? 'Back behind the line' : DRAGMAP ? 'Back to the burnout box' : FREESTYLE ? 'Back on its wheels' : MOWTRACK || TRKMAP ? 'Back on the track' : 'Car reset');
    if (MOWTRACK || TRKMAP) LAP.armed = false;            // (a reset doesn't count as a lap)
    if (DRAGMAP) dragReset();
  }
  function applyVehicleSettings() {
    if (seatTyres && seatTyres.key && seatTyres.key !== tyreSet()) { seatTyres = null; handTyres = true; }          // (others picked by hand since: those, for this race)
    veh.tcMode = S.tcMode; veh.absOn = S.abs;
    if (!FIXED && !CPU.auto && veh.transType !== S.trans) { veh.setTransmission(S.trans); ownDrop(); car.setTransmission(S.trans); }
    ownDrop(); veh.setTires(tireF(), tireR()); car.setTires(tireF(), tireR()); ownSoon();
    perf.rollout = S.rollout;
    car.setPaint(S.paint);
    hud.units = S.units;
  }

  // ------------------------------------------------------------------ title / loading
  const loadBar = document.querySelector('#loadbar i');
  $('startBtn').addEventListener('click', startGame);
  // (a change made in the menu that needs the game loaded again: back in as soon as it's ready, not to the title)
  let goIn = false;
  try { const t = +sessionStorage.getItem('hc_go'); sessionStorage.removeItem('hc_go'); goIn = !!t && Date.now() - t < 90000; } catch (e) { /* storage unavailable */ }
  $('title').classList.toggle('going', goIn);
  function reloadInto(ms) {
    try { sessionStorage.setItem('hc_go', String(Date.now() + (ms || 0))); } catch (e) { /* storage unavailable */ }
    if (ms) setTimeout(() => location.reload(), ms); else location.reload();
  }
  // (a page that starts by itself gets no sound till a key, a click or a button: the first one turns it on)
  const wakeAudio = () => { if (audio.ready && audio.ctx.state === 'suspended') audio.resume(); };
  window.addEventListener('pointerdown', wakeAudio); window.addEventListener('keydown', wakeAudio);
  async function startGame() {
    if (G.started) return;
    if (!G.loadDone) { goIn = true; return; }          // (pressed early: it starts by itself as soon as it's ready)
    if (G.menu) openMenu(false);
    G.started = true;
    $('startBtn').textContent = 'Starting…';
    try { await audio.init(); audio.resume(); } catch (e) { console.warn('audio init failed', e); }
    $('title').classList.add('hidden');
    $('hud').classList.toggle('hidden', !S.showHud);
    G.paused = false;
    if (audio.ctx && audio.ctx.state === 'suspended') setTimeout(() => { if (audio.ctx.state === 'suspended') hud.toast('Press any key for sound', 4); }, 1200);
    veh.startEngine();
    cam.init = false;
    if (CPU.auto) { /* (you're only watching: how to drive it is no use to you) */ }
    else if (PULLER) setTimeout(() => hud.hint('Pulling tractor: shift up (E) for DRIVE, hold SPACE and floor it, let go of SPACE to dump the clutch. On dirt it stands up on its weight bar — lift to steer! Ease into the throttle in turns.', 9), 1600);
    else if (DRAGSTER) setTimeout(() => hud.hint(CARDEF.short + ' dragster: shift up (E) for DRIVE. Burnout: hold B and floor it (it rolls — no front brakes). Stage, hold SPACE (clutch pedal) and floor it, let go on green. '
      + (DRAGMAP ? 'The chutes pop by themselves past the ' + (FINISH === 1000 ? '1,000 ft' : '¼ mile') + ' line (F pulls them).' : 'It lives on the Drag Strip map (Esc → Play).'), 11), 1600);
    else if (KART) setTimeout(() => hud.hint('Go-kart: shift up (E) for DRIVE and floor it. No suspension and a solid rear axle: brake in a straight line, turn in smoothly, let it roll through the corner.'
      + (CARDEF.cls === 'kz' ? ' KZ shifter: 6 gears. It shifts for you (M: shift it yourself).' : CARDEF.cls === 'tag' ? ' The clutch is fully in by 6,000 rpm, so it pulls away off the pipe - it comes alive past ~9,000.'
        : CARDEF.cls === 'sc' ? ' Supercharged: 200 hp through 6 gears. Traction control is on Track - with it Off, any real throttle lights up the slicks.' : ''), 10), 1600);
    else if (MOWER) setTimeout(() => hud.hint('Racing mower: shift up (E) for DRIVE and floor it - blades out, racing number on. '
      + (CARDEF.cls === 'bp' ? 'A real garden tractor on turf tyres: turn in gently and let it slide. '
        : CARDEF.cls === 'fx' ? 'Tube chassis, 34 hp single, kart dirt tyres: it digs in on grass and dirt. '
          : 'A 189 hp superbike engine and racing slicks: 0-100 in ~6.3 s, ~150 mph, 6 gears. Keep it on the pavement - slicks are hopeless on grass and dirt. ')
      + (CARDEF.cls === 'rec' ? (S.map === 'straight' ? 'The Straightaway is its record strip: see how close to 150 you get.' : 'Its record strip is the Straightaway map (Esc → Play).')
        : MOWTRACK ? 'Laps are timed at the start / finish arch - left turns, anticlockwise.' : MOWCOURSE ? 'Laps are timed at the start / finish arch.' : 'Its home is the Mower Track map (Esc → Play); the Windy Mower Track twists.'), 11), 1600);
    else if (CC) setTimeout(() => hud.hint(CCD.hint + (CCD.map && S.map !== CCD.map && !(CCD.map === 'rally' && S.map === 'rallywind') ? ' Its home is the ' + (MAP_NAMES[CCD.map] || CCD.map) + ' map (Esc → Play).' : TRKMAP ? ' ' + TRACK_HINT[S.map] : DUNESMAP ? ' ' + DUNES_HINT : ''), 14), 1600);
    else if (MONSTER) setTimeout(() => hud.hint('Monster truck: shift up (E) for DRIVE. All four wheels drive AND steer: G cycles the rear steering (OPPOSITE / CRAB / MANUAL with , and .). '
      + 'In the air, GAS lifts the nose and BRAKE drops it (air assist keeps it landable - turn it off in Esc → Car for flips). Rolled it? Steer left or right to flip it back over.'
      + (FREESTYLE ? '' : ' Its home is the Monster Arena map (Esc → Play); All Ramps is nothing but jumps.'), 12), 1600);
    else if (TRKMAP) setTimeout(() => hud.hint(TRACK_HINT[S.map], 10), 1600);
    else if (DUNESMAP) setTimeout(() => hud.hint(DUNES_HINT, 12), 1600);
    else if (MOWTRACK) setTimeout(() => hud.hint('Mower Track: a 1/5-mile dirt oval in a mown field, straw bales for walls, left turns. Laps are timed at the start / finish arch; the gap on the outside of the front straight leads out to the field. (The racing mowers live here: Esc → More cars.)', 10), 1600);
    else if (RAMPSMAP) setTimeout(() => hud.hint('All Ramps: the whole world is groomed dirt covered in jumps - gap jumps, tabletops, step-ups, kickers and whoops, big and small, every which way, for ever. The first gap jump is dead ahead. Big air, flips and wheelies score.', 11), 1600);
    else if (ARENAMAP) setTimeout(() => hud.hint('Monster Arena: two big gap jumps straight ahead up the middle and a giant tabletop across the far end; tabletops and step-ups either side, the car crush on the left, whoops lanes along the walls and behind you. Tricks score on the big screens. (The monster truck lives here: Esc → More cars.)', 11), 1600);
    else if (DIRTSTRIP) setTimeout(() => hud.hint('Dirt drag strip: no burnout here. Creep up to stage, hold SPACE + floor it, let go of SPACE on green. Slicks skate on dirt — all-terrains and pulling tyres dig in.', 9), 1600);
    else if (DRAGMAP) setTimeout(() => hud.hint('Burnout in the box (hold B, or brake + throttle), then creep up to stage. Hold SPACE + floor it — let go of SPACE on green!', 9), 1600);
    else if (W.prep) setTimeout(() => hud.hint('Prepped roads: every road is sprayed and rubbered in like a drag strip - sticky, and stickier still for drag radials and slicks once they\'re warm (do a burnout: hold B). The grass and gravel aren\'t prepped.', 10), 1600);
    else setTimeout(() => hud.hint(veh.transType === 'auto' ? 'In PARK — throttle revs the engine. Shift up (E / right paddle) for DRIVE.' : 'In NEUTRAL — throttle revs the engine. Shift up (E / right paddle) for 1st gear.', veh.park || !veh.gear ? 6 : 0.01), 1600);
    if (input.needsSetup()) setTimeout(() => hud.hint('Wheel detected without a standard mapping — press Esc → Controls → Wheel setup', 8), 8000);
  }
  document.addEventListener('pointerdown', () => { if (audio.ready) audio.resume(); });
  // no engine droning from a background tab
  document.addEventListener('visibilitychange', () => {
    if (!audio.ready) return;
    if (document.hidden) audio.suspend(); else audio.resume();
  });
  document.addEventListener('keydown', () => { if (audio.ready) audio.resume(); });

  // ------------------------------------------------------------------ mouse orbit / zoom
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 0) { cam.dragging = true; cam.lx = e.clientX; cam.ly = e.clientY; } });
  window.addEventListener('pointerup', () => { cam.dragging = false; cam.orbitT = TANK ? Infinity : 1.2; });
  for (const n of ['pointercancel', 'blur']) window.addEventListener(n, () => { cam.dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!cam.dragging) return;
    if (CPU.auto) cam.hold = true;            // (watching: it stays where it's put)
    if (CPU.auto && S.autoSpec) cam.mine = MINE; cam.orbitYaw -= (e.clientX - cam.lx) * 0.006; cam.orbitPitch = pitchTo(cam.orbitPitch + (e.clientY - cam.ly) * 0.004);
    cam.lx = e.clientX; cam.ly = e.clientY;
  });
  canvas.addEventListener('wheel', (e) => { if (CPU.auto && S.autoSpec) cam.mine = MINE; cam.zoom = zoomTo(cam.zoom * (e.deltaY > 0 ? 1.08 : 0.93)); }, { passive: true });

  // ------------------------------------------------------------------ menu
  const TABS = ['Play', 'Car', 'Tune', 'Controls', 'Display', 'Audio', 'Help'];
  const MAP_NAMES = { country: 'Countryside', tarmac: 'All Road', prepcountry: 'Prepped Countryside', preptarmac: 'Prepped All Road', straight: 'Straightaway', drag: 'Drag Strip',
    dirtdrag: 'Dirt Drag', arena: 'Monster Arena', ramps: 'All Ramps', mowtrack: 'Mower Track', mowwind: 'Windy Mower Track', rally: 'Rally Stage', rallywind: 'Windy Rally Stage', dunes: 'Sand Dunes', offroad: 'Offroad Race', road: 'Road Course', uni: 'Unicycle Racing' };
  let curTab = 'Play', shownTab = '', tuneSec = '', carCat = 'all';
  function openMenu(v) {
    if (v !== G.menu) LOG.add('game', v ? 'menu opened' : 'menu closed'); LOG.still(); G.menu = v;
    $('menu').classList.toggle('hidden', !v); if (!v) shownTab = '';
    $('mReset').classList.toggle('hidden', !G.started); $('mResume').textContent = G.started ? 'Resume' : 'Close';
    G.paused = v || !G.started || !$('raceRes').classList.contains('hidden');
    if (v && lapRace() && !inRoom() && raceHolding()) RACE.go = 0;
    if (v) input.stopRumble();              // (paused: no vibration left running under the menu)
    if (audio.ready) audio.master.gain.setTargetAtTime(v ? 0.25 : 1, audio.ctx.currentTime, 0.1);
    if (v) renderMenu();
  }
  $('mResume').addEventListener('click', () => openMenu(false));
  // "More cars": everything beyond the three Challengers. One entry per vehicle; options (e.g. engine packages) are
  // picked right on its card. Add a vehicle here (plus its CARS entry / model) and it shows up in the panel.
  const MORE_CARS = [
    { id: 'puller', name: 'MODIFIED PULLING TRACTOR', paint: 'B5 Blue',
      sub: 'Up to 9,900 hp · 30.5L-32 cut pulling tyres · weight bar · wheelies · open cockpit',
      desc: 'A European "Modified 3.6 t" class tractor puller: tube frame, no suspension, slider clutch into a 3-speed planetary box, spool, and a weight bar that catches it when the front comes up — which, on dirt, it will. Deafening.',
      btn: 'PULLING TRACTOR', tc: 2, optKey: 'pullerEng', options: [
        ['hemi4', '4× blown HEMI', 'Four 500 ci methanol HEMIs with 14-71 blowers · 9,900 hp · 8,600 rpm · zoomie headers'],
        ['v12', '2× Allison V12', 'Two 28 L WWII-fighter V-1710s, supercharged · 6,400 hp · 10,400 lb-ft · 4,000 rpm'],
      ] },
    { id: 'dragster', name: 'DRAGSTERS', paint: 'Pitch Black',
      sub: 'Top Fuel & Top Alcohol rails and a nitro Funny Car · supercharged HEMIs · 36 in slicks that grow at speed · twin chutes · 5 g launches',
      desc: 'A 25 ft chromoly rail with a blown HEMI right behind your helmet - or the Funny Car: the same engine in front of you under a carbon body, on a wheelbase half as long. No gearbox to speak of: a multi-disc clutch slips by design for most of the run while the timers bring it in, the slicks grow inches taller at speed and the wing pins it down. Rear brakes only — the chutes do the stopping. Best on the Drag Strip map.',
      btn: 'DRAGSTER', tc: 2, optKey: 'dragClass', options: [
        ['tf', 'Top Fuel', '11,000 hp nitromethane HEMI · direct drive · 1,000 ft in ~3.64 s @ 335+ mph · 0-100 mph in 0.8 s', 'Pitch Black'],
        ['fc', 'Funny Car', 'The same 11,000 hp nitro HEMI under a carbon flip-top body · 125 in wheelbase · wheelie bars · 1,000 ft in ~3.88 s @ 330 mph', 'TorRed'],
        ['tad', 'Top Alcohol', '3,900 hp blown methanol HEMI · 2-speed · ¼ mile in ~5.2 s @ 275 mph', 'Frostbite'],
      ] },
    { id: 'kart', name: 'GO-KARTS', paint: 'B5 Blue',
      sub: 'Rental, TaG 125, KZ shifter and a 200 hp supercharged kart · 2-strokes to 16,000 rpm · no suspension, solid rear axle · 1.3 g in the corners',
      desc: 'A tube frame a few inches off the ground, an engine beside the seat driving the rear axle by chain, direct steering and slicks the size of dinner plates. No suspension and no differential - the frame flexes, the inside rear tyre lifts, and you feel every ripple. The rental kart is slow and forgiving behind its wraparound bumper; the TaG 125 is a proper race kart; the KZ shifter is a 48 hp, 6-speed rocket that brakes on all four wheels. The supercharged kart has a 998 cc supercharged superbike engine behind the seat - 200 hp and a blower whistle in something that weighs 540 lb with you in it.',
      btn: 'GO-KART', tc: 3, optKey: 'kartClass', options: [
        ['rental', 'Rental kart', '390 cc 4-stroke · ~13 hp · centrifugal clutch · wraparound bumper · hard tyres · ~31 mph', 'Go Mango'],
        ['tag', 'TaG 125', 'X30-type 125 cc 2-stroke · ~30 hp at 13,000 · centrifugal clutch · 158 kg · ~74 mph', 'B5 Blue'],
        ['kz', 'KZ shifter', '125 cc 2-stroke · ~48 hp · 6-speed sequential · 4-wheel brakes · 0-60 in ~4 s · ~95 mph', 'TorRed'],
        // (5th: the traction-control mode it starts on - 200 hp on kart slicks spins them at any real throttle)
        ['sc', 'Supercharged', '998 cc supercharged superbike four · ~200 hp · 6-speed + quickshifter · wheelie bar · 0-60 in ~2.4 s · ~132 mph', 'Plum Crazy', 2],
      ] },
    { id: 'mower', name: 'RACING MOWERS', paint: 'Sublime', map: 'mowtrack',
      sub: 'B-Prepared garden tractor, FX single and a 150 mph land-speed record mower · blades out, deck on · turf, kart dirt and slick tyres',
      desc: 'Lawn mower racing, built to the US association\'s classes. The B-Prepared is a real garden tractor on its factory frame and body with the V-twin built inside to ~38 hp, the mower\'s own 5-speed transaxle re-geared, turf tyres and the deck still hung underneath - ~80 mph, sliding on turf tyres. The FX is a tube chassis under a tractor hood: a 459 cc single on pump gas, a centrifugal clutch and kart dirt tyres, ~88 mph. The record mower is built like the 150 mph land-speed holders: a superbike four, a quickshifter and racing slicks - 0-100 mph in ~6.3 s.',
      btn: 'RACING MOWER', tc: 1, optKey: 'mowerClass', options: [
        ['bp', 'B-Prepared', 'Garden tractor · built 810 cc V-twin · ~38 hp · 5-speed transaxle · turf tyres · 265 kg · ~80 mph', 'Sublime'],
        ['fx', 'FX single', 'Tube chassis · 459 cc single · ~34 hp · centrifugal clutch, 3-speed · kart dirt tyres · 205 kg · ~88 mph', 'B5 Blue'],
        // (5th: its traction-control mode; 6th: its home map - a record run wants a long straight, and slicks hate dirt)
        ['rec', 'Record mower', '999 cc superbike four · 189 hp · 6-speed + quickshifter · racing slicks · 0-100 mph in ~6.3 s · ~150 mph', 'TorRed', 1, 'straight'],
      ] },
    { id: 'monster', name: 'MONSTER TRUCK', paint: 'Go Mango', map: 'arena',
      sub: '12,000 lb · 1,500 hp blown 540 · 66 in tyres · 30 in of travel · 4-wheel drive & 4-wheel steering · 103 mph · its own stadium',
      desc: 'Built to the stadium freestyle spec: a chromoly tube chassis under a fiberglass body, the driver strapped in the middle, a supercharged methanol big-block behind them, planetary axles on nitrogen shocks with 30 inches of travel, and 66-inch tyres the crew hand-cuts into paddles. Both axles steer. It comes with the Monster Arena: a big gap jump, a tabletop, whoops and a pile of junk cars that really crush. Gas lifts the nose in the air, the brake drops it.',
      btn: 'MONSTER TRUCK', tc: 3 },
    { id: 'avenger', name: 'AVENGER MONSTER TRUCK', paint: 'Avenger Green', map: 'arena',
      sub: 'The same 12,000 lb stadium truck - 1,500 hp blown 540, 66 in tyres, 30 in of travel, 4WD and 4WS - in the lime-green Avenger body with its flames',
      desc: 'The Avenger: a rounded hot-rod coupe body in lime green, yellow-to-orange flames licking back from the nose outlined in red, the name across the doors, a wall of stickers under it, dark windows, the zoomies out of the rear fenders - on the same chassis, engine, axles, shocks and tyres as the other truck, so it drives the same.',
      btn: 'AVENGER', tc: 3 },
    // (the Car Crushers 2 cars, a card each - see CC_CARS)
    ...Object.entries(CC_CARS).map(([id, c]) => ({ id, name: c.btn, btn: c.btn, paint: c.paint, tc: c.tc, map: c.map, sub: c.sub, desc: c.info, optKey: c.optKey, options: c.options, toggle: c.toggle })),
  ];
  const MORE_IDS = MORE_CARS.map((m) => m.id);
  // (on the title a car loads there and then; in the menu it's picked, and the button at the bottom loads it - with the
  // map and whatever else was changed - all in one go)
  function pickCar(id, opt) {
    if (carLocked()) { $('moreCars').classList.add('hidden'); return; }
    if (G.menu) { stageCar(id, opt); return; }
    const m = MORE_CARS.find((x) => x.id === id);
    if (id === S.car && (!m || !opt || S[m.optKey] === opt)) { $('moreCars').classList.add('hidden'); return; }
    S.map = homeFor(id, opt, S.map, true); if (S.map !== 'uni') delete S.carBeforeUni;
    if (S.seat) { ownBack(); if (S.cpus && S.cpus[0]) S.cpus[0].c = 'same'; }
    applyPick(id, opt); saveS(); location.reload();
  }
  // where a car picked now would be driven: its home map if it has one (and the map you came from when you leave it)
  function homeFor(id, opt, map, keep) {
    const m = MORE_CARS.find((x) => x.id === id), back = S.mapPrev && !GMODES[S.mapPrev] ? S.mapPrev : 'country';
    if (inRoom()) return map;
    if (map === 'uni') { if (id === 'unicycle') return map; map = back; } else if (GMODES[map]) return map;
    const homeOf = (mm, key) => { if (!mm) return null; const oo = key && mm.options ? mm.options.find((x) => x[0] === key) : null; return (oo && oo[5]) || mm.map || null; };
    const from = MORE_CARS.find((x) => x.id === S.car), homeNew = homeOf(m, opt || (m && S[m.optKey])), homeOld = homeOf(from, from && S[from.optKey]);
    // (All Ramps is a monster truck's home too, the windy course a mower's, the windy stage a rally car's)
    const atHome = (h) => map === h || (h === 'arena' && map === 'ramps') || (h === 'mowtrack' && map === 'mowwind') || (h === 'rally' && map === 'rallywind');
    if (homeNew && !atHome(homeNew)) { if (keep && (!homeOld || !atHome(homeOld))) S.mapPrev = map; return homeNew; }
    return !homeNew && homeOld && atHome(homeOld) && S.mapPrev ? S.mapPrev : map;
  }
  function applyPick(id, opt) {
    const m = MORE_CARS.find((x) => x.id === id);
    const o = m && opt && m.options ? m.options.find((x) => x[0] === opt) : null;
    if (m && ((id !== S.car && m.paint) || (o && o[3] && S[m.optKey] !== opt))) S.paint = (o && o[3]) || m.paint;
    // the tractor and the dragsters start on Track traction control (on the road, throttle in a turn would otherwise
    // just swap ends - the real ones have none: switch it Off for the raw thing); the car you came from gets its setting back
    // (a car that sets its own mode keeps the one you had in tcModePrev, and a car that doesn't gets it back)
    const fromM = MORE_CARS.find((x) => x.id === S.car), fromTc = !!(fromM && fromM.tc !== undefined);
    if (id !== S.car) {
      if (m && m.tc !== undefined) { if (!fromTc) S.tcModePrev = S.tcMode; S.tcMode = m.tc; }
      else if (fromTc && S.tcModePrev !== undefined) S.tcMode = S.tcModePrev;
    }
    // (an option can start on its own traction-control mode; switching away from it goes back to the vehicle's)
    if (m && o && (id !== S.car || S[m.optKey] !== opt)) S.tcMode = o[4] !== undefined ? o[4] : m.tc !== undefined ? m.tc : S.tcMode;
    S.car = id;
    if (m && opt) S[m.optKey] = opt;
    if (S.car === 'dragpak') S.paint = 'White Knuckle';   // the livery is designed around the standard white
  }
  function wireCarPick(root) {
    for (const b of root.querySelectorAll('button[data-car]')) {
      b.classList.toggle('on', b.dataset.car === S.car);
      b.addEventListener('click', () => pickCar(b.dataset.car));
    }
    const more = root.querySelector('button[data-more]');
    if (more) {
      const cur = MORE_CARS.find((m) => m.id === S.car);
      more.classList.toggle('on', !!cur);
      if (cur) more.innerHTML = `<b>${cur.btn || cur.name}</b><span>${cur.options ? (cur.options.find((o) => o[0] === S[cur.optKey]) || cur.options[0])[1] + ' · ' : ''}more cars…</span>`;
      more.addEventListener('click', () => { if (!carLocked()) openMoreCars(); });
    }
  }
  // (the kinds of vehicle, to find one without scrolling past them all)
  const CAR_CATS = [['all', 'All'], ['road', 'Road & muscle'], ['drag', 'Drag'], ['dirt', 'Offroad'], ['big', 'Big & heavy'], ['small', 'Small & silly']];
  const CAT_OF = { gtr: 'road', viper: 'road', culara: 'road', mini: 'road', sixseven: 'road', silverbullet: 'road', hotrod: 'road', chevelle: 'road', superbird: 'road', prius: 'road', cyber: 'road', bike: 'road', superbike: 'road', dragbike: 'drag', nitrobike: 'drag', fatbike: 'road', v12scooter: 'road', monowheel: 'road', bluebird: 'road',
    modulo: 'road', vigot: 'road', centio: 'road', estopia: 'road', exelsio: 'road', arego: 'road', jesko: 'road', spider: 'road', sunny: 'road', hyero: 'road', merc: 'road', darkhorse: 'road', beat: 'road', porsch: 'road', tricera: 'road', tpeak: 'road', vision: 'road', hoonbow: 'road', hoover: 'road', storm: 'road', osiris: 'road', quadv8: 'drag', triple: 'drag', raptor: 'dirt', nightmare: 'big',
    dragster: 'drag', puller: 'drag', razor: 'drag', rally: 'dirt', trophy: 'dirt', buggy: 'dirt', ram: 'dirt', atv: 'dirt', diesel: 'dirt', landspeeder: 'dirt',
    monster: 'big', avenger: 'big', tank: 'big', coach: 'big', busderby: 'big', firetruck: 'big', sandcrawler: 'big' };
  function openMoreCars() {
    const list = $('moreList'); list.innerHTML = '';
    const cats = $('moreCats'); cats.innerHTML = '';
    for (const [k, t] of CAR_CATS) { const b = el(`<button class="${k === carCat ? 'on' : ''}">${t}</button>`); b.addEventListener('click', () => { carCat = k; list.scrollTop = 0; openMoreCars(); }); cats.appendChild(b); }
    const now = plannedCar();
    // (by name, A to Z, as the CPUs' list is)
    for (const m of MORE_CARS.slice().sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true }))) {
      if (carCat !== 'all' && (CAT_OF[m.id] || 'small') !== carCat) continue;
      const on = now.id === m.id;
      const card = el(`<div class="morecard ${on ? 'on' : ''}"><div class="mhead"><b>${m.name}</b>${S.car === m.id ? '<em>DRIVING</em>' : on ? '<em>PICKED</em>' : ''}</div><span class="msub">${m.sub}</span><p>${m.desc}</p><div class="mopts"></div></div>`);
      const opts = card.querySelector('.mopts');
      for (const [key, label, note] of (m.options || [[null, 'Drive it', '']])) {   // (+ an optional paint per option)
        const sel = on && (!key || now.opt === key);
        const b = el(`<button class="mopt ${sel ? 'on' : ''}"><b>${label}</b><span>${note}</span></button>`);
        b.addEventListener('click', () => pickCar(m.id, key));
        opts.appendChild(b);
      }
      // (an on/off fitting - the derby bus's cowcatcher: flip it here; driving that car, it restarts with it changed)
      if (m.toggle) {
        const T = m.toggle, tg = el('<div class="mopts"></div>');
        for (const [val, lab] of [[true, T.on], [false, T.off]]) {
          const b = el(`<button class="mopt ${S[T.key] !== false === val ? 'on' : ''}"><b>${T.label}: ${lab}</b><span>${val ? T.note : 'The plain bumper'}</span></button>`);
          b.addEventListener('click', () => {
            if (carLocked()) return;
            if (G.menu && S.car === m.id) { plan().tog = val === (S[T.key] !== false) ? null : { key: T.key, val }; renderMenu(); openMoreCars(); return; }
            S[T.key] = val; saveS(); if (S.car === m.id) location.reload(); else openMoreCars();
          });
          tg.appendChild(b);
        }
        card.appendChild(tg);
      }
      list.appendChild(card);
    }
    $('moreCars').classList.remove('hidden');
  }
  $('moreClose').addEventListener('click', () => $('moreCars').classList.add('hidden'));
  wireCarPick($('carPick')); wireCarPick($('carPickTitle'));
  void MORE_IDS;
  $('mReset').addEventListener('click', () => { if (CPU.auto) cpuAgain(); else resetCar(); openMenu(false); });
  function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function row(label, sub, control) {
    const r = el(`<div class="row"><div><label>${label}</label>${sub ? `<small>${sub}</small>` : ''}</div></div>`);
    r.appendChild(control); return r;
  }
  function seg(options, cur, onPick) {
    const d = el('<div class="seg"></div>');
    for (const [val, lab] of options) {
      const b = el(`<button class="${val === cur ? 'on' : ''}">${lab}</button>`);
      b.addEventListener('click', () => { onPick(val); saveS(); renderMenu(); });
      d.appendChild(b);
    }
    return d;
  }
  function slider(min, max, step, val, fmt, onChange, stock) {
    const d = el('<div class="sld"></div>');
    const i = el(`<input type="range" min="${min}" max="${max}" step="${step}" value="${val}">`);
    const v = el(`<span class="val">${fmt(val)}</span>`);
    const rst = stock === undefined ? null : el('<button class="rst" title="Back to stock">&#8634;</button>');
    const off = () => rst && rst.classList.toggle('off', Math.abs(parseFloat(i.value) - clamp(stock, min, max)) < step * 0.51);
    i.addEventListener('input', () => { const x = parseFloat(i.value); v.textContent = fmt(x); onChange(x); off(); });
    if (rst) rst.addEventListener('click', () => { i.value = stock; v.textContent = fmt(stock); onChange(stock); off(); saveS(); });
    i.addEventListener('change', () => { saveS(); input.saveSettings(); });
    d.appendChild(i); d.appendChild(v); if (rst) { d.appendChild(rst); off(); } return d;
  }
  function renderFun(put) {
    // (what's before the first heading stays on top; each heading's sliders are a page of their own)
    let into = null; const groups = [], add = (n) => (into ? into.push(n) : put(n));
    if (plan().car || plan().fuel || plan().tog) put(el(`<div class="note">You've picked <b>${esc(plannedLabel())}</b>. This is still the tune of the car you're in now: load the other one first to tune it.</div>`));
    if (carLocked(true)) {
      add(row('<span style="color:#7fb4ff">Online: the host\'s tune</span>', 'Everyone in the room drives the host\'s car with the host\'s tune - it changes when they change it. '
        + 'Your own tune for this car is kept, and comes back when you leave the room.', el('<span></span>')));
      return;
    }
    const STOCK_TUNE = tuneDefaults(), onT = (k) => (x) => { tune[k] = x; applyTune(); stats(); };
    const T = (k, label, sub, min, max, step, fmt) => add(row(label, sub, slider(min, max, step, tune[k], fmt, onT(k), STOCK_TUNE[k])));
    const sect = (t) => { groups.push([t, into = []]); };
    const statsEl = el('<div class="tunestats"></div>');
    function stats() {
      const e10 = DEMON && S.fuel === 'e10', ratedHp = e10 ? 900 : CARDEF.hp, ratedTq = e10 ? 810 : CARDEF.tq;
      const p = peakFigures(veh.spec), hp = ratedHp * p.hp / STOCK_PEAK.hp, tq = ratedTq * p.tq / STOCK_PEAK.tq, lb = tune.mass * 2.20462;
      if (JET) { const lbf = veh.spec.jet.thrust * (veh.spec.torqueScale || 1) / 4.448; statsEl.innerHTML = `<b>${Math.round(lbf)} lbf</b> of thrust · ` + (veh.spec.jet.ab ? `${Math.round(lbf * (1 + veh.spec.jet.ab))} lbf with the afterburner · ` : '') + `${Math.round(lb).toLocaleString()} lb` + (tune.gravity !== 1 ? ` · ${tune.gravity.toFixed(2)} g` : ''); return; }
      statsEl.innerHTML = `<b>${Math.round(hp).toLocaleString()} hp</b> · ${Math.round(tq).toLocaleString()} lb-ft · ${Math.round(lb).toLocaleString()} lb · ${(lb / hp).toFixed(2)} lb/hp` +
        (tune.nos ? ` · +${tune.nos} hp nitrous` : '') + (tune.gravity !== 1 ? ` · ${tune.gravity.toFixed(2)} g` : '');
    }
    add(row('Tune the ' + CARDEF.name, 'Changes apply right away and are saved for this car' + (inRoom() ? '. Everyone in the room gets them too' : ''), statsEl));
    stats();
    add(row('Presets', '', seg([['stock', 'Stock'], ['stage2', 'Stage 2'], ['unhinged', 'Unhinged'], ['moon', 'Moon gravity']], null, (v) => {
      Object.assign(tune, TUNE_PRESETS[v]()); applyTune();
    })));
    const simOut = el('<span class="simout">Runs your tune down a virtual ¼ mile with a launch-control start</span>');
    const simBtn = el('<button class="btn">Simulate ¼ mile</button>');
    simBtn.addEventListener('click', () => { simOut.textContent = 'Running…'; setTimeout(() => { simOut.innerHTML = simulateQuarter(); }, 30); });
    const simWrap = el('<div class="simwrap"></div>'); simWrap.appendChild(simBtn); simWrap.appendChild(simOut);
    add(simWrap);
    const k = (x) => Math.round(x).toLocaleString();
    // (an electric car: a motor, not an engine - no boost, idle, nitrous, exhaust, launch rpm or gears to shift)
    // (a jet: thrust, and that's all - no revs, gears, boost or exhaust to tune)
    const EVT = !!STOCK.electric || JET;
    sect(JET ? 'Jet' : EVT ? 'Motor' : 'Engine');
    T('power', JET ? 'Thrust' : EVT ? 'Motor power' : 'Engine power', JET ? 'Multiplies the turbojet\'s thrust, dry and with the afterburner' : EVT ? 'Multiplies the motor\'s torque (a bigger inverter and pack)' : 'Multiplies the whole torque curve (heads, cam, tune…)', 0.5, 3, 0.05, (x) => Math.round(x * 100) + '%');
    if (!JET) {
    if (!EVT) T('boost', STOCK.turbo ? 'Turbo boost' : 'Supercharger boost', 'More pressure = more torque everywhere (stock ' + STOCK.boostMax + ' psi)', 0, Math.max(45, Math.ceil(STOCK.boostMax * 1.5)), 0.5, (x) => x.toFixed(1) + ' psi');
    if (car.setTurbo) add(row('Turbo', 'Bigger: more air for big power, but it spools later and lags more (Stage 2 fits the big one, Unhinged the huge one)',
      seg([[1, 'Stock'], [1.25, 'Big'], [1.55, 'Huge']], tune.turboSize || 1, (v) => { tune.turboSize = v; applyTune(); })));
    T('stretch', EVT ? 'Base speed' : 'Cam / powerband', EVT ? 'Moves where the motor goes from full torque to full power — pair it with the speed limit' : 'Moves the whole powerband up or down the rev range — pair it with the rev limiter', 0.7, 5, 0.05, (x) => k(peakRpm(x)) + ' pk');
    T('limiter', EVT ? 'Motor speed limit' : 'Rev limiter', EVT ? (tune.nolimit ? 'Limit removed: the motor pulls until the wind and its own losses stop it' : 'The controller fades the torque out as the motor reaches it')
      : tune.nolimit ? 'Limiter removed: this is now just the redline and the automatic\'s shift point' : 'Automatic shift points follow it', Math.min(3500, Math.max(10, Math.round(STOCK.limiterRpm * 0.06) * 10)), Math.max(30000, Math.round(STOCK.limiterRpm * 0.015) * 100), STOCK.limiterRpm < 1000 ? 10 : 100, (x) => k(x));
    add(row(EVT ? 'Speed limit' : 'Limiter', EVT ? 'Unlimited: the controller never fades the torque' : 'Unlimited: no fuel cut at all — in manual (or M mode) the engine revs until its own friction and windage stop it',
      seg([[false, 'On'], [true, 'Unlimited']], !!tune.nolimit, (v) => { tune.nolimit = v; applyTune(); })));
    // a sky-high limiter only matters if the engine makes power up there: one click moves the powerband peak up to it
    const matchBtn = el('<button class="btn">Match cam to limiter</button>');
    matchBtn.addEventListener('click', () => {
      // powerband peak just under the limiter, and the final drive scaled with it so each gear still covers the
      // same road speeds (a 30,000 rpm engine on stock gearing would bog in every gear)
      const st = clamp(Math.round(0.93 * tune.limiter / peakRpm(1) * 20) / 20, 0.7, 5);
      tune.stretch = st; tune.finalAuto = +(STOCK.autoFinal * st).toFixed(2); tune.finalManual = +(STOCK.manualFinal * st).toFixed(2);
      applyTune(); saveS(); renderMenu();
    });
    const matchWrap = el('<div class="simwrap"></div>'); matchWrap.appendChild(matchBtn);
    matchWrap.appendChild(el('<span class="simout">' + (EVT ? 'Moves the base speed up to suit the speed limit and gears the car to match, so the motor really pulls up there'
      : 'Moves the powerband peak to just under the limiter and gears the car to suit, so the engine really pulls (and the automatic really revs) up there') + '</span>'));
    add(matchWrap);
    }
    if (!EVT) T('idle', 'Idle speed', 'Higher idle = lumpier, choppier cam sound', 500, 2000, 10, (x) => k(x));
    if (!JET) T('inertia', EVT ? 'Rotor inertia' : 'Flywheel / rotating mass', 'Lighter revs faster (and bogs easier)', 0.3, 2, 0.05, (x) => x.toFixed(2) + '×');
    if (!EVT) {
      T('nos', 'Nitrous shot', 'Extra horsepower while it sprays: at full throttle, above 1,500 rpm, in gear (traction control still has the last word)', 0, 1000, 25, (x) => x ? '+' + x + ' hp' : 'off');
      add(row('Nitrous fires', 'Armed: the shot goes in whenever you floor it (a wide-open-throttle switch, like a real kit - works with any wheel) · On the button: only while N or a mapped wheel button is held',
        seg([['wot', 'Armed — floor it'], ['hold', 'On the button']], tune.nosArm === 'hold' ? 'hold' : 'wot', (v) => { tune.nosArm = v; })));
    }
    if (!JET) sect('Drivetrain');
    if (JET) { /* (nothing drives the wheels) */ } else if (veh.transType === 'auto') {
      T('finalAuto', EVT ? 'Reduction gear' : 'Final drive ratio', 'Higher = harder launch, lower top speed (stock ' + STOCK.autoFinal + ')', Math.min(1.8, +(STOCK.autoFinal * 0.6).toFixed(2)), 25, 0.01, (x) => x.toFixed(2));
      if (!EVT) T('shiftTime', 'Shift speed', 'How long each automatic upshift takes at full throttle', 0.05, 0.5, 0.01, (x) => Math.round(x * 1000) + ' ms');
    } else T('finalManual', 'Final drive ratio', 'Higher = harder launch, lower top speed (stock ' + STOCK.manualFinal + ')', Math.min(1.8, +(STOCK.manualFinal * 0.6).toFixed(2)), 25, 0.01, (x) => x.toFixed(2));
    if (!EVT) T('launch', 'Launch / TransBrake rpm', 'Where the engine is held while you hold SPACE at a stop', 1000, 9000, 100, (x) => k(x));
    if (STOCK.govSpeed) add(row('Top speed governor', 'The Demon 170 is limited to 149 mph on its drag radials', seg([[true, 'On'], [false, 'Removed']], tune.gov, (v) => { tune.gov = v; applyTune(); })));
    sect('Handling');
    T('mass', 'Weight', 'Springs and dampers are rescaled so it still rides right', STOCK.mass < 20 ? +(STOCK.mass * 0.6).toFixed(1) : Math.min(600, Math.round(STOCK.mass * 0.1) * 5), STOCK.mass < 20 ? +(STOCK.mass * 3).toFixed(1) : Math.max(STOCK.mass < 600 ? 1200 : 3200, Math.round(STOCK.mass * 1.6)), STOCK.mass < 20 ? 0.05 : STOCK.mass < 600 ? 1 : 5, (x) => k(x * 2.20462) + ' lb');
    T('grip', 'Tyre grip', 'Multiplies every tyre, on every surface', 0.4, 2.5, 0.05, (x) => Math.round(x * 100) + '%');
    if (!HOVER) add(row('Tyre temperature', 'Perfect: every tyre held in the middle of its working window - full grip from the first metre, never cold, never overheated',
      seg([[false, 'Real'], [true, 'Always perfect']], !!tune.tyreTemp, (v) => { tune.tyreTemp = v; applyTune(); })));
    T('downforce', 'Downforce', 'Pounds of downforce at 150 mph (grows with speed²)', 0, 3000, 50, (x) => x ? k(x) + ' lb' : 'none');
    T('drag', 'Aero drag', 'Lower = higher top speed', 0.3, 2, 0.05, (x) => Math.round(x * 100) + '%');
    T('brakes', 'Brake power', '', 0.3, 3, 0.05, (x) => Math.round(x * 100) + '%');
    T('stiff', 'Suspension stiffness', 'Springs, dampers and anti-roll bars together', 0.5, 2.5, 0.05, (x) => Math.round(x * 100) + '%');
    T('steer', 'Steering lock', '', 0.6, 1.6, 0.05, (x) => Math.round(x * 100) + '%');
    sect('Just for fun');
    T('gravity', 'Gravity', 'Earth = 1 g, Moon = 0.17 g, Jupiter = 2.5 g', 0.1, 2.5, 0.01, (x) => x.toFixed(2) + ' g');
    if (!EVT) T('pops', 'Pops & bangs', 'Overrun crackles and backfire flames', 0, 6, 0.25, (x) => x ? x.toFixed(2) + '×' : 'off');
    T('whine', JET ? 'Turbine whine' : EVT ? 'Motor whine' : STOCK.turbo ? 'Turbo sound' : 'Supercharger whine', '', 0, 3, 0.05, (x) => Math.round(x * 100) + '%');
    T('smoke', 'Tyre smoke', '', 0, 4, 0.1, (x) => Math.round(x * 100) + '%');
    if (!groups.some((g) => g[0] === tuneSec)) tuneSec = groups[0][0];
    const pages = seg(groups.map((g) => [g[0], g[0]]), tuneSec, (v) => { tuneSec = v; }); pages.classList.add('pages'); put(pages);
    for (const n of groups.find((g) => g[0] === tuneSec)[1]) put(n);
  }
  function peakRpm(stretch) {
    let best = 0, at = 0;
    const end = STOCK.torqueCurve[STOCK.torqueCurve.length - 1][0] * stretch;   // within the designed powerband
    for (let r = Math.min(800, end / 5); r <= end; r += Math.min(50, end / 60)) { const hp = VEH.curveAt(STOCK.torqueCurve, r / stretch) * r; if (hp > best) { best = hp; at = r; } }
    return at;
  }
  function renderMenu() {
    // (online, in someone else's room: the car buttons are the host's to press)
    $('carPick').classList.toggle('locked', carLocked(true));
    if (!G.menu) return;
    const tabs = $('tabs'); tabs.innerHTML = '';
    for (const t of TABS) { const b = el(`<button class="${t === curTab ? 'on' : ''}">${t}</button>`); b.addEventListener('click', () => { curTab = t; renderMenu(); }); tabs.appendChild(b); }
    const body = $('tabbody'), at = shownTab === curTab ? body.scrollTop : 0, ae = document.activeElement, typing = ae && body.contains(ae) && ae.tagName === 'INPUT' && ae.type === 'text' ? [ae.placeholder, ae.value, ae.selectionStart] : null;
    body.innerHTML = '';
    let add = (n) => body.appendChild(n);
    renderRoomBar(); renderPlayBar(); markCars();
    renderTab(add);
    shownTab = curTab; body.scrollTop = at;
    // (rebuilt while you were typing in it: carry on where you were)
    if (typing) { const x = [...body.querySelectorAll('input[type=text]')].find((q) => q.placeholder === typing[0]); if (x) { x.value = typing[1]; x.focus(); x.setSelectionRange(typing[2], typing[2]); } }
    NAV.check(); NAV.hints();
  }
  // rows into sections under their headings: where each goes is by its name (what only tells you something goes in the last)
  function sections(put, order, of) {
    const box = new Map(order.map(([k]) => [k, []]));
    return { add: (n) => box.get(of(n)).push(n), done: () => { for (const [k, title, fold] of order) { const l = box.get(k); if (!l.length) continue;
      if (fold) { const d = el(`<details><summary>${title}</summary></details>`); for (const n of l) d.appendChild(n); put(d); }
      else { if (title) put(el(`<div class="sect">${title}</div>`)); for (const n of l) put(n); } } } };
  }
  const rowName = (n) => { const l = n.querySelector('label'); return l ? l.textContent : ''; };
  function renderTab(put) {
    let add = put;
    if (curTab === 'Play') renderPlay(put);
    else if (curTab === 'Car') {
      const P = plan(), pc = plannedCar(), m = MORE_CARS.find((x) => x.id === pc.id), here = pc.id === S.car, locked = carLocked(true);
      const SC = sections(put, [['ver', ''], ['tyres', 'Tyres & wheels'], ['gear', 'Gearbox'], ['aids', 'Driving aids'], ['look', 'Paint'], ['info', 'About this vehicle and how to drive it', true]], (n) => {
        const t = rowName(n);
        return /^(Vehicle|Version|Engine|Class|Power|Fuel|Online)/.test(t) || (CC && CCD.toggle && t === CCD.toggle.label) ? 'ver' : /tyres|Tyres|Drag wheels|Sand paddles|Off-road package/.test(t) ? 'tyres' : /^(Transmission|Manual clutch)/.test(t) ? 'gear'
          : t === 'Paint' ? 'look' : /^(Drive mode|Traction control|ABS|Air assist|Rear steering|Freestyle)/.test(t) ? 'aids' : 'info';
      });
      add = SC.add;
      const tb = el('<button class="btn small ghost">Tune it</button>'); tb.addEventListener('click', () => { curTab = 'Tune'; renderMenu(); });
      if (!locked) add(row('Vehicle', '<b>' + esc(plannedLabel()) + '</b>' + (here ? ' · ' + (CARDEF.hp ? '~' + Math.round(CARDEF.hp * (tune.power || 1)).toLocaleString() + ' hp · ' : '') + Math.round(tune.mass * 2.20462).toLocaleString() + ' lb' + (inRoom() ? ' · everyone in the room drives it' : '')
        : ' · picked, not loaded yet'), here ? tb : el('<span></span>')));
      if (!locked && m && m.options) add(row(m.optLabel || 'Version', (m.options.find((o) => o[0] === pc.opt) || [])[2] || 'Each one keeps its own tune', seg(m.options.map((o) => [o[0], o[1]]), pc.opt, (v) => stageCar(pc.id, v))));
      if (!here) { SC.done(); put(el('<div class="note">Its tyres, paint and driving aids are here once it\'s loaded: use the button at the bottom. You can pick a map on the Play tab first, and load both together.</div>')); return; }
      if (carLocked(true)) add(row('<span style="color:#7fb4ff">Online: the host\'s car</span>', 'Everyone drives what the host picked, set up their way. Paint, driving aids and controls are still yours, and your own car comes back when you leave the room', el('<span></span>')));
      if (DEMON) {
        add(row('Fuel', 'E85: 1,025 hp / 945 lb-ft (calibrated to the NHRA 8.91 s @ 151 mph pass) · 91-octane E10: 900 hp / 810 lb-ft (restarts)',
          seg([['e85', 'E85 — 1,025 hp'], ['e10', '91 octane — 900 hp']], P.fuel || S.fuel, (v) => { if (carLocked()) return; P.fuel = v === S.fuel ? null : v; })));
        add(row('TransBrake 2.0', 'Hold SPACE (handbrake button) at the line, floor it, release SPACE to launch. 8HP90 auto · MT ET Street R 315/50R17 drag radials · governed to 149 mph', el('<span></span>')));
      }
      if (PULLER) {
        add(row('Modified pulling tractor', '3.6 t · ' + CARDEF.hp.toLocaleString() + ' hp · 30.5L-32 cut pulling tyres · slider clutch + 3-speed planetary · spool · no suspension, no ABS / ESC. Hold SPACE on the line, floor it, let go to dump the clutch.', el('<span></span>')));
        add(row('Weight bar', 'On dirt, gravel or a prepped strip it stands up on its weight bar (the front wheels in the air — you can\'t steer). Lift off to set it down. On pavement the pulling tyres just spin.', el('<span></span>')));
        add(row('Staying straight', 'Traction control on Track (the default) keeps the tyres hooked so it stays straight at speed. Off is the real thing: floor it in a turn on pavement and it swaps ends.', el('<span></span>')));
      }
      if (DRAGSTER) {
        add(row(CARDEF.name, FUNNY
          ? 'The Top Fuel engine ahead of the driver under a one-piece carbon flip-top body · 125 in wheelbase, 2,600 lb · 6-disc slipper clutch into a 3.20 rear end · wheelie bars (it stands up on the hit) · rear brakes + two chutes · races to 1,000 ft'
          : NITRO ? '500 ci HEMI on 90 % nitromethane, 14-71 blower at 58 psi, ~11,000 hp · no gearbox: 6-disc slipper clutch into a 3.20 rear end · 36x17.5 slicks · 2,330 lb · rear brakes + two chutes · races to 1,000 ft'
          : '526 ci blown methanol HEMI, ~3,900 hp · 5-disc clutch into a 2-speed planetary box · 34.5x17 slicks · 2,050 lb · rear brakes + two chutes · races the full ¼ mile', el('<span></span>')));
        add(row('Making a pass', 'Burnout: hold B and floor it — no front brakes, so it rolls forward spinning its wet slicks (that\'s the heat they need). Back up (X / reverse, it creeps). Stage, hold SPACE (clutch pedal in) and floor it, let go of SPACE on green. The clutch slips by design — the engine sits near 7,000 rpm and climbs as the clutch locks up. Lift at the finish; the chutes pop by themselves (F pulls them).', el('<span></span>')));
        add(row('Staying straight', 'Traction control on Track (the default) plays crew chief: it backs off the clutch and timing when the slicks start to spin. Off is the real thing — on plain asphalt it goes up in smoke and swaps ends.', el('<span></span>')));
      }
      if (KART) {
        add(row(CARDEF.name, CARDEF.cls === 'sc' ? '998 cc supercharged inline-four (H2-type centrifugal blower, ~20 psi), ~200 hp at 11,000, 14,000 limiter · 6-speed dog box with a quickshifter · auto clutch · wheelie bar · brakes on all four wheels · 245 kg with the driver · slicks · starts on Track traction control'
          : CARDEF.cls === 'kz' ? '125 cc 2-stroke single, ~48 hp at 13,500, 14,500 limiter · 6-speed sequential · brakes on all four wheels · 175 kg with the driver · slicks'
          : CARDEF.cls === 'tag' ? 'Water-cooled 125 cc 2-stroke single, ~30 hp at 13,000, 19.5 Nm, 16,000 limiter · centrifugal clutch straight to the axle · rear brake only · 158 kg with the driver · slicks'
          : '390 cc 4-stroke single, ~13 hp, governed · centrifugal clutch · one rear disc · hard long-life tyres · 235 kg with the driver', el('<span></span>')));
        add(row('Driving a kart', 'No suspension, no differential: the tyres and the flexing frame do everything. Brake in a straight line (the rear-braked karts lock up easily), turn in smoothly and carry the speed - scrubbing the fronts or sliding the rear costs time. Slicks need a lap to warm up.', el('<span></span>')));
      }
      if (MOWER) {
        add(row(CARDEF.name, CARDEF.cls === 'rec' ? '999 cc superbike inline-four, ~189 hp at 13,000, 116 Nm · 6-speed with a quickshifter · 18x7.5-10 racing slicks on 10 in wheels · short-travel suspension · ~225 kg with the rider · starts on Track traction control'
          : CARDEF.cls === 'fx' ? '459 cc OHV single built on pump gas, ~34 hp at 7,400 · centrifugal clutch, 3-speed box, chain to a solid axle · go-kart dirt tyres · no suspension, pinned front axle · hydraulic brakes · 205 kg with the driver'
            : 'Garden tractor, stamped-steel frame · 810 cc OHV V-twin built inside, ~38 hp at 6,000 · the mower\'s 5-speed transaxle re-geared · foot clutch (worked for you) · turf tyres · no suspension · 265 kg with the driver', el('<span></span>')));
        add(row('Driving a racing mower', 'No suspension: the soft tyres and the seat are it. The driver sits high on a narrow track - on level ground the tyres slide before it tips, but a side slope or a bump taken sideways can put it over. Turn in smoothly, lift to tighten the line, and lean on the throttle out of the turn. Real races run on grass and dirt ovals.', el('<span></span>')));
      }
      if (CC) add(row(CARDEF.name, CCD.info, el('<span></span>')));
      if (CC && CCD.tyreOpts) add(row('Tyres', CCD.tyreNote, seg(CCD.tyreOpts.map((t) => [t[0], t[1]]), ccTyre() ? ccTyre()[0] : CCD.tyreOpts[0][0], (v) => {
        if (carLocked()) return;
        S.ccTyre = Object.assign({}, S.ccTyre, { [S.car]: v }); applyVehicleSettings();
      })));
      if (CC && CCD.toggle) add(row(CCD.toggle.label, CCD.toggle.note,
        seg([[true, CCD.toggle.on], [false, CCD.toggle.off]], P.tog ? P.tog.val : S[CCD.toggle.key] !== false, (v) => { if (carLocked()) return; P.tog = v === (S[CCD.toggle.key] !== false) ? null : { key: CCD.toggle.key, val: v }; })));
      if (MONSTER) {
        if (!CC) add(row('Monster truck', '12,000 lb · supercharged 540 ci methanol big-block, ~1,500 hp · 2-speed race automatic · locked transfer case, planetary axles with lockers - all four wheels always driven · 66x43.00-25 hand-cut tyres · 30 in of travel · no traction control, no ABS', el('<span></span>')));
        add(row('Rear steering (G)', 'OPPOSITE: the back wheels turn against the front ones, for the tightest turns - less of it the faster you go · CRAB: they follow the fronts, so it slides sideways · MANUAL: the real thing - hold , or . to swing them, they stay where you leave them · FRONT: rears locked straight',
          seg([['auto', 'Opposite'], ['crab', 'Crab'], ['manual', 'Manual'], ['front', 'Front only']], S.rsMode, (v) => { S.rsMode = v; G.rearMan = 0; })));
        if (CC) add(row('In the air', 'Nothing drives the tyres, so the GAS does nothing to them in the air - the jet pushes along the truck as it flies; stab the BRAKE and the stopping tyres pitch it nose down. Land on the down slopes.', el('<span></span>')));
        else add(row('In the air', 'The tyres weigh 645 lb each: spin them up with the GAS and the truck rocks back (nose up); stab the BRAKE and it pitches nose down. Lift off the gas to fly level. Land on the down slopes.', el('<span></span>')));
        add(row('Air assist', 'On: like a seasoned driver’s feet plus a spotter - it looks ahead to the slope you’ll land on, eases off the gas (or brake) before the truck rotates past it, catches a nose that’s way off, gently levels the truck in pitch and roll while it flies, and feathers the gas as you touch down (spinning rears would kick it over backwards). Holding the gas over a jump no longer flips it; a truck that rolled over on a ramp’s edge before it took off is still a crash. Off: all yours - backflips, front flips and crashes',
          seg([[true, 'On'], [false, 'Off (do your own flips)']], S.airAssist !== false, (v) => { S.airAssist = v; })));
      }
      if (FREESTYLE) {
        const clr = el('<button class="btn small ghost">New run (score to 0)</button>');
        clr.addEventListener('click', () => { FS.score = 0; FS.best = 0; FS.last = ''; arenaScreen(true); hud.toast('Freestyle score reset'); });
        add(row('Freestyle', RAMPSMAP ? 'Big air, flips, wheelies, nose wheelies and donuts all score' : 'Big air, flips, wheelies, nose wheelies, donuts and crushed cars all score on the big screens · the junk cars are replaced once they\'re all flat', clr));
      }
      if (DRAGPAK) {
        add(row('Mopar Drag Pak (race car)', 'Supercharged 354 HEMI · race 3-speed auto, non-lockup converter · spool · wheelie bars · no ABS / ESC. Hold SPACE on the line (TransBrake), floor it, release SPACE to launch.', el('<span></span>')));
        if (!OFFROAD() && !SANDW()) add(row('Rear tyres', 'Slicks: fatter footprint, more grip (~7.5 s) · Radials: the 9-inch tyre NHRA Factory Stock requires (~7.7 s) · both need heat', seg([['etdrag', 'MT ET Drag 29.5x10.5 slicks'], ['etdragpro', 'MT ET Drag Pro 30x9 radials']], S.dpRear || 'etdrag', (v) => { if (carLocked()) return; S.dpRear = v; applyVehicleSettings(); })));
        add(row('Parachute', 'F (or map a wheel button) pulls the 10 ft chute above ~10 mph · it deploys by itself past the drag-strip finish line · press again when stopped to repack', el('<span></span>')));
      }
      if (!FIXED) add(row('Transmission', 'TorqueFlite 8HP90 8-speed automatic with paddles, or Tremec TR-6060 6-speed manual', seg([['auto', '8-speed auto'], ['manual', '6-speed manual']], S.trans, (v) => { if (carLocked()) return; S.trans = v; applyVehicleSettings(); })));
      if (!FIXED) add(row('Manual clutch', input.hasClutchPedal ? 'Use your clutch pedal (can stall!) or let the car work the clutch for you' : 'Map a clutch pedal in Controls → Wheel setup to use it', seg([[false, 'Auto-clutch'], [true, 'Clutch pedal']], S.clutchPedal, (v) => { S.clutchPedal = v; })));
      if (seatTyres && !SEAT) add(row('Best tyres for the course: ' + esc(VEH.TIRES[seatTyres.rear].short || VEH.TIRES[seatTyres.rear].name), 'Fitted for this race. Pick others below if you\'d rather have them, until the next one', el('<span></span>')));
      if (VEH.DRAG_OK(S.car)) add(row('Drag wheels', 'Fat slicks on polished beadlock wheels at the back, skinny front runners up front, in this vehicle\'s own size: a lot more grip off the line and a bit more in the corners, '
        + 'best once they\'re warm (do a burnout: hold B) · on dirt, grass and gravel they skate. They take the place of the off-road tyres',
        seg([[false, 'Off'], [true, 'Drag wheels']], DRAGW(), (v) => {
          if (carLocked()) return;
          S.offroad = Object.assign({}, S.offroad, { [S.car]: v ? 'drag' : false }); applyVehicleSettings();
        })));
      if (VEH.SAND_OK(S.car)) add(row('Sand paddles', 'Rubber scoops across a smooth tyre on the wheels that drive it' + (carSpec.awd || carSpec.fwd ? '' : ', ribbed ones up front to steer') + ', in this vehicle\'s own size: a huge bite in sand, and it floats over it instead of digging in · next to no grip on pavement',
        seg([[false, 'Off'], [true, 'Sand paddles']], SANDW(), (v) => {
          if (carLocked()) return;
          S.offroad = Object.assign({}, S.offroad, { [S.car]: v ? 'sand' : false }); applyVehicleSettings();
        })));
      if (roadPkg()) add(row('Road tyres', CARDEF.wish && S.car !== 'raptor' ? 'A plain grooved street tyre on road wheels, in place of what it comes on: no warming up, and a bit less hopeless on grass and dirt · no more grip on tarmac than it has already, and mostly a little less' : 'A flat, grooved tread on road wheels, in place of its dirt tyres: a lot more grip on tarmac, and very little anywhere else',
        seg([[false, 'Off'], [true, 'Road tyres']], ROADW(), (v) => {
          if (carLocked()) return;
          S.offroad = Object.assign({}, S.offroad, { [S.car]: v ? 'road' : false }); applyVehicleSettings();
        })));
      if (S.car === 'buggy') add(row('Tyres', 'Buggy tyres: a narrow bias front, a fat street-tread rear · Sand paddles: rubber scoops across a smooth rear carcass and ribbed fronts - made for the dunes: '
        + 'huge bite in sand (and dirt and mud), they float over it, next to none on pavement · Off-road knobbies: 27 in fronts, 31 in rears - they bite in dirt, gravel, grass and mud and hold their own in sand, less grip on pavement',
        seg([[false, 'Buggy tyres'], [true, 'Sand paddles'], ['knobby', 'Off-road knobbies']], DRAGW() || ROADW() ? 'drag' : (S.offroad && S.offroad.buggy) || false, (v) => {
          if (carLocked()) return;
          S.offroad = Object.assign({}, S.offroad, { buggy: v }); applyVehicleSettings();
        })));
      else if (S.car === 'atv') add(row('Tyres', 'As it comes: knobbies, or the drag quad\'s slicks · Sand paddles: ' + PKG_UI[2] + ' · Off-road knobbies: square knobs front and back, for dirt, grass and gravel - what the drag quad wants off the pavement',
        seg([[false, 'As it comes'], [true, 'Sand paddles'], ['knobby', 'Off-road knobbies']], DRAGW() || ROADW() ? 'drag' : (S.offroad && S.offroad.atv) || false, (v) => {
          if (carLocked()) return;
          S.offroad = Object.assign({}, S.offroad, { atv: v }); applyVehicleSettings();
        })));
      else if (S.car === 'dragster') add(row('Tyres', 'Slicks: for the strip · Sand paddles: ' + PKG_UI[2] + ' · Dirt knobbies: square knobs across the same big tyre, for dirt, grass and gravel - less shove than the paddles, but it holds the road round a corner',
        seg([[false, 'Slicks'], [true, 'Sand paddles'], ['knobby', 'Dirt knobbies']], DRAGW() || ROADW() ? 'drag' : (S.offroad && S.offroad.dragster) || false, (v) => {
          if (carLocked()) return;
          S.offroad = Object.assign({}, S.offroad, { dragster: v }); applyVehicleSettings();
        })));
      else if (S.car === 'trophy') add(row('Tyres', 'Desert tyres: 39 in, interlocking blocks - made for the rough stuff at speed · Sand paddles: 39 in paddles on the back, ribbed fronts - '
        + 'the dune buggy\'s sand tyres in the truck\'s size: huge bite in sand (and dirt and mud), they float over it, next to none on pavement · Mud-terrains: 40 in, open lugs for mud and grass',
        seg([[false, 'Desert tyres'], ['paddle', 'Sand paddles'], [true, '40 in mud-terrains']], DRAGW() || ROADW() ? 'drag' : (S.offroad && S.offroad.trophy) || false, (v) => {
          if (carLocked()) return;
          S.offroad = Object.assign({}, S.offroad, { trophy: v }); applyVehicleSettings();
        })));
      else if (!(CC && CCD.noPkg)) add(row('Off-road package', PKG_UI[2], seg([[false, 'Off'], [true, PKG_UI[1]]], OFFROAD(), (v) => {
        if (carLocked()) return;
        S.offroad = Object.assign({}, S.offroad, { [S.car]: v }); applyVehicleSettings();
      })));
      if (!FIXED && !OFFROAD() && !DRAGW() && !SANDW()) add(row('Rear tyres', 'Drag radials: huge launch grip once warm (do a burnout!), soft sidewall, less cornering grip, slick when cold', seg([['street', 'Pirelli P Zero 275/40ZR20'], ['drag', 'Nitto NT555R II 315/35R20 drag radials']], S.rearTire, (v) => { if (carLocked()) return; S.rearTire = v; applyVehicleSettings(); })));
      if (veh.transType === 'auto' && veh.nGears > 1) add(row('Shifting', 'Automatic: the bumpers, paddles or E / Q change the drive mode as you drive · Manual: they shift the gears, and the drive mode is only changed here', seg([['auto', 'Automatic'], ['manual', 'Manual']], S.shift, (v) => { S.shift = v; saveS(); })));
      add(row(DRAGPAK || PULLER || DRAGSTER || MONSTER ? 'Traction control' + (DRAGPAK ? ' (Holley EFI)' : DRAGSTER ? ' (clutch management)' : '') : 'Drive mode (ESC / traction)', DRAGPAK ? 'Timing-based wheel-speed traction management — Street: most intervention · Track: least · Off: all on you (no ESC on a race car)' : 'Street: full nannies · Sport: some slip · Track: TC only, ESC off · Off: everything off', seg(TC_NAMES.map((n, i) => [i, n]), S.tcMode, (v) => { S.tcMode = v; applyVehicleSettings(); })));
      if (!sp.noABS) add(row('ABS', '', seg([[true, 'On'], [false, 'Off']], S.abs, (v) => { S.abs = v; applyVehicleSettings(); })));
      const sw = el('<div class="swatches"></div>');
      for (const [name, hex] of Object.entries(CAR.PAINTS)) {
        const b = el(`<div class="sw ${name === S.paint ? 'on' : ''}" title="${name}" style="background:#${hex.toString(16).padStart(6, '0')}"></div>`);
        b.addEventListener('click', () => { S.paint = name; ownDrop(); car.setPaint(name); saveS(); renderMenu(); netProfileSync(); });
        sw.appendChild(b);
      }
      add(row('Paint', S.paint, sw));
      SC.done();
    } else if (curTab === 'Tune') {
      renderFun(add);
    } else if (curTab === 'Controls') {
      renderControls(add);
    } else if (curTab === 'Display') {
      const SC = sections(put, [['view', 'View'], ['hud', 'On screen'], ['gfx', 'Graphics'], ['time', 'Timers']], (n) => { const t = rowName(n);
        return /^(View$|Cockpit field|Chase field|Seat)/.test(t) ? 'view' : /^(HUD|Game log|Units|Pedal|Gauges|Tyre smoke)/.test(t) ? 'hud' : /imers/.test(t) ? 'time' : 'gfx'; });
      add = SC.add;
      add(row('View', 'Also: C, or your controller\'s camera button', seg(VIEW_NAMES.map((n, i) => [i, n]), cam.mode, (v) => { cam.mode = v; S.camMode = v; cam.init = false; })));
      add(row('Units', '', seg([['mph', 'MPH'], ['kmh', 'KM/H']], S.units, (v) => { S.units = v; hud.units = v; })));
      add(row('0-60 / ¼-mile timers', '1-ft rollout is how magazines & the NHRA time runs (their 0-60 figures use it)',
        seg([[true, '1-ft rollout'], [false, 'From standstill']], S.rollout, (v) => { S.rollout = v; perf.rollout = v; })));
      const clr = el('<button class="btn small ghost">Clear best times</button>');
      clr.addEventListener('click', () => { perf.clearBest(); hud.toast('Best times cleared'); });
      add(row('Best times (timers)', 'Stop fully, then launch: 0-60, 0-100, ¼ mile and 60-0 braking are timed by themselves', clr));
      add(row('View distance', '', slider(900, 2600, 100, S.viewDist, (v) => dist(v), (v) => { S.viewDist = v; world.setQuality({ viewDist: v }); })));
      add(row('Tree density', 'Applies to newly loaded areas', slider(0.2, 1, 0.1, S.treeDensity, (v) => Math.round(v * 100) + '%', (v) => { S.treeDensity = v; world.setQuality({ treeDensity: v }); world.rebuildAll(); })));
      add(row('Shadows', 'Soft: sharp where a shadow touches what casts it, softer the further away that is. Sharp = faster',
        seg([['soft', 'Soft'], ['sharp', 'Sharp'], ['off', 'Off']], !S.shadows ? 'off' : S.softShadows === false ? 'sharp' : 'soft', (v) => { S.shadows = v !== 'off'; if (S.shadows) S.softShadows = v === 'soft'; world.setQuality({ shadows: S.shadows, soft: S.softShadows }); })));
      add(row('Subsurface scattering', 'Sunlight comes through leaves, cactus, flags and skin: trees glow at the edges with the sun behind them',
        seg([[true, 'On'], [false, 'Off']], S.sss !== false, (v) => { S.sss = v; world.setQuality({ sss: v }); })));
      add(row('Bloom', 'Headlights, brake lights, flames and the sun glow. Off = faster',
        seg([[true, 'On'], [false, 'Off']], S.bloom !== false, (v) => { S.bloom = v; POST.on = v; })));
      add(row('Motion blur', 'The road and scenery streak past at speed; the vehicles stay sharp. Off = faster',
        seg([[true, 'On'], [false, 'Off']], S.motionBlur !== false, (v) => { S.motionBlur = v; sunFx(); })));
      add(row('Sun rays & lens flare', 'Light streaming past the trees when the sun\'s in the picture, best at sunset. High: longer, finer rays and more flare. Off = faster',
        seg([['off', 'Off'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], S.rays || 'medium', (v) => { S.rays = v; sunFx(); })));
      add(row('Dirty vehicles', 'Mud and dust build up as you drive off the road, on everybody. Water washes it off; a new race starts clean',
        seg([[true, 'On'], [false, 'Off']], S.dirt !== false, (v) => { S.dirt = v; DIRT.set(v); })));
      add(row('Ambient occlusion', 'Soft shade where things crowd out the light from around them: under the car, in the wheel arches and seams, at the foot of a tree. Off = faster',
        seg([[true, 'On'], [false, 'Off']], S.ao !== false, (v) => { S.ao = v; AO.on = v; })));
      add(row('Surface detail', 'Bumps and grain in the ground, trees and rocks, and in the vehicles\' leather, rubber, plastic and metal. Off = faster',
        seg([[true, 'On'], [false, 'Off']], S.relief, (v) => { S.relief = v; world.setQuality({ relief: v }); })));
      add(row('Tyre smoke & dust', 'Small: just a few little puffs at the tyres - no big drift smoke or dirt clouds to block the view (the other players\' cars too)',
        seg([['full', 'Full'], ['small', 'Small']], S.dust || 'full', (v) => { S.dust = v; })));
      add(row('Resolution scale', 'Lower = faster', slider(0.5, 1, 0.05, S.resScale, (v) => Math.round(v * 100) + '%', (v) => { S.resScale = v; resize(); })));
      add(row('Cockpit field of view', '', slider(50, 95, 1, S.fov, (v) => v + '°', (v) => { S.fov = v; })));
      add(row('Seat height (cockpit)', 'Raise to see more of the gauges over the wheel', slider(-0.12, 0.12, 0.005, S.seatY, (v) => (v * 100).toFixed(1) + ' cm', (v) => { S.seatY = v; })));
      add(row('Seat fore / aft (cockpit)', 'Negative = closer to the wheel', slider(-0.15, 0.15, 0.005, S.seatZ, (v) => (v * 100).toFixed(1) + ' cm', (v) => { S.seatZ = v; })));
      add(row('Chase field of view', '', slider(45, 85, 1, S.chaseFov, (v) => v + '°', (v) => { S.chaseFov = v; })));
      const lg = seg([[true, 'Show'], [false, 'Hide']], !!LOG.open, (v) => { LOG.show(v); }), lc = el('<button class="btn small ghost">Copy log</button>'); lc.addEventListener('click', () => LOG.copy().then((ok) => hud.toast(ok ? 'Log copied: paste it anywhere' : 'Could not copy the log', 2))); lg.appendChild(lc);
      add(row('Game log', 'A box with errors, stutters and what caused them, and the frame rate. Also: F8 shows it, F9 marks the moment something looks wrong', lg));
      add(row('HUD', '', seg([[true, 'Show'], [false, 'Hide']], S.showHud, (v) => { S.showHud = v; $('hud').classList.toggle('hidden', !v); })));
      add(row('Pedal / steering bars', '', seg([[true, 'Show'], [false, 'Hide']], S.showInputs, (v) => { S.showInputs = v; })));
      add(row('Gauges in cockpit view', 'The real dash works — the big HUD gauge is hidden by default in the cockpit', seg([[false, 'Dash only'], [true, 'Dash + HUD']], S.cockpitHud, (v) => { S.cockpitHud = v; })));
      SC.done();
    } else if (curTab === 'Audio') {
      add(row('Master volume', '', slider(0, 1, 0.05, S.vol, (v) => Math.round(v * 100) + '%', (v) => { S.vol = v; })));
      add(row('Engine & supercharger', '', slider(0, 1.5, 0.05, S.engVol, (v) => Math.round(v * 100) + '%', (v) => { S.engVol = v; })));
      add(row('Tyres, wind & road', '', slider(0, 1.5, 0.05, S.fxVol, (v) => Math.round(v * 100) + '%', (v) => { S.fxVol = v; })));
    } else {
      add(el(`<div class="help">
<h3>Burnout (line lock)</h3><p>Stop. Hold <kbd>B</kbd> (or your mapped Line Lock button) — the front brakes lock and the rears are free. Floor the throttle. Traction control is disabled while line lock is held. Release B to launch. Warm drag radials grip far better.</p>
<h3>Rolled over?</h3><p>On its roof or its side and nearly stopped: steer left or right (keys or wheel) and it rolls back over onto its wheels, GTA style. <kbd>Backspace</kbd> also puts it back on its wheels.</p>
<h3>Rev it</h3><p>In <b>P</b>ark or <b>N</b>eutral the throttle revs the engine freely. While driving, hold <kbd>R</kbd> (or your Rev button) to put the car in neutral and rev with the pedal — let go to drop it back in gear (neutral drop = instant wheelspin).</p>
<h3>Drag launch</h3><p>Track or Sport mode, warm tyres, hold the brake, bring the throttle up, release the brake and floor it. The 0–60 / ¼-mile timers start automatically from a stop. Real Hellcat: 3.6 s / 11.8 s @ 125 mph on P Zeros.</p>
<h3>Shifting</h3><p>Automatic: the car shifts, and the bumpers, paddles or <kbd>E</kbd>/<kbd>Q</kbd> change the drive mode (Street, Sport, Track, Off). Turn on manual shifting under <b>Car</b> (or press <kbd>M</kbd>) and they shift the gears instead; the drive mode is then only changed under <b>Car</b>. To reverse, stop and hold the brake for half a second: it backs up for as long as you hold it, and the gas puts it straight back in drive. Manual: auto-clutch by default; map a clutch pedal to do it yourself.</p>
<h3>Keyboard</h3><table class="keys">
<tr><td>Throttle / brake / steer</td><td><kbd>W</kbd> <kbd>S</kbd> <kbd>A</kbd> <kbd>D</kbd> or arrows</td></tr>
<tr><td>Drive mode up / down (gears, with manual shifting on)</td><td><kbd>E</kbd> / <kbd>Q</kbd></td></tr>
<tr><td>Hold: neutral rev</td><td><kbd>R</kbd></td></tr><tr><td>Hold: line lock (burnout)</td><td><kbd>B</kbd></td></tr>
<tr><td>Handbrake</td><td><kbd>Space</kbd></td></tr><tr><td>Clutch (manual)</td><td><kbd>Z</kbd></td></tr>
<tr><td>Change view (chase / far / cockpit)</td><td><kbd>C</kbd></td></tr><tr><td>Look back</td><td><kbd>V</kbd></td></tr>
<tr><td>Drive mode Street/Sport/Track/Off</td><td><kbd>T</kbd></td></tr><tr><td>Reverse / Park</td><td><kbd>X</kbd> / <kbd>P</kbd></td></tr>
<tr><td>Auto ↔ manual shifting (D/M)</td><td><kbd>M</kbd></td></tr><tr><td>Engine start/stop</td><td><kbd>I</kbd></td></tr>
<tr><td>Horn / headlights</td><td><kbd>H</kbd> / <kbd>L</kbd></td></tr><tr><td>Monster truck rear steer: mode / manual</td><td><kbd>G</kbd> / <kbd>,</kbd> <kbd>.</kbd></td></tr><tr><td>Parachute (Drag Pak, dragsters)</td><td><kbd>F</kbd></td></tr><tr><td>Nitrous (set a shot in Esc → Tune)</td><td><kbd>N</kbd></td></tr><tr><td>Reset to road</td><td><kbd>Backspace</kbd></td></tr>
<tr><td>Menu</td><td><kbd>Esc</kbd> (then arrows, <kbd>Enter</kbd>, <kbd>Q</kbd> <kbd>E</kbd> for the tabs)</td></tr><tr><td>Orbit camera / zoom</td><td>drag mouse / wheel</td></tr></table>
<h3>Controller</h3><table class="keys">
<tr><td>Throttle / brake / steer</td><td><kbd>RT</kbd> <kbd>LT</kbd> left stick</td></tr><tr><td>Drive mode up / down (gears, with manual shifting on)</td><td><kbd>RB</kbd> / <kbd>LB</kbd></td></tr>
<tr><td>Handbrake / hold: neutral rev / hold: line lock</td><td><kbd>A</kbd> / <kbd>B</kbd> / <kbd>X</kbd></td></tr><tr><td>Change view / look back</td><td><kbd>Y</kbd> / D-pad down</td></tr>
<tr><td>Reverse / engine / headlights</td><td>D-pad left / right / up</td></tr><tr><td>Horn / drive mode</td><td>press the left / right stick</td></tr><tr><td>Menu / reset car</td><td><kbd>Start</kbd> / <kbd>Back</kbd></td></tr>
<tr><td>In the menus</td><td>D-pad or left stick to move, <kbd>A</kbd> select, <kbd>B</kbd> back, <kbd>LB</kbd> <kbd>RB</kbd> tabs, <kbd>X</kbd> the big button, <kbd>Y</kbd> slider back to stock, right stick scrolls</td></tr></table>
<h3>PXN V3 Pro</h3><p>Set the wheel to PC mode. In X-input mode it works out of the box (wheel = steering, RT/LT = pedals, RB/LB = paddles). In D-input mode, or to use the clutch pedal / shifter / MODE button, open <b>Controls → Run wheel setup</b> and follow the prompts. The V3 Pro turns 180°, so steering is speed-sensitive by default — adjust it in Controls. Rumble uses the wheel's vibration motors when the browser supports it.</p>
</div>`));
    }
  }
  let monitorTimer = null;
  function renderControls(add) {
    const pads = input.pads();
    const prof = input.activeProfile();
    const devs = pads.length ? pads.map((p) => `${p.id} <span style="color:#9aa0a8">(${p.mapping || 'non-standard'})</span>`).join('<br>') : 'No wheel / gamepad seen yet — press a button on it.';
    add(row('Detected devices', devs, el('<span></span>')));
    add(row('Active mapping', prof ? (prof.auto ? 'Automatic (standard / X-input layout)' : 'Custom (from wheel setup)') : 'None', el('<span></span>')));
    const wz = el('<div style="display:flex;gap:8px"></div>');
    const b1 = el('<button class="btn small">Run wheel setup</button>'); b1.addEventListener('click', () => startWizard());
    const b2 = el('<button class="btn small ghost">Clear custom mapping</button>'); b2.addEventListener('click', () => { delete input.bindings.custom; input.saveBindings(); renderMenu(); });
    wz.appendChild(b1); wz.appendChild(b2);
    add(row('Wheel setup wizard', 'Detects your steering axis, pedals, paddles and buttons (e.g. MODE for the camera)', wz));
    const mon = el(`<div><div id="monitor">
      <span>Steering</span><div class="mbar center"><i id="mS"></i></div><span id="mSv"></span>
      <span>Throttle</span><div class="mbar"><i id="mT"></i></div><span id="mTv"></span>
      <span>Brake</span><div class="mbar"><i id="mB"></i></div><span id="mBv"></span>
      <span>Clutch</span><div class="mbar"><i id="mC"></i></div><span id="mCv"></span>
      <span>Buttons</span><span id="mBtn" style="grid-column: span 2; color:#9aa0a8">—</span></div></div>`);
    add(row('Live input', 'Raw values after calibration', mon));
    clearInterval(monitorTimer);
    monitorTimer = setInterval(() => {
      if (!G.menu || curTab !== 'Controls') { clearInterval(monitorTimer); return; }
      const r = input.raw, st = input.state;
      const set = (id, v, center) => { const e = $(id); if (!e) return; if (center) e.style.left = (50 + v * 50) + '%'; else e.style.width = (v * 100) + '%'; };
      set('mS', input.source === 'wheel' ? r.steer : st.steer, true); set('mT', st.throttle); set('mB', st.brake); set('mC', st.clutch);
      if ($('mSv')) { $('mSv').textContent = (input.source === 'wheel' ? r.steer : st.steer).toFixed(2); $('mTv').textContent = st.throttle.toFixed(2); $('mBv').textContent = st.brake.toFixed(2); $('mCv').textContent = st.clutch.toFixed(2); }
      const held = [];
      for (const p of input.pads()) p.buttons.forEach((b, i) => { if ((b.value || 0) > 0.5 || b.pressed) held.push('B' + i); });
      const acts = Object.entries(input.actions).filter(([, v]) => v).map(([k]) => k);
      if ($('mBtn')) $('mBtn').textContent = (held.join(' ') || '—') + (acts.length ? '  →  ' + acts.join(', ') : '');
    }, 50);
    const st = input.settings;
    const sv = (k) => (v) => { st[k] = v; };
    add(row('Speed-sensitive steering', 'Reduces lock at speed — important for a 180° wheel (0 = none, 1 = only usable angles)', slider(0, 1, 0.05, st.steerSpeedSens, (v) => v.toFixed(2), sv('steerSpeedSens'))));
    add(row('Steering linearity', '1 = linear, >1 = finer control near centre', slider(0.6, 2.2, 0.05, st.steerGamma, (v) => v.toFixed(2), sv('steerGamma'))));
    add(row('Steering range used', 'Fraction of your wheel\'s rotation that gives full lock', slider(0.4, 1, 0.05, st.steerRange, (v) => Math.round(v * 100) + '%', sv('steerRange'))));
    add(row('Steering deadzone', '', slider(0, 0.15, 0.005, st.steerDeadzone, (v) => (v * 100).toFixed(1) + '%', sv('steerDeadzone'))));
    add(row('Throttle curve', '', slider(0.6, 2.5, 0.05, st.throttleGamma, (v) => v.toFixed(2), sv('throttleGamma'))));
    add(row('Brake curve', '', slider(0.6, 2.5, 0.05, st.brakeGamma, (v) => v.toFixed(2), sv('brakeGamma'))));
    add(row('Pedal deadzone', '', slider(0, 0.2, 0.01, st.pedalDeadzone, (v) => Math.round(v * 100) + '%', sv('pedalDeadzone'))));
    add(row('Cockpit steering wheel', 'Match your physical wheel\'s rotation, or the real car\'s 2.5 turns lock-to-lock', seg([['match', 'Match my wheel'], ['real', 'Real (900°)']], S.cockpitWheel, (v) => { S.cockpitWheel = v; })));
    add(row('My wheel rotation', 'PXN V3 Pro = 180°', slider(180, 1080, 90, S.wheelDeg, (v) => v + '°', (v) => { S.wheelDeg = v; })));
    add(row('Wheel vibration (rumble)', '', seg([[true, 'On'], [false, 'Off']], st.rumble, (v) => { st.rumble = v; input.saveSettings(); })));
    add(row('Keyboard steering speed', '', slider(1, 5, 0.1, st.kbSteerSpeed, (v) => v.toFixed(1), sv('kbSteerSpeed'))));
    add(row('Keyboard countersteer assist', '', seg([[true, 'On'], [false, 'Off']], st.kbCountersteer, (v) => { st.kbCountersteer = v; input.saveSettings(); })));
    add(row('Reverse on the brake', 'Stopped, hold the brake for half a second and it backs up; the gas puts it straight back in drive. Off: reverse is only on its own button, and the pedals stay the gas and the brake. (Automatic gearboxes)', seg([[true, 'On'], [false, 'Off']], S.arcadeReverse, (v) => { S.arcadeReverse = v; })));
  }

  // ------------------------------------------------------------------ wheel setup wizard
  const WZ = {};
  const BUTTON_STEPS = [
    ['shiftUp', 'NEXT DRIVE MODE / SHIFT UP', 'Pull the RIGHT paddle: the next drive mode, or a gear up with manual shifting on'],
    ['shiftDown', 'LAST DRIVE MODE / SHIFT DOWN', 'Pull the LEFT paddle: the drive mode before, or a gear down with manual shifting on'],
    ['camera', 'CHANGE VIEW', 'Press the button you want for the camera (e.g. MODE)'],
    ['rev', 'NEUTRAL REV (hold)', 'Button you\'ll hold to rev in neutral'],
    ['lineLock', 'LINE LOCK (hold)', 'Button you\'ll hold for burnouts'],
    ['handbrake', 'HANDBRAKE', 'Handbrake button'],
    ['pause', 'MENU', 'Button to open this menu (e.g. START / MENU)'],
    ['reset', 'RESET CAR', 'Button to put the car back on the road'],
    ['tcMode', 'DRIVE MODE', 'Cycle Street / Sport / Track / Off'],
    ['lookBack', 'LOOK BACK', ''], ['horn', 'HORN', ''], ['reverse', 'REVERSE', 'Toggle R ↔ D'],
    ['nos', 'NITROUS (hold)', 'Only with nitrous fitted, set to "On the button" (Tune tab)'], ['chute', 'PARACHUTE', 'Dragsters and land-speed cars'],
    ['engine', 'ENGINE START/STOP', ''], ['lights', 'HEADLIGHTS', ''], ['autoManual', 'AUTO ↔ MANUAL SHIFTING', ''],
    ['rearMode', 'REAR STEER MODE', 'Monster truck: cycle OPPOSITE / CRAB / MANUAL / FRONT'], ['rearLeft', 'REAR STEER LEFT (hold)', 'Monster truck, manual rear steer'], ['rearRight', 'REAR STEER RIGHT (hold)', ''],
  ];
  function startWizard() {
    openMenu(false); G.paused = true; input.stopRumble();
    $('wizard').classList.remove('hidden');
    input.wizard = true;
    WZ.step = 0; WZ.prof = { name: 'custom', buttons: {} }; WZ.base = input.snapshot(); WZ.hold = 0; WZ.found = null; WZ.waitRelease = false;
    WZ.steps = ['center', 'right', 'left', 'throttle', 'brake', 'clutch', ...BUTTON_STEPS.map((b) => 'btn:' + b[0])];
    wzRender();
  }
  function wzEnd(save) {
    input.wizard = null;
    $('wizard').classList.add('hidden');
    if (save) {
      input.bindings.custom = WZ.prof; input.saveBindings();
      input.axisMoved = {}; input.axisInit = {};
      hud.toast('Wheel mapping saved');
    }
    openMenu(true); curTab = 'Controls'; renderMenu();
  }
  $('wzBack').addEventListener('click', () => wzEnd(false));
  $('wzSkip').addEventListener('click', () => wzAdvance(true));
  $('wzNext').addEventListener('click', () => wzAdvance(false));
  function excludeSet() {
    const s = new Set();
    for (const k of ['steer', 'throttle', 'brake', 'clutch']) { const b = WZ.prof[k]; if (b) s.add(b.pad + '|' + b.type + '|' + b.index); }
    for (const list of Object.values(WZ.prof.buttons)) for (const b of list) s.add(b.pad + '|' + b.type + '|' + b.index);
    return s;
  }
  function wzRender() {
    const k = WZ.steps[WZ.step];
    $('wzStep').textContent = `Wheel setup · step ${WZ.step + 1} of ${WZ.steps.length}`;
    document.querySelector('#wizprog i').style.width = (WZ.step / WZ.steps.length * 100) + '%';
    $('wzSkip').style.display = ['center', 'right', 'left', 'throttle', 'brake'].includes(k) ? 'none' : '';
    $('wzNext').style.display = k === 'center' ? '' : 'none';
    $('wzDetect').textContent = '';
    const T = $('wzTitle'), Sb = $('wzSub');
    if (k === 'center') { T.textContent = 'Centre the wheel, feet off the pedals'; Sb.textContent = input.pads().length ? 'Devices: ' + input.pads().map((p) => p.id).join(', ') : 'No device seen yet — press any button on your wheel first.'; }
    else if (k === 'right') { T.textContent = 'Turn the wheel fully RIGHT and hold'; Sb.textContent = ''; }
    else if (k === 'left') { T.textContent = 'Now turn it fully LEFT and hold'; Sb.textContent = ''; }
    else if (k === 'throttle') { T.textContent = 'Press the THROTTLE pedal all the way'; Sb.textContent = 'Hold it until it is detected, then release'; }
    else if (k === 'brake') { T.textContent = 'Press the BRAKE pedal all the way'; Sb.textContent = 'Hold it until it is detected, then release'; }
    else if (k === 'clutch') { T.textContent = 'Press the CLUTCH pedal (optional)'; Sb.textContent = 'Skip if you only have two pedals'; }
    else { const b = BUTTON_STEPS.find((x) => 'btn:' + x[0] === k); T.textContent = 'Press: ' + b[1]; Sb.textContent = (b[2] || '') + ' — or Skip'; }
  }
  function wzAdvance(skip) {
    const k = WZ.steps[WZ.step];
    if (k === 'center') { WZ.base = input.snapshot(); if (!input.pads().length) { $('wzDetect').textContent = 'No wheel detected yet — press a button on it, then Next.'; return; } }
    if (skip && k === 'clutch') WZ.prof.clutch = null;
    WZ.step++; WZ.hold = 0; WZ.found = null; WZ.waitRelease = k !== 'center' && k !== 'right';
    if (WZ.step >= WZ.steps.length) { wzEnd(true); return; }
    wzRender();
  }
  function wzTick(dt) {
    if (!input.wizard) return;
    const k = WZ.steps[WZ.step];
    if (k === 'center') return;
    if (WZ.waitRelease) {
      // everything back near baseline before the next detection
      const ch = input.detectChange(WZ.base, null);
      if (!ch || ch.d < 0.25) WZ.waitRelease = false;
      else { $('wzDetect').textContent = 'Release…'; return; }
    }
    let ex = excludeSet();
    if (k === 'left' && WZ.prof.steer) ex = null;
    let ch = input.detectChange(WZ.base, ex);
    if (k === 'left' && WZ.prof.steer) {
      const s = WZ.prof.steer; const p = input.padById(s.pad);
      ch = p ? { pad: s.pad, type: 'axis', index: s.index, v: p.axes[s.index], d: Math.abs(p.axes[s.index] - s.center) } : null;
      if (ch && Math.sign(ch.v - s.center) === Math.sign(s.max - s.center)) ch = null;
    }
    if (k.startsWith('btn:') && ch && ch.type === 'axis' && ch.d < 0.5) ch = null;
    if (k === 'right' && ch && ch.type !== 'axis') ch = null;          // (a button knocked while turning the wheel)
    if (ch && ch.d > (k.startsWith('btn:') ? 0.4 : 0.5)) {
      WZ.hold += dt;
      $('wzDetect').textContent = `Detected ${ch.type} ${ch.index} (${ch.v.toFixed(2)}) — hold…`;
      if (WZ.hold > 0.45) {
        if (k === 'right') WZ.prof.steer = { pad: ch.pad, type: 'axis', index: ch.index, center: ch.rest, max: ch.v, min: ch.rest - (ch.v - ch.rest) };
        else if (k === 'left') WZ.prof.steer.min = ch.v;
        else if (k === 'throttle' || k === 'brake' || k === 'clutch') WZ.prof[k] = { pad: ch.pad, type: ch.type, index: ch.index, rest: ch.rest, full: ch.v };
        else {
          const act = k.slice(4);
          WZ.prof.buttons[act] = ch.type === 'button' ? [{ pad: ch.pad, type: 'button', index: ch.index }] : [{ pad: ch.pad, type: 'axis', index: ch.index, dir: Math.sign(ch.v - ch.rest), thr: ch.rest + (ch.v - ch.rest) * 0.6 }];
        }
        $('wzDetect').textContent = '✓ ' + (k === 'right' || k === 'left' ? 'Steering' : k) + ' → ' + ch.type + ' ' + ch.index;
        wzAdvance(false);
        WZ.waitRelease = true;
      }
    } else { WZ.hold = 0; if (!$('wzDetect').textContent.startsWith('✓')) $('wzDetect').textContent = 'Waiting for input…'; }
  }

  // ------------------------------------------------------------------ per-frame: controls
  const byHand = () => veh.transType === 'manual' || (S.shift === 'manual' && veh.nGears > 1);
  function driveMode(d) { S.tcMode = veh.tcMode = (veh.tcMode + d + 4) % 4; saveS(); hud.toast('Drive mode: ' + TC_NAMES[veh.tcMode], 1.2); }
  function handleControls(dt) {
    const st = input.state, P = input.pressed, A = input.actions;
    // (made the same button as Select in the wheel setup: in a menu it selects)
    if (P.pause && !(NAV.menuButtonBusy && !input.kb('pause'))) { menuKey(); if (!G.started) return; }
    if (G.menu || !G.started || input.wizard) return;
    // (auto-spectate's own cameras come first, then the usual three)
    if (P.camera && S.autoSpec && CPU.auto && (COURSE || DRAGMAP) && (!cam.plain || cam.mode === 2)) { cam.plain = !cam.plain; cam.mode = 0; cam.mine = 0; cam.hold = false; cam.orbitYaw = cam.orbitPitch = 0; cam.zoom = 1; cam.init = false; hud.toast(cam.plain ? VIEW_NAMES[0] : 'Cinematic', 1.2); }
    else if (P.camera) { const e = watched(); cam.mode = (cam.mode + 1) % 3; if (!e) { S.camMode = cam.mode; saveS(); } cam.init = false; hud.toast(VIEW_NAMES[cam.mode], 1.2); if (TANK || cam.hold) { cam.orbitYaw = 0; cam.orbitPitch = 0; cam.hold = false; } }
    if (CPU.auto) {        // (you're only watching: the cameras, the lights and starting again are yours)
      G.horn = false; G.lookBack = !!A.lookBack; if (P.lights) G.lightsOn = !G.lightsOn;
      if (P.reset && ORACE.mine) { CPU.over = true; champDone(); myResults(); return; }          // (you've seen enough of the rest)
      if (P.reset) { cpuAgain(); return; }
      { const b = bumpers(), d = P.shiftUp || b > 0 ? 1 : P.shiftDown || b < 0 ? -1 : 0; if (d) { SPOT.byHand(20); SC.hand = 12; watchNext(d); } }
      autoDrive(dt); return;
    }
    // (shifting by hand is a setting: with it on the bumpers / paddles are the gears, with it off they go through the drive modes -
    // and the right one still takes it out of park)
    const hand = byHand();
    if (P.shiftUp && (hand || veh.park || veh.gear === 0)) veh.shiftUp(); else if (P.shiftUp && !hand) driveMode(1);
    if (P.shiftDown) { if (hand) veh.shiftDown(); else driveMode(-1); }
    if (P.reverse) veh.selectReverse();
    if (P.park) veh.selectPark();
    if (P.tcMode) { if (hand) hud.toast('Shifting by hand: the drive mode is in the menu, under Car', 2); else driveMode(1); }
    if (P.reset) resetCar();
    if (P.chute && sp.chuteCdA) {
      const was = veh.chuteOut;
      veh.toggleChute();
      const cs = DRAGSTER ? 'CHUTES' : 'CHUTE';
      hud.toast(!was ? (veh.chuteOut ? cs + ' OUT' : 'Chute: need some speed first') : (veh.chuteOut ? 'Stop first to repack the ' + cs.toLowerCase() : cs.charAt(0) + cs.slice(1).toLowerCase() + ' repacked'), 1.2);
    }
    if (P.engine) { if (veh.running) { veh.stopEngine(); hud.toast('Engine off'); } else veh.startEngine(); }
    if (P.lights) { G.lightsOn = !G.lightsOn; hud.toast(G.lightsOn ? 'Headlights on' : 'Headlights off', 1); }
    if (P.autoManual) {
      if (veh.transType === 'auto' && veh.nGears > 1) { S.shift = hand ? 'auto' : 'manual'; saveS(); hud.toast(byHand() ? 'Manual shifting (M)' : 'Automatic (D)', 1.2); }
    }
    if (veh.transType === 'auto') { const m = byHand() && !veh.park && veh.gear >= 1; if (m !== veh.autoManual) veh.setAutoMode(m); }
    if (P.lineLock) hud.hint(DRAGSTER ? (Math.abs(veh.forwardSpeed) < 3 ? 'BURNOUT — wet slicks. Floor it (it rolls: no front brakes)!' : 'Burnout only arms below ~7 mph')
      : Math.abs(veh.forwardSpeed) < 3 ? 'LINE LOCK — front brakes held. Floor it!' : 'Line lock only arms below ~7 mph', 2.5);
    if (P.rev) hud.hint('NEUTRAL — rev it! Release to drop it in gear.', 2);
    if (P.handbrake && Math.abs(veh.forwardSpeed) < 2.5 && veh.gear !== 0 && !veh.park) hud.hint(DRAGSTER ? 'CLUTCH IN — floor it, let go of SPACE to launch' : 'LAUNCH CONTROL — rev it, then let go of the handbrake to launch', 3);
    if (MONSTER) {
      if (P.rearMode) { const M4 = ['auto', 'crab', 'manual', 'front']; S.rsMode = M4[(M4.indexOf(S.rsMode) + 1) % 4]; G.rearMan = 0; saveS(); hud.toast('Rear steering: ' + RS_NAMES[S.rsMode], 1.4); }
      const v = Math.abs(veh.forwardSpeed), stv = input.state.steer, man = (A.rearRight ? 1 : 0) - (A.rearLeft ? 1 : 0);
      let rs = 0;
      if (S.rsMode === 'auto') rs = -stv * clamp(1 - (v - 6) / 22, 0.2, 1);        // against the fronts: all of it up to ~13 mph, less and less by ~50 (it'd be over on its side)
      else if (S.rsMode === 'crab') rs = stv * clamp(1 - (v - 8) / 14, 0.25, 1);
      else if (S.rsMode === 'manual') { G.rearMan = clamp(G.rearMan + man * dt * 1.1, -1, 1); rs = G.rearMan; }
      if (S.rsMode !== 'manual' && man) rs = clamp(rs + man, -1, 1);                // (the switch works in any mode)
      veh.input.rearSteer = rs;
    } else if (sp.rearSteerMax) {
      // (the Cybertruck: the rears steer against the fronts at low speed for a tight turn, and a touch with them at speed)
      const v = Math.abs(veh.forwardSpeed), stv = input.state.steer;
      veh.input.rearSteer = -stv * clamp(1 - (v - 4) / 12, 0, 1) + stv * 0.15 * clamp((v - 18) / 12, 0, 1);
    }
    // GTA-style flip: steering rolls a car that's on its roof or side back onto its wheels
    veh.input.flipAssist = true;
    // (monster truck) air assist: eases off whichever pedal would over-rotate it in the air, feathers the gas on landing
    // (racing offroad, every vehicle gets it - the jumps and brows are meant to be raced over)
    veh.input.airAssist = (MONSTER || OFFMODE) && S.airAssist !== false;
    veh.input.revHold = !!A.rev;
    veh.input.lineLock = !!A.lineLock;
    G.horn = !!A.horn; G.lookBack = !!A.lookBack;
    let thr = st.throttle, brk = st.brake;
    // reverse on the pedals, with an automatic (whatever you drive with): stopped, the brake held for half a second puts it in reverse and
    // backs it up; the gas puts it straight back in drive, slowing it down first if it's rolling back
    // (not held on the grid, at the lights or for a launch: there the brake's only the brake)
    if (veh.transType === 'auto' && S.arcadeReverse && !veh.park) {
      const v = veh.forwardSpeed, held = raceHolding() || (DRAGMAP && (DR.near || DR.state === 'tree')) || st.handbrake > 0.5 || A.lineLock || A.rev;
      if (veh.gear < 0 && thr > 0.05) { veh.selectDrive(); G.arcadeT = 0; G.backing = true; }
      if (veh.gear < 0) { thr = brk; brk = 0; G.arcadeT = 0; }
      else {
        if (G.backing && (v > -0.8 || thr < 0.05)) G.backing = false;
        if (G.backing) { brk = Math.max(brk, thr); thr = 0; }
        G.arcadeT = !held && Math.abs(v) < (G.arcadeT > 0 ? 1.2 : 0.5) && brk > 0.25 && thr < 0.02 ? G.arcadeT + dt : 0;
        if (G.arcadeT >= 0.5) { G.arcadeT = 0; veh.selectReverse(); }
      }
    } else G.backing = false;
    veh.input.steer = st.steer; veh.input.throttle = thr; veh.input.brake = brk;
    veh.input.clutch = st.clutch; veh.input.handbrake = st.handbrake;
    // nitrous: an armed kit fires off its wide-open-throttle switch - floor it (that's how the real ones work, and a wheel
    // with no spare button gets it too); on the button it only sprays while N / a mapped button is held
    veh.input.nos = !!A.nos || (tune.nos > 0 && tune.nosArm !== 'hold' && thr > 0.95);
    veh.useClutchPedal = veh.transType === 'manual' && S.clutchPedal && input.hasClutchPedal;
  }

  // ------------------------------------------------------------------ per-frame: effects
  // (how far its dial goes: to 7,000 or past its limit - but a unicycle's all done by 480)
  const tachOf = (top) => (top < 1500 ? Math.ceil(top * 1.04 / 100) * 100 : Math.max(7000, Math.ceil((top + 400) / 1000) * 1000));
  function tachMax() {
    G.peakRpm = Math.max(G.peakRpm || 0, veh.rpm());
    const top = sp.noLimiter ? Math.max(sp.limiterRpm, G.peakRpm * 1.08) : sp.limiterRpm;
    return tachOf(top);
  }
  // (Graphics → Tyre smoke & dust: Small keeps a few little puffs at the tyres - no drift smoke or dirt clouds to see through)
  // What comes off a tyre (R: FX.wheel; for your car and everybody else's). Of the smoke and the dust, some goes round with the tread before
  // it's let go, and the rest is blown out low behind it at a good part of the tread's speed: a: a puff's [_, alpha, size, shade, grow, life, up]
  const WHL = new Map(), wheelOf = (o, i) => { let L = WHL.get(o); if (!L) { if (WHL.size > 40) WHL.clear(); WHL.set(o, L = [{}, {}, {}, {}]); } return L[i]; };
  function puff(R, a, gy, dt) {
    const r = Math.random, k = MINI < 1 && R.r < 0.1 ? MINI : 1, off = (r() - 0.5) * 2 * R.hw, back = clamp(R.back, -34, 34), spin = Math.abs(R.w * R.r), size = a[2] * (0.8 + r() * 0.4), life = a[5] * (0.7 + r() * 0.6), u = r() * dt;
    // (only a tyre that's slipping wraps itself in it)
    if (Math.abs(back) > 2.5 && spin > 2 && r() < 0.42) {
      const i = smoke.emit(R.x, gy + 0.1 * k, R.z, 0, 0, 0, size * 0.62, a[4] * 0.8, life, a[1] * 0.85, a[3]), om = Math.sign(R.w) * Math.min(17, 4 + 0.3 * Math.abs(R.w)) * (0.65 + 0.5 * r());
      smoke.ride(i, R, Math.sign(R.w) * (0.1 + 0.5 * r()), om, 0.08 + 0.27 * r(), off * 1.1); return;
    }
    const th = Math.sign(back) * (0.1 + 0.45 * r()), s = Math.sin(th), c = Math.cos(th), b = back * (0.22 + 0.42 * r()), side = (r() - 0.5) * (1.2 * k + 0.09 * Math.abs(back));
    smoke.emit(R.x - R.vx * u - (R.fx * s + R.ux * c) * R.r + R.ax * off, Math.max(gy + 0.12 * k, R.y - (R.fy * s + R.uy * c) * R.r), R.z - R.vz * u - (R.fz * s + R.uz * c) * R.r + R.az * off,
      R.vx * 0.3 - R.fx * b + R.ax * side, (0.35 + r() * (0.7 + a[6])) * Math.sqrt(k) + Math.abs(s * b) * 0.35, R.vz * 0.3 - R.fz * b + R.az * side, size, a[4], life, a[1], a[3]);
  }
  // Clods and crumbs, by the ground: gravel's stones, turf, earth, mud - wet, dark and in lumps - and sand, all crumbs. dig: 0..1.5, how hard
  // it's tearing at it; roll: how fast it's only rolling along, m/s
  const DUG = { 1: { c: [0.27, 0.267, 0.258], big: 0.02, lump: 0.4, stick: 0.5, n: 0.9 }, 2: { c: [0.13, 0.12, 0.045], big: 0.032, lump: 0.3, stick: 0.7, n: 0.6 }, 3: { c: [0.2, 0.125, 0.07], big: 0.032, lump: 0.26, stick: 0.75, n: 1 }, 4: { c: [0.15, 0.1, 0.062], big: 0.038, lump: 0.24, stick: 1.15, n: 2.1 }, 6: { c: [0.29, 0.23, 0.155], big: 0.006, lump: 0, stick: 0.8, n: 1, fine: 0.4 } };
  // (the desert's bone dry: its dirt's dust and fine sand, no clods)
  const DRY = { 1: { c: [0.27, 0.23, 0.18], big: 0.006, lump: 0, stick: 0.4, n: 0.5, fine: 0.45 }, 3: { c: [0.28, 0.235, 0.18], big: 0.006, lump: 0, stick: 0.5, n: 0.6, fine: 0.35 } };
  const DUGOF = DESERT ? Object.assign({}, DUG, DRY) : STONE ? Object.assign({}, DUG, { 3: Object.assign({}, DUG[3], { c: [0.21, 0.2, 0.185] }) }) : DUG;
  function dug(R, surf, dig, roll, gy, dt, far) {
    const T = DUGOF[surf]; if (!T || far > 130) return; const rate = T.n * (260 * dig + (surf === 4 ? 26 : 12) * clamp((roll - 6) / 20, 0, 1)) * clamp(R.hw / 0.13, 0.5, 2) * clamp(1.2 - far / 110, 0, 1) * (S.dust === 'small' ? 0.35 : 1) * clamp(1.6 - clods.n / 1000, 0.15, 1);
    R.acc = Math.min(40, (R.acc || 0) + rate * dt); const n = Math.floor(R.acc); if (n > 0) { R.acc -= n; clods.fling(R, n, T, gy, dt, R.r < 0.1 ? 0.22 : clamp(R.r / 0.36, 0.7, 1.7)); }
  }
  const digOf = (slip, Fz) => clamp((slip - 1.5) / 11, 0, 1) * clamp(Fz / 3000, 0.35, 1.4), MUDDY = () => OFFMODE || !W.hasWater;
  const DUST_SMALL = { rate: 0.35, alpha: 0.3, size: 0.4, grow: 0.9, life: 0.9, up: 0.6 };
  const PF = [0, 0, 0, 0, 0, 0, 0];
  // where a wheel's marks go: one strip under it - or, where the model has two tyres side by side there (wheel.dual: how far each is from the
  // middle, how wide, and how far the pair's own middle is out), a strip under each with the gap between them left clean
  const TW = [[0, 0, 0, 0], [0, 0, 0, 0]], TW1 = [TW[0]];
  function twins(i, w, fx, fz) {
    const d = car.wheels[i] && car.wheels[i].dual, W0 = w.tire.width;
    if (!d) { const a = TW1[0]; a[0] = i; a[1] = w.cpx; a[2] = w.cpz; a[3] = W0; return TW1; }
    const m = (d[2] || 0) * (car.wheels[i].left ? -1 : 1);
    for (let k = 0; k < 2; k++) { const a = TW[k], o = m + (k ? d[0] : -d[0]); a[0] = i + 4 * k; a[1] = w.cpx - fz * o; a[2] = w.cpz + fx * o; a[3] = Math.min(d[1], d[0] * 2) * 0.78; }
    return TW;
  }
  function effects(dt) {
    const a = carAxes();
    const speed = Math.hypot(veh.vx, veh.vy, veh.vz);
    for (let i = 0; i < 4; i++) {
      const w = veh.wheels[i];
      G.smk[i][0] = 0;
      if (!w.contact) { skids.break(i); continue; }
      const slip = w.slipSpeed;
      const cs = Math.cos(w.steer), sn = Math.sin(w.steer), R = FX.wheel(THREE, wheelOf(veh, i), car.wheels[i].corner, car.root, w.steer, w.omega, w.radius, (w.tire.width || 0.3) / 2, veh.vx, veh.vy, veh.vz), gy = groundH(w.cpx, w.cpz);
      if (!HOVER && (w.surface !== 4 || MUDDY())) dug(R, w.surface, digOf(slip, w.Fz), speed, gy, dt, 0);
      let fx = a.fx * cs + a.rx * sn, fz = a.fz * cs + a.rz * sn; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
      let rate = 0, alpha = 0, shade = 0, size = 0.55, grow = 2.0, life = 3, up = 0;
      // marks and smoke only from a tyre past its grip peak (spinning, sliding, locked): w.rho is the slip over the
      // peak slip. A gripping tyre always creeps a little, and that creep in m/s grows with speed, so slip speed alone
      // laid rubber on every hard (but tidy) acceleration
      const past = clamp((w.rho - 1.0) / 1.5, 0, 1);
      if (HOVER) {
        // (a repulsor: no rubber, no ruts - its wash blows the loose ground up from under it, more the faster it goes and
        // the harder the turbines push; a mist off water)
        skids.break(i);
        if (w.surface !== 0 && w.surface !== 5) {
          const amt = clamp(speed / 30, 0, 1) * 0.7 + 0.3 * clamp(veh.thrEff, 0, 1);
          rate = amt * (w.surface === 4 ? 40 : 26); alpha = 0.06 + 0.12 * amt; shade = w.surface === 4 ? 0.001 : dustShade(w.surface);
          size = 0.5 + 0.4 * amt; grow = 1.6 + amt; life = 1.2 + amt; up = 0.6;
        }
      } else if (w.surface === 0 || w.surface === 5) {
        const heat = clamp((w.temp - 40) / 55, 0.25, 1);
        const amt = clamp((slip - 3.2) / 11, 0, 1) * heat * clamp(w.Fz / 2500, 0, 1) * clamp((w.rho - 0.9) / 0.6, 0, 1);
        rate = amt * 150; alpha = 0.28 + 0.4 * amt; size = 0.4; grow = 1.5 + 2.1 * amt; life = 2.8 + 3.2 * amt;
        const sk = past * clamp((slip - 1.2) / 5, 0, 1) * clamp(w.Fz / 3500, 0.2, 1);
        for (const [k, x, z, tw] of twins(i, w, fx, fz)) skids.add(k, x, z, fx, fz, tw, sk, groundH);
        // spinning on the spot (burnout / launch): rubber piles up where the tyre sits
        if (slip > 5 && w.rho > 2 && Math.abs(veh.forwardSpeed) < 4) for (const [k, x, z, tw] of twins(i, w, fx, fz)) skids.patch(k, x, z, fx, fz, tw, clamp((slip - 5) / 10, 0.35, 1) * clamp(w.Fz / 3000, 0.3, 1), groundH, dt);
      } else if (w.surface !== 4) {
        const amt = clamp((slip - 1.0) / 7 + (w.surface === 2 ? 0.25 : 1) * clamp((speed - 6) / 50, 0, 0.6), 0, 1);
        // a tyre spinning hard in loose ground throws a rooster tail of it, darker for dirt
        const roost = clamp((slip - 4) / 12, 0, 1) * clamp(w.Fz / 5000, 0.3, 1.5);
        rate = amt * 26 + roost * 46; alpha = 0.05 + 0.08 * amt + 0.05 * roost; shade = dustShade(w.surface);          // (thin enough to see the cars through it)
        size = 0.42 + 0.3 * roost; grow = 1.2 + 1.1 * roost; life = 1.1 + 0.6 * amt + 0.3 * roost; up = roost * 3;
        // loose ground: a spinning or sliding tyre digs a soil-colored rut
        const rut = past * clamp((slip - 2) / 5, 0, 1) * clamp(w.Fz / 3500, 0.2, 1) * 0.6;
        for (const [k, x, z, tw] of twins(i, w, fx, fz)) skids.add(k, x, z, fx, fz, tw * 1.1, rut, groundH, SOIL[w.surface]);
      } else { skids.break(i); if (MUDDY()) { const q = digOf(slip, w.Fz); rate = 48 * q; alpha = 0.16 + 0.12 * q; size = 0.35; grow = 1; life = 0.7; up = 1.5 * q; shade = 1.7; } }       // (mud: hardly any dust in it, a dirty spray)
      if (MONSTER) { rate *= 1.5; size *= 2.1; grow *= 1.4; up *= 1.5; }   // 43 in wide paddle tyres throw a lot of dirt
      if (MINI < 1) { const k = Math.sqrt(MINI); rate *= 3 * k; size *= k * 0.6; grow *= k; up *= k; }   // (a scale model's: little puffs)
      { const m = G.smk[i]; m[0] = rate * tune.smoke; m[1] = alpha; m[2] = size; m[3] = shade; m[4] = grow; m[5] = life; m[6] = up; }
      if (S.dust === 'small') { rate *= DUST_SMALL.rate; alpha = Math.min(alpha, DUST_SMALL.alpha); size = Math.min(size, DUST_SMALL.size); grow = Math.min(grow, DUST_SMALL.grow); life = Math.min(life, DUST_SMALL.life); up = Math.min(up, DUST_SMALL.up); }
      // (a cloud already filling the screen many times over gets its new puffs fewer but denser: same look, a
      // fraction of the pixels to draw)
      const bud = smoke.budget;
      if (bud < 1) alpha = Math.min(0.85, 1 - Math.pow(1 - alpha, 1 / Math.max(0.35, bud)));
      G.emitAcc[i] += rate * dt * tune.smoke * bud;
      if (G.emitAcc[i] >= 1) smoke.setGround(gy); PF[1] = alpha; PF[2] = size; PF[3] = shade; PF[4] = grow; PF[5] = life; PF[6] = up;
      while (G.emitAcc[i] >= 1) {
        G.emitAcc[i] -= 1;
        puff(R, PF, gy, dt);
      }
    }
    // nitro burns in the pipes: a Top Fuel engine under power lights all eight zoomies (alcohol burns nearly invisible)
    if (DRAGSTER || NITROB) flames.burn(veh.running && !veh.fuelCut ? clamp(veh.thrEff * veh.tcCut * (veh.rpm() - (NITROB ? 2200 : 3000)) / (NITROB ? 2600 : 4500), 0, 1) * (NITRO ? 1 : NITROB ? 0.7 : 0.35) : 0);
    if (car.sootTips && car.sootTips.length && CCD) soot(dt, SOOT0, car, veh.running, CCD.soot, clamp(veh.thrEff, 0, 1), veh.spool || 0, veh.rpm() / sp.redlineRpm, veh.vx, veh.vy, veh.vz, tune.smoke);
    // (the smoke's fill budget follows the frame rate while the smoke is what's filling the screen: a slower GPU
    // draws fewer of the nearest puffs one by one and more of them as the flat veil)
    if (smoke.coverageAll > 0.6 * smoke.fill && G.fps) smoke.fill = clamp(smoke.fill * (G.fps < 50 ? 1 - dt * 0.8 : G.fps > 57 ? 1 + dt * 0.3 : 1), 4, 24);
    smokeLamps(a);
    smoke.update(dt, 1.3, 0.5);
    smoke.setLight(world.sun.color, world.sun.intensity, world.preset, world.sunDir); clods.light(smoke.uniforms); clods.update(dt, camera.position, groundH);
    flames.update(dt, veh.forwardSpeed);
    // (a jet's fire lights the ground and the dust behind it too)
    const J = car.jetFire, ab = J ? J.ab : 0;
    if (J && ab > 0.02 && flames.light) {
      J.g.getWorldPosition(_sv); car.root.worldToLocal(_sv); flames.light.position.copy(_sv); flames.light.position.z += J.R * 5;
      flames.light.intensity = Math.max(flames.light.intensity, ab * (14 + 70 * Math.min(0.35, J.R)) * (0.85 + 0.3 * Math.random())); flames.flash = Math.max(flames.flash, 0.9 * ab);
    }
  }

  // the car's own lamps and fire on the smoke round it (at night a burnout glows red from the tail lamps), and the air its
  // tail drags along
  function smokeLamps(a) {
    const nt = world.preset === 'night', lit = G.lightsOn || nt, k = nt ? 1 : world.preset === 'sunset' ? 0.18 : 0.05, B = sp.bodyRear || 2, F = sp.bodyFront || -2, hw = sp.bodyHalfW || 0.9;
    const x = car.root.position.x, y = car.root.position.y, z = car.root.position.z, tail = veh.input.brake > 0.04 || veh.lineLockActive ? 1 : lit ? 0.4 : 0;
    smoke.setLamp(0, _sv.set(x - a.fx * B, y + 0.2, z - a.fz * B), 0xff1c10, HOVER ? 0 : 0.55 * k * tail, 2.6 * Math.max(0.5, hw));
    smoke.setLamp(1, flames.light ? _sv.copy(flames.light.position).applyMatrix4(car.root.matrixWorld) : _sv, 0xff8a3a, 1.3 * Math.min(1.4, flames.flash) * (0.35 + 0.65 * k), 2.6 * flames.size);
    smoke.setLamp(2, _sv.set(x - a.fx * F * 0.95, y + 0.1, z - a.fz * F * 0.95), 0xfff0d8, lit ? 0.9 * k : 0, 16, _sd.set(a.fx, 0, a.fz), 0.82);
    smoke.setWake(x - a.fx * B * 0.8, y + 0.1, z - a.fz * B * 0.8, veh.vx, veh.vz, 1.3 + hw);
  }

  // ------------------------------------------------------------------ a diesel's soot: black out of the stack as the fuel
  // runs ahead of the air - floored before the turbo has spooled, and on a tuned truck (CCD.soot: how rich the tune
  // runs) under any real load. It leaves the stack at the exhaust's speed on top of the truck's own, so at speed it
  // trails back over the bed; a little grey haze at idle. Yours, and every other diesel there is (A: what's kept between
  // frames, m: its model, K0: how rich, spool and rev: how far its turbo's up and its revs, 0-1, then how it's moving)
  const SOOT0 = {}, sootOf = (id, opt) => { const c = CC_CARS[id], e = c && ((c.eng || {})[opt] || {}); return c ? (e.soot !== undefined ? e.soot : c.soot) : 0; };
  const _sv = new THREE.Vector3(), _sd = new THREE.Vector3();
  function soot(dt, A, m0, running, K0, thr, spool, rev, vx, vy, vz, k) {
    if (!running) return;
    // (soot: 0 - the derby bus's gas big-blocks - is none at all, not the default)
    const K = K0 !== undefined ? K0 : 0.3;
    if (!K) return;
    // (its foot just gone down: a cough of black before the turbo catches up; and a haze it never quite loses under load)
    A.gas = (A.gas || 0) + (thr - (A.gas || 0)) * Math.min(1, dt * 1.6); const stab = Math.max(0, thr - A.gas), lag = Math.max(0, thr - spool);
    const amt = clamp((1.6 * lag + 1.5 * stab + 0.34 * thr * thr * clamp(rev + 0.35, 0, 1.2)) * (0.32 + 0.6 * K), 0, 2.4);
    const idle = K > 0.5 ? 0.06 : 0.03;
    A.acc = (A.acc || 0) + dt * (amt > 0.02 ? 12 + 20 * Math.min(1.6, amt) : 4) * Math.max(0.35, smoke.budget) * k;
    if (A.acc < 1) return; A.acc = Math.min(A.acc, 6);
    const a = Math.max(amt, idle), m = m0.root.matrixWorld;
    smoke.setGround(groundH(m0.root.position.x, m0.root.position.z));
    while (A.acc >= 1) {
      A.acc -= 1; const u = Math.random() * dt;          // (where the stack's been since the last frame: a trail, not a row of dots)
      for (const st of m0.sootTips) {
        _sv.copy(st.p).applyMatrix4(m); _sd.copy(st.d).transformDirection(m);
        const v0 = 1.5 + 5 * thr * Math.min(1, 0.3 + a);
        smoke.emit(_sv.x - vx * u + (Math.random() - 0.5) * 0.06, _sv.y + (Math.random() - 0.5) * 0.06, _sv.z - vz * u + (Math.random() - 0.5) * 0.06,
          vx * 0.8 + _sd.x * v0 + (Math.random() - 0.5) * 0.8, vy * 0.8 + _sd.y * v0 + Math.random() * 0.5, vz * 0.8 + _sd.z * v0 + (Math.random() - 0.5) * 0.8,
          0.22 + 0.16 * Math.min(1.5, a), 1.0 + 1.4 * Math.min(1.6, a), (1.3 + 1.1 * Math.min(1.5, a)) * (0.8 + Math.random() * 0.4), clamp(0.11 + 0.14 * a, 0, 0.3), -clamp(0.35 + 0.28 * a, 0, 0.74));          // (dark grey you can see through, thickest in the cough as it's floored: it used to be a solid black wall)
      }
    }
  }

  // ------------------------------------------------------------------ the tank's turret: it turns to wherever the camera
  // looks (drag the mouse to look round) at a real turret's ~40 deg/s, and the gun lifts with the view (-9 to +20 deg)
  const TANK = S.car === 'tank', BIKE = BIKES.includes(S.car) || S.car === 'unicycle', _Z = new THREE.Vector3(0, 0, 1);
  const TUR = { yaw: 0, elev: 0 }, _tq = new THREE.Quaternion(), _td = new THREE.Vector3();
  function turretFollow(dt) {
    _td.set(0, 0, -1).applyQuaternion(camera.quaternion).applyQuaternion(_tq.set(veh.qx, veh.qy, veh.qz, veh.qw).invert());
    const want = Math.atan2(-_td.x, -_td.z), eWant = clamp(Math.asin(clamp(_td.y, -1, 1)) + 0.16, -0.16, 0.35);
    let d = want - TUR.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    TUR.yaw += clamp(d, -0.7 * dt, 0.7 * dt); TUR.elev += clamp(eWant - TUR.elev, -0.45 * dt, 0.45 * dt);
    car.setTurret(TUR.yaw, TUR.elev);
  }
  // ------------------------------------------------------------------ per-frame: car visuals
  G.me = veh;
  function updateCarVisual(dt) {
    { const g = !!(CPU.auto && CPU.auto.gone); if (g !== !!G.carGone) G.carGone = g; }
    // (knocked out: off the course, far down out of sight. Not hidden: that took its lights out of the scene, and with a light more or
    // less every material there is gets its shader made again - the race stood still for seven seconds)
    car.root.position.set(veh.px, G.carGone ? -5000 : veh.py, veh.pz);
    car.root.quaternion.set(veh.qx, veh.qy, veh.qz, veh.qw);
    // a grip tune drops the CG inside the body: draw the body (and wheels) where they really are around it
    const cd = sp.cgDrop || 0;
    if (cd) car.root.position.add((G._cdv || (G._cdv = new THREE.Vector3())).set(0, cd, 0).applyQuaternion(car.root.quaternion));
    for (let i = 0; i < 4; i++) {
      const w = veh.wheels[i], vw = car.wheels[i];
      vw.corner.position.set(w.mx, w.my - cd - w.s, w.mz);
      vw.corner.rotation.y = -w.steer;
      const sp_ = w.spin % (Math.PI * 2);
      vw.spin.rotation.x = vw.left ? sp_ : -sp_;
      // (monster truck) a landing that drives the wheel past the end of the suspension's travel flattens the tyre
      // and a 16 psi tyre deflects with its load all the time (~2 in at rest, several on a landing): the hub is drawn that
      // much lower and the tyre flattened by it, so the contact patch stays exactly where the physics has it
      if (vw.squash) {
        const pen = w.contact ? clamp(w.s - w.sRaw, 0, 0.3) : 0, d = w.contact ? clamp(w.Fz / 260000, 0, 0.16) : 0, rt = vw.rt || w.radius;
        const ease = (a, b) => a + (b - a) * Math.min(1, dt * (b > a ? 60 : 10));
        vw.dd = ease(vw.dd || 0, d); vw.sq = ease(vw.sq || 0, pen + d);
        vw.corner.position.y -= vw.dd;
        vw.squash.scale.set(1 + vw.sq * 0.45, 1 - vw.sq / (2 * rt), 1 + vw.sq * 0.3); vw.squash.position.y = vw.sq / 2;
      }
      // slicks thrown taller (and narrower) at speed
      if (vw.tyre && vw.growMax && w.tire.grow) vw.tyre.morphTargetInfluences[0] = clamp((w.radius / w.tire.radius - 1) / vw.growMax, 0, 1);
      // tell the smoke where this tyre is, so puffs fade into it instead of slicing through it
      vw.corner.getWorldPosition(_v); _v2.set(1, 0, 0).applyQuaternion(vw.corner.getWorldQuaternion(_q));
      smoke.setWheel(i, _v, _v2, HOVER ? 0 : w.radius, (w.tire.width || 0.3) / 2 + 0.02);    // (no tyre for a repulsor's wash to fade into)
    }
    if (TANK) turretFollow(dt);
    if (car.afterWheels) car.afterWheels();
    if (car.setRider) car.setRider(veh.forwardSpeed, veh);
    if (car.setEngine) car.setEngine(veh, dt);           // (moving engine parts: the couch's turbo)
    if (car.setFlaps) car.setFlaps(veh.running && !veh.fuelCut ? veh.input.throttle : 0, dt);
    if (car.setJet) { car.setJetSize(jetSize()); car.setJet(veh.jetN || 0, veh.jetAB || 0, veh.thrEff || 0, dt); }
    // (somebody else driving it: their hands on the wheel, not yours)
    const wheelDeg = S.car === 'monowheel' && !CPU.auto ? (input.source === 'keyboard' ? (input.kbSteer || 0) : (input.raw.steer || veh.input.steer || 0)) * (S.wheelDeg / 2) * Math.PI / 180
      : S.cockpitWheel === 'real' || CPU.auto ? veh.steerAngle * sp.steerRatio : (input.source === 'wheel' ? input.raw.steer * S.wheelDeg / 2 * Math.PI / 180 : veh.steerAngle / sp.maxSteer * S.wheelDeg / 2 * Math.PI / 180);
    car.steerWheel.rotation.z = -wheelDeg;
    car.setChute(veh.chuteOut, veh.chuteInfl || 0, veh.chuteT || 0);
    ownLights();
    G.dashT = (G.dashT || 0) + dt;
    if (G.dashT > (cam.mode === 2 ? 1 / 40 : 1 / 8)) {
      G.dashT = 0;
      const tel = telemetry();
      car.drawCluster(tel);
      G.scrT = (G.scrT || 0) + 1;
      if (G.scrT % 4 === 0) car.drawScreen(tel);
    }
  }
  // (of your car, or of one you're watching from its driver's seat)
  function telemetry(o) {
    const d = new Date(), veh = o || G.me, sp = veh.spec;
    return {
      rpm: veh.rpm(), speedMph: Math.abs(veh.forwardSpeed) * MPH, gear: veh.gearLabel(), boost: veh.boost, boostMax: sp.boostMax, redline: sp.redlineRpm, mode: TC_NAMES[veh.tcMode],
      tc: veh.tcActive, abs: veh.absActive, lineLock: veh.lineLockActive, running: veh.running || veh.cranking, shift: veh.rpm() > (sp.shiftRpm || sp.redlineRpm) - 300,
      maxRpm: tachMax(),
      shiftNow: veh.rpm() > (sp.shiftRpm || sp.redlineRpm) - 350 && veh.gear > 0, launch: veh.launchHold, chute: veh.chuteOut, brakeP: veh.input.brake * 1100 + (veh.launchHold ? 900 : 0),
      oil: veh.running ? Math.min(95, 22 + veh.rpm() * 0.0085) : 0, water: 176 + 14 * clamp(veh.thrEff, 0, 1), afr: veh.running ? (veh.thrEff > 0.6 ? 11.4 : 13.6) + Math.sin(G.time * 3) * 0.1 : 0,
      volts: veh.running ? 13.9 : 12.4, lastEt: DRAGMAP && DR.sp && DR.sp['s' + FINISH] ? DR.sp['s' + FINISH].toFixed(3) + ' @ ' + DR.sp['m' + FINISH].toFixed(1) : null,
      rearSteer: sp.rearSteerMax ? (veh.rearSteerAngle || 0) / sp.rearSteerMax : 0, rsMode: MONSTER ? rsNow() : '',
      gLat: veh.gLat, gLong: veh.gLong, clock: d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'),
      t60: perf.last.t60 !== undefined ? perf.last.t60.toFixed(2) + ' s' : null, t100: perf.last.t100 !== undefined ? perf.last.t100.toFixed(2) + ' s' : null,
      tq: perf.last.tq !== undefined ? perf.last.tq.toFixed(2) + ' s' : null, brk: perf.last.b60 !== undefined ? perf.last.b60.toFixed(0) + ' ft' : null,
    };
  }

  // ------------------------------------------------------------------ per-frame: camera
  const camQ = new THREE.Quaternion(), yawQ = new THREE.Quaternion(), pitchQ = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  // while the loading bar's still up: one frame from the driver's seat with its mirrors, the flames and smoke showing. Their
  // shaders and pictures are made the first time they're drawn, and that stopped the game when you first got in
  function warmUp() {
    const mode = cam.mode, near = camera.near, fov = camera.fov, on = [];
    scene.traverse((o) => { if (o.isMesh && !o.visible && o.material && o.material.isShaderMaterial) { o.visible = true; on.push(o); } });
    cam.mode = 2; cam.init = false; car.setInteriorVisible(true, true); updateCamera(1 / 60); scene.updateMatrixWorld();
    for (const m of car.mirrors) drawMirror(m);
    ghostReady(); if (GH.car) { GH.car.root.visible = true; GH.car.root.position.copy(car.root.position); GH.car.root.traverse((o) => { o.frustumCulled = false; }); }
    warmGhosts(true); if (GH.car) { GH.car.root.visible = false; GH.car.root.traverse((o) => { o.frustumCulled = true; }); }
    cam.mode = mode; cam.init = false; camera.near = near; camera.fov = fov; camera.updateProjectionMatrix(); car.setInteriorVisible(true, false); on.forEach((o) => { o.visible = false; }); warmTyres(); ownMerge();
  }
  // every other kind of tyre there is for it, on for one picture each: picked in the menu later, they're made and their shaders are ready. (The first
  // time each kind went on, that was all done on the frame you pressed Resume, and the game stuck)
  function warmTyres() {
    if (!car.wheels || !car.setTires) return; const f = tireF(), r = tireR(), sp = veh.spec, back = [];
    for (const w of car.wheels) for (const q of [w.corner, w.tag]) if (q) q.traverse((o) => { back.push([o, o.frustumCulled]); });
    try {
      for (const P of [VEH.ROAD_PKG, VEH.DRAG_PKG, VEH.SAND_PKG]) {
        const p = P(f, r, sp); if (!p || !VEH.TIRES[p.front] || !VEH.TIRES[p.rear]) continue; car.setTires(p.front, p.rear);
        for (const w of car.wheels) for (const q of [w.corner, w.tag]) if (q) q.traverse((o) => { o.frustumCulled = false; });
        car.root.updateMatrixWorld(true); AO.mark(); POST.render(camera);
      }
    } catch (e) { console.warn('tyres ahead', e); }
    for (const w of car.wheels) for (const q of [w.corner, w.tag]) if (q) q.traverse((o) => { o.frustumCulled = true; }); for (const [o, c] of back) o.frustumCulled = c;
    car.setTires(f, r); AO.mark();
  }
  // (and what was changed in the menu is put together again there, a moment after the last change, not on the first frame back in the game)
  let ownT = 0;
  function ownSoon() { clearTimeout(ownT); if (G.loadDone) ownT = setTimeout(() => { if (G.menu && !ownM && ownBad <= 3) ownMerge(); }, 220); }
  // the others' cars drawn once, every part of them, wherever they are: what the graphics card has to make ready for a car it
  // does the first time that car's drawn, and that stopped the race for a quarter of a second as one came into view
  function warmGhosts(always) {
    const back = []; let any = always;
    for (const g of ONLINE.ghosts.values()) {
      if (g.warm) continue; g.warm = any = true; if (g.bat) g.bat.detail(0);
      g.model.root.traverse((o) => { back.push([o, o.visible, o.frustumCulled]); if (!o.isLight) o.visible = true; o.frustumCulled = false; }); g.model.root.updateMatrixWorld(true);
      if (g.tag) { back.push([g.tag, g.tag.visible, g.tag.frustumCulled]); g.tag.visible = true; g.tag.frustumCulled = false; }       // (its name over it as well: the first one of those to come into view stopped the race too)
    }
    if (any) { AO.mark(); POST.render(camera); }
    for (const [o, v, f] of back) { o.visible = v; o.frustumCulled = f; }
  }
  function drawMirror(m) {
    m.mesh.visible = false; POST.mirror(m.rt, m.mesh.material);
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(m.rt); renderer.render(scene, m.cam); renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = true;
    m.mesh.visible = true;
  }
  // watching: a controller's left stick turns the camera like dragging it does, and it stays there; the triggers zoom, right: closer, left: further off
  // (nobody's steering with them)
  const pitchTo = (p) => clamp(p, CPU.auto ? -0.35 : -0.5, CPU.auto ? 1.15 : 0.9), zoomTo = (z) => clamp(z, CPU.auto ? 0.35 : 0.6, CPU.auto ? 6 : 2.2);
  const MINE = 8;            // (auto-spectate: s you've left the camera alone before it's the crew's again)
  function stickCam(dt) {
    if (!CPU.auto || G.menu || G.paused || !G.started || !navigator.getGamepads) return;
    let x = 0, y = 0, z = 0;
    for (const p of navigator.getGamepads()) {
      if (!p || !p.connected || p.mapping !== 'standard') continue;
      const dz = (v) => { v = v || 0; const a = Math.abs(v); return a < 0.12 ? 0 : Math.sign(v) * ((a - 0.12) / 0.88) ** 1.6; }; x += dz(p.axes[0]); y += dz(p.axes[1]); const tr = (i) => dz(p.buttons[i] && p.buttons[i].value); z += tr(6) - tr(7);
    }
    // (eased in and out, so it glides)
    const k = 1 - Math.exp(-dt * 12), V = cam.stick || (cam.stick = { x: 0, y: 0, z: 0 }); V.x += (clamp(x, -1, 1) - V.x) * k; V.y += (clamp(y, -1, 1) - V.y) * k; V.z += (clamp(z, -1, 1) - V.z) * k;
    if (S.autoSpec && Math.abs(V.x) + Math.abs(V.y) + Math.abs(V.z) > 0.03) cam.mine = MINE;
    if (Math.abs(V.x) + Math.abs(V.y) > 0.004) { cam.hold = true; cam.orbitYaw -= V.x * 3.2 * dt; cam.orbitPitch = pitchTo(cam.orbitPitch + V.y * 1.6 * dt); }
    if (Math.abs(V.z) > 0.004) cam.zoom = zoomTo(cam.zoom * Math.exp(V.z * 2 * dt));
  }
  function updateCamera(dt) {
    stickCam(dt);
    const E = watched(); seatIn(E && cam.mode === 2 ? E.g : null);
    if (cam.mine > 0 && !cam.dragging && (cam.mine -= dt) <= 0) { cam.hold = false; cam.orbitYaw = cam.orbitPitch = 0; cam.zoom = 1; DIRECT.reset(); }
    if (cam.mode === 2 && !cam.plain && S.autoSpec && CPU.auto && (COURSE || DRAGMAP)) cam.mode = 0;
    const cine = cineOn(); if (cine !== !!cam.cine) { cam.cine = cine; DIRECT.reset(); cam.init = false; document.body.classList.toggle('cine', cine); hud.mmWide = cine; }
    if (cine) { cineCamera(dt); return; }
    if (E) { if (cam.mode === 2) seatCamera(E, dt); else followCamera(E, dt); return; }
    if (CPU.auto && CPU.auto.d && cam.mode !== 2) { followCamera({ v: veh }, dt); return; }
    const a = carAxes();
    const speed = veh.forwardSpeed;
    if (!cam.dragging && cam.orbitT > 0) cam.orbitT -= dt;
    if (!cam.dragging && !cam.hold && cam.orbitT <= 0) { cam.orbitYaw *= Math.exp(-dt * 3); cam.orbitPitch *= Math.exp(-dt * 3); }
    if (cam.mode === 2) {
      camera.near = 0.02 * Math.max(MINI, 0.2);
      // head: g-force lean + look into corners
      // (a dragster's 5 g shoves your head a little further back into the rest)
      const tx = clamp(-veh.gLat * 0.025, -0.05, 0.05), tz = clamp(veh.gLong * 0.02, -0.04, DRAGSTER ? 0.08 : 0.04);
      cam.head.x += (tx * MINI - cam.head.x) * Math.min(1, dt * 6); cam.head.z += (tz * MINI - cam.head.z) * Math.min(1, dt * 6);
      cam.head.y = ((veh.fuelCut ? (Math.random() - 0.5) * 0.004 : 0) + (Math.random() - 0.5) * 0.0015 * clamp(Math.abs(speed) / 60, 0, 1)) * MINI;
      // tractor: sitting on the frame right behind the engines, everything shakes
      if (PULLER && veh.running) { const sh = 0.0025 + 0.007 * clamp(veh.thrEff, 0, 1); cam.head.y += (Math.random() - 0.5) * sh; cam.head.x += (Math.random() - 0.5) * sh * 0.5; }
      // dragster: the engine is bolted to the frame right behind your seat - and 5 g shoves your head back
      if (DRAGSTER && veh.running) {
        const sh = 0.002 + (NITRO ? 0.009 : 0.005) * clamp(veh.thrEff, 0, 1) + 0.002 * clamp(veh.gLong / 4, 0, 1);
        cam.head.y += (Math.random() - 0.5) * sh; cam.head.x += (Math.random() - 0.5) * sh * 0.6;
      }
      const hy = (G.lookBack ? Math.PI * 0.92 : -veh.steerAngle * 0.4);
      cam.headYaw += (hy - cam.headYaw) * Math.min(1, dt * 5);
      _v.copy(car.eye).add(cam.head); _v.y += S.seatY * MINI; _v.z += S.seatZ * MINI;
      car.root.localToWorld(_v);
      camera.position.copy(_v);
      yawQ.setFromAxisAngle(Y, cam.headYaw + cam.orbitYaw);
      pitchQ.setFromAxisAngle(X, (KART ? -0.17 : BIKE ? -0.2 : S.car === 'atv' ? -0.42 : -0.1) - cam.orbitPitch * 0.8);
      camQ.copy(car.root.quaternion).multiply(yawQ).multiply(pitchQ);
      // (a rider's head stays half upright as the bike leans under it)
      if (BIKE) camQ.multiply(yawQ.setFromAxisAngle(_Z, (veh.lean || 0) * 0.5));
      camera.quaternion.copy(camQ);
      camera.fov = S.fov;
    } else {
      camera.near = 0.1 * Math.max(MINI, 0.3);
      const far = cam.mode === 1;
      const dist = (far ? 10.5 : 6.4) * CAMK * cam.zoom + clamp(Math.abs(speed) * 0.012, 0, 1.2) * MINI;
      const height = (far ? 3.3 : 1.95) * CAMH * (0.75 + 0.25 * cam.zoom);
      // heading smoothing (flat forward)
      let fx = a.fx, fz = a.fz; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
      if (speed < -3) { fx = -fx; fz = -fz; }
      if (cam.hold) { fx = cam.fwd.x; fz = cam.fwd.z; } if (!cam.init) { cam.fwd.set(fx, 0, fz); cam.yS = veh.py; cam.vyS = veh.vy; cam.init = true; }
      const k = 1 - Math.exp(-dt * (3.5 + Math.min(4, Math.abs(speed) * 0.08)));
      cam.fwd.x += (fx - cam.fwd.x) * k; cam.fwd.z += (fz - cam.fwd.z) * k; cam.fwd.y = 0; cam.fwd.normalize();
      // height: follow the car's climb rate (low-passed, so bumps don't shake it) and close what's left gently. A plain
      // lag hung the camera 20-50 cm above / below the car over every crest and dip at speed - with a kart's camera only
      // a metre up, the whole view bobbed
      cam.vyS += (veh.vy - cam.vyS) * (1 - Math.exp(-dt * 9.4));
      cam.yS += cam.vyS * dt + (veh.py - cam.yS) * (1 - Math.exp(-dt * 4));
      const dir = _v2.copy(cam.fwd);
      if (G.lookBack) dir.negate();
      dir.applyAxisAngle(Y, cam.orbitYaw);
      const hgt = height + cam.orbitPitch * 4;
      camera.position.set(veh.px - dir.x * dist, cam.yS + hgt, veh.pz - dir.z * dist);
      const gh = groundH(camera.position.x, camera.position.z) + 0.6 * Math.max(MINI, 0.25);
      if (camera.position.y < gh) camera.position.y = gh;
      _v.set(veh.px + dir.x * 2.2 * MINI * (DRAGSTER ? 1.6 : 1), cam.yS + (far ? 0.9 : 0.75) * CAMH, veh.pz + dir.z * 2.2 * MINI * (DRAGSTER ? 1.6 : 1));
      camera.lookAt(_v);
      if (BIG && !ROADCC && veh.running && !ENG_SND.ev) { const sh = (DRAGSTER ? 0.003 : MONSTER || KART || MOWER ? 0.002 : 0.004) + (NITRO ? 0.016 : MONSTER ? 0.006 : KART || MOWER ? 0.004 : 0.012) * clamp(veh.thrEff, 0, 1) * clamp(veh.rpm() / sp.limiterRpm, 0.3, 1); camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh; }
      camera.fov = S.chaseFov + clamp(Math.abs(speed) * 0.09, 0, 13);
    }
    if (G.shake > 0) { G.shake -= dt; camera.position.x += (Math.random() - 0.5) * G.shake * 0.3; camera.position.y += (Math.random() - 0.5) * G.shake * 0.3; }
    camera.updateProjectionMatrix();
    car.setInteriorVisible(true, cam.mode === 2);
  }

  // ------------------------------------------------------------------ per-frame: audio & rumble & hud
  // engine sound set-up: the Challengers are one V8; the tractor is several engines, deep and brutally loud, in an
  // open cockpit (the V12s' gear-driven centrifugal blowers scream instead of whining)
  // (dragsters: one open-header blown HEMI a few feet behind your head - nitro is a ragged, crackling, earth-shaking
  // roar with a lumpy, misfiring idle; methanol a little cleaner and higher-revving)
  // (karts: singles - a 4-stroke thumper for the rental, 2-strokes that ring to 14-16,000 through tiny expansion chambers)
  // (the supercharged kart: a 4-into-1 superbike four, and the centrifugal blower's whistle - its impeller turns ~9.3x
  // crank, ~2.2 kHz at the limiter - with the surge chirp when you lift at boost)
  // (mowers: a 90 deg V-twin on open pipes, a big single, a superbike four through its end can)
  // the engine sound's set-up for any vehicle (the other players' cars' too)
  function engSndFor(id, def) {
    const cc = CC_CARS[id], ccd = cc ? Object.assign({}, cc, (cc.eng || {})[def.engine] || {}) : null;
    return cc ? ccd.snd : id === 'mower' ? (def.cls === 'bp' ? { nEng: 1, cyl: 2, vt: 90, fmul: 1.15, deep: 0.15, loud: 0.3, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 6500, race: 0.9, rough: 0.3 }
      : def.cls === 'fx' ? { nEng: 1, cyl: 1, fmul: 1.3, deep: 0.05, loud: 0.3, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 7700, race: 1, rough: 0.3 }
        : { nEng: 1, cyl: 4, fmul: 1.5, deep: 0, loud: 0.5, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 13000, race: 0.9, rough: 0.06 })
    : id === 'kart' ? (def.cls === 'rental' ? { nEng: 1, cyl: 1, fmul: 1.5, deep: 0, loud: 0.15, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 3800, race: 0.3, rough: 0.35 }
      : def.cls === 'sc' ? { nEng: 1, cyl: 4, fmul: 1.6, deep: 0, loud: 0.45, open: 1, whK: 0.155, whPure: 1, whine: 1.5, rpmRef: 13000, race: 0.8, rough: 0.08, surge: 1 }
      : def.cls === 'kz' ? { nEng: 1, cyl: 2, fmul: 2.2, deep: 0, loud: 0.45, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 13500, race: 1, rough: 0.15, pipe: [9000, 11500] }
      : { nEng: 1, cyl: 2, fmul: 2.4, deep: 0, loud: 0.3, open: 1, whK: 0.118, whPure: 0, whine: 0, rpmRef: 15000, race: 1, rough: 0.15, pipe: [8500, 11000] })
    : id === 'monster' || id === 'avenger' ? { nEng: 1, cyl: 8, fmul: 0.85, deep: 0.55, loud: 0.9, open: 1, whK: 0.118, whPure: 0, whine: 1.9, rpmRef: 7000, race: 1, rough: 0.3 }
    : id === 'dragster' ? (def.cls !== 'tad' ? { nEng: 1, cyl: 8, fmul: 0.8, deep: 0.7, loud: 1, open: 1, whK: 0.118, whPure: 0, whine: 1.1, rpmRef: 8400, race: 1, rough: 0.9 }
    : { nEng: 1, cyl: 8, fmul: 0.9, deep: 0.35, loud: 0.8, open: 1, whK: 0.118, whPure: 0, whine: 1.3, rpmRef: 9400, race: 1, rough: 0.35 })
    : id !== 'puller' ? { nEng: 1, cyl: 8, fmul: 1, deep: 0, loud: 0, open: 0, whK: 0.118, whPure: 0 }
    : def.engine === 'v12' ? { nEng: 2, cyl: 12, fmul: 0.5, deep: 1, loud: 1, open: 1, whK: 0.5, whPure: 1, whine: 1.2, rpmRef: 3700, race: 0.5 }
    : { nEng: 4, cyl: 8, fmul: 0.62, deep: 1, loud: 1, open: 1, whK: 0.118, whPure: 0, whine: 1.4, rpmRef: 8400, race: 1 };
  }
  const ENG_SND = engSndFor(S.car, CARDEF);
  function audioUpdate() {
    audio.hush(!!G.paused);
    if (!audio.ready || audio.ctx.state === 'suspended') return;
    let squeal = veh.squeal || 0, spin = 0, pitch = 0.5;
    for (const w of veh.wheels) {
      if (!w.contact || w.surface !== 0) continue;
      if (!w.front && w.slipSpeed > 4) spin = Math.max(spin, clamp((w.slipSpeed - 4) / 14, 0, 1));
      pitch = Math.max(pitch, clamp(w.slipSpeed / 25, 0, 1));
    }
    squeal = Math.max(squeal, spin * 0.9);
    if (HOVER) { squeal = 0; spin = 0; }        // (repulsors: nothing to squeal)
    const rw = veh.wheels[2];
    const speed = Math.hypot(veh.vx, veh.vy, veh.vz);
    // (watching another car: this one's only as loud as it is far off)
    const dv = watched() || cam.cine ? camera.position.distanceTo(car.root.position) : 0, ref1 = earshot(sp), near1 = dv > ref1 ? ref1 / (ref1 + 1.2 * (dv - ref1)) : 1;
    audio.update(window.HCAudio.voice({
      rpm: veh.rpm(), load: veh.running ? clamp(veh.thrEff * veh.tcCut * veh.escCut * (veh.shiftCut || 1), 0, 1) : 0, thr: veh.input.throttle,
      cut: veh.fuelCut ? 1 : 0, boost: G.carGone ? 0 : veh.boost, run: veh.running && !G.carGone ? 1 : 0, crank: veh.cranking ? 1 : 0,
      squeal, sqPitch: pitch, spin, speed, surf: rw.contact ? rw.surface : 0, interior: cam.mode === 2 && !watched() ? 1 : 0,
      horn: G.horn ? 1 : 0, vol: S.vol, engVol: near1 * S.engVol, fxVol: near1 * S.fxVol, rough: ENG_SND.rough || 0, whine: (BIG ? ENG_SND.whine : DRAGPAK ? 1.7 : DEMON ? 1.45 : 1) * tune.whine,
      rpmRef: (BIG ? ENG_SND.rpmRef : DRAGPAK ? 8800 : 6200) * clamp(sp.limiterRpm / STOCK.limiterRpm, 0.7, 2), hum: (OFFROAD() && !BIG) || ENG_SND.rc ? 1 : 0,
      boostRef: Math.max(BIG ? STOCK.boostMax : DRAGPAK ? 24 : 11.6, sp.boostMax), race: BIG ? ENG_SND.race : DRAGPAK ? 1 : 0,
      nEng: ENG_SND.nEng, cyl: ENG_SND.cyl, fmul: ENG_SND.fmul, deep: ENG_SND.deep, loud: ENG_SND.loud, open: ENG_SND.open, whK: ENG_SND.whK, whPure: ENG_SND.whPure,
      pipe: ENG_SND.pipe ? clamp((veh.rpm() - ENG_SND.pipe[0]) / (ENG_SND.pipe[1] - ENG_SND.pipe[0]), 0, 1) : 0,
      vt: ENG_SND.vt || 0, surge: ENG_SND.surge || 0, ev: ENG_SND.ev || 0,
      jet: ENG_SND.jet || 0, ab: veh.jetAB || 0, nos: veh.nosActive ? 1 : 0, jsz: JET ? jetSize() : 1,
      turbo: ENG_SND.turbo || 0, tsz: (ENG_SND.tsz || 1) * (tune.turboSize || 1), tn: ENG_SND.tn || 1, bov: ENG_SND.bov || 0, diesel: ENG_SND.diesel || 0, rc: ENG_SND.rc || 0, road: HOVER ? 0.3 : 1, treads: ENG_SND.treads || 0,
    }, { mass: sp.mass, slot: 0 }));
  }
  // a bang leaves a puff of grey behind it, out of the pipes and gone in half a second
  function bangSmoke(v) {
    const m = car.root.matrixWorld, z = flames.size, T = flames.tips; if (!T.length) return;
    smoke.setGround(groundH(car.root.position.x, car.root.position.z));
    for (let i = 0; i < Math.min(T.length, 2); i++) {
      const t = T[T.length > 2 ? Math.random() * T.length | 0 : i]; _sv.copy(t.p).addScaledVector(t.d, 0.25 * z).applyMatrix4(m); _sd.copy(t.d).transformDirection(m);
      const u = 2.5 * z; smoke.emit(_sv.x, _sv.y, _sv.z, veh.vx * 0.55 + _sd.x * u, veh.vy + _sd.y * u + 0.3, veh.vz * 0.55 + _sd.z * u, 0.2 * z, 0.9 * z, 0.35 + 0.3 * Math.random(), Math.min(0.3, 0.14 * v), 0.001);
    }
  }
  // Sparks off a vehicle (v: its physics) that's hit something or is scraping along on it: a wall, another car, or the road - on tarmac and
  // concrete, not on grass or dirt
  const _sg = {};
  function sparksOf(v, dt) {
    const B = v.scrapeB, K = v.scrapeG, near = Math.hypot(v.px - camera.position.x, v.pz - camera.position.z) < 260, small = Math.sqrt(Math.min(1, v.spec.mass / 250));
    if (near && B.v > 2.5) {
      const hit = B.dv > 0.35 ? Math.min(46, 8 + 12 * B.dv) : 0, n = hit + (B.s > 2.5 ? Math.min(26, B.s * 1.5) * Math.min(1, 60 * dt) : 0), gy = groundH(B.x, B.z), y = Math.max(gy + 0.12, v.py - 0.3 * v.spec.cgHeight + (Math.random() - 0.3) * 0.5 * Math.min(1.2, v.spec.cgHeight)), k = Math.random() < n % 1 ? 1 : 0;
      sparks.burst(B.x, y, B.z, v.vx, v.vz, (2.5 + Math.min(7, 0.35 * B.v + B.dv)) * small, (n | 0) + k, gy, hit ? Math.min(1, B.dv / 5) : 0);
    }
    if (near && K.v > 4) {
      W.ground(K.x, K.z, _sg); if (_sg.surface === 0 || _sg.surface === 5) { const n = Math.min(24, K.v * 0.9) * Math.min(1, 60 * dt); sparks.burst(K.x, K.y + 0.03, K.z, v.vx, v.vz, (1.5 + Math.min(5, K.v * 0.16)) * small, (n | 0) + (Math.random() < n % 1 ? 1 : 0), K.y, 0); }
    }
    B.v = B.dv = B.s = K.v = 0;
  }
  // each vehicle dirtier by the ground under it, a couple of times a second (yours; the others in turn)
  let dirtT = 0;
  function dirtTick(dt) {
    dirtT += dt; const L = [...ONLINE.ghosts.values()].filter((g) => g.model.dirt && g.st), go = dirtT > 0.4, T = dirtT; if (go) dirtT = 0;
    // (how hard the tyres dig: the computer's cars' as they are, another player's by the dust they send)
    const dig = (v) => { let k = 0; for (const w of v.wheels) if (w.contact && DUG[w.surface]) k += digOf(w.slipSpeed, w.Fz); return k; }, sent = (g) => { const N = g.snaps && g.snaps[g.snaps.length - 1]; let k = 0; if (N && N.length > 60) for (let i = 0; i < 4; i++) if (N[36 + i * 7] > 0.3) k += clamp((N[39 + i * 7] || 0) / 3, 0, 1.2); return k; };
    const one = (m, x, y, z, v, s, k) => { if (go) { W.ground(x, z, _sg); if (y - s.cgHeight - _sg.h < 0.8) DIRT.drive(m.dirt, T, _sg.surface, v, W.hasWater && _sg.h < W.C.WATER_LEVEL - 0.15 && y - s.cgHeight < W.C.WATER_LEVEL, OFFMODE || !W.hasWater, k); } };
    if (!go) return; if (car.dirt) one(car, veh.px, veh.py, veh.pz, Math.hypot(veh.vx, veh.vz), sp, dig(veh)); for (const g of L) { const p = g.model.root.position; one(g.model, p.x, p.y, p.z, g.st.spd, g.gv.spec, g.cpu ? (g.cpu.v ? dig(g.cpu.v) : 0) : sent(g)); }
  }
  // (just before it's drawn: where each vehicle is, for the dirt on it)
  const dirtPlace = () => { if (car.dirt) DIRT.follow(car); for (const g of ONLINE.ghosts.values()) if (g.model.dirt && g.model.root.visible) { g.model.root.updateMatrixWorld(); DIRT.follow(g.model); } };
  const dirtOff = () => { if (car.dirt) DIRT.clean(car.dirt); for (const g of ONLINE.ghosts.values()) if (g.model.dirt) DIRT.clean(g.model.dirt); };
  function processEvents() {
    const ev = veh.events, L = G.lastEv;
    if (ev.shift !== L.shift) { L.shift = ev.shift; audio.event('shift'); if (!watched()) input.rumble(0.35, 0.2, 90); }
    if (ev.backfire !== L.backfire) { L.backfire = ev.backfire; const v = ev.bfV || 0.8; ev.bfV = 0; audio.event('pop', v); flames.pop(v); if (v > 0.8) bangSmoke(v); }
    if (ev.grind !== L.grind) { L.grind = ev.grind; audio.event('grind'); hud.toast('Clutch!', 0.8); }
    if (ev.impact > 1.2) {
      audio.event('impact', clamp(ev.impact / 5, 0.3, 2.5));
      if (!watched()) { input.rumble(1, 1, 280); G.shake = clamp(ev.impact / 12, 0.1, 0.6); }          // (your own car's knocks, with the camera off on another's: not felt)
    }
    ev.impact = 0;
  }
  function rumble(dt) {
    G.rumbleT -= dt;
    if (G.rumbleT > 0) return;
    G.rumbleT = 0.1;
    let strong = 0, weak = 0;
    for (const w of veh.wheels) if (w.contact && !HOVER) {
      strong = Math.max(strong, clamp((w.slipSpeed - 2) / 20, 0, 0.6));
      if (w.surface > 0) weak = Math.max(weak, clamp(Math.abs(veh.forwardSpeed) / 30, 0, 0.5));
    }
    if (veh.fuelCut) strong = Math.max(strong, 0.45);
    weak += clamp(veh.rpm() / 6200, 0, 1) * 0.08 * (veh.running ? 1 : 0);
    if (BIG && !ROADCC && veh.running && !ENG_SND.ev) { weak = Math.max(weak, 0.25 + 0.35 * clamp(veh.thrEff, 0, 1)); strong = Math.max(strong, 0.3 * clamp(veh.thrEff, 0, 1) + (DRAGSTER ? 0.4 * clamp(veh.gLong / 4, 0, 1) : 0)); }
    if (strong > 0.02 || weak > 0.05) input.rumble(strong, weak, 120);
  }
  function hudUpdate(dt) {
    hud.tick(dt);
    const E = watched(), hv = E ? E.v : veh, hs = E ? hv.spec : sp, speed = hv.forwardSpeed;
    const events = CPU.auto ? [] : perf.update(dt, speed, veh.input.throttle, veh.input.brake);
    for (const e of events) hud.toast(e, 3);
    const inCockpit = cam.mode === 2;
    const showGauge = S.showHud && (!inCockpit || S.cockpitHud);
    $('gauge').style.display = showGauge ? '' : 'none';
    $('gmeter').style.display = showGauge && !RACE.on ? '' : 'none';
    $('inputs').style.display = S.showInputs ? '' : 'none';
    const cs = $('cockpitSpeed');
    cs.classList.toggle('hidden', showGauge || !S.showHud);
    if (!showGauge) cs.textContent = Math.round(hud.spd(speed)) + (S.units === 'kmh' ? ' km/h' : ' mph') + '  ·  ' + hv.gearLabel();
    if (showGauge) {
      hud.drawGauge({ rpm: hv.rpm(), speed, gear: hv.gearLabel(), boost: hv.boost, boostMax: hs.boostMax, redline: hs.redlineRpm, maxRpm: E ? tachOf(hs.limiterRpm || 6000) : tachMax(), fuelCut: hv.fuelCut, shiftLight: hv.rpm() > (hs.shiftRpm || hs.redlineRpm) - 300 && hv.gear > 0, tireTemps: hv.wheels.map((w) => w.temp), wheels: hs.uni ? 1 : hs.bike ? 2 : hs.hover || hs.tracks ? 0 : 4 });
      if (hud.frame % 2 === 0) hud.drawG(hv.gLat, hv.gLong);
    }
    if (hud.frame % 3 === 0) {
      const a = carAxes(hv);
      hud.drawMinimap(hv.px, hv.pz, -Math.PI / 2 - Math.atan2(a.fz, a.fx));
    }
    if (hud.frame % 10 === 0) hud.setPerf(perf);
    hud.setInputs(hv.input.throttle, hv.input.brake, CPU.auto ? 0 : input.state.clutch, CPU.auto ? hv.input.steer : input.source === 'wheel' ? input.raw.steer : input.state.steer);
    const chips = [
      { html: `<b>${TC_NAMES[veh.tcMode]}</b> mode` },
      { html: '<b>' + CARDEF.short + '</b>' + (DEMON ? ' · ' + (S.fuel === 'e10' ? '91 oct' : 'E85') : DRAGPAK ? ' · race gas' : MONSTER || KART || MOWER || CC ? ' · ' + CARDEF.car : PULLER ? ' · ' + VEH.CARS.puller.engines[CARDEF.engine].short : DRAGSTER ? (NITRO ? ' · nitro' : ' · methanol') : '') },
      { html: CC ? CCD.trans : MOWER ? (CARDEF.cls === 'bp' ? '5-speed transaxle · foot clutch' : CARDEF.cls === 'fx' ? 'Centrifugal clutch · 3-speed · chain' : '6-speed + quickshifter · chain')
        : KART ? (CARDEF.cls === 'kz' ? '6-speed sequential · chain drive' : CARDEF.cls === 'sc' ? '6-speed + quickshifter · chain drive' : 'Centrifugal clutch · chain drive') : MONSTER ? '2-speed · 4x4 · lockers' : PULLER ? 'Slider clutch · 3-speed planetary' : DRAGSTER ? (NITRO ? 'Direct drive · 6-disc clutch' : '2-speed · 5-disc clutch') : veh.transType === 'auto' ? (DRAGPAK ? '3-speed race auto' : '8HP90 auto') : 'TR-6060 manual' + (veh.useClutchPedal ? ' · pedal' : '') },
      { html: seatTyres ? VEH.TIRES[seatTyres.rear].short || VEH.TIRES[seatTyres.rear].name : ROADW() ? 'Road tyres' : SANDW() ? 'Sand paddles' : DRAGW() ? 'Drag wheels' : OFFROAD() ? (PKG_KIND() === 'knobby' ? 'Off-road knobbies' : PKG_KIND() === 'paddle' ? 'Sand paddles' : PKG_UI[0]) : CC ? (ccTyre() ? ccTyre()[2] : CCD.tyres) : MOWER ? (CARDEF.cls === 'bp' ? 'Turf tyres' : CARDEF.cls === 'fx' ? 'Kart dirt tyres' : 'Racing slicks') : KART ? (CARDEF.cls === 'rental' ? 'Hard rental tyres' : 'Kart slicks') : MONSTER ? '66x43.00-25 paddles' : PULLER ? '30.5L-32 pulling tyres' : DRAGSTER ? (NITRO ? '36x17.5 slicks' : '34.5x17 slicks') : veh.spec.rearTire === 'drag' ? 'Drag radials' : veh.spec.rearTire === 'etstreet' ? 'ET Street R' : veh.spec.rearTire === 'etdragpro' ? 'ET Drag Pro' : veh.spec.rearTire === 'etdrag' ? 'ET Drag slicks' : 'P Zero' },
      { html: input.source === 'wheel' ? 'Wheel' : 'Keyboard' },
    ];
    if (MONSTER) chips.push({ html: '4WS <b>' + rsNow() + '</b>' });
    if (FREESTYLE) chips.push({ html: 'FREESTYLE <b>' + Math.round(FS.score).toLocaleString() + '</b>' });
    if (MOWTRACK && LAP.armed) chips.push({ html: 'LAP ' + (LAP.n + 1) + ' <b>' + (veh.time - LAP.t0).toFixed(1) + '</b>' + (S.mowBest && S.mowBest[TKEY] ? ' · best ' + S.mowBest[TKEY].toFixed(2) : '') });
    if (TRKMAP && LAP.armed) { const b = S.lapBest && S.lapBest[S.map] && S.lapBest[S.map][TKEY]; chips.push({ html: 'LAP ' + (LAP.n + 1) + ' <b>' + (veh.time - LAP.t0).toFixed(1) + '</b>' + (b ? ' · best ' + lapFmt(b) : '') }); }
    if (veh.flipping) chips.push({ html: 'FLIPPING OVER', cls: 'alert' });
    if (veh.tcActive) chips.push({ html: 'TC', cls: 'warn' });
    if (veh.escActive) chips.push({ html: 'ESC', cls: 'warn' });
    if (veh.absActive) chips.push({ html: 'ABS', cls: 'warn' });
    if (veh.lineLockActive) chips.push({ html: DRAGSTER ? 'BURNOUT' : veh.brakeStand ? 'BRAKE STAND' : 'LINE LOCK', cls: 'alert' });
    if (veh.revHoldActive) chips.push({ html: 'NEUTRAL REV', cls: 'alert' });
    if (veh.launchHold) chips.push({ html: PULLER || DRAGSTER ? 'CLUTCH IN' : FIXED ? 'TRANSBRAKE' : 'LAUNCH CONTROL', cls: 'alert' });
    if (PULLER && veh.wheelieBarLoad > 500) chips.push({ html: 'ON THE BAR', cls: 'alert' });
    if (veh.chuteOut) chips.push({ html: DRAGSTER ? 'CHUTES' : 'CHUTE', cls: 'warn' });
    if (veh.nosActive) chips.push({ html: 'NITROUS', cls: 'alert' });
    if (GH.play && GH.gap !== null) chips.push({ html: 'GHOST <b style="color:' + (GH.gap <= 0 ? '#6fe08a' : '#ff8a80') + '">' + (GH.gap <= 0 ? '-' : '+') + Math.abs(GH.gap).toFixed(2) + '</b>' });
    if (veh.draft < 0.93) chips.push({ html: 'SLIPSTREAM <b>-' + Math.round((1 - veh.draft) * 100) + '%</b> drag', cls: 'warn' });
    if (!veh.running && !veh.cranking) chips.push({ html: veh.stalled ? 'STALLED — press I' : 'ENGINE OFF — press I', cls: 'alert' });
    if (veh.inWater > 0.3) chips.push({ html: 'IN THE LAKE — Backspace to reset', cls: 'alert' });
    if (!S.abs && !sp.noABS) chips.push({ html: 'ABS OFF', cls: 'warn' });
    // (watching one of the others: what it is and what it's up to, not your own car)
    if (E) { const ty = VEH.TIRES[hs.rearTire] || {}; chips.length = 0; chips.push({ html: '<b>' + esc(carLabel(E.prof.c, E.prof.o)) + '</b>' }, { html: esc(ty.short || ty.name || '') }); if (hv.tcActive) chips.push({ html: 'TC', cls: 'warn' }); if (hv.escActive) chips.push({ html: 'ESC', cls: 'warn' }); if (hv.absActive) chips.push({ html: 'ABS', cls: 'warn' }); }
    raceHud(dt);
    if (cpuOn() && CPU.built) { const F = cpuField(); chips.push({ html: watching() ? 'WATCHING <b>' + esc((E || CPU.auto || { n: '' }).n.toUpperCase()) + '</b>' : F.length > 1 ? '<b>' + F.length + '</b> CPUS' : 'CPU <b>' + CPUM.LEVELS[F[0].l].name.toUpperCase() + '</b>' }); }
    if (ONLINE.net && ONLINE.net.code) chips.push({ html: 'ONLINE <b>' + ONLINE.net.code + '</b> · ' + (ONLINE.ghosts.size + 1) + (ONLINE.ghosts.size ? ' drivers' : ' (waiting for friends)') });
    hud.setChips(chips);
  }

  // ------------------------------------------------------------------ drag strip timing (NHRA style)
  // Beams at tyre height: pre-stage 7 in behind the start line, stage on it. The ET clock starts when the front tyre
  // leaves the stage beam (~1 ft of rollout); splits when the leading edge crosses 60/330/660/1000/1320 ft.
  const HC = 0.152;   // half-chord of the tyre at beam height
  const MARKS = [[18.288, 's60'], [100.584, 's330'], [201.168, 's660'], [304.8, 's1000'], [402.336, 's1320']];
  const DR = { state: 'idle', t: 0, stagedT: 0, cd: 0, treeT: 0, greenT: null, startT: null, rt: null, red: false, sp: {}, trapT: {}, lastD: -1, lastT: 0, side: 1 };
  const slipEl = $('slip'), treeEl = $('dtree');
  function dragReset() { CPU.goStrip = false; Object.assign(DR, { state: 'idle', stagedT: 0, cd: 0, greenT: null, startT: null, rt: null, red: false, sp: {}, trapT: {}, lastD: -1 }); showSlip(false); if (CPU.built) cpuPlace(); }
  function showSlip(v) { slipEl.classList.toggle('hidden', !v); if (v) slipFit(); }
  // the splits, in order: what they're called, and what's kept under
  const SPLITS = [['60 ft', 's60', 3], ['330 ft', 's330', 3], ['1/8 mile', 's660', 3], ['1/8 mile mph', 'm660', 1], ['1,000 ft', 's1000', 3]].concat(FINISH === 1000 ? [['1,000 ft mph', 'm1000', 1]] : [['1/4 mile', 's1320', 3], ['1/4 mile mph', 'm1320', 1]]);
  const SPEEDS = [['0-60 mph', 'v60', 2], ['0-100 mph', 'v100', 2], ['0-150 mph', 'v150', 2]], num = (x, d) => (x === undefined || x === null ? '—' : x.toFixed(d));
  // (how long to 60, 100 and 150 from when its clock started; true if it's just got to one of them)
  function stripSpeeds(sp, v, t, dt) {
    const s = v.forwardSpeed * MPH, s0 = sp._v || 0; let hit = false; sp._v = s;
    for (const q of [60, 100, 150]) if (sp['v' + q] === undefined && s >= q) { sp['v' + q] = Math.max(0, t - dt * (s - q) / Math.max(1e-6, s - s0)); hit = true; }
    return hit;
  }
  // (on a short window it's drawn smaller, so it all fits)
  function slipFit() { slipEl.style.transform = ''; const top = slipEl.offsetTop, h = slipEl.offsetHeight, room = top + h - 10; if (h && room < h) { slipEl.style.transformOrigin = '100% 100%'; slipEl.style.transform = 'scale(' + Math.max(0.5, room / h).toFixed(3) + ')'; } }
  function renderSlip() { slipDraw(); slipFit(); }
  function slipDraw() {
    if (CPU.g) { slipEl.innerHTML = cpuSlip(); return; }
    const r = DR.sp, me = stripMe(), row = ([t, k, d]) => `<tr${k === 's' + FINISH || k === 'm' + FINISH ? ' class="big"' : ''}><td>${t}</td><td>${num(r[k], d)}</td></tr>`;
    slipEl.innerHTML = `<h4>${esc(me.car.toUpperCase())} · TIME SLIP</h4><div class="what">${esc(me.tune)} · ${me.hp}</div><table><tr><td>Off the line</td><td class="${DR.red ? 'red' : ''}">${DR.rt === null ? '—' : (DR.red ? 'RED ' : '') + DR.rt.toFixed(3)}</td></tr>${SPLITS.map(row).join('')}<tr class="gap"><td></td></tr>${SPEEDS.map(row).join('')}</table>`;
  }
  function setTreeHUD(st) {
    for (const k of ['pre', 'stage', 'a1', 'a2', 'a3', 'green', 'red']) treeEl.querySelector('.' + k).classList.toggle('on', !!st[k]);
  }
  function dragUpdate(dt) {
    if (!DRAGMAP || !world.drag) return;
    DR.t += dt;
    const f0 = veh.wheels[0], f1 = veh.wheels[1];
    // (front hubs, not the tyres' contact points: those freeze where the tyre left the ground, so a car carrying its
    // front wheels off the line - Funny Car, Drag Pak on its bars - started the clock late and read a bogus 60 ft)
    const cpz = (f0.hz + f1.hz) / 2, cpx = (f0.hx + f1.hx) / 2;
    const lead = cpz - HC, trail = cpz + HC;
    const lane = W.DRAG.laneOf(cpx);
    const inLane = Math.abs(cpx - W.DRAG.laneX(lane)) < 2.6;
    const pre = inLane && lead < 0.178 && trail > 0.178 - 0.35;
    const staged = inLane && lead < 0.02 && lead > -0.3;
    const v = Math.abs(veh.forwardSpeed);
    const tree = { pre, stage: staged };
    const pro = S.tree !== 'sportsman';
    if (DR.state === 'idle' || DR.state === 'done') {
      if (DR.state === 'done' && lead > 1) { dragReset(); }
      if (DR.state === 'idle') {
        if (staged && v < 0.3) DR.stagedT += dt; else DR.stagedT = 0;
        // (three, two, one, and then the lights)
        DR.cd = DR.stagedT > 0.3 && !(CPU.auto && !CPU.goStrip && !inRoom()) ? DR.cd + dt : 0;
        if (DR.cd >= 3) { CPU.goStrip = false; DR.cd = 0; DR.state = 'tree'; DR.treeT = DR.t; DR.lane = lane; DR.sp = {}; DR.trapT = {}; DR.red = false; DR.rt = null; DR.slipUp = false; showSlip(false); }
      }
    }
    if (DR.state === 'tree' || DR.state === 'run') {
      const since = DR.t - DR.treeT, greenAt = pro ? 0.4 : 1.5;
      tree.a1 = pro ? since >= 0 && since < greenAt : since >= 0 && since < 0.5;
      tree.a2 = pro ? tree.a1 : since >= 0.5 && since < 1.0;
      tree.a3 = pro ? tree.a1 : since >= 1.0 && since < 1.5;
      if (since >= greenAt && DR.greenT === null && !DR.red) DR.greenT = DR.treeT + greenAt;
      tree.green = DR.greenT !== null && !DR.red;
      tree.red = DR.red;
      if (DR.state === 'tree') {
        if (trail < 0) {   // left the stage beam: start the ET clock
          DR.startT = DR.t; DR.state = 'run';
          if (DR.greenT === null) { DR.red = true; DR.rt = DR.t - (DR.treeT + greenAt); hud.toast('RED LIGHT', 1.5); }
          else DR.rt = DR.t - DR.greenT;
          DR.lastD = -(lead); DR.lastT = DR.t;
          renderSlip();
        } else if (lead > 0.3) dragReset();   // backed out of stage
      }
    }
    if (DR.state === 'run') {
      const d = -lead, T = DR.t; if (stripSpeeds(DR.sp, veh, T - DR.startT, dt)) renderSlip();
      for (const [m, key] of MARKS) {
        const trapStart = m - 20.117;
        if (DR.trapT[key] === undefined && DR.lastD < trapStart && d >= trapStart) DR.trapT[key] = DR.lastT + (trapStart - DR.lastD) / Math.max(1e-6, d - DR.lastD) * (T - DR.lastT);
        if (DR.sp[key] === undefined && DR.lastD < m && d >= m) {
          const tc = DR.lastT + (m - DR.lastD) / Math.max(1e-6, d - DR.lastD) * (T - DR.lastT);
          DR.sp[key] = tc - DR.startT;
          if (key === 's660' || key === 's1000' || key === 's1320') DR.sp['m' + key.slice(1)] = 66 / (tc - DR.trapT[key]) * 0.681818;
          renderSlip();
          if (key === 's' + FINISH) {
            DR.state = 'done';
            const et = DR.sp['s' + FINISH], mph = DR.sp['m' + FINISH];
            if (sp.chuteCdA && !veh.chuteOut && veh.forwardSpeed * MPH > 100) { veh.toggleChute(); hud.hint(DRAGSTER ? 'CHUTES!' : 'CHUTE!', 1.5); }
            if (!CPU.auto || stripOrder()[0].me) world.drag.setBoard(et, mph, DR.rt);          // (watching: the winner's)
            if (CPU.auto && CPU.list.length > 1) { if (stripOrder()[0].me) hud.toast(CPU.auto.n.toUpperCase() + ' WINS! ' + et.toFixed(3) + ' s @ ' + mph.toFixed(1) + ' mph', 4); }
            else hud.toast(`${et.toFixed(3)} s @ ${mph.toFixed(2)} mph` + (CPU.g ? ' · ' + stripVerdict() : ''), 4);
            if (!CPU.auto && perf.rec(FINISH === 1000 ? 'et1000' : 'et', et, true)) hud.hint(FINISH === 1000 ? 'NEW BEST 1,000 FT ET!' : 'NEW BEST 1/4 MILE ET!', 3);
          }
        }
      }
      DR.lastD = d; DR.lastT = T;
      if (DR.state === 'run' && T - DR.startT > 3 && v < 1) { DR.state = 'done'; }
    }
    // (the time slip once the race is over: everybody home, or stopped short of it for good)
    if (DR.state === 'done' && !DR.slipUp) {
      let all = true; for (const { v: cv, strip: C } of CPU.list) { if (!cv || C.et !== null) continue; C.still = C.st === 'go' && Math.abs(cv.forwardSpeed) < 0.5 ? (C.still || 0) + dt : 0; if (C.still < 4) all = false; }
      if (all) { DR.slipUp = true; renderSlip(); showSlip(true); }
    }
    if (DR.state !== 'idle') tree.pre = tree.pre || DR.state === 'tree';
    if (DR.state === 'idle') { if (DR.lane !== undefined && DR.lane !== lane) world.drag.setTree(DR.lane, {}); DR.lane = lane; }
    world.drag.setTree(DR.lane, tree);
    DR.near = inLane && lead < 6 && lead > -0.5;
    if (CPU.g) {
      const lit = (DR.state === 'tree' || DR.state === 'run') && DR.t - DR.treeT >= (pro ? 0.4 : 1.5);
      for (const { strip: C } of CPU.list) if (C.lane !== DR.lane) world.drag.setTree(C.lane, { pre: C.st !== 'go', stage: C.st !== 'go', a1: tree.a1, a2: tree.a2, a3: tree.a3, green: lit && !C.red, red: C.red });
    }
    const showTree = DR.state === 'tree' || (DR.state === 'run' && DR.t - DR.startT < 2) || (DR.state === 'idle' && !DR.cd && !(CPU.auto && !inRoom()) && (pre || staged || (inLane && lead < 3 && lead > -0.5)));
    treeEl.classList.toggle('hidden', !showTree);
    if (showTree) {
      setTreeHUD(Object.assign({}, tree, { a1: tree.a1, a2: tree.a2, a3: tree.a3 }));
      treeEl.querySelector('.dist').textContent = DR.state === 'idle' ? (staged ? 'STAGED' : lead > 0 ? (lead * 3.28084).toFixed(1) + ' ft to stage' : 'too deep — back up') : '';
    }
  }

  // ------------------------------------------------------------------ flipped over: tell them how to get back up
  function flipHint(dt) {
    G.flipHintT -= dt;
    const up = 1 - 2 * (veh.qx * veh.qx + veh.qz * veh.qz);
    if (up < 0.35 && Math.hypot(veh.vx, veh.vy, veh.vz) < 3 && !veh.flipping && G.flipHintT <= 0 && G.started) {
      hud.hint('ROLLED IT! Steer left or right to flip it back over (or Backspace)', 3.5); G.flipHintT = 9;
    }
  }

  // ------------------------------------------------------------------ Monster Arena: car crush + freestyle scoring
  // Tricks are read off the physics: big air (time, height), flips / barrel rolls / 360s (rotation in the air, body
  // axes), wheelies (rears down, fronts up), nose wheelies (the other way round; a moonwalk if it's rolling backwards),
  // donuts (spinning in place), crushed junk cars. A landing that ends on its roof or side scores nothing.
  const FS = { score: 0, best: 0, last: '', air: 0, maxH: 0, rot: [0, 0, 0], land: -1, wh: 0, nw: 0, nwBack: false, don: 0, donQ: 0, crushed: new Set(), scrT: 0, pend: null, sky: false };
  function trick(text, pts) {
    FS.score += pts; FS.last = text;
    hud.toast(`${text}  +${Math.round(pts).toLocaleString()}`, 2.6);
    arenaScreen(true, text, pts);
  }
  function arenaScreen(now, text, pts) {
    if (!world.arena) return;
    FS.scrT -= now ? 99 : 0;
    if (FS.scrT > 0) return;
    FS.scrT = 0.5;
    const mph = Math.round(Math.abs(veh.forwardSpeed) * (S.units === 'kmh' ? 3.6 : MPH)) + (S.units === 'kmh' ? ' KM/H' : ' MPH');
    world.arena.setScreen({ title: CARDEF.car || CARDEF.short.toUpperCase(), big: Math.round(FS.score).toLocaleString(), color: text ? '#a6ff1c' : '#ffffff',
      sub: text ? text + '  +' + Math.round(pts).toLocaleString() : FS.last || 'FREESTYLE', foot: mph + '  ·  ' + (FS.pend ? 'IN THE AIR' : 'SCORE') });
  }
  // ------------------------------------------------------------------ Mower Track lap timer
  // A lap counts when the car crosses the start / finish line (z = 0 on the front straight) heading up the straight, having
  // been round the far turn since the last time; the first crossing starts the clock. Best laps are kept per vehicle / class
  const LAP = { armed: false, far: false, t0: 0, n: 0, last: 0, prevZ: null, prevS: null, cp: 0 };
  // (the closed-loop tracks: the line is the start of the course's own centre line - a lap counts crossing it going the right
  // way having passed a third and two thirds of the way round, in that order, since the last crossing)
  const lapFmt = (t) => t >= 60 ? Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0') : t.toFixed(2);
  function trackLap() {
    const T = W.track, q = LAP.q || (LAP.q = {});
    W.trackQuery(veh.px, veh.pz, q);
    if (q.i < 0 || q.d > T.W / 2 + 8) { LAP.prevS = null; LAP.s = null; return; }       // (off in the scenery)
    const s = q.s, L = T.L; LAP.s = LAP.cp ? s : s > 0.8 * L ? s - L : s;
    if (s > 0.3 * L && s < 0.45 * L && !LAP.cp) LAP.cp = 1;
    if (s > 0.6 * L && s < 0.75 * L && LAP.cp === 1) LAP.cp = 2;
    if (LAP.prevS !== null && LAP.prevS > L - 40 && s < 40 && veh.vx * q.tx + veh.vz * q.tz > 0) {
      const now = veh.time;
      if (LAP.armed && LAP.cp === 2) {
        const t = now - LAP.t0; LAP.n++; LAP.last = t;
        S.lapBest = S.lapBest || {}; const B = S.lapBest[S.map] = S.lapBest[S.map] || {};
        const best = B[TKEY], pb = !best || t < best;
        if (pb) { B[TKEY] = t; saveS(); } ghostEnd(t);
        hud.toast(`Lap ${LAP.n}: ${lapFmt(t)}${pb ? (best ? ' · NEW BEST' : '') : ' · best ' + lapFmt(best)}${GH.msg ? ' · ' + GH.msg : ''}`, 3);
      } else if (!LAP.armed) hud.toast('Lap timing on - go!', 1.6);
      LAP.armed = true; LAP.cp = 0; LAP.t0 = now; ghostStart('f');
    }
    LAP.prevS = s;
  }
  function lapUpdate() {
    if (lapRace() && !OFFMODE) { LAP.armed = false; LAP.prevS = LAP.prevZ = null; return; }       // (racing the CPU: the race times the laps)
    if (TRKMAP && G.started && !OFFMODE) return trackLap();
    if (!MOWTRACK || !G.started) return;
    const M = W.MOWT, z = veh.pz, onStraight = Math.abs(veh.px - M.R) < M.W / 2 + 1;
    if (z < -M.SL - M.R * 0.6) LAP.far = true;
    if (LAP.prevZ !== null && LAP.prevZ > 0 && z <= 0 && onStraight && veh.vz < 0) {
      const now = veh.time;                                 // (physics time: the menu doesn't run the clock)
      if (LAP.armed && LAP.far) {
        const t = now - LAP.t0; LAP.n++; LAP.last = t;
        S.mowBest = S.mowBest || {};
        const best = S.mowBest[TKEY], pb = !best || t < best;
        if (pb) { S.mowBest[TKEY] = t; saveS(); } ghostEnd(t);
        hud.toast(`Lap ${LAP.n}: ${t.toFixed(2)} s${pb ? (best ? ' · NEW BEST' : '') : ' · best ' + best.toFixed(2)}${GH.msg ? ' · ' + GH.msg : ''}`, 3);
      } else if (!LAP.armed) hud.toast('Lap timing on - go!', 1.6);
      LAP.armed = true; LAP.far = false; LAP.t0 = now; ghostStart('f');
    }
    LAP.prevZ = z;
  }
  function arenaUpdate(dt) {
    if (!FREESTYLE) return;
    const Wh = veh.wheels;
    // junk cars dent under the tyres - and under the chassis, which rides over the roofs between the tyre tracks
    const crushAt = (x, z, f) => {
      const k = W.arenaCrush(x, z, f, dt);
      if (k < 0) return;
      const c = W.ARENA_CARS[k], gy = groundH(x, z);
      if (c.glassEv) {                                        // the cabin caves in: glass everywhere
        c.glassEv = 0;
        if (world.arena) world.arena.burst(c.x, Math.max(gy, 0.6) + 0.2, c.z, c.glassN > 1 ? 30 : 45);
        audio.event('glass', 1); audio.event('crunch', 1.2); input.rumble(0.9, 0.7, 220); G.shake = Math.max(G.shake, 0.18);
      }
      if (c.dd > 0.05) {                                      // metal folding: a crunch, a puff of rust and dirt
        audio.event('crunch', clamp(c.dd * 2.5, 0.35, 1.3)); input.rumble(0.55, 0.45, 110);
        for (let q = 0; q < 3; q++) smoke.emit(x + (Math.random() - 0.5) * 0.8, gy + 0.15, z + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.5, 0.6 + Math.random(), (Math.random() - 0.5) * 1.5, 0.45, 1.8, 1.2, 0.22, 1.2);
        c.dd = 0;
      }
      if (!FS.crushed.has(k) && (c.cab > 0.4 || c.level > 0.2)) { FS.crushed.add(k); trick('CAR CRUSH', 150); G.shake = Math.max(G.shake, 0.15); }
    };
    if (ARENAMAP) {
      for (const w of Wh) if (w.contact) crushAt(w.cpx, w.cpz, w.Fz);
      const bh = veh.bodyHits || [];
      for (let i = 0; i < bh.length; i += 3) crushAt(bh[i], bh[i + 1], bh[i + 2]);
    }
    if (world.arena) world.arena.update(dt);
    // fresh cars once they're all flat and the truck is well clear of the pile
    if (ARENAMAP && FS.crushed.size === W.ARENA_CARS.length && Math.hypot(veh.px - W.ARENA_CARS[0].x, veh.pz) > 30) { W.arenaResetCars(); FS.crushed.clear(); hud.toast('The crew hauls in fresh junk cars', 2.5); }
    // body axes
    const { qx, qy, qz, qw } = veh;
    const ax = [1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy + qz * qw), 2 * (qx * qz - qy * qw)];            // right
    const ay = [2 * (qx * qy - qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz + qx * qw)];            // up
    const af = [-2 * (qx * qz + qy * qw), -2 * (qy * qz - qx * qw), -(1 - 2 * (qx * qx + qy * qy))];       // forward
    const wv = [veh.wx, veh.wy, veh.wz], dot = (a) => a[0] * wv[0] + a[1] * wv[1] + a[2] * wv[2];
    const air = veh.airborne, up = ay[1], v = Math.hypot(veh.vx, veh.vz);
    if (air) {
      FS.air += dt; FS.maxH = Math.max(FS.maxH, veh.py - groundH(veh.px, veh.pz) - sp.cgHeight);
      FS.rot[0] += dot(ax) * dt; FS.rot[1] += dot(af) * dt; FS.rot[2] += dot(ay) * dt;
      if (FS.air > 0.4) FS.pend = true;
    } else if (FS.air > 0 && !(FS.land > 0)) {          // (just down: once, or it'd be down afresh every frame, and never judged)
      if (FS.air > 0.45) FS.land = 1.2;
      else { FS.air = 0; FS.maxH = 0; FS.rot = [0, 0, 0]; FS.pend = null; }
    }
    // judge a landing a moment later: still on its wheels?
    if (FS.land > 0 && !air) {
      FS.land -= dt;
      if (up < 0.3) { hud.toast('CRASH!  No score', 2); FS.land = -1; FS.air = 0; FS.maxH = 0; FS.rot = [0, 0, 0]; FS.pend = null; FS.last = 'CRASH'; arenaScreen(true); }
      else if (FS.land <= 0) {
        const parts = []; let pts = 0;
        const p = FS.rot[0] * 57.3, r = FS.rot[1] * 57.3, y = FS.rot[2] * 57.3;
        const nP = Math.floor((Math.abs(p) + 60) / 360), nR = Math.floor((Math.abs(r) + 60) / 360), nY = Math.floor((Math.abs(y) + 45) / 360);
        if (nP) { parts.push((nP > 1 ? nP + '× ' : '') + (p > 0 ? 'BACKFLIP' : 'FRONT FLIP')); pts += 1500 * nP; }
        if (nR) { parts.push((nR > 1 ? nR + '× ' : '') + 'BARREL ROLL'); pts += 1200 * nR; }
        if (nY) { parts.push(nY * 360 + ' SPIN'); pts += 600 * nY; }
        if (FS.air > 1.0 || parts.length) { parts.unshift(`${FS.air > 1.6 ? 'HUGE AIR' : 'BIG AIR'} ${FS.air.toFixed(1)} s`); pts += FS.air * 120 + Math.max(0, FS.maxH) * 25; }
        else if (FS.air > 0.45) { parts.unshift('AIR ' + FS.air.toFixed(1) + ' s'); pts += FS.air * 60; }
        if (parts.length) trick(parts.join(' + '), pts);
        FS.land = -1; FS.air = 0; FS.maxH = 0; FS.rot = [0, 0, 0]; FS.pend = null;
      }
    }
    // two-wheel skills
    const fOn = Wh[0].contact || Wh[1].contact, rOn = Wh[2].contact || Wh[3].contact;
    const pitch = Math.asin(clamp(af[1], -1, 1)) * 57.3;
    if (!air && rOn && !fOn && up > 0.2) { FS.wh += dt; if (pitch > 60) FS.sky = true; }
    else if (FS.wh > 0) { if (FS.wh > 0.9 && up > 0.3) trick(`${FS.sky ? 'SKY WHEELIE' : 'WHEELIE'} ${FS.wh.toFixed(1)} s`, FS.wh * (FS.sky ? 260 : 160)); FS.wh = 0; FS.sky = false; }
    if (!air && fOn && !rOn && up > 0.2) { FS.nw += dt; if (veh.forwardSpeed < -0.5) FS.nwBack = true; }
    else if (FS.nw > 0) { if (FS.nw > 0.6 && up > 0.3) trick(`${FS.nwBack ? 'MOONWALK' : 'NOSE WHEELIE'} ${FS.nw.toFixed(1)} s`, FS.nw * (FS.nwBack ? 320 : 240)); FS.nw = 0; FS.nwBack = false; }
    // donuts: spinning in place on the ground
    const yawR = dot(ay);
    if (!air && Math.abs(yawR) > 1.4 && v > 1.5 && up > 0.6) { FS.don += yawR * dt; FS.donQ = 0; }
    else if (FS.don !== 0) {
      FS.donQ += dt;
      if (FS.donQ > 0.6) { const n = Math.floor(Math.abs(FS.don) / (2 * Math.PI)); if (n >= 1) trick(n > 1 ? `DONUTS ×${n}` : 'DONUT', 250 * n); FS.don = 0; FS.donQ = 0; }
    }
    if (G.started) arenaScreen(false);
  }

  // ------------------------------------------------------------------ attract camera (before start)
  function attractCamera(t) {
    const r = 7.5 * CAMK, ang = t * 0.15;
    camera.position.set(veh.px + Math.cos(ang) * r, veh.py + 1.2 * CAMH, veh.pz + Math.sin(ang) * r);
    const gh = groundH(camera.position.x, camera.position.z) + 0.6;
    if (camera.position.y < gh) camera.position.y = gh;
    camera.lookAt(veh.px, veh.py + 0.1, veh.pz);
    camera.fov = 45; camera.near = 0.1; camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ main loop
  let last = performance.now(), worldT = 0, fpsT = 0, frames = 0;
  // ------------------------------------------------------------------ online play (net.js)
  // One of you hosts a room (a 5-letter code), the others join it; everyone drives their own car (any car) on the host's
  // map. Each game runs its own car and sends its pose ~10 times a second; the others' cars are drawn from those, ~130 ms
  // behind real time so there's always a pose either side to blend between (a little ahead of the last one on a
  // hiccup). They're solid - you can bump them (each game pushes its own car out) - their engines play from where they
  // are, and their names float over them
  const ONLINE = { net: null, ghosts: new Map(), pending: {}, sendT: 0, profT: 0, lastProf: '', boxes: [], busy: false, status: '', err: '', reloading: false,
    wantIn: false, carT: 0, lastCar: '', hitOut: {}, lastPub: 0 };
  const NET_DELAY = 130, NET_SEND = 0.1, VOICES = 6;
  if (!S.netName) { S.netName = 'Driver ' + Math.floor(100 + Math.random() * 900); saveS(); }
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inRoom = () => !!(ONLINE.net && ONLINE.net.code);
  // (in a room the host picks the car too: the others can't change it, or its setup)
  function carLocked(silent) {
    if (!inRoom() || ONLINE.net.isHost) return false;
    if (!silent) hud.toast('Online: the host picks the car', 2.5);
    return true;
  }
  // the host's car and its setup, as it goes out with the room: the car, its version / class / engine, the Demon's
  // fuel, the transmission, the tyres, the off-road package and the tune (no undefined: the database won't take it)
  function carSetup() {
    const m = MORE_CARS.find((x) => x.id === S.car);
    return JSON.parse(JSON.stringify({ c: S.car, o: m && m.optKey ? S[m.optKey] || '' : '', fuel: S.fuel, trans: S.trans, rear: S.rearTire, dp: S.dpRear || 'etdrag', off: (S.offroad && S.offroad[S.car]) || false, tune }));
  }
  // (a joiner's own car, kept while they drive the host's, back when they leave)
  const OWN_KEYS = ['car', 'fuel', 'trans', 'rearTire', 'dpRear', 'offroad', 'tcMode'].concat(MORE_CARS.filter((m) => m.optKey).map((m) => m.optKey));
  function ownCarKeep() { ownBack(); if (!S.netOwn) S.netOwn = JSON.parse(JSON.stringify(OWN_KEYS.reduce((o, k) => { o[k] = S[k]; return o; }, {}))); }
  // (the host's tune goes on the car live; your own tune for it stays saved as it was)
  let tuneOwnKept = false;
  function hostTune(t) {
    if (!t) return;
    if (!tuneOwnKept) { tuneOwnKept = true; S.tune[TKEY] = JSON.parse(JSON.stringify(tune)); }
    Object.assign(tune, tuneDefaults(), t); applyTune();
  }
  function ownCarBack() {
    const own = S.netOwn;
    if (tuneOwnKept) { Object.assign(tune, tuneDefaults(), S.tune[TKEY]); S.tune[TKEY] = tune; tuneOwnKept = false; applyTune(); }
    if (!own) return;
    delete S.netOwn;
    const m = MORE_CARS.find((x) => x.id === own.car), k = m && m.optKey;
    const restart = own.car !== S.car || (k && own[k] && own[k] !== S[k]) || (own.car === 'demon' && own.fuel !== S.fuel);
    for (const key of OWN_KEYS) if (own[key] !== undefined) S[key] = own[key];
    saveS();
    if (restart) { hud.toast('Back in your own car…', 2.5); if (G.started) reloadInto(900); else setTimeout(() => location.reload(), 900); }
    else { applyVehicleSettings(); veh.tcMode = S.tcMode; }
  }
  // a joiner follows the host: their course, and their car set up their way. Changes that need a restart (the course,
  // the car, its version, the Demon's fuel) reload the game - it rejoins by itself; the rest goes on live
  function followHost(m) {
    if (!inRoom() || !m) return;
    let why = '';
    if (ONLINE.net.isHost) {
      const oc = OFFMODE ? OFF_CODE : null;
      // (the host's map is the room's - and course; not while this page is on its way to a new one)
      if (!ONLINE.reloading && ((m.map && m.map !== S.map) || (OFFMODE && m.off !== oc))) ONLINE.net.setMap(S.map, oc);
    } else {
      if (m.map && m.map !== S.map) { S.map = m.map; why = 'the ' + (MAP_NAMES[m.map] || m.map); }
      // (an offroad race: the host's course, from its code)
      if (GMODES[m.map] && m.off && m.off !== (OFFMODE && W.map === m.map ? OFF_CODE : '')) { const c = GMODES[m.map].parse(m.off); if (c) { S[GMODES[m.map].key] = c; if (!why) why = 'the host\'s ' + GMODES[m.map].what; } }
      const cs = m.car;
      if (cs && cs.c && (VEH.CARS[cs.c] || MORE_IDS.includes(cs.c))) {
        ownCarKeep();
        const mm = MORE_CARS.find((x) => x.id === cs.c), k = mm && mm.optKey;
        const restart = cs.c !== S.car || (k && cs.o && S[k] !== cs.o) || (cs.c === 'demon' && cs.fuel && S.fuel !== cs.fuel);
        if (restart) {
          // (a car that starts on its own traction-control mode starts on it here too)
          const o = mm && mm.options ? mm.options.find((x) => x[0] === cs.o) : null;
          S.tcMode = o && o[4] !== undefined ? o[4] : mm && mm.tc !== undefined ? mm.tc : S.tcMode;
        }
        S.car = cs.c; if (k && cs.o) S[k] = cs.o;
        if (cs.fuel) S.fuel = cs.fuel;
        if (cs.trans) S.trans = cs.trans;
        if (cs.rear) S.rearTire = cs.rear;
        if (cs.dp) S.dpRear = cs.dp;
        S.offroad = Object.assign({}, S.offroad, { [cs.c]: typeof cs.off === 'string' ? cs.off : !!cs.off });
        if (restart) why = (why ? why + ' and ' : '') + 'the host\'s ' + carLabel(cs.c, cs.o);
        else if (!why && !ONLINE.reloading) { hostTune(cs.tune); applyVehicleSettings(); if (G.menu) renderMenu(); }
      }
    }
    if (!why) return;
    saveS();
    if (ONLINE.reloading) return;
    ONLINE.reloading = true;
    hud.toast('Following the host: loading ' + why + '…', 3);
    if (G.started || ONLINE.wantIn) reloadInto(900); else setTimeout(() => location.reload(), 900);
  }
  // (in a room the host picks the map)
  function mapLocked() {
    if (!inRoom() || ONLINE.net.isHost) return false;
    hud.toast('Online: the host picks the map', 2.5);
    return true;
  }
  const optOf = () => CARDEF.engine || CARDEF.cls || '';
  function carLabel(id, opt) {
    const m = MORE_CARS.find((x) => x.id === id), o = m && m.options ? m.options.find((x) => x[0] === opt) : null;
    const d = VEH.CARS[id];
    const n = m ? m.btn || m.name : d ? d.short || d.name : id, w = o ? o[1] : '';       // (a version named after the car: not the name twice)
    return (n + ' ' + (w.toLowerCase().startsWith(n.toLowerCase()) ? w.slice(n.length).trim() : w)).trim();
  }
  function netProfile() {
    return { n: String(S.netName || 'Driver').slice(0, 16), c: S.car, o: optOf(), p: S.paint, tf: tireF(), tr: tireR(), js: JET ? +jetSize().toFixed(2) : STOCK.turbo ? tune.turboSize || 1 : 1, cd: +(sp.cgDrop || 0).toFixed(3), ...(STOCK.tunedBar ? { wb: sp.wheelieBar ? 1 : 0 } : {}) };
  }
  // (paint, tyres, a tune that grows the jet: sent when they change)
  function netProfileSync() {
    if (!inRoom()) return;
    const p = netProfile(), k = JSON.stringify(p);
    if (k !== ONLINE.lastProf) { ONLINE.lastProf = k; ONLINE.net.setProfile(p); }
  }
  const netErr = (e) => {
    const m = String((e && e.message) || e);
    return /auth\/(?!admin-restricted|operation-not-allowed|network)/i.test(m) ? 'Firebase wouldn\'t sign you in as a guest (' + m.replace(/^.*(auth\/[\w-]+).*$/s, '$1') + ')'
      : /permission|denied/i.test(m) ? 'Firebase refused it - have the database rules been published?'
      : /admin-restricted|operation-not-allowed/i.test(m) ? 'Anonymous sign-in is off in the Firebase project (Authentication → Sign-in method)'
        : /network|fetch|import|load/i.test(m) ? 'Could not reach Firebase - check your internet connection' : m;
  };
  function netCreate() {
    if (ONLINE.net) return ONLINE.net;
    ONLINE.net = window.HCNet.create({
      onStatus: (m) => { ONLINE.status = m; renderOnlineIfOpen(); netTitle(); },
      onMeta: (m) => { raceMeta(m); followHost(m); },
      onRoomGone: () => { hud.toast('The room has closed', 3); onlineLeave(); },
      onPlayer: (uid, prof) => ghostProfile(uid, prof),
      onLeave: (uid) => ghostRemove(uid, true),
      onState: (uid, st) => {
        if (!Array.isArray(st)) return;
        const g = ONLINE.ghosts.get(uid);
        if (!g) { ONLINE.pending[uid] = st; return; }
        const sn = g.snaps;
        if (sn.length && st[0] <= sn[sn.length - 1][0]) return;             // (out of order)
        sn.push(st); if (sn.length > 30) sn.splice(0, sn.length - 30);
        hitsIn(g, st);
      },
    });
    return ONLINE.net;
  }
  // (after: what else was picked with it - the car, a new course - to put in place before the reload onto the map)
  async function onlineHost(to, off, after) {
    if (ONLINE.busy) return;
    ONLINE.busy = true; ONLINE.err = ''; renderOnlineIfOpen();
    try {
      const net = netCreate(), map = MAP_NAMES[to] ? to : S.map;
      await net.hostRoom(map, netProfile(), off || modeCode(map));
      ONLINE.lastProf = JSON.stringify(netProfile());
      S.netRoom = net.code; saveS();
      if (after) {
        // (not on it yet: load it - the room's rejoined after the reload)
        ONLINE.reloading = true; after(); saveS();
        hud.toast('Room ' + net.code + ' is open - loading the ' + MAP_NAMES[map] + '…', 4);
        reloadInto(1200);
      } else hud.toast('Room ' + net.code + ' is open - give your friends the code', 5);
    } catch (e) { ONLINE.err = netErr(e); console.warn(e); }
    ONLINE.busy = false; renderOnlineIfOpen(); netTitle();
  }
  async function onlineJoin(code, auto) {
    if (ONLINE.busy) return;
    code = String(code || '').trim().toUpperCase();
    if (!/^[A-Z2-9]{5}$/.test(code)) { ONLINE.err = 'Room codes are 5 letters / numbers'; renderOnlineIfOpen(); return; }
    ONLINE.busy = true; ONLINE.err = ''; renderOnlineIfOpen();
    try {
      const net = netCreate();
      const meta = await net.joinRoom(code, netProfile());
      if (S.cpu !== 'off') { S.cpu = 'off'; if (CPU.built) cpuGone(); }          // (the computer's cars stay home)
      ONLINE.lastProf = JSON.stringify(netProfile());
      S.netRoom = net.code; saveS();
      followHost(meta);
      if (!auto && !ONLINE.reloading) hud.toast('Joined room ' + net.code, 3);
    } catch (e) {
      ONLINE.err = netErr(e); console.warn(e);
      if (auto) { S.netRoom = null; saveS(); hud.toast('Couldn\'t rejoin room ' + code + ': ' + ONLINE.err, 5); }
    }
    ONLINE.busy = false; renderOnlineIfOpen(); netTitle();
  }
  async function onlineLeave() {
    S.netRoom = null; saveS(); RACE.go = null; RACE.hold = null; ONLINE.lastCar = '';
    for (const uid of [...ONLINE.ghosts.keys()]) ghostRemove(uid, false);
    if (ONLINE.net) { try { await ONLINE.net.leaveRoom(); } catch (e) { /* offline */ } }
    ownCarBack();
    renderOnlineIfOpen(); netTitle();
  }
  function renderOnlineIfOpen() { if (G.menu) renderMenu(); }

  // ---- the other players' cars
  const TIRE_OK = (t) => (t && VEH.TIRES[t] ? t : null);
  function setTag(g, name) {
    g.name = name;
    if (g.tag) { scene.remove(g.tag); g.tag.material.map.dispose(); g.tag.material.dispose(); }
    const c = document.createElement('canvas'), x = c.getContext('2d');
    const font = 'bold 32px "Segoe UI", Arial, sans-serif';
    x.font = font;
    const w = Math.ceil(Math.min(250, x.measureText(name).width + 30)), h = 46;
    c.width = w; c.height = h;
    x.font = font;
    x.fillStyle = 'rgba(10,10,12,0.7)'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#e8313a'; x.fillRect(0, h - 4, w, 4);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, w / 2, (h - 4) / 2 + 1);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const tw = 2.6 * (w / 256), th = 0.65 * (h / 64);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    spr.userData.nameTag = true; spr.userData.tw = tw; spr.userData.th = th;
    spr.scale.set(tw, th, 1); spr.renderOrder = 20; spr.visible = false; scene.add(spr);
    g.tag = spr;
  }
  function disposeTree(o) {
    o.traverse((m) => {
      if (m.geometry) m.geometry.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const mt of mats) { if (mt.map) mt.map.dispose(); mt.dispose(); }
    });
  }
  function ghostProfile(uid, prof) {
    if (!prof || typeof prof !== 'object') return;
    prof.n = String(prof.n || 'Driver').slice(0, 18);
    let g = ONLINE.ghosts.get(uid);
    const key = [prof.c, prof.o, prof.tf, prof.tr].join('|');
    if (g && g.key === key) {
      if (g.prof.p !== prof.p) { g.model.setPaint(prof.p); ghostBatch(g); g.warm = false; }
      // (its engine a different size: merged again round the new one, or the fan stuck out of a casing still the old size)
      if (g.model.setJetSize && (g.prof.js || 1) !== (prof.js || 1)) { if (g.bat) { g.bat.undo(); g.bat = null; } g.model.setJetSize(prof.js || 1); ghostBatch(g); g.warm = false; }
      if (g.model.setBar && !g.prof.wb !== !prof.wb) { if (g.bat) { g.bat.undo(); g.bat = null; } g.model.setBar(prof.wb); ghostBatch(g); g.warm = false; }
      if (g.name !== prof.n) setTag(g, prof.n);
      g.prof = prof;
      renderOnlineIfOpen();
      return;
    }
    const snaps = g ? g.snaps : ONLINE.pending[uid] ? [ONLINE.pending[uid]] : [];
    delete ONLINE.pending[uid];
    if (g) ghostRemove(uid, false); else if (!uid.startsWith('cpu')) hud.toast(prof.n + ' joined', 3);
    try {
      const def = defOf(prof.c, prof.o);
      const gv = new VEH.Vehicle({ C: W.C, ground: W.ground, collidersNear: (x, z, r, c, b) => { c.length = 0; b.length = 0; } }, Object.assign({}, def.spec));
      const tf = TIRE_OK(prof.tf) || gv.spec.frontTire, tr = TIRE_OK(prof.tr) || gv.spec.rearTire;
      gv.setTires(tf, tr);
      const model = buildModel(prof.c, def, gv.spec, prof.p);
      model.setTires(tf, tr); model.setPaint(prof.p);
      if (model.setInteriorVisible) model.setInteriorVisible(true, false);
      if (model.setJetSize) model.setJetSize(prof.js || 1);
      if (model.setBar) model.setBar(prof.wb);
      // (no headlight spot lights on the others' cars: a light joining the scene recompiles every material - a hitch)
      const lights = []; model.root.traverse((o) => { if (o.isLight) lights.push(o); });
      for (const l of lights) l.parent.remove(l);
      if (Array.isArray(model.headlights)) model.headlights.length = 0;
      model.root.visible = false;
      scene.add(model.root);
      const flm = new FX.Flames(THREE, model.root, model.exhaustTips || [], { size: flameSize(gv.spec) });
      g = { uid, prof, key, def, gv, model, flm, snaps, spin: [0, 0, 0, 0], ev: null, voice: null, hitIn: null, hitQ: [], localHitT: 0, softT: 0, snd: engSndFor(prof.c, def), emit: [0, 0, 0, 0], big: !!CC_CARS[prof.c] || ['puller', 'dragster', 'monster', 'avenger', 'kart', 'mower'].includes(prof.c), dist: 1e9, box: null };
      setTag(g, prof.n);
      ghostBatch(g);
      ONLINE.ghosts.set(uid, g);
    } catch (e) { console.warn('could not build the other car', prof, e); }
    renderOnlineIfOpen();
  }
  // ---- drawing the others cheaply: their fixed parts merged (batch.js), found out by working everything that can move
  function ghostBatch(g) {
    if (g.bat) { g.bat.undo(); g.bat = null; }
    const m = g.model, vis = m.root.visible, ex = exercise(m); DIRT.dress(THREE, m, g.gv.spec);
    m.root.visible = true;
    try { g.bat = HCBatch.make(THREE, m, ex); } catch (e) { console.warn('batching', e); g.bat = null; }
    m.root.visible = vis;
  }
  // (everything on a car that can move or light up, moved and lit)
  function exercise(m) {
    const W4 = (m.wheels || []).filter(Boolean), pos = W4.map((w) => w.corner.position.clone()), sw = m.steerWheel && m.steerWheel.rotation.z;
    const turn = (a, q) => () => { W4.forEach((w, i) => { if (i < 2) w.corner.rotation.y = a; w.spin.rotation.x = q; }); if (m.afterWheels) m.afterWheels(); };          // (handlebars, and the arms on them, follow the front wheels)
    const lights = (b, r, h, n) => () => m.setLights({ brake: b, reverse: r, headlights: h, night: n });
    const wheels = (d) => () => { W4.forEach((w, i) => { w.corner.position.y = pos[i].y + d * (i % 2 ? 1 : -0.6); }); if (m.afterWheels) m.afterWheels(); };
    const ex = [lights(false, false, false, false), lights(true, false, false, false), lights(false, true, false, false), lights(false, false, true, false), lights(true, true, true, true), lights(false, false, false, false),
      () => { if (m.steerWheel) m.steerWheel.rotation.z = sw + 1; }, () => { if (m.steerWheel) m.steerWheel.rotation.z = sw; }, wheels(0.06), wheels(-0.05), wheels(0.22), wheels(-0.2), wheels(0),          // (a long way up and down too: the top of a shock hardly turns)
      () => { W4.forEach((w, i) => { if (i > 1) w.corner.rotation.y = 0.3; }); if (m.afterWheels) m.afterWheels(); }, () => { W4.forEach((w, i) => { if (i > 1) w.corner.rotation.y = 0; }); if (m.afterWheels) m.afterWheels(); },
      turn(0.35, 1), turn(-0.3, 2), turn(0, 0)];
    if (m.setRider) ex.push(() => m.setRider(25), () => m.setRider(8), () => m.setRider(0));
    if (m.setJet) ex.push(() => m.setJet(1, 1, 1, 0.1), () => m.setJet(0.4, 0, 0.5, 0.1), () => m.setJet(0, 0, 0, 0.1));
    if (m.setEngine) for (const k of [0.3, 1]) ex.push(() => m.setEngine({ spec: {}, running: true, rpm: () => 8000, spool: k }, 0.1));
    if (m.setFlaps) ex.push(() => m.setFlaps(1), () => m.setFlaps(0.5), () => m.setFlaps(0));
    if (m.setChute) ex.push(() => m.setChute(true, 1, 1), () => m.setChute(false, 0, 1));
    return ex;
  }
  // which of them are drawn, and how much of them, now the camera's where it'll be this frame. One that's out of sight
  // is still there - it drives, it's solid, you hear it - it's only not drawn: far enough off that its shadow isn't in the
  // picture either. From the driver's seat they're all drawn: the mirrors look behind
  const _fr = new THREE.Frustum(), _fm = new THREE.Matrix4(), _fs = new THREE.Sphere();
  // your own car's shadow and depth, from its fixed parts in one (batch.js): half of all there was to draw in a race. Not from the
  // driver's seat, where what's in the way of the camera is hidden
  let ownB = null, ownN = 0;
  // And drawn from them too, like the others' cars: it was 230 things to draw, for some 40 materials. Something merged that turns out to
  // move is by itself from then on (a few of them looked at every frame); should that keep happening, it's drawn as it is
  let ownM = null, ownBad = 0; const ownApart = new Set();
  function ownDrop() { if (ownM) { ownM.undo(); ownM = null; AO.mark(); } }
  function ownExercise(m, v) {
    const ex = exercise(m), like = (o) => Object.assign(Object.create(v), o);
    if (m.setRider) for (const riderD of [0.3, -0.3, 0]) ex.push(() => { for (let i = 0; i < 30; i++) m.setRider(12, like({ riderD })); });         // (hanging off the inside of a turn)
    if (m.setEngine) for (const k of [0.3, 1]) ex.push(() => m.setEngine(like({ spool: k, boost: 10 * k, eOmega: 300 * k }), 0.1));
    return ex;
  }
  // its lamps as they are now. (switched off, the headlights stay in the scene at no brightness: a light joining or leaving it has every shader
  // compiled again, seconds of it)
  function ownLights() {
    const night = world.preset === 'night';
    car.setLights({ brake: veh.input.brake > 0.04 || veh.lineLockActive, reverse: veh.gear < 0 && !veh.park, headlights: G.lightsOn || night, night });
    for (const h of car.headlights || []) h.visible = true;
  }
  function ownMerge() {
    ownDrop(); if (ownBad > 3 || TANK) return; const w = [0, 1, 2, 3].map((i) => { const q = car.wheels[i]; return q && [q.corner.position.clone(), q.corner.rotation.y, q.spin.rotation.x]; }), ex = ownExercise(car, veh);
    try { ownM = HCBatch.make(THREE, car, ex, { lite: false, apart: ownApart }); } catch (e) { console.warn('batching your car', e); ownM = null; ownBad = 9; }
    w.forEach((q, i) => { if (q) { const c = car.wheels[i]; c.corner.position.copy(q[0]); c.corner.rotation.y = q[1]; c.spin.rotation.x = q[2]; } }); if (car.afterWheels) car.afterWheels(); ownLights(); AO.mark();          // (its lamps too: trying them all left them off for a frame, and the game stood still for five seconds)
  }
  function ownBatch() {
    const use = G.started && cam.mode !== 2 && !G.debugCam && !G.menu; ownN++;
    if (ownBad <= 3 && !TANK) {
      if (!ownM && use) ownMerge();
      if (ownM) {
        if (ownM.use(use)) AO.mark(); const odd = use && ownM.check(10);
        if (odd) { ownApart.add(odd); ownBad++; LOG.add('game', 'part of your car moved that was taken for fixed: ' + (odd.name || (odd.material && odd.material.name) || odd.type) + '. Drawn by itself from now on'); ownMerge(); }
        return;
      }
    }
    if (ownB && ownB.root !== car.root) { ownB = null; }
    if (!ownB) { if (!use) return; ownB = HCBatch.own(THREE, car); ownB.root = car.root; ownN = 0; }
    if (!ownB.built) { if (use && ownN % 8 === 0) { ownB.learn(); if (ownN >= 72) { ownB.build(); AO.mark(); } } return; }
    if (ownB.use(use)) { AO.mark(); ownN = 1; return; }
    if (use && ownN % 24 === 0 && ownB.check()) AO.mark();
  }
  // (the driver in your car while you're watching: its name over it, like the others')
  const OWNT = {};
  function ownTag() {
    const A = CPU.auto, on = !!A && !A.gone && CPU.built && G.started && !G.menu; if (!on) { if (OWNT.tag) OWNT.tag.visible = false; return; }
    if (!OWNT.tag || OWNT.name !== A.n) setTag(OWNT, A.n);
    const d = Math.hypot(camera.position.x - veh.px, camera.position.y - veh.py, camera.position.z - veh.pz); OWNT.tag.visible = (d < 450 && cam.mode !== 2 || !!CPU.eye) && !(cam.cine && d < (CPU.eye ? 14 : 70));          // (filming it, it's already said who it is)
    OWNT.tag.position.set(veh.px, veh.py + sp.bodyTop + 0.75, veh.pz); OWNT.tag.scale.set(OWNT.tag.userData.tw || 2.6, OWNT.tag.userData.th || 0.65, 1).multiplyScalar(1 + clamp((d - 30) / 200, 0, 1.5));
  }
  function ghostCull() {
    ownBatch(); ownTag();
    if (!ONLINE.ghosts.size) return;
    camera.updateMatrixWorld(); _fr.setFromProjectionMatrix(_fm.multiplyMatrices(camera.projectionMatrix, _fm.copy(camera.matrixWorld).invert()));
    const many = ONLINE.ghosts.size > 3, seat = cam.mode === 2 && (cam.seatG ? (cam.seatG.model.mirrors || []).length : car.mirrors.length) > 0;
    for (const g of ONLINE.ghosts.values()) {
      const r = g.model.root; if (!g.here) { r.matrixWorldAutoUpdate = true; continue; }
      _fs.center.copy(r.position); _fs.radius = 5 + (g.gv.spec.bodyRear - g.gv.spec.bodyFront || 5);
      // (from the driver's seat, one that's only in the mirrors: small, and without a shadow)
      const d = camera.position.distanceTo(r.position), ahead = _fr.intersectsSphere(_fs), see = d < 30 || ahead || (seat && d < 160), glass = seat && !ahead && d > 12;
      r.visible = see; r.matrixWorldAutoUpdate = see;
      if (g.bat && see) g.bat.detail(glass ? (d > 40 ? 3 : 2) : many ? (d > 70 ? 3 : d > 45 ? 2 : d > 7 ? 1 : 0) : d > 90 ? 3 : d > 25 ? 1 : 0);
    }
  }
  function ghostRemove(uid, announce) {
    const g = ONLINE.ghosts.get(uid);
    if (!g) return;
    if (cam.seatG === g) cam.seatG = null;
    ONLINE.ghosts.delete(uid); delete ONLINE.hitOut[uid]; if (g.bat) { g.bat.undo(); g.bat = null; }          // (all its parts back, so they're all cleared away)
    scene.remove(g.model.root); disposeTree(g.model.root);
    if (g.tag) { scene.remove(g.tag); g.tag.material.map.dispose(); g.tag.material.dispose(); }
    if (g.voice) g.voice.remove();
    if (announce) hud.toast(g.prof.n + ' left', 3);
    renderOnlineIfOpen();
  }

  // ---- the pose we send: [t, x, y, z, qx, qy, qz, qw, vx, vy, vz, steer, rearSteer, s0-3, omega0-3, rpm, load, throttle,
  // boost, flags, shifts, pops, jetN, afterburner, chute, points, bumps given { uid: [impulse x, z (running totals), contact
  // x, z, when] } or 0, (when there's smoke: 7 numbers a wheel)]
  const r2 = (x) => Math.round(x * 100) / 100, r3 = (x) => Math.round(x * 1000) / 1000, r4 = (x) => Math.round(x * 1e4) / 1e4;
  function netState() {
    const fl = (veh.input.brake > 0.04 || veh.lineLockActive ? 1 : 0) | (veh.gear < 0 && !veh.park ? 2 : 0) | (G.lightsOn || world.preset === 'night' ? 4 : 0)
      | (veh.running ? 8 : 0) | (G.horn ? 16 : 0) | (veh.nosActive ? 32 : 0) | (veh.cranking ? 64 : 0) | (veh.fuelCut ? 128 : 0);
    const load = veh.running ? clamp(veh.thrEff * veh.tcCut * veh.escCut * (veh.shiftCut || 1), 0, 1) : 0;
    const a = [Math.round(ONLINE.net.serverNow()), r2(veh.px), r2(veh.py), r2(veh.pz), r4(veh.qx), r4(veh.qy), r4(veh.qz), r4(veh.qw), r2(veh.vx), r2(veh.vy), r2(veh.vz),
      r3(veh.steerAngle), r3(veh.rearSteerAngle || 0)];
    for (const w of veh.wheels) a.push(r3(w.s));
    for (const w of veh.wheels) a.push(Math.round(w.omega * 10) / 10);
    a.push(Math.round(veh.rpm()), r2(load), r2(veh.input.throttle), Math.round(veh.boost * 10) / 10, fl, veh.events.shift, veh.events.backfire, r2(veh.jetN || 0), r2(veh.jetAB || 0), r2(veh.chuteInfl || 0),
      Math.round(RACE.pts), Object.keys(ONLINE.hitOut).length ? ONLINE.hitOut : 0);
    if (G.smk.some((m) => m[0] > 0.5)) for (const m of G.smk) a.push(Math.round(m[0]), r2(m[1]), r2(m[2]), r2(m[3]), r2(m[4]), r2(m[5]), r2(m[6]));
    return a;
  }

  // ---- bumps between cars. Each game moves only its own car, and a car that hits another is stopped against it in its own
  // game before the other game ever sees it arrive - so the car that was hit never got pushed. Now whichever game works
  // a bump out sends the other car its share (equal and opposite, at the contact point) with its state: running totals
  // per car, so a lost or merged update loses nothing. The other game gives it to its car when the hit shows on its
  // screen (the same ~130 ms behind as the cars), unless it worked the same bump out itself (then it's already had it)
  function hitsOut() {
    for (const b of ONLINE.boxes) {
      if (!b.jx && !b.jz) continue;
      const g = ONLINE.ghosts.get(b.uid);
      // (and till their car shows it moving off, it only keeps us out of it - one bump, one push)
      if (g) { g.localHitT = 0.4; g.softT = Math.max(g.softT, 0.35); }
      const h = ONLINE.hitOut[b.uid] || (ONLINE.hitOut[b.uid] = [0, 0, 0, 0, 0]);
      h[0] = r2(h[0] - b.jx); h[1] = r2(h[1] - b.jz); h[2] = r2(b.cx); h[3] = r2(b.cz); h[4] = Math.round(ONLINE.net.serverNow());
      if (performance.now() - ONLINE.lastPub > 40) ONLINE.sendT = 0;       // (out now, not at the next tick)
    }
  }
  function hitsIn(g, st) {
    const e = st[32] && typeof st[32] === 'object' ? st[32][ONLINE.net.uid] : null;
    if (!e) { if (!g.hitIn) g.hitIn = [0, 0]; return; }
    if (!g.hitIn) { g.hitIn = [e[0], e[1]]; return; }          // (first sight: what came before isn't ours to feel)
    const dx = e[0] - g.hitIn[0], dz = e[1] - g.hitIn[1];
    g.hitIn = [e[0], e[1]];
    if (dx || dz) g.hitQ.push([dx, dz, e[2], e[3], e[4]]);
  }
  function hitsApply(g, dt) {
    g.localHitT -= dt; g.softT -= dt;
    const now = ONLINE.net.serverNow() - NET_DELAY;
    while (g.hitQ.length && g.hitQ[0][4] <= now) {
      const [jx, jz, cx, cz] = g.hitQ.shift();
      if (g.localHitT > 0) continue;
      veh.pushAt(jx, jz, cx, cz);
      g.softT = 0.4;           // (and its box just keeps them apart for a moment - no second push for the same bump)
    }
  }

  // ---- every frame: send ours, draw theirs
  const _gq = new THREE.Quaternion(), _gq2 = new THREE.Quaternion(), _gv = new THREE.Vector3(), _gu = new THREE.Vector3();
  const netNow = () => (ONLINE.net ? ONLINE.net.serverNow() : Date.now());
  function onlineTick(dt0) {
    const dt = dt0;
    if (inRoom()) hitsOut();
    if (inRoom()) {
      ONLINE.sendT -= dt;
      if (ONLINE.sendT <= 0 && G.started) { ONLINE.sendT = NET_SEND; ONLINE.lastPub = performance.now(); ONLINE.net.publish(netState()); }
      ONLINE.profT -= dt;
      if (ONLINE.profT <= 0) { ONLINE.profT = 2; netProfileSync(); }
      ONLINE.carT -= dt;
      if (ONLINE.carT <= 0 && ONLINE.net.isHost && !ONLINE.reloading) {
        ONLINE.carT = 1;
        const cs = carSetup(), k = JSON.stringify(cs);
        if (k !== ONLINE.lastCar) { ONLINE.lastCar = k; ONLINE.net.setCar(cs); }
      }
    }
    ONLINE.boxes.length = 0;
    hud.mmPlayers = null; hud.mmLead = false;
    if (!ONLINE.ghosts.size) { if (!CPU.auto) veh.draft = 1; return; }
    const now = netNow() - NET_DELAY, night = world.preset === 'night', dots = [], winds = [];
    const cp = camera.position;
    for (const g of ONLINE.ghosts.values()) {
      // (the CPU's car runs right here: drawn just as it is, and it stops when the game's paused)
      const sn = g.snaps, dt = g.cpu && G.paused ? 0 : dt0;
      if (g.cpu) { sn.length = 0; if (g.cpu.v) sn.push(cpuPose(g.cpu, now)); }
      if (g.cpu && g.cpu.gone) { sn.length = 0; g.st = null; }
      g.here = sn.length > 0; if (!g.here) { g.model.root.visible = false; g.tag.visible = false; continue; }
      while (sn.length > 2 && sn[1][0] <= now) sn.shift();
      let A = sn[0], B = sn.length > 1 ? sn[1] : null, u = 0, ext = 0;
      if (B && now >= B[0]) { A = B; B = null; }
      if (B) u = clamp((now - A[0]) / Math.max(1, B[0] - A[0]), 0, 1);
      else ext = clamp((now - A[0]) / 1000, 0, 0.35);
      const L = (k) => (B ? A[k] + (B[k] - A[k]) * u : A[k]), N = B || A;
      const x = L(1) + A[8] * ext, y = L(2) + A[9] * ext, z = L(3) + A[10] * ext;
      _gq.set(A[4], A[5], A[6], A[7]).normalize();
      if (B) _gq.slerp(_gq2.set(B[4], B[5], B[6], B[7]).normalize(), u);
      const m = g.model, gv = g.gv, cd = g.prof.cd || 0;
      if (!g.cpu) hitsApply(g, dt);
      m.root.visible = true;
      m.root.position.set(x, y, z); m.root.quaternion.copy(_gq);
      if (cd) m.root.position.add(_gv.set(0, cd, 0).applyQuaternion(_gq));
      const steer = L(11), rs = L(12);
      if (world.stakes) world.stakes.strike(m.root, m.wheels, gv.wheels, gv.spec, A[8], A[10], 0, g.cpu ? (sx, sz, hx, hz, kick) => { boardHit(g.cpu.v, sx, sz, hx, hz, kick); g.cpu.v.events.impact = 0; } : null);
      for (let i = 0; i < 4; i++) {
        const w = gv.wheels[i], vw = m.wheels[i];
        if (!vw) continue;
        vw.corner.position.set(w.mx, w.my - (gv.spec.cgDrop || 0) - L(13 + i), w.mz);
        vw.corner.rotation.y = -(i < 2 ? steer : rs);
        g.spin[i] = (g.spin[i] + L(17 + i) * dt) % (Math.PI * 2);
        vw.spin.rotation.x = vw.left ? g.spin[i] : -g.spin[i];
      }
      if (m.afterWheels) m.afterWheels();
      if (m.setRider) m.setRider(Math.hypot(A[8], A[10]));
      if (m.steerWheel) m.steerWheel.rotation.z = -steer * (gv.spec.steerRatio || 14);
      const fl = N[25] | 0;
      m.setLights({ brake: !!(fl & 1), reverse: !!(fl & 2), headlights: !!(fl & 4), night });
      if (m.setChute) m.setChute(L(30) > 0.01, L(30), 1);
      if (m.setFlaps) m.setFlaps(L(23), dt);
      if (m.setEngine) { const E = g.eng || (g.eng = { spec: gv.spec, rpm: () => E.r }); E.r = L(21); E.running = !!(fl & 8); E.spool = L(24) / (gv.spec.boostMax || 1); m.setEngine(E, dt); }
      if (m.setJet) m.setJet(L(28), L(29), L(22), dt);
      // pops and gear changes since the last pose
      if (!g.ev) g.ev = [N[26], N[27]];
      if (N[27] > g.ev[1]) { const v = 0.35 + 0.8 * Math.random() * (L(23) > 0.6 ? 0.8 : 1); g.flm.pop(v); if (g.voice) g.voice.event('pop', v); }
      if (N[26] > g.ev[0] && g.voice) g.voice.event('shift');
      g.ev[0] = N[26]; g.ev[1] = N[27];
      g.flm.update(dt, Math.hypot(A[8], A[10]));
      // the name over it
      const top = (gv.spec.bodyTop || 1) + 1.0;
      g.dist = Math.hypot(x - cp.x, y - cp.y, z - cp.z); g.near = g.dist * 7 / earshot(gv.spec);          // (near: as loud as something ordinary that far off)
      g.tag.visible = g.dist < 450 && G.started && !(cam.cine && g.dist < 14);
      g.tag.position.set(x, y + top, z);
      g.tag.scale.set(g.tag.userData.tw || 2.6, g.tag.userData.th || 0.65, 1).multiplyScalar(1 + clamp((g.dist - 30) / 200, 0, 1.5));
      // solid: a box on its footprint, moving with it (only when it's at our height - you can jump over one)
      const fx = -2 * (_gq.x * _gq.z + _gq.y * _gq.w), fz = -(1 - 2 * (_gq.x * _gq.x + _gq.y * _gq.y)), fln = Math.hypot(fx, fz) || 1;
      if (Math.abs(y - gv.spec.cgHeight - veh.py + sp.cgHeight) < 2.5) {
        const zc = (gv.spec.bodyFront + gv.spec.bodyRear) / 2;
        const soft = g.softT > 0;
        ONLINE.boxes.push({ x: x - fx / fln * zc, z: z - fz / fln * zc, hx: gv.spec.bodyHalfW, hz: (gv.spec.bodyRear - gv.spec.bodyFront) / 2, c: fz / fln, s: fx / fln,
          vx: soft ? veh.vx : L(8), vz: soft ? veh.vz : L(10), m: gv.spec.mass, ghost: true, uid: g.uid, zc, foot: gv.spec.foot, solid: gv.spec.solid, clear: gv.spec.clear, h: gv.spec.cgHeight + gv.spec.bodyTop });
      }
      dots.push({ x, z, r: g.cpu || null }); if (!CPU.auto) { const w = g.wind || (g.wind = {}); w.x = x; w.z = z; w.vx = A[8]; w.vz = A[10]; w.hw = gv.spec.bodyHalfW; w.hl = (gv.spec.bodyRear - gv.spec.bodyFront) / 2; w.cda = g.cda || (g.cda = VEH.Vehicle.cdaOf(gv.spec)); winds.push(w); }
      // its tyre smoke
      if (N.length > 33 && G.started) {
        // (dust a long way off: fewer puffs, and none too far away to see - or ten cars' worth of it leaves none for the ones in front of you)
        const far = Math.hypot(x - camera.position.x, z - camera.position.z), bud = far > 260 || !smoke.mesh.visible ? 0 : smoke.budget * clamp(1.25 - far / 160, 0.2, 1);
        for (let i = 0; bud && i < 4; i++) {
          const k = 33 + i * 7, small = S.dust === 'small', rate = N[k] * (small ? DUST_SMALL.rate : 1), cw = g.cpu && g.cpu.v ? g.cpu.v.wheels[i] : null, vw = m.wheels[i], gw = gv.wheels[i];
          if (!vw || (!(rate > 0.5) && !cw)) continue;
          const R = FX.wheel(THREE, wheelOf(g, i), vw.corner, m.root, i < 2 ? steer : rs, L(17 + i), gw.radius || gv.spec.wheelRadius || 0.35, ((gw.tire && gw.tire.width) || 0.3) / 2, A[8], A[9], A[10]);
          // (a landspeeder's wash over a lake comes off the water, not the bed)
          const gy = gv.spec.hover && W.hasWater ? Math.max(groundH(R.x, R.z), W.C.WATER_LEVEL) : groundH(R.x, R.z);
          // (the computer's cars: what they dig up is known. Another player's: told from the dust they send)
          if (!gv.spec.hover && !g.cpu) { const sh = N[k + 3]; if (sh > 0.3) dug(R, sh > 1.5 ? 4 : sh > 1.1 ? 3 : sh < 0.8 ? 6 : sh < 0.95 ? 1 : 2, clamp(N[k + 6] / 3, 0, 1.2), 0, gy, dt, far); }
          else if (cw && cw.contact && !gv.spec.hover && !(g.cpu.d && g.cpu.d.aloft) && (cw.surface !== 4 || MUDDY())) dug(R, cw.surface, digOf(cw.slipSpeed, cw.Fz), Math.hypot(A[8], A[10]), gy, dt, far);
          g.emit[i] += rate * dt * bud;
          if (g.emit[i] < 1) continue;
          smoke.setGround(gy); PF[1] = small ? Math.min(N[k + 1], DUST_SMALL.alpha) : N[k + 1]; PF[2] = small ? Math.min(N[k + 2], DUST_SMALL.size) : N[k + 2]; PF[3] = N[k + 3]; PF[4] = small ? Math.min(N[k + 4], DUST_SMALL.grow) : N[k + 4]; PF[5] = small ? Math.min(N[k + 5], DUST_SMALL.life) : N[k + 5]; PF[6] = small ? Math.min(N[k + 6], DUST_SMALL.up) : N[k + 6];
          while (g.emit[i] >= 1) { g.emit[i] -= 1; puff(R, PF, gy, dt); }
        }
      }
      // (a diesel's smoke: how far its turbo's up told from its boost)
      if (m.sootTips && m.sootTips.length && G.started && dt > 0 && g.dist < 160) { if (g.soot0 === undefined) g.soot0 = sootOf(g.prof.c, g.prof.o); m.root.updateMatrixWorld(); soot(dt, g.sootA || (g.sootA = {}), m, !!(fl & 8), g.soot0, clamp(L(22), 0, 1), g.cpu ? g.cpu.v.spool || 0 : clamp(L(24) / (gv.spec.boostMax || 1), 0, 1), L(21) / gv.spec.redlineRpm, A[8], A[9], A[10], 1); }
      g.st = { spd: Math.hypot(A[8], A[10]), rpm: L(21), load: L(22), thr: L(23), boost: L(24), fl, ab: L(29), sq: N.length > 33 ? clamp(Math.max(N[33], N[40], N[47], N[54]) / 120, 0, 1) : 0 };
    }
    // (your own slipstream; the driver of a car you're watching sees to its)
    if (!CPU.auto && !G.paused) { const w = UNIMODE ? 1 : VEH.Vehicle.slipstream(veh, winds, 1); veh.draft = (veh.draft || 1) + (w - (veh.draft || 1)) * Math.min(1, dt0 * 4); }
    // (watching another car: the arrow's that one, so CPU 1 - in your car - is a dot like the rest. The leader's on top)
    { const E = watched(); let L = dots; if (E) { L = dots.filter((p) => p.r !== E); if (!CPU.auto.gone) L.push({ x: veh.px, z: veh.pz, r: CPU.auto }); }
      const first = cpuFirst(), at = first && L.findIndex((p) => p.r === first); if (first && at >= 0) { const p = L.splice(at, 1)[0]; p.lead = true; L.push(p); }
      hud.mmLead = !!first && first === (E || CPU.auto || CPU.me); hud.mmPlayers = L; }
    // their engines: the nearest few get a voice of their own, placed where the car is
    if (audio.ready) {
      const f = _gv.set(0, 0, -1).applyQuaternion(camera.quaternion), up = _gu.set(0, 1, 0).applyQuaternion(camera.quaternion);
      audio.setListener(cp.x, cp.y, cp.z, f.x, f.y, f.z, up.x, up.y, up.z);
      // (a voice stays with its car until somebody else is a good deal nearer: a pack swaps places all the time)
      const on = [...ONLINE.ghosts.values()].filter((g) => g.st && g.here && g.dist < 400).sort((a, b) => a.near - b.near), T = performance.now(); let n = 0;
      for (const g of ONLINE.ghosts.values()) if (g.voice) { if (!g.st || !g.here || g.dist > 430) { g.voice.remove(); g.voice = null; } else n++; }
      for (const g of on) {
        if (g.voice) continue;
        if (n >= VOICES) {
          let f = null; for (const q of on) if (q.voice && T - q.voiceT > 1500 && (!f || q.near > f.near)) f = q;
          if (!f || g.near > f.near * 0.65 - 2) break;
          f.voice.remove(); f.voice = null; n--;
        }
        g.voice = audio.addVoice(); g.voiceT = T; if (g.voice) n++;
      }
      for (const g of on) {
        if (!g.voice) continue;
        const p = g.model.root.position; g.voice.at(p.x, p.y, p.z); g.voice.reach(earshot(g.gv.spec));
        g.voice.update(voiceParams(g));
      }
    }
  }
  // how far from a car (m, from its middle) it's still at its loudest: further for something longer - the Sandcrawler's 37 m, and it had
  // all but faded away by the time all of it was in the picture - and further for auto-spectate, whose cameras stand well back
  const earshot = (s) => 7 * Math.max(1, ((s.bodyRear - s.bodyFront) || 4.7) / 5.2) * (cam.cine ? 1.9 : 1);
  // no two engines quite alike: how fast each one's sound runs, its exhaust, its beat (audio.js, voice) - by what it's in, and by
  // how many more of the kind there are about, yours the first of them. And a little of its own on top
  function voiceKind(g) {
    let h = 7; for (const c of String(g.uid)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const f = (k) => { const x = g.cpu ? (g.cpu.k + 1) * k : (h % 9973) * k; return (x - Math.floor(x)) * 2 - 1; }, fam = window.HCAudio.family, me = fam(g.snd);
    let slot = fam(ENG_SND) === me ? 1 : 0; for (const q of ONLINE.ghosts.values()) { if (q === g) break; if (fam(q.snd) === me) slot++; }
    return { n: ONLINE.ghosts.size, slot, mass: g.gv.spec.mass, whine: 1 + 0.08 * f(0.569840), rough: 0.08 * (1 + f(0.324718)) };
  }
  function voiceParams(g) {
    const o = voiceOf(g), k = g.kind && g.kind.n === ONLINE.ghosts.size ? g.kind : (g.kind = voiceKind(g));
    o.whK = (o.whK || 0.118) * k.whine; o.rough = (o.rough || 0) + k.rough; return window.HCAudio.voice(o, k);
  }
  function voiceOf(g) {
    const st = g.st, snd = g.snd, id = g.prof.c, dp = id === 'dragpak', dm = id === 'demon', bm = g.gv.spec.boostMax || 0;
    return { rpm: st.rpm, load: st.load, thr: st.thr, cut: st.fl & 128 ? 1 : 0, boost: st.boost, run: st.fl & 8 ? 1 : 0, crank: st.fl & 64 ? 1 : 0,
      // (a landspeeder's dust isn't tyre smoke: no squeal from it)
      squeal: g.gv.spec.hover ? 0 : st.sq, sqPitch: 0.5, spin: g.gv.spec.hover ? 0 : st.sq * 0.8, speed: 0, surf: 0, interior: 0, horn: st.fl & 16 ? 1 : 0, vol: S.vol, engVol: S.engVol, fxVol: S.fxVol * 0.7,
      rough: snd.rough || 0, whine: g.big ? snd.whine : dp ? 1.7 : dm ? 1.45 : 1, rpmRef: g.big ? snd.rpmRef : dp ? 8800 : 6200, hum: 0,
      boostRef: Math.max(g.big ? bm : dp ? 24 : 11.6, bm), race: g.big ? snd.race : dp ? 1 : 0,
      nEng: snd.nEng, cyl: snd.cyl, fmul: snd.fmul, deep: snd.deep, loud: snd.loud, open: snd.open, whK: snd.whK, whPure: snd.whPure,
      pipe: snd.pipe ? clamp((st.rpm - snd.pipe[0]) / (snd.pipe[1] - snd.pipe[0]), 0, 1) : 0, vt: snd.vt || 0, surge: snd.surge || 0, ev: snd.ev || 0,
      jet: snd.jet || 0, ab: st.ab, nos: st.fl & 32 ? 1 : 0, jsz: g.prof.js || 1, turbo: snd.turbo || 0, tsz: (snd.tsz || 1) * (snd.turbo ? g.prof.js || 1 : 1), tn: snd.tn || 1, bov: snd.bov || 0, diesel: snd.diesel || 0, treads: snd.treads || 0, tspd: snd.treads ? st.spd : 0, road: g.gv.spec.hover ? 0.3 : 1 };
  }
  // ---- the CPU opponent (cpu.js drives it): offline, on the race courses - laps, from the same grid and countdown as you -
  // and the drag strips, in the other lane on the same tree. It's a whole second car on the full physics, drawn and heard
  // like another player's, and solid like one
  // ---- the elimination race (the sums are cup.js's): racing the CPUs on a course, whoever's last each lap is out, till there's one left
  const CUP = window.HCCup, elimOn = () => (S.raceKind === 'elim' && COURSE && cpuOn() ? CUP.elimNorm(S.elim) : null);
  const starters = () => (CPU.built ? CPU.list.length + 1 : cpuField().length + (watching() ? 0 : 1));
  const elimText = (E) => (E.out > 1 ? 'the last ' + E.out + ' are' : 'last place is') + ' out every lap' + (E.warm ? ', from lap ' + (E.warm + 1) + ' on' : '');
  // (off the course: hidden, silent, and nothing the others can see or hit)
  function takeOff(R) { R.gone = true; R.box = null; Object.assign(R.rv, { x: 1e7, z: 1e7, vx: 0, vz: 0 }); }
  function elimTick() {
    const E = elimOn(); if (!E || !ORACE.on) return;
    const L = CPU.list, now = veh.time, C = [{ R: null, dist: ORACE.dist, fin: ORACE.fin, out: ORACE.out }].concat(L.map((R) => ({ R, dist: R.d.dist, fin: R.fin, out: R.out }))), nm = (c) => (c.R ? c.R.n : CPU.auto ? CPU.auto.n : 'You');
    const go = CUP.elimCheck(C, ORACE.eRound, CRS_T.L, E.out, E.warm);
    if (go) {
      ORACE.eRound++;
      for (const i of go) {
        const c = C[i]; c.out = ++ORACE.eSeq; LOG.add('cpu', nm(c) + ' knocked out, P' + (C.length - c.out + 1));
        if (c.R) { c.R.out = c.out; c.R.outT = now; c.R.d.done = true; c.R.d.parkN = 0; } else { ORACE.out = c.out; ORACE.outT = now; if (CPU.auto && CPU.auto.d) { CPU.auto.d.done = true; CPU.auto.d.parkN = 0; } }
      }
      const left = C.length - ORACE.eSeq, me = go.some((i) => !C[i].R) && !CPU.auto;
      if (left > 1 || me) hud.toast(me ? 'You were last: you\'re out!' : go.map((i) => nm(C[i])).join(', ') + (go.length > 1 ? ' are' : ' is') + ' out · ' + left + ' left', 3);
      if (audio.ready) raceBeep(false);
    }
    // (who'd go if the lap ended now: they know it, and try all the harder in the second half of it)
    const bad = new Set(CUP.elimDanger(C, E.out).map((i) => C[i].R)), hot = ORACE.eRound > 0 || !E.warm || Math.max(...C.map((c) => c.dist)) > E.warm * CRS_T.L; ORACE.bad = hot ? bad : new Set();
    for (const c of C) { const d = c.R ? c.R.d : CPU.auto && CPU.auto.d; if (d) d.peril = hot && bad.has(c.R) && c.dist > (E.warm + ORACE.eRound + 0.4) * CRS_T.L; }
    // (a moment to see them go, then they're off the course)
    for (const R of L) if (R.out && !R.gone && now - R.outT > 2.5) takeOff(R);
    if (ORACE.out && CPU.auto && !CPU.auto.gone && now - ORACE.outT > 2.5) CPU.auto.gone = true;
    if (ORACE.out && !CPU.auto && !ORACE.shown && now - ORACE.outT > 1.6) { ORACE.shown = true; champDone(); elimResults(); }
  }
  // out of it, driving yourself: how you did - and you can stay and see who wins
  function elimResults() {
    const O = cpuOrder(), p = O.findIndex((e) => e.me), left = O.filter((e) => !e.out).length;
    $('raceRes').querySelector('h2').innerHTML = 'KNOCKED <span>OUT</span>';
    raceBox(`<div class="rrTime">P${p + 1}</div><div class="rrSub">of ${O.length}${left > 1 ? ' · ' + left + ' still racing' : ' · ' + esc(O[0].n) + ' won'}</div>${cpuTable()}`, [...(left > 1 ? [['watch', 'Watch the rest']] : []), ...raceNext()]);
  }
  // (the rest of it, from outside: the way it is when you're only watching, with nobody in your car and it off the course)
  function watchRest() {
    CPU.auto = { auto: true, you: true, gone: true, v: veh, same: true, strip: stripNew(), n: 'You', lvl: '', def: CARDEF, tc: S.tcMode, d: null };
    Object.assign(CPU.me, { x: 1e7, z: 1e7, vx: 0, vz: 0 }); input.stopRumble(); input.still = true; G.paused = G.menu; CPU.eyeT = 9; watchOn(0);
    hud.hint('Watching the rest: bumpers, paddles or E / Q for the next car · C for the view · Reset ' + (ORACE.mine ? 'for the results now' : 'to start again'), 5);
  }
  const CPU_MAPS = ['drag', 'dirtdrag', 'rally', 'rallywind', 'mowtrack', 'mowwind', 'offroad', 'road', 'uni'];
  const CPU_TXT = { baby: 'Can barely drive: hits a ton of stuff, resets all the time and spends half the race in reverse', easy: 'Drives OK. Hits some stuff, resets now and then, reverses a little',
    medium: 'A good driver. Barely hits anything, hardly ever resets, and gets it wrong and reverses once a race. Sometimes gets in your way or tries to spin you out', hard: 'Better still. Rarely puts a wheel wrong, and only resets or reverses when there\'s no other way. Plays dirty: blocks you, and PITs you when it can. Its car has up to 10% more grip and power than yours, and a bit extra when it\'s chasing or a long way behind',
    impossible: 'Right on the limit, every corner, and it doesn\'t hit things - except you, most times it gets the chance. Its car has up to 20% more grip and power than yours, and a bit extra when it\'s chasing or a long way behind', god: 'Perfect, and out to get you: blocks and PITs you every chance it has. It plays along for most of the race, then its car has twice the grip and power of yours, and more for as long as you\'re ahead. You won\'t beat it' };
  const CPU_MAX = 60, stripNew = () => ({ st: 'wait', lane: 0, x: 0, rt: 0, roll: 0, red: false, start: null, mrt: null, et: null, mph: 0, z: 0, sp: {}, trap: {} }), NOSTRIP = stripNew();
  // (list: the computer's cars. auto: the driver in yours, when you're only watching. g, v, d, fin, strip: the first one's)
  const CPU = { bunch: window.HCCpu.bunch, list: [], auto: null, eye: null, built: false, begun: false, over: false, winT: 0, me: {},
    get g() { return this.list.length ? this.list[0].g : null; }, get v() { return this.list.length ? this.list[0].v : null; }, get d() { return this.list.length ? this.list[0].d : null; },
    get fin() { return this.list.length ? this.list[0].fin : 0; }, get strip() { return this.list.length ? this.list[0].strip : NOSTRIP; } };
  const cpuLevel = () => (CPUM.LEVELS[S.cpu] ? S.cpu : '');
  function cpuOn() { return !!cpuLevel() && !inRoom() && !S.netRoom && (COURSE || DRAGMAP); }
  // each one's own settings: { l: level, c: car } and, only where they're not as it comes, o: which version of it, t: its tyres,
  // p: its color, w: its power and g: its grip, times stock. (one with a car like yours has your version, tyres and tune)
  const CPU_TYRES = [['', 'Best for the ground'], ['stock', 'As it comes'], ['road', 'Road tyres'], ['off', 'Off-road'], ['paddle', 'Sand paddles'], ['radial', 'Drag radials'], ['pro', 'Drag Pro radials'], ['drag', 'Drag wheels']],
    tyreFits = (t, id) => (t === 'road' ? ['rally', 'trophy', 'buggy', 'atv'].includes(id) : t === 'drag' ? id === 'random' || VEH.DRAG_OK(id) : t === 'paddle' ? id === 'random' || VEH.SAND_OWN.includes(id) || VEH.SAND_OK(id) : t === 'radial' ? id === 'hellcat' || id === 'demon' : t === 'pro' ? id === 'dragpak' : true), optsOf = (id) => { const m = MORE_CARS.find((x) => x.id === id); return m && m.options ? m.options : null; };
  // u: the rest of its tune, only what's been changed: what the Tune tab has, with the least and the most of each. (rel: goes for
  // any car, so a surprise one can have it too - the others are in rpm, psi, kg)
  const CPU_U = { boost: [0, 120], turboSize: [1, 1.55, 'rel'], stretch: [0.7, 5, 'rel'], limiter: [800, 30000], nolimit: ['rel'], idle: [200, 3000], inertia: [0.3, 2, 'rel'], nos: [0, 1000, 'rel'], pops: [0, 6, 'rel'], finalAuto: [0.3, 30], shiftTime: [0.05, 2], launch: [500, 9000], gov: ['rel'],
    mass: [40, 90000], tyreTemp: ['rel'], downforce: [0, 3000, 'rel'], drag: [0.3, 2, 'rel'], brakes: [0.3, 3, 'rel'], stiff: [0.5, 2.5, 'rel'], steer: [0.6, 1.6, 'rel'], gravity: [0.1, 2.5, 'rel'] };
  const cpuU = (u, any) => { const q = {}; for (const k in CPU_U) { const R = CPU_U[k], v = u && u[k]; if (v === undefined || v === null || (any && !R.includes('rel'))) continue; if (R.length < 2) q[k] = !!v; else if (Number.isFinite(+v)) q[k] = +clamp(+v, R[0], R[1]).toFixed(3); } return Object.keys(q).length ? q : null; };
  function cpuEnt(e) {
    const q = { l: e.l, c: e.c || 'same' }, own = q.c !== 'same', V = optsOf(q.c), k = (x) => clamp(Math.round((+x || 1) * 20) / 20, 0.5, 3);
    if (own && V && e.o && V.some((o) => o[0] === e.o)) q.o = e.o;
    if (own && e.t && CPU_TYRES.some((t) => t[0] === e.t) && tyreFits(e.t, q.c)) q.t = e.t;
    if (e.p && CAR.PAINTS[e.p] !== undefined) q.p = e.p;
    if (own && k(e.w) !== 1) q.w = k(e.w);
    if (own && k(e.g) !== 1) q.g = Math.min(2.5, k(e.g));
    if (q.c === 'demon' && e.f === 'e10') q.f = 'e10';
    if (own && [0, 1, 2, 3].includes(e.h)) q.h = e.h;
    const u = own && cpuU(e.u, q.c === 'random'); if (u) q.u = u;
    return q;
  }
  const entSet = (e) => { const q = cpuEnt(e); delete q.l; delete q.c; return Object.keys(q).length ? JSON.stringify(q) : ''; };
  const entText = (e) => { const q = cpuEnt(e), V = optsOf(q.c); return [q.o && V.find((o) => o[0] === q.o)[1], q.t && CPU_TYRES.find((t) => t[0] === q.t)[1].toLowerCase(), q.p, q.w && Math.round(q.w * 100) + '% power', q.g && Math.round(q.g * 100) + '% grip', q.f && '91 octane', q.h !== undefined && 'traction ' + TC_NAMES[q.h].toLowerCase(), q.u && Object.keys(q.u).length + ' more change' + (Object.keys(q.u).length > 1 ? 's' : '')].filter(Boolean).join(' · '); };
  // (the tyres picked for it, or the best there are for the course)
  function cpuTyrePick(e, id, def) {
    const ok = (p) => p && TIRE_OK(p.front) && TIRE_OK(p.rear), s0 = def.spec, stock = { front: s0.frontTire || VEH.SPEC.frontTire || 'street', rear: s0.rearTire || VEH.SPEC.rearTire || 'street' };
    if (e.t === 'stock') return stock;
    if (e.t === 'radial' || e.t === 'pro') return { front: stock.front, rear: e.t === 'pro' ? 'etdragpro' : 'drag' };
    if (e.t === 'paddle' && (VEH.SAND_OWN.includes(id) || VEH.SAND_OK(id))) { const p = VEH.SAND_OK(id) ? VEH.SAND_PKG(stock.front, stock.rear, s0) : VEH.OFFROAD_PKG(id, def.cls, 'paddle'); if (ok(p)) return p; }
    if (e.t === 'road') { const p = VEH.ROAD_PKG(stock.front, stock.rear); if (ok(p)) return p; }
    if (e.t === 'drag' && VEH.DRAG_OK(id)) { const p = VEH.DRAG_PKG(stock.front, stock.rear); if (ok(p)) return p; }
    if (e.t === 'off' && !(def.cc && def.cc.noPkg)) { const p = VEH.OFFROAD_PKG(id, def.cls, id === 'buggy' || id === 'dragster' || id === 'atv' ? 'knobby' : null); if (ok(p)) return p; }
    return cpuTyres(id, def);
  }
  // (its own tune, put on the way the Tune tab does)
  function cpuTune(v, e) {
    if (!e.w && !e.g && !e.u && !e.f) return;
    const b = JSON.parse(JSON.stringify(v.spec)); VEH.tuneSpec(v.spec, b, cpuTuneOf(b, e));
  }
  // (a car as it comes, for the figures its settings start from)
  const cpuStocks = {};
  function cpuStock(id, opt) { const k = id + '|' + (opt || ''); return cpuStocks[k] || (cpuStocks[k] = JSON.parse(JSON.stringify(new VEH.Vehicle({ C: W.C, ground: W.ground, collidersNear: (x, z, r, c, b) => { c.length = 0; b.length = 0; } }, JSON.parse(JSON.stringify(defOf(id, opt).spec))).spec))); }
  const cpuTc = (R) => (R.h !== undefined ? R.h : DRAGMAP ? 2 : Math.min(R.tc, 1));
  // who's in it. Watching, the first of them drives your car
  function cpuField() {
    const L = (Array.isArray(S.cpus) ? S.cpus : []).filter((e) => e && CPUM.LEVELS[e.l]).map(cpuEnt);
    return L.length ? L.slice(0, CPU_MAX) : [{ l: cpuLevel() || (CPUM.LEVELS[S.cpuLast] ? S.cpuLast : 'medium'), c: S.cpuCar || 'same' }];
  }
  function watching() { return !!S.cpuWatch && cpuOn(); }
  const fieldText = (F, w) => { const n = F.length, l = F.every((e) => e.l === F[0].l) ? ' (' + CPUM.LEVELS[F[0].l].name + ')' : ''; return w ? (n > 1 ? 'watching ' + n + ' CPUs race' : 'watching the CPU') + l : n > 1 ? 'against ' + n + ' CPUs' + l : 'against the CPU' + l; };
  const cpuText = () => fieldText(cpuField(), watching());
  // (a race in laps: the two game modes always, the other courses against the CPU)
  function lapRace() { return OFFMODE || (COURSE && cpuOn()); }
  // whose car you're watching: null - yours, with a CPU in it - or one of the others
  const watched = () => (CPU.auto && CPU.eye && CPU.eye.v ? CPU.eye : null);
  const pads45 = {};
  function bumpers() { let d = 0; for (const p of input.pads()) { const b = [4, 5].map((i) => !!(p.mapping === 'standard' && p.buttons[i] && p.buttons[i].pressed)), w = pads45[p.index] || [false, false]; if (b[0] && !w[0]) d = -1; if (b[1] && !w[1]) d = 1; pads45[p.index] = b; } return d; }
  // (home already: there's nothing more of its race to see)
  const eyeDone = (R) => COURSE && ORACE.on && !!(R ? R.fin || R.out : ORACE.fin || ORACE.out);
  function watchNext(dir) {
    const L = [null].concat(CPU.list.slice().sort((a, b) => a.num - b.num)), was = CPU.eye; let i = L.indexOf(was), now = was;
    for (let k = 0; k < L.length; k++) { i = (i + dir + L.length) % L.length; if (!eyeDone(L[i])) { now = L[i]; break; } }
    watchCar(now);
  }
  // the car you're watching is home: on to whoever's furthest on of those still racing
  // auto-spectate (spotter.js): the camera goes to whoever's in the thick of it by itself, staying with each for a while. (one you
  // pick yourself it leaves alone for twice as long)
  const SPOT = new window.HCSpotter.Spotter(), DIRECT = new window.HCDirector.Director();
  function spotCar(R, id) {
    const v = R ? R.v : veh, d = R ? R.d : CPU.auto.d, a = 1 - 2 * (v.qy * v.qy + v.qz * v.qz), b = 2 * (v.qx * v.qz - v.qy * v.qw), up = 1 - 2 * (v.qx * v.qx + v.qz * v.qz), bang = (d && d.bang) || 0; if (d) d.bang = 0;
    const bike = !!v.spec.bike;
    return { id, R, dist: R ? R.d.dist : ORACE.dist, v: Math.hypot(v.vx, v.vz), slip: Math.abs(Math.atan2(v.vx * a + v.vz * b, Math.abs(v.forwardSpeed))) * 57.3, air: v.wheels.every((w) => !w.contact), tip: up < (bike ? 0.35 : 0.7), bang };
  }
  function autoSpec(dt) {
    if (!S.autoSpec || !CPU.auto || !COURSE || !ORACE.on || CPU.over || G.menu) return;
    const L = []; if (!CPU.auto.gone && !eyeDone(null)) L.push(spotCar(null, -1)); CPU.list.forEach((R) => { if (R.d && R.v && !R.gone && !eyeDone(R)) L.push(spotCar(R, R.num)); });
    if (L.length < 2) return;
    const E = elimOn(), lead = Math.max(...L.map((c) => c.dist)), now = CPU.eye, id = SPOT.update(dt, L, now ? now.num : -1, { end: raceLaps() * CRS_T.L, out: E ? E.out : 0, cut: E ? (E.warm + ORACE.eRound + 1) * CRS_T.L - lead : 0 });
    if (id === undefined) return;
    const c = L.find((q) => q.id === id), w = SPOT.why; watchCar(c.R, w && w[1] ? w[1] + (w[2] ? (w[2].R ? w[2].R.n : CPU.auto.n) : '') : '');
  }
  // ...and films it (director.js): a camera crew of its own in place of the chase cameras, unless you've gone back to those with C, or taken
  // hold of the camera yourself - then it's yours till you've left it alone for a while
  const cineOn = () => !!S.autoSpec && !!CPU.auto && (!!CPU.auto.d || (CPU.auto.you && !!watched())) && (COURSE || DRAGMAP) && CPU.built && !cam.plain && cam.mode !== 2 && !G.lookBack && !(cam.mine > 0);
  const _cC = [], _cB = [], _cp = {}, cineMe = {};
  function cineCar(R) {
    const v = R ? R.v : veh, s = v.spec; const q = R ? R.cine || (R.cine = {}) : cineMe;          // (kept on the car itself, so it goes when the car does)
    const a = 1 - 2 * (v.qy * v.qy + v.qz * v.qz), b = 2 * (v.qx * v.qz - v.qy * v.qw), up = 1 - 2 * (v.qx * v.qx + v.qz * v.qz), fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), fl = Math.hypot(fx, fz) || 1, d = R ? R.d : CPU.auto.d;
    q.id = R ? R.num : -1; q.x = v.px; q.y = v.py; q.z = v.pz; q.vx = v.vx; q.vy = v.vy; q.vz = v.vz; q.fx = fx / fl; q.fz = fz / fl; q.len = s.bodyRear - s.bodyFront || 4.8; q.high = s.bodyTop - s.bodyBottom || 1.2; q.mid = (s.bodyTop + s.bodyBottom) / 2 || 0;
    q.slip = Math.hypot(v.vx, v.vz) > 5 ? Math.abs(Math.atan2(v.vx * a + v.vz * b, Math.abs(v.forwardSpeed))) * 57.3 : 0; q.air = v.wheels.every((w) => !w.contact); q.tip = up < (s.bike ? 0.35 : 0.7); q.s = d && d.me ? d.me.s : undefined; return q;
  }
  const cineO = { ground: (x, z) => groundH(x, z), leaves: W.leaves, W: 10, cars: [], fov: 60, path: (s) => CPUM.pointAt(CRS_T, s, _cp),
    solid(x, z, r) { W.collidersNear(x, z, r + 2, _cC, _cB); for (const c of _cC) if (Math.hypot(c.x - x, c.z - z) < c.r + r) return true; for (const b of _cB) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) < b.hx + r && Math.abs(dx * b.s + dz * b.c) < b.hz + r) return true; } return false; },
    trunk(x, z, r) { W.collidersNear(x, z, r + 2, _cC, _cB); for (const c of _cC) if (Math.hypot(c.x - x, c.z - z) < c.r + r) { const g = groundH(c.x, c.z); if (W.leaves(c.x, g, c.z, c.x, g + 9, c.z) > 0) return true; } return false; },
    // (a building or the stands between the two of them)
    wall(x0, z0, x1, z1) { const l = Math.hypot(x1 - x0, z1 - z0); if (l < 1) return false; W.collidersNear((x0 + x1) / 2, (z0 + z1) / 2, l / 2, _cC, _cB); for (const b of _cB) for (let k = 1; k < 8; k++) { const x = x0 + (x1 - x0) * k / 8, z = z0 + (z1 - z0) * k / 8, dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) < b.hx && Math.abs(dx * b.s + dz * b.c) < b.hz) return true; } return false; } };
  // ...and on a drag strip: along the noses of everybody at the line; from ahead of them on the right for the countdown, the lights and the launch; then just
  // ahead of whoever's in front, looking back at them and the rest coming; and round the winner once they're home
  const SC = { shot: '', t: 0, x: 0, z: 0, look: 0, hand: 0, R: null, swap: 0 };
  function stripCamera(dt) {
    const wide = W.DRAG.EDGE, run = DR.state === 'run' || DR.state === 'done', count = DR.cd > 0 || DR.state === 'tree', cars = [null, ...CPU.list].filter((R) => !R || R.v), at = (R) => (R ? R.v : veh), nose = (R) => at(R).pz - (at(R).spec.cgToFront || 1.4);
    let lead = CPU.eye || null; const first = cars.reduce((b, R) => (nose(R) < nose(b) ? R : b), cars[0]), far = nose(first), order = stripOrder(), home = order[0].et !== null && !order[0].red;
    SC.hand = Math.max(0, SC.hand - dt);
    const go = far < -24 || (SC.shot === 'lead' || SC.shot === 'round') && far < -2, want = go ? (home && -nose(order[0].R) > FINISH * 0.3048 + 70 ? 'round' : 'lead') : count || run ? 'lights' : 'line';
    // (whoever's in front - but not to and fro between two of them nose to nose)
    if (want === 'lead' || want === 'round') {
      const to = home ? order[0].R : first; SC.swap = to !== lead && (home || SC.shot !== want || nose(lead) - nose(to) > 1.2) ? SC.swap + dt : 0;
      if (!SC.hand && to !== lead && (SC.shot !== want || SC.swap > 0.35)) { watchCar(to, home ? 'the winner' : 'in the lead'); lead = to; SC.swap = 0; }
    }
    const cut = SC.shot !== want; if (cut) { SC.shot = want; SC.t = 0; } SC.t += dt;
    const v = at(lead), s = v.spec, len = s.bodyRear - s.bodyFront || 4.8, U = clamp(len, 2.4, 11), high = Math.max(0.5, (s.cgHeight || 0.5) + (s.bodyTop || 0.6)), T = SC.t; let px, py, pz, tx, ty, tz, fov = S.chaseFov - 4;
    if (want === 'line') {           // (slowly from one end of the line to the other and back, low down in front of them)
      const u = Math.cos(T * 0.2 * Math.min(1, 9 / wide) + 0.35); px = u * wide * 0.96; py = 1.15; pz = -5.3; tx = u * wide * 0.3; ty = 0.7; tz = 2; fov += 4;          // (this side of the poles of lights)
    } else if (want === 'lights') {  // (from ahead of them on the right, low, looking back across the line: the lights, and them leaving it; round after them as they go by)
      const big = Math.max(...cars.map((R) => clamp((at(R).spec.bodyRear - at(R).spec.bodyFront) || 4.8, 2, 11))), n = W.DRAG.N, o = Math.min(1, T / 5);
      px = Math.min(W.DRAG.WALL - 0.5, W.DRAG.LANE + 3.2 + big * 0.35); py = 1.55 + big * 0.1 + (n - 2) * 0.5; pz = Math.max(-4.3, -3.4 - big * 0.42 - (n - 2) * 0.4) + o * 0.5;          // (this side of the poles of lights)
      // (what it looks at: the line in front of the nearest few, then the first of them away)
      const f = at(first), go = clamp((-0.5 - far) / 5, 0, 1), u = go * go * (3 - 2 * go), x0 = W.DRAG.LANE - 2.6 - (n - 2) * 1.5, z0 = 0.3 + big * 0.22, gx = f.px * 0.55 + W.DRAG.LANE * 0.45, gz = far + big * 0.3, e = cut ? 1 : 1 - Math.exp(-dt * 9);
      const wx = x0 + (gx - x0) * u, wz = z0 + (gz - z0) * u; if (cut) { SC.x = wx; SC.z = wz; } SC.x += (wx - SC.x) * e; SC.z += (wz - SC.z) * e;
      tx = SC.x; tz = SC.z; ty = 0.75 + big * 0.03 + (1 - u) * 0.35;
    } else {
      // (the car's place eased, so a new leader is a quick swing over and not a jump)
      const e = cut ? 1 : 1 - Math.exp(-dt * 5), side = lead && at(null).px > v.px || !lead && cars.length < 2 ? 1 : v.px > 0.5 ? -1 : 1;
      if (cut || SC.R !== lead) { SC.dz = cut ? 0 : SC.z - nose(lead); SC.dx = cut ? 0 : SC.x - v.px; SC.side = cut ? side : SC.side; SC.R = lead; }
      SC.dz -= SC.dz * e; SC.dx -= SC.dx * e; SC.side += (side - SC.side) * (cut ? 1 : 1 - Math.exp(-dt * 1.5));
      SC.z = nose(lead) + SC.dz; SC.x = v.px + SC.dx;
      if (want === 'lead') { const D = 3.4 + U * 0.95, sway = Math.sin(T * 0.5) * 0.35; px = SC.x + SC.side * (1.9 + 0.1 * U) + sway; py = 0.85 + high * 0.38; pz = SC.z - D; tx = SC.x + SC.side * 1.25; ty = high * 0.62 + 0.25; tz = SC.z + U * 0.8; }
      else { const a = 0.3 + T * 0.33, D = 3.6 + U * 1.15, cz = SC.z + len * 0.5; px = SC.x + SC.side * Math.sin(a) * D; pz = cz - Math.cos(a) * D; py = 1 + high * 0.6; tx = SC.x - (cz - pz) * 0.3; ty = high * 0.5; tz = cz + (SC.x - px) * 0.3;     /* (looking to the right of it: the time slip's on that side) */  const m = W.DRAG.WALL - 0.6; if (Math.abs(px) > m) { py += Math.min(2.5, (Math.abs(px) - m) * 0.8); } }
    }
    camera.position.set(px, py + groundH(px, pz), pz); camera.lookAt(_v.set(tx, ty, tz)); camera.near = 0.12 * clamp(len / 4.8, 0.25, 1); camera.fov = fov; camera.updateProjectionMatrix();
    cam.init = false; G.shake = 0; car.setInteriorVisible(true, false);
  }
  function cineCamera(dt) {
    if (!COURSE) { stripCamera(dt); return; }
    const E = watched(), c = cineCar(E), o = cineO; o.W = CRS_T.W; o.fov = S.chaseFov - 4; o.cars.length = 0;
    for (const R of [null, ...CPU.list]) if (R !== E && (R ? R.v && !R.gone && !R.out : !CPU.auto.gone && !ORACE.out)) o.cars.push(cineCar(R));
    const P = DIRECT.update(dt, c, o); camera.position.set(P.px, P.py, P.pz); camera.lookAt(_v.set(P.tx, P.ty, P.tz)); camera.near = 0.12 * clamp(c.len / 4.8, 0.25, 1); camera.fov = P.fov; camera.updateProjectionMatrix();
    cam.init = false; G.shake = 0; car.setInteriorVisible(true, false);
  }
  function watchOn(dt) {
    autoSpec(dt);
    if (!CPU.auto || CPU.over || !eyeDone(CPU.eye)) { CPU.eyeT = 0; return; }
    if ((CPU.eyeT = (CPU.eyeT || 0) + dt) < 1.5) return;          // (a moment to see it cross the line)
    let to, far = -1e9; for (const R of [null, ...CPU.list]) { if (eyeDone(R)) continue; const d = R ? R.d.dist : ORACE.dist; if (d > far) { far = d; to = R; } }
    if (to !== undefined) watchCar(to);
  }
  // who's in front, in a race with CPUs: the driver in your car (or you: CPU.me), or one of the others
  function cpuFirst() {
    if (!COURSE || !CPU.built || !ORACE.on || CPU.over) return null;
    const me = CPU.auto || CPU.me, key = (R) => (R === me ? (ORACE.out ? -1e9 : ORACE.fin ? 1e9 - ORACE.fin : ORACE.dist) : R.out ? -1e9 : R.fin ? 1e9 - R.fin : R.d ? R.d.dist : -1e9);
    let b = me; for (const R of CPU.list) if (key(R) > key(b)) b = R; return b;
  }
  function watchCar(now, why) {
    const was = CPU.eye; if (now === was) return; CPU.eyeT = 0;
    CPU.eye = now; cam.init = false; if (!cam.hold) cam.orbitYaw = cam.orbitPitch = 0;
    hud.toast('Watching ' + (now ? now.n + ' · ' + carLabel(now.prof.c, now.prof.o) : CPU.auto.n + ' · ' + carLabel(S.car, optOf())) + (why ? ' · ' + why : ''), why ? 2.6 : 1.8);
  }
  function eyeOff() { cam.zoom = clamp(cam.zoom, 0.6, 2.2); if (cam.hold) { cam.hold = false; cam.orbitYaw = cam.orbitPitch = 0; } CPU.eye = null; cam.init = false; }
  // into the driver's seat of one of the others, and out again: its cockpit and its dials drawn, all its parts as they were
  // before they were merged
  function seatIn(g) {
    const was = cam.seatG || null; if (was === g) return; cam.seatG = g;
    if (was && ONLINE.ghosts.get(was.uid) === was) { if (was.model.setInteriorVisible) was.model.setInteriorVisible(true, false); ghostBatch(was); }
    if (g) { if (g.bat) { g.bat.undo(); g.bat = null; } if (g.model.setInteriorVisible) g.model.setInteriorVisible(true, true); cam.headYaw = 0; }
    AO.mark();
  }
  function seatCamera(R, dt) {
    const v = R.v, g = R.g, m = g.model, id = g.prof.c, mini = (CC_CARS[id] && CC_CARS[id].scale) || 1, bike = BIKES.includes(id) || id === 'unicycle';
    if (!cam.dragging && cam.orbitT > 0) cam.orbitT -= dt;
    if (!cam.dragging && !cam.hold && cam.orbitT <= 0) { cam.orbitYaw *= Math.exp(-dt * 3); cam.orbitPitch *= Math.exp(-dt * 3); }
    camera.near = 0.02 * Math.max(mini, 0.2);
    const k = Math.min(1, dt * 6); cam.head.x += (clamp(-v.gLat * 0.025, -0.05, 0.05) * mini - cam.head.x) * k; cam.head.z += (clamp(v.gLong * 0.02, -0.04, 0.05) * mini - cam.head.z) * k;
    cam.head.y = (Math.random() - 0.5) * 0.0015 * clamp(Math.abs(v.forwardSpeed) / 60, 0, 1) * mini;
    cam.headYaw += ((G.lookBack ? Math.PI * 0.92 : -v.steerAngle * 0.4) - cam.headYaw) * Math.min(1, dt * 5);
    m.root.updateMatrixWorld(true); _v.copy(m.eye).add(cam.head); _v.y += S.seatY * mini; _v.z += S.seatZ * mini; m.root.localToWorld(_v); camera.position.copy(_v);
    yawQ.setFromAxisAngle(Y, cam.headYaw + cam.orbitYaw); pitchQ.setFromAxisAngle(X, (id === 'kart' ? -0.17 : bike ? -0.2 : id === 'atv' ? -0.42 : -0.1) - cam.orbitPitch * 0.8);
    camQ.copy(m.root.quaternion).multiply(yawQ).multiply(pitchQ); if (bike) camQ.multiply(yawQ.setFromAxisAngle(_Z, (v.lean || 0) * 0.5));
    camera.quaternion.copy(camQ); camera.fov = S.fov; camera.updateProjectionMatrix(); g.tag.visible = false; G.shake = 0; car.setInteriorVisible(true, false);
    cam.dialT = (cam.dialT || 0) + dt; if (cam.dialT > 1 / 30 && m.drawCluster) { cam.dialT = 0; m.drawCluster(telemetry(v)); }
  }
  // the chase cameras on one of the others, scaled to the size of its car
  function followCamera(R, dt) {
    const v = R.v, s = v.spec, a = carAxes(v), spd = v.forwardSpeed, far = cam.mode === 1, K = clamp((s.bodyRear - s.bodyFront || 4.8) / 4.8, 0.16, 2.6), H = clamp((s.bodyTop - s.bodyBottom || 1.2) / 1.2, 0.2, 2.2);
    if (!cam.dragging && cam.orbitT > 0) cam.orbitT -= dt;
    if (!cam.dragging && !cam.hold && cam.orbitT <= 0) { cam.orbitYaw *= Math.exp(-dt * 3); cam.orbitPitch *= Math.exp(-dt * 3); }
    camera.near = 0.1 * clamp(K, 0.3, 1);
    let fx = a.fx, fz = a.fz; const fl = Math.hypot(fx, fz) || 1, sg = spd < -3 ? -1 : 1; fx *= sg / fl; fz *= sg / fl;
    if (cam.hold) { fx = cam.fwd.x; fz = cam.fwd.z; } if (!cam.init) { cam.fwd.set(fx, 0, fz); cam.yS = v.py; cam.vyS = v.vy; cam.init = true; }
    const k = 1 - Math.exp(-dt * (3.5 + Math.min(4, Math.abs(spd) * 0.08))); cam.fwd.x += (fx - cam.fwd.x) * k; cam.fwd.z += (fz - cam.fwd.z) * k; cam.fwd.y = 0; cam.fwd.normalize();
    cam.vyS += (v.vy - cam.vyS) * (1 - Math.exp(-dt * 9.4)); cam.yS += cam.vyS * dt + (v.py - cam.yS) * (1 - Math.exp(-dt * 4));
    // round the middle of the car: so far off (by its size, long or tall), so high up (an angle), down to just off the ground
    const L0 = Math.max(s.bodyRear - s.bodyFront || 4.8, 1.5 * (s.bodyTop - s.bodyBottom || 1.2), 0.9), D = ((far ? 2.25 : 1.4) * L0 + 0.5) * cam.zoom + clamp(Math.abs(spd) * 0.012, 0, 1.2) * Math.min(1, K), up = clamp((far ? 0.24 : 0.2) + cam.orbitPitch * 1.1, -0.15, 1.45);
    const dir = _v2.copy(cam.fwd), mid = cam.yS + (s.bodyTop + s.bodyBottom) / 2 + 0.1 * H, ahead = 0.12 * L0 * Math.min(1, cam.zoom) * Math.cos(up); if (G.lookBack) dir.negate(); dir.applyAxisAngle(Y, cam.orbitYaw);
    camera.position.set(v.px - dir.x * D * Math.cos(up), mid + D * Math.sin(up), v.pz - dir.z * D * Math.cos(up));
    const gh = groundH(camera.position.x, camera.position.z) + 0.3 * clamp(K, 0.5, 1); if (camera.position.y < gh) camera.position.y = gh;
    camera.lookAt(_v.set(v.px + dir.x * ahead, mid + 0.06 * L0, v.pz + dir.z * ahead));
    camera.fov = S.chaseFov + clamp(Math.abs(spd) * 0.09, 0, 13); camera.updateProjectionMatrix();
    G.shake = 0; car.setInteriorVisible(true, false);
  }
  // the best tyres for the course on your own car too: all through a championship, and whenever it's only being watched (any you
  // pick by hand on the Tune tab stay on till the next race)
  function ownBest() {
    if (SEAT || handTyres) return;
    const on = cpuOn() && (champLive() || watching()), T = on ? cpuTyres(S.car, defOf(S.car, optOf())) : null;
    if (T ? seatTyres && seatTyres.front === T.front && seatTyres.rear === T.rear : !seatTyres) return;
    seatTyres = T && { front: T.front, rear: T.rear, key: tyreSet() }; applyVehicleSettings();
  }
  // your car back in your own hands
  function autoOff() {
    if (!CPU.auto) { ownBest(); return; }
    if (seatTyres && !SEAT) { seatTyres = null; applyVehicleSettings(); }
    eyeOff(); input.still = false; CPU.auto = null; veh.edge = veh.edgeG = veh.edgeR = veh.tall = 1; veh.low = veh.keen = 0; veh.tcMode = S.tcMode; Object.assign(veh.input, { throttle: 0, brake: 0, handbrake: 0, steer: 0, revHold: false });
    if (!FIXED && !CPU.auto && veh.transType !== S.trans) { veh.setTransmission(S.trans); ownDrop(); car.setTransmission(S.trans); }
    ownBest();
  }
  function cpuGone() {
    for (const R of CPU.list) ghostRemove(R.uid, false);
    CPU.list = []; CPU.built = CPU.begun = false; ONLINE.boxes.length = 0; autoOff();
    if (COURSE && !OFFMODE && !inRoom()) { offReset(); RACE.go = null; RACE.hold = null; }
  }
  // (what "Surprise me" picks from: any car, bike, kart or mower there is, but nothing insane - the giants, the tracked, the
  // tiny, the jets and the machines built for one straight line. Those you can still pick for them yourself)
  const INSANE = ['unicycle', 'sandcrawler', 'tank', 'coach', 'busderby', 'firetruck', 'puller', 'dragster', 'bluebird', 'silverbullet', 'potty', 'rc', 'golf'];
  // (the drag bikes only on a strip. With Crazy cars on, S.crazy: all of it, anywhere - but the unicycle, which has races of its own, and
  // whatever won't fit a lane of the strip)
  const cpuPool = (map) => ['hellcat', 'demon', 'dragpak', ...MORE_IDS].filter((k) => (S.crazy ? k !== 'unicycle' : !INSANE.includes(k) && ((k !== 'dragbike' && k !== 'nitrobike') || map === 'drag')) && !((map === 'drag' || map === 'dirtdrag') && (defOf(k, '').spec.bodyHalfW || 1) > 2.2));
  // n of them for a race on that map: no two alike till there are none left, and none of those in not if there's any other way
  function cpuDeal(map, n, not) {
    const all = cpuPool(map), out = []; let bag = all.filter((q) => !(not || []).includes(q));
    while (out.length < n) { if (!bag.length) bag = all.filter((q) => !out.slice(-3).includes(q)); out.push(bag.splice(Math.floor(Math.random() * bag.length), 1)[0]); }
    return out;
  }
  // which version of a car a CPU gets, unless one's been picked for it: that goes by its level. Impossible (and God) has the most
  // powerful one there is, Hard the next one down, Medium the one below that, and so on. (a jet's in no horsepower: above the rest)
  const VER_AT = { god: 0, impossible: 0, hard: 1, medium: 2, easy: 3, baby: 4 }, verKept = {};
  function cpuBest(id, l) {
    const V = optsOf(id); if (!V) return '';
    const L = verKept[id] || (verKept[id] = V.map((o, i) => { const d = defOf(id, o[0]); return [o[0], d.spec.jet ? 1e5 + i : d.hp || 0]; }).sort((a, b) => b[1] - a[1]).map((o) => o[0]));
    return L[Math.min(L.length - 1, VER_AT[l] === undefined ? 2 : VER_AT[l])];
  }
  const verOf = (e, id) => (id === e.c && e.o) || cpuBest(id, e.l);
  // another course, the same cars: which surprise each of them got, and its color, kept over the reload ('New cars' picks again)
  let KEEP = null; try { KEEP = JSON.parse(sessionStorage.getItem('hc_cars') || 'null'); sessionStorage.removeItem('hc_cars'); } catch (e) { KEEP = null; }
  function keepCars() {
    if (inRoom() || !cpuOn() || !CPU.built) return; const F = cpuField(), K = {};
    for (const R of CPU.list) if (F[R.num]) K[R.num] = { r: F[R.num].c === 'random', c: R.prof.c, p: R.prof.p };
    try { sessionStorage.setItem('hc_cars', JSON.stringify(K)); } catch (e) { /* storage unavailable */ }
  }
  function cpuBuild() {
    const rnd = (a) => a[Math.floor(Math.random() * a.length)], F = cpuField(), w = watching(), all = F.length > 1, had = CPU.list;
    const name = (k) => (all ? '#' + (k + 1) + ' ' : 'CPU · ') + CPUM.LEVELS[F[k].l].name;
    if (w) { if (!CPU.auto) CPU.auto = { auto: true, v: veh, same: true, strip: stripNew() }; Object.assign(CPU.auto, { lvl: F[0].l, n: name(0), def: CARDEF, tc: S.tcMode, h: SEAT ? F[0].h : undefined, d: null }); if (!FIXED && veh.transType !== 'auto') { veh.setTransmission('auto'); car.setTransmission('auto'); }
      if (SEAT && !seatTyres) { const m = MORE_CARS.find((x) => x.id === S.car); seatTyres = cpuTyrePick(F[0], S.car, defOf(S.car, optOf())); applyVehicleSettings(); CPU.auto.tc = m && m.tc !== undefined ? m.tc : 1; veh.tcMode = cpuTc(CPU.auto); }
    } else autoOff();
    ownBest();
    const kept = KEEP || {}, was = Object.values(kept).filter((q) => q.r).map((q) => q.c); KEEP = null;
    let bag = [], k0 = 0; CPU.list = []; if (w) { eyeOff(); if (!input.still) { input.stopRumble(); input.still = true; } }          // (nobody's hands on the wheel: no shaking the controller)
    // (a color nobody else in the race has, till they've all been had)
    const fresh = () => { const T = new Set(F.map((e) => e.p).concat(S.paint, CPU.list.map((R) => R.prof.p))), all = Object.keys(CAR.PAINTS), left = all.filter((p) => !T.has(p)); return rnd(left.length ? left : all); };
    F.forEach((e, k) => {
      if (w && !k) return;
      if (DRAGMAP && CPU.list.length >= W.DRAG.N - 1) return;             // (a lane each)
      let id = e.c;
      const old = kept[k];
      if (id === 'random' && old && old.r && cpuPool(S.map).includes(old.c)) id = old.c;
      else if (id === 'random') { if (!bag.length) { bag = cpuPool(S.map).filter((q) => !was.includes(q)); if (!bag.length) bag = cpuPool(S.map); if (SEAT && !k0) { k0 = 1; bag = bag.filter((q) => q !== S.car); } } id = bag.splice(Math.floor(Math.random() * bag.length), 1)[0]; }
      if (UNIMODE || id === 'same' || !(id === 'hellcat' || id === 'demon' || id === 'dragpak' || MORE_IDS.includes(id))) id = 'same';
      const mine = id === 'same' && SEAT && !UNIMODE; if (mine) id = SEAT.own.car;       // (yours, while the first of them has another)
      const same = id === 'same', m = MORE_CARS.find((x) => x.id === id), opt = same ? optOf() : mine ? SEAT.opt : m && m.options ? verOf(e, id) : '';
      if (same) id = S.car;
      const n = CPU.list.length, R = { uid: 'cpu' + (n ? n + 1 : ''), k: n, num: k, lvl: e.l, n: name(k), same, w: same || mine ? 1 : e.w || 1, ent: same || mine ? {} : e, h: same || mine ? undefined : e.h, def: same ? CARDEF : defOf(id, opt), tc: same ? S.tcMode : m && m.tc !== undefined ? m.tc : 1,
        g: null, v: null, d: null, going: false, wait: 0, fin: 0, out: 0, gone: false, smk: [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0, 0, 0]), strip: stripNew(), rv: {}, box: null, others: [] };
      R.prof = Object.assign({ n: R.n, c: id, o: opt, p: e.p ? e.p : old && old.c === id && CAR.PAINTS[old.p] !== undefined ? old.p : !same && !n && m && m.paint && m.paint !== S.paint ? m.paint : fresh() }, same ? { tf: tireF(), tr: tireR(), js: netProfile().js, cd: netProfile().cd, wb: netProfile().wb } : ((t) => ({ tf: t.front, tr: t.rear, js: R.def.spec.jet ? clamp(Math.sqrt(R.w), 0.75, 1.8) * (R.def.spec.jet.size || 1) : 1, wb: R.def.spec.tunedBar && !mine && cpuTuneOf(R.def.spec, e).power >= 1.6 ? 1 : 0 }))(cpuTyrePick(mine ? {} : e, id, R.def)));
      CPU.list.push(R);
    });
    // (the big ones - a coach, the sandcrawler - to the back of the grid, the longest last: the rest would only be stuck behind them)
    if (COURSE) {
      const len = (R) => { const q = R.same ? sp : R.def.spec; return Math.max(q.bodyRear - q.bodyFront || 0, 4 * (q.bodyHalfW || 0)); }, big = CPU.list.filter((R) => len(R) > 7).sort((a, b) => len(a) - len(b));
      if (big.length) { CPU.list = CPU.list.filter((R) => !big.includes(R)).concat(big); CPU.list.forEach((R, k) => { R.k = k; R.uid = 'cpu' + (k ? k + 1 : ''); }); }
    }
    if (COURSE) { const fit = cpuGrid(CPU.list.map((R) => (R.same ? sp : R.def.spec))).length; if (fit < CPU.list.length) { hud.toast('Only ' + (fit + 1) + ' cars fit on the grid here', 4); CPU.list.length = fit; } }
    for (const R of had) if (!CPU.list.some((q) => q.uid === R.uid)) ghostRemove(R.uid, false);
    CPU.list = CPU.list.filter((R) => { ghostProfile(R.uid, R.prof); R.g = ONLINE.ghosts.get(R.uid); if (R.g) R.g.cpu = R; return !!R.g; });
    CPU.built = true;
    cpuPlace();
  }
  // a car for it to drive - yours, with your tune, or one as it comes. Solid to the others: whichever comes first in the
  // list works a bump out, and hands the other its share
  // the tyres for a car it's picked itself: every set that vehicle can have is tried out on the ground this course is made of
  // (mud-terrains or knobblies in the forest, paddles in the dunes; what it came on, on tarmac), drag wheels on the strip
  const tyreKept = {};
  function cpuTyres(id, def) {
    const s0 = def.spec, stock = { front: s0.frontTire || VEH.SPEC.frontTire || 'street', rear: s0.rearTire || VEH.SPEC.rearTire || 'street' }, noPkg = def.cc && def.cc.noPkg;
    if (UNIMODE) return stock;
    if (DRAGMAP && !DIRTSTRIP) return VEH.DRAG_OK(id) ? VEH.DRAG_PKG(stock.front, stock.rear) : stock;
    const mix = {}; if (CRS_T) { const g = {}, st = Math.max(1, Math.floor(CRS_T.n / 160)); for (let i = 0; i < CRS_T.n; i += st) { const q = W.ground(CRS_T.x[i], CRS_T.z[i], g).surface; mix[q] = (mix[q] || 0) + 1; } } else mix[3] = 1;
    const key = id + JSON.stringify(mix) + stock.front + stock.rear; if (tyreKept[key]) return tyreKept[key];
    // (paddles are for sand: anywhere else it's knobbies, or what it came on)
    let sum = 0; for (const q in mix) sum += mix[q]; const sandy = (mix[6] || 0) > 0.4 * sum;
    // (road: road tyres on plain asphalt, drag wheels where it's prepped)
    if ((mix[5] || 0) > 0.6 * sum && VEH.DRAG_OK(id)) return (tyreKept[key] = VEH.DRAG_PKG(stock.front, stock.rear));
    const paved = (mix[0] || 0) + (mix[5] || 0) > 0.6 * sum, sets = [stock], flat = paved && (stock.rear === 'rcKnob' ? { front: 'rcSlick', rear: 'rcSlick' } : VEH.ROAD_PKG(stock.front, stock.rear)); if (flat) sets.push(flat); if (sandy && VEH.SAND_OK(id)) sets.push(VEH.SAND_PKG(stock.front, stock.rear, s0)); if (!noPkg && !paved) for (const k of id === 'trophy' ? [sandy ? 'paddle' : null] : id === 'buggy' || id === 'dragster' || id === 'atv' ? [sandy ? null : 'knobby'] : [null]) sets.push(VEH.OFFROAD_PKG(id, def.cls, k));
    let best = stock, top = -1, all = 0; for (const q in mix) all += mix[q];
    for (const p of sets) {
      if (!TIRE_OK(p.front) || !TIRE_OK(p.rear)) continue;
      const v = new VEH.Vehicle({ C: W.C, ground: W.ground, collidersNear: W.collidersNear }, JSON.parse(JSON.stringify(s0))); v.setTires(p.front, p.rear); v.applySpec();
      let t = 0; for (const q in mix) if (mix[q] > 0.04 * all) { const c = CPUM.measure(VEH.Vehicle, v, +q); t += mix[q] * (Math.sqrt(c.lat) + 0.5 * Math.sqrt(c.brk)); }
      if (t > top * 1.01) { top = t; best = p; }
    }
    return (tyreKept[key] = best);
  }
  function cpuVehicle(R) {
    const spec = JSON.parse(JSON.stringify(R.same ? sp : R.def.spec));
    // (a God being carried along goes through whatever's in its way)
    // (and one that's flying is over the others, not in them)
    const near = (x, z, r, c, b) => { if (R.d && R.d.thru) c.length = b.length = 0; else W.collidersNear(x, z, r, c, b); if (COURSE && R.box) for (let k = R.k + 1; k < CPU.list.length; k++) { const q = CPU.list[k].box; if (q && !(q.up > R.box.h || R.box.up > q.h) && (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) < (r + 8 + Math.max(0, q.hz - 4)) ** 2) b.push(q); } };
    const v = new VEH.Vehicle({ C: W.C, ground: W.ground, collidersNear: near }, spec);
    if (!R.same) { cpuTune(v, R.ent); const u = R.ent.u || {}; if (u.launch) v.launchRpm = u.launch; v.nosOn = u.nos > 0; if (R.g && R.g.model.setTurbo && (R.g.turboK || 1) !== (u.turboSize || 1)) { R.g.turboK = u.turboSize || 1; if (R.g.bat) { R.g.bat.undo(); R.g.bat = null; } R.g.model.setTurbo(R.g.turboK); ghostBatch(R.g); R.g.warm = false; } R.prof.cd = +(v.spec.cgDrop || 0).toFixed(3); }
    v.setTransmission('auto'); v.setTires(R.same ? sp.frontTire : R.prof.tf || v.spec.frontTire, R.same ? sp.rearTire : R.prof.tr || v.spec.rearTire); v.applySpec();
    if (R.same) v.launchRpm = veh.launchRpm;
    v.tcMode = cpuTc(R);
    return v;
  }
  function cpuDriver(R, v, put) {
    return new CPUM.Driver(W, v, { level: R.lvl, Vehicle: VEH.Vehicle, T: CRS_T, biome: S.map === 'offroad' ? W.offroad.biome : null, uni: UNIMODE, aLat: R.def.kbLat, total: COURSE ? CRS_T.L * raceLaps() : 0, put });
  }
  // the grid behind (and beside) your car: two by two, or one behind the other where they're too wide for that; as many as
  // fit on a bit over half the course
  function cpuGrid(specs) {
    if (UNIMODE) return specs.slice(0, 95).map((x, k) => gridSpot(specs.length === 1 ? 2 : k + 1));
    // (nose and tail: how far each reaches either way from its middle of mass, the point it's put down by - a sandcrawler's
    // 37 m long - and on a bend a long one's ends swing out over the next one's ground: more room for those)
    const wide = Math.min(2, CRS_T.W / 2 - 1.3), whole = (q) => (q.wheelbase || q.cgToFront + q.cgToRear) * 1.6 || 5, nose = (q) => (q.bodyRear - q.bodyFront > 0.2 ? -q.bodyFront : whole(q) / 2), tail = (q) => (q.bodyRear - q.bodyFront > 0.2 ? q.bodyRear : whole(q) / 2), hw = (q) => q.bodyHalfW || q.trackF / 2 + 0.15 || 1, out = []; let s = -10, row = [sp];
    for (const q of specs) {
      const pair = row.length === 1 && hw(row[0]) + hw(q) + 0.3 <= 2 * wide && Math.max(nose(q) + tail(q), nose(row[0]) + tail(row[0])) < 10;
      if (!pair) { const L = Math.max(...row.map(tail)) + nose(q); s -= Math.max(specs.length > 11 ? 7 : 10, L + 3 + 0.2 * Math.max(0, L - 6)); row = [q]; } else row.push(q);
      if (-s > CRS_T.L * 0.6) break;
      const p = coursePoint(s, {}), lat = pair ? wide : hw(q) + 0.15 > wide ? 0 : -wide; out.push({ x: p.x - p.tz * lat, z: p.z + p.tx * lat, tx: p.tx, tz: p.tz });
    }
    return out;
  }
  // everyone to the start: on the grid, or staged in the other lane (and yours in its own, if you're only watching)
  function cpuPlace() {
    if (!CPU.built || !cpuOn()) return;
    CPU.over = false; CPU.winT = 0; CPU.me.on = 0; CPU.me.prey = true; CPU.me.m = sp.mass; CPU.me.me = !CPU.auto; CPU.me.god = !!CPU.auto && CPU.auto.lvl === 'god';       // (prey: fair game for playing dirty with - everybody is. me: you)
    const spots = COURSE ? cpuGrid(CPU.list.map((R) => (R.same ? sp : R.def.spec))) : null;
    const lanes = COURSE ? null : stripLanes();
    CPU.list.forEach((R, k) => {
      const v = R.v = R.g.gv = cpuVehicle(R), d = R.d = cpuDriver(R, v);
      R.rv.on = 0; R.going = false; R.fin = R.out = 0; R.gone = false; R.wait = d.reaction(Math.random()); R.g.ev = null; R.box = null;
      if (COURSE) { const p = spots[k]; d.place(p.x, p.z, p.tx, p.tz); }
      else { stripReady(R, lanes[k]); d.place(R.strip.x, v.spec.cgToFront + 0.1, 0, -1); d.warmTyres(); }
      for (let i = 0; i < 40; i++) COURSE ? d.hold(1 / 60, 0) : d.stage(1 / 60, false);
    });
    const A = CPU.auto;
    if (A) {
      A.d = null; A.gone = false; veh.tcMode = cpuTc(A);
      if (!COURSE) { stripReady(A, myLane()); putCar({ x: A.strip.x, y: 0, z: sp.cgToFront + 0.1, tx: 0, tz: -1 }); }
      A.d = cpuDriver(A, veh, (x, y, z, tx, tz) => { putCar({ x, y, z, tx, tz }); veh.selectDrive(); }); A.going = false; A.wait = A.d.reaction(Math.random());
      if (!COURSE) A.d.warmTyres();
      A.others = CPU.list.map((R) => R.rv); if (CPU.list.length) hud.hint('Watching: bumpers, paddles or E / Q for the next car · C for the view, its driver\'s seat included · drag or left stick to look round, mouse wheel or triggers to zoom', 5);
    }
    for (const R of CPU.list) { cpuBox(R); R.others = [CPU.me].concat(CPU.list.filter((q) => q !== R).map((q) => q.rv)); }
  }
  // (where it is, for the others to see and to bump into)
  function cpuBox(R) {
    if (R.gone) return;
    const v = R.v, s = v.spec, fx = -2 * (v.qx * v.qz + v.qy * v.qw), fz = -(1 - 2 * (v.qx * v.qx + v.qy * v.qy)), l = Math.hypot(fx, fz) || 1, zc = (s.bodyFront + s.bodyRear) / 2, hl = (s.bodyRear - s.bodyFront) / 2, b = R.box || (R.box = { ghost: true, uid: R.uid });
    R.rv.prey = true; R.rv.drv = R.d; R.rv.m = s.mass; R.rv.god = R.lvl === 'god'; R.rv.x = v.px; R.rv.z = v.pz; R.rv.vx = v.vx; R.rv.vz = v.vz; R.rv.hw = s.bodyHalfW; R.rv.hl = hl; R.rv.cda = R.cda || (R.cda = VEH.Vehicle.cdaOf(s)); R.rv.fx = fx / l; R.rv.fz = fz / l; R.rv.solid = s.solid; R.rv.clear = s.clear; R.rv.tall = s.cgHeight + s.bodyTop; R.rv.up = b.up = (R.d && R.d.up) || 0;
    b.x = v.px - fx / l * zc; b.z = v.pz - fz / l * zc; b.hx = s.bodyHalfW; b.hz = hl; b.c = fz / l; b.s = fx / l; b.vx = v.vx; b.vz = v.vz; b.m = s.mass; b.jx = b.jz = 0; b.zc = zc; b.foot = s.foot; b.solid = s.solid; b.clear = s.clear; b.h = s.cgHeight + s.bodyTop;
  }
  function stripReady(R, lane) {
    Object.assign(R.strip, { st: 'wait', lane, x: W.DRAG.laneX(lane), sp: {}, trap: {}, red: false, start: null, mrt: null, et: null, mph: 0, z: 0 });
  }
  // which lane's whose: you (or CPU 1, when you're watching) on the right, or wherever you've driven to, and the rest from there to the left
  function stripLanes() {
    const N = W.DRAG.N, used = new Set(), take = (c, n) => { for (let i = 0; i < n; i++) used.add(c - (n - 1) / 2 + i); };
    take(CPU.auto || Math.abs(veh.px) > W.DRAG.EDGE ? myLane() : W.DRAG.laneOf(veh.px), laneNeed(S.car));
    return CPU.list.map((R) => {
      const n = laneNeed(R.prof.c); let at = -1;
      for (let c = N - 1; c >= 0 && at < 0; c--) { let ok = true; for (let i = 0; i < n; i++) { const q = c - (n - 1) / 2 + i; if (used.has(q) || (n > 1 && N > 2 && (q < 0 || q >= N))) ok = false; } if (ok) at = c; }
      if (at < 0) for (at = N - 1; at > 0 && used.has(at);) at--;
      take(at, n); return at;
    });
  }
  // how long its front wheels take to leave the beam once it goes: tried out beforehand, for one that's going to go red
  // (staged a short while and a long one - a blower or a turbo's further up by then - and the quickest of them, plus a hair:
  // better a hundredth late than red)
  function stripRoll(R) {
    let best = 9;
    for (const wait of [40, 90, 200]) {
      const v = cpuVehicle(R), d = cpuDriver(R, v), X = 0; d.place(X, v.spec.cgToFront + 0.1, 0, -1); d.warmTyres();
      for (let i = 0; i < 40; i++) d.stage(1 / 60, false); for (let i = 0; i < wait; i++) d.stage(1 / 60, true);
      d.go(); let t = 0; for (; t < 3; t += 1 / 240) { d.strip(1 / 240, X, FINISH * 0.3048); if ((v.wheels[0].hz + v.wheels[1].hz) / 2 + HC < 0) break; }
      best = Math.min(best, t);
    }
    return best - 0.008;
  }
  function cpuSet(level) {
    if (level !== 'off' && Array.isArray(S.cpus) && S.cpus[0] && S.cpus[0].l !== level) S.cpus = [{ l: level, c: S.cpuCar || 'same' }];
    S.cpu = level; saveS();
    $('raceRes').classList.add('hidden');
    if (SEAT && !watching()) { ownBack(); saveS(); reloadInto(60); return; }          // (your own car back)
    if (!cpuOn()) { cpuGone(); if (OFFMODE && !inRoom()) offRestart(); return; }
    cpuBuild(); CPU.begun = true;
    if (COURSE) offRestart(); else { putCar(spawn); dragReset(); }
  }
  // (watching: Reset starts it all again)
  function cpuAgain() { if (COURSE) offRestart(); else { putCar(spawn); dragReset(); } }
  function cpuTick(dt) {
    if (!cpuOn()) { if (CPU.built) cpuGone(); return; }
    if (!CPU.built) cpuBuild();
    if (!CPU.begun) { CPU.begun = true; if (COURSE && !OFFMODE) { offRestart(); return; } }
    // (its share of any bump your car worked out with it this step)
    for (const b of ONLINE.boxes) if (b.jx || b.jz) { const g = ONLINE.ghosts.get(b.uid), R = g && g.cpu; if (R) { R.v.pushAt(-b.jx, -b.jz, b.cx, b.cz); R.v.events.impact = 0; } }
    if (COURSE) { cpuCourse(dt); watchOn(dt); } else for (const R of CPU.list) cpuStrip(R, dt);
    for (const R of CPU.list) if (!R.gone) cpuSmoke(R);
  }
  const cpuLeft = () => (RACE.on && RACE.go ? (RACE.go - raceNow()) / 1000 : null);
  // who a God has to beat: whoever's furthest on of everybody who isn't one - you, or the driver in your car, or another of
  // them. God always wins, whatever it's driving
  function cpuPrey(R) {
    const end = CRS_T.L * raceLaps(), A = CPU.auto, me = A && A.d ? A.d.dist : ORACE.dist, my = R.d.dist, at = [];
    if (!ORACE.on) return null;
    if (R !== A && !ORACE.fin && !ORACE.out && !(A && A.lvl === 'god')) at.push([me, Math.hypot(veh.vx, veh.vz)]);
    for (const q of CPU.list) if (q !== R && q.lvl !== 'god' && !q.fin && !q.out) at.push([q.d.dist, Math.hypot(q.v.vx, q.v.vz)]);
    if (!at.length) return null; at.sort((a, b) => b[0] - a[0]); const E = elimOn(); return { ko: E ? E.out : 0, cut: E ? (E.warm + ORACE.eRound + 1) * CRS_T.L - my : 0, gap: at[0][0] - my, v: at[0][1], left: Math.max(1, end - at[0][0]), gaps: at.map((q) => q[0] - my), vs: at.map((q) => q[1]), ds: (A && A.d && A !== R && A.lvl !== 'god' && !ORACE.fin && !ORACE.out ? [A.d] : []).concat(CPU.list.filter((q) => q !== R && q.lvl !== 'god' && !q.fin && !q.out).map((q) => q.d)) };
  }
  function cpuCourse(dt) {
    const held = !RACE.on || raceHolding(), me = CPU.me, end = CRS_T.L * raceLaps(), L = CPU.list;
    me.drv = CPU.auto ? CPU.auto.d : null; const off = !!CPU.auto && !!CPU.auto.gone; me.x = off ? 1e7 : veh.px; me.z = off ? 1e7 : veh.pz; me.vx = veh.vx; me.vz = veh.vz; me.cda = me.cdaOf === sp ? me.cda : VEH.Vehicle.cdaOf(me.cdaOf = sp); me.tall = sp.cgHeight + sp.bodyTop; me.up = (CPU.auto && CPU.auto.d && CPU.auto.d.up) || 0; me.hw = sp.bodyHalfW; me.hl = (sp.bodyRear - sp.bodyFront) / 2; if (sp.solid) { const a = carAxes(), l = Math.hypot(a.fx, a.fz) || 1; me.fx = a.fx / l; me.fz = a.fz / l; me.solid = sp.solid; me.clear = sp.clear; }
    if (!held) { const A = CPU.auto, ds = L.filter((q) => q.lvl !== 'god' && !q.fin && !q.out && q.going).map((q) => q.d); if (A && A.d && A.lvl !== 'god' && !ORACE.fin && !ORACE.out) ds.push(A.d); CPU.bunch(ds, A || ORACE.fin ? -Infinity : ORACE.dist, dt); }
    for (const R of L) {
      const d = R.d; if (R.gone) continue;
      if (held) { R.going = false; d.grid(dt, cpuLeft()); continue; }
      if (!R.going) { R.wait -= dt; if (R.wait > 0) { d.grid(dt, 0); continue; } R.going = true; d.go(); }
      if (R.lvl === 'god') d.hunt(dt, R.fin || R.out ? null : cpuPrey(R));
      { const left = d.resetLeft(), why = d.race(dt, R.others); if (why) { LOG.add('cpu', R.n + ' (' + R.prof.c + ') put back: ' + why  + (left > 0.1 ? ' (free, ' + Math.ceil(left) + ' s early)' : '')); } }
      for (let k = R.k + 1; k < L.length; k++) { const q = L[k], b = q.box; if (b && (b.jx || b.jz)) { q.v.pushAt(-b.jx, -b.jz, b.cx, b.cz); q.v.events.impact = 0; b.jx = b.jz = 0; } }
      cpuBox(R);
      if (!R.fin && !R.out && ORACE.on && d.dist >= end) {
        R.fin = veh.time - ORACE.t0; d.done = true; d.parkN = L.filter((q) => q.fin).length - 1 + (ORACE.fin ? 1 : 0);
        const p = L.filter((q) => q.fin).length + (ORACE.fin ? 1 : 0);
        if (!ORACE.fin && p < 4) hud.toast(L.length > 1 || CPU.auto ? R.n + ' finished ' + (p === 1 ? 'first' : p === 2 ? 'second' : 'third') + ': ' + lapFmt(R.fin) : 'The CPU has finished: ' + lapFmt(R.fin), 3);
      }
    }
    elimTick();
    // (you're home, in a championship: a moment to see yourself over the line, then the rest of them)
    if (ORACE.mine && !CPU.auto && veh.time > ORACE.mine.t) watchRest();
    // (watching: it's over when they're all home - or four minutes after the first of them, if one never makes it)
    if (CPU.auto && ORACE.on && !CPU.over) {
      const F = L.map((R) => R.fin).concat(ORACE.fin), done = F.filter(Boolean), outs = L.filter((R) => R.out).length + (ORACE.out ? 1 : 0); CPU.winT = done.length + outs === F.length ? CPU.winT + dt : 0;
      if (CPU.winT > (outs ? 2.2 : 0) || (done.length && veh.time - ORACE.t0 > Math.min(...done) + 240)) { CPU.over = true; champDone(); if (ORACE.mine) myResults(); else cpuResults(); }
    }
  }
  // a corner board knocked down: snapping its posts takes a bit of the car's speed - some 6% of a car's, less of a heavy
  // truck's, more of a kart's - and tugs it round if it's clipped off to one side
  // (kick: how much of its speed it can take at most, and how heavy it is to knock down, kg. A road sign's steel post takes more than a corner board)
  function boardHit(v, x, z, hx, hz, kick) { const m = v.spec.mass, c = kick || [0.14, 110], k = m * Math.min(c[0], c[1] / (m + c[1])); v.pushAt(-hx * k, -hz * k, v.px + (x - v.px) * 0.35, v.pz + (z - v.pz) * 0.35); }
  // the driver in your car, when you're only watching: it works the same controls you would
  function autoDrive(dt) {
    const A = CPU.auto, d = A && A.d; if (!d || A.gone || G.paused) return;
    veh.input.nos = false; veh.input.lineLock = false; veh.input.clutch = 0; veh.input.flipAssist = false; veh.useClutchPedal = false;
    if (!COURSE) { cpuStrip(A, dt); return; }
    if (!RACE.on || raceHolding()) { A.going = false; d.grid(dt, cpuLeft()); return; }
    if (!A.going) { A.wait -= dt; if (A.wait > 0) { d.grid(dt, 0); return; } A.going = true; d.go(); }
    if (ORACE.fin && !d.done) { d.done = true; d.parkN = CPU.list.filter((q) => q.fin).length; }
    if (A.lvl === 'god') d.hunt(dt, ORACE.fin || ORACE.out ? null : cpuPrey(A));
    { const left = d.resetLeft(), why = d.race(dt, A.others); if (why) { LOG.add('cpu', 'CPU 1 (' + S.car + ') put back: ' + why  + (left > 0.1 ? ' (free, ' + Math.ceil(left) + ' s early)' : '')); } }
    if (SEAT) veh.input.nos = tune.nos > 0 && veh.input.throttle > 0.9;
  }
  function cpuStrip(R, dt) {
    const C = R.strip, d = R.d, v = R.v, lv = d.lv, fin = FINISH * 0.3048;
    const running = DR.state === 'tree' || DR.state === 'run' || DR.state === 'done';
    if (R.auto && C.st !== 'go') { v.px = C.x; v.pz = v.spec.cgToFront + 0.1; v.vx = v.vz = 0; v.wy = 0; }          // (held at the line till it goes, like the rest of them)
    if (C.st === 'wait') {
      // (you've picked its lane: it takes another)
      if (!CPU.auto && DR.state === 'idle' && Math.abs(veh.px - C.x) < 1.9) { cpuPlace(); return; }
      if (DR.state === 'tree') { C.st = 'ready'; C.rt = Math.random() < lv.red ? -(0.02 + 0.1 * Math.random()) - stripRoll(R) : d.reaction(Math.random()); }
      // (idling till the countdown, then everybody brings it up together. And they all let go on the green, whatever they're in)
      d.stage(dt, C.st === 'ready' || DR.cd > 0.8); if (C.st === 'wait') return;
    } else if (C.st === 'ready') {
      if (!running) { cpuPlace(); return; }
      const green = DR.treeT + (S.tree !== 'sportsman' ? 0.4 : 1.5);
      if (DR.t < green + C.rt) { d.stage(dt, true); return; }
      C.st = 'go'; C.green = green; d.go(); C.z = -1; C.t = DR.t;
    }
    if (C.st !== 'go') return;
    if (R.lvl === 'god' && -v.pz < fin) { let ov = null; for (const q of [CPU.auto || { lvl: '' }].concat(CPU.list)) { const qv = q === CPU.auto || !q.strip ? veh : q.v; if (q !== R && q.lvl !== 'god' && qv && (!ov || qv.pz < ov.pz)) ov = qv; } if (ov) d.huntStrip(dt, Math.max(0, -ov.pz) + v.pz, Math.max(-ov.pz, -v.pz) / fin); }          // (as on the courses)
    d.strip(dt, C.x, fin);
    if (R.auto) return;                // (yours is timed like any run of yours)
    const z = -(v.wheels[0].hz + v.wheels[1].hz) / 2, z0 = C.z, t1 = DR.t, t0 = t1 - dt, at = (m) => t0 + dt * clamp((m - z0) / Math.max(1e-6, z - z0), 0, 1);
    if (C.start === null && z - HC > 0) { C.start = at(HC); C.mrt = C.start - C.green; C.red = C.mrt < 0; }
    // (timed at every mark, the way yours is: the speeds over the last 66 ft before it)
    if (C.start !== null && C.et === null) {
      let hit = stripSpeeds(C.sp, v, t1 - C.start, dt);
      for (const [m, key] of MARKS) {
        if (C.trap[key] === undefined && z + HC >= m - 20.117) C.trap[key] = at(m - 20.117 - HC);
        if (C.sp[key] === undefined && z + HC >= m) { const tc = at(m - HC); C.sp[key] = tc - C.start; C.sp['m' + key.slice(1)] = 66 / (tc - C.trap[key]) * 0.681818; hit = true; }
      }
      if (hit) renderSlip();
    }
    if (C.start !== null && C.et === null && z + HC >= fin) {
      C.et = C.sp['s' + FINISH]; C.mph = C.sp['m' + FINISH]; renderSlip();
      const first = stripOrder()[0].s === C; if (first && CPU.auto) world.drag.setBoard(C.et, C.mph, C.mrt);
      if (CPU.list.length > 1) { if (first) hud.toast(R.n.toUpperCase() + ' WINS! ' + C.et.toFixed(3) + ' s @ ' + C.mph.toFixed(1) + ' mph', 4); }
      else if (DR.state === 'done' && DR.sp['s' + FINISH] !== undefined) hud.toast(stripVerdict(), 3); else if (!C.red) hud.toast((CPU.auto ? R.n : 'CPU') + ' ' + C.et.toFixed(3) + ' s @ ' + C.mph.toFixed(1) + ' mph', 2);
    }
    C.z = z;
  }
  // what's been done to a car, in a few words: a preset by its name, or how much power and grip it's been given
  function stripTune(power, grip, more, pre) {
    const near = (x, y) => Math.abs(x - y) < 0.005; if (near(power, 1) && near(grip, 1) && !more) return 'Stock';
    for (const [k, t] of [['stage2', 'Stage 2'], ['unhinged', 'Unhinged']]) { const P = pre && pre[k] && pre[k](); if (P && near(P.power, power) && near(P.grip, grip)) return t; }
    return [near(power, 1) ? '' : Math.round(power * 100) + '% power', near(grip, 1) ? '' : Math.round(grip * 100) + '% grip', more ? more + ' more change' + (more > 1 ? 's' : '') : ''].filter(Boolean).join(', ');
  }
  // (its power as it's tuned: horsepower, or a jet's push)
  function stripHp(s, def) {
    const b = def.spec, k = (s.torqueScale || 1) / (b.torqueScale || 1), n = (x) => Math.round(x).toLocaleString('en-US');
    return s.jet ? n(s.jet.thrust * (s.torqueScale || 1) * (1 + (s.jet.ab || 0)) / 4.448) + ' lbf jet' : n((def.hp || 0) * k * (s.rpmStretch || 1)) + ' hp' + (s.nosHp > 0 ? ' + ' + n(s.nosHp) + ' nitrous' : '');
  }
  function stripMe() {
    // (watching: CPU 1's own settings, from its entry)
    if (SEAT) { const q = SEAT.set ? JSON.parse(SEAT.set) : {}; return { car: carLabel(S.car, optOf()), tune: stripTune(q.w || 1, q.g || 1, q.u ? Object.keys(q.u).length : 0, TUNE_PRESETS), hp: stripHp(sp, CARDEF) }; }
    const d = tuneDefaults(), more = Object.keys(d).filter((k) => k !== '_stock' && k !== 'power' && k !== 'grip' && tune[k] !== undefined && tune[k] !== d[k]).length;
    return { car: carLabel(S.car, optOf()), tune: stripTune(tune.power, tune.grip, more, TUNE_PRESETS), hp: stripHp(sp, CARDEF) };
  }
  function stripCar(R) {
    if (R.same) return stripMe();
    const e = R.ent || {}; let pre = null; try { pre = e.w || e.g ? presetsFor(cpuStock(R.prof.c, R.prof.o), R.prof.c) : null; } catch (x) { /* (no presets for it) */ }
    return { car: carLabel(R.prof.c, R.prof.o), tune: stripTune(e.w || 1, e.g || 1, e.u ? Object.keys(e.u).length : 0, pre), hp: stripHp(R.v ? R.v.spec : R.def.spec, R.def) };
  }
  // everybody on the strip, best first: home, by the light and the clock together; then those still running, by how far they are; red lights last
  function stripOrder() {
    const key = 's' + FINISH, L = [{ me: true, n: CPU.auto ? CPU.auto.n : 'You', R: null, red: DR.red, rt: DR.rt, sp: DR.sp, et: DR.sp[key] === undefined ? null : DR.sp[key], mph: DR.sp['m' + FINISH], z: veh.pz }];
    for (const R of CPU.list) L.push({ n: R.n, R, s: R.strip, red: R.strip.red, rt: R.strip.mrt, sp: R.strip.sp, et: R.strip.et, mph: R.strip.mph, z: R.v ? R.v.pz : 0 });
    const k = (e) => (e.red ? 2e6 : 0) + (e.et !== null ? e.rt + e.et : 1e6 + e.z);
    return L.sort((x, y) => k(x) - k(y));
  }
  // who won: a red light loses, or else whoever's there first - reaction and all
  function stripVerdict() {
    if (!CPU.list.length) return CPU.auto ? CPU.auto.n : '';
    const L = stripOrder(), w = L[0], q = L[1], solo = CPU.list.length === 1 && !CPU.auto;
    if (w.red) return (L.length > 2 ? 'everybody' : 'both') + ' went red - no winner';
    const who = w.me && !CPU.auto ? 'YOU WIN' : (solo ? 'THE CPU' : w.n.toUpperCase()) + ' WINS';
    if (q.red && L.length === 2) return (q.me && !CPU.auto ? 'you' : solo ? 'the CPU' : q.n) + ' went red - ' + who;
    return who + (q.red || q.et === null ? '!' : ' by ' + (q.rt + q.et - w.rt - w.et).toFixed(3) + ' s');
  }
  // where it was won: who was ahead at each mark, and the stretch the winner gained the most on
  function stripStory(w, q) {
    if (w.red || q.red || w.et === null || q.et === null) return '';
    const at = [['getting off the line', (e) => e.rt], ['in the first 60 ft', (e) => e.rt + e.sp.s60], ['from 60 to 330 ft', (e) => e.rt + e.sp.s330], ['from 330 ft to the 1/8 mile', (e) => e.rt + e.sp.s660], [FINISH === 1000 ? 'after the 1/8 mile' : 'in the second half', (e) => e.rt + e.et]];
    const mark = ['the green', '60 ft', '330 ft', 'the 1/8 mile'], gap = at.map((a) => a[1](q) - a[1](w)); if (gap.some((g) => !Number.isFinite(g))) return '';
    let best = 0, back = -1; gap.forEach((g, i) => { if (g - (i ? gap[i - 1] : 0) > gap[best] - (best ? gap[best - 1] : 0)) best = i; if (g < -0.001 && i < 4 && i) back = i; });
    return (back > 0 ? 'Still behind at ' + mark[back] + ' (by ' + (-gap[back]).toFixed(3) + ' s), then came past. ' : 'Ahead at every mark. ') + 'Gained most ' + at[best][0] + ': ' + (gap[best] - (best ? gap[best - 1] : 0)).toFixed(3) + ' s';
  }
  function cpuSlip() {
    const L = stripOrder(), dist = FINISH === 1000 ? '1,000 FT' : '1/4 MILE', done = L[0].et !== null || L[0].red, won = done ? `<div class="won">${esc(stripVerdict())}</div>` : '';
    for (const e of L) e.is = e.R ? stripCar(e.R) : stripMe();
    if (L.length === 2) {
      // (two of them: side by side, everything there is, the better of each marked. CPU 1, or you, on the left)
      const [a, b] = L[0].me ? L : [L[1], L[0]], cell = (x, better, red) => `<td class="${red ? 'red' : better ? 'best' : ''}">${x}</td>`;
      const row = ([t, k, d]) => { const x = a.sp[k], y = b.sp[k], both = x !== undefined && y !== undefined, up = k[0] === 'm'; return `<tr${k === 's' + FINISH || k === 'm' + FINISH ? ' class="big"' : ''}><td>${t}</td>${cell(num(x, d), both && (up ? x > y : x < y))}${cell(num(y, d), both && (up ? y > x : y < x))}</tr>`; };
      const both = a.rt !== null && b.rt !== null && !a.red && !b.red;
      return `<h4>DRAG RACE · ${dist}</h4><table class="two"><tr class="who"><td></td><td>${esc(a.n)}</td><td>${esc(b.n)}</td></tr><tr class="is"><td>Car</td><td>${esc(a.is.car)}</td><td>${esc(b.is.car)}</td></tr><tr class="is"><td>Tune</td><td>${esc(a.is.tune)}</td><td>${esc(b.is.tune)}</td></tr><tr class="is"><td>Power</td><td>${a.is.hp}</td><td>${b.is.hp}</td></tr><tr class="gap"><td></td></tr>
        <tr><td>Off the line</td>${cell((a.red ? 'RED ' : '') + num(a.rt, 3), both && a.rt < b.rt, a.red)}${cell((b.red ? 'RED ' : '') + num(b.rt, 3), both && b.rt < a.rt, b.red)}</tr>${SPLITS.map(row).join('')}<tr class="gap"><td></td></tr>${SPEEDS.map(row).join('')}</table>${won}${done ? `<div class="what">${stripStory(L[0], L[1])}</div>` : ''}`;
    }
    // (more of them: everybody in one table, best first. What each one is as well; the splits once the first of them's home)
    const top = L.slice(0, 10), w = L[0], best = (f) => Math.min(...L.map((e) => (e.red ? 1e9 : f(e))).map((x) => (Number.isFinite(x) ? x : 1e9))), c = (e, x, d, f) => `<td class="${x !== undefined && x !== null && !e.red && f(e) === best(f) ? 'best' : ''}">${num(x, d)}</td>`;
    return `<h4>DRAG RACE · ${dist}</h4><table class="all"><tr class="top"><td></td><td></td>${done ? '<td>Start</td><td>60 ft</td><td>1/8 mi</td><td>' + (FINISH === 1000 ? '1,000' : '1/4 mi') + '</td><td>MPH</td><td>Behind</td>' : ''}</tr>${top.map((e, k) => `<tr${e.R === watched() ? ' class="on"' : ''}><td>${k + 1}</td><td>${esc(e.n)}<small>${esc(e.is.car)} · ${esc(e.is.tune)} · ${e.is.hp}</small></td>${done ? (e.red ? '<td class="red">RED</td>' : c(e, e.rt, 3, (q) => q.rt)) + c(e, e.sp.s60, 3, (q) => q.sp.s60) + c(e, e.sp.s660, 3, (q) => q.sp.s660) + c(e, e.et, 3, (q) => (q.et === null ? NaN : q.et)) + `<td>${e.et === null ? '—' : num(e.mph, 0)}</td><td>${k && e.et !== null && !e.red && w.et !== null ? '+' + (e.rt + e.et - w.rt - w.et).toFixed(3) : ''}</td>` : ''}</tr>`).join('')}</table>${L.length > 10 ? `<div class="what">and ${L.length - 10} more</div>` : ''}${won}`;
  }
  // everybody in order: those home by their time, the rest by how far they've got
  function cpuOrder() {
    return CPU.list.map((R) => ({ id: String(R.num), n: R.n, c: carLabel(R.prof.c, R.prof.o), fin: R.fin, out: R.out, dist: R.d.dist })).concat({ id: CPU.auto && !CPU.auto.you ? '0' : 'me', n: CPU.auto ? CPU.auto.n : 'You', c: carLabel(S.car, optOf()), fin: ORACE.fin, out: ORACE.out, dist: ORACE.dist, me: true }).sort(CUP.order);
  }
  function cpuTable() {
    const L = cpuOrder(), end = CRS_T.L * raceLaps();
    return `<div class="rrLaps cars" style="max-height:${champLive() ? 24 : 34}vh;overflow:auto">${L.map((e, k) => `<div class="${e.me ? 'best' : ''}"><span>${k + 1}. ${esc(e.n)}</span><span class="car">${esc(e.c)}</span><span>${e.out ? 'Out on lap ' + Math.min(raceLaps(), Math.max(1, Math.floor(e.dist / CRS_T.L + 0.02) + 1)) : e.fin ? (k ? '+' + (e.fin - L[0].fin).toFixed(2) + ' s' : lapFmt(e.fin)) : elimOn() ? 'Still in it' : dist(end - e.dist) + ' to go'}</span></div>`).join('')}</div>`;
  }
  // [heading, line, did you win] at the end of a race in laps
  function cpuVerdict() {
    const O = cpuOrder(), p = O.findIndex((e) => e.me), n = O.length - 1, L = O[p ? 0 : 1].n.toUpperCase();
    if (elimOn() && !p) return ['LAST ONE <span>STANDING</span>', 'You outlasted ' + (n > 1 ? 'all ' + n + ' of them' : L), true];
    if (p) return n > 1 ? ['P' + (p + 1) + ' <span>OF ' + (n + 1) + '</span>', L + ' won, ' + (ORACE.fin - O[0].fin).toFixed(2) + ' s ahead of you', false] : ['YOU <span>LOST</span>', L + ' won by ' + (ORACE.fin - O[0].fin).toFixed(2) + ' s', false];
    return ['YOU <span>WON</span>', 'You beat ' + (n > 1 ? 'all ' + n + ' of them, ' + L + ' by ' : L + ' by ') + (O[1].fin ? (O[1].fin - ORACE.fin).toFixed(2) + ' s' : dist(CRS_T.L * raceLaps() - O[1].dist)), true];
  }
  // (a race you watched)
  function cpuResults() {
    const O = cpuOrder();
    $('raceRes').querySelector('h2').innerHTML = 'RACE <span>OVER</span>';
    raceBox(`<div class="rrSub pb">${esc(O[0].n)} won · ${esc(O[0].c)}</div><div class="rrTime">${lapFmt(O[0].fin)}</div>${cpuTable()}<div class="rrMeta">${esc(courseText())} × ${raceLaps()}</div>`, raceNext());
  }
  // (the box at the end of a race: what's in it, the season's table under it if this was part of one, and what next)
  function raceBox(html, btns) {
    $('rrBody').innerHTML = html + champHtml() + `<div class="rrBtns">${btns.map(([a, t], i) => `<button class="btn small${i ? ' ghost' : ''}" data-a="${a}">${esc(t)}</button>`).join('')}</div>`;
    for (const b of $('rrBody').querySelectorAll('button')) b.addEventListener('click', () => offAction(b.dataset.a));
    $('raceRes').classList.remove('hidden'); G.paused = true;
    if (audio.ready) { raceBeep(true); audio.master.gain.setTargetAtTime(0.35, audio.ctx.currentTime, 0.2); }
  }
  const raceNext = () => { const C = champLive() ? S.champ : null, over = C && C.done.length >= C.races.length;
    return C ? [over ? ['champnew', 'New championship'] : ['next', 'Next: ' + champRace(C.done.length)], ...(over ? [] : [['car', 'Change car']]), ['season', over ? 'The whole season' : 'Championship'], ['roam', 'Free roam']]
      : [['again', 'Race again'], ...(OFFMODE ? [['new', 'New course']] : []), ['set', 'Change settings'], ['roam', 'Free roam']]; };
  // ---- the championship: a season of races against the same CPUs, points for each. S.champ: { races (cup.js: schedule), done: each race's
  // finishing order, by who they are - 'me' or the CPU's number - at: the one being raced, field: the CPUs, who: their names and cars, live: racing it now }
  const champ = () => (S.champ && Array.isArray(S.champ.races) && S.champ.races.length && Array.isArray(S.champ.done) ? S.champ : null);
  const champRace = (k) => { const r = champ().races[k]; return 'race ' + (k + 1) + ' of ' + champ().races.length + ', ' + CUP.COURSES[r.c][0]; };
  // (is this one of its races: the track it's on is the one it should be, whichever way you got here)
  function champLive() { const C = champ(), r = C && C.live && cpuOn() && C.races[C.at]; return !!r && r.map === S.map && (!r.cfg || (!!GM && GM.code(GM.cfg()) === GM.code(GM.norm(r.cfg)))); }
  // the flag's out: this race's places go into the season (again, better or worse, if it was run again)
  function champDone() {
    if (!champLive()) return; const C = S.champ, O = cpuOrder(); C.done[C.at] = O.map((e) => e.id); C.who = C.who || {}; for (const e of O) C.who[e.id] = [e.n, e.c]; saveS();
  }
  function champTable(max) {
    const C = champ(), T = C ? CUP.standings(C.done, C.pts) : [], w = (C && C.who) || {}; if (!T.length) return '';
    const mine = C.watch ? '' : 'me';
    return `<div class="rrLaps cars" style="max-height:${max || 24}vh;overflow:auto">${T.map((e, k) => `<div class="${e.id === mine ? 'best' : ''}"><span>${k + 1}. ${esc((w[e.id] || ['CPU'])[0])}</span><span class="car">${esc(C.cars === 'new' && e.id !== 'me' ? '' : (w[e.id] || ['', ''])[1])}</span><span>${e.pts} pts${e.last ? ' (+' + e.last + ')' : ''}</span></div>`).join('')}</div>`;
  }
  function champHtml() {
    if (!champLive()) return ''; const C = S.champ, n = C.done.length, T = CUP.standings(C.done, C.pts), over = n >= C.races.length, first = T[0] && (C.who[T[0].id] || ['CPU'])[0]; if (!n) return '';
    const line = over ? (first === 'You' ? 'You are the champion!' : first + ' is the champion') : CUP.clinched(C.done, C.pts, C.races.length) ? (first === 'You' ? 'You\'ve' : first + ' has') + ' won the title with ' + (C.races.length - n) + ' to go' : 'Championship · ' + n + ' of ' + C.races.length + ' races done';
    return `<div class="rrSub${over ? ' pb' : ''}" style="margin-top:14px">${esc(line)}</div>` + champTable(24);
  }
  // on to a race of it (k: which)
  function champGo(k) {
    const C = champ(); if (!C || !C.races[k]) return; const r = C.races[k]; C.at = k; C.live = true;
    if (C.cars === 'new' && C.dealt !== k && k > 0) { const D = cpuDeal(r.map, C.field.length, C.field.map((e) => e.c).concat(S.seat ? S.seat.own.car : S.car)); C.field.forEach((e, i) => { const p = e.p; for (const q in e) if (q !== 'l') delete e[q]; e.c = D[i]; if (p) e.p = p; }); C.dealt = k; }
    const was = PLAN; PLAN = null; const P = plan(); if (was) for (const q of ['car', 'fuel', 'tog']) P[q] = was[q];          // (the car you've just picked comes along)
    Object.assign(P, { who: 'cpu', kind: 'champ', map: r.map, mapSet: true, watch: !!C.watch, laps: r.laps, ko: CUP.elimNorm(C.ko), cpus: C.field.map((e) => Object.assign({}, e)) });
    if (r.cfg) { P.cfg = GMODES[r.map].norm(r.cfg); draftBox(r.map).d = Object.assign({}, P.cfg); }
    saveS(); planGo();
  }
  // a new season, from how it's been set up
  function champNew() {
    const P = plan(), q = CUP.setupNorm(S.champSet), T = Object.keys(CAR.PAINTS), field = dealt(P.cpus.map(cpuEnt)), used = new Set(field.map((e) => e.p).concat(S.paint));
    // (a color each for the whole of it, so you know them again)
    field.forEach((e, k) => { if (e.p || (P.watch && !k && e.c === 'same')) return; const L = T.filter((t) => !used.has(t)), l = L.length ? L : T; e.p = l[Math.floor(Math.random() * l.length)]; used.add(e.p); });
    S.champ = { races: CUP.schedule(q), done: [], at: 0, live: true, pts: q.pts, cars: 'same', watch: P.watch, field, who: {} }; champGo(0);
  }
  // (its tyre smoke and dust: what effects() works out for your car, without the skid marks)
  function cpuSmoke(R) {
    const v = R.v, spd = Math.hypot(v.vx, v.vz), big = ['monster', 'avenger', 'firetruck'].includes(R.g.prof.c);
    v.wheels.forEach((w, i) => {
      const m = R.smk[i], slip = w.slipSpeed; m[0] = 0;
      if (R.d && R.d.aloft) { const a = clamp(1 - R.d.up / 16, 0.15, 1); m[0] = 60 * a; m[1] = 0.1 + 0.16 * a; m[2] = 1.6; m[3] = 1; m[4] = 3.4; m[5] = 2.4; m[6] = 2 * a; return; }          // (God's Sandcrawler taking off, or coming down: what it blows up off the ground)
      if (!w.contact) return;
      if (v.spec.hover) { if (w.surface !== 0 && w.surface !== 5) { const a = clamp(spd / 30, 0, 1); m[0] = 26 * a; m[1] = 0.06 + 0.12 * a; m[2] = 0.5 + 0.4 * a; m[3] = dustShade(w.surface); m[4] = 1.6 + a; m[5] = 1.2 + a; m[6] = 0.6; } }
      else if (w.surface === 0 || w.surface === 5) { const a = clamp((slip - 3.2) / 11, 0, 1) * clamp((w.temp - 40) / 55, 0.25, 1) * clamp(w.Fz / 2500, 0, 1) * clamp((w.rho - 0.9) / 0.6, 0, 1); m[0] = a * 150; m[1] = 0.28 + 0.4 * a; m[2] = 0.4; m[3] = 0; m[4] = 1.5 + 2.1 * a; m[5] = 2.8 + 3.2 * a; m[6] = 0; }
      else if (w.surface !== 4) { const a = clamp((slip - 1) / 7 + (w.surface === 2 ? 0.25 : 1) * clamp((spd - 6) / 50, 0, 0.6), 0, 1), q = clamp((slip - 4) / 12, 0, 1) * clamp(w.Fz / 5000, 0.3, 1.5); m[0] = a * 26 + q * 46; m[1] = 0.05 + 0.08 * a + 0.05 * q; m[2] = 0.42 + 0.3 * q; m[3] = dustShade(w.surface); m[4] = 1.2 + 1.1 * q; m[5] = 1.1 + 0.6 * a + 0.3 * q; m[6] = q * 3; }
      else if (MUDDY()) { const q = digOf(slip, w.Fz); m[0] = 48 * q; m[1] = 0.16 + 0.12 * q; m[2] = 0.35; m[3] = 1.7; m[4] = 1; m[5] = 0.7; m[6] = 1.5 * q; }
      if (big) { m[0] *= 1.5; m[2] *= 2.1; m[4] *= 1.4; m[6] *= 1.5; }
      if (v.spec.wheelRadius < 0.1) { m[0] *= 1; m[2] *= 0.21; m[4] *= 0.35; m[6] *= 0.35; }
    });
  }
  // its pose, laid out as netState() sends ours - as it is this moment, and unrounded
  function cpuPose(R, t) {
    const v = R.v, load = v.running ? clamp(v.thrEff * v.tcCut * v.escCut * (v.shiftCut || 1), 0, 1) : 0, a = [t, v.px, v.py, v.pz, v.qx, v.qy, v.qz, v.qw, v.vx, v.vy, v.vz, v.steerAngle, v.rearSteerAngle || 0];
    for (const w of v.wheels) a.push(w.s);
    for (const w of v.wheels) a.push(w.omega);
    a.push(v.rpm(), load, v.input.throttle, v.boost, (v.input.brake > 0.04 ? 1 : 0) | (v.gear < 0 && !v.park ? 2 : 0) | (G.lightsOn || world.preset === 'night' ? 4 : 0) | (v.running ? 8 : 0) | (v.fuelCut ? 128 : 0),
      v.events.shift, v.events.backfire, v.jetN || 0, v.jetAB || 0, v.chuteInfl || 0, R.fin ? -Math.round(R.fin * 100) : Math.max(0, R.d.dist), 0);
    for (const m of R.smk) a.push(...m);
    return a;
  }
  // ---- racing in a room: points, invisible walls, a reset every 30 s
  // Points come for ground covered along the course: on the road, 1 a metre times a streak that builds the longer you
  // stay on it (+0.1 every 40 m, up to x3); off it, a quarter of that and the streak's gone. Going backwards earns
  // nothing, and the metres you gave up have to be made up again before any more come. Hitting a straw bale costs 100
  // (and the streak). Invisible walls a few metres off the road (just behind the bales on the mower tracks) follow your
  // own bit of the course, so there's no cutting across to another bit of it: the car's place on the course is followed
  // along the centre line from where it was - never jumping to whichever bit is nearest - so a shortcut can't count
  const RACE = { on: false, i: -1, s: 0, sd: 0, px: 0, pz: 0, tx: 0, tz: -1, prevS: null, debt: 0, pts: 0, streak: 1, streakM: 0, road: true,
    hayT: 0, hayOn: new Set(), flash: '', flashT: 0, resetT: -1e9, walls: [], go: null, hold: null, cd: '', goT: 0, saveT: 0, boardT: 0, savedP: -1,
    wR: 0, wL: 0, bumpT: 0 };
  const RESET_WAIT = 30, HAY_PTS = 100, STREAK_M = 40, STREAK_MAX = 3, OFF_RATE = 0.25;
  // (an offroad race: a reset whenever you like racing alone; in a room every RESET_WAIT, like the other courses)
  const resetWait = () => lapRace() && !inRoom() && !cpuOn() ? 0 : RESET_WAIT;       // (racing the CPU it's the same for you as for them)
  const raceNow = () => (inRoom() ? ONLINE.net.serverNow() : Date.now());
  // (the walls: this far from the centre line - 10 m past the road's edge on the rally stages, well into the trees; 6 m
  // on the mower tracks, well behind the bales. Far enough out that going off costs you - the trees, the grass, a quarter
  // of the points - instead of being a guard rail to bounce along; still no way through to another bit of the course)
  // That's the nearest: RACE_FAR is where they stand if there's nothing to gain out there, see wallsOf in worldgen.js
  const RACE_WD = CRS_T ? CRS_T.W / 2 + (CRS_T.kind === 'rally' ? 10 : CRS_T.kind === 'offroad' ? 12 : CRS_T.kind === 'uni' ? 4 : 6) : 0;
  const RACE_W = CRS_T ? W.wallsOf(CRS_T, RACE_WD, CRS_T.kind === 'uni' ? 16 : 60) : null;
  function raceTrack(x, z) {
    const T = CRS_T, n = T.n, X = T.x, Z = T.z;
    const d2 = (k) => (X[k] - x) * (X[k] - x) + (Z[k] - z) * (Z[k] - z);
    let i = RACE.i;
    if (i < 0) { let b = 1e18; for (let k = 0; k < n; k++) { const d = d2(k); if (d < b) { b = d; i = k; } } }
    else {
      // (downhill along the line from last time: it follows the car round, and never jumps to another bit of the course -
      // at most ~24 m a frame, so a car that somehow jumps is left behind, off the course, and put back)
      let d = d2(i);
      for (let it = 0; it < 12; it++) {
        const a = i + 1 === n ? 0 : i + 1, b = i === 0 ? n - 1 : i - 1, da = d2(a), db = d2(b);
        if (da < d) { i = a; d = da; } else if (db < d) { i = b; d = db; } else break;
      }
    }
    RACE.i = i;
    // the nearest point on the segments either side of it
    let best = 1e18;
    for (const a of [i === 0 ? n - 1 : i - 1, i]) {
      const b = a + 1 === n ? 0 : a + 1, dx = X[b] - X[a], dz = Z[b] - Z[a];
      let t = ((x - X[a]) * dx + (z - Z[a]) * dz) / (dx * dx + dz * dz);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = X[a] + dx * t, pz = Z[a] + dz * t, e = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (e >= best) continue;
      best = e;
      const tx = T.tx[a] * (1 - t) + T.tx[b] * t, tz = T.tz[a] * (1 - t) + T.tz[b] * t, l = Math.hypot(tx, tz) || 1;
      RACE.px = px; RACE.pz = pz; RACE.tx = tx / l; RACE.tz = tz / l; RACE.s = T.s[a] + (T.s[a + 1] - T.s[a]) * t;
    }
    RACE.sd = (x - RACE.px) * -RACE.tz + (z - RACE.pz) * RACE.tx;
  }
  // the walls either side, for the next physics step: 10 m thick, 60 m long, lined up with where they stand along the course by the car
  // They grip what scrapes them (mu 0.8)
  function raceWalls() {
    const T = CRS_T, tx = RACE.tx, tz = RACE.tz, HX = 5, n = T.n, d = T.L / n, i = Math.floor(RACE.s / d) % n, j = (i + 1) % n, u = clamp(RACE.s / d - i, 0, 1);
    RACE.walls.length = 0;
    for (const side of [1, -1]) {                       // (+1: on the right)
      const A = side > 0 ? RACE_W.r : RACE_W.l, w = A[i] + (A[j] - A[i]) * u, k = (A[j] - A[i]) / d, l = Math.hypot(1, k), nx = -tz * side, nz = tx * side, ax = (tx + nx * k) / l, az = (tz + nz * k) / l, ox = (nx - tx * k) / l, oz = (nz - tz * k) / l;
      if (side > 0) RACE.wR = w; else RACE.wL = w;
      RACE.walls.push({ x: RACE.px + nx * w + ox * HX, z: RACE.pz + nz * w + oz * HX, hx: HX, hz: 30, c: az, s: ax, mu: 0.8, wall: true });
    }
  }
  // (a car's footprint: one box, or a three-wheeler's few: [x, z, half width, half length] from the CG)
  const footOf = (s) => s.foot || [[0, 0.5 * (s.bodyFront + s.bodyRear), s.bodyHalfW, 0.5 * (s.bodyRear - s.bodyFront)]];
  // touching a wall is rough going - no riding along it: the speed bleeds off fast and the car's thrown about (hops,
  // kicks in roll, pitch and yaw every ~0.2 s), the streak's gone
  function raceBump(dt) {
    RACE.bumpT -= dt;
    const a = carAxes(), fl = Math.hypot(a.fx, a.fz) || 1, rl = Math.hypot(a.rx, a.rz) || 1;
    const fX = a.fx / fl, fZ = a.fz / fl, rX = a.rx / rl, rZ = a.rz / rl;
    let mx = -1e9, mn = 1e9;
    for (const [, zc, hw, hl] of footOf(sp)) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = veh.px - fX * zc + rX * hw * sx + fX * hl * sz, z = veh.pz - fZ * zc + rZ * hw * sx + fZ * hl * sz;
      const lat = (x - RACE.px) * -RACE.tz + (z - RACE.pz) * RACE.tx;
      if (lat > mx) mx = lat; if (lat < mn) mn = lat;
    }
    if (mx < RACE.wR - 0.15 && mn > -RACE.wL + 0.15) return;
    const v = Math.hypot(veh.vx, veh.vz), k = Math.exp(-1.6 * dt);
    veh.vx *= k; veh.vz *= k;
    raceLost();
    if (RACE.bumpT > 0 || v < 2) return;
    RACE.bumpT = 0.12 + Math.random() * 0.16;
    const f = Math.min(1, v / 15);
    veh.vy += (0.5 + Math.random() * 0.8) * f;
    veh.wx += (Math.random() - 0.5) * 1.2 * f; veh.wz += (Math.random() - 0.5) * 1.2 * f; veh.wy += (Math.random() - 0.5) * 0.7 * f;
    G.shake = Math.max(G.shake, 0.2 + 0.2 * f); input.rumble(0.9, 0.9, 110);
    if (audio.ready) audio.event('impact', 0.4 + 0.8 * f);
    raceFlash('Off the course - hit the wall', 1.5);
  }
  // back on the course: the centre line where you are on it, facing the way it runs
  const raceSpot = () => ({ x: RACE.px, y: groundH(RACE.px, RACE.pz), z: RACE.pz, tx: RACE.tx, tz: RACE.tz });
  function raceLost() { RACE.streak = 1; RACE.streakM = 0; }
  function raceFlash(t, secs) { RACE.flash = t; RACE.flashT = secs || 2; }
  // (the course's straw bales, in 8 m cells, for the hay penalty)
  let HAY = null;
  function hayCells() {
    if (HAY) return HAY;
    HAY = new Map();
    const list = S.map === 'mowtrack' ? W.mowtrackBales() : W.trackProps().bales;
    list.forEach((b, k) => { const key = (Math.floor(b.x / 8) + 4096) * 8192 + Math.floor(b.z / 8) + 4096; let l = HAY.get(key); if (!l) HAY.set(key, l = []); l.push([k, b.x, b.z]); });
    return HAY;
  }
  function raceHay(dt) {
    RACE.hayT -= dt;
    const a = carAxes(), fl = Math.hypot(a.fx, a.fz) || 1, rl = Math.hypot(a.rx, a.rz) || 1;
    const fX = a.fx / fl, fZ = a.fz / fl, rX = a.rx / rl, rZ = a.rz / rl;
    // (the body's footprint, as the physics has it: the bales' colliders are 0.6 m round)
    const zc = 0.5 * (sp.bodyFront + sp.bodyRear), F = footOf(sp), R = 0.6 + 0.08;
    const cx = veh.px - fX * zc, cz = veh.pz - fZ * zc, H = hayCells(), on = new Set();
    const i0 = Math.floor(cx / 8), j0 = Math.floor(cz / 8);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
      const l = H.get((i + 4096) * 8192 + j + 4096);
      if (!l) continue;
      for (const [k, bx, bz] of l) {
        const dx = bx - cx, dz = bz - cz, lx = dx * rX + dz * rZ, lz = -(dx * fX + dz * fZ) + zc;
        for (const [, z, hw, hl] of F) { const ex = lx - clamp(lx, -hw, hw), ez = lz - z - clamp(lz - z, -hl, hl); if (ex * ex + ez * ez < R * R) on.add(k); }
      }
    }
    let hit = false;
    for (const k of on) if (!RACE.hayOn.has(k)) hit = true;
    RACE.hayOn = on;
    if (hit && RACE.hayT <= 0 && Math.hypot(veh.vx, veh.vz) > 1) {
      RACE.hayT = 1.5;
      RACE.pts = Math.max(0, RACE.pts - HAY_PTS); raceLost();
      raceFlash('−' + HAY_PTS + ' · hit the hay', 2);
    }
  }
  function raceUpdate(dt) {
    const on = COURSE && (inRoom() || lapRace()) && G.started;
    if (!on) { RACE.on = false; RACE.i = -1; RACE.prevS = null; RACE.walls.length = 0; return; }
    RACE.on = true;
    RACE.flashT -= dt;
    if (raceHold() || G.carGone) return;
    const was = RACE.i >= 0 ? [RACE.i, RACE.px, RACE.pz, RACE.tx, RACE.tz, RACE.s] : null;
    raceTrack(veh.px, veh.pz);
    // out past the walls (joined from off in the scenery, or somehow over them): back on the course - where it was on it
    // before (a car that jumped gains nothing from it)
    if (Math.abs(RACE.sd) > (RACE.sd > 0 ? RACE_W.r : RACE_W.l)[Math.floor(RACE.s / CRS_T.L * CRS_T.n) % CRS_T.n] + 5) {
      if (was) [RACE.i, RACE.px, RACE.pz, RACE.tx, RACE.tz, RACE.s] = was;
      resetCar(true); return;
    }
    raceWalls();
    raceBump(dt);
    if (lapRace()) { offProgress(dt); return; }
    // on the road: the car's middle inside the road's edge (a wheel or two off still counts)
    const T = CRS_T, onRoad = Math.abs(RACE.sd) < T.W / 2 + 0.5;
    if (!onRoad && RACE.road) raceLost();
    RACE.road = onRoad;
    if (RACE.prevS !== null) {
      let ds = RACE.s - RACE.prevS;
      if (ds > T.L / 2) ds -= T.L; else if (ds < -T.L / 2) ds += T.L;
      if (ds < 0) RACE.debt -= ds;
      else if (ds > 0) {
        const pay = Math.min(ds, RACE.debt); RACE.debt -= pay; ds -= pay;
        if (ds > 0 && onRoad) {
          RACE.pts += ds * RACE.streak; RACE.streakM += ds;
          while (RACE.streakM >= STREAK_M) { RACE.streakM -= STREAK_M; RACE.streak = Math.min(STREAK_MAX, Math.round(RACE.streak * 10 + 1) / 10); }
        } else if (ds > 0) RACE.pts += ds * OFF_RATE;
      }
    }
    RACE.prevS = RACE.s;
    raceHay(dt);
    // (kept through a reload - a new car, the host's map - for this room and round)
    RACE.saveT -= dt;
    if (RACE.saveT <= 0) { RACE.saveT = 3; raceSave(); }
  }
  function raceSave() {
    if (!inRoom() || OFFMODE || RACE.go === null || Math.round(RACE.pts) === RACE.savedP) return;
    RACE.savedP = Math.round(RACE.pts);
    // (per tab, like the guest sign-in - two tabs are two players)
    try { sessionStorage.setItem('hc_netPts', JSON.stringify({ code: ONLINE.net.code, r: RACE.go, p: RACE.savedP })); } catch (e) { /* storage unavailable */ }
  }
  window.addEventListener('pagehide', raceSave);
  // Start race: the button, Enter, A on a controller (or the wheel's first button), or shifting up into drive. In a room, the host's
  function raceStart() {
    if (inRoom()) { if (ONLINE.net.isHost) ONLINE.net.startRace(); return; }
    if (!raceWaits()) return; wakeAudio();
    if (DRAGMAP) CPU.goStrip = true; else RACE.go = Date.now() + 4300;
  }
  // (racing alone, or watching: on the grid till it's pressed. On the strip only a race you're watching waits - in one you're driving, pulling up
  // to the line is what starts it)
  const raceWaits = () => !inRoom() && G.started && !G.paused && !G.menu && (DRAGMAP ? !!CPU.auto && DR.state === 'idle' && !CPU.goStrip : RACE.on && lapRace() && !RACE.go && !ORACE.fin);
  let padWas = true;
  function raceStartKeys() {          // (every frame: a button that was down already when the grid came up doesn't count)
    let on = false; const L = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of L) if (p && p.buttons[0] && p.buttons[0].pressed) on = true;
    if (on && !padWas && raceWaits()) raceStart(); padWas = on;
  }
  window.addEventListener('keydown', (e) => { if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat && raceWaits() && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) { e.preventDefault(); raceStart(); } });
  $('raceStartBtn').addEventListener('click', () => { raceStart(); $('raceStartBtn').blur(); });
  // the race: meta.go is when it starts (server time) - 0 while the room waits for the host to start one. Each start is a
  // new race: everyone back on the start grid with 0 points, held there (engine free to rev) till GO
  function raceMeta(m) {
    const go = m.go || 0;
    if (RACE.go === go) return;
    const first = RACE.go === null; RACE.go = go;
    if (first && go && ONLINE.net.serverNow() >= go) {
      // (back after a reload in a race that's on: the points you had in it)
      let k = null; try { k = JSON.parse(sessionStorage.getItem('hc_netPts')); } catch (e) { /* storage unavailable */ }
      RACE.pts = !OFFMODE && k && k.code === ONLINE.net.code && k.r === go ? k.p : 0;
      RACE.savedP = Math.round(RACE.pts);
      return;
    }
    RACE.pts = 0; RACE.debt = 0; RACE.resetT = -1e9; RACE.savedP = -1; raceLost(); raceSave();
    if (OFFMODE) offReset();
    if (COURSE && G.started) raceGrid();
  }
  function raceGrid() {
    const ids = inRoom() ? [ONLINE.net.uid].concat([...ONLINE.ghosts.keys()]).sort() : [0];
    putCar(gridSpot(inRoom() ? ids.indexOf(ONLINE.net.uid) % 8 : 0));
    RACE.i = -1; RACE.prevS = null; RACE.hold = null; RACE.hayOn.clear(); LAP.armed = false;
  }
  const raceHolding = () => RACE.on && (!RACE.go || raceNow() < RACE.go);
  // (every frame of the hold: pinned where it stands - it can rev, in park / neutral, but not move; at GO, into drive)
  function raceHold() {
    if (raceHolding()) {
      if (!RACE.hold) { RACE.hold = { x: veh.px, z: veh.pz }; if (UNIMODE) world.uniGate(false); }
      veh.px = RACE.hold.x; veh.pz = RACE.hold.z; veh.vx = 0; veh.vz = 0; veh.wy = 0;
      if (sp.jet) { if (veh.park || veh.gear < 1) veh.selectDrive(); }      // (a jet spools up in drive - its throttle does nothing in park)
      else if (CPU.auto) { /* (the driver in it sees to that) */ }
      else if (veh.transType === 'auto') veh.park = true;
      else if (veh.gear !== 0 && veh.pendingGear === null) veh._beginShift(0);
      RACE.prevS = null; RACE.i = -1;
      return true;
    }
    if (RACE.hold) { RACE.hold = null; veh.selectDrive(); RACE.goT = 1.2; if (lapRace()) offGo(); if (UNIMODE) world.uniGate(true); }
    else if (lapRace() && RACE.go && ORACE.goAt !== RACE.go && !ORACE.fin) {
      // (an offroad race this car missed the start of - it joined late, or its tab was away: off the grid now, its clock
      // running since GO)
      raceGrid(); veh.selectDrive(); offGo();
      ORACE.t0 = ORACE.lapT0 = veh.time - Math.max(0, raceNow() - RACE.go) / 1000;
    }
    if (lapRace() && RACE.go) ORACE.goAt = RACE.go;
    return false;
  }
  // (the countdown's beeps: a short low one for 3, 2, 1 and a long high one for GO)
  function raceBeep(hi) {
    if (!audio.ready) return;
    const c = audio.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime, d = hi ? 0.6 : 0.18;
    o.type = 'square'; o.frequency.value = hi ? 1320 : 660;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 * S.vol * S.fxVol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(audio.master); o.start(t); o.stop(t + d + 0.05);
  }
  const raceWhat = () => (champLive() ? 'Championship, race ' + (S.champ.at + 1) + ' of ' + S.champ.races.length + ' · ' : '') + courseText() + ' · ' + (elimOn() ? 'elimination: ' + elimText(elimOn()) : raceLaps() + (raceLaps() > 1 ? ' laps' : ' lap')) + (cpuOn() ? ' · ' + cpuText() : '');
  // ---- the HUD: the points board (top right) and the reset timer (bottom left, over the map)
  function raceHud(dt) {
    const bd = $('netBoard'), rc = $('resetCd'), cd = $('raceCd'), RW = resetWait();
    bd.classList.toggle('hidden', !RACE.on); rc.classList.toggle('hidden', !RACE.on || !RW);
    $('perf').style.display = RACE.on ? 'none' : '';
    // the start: waiting for the host (who gets the Start button), then 3, 2, 1, GO. Racing offroad alone the countdown
    // starts when you say so (and has to be started again if the menu comes up before GO); finished in a room, your place and time
    let big = '', sub = '', btn = false;
    if (RACE.on) {
      const left = RACE.go ? RACE.go - raceNow() : Infinity, host = inRoom() && ONLINE.net.isHost;
      if (OFFMODE && inRoom() && ORACE.fin && (ORACE.finT > 0 || host)) {
        big = 'FINISHED · P' + offStandings().place; btn = host;
        sub = lapFmt(ORACE.fin) + (host ? ' - start the next race when everyone\'s in (Esc)' : ' - wait for the host to start the next one');
      } else if (!RACE.go) {
        const me = raceWaits(); big = inRoom() || me ? 'ON THE GRID' : '';
        sub = host ? 'Start the race when everyone\'s here (or Esc → Play) - you can rev meanwhile' : inRoom() ? 'Waiting for the host to start the race - you can rev meanwhile' : me ? raceWhat() + ' · Enter, or A on a controller' : '';
        btn = host || me;
      } else if (left > 3000) { big = 'GET READY'; sub = lapRace() ? raceWhat() : 'The race starts in a moment'; }
      else if (left > 0) big = String(Math.ceil(left / 1000));
      else if (RACE.goT > 0) big = 'GO!';
    } else if (DRAGMAP && DR.state === 'idle' && DR.cd > 0) big = String(Math.ceil(3 - DR.cd));
    else if (raceWaits()) { big = 'AT THE LINE'; sub = 'Enter, or A on a controller'; btn = true; }
    raceStartKeys();
    RACE.goT -= dt; ORACE.finT -= dt;
    if (big !== RACE.cd) {
      if (/^[123]$/.test(big)) raceBeep(false); else if (big === 'GO!') raceBeep(true);
      RACE.cd = big;
      cd.classList.toggle('hidden', !big);
      cd.querySelector('.cdBig').textContent = big;
      cd.querySelector('.cdBig').className = 'cdBig' + (/^[123]$/.test(big) ? ' num' : big === 'GO!' ? ' go' : '');
    }
    cd.querySelector('.cdSub').textContent = sub;
    cd.querySelector('button').classList.toggle('hidden', !btn);
    cd.querySelector('button').textContent = OFFMODE && ORACE.fin ? 'Start the next race' : 'Start race';
    if (!RACE.on) return;
    // (watching: the reset of the car you're watching)
    const E = CPU.auto && CPU.built ? watched() || CPU.auto : null, wait = E ? (E.d ? E.d.resetLeft() : 0) : RW - (veh.time - RACE.resetT), home = E && eyeDone(watched());
    rc.classList.toggle('ready', wait <= 0);
    rc.firstElementChild.textContent = home ? 'Finished' : (E ? E.n.split(' ')[0] + ' r' : 'R') + (wait > 0 ? 'eset in ' + Math.ceil(wait) + ' s' : 'eset ready' + (E ? '' : ' · Backspace'));
    rc.querySelector('i').style.width = (wait > 0 && RW ? 100 * (1 - wait / RW) : 100).toFixed(1) + '%';
    RACE.boardT -= dt;
    if (RACE.boardT > 0) return;
    RACE.boardT = 0.2;
    if (lapRace()) { offBoard(); return; }
    $('nbPts').textContent = Math.round(RACE.pts).toLocaleString();
    const mul = $('nbMul');
    mul.textContent = RACE.road ? '×' + RACE.streak.toFixed(1) : '×' + OFF_RATE;
    mul.className = RACE.road ? '' : 'off';
    const st = $('nbSt');
    st.textContent = RACE.flashT > 0 ? RACE.flash : RACE.road ? (RACE.streak < STREAK_MAX ? 'On the road · streak building' : 'On the road · max streak') : 'Off the road · ¼ points';
    st.className = RACE.flashT > 0 ? 'hay' : RACE.road ? '' : 'off';
    const list = [{ n: S.netName, p: RACE.pts, me: true }];
    for (const g of ONLINE.ghosts.values()) { const L = g.snaps[g.snaps.length - 1]; list.push({ n: g.prof.n, p: L && L.length > 31 ? L[31] : 0 }); }
    list.sort((a, b) => b.p - a.p);
    RACE.boardHtml = ''; $('nbList').innerHTML = list.length < 2 ? '<div><span>Waiting for friends…</span></div>'
      : list.map((e, k) => `<div class="${e.me ? 'me' : ''}"><span>${k + 1}. ${esc(e.n)}</span><span>${Math.round(e.p).toLocaleString()}</span></div>`).join('');
  }
  // ---- Offroad Racing: laps of a generated course, timed from GO. Progress is the course tracker's distance along the
  // line - the one the walls follow - so going backwards (or round the walls) gains nothing: a lap counts once you've
  // covered the course's length again since the last. Alone it's you against the clock, a personal best per course and
  // car; in a room it's everyone in the host's car, placed by laps and ground covered, then by finishing time
  const OFF_LAPS = OFFMODE ? GM.cfg().laps : 0, OFF_CODE = OFFMODE ? GM.code(GM.cfg()) : '';
  const ORACE = { on: false, t0: 0, dist: 0, debt: 0, prevS: null, lap: 0, lapT0: 0, laps: [], fin: 0, finT: 0, wrongT: 0, place: 0, goAt: null, out: 0, outT: 0, shown: false, eRound: 0, eSeq: 0, bad: new Set() };
  const offKey = () => (OFFMODE ? OFF_CODE : S.map + 'x' + raceLaps()) + '|' + TKEY;
  // (racing the CPU on one of the other courses: as many laps as you've picked)
  const raceLaps = () => { const E = elimOn(); return E ? CUP.elimLaps(starters(), E.out, E.warm) : OFFMODE ? OFF_LAPS : clamp(S.cpuLaps | 0 || 2, 1, 10); };
  const courseText = () => (OFFMODE ? W.track.B.name + (S.map === 'road' ? (W.track.prep ? ' (prepped)' : ' (street)') : '') : MAP_NAMES[S.map]) + ' · ' + dist(CRS_T.L);
  const offCfgNow = () => (S.map === 'offroad' ? W.offroad : W.offNormalize(S.offCfg || null));
  // (a mode's track as it stands - the one loaded, or the settings it'll be generated from - and its code)
  const modeCode = (map) => (GMODES[map] ? GMODES[map].code(map === S.map ? GMODES[map].cfg() : GMODES[map].norm(S[GMODES[map].key] || null)) : null);
  const offSeed = () => 1 + Math.floor(Math.random() * 2147483000);
  function offReset() {
    Object.assign(ORACE, { on: false, t0: 0, dist: 0, debt: 0, prevS: null, lap: 0, lapT0: 0, laps: [], fin: 0, finT: 0, wrongT: 0, place: 0, mine: null, out: 0, outT: 0, shown: false, eRound: 0, eSeq: 0, bad: new Set() });
    $('raceRes').classList.add('hidden'); ghostStop();
    if (world.stakes) world.stakes.reset();          // (the stakes knocked down last time, back up)
  }
  function offGo() { offReset(); ORACE.on = true; ORACE.t0 = veh.time; ORACE.lapT0 = veh.time; ghostStart('s'); }
  // (what goes out with the car: metres covered racing, minus the finishing time in hundredths once finished)
  const offPub = () => (ORACE.fin ? -Math.round(ORACE.fin * 100) : ORACE.on ? Math.max(0, Math.round(ORACE.dist)) : 0);
  const offCmp = (a, b) => (a.out || b.out ? (a.out && b.out ? b.out - a.out : a.out ? 1 : -1) : (a.p < 0) !== (b.p < 0) ? (a.p < 0 ? -1 : 1) : b.p - a.p);
  function offStandings() {
    const me = { n: CPU.auto ? CPU.auto.n : S.netName, c: S.car, p: offPub(), me: true, out: ORACE.out, R: null }, list = [me];
    const E = watched(); let sel = me;
    for (const g of ONLINE.ghosts.values()) { const L = g.snaps[g.snaps.length - 1], e = { n: g.prof.n, c: g.prof.c, p: L && L.length > 31 ? L[31] : 0, out: g.cpu ? g.cpu.out : 0, R: g.cpu || null }; if (E && g.cpu === E) { sel = e; me.me = false; e.me = true; } list.push(e); }
    list.sort(offCmp);
    return { list, place: list.indexOf(sel) + 1, sel };
  }
  function offProgress(dt) {
    if (ORACE.on && !ORACE.fin && !ORACE.out) {
      const L = CRS_T.L;
      if (ORACE.prevS === null) { ORACE.dist = RACE.s > L / 2 ? RACE.s - L : RACE.s; ORACE.prevS = RACE.s; }
      else {
        let ds = RACE.s - ORACE.prevS;
        if (ds > L / 2) ds -= L; else if (ds < -L / 2) ds += L;
        ORACE.prevS = RACE.s;
        if (ds < 0) ORACE.debt -= ds;
        else { const pay = Math.min(ds, ORACE.debt); ORACE.debt -= pay; ORACE.dist += ds - pay; }
      }
      ORACE.wrongT = veh.vx * RACE.tx + veh.vz * RACE.tz < -2 ? ORACE.wrongT + dt : 0;
      while (!ORACE.fin && ORACE.dist >= (ORACE.lap + 1) * L) {
        const t = veh.time - ORACE.lapT0; ORACE.laps.push(t); ORACE.lap++; ORACE.lapT0 = veh.time; ghostEnd(t); if (ORACE.lap < raceLaps()) ghostStart('f');
        if (ORACE.lap >= raceLaps()) offFinish();
        else { const b = Math.min(...ORACE.laps); hud.toast(`Lap ${ORACE.lap}: ${lapFmt(t)}${ORACE.lap > 1 && t <= b ? ' · fastest yet' : ''}${GH.msg ? ' · ' + GH.msg : ''} - lap ${ORACE.lap + 1} of ${raceLaps()}`, 3); }
      }
    }
    RACE.pts = offPub();
  }
  function offFinish() {
    ORACE.fin = veh.time - ORACE.t0;
    if (CPU.auto) return;            // (not your lap: no record, and the results come up when they're all home)
    const best = Math.min(...ORACE.laps), key = offKey(); champDone();
    if (elimOn()) { RACE.pts = offPub(); homeFirst(false, null, best); return; }          // (as long as it takes: no time to beat)
    S.offPB = S.offPB || {};
    const prev = S.offPB[key] ? Object.assign({}, S.offPB[key]) : null, isPB = !prev || ORACE.fin < prev.t;
    S.offPB[key] = { t: isPB ? ORACE.fin : prev.t, lap: prev ? Math.min(prev.lap, best) : best, d: Date.now() };
    const keys = Object.keys(S.offPB);
    if (keys.length > 300) { keys.sort((a, b) => S.offPB[a].d - S.offPB[b].d); for (const k of keys.slice(0, keys.length - 300)) delete S.offPB[k]; }
    saveS();
    RACE.pts = offPub();
    if (inRoom()) { ORACE.place = offStandings().place; ORACE.finT = 8; if (audio.ready) raceBeep(true); }
    else homeFirst(isPB, prev, best);
  }
  // (a championship race isn't over till they're all home: you stay and watch the rest of it, and the results come up at the end)
  function homeFirst(...a) {
    if (!champLive() || !CPU.built || !CPU.list.some((R) => !R.fin && !R.out)) { offResults(...a); return; }
    ORACE.mine = { a, t: veh.time + 2 }; const p = cpuOrder().findIndex((e) => e.me); hud.toast(p ? 'You finished P' + (p + 1) + ' · ' + lapFmt(ORACE.fin) : 'YOU WON! ' + lapFmt(ORACE.fin), 3); if (audio.ready) raceBeep(true);
  }
  const myResults = () => { const m = ORACE.mine; ORACE.mine = null; offResults(...m.a); };
  // (racing alone, at the flag: the time, every lap, the personal best - and what next)
  function offResults(isPB, prev, best) {
    const d = prev ? ORACE.fin - prev.t : 0;
    $('raceRes').querySelector('h2').innerHTML = CPU.g ? cpuVerdict()[0] : UNIMODE ? 'UNICYCLE <span>RACE</span>' : S.map === 'road' ? 'ROAD <span>RACE</span>' : 'OFFROAD <span>RACE</span>';
    raceBox(`${CPU.g ? `<div class="rrSub ${cpuVerdict()[2] ? 'pb' : ''}">${cpuVerdict()[1]}</div>` : ''}${CPU.list.length > 1 ? cpuTable() : ''}<div class="rrTime">${lapFmt(ORACE.fin)}</div>
      ${elimOn() ? '' : `<div class="rrSub ${isPB ? 'pb' : ''}">${isPB ? (prev ? 'New personal best · was ' + lapFmt(prev.t) : 'Your first time round this course') : 'Personal best ' + lapFmt(prev.t) + ' · ' + (d >= 0 ? '+' : '') + d.toFixed(2)}</div>`}${GH.msg ? `<div class="rrSub">${raceLaps() > 1 ? 'Last lap: ' : ''}${GH.msg}</div>` : ''}
      <div class="rrLaps">${ORACE.laps.map((t, k) => `<div class="${t === best ? 'best' : ''}"><span>Lap ${k + 1}</span><span>${lapFmt(t)}</span></div>`).join('')}</div>
      <div class="rrMeta">${esc(courseText())} × ${raceLaps()} · ${esc(carLabel(S.car, optOf()))}${OFFMODE ? `<br>Course code <b>${OFF_CODE}</b> - share it to race the same course` : ''}</div>`, raceNext());
  }
  function offAction(a) {
    $('raceRes').classList.add('hidden');
    if (audio.ready) audio.master.gain.setTargetAtTime(1, audio.ctx.currentTime, 0.1);
    if (a === 'again') offRestart();
    else if (a === 'watch') watchRest();
    else if (a === 'next') champGo(S.champ.done.length);
    else if (a === 'season' || a === 'champnew') { if (a === 'champnew') delete S.champ; S.raceTab = 'champ'; saveS(); curTab = 'Play'; PLAN = null; openMenu(true); }
    else if (a === 'car') { curTab = 'Car'; PLAN = null; openMenu(true); }
    else if (a === 'new') offApply(Object.assign({}, GM.cfg(), { seed: offSeed() }), S.map);
    else if (a === 'set') { curTab = 'Play'; PLAN = null; openMenu(true); }
    else if (a === 'roam') { if (OFFMODE) offLeave(); else { cpuSet('off'); PLAN = null; G.paused = G.menu; } }
  }
  // back on the grid, the clock reset, the countdown again (racing alone - a room's host starts it for everyone)
  function offRestart() {
    if (inRoom()) { if (ONLINE.net.isHost) ONLINE.net.startRace(); else hud.toast('The host starts the races', 2); return; }
    if (CPU.auto && CPU.auto.you) autoOff();          // (you'd been knocked out and stayed to watch: back in your car)
    offReset(); putCar(gridSpot(0)); dirtOff();
    RACE.i = -1; RACE.prevS = null; RACE.hold = null; RACE.go = 0; RACE.resetT = -1e9;
    G.paused = G.menu || !G.started;
    cpuPlace();
  }
  // (a track to race: these settings for that mode - the room follows its host onto it. A unicycle race puts everyone on
  // a unicycle, the version it's set up with)
  function offApply(cfg, mode) {
    if (mapLocked()) return;
    mode = GMODES[mode] ? mode : 'offroad';
    if (mode === S.map) keepCars();
    const M = GMODES[mode]; cfg = M.norm(cfg);
    if (!GMODES[S.map]) S.mapPrev = S.map;
    if (mode === 'uni') { if (S.map !== 'uni' && S.car !== 'unicycle' && !S.netOwn) S.carBeforeUni = { car: S.car, uniEng: S.uniEng, tcMode: S.tcMode }; S.car = 'unicycle'; S.uniEng = cfg.ver; }
    S[M.key] = cfg; S[M.draft] = Object.assign({}, cfg); S.map = mode; saveS();
    if (inRoom()) { ONLINE.reloading = true; ONLINE.net.setMap(mode, M.code(cfg)); }
    hud.toast('Generating the ' + M.what + ' - ' + M.code(cfg) + '…', 3);
    reloadInto(300);
  }
  function offLeave() {
    if (mapLocked()) return;
    S.map = S.mapPrev && !GMODES[S.mapPrev] ? S.mapPrev : 'country'; saveS();
    if (inRoom()) { ONLINE.reloading = true; ONLINE.net.setMap(S.map, null); }
    reloadInto(inRoom() ? 300 : 0);
  }
  function offBoard() {
    const L = CRS_T.L, t = ORACE.fin || (ORACE.on ? veh.time - ORACE.t0 : 0), { list, place, sel } = offStandings(), multi = list.length > 1;
    $('nbPts').textContent = multi ? 'P' + place + ' / ' + list.length : lapFmt(t);
    const mul = $('nbMul'); mul.textContent = (watched() ? sel.p < 0 : ORACE.fin) ? 'FINISHED' : 'LAP ' + Math.min(raceLaps(), (watched() ? Math.floor(Math.max(0, sel.p) / L) : ORACE.lap) + 1) + '/' + raceLaps(); mul.className = '';
    const st = $('nbSt'), last = ORACE.laps[ORACE.laps.length - 1], best = ORACE.laps.length ? Math.min(...ORACE.laps) : 0, pb = S.offPB && S.offPB[offKey()];
    let msg, cls = '';
    if (ORACE.on && !ORACE.fin && ORACE.wrongT > 1) { msg = 'Wrong way!'; cls = 'hay'; }
    else if (RACE.flashT > 0) { msg = RACE.flash; cls = 'hay'; }
    else if (multi && elimOn() && ORACE.on) { const E = elimOn(), n = list.filter((e) => !e.out).length, bad = !sel.out && n > 1 && ORACE.bad.has(sel.R), who = watched() || CPU.auto; msg = sel.out ? 'Knocked out' : n < 2 ? 'Last one standing' : bad ? (who ? 'Last: about to go out!' : 'You\'re last: pass somebody before the line!') : n + ' left · ' + (E.out > 1 ? 'the last ' + E.out + ' go' : 'last place goes') + ' at the end of the lap'; if (bad) cls = 'hay'; }
    else if (multi) msg = lapFmt(t) + (last ? ' · last lap ' + lapFmt(last) : '');
    else msg = last ? 'Last ' + lapFmt(last) + ' · best ' + lapFmt(best) : pb ? 'Your best here ' + lapFmt(pb.t) : courseText();
    st.textContent = msg; st.className = cls;
    // (everybody, always: up to 20 of them. More than that wouldn't fit, so then it's the first three and the ones round the car
    // you're with - but always 20 lines, whoever that is)
    const rows = list.length > 20 ? clamp(place - 9, 4, list.length - 16) : 0, skip = (k) => rows && k > 2 && (k + 1 < rows || k + 1 > rows + 16);
    $('nbList').className = (multi ? 'cars' : '') + (list.length > 12 ? ' many' : '');
    const html = multi
      ? list.map((e, k) => (skip(k) ? '' : `<div class="${e.me ? 'me' : ''}${e.out ? ' out' : elimOn() && ORACE.bad.has(e.R) ? ' last' : ''}"><span>${k + 1}. ${esc(e.n)}</span><span class="car">${esc(carLabel(e.c))}</span><span>${e.out ? 'Out' : e.p < 0 ? lapFmt(-e.p / 100) : 'Lap ' + Math.min(raceLaps(), Math.floor(Math.max(0, e.p) / L) + 1)}</span></div>`)).join('')
      : inRoom() ? '<div><span>Waiting for friends…</span></div>'
        : ORACE.laps.map((x, k) => `<div class="${x === best ? 'me' : ''}"><span>Lap ${k + 1}</span><span>${lapFmt(x)}</span></div>`).slice(-5).join('')
          + (pb ? `<div><span>Personal best</span><span>${lapFmt(pb.t)}</span></div>` : '');
    if (html !== RACE.boardHtml) { RACE.boardHtml = html; $('nbList').innerHTML = html; }
  }

  // ---- your ghost (ghost.js): your best lap of the course, driven again beside you by a see-through car, when you've got it to
  // yourself. Two of them for every course: the lap from the grid and one with a run at it, so it's always like for like. Your laps
  // against the CPUs count as well. In this car if you've been round in it; if not, your quickest in anything
  const GH = { box: new window.HCGhost.Store(localStorage), rec: null, play: null, kind: '', t0: 0, car: null, key: '', shown: false, gap: null, o: {}, spin: 0 };
  const ghostCourse = () => (OFFMODE ? GM.code(Object.assign({}, GM.cfg(), { laps: 1 })) : S.map), ghostOn = () => S.ghost !== false && !inRoom() && !cpuOn();
  const ghostKey = (e) => [e.c, e.o, e.tf, e.tr].join('|'), ghostMe = () => ({ c: S.car, o: optOf() || '', p: S.paint, tf: tireF(), tr: tireR() });
  function ghostStop() { GH.rec = GH.play = null; GH.shown = false; GH.gap = null; if (GH.car) GH.car.root.visible = false; }
  function ghostStart(kind) {
    ghostStop(); if (CPU.auto || inRoom()) return;
    GH.rec = new window.HCGhost.Rec(); GH.kind = kind; GH.t0 = veh.time; const e = ghostOn() && GH.box.best(ghostCourse(), kind, TKEY); if (!e) return;
    try { ghostBody(e); GH.play = new window.HCGhost.Play(e); GH.lap = e.t; } catch (x) { console.warn('ghost', x); GH.play = null; }
  }
  // (the see-through car: made of your own when it's the same one. While it's loading, so it's there when the lap starts)
  function ghostBody(e) {
    const k = ghostKey(e); if (GH.car && GH.key === k) return; if (GH.car) { scene.remove(GH.car.root); GH.car.dispose(); GH.car = null; }
    let m = car, made = null, W4 = veh.wheels; if (k !== ghostKey(ghostMe()) || cam.mode === 2 && G.loadDone) { const def = defOf(e.c, e.o), gv = new VEH.Vehicle({ C: W.C, ground: W.ground, collidersNear() {} }, Object.assign({}, def.spec)); gv.setTires(TIRE_OK(e.tf) || gv.spec.frontTire, TIRE_OK(e.tr) || gv.spec.rearTire); W4 = gv.wheels; m = made = buildModel(e.c, def, gv.spec, e.p); m.setTires(TIRE_OK(e.tf) || gv.spec.frontTire, TIRE_OK(e.tr) || gv.spec.rearTire); }
    if (m.setInteriorVisible) m.setInteriorVisible(true, false); GH.car = window.HCGhost.body(THREE, m); GH.key = k; GH.wr = [0, 1, 2, 3].map((i) => (W4[i] || W4[0]).radius); scene.add(GH.car.root); if (made) disposeTree(made.root);
  }
  function ghostReady() { if (!ghostOn() || !COURSE) return; try { ghostBody(GH.box.best(ghostCourse(), OFFMODE ? 's' : 'f', TKEY) || ghostMe()); } catch (x) { console.warn('ghost', x); } }
  const ghostDist = () => (lapRace() ? ORACE.dist - ORACE.lap * CRS_T.L : MOWTRACK ? null : LAP.s);
  function ghostTick() {
    if (!GH.rec || G.paused) return; const t = veh.time - GH.t0, d = ghostDist();
    GH.rec.add(t, car.root.position, car.root.quaternion, car.wheels[0] ? car.wheels[0].corner.rotation.y : 0, d === null || d === undefined ? 0 : d);
    if (t > 900) { ghostStop(); return; }         // (wandered off: that's no lap)
    if (!GH.play || !GH.car) return; const o = GH.o, r = GH.car.root; GH.shown = GH.play.at(t, o); r.visible = GH.shown; { const at = d === null || d === undefined ? null : GH.play.when(d); GH.gap = at === null ? null : t - at; }        // (it's home already: the gap still counts)
    if (!GH.shown) return;
    r.position.set(o.x, o.y, o.z); r.quaternion.set(o.qx, o.qy, o.qz, o.qw); const near = Math.hypot(o.x - car.root.position.x, o.z - car.root.position.z);
    GH.car.fade(clamp((near - 2) / 6, cam.mode === 2 ? 0 : 0.12, 1)); r.visible = near > 2 || cam.mode !== 2;           // (nearly gone where it's on top of you)
    const dt = Math.max(0, t - (GH.lt || 0)); GH.lt = t; GH.spin += o.v * Math.min(dt, 0.1);
    GH.car.wheels.forEach((w, i) => { if (!w) return; if (i < 2) w.corner.rotation.y = o.steer; const q = (GH.spin / GH.wr[i]) % (Math.PI * 2); w.spin.rotation.x = w.left ? q : -q; });
  }
  function ghostEnd(t) {
    const R = GH.rec, kind = GH.kind; GH.msg = ''; if (!R || CPU.auto) return; const own = GH.box.own(ghostCourse(), kind, TKEY), ran = !!GH.play, by = GH.lap - t; ghostStop(); if (ran) GH.msg = by >= 0 ? `${by.toFixed(2)} s ahead of your ghost` : `${(-by).toFixed(2)} s behind your ghost`;
    if ((own && own.t <= t) || R.n < 30) return;
    const e = Object.assign(window.HCGhost.pack(R), ghostMe(), { t: Math.round(t * 1000) / 1000, d: Date.now() }); GH.box.put(ghostCourse(), kind, TKEY, e); setTimeout(() => GH.box.save(), 600);
  }

  // ---- Game modes: Offroad Racing's settings - the Modes tab, and the title's Game modes. Changes are a draft till you
  // generate a course from them
  const MODE_D = { d: W.offNormalize(S.offDraft || S.offCfg || null) };
  const UNI_D = { d: W.uniNormalize(S.uniDraft || S.uniCfg || null) };
  const ROAD_D = { d: W.roadNormalize(S.roadDraft || S.roadCfg || null) };
  // (a course code typed in: either kind - it takes you to its mode)
  const parseAnyCode = (t) => { const c = W.offParse(t); if (c) return [c, 'offroad']; const u = W.uniParse(t); if (u) return [u, 'uni']; const r = W.roadParse(t); return r ? [r, 'road'] : null; };
  const BIOME_TXT = {
    dunes: 'Sand from horizon to horizon, the course flagged over the dunes - up the long faces and off the brinks. Paddles, big tyres and four-wheel drive',
    forest: 'A dirt trail through the woods over rolling hills, berms round the corners, mud holes in the dips',
    desert: 'Fast hardpack across open desert - whoops, sandy washes to cross, saguaros, mesas on the horizon',
    mud: 'A low, wet bog: mud most of the way, firmer dirt over the rises - grip is everything',
    mountain: 'Gravel up and down the mountainside: cuttings and drops, pines below the tree line, snow up top',
  };
  const BIOME_CARS = { dunes: ['buggy', 'trophy', 'atv', 'monster'], forest: ['rally', 'trophy', 'atv', 'buggy'], desert: ['trophy', 'buggy', 'atv', 'ram'], mud: ['monster', 'tank', 'trophy', 'diesel'], mountain: ['rally', 'trophy', 'atv', 'ram'] };
  // ---- what's picked in the menu but not loaded yet: who you're racing, the map, the car. The button at the bottom does it
  // all in one go. (tune, tyres, paint, aids and the time of day are live, so they aren't in here)
  let PLAN = null, CPU_OPEN = null, CPU_PAGE = 'Car';          // (CPU_OPEN: the one whose settings are open)
  // (saved as a surprise, from before Randomize picked them: whatever it's in now, or one dealt)
  function dealt(F) {
    const L = F.filter((e) => e.c === 'random'); if (!L.length) return F;
    const D = cpuDeal(S.map, L.length, F.map((e) => e.c)); L.forEach((e, k) => { const i = F.indexOf(e), R = CPU.built && CPU.list.find((r) => r.num === i); e.c = R ? R.prof.c : !i && SEAT ? SEAT.id : D[k]; if (e.u && !(e.u = cpuU(e.u, true))) delete e.u; });
    return F;
  }
  // every CPU another car, picked for it
  function randomize() { const P = plan(), D = cpuDeal(P.map, P.cpus.length, P.cpus.map((e) => e.c).concat(S.car)); P.cpus.forEach((e, k) => { for (const q in e) if (q !== 'l' && q !== 'p') delete e[q]; e.c = D[k]; }); S.cpuRnd = true; }
  function plan() {
    if (!PLAN) PLAN = { who: inRoom() ? 'friends' : cpuOn() ? 'cpu' : 'solo', map: S.map, mapSet: false, car: null, fuel: null, tog: null, cfg: null,
      cpus: dealt(cpuField()), watch: !!S.cpuWatch, laps: raceLapsSet(), join: '',
      kind: S.raceTab === 'champ' || champLive() ? 'champ' : S.raceKind === 'elim' ? 'elim' : 'laps', ko: CUP.elimNorm(S.elim) };
    return PLAN;
  }
  const raceLapsSet = () => clamp(S.cpuLaps | 0 || 2, 1, 10);
  const guestHere = () => inRoom() && !ONLINE.net.isHost;
  const loadedOpt = () => { const m = MORE_CARS.find((x) => x.id === S.car); return m && m.options ? optOf() || S[m.optKey] || m.options[0][0] : ''; };
  // (the car it would be: a BMX track puts you on its unicycle)
  const seatWant = () => { const P = plan(); return planLevel() !== 'off' && P.watch && P.map !== 'uni' ? P.cpus[0].c : 'same'; }, seatNow = () => (SEAT ? (SEAT.c === 'random' ? SEAT.id : SEAT.c) : 'same');
  const seatSet = () => { if (seatWant() === 'same') return ''; const e = cpuEnt(plan().cpus[0]), t = entSet(e), q = t ? JSON.parse(t) : {}, o = e.c === 'random' ? '' : cpuBest(e.c, e.l); if (o) q.o = e.o || o; if (e.c === 'random') q.v = VER_AT[e.l]; return Object.keys(q).length ? JSON.stringify(q) : ''; };
  function plannedCar() {
    const P = plan();
    if (P.map === 'uni') return { id: 'unicycle', opt: guestHere() ? loadedOpt() : UNI_D.d.ver };
    if (P.car) return P.car;
    if (S.map === 'uni' && S.carBeforeUni && P.map !== 'uni') { const id = S.carBeforeUni.car, m = MORE_CARS.find((x) => x.id === id); return { id, opt: m && m.optKey ? S[m.optKey] : '' }; }
    return SEAT ? { id: SEAT.own.car, opt: SEAT.opt } : { id: S.car, opt: loadedOpt() };
  }
  const plannedLabel = () => { const c = plannedCar(), P = plan(); return carLabel(c.id, c.opt) + (c.id === 'demon' && P.fuel ? (P.fuel === 'e10' ? ' on 91 octane' : ' on E85') : ''); };
  function stageCar(id, opt) {
    const P = plan(), m = MORE_CARS.find((x) => x.id === id);
    if (carLocked()) return;
    if (inRoom() && P.map === 'uni' && id !== 'unicycle') { hud.toast('Unicycle Racing: everyone rides a unicycle. Pick another map to drive this', 3.5); $('moreCars').classList.add('hidden'); return; }
    opt = m && m.options ? opt || S[m.optKey] || m.options[0][0] : '';
    if (id !== S.car) P.fuel = P.tog = null;
    if (P.map === 'uni' && id === 'unicycle') { UNI_D.d.ver = opt; S.uniDraft = Object.assign({}, UNI_D.d); P.cfg = null; }
    else {
      P.car = (SEAT ? id === SEAT.own.car && opt === SEAT.opt : id === S.car && opt === loadedOpt()) && !(S.map === 'uni') ? null : { id, opt };
      // (a car made for one of the maps suggests it - unless you've picked where to go yourself)
      if (!P.mapSet || (P.map === 'uni' && id !== 'unicycle')) { P.map = homeFor(id, opt, S.map, false); if (P.who === 'cpu' && !CPU_MAPS.includes(P.map)) P.map = CPU_MAPS.includes(S.map) && S.map !== 'uni' ? S.map : 'rally'; }
    }
    $('moreCars').classList.add('hidden'); renderMenu();
  }
  function markCars() {
    const c = plannedCar();
    for (const b of $('carPick').querySelectorAll('button[data-car]')) b.classList.toggle('on', b.dataset.car === c.id);
    const more = $('carPick').querySelector('button[data-more]'), m = MORE_CARS.find((x) => x.id === c.id);
    more.classList.toggle('on', !!m); more.innerHTML = m ? `<b>${m.btn || m.name}</b><span>${MORE_CARS.length} more vehicles…</span>` : `<b>MORE CARS</b><span>${MORE_CARS.length} more vehicles…</span>`;
    $('carPick').classList.toggle('hidden', curTab !== 'Car');
  }
  const draftBox = (map) => (map === 'uni' ? UNI_D : map === 'road' ? ROAD_D : MODE_D), draftOf = (map) => draftBox(map).d;
  // the course's settings against the one that's loaded: '' the same, 'laps' only the laps, 'new' another course
  function courseDiff(map) {
    if (!GMODES[map]) return '';
    if (map !== S.map || plan().cfg) return 'new';
    const D = draftOf(map), C = GMODES[map].cfg();
    return Object.keys(D).some((k) => k !== 'seed' && k !== 'laps' && D[k] !== C[k]) ? 'new' : D.laps !== C.laps ? 'laps' : '';
  }
  const planLevel = () => { const P = plan(); return !inRoom() && P.who === 'cpu' && CPU_MAPS.includes(P.map) ? P.cpus[0].l : 'off'; };
  // (what needs the game loaded again, and what only needs the race set up again)
  function planLoads() { const P = plan(); return !guestHere() && (P.map !== S.map || seatWant() !== seatNow() || seatSet() !== ((SEAT && SEAT.set) || '') || (/drag/.test(P.map) && lanesFor(P.map, planLevel() !== 'off', P.cpus, P.watch) !== W.DRAG.N) || !!courseDiff(P.map) || (!!P.car && P.map !== 'uni') || !!P.fuel || !!P.tog); }
  // (what kind of race the plan's for: the one picked, or what the season's next one is)
  const planElim = () => { const P = plan(), C = champ(); return P.kind === 'champ' ? !!C && !!C.races[C.at] && C.races[C.at].kind === 'elim' : P.kind === 'elim' && !/drag/.test(P.map); };
  const planRace = () => { const P = plan(); return planLevel() !== (cpuLevel() || 'off') || (planLevel() !== 'off' && (JSON.stringify(P.cpus.map(cpuEnt)) !== JSON.stringify(cpuField()) || P.watch !== !!S.cpuWatch || P.laps !== raceLapsSet() || planElim() !== (S.raceKind === 'elim') || (planElim() && JSON.stringify(P.ko) !== JSON.stringify(CUP.elimNorm(S.elim))))); };
  function planUndo() {
    PLAN = null;
    if (GM) { const D = Object.assign({}, GM.cfg()); draftBox(S.map).d = D; S[GM.draft] = Object.assign({}, D); saveS(); }
  }
  // the picks go into the settings, ready for the reload
  function planCommit(cfg, sameCars) {
    const P = plan(), gm = GMODES[P.map], seat = seatWant(), lastSeat = SEAT ? SEAT.id : ''; ownBack();
    if (P.car && P.map !== 'uni') { delete S.carBeforeUni; homeFor(P.car.id, P.car.opt, S.map, true); applyPick(P.car.id, P.car.opt); }
    if (P.fuel) S.fuel = P.fuel;
    if (P.tog) S[P.tog.key] = P.tog.val;
    if (P.map !== S.map && !GMODES[S.map]) S.mapPrev = S.map;
    if (P.map === 'uni') { if (S.map !== 'uni' && S.car !== 'unicycle' && !S.netOwn) S.carBeforeUni = { car: S.car, uniEng: S.uniEng, tcMode: S.tcMode }; S.car = 'unicycle'; S.uniEng = (cfg || W.uni || UNI_D.d).ver; }
    if (gm && cfg) { S[gm.key] = cfg; S[gm.draft] = Object.assign({}, cfg); }
    S.map = P.map;
    if (seat !== 'same') {
      const o = MORE_CARS.find((x) => x.id === S.car), own = S.car, opt = o && o.options ? S[o.optKey] || o.options[0][0] : '', pool = cpuPool(P.map).filter((k) => k !== lastSeat), id = seat === 'random' && sameCars && lastSeat && SEAT.c === 'random' ? lastSeat : seat === 'random' ? pool[Math.floor(Math.random() * pool.length)] : seat, m = MORE_CARS.find((x) => x.id === id);
      const keep = { car: own, paint: S.paint, tcMode: S.tcMode, tcModePrev: S.tcModePrev === undefined ? null : S.tcModePrev }; if (m && m.optKey) keep[m.optKey] = S[m.optKey] === undefined ? null : S[m.optKey];
      const e0 = cpuEnt(P.cpus[0]); applyPick(id, m && m.options ? verOf(e0, id) : ''); if (e0.p) S.paint = e0.p; S.seat = { c: seat, id: S.car, opt, own: keep, set: seatSet() };
    }
    saveS();
  }
  // back to the driving (from the title: start)
  function enterGame() { openMenu(false); if (!G.started) startGame(); }
  function planGo(fresh) {
    if (guestHere()) { enterGame(); return; }
    if (ONLINE.busy || ONLINE.reloading) return;
    const P = plan(), gm = GMODES[P.map], hosting = P.who === 'friends' && !inRoom(), d = courseDiff(P.map), level = planLevel();
    if (hosting && !String(S.netName || '').trim()) S.netName = 'Driver';
    let cfg = null;
    if (gm) { const D = draftOf(P.map); cfg = P.cfg ? Object.assign({}, P.cfg, { laps: D.laps }) : fresh || d === 'new' ? Object.assign({}, D, { seed: offSeed() }) : d === 'laps' ? Object.assign({}, gm.cfg(), { laps: D.laps }) : null; if (cfg) cfg = gm.norm(cfg); }
    const loads = planLoads() || !!cfg || (P.watch && level !== 'off' && G.started && seatWant() === 'random'), race = planRace();      // (watching, CPU 1 a surprise: a new race is a new surprise, and its car takes a load)
    S.cpus = P.cpus.map(cpuEnt); S.cpuWatch = P.watch; S.cpuCar = P.cpus[0].c; S.cpuLaps = P.laps; if (P.who === 'cpu') { S.cpuLast = P.cpus[0].l; S.raceKind = planElim() ? 'elim' : 'laps'; S.elim = Object.assign({}, P.ko); S.raceTab = P.kind; if (P.kind !== 'champ' && champ()) S.champ.live = false; }
    if (hosting) { S.cpu = 'off'; if (CPU.built) cpuGone(); saveS(); onlineHost(P.map, gm && cfg ? gm.code(cfg) : null, loads ? () => planCommit(cfg) : null).then(() => { if (!loads) PLAN = null; renderOnlineIfOpen(); }); return; }
    if (!loads) {
      const host = inRoom(); PLAN = null; saveS();
      enterGame();
      if (host) { if (COURSE) ONLINE.net.startRace(); }
      else if (level !== 'off' || race) cpuSet(level);
      else if (OFFMODE) offRestart();
      return;
    }
    const keep = !!cfg && P.map === S.map && !P.car; if (keep) keepCars();
    if (!inRoom()) S.cpu = level;
    planCommit(cfg, keep);
    const what = gm && cfg ? 'the ' + gm.what + ' · ' + gm.code(cfg) : MAP_NAMES[S.map] + ' · ' + (S.seat ? 'CPU 1 in ' + carLabel(S.car, '') : carLabel(S.car, plannedCar().opt));
    if (inRoom()) {
      // (the map and the car in one message, so everyone loads once. The tune follows when the car's here)
      ONLINE.reloading = true; const cs = carSetup(); delete cs.tune;
      ONLINE.net.setRoom ? ONLINE.net.setRoom(S.map, gm ? gm.code(S[gm.key]) : null, cs) : ONLINE.net.setMap(S.map, gm ? gm.code(S[gm.key]) : null);
    }
    PLAN = null; hud.toast('Loading ' + what + '…', 3); if ($('goBtn')) $('goBtn').textContent = 'Loading…';
    reloadInto(inRoom() ? 400 : 60);
  }
  // a race with the CPUs under way, not over yet
  const raceOn = () => G.started && !inRoom() && cpuOn() && CPU.built && !CPU.over && (!!CPU.auto || !ORACE.fin);
  // the buttons at the bottom. The big one first: Resume if there's something to go on with and nothing's been changed, otherwise
  // what starts it. Then, at most, Restart and New course - always called that, always in the same place (Resume's at the top as well, whatever's changed)
  function planButtons() {
    const P = plan(), gm = GMODES[P.map], loads = planLoads(), cpu = planLevel() !== 'off';
    if (ONLINE.busy) return [['One moment…', () => {}]];
    if (guestHere()) return [[G.started ? 'Resume' : 'Join in', enterGame]];
    const fresh = gm && !loads ? [[P.map === 'uni' ? 'New track' : 'New course', () => planGo(true), 'A race on a new one']] : [];
    if (inRoom()) return [[loads ? 'Load for everyone' : COURSE ? 'Start race' : G.started ? 'Resume' : 'Drive', () => (loads || COURSE ? planGo() : enterGame())], ...fresh];
    if (P.who === 'friends') return [['Host this game', () => planGo()]];
    if (P.who === 'cpu' && P.kind === 'champ') return champButtons();
    const same = !loads && !planRace() && !(gm && courseDiff(P.map));
    if (same && (cpu ? raceOn() : G.started && (!gm || (ORACE.on && !ORACE.fin)))) {
      const again = cpu && !COURSE ? () => planGo() : cpu ? () => { PLAN = null; enterGame(); offRestart(); } : gm ? () => planGo() : null;
      return [['Resume', enterGame], ...(again ? [['Restart', again, gm ? 'From the start, on the same ' + (P.map === 'uni' ? 'track' : 'course') : 'From the start']] : []), ...fresh];
    }
    return [[cpu || gm ? (raceOn() ? 'Start new race' : 'Start race') : 'Drive', () => planGo()], ...fresh];
  }
  const planElimLaps = () => { const P = plan(); return CUP.elimLaps(P.cpus.length + (P.watch ? 0 : 1), P.ko.out, P.ko.warm); };
  // (the season's: on with the race you're in, or the next one)
  const ownPicked = () => { const P = plan(); return !!P.car || !!P.fuel || !!P.tog; };
  function champButtons() {
    const C = champ(), next = C ? C.done.length : 0; if (!C) return [['Start championship', champNew], ['Randomize everything', () => { S.champSet = CUP.setupRandom(); randomize(); renderMenu(); }, 'How many races, where and which cars: all left to chance']];
    if (next >= C.races.length) return [['New championship', () => { delete S.champ; saveS(); PLAN = null; renderMenu(); }]];
    if (champLive() && raceOn() && !C.done[C.at] && ownPicked()) return [['Restart in ' + plannedLabel(), () => champGo(C.at), 'This race again from the start, in the car you\'ve picked'], ['Resume', () => { PLAN = null; enterGame(); }]];
    if (champLive() && raceOn() && !C.done[C.at]) return [['Resume', enterGame], ['Restart race', () => { PLAN = null; enterGame(); offRestart(); }]];
    return [[(next ? 'Next: ' : 'Start: ') + champRace(next), () => champGo(next)]];
  }
  // (what's under the car and the map: whether it's what you're in, and the way back if not)
  function planState() {
    const P = plan(), loads = planLoads(), diff = loads || planRace(), gm = GMODES[P.map];
    if (guestHere()) return ['The host picks the car and the map', false];
    if (inRoom()) return [loads ? 'Not loaded yet: everyone comes with you' : 'Loaded', loads];
    if (P.who === 'cpu' && P.kind === 'champ') { const C = champ(); return [!C ? 'Ready to start' : champLive() && raceOn() ? 'Race paused' : C.done.length >= C.races.length ? 'Season over' : 'Saved: carry on whenever you like', false]; }
    if (diff) return [G.started ? (loads ? 'Changed: not loaded yet' : 'Changed: starts with a new race' + (gm ? ' on the same ' + (P.map === 'uni' ? 'track' : 'course') : '')) : 'Ready to load', G.started];
    return [raceOn() ? 'Race paused' : 'Loaded', false];
  }
  function renderPlayBar() {
    const P = plan(), bar = $('playBar'), gm = GMODES[P.map], lv = planLevel();
    bar.innerHTML = ''; const sw = seatWant(), bits = ['<b>' + esc(sw === 'same' ? plannedLabel() : 'CPU 1: ' + (sw !== 'random' ? carLabel(sw) : seatNow() === sw ? carLabel(S.car, optOf()) : 'a surprise car')) + '</b>', esc(MAP_NAMES[P.map])];
    if (lv !== 'off') bits.push(fieldText(plan().cpus, plan().watch));
    if (gm && !guestHere()) bits.push(draftOf(P.map).laps + (draftOf(P.map).laps > 1 ? ' laps' : ' lap')); else if (lv !== 'off' && !/drag/.test(P.map)) bits.push(P.laps + (P.laps > 1 ? ' laps' : ' lap'));
    if (lv !== 'off' && P.kind === 'elim' && !/drag/.test(P.map)) { bits.pop(); bits.push('elimination, ' + planElimLaps() + (planElimLaps() > 1 ? ' laps' : ' lap')); }
    if (lv !== 'off' && P.kind === 'champ') { const C = champ(); bits.length = 1; bits.push(C ? 'Championship · ' + (C.done.length >= C.races.length ? 'finished' : 'race ' + ((champLive() && !C.done[C.at] ? C.at : C.done.length) + 1) + ' of ' + C.races.length) : 'Championship · ' + CUP.setupNorm(S.champSet).races.length + ' races', fieldText(C ? C.field : P.cpus, C ? C.watch : P.watch)); }
    bar.appendChild(el(`<div class="pbTxt">${bits.join(' · ')}<small></small></div>`));
    { const [t, undo] = planState(), m = bar.querySelector('small'); m.textContent = t; if (undo) { const u = el('<button class="lnk">Undo</button>'); u.addEventListener('click', () => { planUndo(); renderMenu(); }); m.append(' · ', u); } }
    planButtons().forEach(([t, f, tip], i) => { const b = el(`<button class="btn small${i ? ' ghost' : ''}"${i ? '' : ' id="goBtn"'}></button>`); b.textContent = t; if (tip) b.title = tip; b.addEventListener('click', f); bar.appendChild(b); });
  }
  // the room you're in, on every tab: its code, who's in it, the way out
  function renderRoomBar() {
    const bar = $('roomBar'); bar.classList.toggle('hidden', !inRoom()); bar.innerHTML = ''; if (!inRoom()) return;
    const net = ONLINE.net, n = ONLINE.ghosts.size + 1;
    bar.appendChild(el(`<div class="rbCode"><small>Room</small><b>${esc(net.code)}</b></div>`));
    const cp = el('<button class="btn small ghost">Copy code</button>');
    cp.addEventListener('click', () => { const code = net.code; if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => { cp.textContent = 'Copied'; }, () => { cp.textContent = code; }); });
    bar.appendChild(cp);
    bar.appendChild(el(`<div class="rbTxt">${net.isHost ? '<b>You\'re the host.</b> Everyone gets the map, car and tune you pick' : '<b>The host picks</b> the map, car and tune'}<small>${n} ${n > 1 ? 'drivers' : 'driver'}${n > 1 ? ': ' + [S.netName].concat([...ONLINE.ghosts.values()].map((g) => g.prof.n)).map(esc).join(', ') : (net.isHost ? ' so far: give your friends the code' : ' here')}</small></div>`));
    const lv = el('<button class="btn small ghost">Leave room</button>'); lv.addEventListener('click', () => { PLAN = null; onlineLeave(); }); bar.appendChild(lv);
  }

  // ---- the Play tab: who with, where, and how that place is set up
  const MAP_GROUPS = [['Free driving', ['country', 'tarmac', 'straight', 'prepcountry', 'preptarmac', 'dunes']], ['Race courses', ['rally', 'rallywind', 'mowtrack', 'mowwind', 'road', 'offroad', 'uni']], ['Drag strips', ['drag', 'dirtdrag']], ['Stunts', ['arena', 'ramps']]];
  const MAP_TXT = { country: 'Endless roads and hills', tarmac: 'Pavement everywhere, drive anywhere', straight: 'One flat road that never ends', prepcountry: 'The countryside, its roads sticky like a drag strip', preptarmac: 'All pavement, all of it sticky',
    dunes: 'Sand to the horizon', rally: dist(4000) + ' of fast gravel', rallywind: dist(2400) + ' of tight gravel and hairpins', mowtrack: 'A little dirt oval with straw bales', mowwind: 'A twisting field course between bales', offroad: 'A new course every race, set up your way', road: 'Paved: a new circuit every race, street or prepped',
    uni: 'A new BMX track every race, on unicycles', drag: 'The ¼ mile, with lights and time slips', dirtdrag: 'The strip in the dirt', arena: 'Jumps and cars to crush, scored', ramps: 'Nothing but jumps, scored' };
  function renderPlay(add) {
    const P = plan(), guest = guestHere(), sect = (t) => add(el(`<div class="sect">${t}</div>`));
    if (!inRoom()) {
      const w = el('<div class="cards who"></div>');
      for (const [k, t, d] of [['solo', 'On my own', 'Free driving, or a race against the clock'], ['cpu', 'Against the CPU', 'Race as many as you like, or watch them race each other'], ['friends', 'With friends', 'Host a room, or join one with its code']]) {
        const b = el(`<button class="card ${P.who === k ? 'on' : ''}" data-k="${k}"><b>${t}</b><span>${d}</span></button>`);
        b.addEventListener('click', () => { P.who = k; if (k === 'cpu' && !CPU_MAPS.includes(P.map)) { P.map = CPU_MAPS.includes(S.map) ? S.map : 'rally'; } renderMenu(); }); w.appendChild(b);
      }
      add(w);
    }
    if (P.who === 'friends' && !inRoom()) {
      const inp = (ph, v, max, w, kind) => el(`<input type="text" class="txt" maxlength="${max}" placeholder="${ph}" value="${esc(v)}" data-osk="${kind}" style="width:${w}px">`);
      const name = inp('Your name', S.netName, 16, 170, 'name');
      name.addEventListener('change', () => { const v = name.value.trim().slice(0, 16); if (v) { S.netName = v; saveS(); netProfileSync(); } });
      const code = inp('Room code', P.join, 5, 120, 'room'); code.style.textTransform = 'uppercase'; code.style.letterSpacing = '0.12em';
      const jb = el('<button class="btn small">Join</button>'), go = () => { ONLINE.wantIn = true; onlineJoin(P.join).then(() => { if (inRoom()) PLAN = null; renderOnlineIfOpen(); }); };
      code.addEventListener('input', () => { P.join = code.value.toUpperCase(); }); jb.addEventListener('click', go);
      code.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      const w = el('<div class="btns"></div>'); w.appendChild(code); w.appendChild(jb);
      add(row('Your name', 'Shown over your car', name));
      add(row('Join a friend', 'Type the 5-letter code they give you. You\'ll drive the car they picked, on their map', w));
      add(row('Or host', 'Pick the map here and the car on the Car tab, then press <b>Host this game</b> at the bottom. You get a code to share, and you can change anything later', el('<span></span>')));
      if (ONLINE.busy) add(el(`<div class="note">${esc(ONLINE.status || 'Connecting…')}</div>`));
      if (ONLINE.err) add(el(`<div class="note bad">${esc(ONLINE.err)}</div>`));
    }
    if (guest) {
      add(row('You\'re on', 'The host changes the map and starts the races', el(`<b>${esc(MAP_NAMES[S.map])}</b>`)));
      if (OFFMODE) add(row('Course', esc(courseText()) + ' × ' + OFF_LAPS, el('<b class="modecode">' + OFF_CODE + '</b>')));
    } else {
      if (P.who === 'cpu') {
        const Q = P.cpus, many = Q.length > 1, one = Q.every((e) => e.l === Q[0].l), LV = Object.entries(CPUM.LEVELS).map(([k, l]) => [k, l.name]);
        const pick = (opts, v, f) => { const x = el('<select class="txt"></select>'); for (const [k, t] of opts) { const o = document.createElement('option'); o.value = k; o.textContent = t; o.selected = k === v; x.appendChild(o); } x.addEventListener('change', () => { f(x.value); renderMenu(); }); return x; };
        const CARS = [['same', 'The same as mine'], ...['hellcat', 'demon', 'dragpak', ...MORE_IDS].filter((k) => k !== 'unicycle').map((k) => [k, carLabel(k)]).sort((a, b) => a[1].localeCompare(b[1], 'en', { sensitivity: 'base', numeric: true }))];         // (A to Z)
        // (a CPU's settings are its own: the next one has its level and its car, as that comes, and another car starts from stock too)
        const another = (e) => ({ l: e.l, c: e.c }), bare = (e) => { for (const q of ['o', 't', 'w', 'g', 'u', 'h', 'f']) delete e[q]; }, setCar = (e, c) => { S.cpuRnd = false; if (c !== e.c) { bare(e); e.c = c; } };
        const dice = (x) => { const w = el('<div class="btns"></div>'), b = el('<button class="btn small">Randomize</button>'); b.addEventListener('click', () => { randomize(); renderMenu(); }); w.appendChild(x); w.appendChild(b); return w; };
        const season = P.kind === 'champ' && champ();
        sect('What kind of race');
        { const w = el('<div class="cards who"></div>'); for (const [k, t, d] of [['laps', 'Race', 'First across the line wins'], ['elim', 'Elimination', 'Whoever\'s last each lap is out, till one car is left'], ['champ', 'Championship', season ? (season.done.length >= season.races.length ? 'Finished: see how it ended' : 'In progress: ' + season.done.length + ' of ' + season.races.length + ' races done') : 'A season of races on different courses, with points']]) { const b = el(`<button class="card ${P.kind === k ? 'on' : ''}" data-k="${k}"><b>${t}</b><span>${d}</span></button>`); b.addEventListener('click', () => { P.kind = k; if (k !== 'laps' && /drag/.test(P.map)) P.map = 'road'; renderMenu(); }); w.appendChild(b); } add(w); }
        if (P.kind === 'elim') renderKo(add, P.ko, planElimLaps() + (planElimLaps() > 1 ? ' laps with ' : ' lap with ') + (P.cpus.length + (P.watch ? 0 : 1)) + ' cars');
        if (season) { renderSeason(add, season); return; }
        sect(many ? 'The CPUs · ' + Q.length : 'The CPU');
        add(row('You', P.watch ? 'Just watching, from CPU 1 to start with: every camera works on that one. The bumpers, paddles or E / Q switch to the others. Reset starts it again' : 'In the race, in your own car', seg([['race', 'Race them'], ['watch', 'Just watch']], P.watch ? 'watch' : 'race', (v) => { P.watch = v === 'watch'; if (P.watch && P.cpus.length < 2) P.cpus.push(another(P.cpus[0])); })));
        if (P.watch && P.map !== 'uni') {
          add(autoRow());
        }
        add(row(many ? 'Everyone\'s level' : 'Level', one ? CPU_TXT[Q[0].l] : 'A mix: set each one below, or pick a level for all of them', seg(many ? LV.concat([['mix', 'Mixed']]) : LV, one ? Q[0].l : 'mix', (v) => { P.cpus.forEach((e, k) => { e.l = v === 'mix' ? LV[LV.length - 1 - k % LV.length][0] : v; }); })));
        if (P.map !== 'uni' && !many) add(row('It drives', Q[0].c === 'same' ? 'Your car with your tune, so it comes down to the driving' : 'As it comes, on its own tyres', dice(pick(CARS, Q[0].c, (v) => setCar(P.cpus[0], v)))));
        if (P.map !== 'uni' && many) add(row('Everyone\'s car', 'Randomize gives each one a different car. Or set them below', dice(pick([['', Q.every((e) => e.c === Q[0].c) ? 'All the same' : 'A mix'], ...CARS], Q.every((e) => e.c === Q[0].c) ? Q[0].c : '', (v) => { if (v) P.cpus.forEach((e) => setCar(e, v)); }))));
        // (cars dealt at random already: dealt again, from the new lot)
        if (P.map !== 'uni') add(row('Crazy cars', 'What a random car can be, in every kind of race. On: anything at all, the Sandcrawler, the tank, the buses, the fire truck, the dragsters and the RC truck too', seg([[false, 'Off'], [true, 'On']], !!S.crazy, (v) => { S.crazy = v; if (S.cpuRnd) randomize(); })));
        const w = el('<div class="btns"></div>'), more = (n) => { for (let k = 0; k < n && P.cpus.length < CPU_MAX; k++) P.cpus.push(another(P.cpus[P.cpus.length - 1])); renderMenu(); };
        for (const [t, f, on] of [['+ Add a CPU', () => more(1), Q.length < CPU_MAX], ['+ Add 5', () => more(5), Q.length < CPU_MAX], ['Just one', () => { P.cpus.length = 1; P.watch = false; renderMenu(); }, many], ['All back to stock', () => { for (const e of P.cpus) { bare(e); delete e.p; } renderMenu(); }, many && Q.some((e) => entSet(e))]]) if (on) { const b = el(`<button class="btn small">${t}</button>`); b.addEventListener('click', f); w.appendChild(b); }
        add(row('More of them', Q.length >= 16 ? 'That\'s a lot of cars to draw: if it gets slow, take some out' : 'Each new one has the same level and car as the last, with nothing changed on it', w));
        // (each one's own settings, under it: all there is on the Car and Tune tabs, for that one only)
        const own = (e, k) => {
          const mine = e.c === 'same', any = e.c === 'random', V = optsOf(e.c), put = (n) => { n.classList.add('cpuSet'); add(n); }, pct = (x) => Math.round(x * 100) + '%', set = (q) => (v) => { if (v === '') delete e[q]; else e[q] = v; };
          const color = () => { if (!(mine && P.watch && !k)) put(row('Color', '', pick([['', 'Any color'], ...Object.keys(CAR.PAINTS).map((n) => [n, n])], e.p || '', set('p')))); };
          if (mine) {
            color(); const c = plannedCar(), b = el('<button class="btn small">Give it its own</button>'); b.addEventListener('click', () => { bare(e); e.c = c.id; if (c.opt) e.o = c.opt; renderMenu(); });
            put(row('The rest', P.watch && !k ? 'It\'s your own car: its color, tyres and tune are on the Car and Tune tabs' : 'It has your version, tyres and tune. Give it a car of its own, the same kind, to set it up by itself', b)); return;
          }
          const b = any ? STOCK : cpuStock(e.c, V ? verOf(e, e.c) : ''), base = cpuTuneOf(b, { w: e.w, g: e.g }), now = Object.assign({}, base, cpuU(e.u, any) || {}), jet = !any && !!b.jet, ev = jet || (!any && !!b.electric), th = (x) => Math.round(x).toLocaleString();
          const U = (q) => (v) => { const u = Object.assign({}, e.u); if (v === base[q]) delete u[q]; else u[q] = v; if (Object.keys(u).length) e.u = u; else delete e.u; renderPlayBar(); };
          const T = (q, t, d, lo, hi, st, f) => { if (!any || CPU_U[q].includes('rel')) put(row(t, d, slider(lo, hi, st, now[q], f, U(q), base[q]))); }, B = (q, t, d, off, on) => put(row(t, d, seg([[false, off], [true, on]], !!now[q], U(q))));
          const PG = ['Car', jet ? 'Jet' : ev ? 'Motor' : 'Engine', ...(jet ? [] : ['Drivetrain']), 'Handling', 'Just for fun'], at = PG.includes(CPU_PAGE) ? CPU_PAGE : ['Engine', 'Motor', 'Jet'].includes(CPU_PAGE) ? PG[1] : 'Car';
          const pages = seg(PG.map((x) => [x, x]), at, (v) => { CPU_PAGE = v; }); pages.classList.add('pages'); put(pages);
          if (at === 'Car') {
            if (V) put(row('Version', (V.find((o) => o[0] === verOf(e, e.c)) || [])[2] || '', pick([['', 'By its level: ' + (V.find((o) => o[0] === cpuBest(e.c, e.l)) || [])[1]], ...V.map((o) => [o[0], o[1]])], e.o || '', (v) => { const p = e.p; bare(e); e.p = p; if (v) e.o = v; })));
            color();
            put(row('Tyres', '', pick(CPU_TYRES.filter((t) => tyreFits(t[0], e.c)), e.t || '', set('t'))));
            if (e.c === 'demon') put(row('Fuel', '', seg([['', 'E85: 1,025 hp'], ['e10', '91 octane: 900 hp']], e.f || '', set('f'))));
            put(row('Presets', 'The same as on the Tune tab', seg([['stock', 'Stock'], ['stage2', 'Stage 2'], ['unhinged', 'Unhinged'], ['moon', 'Moon gravity']], null, (v) => {
              const p = presetsFor(b, any ? '' : e.c)[v](); for (const q of ['w', 'g', 'u']) delete e[q]; if (p.power !== 1) e.w = p.power; if (p.grip !== 1) e.g = p.grip;
              const s0 = cpuTuneOf(b, e), u = {}; for (const q in CPU_U) if (p[q] !== s0[q] && !(v === 'stock' || (q === 'nos' && !p.nos) || (q === 'gravity' && p.gravity === 1) || (q === 'gov' && p.gov))) u[q] = p[q]; const c = cpuU(u, any); if (c) e.u = c;
            })));
          } else if (at === PG[1]) {
            put(row(jet ? 'Thrust' : ev ? 'Motor power' : 'Engine power', 'Times what the car comes with', slider(0.5, 3, 0.05, e.w || 1, pct, (v) => { e.w = v; renderPlayBar(); }, 1)));
            if (!ev) T('boost', b.turbo ? 'Turbo boost' : 'Supercharger boost', 'Stock ' + b.boostMax + ' psi', 0, Math.max(45, Math.ceil(b.boostMax * 1.5)), 0.5, (x) => x.toFixed(1) + ' psi');
            if (!ev && b.turbo && !any) put(row('Turbo', 'Bigger: more air for big power, but it lags more', seg([[1, 'Stock'], [1.25, 'Big'], [1.55, 'Huge']], now.turboSize || 1, U('turboSize'))));
            if (!jet) {
              T('stretch', ev ? 'Base speed' : 'Cam / powerband', 'Moves the whole powerband up the rev range: pair it with the ' + (ev ? 'speed limit' : 'rev limiter'), 0.7, 5, 0.05, pct);
              T('limiter', ev ? 'Motor speed limit' : 'Rev limiter', 'Stock ' + th(b.limiterRpm) + ' rpm', Math.min(3500, Math.round(b.limiterRpm * 0.6 / 100) * 100), 30000, 100, th);
              B('nolimit', ev ? 'Speed limit' : 'Limiter', '', 'On', 'Unlimited');
            }
            if (!ev) T('idle', 'Idle speed', '', Math.min(500, b.idleRpm), 2000, 10, th);
            if (!jet) T('inertia', ev ? 'Rotor inertia' : 'Flywheel / rotating mass', 'Lighter revs faster', 0.3, 2, 0.05, (x) => x.toFixed(2) + '×');
            if (!ev) T('nos', 'Nitrous shot', 'It fires whenever the CPU floors it', 0, 1000, 25, (x) => (x ? '+' + x + ' hp' : 'off'));
          } else if (at === 'Drivetrain') {
            if (b.autoFinal) T('finalAuto', ev ? 'Reduction gear' : 'Final drive ratio', 'Higher: harder launch, lower top speed (stock ' + b.autoFinal + ')', Math.min(1.8, +(b.autoFinal * 0.6).toFixed(2)), 25, 0.01, (x) => x.toFixed(2));
            if (!ev) { T('shiftTime', 'Shift speed', 'How long each upshift takes at full throttle', 0.05, Math.max(0.5, base.shiftTime), 0.01, (x) => Math.round(x * 1000) + ' ms'); T('launch', 'Launch rpm', 'Where it holds the engine on the line', Math.min(1000, base.launch), 9000, 100, th); }
            if (b.govSpeed) put(row('Top speed governor', '', seg([[true, 'On'], [false, 'Removed']], !!now.gov, U('gov'))));
            if (any || !b.noTC) put(row('Traction control', '', pick([['', 'Up to the driver'], ...TC_NAMES.map((n, i) => [String(i), n[0] + n.slice(1).toLowerCase()])], e.h === undefined ? '' : String(e.h), (v) => { if (v === '') delete e.h; else e.h = +v; })));
          } else if (at === 'Handling') {
            put(row('Tyre grip', 'And brakes to match, unless you set them', slider(0.5, 2.5, 0.05, e.g || 1, pct, (v) => { e.g = v; renderPlayBar(); }, 1)));
            T('mass', 'Weight', 'Springs and dampers follow it', Math.min(600, Math.round(b.mass * 0.5 / 5) * 5), Math.max(3200, Math.round(b.mass * 1.6)), 5, (x) => th(x * 2.20462) + ' lb');
            if (any || !b.hover) B('tyreTemp', 'Tyre temperature', '', 'Real', 'Always perfect');
            T('downforce', 'Downforce', 'At 150 mph', 0, 3000, 50, (x) => (x ? th(x) + ' lb' : 'none')); T('drag', 'Aero drag', 'Lower: higher top speed', 0.3, 2, 0.05, pct);
            T('brakes', 'Brake power', '', 0.3, 3, 0.05, pct); T('stiff', 'Suspension stiffness', '', 0.5, 2.5, 0.05, pct); T('steer', 'Steering lock', '', 0.6, 1.6, 0.05, pct);
          } else { T('gravity', 'Gravity', 'Earth = 1 g, Moon = 0.17 g', 0.1, 2.5, 0.01, (x) => x.toFixed(2) + ' g'); if (!ev) T('pops', 'Pops & bangs', '', 0, 6, 0.25, (x) => (x ? x.toFixed(2) + '×' : 'off')); }
          if (entSet(e)) { const x = el('<button class="btn small ghost">This one back to stock</button>'); x.addEventListener('click', () => { bare(e); delete e.p; renderMenu(); }); put(row('', '', x)); }
        };
        if (!many && P.map !== 'uni') own(Q[0], 0);
        if (many) Q.forEach((e, k) => {
          const w = el('<div class="btns"></div>'); w.appendChild(pick(LV, e.l, (v) => { e.l = v; }));
          if (P.map !== 'uni') {
            w.appendChild(pick(P.watch && !k ? [['same', 'My car'], ...CARS.slice(1)] : CARS, e.c, (v) => setCar(e, v)));
            const b = el(`<button class="btn small${CPU_OPEN === e ? '' : ' ghost'}">Settings</button>`); b.addEventListener('click', () => { CPU_OPEN = CPU_OPEN === e ? null : e; renderMenu(); }); w.appendChild(b);
          }
          const x = el('<button class="btn small ghost">Remove</button>'); x.addEventListener('click', () => { P.cpus.splice(k, 1); renderMenu(); }); w.appendChild(x);
          add(row('CPU ' + (k + 1), [P.map === 'uni' ? '' : entText(e), P.watch && !k ? (e.c === 'same' ? 'In your car, with your tune' : 'Yours comes back when you stop watching') : ''].filter(Boolean).join(' · '), w));
          if (CPU_OPEN === e && P.map !== 'uni') own(e, k);
        });
      }
      if (P.who === 'cpu' && P.kind === 'champ') renderChamp(add);
      else for (const [title, ids] of MAP_GROUPS) {
        const l = P.who === 'cpu' ? ids.filter((k) => CPU_MAPS.includes(k) && !(P.kind === 'elim' && /drag/.test(k))) : ids; if (!l.length) continue;
        sect(title); const w = el('<div class="cards maps"></div>');
        for (const k of l) {
          const b = el(`<button class="card ${P.map === k ? 'on' : ''}" data-k="${k}"><b>${MAP_NAMES[k]}${S.map === k ? '<em>HERE</em>' : ''}</b><span>${MAP_TXT[k]}</span></button>`);
          b.addEventListener('click', () => { P.map = k; P.mapSet = true; P.cfg = null; renderMenu(); }); w.appendChild(b);
        }
        add(w);
        // (its settings open right under the cards it's in)
        if (l.includes(P.map)) renderSetup(add, P);
      }
    }
    sect('Time of day');
    add(row('Light', 'Changes right away' + (inRoom() ? ', for you only' : ''), seg([['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night']], S.time, (v) => { S.time = v; world.setTime(v, renderer); sunFx(); })));
    if (inRoom()) {
      sect('Drivers');
      const pts = (p) => (OFFMODE ? (p < 0 ? 'finished ' + lapFmt(-p / 100) : 'lap ' + Math.min(OFF_LAPS, Math.floor(Math.max(0, p || 0) / CRS_T.L) + 1)) : COURSE ? Math.round(p || 0).toLocaleString() + ' pts' : '');
      const line = (n, c, p) => add(row(esc(n), esc(c), el(`<b>${pts(p)}</b>`)));
      line(S.netName + ' (you)', carLabel(S.car, optOf()), RACE.pts);
      for (const g of ONLINE.ghosts.values()) { const L = g.snaps[g.snaps.length - 1]; line(g.prof.n, carLabel(g.prof.c, g.prof.o), L && L.length > 31 ? L[31] : 0); }
    }
  }
  // how an elimination race goes. ko: { out, warm }, note: how long that makes it
  function renderKo(add, ko, note) {
    const box = el('<div class="setup"></div>');
    box.appendChild(row('Knocked out each lap', 'The last ones over the line' + (note ? ' · ' + note : ''), seg([[1, '1'], [2, '2'], [3, '3'], [5, '5']], ko.out, (v) => { ko.out = v; })));
    box.appendChild(row('Before the first one goes', 'A lap or two for everybody to sort themselves out', seg([[0, 'No warm-up'], [1, '1 lap'], [2, '2 laps']], ko.warm, (v) => { ko.warm = v; })));
    add(box);
  }
  // a new championship: every race the way you want it, or any of it left to chance
  function renderChamp(add) {
    const q = S.champSet = CUP.setupNorm(S.champSet), any = 'Surprise me';
    const pick = (opts, v, f) => { const x = el('<select class="txt"></select>'); for (const [k, t] of opts) { const o = document.createElement('option'); o.value = k; o.textContent = t; o.selected = String(k) === String(v); x.appendChild(o); } x.addEventListener('change', () => { f(x.value); saveS(); renderMenu(); }); return x; };
    add(el('<div class="sect">The championship</div>'));
    add(row('Points', CUP.POINTS[q.pts][1], seg(Object.entries(CUP.POINTS).map(([k, t]) => [k, t[0]]), q.pts, (v) => { q.pts = v; })));
    { const w = el('<div class="btns"></div>'), b = el('<button class="btn small">Randomize everything</button>'), c = el('<button class="btn small ghost">All races to Surprise me</button>'); b.addEventListener('click', () => { S.champSet = CUP.setupRandom(); randomize(); saveS(); renderMenu(); }); c.addEventListener('click', () => { q.races = q.races.map(() => CUP.raceNorm()); saveS(); renderMenu(); }); w.appendChild(b); if (q.races.some((r) => JSON.stringify(r) !== JSON.stringify(CUP.raceNorm()))) w.appendChild(c);
      add(row('Leave it to chance', 'How many races, where and which cars', w)); }
    const many = (n) => { while (q.races.length > n) q.races.pop(); while (q.races.length < n) q.races.push(CUP.raceNorm()); saveS(); renderMenu(); };
    add(row('How many races', 'Between ' + CUP.LEAST + ' and ' + CUP.MOST, seg(Array.from({ length: CUP.MOST - CUP.LEAST + 1 }, (_, i) => [CUP.LEAST + i, String(CUP.LEAST + i)]), q.races.length, (v) => many(+v))));
    q.races.forEach((r, k) => {
      const w = el('<div class="btns wrap"></div>');
      w.appendChild(pick([['', any], ...Object.entries(CUP.COURSES).map(([c, t]) => [c, t[0]])], r.c, (v) => { r.c = v; }));
      w.appendChild(pick([[0, 'Any laps'], ...CUP.LAPS.map((n) => [n, n + (n > 1 ? ' laps' : ' lap')])], r.laps, (v) => { r.laps = +v; }));
      if (!r.c || CUP.isMade(r.c)) { w.appendChild(pick([['', 'Any length'], ['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']], r.len, (v) => { r.len = v; })); w.appendChild(pick([['', 'Any corners'], ['flowing', 'Flowing'], ['mixed', 'Mixed'], ['technical', 'Technical']], r.twist, (v) => { r.twist = v; })); }
      if (q.races.length > CUP.LEAST) { const b = el('<button class="btn small ghost" title="Take this race out">✕</button>'); b.addEventListener('click', () => { q.races.splice(k, 1); saveS(); renderMenu(); }); w.appendChild(b); }
      add(row('Race ' + (k + 1), '', w));
    });
    if (q.races.length < CUP.MOST) { const b = el('<button class="btn small">+ Add a race</button>'); b.addEventListener('click', () => many(q.races.length + 1)); add(row('', '', b)); }
  }
  let champT = 0;
  // the one you're in the middle of: the table, and the races
  // (in the race's own settings while you're only watching, and in a championship's)
  const autoRow = () => row('Auto-spectate', /drag/.test(plan().map) ? 'A camera crew of its own: along the cars at the line, behind them for the lights, and then just ahead of whoever\'s winning, looking back. Take hold of the camera and it\'s yours for a while; C goes round the usual ones' : 'A camera crew of its own: it goes to whoever\'s fighting for a place, sliding, crashing or about to be knocked out, stays for as long as it\'s worth it, and films it from the roadside, the air, alongside... Take hold of the camera and it\'s yours for a while; C goes round the usual ones', seg([[false, 'Off'], [true, 'On']], !!S.autoSpec, (v) => { S.autoSpec = v; SPOT.reset(); DIRECT.reset(); cam.plain = false; }));
  function renderSeason(add, C) {
    const over = C.done.length >= C.races.length, w = C.who || {};
    if (!over) add(autoRow());          // (racing in it yourself, you watch the rest of them home)
    add(el(`<div class="sect">${over ? 'How it ended' : 'The table'}</div>`));
    add(C.done.length ? el('<div class="season">' + champTable(60) + '</div>') : el('<div class="note">No races done yet.</div>'));
    if (!over) { const b = el('<button class="btn small">Change it</button>'); b.addEventListener('click', () => { curTab = 'Car'; renderMenu(); });
      add(row('Your car: ' + esc(plannedLabel()), C.watch ? 'Any car you like, race by race. You\'re watching: it\'s in the race if CPU 1 drives your car' : 'Any car you like, race by race. It gets the best tyres for each course', b)); }
    add(el('<div class="sect">The races</div>'));
    C.races.forEach((r, k) => { const d = C.done[k], laps = r.kind === 'elim' ? 'elimination' : r.laps + (r.laps > 1 ? ' laps' : ' lap'), won = d && (w[d[0]] || ['CPU'])[0];
      add(row((k + 1) + '. ' + CUP.COURSES[r.c][0], [laps, r.cfg ? r.cfg.len + ', ' + r.cfg.twist : ''].filter(Boolean).join(' · '), el(`<b>${d ? esc(won === 'You' ? 'You won' : won + ' won') : k === C.done.length ? 'Next' : ''}</b>`))); });
    if (!over) { const b = el('<button class="btn small ghost">End it here</button>'); b.addEventListener('click', () => { if (b.dataset.sure) { delete S.champ; S.raceTab = 'champ'; saveS(); PLAN = null; renderMenu(); } else { b.dataset.sure = 1; b.textContent = 'Sure? The season is lost'; } }); add(row('Set up another one', 'This one stops here', b)); }
  }
  // the picked map's own settings
  function renderSetup(put, P) {
    const box = el('<div class="setup"></div>'), add = (n) => box.appendChild(n), k = P.map, gm = GMODES[k], uni = k === 'uni', koRace = P.who === 'cpu' && P.kind === 'elim';
    if (gm) {
      const D = draftOf(k), set = (q) => (v) => { D[q] = v; if (q !== 'laps') P.cfg = null; S[gm.draft] = Object.assign({}, D); }, sg = (opts, q) => seg(opts, D[q], set(q));
      if (uni) {
        add(row('Everyone rides', 'Pedal ~14 mph · Improved ~35 mph · Jet ~85 mph', seg([['pedal', 'Pedal'], ['improved', 'Improved pedal'], ['jet', 'Jet']], D.ver, (v) => { if (v === 'jet' && D.ver !== 'jet') D.size = 'super'; set('ver')(v); })));   // (the jet's too quick for a BMX-size track: onto Supercross - it can go back)
        if (!koRace) add(row('Laps', '', sg([[1, '1'], [2, '2'], [3, '3'], [5, '5']], 'laps')));
        add(row('Size', 'Supercross is ~1.8 × as big, for the faster unicycles', sg([['bmx', 'BMX'], ['super', 'Supercross']], 'size')));
        add(row('Length', '', sg([['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']], 'len')));
        add(row('Turns', '', sg([['flowing', 'Flowing'], ['windy', 'Windy'], ['tight', 'Tight']], 'turns')));
        add(row('Jumps', '', sg([['small', 'Small'], ['medium', 'Medium'], ['big', 'Big']], 'jumps')));
        add(row('Rhythm sections', 'Runs of little rollers', sg([['none', 'None'], ['some', 'Some'], ['lots', 'Lots']], 'rhythm')));
        add(row('Berms', 'Banked turns carry you round faster', sg([['flat', 'Flat'], ['banked', 'Banked'], ['steep', 'Steep']], 'bank')));
      } else if (k === 'road') {
        add(row('Surface', D.surf === 'prep' ? 'Sprayed and rubbered in like a drag strip, all the way round: about 10% more grip on road tires, a lot more on drag tires (the CPUs put them on)' : 'Plain street asphalt', sg([['street', 'Street'], ['prep', 'Prepped']], 'surf')));
        if (!koRace) add(row('Laps', '', sg([[1, '1'], [2, '2'], [3, '3'], [5, '5'], [10, '10']], 'laps')));
        add(row('Length', 'One lap', sg([['short', 'Short · ' + dist(2000)], ['medium', 'Medium · ' + dist(3500)], ['long', 'Long · ' + dist(5500)]], 'len')));
        add(row('Corners', 'Flowing: long straights and fast bends · Technical: lots of slow, tight ones', sg([['flowing', 'Flowing'], ['mixed', 'Mixed'], ['technical', 'Technical']], 'twist')));
        add(row('Hills', '', sg([['flat', 'Flat'], ['rolling', 'Rolling'], ['hilly', 'Hilly']], 'hills')));
        add(row('Width', '', sg([['narrow', 'Narrow'], ['normal', 'Normal'], ['wide', 'Wide']], 'width')));
        add(row('Good cars for it', 'Or give anything a go', seg(['viper', 'gtr', 'hellcat', 'kart'].map((id) => [id, carLabel(id)]), plannedCar().id, (id) => { P.mapSet = true; stageCar(id); })));
      } else {
        add(row('Land', BIOME_TXT[D.biome], sg(W.OFF_OPTS.biome.map(([q]) => [q, W.OFF_BIOMES[q].name]), 'biome')));
        if (!koRace) add(row('Laps', '', sg([[1, '1'], [2, '2'], [3, '3'], [5, '5'], [10, '10']], 'laps')));
        add(row('Length', 'One lap', sg([['short', 'Short · ' + dist(2000)], ['medium', 'Medium · ' + dist(3500)], ['long', 'Long · ' + dist(5500)]], 'len')));
        add(row('Corners', '', sg([['flowing', 'Flowing'], ['mixed', 'Mixed'], ['technical', 'Technical']], 'twist')));
        add(row('Width', '', sg([['narrow', 'Narrow'], ['normal', 'Normal'], ['wide', 'Wide']], 'width')));
        add(row('Jumps', '', sg([['none', 'None'], ['some', 'Some'], ['lots', 'Lots']], 'jumps')));
        add(row('Whoops', 'Runs of rollers ~9 m apart', sg([['none', 'None'], ['some', 'Some'], ['lots', 'Lots']], 'whoops')));
        add(row('Good cars for it', 'Or give anything a go', seg(BIOME_CARS[D.biome].map((id) => [id, carLabel(id)]), plannedCar().id, (id) => { P.mapSet = true; stageCar(id); })));
      }
      if (k !== 'road') add(row('Air assist', 'Helps you land level off the jumps', seg([[true, 'On'], [false, 'Off']], S.airAssist !== false, (v) => { S.airAssist = v; })));
      const code = el(`<input type="text" class="txt" maxlength="20" placeholder="${uni ? 'UNI-PBM3M1B-XXXX' : k === 'road' ? 'ROD-SM3MRR-XXXX' : 'FOR-M3MR11-XXXX'}" data-osk="course" style="width:170px;text-transform:uppercase;letter-spacing:0.06em">`), use = el('<button class="btn small ghost">Use it</button>');
      const go = () => { const c = parseAnyCode(code.value); if (!c) { hud.toast('That isn\'t a course code: they look like FOR-M3MR11-1A2B3C, ROD-SM3MRR-1A2B3C or UNI-PBM3M1B-1A2B3', 3); return; }
        P.map = c[1]; P.mapSet = true; P.cfg = GMODES[c[1]].norm(c[0]); const nd = Object.assign({}, P.cfg); draftBox(c[1]).d = nd; hud.toast('Course ' + GMODES[c[1]].code(P.cfg) + ' picked', 2); code.blur(); renderMenu(); };
      use.addEventListener('click', go); code.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') go(); });
      const w = el('<div class="btns"></div>'); w.appendChild(code); w.appendChild(use);
      const pb = S.map === k && S.offPB && S.offPB[offKey()], now = P.cfg ? gm.code(P.cfg) : S.map === k ? OFF_CODE : '';
      add(row('Course code', (now ? (P.cfg ? 'Picked: ' : 'Loaded: ') + '<b class="modecode">' + now + '</b>' + (pb && !P.cfg ? ' · your best ' + lapFmt(pb.t) : '') + ' · ' : '') + 'type a friend\'s to race the very same course', w));
    } else if (P.who === 'cpu' && !/drag/.test(k)) { if (!koRace) add(row('Laps', '', seg([[1, '1'], [2, '2'], [3, '3'], [5, '5'], [10, '10']], P.laps, (v) => { P.laps = v; }))); }
    else if (P.who === 'friends' && ['rally', 'rallywind', 'mowtrack', 'mowwind'].includes(k)) add(el('<div class="note">Everyone waits on the grid until the host starts the race. Points for ground covered on the road, with a streak for staying on it; hitting a bale costs ' + HAY_PTS + '.</div>'));
    if (P.who === 'solo' && (gm || ['rally', 'rallywind', 'mowtrack', 'mowwind'].includes(k))) { const has = k === S.map && GH.box.best(ghostCourse(), 'f', TKEY) || (k === S.map && OFFMODE && GH.box.best(ghostCourse(), 's', TKEY)); add(row('Ghost car', 'Race your own best lap: a see-through car drives it again beside you' + (has ? ' · yours here ' + lapFmt(has.t) + (has.c === S.car ? '' : ' in the ' + carLabel(has.c, has.o)) : k === S.map && COURSE ? ' · none here yet: drive a lap' : ''), seg([[true, 'On'], [false, 'Off']], S.ghost !== false, (v) => { S.ghost = v; if (!v) { const r = GH.rec; ghostStop(); GH.rec = r; } }))); }
    if (/drag/.test(k)) add(row('Starting lights', 'The pole of lights at the line (drag racers call it the Christmas tree). After the 3, 2, 1: Pro flashes all three ambers at once, then green 0.4 s later. Sportsman lights the ambers one by one, half a second apart, then green', seg([['pro', 'Pro .400'], ['sportsman', 'Sportsman .500']], S.tree, (v) => { S.tree = v; })));
    if (box.children.length) put(box);
  }
  function openPlay(who) { curTab = 'Play'; if (who) plan().who = inRoom() ? 'friends' : who; openMenu(true); }
  $('modesBtn').addEventListener('click', () => openPlay());
  $('setBtn').addEventListener('click', () => { curTab = 'Controls'; openMenu(true); });

  // ---- the controller, the wheel's buttons and the arrow keys in all of it (menunav.js)
  // (Esc / Start: shuts whatever's on top, or opens the menu)
  let menuKeyT = -1e9;
  function menuKey() {
    // (the same press can come in twice, as a key of the car's controls and as a menu button)
    if (input.wizard || performance.now() - menuKeyT < 120) return;
    menuKeyT = performance.now();
    if (NAV.popOpen) { NAV.closePop(); return; }
    if (!$('moreCars').classList.contains('hidden')) { $('moreCars').classList.add('hidden'); return; }
    if (G.menu) openMenu(false); else if (G.started) openMenu($('raceRes').classList.contains('hidden')); else if (!goIn) openPlay();
  }
  const NAV = window.HCMenuNav.create({
    input, layers: () => ['moreCars', 'raceRes', 'menu', 'title'].map($).filter((x) => !x.classList.contains('hidden') && (x.id !== 'title' || !x.classList.contains('going'))),
    menu: menuKey, back: () => { if (G.menu || !$('moreCars').classList.contains('hidden')) menuKey(); },
    tab: (d) => { curTab = TABS[(TABS.indexOf(curTab) + d + TABS.length) % TABS.length]; renderMenu(); },
    primary: () => { const b = $('goBtn'); if (b) b.click(); }, primaryLabel: () => { const b = $('goBtn'); return b ? b.textContent : ''; },
    canPress: (e) => e.id !== 'startBtn' || G.loadDone, used: wakeAudio,
  });

  // (the title: what's loaded)
  if (OFFMODE) {
    const pb = S.offPB && S.offPB[offKey()];
    $('modeTitle').textContent = (UNIMODE ? 'Unicycle Racing · BMX track · ' + dist(W.track.L) : S.map === 'road' ? 'Road Course · ' + (W.track.prep ? 'prepped' : 'street') + ' · ' + dist(W.track.L) : 'Offroad Race · ' + W.track.B.name + ' · ' + dist(W.track.L)) + ' × ' + OFF_LAPS + ' · course ' + OFF_CODE + (pb ? ' · your best ' + lapFmt(pb.t) : '') + ' - Start engine to race';
  } else $('modeTitle').textContent = 'Loaded: ' + carLabel(S.car, optOf()) + ' · ' + MAP_NAMES[S.map] + (cpuOn() ? ' · ' + cpuText() : '');

  // (the others' cars are solid - our car's obstacle list gets their footprints - and so are the course's walls)
  veh.world.collidersNear = (x, z, r, c, b) => {
    W.collidersNear(x, z, r, c, b);
    const fly = CPU.auto && CPU.auto.d && CPU.auto.d.thru; if (fly) c.length = b.length = 0;       // (God helped along: past the trees, never through the others)
    for (const bx of ONLINE.boxes) { const dx = bx.x - x, dz = bx.z - z; if (dx * dx + dz * dz < (r + 8 + Math.max(0, bx.hz - 4)) ** 2) b.push(bx); }
    if (!fly) for (const w of RACE.walls) b.push(w);
  };

  // ---- the title screen: Play online (start, then the Online tab), and the room it's in / rejoining
  function netTitle() {
    const t = $('netTitle'); if (!t) return;
    t.textContent = inRoom() ? 'Online · room ' + ONLINE.net.code + (ONLINE.net.isHost ? ' (you host)' : '') : S.netRoom ? 'Rejoining room ' + S.netRoom + '…' : '';
  }
  $('onlineBtn').addEventListener('click', () => openPlay('friends'));
  netTitle();
  // (back in the room you were in after a reload - a new car, the host's map)
  if (S.netRoom) onlineJoin(S.netRoom, true);

  if (cpuOn()) cpuBuild();        // (while it's loading, so its paint and all are ready before the first frame)
  window.__hc = { DIRT, clods, sparks, sunFx, CPU, hud, cpuSet, veh, input, world, car, flames, camera, scene, renderer, AO, POST, S, G, W, perf, audio, cam, THREE, smoke, ONLINE, RACE, ORACE, offApply, offRestart, openModes: openPlay, openMenu, plan, planGo, planLoads, NAV, onlineHost, onlineJoin, onlineLeave };
  // (for the tests: every vehicle id and its options, and the builders the game itself uses - see tyreChoices)
  Object.assign(window.__hc, { VEH, DIRECT, SPOT, buildModel, ownExercise, ownParts: () => ownM, defOf, tyreChoices, carIds: ['hellcat', 'demon', 'dragpak', ...MORE_IDS],
    optionsOf: (id) => { const m = MORE_CARS.find((x) => x.id === id); return m && m.options ? m.options.map((o) => o[0]) : [undefined]; } });
  function loop(now) {
    requestAnimationFrame(loop);
    frame(now);
  }
  // manual stepping hook (automated testing while the tab is hidden)
  window.__hc.frame = (ms) => { const n = Math.max(1, Math.round((ms || 16.7) / 16.7)); for (let i = 0; i < n; i++) frame(last + 16.7); };
  // (ms from one frame to the next, about the quickest it's been going; and how long the work in one takes, without the land)
  const pace = { every: 16.7, work: 8 };
  function frame(now) {
    LOG.begin(); const at0 = performance.now();
    if (now > last) { const gap = Math.min(20, now - last); pace.every += (gap - pace.every) * (gap < pace.every ? 0.1 : 0.01); }
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    G.time += dt;
    // (the keyboard countersteer help is for a car's slides: a bike balances itself)
    input.poll(dt, veh.forwardSpeed, BIKE ? undefined : (() => { const a = carAxes(); const vr = veh.vx * a.rx + veh.vz * a.rz, vf = veh.vx * a.fx + veh.vz * a.fz; return Math.abs(vf) > 3 ? clamp(Math.atan2(vr, Math.abs(vf)), -0.5, 0.5) : 0; })());
    wzTick(dt);
    handleControls(dt);
    NAV.poll(dt); LOG.lap('controls and menu');
    if (!G.paused) {
      if (CPU.auto && CPU.auto.gone) veh.time += dt; else veh.step(dt);
      LOG.lap('your car'); processEvents();
      dragUpdate(dt);
      arenaUpdate(dt);
      if (!CPU.auto) lapUpdate();
      raceUpdate(dt);
      LOG.lap('race'); cpuTick(dt); LOG.lap('CPU drivers');
      flipHint(dt);
      if (!(CPU.auto && CPU.auto.gone)) effects(dt); LOG.lap('smoke and marks');
      rumble(dt);
      if (!G.carGone) sparksOf(veh, dt); for (const R of CPU.list) if (R.v && !R.gone) sparksOf(R.v, dt); sparks.update(dt, camera.position); dirtTick(dt);
    }
    updateCarVisual(dt);
    // (an offroad course's marker stakes: knocked down by the car - and by the others', in onlineTick)
    if (world.stakes && !G.paused) {
      const v = G.carGone ? 0 : world.stakes.strike(car.root, car.wheels, veh.wheels, sp, veh.vx, veh.vz, veh.wy, (sx, sz, hx, hz, kick) => boardHit(veh, sx, sz, hx, hz, kick));
      if (v) { audio.event('impact', clamp(v / 60, 0.08, 0.3)); input.rumble(0.25, 0.15, 60); }
      world.stakes.update(dt);
    }
    ghostTick(); LOG.lap('car model'); onlineTick(dt); if (GH.shown && !hud.mmPlayers) hud.mmPlayers = [{ x: GH.o.x, z: GH.o.z, ghost: true }]; LOG.lap('other cars');
    if (G.started) updateCamera(dt); else attractCamera(G.time);
    ghostCull(); LOG.lap('camera');
    worldT -= dt;
    if (worldT <= 0) { world.update(camera.position); worldT = 0.2; }
    // (land being made ready ahead: a little a frame, more when there's a lot to do - but out of the time the frame has to spare,
    // so it isn't what makes one late: only a sliver when there's none, a bit more of one the further behind it is)
    const at1 = performance.now(), most = Math.min(5, 2 + 0.06 * (G.jobsLeft || 0));
    const left = world.processJobs(G.loadDone ? clamp(pace.every * 0.85 - pace.work, Math.min(most, 0.5 + 0.02 * (G.jobsLeft || 0)), most) : 26); G.jobsLeft = left; const jobs = performance.now() - at1;
    if (!G.loadDone) {
      const ready = world.readyAround(veh.px, veh.pz, 420);
      const total = Math.max(1, world.chunks.size);
      loadBar.style.width = Math.round(100 * (1 - Math.min(1, left / (total * 1.6)))) + '%';
      if (ready && !G.gpuT) G.gpuT = performance.now();
      if (ready && G.gpu !== 2 && performance.now() - G.gpuT < 15000) $('startBtn').textContent = goIn ? 'Starting as soon as it\'s ready…' : 'Preparing graphics…';
      else if (ready) { try { warmUp(); } catch (e) { console.warn('warm-up', e); } scene.remove(G.samples); G.loadDone = true; loadBar.style.width = '100%'; $('startBtn').textContent = 'Start engine'; if (goIn) { goIn = false; startGame(); } }
    }
    world.frame(dt, camera, (watched() ? watched().g.model.root : car.root).position);
    LOG.lap('world'); if (G.started) { audioUpdate(); LOG.lap('sound'); hudUpdate(dt); LOG.lap('HUD'); }
    // title screen pad status
    if (!G.started && (frames & 15) === 0) {
      const pads = input.pads();
      $('padstatus').innerHTML = pads.length
        ? 'Detected: <b>' + pads.map((p) => p.id.replace(/\(.*?\)/g, '').trim()).join(', ') + '</b> — ' + (input.activeProfile() ? (input.activeProfile().auto ? 'ready (X-input layout)' : 'ready (custom mapping)') : 'open Esc → Controls → Run wheel setup after starting')
        : 'Wheel users: press any button on your wheel so the browser can see it.';
      if (!G.loadDone) $('startBtn').textContent = goIn ? 'Starting as soon as it\'s ready…' : G.gpuT ? 'Preparing graphics…' : 'Generating world…';
    }
    // no tyre smoke in the cockpit view (it filled the cabin on burnouts); still shown from the chase cams. A diesel's
    // smoke is the point of it, though: in its cockpit the smoke stays, only the puffs right round your head (in the cab)
    // fading out - you see the stack's soot roll up past the windshield and trail off in the mirrors
    const SOOTCAB = G.started && cam.mode === 2 && !!(car.sootTips && car.sootTips.length) && !(CC && CCD.soot === 0);
    smoke.mesh.visible = !(G.started && cam.mode === 2) || SOOTCAB;
    smoke.setNear(SOOTCAB ? 1.5 : cam.cine ? 2.5 : 0);          // (nor does a crew stand in the smoke: it fades out right by the camera)
    // live mirrors in the cockpit: one mirror per frame, round-robin
    const MR = cam.seatG ? cam.seatG.model.mirrors || [] : car.mirrors;
    if (G.started && cam.mode === 2 && MR.length && !G.debugCam) {
      drawMirror(MR[frames % MR.length]); LOG.lap('mirrors');
    }
    // (while it loads there's nothing to show yet: the shaders are being made ready in the background)
    if (G.loadDone) { if (CPU.built && !G.menu && [...ONLINE.ghosts.values()].some((g) => !g.warm)) { warmGhosts(); LOG.lap('getting cars ready'); } dirtPlace(); POST.render(G.debugCam || camera, dt); LOG.lap('drawing, effects'); }
    else if (!G.gpu) {
      G.gpu = 1; G.samples = world.samples(); G.samples.position.set(veh.px, veh.py, veh.pz); G.samples.scale.setScalar(0.001); scene.add(G.samples);
      for (const m of car.mirrors) POST.mirror(m.rt, m.mesh.material);
      POST.compile(camera).then(() => { G.gpu = 2; }, () => { G.gpu = 2; });
    }
    if (G.loadDone) pace.work += (Math.min(30, performance.now() - at0 - jobs) - pace.work) * 0.1;
    frames++; fpsT += dt;
    if (fpsT > 1) { G.fps = frames / fpsT; frames = 0; fpsT = 0; }
    if (!G.loadDone) LOG.still(); LOG.end(now);
  }
  $('startBtn').textContent = 'Generating world…';
  requestAnimationFrame(loop);
})();
