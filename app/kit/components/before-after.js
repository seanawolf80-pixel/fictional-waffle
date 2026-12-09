/* Before-and-after comparison. Keyboard: arrow keys move the divider. Labels come from data-before / data-after. */
Kit.define('before-after', el => {
  const imgs = el.querySelectorAll('img'); if (imgs.length < 2) return;
  el.classList.add('kit-ba'); imgs[1].classList.add('kit-ba-after');
  const range = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, value: 50 });
  range.setAttribute('aria-label', el.dataset.label || 'Drag to compare before and after');
  const line = Object.assign(document.createElement('span'), { className: 'kit-ba-line' }); line.setAttribute('aria-hidden', 'true');
  el.append(range, line);
  for (const [cls, text] of [['before', el.dataset.before || 'Before'], ['after', el.dataset.after || 'After']]) {
    const t = Object.assign(document.createElement('span'), { className: `kit-ba-label ${cls}`, textContent: text }); t.setAttribute('aria-hidden', 'true'); el.append(t);
  }
  const set = () => el.style.setProperty('--pos', `${range.value}%`);
  range.addEventListener('input', set); set();
  return () => range.removeEventListener('input', set);
});
