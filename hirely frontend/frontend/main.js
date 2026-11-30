(function () {
  'use strict';

  var prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Optional assets probe (zero console errors when missing)
  function probeOptionalAssets() {
    if (typeof fetch !== 'function') return;

    // Optional logo.svg
    fetch('assets/logo.svg', { method: 'HEAD' })
      .then(function (res) {
        var ct = res.headers.get('content-type') || '';
        if (res.ok && ct.indexOf('image/') === 0) {
          var logos = document.querySelectorAll('.logo');
          logos.forEach(function (logoEl) {
            var img = document.createElement('img');
            img.src = 'assets/logo.svg';
            img.alt = '';
            img.width = 52;
            img.height = 52;
            logoEl.innerHTML = '';
            logoEl.appendChild(img);
          });
        }
      })
      .catch(function () {});

    // Optional GeistPixel-Circle.woff2 fallback font
    if (typeof FontFace !== 'undefined') {
      fetch('fonts/GeistPixel-Circle.woff2', { method: 'HEAD' })
        .then(function (res) {
          var ct = res.headers.get('content-type') || '';
          if (
            res.ok &&
            (ct.indexOf('font') !== -1 || ct.indexOf('octet-stream') !== -1)
          ) {
            var face = new FontFace(
              'Geist Pixel Circle',
              'url(fonts/GeistPixel-Circle.woff2)',
              { weight: '400', display: 'swap' }
            );
            face
              .load()
              .then(function (loaded) {
                document.fonts.add(loaded);
              })
              .catch(function () {});
          }
        })
        .catch(function () {});
    }
  }

  probeOptionalAssets();

  // 2. Mobile menu drawer
  var burgerBtn = document.getElementById('burgerBtn');
  var mobileMenu = document.getElementById('mobileMenu');

  function setMenuOpen(open) {
    if (!burgerBtn || !mobileMenu) return;
    burgerBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    burgerBtn.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
    if (open) {
      mobileMenu.removeAttribute('hidden');
    } else {
      mobileMenu.setAttribute('hidden', '');
    }
  }

  if (burgerBtn && mobileMenu) {
    burgerBtn.addEventListener('click', function () {
      var isOpen = burgerBtn.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isOpen);
    });

    mobileMenu.addEventListener('click', function (e) {
      if (e.target === mobileMenu) {
        setMenuOpen(false);
      }
    });

    mobileMenu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setMenuOpen(false);
      });
    });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && burgerBtn.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        burgerBtn.focus();
      }
    });

    window.addEventListener(
      'resize',
      function () {
        if (window.innerWidth > 720 && burgerBtn.getAttribute('aria-expanded') === 'true') {
          setMenuOpen(false);
        }
      },
      { passive: true }
    );
  }

  // 3. Background video fade & pause control
  var bgEl = document.querySelector('.bg');
  var videoEl = document.querySelector('.bg-video');

  if (videoEl) {
    videoEl.addEventListener('error', function () {
      videoEl.style.display = 'none';
    });

    if (
      prefersReducedMotion ||
      document.documentElement.classList.contains('intro-active')
    ) {
      try {
        videoEl.pause();
      } catch (_e) {}
    }

    document.addEventListener('visibilitychange', function () {
      if (!videoEl || prefersReducedMotion) return;
      if (document.documentElement.classList.contains('intro-active')) return;
      if (document.hidden) {
        try {
          videoEl.pause();
        } catch (_e) {}
      } else if (bgEl && bgEl.style.visibility !== 'hidden') {
        videoEl.play().catch(function () {});
      }
    });
  }

  // 4. Split [data-words] into word spans while preserving .mark
  var wordsContainers = document.querySelectorAll('[data-words]');
  wordsContainers.forEach(function (container) {
    var nodes = Array.prototype.slice.call(container.childNodes);
    container.innerHTML = '';

    nodes.forEach(function (node) {
      if (node.nodeType === Node.TEXT_NODE) {
        var parts = (node.textContent || '').split(/(\s+)/);
        parts.forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            container.appendChild(document.createTextNode(part));
          } else {
            var span = document.createElement('span');
            span.className = 'w';
            span.textContent = part;
            container.appendChild(span);
          }
        });
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        var el = /** @type {HTMLElement} */ (node);
        var innerParts = (el.textContent || '').split(/(\s+)/);
        el.textContent = '';
        innerParts.forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            el.appendChild(document.createTextNode(part));
          } else {
            var span = document.createElement('span');
            span.className = 'w';
            span.textContent = part;
            el.appendChild(span);
          }
        });
        container.appendChild(el);
      }
    });
  });

  var animationsStarted = false;
  function initAnimations() {
    if (animationsStarted) return;
    animationsStarted = true;

  // 5. Count-up numbers (Hero + Impact)
  function animateCount(el, index) {
    if (el.getAttribute('data-counted') === '1') return;
    el.setAttribute('data-counted', '1');

    var prefix = el.getAttribute('data-prefix') || '';
    var suffix = el.getAttribute('data-suffix') || '';
    var target = parseFloat(el.getAttribute('data-target') || '0');
    var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);

    if (prefersReducedMotion) {
      el.textContent = prefix + target.toFixed(decimals) + suffix;
      return;
    }

    var duration = 1500 + index * 80;
    var delay = 480 + index * 90;
    var startAt = performance.now() + delay;

    function tick(now) {
      if (now < startAt) {
        requestAnimationFrame(tick);
        return;
      }
      var t = Math.min(1, (now - startAt) / duration);
      var eased = 1 - Math.pow(1 - t, 3);
      var current = target * eased;
      var formatted = decimals > 0 ? current.toFixed(decimals) : String(Math.round(current));
      el.textContent = prefix + formatted + suffix;
      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        el.textContent = prefix + (decimals > 0 ? target.toFixed(decimals) : String(target)) + suffix;
      }
    }

    requestAnimationFrame(tick);
  }

  var countEls = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));
  if ('IntersectionObserver' in window) {
    var countObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var idx = countEls.indexOf(entry.target);
            animateCount(entry.target, Math.max(0, idx));
            countObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.25 }
    );
    countEls.forEach(function (el) {
      countObserver.observe(el);
    });
  } else {
    countEls.forEach(function (el, idx) {
      animateCount(el, idx);
    });
  }

  // 6. Scroll reveal (.reveal) & .mark highlights
  var revealEls = document.querySelectorAll('.reveal');
  var markEls = document.querySelectorAll('[data-mark]');

  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
    markEls.forEach(function (el) { el.classList.add('is-marked'); });
  } else {
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    revealEls.forEach(function (el) { revealObserver.observe(el); });

    var markObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-marked');
            markObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.35 }
    );
    markEls.forEach(function (el) { markObserver.observe(el); });
  }

  // 7. Scroll-spy for Header & Mobile nav
  var spySections = ['top', 'how', 'features', 'impact']
    .map(function (id) { return document.getElementById(id); })
    .filter(Boolean);

  function setActiveNav(id) {
    document.querySelectorAll('[data-nav]').forEach(function (link) {
      link.classList.toggle('is-active', link.getAttribute('data-nav') === id);
    });
  }

  if ((window.scrollY || 0) < 40) {
    setActiveNav('top');
  }

  if (spySections.length > 0 && 'IntersectionObserver' in window) {
    var spyObserver = new IntersectionObserver(
      function (entries) {
        if ((window.scrollY || 0) < 40) {
          setActiveNav('top');
          return;
        }
        var intersecting = entries.filter(function (entry) {
          return entry.isIntersecting;
        });
        if (intersecting.length > 0) {
          setActiveNav(intersecting[0].target.id);
        }
      },
      { rootMargin: '-40% 0px -45% 0px', threshold: 0 }
    );
    spySections.forEach(function (sec) {
      if (sec) spyObserver.observe(sec);
    });
  }

  // 8. One RAF scroll engine (lerp 0.12, --scroll, --p on [data-scroll])
  var progressBar = document.querySelector('.scroll-progress');
  var scrollTargets = Array.prototype.slice.call(document.querySelectorAll('[data-scroll]'));
  var visibleScrollTargets = new Set();

  if ('IntersectionObserver' in window) {
    var visObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            visibleScrollTargets.add(entry.target);
          } else {
            visibleScrollTargets.delete(entry.target);
          }
        });
      },
      { rootMargin: '25% 0px 25% 0px' }
    );
    scrollTargets.forEach(function (el) { visObserver.observe(el); });
  } else {
    scrollTargets.forEach(function (el) { visibleScrollTargets.add(el); });
  }

  var howItems = document.querySelectorAll('#howStepList .how-step-item');
  var howPanels = document.querySelectorAll('.how-panels-col .how-panel');
  var howProgressFill = document.getElementById('howProgressFill');
  var voiceCenterLine = document.getElementById('voiceCenterLine');
  var transcriptLines = document.querySelectorAll('#transcriptLines .t-line');
  var rolesTrack = document.getElementById('rolesTrack');
  var archLineFill = document.getElementById('archLineFill');
  var archNodes = document.querySelectorAll('#archFlow .flow-node');

  var targetScrollY = window.scrollY || 0;
  var smoothScrollY = targetScrollY;

  window.addEventListener(
    'scroll',
    function () {
      targetScrollY = window.scrollY || 0;
    },
    { passive: true }
  );

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function computeSectionProgress(el, viewH) {
    var rect = el.getBoundingClientRect();
    var total = rect.height - viewH;
    if (total <= 1) {
      return clamp01((viewH - rect.top) / Math.max(1, viewH));
    }
    return clamp01(-rect.top / total);
  }

  function applyScrollVisuals() {
    var viewH = window.innerHeight || 1;
    var docH = Math.max(1, document.documentElement.scrollHeight - viewH);
    var scrollNorm = clamp01(smoothScrollY / docH);

    document.documentElement.style.setProperty('--scroll', scrollNorm.toFixed(4));
    if (progressBar) {
      /** @type {HTMLElement} */ (progressBar).style.transform = 'scaleX(' + scrollNorm.toFixed(4) + ')';
    }

    // Fade background video across first viewport
    if (bgEl) {
      var bgOpacity = clamp01(1 - smoothScrollY / viewH);
      /** @type {HTMLElement} */ (bgEl).style.opacity = bgOpacity.toFixed(3);
      if (bgOpacity <= 0.01) {
        /** @type {HTMLElement} */ (bgEl).style.visibility = 'hidden';
        if (videoEl && !videoEl.paused) {
          try { videoEl.pause(); } catch (_e) {}
        }
      } else {
        /** @type {HTMLElement} */ (bgEl).style.visibility = 'visible';
        if (videoEl && videoEl.paused && !prefersReducedMotion && !document.hidden) {
          videoEl.play().catch(function () {});
        }
      }
    }

    if (prefersReducedMotion) return;

    var isDesktop = window.innerWidth > 900;

    visibleScrollTargets.forEach(function (el) {
      var key = el.getAttribute('data-scroll');
      var p = computeSectionProgress(el, viewH);
      el.style.setProperty('--p', p.toFixed(4));

      if (key === 'problem') {
        var words = el.querySelectorAll('.problem-words .w');
        var litCount = Math.floor(p * (words.length + 2));
        for (var i = 0; i < words.length; i++) {
          words[i].classList.toggle('is-lit', i <= litCount);
        }
      } else if (key === 'how' && isDesktop) {
        var stepIdx = Math.min(3, Math.floor(p * 4));
        howItems.forEach(function (item, idx) {
          item.classList.toggle('is-active', idx === stepIdx);
        });
        howPanels.forEach(function (panel, idx) {
          panel.classList.toggle('is-active', idx === stepIdx);
        });
        if (howProgressFill) {
          howProgressFill.style.transform = 'scaleY(' + Math.max(0.15, p).toFixed(4) + ')';
        }
      } else if (key === 'voice') {
        var vp = clamp01((viewH - el.getBoundingClientRect().top) / (viewH * 0.9));
        if (voiceCenterLine) {
          voiceCenterLine.style.transform = 'scaleY(' + vp.toFixed(4) + ')';
        }
      } else if (key === 'session' && isDesktop) {
        var shownCount = Math.ceil(p * transcriptLines.length);
        transcriptLines.forEach(function (line, idx) {
          line.classList.toggle('is-shown', idx < shownCount);
        });
      } else if (key === 'roles' && isDesktop && rolesTrack) {
        var maxShift = Math.max(0, rolesTrack.scrollWidth - rolesTrack.parentElement.clientWidth);
        var tx = -p * maxShift;
        rolesTrack.style.transform = 'translateX(' + tx.toFixed(1) + 'px)';
      } else if (key === 'built') {
        var bp = clamp01((viewH * 0.85 - el.getBoundingClientRect().top) / (viewH * 0.7));
        if (archLineFill) {
          archLineFill.style.transform = 'scaleX(' + bp.toFixed(4) + ')';
        }
        var litNodes = Math.ceil(bp * archNodes.length);
        archNodes.forEach(function (node, idx) {
          node.classList.toggle('is-lit', idx < litNodes);
        });
      }
    });
  }

  function loop() {
    smoothScrollY += (targetScrollY - smoothScrollY) * 0.12;
    if (Math.abs(targetScrollY - smoothScrollY) < 0.1) {
      smoothScrollY = targetScrollY;
    }
    applyScrollVisuals();
    requestAnimationFrame(loop);
  }

  applyScrollVisuals();
  requestAnimationFrame(loop);

  window.addEventListener('pageshow', function (e) {
    if (e.persisted) {
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      } catch (_err) {
        window.scrollTo(0, 0);
      }
      targetScrollY = 0;
      smoothScrollY = 0;
      setActiveNav('top');
      applyScrollVisuals();
    }
  });
  }

  if (document.documentElement.classList.contains('intro-active')) {
    document.addEventListener('hirely:intro-done', initAnimations, { once: true });
  } else {
    initAnimations();
  }
})();
