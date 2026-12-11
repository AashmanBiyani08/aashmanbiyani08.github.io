/* =========================================================
   builds.js · Sahi Byaaj calculator + semantic file search
   ========================================================= */
(() => {
  'use strict';
  const AB = window.AB;
  const { $, tween } = AB;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  /* ---------- Sahi Byaaj ---------- */
  const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
  const ordinal = (d) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = d % 100;
    return d + (s[(v - 20) % 10] || s[v] || s[0]);
  };
  const bigINR = (v) => {
    if (v >= 1e7) return '₹' + num.format(Math.round((v / 1e7) * 100) / 100) + ' crore';
    if (v >= 1e5) return '₹' + num.format(Math.round((v / 1e5) * 100) / 100) + ' lakh';
    return inr.format(v);
  };
  AB.inr = inr;

  const loan = $('#loan');
  const rate = $('#rate');
  const daysEl = $('#days');
  if (loan && rate && daysEl) {
    const loanOut = $('#loanOut');
    const rateOut = $('#rateOut');
    const dayOut = $('#dayOut');
    const over = $('#overcharge');
    const scale = $('#overScale');
    let day = 10;
    let shown = 0;
    let tok = 0;

    const fill = (input) => {
      const p = ((input.value - input.min) / (input.max - input.min)) * 100;
      input.style.setProperty('--p', p + '%');
    };

    const buttons = [];
    for (let d = 1; d <= 20; d++) {
      const b = el('button', '', String(d));
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', 'Handed over on the ' + ordinal(d));
      b.addEventListener('click', () => { day = d; update(); });
      buttons.push(b);
      daysEl.append(b);
    }
    daysEl.addEventListener('keydown', (e) => {
      const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!dir) return;
      e.preventDefault();
      day = Math.min(20, Math.max(1, day + dir));
      update();
      buttons[day - 1].focus();
    });

    function update() {
      const P = +loan.value;
      const r = +rate.value;
      fill(loan);
      fill(rate);
      loanOut.textContent = inr.format(P);
      rateOut.textContent = r.toFixed(2) + '%';
      dayOut.textContent = 'the ' + ordinal(day);
      buttons.forEach((b, i) => {
        const d = i + 1;
        b.classList.toggle('first', d === 1);
        b.classList.toggle('gap', d > 1 && d < day);
        b.setAttribute('aria-checked', String(d === day));
        b.tabIndex = d === day ? 0 : -1;
      });
      const value = (P * (r / 100) * (day - 1)) / 365;
      const my = ++tok;
      tween(shown, value, 450, (v) => {
        if (my !== tok) return;
        shown = v;
        over.textContent = inr.format(Math.round(v));
      });
      scale.textContent = day === 1
        ? 'Cheque handed over the day it’s dated. Nothing to refund.'
        : `${day - 1} days of interest on money you didn’t have. Across 1,000 such loans: ${bigINR(value * 1000)}.`;
    }

    loan.addEventListener('input', update);
    rate.addEventListener('input', update);
    update();
  }

  /* ---------- semantic file search ---------- */
  const FILES = [
    { name: 'scan_0042.pdf', type: 'pdf', desc: 'Draft renewable energy policy, solar subsidies', concepts: 'renewable energy policy solar government subsidy document environment climate power electricity green' },
    { name: 'IMG_20250614_1803.jpg', type: 'img', desc: 'A golden retriever running on a beach at sunset', concepts: 'photo dog beach sea sand pet sunset ocean retriever animal' },
    { name: 'final_final_v3.xlsx', type: 'sheet', desc: 'Tech fest budget: sponsors, venue, food', concepts: 'budget tech fest event expense sponsor sheet finance cost college festival' },
    { name: 'untitled (2).docx', type: 'doc', desc: 'Operating Systems lecture notes: scheduling, deadlocks', concepts: 'os operating system lecture note class scheduling deadlock memory study exam course' },
    { name: 'Screenshot 2026-03-02 at 1.07.44 AM.png', type: 'img', desc: 'A compile error, captured at 1 AM', concepts: 'screenshot error bug code compile night crash debug photo' },
    { name: 'doc_scan_17.pdf', type: 'pdf', desc: 'A signed rental agreement', concepts: 'rental agreement lease signed contract flat house document legal' },
    { name: 'IMG_4471.HEIC', type: 'img', desc: 'Kulhad chai at a roadside stall in Jaipur', concepts: 'chai tea kulhad photo cup jaipur drink stall' },
    { name: 'deck_v2_FINAL.pptx', type: 'deck', desc: 'Fintech pitch deck from a hackathon', concepts: 'pitch deck presentation fintech hackathon startup finance loan' }
  ].map((f) => ({ ...f, set: new Set(f.concepts.split(' ')) }));

  const TYPE_LABEL = { pdf: 'PDF', img: 'IMG', sheet: 'XLS', doc: 'DOC', deck: 'PPT' };
  const SYN = {
    pic: 'photo', pics: 'photo', picture: 'photo', image: 'photo', img: 'photo', snap: 'photo', selfie: 'photo',
    puppy: 'dog', doggo: 'dog', seaside: 'beach', shore: 'beach', coast: 'beach',
    govt: 'government', rule: 'policy', regulation: 'policy', law: 'policy', sustainable: 'renewable',
    spreadsheet: 'sheet', excel: 'sheet', expense: 'expense', money: 'budget', spend: 'budget',
    festival: 'fest', techfest: 'fest', lecture: 'lecture', notes: 'note', class: 'class',
    slide: 'deck', ppt: 'deck', powerpoint: 'deck', bug: 'bug', crash: 'crash', cha: 'chai', chay: 'chai',
    rent: 'rental', contract: 'contract', pdf: 'document', doc: 'document', file: ''
  };
  const STOP = new Set(['the', 'a', 'an', 'of', 'on', 'in', 'at', 'for', 'about', 'my', 'that', 'this', 'with', 'from', 'to', 'and', 'some', 'one', 'it', 'i', 'was', 'is']);

  function tokens(q) {
    return q.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t && !STOP.has(t));
  }
  function norm(t) {
    if (t in SYN) return SYN[t];
    if (t.endsWith('s') && t.length > 3) {
      const s = t.slice(0, -1);
      return SYN[s] ?? s;
    }
    return t;
  }
  const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

  const semInput = $('#semInput');
  const semName = $('#semName');
  const semMeaning = $('#semMeaning');
  const semChips = $('#semChips');

  if (semInput && semName && semMeaning) {
    const PRESETS = [
      'the PDF about renewable energy policy',
      'photo of a dog on the beach',
      'budget sheet for the tech fest',
      'my OS lecture notes',
      'that chai picture'
    ];

    const fileLi = (f, extra) => {
      const li = el('li');
      li.append(el('span', 'f-ico f-' + f.type, TYPE_LABEL[f.type]), el('span', 'f-name', f.name));
      if (extra) li.append(extra);
      return li;
    };

    function search() {
      const q = semInput.value.trim();
      semName.innerHTML = '';
      semMeaning.innerHTML = '';
      if (!q) {
        semName.append(el('li', 'sem-empty', 'Type above, or pick a search.'));
        semMeaning.append(el('li', 'sem-empty', 'Results by meaning show up here.'));
        return;
      }
      const raw = tokens(q);

      // 1) filename search: literal substrings only
      const nameHits = FILES.filter((f) => raw.some((t) => t.length >= 3 && f.name.toLowerCase().includes(t)));
      if (nameHits.length) {
        nameHits.slice(0, 3).forEach((f) => {
          const t = raw.find((x) => x.length >= 3 && f.name.toLowerCase().includes(x));
          semName.append(fileLi(f, el('span', 'f-desc', `Matched “${t}” in the name, nothing more.`)));
        });
      } else {
        const li = el('li', 'sem-empty');
        li.append('No file is ', el('b', '', 'named'), ' anything like that. This is where files go to get lost.');
        semName.append(li);
      }

      // 2) meaning search: concept overlap, shown as a similarity score
      const qs = raw.map(norm).filter(Boolean);
      const scored = FILES.map((f) => {
        const hits = qs.filter((t) => f.set.has(t)).length;
        if (!hits || !qs.length) return null;
        const jitter = (hash(f.name + q) % 7) / 100;
        const sim = Math.min(0.97, 0.42 + 0.5 * (hits / qs.length) + jitter);
        return { f, sim };
      }).filter(Boolean).sort((a, b) => b.sim - a.sim).slice(0, 3);

      if (!scored.length) {
        semMeaning.append(el('li', 'sem-empty', 'Nothing close yet. Try describing what’s inside the file.'));
        return;
      }
      scored.forEach(({ f, sim }) => {
        const score = el('span', 'f-score');
        const bar = el('i');
        bar.style.width = Math.round(sim * 60) + 'px';
        score.append(bar, sim.toFixed(2));
        const frag = document.createDocumentFragment();
        frag.append(el('span', 'f-desc', f.desc), score);
        const li = fileLi(f);
        li.append(frag);
        semMeaning.append(li);
      });
    }

    let t = 0;
    semInput.addEventListener('input', () => { clearTimeout(t); t = setTimeout(search, 110); });
    PRESETS.forEach((p) => {
      const b = el('button', '', p);
      b.type = 'button';
      b.addEventListener('click', () => { semInput.value = p; search(); });
      semChips?.append(b);
    });
    semInput.value = PRESETS[0];
    search();
  }

  /* ---------- Keel: one spoken change of mind, with and without Keel ---------- */
  const kdPlay = $('#kdPlay');
  if (kdPlay) {
    const said = $('#kdSaid');
    const offList = $('#kdOff');
    const onList = $('#kdOn');
    const offEnd = $('#kdOffEnd');
    const onEnd = $('#kdOnEnd');
    const LABEL = { held: 'Held', sent: 'Sent', wrong: 'Sent', dropped: 'Dropped', ran: 'Ran once' };
    let run = 0;

    const call = (list, what) => {
      const li = el('li', 'kd-call');
      li.append(el('span', 'kd-what', what), el('span', 'kd-st'));
      list.append(li);
      return li;
    };
    const mark = (li, state, why) => {
      li.dataset.state = state;
      li.querySelector('.kd-st').textContent = LABEL[state] + (why ? ' · ' + why : '');
    };

    // instant: draw the finished replay at once (on load, and for reduced motion)
    const play = async (instant) => {
      const my = ++run;
      const quick = instant || AB.reduceMotion;
      const wait = (ms) => new Promise((r) => setTimeout(r, quick ? 0 : ms));
      const live = () => my === run;
      const say = async (ms, words) => { await wait(ms); if (live()) said.textContent += words; return live(); };

      offList.textContent = '';
      onList.textContent = '';
      offEnd.textContent = '';
      onEnd.textContent = '';
      said.textContent = '“';
      if (!quick) kdPlay.disabled = true;

      if (!await say(200, 'Book a technician')) return;
      if (!await say(600, ' for Friday…')) return;
      await wait(300); if (!live()) return;
      const offFri = call(offList, 'Book technician · Friday');
      mark(offFri, 'sent', 'before you finished');
      const onFri = call(onList, 'Book technician · Friday');
      mark(onFri, 'held', 'you’re still talking');
      if (!await say(1000, ' no,')) return;
      if (!await say(500, ' Saturday morning.”')) return;
      await wait(300); if (!live()) return;
      mark(offFri, 'wrong', 'can’t be taken back');
      mark(onFri, 'dropped', 'you changed it');
      mark(call(offList, 'Book technician · Saturday morning'), 'sent');
      const onSat = call(onList, 'Book technician · Saturday morning');
      mark(onSat, 'held', 'waiting for you to finish');
      await wait(1100); if (!live()) return;
      mark(onSat, 'ran');
      offEnd.textContent = 'Two bookings. You only wanted one.';
      onEnd.textContent = 'One booking, for Saturday morning.';
      kdPlay.disabled = false;
      if (!instant) kdPlay.firstChild.textContent = 'Play it again ';
    };

    kdPlay.addEventListener('click', () => play(false));
    play(true);
    // play it for real the first time it comes into view
    if (!AB.reduceMotion && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { io.disconnect(); play(false); }
      }, { threshold: 0.6 });
      io.observe($('#keelDemo'));
    }
  }

})();
