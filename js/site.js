/* Brightvane — shared behaviour for every page:
   theme toggle, mobile menu, analytics events, consent notice, contact form. */
(function () {
  'use strict';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---------- Analytics helper (GA4 via gtag, loaded in <head>) ---------- */
  function track(name, params) {
    try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (e) {}
  }
  window.bvTrack = track;

  /* ---------- Theme ---------- */
  var themeMeta = $('meta[name="theme-color"]:not([media])');
  var toggle = $('#themeToggle');
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    if (themeMeta) themeMeta.setAttribute('content', t === 'dark' ? '#0A0D18' : '#F8F8F4');
    if (toggle) toggle.setAttribute('aria-pressed', t === 'dark');
  }
  applyTheme(document.documentElement.dataset.theme || 'light');
  if (toggle) toggle.addEventListener('click', function () {
    var t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(t);
    try { sessionStorage.setItem('bv-theme', t); } catch (e) {}
  });
  // Follow live OS/browser theme changes unless the visitor picked one this visit
  var darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  if (darkMQ) {
    var onScheme = function (e) {
      var picked = null;
      try { picked = sessionStorage.getItem('bv-theme'); } catch (err) {}
      if (!picked) applyTheme(e.matches ? 'dark' : 'light');
    };
    if (darkMQ.addEventListener) darkMQ.addEventListener('change', onScheme);
    else if (darkMQ.addListener) darkMQ.addListener(onScheme);
  }

  /* ---------- Nav ---------- */
  var nav = $('#nav');
  if (nav) {
    var onScroll = function () { nav.classList.toggle('is-scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
  var burger = $('#burger'), mobileMenu = $('#mobileMenu');
  if (burger && mobileMenu) {
    burger.addEventListener('click', function () {
      var open = mobileMenu.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', open);
    });
    $$('a', mobileMenu).forEach(function (a) {
      a.addEventListener('click', function () { mobileMenu.classList.remove('is-open'); burger.setAttribute('aria-expanded', 'false'); });
    });
  }

  /* ---------- Click tracking (delegated) ---------- */
  var PRODUCT_HOSTS = {
    'propclips.live': 'PropClips', 'grovana.tech': 'Grovana', 'recipia.site': 'Recipia',
    'ai.talora.app': 'Talora', 'com.revive.revive': 'Revive'
  };
  function productFromHref(href) {
    for (var k in PRODUCT_HOSTS) if (href.indexOf(k) > -1) return PRODUCT_HOSTS[k];
    return null;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href');
    var where = a.closest('footer') ? 'footer' : a.closest('#scInfo') ? 'showcase' : a.closest('.faq') ? 'faq' : a.closest('header') ? 'nav' : 'page';
    var product = productFromHref(href);
    if (product) { track('product_click', { product_name: product, link_location: where, link_url: a.href }); return; }
    if (href.indexOf('linkedin.com') > -1) { track('linkedin_click', { link_location: where }); return; }
    if (/(^|\/)#contact$/.test(href) || /\/partner\/?$/.test(href)) {
      track('partner_cta_click', { cta_text: (a.textContent || '').trim().slice(0, 60), link_location: where });
    }
  });

  /* ---------- Consent notice ----------
     Google Consent Mode defaults are set in <head>: analytics cookies are denied by
     default for visitors in the EEA, UK and Switzerland, and granted elsewhere.
     Visitors whose time zone is in Europe see this notice; their choice is remembered. */
  var CONSENT_KEY = 'bv-consent';
  function setConsent(v) {
    try { localStorage.setItem(CONSENT_KEY, v); } catch (e) {}
    try { if (typeof window.gtag === 'function') window.gtag('consent', 'update', { analytics_storage: v }); } catch (e) {}
  }
  var stored = null;
  try { stored = localStorage.getItem(CONSENT_KEY); } catch (e) {}
  if (stored === 'granted' || stored === 'denied') {
    try { if (typeof window.gtag === 'function') window.gtag('consent', 'update', { analytics_storage: stored }); } catch (e) {}
  } else {
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    if (/^Europe\//.test(tz) || tz === 'Atlantic/Reykjavik' || tz === 'Atlantic/Canary' || tz === 'Atlantic/Madeira') {
      var bar = document.createElement('div');
      bar.className = 'consent';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Cookie choice');
      bar.innerHTML = '<p>We use Google Analytics cookies to see which pages help visitors. No ads, no selling data. <a href="/privacy/">Privacy</a></p>' +
        '<div class="consent__btns"><button type="button" class="btn btn--sm consent__no">Decline</button><button type="button" class="btn btn--primary btn--sm consent__yes">Accept</button></div>';
      document.body.appendChild(bar);
      requestAnimationFrame(function () { bar.classList.add('is-in'); });
      var close = function (v) { setConsent(v); bar.classList.remove('is-in'); setTimeout(function () { bar.remove(); }, 400); };
      $('.consent__yes', bar).addEventListener('click', function () { close('granted'); });
      $('.consent__no', bar).addEventListener('click', function () { close('denied'); });
    }
  }

  /* ---------- Contact form (FormSubmit → hello@brightvane.org) ---------- */
  var cf = $('#contactForm');
  if (cf) {
    var cfStatus = $('#cfStatus'), cfBtn = $('.cform__send', cf), cfLabel = cfBtn.innerHTML, started = false;
    cf.addEventListener('focusin', function () {
      if (started) return;
      started = true;
      track('form_start', { form_id: 'contact', page_path: location.pathname });
    });
    // "Ask for early access"-style links pre-select the matching topic
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href$="#contact"]');
      if (!a) return;
      var want = /early access/i.test(a.textContent) ? 'Early access' : (a.closest('#scInfo') ? 'One of our products' : null);
      if (want) { var r = $('input[name="topic"][value="' + want + '"]', cf); if (r) r.checked = true; }
    });
    cf.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!cf.checkValidity()) {
        cf.classList.add('was-tried');
        var bad = $(':invalid', cf);
        if (bad) bad.focus();
        cfStatus.textContent = 'Please fill in your name, a valid email and a message.';
        return;
      }
      if (cf.elements._honey.value) return;
      var data = {};
      new FormData(cf).forEach(function (v, k) { data[k] = v; });
      data.page = location.pathname;
      cfBtn.disabled = true; cfBtn.innerHTML = 'Sending…'; cfStatus.textContent = '';
      fetch('https://formsubmit.co/ajax/hello@brightvane.org', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || j.success === false || j.success === 'false') throw new Error(j.message || 'Send failed');
        });
      }).then(function () {
        track('generate_lead', { form_id: 'contact', topic: data.topic || '', page_path: location.pathname });
        cf.reset(); cf.classList.remove('was-tried'); cf.classList.add('is-sent');
        cfBtn.innerHTML = 'Sent ✓';
        cfStatus.textContent = "Thanks, we've got your message and will reply soon.";
        setTimeout(function () { cf.classList.remove('is-sent'); cfBtn.innerHTML = cfLabel; cfBtn.disabled = false; }, 6000);
      }).catch(function () {
        track('form_error', { form_id: 'contact' });
        cfBtn.disabled = false; cfBtn.innerHTML = cfLabel;
        var body = encodeURIComponent((data.message || '') + '\n\n' + (data.name || ''));
        cfStatus.innerHTML = 'That didn’t go through. Please email <a href="mailto:hello@brightvane.org?subject=' + encodeURIComponent(data.topic || 'Hello') + '&body=' + body + '">hello@brightvane.org</a> instead.';
      });
    });
  }

  /* ---------- Footer year ---------- */
  var yr = $('#year');
  if (yr) yr.textContent = new Date().getFullYear();
})();
