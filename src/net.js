/* Hellcat Drive — online play over Firebase (Realtime Database + anonymous sign-in).
   Rooms live at /rooms/<CODE>: meta { host, map, off, car, t, go } (the host's map and car are everyone's - off: an
   offroad race's course code; go: when the race starts, server time - 0 till the host starts one), players/<uid> { the car, its paint,
   the name - written when you join or change car }, states/<uid> [ the car's pose and what it's doing, ~10 times a
   second ]. Every browser runs its own car's physics and publishes it; the others are drawn from those states. The
   Firebase SDK only loads when you go online, so the single-player game never touches the network.
   UMD: window.HCNet in the browser. */
(function (root) {
  'use strict';

  const CONFIG = {
    apiKey: 'AIzaSyAvn8_zZts8vdKvu2xzxJ-EI1yJkREm8to',
    authDomain: 'hellcat-drive.firebaseapp.com',
    databaseURL: 'https://hellcat-drive-default-rtdb.firebaseio.com',
    projectId: 'hellcat-drive',
    storageBucket: 'hellcat-drive.firebasestorage.app',
    messagingSenderId: '1063614925687',
    appId: '1:1063614925687:web:ab392994db15d06ca86f72',
  };
  const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';     // (no I / O / 0 / 1: codes get read out loud)

  function create(cb) {
    cb = cb || {};
    let A = null, D = null, auth = null, db = null, uid = null, offset = 0, code = null, meta = null, host = false;
    const unsub = [];
    const status = (m) => { if (cb.onStatus) cb.onStatus(m); };

    // load the SDK and sign in (anonymously - a guest account kept by the browser, so a reload is the same player)
    async function connect() {
      if (db) return uid;
      status('Connecting…');
      const [appM, authM, dbM] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-database.js')]);
      A = authM; D = dbM;
      const app = appM.getApps().length ? appM.getApp() : appM.initializeApp(CONFIG);
      // (the guest session is kept per browser tab - reloads keep it, and two tabs are two players)
      try { auth = A.initializeAuth(app, { persistence: A.browserSessionPersistence }); } catch (e) { auth = A.getAuth(app); }
      // (wait for a saved guest session to come back before making a new one)
      if (auth.authStateReady) await auth.authStateReady();
      else await new Promise((res) => { let off = null, done = false; off = A.onAuthStateChanged(auth, () => { done = true; if (off) off(); res(); }); if (done) off(); });
      uid = auth.currentUser ? auth.currentUser.uid : (await A.signInAnonymously(auth)).user.uid;
      db = D.getDatabase(app);
      D.onValue(D.ref(db, '.info/serverTimeOffset'), (s) => { offset = s.val() || 0; });
      status('Online');
      return uid;
    }
    const r = (p) => D.ref(db, p);
    // (the database refuses undefined and NaN anywhere in a write)
    const clean = (x) => JSON.parse(JSON.stringify(x));

    function makeCode() { let c = ''; for (let i = 0; i < 5; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return c; }

    // host: a fresh room on your map (an offroad race: its course code too)
    async function hostRoom(map, profile, off) {
      await connect();
      let c = null;
      for (let k = 0; k < 6 && !c; k++) { const t = makeCode(); if (!(await D.get(r('rooms/' + t + '/meta'))).exists()) c = t; }
      if (!c) throw new Error('could not find a free room code');
      await D.set(r('rooms/' + c + '/meta'), Object.assign({ host: uid, map, t: D.serverTimestamp() }, off ? { off } : {}));
      return joinRoom(c, profile);
    }

    // join (or rejoin after a reload): listen to the room's players and states, leave cleanly if the tab goes
    async function joinRoom(c, profile) {
      await connect();
      c = String(c || '').trim().toUpperCase();
      const m = await D.get(r('rooms/' + c + '/meta'));
      if (!m.exists()) throw new Error('No room called ' + c);
      if (code) await leaveRoom(true);
      const base = 'rooms/' + c;
      await D.onDisconnect(r(base + '/players/' + uid)).remove();
      await D.onDisconnect(r(base + '/states/' + uid)).remove();
      await D.set(r(base + '/players/' + uid), Object.assign(clean(profile), { j: D.serverTimestamp() }));
      code = c; meta = m.val(); host = meta.host === uid;          // (only now that it's really in)
      unsub.push(D.onValue(r(base + '/meta'), (s) => {
        if (!s.exists()) { if (cb.onRoomGone) cb.onRoomGone(); return; }
        meta = s.val(); host = meta.host === uid; if (cb.onMeta) cb.onMeta(meta);
      }));
      const P = r(base + '/players'), S = r(base + '/states');
      unsub.push(D.onChildAdded(P, (s) => { if (s.key !== uid && cb.onPlayer) cb.onPlayer(s.key, s.val()); }));
      unsub.push(D.onChildChanged(P, (s) => { if (s.key !== uid && cb.onPlayer) cb.onPlayer(s.key, s.val()); }));
      unsub.push(D.onChildRemoved(P, (s) => { if (s.key !== uid && cb.onLeave) cb.onLeave(s.key); if (s.key !== uid && meta && s.key === meta.host) heirIn(c); }));
      heirIn(c);
      unsub.push(D.onChildAdded(S, (s) => { if (s.key !== uid && cb.onState) cb.onState(s.key, s.val()); }));
      unsub.push(D.onChildChanged(S, (s) => { if (s.key !== uid && cb.onState) cb.onState(s.key, s.val()); }));
      status('In room ' + c);
      return meta;
    }

    // the host's gone: whoever's been there longest is the host now. Everyone works out the same one, and only that one says so
    async function heir(c) {
      const P = (await D.get(r('rooms/' + c + '/players'))).val() || {}; if (code !== c || !meta || P[meta.host]) return;
      const L = Object.keys(P).sort((a, b) => (P[a].j || 0) - (P[b].j || 0) || (a < b ? -1 : 1)); if (L[0] === uid) await D.update(r('rooms/' + c + '/meta'), { host: uid });
    }

    // (not at once: a new map reloads the host's page, and they're back in a few seconds)
    const heirIn = (c) => { clearTimeout(heirT); heirT = setTimeout(() => { heir(c).catch(() => {}); }, 25000); };
    let heirT = 0;

    async function leaveRoom(quiet) {
      if (!code) return;
      clearTimeout(heirT);
      const base = 'rooms/' + code;
      while (unsub.length) { try { unsub.pop()(); } catch (e) { /* already gone */ } }
      try {
        await D.remove(r(base + '/players/' + uid)); await D.remove(r(base + '/states/' + uid));
        await D.onDisconnect(r(base + '/players/' + uid)).cancel(); await D.onDisconnect(r(base + '/states/' + uid)).cancel();
        // (the last one out takes the room with them)
        if (host) { const p = await D.get(r(base + '/players')); const P = p.val() || {}, L = Object.keys(P).sort((a, b) => (P[a].j || 0) - (P[b].j || 0) || (a < b ? -1 : 1)); if (!L.length) await D.remove(r(base + '/meta')); else await D.update(r(base + '/meta'), { host: L[0] }); }          // (or hands it on)
      } catch (e) { /* offline: onDisconnect cleans up */ }
      code = null; meta = null; host = false;
      if (!quiet) status('Online');
    }

    return {
      connect, hostRoom, joinRoom, leaveRoom,
      // (throttled by the game: ~10 a second)
      publish(state) { if (code) D.set(r('rooms/' + code + '/states/' + uid), state.map((v) => (typeof v === 'number' && !Number.isFinite(v) ? 0 : v))).catch(() => {}); },
      setProfile(profile) { if (code) D.update(r('rooms/' + code + '/players/' + uid), clean(profile)).catch(() => {}); },
      // (a new map - or a new offroad course: no race on it till the host starts one)
      setMap(map, off) { if (code && host) D.update(r('rooms/' + code + '/meta'), { map, off: off || null, go: 0 }).catch(() => {}); },
      // (the host's car and its setup: everyone drives it)
      setCar(car) { if (code && host) D.update(r('rooms/' + code + '/meta'), { car: clean(car) }).catch(() => {}); },
      // (a new map and a new car together: one message, so everyone loads once)
      setRoom(map, off, car) { if (code && host) D.update(r('rooms/' + code + '/meta'), { map, off: off || null, go: 0, car: clean(car) }).catch(() => {}); },
      // (the host starts a race: GO in 4 s, server time - a moment to get it round, then 3, 2, 1)
      startRace() { if (code && host) D.update(r('rooms/' + code + '/meta'), { go: Math.round(Date.now() + offset + 4000) }).catch(() => {}); },
      serverNow() { return Date.now() + offset; },
      get uid() { return uid; }, get code() { return code; }, get meta() { return meta; }, get isHost() { return host; },
    };
  }

  root.HCNet = { create };
})(typeof self !== 'undefined' ? self : this);
