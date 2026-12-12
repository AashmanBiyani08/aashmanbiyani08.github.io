/* =========================================================
   talk.js · “Talk to the desk”
   Say or type what you want (“open the calculator… no, the phone”)
   and the desk does it, following Keel’s rules, live:
     held      nothing runs while you’re still talking
     dropped   whatever you take back never runs
     run once  one request, one action
     truthful  it says “done” only after checking it happened
   Speech-to-text is the browser’s own (Web Speech API). Where the
   browser can’t listen, people can type, or play an example.
   ========================================================= */
(() => {
  'use strict';
  const AB = window.AB;
  if (!AB || !AB.panel) return;
  const { $ } = AB;
  const html = document.documentElement;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const QUIET = 600;       // quiet after you finish before anything runs: the same 600 ms Keel waits
  const SILENT_END = 1800; // engines that never mark speech as final: this much silence ends the turn
  const TOUR = AB.TOUR || [];
  const stopOf = (key) => TOUR.find((t) => t.key === key);

  /* ---------- what people can ask for ---------- */
  const NAMES = {
    pushaan: ['phone', 'whatsapp', 'order agent', 'orders', 'pushaan', 'pushan'],
    blend: ['tea tins', 'tea tin', 'tins', 'tea blending', 'blending', 'blend', 'tea'],
    pivot: ['laptop', 'pivot path', 'pivot', 'document ai', 'documents', 'document'],
    sahi: ['calculator', 'sahi byaaj', 'sahi', 'byaaj', 'interest', 'loans', 'loan'],
    nexa: ['folders', 'folder', 'files', 'file search', 'semantic search', 'nexafiles', 'nexa'],
    keel: ['sailboat', 'sail boat', 'boat', 'ship', 'keel', 'kiel', 'voice agent'],
    hacks: ['trophy shelf', 'shelf', 'trophies', 'trophy', 'hackathons', 'hackathon'],
    gdg: ['magazines', 'magazine', 'gdg', 'g d g', 'blogs', 'blog', 'community'],
    awards: ['frame', 'awards', 'award', 'certificates', 'certificate'],
    how: ['corkboard', 'cork board', 'notice board', 'pin board', 'how do you work', 'how you work', 'principles'],
    contact: ['kulhad', 'chai', 'cup', 'contact', 'email', 'get in touch']
  };
  const ACTS = {
    tour: { words: ['desk tour', 'tour', 'walk me through', 'show me everything'], what: 'Start · the desk tour' },
    night: { words: ['lights off', 'turn off the lights', 'night shift', 'night mode', 'dark mode', 'dark', 'night'], what: 'Lights · off' },
    day: { words: ['lights on', 'turn on the lights', 'light mode', 'day mode', 'daylight'], what: 'Lights · on' },
    recruiter: { words: ['30 second', 'thirty second', 'summary', 'resume', 'tldr', 'quick version'], what: 'Open · the 30-second version' },
    close: { words: [], what: 'Close · the drawer' }
  };
  // words that change what came before or after them
  const MARKS = {
    retract: ['no', 'nope', 'actually', 'wait', 'sorry', 'i mean', 'make that', 'scratch that', 'or rather', 'rather', 'instead', 'change that', 'on second thought', 'hang on'],
    negate: ['not', 'dont', 'do not', 'instead of', 'rather than', 'except', 'skip'],
    cancel: ['never mind', 'nevermind', 'cancel', 'forget it', 'forget that', 'forget about it', 'stop', 'nothing'],
    close: ['close', 'shut', 'put down', 'put it down', 'put away', 'go back']
  };

  const LEX = [];
  for (const [id, words] of Object.entries(NAMES)) words.forEach((w) => LEX.push({ w: w.split(' '), kind: 'ask', id }));
  for (const [id, a] of Object.entries(ACTS)) a.words.forEach((w) => LEX.push({ w: w.split(' '), kind: 'ask', id }));
  for (const [kind, words] of Object.entries(MARKS)) words.forEach((w) => LEX.push({ w: w.split(' '), kind }));
  LEX.sort((a, b) => b.w.length - a.w.length); // longest phrase wins: “tea tins” before “tea”, “instead of” before “instead”

  const tokens = (s) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);

  /* Read one request. Every thing asked for becomes a row; only the last one
     still standing can run, and only once the turn is over. */
  function parse(text) {
    const toks = tokens(text);
    const used = new Array(toks.length).fill(false);
    const hits = [];
    for (const l of LEX) {
      for (let i = 0; i + l.w.length <= toks.length; i++) {
        let ok = true;
        for (let j = 0; j < l.w.length; j++) if (used[i + j] || toks[i + j] !== l.w[j]) { ok = false; break; }
        if (!ok) continue;
        for (let j = 0; j < l.w.length; j++) used[i + j] = true;
        hits.push({ kind: l.kind, id: l.id, s: i, e: i + l.w.length - 1 });
      }
    }
    hits.sort((a, b) => a.s - b.s);
    const marks = hits.filter((h) => h.kind === 'retract' || h.kind === 'negate' || h.kind === 'cancel');

    // requests in the order they were said; “close the calculator” closes the drawer
    const asks = [];
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (h.kind === 'close') {
        const n = hits[i + 1];
        const joined = !!(n && n.kind === 'ask' && NAMES[n.id] && n.s - h.e <= 3);
        asks.push({ id: 'close', s: h.s, e: joined ? n.e : h.e });
        if (joined) i++;
      } else if (h.kind === 'ask') {
        asks.push({ id: h.id, s: h.s, e: h.e });
      }
    }
    // “the phone… the phone” is one request
    const list = [];
    for (const a of asks) {
      const last = list[list.length - 1];
      if (last && last.id === a.id && !marks.some((m) => m.s > last.e && m.s < a.s)) last.e = a.e;
      else list.push({ id: a.id, s: a.s, e: a.e, state: 'held', why: '' });
    }
    // “not the calculator”: a negation just before a request drops it
    for (const a of list) {
      if (marks.some((m) => m.kind === 'negate' && m.e < a.s && a.s - m.e <= 3)) { a.state = 'dropped'; a.why = 'you said not'; }
    }
    // the last request still standing is the one that counts
    const standing = list.filter((a) => a.state === 'held');
    let target = standing[standing.length - 1] || null;
    for (const a of standing) {
      if (a === target) continue;
      a.state = 'dropped';
      a.why = marks.some((m) => m.kind === 'retract' && m.s > a.e) ? 'you changed it' : 'one thing at a time';
    }
    // “… never mind” after the last request calls the whole thing off
    const lastEnd = list.length ? list[list.length - 1].e : -1;
    const cancelled = marks.some((m) => m.kind === 'cancel' && m.s > lastEnd);
    if (cancelled && target) { target.state = 'dropped'; target.why = 'you called it off'; target = null; }
    const seen = {};
    list.forEach((a) => { seen[a.id] = (seen[a.id] || 0) + 1; a.key = a.id + '#' + seen[a.id]; });
    return { list, target, cancelled, empty: !toks.length };
  }

  /* Not a desk request? It may be a question the ⌘K menu already answers in Aashman’s words. */
  const SKIP = new Set('a an the is are am you your do does did i me my to of in on for and or can tell about show please'.split(' '));
  function answer(text) {
    const said = tokens(text);
    const heard = new Set(said);
    const useful = said.filter((t) => !SKIP.has(t));
    let best = null, bestScore = 0;
    for (const f of AB.FAQ || []) {
      const hay = ' ' + tokens(f.q + ' ' + f.kw).join(' ') + ' ';
      const q = tokens(f.q);
      let s = q.filter((w) => heard.has(w)).length / q.length >= 0.75 ? 3 : 0;
      for (const t of useful) {
        if (hay.includes(' ' + t + ' ')) s += t.length > 3 ? 2 : 1;
        else if (t.length > 4 && hay.includes(' ' + t.slice(0, -1))) s += 1;
      }
      if (s > bestScore) { best = f; bestScore = s; }
    }
    return bestScore >= 2 ? best : null;
  }

  /* ---------- the panel ---------- */
  const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7"/></svg>';
  const panel = document.createElement('div');
  panel.className = 'talk';
  panel.id = 'talk';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'talkTitle');
  panel.innerHTML = `
    <div class="talk-head">
      <button class="talk-mic" id="talkMic" type="button" aria-pressed="false" aria-label="Start listening">${MIC}</button>
      <div class="talk-titles">
        <p class="talk-title" id="talkTitle">Talk to the desk</p>
        <p class="talk-state" id="talkState"></p>
      </div>
      <button class="talk-x" id="talkClose" type="button" aria-label="Close">✕</button>
    </div>
    <p class="talk-said idle" id="talkSaid">“Open the calculator… no, the phone.”</p>
    <ol class="kd-calls" id="talkCalls" aria-label="What the desk will do"></ol>
    <p class="talk-end" id="talkEnd" aria-live="polite"></p>
    <form class="talk-type" id="talkForm" autocomplete="off">
      <input id="talkInput" type="text" enterkeyhint="send" spellcheck="false" placeholder="…or type it and press Enter" aria-label="Type what you want the desk to do">
      <button type="submit" aria-label="Send">↵</button>
    </form>
    <div class="talk-try">
      <span>Play</span>
      <button type="button" data-say="Show me the sailboat">“Show me the sailboat”</button>
      <button type="button" data-say="Open the calculator… no, the phone">“Open the calculator… no, the phone”</button>
      <button type="button" data-say="Lights off" data-lights>“Lights off”</button>
    </div>
    <p class="talk-fine">Keel’s rules, live: nothing runs while you’re still talking, anything you take back is dropped, each request runs once, and it only says “done” after checking. Your browser turns speech into text (Chrome sends the audio to Google to do that). This site keeps none of it.</p>`;
  document.body.appendChild(panel);

  const micBtn = $('#talkMic', panel);
  const stateEl = $('#talkState', panel);
  const saidEl = $('#talkSaid', panel);
  const callsEl = $('#talkCalls', panel);
  const endEl = $('#talkEnd', panel);
  const formEl = $('#talkForm', panel);
  const inputEl = $('#talkInput', panel);
  const lightsBtn = $('[data-lights]', panel);
  if (!SR) micBtn.hidden = true;

  const state = (msg) => { stateEl.textContent = msg; };
  const idle = () => state(SR ? 'Tap the mic and say what you want, or type it.' : 'This browser can’t listen, so type it or play an example.');
  const say = (msg, kind) => { endEl.className = 'talk-end' + (kind ? ' ' + kind : ''); endEl.textContent = msg; };
  function syncLights() {
    const s = AB.theme && AB.theme() === 'dark' ? 'Lights on' : 'Lights off';
    lightsBtn.dataset.say = s;
    lightsBtn.textContent = '“' + s + '”';
  }
  document.addEventListener('ab:theme', syncLights);

  /* ---------- rows: the same pills as the Keel replay ---------- */
  const LABEL = { held: 'Held', sent: 'Sent', dropped: 'Dropped', ran: 'Ran once', wrong: 'Didn’t run' };
  const whatOf = (id) => (NAMES[id] ? 'Open · ' + (stopOf(id)?.where || id) : ACTS[id].what);
  function row(what) {
    const li = document.createElement('li');
    li.className = 'kd-call';
    const w = document.createElement('span');
    w.className = 'kd-what';
    w.textContent = what;
    const st = document.createElement('span');
    st.className = 'kd-st';
    li.append(w, st);
    return li;
  }
  function mark(li, s, why) {
    if (!li) return;
    li.dataset.state = s;
    li.querySelector('.kd-st').textContent = LABEL[s] + (why ? ' · ' + why : '');
  }

  /* ---------- a turn: one request, start to finish ---------- */
  let turn = null;
  function newTurn(mode) {
    if (turn) { turn.dead = true; clearTimeout(turn.quiet); clearTimeout(turn.silent); }
    turn = { mode, text: '', base: '', rows: new Map(), done: false, ran: false, ranKey: null };
    callsEl.textContent = '';
    say('');
    saidEl.textContent = '…';
    saidEl.classList.add('idle');
    return turn;
  }

  function render(t, phase) {
    const { list } = parse(t.text);
    const want = [];
    for (const a of list) {
      let li = t.rows.get(a.key);
      if (!li) { li = row(whatOf(a.id)); t.rows.set(a.key, li); }
      if (!(t.ran && a.key === t.ranKey)) {
        const why = a.state !== 'held' ? a.why
          : phase === 'waiting' ? 'waiting for you to finish'
          : t.mode === 'typed' ? 'you’re still typing' : 'you’re still talking';
        mark(li, a.state, why);
      }
      want.push(li);
    }
    t.rows.forEach((li, key) => { if (!list.some((a) => a.key === key)) { li.remove(); t.rows.delete(key); } });
    const cur = Array.from(callsEl.children);
    const inOrder = cur.every((el, i) => el === want[i]);
    (inOrder ? want.slice(cur.length) : want).forEach((li) => callsEl.appendChild(li));
  }

  // words arrive (spoken, typed or played); nothing runs until the turn is over and it has been quiet
  function heard(t, text, final) {
    if (t.dead || t.done) return;
    t.text = text;
    saidEl.classList.toggle('idle', !text.trim());
    saidEl.textContent = text.trim() ? '“' + text.trim() + (final ? '”' : '') : '…';
    render(t, final ? 'waiting' : 'talking');
    clearTimeout(t.quiet);
    clearTimeout(t.silent);
    if (final) {
      state('Heard you. Waiting 600 ms in case you’re not done.');
      t.quiet = setTimeout(() => finish(t), QUIET);
    } else {
      state(t.mode === 'voice' ? 'Listening… tap the mic when you’re done.' : t.mode === 'typed' ? 'Press Enter when you’re done.' : 'Playing an example. No mic involved.');
      if (t.mode === 'voice') t.silent = setTimeout(() => finish(t), SILENT_END);
    }
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function until(check, ms) {
    const t0 = performance.now();
    for (;;) {
      let ok = false;
      try { ok = !!check(); } catch (e) { ok = false; }
      if (ok) return true;
      if (performance.now() - t0 > ms) return false;
      await sleep(80);
    }
  }

  // do it, then check it really happened (truthful: no “done” on faith)
  async function act(id) {
    const P = AB.panel;
    if (NAMES[id] || id === 'tour') {
      const key = id === 'tour' ? TOUR[0].key : id;
      P.open(key);
      if (AB.world && AB.world.ready) return until(() => P.isOpen() && P.current() === key, 2600);
      const el = $(`[data-panel="${key}"]`); // without the 3D desk, opening means scrolling to it
      return until(() => { const r = el.getBoundingClientRect(); return r.top < window.innerHeight * 0.5 && r.bottom > 0; }, 2600);
    }
    if (id === 'night' || id === 'day') {
      const want = id === 'night' ? 'dark' : 'light';
      AB.toggleTheme(want);
      return until(() => AB.theme() === want, 600);
    }
    if (id === 'recruiter') {
      AB.ui.openRecruiter();
      return until(() => !$('#recruiter').hidden, 600);
    }
    if (id === 'close') {
      if (!P.isOpen()) return 'noop';
      P.close();
      return until(() => !P.isOpen(), 1200);
    }
    return false;
  }

  function doneLine(id) {
    const desk = !!(AB.world && AB.world.ready); // without the 3D desk, “open” means scrolling to it
    if (NAMES[id]) { const s = stopOf(id); return desk ? `Done. Opened ${s.where} (${s.label}).` : `Done. Scrolled to ${s.label}.`; }
    return {
      tour: desk ? `Done. The tour starts at ${TOUR[0].where}.` : `Done. Scrolled to the first stop, ${TOUR[0].label}.`,
      night: 'Done. Lights off.',
      day: 'Done. Lights on.',
      recruiter: 'Done. Here’s the 30-second version.',
      close: 'Done. Drawer closed.'
    }[id];
  }

  async function finish(t) {
    if (t.dead || t.done) return;
    t.done = true;
    clearTimeout(t.quiet);
    clearTimeout(t.silent);
    if (t.mode === 'voice') stopListening();
    const { list, target, cancelled, empty } = parse(t.text);
    render(t, 'waiting');
    if (!target) {
      const f = !cancelled && !list.length && !empty && answer(t.text);
      if (f) say(f.a, 'answer');
      else if (cancelled) say('Nothing ran: you called it off.');
      else if (list.length) say('Nothing ran: you said not to.');
      else if (empty) say('I didn’t hear anything. Try again, or type it.');
      else say('Nothing on the desk matched that. Try “show me the sailboat”, or ask “what do you do?”');
      if (f) state('Not something on the desk, so here’s the answer.');
      else idle();
      return;
    }
    t.ran = true; // run once
    t.ranKey = target.key;
    const li = t.rows.get(target.key);
    mark(li, 'sent', 'checking it happened');
    state('Running it once, then checking.');
    const res = await act(target.id);
    if (t.dead) return;
    if (res === 'noop') { mark(li, 'dropped', 'nothing was open'); say('Nothing was open, so there was nothing to close.'); }
    else if (res) { mark(li, 'ran'); say(doneLine(target.id), 'ok'); }
    else { mark(li, 'wrong', 'it didn’t happen'); say('That didn’t work, so I won’t say it did.'); }
    idle();
    // on phones the panel sits over the desk: step aside once the drawer is open
    if (res === true && (NAMES[target.id] || target.id === 'tour') && window.matchMedia('(max-width: 760px)').matches) {
      setTimeout(() => { if (turn === t) close(); }, 1800);
    }
  }

  /* ---------- the mic ---------- */
  let rec = null, listening = false;
  const ERR = {
    'not-allowed': 'The mic is blocked for this site. Type it instead, or play an example.',
    'service-not-allowed': 'This browser won’t listen here. Type it instead, or play an example.',
    'audio-capture': 'No microphone found. Type it instead.',
    'network': 'Couldn’t reach the speech service. Type it instead.',
    'no-speech': 'I didn’t hear anything. Tap the mic and try again.',
    'language-not-supported': 'Speech isn’t available for this language here. Type it instead.'
  };
  function syncMic() {
    micBtn.setAttribute('aria-pressed', String(listening));
    micBtn.setAttribute('aria-label', listening ? 'Stop listening' : 'Start listening');
  }
  function stopListening() {
    if (rec) { try { rec.stop(); } catch (e) { /* already stopped */ } }
  }
  function listen() {
    if (!SR) return;
    if (listening) { stopListening(); return; } // tapping again means “I’m done”
    const t = newTurn('voice');
    try {
      rec = new SR();
      const lang = navigator.language || '';
      rec.lang = /^en\b/i.test(lang) ? lang : 'en-US';
      rec.interimResults = true;
      rec.continuous = !/Android/i.test(navigator.userAgent); // Android repeats words in continuous mode
      rec.maxAlternatives = 1;
    } catch (e) {
      rec = null;
      state('This browser can’t listen right now. Type it instead.');
      return;
    }
    const r = rec;
    r.onstart = () => { listening = true; syncMic(); state('Listening… say what you want.'); };
    r.onresult = (e) => {
      let text = '';
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      heard(t, text, e.results[e.results.length - 1].isFinal);
    };
    r.onerror = (e) => {
      if (e.error === 'aborted') return;
      state(ERR[e.error] || 'Listening stopped. Type it instead.');
      if (!t.done && !t.dead) {
        t.done = true; // a turn that was cut off never runs: it may not have been finished
        clearTimeout(t.quiet);
        clearTimeout(t.silent);
        t.rows.forEach((li) => { if (li.dataset.state === 'held') mark(li, 'dropped', 'the mic cut out'); });
        if (t.text.trim()) say('Nothing ran, because I couldn’t hear the end.');
      }
    };
    r.onend = () => {
      if (rec === r) rec = null;
      listening = false;
      syncMic();
      if (!t.done && !t.dead) {
        if (t.text.trim()) finish(t);
        else { t.done = true; saidEl.textContent = '…'; state('I didn’t hear anything. Tap the mic and try again.'); }
      }
    };
    try { r.start(); } catch (e) { rec = null; state('The mic is busy. Try again in a moment.'); }
  }
  micBtn.addEventListener('click', listen);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopListening(); });

  /* ---------- typing: Enter ends your turn, typing again within 600 ms continues it ---------- */
  let typing = null;
  const typed = (t) => [t.base, inputEl.value.trim()].filter(Boolean).join(' ');
  inputEl.addEventListener('input', () => {
    if (!typing || typing.dead || typing.done) {
      if (!inputEl.value.trim()) return;
      stopListening();
      typing = newTurn('typed');
    }
    heard(typing, typed(typing), false);
  });
  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!inputEl.value.trim()) return;
    if (!typing || typing.dead || typing.done) { stopListening(); typing = newTurn('typed'); }
    const text = typed(typing);
    typing.base = text;
    inputEl.value = '';
    heard(typing, text, true);
  });

  /* ---------- examples: a spoken request played back word by word ---------- */
  async function play(text) {
    stopListening();
    const t = newTurn('demo');
    const parts = text.match(/\S+\s*/g) || [];
    let so = '';
    for (const p of parts) {
      await sleep(/…\s*$/.test(so) ? 700 : 230);
      if (t.dead) return;
      so += p;
      heard(t, so, false);
    }
    await sleep(300);
    if (!t.dead) heard(t, so, true);
  }
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-say]');
    if (b) play(b.dataset.say);
  });

  /* ---------- open / close ---------- */
  let lastFocus = null;
  function open() {
    syncLights();
    if (panel.hidden) {
      lastFocus = document.activeElement;
      panel.hidden = false;
      html.classList.add('talk-open');
      if (!turn) idle();
    }
    requestAnimationFrame(() => (SR ? micBtn : inputEl).focus({ preventScroll: true }));
  }
  function close() {
    if (panel.hidden) return;
    if (turn && !turn.done) turn.dead = true;
    stopListening();
    panel.hidden = true;
    html.classList.remove('talk-open');
    if (panel.contains(document.activeElement) && lastFocus && document.contains(lastFocus) && lastFocus.focus) {
      lastFocus.focus({ preventScroll: true });
    }
  }
  $('#talkClose', panel).addEventListener('click', close);
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-open-talk]')) { e.preventDefault(); open(); }
  });
  // Escape inside the panel closes the panel, not whatever is open behind it
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden && panel.contains(document.activeElement)) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }, true);

  AB.talk = { open, close, parse };
})();
