/* Accessible tabs (arrow keys, Home, End) for services, pricing or "who it's for". Without JS every panel shows. */
Kit.define('service-selector', el => {
  el.classList.add('kit-tabs');
  const tabs = [...el.querySelectorAll('[role=tab]')]; if (!tabs.length) return;
  const panel = t => document.getElementById(t.getAttribute('aria-controls'));
  const select = (t, focus) => {
    tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; const p = panel(x); if (p) p.hidden = !on; });
    if (focus) t.focus();
    const p = panel(t); if (p && !Kit.reduced()) Kit.animate(p, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: Kit.dur.ui() });
  };
  const onKey = e => {
    const i = tabs.indexOf(document.activeElement); if (i < 0) return;
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return; e.preventDefault(); select(tabs[(to + tabs.length) % tabs.length], true);
  };
  tabs.forEach(t => t.addEventListener('click', () => select(t, false))); el.addEventListener('keydown', onKey);
  select(tabs.find(t => t.getAttribute('aria-selected') === 'true') || tabs[0], false);
  return () => el.removeEventListener('keydown', onKey);
});
