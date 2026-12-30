/* Hellcat Drive — logger: what the game's been doing, for finding out what went wrong. Errors, warnings, stutters (how long,
   which part of the frame took it, and what the graphics card had to make ready), the frame rate every ten seconds, and what
   happened in the game, all in a box on the screen that copies in one go. It's always listening - the box only shows it - and
   keeps a copy in the browser, so after a crash the last of it is still there next time. Nothing's sent anywhere, and there's
   nothing in it about who you are: no names, room codes or folders. Loaded first, so it hears everything. */
(function () {
  'use strict';
  const KEY = 'hc_log', MAX = 900, now = () => performance.now(), L = [], t0 = now(), W = window;
  let ctx = null, dirty = true, open = false, box = null, body = null, head = null, saveAt = 0, quiet = 0, lastMsg = '', lastN = 0, cleared = 0;
  const count = { error: 0, warn: 0, stutter: 0 };
  const stamp = (t) => { const s = (t - t0) / 1000, m = Math.floor(s / 60); return m + ':' + (s - m * 60).toFixed(2).padStart(5, '0'); };
  // (a path can have your name in it: only the file's own name is kept)
  const clean = (s) => String(s).replace(/(?:file|https?|blob):[^\s)'"]*\/([^\s/)'"]+)/g, '$1').replace(/[A-Za-z]:[\\/][^\s:)'"]*[\\/]([^\s\\/:)'"]+)/g, '$1').replace(/\?v=[0-9a-f]+/g, '').slice(0, 1500);
  function add(kind, msg) {
    msg = clean(msg); if (count[kind] !== undefined) count[kind]++;
    // (the same thing over and over: once, and how many times)
    const last = L[L.length - 1]; if (last && last.k === kind && last.m === msg) { last.n++; last.e = now(); } else L.push({ t: now(), k: kind, m: msg, n: 1 });
    if (L.length > MAX) { let i = L.findIndex((x) => x.k === 'fps'); if (i < 0 || i > MAX / 2) i = 0; L.splice(i, 1); }          // (room is made by the oldest routine lines first)
    dirty = true; if (kind === 'error' || kind === 'crash') save();
  }
  // (the graphics card's own remarks on a shader, dozens of them and all the same: once is enough)
  const shader = (m) => (/Program Info Log/.test(m) && !/error/i.test(m) ? 'graphics driver\'s remarks on the shaders (harmless): ' + (m.match(/warning [A-Z]\d+: [^\n]*/) || [''])[0] : m);
  const line = (x) => stamp(x.t) + '  ' + x.k.toUpperCase().padEnd(8) + x.m + (x.n > 1 ? '  (x' + x.n + ', last at ' + stamp(x.e) + ')' : '');
  const where = () => { try { return ctx && ctx.state ? ctx.state() : ''; } catch (e) { return ''; } };

  // ---- what goes wrong
  const err = (e) => (e && e.stack ? (String(e.stack).includes(e.message) ? e.stack : e.message + '\n' + e.stack) : typeof e === 'object' && e ? (e.message || (() => { try { return JSON.stringify(e); } catch (x) { return String(e); } })()) : String(e));
  W.addEventListener('error', (e) => {
    if (e.target && e.target !== W && (e.target.src || e.target.href)) { add('error', 'could not load ' + (e.target.src || e.target.href)); return; }
    add('error', (e.error ? err(e.error) : e.message + ' (' + e.filename + ':' + e.lineno + ')') + '\n    while: ' + where());
  }, true);
  W.addEventListener('unhandledrejection', (e) => add('error', 'promise: ' + err(e.reason) + '\n    while: ' + where()));
  for (const k of ['error', 'warn']) { const was = console[k]; console[k] = function (...a) { if (!quiet) { quiet = 1; try { { const m = a.map(err).join(' '), s = shader(m); add(s === m ? k : 'game', s); }; } catch (e) { /* never in the way */ } quiet = 0; } return was.apply(console, a); }; }

  // ---- the frame: how long each part of it takes. lap(name): that much since the last one went on this
  const part = {}; let mark = 0, prev = 0, skip = 3, ft = [], sumT = 0, slow = 0, last = null, longT = 0, avg = 16.7;
  function begin() { if (ctx && ctx.renderer) ctx.renderer.info.reset(); F1 = F; F = blank(); cardBegin(); mark = now(); for (const k in part) part[k] = 0; }
  function lap(k) { const t = now(); part[k] = (part[k] || 0) + t - mark; mark = t; }
  // ---- what was behind a stutter. Each frame: what was sent to the graphics card and how long that took, shaders got ready, and
  // the one thing that took longest to draw. (F: this frame's, F1: the one before)
  const blank = () => ({ up: 0, ub: 0, ut: 0, tx: 0, tt: 0, sh: 0, st: 0, wt: 0, sm: 0, so: null, mat: null, s1: 0, u1: 0 }); let F = blank(), F1 = F;
  function listen(r) {
    const gl = r.getContext(), wrap = (k, f) => { const was = gl[k]; if (typeof was !== 'function') return; gl[k] = function (...a) { const t = now(), q = was.apply(gl, a); f(now() - t, a); return q; }; };
    const size = (a) => a.reduce((m, x) => Math.max(m, x && x.byteLength ? x.byteLength : 0), typeof a[1] === 'number' ? a[1] : 0);
    for (const k of ['bufferData', 'bufferSubData']) wrap(k, (t, a) => { F.up++; F.ut += t; F.ub += size(a); });
    for (const k of ['texImage2D', 'texSubImage2D', 'texStorage2D', 'compressedTexImage2D', 'generateMipmap']) wrap(k, (t) => { F.tx++; F.tt += t; });
    wrap('linkProgram', (t) => { F.sh++; F.st += t; }); for (const k of ['compileShader', 'getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getUniformLocation', 'getActiveUniform']) wrap(k, (t) => { F.st += t; });
    for (const k of ['readPixels', 'finish', 'clientWaitSync', 'checkFramebufferStatus', 'getError']) wrap(k, (t) => { F.wt += t; });
    // (one straight after another, so the end of one is the start of the next: half as many looks at the clock)
    const rn = r.render; r.render = function (s, c) { drawn = 0; rn.call(r, s, c); drawn = 0; };
    const rb = r.renderBufferDirect; r.renderBufferDirect = function (c, s, g, m, o, q) { const t = drawn || now(), a = F.st, b = F.ut + F.tt; rb.call(r, c, s, g, m, o, q); drawn = now(); const e = drawn - t; if (e > F.sm) { F.sm = e; F.so = o; F.mat = m; F.s1 = F.st - a; F.u1 = F.ut + F.tt - b; } };
    // (how long the card itself worked on each frame: it says so a few frames later)
    try { const x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (x) timer = { gl, x, free: [], wait: [], on: null }; } catch (e) { timer = null; }
  }
  let timer = null, drawn = 0; const cardT = []; let cardS = 0, cardN = 0;
  function cardBegin() {
    const T = timer; if (!T || T.on) return; const { gl, x } = T; if (gl.isContextLost()) return;
    if (T.wait.length && gl.getParameter(x.GPU_DISJOINT_EXT)) { T.free.push(...T.wait.map((w) => w.q)); T.wait.length = 0; }         // (interrupted: those times mean nothing)
    while (T.wait.length && gl.getQueryParameter(T.wait[0].q, gl.QUERY_RESULT_AVAILABLE)) { const w = T.wait.shift(), ms = gl.getQueryParameter(w.q, gl.QUERY_RESULT) / 1e6; T.free.push(w.q); cardT.push([w.t, ms]); if (cardT.length > 90) cardT.shift(); cardS += ms; cardN++; }
    if (T.wait.length > 8) return; const q = T.free.pop() || gl.createQuery(); if (!q) return; gl.beginQuery(x.TIME_ELAPSED_EXT, q); T.on = { q, t: now() };
  }
  function cardEnd() { const T = timer; if (T && T.on) { T.gl.endQuery(T.x.TIME_ELAPSED_EXT); T.wait.push(T.on); T.on = null; } }
  // (a helper with nothing to do but look at the clock: if it stood still as well, it wasn't the game)
  let lastFroze = 0, helper = null, askN = 0; const asked = {};
  try {
    helper = new Worker(URL.createObjectURL(new Blob(['let p=performance.now(),G=[];const o=performance.timeOrigin;setInterval(()=>{const t=performance.now();if(t-p>36)G.push([o+p,o+t]);if(G.length>60)G.shift();p=t},10);onmessage=(e)=>{const [n,a,b]=e.data;let m=0;for(const g of G)m=Math.max(m,Math.min(g[1],b)-Math.max(g[0],a));postMessage([n,m])}'], { type: 'text/javascript' })));
    helper.onmessage = (e) => { const f = asked[e.data[0]]; delete asked[e.data[0]]; if (f) f(e.data[1]); }; helper.onerror = () => { helper = null; };
  } catch (e) { helper = null; }
  // (how hard the processor's working, all programs together; and the browser's own account of a long frame)
  let press = ''; try { if (W.PressureObserver) { const p = new W.PressureObserver((r) => { press = r[r.length - 1].state; }).observe('cpu', { sampleInterval: 1000 }); if (p && p.catch) p.catch(() => {}); } } catch (e) { /* not in this browser */ }
  const longF = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) { longF.push({ a: e.startTime, b: e.startTime + e.duration, s: (e.scripts || []).map((s) => ({ d: s.duration, n: s.sourceFunctionName || s.invoker || '', l: s.forcedStyleAndLayoutDuration || 0 })) }); if (longF.length > 12) longF.shift(); } }).observe({ type: 'long-animation-frame' }); } catch (e) { /* nor this */ }
  const nameOf = (o, m) => { let s = ''; try { s = ctx && ctx.owner ? ctx.owner(o) : ''; } catch (e) { s = ''; } return [s, o && o.name, m && (m.name || String(m.type).replace('Mesh', '').replace('Material', ''))].filter(Boolean).join(', '); };
  // x: its line in the log; a, b: from when to when. Said once the card and the helper have answered
  function explain(x, a, b, P, f, own, freed) {
    const d = b - a, press0 = press, slowest = f.sm > 1.5 ? nameOf(f.so, f.mat) : '', o = performance.timeOrigin; let still = helper ? 0 : -1; f.so = f.mat = null;
    if (helper) { const n = ++askN; asked[n] = (m) => { still = m; }; setTimeout(() => { if (helper) helper.postMessage([n, o + a, o + b]); }, 120); }
    setTimeout(() => {
      const card = cardT.filter((c) => c[0] >= a - 2 && c[0] <= b).reduce((m, c) => Math.max(m, c[1]), -1), draw = Object.entries(P).filter((p) => /^drawing/.test(p[0])).reduce((m, p) => m + p[1], 0), lf = longF.filter((l) => Math.min(l.b, b) - Math.max(l.a, a) > d * 0.4).map((l) => ({ s: l.s.filter((s) => s.n !== 'loop') })).pop(), lay = lf ? lf.s.reduce((m, s) => m + s.l, 0) : 0, up = f.ut + f.tt, top = Object.entries(P).sort((p, q) => q[1] - p[1])[0];
      const after = lastFroze && a - lastFroze < 200; if (still > Math.max(30, d * 0.4)) lastFroze = b;
      let why;
      if (still > Math.max(30, d * 0.4)) why = 'the whole browser stood still, not only the game: something else on the computer was busy (another program starting, a scan, another browser)';
      else if (after && own < d * 0.5) why = 'still catching up after the one before it';
      else if (f.st > d * 0.35) why = 'getting ' + (f.sh ? f.sh + ' new shader' + (f.sh > 1 ? 's' : '') : 'a shader') + ' ready, the first time something was drawn' + (f.s1 > f.st * 0.4 && slowest ? ': ' + slowest : '');
      else if (up > d * 0.35) why = 'sending new shapes or pictures to the graphics card' + (f.u1 > up * 0.4 && slowest ? ': ' + slowest : '');
      else if (card > d * 0.5) why = 'too much for the graphics card to draw on that frame';
      else if (freed > 8 && draw < d * 0.5) why = 'the browser clearing up memory (' + freed + ' MB)';
      else if (draw > d * 0.5) why = 'waiting for the graphics driver' + (card >= 0 ? ', though the card itself only worked ' + card.toFixed(0) + ' ms on it' : '') + ': most often another program using the graphics card';
      else if (own < d * 0.5 && lf && lf.s.some((s) => s.d > d * 0.4 && s.d > own * 2)) why = 'something in the page between two frames: ' + (lf.s.slice().sort((p, q) => q.d - p.d)[0].n || 'a script');
      else if (own < d * 0.5) why = lay > d * 0.3 ? 'the browser laying out the page' : 'the browser or Windows holding the picture back, not the game';
      else why = 'the game\'s own work: ' + (top ? top[0] : '?');
      const say = []; if (slowest) say.push('slowest thing drawn: ' + slowest + ' ' + f.sm.toFixed(0) + ' ms'); if (f.sh || f.st > 1) say.push('shaders ' + f.sh + ' (' + f.st.toFixed(0) + ' ms)');
      if (up > 1 || f.ub > 2e6) say.push('sent to the card ' + (f.up + f.tx) + ' things, ' + (f.ub / 1048576).toFixed(1) + ' MB (' + up.toFixed(0) + ' ms)'); if (f.wt > 1) say.push('waited for the card ' + f.wt.toFixed(0) + ' ms');
      say.push(card >= 0 ? 'graphics card ' + card.toFixed(1) + ' ms' : 'graphics card: no answer'); if (still >= 0) say.push('helper thread ' + (still > 30 ? 'froze ' + Math.round(still) + ' ms too' : 'kept running')); if (press0) say.push('processor load ' + press0);
      if (lf && lf.s.length) say.push('browser says: ' + lf.s.slice().sort((p, q) => q.d - p.d).slice(0, 2).map((s) => (s.n || 'script') + ' ' + Math.round(s.d) + ' ms').join(', ')); if (lay > 2) say.push('page layout ' + Math.round(lay) + ' ms');
      x.m += clean('\n    likely: ' + why + '\n    ' + say.join('; ')); dirty = true;
    }, 450);
  }
  const gpu = () => { const i = ctx && ctx.renderer && ctx.renderer.info; return i ? { sh: i.programs ? i.programs.length : 0, tx: i.memory.textures, ge: i.memory.geometries, dc: i.render.calls, tr: i.render.triangles } : null; };
  const heap = () => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0);
  // the end of a frame that started at t (what requestAnimationFrame says)
  function end(t) {
    cardEnd();
    const d = prev ? t - prev : 0, g = gpu(), h = heap(), was = last, P = lastP; prev = t; last = { g, h };
    let own = 0; for (const k in part) own += part[k]; lastP = Object.assign({}, part); lastOwn = own;
    if (document.hidden || skip > 0) { if (skip > 0) skip--; return; }
    // (the time from one frame's start to the next is what the one before did: its parts, not this one's)
    if (d > 0) { ft.push(d); sumT += d; if (d > Math.max(34, 2.2 * avg)) stutter(d, P, was, g, h, t); avg += (Math.min(d, 60) - avg) * 0.03; }
    if (sumT > 10000) {
      const s = ft.sort((a, b) => a - b), n = s.length, q = (p) => s[Math.min(n - 1, Math.floor(p * n))];
      add('fps', Math.round(n * 1000 / sumT) + ' fps, 1% low ' + Math.round(1000 / q(0.99)) + ', worst frame ' + Math.round(s[n - 1]) + ' ms, ' + slow + ' stutters' + (cardN ? '; graphics card ' + (cardS / cardN).toFixed(1) + ' ms a frame' : '') + (/serious|critical/.test(press) ? '; processor load ' + press : '') + (g ? '; ' + calls(g) : '') + (h ? '; memory ' + h + ' MB' : '') + '  [' + where() + ']');
      ft = []; sumT = 0; slow = 0; cardS = cardN = 0;
    }
    if (t > saveAt) { saveAt = t + 5000; save(); }
    if (open && dirty && t > drawAt) draw(t);
  }
  let lastP = {}, lastOwn = 0, drawAt = 0;
  const calls = (g) => g.dc + ' draw calls, ' + (g.tr / 1e6).toFixed(1) + 'M triangles';
  function stutter(d, P, was, g, h, t) {
    slow++; const top = Object.entries(P).filter((x) => x[1] > 1.5).sort((a, b) => b[1] - a[1]).slice(0, 4), own = Object.values(P).reduce((a, b) => a + b, 0);
    const why = []; if (was && was.g && g) { if (g.sh > was.g.sh) why.push((g.sh - was.g.sh) + ' new shaders'); if (g.tx > was.g.tx) why.push((g.tx - was.g.tx) + ' new textures'); if (g.ge > was.g.ge + 3) why.push((g.ge - was.g.ge) + ' new shapes'); }
    if (was && was.h && h < was.h - 8) why.push('memory cleared up, ' + (was.h - h) + ' MB');
    add('stutter', Math.round(d) + ' ms' + (own < d * 0.5 ? ' - only ' + Math.round(own) + ' of it the game\'s own work, the rest the browser or the graphics card' : '') + ': ' + (top.map((x) => x[0] + ' ' + x[1].toFixed(0) + ' ms').join(', ') || 'nothing of the game\'s') + (why.length ? '; ' + why.join(', ') : '') + '  [' + where() + ']');
    const x = L[L.length - 1]; if (x && x.k === 'stutter' && x.n === 1) explain(x, t - d, t, P, F1, own, was && was.h ? was.h - h : 0);
  }
  // (away in another tab, or a menu reloading things: the gap's no stutter)
  document.addEventListener('visibilitychange', () => { skip = 5; add('game', document.hidden ? 'tab hidden' : 'tab back'); });

  // ---- kept for next time
  let old = ''; try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.live) { old = (o.text || '').slice(-14000); add('crash', 'last time the game stopped without being closed (a crash, or the computer went off). What it said is at the end'); } else if (o) old = (o.text || '').slice(-14000); } catch (e) { /* none */ }
  let off = false;
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ live: !off, text: L.slice(-160).map(line).join('\n') })); } catch (e) { /* full, or not allowed */ } }
  W.addEventListener('pagehide', () => { off = true; save(); }); W.addEventListener('pageshow', () => { off = false; });

  // ---- the box
  const info = () => { const n = navigator, o = []; const b = (n.userAgent.match(/(Edg|OPR|Firefox|Chrome|Version)\/[\d.]+/) || [''])[0].replace('Edg', 'Edge').replace('Version', 'Safari');
    o.push('Browser ' + b + ', ' + (/Windows/.test(n.userAgent) ? 'Windows' : /Mac/.test(n.userAgent) ? 'Mac' : /Android/.test(n.userAgent) ? 'Android' : /Linux/.test(n.userAgent) ? 'Linux' : 'other') + ', ' + (n.hardwareConcurrency || '?') + ' cores' + (n.deviceMemory ? ', ' + n.deviceMemory + '+ GB' : ''));
    o.push('Screen ' + W.innerWidth + ' x ' + W.innerHeight + ' at ' + (W.devicePixelRatio || 1).toFixed(2) + (document.fullscreenElement ? ', full screen' : '')); if (ctx && ctx.info) { try { o.push(...ctx.info()); } catch (e) { /* not ready */ } } return o; };
  function text() {
    return ['HELLCAT DRIVE LOG  ' + new Date().toISOString().slice(0, 16).replace('T', ' '), ...info().map(clean), 'Now: ' + where(), count.error + ' errors, ' + count.warn + ' warnings, ' + count.stutter + ' stutters in ' + stamp(now()), '', ...L.map(line), ...(old ? ['', '---- the end of the time before ----', old] : [])].join('\n');
  }
  function copy() {
    const s = text(), done = (ok) => { note(ok ? 'Copied: ' + s.split('\n').length + ' lines' : 'Could not copy: select it and press Ctrl+C'); return ok; };
    const hand = () => { const a = document.createElement('textarea'); a.value = s; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* no */ } a.remove(); return done(ok); };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(s).then(() => done(true), hand); return Promise.resolve(hand());
  }
  // (F9: the slowest frame of the last couple of seconds goes with it, stutter or not)
  function mark9() { const s = ft.slice(-200); add('mark', '--- you marked this moment ---  ' + (s.length ? 'slowest frame just before: ' + Math.round(Math.max(...s)) + ' ms  ' : '') + '[' + where() + ']'); }
  let noteT = 0; function note(s) { if (!head) return; head.textContent = s; noteT = now() + 2500; }
  function clear() { L.length = 0; old = ''; count.error = count.warn = count.stutter = 0; add('game', 'log cleared'); save(); draw(now()); }
  const COL = { error: '#ff6b6b', crash: '#ff6b6b', warn: '#ffc14d', stutter: '#ff9f43', mark: '#6bdcff', fps: '#7f8894' };
  function draw(t) {
    dirty = false; drawAt = t + 250; if (!box) return; if (now() > noteT) head.textContent = Math.round(1000 / avg) + ' fps · ' + count.error + ' errors · ' + count.warn + ' warnings · ' + count.stutter + ' stutters';
    const at = body.scrollHeight - body.scrollTop - body.clientHeight < 30; body.textContent = '';
    for (const x of L.slice(-120)) { const d = document.createElement('div'); d.textContent = line(x); if (COL[x.k]) d.style.color = COL[x.k]; body.appendChild(d); }
    if (at) body.scrollTop = 1e9;
  }
  function build() {
    box = document.createElement('div'); box.id = 'logBox';
    box.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);width:min(640px,92vw);height:min(250px,38vh);z-index:60;display:flex;flex-direction:column;background:rgba(8,10,13,.86);border:1px solid #30363f;border-radius:8px;font:11px/1.45 Consolas,Menlo,monospace;color:#c9d1d9;pointer-events:auto;resize:both;overflow:hidden';
    const bar = document.createElement('div'); bar.style.cssText = 'display:flex;gap:6px;align-items:center;padding:5px 8px;border-bottom:1px solid #30363f'; head = document.createElement('span'); head.style.cssText = 'flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'; bar.appendChild(head);
    for (const [n, f, tip] of [['Mark', () => mark9(), 'Puts a line in the log right now (F9)'], ['Copy all', copy, 'The whole log, to paste'], ['Clear', clear, ''], ['Close', () => show(false), 'F8']]) {
      const b = document.createElement('button'); b.textContent = n; b.title = tip; b.tabIndex = -1; b.style.cssText = 'background:#222831;color:#e6edf3;border:1px solid #3b434e;border-radius:5px;padding:3px 9px;font:inherit;cursor:pointer'; b.addEventListener('mousedown', (e) => e.preventDefault()); b.addEventListener('click', () => { f(); if (open) draw(now()); }); bar.appendChild(b);       // (it never takes the keyboard off the game)
    }
    body = document.createElement('div'); body.style.cssText = 'flex:1;overflow:auto;padding:6px 8px;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text'; box.append(bar, body); document.body.appendChild(box);
  }
  function show(v) { open = v; if (v && !box) build(); if (box) box.style.display = v ? 'flex' : 'none'; if (v) { draw(now()); body.scrollTop = 1e9; } if (api.onshow) api.onshow(v); }
  W.addEventListener('keydown', (e) => { if (e.code === 'F8') { e.preventDefault(); show(!open); } else if (e.code === 'F9') { e.preventDefault(); mark9(); if (open) draw(now()); } });
  const api = { add, begin, lap, end, show, copy, clear, text, setup: (c) => { ctx = c; if (c.renderer) { c.renderer.info.autoReset = false; try { listen(c.renderer); } catch (e) { /* without it, then */ } } }, still: () => { skip = 5; }, get open() { return open; }, onshow: null };
  W.HCLog = api; add('game', 'page opened');
})();
