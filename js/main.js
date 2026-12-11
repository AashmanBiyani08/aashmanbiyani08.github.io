/* =========================================================
   main.js · core helpers, theme, scroll UI, lens, the sheet toy
   Everything else hangs off window.AB.
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function tween(from, to, dur, onUpdate, ease = easeOut) {
    return new Promise((resolve) => {
      if (reduceMotion || dur <= 0) { onUpdate(to); resolve(); return; }
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        onUpdate(from + (to - from) * ease(p));
        if (p < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  let toastTimer = 0;
  function toast(msg, ms = 2800) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  const AB = (window.AB = window.AB || {});
  Object.assign(AB, { $, $$, reduceMotion, emit, sleep, tween, toast, state: {} });

  /* ---------- theme (“night shift”) ---------- */
  const root = document.documentElement;
  const metaTheme = $('meta[name="theme-color"]');
  const themeBtn = $('#themeToggle');
  AB.theme = () => (root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  function syncTheme() {
    const dark = AB.theme() === 'dark';
    if (metaTheme) metaTheme.setAttribute('content', dark ? '#12110E' : '#F7F6F3');
    if (themeBtn) themeBtn.setAttribute('aria-pressed', String(dark));
  }
  syncTheme();
  AB.toggleTheme = (force) => {
    const next = force || (AB.theme() === 'dark' ? 'light' : 'dark');
    if (next === AB.theme()) return;
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('ab-theme', next); } catch (e) { /* private mode */ }
    syncTheme();
    emit('ab:theme', { theme: next });
  };
  themeBtn?.addEventListener('click', () => AB.toggleTheme());
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener?.('change', (e) => {
    let stored = null;
    try { stored = localStorage.getItem('ab-theme'); } catch (_) { /* ignore */ }
    if (stored) return;
    root.setAttribute('data-theme', e.matches ? 'dark' : 'light');
    syncTheme();
    emit('ab:theme', { theme: AB.theme() });
  });

  /* ---------- nav ---------- */
  const nav = $('#nav');
  const onScroll = () => nav && nav.classList.toggle('scrolled', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const hasIO = 'IntersectionObserver' in window;
  const navLinks = $$('.nav-links a');
  if (hasIO) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const id = '#' + e.target.id;
        navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section[id]').forEach((s) => io.observe(s));
  }

  /* ---------- reveal on scroll (with a small sibling stagger) ---------- */
  if (hasIO && !reduceMotion) {
    const revealIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        const sibs = el.parentElement ? $$(':scope > .reveal:not(.in)', el.parentElement) : [el];
        const i = Math.max(0, sibs.indexOf(el));
        el.style.transitionDelay = Math.min(i * 70, 350) + 'ms';
        el.classList.add('in');
        revealIO.unobserve(el);
        setTimeout(() => { el.style.transitionDelay = ''; }, 1500);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    $$('.reveal').forEach((el) => revealIO.observe(el));
  } else {
    $$('.reveal').forEach((el) => el.classList.add('in'));
  }

  /* ---------- counters ---------- */
  const runCount = (el) => {
    const to = parseFloat(el.dataset.count);
    const dec = +(el.dataset.decimals || 0);
    tween(0, to, 1600, (v) => { el.textContent = v.toFixed(dec); });
  };
  if (hasIO) {
    const countIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        countIO.unobserve(e.target);
        runCount(e.target);
      });
    }, { threshold: 0.6 });
    $$('[data-count]').forEach((el) => countIO.observe(el));
  } else {
    $$('[data-count]').forEach(runCount);
  }

  /* ---------- lens: pick a domain, get walked through the matching work ---------- */
  const LENS = {
    all: 'Pick one and I’ll walk you straight to the work that fits. Or scroll on: almost everything below is something you can actually use.',
    product: 'Product: the Pushaan order agent (process design, edge cases, a human review step), the Pivot Path page router, and the PM seat on Semantic File Search.',
    growth: 'Growth & GTM: GDG sponsor outreach rebuilt into batched campaigns on Clay and Lemlist, a win-back agent for customers who drift away, and the events I help run.',
    automation: 'Automation & AI: an order agent on Make.com and the Claude API (≈84.2% less time on order-taking), and a document pipeline that runs for ₹0 a page.',
    story: 'Writing & leadership: two blogs, three years as Chief Editor, General Captain of the student council, and the awards behind them.'
  };
  const LENS_NAME = { product: 'Product', growth: 'Growth & GTM', automation: 'Automation & AI', story: 'Writing & Leadership' };
  const lensBtns = $$('.lens-chips button');
  const lensBar = $('#lensBar');
  const barLabel = $('#lensBarLabel');
  const barCount = $('#lensBarCount');
  let lensKey = 'all', stops = [], stopIdx = 0, lensRaf = 0;

  const navOffset = () => ($('#nav') ? $('#nav').offsetHeight : 64) + 28;
  const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;

  // Matches close together ride along as one stop, so ↓ always moves you somewhere new.
  function buildStops(els) {
    const gap = Math.max(260, window.innerHeight * 0.5);
    const out = [];
    els.map((el) => ({ el, y: docTop(el) })).sort((a, b) => a.y - b.y).forEach((m) => {
      const last = out[out.length - 1];
      if (last && m.y - last.y < gap) last.els.push(m.el);
      else out.push({ y: m.y, els: [m.el] });
    });
    return out;
  }
  function updateCount() {
    if (barCount) barCount.textContent = `${stopIdx + 1} of ${stops.length}`;
  }
  function showStop(i) {
    if (!stops.length) return;
    stopIdx = (i + stops.length) % stops.length;
    const s = stops[stopIdx];
    window.scrollTo({ top: Math.max(0, docTop(s.els[0]) - navOffset()), behavior: reduceMotion ? 'auto' : 'smooth' });
    s.els.forEach((el) => {
      el.classList.remove('lens-ping');
      void el.offsetWidth;
      el.classList.add('lens-ping');
      setTimeout(() => el.classList.remove('lens-ping'), 1600);
    });
    updateCount();
  }
  // keep "2 of 5" honest when the visitor scrolls on their own
  function syncFromScroll() {
    lensRaf = 0;
    if (lensKey === 'all' || !stops.length) return;
    const line = window.scrollY + navOffset() + window.innerHeight * 0.3;
    let k = 0;
    stops.forEach((s, j) => { if (docTop(s.els[0]) <= line) k = j; });
    if (k !== stopIdx) { stopIdx = k; updateCount(); }
  }
  window.addEventListener('scroll', () => {
    if (lensKey !== 'all' && !lensRaf) lensRaf = requestAnimationFrame(syncFromScroll);
  }, { passive: true });
  window.addEventListener('resize', () => {
    if (lensKey !== 'all' && stops.length) stops = buildStops(stops.flatMap((s) => s.els));
  });

  function setLens(key, opts = {}) {
    if (!LENS[key]) key = 'all';
    lensKey = key;
    lensBtns.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.lens === key)));
    document.body.classList.toggle('lens-on', key !== 'all');
    const hits = [];
    $$('[data-tags]').forEach((el) => {
      const hit = key !== 'all' && el.dataset.tags.split(/\s+/).includes(key);
      el.classList.toggle('lens-match', hit);
      if (hit && !el.closest('#drawer')) hits.push(el);
    });
    const reply = $('#lensReply');
    if (reply) reply.textContent = LENS[key];
    if (key === 'all' || !hits.length) {
      stops = [];
      if (lensBar) lensBar.hidden = true;
      document.body.classList.remove('lens-bar-on');
      return;
    }
    stops = buildStops(hits);
    stopIdx = 0;
    if (barLabel) barLabel.textContent = LENS_NAME[key];
    if (lensBar) lensBar.hidden = false;
    document.body.classList.add('lens-bar-on');
    if (opts.jump === false) { updateCount(); syncFromScroll(); return; }
    showStop(0);
  }
  AB.setLens = setLens;
  AB.lensActive = () => lensKey !== 'all';
  lensBtns.forEach((b) => b.addEventListener('click', () => setLens(b.dataset.lens)));
  $('#lensPrev')?.addEventListener('click', () => showStop(stopIdx - 1));
  $('#lensNext')?.addEventListener('click', () => showStop(stopIdx + 1));
  $('#lensClear')?.addEventListener('click', () => {
    setLens('all');
    const lens = $('#lens');
    if (lens) window.scrollTo({ top: Math.max(0, docTop(lens) - navOffset()), behavior: reduceMotion ? 'auto' : 'smooth' });
  });
  $('.lens-chips')?.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!dir) return;
    const i = lensBtns.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const j = (i + dir + lensBtns.length) % lensBtns.length;
    lensBtns[j].focus();
    setLens(lensBtns[j].dataset.lens, { jump: false }); // arrows pick; Enter or a click takes you there
  });
})();
