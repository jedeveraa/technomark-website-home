/* Technomark v5, Investment model page: hero bloom, asset tabs and stage map, the co-funding
   split bar, and the pinned guarantees. main.js still runs the nav, menu and footer bridge. No libraries. */
(function () {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = 'IntersectionObserver' in window;

  /* 1. hero: the cell field fills in from the headline, in step with the type rising */
  if (window.TMField) window.TMField.bloom(2.6, .15);

  /* 2. asset tabs and the stage map */
  const tabs = $('[data-tabs]');
  if (tabs) {
    const tabEls = $$('[role="tab"]', tabs);
    const panels = tabEls.map((t) => document.getElementById(t.getAttribute('aria-controls')));
    const ink = $('.tabs__ink', tabs);
    let cur = 0;

    const place = () => {
      const t = tabEls[cur];
      ink.style.setProperty('--x', t.offsetLeft + 'px');
      ink.style.setProperty('--w', t.offsetWidth + 'px');
    };

    /* light the steps a group covers. No group: everything the category funds.
       sweep: fill left to right, one step after another (on entry and on a tab change). */
    const light = (panel, group, sweep) => {
      const segs = $$('.stages li', panel), groups = $$('.group', panel);
      const on = new Set(), flag = new Set();
      (group ? [group] : groups.filter((g) => !g.classList.contains('group--out'))).forEach((g) => {
        const [a, b] = g.dataset.span.split('-').map(Number);
        for (let s = a; s <= b; s++) (g.classList.contains('group--out') ? flag : on).add(s - 1);
      });
      segs.forEach((li, k) => {
        li.style.setProperty('--d', sweep && !still ? (k * .07) + 's' : '0s');
        li.classList.toggle('is-lit', on.has(k));
        li.classList.toggle('is-flag', flag.has(k));
        li.classList.toggle('is-dim', !!group && !on.has(k) && !flag.has(k));
      });
      groups.forEach((g) => g.classList.toggle('is-hover', g === group));
      $('.groups', panel).classList.toggle('has-hover', !!group);
    };
    const sweep = (panel) => {
      $$('.stages li', panel).forEach((li) => { li.style.setProperty('--d', '0s'); li.classList.remove('is-lit'); });
      requestAnimationFrame(() => requestAnimationFrame(() => light(panel, null, true)));
    };

    const select = (i, focus) => {
      if (i === cur) return;
      cur = i;
      tabEls.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      panels.forEach((p, k) => { p.hidden = k !== i; });
      place();
      const p = panels[i];
      p.classList.remove('is-in'); void p.offsetWidth; p.classList.add('is-in');
      sweep(p);
      if (focus) tabEls[i].focus();
    };

    tabEls.forEach((t, i) => t.addEventListener('click', () => select(i)));
    tabs.querySelector('[role="tablist"]').addEventListener('keydown', (e) => {
      const n = tabEls.length;
      const next = { ArrowRight: (cur + 1) % n, ArrowLeft: (cur - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault(); select(next, true);
    });

    /* hovering a group lights only its steps (mouse only; the default state already shows all of it) */
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      panels.forEach((p) => $$('.group', p).forEach((g) => {
        g.addEventListener('mouseenter', () => light(p, g, false));
        g.addEventListener('mouseleave', () => light(p, null, false));
      }));
    }

    place();
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { place(); requestAnimationFrame(() => tabs.classList.add('is-ready')); });
    addEventListener('resize', place);

    /* the first category's path fills in once, when the map scrolls into view */
    const first = panels[0];
    if (io && !still) {
      new IntersectionObserver(([e], o) => { if (e.isIntersecting) { light(panels[cur], null, true); o.disconnect(); } }, { threshold: .6 })
        .observe($('.stages', first));
    } else {
      light(first, null, false);
    }
  }

  /* 3. the co-funding formula */
  const calc = $('[data-calc]');
  if (calc) {
    const budgetIn = $('#calc-budget', calc), split = $('[data-split]', calc);
    const bar = $('[data-bar]', calc), handle = $('[data-handle]', calc), live = $('[data-live]', calc);
    const out = {};
    $$('[data-out]', calc).forEach((el) => { out[el.dataset.out] = el; });
    const MIN = 30, MAX = 60;
    let budget = +budgetIn.value, share = MAX, liveT;

    const one = (v) => (Math.round(v * 10) / 10).toFixed(1);
    const money = (v) => '$' + one(v) + '<i>M</i>';

    const render = () => {
      const tm = budget * share / 100, co = budget - tm;
      out.budget.innerHTML = money(budget);
      out.tm.innerHTML = money(tm);
      out.co.innerHTML = money(co);
      out.pct.innerHTML = share + '<i>%</i>';
      out.rest.innerHTML = (100 - share) + '<i>%</i>';
      split.style.setProperty('--share', share);
      budgetIn.style.setProperty('--p', ((budget - 1) / 45 * 100) + '%');
      budgetIn.setAttribute('aria-valuetext', '$' + one(budget) + 'M');
      handle.setAttribute('aria-valuenow', String(share));
      handle.setAttribute('aria-valuetext', share + '%, Technomark co-funds $' + one(tm) + 'M');
      clearTimeout(liveT);
      liveT = setTimeout(() => {
        live.textContent = 'Technomark co-funds $' + one(tm) + 'M, ' + share + '%. Your company funds $' + one(co) + 'M.';
      }, 500);
    };

    budgetIn.addEventListener('input', () => { budget = +budgetIn.value; render(); });

    /* drag anywhere on the bar; the split stays inside the 30% to 60% band */
    const fromX = (x) => {
      const r = bar.getBoundingClientRect();
      return Math.min(MAX, Math.max(MIN, Math.round((x - r.left) / r.width * 100)));
    };
    let dragging = false;
    bar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      dragging = true;
      bar.setPointerCapture(e.pointerId);
      split.classList.add('is-drag');
      share = fromX(e.clientX); render();
      if (e.pointerType === 'mouse') { e.preventDefault(); handle.focus({ preventScroll: true }); }
    });
    bar.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const s = fromX(e.clientX);
      if (s !== share) { share = s; render(); }
    });
    const end = () => { dragging = false; split.classList.remove('is-drag'); };
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
    bar.addEventListener('lostpointercapture', end);

    handle.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 }[e.key];
      let s = share;
      if (step) s = share + step;
      else if (e.key === 'Home') s = MIN;
      else if (e.key === 'End') s = MAX;
      else return;
      e.preventDefault();
      share = Math.min(MAX, Math.max(MIN, s)); render();
    });

    render();
    live.textContent = '';
  }

  /* 4. guarantees: the one crossing the middle of the screen takes the Ink rule */
  const pins = $('[data-pins]');
  if (pins && io) {
    const rows = $$('.pin-row', pins);
    pins.classList.add('is-live');
    rows[0].classList.add('is-on');
    const setOn = (row) => rows.forEach((r) => r.classList.toggle('is-on', r === row));
    const watch = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setOn(e.target); }),
      { rootMargin: '-42% 0px -52% 0px' });
    rows.forEach((r) => watch.observe(r));
  }
})();
