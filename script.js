/* ==========================================================================
   DUAL-POSTER ENGINE — hardened interaction layer
   Pointer-capture swipe · rAF-throttled tilt/magnet/glow · keyboard support
   No duplicate listeners, no orphan timers, no transform conflicts.
   ========================================================================== */
(() => {
  'use strict';

  // ------------------------------------------------------------------
  // 1. DEMO LINKS — anchors already carry href/target; JS keeps them in sync
  // ------------------------------------------------------------------
  const DEMO_LINKS = {
    demo1: 'https://empiredevstudio.github.io/Customer-Assistant-Demo/',
    demo2: 'https://empiredevstudio.github.io/Demo-Home/'
  };

  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE_POINTER = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // rAF throttle helper — one pending frame per key, never stacks
  const rafGate = (() => {
    const pending = new Map();
    return (key, fn) => {
      if (pending.has(key)) return;
      pending.set(key, requestAnimationFrame(() => {
        pending.delete(key);
        fn();
      }));
    };
  })();

  // ------------------------------------------------------------------
  // 2. SWIPEABLE TABLESIDE CARD (pointer capture: mouse + touch unified)
  // ------------------------------------------------------------------
  const PROMPTS = [
    { q: 'Q08 · MOOD',    text: 'Craving crisp, savory crunch with zero dairy?' },
    { q: 'Q12 · WEATHER', text: 'In the mood for something warm on a rainy evening?' },
    { q: 'Q15 · PAIRING', text: 'Want a chef-paired drink that fits your budget cap?' },
    { q: 'Q03 · SPICE',   text: 'Keep it mild tonight, or turn up the heat?' },
    { q: 'Q19 · SPEED',   text: 'Quick bite in 15 minutes, or a long slow dinner?' }
  ];

  function initSwipeCard(onInteract) {
    const card   = document.getElementById('tsSwipeCard');
    const stamp  = document.getElementById('tsStamp');
    const prompt = document.getElementById('tsPrompt');
    const qBadge = document.getElementById('tsQBadge');
    if (!card || !stamp || !prompt || !qBadge) return;

    let qIdx = 0;
    let dragging = false;
    let startX = 0;
    let dx = 0;
    let resetTimer = null;
    let resetting = false;

    const clearStampInline = () => {
      stamp.style.opacity = '';
      stamp.style.backgroundColor = '';
      stamp.style.color = '';
    };

    const advancePrompt = () => {
      qIdx = (qIdx + 1) % PROMPTS.length;
      qBadge.textContent = PROMPTS[qIdx].q;
      prompt.textContent = PROMPTS[qIdx].text;
    };

    const fireAnswer = (dir) => {
      if (resetting) return;
      resetting = true;
      if (resetTimer) { clearTimeout(resetTimer); resetTimer = null; }

      card.style.transform = '';               // release drag transform first
      clearStampInline();
      card.classList.remove('sim-yes', 'sim-no', 'sim-maybe', 'show-stamp');
      void card.offsetWidth;                   // restart transition cleanly

      if (dir === 'yes')       { card.classList.add('sim-yes');   stamp.textContent = 'YES!'; }
      else if (dir === 'no')   { card.classList.add('sim-no');    stamp.textContent = 'NOPE'; }
      else                     { card.classList.add('sim-maybe'); stamp.textContent = 'MAYBE'; }
      card.classList.add('show-stamp');
      onInteract();

      resetTimer = window.setTimeout(() => {
        card.classList.remove('sim-yes', 'sim-no', 'sim-maybe', 'show-stamp');
        card.style.transform = '';
        advancePrompt();
        resetting = false;
        resetTimer = null;
      }, REDUCED ? 60 : 680);
    };

    card.addEventListener('pointerdown', (e) => {
      if (resetting) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = true;
      startX = e.clientX;
      dx = 0;
      card.classList.add('is-dragging');
      card.classList.remove('sim-yes', 'sim-no', 'sim-maybe', 'show-stamp');
      try { card.setPointerCapture(e.pointerId); } catch (_) {}
      onInteract();
    });

    card.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      dx = Math.max(-140, Math.min(140, e.clientX - startX));
      const rot = dx * 0.07;
      card.style.transform = `translateX(${dx}px) rotate(${rot}deg)`;

      const strength = Math.min(Math.abs(dx) / 70, 1);
      if (dx > 30) {
        stamp.textContent = 'YES!';
        stamp.style.backgroundColor = 'var(--ts-teal)';
        stamp.style.color = '#FFFDF7';
        stamp.style.opacity = String(strength);
      } else if (dx < -30) {
        stamp.textContent = 'NOPE';
        stamp.style.backgroundColor = 'var(--ts-red)';
        stamp.style.color = '#FFFDF7';
        stamp.style.opacity = String(strength);
      } else {
        stamp.style.opacity = '0';
      }
    });

    const endDrag = (cancelled) => {
      if (!dragging) return;
      dragging = false;
      card.classList.remove('is-dragging');
      clearStampInline();

      if (!cancelled && dx > 70)       fireAnswer('yes');
      else if (!cancelled && dx < -70) fireAnswer('no');
      else card.style.transform = '';  // snap back via CSS transition
      dx = 0;
    };

    card.addEventListener('pointerup', () => endDrag(false));
    card.addEventListener('pointercancel', () => endDrag(true));

    // Keyboard parity
    card.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight')     { e.preventDefault(); fireAnswer('yes'); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); fireAnswer('no'); }
      else if (e.key === 'ArrowDown' || e.key === 'Enter') { e.preventDefault(); fireAnswer('maybe'); }
    });
  }

  // ------------------------------------------------------------------
  // 3. TRAINING SECTORS + VINYL SURGE
  // ------------------------------------------------------------------
  const QUAD_META = {
    lib: { ring: 'rgba(62, 91, 66, 0.45)',  copy: '<strong>01 Library:</strong> Store SOPs, manuals &amp; handbooks once — everyone sees the current version.' },
    vid: { ring: 'rgba(150, 62, 53, 0.45)', copy: '<strong>02 Videos:</strong> Step-by-step equipment &amp; onboarding clips staff can rewatch 24/7.' },
    gam: { ring: 'rgba(110, 86, 20, 0.45)', copy: '<strong>03 Games:</strong> Interactive workplace scenarios — practice safely before the shift.' },
    chk: { ring: 'rgba(42, 67, 101, 0.45)', copy: '<strong>04 Checklists:</strong> Standardized opening, safety &amp; QA protocols on every shift.' }
  };

  function initTrainingQuads(onInteract) {
    const quads = document.querySelectorAll('[data-tw-quad]');
    const caption = document.getElementById('twCaption');
    const vinyl = document.getElementById('twVinyl');
    if (!quads.length || !caption || !vinyl) return;

    let surgeTimer = null;

    quads.forEach((q) => {
      q.addEventListener('click', () => {
        const key = q.getAttribute('data-tw-quad');
        const meta = QUAD_META[key];
        if (!meta) return;

        quads.forEach((el) => {
          const active = el === q;
          el.classList.toggle('is-selected', active);
          el.setAttribute('aria-pressed', String(active));
        });
        caption.innerHTML = meta.copy;

        vinyl.style.setProperty('--vinyl-ring', meta.ring);
        vinyl.classList.remove('is-surging');
        void vinyl.offsetWidth;
        vinyl.classList.add('is-surging');
        if (surgeTimer) clearTimeout(surgeTimer);
        surgeTimer = window.setTimeout(() => {
          vinyl.classList.remove('is-surging');
          surgeTimer = null;
        }, 900);

        onInteract();
      });
    });
  }

  // ------------------------------------------------------------------
  // 4. POSTER TILT + AMBIENT GLOW (fine pointers only, rAF-throttled)
  // ------------------------------------------------------------------
  function initTiltAndGlow() {
    if (REDUCED) return;

    if (FINE_POINTER) {
      document.querySelectorAll('[data-tilt-poster]').forEach((poster) => {
        poster.addEventListener('pointermove', (e) => {
          const x = e.clientX, y = e.clientY;
          rafGate(poster, () => {
            const rect = poster.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            const px = x - rect.left, py = y - rect.top;
            const nx = (px / rect.width - 0.5) * 2;
            const ny = (py / rect.height - 0.5) * 2;
            poster.style.setProperty('--mx', `${px.toFixed(1)}px`);
            poster.style.setProperty('--my', `${py.toFixed(1)}px`);
            poster.style.setProperty('--tilt-y', `${(nx * 1.8).toFixed(2)}deg`);
            poster.style.setProperty('--tilt-x', `${(-ny * 1.8).toFixed(2)}deg`);
          });
        });
        poster.addEventListener('pointerleave', () => {
          poster.style.setProperty('--tilt-x', '0deg');
          poster.style.setProperty('--tilt-y', '0deg');
        });
      });
    }

    const glow = document.getElementById('ambientGlow');
    if (glow && FINE_POINTER) {
      window.addEventListener('pointermove', (e) => {
        const x = e.clientX, y = e.clientY;
        rafGate(glow, () => {
          glow.style.setProperty('--mx', `${x}px`);
          glow.style.setProperty('--my', `${y}px`);
        });
      }, { passive: true });
    }
  }

  // ------------------------------------------------------------------
  // 5. MAGNETIC CTAS — CSS vars only, never fights hover/active styles
  // ------------------------------------------------------------------
  function initMagneticButtons() {
    if (REDUCED || !FINE_POINTER) return;
    document.querySelectorAll('.magnetic').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const x = e.clientX, y = e.clientY;
        rafGate(btn, () => {
          const rect = btn.getBoundingClientRect();
          if (!rect.width) return;
          const mx = (x - rect.left - rect.width / 2) * 0.08;
          const my = (y - rect.top - rect.height / 2) * 0.14;
          btn.style.setProperty('--mag-x', `${Math.max(-6, Math.min(6, mx)).toFixed(1)}px`);
          btn.style.setProperty('--mag-y', `${Math.max(-4, Math.min(4, my)).toFixed(1)}px`);
        });
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.setProperty('--mag-x', '0px');
        btn.style.setProperty('--mag-y', '0px');
      });
    });
  }

  // ------------------------------------------------------------------
  // 6. STAT COUNTERS
  // ------------------------------------------------------------------
  function initStatCounters() {
    document.querySelectorAll('[data-target]').forEach((el) => {
      const target = parseInt(el.getAttribute('data-target'), 10);
      if (!Number.isFinite(target)) return;
      if (REDUCED) { el.textContent = target.toLocaleString(); return; }
      const duration = 1800;
      const start = performance.now();
      const tick = (now) => {
        const p = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.floor(target * eased).toLocaleString();
        if (p < 1) requestAnimationFrame(tick);
        else el.textContent = target.toLocaleString();
      };
      requestAnimationFrame(tick);
    });
  }

  // ------------------------------------------------------------------
  // 7. STEP INDICATOR — 1 Hook → 2 Demo (any interaction) → 3 Book (CTA)
  // ------------------------------------------------------------------
  function initStepIndicator() {
    const dots = document.querySelectorAll('.step-dot');
    if (!dots.length) return () => {};
    let step = 1;

    const setStep = (n) => {
      if (n <= step) return;
      step = n;
      dots.forEach((d) => {
        const s = parseInt(d.getAttribute('data-step'), 10);
        d.classList.toggle('is-active', s <= step);
      });
    };

    document.querySelectorAll('.ts-launch-btn, .tw-launch-btn').forEach((btn) => {
      btn.addEventListener('pointerenter', () => setStep(3));
      btn.addEventListener('focus', () => setStep(3));
      btn.addEventListener('click', () => setStep(3));
    });

    return () => setStep(2);   // onInteract callback used by swipe + quads
  }

  // ------------------------------------------------------------------
  // 8. DEMO LINKS — native anchors open new tabs (popup-blocker safe)
  // ------------------------------------------------------------------
  function initDemoLinks() {
    const a1 = document.getElementById('launchDemo1Btn');
    const a2 = document.getElementById('launchDemo2Btn');
    if (a1 && DEMO_LINKS.demo1) a1.href = DEMO_LINKS.demo1.trim();
    if (a2 && DEMO_LINKS.demo2) a2.href = DEMO_LINKS.demo2.trim();
  }

  // ------------------------------------------------------------------
  // BOOT
  // ------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    const onInteract = initStepIndicator();
    initSwipeCard(onInteract);
    initTrainingQuads(onInteract);
    initTiltAndGlow();
    initMagneticButtons();
    initStatCounters();
    initDemoLinks();
  });
})();