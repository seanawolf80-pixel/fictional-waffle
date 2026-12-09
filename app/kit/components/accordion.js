/* Animated, accessible FAQ built on native details/summary (works without JS). data-single="true" keeps one open. */
Kit.define('accordion', el => {
  el.classList.add('kit-acc');
  const handlers = [];
  el.querySelectorAll('details').forEach(d => {
    const summary = d.querySelector('summary'); const body = [...d.children].find(c => c !== summary); if (!summary || !body) return;
    const onClick = e => {
      if (Kit.reduced()) { if (el.dataset.single === 'true' && !d.open) el.querySelectorAll('details[open]').forEach(o => o !== d && (o.open = false)); return; }
      e.preventDefault();
      if (d.open) {
        const a = body.animate([{ height: `${body.offsetHeight}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: Kit.dur.ui(), easing: Kit.ease.out });
        body.style.overflow = 'hidden'; a.onfinish = () => { d.open = false; body.style.overflow = ''; };
      } else {
        if (el.dataset.single === 'true') el.querySelectorAll('details[open]').forEach(o => o !== d && (o.open = false));
        d.open = true; body.style.overflow = 'hidden';
        const a = body.animate([{ height: '0px', opacity: 0 }, { height: `${body.offsetHeight}px`, opacity: 1 }], { duration: Kit.dur.ui(), easing: Kit.ease.out });
        a.onfinish = () => { body.style.overflow = ''; };
      }
    };
    summary.addEventListener('click', onClick); handlers.push(() => summary.removeEventListener('click', onClick));
  });
  return () => handlers.forEach(f => f());
});
