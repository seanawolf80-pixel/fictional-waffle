/* <form data-kit="quote-form" ...> with <fieldset data-step> groups. Works with Netlify Forms or Formspree.
   Steps are checked with the browser's own validation before moving on; focus moves to each new step's heading. */
Kit.define('quote-form', form => {
  const steps = [...form.querySelectorAll('[data-step]')]; if (steps.length < 2) return;
  form.classList.add('kit-qf', 'is-stepped');
  const bar = Object.assign(document.createElement('div'), { className: 'kit-qf-progress', innerHTML: '<span></span>' });
  bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', form.dataset.progressLabel || 'Form progress'); bar.setAttribute('aria-valuemin', '1'); bar.setAttribute('aria-valuemax', String(steps.length));
  form.prepend(bar);
  const live = Object.assign(document.createElement('p'), { className: 'kit-visually-hidden' }); live.setAttribute('aria-live', 'polite'); form.append(live);
  const submit = form.querySelector('[type=submit]');
  const nav = Object.assign(document.createElement('div'), { className: 'kit-qf-nav' });
  const back = Object.assign(document.createElement('button'), { type: 'button', textContent: form.dataset.back || 'Back' });
  const next = Object.assign(document.createElement('button'), { type: 'button', className: 'kit-qf-next', textContent: form.dataset.next || 'Next' });
  nav.append(back, next); if (submit) nav.append(submit); form.append(nav);
  let i = 0;
  const show = (n, focus) => {
    i = n; steps.forEach((s, k) => s.classList.toggle('is-current', k === i));
    back.hidden = i === 0; next.hidden = i === steps.length - 1; if (submit) submit.hidden = i !== steps.length - 1;
    bar.firstChild.style.setProperty('--p', `${((i + 1) / steps.length) * 100}%`); bar.setAttribute('aria-valuenow', String(i + 1));
    live.textContent = `Step ${i + 1} of ${steps.length}`;
    if (focus) { const h = steps[i].querySelector('legend, h2, h3, input, select, textarea'); if (h) { h.setAttribute('tabindex', h.matches('legend,h2,h3') ? '-1' : h.getAttribute('tabindex')); h.focus(); } }
    if (focus && !Kit.reduced()) Kit.animate(steps[i], [{ opacity: 0, transform: 'translateX(12px)' }, { opacity: 1, transform: 'none' }], { duration: Kit.dur.ui() });
  };
  const valid = () => [...steps[i].querySelectorAll('input, select, textarea')].every(f => f.reportValidity());
  next.addEventListener('click', () => { if (valid()) show(i + 1, true); });
  back.addEventListener('click', () => show(i - 1, true));
  show(0, false);
});
