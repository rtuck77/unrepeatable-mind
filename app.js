// The Unrepeatable Mind — client-side only. No network requests, no cookies, no analytics.
(function () {
  'use strict';
  var C = window.UM_CONFIG || {};
  var store = {
    get: function (k) { try { return localStorage.getItem('um:' + k) || ''; } catch (e) { return ''; } },
    set: function (k, v) { try { localStorage.setItem('um:' + k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem('um:' + k); } catch (e) {} }
  };
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200);
  }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { toast('Copied'); }, function () { fallback(text); });
    }
    fallback(text);
  }
  function fallback(text) {
    var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Copied'); } catch (e) { prompt('Copy this:', text); }
    ta.remove();
  }

  // Config-driven links (one place to change outward URLs)
  document.querySelectorAll('[data-config-href]').forEach(function (a) {
    var v = C[a.getAttribute('data-config-href')]; if (v) { a.href = v; a.hidden = false; }
  });
  document.querySelectorAll('[data-mailto]').forEach(function (a) {
    if (C.CONTACT_EMAIL) a.href = 'mailto:' + C.CONTACT_EMAIL + '?subject=' + encodeURIComponent(a.getAttribute('data-mailto'));
  });

  // Copy-link buttons on excerpts
  document.querySelectorAll('[data-copylink]').forEach(function (b) {
    b.addEventListener('click', function () {
      var u = location.href.split('#')[0] + '#' + b.getAttribute('data-copylink');
      copy(u);
    });
  });

  // Random alternatives for Lab 01 (prompts, not predictions)
  var RANDOM = [
    'You made the same decision, but one year later.',
    'Someone else made the decision for you.',
    'You chose the option you dismissed fastest.',
    'Nothing outwardly changed, but one conversation went differently.',
    'You postponed the decision indefinitely.',
    'You chose the more cautious option.',
    'You chose the less cautious option.',
    'The decision was made in another city.',
    'You told no one about the decision.',
    'The decision turned out to matter less than you thought.'
  ];

  // Wizards
  document.querySelectorAll('form.wizard').forEach(function (form) {
    var lab = form.getAttribute('data-lab');
    var steps = Array.prototype.slice.call(form.querySelectorAll('.step'));
    var i = 0;
    var prev = form.querySelector('[data-action=prev]'), next = form.querySelector('[data-action=next]');
    var progress = form.querySelector('.progress');
    var fields = form.querySelectorAll('[data-store]');
    fields.forEach(function (f) {
      f.value = store.get(f.getAttribute('data-store'));
      f.addEventListener('input', function () { store.set(f.getAttribute('data-store'), f.value); });
    });
    var rnd = form.querySelector('.random');
    function draw() {
      var v = RANDOM[Math.floor(Math.random() * RANDOM.length)];
      rnd.textContent = 'The archive opens: \u201c' + v + '\u201d';
      store.set(lab + '-random', v);
    }
    if (rnd) {
      var saved = store.get(lab + '-random');
      if (saved) rnd.textContent = 'The archive opens: \u201c' + saved + '\u201d'; else draw();
      form.querySelector('[data-action=draw]').addEventListener('click', draw);
    }
    function notes() {
      var out = [];
      steps.forEach(function (s) {
        if (s.classList.contains('summary')) return;
        var title = s.querySelector('legend').textContent;
        var vals = [];
        s.querySelectorAll('[data-store]').forEach(function (f) {
          var lbl = f.closest('label');
          var v = f.value.trim();
          if (v) vals.push((lbl ? lbl.firstChild.textContent.trim() + ': ' : '') + v);
        });
        if (lab === 'lab1' && s.querySelector('.random') && store.get('lab1-random')) vals.unshift('Drawn: ' + store.get('lab1-random'));
        out.push({ title: title, text: vals.join('\n') || '\u2014' });
      });
      return out;
    }
    function render() {
      steps.forEach(function (s, k) { s.hidden = k !== i; });
      prev.disabled = i === 0;
      next.hidden = i === steps.length - 1;
      progress.textContent = (i + 1) + ' / ' + steps.length;
      var s = steps[i];
      if (s.classList.contains('summary')) {
        var box = s.querySelector('.out'); box.innerHTML = '';
        notes().forEach(function (n) {
          var h = document.createElement('h3'); h.textContent = n.title;
          var p = document.createElement('p'); p.textContent = n.text;
          box.appendChild(h); box.appendChild(p);
        });
      }
    }
    prev.addEventListener('click', function () { if (i > 0) { i--; render(); } });
    next.addEventListener('click', function () { if (i < steps.length - 1) { i++; render(); var f = steps[i].querySelector('textarea,input'); if (f) f.focus(); } });
    form.querySelector('[data-action=copy]').addEventListener('click', function () {
      copy(notes().map(function (n) { return n.title + '\n' + n.text; }).join('\n\n'));
    });
    form.querySelector('[data-action=clear]').addEventListener('click', function () {
      if (!confirm('Erase what you wrote in this exercise from this browser?')) return;
      fields.forEach(function (f) { f.value = ''; store.del(f.getAttribute('data-store')); });
      store.del(lab + '-random'); if (rnd) draw();
      i = 0; render();
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    render();
  });

  // Local hash verification (file never leaves the browser)
  var inp = document.getElementById('verify');
  if (inp) inp.addEventListener('change', function () {
    var out = document.getElementById('verify-out'), f = inp.files[0]; if (!f) return;
    if (!(window.crypto && crypto.subtle)) { out.textContent = 'Your browser cannot compute SHA-256 here; use the command above.'; return; }
    out.textContent = 'Computing\u2026';
    f.arrayBuffer().then(function (b) { return crypto.subtle.digest('SHA-256', b); }).then(function (d) {
      var h = Array.prototype.map.call(new Uint8Array(d), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      out.textContent = (h === C.PDF_SHA256 ? 'Match \u2014 this is the published edition. ' : 'No match \u2014 this file differs from the published edition. ') + 'SHA-256: ' + h;
    });
  });
})();
