/* <span data-kit="stat-counter" data-count="1200" data-suffix="+">1200+</span>
   Only for verified business numbers. The real number is in the HTML, so it's correct without JS and for screen readers. */
Kit.define('stat-counter', el => {
  const target = parseFloat(el.dataset.count); if (!isFinite(target) || Kit.reduced()) return;
  const decimals = (String(el.dataset.count).split('.')[1] || '').length;
  const fmt = n => `${el.dataset.prefix || ''}${n.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${el.dataset.suffix || ''}`;
  const final = el.textContent; el.setAttribute('aria-label', final);
  return Kit.onView(el, () => {
    const t0 = performance.now(), dur = Math.min(1600, Kit.dur.reveal() * 2.2);
    const tick = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(target * e); if (p < 1) requestAnimationFrame(tick); else el.textContent = final; };
    requestAnimationFrame(tick);
  });
});
