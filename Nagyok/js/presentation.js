(function () {
  'use strict';

  const deck = document.getElementById('deck');
  const track = document.getElementById('slidesTrack');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const counterEl = document.getElementById('slideCounter');
  const progressFill = document.getElementById('progressFill');

  if (!deck || !track || slides.length === 0) return;

  let currentIndex = 0;
  let hudTimer = null;
  let touchStartX = null;
  let touchStartY = null;

  /* ========================================================================
     Dia-navigáció és állapotfrissítés
     ======================================================================== */
  function clampIndex(index) {
    return Math.max(0, Math.min(index, slides.length - 1));
  }

  function readInitialHash() {
    const match = window.location.hash.match(/^#slide-(\d+)$/);
    if (!match) return 0;
    const requested = parseInt(match[1], 10) - 1;
    return clampIndex(Number.isNaN(requested) ? 0 : requested);
  }

  function goToSlide(index, updateHash = true) {
    const targetIndex = clampIndex(index);
    currentIndex = targetIndex;

    track.style.transform = `translate3d(-${targetIndex * 100}vw, 0, 0)`;

    slides.forEach((slide, idx) => {
      const active = idx === targetIndex;
      slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-hidden', String(!active));
    });

    if (counterEl) {
      counterEl.textContent = `${targetIndex + 1} / ${slides.length}`;
    }

    if (prevBtn) prevBtn.disabled = targetIndex === 0;
    if (nextBtn) nextBtn.disabled = targetIndex === slides.length - 1;

    if (progressFill) {
      const pct = ((targetIndex + 1) / slides.length) * 100;
      progressFill.style.width = `${pct}%`;
    }

    if (updateHash) {
      const nextHash = `#slide-${targetIndex + 1}`;
      if (window.location.hash !== nextHash) {
        history.replaceState(null, '', nextHash);
      }
    }
  }

  function nextSlide() {
    if (currentIndex < slides.length - 1) {
      goToSlide(currentIndex + 1);
    }
  }

  function prevSlide() {
    if (currentIndex > 0) {
      goToSlide(currentIndex - 1);
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  /* ========================================================================
     HUD automatikus elrejtése inaktivitáskor
     ======================================================================== */
  function showHudTemporarily() {
    deck.classList.add('hud-visible');
    if (hudTimer) clearTimeout(hudTimer);
    hudTimer = setTimeout(() => {
      deck.classList.remove('hud-visible');
    }, 2400);
  }

  /* ========================================================================
     Eseménykezelők (billentyűzet, egér, érintés)
     ======================================================================== */
  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
      case 'PageDown':
      case ' ':
        event.preventDefault();
        nextSlide();
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
      case 'PageUp':
        event.preventDefault();
        prevSlide();
        break;
      case 'Home':
        event.preventDefault();
        goToSlide(0);
        break;
      case 'End':
        event.preventDefault();
        goToSlide(slides.length - 1);
        break;
      case 'f':
      case 'F':
        event.preventDefault();
        toggleFullscreen();
        break;
      default:
        break;
    }
  });

  prevBtn?.addEventListener('click', prevSlide);
  nextBtn?.addEventListener('click', nextSlide);
  fullscreenBtn?.addEventListener('click', toggleFullscreen);

  document.addEventListener('mousemove', showHudTemporarily, { passive: true });

  window.addEventListener('hashchange', () => {
    goToSlide(readInitialHash(), false);
  });

  deck.addEventListener(
    'touchstart',
    (event) => {
      if (event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    },
    { passive: true }
  );

  deck.addEventListener(
    'touchend',
    (event) => {
      if (touchStartX === null || touchStartY === null) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;
      touchStartX = null;
      touchStartY = null;

      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0) nextSlide();
        else prevSlide();
      }
    },
    { passive: true }
  );

  /* ========================================================================
     Futurisztikus neurális háló háttéranimáció (canvas)
     ======================================================================== */
  function initNeuralCanvases() {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvases = document.querySelectorAll('canvas[data-canvas="neural"]');

    canvases.forEach((canvas) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const parentSlide = canvas.closest('.slide');
      let width = 0;
      let height = 0;
      let dpr = 1;
      let particles = [];
      let rafId = null;

      function createParticles() {
        const count = Math.min(68, Math.max(28, Math.floor((width * height) / 26000)));
        particles = Array.from({ length: count }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          r: Math.random() * 1.7 + 0.9,
          hue: Math.random() > 0.35 ? '34, 211, 238' : '167, 139, 250'
        }));
      }

      function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = canvas.clientWidth || window.innerWidth;
        height = canvas.clientHeight || window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        createParticles();
      }

      function renderFrame() {
        const isSlideActive = !parentSlide || parentSlide.classList.contains('is-active');
        if (isSlideActive) {
          ctx.clearRect(0, 0, width, height);
          const maxDist = Math.min(170, Math.max(110, width * 0.11));

          for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            if (!prefersReducedMotion) {
              p.x += p.vx;
              p.y += p.vy;
              if (p.x < 0 || p.x > width) p.vx *= -1;
              if (p.y < 0 || p.y > height) p.vy *= -1;
            }

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${p.hue}, 0.72)`;
            ctx.fill();

            for (let j = i + 1; j < particles.length; j++) {
              const q = particles[j];
              const dx = p.x - q.x;
              const dy = p.y - q.y;
              const dist = Math.hypot(dx, dy);

              if (dist < maxDist) {
                const alpha = (1 - dist / maxDist) * 0.22;
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(q.x, q.y);
                ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
                ctx.lineWidth = 1;
                ctx.stroke();
              }
            }
          }
        }

        if (!prefersReducedMotion) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      }

      resize();
      renderFrame();

      window.addEventListener('resize', resize);
      window.addEventListener('beforeunload', () => {
        if (rafId) window.cancelAnimationFrame(rafId);
      });
    });
  }

  /* ========================================================================
     Télies hóesés háttéranimáció (canvas)
     ======================================================================== */
  function initSnowCanvases() {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvases = document.querySelectorAll('canvas[data-canvas="snow"]');

    canvases.forEach((canvas) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const parentSlide = canvas.closest('.slide');
      let width = 0;
      let height = 0;
      let dpr = 1;
      let flakes = [];
      let rafId = null;

      function createFlakes() {
        const count = Math.min(95, Math.max(40, Math.floor((width * height) / 16000)));
        flakes = Array.from({ length: count }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          r: Math.random() * 2.4 + 0.9,
          vy: Math.random() * 0.75 + 0.35,
          vx: (Math.random() - 0.5) * 0.35,
          phase: Math.random() * Math.PI * 2,
          alpha: Math.random() * 0.55 + 0.28
        }));
      }

      function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = canvas.clientWidth || window.innerWidth;
        height = canvas.clientHeight || window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        createFlakes();
      }

      function renderFrame() {
        const isSlideActive = !parentSlide || parentSlide.classList.contains('is-active');
        if (isSlideActive) {
          ctx.clearRect(0, 0, width, height);

          for (let i = 0; i < flakes.length; i++) {
            const f = flakes[i];
            if (!prefersReducedMotion) {
              f.phase += 0.015;
              f.y += f.vy;
              f.x += f.vx + Math.sin(f.phase) * 0.28;

              if (f.y > height + f.r) {
                f.y = -f.r * 2;
                f.x = Math.random() * width;
              }
              if (f.x > width + f.r) f.x = -f.r;
              if (f.x < -f.r) f.x = width + f.r;
            }

            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(224, 242, 254, ${f.alpha.toFixed(2)})`;
            ctx.fill();
          }
        }

        if (!prefersReducedMotion) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      }

      resize();
      renderFrame();

      window.addEventListener('resize', resize);
      window.addEventListener('beforeunload', () => {
        if (rafId) window.cancelAnimationFrame(rafId);
      });
    });
  }

  /* ========================================================================
     Indítás
     ======================================================================== */
  goToSlide(readInitialHash(), false);
  initNeuralCanvases();
  initSnowCanvases();
})();
