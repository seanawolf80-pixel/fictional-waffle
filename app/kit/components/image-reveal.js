/* Masked image reveal: the frame opens with clip-path while the image settles from a slight zoom. Uses GSAP if loaded. */
Kit.define('image-reveal', el => {
  el.classList.add('kit-ir'); const img = el.querySelector('img'); if (!img || Kit.reduced()) return;
  const from = { bottom: 'inset(100% 0 0 0)', left: 'inset(0 100% 0 0)', right: 'inset(0 0 0 100%)' }[el.dataset.from || 'bottom'];
  el.style.clipPath = from;
  return Kit.onView(el, () => {
    const d = Kit.dur.reveal() * 1.3;
    if (window.gsap) { gsap.to(el, { clipPath: 'inset(0 0 0 0)', duration: d / 1000, ease: 'power3.out', clearProps: 'clipPath' }); gsap.from(img, { scale: 1.12, duration: d / 1000 * 1.3, ease: 'power3.out', clearProps: 'transform' }); return; }
    const a = el.animate([{ clipPath: from }, { clipPath: 'inset(0 0 0 0)' }], { duration: d, easing: Kit.ease.out, fill: 'both' });
    img.animate([{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: d * 1.3, easing: Kit.ease.out });
    a.onfinish = () => { el.style.clipPath = ''; a.cancel(); };
  });
});
