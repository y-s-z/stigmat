(() => {
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
// Local file previews lack a web server to resolve directory links.
if (location.protocol === 'file:') {
  for (const link of $$('a[href]')) {
    if (link.protocol === 'file:' && link.pathname.endsWith('/')) link.pathname += 'index.html';
  }
}
const policy = $('#policy');
$('[data-policy]').addEventListener('click', () => policy.showModal());
$('[data-close-policy]').addEventListener('click', () => policy.close());
const grid = $('#grid');
const heroVideo = $('.hero video');
if (heroVideo) {
  const root = document.documentElement;
  const toggle = $('.intro-toggle');
  const collapsed = () => root.classList.contains('intro-collapsed');
  const allowPlayback = !navigator.connection?.saveData && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const updateToggle = () => {
    heroVideo.closest('.hero').inert = collapsed();
    toggle.textContent = collapsed() ? '+' : '›';
    toggle.setAttribute('aria-expanded', String(!collapsed()));
    toggle.setAttribute('aria-label', collapsed() ? 'Expand intro' : 'Collapse intro');
  };
  updateToggle();
  toggle.hidden = false;
  const poster = $('.hero-poster');
  const small = matchMedia('(max-width: 1024px)');
  heroVideo.addEventListener('playing', () => { poster.hidden = true; });
  heroVideo.addEventListener('error', () => { poster.hidden = false; });
  const startVideo = () => {
    if (!allowPlayback) return;
    const sources = heroVideo.dataset;
    const src = small.matches ? sources.small : sources.src;
    if (heroVideo.getAttribute('src') !== src) {
      const position = heroVideo.currentTime;
      poster.hidden = false;
      heroVideo.muted = true;
      heroVideo.src = src;
      if (position > 0) heroVideo.currentTime = position;
    }
    heroVideo.play().catch(() => {
      if (heroVideo.getAttribute('src') === src) poster.hidden = false;
    });
  };
  toggle.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    root.classList.add('intro-ready');
    const hidden = root.classList.toggle('intro-collapsed');
    try { sessionStorage.setItem('stigmat.introCollapsed', hidden ? '1' : '0'); } catch {}
    updateToggle();
  });
  // Start loading the movie only after the poster is ready or has failed.
  const initVideo = () => {
    startVideo();
    small.addEventListener('change', startVideo);
  };
  poster.decode().then(initVideo, initVideo);
}
if (grid) {
  const toggle = $('#back');
  const cards = $$('.card', grid);
  const mobile = matchMedia('(max-width: 700px)');
  const updateGridToggle = () => {
    const alternate = grid.classList.contains('alternate');
    const twoColumns = mobile.matches !== alternate;
    toggle.textContent = alternate ? '‹' : '+';
    toggle.setAttribute('aria-label', twoColumns ? 'Show 3 products per row' : 'Show 2 products per row');
  };
  mobile.addEventListener('change', () => {
    grid.classList.remove('alternate');
    updateGridToggle();
  });
  updateGridToggle();
  toggle.addEventListener('click', () => {
    const headerBottom = $('.header').getBoundingClientRect().bottom;
    const catalogVisible = cards.some(card => {
      const { top, bottom } = card.getBoundingClientRect();
      return top < window.innerHeight && bottom > headerBottom;
    });
    grid.classList.toggle('alternate');
    updateGridToggle();
    if (!catalogVisible) $('#catalog').scrollIntoView({ block: 'start' });
  });
}
const gallery = $('#product-gallery');
if (gallery) {
  const slides = Array.from(gallery.children);
  const controls = $('#gallery-controls');
  if (controls && slides.length > 1) {
    controls.hidden = false;
    const step = () => slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : gallery.clientWidth;
    const indexNow = () => Math.max(0, Math.min(slides.length - 1, Math.round(gallery.scrollLeft / step())));
    let destination = null;
    let frame = null;
    const update = () => {
      const index = indexNow();
      $('#gallery-position').textContent = `${index + 1} / ${slides.length}`;
      $('[data-gallery="-1"]').disabled = index === 0;
      $('[data-gallery="1"]').disabled = index === slides.length - 1;
    };
    const stopAnimation = () => {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      destination = null;
      gallery.classList.remove('settling');
    };
    const goTo = index => {
      stopAnimation();
      destination = Math.max(0, Math.min(slides.length - 1, index));
      gallery.classList.add('settling');
      gallery.classList.remove('dragging');
      const start = gallery.scrollLeft;
      const end = destination * step();
      const distance = end - start;
      if (Math.abs(distance) < 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gallery.scrollLeft = end;
        stopAnimation();
        return;
      }

      const duration = Math.min(700, 320 + 250 * Math.abs(distance) / step());
      const started = performance.now();
      const animate = now => {
        const progress = Math.min(1, (now - started) / duration);
        const eased = (1 - Math.cos(Math.PI * progress)) / 2;
        gallery.scrollLeft = start + distance * eased;
        if (progress < 1) frame = requestAnimationFrame(animate);
        else stopAnimation();
      };
      frame = requestAnimationFrame(animate);
    };
    const go = delta => goTo((destination ?? indexNow()) + delta);
    $$('[data-gallery]').forEach(button => button.addEventListener('click', () => go(Number(button.dataset.gallery))));
    gallery.addEventListener('scroll', update, {passive:true});
    gallery.addEventListener('wheel', stopAnimation, {passive:true});
    gallery.addEventListener('keydown', event => {
      if (event.target !== gallery || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault(); go(event.key === 'ArrowRight' ? 1 : -1);
    });
    // Touch and trackpad scrolling remain native. Mouse dragging follows the pointer.
    let drag = null;
    gallery.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('video')) {
        stopAnimation();
        return;
      }
      gallery.classList.add('dragging');
      stopAnimation();
      drag = {x:event.clientX, left:gallery.scrollLeft, index:indexNow(), id:event.pointerId};
      gallery.setPointerCapture(event.pointerId);
    });
    gallery.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      gallery.scrollLeft = drag.left + drag.x - event.clientX;
    });
    const endDrag = event => {
      if (!drag || event.pointerId !== drag.id) return;
      const distance = drag.x - event.clientX;
      const target = Math.abs(distance) > 40 ? drag.index + Math.sign(distance) : drag.index;
      drag = null;
      if (gallery.hasPointerCapture(event.pointerId)) gallery.releasePointerCapture(event.pointerId);
      goTo(target);
    };
    gallery.addEventListener('pointerup',endDrag);
    gallery.addEventListener('pointercancel',endDrag);
    gallery.addEventListener('dragstart',event => event.preventDefault());
    window.addEventListener('resize', () => { stopAnimation(); update(); });
    update();
  }
}
const preorder = $('#product-form');
const link = $('#product-add[href^="mailto:"]');
if (preorder && link) {
  preorder.addEventListener('change', () => {
    const size = $('input[name="size"]:checked', preorder).value;
    const url = new URL(link.href);
    const body = url.searchParams.get('body').replace(/\nSize: [^\n]*$/, () => '\nSize: ' + size);
    url.searchParams.set('body', body);
    link.href = url.href.replaceAll('+', '%20');
  });
}
})();
