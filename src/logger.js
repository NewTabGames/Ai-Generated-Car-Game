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
  function begin() { if (ctx && ctx.renderer) ctx.renderer.info.reset(); mark = now(); for (const k in part) part[k] = 0; }
  function lap(k) { const t = now(); part[k] = (part[k] || 0) + t - mark; mark = t; }
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) longT = Math.max(longT, e.duration); }).observe({ type: 'longtask' }); } catch (e) { /* not in this browser */ }
  const gpu = () => { const i = ctx && ctx.renderer && ctx.renderer.info; return i ? { sh: i.programs ? i.programs.length : 0, tx: i.memory.textures, ge: i.memory.geometries, dc: i.render.calls, tr: i.render.triangles } : null; };
  const heap = () => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0);
  // the end of a frame that started at t (what requestAnimationFrame says)
  function end(t) {
    const d = prev ? t - prev : 0, g = gpu(), h = heap(), was = last, P = lastP; prev = t; last = { g, h };
    let own = 0; for (const k in part) own += part[k]; lastP = Object.assign({}, part); lastOwn = own;
    if (document.hidden || skip > 0) { if (skip > 0) skip--; return; }
    // (the time from one frame's start to the next is what the one before did: its parts, not this one's)
    if (d > 0) { ft.push(d); sumT += d; if (d > Math.max(34, 2.2 * avg)) stutter(d, P, was, g, h); avg += (Math.min(d, 60) - avg) * 0.03; }
    if (sumT > 10000) {
      const s = ft.sort((a, b) => a - b), n = s.length, q = (p) => s[Math.min(n - 1, Math.floor(p * n))];
      add('fps', Math.round(n * 1000 / sumT) + ' fps, 1% low ' + Math.round(1000 / q(0.99)) + ', worst frame ' + Math.round(s[n - 1]) + ' ms, ' + slow + ' stutters' + (g ? '; ' + calls(g) : '') + (h ? '; memory ' + h + ' MB' : '') + '  [' + where() + ']');
      ft = []; sumT = 0; slow = 0;
    }
    if (t > saveAt) { saveAt = t + 5000; save(); }
    if (open && dirty && t > drawAt) draw(t);
  }
  let lastP = {}, lastOwn = 0, drawAt = 0;
  const calls = (g) => g.dc + ' draw calls, ' + (g.tr / 1e6).toFixed(1) + 'M triangles';
  function stutter(d, P, was, g, h) {
    slow++; const top = Object.entries(P).filter((x) => x[1] > 1.5).sort((a, b) => b[1] - a[1]).slice(0, 4), own = Object.values(P).reduce((a, b) => a + b, 0);
    const why = []; if (was && was.g && g) { if (g.sh > was.g.sh) why.push((g.sh - was.g.sh) + ' new shaders'); if (g.tx > was.g.tx) why.push((g.tx - was.g.tx) + ' new textures'); if (g.ge > was.g.ge + 3) why.push((g.ge - was.g.ge) + ' new shapes'); }
    if (was && was.h && h < was.h - 8) why.push('memory cleared up, ' + (was.h - h) + ' MB');
    add('stutter', Math.round(d) + ' ms' + (own < d * 0.5 ? ' - only ' + Math.round(own) + ' of it the game\'s own work, the rest the browser or the graphics card' : '') + ': ' + (top.map((x) => x[0] + ' ' + x[1].toFixed(0) + ' ms').join(', ') || 'nothing of the game\'s') + (why.length ? '; ' + why.join(', ') : '') + '  [' + where() + ']');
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
    for (const [n, f, tip] of [['Mark', () => add('mark', '--- you marked this moment ---  [' + where() + ']'), 'Puts a line in the log right now (F9)'], ['Copy all', copy, 'The whole log, to paste'], ['Clear', clear, ''], ['Close', () => show(false), 'F8']]) {
      const b = document.createElement('button'); b.textContent = n; b.title = tip; b.tabIndex = -1; b.style.cssText = 'background:#222831;color:#e6edf3;border:1px solid #3b434e;border-radius:5px;padding:3px 9px;font:inherit;cursor:pointer'; b.addEventListener('mousedown', (e) => e.preventDefault()); b.addEventListener('click', () => { f(); if (open) draw(now()); }); bar.appendChild(b);       // (it never takes the keyboard off the game)
    }
    body = document.createElement('div'); body.style.cssText = 'flex:1;overflow:auto;padding:6px 8px;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text'; box.append(bar, body); document.body.appendChild(box);
  }
  function show(v) { open = v; if (v && !box) build(); if (box) box.style.display = v ? 'flex' : 'none'; if (v) { draw(now()); body.scrollTop = 1e9; } if (api.onshow) api.onshow(v); }
  W.addEventListener('keydown', (e) => { if (e.code === 'F8') { e.preventDefault(); show(!open); } else if (e.code === 'F9') { e.preventDefault(); add('mark', '--- you marked this moment ---  [' + where() + ']'); if (open) draw(now()); } });
  const api = { add, begin, lap, end, show, copy, clear, text, setup: (c) => { ctx = c; if (c.renderer) c.renderer.info.autoReset = false; }, still: () => { skip = 5; }, get open() { return open; }, onshow: null };
  W.HCLog = api; add('game', 'page opened');
})();
