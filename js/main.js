(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Theme ---------- */
  var themeBtn = $('.theme-toggle');
  var themeMeta = $('meta[name="theme-color"]');
  function syncTheme() {
    var dark = root.getAttribute('data-theme') === 'dark';
    themeBtn.setAttribute('aria-pressed', String(dark));
    themeMeta.setAttribute('content', dark ? '#0e1620' : '#f7f5f0');
  }
  themeBtn.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    store.set('theme', next);
    syncTheme();
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
    if (store.get('theme')) return;
    root.setAttribute('data-theme', e.matches ? 'dark' : 'light');
    syncTheme();
  });
  syncTheme();

  /* ---------- Language ---------- */
  var AR = window.I18N_AR || {};
  var langBtn = $('.lang-toggle');
  var textNodes = $$('[data-i18n]');
  var altNodes = $$('[data-i18n-alt]');
  var ariaNodes = $$('[data-i18n-aria]');
  var EN = {
    text: textNodes.map(function (el) { return el.textContent; }),
    alt: altNodes.map(function (el) { return el.getAttribute('alt'); }),
    aria: ariaNodes.map(function (el) { return el.getAttribute('aria-label'); }),
    title: document.title
  };
  var fontsAdded = false;

  function loadArabicFonts() {
    if (fontsAdded) return;
    fontsAdded = true;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600&family=Noto+Naskh+Arabic:wght@400;500;600&display=swap';
    l.onload = function () { if (document.fonts) document.fonts.ready.then(moveIndicator); };
    document.head.appendChild(l);
  }

  function t(key, fallback) { return root.lang === 'ar' && AR[key] != null ? AR[key] : fallback; }

  function applyLang(lang) {
    var ar = lang === 'ar';
    if (ar) loadArabicFonts();
    root.lang = ar ? 'ar' : 'en';
    root.dir = ar ? 'rtl' : 'ltr';
    textNodes.forEach(function (el, i) { el.textContent = t(el.getAttribute('data-i18n'), EN.text[i]); });
    altNodes.forEach(function (el, i) { el.setAttribute('alt', t(el.getAttribute('data-i18n-alt'), EN.alt[i])); });
    ariaNodes.forEach(function (el, i) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'), EN.aria[i])); });
    document.title = ar ? AR._title : EN.title;
    langBtn.textContent = ar ? 'English' : 'العربية';
    langBtn.setAttribute('lang', ar ? 'en' : 'ar');
    langBtn.setAttribute('aria-label', ar ? 'Switch to English' : 'التبديل إلى العربية');
    syncMainShot();
    requestAnimationFrame(function () { moveIndicator(); measure(); });
  }

  langBtn.addEventListener('click', function () {
    var next = root.lang === 'ar' ? 'en' : 'ar';
    store.set('lang', next);
    if (reduceMotion.matches) { applyLang(next); return; }
    root.classList.add('is-switching');
    setTimeout(function () {
      applyLang(next);
      requestAnimationFrame(function () { root.classList.remove('is-switching'); });
    }, 250);
  });

  /* ---------- Mobile menu ---------- */
  var navToggle = $('.nav-toggle');
  var navMenu = $('#nav-menu');
  function setMenu(open) {
    navToggle.setAttribute('aria-expanded', String(open));
    navMenu.classList.toggle('is-open', open);
  }
  navToggle.addEventListener('click', function () { setMenu(navToggle.getAttribute('aria-expanded') !== 'true'); });
  navMenu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && navMenu.classList.contains('is-open')) { setMenu(false); navToggle.focus(); }
  });

  /* ---------- Active section + sliding indicator ---------- */
  var links = $$('.nav-links a');
  var indicator = $('.nav-indicator');
  var current = null;
  function moveIndicator() {
    if (!indicator) return;
    var a = current && links.filter(function (l) { return l.getAttribute('href') === '#' + current; })[0];
    if (!a || !a.offsetWidth) { indicator.style.setProperty('--w', 0); return; }
    indicator.style.setProperty('--x', a.offsetLeft + 'px');
    indicator.style.setProperty('--w', a.offsetWidth);
  }
  function setActive(id) {
    current = id;
    links.forEach(function (a) {
      if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    moveIndicator();
  }
  var sections = $$('main > section[id]');
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target.id === 'hero' ? null : en.target.id); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { spy.observe(s); });
  }
  window.addEventListener('resize', function () { moveIndicator(); measure(); });

  /* ---------- Scroll reveal ---------- */
  var reveals = $$('.reveal');
  if (!('IntersectionObserver' in window) || reduceMotion.matches) {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        var sibs = Array.prototype.filter.call(el.parentElement.children, function (c) { return c.classList.contains('reveal'); });
        var i = sibs.indexOf(el);
        // Stagger items that share a row (grids), cap so late items never lag.
        el.style.transitionDelay = (sibs.length > 2 ? (i % 4) * 90 : i * 80) + 'ms';
        el.classList.add('is-visible');
        ro.unobserve(el);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    reveals.forEach(function (el) { ro.observe(el); });
  }

  /* ---------- Scroll-linked: progress bar, header, timeline, parallax ---------- */
  var header = $('.site-header');
  var bar = $('.progress span');
  var timeline = $('.timeline');
  var tlProgress = $('.tl-progress');
  var tlItems = $$('.tl-item');
  var heroImg = $('.hero-photo img');
  var docH = 0, vh = 0;
  function measure() {
    vh = window.innerHeight;
    docH = document.documentElement.scrollHeight - vh;
    update();
  }
  function update() {
    var y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 8);
    bar.style.setProperty('--p', docH > 0 ? Math.min(1, y / docH) : 0);

    var mark = vh * 0.6;
    if (timeline) {
      var r = timeline.getBoundingClientRect();
      var p = Math.max(0, Math.min(1, (mark - r.top) / r.height));
      tlProgress.style.setProperty('--tp', p.toFixed(4));
      tlItems.forEach(function (it) { it.classList.toggle('is-passed', it.getBoundingClientRect().top < mark); });
    }
    if (heroImg && !reduceMotion.matches && y < vh * 1.2) {
      heroImg.style.setProperty('--py', (y * 0.08).toFixed(1) + 'px');
    }
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(function () { update(); ticking = false; }); }
  }, { passive: true });
  window.addEventListener('load', measure);

  /* ---------- Project gallery ---------- */
  var mainBtn = $('.shot-main');
  var mainImg = mainBtn && $('img', mainBtn);
  var thumbs = $$('.thumb');
  function activeThumb() { return thumbs.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; })[0] || thumbs[0]; }
  function syncMainShot() { if (mainImg) mainImg.alt = $('img', activeThumb()).alt; }
  thumbs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (btn.getAttribute('aria-pressed') === 'true') return;
      thumbs.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      var src = btn.getAttribute('data-src');
      var swap = function () { mainImg.src = src; syncMainShot(); };
      if (reduceMotion.matches) { swap(); return; }
      mainImg.classList.add('is-swapping');
      setTimeout(function () {
        mainImg.onload = function () { mainImg.classList.remove('is-swapping'); mainImg.onload = null; };
        swap();
        if (mainImg.complete) mainImg.classList.remove('is-swapping');
      }, 200);
    });
  });
  syncMainShot();

  /* ---------- Lightbox ---------- */
  var dlg = $('.lightbox');
  if (dlg && mainBtn && typeof dlg.showModal === 'function') {
    var dlgImg = $('img', dlg);
    mainBtn.addEventListener('click', function () {
      dlgImg.src = mainImg.src;
      dlgImg.alt = mainImg.alt;
      dlg.showModal();
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }

  /* ---------- Copy email ---------- */
  var copyBtn = $('.copy-btn');
  var copyStatus = $('.copy-status');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var text = copyBtn.getAttribute('data-copy');
      var done = function () {
        copyStatus.textContent = root.lang === 'ar' ? AR._copied : 'Copied to clipboard';
        clearTimeout(copyBtn._t);
        copyBtn._t = setTimeout(function () { copyStatus.textContent = ''; }, 2500);
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, function () {});
      else {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) {}
        ta.remove();
      }
    });
  }

  /* ---------- Init ---------- */
  if (root.lang === 'ar') applyLang('ar');
  measure();
  if (document.fonts) document.fonts.ready.then(function () { moveIndicator(); measure(); });
  requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('is-ready'); }); });
})();
