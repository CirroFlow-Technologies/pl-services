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

  // Keep the picture visible until a frame is actually playing. On small screens
  // and metered connections, download video only after a visitor asks for it.
  const film = $('#hero-video');
  if (film && film.canPlayType('video/mp4')) {
    const toggle = document.createElement('button');
    toggle.className = 'film-toggle';
    toggle.type = 'button';
    toggle.setAttribute('aria-controls', film.id);
    film.after(toggle);
    const automatic = matchMedia('(min-width: 901px) and (prefers-reduced-motion: no-preference)');
    const network = navigator.connection;
    let choice = null, visible = !('IntersectionObserver' in window);
    const display = playing => {
      toggle.classList.toggle('playing', playing);
      toggle.setAttribute('aria-label', playing ? 'Pause background video' : 'Play background video');
    };
    const syncFilm = () => {
      const requested = choice ?? (automatic.matches && !network?.saveData);
      if (!requested || !visible || document.hidden) {
        film.pause();
        return;
      }
      if (!film.hasAttribute('src')) film.src = film.dataset.src;
      film.play().catch(err => {
        if (err.name === 'AbortError') return;
        choice = false;
        display(false);
      });
    };
    display(false);
    film.addEventListener('playing', () => {
      film.classList.add('on');
      display(true);
    });
    film.addEventListener('pause', () => display(false));
    film.addEventListener('error', () => {
      choice = false;
      film.classList.remove('on');
      toggle.remove();
    });
    toggle.addEventListener('click', () => {
      choice = film.paused;
      syncFilm();
    });
    automatic.addEventListener('change', () => {
      if (!automatic.matches) choice = null;
      syncFilm();
    });
    network?.addEventListener('change', syncFilm);
    document.addEventListener('visibilitychange', syncFilm);
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        syncFilm();
      });
      observer.observe(film);
    } else syncFilm();
  }

  // A native modal keeps the photo in focus and restores focus on close.
  const photos = $$('.ph-item img');
  if (photos.length && window.HTMLDialogElement) {
    const viewer = document.createElement('dialog');
    viewer.className = 'viewer';
    viewer.setAttribute('aria-label', 'Job photos');
    viewer.innerHTML = `
      <button type="button" class="close" aria-label="Close photo" autofocus>×</button>
      <img alt="">
      <div class="viewer-nav">
        <button type="button" aria-label="Previous photo">←</button>
        <span aria-live="polite"></span>
        <button type="button" aria-label="Next photo">→</button>
      </div>`;
    document.body.append(viewer);
    const image = $('img', viewer);
    let index = 0;
    const show = i => {
      index = (i + photos.length) % photos.length;
      const source = photos[index];
      image.src = source.currentSrc || source.src;
      image.alt = source.alt;
      $('span', viewer).textContent = (index + 1) + ' / ' + photos.length;
    };
    photos.forEach((photo, i) => {
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'view-photo';
      open.setAttribute('aria-haspopup', 'dialog');
      open.setAttribute('aria-label', 'View photo ' + (i + 1) + ', ' + photo.alt);
      photo.after(open);
      open.addEventListener('click', () => { show(i); viewer.showModal(); });
    });
    $('.close', viewer).addEventListener('click', () => viewer.close());
    $('.viewer-nav button:first-child', viewer).addEventListener('click', () => show(index - 1));
    $('.viewer-nav button:last-child', viewer).addEventListener('click', () => show(index + 1));
    viewer.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') show(index - 1);
      if (e.key === 'ArrowRight') show(index + 1);
    });
    viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });
  }
})();
