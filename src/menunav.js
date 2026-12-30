/* Hellcat Drive — getting round the menus with a controller, a wheel's buttons or the arrow keys.
   Whatever is on top (the title, the menu, the vehicle list, the results, a list or the letter board) is the layer it
   works on: the D-pad or the left stick moves a highlight to the nearest thing that way, A presses it, B goes back,
   LB / RB change tab, X is the big button at the bottom, Y puts a slider back, the right stick scrolls. */
(function (root) {
  'use strict';
  const WAIT = 0.36, REPEAT = 0.1, SEL = 'button, input, select, summary, .sw';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', BOARDS = {
    room: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',            // (a room's code has no I, O, 0 or 1)
    course: LETTERS + '0123456789-', name: LETTERS + '0123456789 ',
  };

  /** o: { input, layers() (the ones showing, the top one first), back(), tab(d), primary(), canPress(el), used() } */
  function create(o) {
    const hats = {};          // (which pads' ninth axis is a D-pad)
    let cur = null, curKey = '', layer = null, goalX = null, polled = null, clash = false, xMenu = false, kind = '', held = null, heldT = 0, armed = {}, mx = 0, my = 0;
    const prev = {}, memory = new WeakMap();
    const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
    const hint = el('<div id="navHint" class="hidden"></div>'); document.body.appendChild(hint);
    const pop = el('<div id="navPop" class="overlay hidden"><div class="panel"><header><h2></h2></header><div class="npBody" data-region="body"></div></div></div>'); document.body.appendChild(pop);
    let popDone = null, board = null;

    const shown = (e) => e.offsetWidth > 0 && e.offsetHeight > 0 && !e.disabled && getComputedStyle(e).visibility !== 'hidden';
    const items = (l) => Array.from(l.querySelectorAll(SEL)).filter(shown);
    const region = (e) => { const r = e.closest('[data-region]'); return r ? r.dataset.region : ''; };
    // (a menu is built again after every change: the highlight finds its way back by what it was on)
    const keyOf = (e) => { const r = e.closest('.row'), l = r && r.querySelector('label'); return (l ? l.textContent : region(e)) + '|' + (e.dataset.k || e.title || e.placeholder || (e.type === 'range' ? 'range' : e.textContent.trim())); };
    const top = () => (pop.classList.contains('hidden') ? o.layers()[0] || null : pop);

    function mark(e, scroll) {
      if (cur) cur.classList.remove('navfocus');
      cur = e || null; if (!cur) return;
      curKey = keyOf(cur); if (layer) memory.set(layer, curKey);
      if (!kind) return;
      cur.classList.add('navfocus');
      if (scroll === false) return;
      cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const b = cur.closest('[data-region="body"]');
      if (b && !items(b).some((x) => x !== cur && x.getBoundingClientRect().top < cur.getBoundingClientRect().top - 4)) b.scrollTop = 0;       // (the first thing: with what's written above it)
      hints();
    }
    const first = (l) => l.querySelector('[data-default]') || items(l).find((e) => region(e) === 'body') || items(l)[0] || null;
    function check() {
      const l = top();
      if (l !== layer) { layer = l; held = null; armed = {}; goalX = null; if (cur) cur.classList.remove('navfocus'); cur = null; curKey = (l && memory.get(l)) || ''; hints(); }
      if (!layer) return false;
      if (!cur || !cur.isConnected || !shown(cur)) {
        const was = curKey, e = was && items(layer).find((x) => keyOf(x) === was);
        const lab = was.split('|')[0], near = !e && lab && items(layer).find((x) => keyOf(x).split('|')[0] === lab && region(x) === 'body');
        mark(e || near || first(layer), !!kind);
      }
      return true;
    }
    function use(k) {
      if (kind === k) return false;
      const was = kind; kind = k; document.body.classList.toggle('usenav', !!k); hints();
      if (!k) { if (cur) cur.classList.remove('navfocus'); } else if (cur) mark(cur);
      return !was;                // (the first press only shows where you are)
    }

    function step(dir) {
      const r = cur.getBoundingClientRect(), up = dir === 'up', down = dir === 'down', all = items(layer).filter((x) => x !== cur);
      if (up || down) {
        const x0 = goalX === null ? (r.left + r.right) / 2 : goalX, reg = region(cur);
        const pick = (list) => {
          let best = null, d0 = 1e9; const c = [];
          for (const e of list) { const q = e.getBoundingClientRect(), d = up ? r.top - q.bottom : q.top - r.bottom; if (d < -Math.min(r.height, q.height) * 0.5) continue; c.push([e, q, d]); if (d < d0) d0 = d; }
          let bx = 1e9; for (const [e, q, d] of c) { if (d > d0 + 12) continue; const dx = x0 < q.left ? q.left - x0 : x0 > q.right ? x0 - q.right : 0, s = dx + Math.abs((q.left + q.right) / 2 - x0) * 0.01; if (s < bx) { bx = s; best = e; } }
          return best;
        };
        // (all of what scrolls comes before what's fixed under it)
        let e = pick(all.filter((x) => region(x) === reg));
        // (only words left that way, or on the whole page: it scrolls through them)
        const b = layer.querySelector('[data-region="body"]');
        if (!e && b && (reg === 'body' || !all.some((x) => region(x) === 'body')) && (up ? b.scrollTop > 2 : b.scrollTop + b.clientHeight < b.scrollHeight - 2)) { b.scrollTop += up ? -140 : 140; return; }
        e = e || pick(all.filter((x) => region(x) !== reg));
        if (e) { goalX = x0; const g = goalX; mark(e); goalX = g; }
        return;
      }
      let best = null, bd = 1e9; const right = dir === 'right';
      for (const e of all) {
        const q = e.getBoundingClientRect(), lap = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top), d = right ? q.left - r.right : r.left - q.right;
        if (lap < Math.min(r.height, q.height) * 0.3 || d < -4) continue; if (d < bd) { bd = d; best = e; }
      }
      // (the end of a line of buttons: on to the next line of the same set)
      if (!best || (best.parentElement !== cur.parentElement && cur.parentElement.classList.contains('seg'))) {
        const sib = right ? cur.nextElementSibling : cur.previousElementSibling; if (sib && sib.matches(SEL) && shown(sib)) best = sib;
      }
      if (best) { goalX = null; mark(best); }
    }
    function slide(d, fast) {
      const e = cur, st = parseFloat(e.step) || 1, lo = parseFloat(e.min), hi = parseFloat(e.max), n = Math.max(1, Math.round((hi - lo) / st / 40));
      const v = clamp(parseFloat(e.value) + d * st * (fast ? n * 2 : n), lo, hi); e.value = v;
      e.dispatchEvent(new Event('input', { bubbles: true })); clearTimeout(e._navT); e._navT = setTimeout(() => e.dispatchEvent(new Event('change', { bubbles: true })), 250);
    }
    function move(dir, again) {
      if (!check() || !cur) return;
      if (cur.type === 'range' && (dir === 'left' || dir === 'right')) { slide(dir === 'left' ? -1 : 1, again > 12); return; }
      step(dir);
    }
    function press() {
      if (!check() || !cur || (o.canPress && !o.canPress(cur))) return;
      if (cur.tagName === 'SELECT') { listFor(cur); return; }
      if (cur.tagName === 'INPUT') { if (cur.type === 'range') return; if (kind === 'pad') boardFor(cur); else { cur.focus(); cur.select(); } return; }
      cur.click(); check();
    }

    // ---- a list of a select's choices, and a board of letters for a text box
    function openPop(title, build) { pop.querySelector('h2').textContent = title; const b = pop.querySelector('.npBody'); b.innerHTML = ''; b.className = 'npBody'; build(b); pop.classList.remove('hidden'); memory.delete(pop); check(); }
    function closePop() { pop.classList.add('hidden'); board = null; const f = popDone; popDone = null; if (f) f(); check(); }
    function listFor(sel) {
      openPop('Pick one', (b) => {
        b.classList.add('npList');
        for (const op of sel.options) {
          const x = el('<button></button>'); x.textContent = op.textContent; if (op.selected) { x.classList.add('on'); x.dataset.default = '1'; }
          x.addEventListener('click', () => { sel.value = op.value; closePop(); sel.dispatchEvent(new Event('change', { bubbles: true })); });
          b.appendChild(x);
        }
      });
    }
    function boardFor(inp) {
      const max = inp.maxLength > 0 ? inp.maxLength : 20; let t = inp.value;
      openPop(inp.placeholder || 'Type it in', (b) => {
        b.classList.add('npBoard');
        const out = el('<div class="npText"></div>'), keys = el('<div class="npKeys"></div>');
        const show = () => { out.textContent = t || ' '; };
        const add = (c) => { if (t.length >= max) return; t += inp.dataset.osk === 'name' && t && t[t.length - 1] !== ' ' ? c.toLowerCase() : c; show(); };
        const del = () => { t = t.slice(0, -1); show(); };
        for (const c of BOARDS[inp.dataset.osk] || BOARDS.name) { const x = el('<button></button>'); x.textContent = c === ' ' ? 'Space' : c; if (c === ' ') x.className = 'wide'; x.addEventListener('click', () => add(c)); keys.appendChild(x); }
        const d = el('<button class="wide">Delete</button>'), k = el('<button class="wide on">Done</button>');
        const done = () => { popDone = () => { inp.value = t; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); }; closePop(); };
        d.addEventListener('click', del); k.addEventListener('click', done); keys.appendChild(d); keys.appendChild(k);
        b.appendChild(out); b.appendChild(keys); show(); board = { add, del, done };
      });
    }

    // ---- what the buttons do, along the bottom
    function hints() {
      const on = !!kind && !!layer; hint.classList.toggle('hidden', !on); if (!on) return;
      const ps = o.input.pads().some((p) => /054c|dualshock|dualsense|playstation|wireless controller/i.test(p.id));
      const K = kind === 'pad' ? (ps ? { a: '✕', b: '○', x: '□', y: '△', t: 'L1 R1' } : { a: 'A', b: 'B', x: 'X', y: 'Y', t: 'LB RB' }) : { a: 'Enter', b: 'Esc', x: '', y: '', t: 'Q E' };
      const out = [], put = (k, t) => { if (k) out.push(`<span><kbd>${k}</kbd> ${t}</span>`); };
      const range = cur && cur.type === 'range';
      if (range) put('◄ ►', 'Change'); else put(K.a, 'Select');
      if (layer.id !== 'title' && layer.id !== 'raceRes') put(K.b, 'Back');
      if (layer.id === 'menu') { put(K.t, 'Tabs'); const p = o.primaryLabel(); if (p && !xMenu) { const t = document.createElement('i'); t.textContent = p; put(K.x, t.innerHTML); } }
      if (board) put(K.x, 'Delete');
      if (range && cur.parentElement.querySelector('.rst:not(.off)')) put(K.y, 'Back to stock');
      hint.innerHTML = out.join('');
    }

    function back() { if (layer === pop || !pop.classList.contains('hidden')) { popDone = null; closePop(); return; } o.back(); check(); }
    function act(a) {
      if (a === 'a') press(); else if (a === 'b') back();
      else if (a === 'lb' || a === 'rb') { if (layer.id === 'menu') { o.tab(a === 'rb' ? 1 : -1); goalX = null; cur && cur.classList.remove('navfocus'); cur = null; curKey = ''; check(); } }
      else if (a === 'x') { if (board) board.del(); else if (layer.id === 'menu') { o.primary(); check(); } }
      else if (a === 'y') { const r = cur && cur.parentElement.querySelector('.rst:not(.off)'); if (r) { r.click(); check(); } }
    }

    const STD = { start: 9, a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, up: 12, down: 13, left: 14, right: 15 };
    const DIRS = ['up', 'down', 'left', 'right'];
    /** Every frame, menus up or not (so a button already down when one opens isn't a press) */
    function poll(dt) {
      const live = !o.input.wizard && check(); let dir = null, any = false, menu = false; const fire = [];
      const prof = o.input.activeProfile(), C = prof && !prof.auto ? prof.buttons || {} : {};
      // (a controller set up with the wheel setup: whichever button was made the menu's is only that in here, and the
      // three-line one opens the menu too unless it was given something else to do)
      const has = (l, p, i) => [].concat(l || []).some((s) => s && s.type === 'button' && s.pad === p.id && s.index === i);
      clash = xMenu = false;
      for (const p of o.input.pads()) {
        const std = p.mapping === 'standard', was = prev[p.index] || {}, now = {}, down = (i) => { const b = p.buttons[i]; return !!b && (b.pressed || b.value > 0.5); };
        for (const a in STD) if (std || STD[a] < 6 || a === 'start') now[a] = down(STD[a]);
        if (Object.keys(C).some((q) => q !== 'pause' && has(C[q], p, 9))) now.start = false;
        const menuOn = Object.keys(STD).filter((a) => has(C.pause, p, STD[a]));
        for (const a of menuOn) { if (a === 'a' || DIRS.includes(a)) clash = true; else if (a !== 'start') { now[a] = false; if (a === 'x') xMenu = true; } }
        // (a wheel that isn't laid out like an X-box pad: its D-pad is usually one axis, and its paddles are where the wheel setup found them)
        if (!std) {
          if (prof && !prof.auto && prof.steer && prof.steer.pad === p.id) now.start = false;       // (the wheel setup says which of its buttons is the menu's)
          const h = p.axes[9]; if (Math.abs(h) > 1.01) hats[p.index] = true;          // (let go, a D-pad's axis reads past the end of the scale: one that never has is some other axis, at rest)
          if (hats[p.index] && h >= -1.01 && h <= 1.01) { const k = Math.round((h + 1) * 3.5); now.up = k === 0 || k === 1 || k === 7; now.right = k === 2 || k === 3; now.down = k === 4 || k === 5; now.left = k === 6; }
          if (prof && !prof.auto && prof.buttons) for (const [a, n] of [['shiftUp', 'rb'], ['shiftDown', 'lb']]) { const s = [].concat(prof.buttons[a] || [])[0]; if (s && s.pad === p.id && s.type === 'button') now[n] = down(s.index); }
        }
        const sx = std ? p.axes[0] || 0 : 0, sy = std ? p.axes[1] || 0 : 0, m = Math.max(Math.abs(sx), Math.abs(sy));
        // (a stick - or a wheel left turned - has to come back to the middle first)
        if (m < 0.35) armed[p.index] = true;
        let d = DIRS.find((a) => now[a]) || null;
        if (!d && m > 0.6 && armed[p.index]) d = Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? 'right' : 'left') : sy > 0 ? 'down' : 'up';
        if (d) dir = d;
        for (const a in now) if (now[a] && !was[a]) { any = true; if (a === 'start') menu = true; else if (live && !DIRS.includes(a)) fire.push(a); }
        prev[p.index] = now;
        if (live && std && Math.abs(p.axes[3] || 0) > 0.25) { const b = layer.querySelector('[data-region="body"]'); if (b) b.scrollTop += p.axes[3] * 900 * dt; }
      }
      if (any) o.used();
      // (the menu button: on any of them, menus up or not)
      if (menu && !o.input.wizard) { use('pad'); o.menu(); check(); return; }
      // (the press that brought this up was for that, not for anything in it)
      const fresh = layer !== polled; polled = layer; if (fresh) { fire.length = 0; held = dir; heldT = 0; poll.n = 0; }
      if (!live) { held = null; return; }
      if (dir !== held) { held = dir; heldT = 0; if (dir) { if (!use('pad')) move(dir, 0); poll.n = 0; } }
      else if (dir) { heldT += dt; if (heldT > WAIT) { heldT -= REPEAT; move(dir, ++poll.n); } }
      for (const a of fire) {
        // (the title's Start engine is what A means there, whether it's been moved to yet or not)
        const shows = use('pad'); if (shows && a === 'a' && layer.id !== 'title' && layer.id !== 'raceRes') continue;
        act(a);
      }
      polled = top();
    }

    // ---- the keyboard does the same: arrows, Enter, Q / E for the tabs (Esc is the game's own menu key)
    root.addEventListener('keydown', (e) => {
      if (o.input.wizard || e.ctrlKey || e.altKey || e.metaKey || !check()) return;
      const t = e.target, text = t && t.tagName === 'INPUT' && t.type !== 'range';
      if (text && !['ArrowUp', 'ArrowDown', 'Escape'].includes(e.key)) return;
      if (t && t.tagName === 'SELECT') return;
      const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
      if (text) { t.blur(); if (e.key === 'Escape') { e.preventDefault(); return; } }
      if (dir) { e.preventDefault(); if (!use('keys') || text) move(dir, e.repeat ? 1 : 0); return; }
      if (e.key === 'Enter' || (e.code === 'Space' && layer.id === 'title')) {
        e.preventDefault(); if (e.repeat) return;
        if (!kind) { const a = document.activeElement; if (a && a !== document.body && layer.contains(a)) { a.click(); return; } if (layer.id !== 'title') { use('keys'); return; } }
        press(); return;
      }
      if (e.repeat || layer.id !== 'menu') return;
      if (e.code === 'KeyQ' || e.code === 'KeyE') { use('keys'); act(e.code === 'KeyE' ? 'rb' : 'lb'); }
    }, true);
    root.addEventListener('mousemove', (e) => { const d = Math.hypot(e.clientX - mx, e.clientY - my); mx = e.clientX; my = e.clientY; if (kind && d > 3) use(''); });
    root.addEventListener('pointerdown', () => use(''), true);
    pop.addEventListener('click', (e) => { if (e.target === pop) back(); });

    return { get menuButtonBusy() { return clash && !!layer; }, poll, check, hints, get popOpen() { return !pop.classList.contains('hidden'); }, closePop: () => { popDone = null; closePop(); }, get cur() { return cur; }, get kind() { return kind; }, act, move };
  }

  root.HCMenuNav = { create };
})(typeof self !== 'undefined' ? self : this);
