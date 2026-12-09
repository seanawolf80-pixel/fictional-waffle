/* Shows the bar on phones after the hero, and hides it while a form or the footer is on screen (so it never covers the form). */
Kit.define('enquiry-bar', el => {
  el.classList.add('kit-eb', 'is-hidden');
  const hide = new Set(document.querySelectorAll(el.dataset.hideOver || 'form, footer'));
  let pastHero = false; const visible = new Set();
  const update = () => el.classList.toggle('is-hidden', !pastHero || visible.size > 0);
  const onScroll = () => { pastHero = window.scrollY > window.innerHeight * 0.6; update(); };
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)); update(); }) : null;
  hide.forEach(h => io && io.observe(h));
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  return () => { window.removeEventListener('scroll', onScroll); io && io.disconnect(); };
});
