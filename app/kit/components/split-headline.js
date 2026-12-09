/* <h1 data-kit="split-headline">Words rise into place</h1>
   Readable by screen readers (aria-label on the heading, split words hidden from them). Fast enough not to delay reading.
   Uses GSAP SplitText when the site loads it, otherwise splits by word itself. */
Kit.define('split-headline', el => {
  if (Kit.reduced()) return;
  const text = el.textContent.trim(); el.classList.add('kit-sh');
  if (window.gsap && window.SplitText) {
    const split = SplitText.create(el, { type: 'words,lines', mask: 'lines', aria: 'auto' });
    gsap.from(split.words, { yPercent: 110, duration: Kit.dur.reveal() / 1000, ease: 'power3.out', stagger: 0.045 });
    return () => split.revert();
  }
  const original = el.innerHTML;
  el.setAttribute('aria-label', text);
  el.innerHTML = text.split(/\s+/).map(w => `<span class="kit-w" aria-hidden="true"><span>${w.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</span></span>`).join(' ');
  el.querySelectorAll('.kit-w > span').forEach((s, n) => s.animate([{ transform: 'translateY(110%)' }, { transform: 'none' }], { duration: Kit.dur.reveal(), delay: n * 45, easing: Kit.ease.out, fill: 'both' }));
  return () => { el.innerHTML = original; el.removeAttribute('aria-label'); };
});
