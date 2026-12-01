(() => {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  let paused = reduced.matches;
  const motionButton = document.querySelector('[data-motion-toggle]');
  const isVietnamese = document.documentElement.lang === 'vi';
  const ownAnimations = new Set();
  const heroVideo = document.querySelector('[data-hero-video]');
  const videoButton = document.querySelector('[data-video-toggle]');
  let videoManuallyPaused = false;
  let pageVisible = !document.hidden;
  const tracks = [];
  const animate = (element, frames, options) => {
    if (!element || paused || !element.animate) return;
    const animation = element.animate(frames, options);
    ownAnimations.add(animation);
    animation.finished.catch(() => {}).finally(() => ownAnimations.delete(animation));
    return animation;
  };
  function syncVideo() {
    if (!heroVideo) return;
    const shouldPlay = !paused && !videoManuallyPaused && pageVisible;
    if (shouldPlay) heroVideo.play().catch(() => {}); else heroVideo.pause();
    if (videoButton) {
      videoButton.textContent = shouldPlay ? 'Ⅱ' : '▶';
      videoButton.setAttribute('aria-label', shouldPlay ? (isVietnamese ? 'Tạm dừng video' : 'Pause factory video') : (isVietnamese ? 'Phát video' : 'Play factory video'));
      videoButton.setAttribute('aria-pressed', String(!shouldPlay));
    }
  }
  function updateMotion() {
    document.documentElement.classList.toggle('motion-paused', paused);
    if (motionButton) {
      motionButton.setAttribute('aria-pressed', String(paused));
      motionButton.textContent = paused ? (isVietnamese ? 'Bật chuyển động' : 'Resume motion') : (isVietnamese ? 'Tạm dừng chuyển động' : 'Pause motion');
    }
    ownAnimations.forEach(a => paused ? a.finish() : a.play());
    tracks.forEach(track => track.resetClock());
    syncVideo();
  }
  motionButton?.addEventListener('click', () => { paused = !paused; updateMotion(); });
  reduced.addEventListener('change', event => { paused = event.matches; updateMotion(); });
  videoButton?.addEventListener('click', () => { videoManuallyPaused = !videoManuallyPaused; syncVideo(); });
  document.addEventListener('visibilitychange', () => { pageVisible = !document.hidden; tracks.forEach(t => t.resetClock()); syncVideo(); });

  // 默认内容可见；只在进入视口时运行动画，脚本或观察器失败也不会留下空白栏目。
  const revealed = new WeakSet();
  const revealSelector = '.section-heading, .proof-heading, .equipment-heading, .about-grid>div, .about-factory-grid>div, .why-grid article, .advantage-grid article, .manufacturing-grid article, .service-grid article, .steps-grid article, .cooperation-grid article, .proof-shot, .equipment-card, .sample-inner, .faq-heading, .contact-cards>a, .reference-contact-cards>a';
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting || revealed.has(entry.target)) return;
      revealed.add(entry.target);
      const index = [...entry.target.parentElement.children].indexOf(entry.target);
      animate(entry.target, [{ opacity: .2, transform: 'translateY(30px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 750, delay: Math.min(index, 3) * 70, easing: 'cubic-bezier(.18,.8,.2,1)' });
      observer.unobserve(entry.target);
    });
  }, { threshold: .12 }) : null;
  document.querySelectorAll(revealSelector).forEach(element => observer?.observe(element));
  document.querySelectorAll('.hero .eyebrow, .hero h1, .hero .hero-description, .hero .hero-copy, .hero .hero-actions, .hero .hero-capacity').forEach((element, index) => {
    animate(element, [{ opacity: 0, transform: 'translateY(36px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 1000, delay: 120 + index * 100, easing: 'cubic-bezier(.15,.85,.2,1)' });
  });

  const progress = document.querySelector('.reading-progress');
  let scrollQueued = false;
  function updateScroll() {
    scrollQueued = false;
    const length = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.transform = `scaleX(${length > 0 ? scrollY / length : 0})`;
    const header = document.querySelector('.site-header');
    header?.classList.toggle('header-compact', scrollY > 50);
    if (!paused && finePointer.matches && heroVideo && scrollY < innerHeight) heroVideo.style.transform = `scale(1.06) translateY(${Math.min(scrollY * .07, 55)}px)`;
  }
  window.addEventListener('scroll', () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(updateScroll); } }, { passive: true });
  updateScroll();

  const navLinks = [...document.querySelectorAll('.site-nav a[href^="#"], .header-inner nav a[href^="#"]')];
  if ('IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(link => link.classList.toggle('is-current', link.getAttribute('href') === '#' + entry.target.id));
    }), { rootMargin: '-15% 0px -60% 0px', threshold: 0 });
    navLinks.forEach(link => { const target = document.getElementById(link.hash.slice(1)); if (target) sectionObserver.observe(target); });
  }

  document.querySelectorAll('[data-carousel]').forEach(carousel => {
    const slides = [...carousel.querySelectorAll('[data-slide]')];
    if (slides.length < 2) return;
    const displayIndex = carousel.querySelector('[data-slide-index]');
    const displayName = carousel.querySelector('[data-slide-name]');
    const progressBar = carousel.querySelector('[data-carousel-progress]');
    const delay = Number(carousel.dataset.carouselDelay || 6500);
    let current = 0, elapsed = 0, lastTime = performance.now(), hovered = false;
    const update = next => {
      current = (next + slides.length) % slides.length;
      slides.forEach((slide, index) => { slide.classList.toggle('active', index === current); slide.setAttribute('aria-hidden', String(index !== current)); });
      if (displayIndex) displayIndex.textContent = String(current + 1).padStart(2, '0');
      if (displayName) { displayName.textContent = slides[current].dataset.title + ' ↗'; displayName.dataset.product = slides[current].dataset.productId; }
      elapsed = 0;
      carousel.dataset.currentSlide = String(current);
    };
    const frame = time => {
      if (!paused && !hovered && pageVisible) { elapsed += Math.min(time - lastTime, 200); if (elapsed >= delay) update(current + 1); }
      lastTime = time;
      if (progressBar) progressBar.style.transform = `scaleX(${paused ? 0 : elapsed / delay})`;
      requestAnimationFrame(frame);
    };
    carousel.addEventListener('mouseenter', () => { hovered = true; });
    carousel.addEventListener('mouseleave', () => { hovered = false; lastTime = performance.now(); });
    carousel.addEventListener('focusin', () => { hovered = true; });
    carousel.addEventListener('focusout', event => { if (!carousel.contains(event.relatedTarget)) { hovered = false; lastTime = performance.now(); } });
    carousel.querySelector('[data-slide-prev]')?.addEventListener('click', () => update(current - 1));
    carousel.querySelector('[data-slide-next]')?.addEventListener('click', () => update(current + 1));
    tracks.push({ resetClock: () => { lastTime = performance.now(); } });
    update(0); requestAnimationFrame(frame);
  });

  const countObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    countObserver.unobserve(entry.target);
    const element = entry.target, target = Number(element.dataset.countTo);
    if (!Number.isFinite(target) || paused) return;
    const start = performance.now(), duration = 1500;
    const frame = now => {
      const p = Math.min(1, (now - start) / duration);
      const value = Math.round(target * (1 - Math.pow(1 - p, 3)));
      element.textContent = (paused ? target : value).toLocaleString('en-US');
      if (p < 1 && !paused) requestAnimationFrame(frame);
    }; requestAnimationFrame(frame);
  }), { threshold: .5 }) : null;
  document.querySelectorAll('[data-count-to]').forEach(el => countObserver?.observe(el));

  // 小幅的指针透视，让图片保持可读；触屏及减少动画模式不启用。
  document.addEventListener('pointermove', event => {
    if (!finePointer.matches || paused) return;
    const card = event.target.closest('.catalog-image, .manufacturing-grid article');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5, y = (event.clientY - rect.top) / rect.height - .5;
    card.style.setProperty('--tilt-x', `${-y * 4}deg`); card.style.setProperty('--tilt-y', `${x * 4}deg`);
    card.classList.add('is-tilting');
  }, { passive: true });
  document.addEventListener('pointerout', event => {
    const card = event.target.closest('.catalog-image, .manufacturing-grid article');
    if (card && !card.contains(event.relatedTarget)) { card.classList.remove('is-tilting'); card.style.removeProperty('--tilt-x'); card.style.removeProperty('--tilt-y'); }
  });
  const catalogue = document.querySelector('[data-catalog]');
  if (catalogue && 'MutationObserver' in window) new MutationObserver(() => {
    [...catalogue.children].forEach((card, index) => animate(card, [{ opacity: .25, transform: 'translateY(15px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 420, delay: Math.min(index, 5) * 35, easing: 'ease-out' }));
  }).observe(catalogue, { childList: true });
  updateMotion();
})();
