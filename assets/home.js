// kresaz ana sayfa: açılış ekranı, çözülen yazılar, 3D telefon şeridi,
// imleci izleyen ışık, saat ve şifreli kart. Metinler sayfadaki
// window.KZ nesnesinden gelir (TR/EN).
(function () {
  'use strict';
  var KZ = window.KZ || {};
  var GLYPHS = '#$%&*+=<>/[]{}01ABXZ';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function rnd() { return GLYPHS[Math.floor(Math.random() * GLYPHS.length)]; }
  function scramble(target, p) {
    if (p >= 1) return target;
    if (p < 0) return '';
    var shown = Math.floor(target.length * p);
    var out = target.slice(0, shown);
    for (var i = shown; i < target.length; i++) out += target[i] === ' ' ? ' ' : rnd();
    return out;
  }
  function store(key, val) {
    try {
      if (val === undefined) return window.sessionStorage.getItem(key);
      window.sessionStorage.setItem(key, val);
    } catch (e) { return null; }
    return null;
  }

  // ---------------------------------------------------------------- saat
  var clockEl = $('[data-clock]');
  function tickClock() {
    if (!clockEl) return;
    try {
      clockEl.textContent = new Date().toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour12: false });
    } catch (e) {
      clockEl.textContent = new Date().toTimeString().slice(0, 8);
    }
  }
  tickClock();
  setInterval(tickClock, 1000);

  // ------------------------------------------------------- çözülen yazılar
  // Her öğe: { el, text, start (ms), dur (ms) }
  var jobs = [];
  function decode(el, text, delay, dur) {
    if (!el) return;
    if (reduced) { el.textContent = text; return; }
    jobs.push({ el: el, text: text, start: performance.now() + (delay || 0), dur: dur || 1000 });
  }
  function runJobs(now) {
    for (var i = jobs.length - 1; i >= 0; i--) {
      var j = jobs[i];
      var p = (now - j.start) / j.dur;
      j.el.textContent = scramble(j.text, p);
      if (p >= 1) jobs.splice(i, 1);
    }
  }

  // ---------------------------------------------------------- şifreli kart
  var secretEl = $('[data-secret]');
  var lastSecret = 0;
  function runSecret(now) {
    if (!secretEl || reduced || now - lastSecret < 110) return;
    lastSecret = now;
    var s = '';
    for (var i = 0; i < 8; i++) s += rnd();
    secretEl.textContent = s;
  }

  function frame(now) {
    runJobs(now);
    runSecret(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // --------------------------------------------------------- telefon şeridi
  var flow = $('[data-flow]');
  var phones = $all('[data-phone]');
  var rows = $all('[data-row]');
  var captionEl = $('[data-caption]');
  var slides = KZ.slides || [];
  var idx = 0;
  var pauseUntil = 0;

  function layout() {
    var n = phones.length;
    phones.forEach(function (ph, i) {
      var d = ((i - idx) % n + n) % n;
      if (d > n / 2) d -= n;
      var ad = Math.abs(d);
      var visible = ad <= 1;
      ph.style.transform = 'translateX(calc(-50% + ' + (d * 64) + '%)) translateZ(' + (-ad * 260) + 'px) rotateY(' + (d * -32) + 'deg) scale(' + (ad === 0 ? 1 : 0.86) + ')';
      ph.style.opacity = visible ? '1' : '0';
      ph.style.zIndex = String(10 - ad);
      ph.style.pointerEvents = visible ? 'auto' : 'none';
      ph.style.boxShadow = ad === 0
        ? '0 0 0 1px rgba(255,255,255,.18), 0 40px 90px rgba(20,0,60,.7), 0 0 120px rgba(196,169,255,.45)'
        : '0 30px 60px rgba(10,0,30,.6)';
      ph.tabIndex = visible ? 0 : -1;
      ph.setAttribute('aria-hidden', visible ? 'false' : 'true');
      var shade = $('.shade', ph);
      if (shade) shade.style.opacity = ad === 0 ? '0' : '0.55';
    });
    rows.forEach(function (r, i) { r.setAttribute('aria-current', i === idx ? 'true' : 'false'); });
    if (captionEl && slides[idx]) decode(captionEl, slides[idx].caption, 0, 700);
  }
  function go(i, manual) {
    var n = phones.length;
    if (!n) return;
    idx = ((i % n) + n) % n;
    if (manual) pauseUntil = Date.now() + 7000;
    layout();
  }

  if (flow && phones.length) {
    phones.forEach(function (ph, i) {
      ph.addEventListener('click', function () {
        if (dragged) { dragged = false; return; }
        go(i, true);
      });
    });
    rows.forEach(function (r, i) { r.addEventListener('click', function () { go(i, true); }); });

    var downX = null;
    var dragged = false;
    flow.addEventListener('pointerdown', function (e) { downX = e.clientX; dragged = false; });
    flow.addEventListener('pointerup', function (e) {
      if (downX === null) return;
      var dx = e.clientX - downX;
      downX = null;
      if (Math.abs(dx) > 40) {
        dragged = true;
        go(idx + (dx < 0 ? 1 : -1), true);
        setTimeout(function () { dragged = false; }, 60);
      }
    });
    flow.addEventListener('pointercancel', function () { downX = null; });
    flow.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { go(idx + 1, true); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { go(idx - 1, true); e.preventDefault(); }
    });

    layout();
    if (!reduced) {
      setInterval(function () {
        if (!entered || Date.now() < pauseUntil || document.hidden) return;
        go(idx + 1, false);
      }, 3400);
    }
  }

  // ------------------------------------------------------- imleç ışığı
  var page = $('[data-page]');
  var glow = $('[data-glow]');
  if (page && glow && !reduced && window.matchMedia('(pointer: fine)').matches) {
    var raf = 0, gx = 0, gy = 0;
    page.addEventListener('mousemove', function (e) {
      var r = page.getBoundingClientRect();
      gx = e.clientX - r.left;
      gy = e.clientY - r.top;
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        glow.style.left = gx + 'px';
        glow.style.top = gy + 'px';
        glow.style.opacity = '1';
      });
    });
    page.addEventListener('mouseleave', function () { glow.style.opacity = '0'; });
  }

  // ------------------------------------------------------- açılış ekranı
  var entered = false;
  var intro = $('[data-intro]');
  function startHero() {
    var lines = KZ.lines || [];
    decode($('[data-line1]'), lines[0] || '', 300, 1100);
    decode($('[data-line2]'), lines[1] || '', 800, 1100);
    if (captionEl && slides[idx]) decode(captionEl, slides[idx].caption, 900, 700);
  }
  function enter() {
    if (entered) return;
    entered = true;
    store('kz-entered', '1');
    if (intro) {
      intro.classList.add('gone');
      setTimeout(function () { intro.hidden = true; }, 700);
    }
    document.body.style.overflow = '';
    var main = $('#icerik');
    if (main) main.focus({ preventScroll: true });
    startHero();
  }

  if (intro && !reduced && store('kz-entered') !== '1') {
    document.body.style.overflow = 'hidden';
    var t0 = performance.now();
    var pctEl = $('[data-pct]', intro);
    (function pct(now) {
      var p = Math.min(100, Math.floor(((now - t0) / 1400) * 100));
      if (pctEl) pctEl.textContent = p + '%';
      if (p < 100 && !entered) requestAnimationFrame(pct);
    })(t0);
    var il = KZ.intro || [];
    decode($('[data-intro1]', intro), il[0] || '', 300, 900);
    decode($('[data-intro2]', intro), il[1] || '', 840, 900);
    decode($('[data-intro3]', intro), il[2] || '', 1470, 900);
    var btn = $('[data-enter]', intro);
    if (btn) {
      btn.addEventListener('click', enter);
      setTimeout(function () { btn.focus(); }, 50);
    }
    intro.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') enter();
    });
  } else {
    if (intro) intro.hidden = true;
    entered = true;
    startHero();
  }
})();
