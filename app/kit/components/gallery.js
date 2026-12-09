/* Project gallery with an accessible lightbox (native <dialog>: Esc closes, focus is trapped and returned).
   Without JS the links simply open the large images. */
Kit.define('gallery', el => {
  el.classList.add('kit-gal');
  const links = [...el.querySelectorAll('a[href]')]; if (!links.length || !window.HTMLDialogElement) return;
  const dlg = document.createElement('dialog'); dlg.className = 'kit-lb'; dlg.setAttribute('aria-label', 'Image viewer');
  dlg.innerHTML = '<figure><img alt=""><figcaption></figcaption></figure><button class="x" aria-label="Close">&#215;</button><button class="p" aria-label="Previous">&#8592;</button><button class="n" aria-label="Next">&#8594;</button>';
  document.body.append(dlg);
  const img = dlg.querySelector('img'), cap = dlg.querySelector('figcaption'); let i = 0;
  const show = n => { i = (n + links.length) % links.length; const a = links[i], t = a.querySelector('img'); img.src = a.href; img.alt = t ? t.alt : ''; cap.textContent = a.dataset.caption || (t ? t.alt : ''); };
  links.forEach((a, n) => a.addEventListener('click', e => { e.preventDefault(); show(n); dlg.showModal(); if (!Kit.reduced()) Kit.animate(img, [{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: Kit.dur.ui() }); }));
  dlg.querySelector('.x').onclick = () => dlg.close(); dlg.querySelector('.p').onclick = () => show(i - 1); dlg.querySelector('.n').onclick = () => show(i + 1);
  dlg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); });
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.tagName === 'FIGURE') dlg.close(); });
  return () => dlg.remove();
});
