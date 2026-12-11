/* Technomark v5: menu, nav state, and the footer bridge drawing. No libraries. */
(function () {
  const $ = (s) => document.querySelector(s);

  /* menu */
  const nav = $('[data-nav]'), menuBtn = $('[data-menu]'), sheet = $('#sheet');
  const setMenu = (open) => {
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.querySelector('.sr-only').textContent = open ? 'Close menu' : 'Open menu';
    sheet.hidden = !open;
    nav.classList.toggle('is-solid', open || scrollY > 24);
  };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  sheet.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) { setMenu(false); menuBtn.focus(); } });

  /* nav gets a ground once the page moves */
  const onScroll = () => nav.classList.toggle('is-solid', scrollY > 24 || !sheet.hidden);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* the footer bridge draws itself once, when it comes into view */
  const art = $('[data-art]');
  if (art && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e], o) => {
      if (e.isIntersecting) { art.classList.add('is-drawn'); o.disconnect(); }
    }, { threshold: .3 }).observe(art);
  } else if (art) {
    art.classList.add('is-drawn');
  }

  /* time capsule: the track runs once when it comes into view. Below 1100px the milestones stack,
     so each one runs as it scrolls in instead. */
  const line = $('.line');
  if (line && document.documentElement.classList.contains('motion')) {
    const moments = [...line.querySelectorAll('.moment')];
    const bloom = () => window.TMField && window.TMField.bloom();
    const runAll = () => { line.classList.add('is-run'); };
    /* the field blooms when the track really starts moving, so the two stay in step on slow devices */
    line.addEventListener('animationstart', (e) => { if (e.animationName === 'track' && window.TMField) window.TMField.bloom(2.8, 0); });
    if (!('IntersectionObserver' in window)) runAll();
    else if (matchMedia('(max-width: 1100px)').matches) {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-run'); io.unobserve(e.target); bloom(); }
      }), { threshold: .4 });
      moments.forEach((m) => io.observe(m));
    } else {
      new IntersectionObserver(([e], o) => { if (e.isIntersecting) { runAll(); o.disconnect(); } }, { threshold: .45 }).observe(line);
    }
  }

  /* why partner: one reason open at a time; the photo frame and its figure follow it.
     Until someone picks a reason, the list steps through on its own (6s each, paused on hover,
     focus or when off screen). Reduced motion: no stepping. */
  const why = $('[data-why]');
  if (why) {
    const items = [...why.querySelectorAll('.why__item')];
    const imgs = [...why.querySelectorAll('.why__frame img')];
    const tag = why.querySelector('.why__tag'), fig = why.querySelector('.why__fig'), cap = why.querySelector('.why__cap');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cur = 0, swap, run = 0;

    /* load and decode every photo before it is first needed, so a wipe never runs over a frame that is still empty.
       The waiting photos are fully clipped, and the browser never lazy-loads a clipped image on its own, so switch them
       to eager as the section comes near. A click waits at most 1.2s for its photo. */
    const ready = imgs.map(() => null);
    const decode = (k) => ready[k] || (ready[k] = (imgs[k].loading = 'eager', Promise.race([imgs[k].decode().catch(() => {}), new Promise((r) => setTimeout(r, 1200))])));
    new IntersectionObserver(([e], io) => { if (e.isIntersecting) { imgs.forEach((_, k) => decode(k)); io.disconnect(); } }, { rootMargin: '600px 0px' }).observe(why);

    const wipe = (i) => {
      const inn = imgs[i], out = imgs.find((im) => im.classList.contains('is-on'));
      if (!out || out === inn) return;   // already the photo on screen
      /* the outgoing photo holds where it is, even mid-wipe (no jump to fully shown). If it was still wiping in,
         the photo under it stays too, so the part it had not covered yet never shows the bare frame */
      const cs = getComputedStyle(out), clip = cs.clipPath, tf = cs.transform;
      const partial = !/^(none|inset\(0(px|%)?\))$/.test(clip);
      imgs.forEach((im) => {
        if (im === out || (partial && im.classList.contains('was-on'))) return;
        im.classList.remove('was-on', 'is-on'); im.style.clipPath = im.style.transform = im.style.zIndex = '';
      });
      out.style.clipPath = clip; out.style.transform = tf; out.style.zIndex = 1;   // above the photo it was covering
      out.classList.remove('is-on'); out.classList.add('was-on');
      /* commit the incoming photo's start state (clipped, scaled), so it always wipes in, even when it was the one just covered */
      void inn.offsetWidth;
      inn.classList.add('is-on');
    };

    const show = (i) => {
      if (i === cur) return;
      const token = ++run;   // only the latest pick wipes in, after its photo is decoded
      decode(i).then(() => { if (token === run) wipe(i); });
      items.forEach((it, k) => {
        it.classList.toggle('is-on', k === i);
        it.querySelector('.why__btn').setAttribute('aria-expanded', String(k === i));
      });
      clearTimeout(swap);
      tag.classList.add('is-swap');
      swap = setTimeout(() => { fig.textContent = items[i].dataset.fig; cap.textContent = items[i].dataset.cap; tag.classList.remove('is-swap'); }, 140);
      cur = i;
    };

    items.forEach((it, i) => it.querySelector('.why__btn').addEventListener('click', () => {
      why.classList.remove('is-auto');     // the visitor took over: stop stepping
      show(i);
    }));

    if (!still) {
      why.classList.add('is-auto');
      why.addEventListener('animationend', (e) => {
        if (e.target.classList.contains('why__bar') && why.classList.contains('is-auto')) show((cur + 1) % items.length);
      });
      /* pause while off screen or while the tab is hidden, so no reason is skipped unseen */
      let inView = false;
      const pause = () => why.classList.toggle('is-paused', !inView || document.hidden);
      new IntersectionObserver(([e]) => { inView = e.isIntersecting; pause(); }, { threshold: .35 }).observe(why);
      document.addEventListener('visibilitychange', pause);
    }
  }
})();
