// Site behaviour. Nav, footer and the quote form are plain HTML (see _partials/).
document.documentElement.classList.add('js');
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Mobile menu
  const tog = $('#mob-toggle'), menu = $('#mob-nav');
  const setMenu = open => {
    menu.classList.toggle('open', open); tog.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open); tog.setAttribute('aria-expanded', open);
  };
  tog?.addEventListener('click', () => setMenu(!menu.classList.contains('open')));

  // Services dropdown (hover handled in CSS, click and keyboard here)
  const dd = $('.nav-dropdown'), ddBtn = $('.nav-dropdown button');
  const setDd = open => { dd.classList.toggle('open', open); ddBtn.setAttribute('aria-expanded', open); };
  ddBtn?.addEventListener('click', () => setDd(!dd.classList.contains('open')));
  document.addEventListener('click', e => { if (dd && !dd.contains(e.target)) setDd(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (dd) setDd(false); if (menu?.classList.contains('open')) { setMenu(false); tog.focus(); } } });

  // Before/after sliders: a real range input drives the clip, so touch and keyboard both work
  $$('.ba').forEach(ba => {
    const r = $('input', ba);
    const paint = () => ba.style.setProperty('--x', r.value + '%');
    r.addEventListener('input', () => { ba.classList.add('touched'); paint(); });
    paint();
  });

  // FAQ
  $$('.faq-q').forEach((b, i) => {
    const a = b.nextElementSibling; a.id = 'faq-' + i;
    b.setAttribute('aria-controls', a.id); b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', () => b.setAttribute('aria-expanded', b.parentElement.classList.toggle('open')));
  });

  // Quote builder: writes the message, then hands it to the visitor's own text or email app.
  // Nothing is stored or sent by the site, so it never claims a message was sent.
  const form = $('#quote-form');
  if (form) {
    const text = $('#q-text'), mail = $('#q-mail'), copy = $('#q-copy'), out = $('#q-preview'), status = $('#q-status');
    const num = text.getAttribute('href'), addr = mail.getAttribute('href').split('?')[0];
    const pre = document.body.dataset.service;
    if (pre) $$('[name=svc]', form).forEach(c => { c.checked = c.value === pre; });
    const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
    const build = () => {
      const f = new FormData(form), s = f.getAll('svc'), n = f.get('name').trim(), t = f.get('town').trim(), d = f.get('note').trim();
      return `Hi Peyton, ${n ? `this is ${n}. ` : ''}I found PL Services online and I'd like a free quote${s.length ? ' for ' + list(s) : ''}.` +
        (t ? ` I'm in ${t}.` : '') + (d ? ` ${d}` : '');
    };
    const sync = () => {
      const m = build(); out.textContent = m;
      text.href = `${num}?&body=${encodeURIComponent(m)}`;          // "?&" works on both iOS and Android
      mail.href = `${addr}?subject=${encodeURIComponent('Quote request')}&body=${encodeURIComponent(m)}`;
    };
    form.addEventListener('input', sync); form.addEventListener('submit', e => e.preventDefault());
    sync();
    const opened = app => () => { status.textContent = `Your ${app} app should be open with this filled in. Press send there and Peyton has it. Nothing opened? Call 440-541-6681.`; };
    text.addEventListener('click', opened('messages')); mail.addEventListener('click', opened('email'));
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(build()); status.textContent = 'Copied. Text it to 440-541-6681.'; }
      catch { status.textContent = 'Could not copy. Text 440-541-6681 and tell us what you need.'; }
    });
    // Desktop browsers often have no texting app, so lead with email there
    if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
      mail.className = 'btn-primary'; mail.textContent = 'Email this to Peyton';
      text.className = 'btn-outline'; text.textContent = 'Text it instead';
      text.before(mail); status.textContent = 'Opens your own email app. You press send.';
    }
  }

  // Lawn page background video: large screens only, and never for reduced-motion or data-saver
  const v = $('#hero-video');
  if (v && innerWidth > 900 && !matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) {
    v.src = v.dataset.src; v.play().then(() => v.classList.add('on')).catch(() => {});
  }
})();
