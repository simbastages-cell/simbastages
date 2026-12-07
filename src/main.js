/* Progressive enhancement only: every link and button works without this file.
   1. Performance language filter (URL ?filter=et|fi|en, live announcement)
   2. Hero language shortcuts jump to the filtered list
   3. Past performances are labelled and lose their ticket button
   4. Switching language keeps your place on the page */
(function () {
  'use strict';
  var d = document;
  var KEY_POS = 'abcbook:pos';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function store(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function headerH() { var h = d.getElementById('site-header'); return h ? h.offsetHeight : 0; }

  /* ---------- 1. filter ---------- */
  var radios = Array.prototype.slice.call(d.querySelectorAll('input[name="perf-filter"]'));
  var groups = Array.prototype.slice.call(d.querySelectorAll('.perf-group'));
  var status = d.getElementById('filter-status');
  var msg = {};
  try { msg = JSON.parse(status.getAttribute('data-msg')); } catch (e) {}
  var valid = { all: 1, et: 1, fi: 1, en: 1 };

  function current() {
    for (var i = 0; i < radios.length; i++) if (radios[i].checked) return radios[i].value;
    return 'all';
  }

  function applyFilter(value, opts) {
    opts = opts || {};
    if (!valid[value]) value = 'all';
    radios.forEach(function (r) { r.checked = r.value === value; });
    groups.forEach(function (g) { g.hidden = value !== 'all' && g.getAttribute('data-lang') !== value; });
    if (opts.announce && status && msg.all) {
      var text = value === 'all'
        ? msg.all.replace('{n}', msg.total)
        : msg.one.replace('{n}', msg.counts[value]).replace('{lang}', msg.langs[value]);
      status.textContent = '';
      setTimeout(function () { status.textContent = text; }, 60);
    }
    if (opts.updateUrl !== false && window.history && history.replaceState) {
      try {
        var url = new URL(location.href);
        if (value === 'all') url.searchParams.delete('filter'); else url.searchParams.set('filter', value);
        history.replaceState(history.state, '', url.pathname + url.search + url.hash);
      } catch (e) {}
    }
  }

  radios.forEach(function (r) {
    r.addEventListener('change', function () { applyFilter(r.value, { announce: true }); });
  });

  /* ---------- 2. hero shortcuts ---------- */
  Array.prototype.forEach.call(d.querySelectorAll('a[data-filter]'), function (a) {
    a.addEventListener('click', function (e) {
      var value = a.getAttribute('data-filter');
      var target = d.getElementById('perf-' + value);
      if (!target) return;
      e.preventDefault();
      applyFilter(value, { announce: false });
      var tickets = d.getElementById('tickets');
      (tickets || target).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      target.focus({ preventScroll: true });
    });
  });

  /* ---------- 3. past performances ---------- */
  var now = Date.now();
  Array.prototype.forEach.call(d.querySelectorAll('.perf[data-end]'), function (li) {
    var end = Date.parse(li.getAttribute('data-end'));
    if (!isNaN(end) && end < now) {
      li.classList.add('is-past');
      var past = li.querySelector('.perf__past');
      if (past) past.hidden = false;
    }
  });

  /* ---------- 4. keep position when switching language ---------- */
  var sectionIds = ['top', 'tickets', 'about', 'background', 'team', 'info', 'footer'];
  var sections = sectionIds.map(function (id) { return d.getElementById(id); }).filter(Boolean);

  function position() {
    var line = window.scrollY + headerH() + 1;
    var cur = sections[0];
    sections.forEach(function (s) { if (s.getBoundingClientRect().top + window.scrollY <= line) cur = s; });
    var top = cur.getBoundingClientRect().top + window.scrollY;
    var p = cur.offsetHeight ? (line - top) / cur.offsetHeight : 0;
    return { id: cur.id, p: Math.max(0, Math.min(1, p)) };
  }

  var langLinks = Array.prototype.slice.call(d.querySelectorAll('a[data-lang-link]'));
  langLinks.forEach(function (a) { a.setAttribute('data-base', a.getAttribute('href')); });

  function hrefFor(a, pos) {
    var f = current();
    return a.getAttribute('data-base') + (f !== 'all' ? '?filter=' + f : '') + (pos.id && pos.id !== 'top' ? '#' + pos.id : '');
  }
  function refreshLangHrefs() {
    var pos = position();
    langLinks.forEach(function (a) { a.setAttribute('href', hrefFor(a, pos)); });
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; refreshLangHrefs(); });
  }, { passive: true });
  radios.forEach(function (r) { r.addEventListener('change', refreshLangHrefs); });

  langLinks.forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var pos = position();
      a.setAttribute('href', hrefFor(a, pos));
      store(KEY_POS, JSON.stringify({ id: pos.id, p: pos.p, t: Date.now() }));
    });
  });

  /* ---------- initial state ---------- */
  var params = new URLSearchParams(location.search);
  var initial = params.get('filter');
  applyFilter(initial && valid[initial] ? initial : current(), { updateUrl: false });

  var saved = null;
  try { saved = JSON.parse(read(KEY_POS)); } catch (e) {}
  store(KEY_POS, null);
  if (saved && saved.id && Date.now() - saved.t < 30000) {
    var el = d.getElementById(saved.id);
    if (el) {
      var restore = function () {
        var top = el.getBoundingClientRect().top + window.scrollY;
        var y = top + saved.p * el.offsetHeight - headerH() - 1;
        window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
      };
      var userMoved = false;
      var stop = function () { userMoved = true; };
      ['wheel', 'touchstart', 'keydown'].forEach(function (t) { window.addEventListener(t, stop, { once: true, passive: true }); });
      requestAnimationFrame(restore);
      // fonts can change text height slightly; correct once they are in
      if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { if (!userMoved) restore(); });
    }
  }
  refreshLangHrefs();
})();
