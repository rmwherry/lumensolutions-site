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
    document.querySelectorAll('[data-sorter]').forEach(initSorter);
    document.querySelectorAll('[data-tabs]').forEach(function (el) {
      var tabs = [].slice.call(el.querySelectorAll('[role="tab"]'));
      function pick(t, focus) {
        tabs.forEach(function (x) {
          var on = x === t;
          x.setAttribute('aria-selected', on ? 'true' : 'false'); x.tabIndex = on ? 0 : -1;
          document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
        });
        if (focus) t.focus();
      }
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { pick(t); });
        t.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') pick(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length], true);
        });
      });
    });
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
      fetch('/api/handbook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q }) })
        .then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); })
        .then(function (d) {
          show(d.answer || 'The demo could not answer just now.', d.section, d.quote);
          try { sessionStorage.setItem('lumen-handbook-asked', String(used + 1)); } catch (err) {}
        })
        .catch(function () { note('The demo could not reach the assistant just now. The sample questions above still work.'); })
        .then(function () { busy = false; btn.disabled = false; });
    });
  }

  // ── Demo: the inbox sorter ──
  // Invented inbox. Plain word matching, all in the browser. Nothing is sent anywhere.
  var SORT_RULES = [
    { id: 'bills', name: 'Bills', words: 'invoice, payment due, past due',
      plan: 'Move to the Bills folder and draft a forward to Finance.', done: 'Moved to Bills. Forward to Finance saved as a draft.',
      draft: 'To Finance: "Forwarding this bill for payment. Please confirm when it is scheduled."' },
    { id: 'deadlines', name: 'Deadlines', words: 'report due, deadline, due by',
      plan: 'Flag as urgent and add the date to the deadline list.', done: 'Flagged. Date added to the deadline list.' },
    { id: 'optout', name: 'Mailing list requests', words: 'remove me, unsubscribe, stop emailing',
      plan: 'Draft a reply to the sender and a note to Development, who make the change.', done: 'Two drafts saved: a reply to the sender and a note to Development.',
      draft: 'To the sender: "Thank you for letting us know. We have passed your request to our Development office, and they will confirm when it is done."' },
    { id: 'volunteers', name: 'Volunteer offers', words: 'volunteer, sign up',
      plan: 'Draft the standard welcome reply with the volunteer form.', done: 'Welcome reply saved as a draft.',
      draft: 'To the sender: "Thank you for offering to help. The volunteer form is attached, and our coordinator will be in touch within the week."' },
    { id: 'suspicious', name: 'Suspicious', words: 'verify your account, password, gift card',
      plan: 'Warn you. Propose nothing else.', done: 'Marked as suspicious. Left unopened in the inbox.' }
  ];
  var SORT_MAIL = [
    { from: 'Northside Print Shop', subj: 'Invoice 2291 for the spring mailers', body: 'Attached is invoice 2291 for $684. Payment due April 15.' },
    { from: 'Tri-County Family Foundation', subj: 'Reminder: annual report due March 31', body: 'Your grant report is due March 31. Please upload it through the portal.' },
    { from: 'Pat Hollis', subj: 'Mailing list', body: 'Please remove me from your mailing list. We have moved out of state.' },
    { from: 'Jordan Reyes', subj: 'Helping at the spring fundraiser', body: 'I would like to volunteer on May 16. How do I sign up?' },
    { from: 'IT Support Desk', subj: 'Action required today', body: 'Your mailbox is full. Verify your account password within 24 hours to avoid losing email.' },
    { from: 'Ellen Park, Board Chair', subj: 'Caterer invoice and the grant deadline', body: 'Can we talk through the caterer invoice before the deadline? Call me when you can.', guard: true },
    { from: 'County Community Fund', subj: 'Application fee', body: 'An invoice for the $50 application fee is attached. The application deadline is Friday.' },
    { from: 'Dana Whitfield', subj: 'Thursday', body: 'Are we still on for lunch Thursday? I can book the table.' }
  ];
  function initSorter(el) {
    var rulesBox = el.querySelector('.rules'), list = el.querySelector('.mail'), tally = el.querySelector('.tally');
    var run = el.querySelector('[data-run]'), reset = el.querySelector('[data-reset]');
    var START = tally.textContent, counts;

    SORT_RULES.forEach(function (r) {
      var d = document.createElement('div'); d.className = 'rule';
      var l = document.createElement('label'); l.textContent = r.name + ': ' + r.plan; l.setAttribute('for', 'rule-' + r.id);
      var i = document.createElement('input'); i.type = 'text'; i.id = 'rule-' + r.id; i.value = r.words; i.maxLength = 120; i.autocomplete = 'off';
      d.appendChild(l); d.appendChild(i); rulesBox.appendChild(d); r.input = i;
    });

    function esc(t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    function words(r) { return r.input.value.split(',').map(function (w) { return w.trim().toLowerCase(); }).filter(function (w) { return w.length > 1; }); }
    function fill(node, text, terms) {   // text with matched words highlighted, built without innerHTML
      node.textContent = '';
      if (!terms.length) { node.textContent = text; return; }
      var re = new RegExp('(' + terms.map(esc).join('|') + ')', 'gi'), last = 0, m;
      while ((m = re.exec(text))) {
        if (m.index > last) node.appendChild(document.createTextNode(text.slice(last, m.index)));
        var k = document.createElement('mark'); k.textContent = m[0]; node.appendChild(k);
        last = m.index + m[0].length; if (!m[0].length) re.lastIndex++;
      }
      node.appendChild(document.createTextNode(text.slice(last)));
    }
    function el2(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
    function report() {
      tally.textContent = counts.waiting ? counts.waiting + ' proposal' + (counts.waiting > 1 ? 's' : '') + ' waiting for you. ' + counts.left + ' left alone.'
        : counts.approved + ' approved, ' + counts.skipped + ' skipped, ' + counts.left + ' left alone. Emails sent: 0. Emails deleted: 0.';
    }
    function draw(sorted) {
      list.textContent = '';
      counts = { waiting: 0, approved: 0, skipped: 0, left: 0 };
      SORT_MAIL.forEach(function (m) {
        var li = el2('li'), text = (m.subj + ' ' + m.body).toLowerCase(), hits = [], terms = [];
        if (sorted) SORT_RULES.forEach(function (r) {
          var w = words(r).filter(function (x) { return text.indexOf(x) !== -1; });
          if (w.length) { hits.push(r); terms = terms.concat(w); }
        });
        li.appendChild(el2('div', 'from', m.from));
        var sj = el2('div', 'subj'), bd = el2('div', 'body');
        fill(sj, m.subj, terms); fill(bd, m.body, terms);
        li.appendChild(sj); li.appendChild(bd);
        if (sorted) {
          var plan = el2('div', 'plan'), act = null, label, note;
          var sus = hits.filter(function (r) { return r.id === 'suspicious'; })[0];
          if (m.guard) { label = 'Protected sender. '; note = 'Left in the inbox, untouched, whatever words it contains.'; li.className = 'is-alone'; counts.left++; }
          else if (sus) { label = 'Suspicious. '; note = 'Do not click its links. The sorter proposes nothing else for this one.'; act = sus; }
          else if (hits.length > 1) { label = 'Two rules match (' + hits.map(function (r) { return r.name; }).join(' and ') + '). '; note = 'The sorter will not choose. Left in the inbox for you to decide.'; li.className = 'is-alone'; counts.left++; }
          else if (hits.length === 1) { label = hits[0].name + '. '; note = hits[0].plan; act = hits[0]; }
          else { label = 'No rule matches. '; note = 'Left alone.'; li.className = 'is-alone'; counts.left++; }
          plan.appendChild(el2('b', null, label)); plan.appendChild(document.createTextNode(note));
          if (act) {
            counts.waiting++;
            if (act.draft) plan.appendChild(el2('div', 'draft', 'Draft, not sent. ' + act.draft));
            var row = el2('div', 'row'), ok = el2('button', null, act.id === 'suspicious' ? 'Mark it' : 'Approve'), no = el2('button', 'skip', 'Skip');
            ok.type = no.type = 'button';
            ok.addEventListener('click', function () { row.remove(); plan.appendChild(el2('div', 'done', act.done)); counts.waiting--; counts.approved++; report(); });
            no.addEventListener('click', function () { row.remove(); plan.appendChild(el2('div', 'done', 'Skipped. Nothing changed.')); li.className = 'is-skipped'; counts.waiting--; counts.skipped++; report(); });
            row.appendChild(ok); row.appendChild(no); plan.appendChild(row);
          }
          li.appendChild(plan);
        }
        list.appendChild(li);
      });
      if (sorted) report(); else tally.textContent = START;
    }
    run.addEventListener('click', function () { draw(true); run.textContent = 'Run it again'; reset.hidden = false; });
    reset.addEventListener('click', function () {
      SORT_RULES.forEach(function (r) { r.input.value = r.words; });
      draw(false); run.textContent = 'Run the sorter'; reset.hidden = true;
    });
    draw(false);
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
  // Two questions for each service. A low score in one area points to that service;
  // low scores in two or more point to the Readiness Review.
  var AREAS = [
    { keys: ['ai1', 'ai2'], name: 'AI training, rollout and office hours', href: 'services.html#adopt',
      gap: 'AI: your staff are likely using AI already, without an approved tool, a written policy or training.',
      fix: 'We set up one approved AI assistant, write a policy your staff will read, and train everyone to use it safely.',
      ok: 'AI: you have an approved tool and a policy in place.' },
    { keys: ['auto1', 'auto2'], name: 'Automation, assistants, reporting and dashboards', href: 'services.html#automate',
      gap: 'Manual work: staff hours are going into retyping and reports that a small tool could handle.',
      fix: 'We build a small tool that does the repeated work for you, starting with the task that costs the most time.',
      ok: 'Manual work: your systems and reports mostly run themselves.' },
    { keys: ['lead1', 'lead2'], name: 'Project and analytics leadership', href: 'services.html#deliver',
      gap: 'Projects and numbers: a project needs someone to run it, or leadership needs numbers it can trust.',
      fix: 'We run the project from kickoff to handoff, or sort out the numbers so leadership sees one trusted version.',
      ok: 'Projects and numbers: your projects finish, and your numbers are trusted.' }
  ];
  function initCheck(form) {
    var out = document.getElementById('check-result');
    function add(tag, text, cls) {
      var el = document.createElement(tag); el.textContent = text; if (cls) el.className = cls;
      out.appendChild(el); return el;
    }
    function link(text, href, cls) { var a = add('a', text, cls); a.href = href; return a; }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var missing = false, weak = [];
      AREAS.forEach(function (area) {
        var score = 0;
        area.keys.forEach(function (k) {
          var c = form.querySelector('input[name="' + k + '"]:checked');
          if (!c) { missing = true; return; }
          score += parseInt(c.value, 10);
        });
        if (score <= 2) weak.push(area);
      });
      out.hidden = false; out.textContent = '';
      if (missing) {
        add('h2', 'Answer all six questions');
        add('p', 'One or more questions has no answer selected. Choose the closest option for each, then select "Show my result" again.');
        out.focus(); return;
      }
      if (weak.length === 0) {
        add('h2', 'You’re in good shape');
        add('p', 'The basics are covered in all three areas. If there is still one thing you want off your plate, tell us about it.');
      } else if (weak.length === 1) {
        add('h2', 'Your first step: ' + weak[0].name);
        add('p', weak[0].fix);
      } else {
        add('h2', 'Your first step: a Readiness Review');
        add('p', 'More than one area needs attention, so the order matters. A Readiness Review looks at all of it in about two weeks and gives you a written plan. It is a fixed fee, from $2,100.');
      }
      var ul = document.createElement('ul');
      AREAS.forEach(function (area) {
        var li = document.createElement('li');
        li.textContent = weak.indexOf(area) > -1 ? area.gap : area.ok;
        ul.appendChild(li);
      });
      out.appendChild(ul);
      var row = add('div', '', 'actions');
      function btn(text, href, quiet) {
        var a = document.createElement('a'); a.className = quiet ? 'btn quiet' : 'btn'; a.href = href; a.textContent = text; row.appendChild(a);
      }
      if (weak.length === 0) btn('Contact us', 'contact.html');
      else if (weak.length === 1) { btn('See what’s included', weak[0].href); btn('Ask us about it', 'contact.html', true); }
      else { btn('See the Readiness Review', 'services.html#first-step'); btn('Read a sample report', 'sample-readiness-review.html', true); }
      var s = add('p', 'Your answers stayed in your browser. Nothing was sent or saved.', 'small');
      s.style.marginTop = '14px';
      out.focus();
    });
  }
})();
