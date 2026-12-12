/* =========================================================
   scroll.js · how the page moves on the way down
   Motion only: no words, links or layout change, and none of it
   runs for people who ask their system for reduced motion.
   - the 3D room tips back as you leave it (world.js reads AB.heroScroll)
   - headlines rise out of a mask, word by word
   - section tags land like a block-print stamp (CSS)
   - cards settle onto the page as they scroll in (CSS, where supported)
   - a highlighter sweeps over the proof as you reach it
   ========================================================= */
(() => {
  'use strict';
  const AB = window.AB;
  if (!AB || AB.reduceMotion) return;
  const { $, $$ } = AB;
  document.documentElement.classList.add('motion');

  /* ---------- leaving the desk: how far the room has scrolled away, 0 to 1 ---------- */
  const top = $('#top');
  let queued = false;
  function measure() {
    queued = false;
    const h = top ? top.offsetHeight : window.innerHeight;
    AB.heroScroll = Math.min(1, Math.max(0, window.scrollY / Math.max(1, h * 0.9)));
  }
  window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(measure); } }, { passive: true });
  measure();

  /* ---------- headlines: each word gets its own mask to rise out of ---------- */
  function split(el) {
    let i = 0;
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === Node.TEXT_NODE) {
          if (!n.textContent.trim()) return;
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const w = document.createElement('span');
            w.className = 'w';
            const wi = document.createElement('span');
            wi.className = 'wi';
            wi.style.setProperty('--i', String(i++));
            wi.textContent = part;
            w.appendChild(wi);
            frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === Node.ELEMENT_NODE && !(n instanceof SVGElement)) {
          walk(n);
        }
      });
    };
    walk(el);
    // pieces with no space between them ("<em>users</em>," → the word and its comma) stay on one line,
    // or a narrow phone can start a line with the comma
    const glue = (parent) => {
      let run = [];
      const flush = () => {
        if (run.length > 1) {
          const g = document.createElement('span');
          g.className = 'w-glue';
          run[0].before(g);
          run.forEach((n) => g.appendChild(n));
        }
        run = [];
      };
      Array.from(parent.childNodes).forEach((n) => {
        if (n.nodeType === Node.ELEMENT_NODE && n.tagName !== 'BR') { run.push(n); if (!n.classList.contains('w')) glue(n); }
        else flush();
      });
      flush();
    };
    glue(el);
    el.classList.add('split');
  }
  $$('.sec-title, .lens-title, .contact-title').forEach(split);

  /* ---------- proof: a highlighter sweeps over the numbers once you reach them ---------- */
  const marks = $$('.build-proof b');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('hl-on');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -28% 0px', threshold: 1 });
    marks.forEach((b) => io.observe(b));
  } else {
    marks.forEach((b) => b.classList.add('hl-on'));
  }
})();
