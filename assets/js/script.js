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

  // Job picker: one big slider, a button per job
  const picks = $$('.job-list button'), figs = $$('.job-stage figure');
  const pick = i => { picks.forEach((b, n) => b.setAttribute('aria-pressed', n === i)); figs.forEach((f, n) => f.classList.toggle('on', n === i)); };
  picks.forEach((b, i) => b.addEventListener('click', () => { pick(i); sweep($('.ba', figs[i])); }));
  if (picks.length) pick(0);

  // A slider wipes itself once, so people can see it moves. Any touch stops it.
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function sweep(ba) {
    if (calm || !ba || ba.classList.contains('touched')) return;
    const r = $('input', ba), t0 = performance.now(), D = 1500;
    (function step(now) {
      if (ba.classList.contains('touched')) return;
      const p = Math.min(1, Math.max(0, (now - t0) / D)), e = p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
      r.value = 92 - 42 * e; ba.style.setProperty('--x', r.value + '%');
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  if (!calm && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); sweep(e.target); } }), { threshold: .45 });
    $$('.ba').forEach(b => io.observe(b));
  }

  // Snow scene: snow is painted on a canvas over the photo, shovelled off in passes on load,
  // and visitors can clear the rest by moving the mouse or swiping. The copy side always stays snow.
  $$('.scene').forEach(scene => {
    const host = scene.closest('.snowy'), copy = $('.copy', host), hint = $('.shovel-hint', host), photo = $('img', scene);
    const view = document.createElement('canvas'), snow = document.createElement('canvas'), lip = document.createElement('canvas');
    const v = view.getContext('2d'), g = snow.getContext('2d'), l = lip.getContext('2d');
    if (!v) return;
    view.setAttribute('aria-hidden', 'true');
    let W, H, S, R, limit, lanes = [], bits = [], running = false, dirty = true, auto = null;
    const rnd = (a, b) => a + Math.random() * (b - a);

    // Ragged shovel marks, drawn once and stamped along each pass
    const brushes = [0, 1, 2, 3].map(() => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
      const ph = [rnd(0, 6), rnd(0, 6), rnd(0, 6)];
      x.beginPath();
      for (let i = 0; i <= 90; i++) {
        const t = i / 90 * Math.PI * 2, r = 100 + 7 * Math.sin(3 * t + ph[0]) + 5 * Math.sin(8 * t + ph[1]) + 4 * Math.sin(17 * t + ph[2]);
        x.lineTo(128 + r * Math.cos(t), 128 + r * Math.sin(t));
      }
      x.fill(); return c;
    });
    const tile = document.createElement('canvas'); tile.width = tile.height = 220;
    { const x = tile.getContext('2d'); x.fillStyle = '#f1f8fd'; x.fillRect(0, 0, 220, 220);
      for (let i = 0; i < 520; i++) { x.fillStyle = i % 3 ? 'rgba(150,190,225,.13)' : '#fff'; x.beginPath(); x.arc(rnd(2, 218), rnd(2, 218), rnd(.4, 1.5), 0, 7); x.fill(); } }

    const stamp = (x, y, r) => {
      g.save(); g.globalCompositeOperation = 'destination-out'; g.translate(x * S, y * S); g.rotate(rnd(0, 6.3));
      const d = r * 2.56 * S; g.drawImage(brushes[Math.random() * 4 | 0], -d / 2, -d / 2, d, d); g.restore(); dirty = true;
    };
    const spray = (x, y, n, dx) => { for (let i = 0; i < n && bits.length < 160; i++) bits.push({ x: x + rnd(-R, R) * .5, y: y + rnd(-R, R) * .8, vx: dx * rnd(1, 6) + rnd(-1, 1), vy: rnd(-5, -.5), r: rnd(1.2, 4.5), a: 1 }); };
    // Clear from one point to another
    const clear = (x0, y0, x1, y1, r) => {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r * .22)));
      for (let i = 1; i <= n; i++) {
        const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
        stamp(x, y, r);
      }
    };

    const setup = () => {
      const b = scene.getBoundingClientRect(), c = copy.getBoundingClientRect(), stacked = getComputedStyle(scene).position === 'relative';
      W = b.width; H = b.height; S = Math.min(devicePixelRatio || 1, W > 900 ? 1 : 2);
      [view, snow, lip].forEach(k => { k.width = Math.round(W * S); k.height = Math.round(H * S); });
      g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.scale(S, S); g.fillStyle = g.createPattern(tile, 'repeat'); g.fillRect(0, 0, W, H); g.restore();
      R = H * (stacked ? .2 : .155); limit = stacked ? -R * 2 : c.right - b.left + R * .75;
      const tilt = W * .035, rows = stacked ? [.18, .44, .68] : [.25, .5, .75];
      // Mowing-stripe passes: right to left, back again, right to left
      lanes = rows.map((f, i) => {
        const a = [(stacked ? R * [-1, -.4, .7][i] : limit + R * [.75, .2, .5][i]), H * f + tilt * .5], z = [W + R, H * f - tilt];
        return i % 2 ? [a, z] : [z, a];
      });
    };
    const paint = () => {
      const w = view.width, h = view.height;
      // Shaded underside first, then the white top a few pixels higher: reads as depth
      l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, w, h); l.drawImage(snow, 0, 0);
      l.globalCompositeOperation = 'source-in'; l.fillStyle = '#b9d5ea'; l.fillRect(0, 0, w, h);
      v.clearRect(0, 0, w, h);
      v.save(); v.shadowColor = 'rgba(6,24,58,.55)'; v.shadowBlur = 22 * S; v.shadowOffsetY = 10 * S; v.drawImage(lip, 0, 6 * S); v.restore();
      v.drawImage(snow, 0, 0);
      v.fillStyle = '#fff';
      bits.forEach(p => { v.globalAlpha = p.a; v.beginPath(); v.arc(p.x * S, p.y * S, p.r * S, 0, 7); v.fill(); }); v.globalAlpha = 1;
    };
    const finish = () => { auto = null; hint?.classList.add('on'); };
    const frame = now => {
      if (auto) {
        auto.t0 ??= now;
        const D = 620, e = now - auto.t0, i = Math.min(lanes.length - 1, e / D | 0), k = Math.min(1, e / D - i), q = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
        while (auto.i < i) { const [, z] = lanes[auto.i]; clear(auto.x, auto.y, z[0], z[1], R); auto.i++; [auto.x, auto.y] = lanes[auto.i][0]; }
        const [a, z] = lanes[i], x = a[0] + (z[0] - a[0]) * q, y = a[1] + (z[1] - a[1]) * q;
        if (Math.hypot(x - auto.x, y - auto.y) > 3) { clear(auto.x, auto.y, x, y, R); spray(x, y, 5, Math.sign(z[0] - a[0])); auto.x = x; auto.y = y; }
        if (e >= D * lanes.length) { const end = lanes.at(-1)[1]; clear(auto.x, auto.y, ...end, R); finish(); }
      }
      if (bits.length) { bits.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .45; p.a -= .022; }); bits = bits.filter(p => p.a > 0 && p.y < H + 10); dirty = true; }
      if (dirty) { paint(); dirty = false; }
      if (auto || bits.length || dirty) requestAnimationFrame(frame); else running = false;
    };
    const wake = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
    const instant = () => { auto = null; bits = []; lanes.forEach(([a, z]) => clear(...a, ...z, R)); paint(); dirty = false; finish(); };

    const start = () => {
      setup(); scene.append(view); paint(); scene.classList.add('ready');
      if (calm) { instant(); return; }
      setTimeout(() => { auto = { i: 0, x: lanes[0][0][0], y: lanes[0][0][1] }; wake(); }, 450);
      let last = null;
      host.addEventListener('pointermove', e => {
        const b = scene.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, r = R * (e.pointerType === 'mouse' ? .42 : .55);
        if (auto || y < 0 || x < limit) { last = null; return; }
        if (last) { clear(last[0], last[1], x, y, r); if (Math.random() < .5) spray(x, y, 2, Math.sign(x - last[0])); wake(); }
        last = [x, y];
      });
      host.addEventListener('pointerleave', () => { last = null; });
      let w0 = innerWidth;
      addEventListener('resize', () => { if (innerWidth !== w0) { w0 = innerWidth; setup(); instant(); } });
    };
    const ready = () => Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 1200))]).then(start);
    if (photo.complete) ready(); else photo.addEventListener('load', ready, { once: true });
  });

  // FAQ
  $$('.faq-q').forEach((b, i) => {
    const a = b.nextElementSibling; a.id = 'faq-' + i;
    b.setAttribute('aria-controls', a.id); b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', () => b.setAttribute('aria-expanded', b.parentElement.classList.toggle('open')));
  });

  // Quote form: posts to the Make webhook in the form's action (set in _partials/site.json).
  // Nothing is sent unless name, phone, email and at least one service are filled in.
  const form = $('#quote-form');
  if (form) {
    // On pages that already hold the form, the "Get a free quote" links stay on the page
    $$('a[href$="contact.html#quote"]').forEach(a => { a.href = '#quote'; });
    form.noValidate = true;
    const status = $('#q-status'), button = $('[type=submit]', form), jobs = $$('[name=project]', form);
    const pre = document.body.dataset.service;
    const preselect = () => jobs.forEach(c => { c.checked = c.value === pre; });
    if (pre) preselect();
    const say = (text, kind = '') => { status.textContent = text; status.className = 'form-note ' + kind; };
    const list = a => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ', and ' + a.at(-1);
    const mark = (els, ok) => els.forEach(el => el.setAttribute('aria-invalid', String(!ok)));
    const rules = [
      [[form.elements.name], v => v, 'your name'],
      [[form.elements.phone], v => v.replace(/\D/g, '').length >= 10, 'a phone number with area code'],
      [[form.elements.email], v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'a valid email'],
      [jobs, () => jobs.some(c => c.checked), 'at least one service'],
    ];
    form.addEventListener('input', e => mark(e.target.name === 'project' ? jobs : [e.target], true));
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (button.disabled) return;
      const missing = rules.filter(([els, test]) => { const ok = Boolean(test(els[0].value.trim())); mark(els, ok); return !ok; });
      if (missing.length) {
        say(`Please add ${list(missing.map(m => m[2]))}.`, 'is-error');
        missing[0][0][0].focus();
        return;
      }
      button.disabled = true; say('Sending your request…');
      const f = new FormData(form), get = k => f.get(k).trim();
      try {
        const res = await fetch(form.getAttribute('action'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: get('name'), phone: get('phone'), email: get('email'), town: get('town'),
            project: f.getAll('project').join(', '), message: get('message'),
            submittedAt: new Date().toISOString(), source: location.href,
          }),
        });
        if (!res.ok) throw new Error(res.status);
        form.reset(); if (pre) preselect();
        window.trackEvent?.('generate_lead', { form_name: 'quote', service: f.getAll('project').join(', ') });
        say("Thanks! We got your request and we'll be in touch soon.", 'is-sent');
      } catch {
        window.trackEvent?.('lead_form_error', { form_name: 'quote' });
        say("That didn't go through. Please call 440-541-6681 and we'll get you a quote.", 'is-error');
      } finally { button.disabled = false; }
    });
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
