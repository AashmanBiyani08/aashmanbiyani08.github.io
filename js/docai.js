/* =========================================================
   docai.js · the Pivot Path page router demo.
   The pages are illustrative; every route and every number
   comes from the Document AI pipeline's README and results.
   ========================================================= */
(() => {
  'use strict';
  const AB = window.AB;
  const { $, $$, sleep, reduceMotion } = AB;

  const root = $('#docai');
  const tabs = $('#docaiTabs');
  const page = $('#docaiPage');
  const steps = $('#docaiSteps');
  const out = $('#docaiOut');
  const runBtn = $('#docaiRun');
  if (!root || !tabs || !page || !steps || !out || !runBtn) return;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // [step id, title, what happened, final state]
  const PAGES = [
    {
      id: 'invoice', ini: 'PDF', name: 'Typed invoice',
      steps: [
        ['sort', 'Sort the page', 'Text + table. It has real PDF text, so it skips OCR.'],
        ['read', 'Read it straight from the PDF', 'Exact text, with where every word sits.'],
        ['table', 'Rebuild the table', 'Rows and columns kept. Typed tables scored 100% of cells in testing.'],
        ['fields', 'Find the main fields', 'Number, date, buyer, subtotal, tax, total, GSTIN. Each one checked.'],
        ['lang', 'Detect the language', 'English.']
      ],
      out: 'Done. Typed pages never touch OCR, so they’re the quick ones.'
    },
    {
      id: 'scan', ini: 'हि', name: 'Scanned Hindi notice',
      steps: [
        ['sort', 'Sort the page', 'Scanned: a picture of text, nothing to copy out.'],
        ['clean', 'Clean it up', 'OpenCV straightens the scan and clears the specks.'],
        ['ocr', 'Climb the OCR ladder', 'Tesseract first. Where it’s unsure, PaddleOCR reads those parts again.'],
        ['lang', 'Detect the language', 'Hindi.'],
        ['translate', 'Translate it in place', 'Into English on a local model, written back into the same boxes. Every number is checked.']
      ],
      out: 'सूचना → Notice. Same page, same layout, now in English.'
    },
    {
      id: 'photo', ini: 'IMG', name: 'Phone photo of a receipt',
      steps: [
        ['sort', 'Sort the page', 'Image: a photo, a little turned, with uneven light.'],
        ['clean', 'Clean it up', 'Straightened, light evened out, contrast sharpened.'],
        ['ocr', 'Climb the OCR ladder', 'Tesseract, then PaddleOCR, then TrOCR for the handwritten line.'],
        ['check', 'Still unsure?', 'Under 75% sure after all three, a local vision model can take one more look, and the page is flagged for a person to check.', 'wait']
      ],
      out: 'Flagged for a person instead of slipping through.'
    },
    {
      id: 'kyc', ini: 'ID', name: 'KYC form',
      steps: [
        ['sort', 'Sort the page', 'Text. Read straight from the PDF.'],
        ['read', 'Read it', 'Exact text, line by line.'],
        ['mask', 'Look for personal data', 'Aadhaar, PAN, phone number and e-mail found.'],
        ['hide', 'Hide it in a copy', 'Blacked out in a new PDF. The original stays as it was.']
      ],
      out: 'In testing, 18 of 18 planted values were found and hidden.'
    }
  ];

  const lines = (n, cls = 'dp-line') => Array.from({ length: n }, (_, i) => `<i class="${cls}" style="--w:${[92, 78, 86, 64, 88, 72, 80][i % 7]}%"></i>`).join('');
  const PAGE_HTML = {
    invoice: `
      <div class="dp-sheet dp-invoice">
        <div class="dp-head"><b>INVOICE</b><span class="dp-field" data-f="no">#INV-0412</span></div>
        <div class="dp-meta"><span class="dp-field" data-f="date">Date 02/12</span><span class="dp-field" data-f="gst">GSTIN 08AB…</span></div>
        <div class="dp-field dp-buyer" data-f="buyer">${lines(2)}</div>
        <div class="dp-table">${Array.from({ length: 4 }, () => '<span></span><span></span><span></span>').join('')}</div>
        <div class="dp-sum"><span class="dp-field" data-f="tax">Tax</span><span class="dp-field" data-f="total">Total ₹</span></div>
      </div>`,
    scan: `
      <div class="dp-sheet dp-scan">
        <p class="dp-hindi" data-en="Notice">सूचना</p>
        ${lines(6)}
        <i class="dp-speck" style="left:18%;top:30%"></i><i class="dp-speck" style="left:72%;top:48%"></i><i class="dp-speck" style="left:40%;top:76%"></i><i class="dp-speck" style="left:84%;top:18%"></i>
      </div>`,
    photo: `
      <div class="dp-sheet dp-photo">
        <p class="dp-shop">CHAI POINT</p>
        ${lines(4, 'dp-line dp-dots')}
        <svg class="dp-hand" viewBox="0 0 120 24" aria-hidden="true"><path d="M4 16c8-10 12 6 20-2s10-6 16 2 14-8 20 0 10 6 18-4 12 4 18 0 10-6 18 2"/></svg>
        <span class="dp-flag">check by hand</span>
      </div>`,
    kyc: `
      <div class="dp-sheet dp-kyc">
        <b class="dp-form-h">KYC FORM</b>
        <div class="dp-row"><span>Name</span><i></i></div>
        <div class="dp-row dp-pii"><span>Aadhaar</span><i></i></div>
        <div class="dp-row dp-pii"><span>PAN</span><i></i></div>
        <div class="dp-row dp-pii"><span>Phone</span><i></i></div>
        <div class="dp-row dp-pii"><span>E-mail</span><i></i></div>
        <div class="dp-row"><span>City</span><i></i></div>
      </div>`
  };

  let cur = PAGES[0], token = 0;

  function renderTabs() {
    tabs.innerHTML = '';
    PAGES.forEach((p) => {
      const b = el('button');
      b.type = 'button';
      b.id = 'docai-tab-' + p.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(p === cur));
      b.append(el('span', 'tab-av', p.ini), document.createTextNode(p.name));
      if (p.done) b.append(el('span', 'tab-ok', '✓'));
      b.addEventListener('click', () => select(p.id));
      tabs.append(b);
    });
  }

  function renderSteps(p) {
    steps.innerHTML = '';
    p.steps.forEach(([id, title]) => {
      const li = el('li');
      li.dataset.step = id;
      const body = el('div');
      body.append(el('b', '', title), el('small'));
      li.append(el('span', 'pip'), body);
      steps.append(li);
    });
  }

  function setStep(id, state, text) {
    const li = steps.querySelector(`[data-step="${id}"]`);
    if (!li) return;
    li.classList.remove('run', 'done', 'wait');
    if (state) li.classList.add(state);
    if (text != null) li.querySelector('small').textContent = text;
  }

  function select(id, autorun) {
    token++;
    cur = PAGES.find((p) => p.id === id) || PAGES[0];
    renderTabs();
    page.className = 'docai-page';
    page.dataset.kind = cur.id;
    page.innerHTML = PAGE_HTML[cur.id];
    renderSteps(cur);
    out.hidden = true;
    out.textContent = '';
    runBtn.disabled = false;
    runBtn.innerHTML = 'Route this page <span aria-hidden="true">▸</span>';
    if (autorun) run();
  }

  // what the little page does while each step runs
  function effect(stepId, on) {
    const fx = {
      table: () => page.classList.toggle('fx-table', on),
      fields: () => page.classList.toggle('fx-fields', on),
      clean: () => page.classList.toggle('fx-clean', on),
      ocr: () => page.classList.toggle('fx-scan', on),
      read: () => page.classList.toggle('fx-scan', on),
      translate: () => {
        if (!on) return;
        const h = $('.dp-hindi', page);
        if (h) { h.textContent = h.dataset.en; h.classList.add('dp-en'); }
        page.classList.add('fx-translated');
      },
      check: () => page.classList.toggle('fx-flag', on),
      mask: () => page.classList.toggle('fx-pii', on),
      hide: () => { if (on) page.classList.add('fx-hidden'); }
    }[stepId];
    if (fx) fx();
  }

  async function run() {
    const my = ++token;
    const p = cur;
    select(p.id);
    token = my;
    runBtn.disabled = true;
    runBtn.textContent = 'Routing…';
    const wait = (ms) => sleep(reduceMotion ? Math.min(ms, 60) : ms).then(() => my === token);
    const keep = new Set(['clean', 'fields', 'table', 'mask', 'check']);

    for (const [id, , text, final] of p.steps) {
      setStep(id, 'run');
      effect(id, true);
      if (!(await wait(id === 'ocr' ? 1250 : 780))) return;
      if (!keep.has(id)) effect(id, false);
      setStep(id, final || 'done', text);
    }
    out.textContent = p.out;
    out.classList.toggle('warn', p.steps.some((st) => st[3] === 'wait'));
    out.hidden = false;
    p.done = true;
    renderTabs();
    runBtn.disabled = false;
    runBtn.innerHTML = 'Run again <span aria-hidden="true">↺</span>';
  }

  runBtn.addEventListener('click', run);
  tabs.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    const i = PAGES.indexOf(cur);
    const next = PAGES[(i + dir + PAGES.length) % PAGES.length];
    select(next.id);
    $('#docai-tab-' + next.id)?.focus();
  });

  select(PAGES[0].id);

  // Route the first page on its own the first time the demo scrolls into view.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      setTimeout(() => { if (token <= 1) run(); }, 600);
    }, { threshold: 0.45 });
    io.observe(root);
  }
})();
