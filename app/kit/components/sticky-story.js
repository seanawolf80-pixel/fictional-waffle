/* Editorial storytelling: the picture stays while the steps scroll past, and switches to match the step in view.
   On phones it becomes a normal stacked section (put an <img> inside each step for phones). No scroll hijacking. */
Kit.define('sticky-story', el => {
  el.classList.add('kit-ss');
  const media = [...el.querySelectorAll('.kit-ss-media > [data-for]')]; const steps = [...el.querySelectorAll('[data-step]')];
  if (!media.length || !steps.length || !('IntersectionObserver' in window)) { media[0] && media[0].classList.add('is-active'); return; }
  const set = id => media.forEach(m => m.classList.toggle('is-active', m.dataset.for === id));
  set(steps[0].dataset.step);
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && set(e.target.dataset.step)), { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach(s => io.observe(s));
  return () => io.disconnect();
});
