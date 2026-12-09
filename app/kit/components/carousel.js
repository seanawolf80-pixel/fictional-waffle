/* Native scroll-snap carousel with previous/next buttons. Swipe, trackpad and keyboard (focus a slide, Tab) all work.
   For drag-loop/autoplay, use Embla from the registry instead. */
Kit.define('carousel', el => {
  const track = el.querySelector('.kit-track'); if (!track) return;
  el.classList.add('kit-car'); track.setAttribute('tabindex', '0');
  const nav = Object.assign(document.createElement('div'), { className: 'kit-car-nav' });
  const prev = Object.assign(document.createElement('button'), { type: 'button', innerHTML: '&#8592;' }); prev.setAttribute('aria-label', 'Previous');
  const next = Object.assign(document.createElement('button'), { type: 'button', innerHTML: '&#8594;' }); next.setAttribute('aria-label', 'Next');
  nav.append(prev, next); el.append(nav);
  const step = () => (track.firstElementChild ? track.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0) : track.clientWidth);
  const go = dir => track.scrollBy({ left: dir * step(), behavior: Kit.reduced() ? 'auto' : 'smooth' });
  const update = () => { prev.disabled = track.scrollLeft < 4; next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4; nav.hidden = track.scrollWidth <= track.clientWidth + 4; };
  prev.onclick = () => go(-1); next.onclick = () => go(1);
  track.addEventListener('scroll', update, { passive: true }); window.addEventListener('resize', update); update();
  return () => { track.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
});
