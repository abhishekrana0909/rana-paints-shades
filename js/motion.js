// Light motion layer: scroll reveal, number counters, image parallax. No libraries.
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SEL = ['.sec .eyebrow', '.sec .h2', '.sec .lead', '.tile3', '.fs-box', '.stat', '.svc-c', '.lp-c', '.bcard', '.dcard', '.rcard', '.pcard', '.tcard', '.pe', '.faq details', '.own-photo', '.own-txt > *', '.shop-own > div', '.card', '.dd-s', '.scgrid .sct:nth-child(-n+21)'].join(',');
  let io = null, px = [], ticking = false;
  function count(el) {
    const to = +el.dataset.count, dur = 1400, t0 = performance.now(), fmt = n => Math.round(n).toLocaleString('en-IN');
    if (reduce) { el.textContent = fmt(to); return; }
    const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(to * e); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const vh = innerHeight;
      for (const el of px) {
        const r = el.parentElement.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) continue;
        const k = ((r.top + r.height / 2) - vh / 2) / vh; el.style.transform = `translate3d(0,${(k * -7).toFixed(2)}%,0) scale(1.14)`;
      }
      ticking = false;
    });
  }
  function scan(root) {
    root = root || document;
    if (io) io.disconnect();
    const els = [...root.querySelectorAll(SEL)];
    const counters = [...root.querySelectorAll('[data-count]')];
    px = reduce ? [] : [...root.querySelectorAll('[data-px]')];
    if (reduce || !('IntersectionObserver' in window)) { counters.forEach(count); return; }
    const seen = new Map();
    els.forEach(el => {
      if (el.closest('.hs')) return;
      const p = el.parentElement, i = seen.get(p) || 0; seen.set(p, i + 1);
      el.classList.add('rv'); el.style.setProperty('--d', Math.min(i, 6) * 80 + 'ms');
    });
    io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; const el = e.target; io.unobserve(el);
      if (el.dataset.count) count(el); else el.classList.add('in');
    }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    els.forEach(el => { if (el.classList.contains('rv')) io.observe(el); });
    counters.forEach(el => { el.textContent = '0'; io.observe(el); });
    onScroll();
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  window.MOTION = { scan };
})();
