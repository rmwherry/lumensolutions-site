/* Prism — an original arcade game for lumensolutions.co.
   Fly a small prism through a drifting crystal field. Clear crystals split into
   coloured shards; breaking shards of one colour in a row builds a multiplier.
   Plain JavaScript, no libraries. Nothing is sent anywhere. */

(function () {
  'use strict';

  var root = document.getElementById('prism');
  if (!root) return;
  var canvas = root.querySelector('canvas');
  var ctx = canvas.getContext('2d');

  var TAU = Math.PI * 2;
  var BG = '#04070e', BRAND = '#2D50C8', CLEAR = '#DCE6FF';
  var COLORS = [
    { name: 'Blue', hex: '#5B7CFF', note: 392.0 },
    { name: 'Violet', hex: '#B07CFF', note: 523.25 },
    { name: 'Cyan', hex: '#4FE3F0', note: 659.25 }
  ];
  var RADIUS = [0, 14, 26, 44];
  var POINTS = [0, 100, 50, 20];
  var MAX_MULT = 9, MAX_LIVES = 5, EXTRA_LIFE = 10000;

  var rmq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function calm() { return !!(rmq && rmq.matches); }

  // ── State ──
  var W = 0, H = 0, S = 1, dpr = 1;
  var state = 'title';            // title | play | over
  var paused = false, muted = false;
  var score = 0, best = 0, lives = 3, wave = 0, nextLife = EXTRA_LIFE;
  var chain = 0, chainColor = -1;
  var ship = null, crystals = [], shots = [], parts = [], pops = [], stars = [];
  var waveTimer = 0, deadTimer = 0, overT = 0, shake = 0, flash = 0, clock = 0;
  var input = { left: false, right: false, thrust: false, fire: false };
  var touch = false;

  try { best = parseInt(localStorage.getItem('prism-best'), 10) || 0; } catch (e) {}
  try { muted = localStorage.getItem('prism-muted') === '1'; } catch (e) {}

  function rand(a, b) { return a + Math.random() * (b - a); }
  function wrap(o) {
    if (o.x < 0) o.x += W; else if (o.x >= W) o.x -= W;
    if (o.y < 0) o.y += H; else if (o.y >= H) o.y -= H;
  }
  function colorOf(c) { return c < 0 ? CLEAR : COLORS[c].hex; }

  // ── Audio: small synthesised glass sounds ──
  var AC = null, master = null, thrustGain = null, noiseBuf = null;
  function audio() {
    if (!AC) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { AC = new C(); } catch (e) { return null; }
      master = AC.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(AC.destination);
      noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      var src = AC.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      var f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 260; f.Q.value = 0.8;
      thrustGain = AC.createGain(); thrustGain.gain.value = 0;
      src.connect(f); f.connect(thrustGain); thrustGain.connect(master); src.start();
    }
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!AC || muted) return;
    var t = AC.currentTime + (delay || 0);
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function hiss(dur, vol, freq) {
    if (!AC || muted) return;
    var t = AC.currentTime;
    var s = AC.createBufferSource(); s.buffer = noiseBuf;
    var f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = freq;
    var g = AC.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 0.5, dur + 0.05);
  }
  var sfx = {
    fire: function () { tone(1320, 0.09, 'sine', 0.12, 660); },
    chime: function (c, size, mult) {
      var base = c < 0 ? 196 : COLORS[c].note * (size === 1 ? 2 : 1);
      var f = base * Math.pow(2, (Math.min(mult, MAX_MULT) - 1) / 12);
      tone(f, 0.45, 'sine', 0.2);
      tone(f * 2.01, 0.3, 'triangle', 0.07);
      tone(f * 3.02, 0.18, 'sine', 0.04);
      hiss(0.12, size === 3 ? 0.16 : 0.09, 3500);
    },
    lost: function () { tone(440, 0.7, 'sawtooth', 0.14, 55); hiss(0.5, 0.2, 800); },
    wave: function () { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, 0.3, 'sine', 0.13, 0, i * 0.09); }); },
    life: function () { tone(783.99, 0.15, 'triangle', 0.15); tone(1174.66, 0.35, 'triangle', 0.15, 0, 0.12); },
    start: function () { tone(261.63, 0.25, 'sine', 0.14); tone(392, 0.25, 'sine', 0.12, 0, 0.1); tone(523.25, 0.5, 'sine', 0.12, 0, 0.2); },
    over: function () { [392, 329.63, 261.63, 196].forEach(function (f, i) { tone(f, 0.5, 'sine', 0.14, 0, i * 0.18); }); }
  };
  function setThrustSound(on) {
    if (!AC || !thrustGain) return;
    thrustGain.gain.setTargetAtTime(on && !muted ? 0.11 : 0, AC.currentTime, 0.04);
  }

  // ── Controls on the page: pause, sound, touch pad ──
  function el(tag, cls, parent) { var n = document.createElement(tag); if (cls) n.className = cls; parent.appendChild(n); return n; }
  var top = el('div', 'prism-top', root);
  var pauseBtn = el('button', '', top); pauseBtn.type = 'button';
  var muteBtn = el('button', '', top); muteBtn.type = 'button';
  function labels() {
    pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    pauseBtn.style.visibility = state === 'play' ? 'visible' : 'hidden';
    muteBtn.textContent = muted ? 'Sound off' : 'Sound on';
    muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
  }
  function setPaused(v) {
    if (state !== 'play') v = false;
    paused = v;
    if (paused) setThrustSound(false);
    labels();
  }
  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('prism-muted', muted ? '1' : '0'); } catch (e) {}
    if (master) master.gain.value = muted ? 0 : 0.5;
    if (muted) setThrustSound(false);
    labels();
  }
  pauseBtn.addEventListener('click', function (e) { audio(); setPaused(!paused); if (e.detail) pauseBtn.blur(); });
  muteBtn.addEventListener('click', function (e) { audio(); toggleMute(); if (e.detail) muteBtn.blur(); });

  var ICON = {
    left: '<path d="M15 5 7 12l8 7z"/>',
    right: '<path d="M9 5l8 7-8 7z"/>',
    thrust: '<path d="M12 4 5 19l7-4 7 4z"/>',
    fire: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>'
  };
  function padButton(parent, key, label) {
    var b = el('button', '', parent);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[key] + '</svg>';
    function set(v) { input[key] = v; b.classList.toggle('on', v); }
    b.addEventListener('pointerdown', function (e) {
      e.preventDefault(); audio();
      try { b.setPointerCapture(e.pointerId); } catch (err) {}
      if (state !== 'play') { tryStart(); return; }
      set(true);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { b.addEventListener(t, function () { set(false); }); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }
  var padL = el('div', 'prism-pad left', root), padR = el('div', 'prism-pad right', root);
  padButton(padL, 'left', 'Turn left');
  padButton(padL, 'right', 'Turn right');
  padButton(padR, 'thrust', 'Thrust');
  padButton(padR, 'fire', 'Fire');
  function useTouch() { if (!touch) { touch = true; root.classList.add('touch'); } }
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) useTouch();
  window.addEventListener('touchstart', useTouch, { passive: true });

  // ── Keyboard ──
  var KEYS = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'thrust', w: 'thrust', W: 'thrust', ' ': 'fire' };
  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target, k = e.key;
    if (t && t.tagName && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    var onControl = t && t.closest && t.closest('a, button');
    if ((k === 'Enter' || k === ' ') && onControl) return;
    audio();
    if (e.repeat && !KEYS[k]) return;
    if (state !== 'play') {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); tryStart(); }
      else if (k === 'm' || k === 'M') toggleMute();
      return;
    }
    if (k === 'p' || k === 'P' || k === 'Escape') { setPaused(!paused); return; }
    if (k === 'm' || k === 'M') { toggleMute(); return; }
    if (k === 'Enter' && paused) { setPaused(false); return; }
    if (KEYS[k]) { input[KEYS[k]] = true; e.preventDefault(); }
  });
  window.addEventListener('keyup', function (e) { if (KEYS[e.key]) input[KEYS[e.key]] = false; });
  function release() { input.left = input.right = input.thrust = input.fire = false; }
  window.addEventListener('blur', function () { release(); if (state === 'play') setPaused(true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { release(); if (state === 'play') setPaused(true); } });
  canvas.addEventListener('pointerdown', function (e) {
    audio();
    if (e.pointerType === 'touch') useTouch();
    if (state !== 'play') tryStart(); else if (paused) setPaused(false);
  });
  var menu = document.getElementById('menu-btn');
  if (menu) menu.addEventListener('click', function () { if (state === 'play') setPaused(true); });

  // ── Layout ──
  function resize() {
    var hdr = document.querySelector('.site-header');
    var topPx = hdr ? Math.round(hdr.getBoundingClientRect().bottom) : 0;
    root.style.top = topPx + 'px';
    root.style.height = 'calc(100dvh - ' + topPx + 'px)';
    W = root.clientWidth; H = root.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    S = Math.max(0.62, Math.min(1.1, Math.min(W, H) / 720));
    stars = [];
    var n = Math.round(W * H / 9000);
    for (var i = 0; i < n; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, r: rand(0.4, 1.2), p: rand(0, TAU), c: Math.random() < 0.2 ? (Math.random() * 3) | 0 : -1 });
  }
  window.addEventListener('resize', resize);

  // ── Things in the field ──
  function makeCrystal(size, color, x, y, vx, vy) {
    var r = RADIUS[size] * S, n = size === 3 ? 7 : (size === 2 ? 6 : 5), pts = [];
    for (var i = 0; i < n; i++) {
      var a = (i / n) * TAU + rand(-0.22, 0.22), rr = r * rand(0.74, 1.06);
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    return { x: x, y: y, vx: vx, vy: vy, a: rand(0, TAU), spin: rand(-0.6, 0.6), r: r, size: size, color: color, pts: pts, fx: rand(-0.25, 0.25) * r, fy: rand(-0.25, 0.25) * r };
  }
  function speedFor(size) {
    var lo = [0, 70, 50, 30][size], hi = [0, 125, 88, 58][size];
    return rand(lo, hi) * S * (1 + 0.07 * Math.max(0, wave - 1));
  }
  function spawnWave() {
    var n = (W * H < 400000 ? 2 : 3) + Math.min(wave, 7);
    for (var i = 0; i < n; i++) {
      var x, y, tries = 0;
      do {
        if (Math.random() < 0.5) { x = Math.random() * W; y = Math.random() < 0.5 ? 0 : H - 1; }
        else { x = Math.random() < 0.5 ? 0 : W - 1; y = Math.random() * H; }
      } while (ship && Math.hypot(x - ship.x, y - ship.y) < 190 * S && ++tries < 20);
      var a = rand(0, TAU), sp = speedFor(3);
      crystals.push(makeCrystal(3, -1, x, y, Math.cos(a) * sp, Math.sin(a) * sp));
    }
  }
  function backdrop() {
    crystals = [];
    for (var i = 0; i < 6; i++) {
      var size = i < 2 ? 3 : (i < 4 ? 2 : 1), a = rand(0, TAU), sp = speedFor(size) * 0.7;
      crystals.push(makeCrystal(size, size === 3 ? -1 : i % 3, Math.random() * W, Math.random() * H, Math.cos(a) * sp, Math.sin(a) * sp));
    }
  }
  function newShip() { return { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2, inv: 2.5, cool: 0 }; }

  function burst(x, y, color, n, speed) {
    if (calm()) return;
    for (var i = 0; i < n; i++) {
      var a = rand(0, TAU), sp = rand(0.3, 1) * speed * S, life = rand(0.35, 0.9);
      parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a: rand(0, TAU), spin: rand(-6, 6), len: rand(3, 9) * S, life: life, max: life, color: color });
    }
  }
  function pop(x, y, text, color) { pops.push({ x: x, y: y, text: text, color: color, life: 0.9 }); }

  function addScore(n) {
    score += n;
    if (score >= nextLife) {
      nextLife += EXTRA_LIFE;
      if (lives < MAX_LIVES) { lives++; sfx.life(); }
    }
  }

  function breakCrystal(c, scored) {
    var i = crystals.indexOf(c);
    if (i >= 0) crystals.splice(i, 1);
    var col = colorOf(c.color), mult = 1;
    if (scored) {
      if (c.color >= 0) {
        if (c.color === chainColor) chain++; else { chainColor = c.color; chain = 1; }
        mult = Math.min(chain, MAX_MULT);
      }
      var pts = POINTS[c.size] * mult;
      addScore(pts);
      pop(c.x, c.y, '+' + pts + (mult > 1 ? '  ×' + mult : ''), col);
      sfx.chime(c.color, c.size, mult);
    }
    if (c.size === 3) {
      // a clear crystal disperses: every colour flies out of it
      for (var k = 0; k < 3; k++) burst(c.x, c.y, COLORS[k].hex, 6, 190);
    } else burst(c.x, c.y, col, c.size === 2 ? 10 : 7, 170);
    if (c.size === 1) return;
    var first = (Math.random() * 3) | 0, second = (first + 1 + ((Math.random() * 2) | 0)) % 3;
    var base = Math.atan2(c.vy, c.vx), split = rand(0.5, 1.1);
    for (var j = 0; j < 2; j++) {
      var a = base + (j ? split : -split), sp = speedFor(c.size - 1);
      var colour = c.size === 3 ? (j ? second : first) : c.color;
      var off = c.r * 0.4;
      crystals.push(makeCrystal(c.size - 1, colour, c.x + Math.cos(a) * off, c.y + Math.sin(a) * off, Math.cos(a) * sp, Math.sin(a) * sp));
    }
  }

  // ── Game flow ──
  function start() {
    state = 'play'; paused = false;
    score = 0; lives = 3; wave = 1; nextLife = EXTRA_LIFE;
    chain = 0; chainColor = -1;
    crystals = []; shots = []; parts = []; pops = [];
    ship = newShip(); waveTimer = 0; deadTimer = 0;
    release();
    spawnWave();
    sfx.start();
    labels();
  }
  function tryStart() {
    if (state === 'title' || (state === 'over' && overT > 1.5)) start();
  }
  function loseShip() {
    burst(ship.x, ship.y, CLEAR, 16, 230);
    sfx.lost(); setThrustSound(false);
    if (!calm()) { shake = 0.35; flash = 0.25; }
    ship = null; lives--; chain = 0; chainColor = -1;
    deadTimer = 1.4;
  }
  function gameOver() {
    state = 'over'; overT = 0;
    if (score > best) { best = score; try { localStorage.setItem('prism-best', String(best)); } catch (e) {} }
    sfx.over();
    release();
    labels();
  }

  function update(dt) {
    clock += dt;
    var i, j, c, s;
    for (i = 0; i < crystals.length; i++) {
      c = crystals[i];
      c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.spin * dt; wrap(c);
    }
    for (i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.spin * dt; p.life -= dt;
      if (p.life <= 0) parts.splice(i, 1);
    }
    for (i = pops.length - 1; i >= 0; i--) {
      pops[i].life -= dt;
      if (!calm()) pops[i].y -= 22 * dt;
      if (pops[i].life <= 0) pops.splice(i, 1);
    }
    if (shake > 0) shake -= dt;
    if (flash > 0) flash -= dt;
    if (state === 'over') { overT += dt; return; }
    if (state !== 'play') return;

    if (ship) {
      if (input.left) ship.a -= 4.2 * dt;
      if (input.right) ship.a += 4.2 * dt;
      if (input.thrust) {
        ship.vx += Math.cos(ship.a) * 270 * S * dt;
        ship.vy += Math.sin(ship.a) * 270 * S * dt;
      }
      var drag = Math.exp(-0.4 * dt);
      ship.vx *= drag; ship.vy *= drag;
      var sp = Math.hypot(ship.vx, ship.vy), max = 430 * S;
      if (sp > max) { ship.vx *= max / sp; ship.vy *= max / sp; }
      ship.x += ship.vx * dt; ship.y += ship.vy * dt; wrap(ship);
      if (ship.inv > 0) ship.inv -= dt;
      ship.cool -= dt;
      if (input.fire && ship.cool <= 0 && shots.length < 6) {
        ship.cool = 0.2;
        var ca = Math.cos(ship.a), sa = Math.sin(ship.a);
        shots.push({ x: ship.x + ca * 16 * S, y: ship.y + sa * 16 * S, vx: ship.vx + ca * 540 * S, vy: ship.vy + sa * 540 * S, life: 0.85 });
        sfx.fire();
      }
      setThrustSound(input.thrust);
    } else {
      deadTimer -= dt;
      if (deadTimer <= 0) {
        if (lives > 0) ship = newShip(); else { gameOver(); return; }
      }
    }

    for (i = shots.length - 1; i >= 0; i--) {
      s = shots[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; wrap(s);
      if (s.life <= 0) { shots.splice(i, 1); continue; }
      for (j = 0; j < crystals.length; j++) {
        c = crystals[j];
        if (Math.hypot(s.x - c.x, s.y - c.y) < c.r) { shots.splice(i, 1); breakCrystal(c, true); break; }
      }
    }
    if (ship && ship.inv <= 0) {
      for (j = 0; j < crystals.length; j++) {
        c = crystals[j];
        if (Math.hypot(ship.x - c.x, ship.y - c.y) < c.r * 0.86 + 9 * S) { breakCrystal(c, false); loseShip(); break; }
      }
    }
    if (!crystals.length) {
      if (waveTimer <= 0) { waveTimer = 1.8; sfx.wave(); addScore(250 * wave); if (ship) pop(W / 2, H * 0.4, 'Wave ' + wave + ' clear  +' + 250 * wave, CLEAR); }
      else { waveTimer -= dt; if (waveTimer <= 0) { wave++; spawnWave(); } }
    }
  }

  // ── Drawing ──
  function font(px, weight) { ctx.font = (weight || 600) + ' ' + px + 'px Outfit, system-ui, sans-serif'; }
  function spaced(v) { if ('letterSpacing' in ctx) ctx.letterSpacing = v; }
  function glowStroke(col, w) {
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.2; ctx.lineWidth = w + 4.5; ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = w; ctx.stroke();
  }
  function drawCrystalAt(c, x, y) {
    var col = colorOf(c.color), i;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(c.a);
    ctx.beginPath();
    for (i = 0; i < c.pts.length; i++) ctx[i ? 'lineTo' : 'moveTo'](c.pts[i][0], c.pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = col; ctx.globalAlpha = 0.07; ctx.fill();
    glowStroke(col, 1.6);
    ctx.beginPath();
    for (i = 0; i < c.pts.length; i += 2) { ctx.moveTo(c.pts[i][0], c.pts[i][1]); ctx.lineTo(c.fx, c.fy); }
    ctx.globalAlpha = 0.4; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
  function drawCrystal(c) {
    for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
      var x = c.x + dx * W, y = c.y + dy * H, m = c.r * 1.1;
      if (x + m < 0 || x - m > W || y + m < 0 || y - m > H) continue;
      drawCrystalAt(c, x, y);
    }
  }
  function shipPath(k) {
    ctx.beginPath();
    ctx.moveTo(16 * k, 0); ctx.lineTo(-11 * k, -10 * k); ctx.lineTo(-11 * k, 10 * k); ctx.closePath();
  }
  function drawShip() {
    var k = S;
    ctx.save();
    ctx.translate(ship.x, ship.y); ctx.rotate(ship.a);
    if (input.thrust) {
      // exhaust: white light in, a small spectrum out
      for (var i = 0; i < 3; i++) {
        var len = (calm() ? 15 : rand(9, 22)) * k, a = Math.PI + (i - 1) * 0.3;
        ctx.beginPath(); ctx.moveTo(-11 * k, (i - 1) * 4 * k); ctx.lineTo(-11 * k + Math.cos(a) * len, (i - 1) * 4 * k + Math.sin(a) * len);
        glowStroke(COLORS[i].hex, 1.6);
      }
    }
    var a2 = 1;
    if (ship.inv > 0) a2 = calm() ? 0.5 : (Math.sin(clock * 18) > 0 ? 0.9 : 0.3);
    shipPath(k);
    ctx.fillStyle = BG; ctx.fill();
    ctx.strokeStyle = CLEAR;
    ctx.globalAlpha = 0.2 * a2; ctx.lineWidth = 6; ctx.stroke();
    ctx.globalAlpha = a2; ctx.lineWidth = 1.7; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16 * k, 0); ctx.lineTo(-3 * k, 0);
    ctx.moveTo(-11 * k, -10 * k); ctx.lineTo(-3 * k, 0); ctx.lineTo(-11 * k, 10 * k);
    ctx.globalAlpha = 0.45 * a2; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
  function wrapText(text, x, y, maxW, lh) {
    var words = text.split(' '), line = '', n = 0;
    for (var i = 0; i < words.length; i++) {
      var t = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y + n * lh); n++; line = words[i]; } else line = t;
    }
    ctx.fillText(line, x, y + n * lh);
    return y + (n + 1) * lh;
  }
  function emblem(cx, cy, k) {
    // one clear crystal, and the three shards it breaks into
    var i, a;
    ctx.save(); ctx.translate(cx, cy);
    ctx.beginPath();
    for (i = 0; i < 6; i++) { a = i / 6 * TAU + 0.26; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 30 * k, Math.sin(a) * 30 * k); }
    ctx.closePath();
    ctx.fillStyle = BG; ctx.fill(); glowStroke(CLEAR, 2);
    ctx.beginPath();
    for (i = 0; i < 6; i += 2) { a = i / 6 * TAU + 0.26; ctx.moveTo(Math.cos(a) * 30 * k, Math.sin(a) * 30 * k); ctx.lineTo(4 * k, -5 * k); }
    ctx.globalAlpha = 0.45; ctx.lineWidth = 1; ctx.stroke();
    for (i = 0; i < 3; i++) {
      var x = (i - 1) * 74 * k, y = (i === 1 ? -4 : 12) * k, r = 11 * k;
      if (i === 1) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(i ? 0.5 : -0.4);
      ctx.beginPath(); ctx.moveTo(0, -r * 1.3); ctx.lineTo(r, 0); ctx.lineTo(0, r * 1.3); ctx.lineTo(-r, 0); ctx.closePath();
      glowStroke(COLORS[i].hex, 1.6); ctx.restore();
    }
    ctx.save(); ctx.translate(46 * k, -34 * k); ctx.rotate(0.9);
    ctx.beginPath(); ctx.moveTo(0, -11 * k); ctx.lineTo(8 * k, 0); ctx.lineTo(0, 11 * k); ctx.lineTo(-8 * k, 0); ctx.closePath();
    glowStroke(COLORS[1].hex, 1.6); ctx.restore();
    ctx.restore();
  }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function hud() {
    var x = 16, y = 14;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = CLEAR; ctx.globalAlpha = 0.6; font(11); spaced('0.14em');
    ctx.fillText('SCORE', x, y);
    ctx.fillText('WAVE ' + wave, x + 92, y);
    spaced('0px'); ctx.globalAlpha = 1; font(26, 700);
    ctx.fillText(num(score), x, y + 14);
    for (var i = 0; i < lives; i++) {
      ctx.save(); ctx.translate(x + 8 + i * 20, y + 60); ctx.rotate(-Math.PI / 2);
      shipPath(0.5); ctx.strokeStyle = CLEAR; ctx.lineWidth = 1.3; ctx.stroke(); ctx.restore();
    }
    if (chain > 0 && chainColor >= 0) {
      var col = COLORS[chainColor].hex, cy = y + 84, m = Math.min(chain, MAX_MULT);
      ctx.save(); ctx.translate(x + 8, cy + 9); ctx.rotate(Math.PI / 4);
      ctx.beginPath(); ctx.rect(-5, -5, 10, 10); ctx.fillStyle = col; ctx.globalAlpha = 0.25; ctx.fill(); glowStroke(col, 1.5); ctx.restore();
      ctx.fillStyle = col; font(18, 700);
      ctx.fillText('×' + m, x + 24, cy);
      var w = ctx.measureText('×' + m).width;
      ctx.globalAlpha = 0.7; font(11); spaced('0.14em');
      ctx.fillText(COLORS[chainColor].name.toUpperCase() + (m >= MAX_MULT ? '  MAX' : ''), x + 32 + w, cy + 5);
      spaced('0px'); ctx.globalAlpha = 1;
    }
  }
  function centre(text, y, px, col, weight, sp, alpha) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    font(px, weight); spaced(sp || '0px');
    ctx.fillStyle = col; ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillText(text, W / 2 + (sp && sp.indexOf('em') > 0 ? parseFloat(sp) * px / 2 : 0), y);
    spaced('0px'); ctx.globalAlpha = 1;
  }
  function veil(a) { ctx.fillStyle = BG; ctx.globalAlpha = a; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  function prompt(y, text) {
    var a = calm() ? 1 : 0.75 + 0.25 * Math.sin(clock * 3);
    centre(text, y, 15, CLEAR, 600, '0.14em', a);
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    var g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
    g.addColorStop(0, 'rgba(45,80,200,0.16)'); g.addColorStop(1, 'rgba(45,80,200,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    var i;
    for (i = 0; i < stars.length; i++) {
      var st = stars[i];
      ctx.globalAlpha = calm() ? 0.5 : 0.35 + 0.3 * Math.sin(clock * 1.3 + st.p);
      ctx.fillStyle = colorOf(st.c);
      ctx.fillRect(st.x, st.y, st.r, st.r);
    }
    ctx.globalAlpha = 1;

    ctx.save();
    if (shake > 0) ctx.translate(rand(-5, 5) * shake * 3, rand(-5, 5) * shake * 3);
    for (i = 0; i < crystals.length; i++) drawCrystal(crystals[i]);
    for (i = 0; i < shots.length; i++) {
      var s = shots[i], sp = Math.hypot(s.vx, s.vy) || 1, l = 9 * S;
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx / sp * l, s.y - s.vy / sp * l);
      glowStroke('#ffffff', 2);
    }
    if (ship && state === 'play') drawShip();
    for (i = 0; i < parts.length; i++) {
      var p = parts[i], ca = Math.cos(p.a) * p.len, sa = Math.sin(p.a) * p.len;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.strokeStyle = p.color; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(p.x - ca, p.y - sa); ctx.lineTo(p.x + ca, p.y + sa); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = 0; i < pops.length; i++) {
      var q = pops[i];
      ctx.globalAlpha = Math.min(1, q.life / 0.4); ctx.fillStyle = q.color; font(15, 700);
      ctx.fillText(q.text, Math.max(60, Math.min(W - 60, q.x)), q.y);
    }
    ctx.globalAlpha = 1;
    if (flash > 0) { ctx.fillStyle = CLEAR; ctx.globalAlpha = flash * 0.5; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }

    var narrow = W < 560, mid = H / 2, textW = Math.min(W - 48, 460);
    if (state === 'play') {
      hud();
      if (paused) {
        veil(0.72);
        centre('PAUSED', mid - 14, narrow ? 30 : 38, CLEAR, 700, '0.3em');
        prompt(mid + 30, touch ? 'TAP TO RESUME' : 'PRESS P TO RESUME');
      }
    } else if (state === 'title') {
      veil(0.5);
      var k = narrow ? 0.7 : 1, ty = Math.max(150 * k, mid - 110 * k);
      emblem(W / 2, ty - 70 * k, k);
      centre('PRISM', ty + 14 * k, narrow ? 50 : 76, CLEAR, 700, '0.32em');
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = CLEAR; ctx.globalAlpha = 0.82; font(narrow ? 15 : 17, 400);
      var ny = wrapText('Clear crystals split into coloured shards. Break one colour in a row to multiply your score.', W / 2, ty + 62 * k, textW, narrow ? 21 : 24);
      ctx.globalAlpha = 0.6; font(13, 400);
      ny = wrapText(touch ? 'Use the buttons to turn, thrust and fire.' : 'Arrows or A / D turn, Up or W thrusts, Space fires. P pauses, M mutes.', W / 2, ny + 10, textW, 19);
      ctx.globalAlpha = 1;
      prompt(ny + 30, touch ? 'TAP TO START' : 'PRESS ENTER TO START');
      if (best) centre('BEST  ' + num(best), ny + 62, 12, CLEAR, 600, '0.14em', 0.6);
    } else {
      veil(0.72);
      centre('GAME OVER', mid - 84, narrow ? 30 : 40, CLEAR, 700, '0.3em');
      centre('SCORE', mid - 34, 12, CLEAR, 600, '0.14em', 0.6);
      centre(num(score), mid, 44, CLEAR, 700);
      centre(score && score >= best ? 'NEW BEST' : 'BEST  ' + num(best), mid + 40, 12, score && score >= best ? COLORS[2].hex : CLEAR, 600, '0.14em', 0.8);
      centre('Reached wave ' + wave, mid + 64, 14, CLEAR, 400, '0px', 0.7);
      if (overT > 1.5) prompt(mid + 104, touch ? 'TAP TO PLAY AGAIN' : 'PRESS ENTER TO PLAY AGAIN');
    }
  }

  // ── Loop ──
  var last = 0;
  function frame(t) {
    var dt = Math.min(0.033, (t - last) / 1000 || 0);
    last = t;
    if (!paused) update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  resize();
  backdrop();
  labels();
  if (document.fonts && document.fonts.load) { document.fonts.load('700 20px Outfit'); document.fonts.load('400 20px Outfit'); document.fonts.load('600 20px Outfit'); }
  requestAnimationFrame(frame);
})();
