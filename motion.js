/* Technomark v5: subtle scroll motion (section headings, figures, case studies). No libraries.
   Runs only when html.motion is set. Each element plays once, the first time it scrolls into view. */
(function () {
  const root = document.documentElement;
  if (!root.classList.contains('motion') || !('IntersectionObserver' in window)) return;

  /* calls fn(el, k) once per element; k counts the elements that entered together (for a stagger) */
  const once = (els, fn, opt) => {
    const io = new IntersectionObserver((es) => {
      let k = 0;
      es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target, k++); } });
    }, opt);
    els.forEach((el) => io.observe(el));
  };

  /* 1. headings: split into words, number the lines, rise on entry, then restore the plain text */
  const heads = [...document.querySelectorAll('[data-split]')];
  root.classList.add('m-wait');
  const split = (h) => {
    h._orig = h.innerHTML;
    const words = h.textContent.trim().split(/\s+/);
    h.textContent = '';
    words.forEach((w, i) => {
      const outer = document.createElement('span'), inner = document.createElement('span');
      outer.className = 'm-w'; inner.className = 'm-i'; inner.textContent = w;
      outer.appendChild(inner); h.appendChild(outer);
      if (i < words.length - 1) h.appendChild(document.createTextNode(' '));
    });
    let top = null, line = -1;
    h.querySelectorAll('.m-w').forEach((s) => {
      if (s.offsetTop !== top) { top = s.offsetTop; line++; }
      s.style.setProperty('--l', line);
    });
    h._lines = line + 1;
  };
  const rise = (h) => {
    h.getBoundingClientRect();            // commit the start state before the class (no rAF: it stalls in hidden tabs)
    h.classList.add('is-in');
    setTimeout(() => { h.innerHTML = h._orig; }, 900 + h._lines * 90 + 200);
  };
  let ready = false;
  const start = () => {
    if (ready) return; ready = true;
    heads.forEach(split);
    root.classList.remove('m-wait');
    once(heads, rise, { threshold: .5 });
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
  setTimeout(start, 1200);                // safety if the font CDN is slow

  /* 2. figures: rule draws in, numbers count up from the first number with the same digit count (no width jump) */
  const figures = document.querySelector('.figures');
  if (figures) {
    const nums = [...figures.querySelectorAll('[data-count]')];
    const set = (el, v) => { el.firstChild.nodeValue = String(v); };
    const from = (n) => Math.pow(10, String(n).length - 1);
    nums.forEach((el) => set(el, from(+el.dataset.count)));
    const ease = (t) => 1 - Math.pow(1 - t, 4);
    const count = (el, delay) => {
      const n = +el.dataset.count, a = from(n), dur = 1400;
      let t0 = null;
      const step = (now) => {
        if (t0 === null) t0 = now + delay;
        const t = Math.min(1, Math.max(0, (now - t0) / dur));
        set(el, Math.round(a + (n - a) * ease(t)));
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      setTimeout(() => set(el, n), delay + dur + 300);   // lands on the real value even if rAF is paused
    };
    once([figures], (f) => {
      f.getBoundingClientRect();
      f.classList.add('is-in');
      nums.forEach((el, i) => count(el, 250 + i * 120));
    }, { threshold: .4 });
  }

  /* 3. case studies: photo wipe + phase bar fill, 120ms apart for cards that enter together */
  once([...document.querySelectorAll('.case')], (c, k) => {
    c.style.setProperty('--cd', (k * .12) + 's');
    c.getBoundingClientRect();
    c.classList.add('is-in');
  }, { threshold: .25, rootMargin: '0px 0px -6% 0px' });
})();
