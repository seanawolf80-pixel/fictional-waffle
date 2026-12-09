/* Smoo kit core: motion tokens, reduced-motion handling, reveals and auto-start for kit components.
   Components register with Kit.define('name', el => { ...; return () => cleanup }) and start on elements with data-kit="name".
   Works without any library; uses GSAP when the site loads it (window.gsap), otherwise the Web Animations API. */
(function () {
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const ms = v => (v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000) || 0;
  const registry = {}; const cleanups = new WeakMap(); const mounted = new WeakMap();

  const Kit = {
    reduced,
    dur: { micro: () => ms(css('--kit-dur-micro')) || 180, ui: () => ms(css('--kit-dur-ui')) || 280, reveal: () => ms(css('--kit-dur-reveal')) || 600 },
    ease: { out: 'cubic-bezier(0.22, 1, 0.36, 1)', inOut: 'cubic-bezier(0.65, 0, 0.35, 1)' },
    define(name, setup) { registry[name] = setup; document.querySelectorAll(`[data-kit~="${name}"]`).forEach(el => Kit.mount(el, name)); },
    mount(el, name) {
      const on = mounted.get(el) || new Set(); if (on.has(name)) return; on.add(name); mounted.set(el, on);
      const stop = registry[name](el); if (typeof stop === 'function') { const all = cleanups.get(el) || []; all.push(stop); cleanups.set(el, all); }
    },
    destroy(el) { (cleanups.get(el) || []).forEach(f => f()); cleanups.delete(el); mounted.delete(el); },
    // Run fn once when el scrolls into view (or straight away with reduced motion / no IntersectionObserver).
    onView(el, fn, opts = {}) {
      if (reduced() || !('IntersectionObserver' in window)) { fn(); return () => {}; }
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.disconnect(); fn(); } }), { rootMargin: opts.rootMargin || '0px 0px -12% 0px', threshold: opts.threshold || 0.15 });
      io.observe(el); return () => io.disconnect();
    },
    animate(el, keyframes, opts = {}) {
      if (reduced()) return null;
      return el.animate(keyframes, { duration: opts.duration || Kit.dur.reveal(), easing: opts.easing || Kit.ease.out, delay: opts.delay || 0, fill: 'both' });
    },
  };

  // data-kit="reveal": a short, purposeful entrance. Content is visible without JS and with reduced motion.
  Kit.define('reveal', el => {
    if (reduced()) return;
    const items = el.hasAttribute('data-stagger') ? [...el.children] : [el];
    items.forEach(i => { i.style.opacity = '0'; });
    return Kit.onView(el, () => items.forEach((i, n) => {
      const a = Kit.animate(i, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { delay: n * 70 });
      if (a) a.onfinish = () => { i.style.opacity = ''; a.cancel(); }; else i.style.opacity = '';
    }));
  });

  window.Kit = Kit;
  const start = () => Object.keys(registry).forEach(n => document.querySelectorAll(`[data-kit~="${n}"]`).forEach(el => Kit.mount(el, n)));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
