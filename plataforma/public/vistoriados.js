'use strict';
(() => {
  const section = document.querySelector('#vistoriados');
  if (!section) return;
  const viewport = section.querySelector('.gallery-window');
  const button = section.querySelector('.gallery-control');
  const label = button.querySelector('span');
  const icon = button.querySelector('path');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false;
  function update() {
    viewport.dataset.paused = String(paused);
    button.hidden = motion.matches;
    label.textContent = paused ? 'Continuar' : 'Pausar';
    button.setAttribute('aria-label', paused ? 'Continuar carrossel de vistorias' : 'Pausar carrossel de vistorias');
    icon.setAttribute('d', paused ? 'M8 5l12 7-12 7z' : 'M9 5v14M15 5v14');
    if (motion.matches) viewport.setAttribute('tabindex','0');
    else viewport.removeAttribute('tabindex');
  }
  button.addEventListener('click', () => { paused = !paused; update(); });
  motion.addEventListener('change', update);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      viewport.dataset.offscreen = String(!entry.isIntersecting);
    });
    observer.observe(viewport);
  }
  update();
})();
