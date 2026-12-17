/* Lumen Solutions LLC — shared script: theme, menu, and the on-page demos.
   Nothing on this site's demos is sent anywhere; they run in the browser. */

(function () {
  var root = document.documentElement;

  // ── Theme: light by default, remembered per browser ──
  function label() {
    var b = document.getElementById('theme-toggle');
    if (b) b.textContent = root.getAttribute('data-theme') === 'dark' ? 'Light mode' : 'Dark mode';
  }
  if (/[?&]embed=1/.test(location.search)) {
    root.classList.add('embed');
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && window.parent !== window) window.parent.postMessage('lumen-dock-close', location.origin);
    });
  }
  try {
    var saved = localStorage.getItem('lumen-theme');
    if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);
  } catch (e) {}
  document.addEventListener('DOMContentLoaded', function () {
    label();
    var t = document.getElementById('theme-toggle');
    if (t) t.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('lumen-theme', next); } catch (e) {}
      label();
      var f = document.querySelector('.dock iframe');
      try { if (f && f.contentDocument) f.contentDocument.documentElement.setAttribute('data-theme', next); } catch (e) {}
    });

    // ── Small-screen menu ──
    var m = document.getElementById('menu-btn'), links = document.getElementById('nav-links');
    if (m && links) m.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      m.setAttribute('aria-expanded', open ? 'true' : 'false');
      m.textContent = open ? 'Close' : 'Menu';
    });

    initDock();
    document.querySelectorAll('[data-handbook-demo]').forEach(initHandbook);
    document.querySelectorAll('[data-lesson]').forEach(initLesson);
    var check = document.getElementById('readiness-check');
    if (check) initCheck(check);
  });

  // ── Dock: chat and message panel, on every page ──
  // Any element with data-dock="chat" or "message" opens the panel. Without the dock
  // (or without JavaScript) those links simply go to the chat or contact page.
  function initDock() {
    var dock = document.getElementById('dock');
    if (!dock) return;
    var panel = document.getElementById('dock-panel'), title = document.getElementById('dock-title');
    var buttons = dock.querySelectorAll('.dock-btn'), current = null, opener = null;
    function close() {
      panel.hidden = true; current = null;
      buttons.forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
      if (opener && opener.focus) opener.focus();
    }
    function open(view, from) {
      var v = panel.querySelector('[data-view="' + view + '"]');
      if (!v) return false;
      if (current === view) { close(); return true; }
      panel.querySelectorAll('.dock-view').forEach(function (x) { x.hidden = x !== v; });
      title.textContent = v.getAttribute('data-title');
      var frame = v.querySelector('iframe');
      if (frame && !frame.getAttribute('src')) frame.setAttribute('src', frame.getAttribute('data-src'));
      panel.hidden = false; current = view; opener = from;
      buttons.forEach(function (b) { b.setAttribute('aria-expanded', b.getAttribute('data-dock') === view ? 'true' : 'false'); });
      var first = v.querySelector('input:not([type="hidden"]):not([tabindex="-1"]), textarea');
      (first || frame || panel).focus();
      return true;
    }
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-dock]') : null;
      if (t && open(t.getAttribute('data-dock'), t)) e.preventDefault();
    });
    document.getElementById('dock-close').addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && current) close(); });
    // Escape pressed inside the chat frame arrives here as a message.
    window.addEventListener('message', function (e) {
      if (e.origin === location.origin && e.data === 'lumen-dock-close' && current) close();
    });
  }

  // ── Demo: Ask the handbook ──
  // Sample organization and handbook are invented. The sample questions answer
  // instantly from prepared text; a typed question goes to the live assistant.
  var HANDBOOK = [
    { q: 'How much notice do I need to give for vacation?',
      a: 'Two weeks for any time off of three days or more. Shorter absences need two working days. Enter the request in the HR system and your supervisor approves it there.',
      s: 'Section 4.2, Paid time off',
      x: '"Requests for three or more consecutive days must be submitted at least two weeks in advance. Requests for one or two days require two working days’ notice."' },
    { q: 'Can I paste client information into an AI tool?',
      a: 'Only into the organization’s approved AI workspace, and only what the task needs. Never put client names, health details or financial details into a personal AI account.',
      s: 'Section 7.6, Use of AI tools',
      x: '"Staff may use the approved AI workspace for client-related work. Client-identifying information must not be entered into any personal or unapproved AI service."' },
    { q: 'What is the mileage reimbursement rate?',
      a: 'The handbook doesn’t give a number. It says mileage is paid at the current IRS rate, and that Finance posts the figure each January. Ask Finance for this year’s rate.',
      s: 'Section 6.2, Travel and mileage',
      x: '"Business mileage in a personal vehicle is reimbursed at the IRS standard rate in effect on the date of travel."' },
    { q: 'A donor asked to be taken off the mailing list. What do I do?',
      a: 'Forward the request to the Development office within two business days. Don’t change the donor record yourself. Development makes the change and confirms it with the donor.',
      s: 'Section 9.1, Donor requests',
      x: '"Requests to change contact preferences are forwarded to Development within two business days. Only Development staff edit donor records."' },
    { q: 'Can I use my personal phone for work email?',
      a: 'Yes, if the phone has a passcode and you use the organization’s email app. Don’t save client records to the phone, and report a lost phone to IT within 24 hours.',
      s: 'Section 7.3, Personal devices',
      x: '"Personal phones may access work email through the approved app when protected by a passcode. Loss or theft must be reported to IT within 24 hours."' }
  ];

  function initHandbook(el) {
    var limit = parseInt(el.getAttribute('data-handbook-demo'), 10) || HANDBOOK.length;
    var picks = el.querySelector('.picks'), out = el.querySelector('.answer');
    var form = el.querySelector('.ask'), box = form && form.querySelector('input'), btn = form && form.querySelector('button');
    var MAX = 12, busy = false;

    function show(answer, section, quote) {
      out.textContent = '';
      var p = document.createElement('p'); p.textContent = answer; out.appendChild(p);
      if (section) {
        var s = document.createElement('div'); s.className = 'source';
        var sb = document.createElement('b'); sb.textContent = 'Source: ' + section;
        s.appendChild(sb);
        if (quote) s.appendChild(document.createTextNode('"' + quote.replace(/^"|"$/g, '') + '"'));
        out.appendChild(s);
      }
    }
    function note(text) {
      out.textContent = '';
      var p = document.createElement('p'); p.className = 'empty'; p.textContent = text; out.appendChild(p);
    }
    function unpress() { picks.querySelectorAll('.pick').forEach(function (p) { p.setAttribute('aria-pressed', 'false'); }); }

    HANDBOOK.slice(0, limit).forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pick'; b.textContent = item.q;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () {
        unpress(); b.setAttribute('aria-pressed', 'true');
        show(item.a, item.s, item.x);
      });
      picks.appendChild(b);
    });

    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = box.value.trim();
      if (busy || q.length < 3) return;
      var used = 0;
      try { used = parseInt(sessionStorage.getItem('lumen-handbook-asked'), 10) || 0; } catch (err) {}
      if (used >= MAX) { note('That is the limit for this demo. A version built for you has no limit. The sample questions above still work.'); return; }
      busy = true; btn.disabled = true; unpress();
      note('Looking in the handbook…');
      fetch('/.netlify/functions/handbook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q }) })
        .then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); })
        .then(function (d) {
          show(d.answer || 'The demo could not answer just now.', d.section, d.quote);
          try { sessionStorage.setItem('lumen-handbook-asked', String(used + 1)); } catch (err) {}
        })
        .catch(function () { note('The demo could not reach the assistant just now. The sample questions above still work.'); })
        .then(function () { busy = false; btn.disabled = false; });
    });
  }

  // ── Course lesson: find the three mistakes ──
  function initLesson(el) {
    var claims = [].slice.call(el.querySelectorAll('.claim'));
    var check = el.querySelector('[data-check]'), reset = el.querySelector('[data-reset]'), result = el.querySelector('.result');
    var total = claims.filter(function (c) { return c.getAttribute('data-wrong') === '1'; }).length;
    claims.forEach(function (c) {
      c.addEventListener('click', function () {
        c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        result.textContent = '';
      });
    });
    check.addEventListener('click', function () {
      var picked = claims.filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; });
      if (!picked.length) { result.textContent = 'Select the sentences you would not send, then check.'; return; }
      var hits = 0, extra = 0;
      claims.forEach(function (c) {
        var wrong = c.getAttribute('data-wrong') === '1', on = c.getAttribute('aria-pressed') === 'true';
        var why = c.parentNode.querySelector('.why');
        c.disabled = true;
        why.className = 'why';
        if (wrong) { c.classList.add('is-wrong'); why.classList.add(on ? 'hit' : 'miss'); why.hidden = false; if (on) hits++; }
        else if (on) { why.classList.add('false'); why.hidden = false; extra++; }
      });
      var msg = 'You caught ' + hits + ' of the ' + total + ' mistakes';
      msg += extra ? ', and flagged ' + extra + ' sentence' + (extra > 1 ? 's' : '') + ' that ' + (extra > 1 ? 'were' : 'was') + ' fine.' : '.';
      if (hits === total && !extra) msg += ' That summary was one click from the board\u2019s inbox.';
      result.textContent = msg;
      check.hidden = true; reset.hidden = false;
    });
    reset.addEventListener('click', function () {
      claims.forEach(function (c) {
        c.disabled = false; c.classList.remove('is-wrong'); c.setAttribute('aria-pressed', 'false');
        c.parentNode.querySelector('.why').hidden = true;
      });
      result.textContent = ''; check.hidden = false; reset.hidden = true;
    });
  }

  // ── Demo: two-minute readiness check ──
  var NOTES = {
    owner:   'Name one person who is accountable for IT and AI decisions. Without an owner, vendors set the direction.',
    vendors: 'List every technology vendor with its cost, renewal date and internal owner. You may find one you no longer need.',
    ai:      'Staff are likely already using AI on their own. Pick one approved tool and write a one-page policy before client or donor data ends up somewhere it shouldn’t.',
    reports: 'Pick the one report that costs the most staff time each month and automate that first.',
    access:  'Turn on two-step sign-in for email, and write down who removes access when someone leaves.'
  };
  function initCheck(form) {
    var out = document.getElementById('check-result');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var keys = ['owner', 'vendors', 'ai', 'reports', 'access'], score = 0, todo = [], missing = false;
      keys.forEach(function (k) {
        var c = form.querySelector('input[name="' + k + '"]:checked');
        if (!c) { missing = true; return; }
        var v = parseInt(c.value, 10); score += v;
        if (v < 2) todo.push(NOTES[k]);
      });
      out.hidden = false; out.textContent = '';
      var h = document.createElement('h2'), p = document.createElement('p');
      if (missing) {
        h.textContent = 'Answer all five questions';
        p.textContent = 'One or more questions has no answer selected. Choose the closest option for each, then select "Show my result" again.';
        out.appendChild(h); out.appendChild(p); out.focus(); return;
      }
      if (score >= 8) {
        h.textContent = 'In good shape: ' + score + ' of 10';
        p.textContent = 'The basics are in place. The value for you is in the next layer: rolling AI out properly and automating the work that still eats staff time.';
      } else if (score >= 4) {
        h.textContent = 'Partly there: ' + score + ' of 10';
        p.textContent = 'Some things are handled and some are running on habit. The gaps below are usually quick to close.';
      } else {
        h.textContent = 'A good time to get help: ' + score + ' of 10';
        p.textContent = 'Things work today because people make them work. Nothing here is unusual for a lean organization, and the first fixes are not expensive.';
      }
      out.appendChild(h); out.appendChild(p);
      if (todo.length) {
        var ul = document.createElement('ul');
        todo.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
        out.appendChild(ul);
      }
      var a = document.createElement('a'); a.className = 'btn'; a.href = 'index.html#first-step';
      a.textContent = 'See the Readiness Review';
      var s = document.createElement('p'); s.className = 'small'; s.style.marginTop = '14px';
      s.textContent = 'Your answers stayed in your browser. Nothing was sent or saved.';
      out.appendChild(a); out.appendChild(s);
      out.focus();
    });
  }
})();
