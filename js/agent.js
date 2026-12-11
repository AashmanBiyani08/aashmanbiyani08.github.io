/* =========================================================
   agent.js · the order-agent demo and the tea blending toy
   All customers, messages, SKUs and lots are illustrative.
   ========================================================= */
(() => {
  'use strict';
  const AB = window.AB;
  const { $, $$, sleep, toast, reduceMotion } = AB;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  /* ---------- the three messages ---------- */
  const ORDERS = [
    {
      id: 'gupta', name: 'Gupta Tea Stall', ini: 'GT', meta: '23 past orders', time: '7:42 AM',
      msg: 'bhaiya [same as last time|ref], bas [assam|prod] [2 kg extra|qty] 🙏',
      means: 'Same as my last order, just 2 kg more Assam.',
      resolve: '“Same as last time” → their last order: 5 kg Assam CTC and 2 pkt Masala. Add 2 kg to the Assam.',
      lines: [
        { item: 'Assam CTC', sku: 'AS-CTC', qty: '7 kg', conf: 0.96, note: '5 kg last time + 2 kg extra' },
        { item: 'Masala Chai Blend', sku: 'MS-BLD', qty: '2 pkt', conf: 0.94, note: 'Carried over from the last order' }
      ]
    },
    {
      id: 'gulmohar', name: 'Hotel Gulmohar', ini: 'HG', meta: '41 past orders', time: '8:15 AM',
      msg: '[kal subah tak|time] [10kg|qty] [dust wala|prod] aur [3 pkt|qty] [elaichi|prod] bhej dena',
      means: 'Send 10 kg of the dust tea and 3 packets of cardamom tea by tomorrow morning.',
      resolve: 'No “last time” here. “Dust wala” → CTC Dust, “elaichi” → Elaichi Chai, due tomorrow morning.',
      lines: [
        { item: 'CTC Dust', sku: 'CT-DST', qty: '10 kg', conf: 0.97, note: '“dust wala” → CTC Dust' },
        { item: 'Elaichi Chai', sku: 'EL-CHI', qty: '3 pkt', conf: 0.92, note: 'Deliver by tomorrow, morning slot' }
      ]
    },
    {
      id: 'sharma', name: 'Sharma Kirana', ini: 'SK', meta: '9 past orders', time: '9:03 AM',
      msg: '[wohi darjeeling jo pichli baar li thi|ref], [1 kilo|qty]. aur [green tea|prod] [500g|qty]',
      means: 'The same Darjeeling I bought last time, 1 kilo. And 500 g of green tea.',
      resolve: '“Wohi darjeeling” → Darjeeling Second Flush, from their history. Green tea: never ordered before.',
      lines: [
        { item: 'Darjeeling Second Flush', sku: 'DJ-SF2', qty: '1 kg', conf: 0.95, note: 'Matched to their previous Darjeeling order' },
        { item: 'Green Tea', sku: '?', qty: '500 g', conf: 0.52, flag: true, note: 'Two green teas in the catalog' }
      ],
      flag: {
        q: 'Two green teas in the catalog, and this customer hasn’t bought either before. Which one?',
        opts: [['Green Tea · Classic', 'GR-CLS'], ['Green Tea · Tulsi', 'GR-TUL']]
      }
    }
  ];

  const LEGEND = [
    ['ref', 'reference', 'var(--pink)'],
    ['prod', 'product', 'var(--green)'],
    ['qty', 'quantity', 'var(--amber)'],
    ['time', 'time', 'var(--blue)']
  ];

  const agentEl = $('#agent');
  const tabs = $('#agentTabs');
  const chatHead = $('#chatHead');
  const chatBody = $('#chatBody');
  const pipeline = $('#pipeline');
  const draft = $('#draft');
  const review = $('#review');
  const runBtn = $('#runAgent');
  const ledger = $('#ledger');

  if (agentEl && tabs && chatBody && pipeline && runBtn) {
    let cur = ORDERS[0];
    let token = 0;
    let voucher = 4106;

    const richMsg = (msg) => {
      const frag = document.createDocumentFragment();
      const re = /\[([^\]|]+)\|(\w+)\]/g;
      let last = 0, m;
      while ((m = re.exec(msg))) {
        if (m.index > last) frag.append(msg.slice(last, m.index));
        frag.append(el('span', 'ent ent-' + m[2], m[1]));
        last = re.lastIndex;
      }
      if (last < msg.length) frag.append(msg.slice(last));
      return frag;
    };

    function renderTabs() {
      tabs.innerHTML = '';
      ORDERS.forEach((o) => {
        const b = el('button');
        b.type = 'button';
        b.id = 'agent-tab-' + o.id;
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(o === cur));
        b.append(el('span', 'tab-av', o.ini), document.createTextNode(o.name));
        if (o.done) b.append(el('span', 'tab-ok', '✓'));
        b.addEventListener('click', () => select(o.id));
        tabs.append(b);
      });
    }

    function renderChat(o) {
      chatHead.innerHTML = '';
      const who = el('div');
      who.append(el('b', '', o.name), el('small', '', o.meta + ' · WhatsApp'));
      chatHead.append(el('span', 'chat-av', o.ini), who);

      chatBody.innerHTML = '';
      const bubble = el('div', 'bubble');
      bubble.append(richMsg(o.msg), el('time', '', o.time));
      const means = el('p', 'means');
      means.append(el('em', '', 'Means: '), o.means);
      means.hidden = true;
      const legend = el('div', 'legend');
      legend.hidden = true;
      LEGEND.forEach(([k, label, color]) => {
        if (!o.msg.includes('|' + k + ']')) return;
        const s = el('span', '', label);
        const i = el('i');
        i.style.background = color;
        s.prepend(i);
        legend.append(s);
      });
      chatBody.append(bubble, means, legend);
    }

    function setStep(step, state, text) {
      const li = pipeline.querySelector(`[data-step="${step}"]`);
      if (!li) return;
      li.classList.remove('run', 'done', 'wait');
      if (state) li.classList.add(state);
      if (text != null) li.querySelector('small').textContent = text;
    }

    function resetPipeline() {
      $$('li', pipeline).forEach((li) => {
        li.classList.remove('run', 'done', 'wait');
        li.querySelector('small').textContent = '';
      });
      draft.hidden = true;
      draft.innerHTML = '';
      review.hidden = true;
      review.innerHTML = '';
      $$('.ent', chatBody).forEach((e) => e.classList.remove('lit'));
      const means = $('.means', chatBody);
      const legend = $('.legend', chatBody);
      if (means) means.hidden = true;
      if (legend) legend.hidden = true;
    }

    function select(id, autorun) {
      token++;
      cur = ORDERS.find((o) => o.id === id) || ORDERS[0];
      renderTabs();
      renderChat(cur);
      resetPipeline();
      runBtn.disabled = false;
      runBtn.innerHTML = 'Run the agent <span aria-hidden="true">▸</span>';
      if (autorun) run();
    }

    function lineEl(l) {
      const d = el('div', 'dl' + (l.flag ? ' warn' : ''));
      const item = el('span', 'dl-item', l.item);
      item.append(el('span', 'dl-sku', l.sku));
      const conf = el('span', 'conf');
      const track = el('span', 'conf-track');
      const bar = el('span', 'conf-bar');
      bar.style.width = '0%';
      track.append(bar);
      conf.append(el('span', '', 'confidence'), track, el('span', 'conf-val', Math.round(l.conf * 100) + '%'));
      d.append(item, el('span', 'dl-qty', l.qty), el('span', 'dl-note', l.note), conf);
      requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = l.conf * 100 + '%'; }));
      return d;
    }

    function pushLedger(v, name) {
      $('.ledger-empty', ledger)?.remove();
      const li = el('li', '', `${v} · ${name.split(' ')[0]}`);
      ledger.prepend(li);
      while (ledger.children.length > 4) ledger.lastElementChild.remove();
    }

    function approve(o) {
      voucher++;
      const v = 'SO-' + voucher;
      o.done = true;
      setStep('review', 'done', 'Approved by the GM.');
      review.innerHTML = '';
      review.append(el('p', 'review-done', `Pushed to Tally as ${v}.`));
      const next = ORDERS.find((x) => !x.done);
      const nb = el('button', 'btn btn-quiet', next ? `Next message: ${next.name} →` : 'Start the morning over ↺');
      nb.type = 'button';
      nb.addEventListener('click', () => {
        if (next) { select(next.id, true); return; }
        ORDERS.forEach((x) => { x.done = false; });
        select(ORDERS[0].id, true);
      });
      review.append(nb);
      pushLedger(v, o.name);
      renderTabs();
      toast(`${v} is in Tally. Human time: one glance.`);
    }

    function showApprove(o, my, note) {
      review.innerHTML = '';
      review.append(el('p', 'review-note', note));
      const a = el('button', 'btn btn-small btn-approve', 'Approve & push to Tally');
      a.type = 'button';
      a.addEventListener('click', () => { if (my === token) approve(o); });
      review.append(a);
    }

    function showReview(o, my) {
      review.hidden = false;
      review.innerHTML = '';
      const flagged = o.lines.find((l) => l.flag);
      if (!flagged || !o.flag) {
        showApprove(o, my, 'Nothing flagged. The GM gives it one glance.');
        return;
      }
      const q = el('p', 'review-q');
      q.append(el('b', '', 'Flagged: '), o.flag.q);
      const opts = el('div', 'review-opts');
      o.flag.opts.forEach(([name, sku]) => {
        const b = el('button', 'btn btn-small btn-ghost', name);
        b.type = 'button';
        b.addEventListener('click', () => {
          if (my !== token) return;
          const d = $$('.dl', draft)[o.lines.indexOf(flagged)];
          if (d) {
            d.classList.remove('warn');
            d.querySelector('.dl-item').firstChild.textContent = name;
            d.querySelector('.dl-sku').textContent = sku;
            d.querySelector('.dl-note').textContent = 'Picked by the GM';
            d.querySelector('.conf-bar').style.width = '100%';
            d.querySelector('.conf-val').textContent = '100%';
          }
          showApprove(o, my, 'Resolved. Everything else was already right.');
        });
        opts.append(b);
      });
      review.append(q, opts);
    }

    async function run() {
      const my = ++token;
      const o = cur;
      resetPipeline();
      runBtn.disabled = true;
      runBtn.textContent = 'Running…';
      const wait = (ms) => sleep(reduceMotion ? Math.min(ms, 60) : ms).then(() => my === token);

      setStep('read', 'run');
      const ents = $$('.ent', chatBody);
      for (const e of ents) {
        if (!(await wait(240))) return;
        e.classList.add('lit');
      }
      $('.means', chatBody).hidden = false;
      $('.legend', chatBody).hidden = false;
      setStep('read', 'done', `Found ${ents.length} details in Hinglish shorthand.`);

      setStep('match', 'run');
      if (!(await wait(650))) return;
      setStep('match', 'done', `${o.name} · ${o.meta}`);

      setStep('resolve', 'run');
      if (!(await wait(800))) return;
      setStep('resolve', 'done', o.resolve);

      setStep('draft', 'run');
      if (!(await wait(550))) return;
      draft.hidden = false;
      for (const l of o.lines) {
        draft.append(lineEl(l));
        if (!(await wait(260))) return;
      }
      const flagged = o.lines.some((l) => l.flag);
      setStep('draft', 'done', `${o.lines.length} lines drafted${flagged ? ', 1 needs a human' : ''}.`);
      setStep('review', 'wait', flagged ? 'Flagged for the GM.' : 'Waiting for the GM’s glance.');
      showReview(o, my);
      runBtn.disabled = false;
      runBtn.innerHTML = 'Run again <span aria-hidden="true">↺</span>';
    }

    runBtn.addEventListener('click', run);
    tabs.addEventListener('keydown', (e) => {
      const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!dir) return;
      e.preventDefault();
      const i = ORDERS.indexOf(cur);
      const next = ORDERS[(i + dir + ORDERS.length) % ORDERS.length];
      select(next.id);
      $('#agent-tab-' + next.id)?.focus();
    });

    select(ORDERS[0].id);

    // Run the first message on its own the first time the demo scrolls into view.
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setTimeout(() => { if (token <= 1) run(); }, 700);
      }, { threshold: 0.45 });
      io.observe(agentEl);
    }
  }

  /* ---------- tea blending toy ---------- */
  const lotsEl = $('#lots');
  const blendBtn = $('#blendBtn');
  const blendReset = $('#blendReset');
  const blendLog = $('#blendLog');
  const blendId = $('#blendId');

  if (lotsEl && blendBtn && blendLog) {
    const LOTS0 = [
      { id: 'A-114', name: 'Assam CTC', share: 0.6, max: 120, kg: 120 },
      { id: 'D-031', name: 'CTC Dust', share: 0.25, max: 60, kg: 60 },
      { id: 'S-009', name: 'Spice mix', share: 0.15, max: 24, kg: 7.5 }
    ];
    const DEFAULT_LOG = blendLog.textContent;
    const fmtKg = (kg) => String(Math.round(kg * 10) / 10) + ' kg';
    let lots = [];
    let batch = 0;

    function paint() {
      lots.forEach((l) => {
        l.bar.style.width = ((l.kg / l.max) * 100).toFixed(1) + '%';
        l.kgEl.textContent = fmtKg(l.kg);
        l.row.classList.toggle('low', l.kg < l.max * 0.25);
      });
    }

    function build() {
      lotsEl.innerHTML = '';
      lots.forEach((l) => {
        const row = el('div', 'lot');
        const name = el('span', 'lot-name');
        name.append(el('b', '', l.name), el('span', '', `${l.id} · ${Math.round(l.share * 100)}%`));
        const kg = el('span', 'lot-kg');
        const track = el('span', 'lot-track');
        const bar = el('span', 'lot-bar');
        track.append(bar);
        row.append(name, kg, track);
        Object.assign(l, { row, kgEl: kg, bar });
        lotsEl.append(row);
      });
      paint();
    }

    function reset() {
      lots = LOTS0.map((l) => ({ ...l }));
      batch = 0;
      if (blendId) blendId.textContent = 'B-1207';
      blendLog.textContent = DEFAULT_LOG;
      blendBtn.disabled = false;
      build();
    }

    function blend() {
      const need = lots.map((l) => Math.round(10 * l.share * 100) / 100);
      const short = lots.find((l, i) => l.kg + 1e-9 < need[i]);
      if (short) {
        blendLog.textContent = `Not enough ${short.name} (${short.id}) for another 10 kg. Reorder flagged before anyone opens a sheet.`;
        blendBtn.disabled = true;
        short.row.animate?.(
          [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }],
          { duration: 320 }
        );
        return;
      }
      lots.forEach((l, i) => { l.kg = Math.max(0, Math.round((l.kg - need[i]) * 100) / 100); });
      batch++;
      const id = `B-1207-${String(batch).padStart(2, '0')}`;
      if (blendId) blendId.textContent = id;
      const low = lots.filter((l) => l.kg < l.max * 0.25);
      blendLog.textContent = `${id} · 10 kg from ${lots.map((l, i) => `${l.id} (${fmtKg(need[i])})`).join(', ')}.`
        + (low.length ? ` ${low.map((l) => l.id).join(', ')} running low, reorder flagged.` : '');
      paint();
      AB.emit('ab:blend', { batch: id });
    }

    blendBtn.addEventListener('click', blend);
    blendReset?.addEventListener('click', reset);
    reset();
  }
})();
