'use strict';
(() => {
  const section = document.querySelector('#vistoriados');
  if (!section) return;
  const viewport = section.querySelector('.gallery-window');
  const track = section.querySelector('.gallery-track');
  const group = track?.querySelector('.gallery-group');
  const button = section.querySelector('.gallery-control');
  if (!viewport || !group || !button) return;
  const label = button.querySelector('span');
  const icon = button.querySelector('path');
  let paused = false;
  function update() {
    viewport.dataset.paused = String(paused);
    button.hidden = false;
    label.textContent = paused ? 'Continuar' : 'Pausar';
    button.setAttribute('aria-label', paused ? 'Continuar carrossel de vistorias' : 'Pausar carrossel de vistorias');
    icon.setAttribute('d', paused ? 'M8 5l12 7-12 7z' : 'M9 5v14M15 5v14');
  }
  button.addEventListener('click', () => { paused = !paused; update(); });
  update();
  // CSS is the no-JavaScript fallback; the main engine scrolls the viewport itself.
  // No hover, intersection observer, or CSS motion preference gates autoplay.
  if (typeof window.requestAnimationFrame !== 'function') return;
  viewport.dataset.engine = 'js';
  let distance = 0;
  let offset = 0;
  let last = null;
  const speed = 70; // CSS pixels per second, independently of screen size.
  function measure() {
    const width = group.getBoundingClientRect().width;
    if (width > 0) {
      if (distance > 0) offset = offset / distance * width;
      distance = width;
      offset %= distance;
      viewport.scrollLeft = offset;
    }
  }
  function tick(now) {
    const elapsed = last === null ? 0 : Math.min(50, Math.max(0, now - last));
    last = now;
    if (!distance) measure();
    if (!paused && distance > 0) {
      offset = (offset + speed * elapsed / 1000) % distance;
      viewport.scrollLeft = offset;
    }
    window.requestAnimationFrame(tick);
  }
  measure();
  window.addEventListener('resize',measure,{passive:true});
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(measure);
    observer.observe(group);
  }
  window.requestAnimationFrame(tick);
})();
