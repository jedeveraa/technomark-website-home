/* Technomark v5, Track record page: hero bloom, the benchmark dot matrix, the case filter and
   modal, and the time capsule's rolling year. main.js still runs the nav, menu and footer bridge.
   No libraries. */
(function () {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. hero: the cell field fills in from the headline, in step with the type rising */
  if (window.TMField) window.TMField.bloom(2.6, .15);

  /* 2. benchmarks. One set of 100 dots. Each figure is a layout of those dots:
       68%     a 10 x 10 grid, 68 lit
       6 of 7  the dots gather into 7 large dots, 6 lit
       99      an 11 x 9 grid, every deal lit
     Arrow keys move between figures (radio group). */
  const bench = $('[data-bench]');
  if (bench) {
    const svg = $('[data-matrix]', bench);
    const stats = $$('.stat', bench);
    const tag = $('.bench__tag', bench), fig = $('b', tag), cap = $('span', tag), live = $('[data-live]', bench);
    const NS = 'http://www.w3.org/2000/svg';
    const dots = Array.from({ length: 100 }, () => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', '1');
      svg.appendChild(c);
      return c;
    });
    const big = [[23, 38], [41, 38], [59, 38], [77, 38], [32, 60], [50, 60], [68, 60]];
    const layout = {
      pct: (i) => ({ x: 9.5 + (i % 10) * 9, y: 9.5 + Math.floor(i / 10) * 9, r: 3.1, on: i < 68 }),
      six: (i) => { const k = i % 7; return { x: big[k][0], y: big[k][1], r: 8.2, on: k < 6 }; },
      deals: (i) => ({ x: 9 + (i % 11) * 8.2, y: 17.2 + Math.floor(i / 11) * 8.2, r: i < 99 ? 2.9 : 0, on: i < 99 })
    };
    let mode = 'pct', lit = false, swap;

    const draw = () => {
      dots.forEach((c, i) => {
        const p = layout[mode](i);
        c.style.transform = `translate(${p.x}px, ${p.y}px) scale(${p.r})`;
        c.style.setProperty('--d', still ? '0s' : (i * .005).toFixed(3) + 's');
        c.classList.toggle('on', lit && p.on);
      });
    };

    const select = (i, focus) => {
      const s = stats[i];
      if (s.dataset.mode === mode) return;
      mode = s.dataset.mode;
      stats.forEach((t, k) => { t.setAttribute('aria-checked', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      if (focus) s.focus();
      lit = true;
      draw();
      clearTimeout(swap);
      tag.classList.add('is-swap');
      swap = setTimeout(() => { fig.textContent = s.dataset.fig; cap.textContent = s.dataset.cap; tag.classList.remove('is-swap'); }, still ? 0 : 140);
      live.textContent = s.dataset.fig + ', ' + s.dataset.cap;
    };

    stats.forEach((s, i) => {
      s.addEventListener('click', () => select(i));
      s.addEventListener('keydown', (e) => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); select(e.key === 'Home' ? 0 : stats.length - 1, true); }
        else if (step) { e.preventDefault(); select((i + step + stats.length) % stats.length, true); }
      });
    });

    /* place the dots unlit with no motion, then light them when the panel comes into view */
    svg.classList.add('is-still');
    draw();
    requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.remove('is-still')));
    const light = () => { if (!lit) { lit = true; draw(); } };
    if ('IntersectionObserver' in window && !still) {
      new IntersectionObserver(([e], o) => { if (e.isIntersecting) { light(); o.disconnect(); } }, { threshold: .45 }).observe(svg);
    } else light();
  }

  /* 3. case filter. The Deep Blue rule slides to the chosen filter; the grid reflows with a
     view transition where the browser has one. */
  const filter = $('[data-filter]');
  const cases = $$('.cs');
  if (filter) {
    const btns = $$('.tabs__tab', filter), ink = $('.tabs__ink', filter), live = $('[data-filter-live]', filter);
    let cur = 0;
    const place = () => {
      const b = btns[cur];
      ink.style.setProperty('--x', b.offsetLeft + 'px');
      ink.style.width = b.offsetWidth + 'px';
      ink.style.top = (b.offsetTop + b.offsetHeight - 2) + 'px';
      ink.style.bottom = 'auto';
    };
    const apply = (cat) => {
      let n = 0;
      cases.forEach((c) => {
        const show = cat === 'all' || c.dataset.cat.split(' ').includes(cat);
        c.hidden = !show;
        if (show) n++;
      });
      live.textContent = `Showing ${n} case ${n === 1 ? 'study' : 'studies'}`;
    };
    btns.forEach((b, i) => b.addEventListener('click', () => {
      if (i === cur) return;
      cur = i;
      btns.forEach((t, k) => t.setAttribute('aria-pressed', String(k === i)));
      place();
      const run = () => apply(b.dataset.cat);
      if (document.startViewTransition && !still) {
        cases.forEach((c, k) => { c.style.viewTransitionName = 'cs-' + k; });
        document.startViewTransition(run);
      } else run();
    }));
    place();
    if (document.fonts) document.fonts.ready.then(place);
    let rt;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(place, 100); });
  }

  /* 4. case modal. Filled from the case it opens: the navy head, then three tabs (trial metrics,
     co-funding structure, outcomes). The split bar fills when its tab opens. Esc, the scrim and
     Close all fade it out and return focus to the button. */
  const dlg = $('[data-modal]');
  if (dlg && cases.length && typeof dlg.showModal === 'function') {
    const box = $('.cm__box', dlg);
    const m = (k) => $(`[data-m="${k}"]`, dlg);
    const tabs = $$('[role="tab"]', dlg), panes = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
    const ink = $('.tabs__ink', dlg);
    let tab = 0, opener = null, closing = false;

    const place = () => {
      const t = tabs[tab];
      ink.style.setProperty('--x', t.offsetLeft + 'px');
      ink.style.setProperty('--w', t.offsetWidth + 'px');
    };
    const show = (i, focus) => {
      tab = i;
      tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      panes.forEach((p, k) => { p.hidden = k !== i; p.classList.remove('is-in', 'is-shown'); });
      const p = panes[i];
      void p.offsetWidth;
      p.classList.add('is-in');
      requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('is-shown')));   // lets the split bar fill from zero
      place();
      const list = ink.parentElement, t = tabs[i];   // keep the open tab in view where the row scrolls (phones)
      if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: Math.max(0, t.offsetLeft - 24), behavior: still ? 'auto' : 'smooth' });
      if (focus) t.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => { if (i !== tab) show(i); });
      t.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (step) { e.preventDefault(); show((i + step + tabs.length) % tabs.length, true); }
        if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); show(e.key === 'Home' ? 0 : tabs.length - 1, true); }
      });
    });

    const fill = (c) => {
      const d = $('.cs__detail', c);
      const title = $('.cs__title', c).textContent;
      m('badge').textContent = d.dataset.badge;
      m('title').textContent = title;
      m('sub').textContent = d.dataset.sub;
      m('cta').href = 'mailto:Ccebass@technomarkls.com?subject=' + encodeURIComponent('Program submission (similar to ' + title + ')');
      panes.forEach((p, k) => {
        const part = $(`[data-pane="${['metrics', 'structure', 'outcomes'][k]}"]`, d);
        p.replaceChildren(part.cloneNode(true));
      });
      $$('.cm__split', dlg).forEach((sp) => {
        const tm = Number(sp.dataset.tm), co = Number(sp.dataset.co);
        sp.style.setProperty('--s', (tm / (tm + co) * 100).toFixed(1) + '%');
      });
      $('.cm__body', dlg).scrollTop = 0;
    };

    const open = (c, btn) => {
      opener = btn;
      fill(c);
      dlg.showModal();
      root.classList.add('has-modal');
      show(0);
      requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('is-open')));
    };

    const close = () => {
      if (closing || !dlg.open) return;
      closing = true;
      dlg.classList.remove('is-open');
      const done = () => {
        if (!closing) return;
        closing = false;
        dlg.close();
        root.classList.remove('has-modal');
        if (opener) opener.focus();
      };
      if (still) return done();
      const end = (e) => { if (e.target === box && e.propertyName === 'opacity') { box.removeEventListener('transitionend', end); done(); } };
      box.addEventListener('transitionend', end);
      setTimeout(done, 600);   // in case the transition never reports back
    };

    cases.forEach((c) => {
      const btn = $('.cs__open', c);
      btn.addEventListener('click', () => open(c, btn));
    });
    $$('[data-close]', dlg).forEach((el) => el.addEventListener('click', close));
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    addEventListener('resize', () => { if (dlg.open) place(); });
  }

  /* 5. time capsule. The milestone that crosses the middle of the screen is the current one:
     the year on the left rolls to it, its lane on the ruler fills Deep Blue and its row takes the
     Ink rule (red for today). A click scrolls a milestone to the middle. */
  const tl = $('[data-tl]');
  if (tl) {
    const rows = $$('.ms', tl);
    const aside = $('.tl__aside', tl), odoEl = $('[data-odo]', tl), toEl = $('[data-to]', tl), labelEl = $('[data-label]', tl);
    const FROM = 1987, SPAN = 40;   // the ruler runs 1987 to the end of 2026

    /* odometer: four columns of 0 to 9 */
    const cols = [];
    odoEl.textContent = '';
    for (let k = 0; k < 4; k++) {
      const col = document.createElement('span');
      col.className = 'odo__col';
      col.style.setProperty('--d', still ? '0s' : (k * .06) + 's');
      for (let n = 0; n < 10; n++) { const s = document.createElement('span'); s.textContent = n; col.appendChild(s); }
      odoEl.appendChild(col);
      cols.push(col);
    }

    /* ruler: a lane per milestone, decade marks under it */
    const ruler = $('[data-ruler]', tl);
    const lanes = document.createElement('div');
    lanes.className = 'ruler__lanes';
    lanes.style.setProperty('--lanes', rows.length);
    const laneEls = rows.map((r, k) => {
      const a = (Number(r.dataset.from) - FROM) / SPAN, b = (Number(r.dataset.end) + 1 - FROM) / SPAN;
      const el = document.createElement('i');
      el.className = 'ruler__lane' + (r.classList.contains('ms--now') ? ' ruler__lane--now' : '');
      el.style.cssText = `--k:${k};--a:${a};--b:${Math.min(b, 1)}`;
      lanes.appendChild(el);
      return el;
    });
    const axis = document.createElement('div');
    axis.className = 'ruler__axis';
    [['1987', 0], ['2000', 13 / SPAN], ['2010', 23 / SPAN], ['Today', 1]].forEach(([t, a]) => {
      const s = document.createElement('span');
      s.textContent = t;
      s.style.setProperty('--a', a);
      axis.appendChild(s);
    });
    ruler.append(lanes, axis);

    let cur = -1, swap;
    const set = (i) => {
      if (i === cur) return;
      const first = cur === -1;
      cur = i;
      const r = rows[i];
      rows.forEach((x, k) => x.classList.toggle('is-on', k === i));
      laneEls.forEach((x, k) => x.classList.toggle('is-on', k === i));
      String(r.dataset.from).padStart(4, '0').split('').forEach((d, k) => cols[k].style.setProperty('--n', d));
      const text = () => { toEl.textContent = r.dataset.to || ''; labelEl.textContent = r.dataset.label; aside.classList.remove('is-swap'); };
      clearTimeout(swap);
      if (first || still) text();
      else { aside.classList.add('is-swap'); swap = setTimeout(text, 130); }
    };

    tl.classList.add('is-live');
    set(0);

    let ticking = false;
    const pick = () => {
      ticking = false;
      const line = innerHeight * .5;
      let k = 0;
      rows.forEach((r, j) => { if (r.getBoundingClientRect().top < line) k = j; });
      set(k);
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(pick); } }, { passive: true });
    pick();

    rows.forEach((r) => r.addEventListener('click', () => {
      const top = r.getBoundingClientRect().top + scrollY - innerHeight * .5 + 24;
      scrollTo({ top, behavior: still ? 'auto' : 'smooth' });
    }));
  }
})();
