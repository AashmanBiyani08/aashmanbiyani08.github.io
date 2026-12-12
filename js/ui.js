/* =========================================================
   ui.js · the desk drawer, ⌘K palette, 30-second version,
   chai scroll cup, IST clock, email copy, trophy tilt
   ========================================================= */
(() => {
  'use strict';
  const AB = window.AB;
  const { $, $$, emit, toast, reduceMotion } = AB;
  const html = document.documentElement;
  const smooth = reduceMotion ? 'auto' : 'smooth';

  /* ---------- the tour: every desk object maps to a panel ---------- */
  const TOUR = [
    { key: 'pushaan', label: 'Pushaan: the order agent', where: 'the phone', obj: 'phone' },
    { key: 'blend', label: 'Tea blending system', where: 'the tea tins', obj: 'tins' },
    { key: 'pivot', label: 'Pivot Path: Document AI', where: 'the laptop', obj: 'laptop' },
    { key: 'sahi', label: 'Sahi Byaaj', where: 'the calculator', obj: 'calculator' },
    { key: 'nexa', label: 'Semantic File Search', where: 'the folders', obj: 'folders' },
    { key: 'keel', label: 'Keel', where: 'the sailboat', obj: 'boat' },
    { key: 'hacks', label: 'Hackathon shelf', where: 'the shelf', obj: 'shelf' },
    { key: 'gdg', label: 'GDG & my blogs', where: 'the magazines', obj: 'magazines' },
    { key: 'awards', label: 'Awards', where: 'the frame', obj: 'frame' },
    { key: 'how', label: 'Rules I work by', where: 'the corkboard', obj: 'corkboard' },
    { key: 'contact', label: 'Chai & a chat', where: 'the kulhad', obj: 'kulhad' }
  ];
  AB.TOUR = TOUR;

  /* ---------- drawer ---------- */
  const drawer = $('#drawer');
  const dBody = $('#drawerBody');
  const dTitle = $('#drawerTitle');
  const dKicker = $('#drawerKicker');
  let current = null, mounted = null, placeholder = null, unmountTimer = 0, openTimer = 0, lastFocus = null;
  const isOpen = () => drawer.classList.contains('open');

  function unmount() {
    clearTimeout(unmountTimer);
    if (mounted && placeholder) {
      placeholder.replaceWith(mounted);
      mounted.classList.remove('in-drawer');
    }
    mounted = null;
    placeholder = null;
  }

  function mount(key) {
    unmount();
    const node = $(`[data-panel="${key}"]`);
    if (!node) return false;
    placeholder = document.createComment('panel:' + key);
    node.parentNode.insertBefore(placeholder, node);
    dBody.appendChild(node);
    node.classList.add('in-drawer');
    if (node.classList.contains('reveal')) node.classList.add('in');
    $$('.reveal', node).forEach((el) => el.classList.add('in'));
    mounted = node;
    return true;
  }

  function open(key) {
    const i = TOUR.findIndex((t) => t.key === key);
    if (i < 0) return;
    const node = $(`[data-panel="${key}"]`);
    if (!(AB.world && AB.world.ready)) {
      if (isOpen()) close();
      node?.scrollIntoView({ behavior: smooth, block: 'start' });
      return;
    }
    clearTimeout(openTimer);
    const go = () => {
      if (!isOpen()) lastFocus = document.activeElement;
      if (!mount(key)) return;
      current = key;
      const t = TOUR[i];
      dKicker.textContent = `${String(i + 1).padStart(2, '0')} / ${TOUR.length} · ${t.where}`;
      dTitle.textContent = t.label;
      dBody.scrollTop = 0;
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
      html.classList.add('drawer-open');
      setTimeout(() => dTitle.focus({ preventScroll: true }), 90);
      emit('ab:panel', { key, open: true, obj: t.obj });
    };
    if (window.scrollY > 40 && !isOpen()) {
      window.scrollTo({ top: 0, behavior: smooth });
      openTimer = setTimeout(go, reduceMotion ? 0 : 600);
    } else {
      go();
    }
  }

  function close() {
    clearTimeout(openTimer);
    if (!isOpen()) return;
    const key = current;
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    html.classList.remove('drawer-open');
    current = null;
    emit('ab:panel', { key, open: false });
    unmountTimer = setTimeout(unmount, 650);
    if (lastFocus && lastFocus.focus && document.contains(lastFocus) && lastFocus !== document.body) {
      lastFocus.focus({ preventScroll: true });
    }
  }

  function step(dir) {
    const i = Math.max(0, TOUR.findIndex((t) => t.key === current));
    open(TOUR[(i + dir + TOUR.length) % TOUR.length].key);
  }

  AB.panel = { open, close, step, current: () => current, isOpen };
  $('#drawerClose')?.addEventListener('click', close);
  $('#drawerPrev')?.addEventListener('click', () => step(-1));
  $('#drawerNext')?.addEventListener('click', () => step(1));
  $('#exploreBtn')?.addEventListener('click', () => open(TOUR[0].key));

  // In-page links while the drawer is open: hop panels, or close and scroll.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !isOpen()) return;
    const id = a.getAttribute('href').slice(1);
    const target = id && document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    const key = target.dataset.panel;
    if (drawer.contains(a) && key && TOUR.some((t) => t.key === key) && key !== current) { open(key); return; }
    close();
    setTimeout(() => target.scrollIntoView({ behavior: smooth, block: 'start' }), 60);
  });

  /* ---------- email ---------- */
  const EMAIL = 'biyaniaashman@gmail.com';
  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(EMAIL);
      toast('Email copied. Talk soon.');
      // both copy buttons (top of the page and the end) say so for a moment
      $$('#copyEmail .copy-hint, [data-copy-email] .hc-copy').forEach((hint) => {
        hint.textContent = 'Copied';
        setTimeout(() => { hint.textContent = 'Copy'; }, 2200);
      });
    } catch (err) {
      window.location.href = 'mailto:' + EMAIL;
    }
  }
  $('#copyEmail')?.addEventListener('click', copyEmail);
  $$('[data-copy-email]').forEach((b) => b.addEventListener('click', copyEmail));

  /* ---------- recruiter mode: the 30-second version ---------- */
  const rec = $('#recruiter');
  const recSheet = $('.rec-sheet', rec);
  const recBar = $('#recBar');
  const recClock = $('#recClock');
  const recDone = $('#recDone');
  let recRAF = 0, recLastFocus = null;

  function openRecruiter() {
    closePalette(true);
    recLastFocus = document.activeElement;
    rec.hidden = false;
    html.classList.add('modal-open');
    recDone.hidden = true;
    recSheet.scrollTop = 0;
    recSheet.focus({ preventScroll: true });
    const t0 = performance.now();
    const D = 30000;
    cancelAnimationFrame(recRAF);
    const tick = (now) => {
      const el = now - t0;
      const p = Math.min(1, el / D);
      recBar.style.width = (p * 100).toFixed(2) + '%';
      recClock.textContent = '0:' + String(Math.max(0, Math.ceil((D - el) / 1000))).padStart(2, '0');
      if (p < 1) recRAF = requestAnimationFrame(tick);
      else { recDone.hidden = false; recClock.textContent = '0:00'; }
    };
    recRAF = requestAnimationFrame(tick);
  }
  function closeRecruiter() {
    if (rec.hidden) return;
    rec.hidden = true;
    cancelAnimationFrame(recRAF);
    if (pal.hidden) html.classList.remove('modal-open');
    if (recLastFocus && recLastFocus.focus) recLastFocus.focus({ preventScroll: true });
  }
  $$('[data-open-recruiter]').forEach((b) => b.addEventListener('click', openRecruiter));
  rec.addEventListener('click', (e) => { if (e.target.closest('[data-close-recruiter]')) closeRecruiter(); });

  function trap(e, container) {
    const f = $$('a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])', container)
      .filter((el) => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (!container.contains(document.activeElement) || document.activeElement === container) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    } else if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }

  /* ---------- ⌘K palette ---------- */
  const pal = $('#palette');
  const palInput = $('#palInput');
  const palList = $('#palList');
  const palAnswer = $('#palAnswer');
  const goTo = (sel) => () => $(sel)?.scrollIntoView({ behavior: smooth, block: 'start' });
  const lensCmd = (key) => () => AB.setLens(key);
  const openUrl = (url) => () => window.open(url, '_blank', 'noopener');

  const COMMANDS = [
    { group: 'Desk', ico: '◎', label: 'Take the desk tour', hint: TOUR.length + ' stops', run: () => open(TOUR[0].key), kw: 'tour start explore 3d desk room walk' },
    { group: 'Desk', ico: '“', label: 'Talk to the desk', hint: 'say or type it', run: () => AB.talk && AB.talk.open(), kw: 'talk voice speak mic microphone say type ask keel' },
    ...TOUR.map((t) => ({ group: 'Desk', ico: '›', label: t.label, hint: t.where, run: () => open(t.key), kw: t.key + ' ' + t.obj })),
    { group: 'Go to', ico: '↓', label: 'Internships', run: goTo('#internships'), kw: 'pushaan pivot path work experience internship orders whatsapp tally document ai' },
    { group: 'Go to', ico: '↓', label: 'Projects', run: goTo('#projects'), kw: 'keel voice agent samsung prism sahi byaaj semantic search nexafiles products demos' },
    { group: 'Go to', ico: '↓', label: 'Hackathons', run: goTo('#hackathons'), kw: 'hackathons wins trophies prizes exasol exathon wehack pushpak' },
    { group: 'Go to', ico: '↓', label: 'GDG & blogs', run: goTo('#community'), kw: 'gdg google developer community codechef sponsorships devjams women techies blog writing' },
    { group: 'Go to', ico: '↓', label: 'Awards', run: goTo('#awards'), kw: 'awards ignatian scholarship merit captain editor olympiad' },
    { group: 'Go to', ico: '↓', label: 'How I work', run: goTo('#how'), kw: 'principles toolbox skills stack' },
    { group: 'Go to', ico: '↓', label: 'Contact', run: goTo('#contact'), kw: 'email talk reach' },
    { group: 'Do', ico: '↗', label: 'Try the Document AI live demo', run: openUrl('https://document-ai-pipeline.streamlit.app'), kw: 'pivot path document ai pipeline ocr demo streamlit try' },
    { group: 'Do', ico: '↗', label: 'Read my tea blog on Medium', run: openUrl('https://medium.com/gdg-vit/dad-called-me-a-failure-i-built-his-replacement-instead-d921723630d0'), kw: 'blog tea pushaan medium story read writing dad failure replacement' },
    { group: 'Do', ico: '↗', label: 'Read “A New Era of PC” on LinkedIn', run: openUrl('https://www.linkedin.com/feed/update/urn:li:ugcPost:7471225804312694784/'), kw: 'blog pc laptop on-device ai spark nvidia arm read writing linkedin' },
    { group: 'Do', ico: '⏱', label: 'Read the 30-second version', run: openRecruiter, kw: 'recruiter summary tldr quick overview' },
    { group: 'Do', ico: '@', label: 'Copy email address', run: copyEmail, kw: 'email mail contact gmail' },
    { group: 'Do', ico: 'in', label: 'Open LinkedIn', run: () => window.open('https://www.linkedin.com/in/aashman-biyani/', '_blank', 'noopener'), kw: 'linkedin profile social connect' },
    { group: 'Do', ico: '↗', label: 'Open GitHub', run: openUrl('https://github.com/AashmanBiyani08'), kw: 'github code repos repositories profile' },
    { group: 'Do', ico: '☾', label: 'Toggle night shift', run: () => AB.toggleTheme(), kw: 'dark mode light theme night lamp' },
    { group: 'Lens', ico: '◐', label: 'Show me product work', run: lensCmd('product'), kw: 'lens filter pm product manager' },
    { group: 'Lens', ico: '◐', label: 'Show me growth & GTM work', run: lensCmd('growth'), kw: 'lens filter marketing gtm outreach sales' },
    { group: 'Lens', ico: '◐', label: 'Show me automation & AI work', run: lensCmd('automation'), kw: 'lens filter ai agent automation llm' },
    { group: 'Lens', ico: '◐', label: 'Show me writing & leadership', run: lensCmd('story'), kw: 'lens filter writing leadership editor' }
  ];

  const FAQ = [
    { q: 'What do you do?', kw: 'what do who are about role job summary',
      a: 'I find the repetitive work that slows a team down, then design the system that removes it. Right now that’s automation at Pushaan Tradelink, a Jaipur tea wholesaler, and a document AI pipeline at Pivot Path. At college it’s sponsorships, events and writing with GDG On Campus VIT.' },
    { q: 'What are you proudest of?', kw: 'proud proudest best project favourite favorite flagship',
      a: 'The Pushaan order agent. Orders arrived as WhatsApp shorthand and got typed into Tally by hand. I designed an agent that drafts every order for a human to approve, and order-taking now takes ≈84.2% less time.' },
    { q: 'What did you build at Pivot Path?', kw: 'pivot path document ai pipeline ocr translate internship data',
      a: 'A document AI pipeline. It sorts every page, reads scans with an OCR ladder (Tesseract, PaddleOCR, TrOCR), finds the main fields, hides personal data and translates into 7 languages on local AI models, keeping the original layout. ₹0 a page. There’s a live demo in the Internships section.' },
    { q: 'Have you written anything?', kw: 'blog blogs writing write article medium read',
      a: 'Two blogs for GDG On Campus VIT. “Dad Called Me a Failure. I Built His Replacement Instead.” is the story of the Pushaan build, on Medium. “A New Era of PC” is a mini blog on why on-device AI could change what a laptop is for, on LinkedIn.' },
    { q: 'How do you use AI?', kw: 'ai llm claude gpt automation agent use',
      a: 'As a builder’s tool, not the decision-maker. I own the process design, business logic and edge cases, AI-assisted development helps me ship faster, and every automation keeps a human review step.' },
    { q: 'Which hackathons have you won?', kw: 'hackathon hackathons win won prize award competition',
      a: '1st at the Exasol Hackathon, 3rd at ExaThon India 2026 with Sahi Byaaj, and best project in track at WEHack with NexaFiles. And right now: selected for the PUSHPAK Grand Challenge at Techfest, IIT Bombay.' },
    { q: 'Can you code?', kw: 'code coding programming languages developer engineer python c++',
      a: 'Yes: C, C++ and Python, and I’m learning full-stack web development with 100xDevs. My edge is knowing what to build and why, then directing the build.' },
    { q: 'Where are you based?', kw: 'where based location live city jaipur vellore',
      a: 'Jaipur, Rajasthan. I’m studying B.Tech CSE (Business Systems) at VIT Vellore, graduating in 2029.' },
    { q: 'What tools do you use?', kw: 'tools stack software make apollo clay lemlist tally',
      a: 'Make.com, the Claude API, Google Sheets & Drive and TallyPrime for automation, Exasol for data, and Apollo, Clay and Lemlist for outreach.' },
    { q: 'How do I reach you?', kw: 'contact reach hire email talk connect',
      a: 'Email is fastest: biyaniaashman@gmail.com. LinkedIn works too.' }
  ];

  AB.FAQ = FAQ; // “Talk to the desk” answers questions from these too

  const STOP = new Set(['what', 'do', 'you', 'your', 'are', 'is', 'the', 'a', 'an', 'how', 'which', 'can', 'of', 'in', 'to', 'me', 'i', 'have', 'did', 'about', 'tell', 'show', 'my', 'and', 'with', 'for']);
  function score(label, kw, q) {
    if (!q) return 1;
    const hay = (label + ' ' + kw).toLowerCase();
    const toks = q.split(/[\s,.?!]+/).filter((t) => t && !STOP.has(t));
    let s = 0;
    for (const t of toks) {
      if (hay.includes(t)) s += t.length > 2 ? 2 : 1;
      else if (t.length > 3 && hay.includes(t.slice(0, -1))) s += 1;
    }
    if (label.toLowerCase().startsWith(q)) s += 3;
    return s;
  }

  let items = [], sel = 0, palLastFocus = null;

  function addGroup(name, arr) {
    if (!arr.length) return;
    const g = document.createElement('li');
    g.className = 'pal-group';
    g.setAttribute('role', 'presentation');
    g.textContent = name;
    palList.appendChild(g);
    arr.forEach((it) => {
      const index = items.length;
      const li = document.createElement('li');
      li.className = 'pal-item';
      li.id = 'pal-opt-' + index;
      li.setAttribute('role', 'option');
      const ico = document.createElement('span'); ico.className = 'pi-ico'; ico.textContent = it.ico || '›';
      const lbl = document.createElement('span'); lbl.className = 'pi-label'; lbl.textContent = it.label;
      li.append(ico, lbl);
      if (it.hint) { const h = document.createElement('span'); h.className = 'pi-hint'; h.textContent = it.hint; li.appendChild(h); }
      li.addEventListener('mousemove', () => { if (sel !== index) { sel = index; mark(false); } });
      li.addEventListener('click', () => choose(index));
      palList.appendChild(li);
      items.push({ ...it, el: li });
    });
  }

  function render() {
    const q = palInput.value.trim().toLowerCase();
    items = [];
    palList.innerHTML = '';
    let faq = FAQ.map((f) => ({ ...f, type: 'faq', label: f.q, ico: '?', s: score(f.q, f.kw, q) }));
    let cmds = COMMANDS.map((c) => ({ ...c, type: 'cmd', s: score(c.label, c.kw + ' ' + (c.hint || ''), q) }));
    if (q) {
      faq = faq.filter((f) => f.s > 0).sort((a, b) => b.s - a.s).slice(0, 3);
      cmds = cmds.filter((c) => c.s > 0).sort((a, b) => b.s - a.s).slice(0, 9);
    } else {
      faq = faq.slice(0, 4);
    }
    addGroup('Ask me', faq);
    const order = [];
    cmds.forEach((c) => { if (!order.includes(c.group)) order.push(c.group); });
    order.forEach((g) => addGroup(g, cmds.filter((c) => c.group === g)));
    if (!items.length) {
      const li = document.createElement('li');
      li.className = 'pal-empty';
      li.textContent = 'Nothing matched. Try “hackathons”, “tour” or “Keel”, or just email me.';
      palList.appendChild(li);
    }
    sel = 0;
    mark(true);
  }

  function mark(scroll) {
    items.forEach((it, i) => it.el.setAttribute('aria-selected', String(i === sel)));
    const cur = items[sel];
    if (cur) {
      palInput.setAttribute('aria-activedescendant', cur.el.id);
      if (scroll) cur.el.scrollIntoView({ block: 'nearest' });
    } else {
      palInput.removeAttribute('aria-activedescendant');
    }
  }

  function choose(i) {
    const it = items[i];
    if (!it) return;
    if (it.type === 'faq') {
      palAnswer.innerHTML = '';
      const b = document.createElement('b'); b.textContent = it.q;
      const p = document.createElement('p'); p.textContent = it.a;
      palAnswer.append(b, p);
      palAnswer.classList.add('show');
      return;
    }
    closePalette(true);
    setTimeout(() => it.run(), 60);
  }

  function openPalette() {
    if (!pal.hidden) return;
    closeRecruiter();
    palLastFocus = document.activeElement;
    pal.hidden = false;
    html.classList.add('modal-open');
    palInput.value = '';
    palAnswer.classList.remove('show');
    palAnswer.innerHTML = '';
    render();
    requestAnimationFrame(() => palInput.focus());
  }
  function closePalette(skipFocus) {
    if (pal.hidden) return;
    pal.hidden = true;
    if (rec.hidden) html.classList.remove('modal-open');
    if (!skipFocus && palLastFocus && palLastFocus.focus) palLastFocus.focus({ preventScroll: true });
  }
  AB.ui = { openPalette, closePalette, openRecruiter, closeRecruiter, copyEmail };

  palInput.addEventListener('input', () => { palAnswer.classList.remove('show'); render(); });
  pal.addEventListener('click', (e) => { if (e.target.closest('[data-close-palette]')) closePalette(); });
  $$('[data-open-palette]').forEach((b) => b.addEventListener('click', openPalette));
  // ⌘ only exists on Apple keyboards; everyone else gets Ctrl (the shortcut accepts both)
  if (!/Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent)) {
    $$('kbd').forEach((k) => { if (k.textContent === '⌘') k.textContent = 'Ctrl'; });
  }

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', (e) => {
    const k = e.key;
    if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'k') {
      e.preventDefault();
      if (pal.hidden) openPalette(); else closePalette();
      return;
    }
    if (!pal.hidden) {
      if (k === 'Escape') { e.preventDefault(); closePalette(); }
      else if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        if (items.length) { sel = (sel + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length; mark(true); }
      } else if (k === 'Enter') { e.preventDefault(); choose(sel); }
      else if (k === 'Tab') e.preventDefault();
      return;
    }
    if (!rec.hidden) {
      if (k === 'Escape') { e.preventDefault(); closeRecruiter(); }
      else if (k === 'Tab') trap(e, recSheet);
      return;
    }
    const t = e.target;
    const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
    if (k === '/' && !inField) { e.preventDefault(); openPalette(); return; }
    if (isOpen()) {
      if (k === 'Escape') { e.preventDefault(); close(); return; }
      const ae = document.activeElement;
      const navFocus = ae === dTitle || ae === document.body || (ae && ae.closest && ae.closest('.drawer-nav'));
      if ((k === 'ArrowRight' || k === 'ArrowLeft') && navFocus) {
        e.preventDefault();
        step(k === 'ArrowRight' ? 1 : -1);
      }
      return;
    }
    if (k === 'Escape' && AB.lensActive && AB.lensActive()) { e.preventDefault(); AB.setLens('all'); }
  });

  /* ---------- chai scroll cup ---------- */
  const cup = $('#cup');
  const chai = $('#chaiFill');
  const cupTip = $('#cupTip');
  let cupQueued = false;
  // Where the cup would sit over the text column, it tucks away while scrolling down
  // and returns on scroll-up (when people want "back to top") or at the end.
  const cupTuckMQ = window.matchMedia('(max-width: 1100px)');
  let cupLastY = window.scrollY;
  function updateCup() {
    cupQueued = false;
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
    chai.setAttribute('y', (53 - 31 * p).toFixed(2));
    const full = p > 0.985;
    cup.classList.toggle('full', full);
    cupTip.textContent = full ? 'Fully steeped ☕' : Math.round(p * 100) + '% steeped';
    if (!cupTuckMQ.matches) { cup.classList.remove('tuck'); cupLastY = y; return; }
    const dy = y - cupLastY;
    if (y < 160) cup.classList.add('tuck');
    else if (full) cup.classList.remove('tuck');
    else if (Math.abs(dy) > 8) cup.classList.toggle('tuck', dy > 0);
    if (Math.abs(dy) > 8 || y < 160) cupLastY = y;
  }
  window.addEventListener('scroll', () => { if (!cupQueued) { cupQueued = true; requestAnimationFrame(updateCup); } }, { passive: true });
  window.addEventListener('resize', updateCup);
  updateCup();
  cup.addEventListener('click', () => window.scrollTo({ top: 0, behavior: smooth }));

  /* ---------- clock (India) ---------- */
  const istEl = $('#istTime');
  const moodEl = $('#istMood');
  const timeFmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true });
  AB.istMinutes = () => {
    const d = new Date();
    return (d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + 330) % 1440;
  };
  function tickClock() {
    // Intl puts a narrow no-break space before "pm"; the mono font lacks it and the fallback renders it wide
    if (istEl) istEl.textContent = timeFmt.format(new Date()).replace(/\s+/g, ' ');
    const h = Math.floor(AB.istMinutes() / 60);
    if (moodEl) {
      moodEl.textContent = h < 5 ? 'Night-shift hours.' : h < 11 ? 'First-chai hours.'
        : h < 17 ? 'Peak building hours.' : h < 21 ? 'Good time for a chat.' : 'Night-shift hours.';
    }
  }
  tickClock();
  setInterval(tickClock, 20000);

  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- trophy tilt ---------- */
  if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
    $$('.tilt').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        card.classList.add('tilting');
        card.style.setProperty('--ry', ((x - 0.5) * 14).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((0.5 - y) * 12).toFixed(2) + 'deg');
        card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        card.style.setProperty('--sx', (x * 100).toFixed(1) + '%');
      });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('tilting');
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* ---------- if the 3D desk never shows up, fall back to the classic hero ---------- */
  setTimeout(() => {
    if (!(AB.world && AB.world.ready)) $('#top')?.classList.add('is-fallback');
  }, 15000);
})();
