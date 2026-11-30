(function (global) {
  'use strict';

  var DEFAULTS = {
    CHARS: '0808S0$#5893B0',
    COLOR: '160,168,184',
    HEAD_COLOR: '205,214,228',
    MAX_ALPHA: 0.34,
    HEAD_ALPHA: 0.5,
    DENSITY: 0.55,
    SIZE_DESKTOP: 18,
    SIZE_MOBILE: 14,
    FPS: 30,
  };

  function createMatrixRain(canvas, options) {
    if (!canvas || !canvas.getContext) return null;

    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    var cfg = Object.assign({}, DEFAULTS, options || {});
    var chars = String(cfg.CHARS || DEFAULTS.CHARS);
    var prefersReduced =
      global.matchMedia &&
      global.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var width = 0;
    var height = 0;
    var dpr = 1;
    var fontSize = cfg.SIZE_DESKTOP;
    var colWidth = cfg.SIZE_DESKTOP;
    var rowHeight = cfg.SIZE_DESKTOP * 1.25;
    var cols = 0;
    var rows = 0;
    var streams = [];

    var rafId = 0;
    var running = false;
    var destroyed = false;
    var lastFrameAt = 0;
    var frameInterval = 1000 / (cfg.FPS || 30);

    function randomChar() {
      return chars.charAt(Math.floor(Math.random() * chars.length));
    }

    function buildColumnGlyphs(totalRows) {
      var list = new Array(totalRows + 24);
      for (var i = 0; i < list.length; i++) {
        list[i] = randomChar();
      }
      return list;
    }

    function makeStream(col, initialSpread) {
      var trail = 8 + Math.floor(Math.random() * 11);
      var startRow = initialSpread
        ? -Math.random() * (rows + trail) * 0.9 + Math.random() * rows * 0.55
        : -(2 + Math.random() * 14);
      return {
        col: col,
        y: startRow,
        speed: 0.14 + Math.random() * 0.18,
        trail: trail,
        alphaScale: 0.65 + Math.random() * 0.35,
        glyphs: buildColumnGlyphs(rows),
      };
    }

    function setupGrid() {
      var rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width || global.innerWidth || 1280));
      height = Math.max(1, Math.round(rect.height || global.innerHeight || 720));
      dpr = Math.min(global.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      fontSize = width < 720 ? cfg.SIZE_MOBILE : cfg.SIZE_DESKTOP;
      colWidth = Math.round(fontSize * 1.15);
      rowHeight = Math.round(fontSize * 1.32);
      cols = Math.max(1, Math.floor(width / colWidth));
      rows = Math.max(1, Math.ceil(height / rowHeight));

      ctx.font =
        '300 ' +
        fontSize +
        'px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      streams = [];
      for (var c = 0; c < cols; c++) {
        if (Math.random() <= cfg.DENSITY) {
          streams.push(makeStream(c, true));
        }
      }
    }

    function drawFrame(advance) {
      ctx.clearRect(0, 0, width, height);

      for (var i = 0; i < streams.length; i++) {
        var s = streams[i];
        if (advance) {
          s.y += s.speed;
          if (Math.random() < 0.08) {
            var mutateIdx = Math.floor(Math.random() * s.glyphs.length);
            s.glyphs[mutateIdx] = randomChar();
          }
        }

        var headRow = Math.floor(s.y);
        var x = s.col * colWidth + colWidth * 0.5;

        for (var t = 0; t <= s.trail; t++) {
          var row = headRow - t;
          if (row < 0 || row > rows) continue;

          var y = row * rowHeight;
          var glyph = s.glyphs[((row % s.glyphs.length) + s.glyphs.length) % s.glyphs.length];

          if (t === 0) {
            ctx.fillStyle =
              'rgba(' + cfg.HEAD_COLOR + ',' + (cfg.HEAD_ALPHA * s.alphaScale).toFixed(3) + ')';
          } else {
            var fade = 1 - t / (s.trail + 1);
            var alpha = cfg.MAX_ALPHA * fade * fade * s.alphaScale;
            if (alpha < 0.015) continue;
            ctx.fillStyle = 'rgba(' + cfg.COLOR + ',' + alpha.toFixed(3) + ')';
          }

          ctx.fillText(glyph, x, y);
        }

        if (advance && s.y - s.trail > rows + 2) {
          streams[i] = makeStream(s.col, false);
        }
      }
    }

    function renderStatic() {
      setupGrid();
      for (var i = 0; i < streams.length; i++) {
        streams[i].y = 3 + Math.random() * Math.max(4, rows * 0.78);
      }
      drawFrame(false);
    }

    function shouldPause() {
      return (
        document.hidden ||
        (global.scrollY || global.pageYOffset || 0) > global.innerHeight * 1.1
      );
    }

    function tick(now) {
      if (destroyed || !running) return;
      rafId = global.requestAnimationFrame(tick);

      if (shouldPause()) return;
      if (now - lastFrameAt < frameInterval) return;

      lastFrameAt = now - ((now - lastFrameAt) % frameInterval);
      drawFrame(true);
    }

    function start() {
      if (destroyed) return;
      if (prefersReduced) {
        renderStatic();
        canvas.classList.add('on');
        return;
      }
      if (running) return;
      running = true;
      lastFrameAt = performance.now();
      drawFrame(false);
      canvas.classList.add('on');
      rafId = global.requestAnimationFrame(tick);
    }

    function stop() {
      running = false;
      if (rafId) {
        global.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    var resizeTimer = 0;
    function onResize() {
      if (destroyed) return;
      if (resizeTimer) global.clearTimeout(resizeTimer);
      resizeTimer = global.setTimeout(function () {
        if (destroyed) return;
        if (prefersReduced) {
          renderStatic();
        } else {
          setupGrid();
          drawFrame(false);
        }
      }, 150);
    }

    function destroy() {
      destroyed = true;
      stop();
      if (resizeTimer) global.clearTimeout(resizeTimer);
      global.removeEventListener('resize', onResize);
    }

    setupGrid();
    global.addEventListener('resize', onResize, { passive: true });
    start();

    return {
      start: start,
      stop: stop,
      renderStatic: renderStatic,
      destroy: destroy,
    };
  }

  global.createMatrixRain = createMatrixRain;

  function boot() {
    var canvas = document.getElementById('matrix');
    if (!canvas) return;
    createMatrixRain(canvas);
  }

  function initWhenReady() {
    if (document.documentElement.classList.contains('intro-active')) {
      document.addEventListener('hirely:intro-done', boot, { once: true });
    } else {
      boot();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWhenReady, { once: true });
  } else {
    initWhenReady();
  }
})(window);
