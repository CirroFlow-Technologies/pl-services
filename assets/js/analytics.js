/*
  Cookie consent, the Google map, and Google Analytics 4 (GA4).

  Nothing loads from Google until the visitor accepts. Today that means the map
  on the contact page. To switch on GA4, put the client's Measurement ID in
  GA_ID and bump this file's ?v= in every page.

  Once GA4 is on: page_view, call_click, email_click, quote_cta_click, plus
  generate_lead and lead_form_error from the quote form in script.js.
  Never pass names, phone numbers, emails, addresses or message text to trackEvent.
*/
(function () {
  var GA_ID = '';
  var KEY = 'cookie-consent';
  var hasGA = /^G-[A-Z0-9]+$/.test(GA_ID);
  var isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var loaded = false, current = null;

  // Storage can throw when cookies are blocked; the choice then lasts for this page.
  function readChoice() {
    try { return localStorage.getItem(KEY) || current; } catch (e) { return current; }
  }
  function saveChoice(value) {
    current = value;
    try { localStorage.setItem(KEY, value); } catch (e) {}
  }

  function loadGA4() {
    if (!hasGA) return;
    window['ga-disable-' + GA_ID] = false;
    if (loaded || isLocal) return;           // local previews never pollute real data
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    document.head.appendChild(s);
  }
  function stopGA4() {
    if (!hasGA) return;
    window['ga-disable-' + GA_ID] = true;
    var parts = location.hostname.split('.');
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (name !== '_ga' && name.indexOf('_ga_') !== 0) return;
      var expired = name + '=; Max-Age=0; path=/';
      document.cookie = expired;
      for (var i = 0; i < parts.length - 1; i++) document.cookie = expired + '; domain=.' + parts.slice(i).join('.');
    });
  }

  // The map's address stays in data-src until the visitor accepts, or asks for the map.
  function setMap(show) {
    document.querySelectorAll('iframe[data-src]').forEach(function (map) {
      if (show && !map.hasAttribute('src')) map.src = map.dataset.src;
      if (!show) map.removeAttribute('src');
      map.hidden = !show;
      map.parentElement.querySelector('.map-off').hidden = show;
    });
  }

  function apply(choice) {
    if (choice === 'accepted') loadGA4(); else stopGA4();
    setMap(choice === 'accepted');
  }

  // Does nothing without consent and never throws, so it can't break the form.
  window.trackEvent = function (name, params) {
    try { if (loaded && readChoice() === 'accepted') window.gtag('event', name, params || {}); } catch (e) {}
  };
  function placementOf(el) {
    if (el.closest('.mobile-cta')) return 'sticky_bar';
    if (el.closest('.site-nav, .mobile-nav')) return 'header';
    if (el.closest('.site-footer')) return 'footer';
    if (el.closest('.hero, .page-hero')) return 'hero';
    return 'page_body';
  }

  function showBanner(fromButton) {
    var box = document.getElementById('cookie-consent');
    if (!box) {
      box = document.createElement('section');
      box.id = 'cookie-consent';
      box.className = 'cookie-consent';
      box.setAttribute('aria-label', 'Cookie choices');
      box.innerHTML = '<div><strong>Cookies on this site</strong><p>' +
        (hasGA ? 'We use Google cookies to see how people use the site and to show our map.'
               : 'The Google map on our contact page uses cookies. It only loads if you accept.') +
        ' <a href="/privacy.html">Privacy</a></p></div>' +
        '<div class="cookie-btns"><button type="button" data-consent="declined">Decline</button>' +
        '<button type="button" data-consent="accepted">Accept</button></div>';
      document.body.appendChild(box);
    }
    if (fromButton) box.querySelector('button').focus();
  }

  document.addEventListener('click', function (e) {
    if (!(e.target instanceof Element)) return;
    var consent = e.target.closest('[data-consent]');
    if (consent) {
      saveChoice(consent.dataset.consent);
      apply(consent.dataset.consent);
      document.getElementById('cookie-consent').remove();
      return;
    }
    if (e.target.closest('[data-cookie-settings]')) return showBanner(true);
    if (e.target.closest('[data-show-map]')) return setMap(true);
    var link = e.target.closest('a[href]');
    if (!link) return;
    var href = link.getAttribute('href');
    var name = /^tel:/i.test(href) ? 'call_click' : /^mailto:/i.test(href) ? 'email_click' : /#quote$/.test(href) ? 'quote_cta_click' : null;
    if (name) window.trackEvent(name, { placement: placementOf(link) });
  });

  // Loaded with defer, so the page is already parsed here.
  var choice = readChoice();
  if (choice === 'accepted' || choice === 'declined') apply(choice); else showBanner();
})();
