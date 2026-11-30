(function () {
  'use strict';

  var DEBUG = /[?&]debug\b/.test(location.search);
  function log() {
    if (DEBUG && window.console) {
      console.info.apply(
        console,
        ['[hands-intro]'].concat([].slice.call(arguments))
      );
    }
  }

  function resetScroll() {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch (e) {
      window.scrollTo(0, 0);
    }
  }

  var q = new URLSearchParams(location.search);
  var hasIntroActive =
    document.documentElement.classList.contains('intro-active');
  var internal = false;
  try {
    internal =
      !!document.referrer &&
      new URL(document.referrer).origin === location.origin;
  } catch (_e) {}
  var reducedMotion = !!(
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  var navEntry =
    typeof performance !== 'undefined' && performance.getEntriesByType
      ? performance.getEntriesByType('navigation')[0]
      : null;
  var isBackForward = !!(navEntry && navEntry.type === 'back_forward');

  var playReason = 'play';
  if (!hasIntroActive) {
    if (q.has('nointro')) {
      playReason = '?nointro';
    } else if (reducedMotion) {
      playReason = 'reduced motion';
    } else if (internal) {
      playReason = 'internal referrer';
    } else {
      playReason = 'not active';
    }
  } else if (isBackForward && !q.has('intro')) {
    hasIntroActive = false;
    playReason = 'back_forward';
    document.documentElement.classList.remove('intro-active');
    resetScroll();
    requestAnimationFrame(resetScroll);
    document.dispatchEvent(new CustomEvent('hirely:intro-done'));
  } else if (q.has('intro')) {
    playReason = 'play (?intro)';
  }

  log(
    'load | href:',
    location.href,
    '| referrer:',
    document.referrer || '(none)',
    '| hash:',
    location.hash ? 'kept (' + location.hash + ')' : '(empty/stripped)',
    '| scrollRestoration:',
    'scrollRestoration' in history ? history.scrollRestoration : '(unsupported)',
    '| scrollY:',
    window.scrollY,
    '| willPlay:',
    hasIntroActive,
    '| reason:',
    playReason
  );

  if (!hasIntroActive) {
    return;
  }

  var PRIMARY_SRC =
    'https://pub-86dc5b5484314368ac5436a674b0d919.r2.dev/aaaf/stellarmind-hero.mp4';
  var BACKUP_SRC = 'assets/intro/hands.mp4';

  var touchParam = parseFloat(q.get('touch') || '');
  var TOUCH_TIME_SEC =
    Number.isFinite(touchParam) && touchParam > 0 ? touchParam : 2.0;

  var HOLD_MS = 500;
  var MIN_MS = 1500;
  var FADE_MS = 1100;
  var LOAD_TIMEOUT_MS = 6000;
  var BACKSTOP_MS = 10000;

  var bgVideo = document.querySelector('.bg-video');
  if (bgVideo) {
    try {
      bgVideo.pause();
    } catch (_e) {}
  }

  var overlay = document.createElement('div');
  overlay.id = 'intro';
  overlay.setAttribute('aria-hidden', 'true');

  var video = document.createElement('video');
  video.className = 'hands';
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.preload = 'auto';

  overlay.appendChild(video);
  document.body.appendChild(overlay);
  resetScroll();

  var usedBackup = false;
  var hasStarted = false;
  var hasReachedTouch = false;
  var isEnding = false;
  var isRemoved = false;
  var siteReleased = false;
  var startedAt = 0;

  var rafId = 0;
  var holdTimerId = 0;
  var releaseTimerId = 0;
  var removeTimerId = 0;
  var loadTimerId = 0;
  var backstopTimerId = 0;

  function clearTimers() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (holdTimerId) {
      clearTimeout(holdTimerId);
      holdTimerId = 0;
    }
    if (releaseTimerId) {
      clearTimeout(releaseTimerId);
      releaseTimerId = 0;
    }
    if (removeTimerId) {
      clearTimeout(removeTimerId);
      removeTimerId = 0;
    }
    if (loadTimerId) {
      clearTimeout(loadTimerId);
      loadTimerId = 0;
    }
    if (backstopTimerId) {
      clearTimeout(backstopTimerId);
      backstopTimerId = 0;
    }
  }

  function releaseSite() {
    if (siteReleased) return;
    siteReleased = true;
    document.documentElement.classList.remove('intro-active');
    resetScroll();
    requestAnimationFrame(resetScroll);

    if (bgVideo) {
      var reduced =
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduced) {
        bgVideo.play().catch(function () {});
      }
    }

    document.dispatchEvent(new CustomEvent('hirely:intro-done'));
    log(
      'released | scrollY:',
      window.scrollY,
      '| hash:',
      location.hash || '(empty)'
    );
  }

  function cleanupListeners() {
    window.removeEventListener('pointerdown', onSkip, true);
    window.removeEventListener('keydown', onKeySkip, true);
  }

  function finish(reason, immediate) {
    if (isEnding || isRemoved) return;
    isEnding = true;
    log('finish:', reason);
    clearTimers();
    cleanupListeners();

    try {
      video.pause();
    } catch (_e) {}

    if (immediate) {
      isRemoved = true;
      releaseSite();
      if (overlay.parentNode) {
        overlay.parentNode.removeChild(overlay);
      }
      log(
        'finished | scrollY:',
        window.scrollY,
        '| hash:',
        location.hash || '(empty)'
      );
      return;
    }

    overlay.classList.add('ready');
    overlay.classList.add('out');

    releaseTimerId = window.setTimeout(releaseSite, Math.round(FADE_MS * 0.25));
    removeTimerId = window.setTimeout(function () {
      isRemoved = true;
      releaseSite();
      if (overlay.parentNode) {
        overlay.parentNode.removeChild(overlay);
      }
      log(
        'finished | scrollY:',
        window.scrollY,
        '| hash:',
        location.hash || '(empty)'
      );
    }, FADE_MS);
  }

  function scheduleHoldThenFade(reason) {
    if (hasReachedTouch || isEnding) return;
    hasReachedTouch = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    try {
      video.pause();
    } catch (_e) {}

    log(
      'paused at TOUCH_TIME_SEC:',
      TOUCH_TIME_SEC,
      '| currentTime:',
      video.currentTime
    );

    var elapsed = startedAt ? performance.now() - startedAt : 0;
    var waitMs = Math.max(HOLD_MS, MIN_MS - elapsed);
    holdTimerId = window.setTimeout(function () {
      finish(reason || 'touch');
    }, waitMs);
  }

  function watchTouchFrame() {
    if (hasReachedTouch || isEnding) return;
    if (video.currentTime >= TOUCH_TIME_SEC) {
      scheduleHoldThenFade('touch');
      return;
    }
    rafId = requestAnimationFrame(watchTouchFrame);
  }

  function onVideoReady() {
    if (hasStarted || isEnding) return;
    hasStarted = true;
    startedAt = performance.now();
    if (loadTimerId) {
      clearTimeout(loadTimerId);
      loadTimerId = 0;
    }
    overlay.classList.add('ready');
    rafId = requestAnimationFrame(watchTouchFrame);
  }

  function tryBackupOrFinish(reason) {
    if (isEnding || isRemoved) return;
    if (!usedBackup) {
      usedBackup = true;
      if (loadTimerId) {
        clearTimeout(loadTimerId);
      }
      loadTimerId = window.setTimeout(function () {
        finish('not ready in 6s', true);
      }, LOAD_TIMEOUT_MS);
      log('trying video source:', BACKUP_SRC);
      video.src = BACKUP_SRC;
      video.load();
      startPlay();
    } else {
      finish(reason || 'video error', true);
    }
  }

  function startPlay() {
    try {
      var p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function (err) {
          if (err && err.name === 'AbortError') return;
          log('play() rejected:', err && err.name, err && err.message);
          tryBackupOrFinish('video error');
        });
      }
    } catch (_e) {
      tryBackupOrFinish('video error');
    }
  }

  function onSkip() {
    finish('skip');
  }

  function onKeySkip(e) {
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      finish('skip');
    }
  }

  video.addEventListener('loadeddata', function () {
    log(
      'event: loadeddata | src:',
      video.currentSrc || video.src,
      '| readyState:',
      video.readyState,
      '| duration:',
      video.duration
    );
    onVideoReady();
  });
  video.addEventListener('canplaythrough', function () {
    log('event: canplaythrough | src:', video.currentSrc || video.src);
  });
  video.addEventListener('playing', onVideoReady);
  video.addEventListener('timeupdate', function () {
    if (!hasReachedTouch && !isEnding && video.currentTime >= TOUCH_TIME_SEC) {
      scheduleHoldThenFade('touch');
    }
  });
  video.addEventListener('ended', function () {
    log('event: ended | currentTime:', video.currentTime);
    scheduleHoldThenFade('touch');
  });
  video.addEventListener('error', function () {
    log(
      'event: error | src:',
      video.currentSrc || video.src,
      '| code:',
      video.error ? video.error.code : null
    );
    tryBackupOrFinish('video error');
  });

  window.addEventListener('pointerdown', onSkip, true);
  window.addEventListener('keydown', onKeySkip, true);

  loadTimerId = window.setTimeout(function () {
    tryBackupOrFinish('not ready in 6s');
  }, LOAD_TIMEOUT_MS);
  backstopTimerId = window.setTimeout(function () {
    finish('backstop');
  }, BACKSTOP_MS);

  log('trying video source:', PRIMARY_SRC);
  video.src = PRIMARY_SRC;
  startPlay();
})();
