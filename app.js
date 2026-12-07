(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 1. Hero slow crossfade ---------- */
  const heroSlides = [...document.querySelectorAll('.hero__slide')];
  if (heroSlides.length > 1 && !reducedMotion.matches) {
    let slideIndex = 0;
    let timer = null;
    const advance = () => {
      heroSlides[slideIndex].classList.remove('is-active');
      slideIndex = (slideIndex + 1) % heroSlides.length;
      heroSlides[slideIndex].classList.add('is-active');
    };
    const start = () => {
      if (!timer) timer = setInterval(advance, 5600);
    };
    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };
    start();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });
  }

  /* ---------- 2. Mobile menu drawer ---------- */
  const drawer = document.querySelector('#mobile-drawer');
  const openMenuBtn = document.querySelector('#menu-open');
  const closeMenuBtn = document.querySelector('#menu-close');
  if (drawer && openMenuBtn && closeMenuBtn) {
    const setDrawer = (open) => {
      drawer.classList.toggle('is-open', open);
      document.body.classList.toggle('menu-open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      openMenuBtn.setAttribute('aria-expanded', String(open));
      if (open) closeMenuBtn.focus();
    };
    openMenuBtn.addEventListener('click', () => setDrawer(true));
    closeMenuBtn.addEventListener('click', () => setDrawer(false));
    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setDrawer(false));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) setDrawer(false);
    });
  }

  /* ---------- 3. Expanding Shore Cards & Moving Carousel ---------- */
  const shoreOptionMap = {
    kaup: 'Kaup Lighthouse Cove',
    swarna: 'Swarna River Bank',
    delta: 'Kodi Bengre Delta',
    malpe: 'Malpe Sunset Cabana'
  };

  const shoreCards = [...document.querySelectorAll('.shore-card')];
  const formShoreSelect = document.querySelector('#planner-shore');
  const carousel = document.querySelector('#shore-carousel');
  const track = document.querySelector('#shore-track');
  const prevBtn = document.querySelector('#shore-prev');
  const nextBtn = document.querySelector('#shore-next');

  let carouselDragged = false;
  let activeCardEl = null;
  let centeringUntil = 0;
  let pauseUntil = 0;

  const setActiveShore = (clickedCard) => {
    if (!clickedCard) {
      activeCardEl = null;
      shoreCards.forEach((card) => {
        card.classList.remove('is-active');
        if (card.getAttribute('aria-hidden') !== 'true') {
          card.setAttribute('aria-expanded', 'false');
        }
      });
      return;
    }

    const alreadyOpen = clickedCard.classList.contains('is-active');
    if (alreadyOpen) {
      setActiveShore(null);
      return;
    }

    const key = clickedCard.dataset.shore;
    activeCardEl = clickedCard;
    shoreCards.forEach((card) => {
      const isMatch = card === clickedCard;
      card.classList.toggle('is-active', isMatch);
      if (card.getAttribute('aria-hidden') !== 'true') {
        card.setAttribute('aria-expanded', String(isMatch));
      }
    });

    if (formShoreSelect && shoreOptionMap[key]) {
      formShoreSelect.value = shoreOptionMap[key];
    }

    if (reducedMotion.matches && carousel && track) {
      centeringUntil = performance.now() + 32;
    } else {
      centeringUntil = performance.now() + 650;
    }
    pauseUntil = performance.now() + 4000;
  };

  if (carousel && track) {
    let offset = 0;
    let paused = false;
    let lastTime = performance.now();
    let dragging = false;
    let startX = 0;
    let startOffset = 0;

    const wrapOffset = (val) => {
      const half = track.scrollWidth / 2;
      if (half <= 0) return 0;
      let next = val;
      while (next <= -half) next += half;
      while (next > 0) next -= half;
      return next;
    };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (activeCardEl && now < centeringUntil && !dragging) {
        const carouselRect = carousel.getBoundingClientRect();
        const cardRect = activeCardEl.getBoundingClientRect();
        const shift = (carouselRect.left + carouselRect.width / 2) - (cardRect.left + cardRect.width / 2);
        if (reducedMotion.matches) {
          offset += shift;
          centeringUntil = 0;
        } else {
          offset += shift * 0.16;
        }
      } else if (!reducedMotion.matches && !paused && now > pauseUntil && !dragging && !document.hidden) {
        offset -= 34 * dt;
      }

      offset = wrapOffset(offset);
      track.style.transform = `translate3d(${offset.toFixed(1)}px, 0, 0)`;
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);

    carousel.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') paused = true;
    });
    carousel.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') paused = false;
    });
    carousel.addEventListener('focusin', () => { paused = true; });
    carousel.addEventListener('focusout', (e) => {
      if (!carousel.contains(e.relatedTarget)) paused = false;
    });

    carousel.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a')) return;
      dragging = true;
      carouselDragged = false;
      centeringUntil = 0;
      startX = e.clientX;
      startOffset = offset;
    });

    addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) carouselDragged = true;
      offset = wrapOffset(startOffset + dx);
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      setTimeout(() => { carouselDragged = false; }, 50);
    };
    addEventListener('pointerup', endDrag);
    addEventListener('pointercancel', endDrag);

    const stepShore = (dir) => {
      const cx = carousel.getBoundingClientRect().left + carousel.clientWidth / 2;
      let currentIdx = shoreCards.indexOf(activeCardEl);
      if (currentIdx === -1) {
        let bestDist = Infinity;
        shoreCards.forEach((card, i) => {
          const d = Math.abs(card.getBoundingClientRect().left + card.offsetWidth / 2 - cx);
          if (d < bestDist) {
            bestDist = d;
            currentIdx = i;
          }
        });
      }
      const nextIdx = (currentIdx + dir + shoreCards.length) % shoreCards.length;
      const target = shoreCards[nextIdx];
      target.classList.remove('is-active');
      setActiveShore(target);
    };

    if (prevBtn) prevBtn.addEventListener('click', () => stepShore(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => stepShore(1));
  }

  shoreCards.forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      if (carouselDragged) return;
      setActiveShore(card);
    });
    card.addEventListener('keydown', (e) => {
      if (e.target.closest('a')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setActiveShore(card);
      }
    });
  });

  document.querySelectorAll('.shore-reserve').forEach((link) => {
    link.addEventListener('click', () => {
      if (formShoreSelect && link.dataset.shoreName) {
        formShoreSelect.value = link.dataset.shoreName;
      }
    });
  });

  /* ---------- 4. Interactive 7-Concept Showcase ---------- */
  const conceptBtns = [...document.querySelectorAll('.concept-btn')];
  const conceptSlides = [...document.querySelectorAll('.concept-slide')];
  const conceptCount = document.querySelector('#concept-count');
  const conceptPrev = document.querySelector('#concept-prev');
  const conceptNext = document.querySelector('#concept-next');
  const conceptsWrap = document.querySelector('.concepts');
  const formSetupSelect = document.querySelector('#planner-setup');

  if (conceptBtns.length && conceptSlides.length) {
    let activeConcept = 0;
    let conceptTimer = null;

    const showConcept = (idx) => {
      activeConcept = (idx + conceptBtns.length) % conceptBtns.length;
      conceptBtns.forEach((btn, i) => {
        const isOn = i === activeConcept;
        btn.classList.toggle('is-active', isOn);
        btn.setAttribute('aria-selected', String(isOn));
      });
      conceptSlides.forEach((slide, i) => {
        const isOn = i === activeConcept;
        slide.classList.toggle('is-active', isOn);
        slide.setAttribute('aria-hidden', String(!isOn));
      });
      if (conceptCount) {
        conceptCount.textContent = `${activeConcept + 1} of ${conceptBtns.length}`;
      }
      const selectedSetup = conceptBtns[activeConcept].dataset.setup;
      if (formSetupSelect && selectedSetup) {
        formSetupSelect.value = selectedSetup;
      }
    };

    conceptBtns.forEach((btn, i) => {
      btn.addEventListener('click', () => showConcept(i));
      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') showConcept(i);
      });
    });

    if (conceptPrev) conceptPrev.addEventListener('click', () => showConcept(activeConcept - 1));
    if (conceptNext) conceptNext.addEventListener('click', () => showConcept(activeConcept + 1));

    document.querySelectorAll('.concept-plan').forEach((link) => {
      link.addEventListener('click', () => {
        if (formSetupSelect && link.dataset.setup) {
          formSetupSelect.value = link.dataset.setup;
        }
      });
    });

    const startCycle = () => {
      if (reducedMotion.matches || conceptTimer) return;
      conceptTimer = setInterval(() => showConcept(activeConcept + 1), 4800);
    };
    const stopCycle = () => {
      if (conceptTimer) {
        clearInterval(conceptTimer);
        conceptTimer = null;
      }
    };

    startCycle();
    if (conceptsWrap) {
      conceptsWrap.addEventListener('pointerenter', stopCycle);
      conceptsWrap.addEventListener('pointerleave', startCycle);
      conceptsWrap.addEventListener('focusin', stopCycle);
      conceptsWrap.addEventListener('focusout', (e) => {
        if (!conceptsWrap.contains(e.relatedTarget)) startCycle();
      });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopCycle();
      else startCycle();
    });
  }

  /* ---------- 5. Scroll Reveal & Masked Line Rises ---------- */
  if ('IntersectionObserver' in window && !reducedMotion.matches) {
    const revealEls = [...document.querySelectorAll('[data-reveal]')];
    const revealObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        }
      }
    }, { rootMargin: '0px 0px 0px 0px', threshold: 0.02 });
    revealEls.forEach((el) => revealObserver.observe(el));

    const lineEls = [...document.querySelectorAll('[data-lines]')];
    const restoreLines = (el) => {
      el.textContent = el.dataset.text;
      el.classList.remove('is-split', 'is-in');
    };
    const splitLines = (el) => {
      const text = el.textContent.trim().replace(/\s+/g, ' ');
      el.dataset.text = text;
      el.textContent = '';
      const words = text.split(' ').map((word) => {
        const span = document.createElement('span');
        span.style.display = 'inline-block';
        span.textContent = word;
        el.append(span, ' ');
        return span;
      });
      const lines = [];
      for (const w of words) {
        const last = lines.at(-1);
        if (last && Math.abs(last.top - w.offsetTop) < 4) {
          last.words.push(w.textContent);
        } else {
          lines.push({ top: w.offsetTop, words: [w.textContent] });
        }
      }
      el.textContent = '';
      lines.forEach((line, i) => {
        const mask = document.createElement('span');
        const inner = document.createElement('span');
        mask.className = 'line';
        inner.style.setProperty('--i', i);
        inner.textContent = line.words.join(' ');
        mask.append(inner);
        el.append(mask, ' ');
      });
      el.classList.add('is-split');
    };

    const lineObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        lineObserver.unobserve(entry.target);
        entry.target.classList.add('is-in');
        const lastInner = entry.target.querySelector('.line:last-of-type > span');
        if (lastInner) {
          lastInner.addEventListener('transitionend', () => restoreLines(entry.target), { once: true });
        }
      }
    }, { rootMargin: '0px 0px 0px 0px', threshold: 0.01 });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        lineEls.forEach((el) => {
          splitLines(el);
          lineObserver.observe(el);
        });
      });
    }
  }

  /* ---------- 7. Quick Evening Enquiry Form ---------- */
  const plannerForm = document.querySelector('#planner-form');
  const plannerStatus = document.querySelector('#planner-status');
  if (plannerForm && plannerStatus) {
    plannerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(plannerForm);
      const name = String(data.get('name') || '').trim() || 'Guest';
      const shore = String(data.get('shore') || 'Kaup Lighthouse Cove');
      const setup = String(data.get('setup') || 'Candlelight Dinner');
      const date = String(data.get('date') || 'Flexible date');
      const notes = String(data.get('notes') || '').trim();

      const bodyLines = [
        `Hello Velvet Tide Udupi,`,
        ``,
        `Name: ${name}`,
        `Shore / Location: ${shore}`,
        `Setup style: ${setup}`,
        `Preferred date: ${date}`,
        notes ? `Notes: ${notes}` : ''
      ].filter(Boolean);
      const whatsappHref = `https://wa.me/917353102018?text=${encodeURIComponent(bodyLines.join('\n'))}`;

      const opened = window.open(whatsappHref, '_blank', 'noopener');
      if (!opened) {
        window.location.assign(whatsappHref);
      }

      plannerStatus.hidden = false;
      plannerStatus.innerHTML = '';
      const msg = document.createElement('p');
      msg.textContent = `Prepared your WhatsApp enquiry for ${setup} at ${shore} (${date}). `;
      const link = document.createElement('a');
      link.href = whatsappHref;
      link.target = '_blank';
      link.rel = 'noopener';
      link.className = 'link-plain';
      link.textContent = 'Open WhatsApp';
      msg.append(link);
      plannerStatus.append(msg);
    });
  }
})();
