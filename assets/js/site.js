/* ============================================================================
   LAKSHYA AGARWAL - PORTFOLIO
   No dependencies, no build step.

   Scroll work runs through a single rAF-throttled pass rather than
   IntersectionObserver: IO is silently suspended in some contexts (a tab that
   loads while backgrounded, embedded previews), which would leave revealed
   elements stuck at opacity 0. A rect check over a shrinking list of targets
   is deterministic and costs nothing at this page size.
   ========================================================================= */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(pointer: fine)').matches;

  function toArray(list) {
    return Array.prototype.slice.call(list);
  }

  function maxScroll() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  /* ========================================================================
     SMOOTH SCROLL
     Lerps the real scroll position each frame instead of transforming a
     wrapper, so position:fixed, anchors and the scrollbar all keep working.
     Pointer-coarse devices keep native inertia; they already have it.
     ==================================================================== */
  function initSmoothScroll(onTick) {
    if (reduceMotion || !finePointer) return null;

    var target = window.scrollY;
    var current = window.scrollY;
    var running = false;
    var driving = false; // true while we are the one calling scrollTo

    document.documentElement.style.scrollBehavior = 'auto';

    function frame() {
      var delta = target - current;

      if (Math.abs(delta) < 0.5) {
        current = target;
        driving = true;
        window.scrollTo(0, current);
        driving = false;
        running = false;
        if (onTick) onTick();
        return;
      }

      current += delta * 0.14;
      driving = true;
      window.scrollTo(0, current);
      driving = false;
      // Drive the scroll-dependent passes from here rather than waiting on
      // the scroll event, so the rail and reveals track the eased position
      // frame-for-frame.
      if (onTick) onTick();
      requestAnimationFrame(frame);
    }

    function start() {
      if (running) return;
      running = true;
      requestAnimationFrame(frame);
    }

    function scrollTo(y) {
      target = Math.max(0, Math.min(y, maxScroll()));
      start();
    }

    window.addEventListener(
      'wheel',
      function (e) {
        if (e.ctrlKey || e.defaultPrevented) return; // let pinch-zoom through
        if (document.body.classList.contains('is-booting')) return;
        e.preventDefault();
        // deltaMode 1 = lines, 2 = pages
        var step = e.deltaMode === 1 ? 22 : e.deltaMode === 2 ? window.innerHeight : 1;
        scrollTo(target + e.deltaY * step);
      },
      { passive: false }
    );

    // Any scroll we did not drive (keyboard, scrollbar, browser restore)
    // becomes the new resting position.
    window.addEventListener(
      'scroll',
      function () {
        if (driving || running) return;
        target = current = window.scrollY;
      },
      { passive: true }
    );

    window.addEventListener(
      'resize',
      function () {
        target = current = window.scrollY;
      },
      { passive: true }
    );

    // rAF stops in a hidden tab, which would strand an in-flight ease with
    // `running` stuck true. Resync on the way back in.
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      running = false;
      target = current = window.scrollY;
    });

    // Route in-page anchors through the same easing.
    document.addEventListener('click', function (e) {
      var link = e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!link) return;
      var id = link.getAttribute('href');
      if (!id || id === '#') return;
      var dest = document.querySelector(id);
      if (!dest) return;
      e.preventDefault();
      var top = dest.getBoundingClientRect().top + window.scrollY - 80;
      scrollTo(top);
      history.replaceState(null, '', id);

      // Preventing the default also cancels the focus move a real anchor jump
      // performs, which would strand keyboard and screen-reader users at the
      // top of the document.
      if (!dest.hasAttribute('tabindex')) dest.setAttribute('tabindex', '-1');
      dest.focus({ preventScroll: true });
    });

    return { scrollTo: scrollTo };
  }

  /* ========================================================================
     WORD SPLITTING - per-word blur reveal on display type
     ==================================================================== */
  function splitWords(el) {
    if (el.dataset.split === 'done') return;
    el.dataset.split = 'done';

    var text = el.textContent.replace(/\s+/g, ' ').trim();
    var words = text.split(' ');
    var frag = document.createDocumentFragment();

    words.forEach(function (word, idx) {
      var wrap = document.createElement('span');
      wrap.className = 'word';
      var inner = document.createElement('i');
      inner.textContent = word;
      inner.style.setProperty('--word-delay', idx * 55 + 'ms');
      wrap.appendChild(inner);
      frag.appendChild(wrap);
      if (idx < words.length - 1) frag.appendChild(document.createTextNode(' '));
    });

    el.textContent = '';
    el.appendChild(frag);
  }

  function initWordReveals() {
    if (reduceMotion) return;
    toArray(document.querySelectorAll('.display')).forEach(splitWords);
  }

  /* ------------------------------------------------------------------ NAV */
  function initNav() {
    var nav = document.querySelector('.nav');
    var toggle = document.querySelector('.nav-toggle');
    var links = document.querySelector('.nav-links');
    if (!nav) return null;

    if (toggle && links) {
      toggle.addEventListener('click', function () {
        var open = links.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', String(open));
        toggle.textContent = open ? 'Close' : 'Menu';
      });

      links.addEventListener('click', function (e) {
        if (e.target.tagName === 'A' && links.classList.contains('is-open')) {
          links.classList.remove('is-open');
          toggle.setAttribute('aria-expanded', 'false');
          toggle.textContent = 'Menu';
        }
      });
    }

    var stuck = false;
    return function updateNav() {
      var next = window.scrollY > 12;
      if (next === stuck) return;
      stuck = next;
      nav.classList.toggle('is-stuck', stuck);
    };
  }

  /* -------------------------------------------------------------- REVEALS */
  function initReveals() {
    var pending = toArray(document.querySelectorAll('[data-reveal]'));
    var rules = toArray(document.querySelectorAll('.section:not(.no-rule)'));
    if (!pending.length && !rules.length) return null;

    if (reduceMotion) {
      pending.forEach(function (el) {
        el.classList.add('is-in');
      });
      rules.forEach(function (el) {
        el.classList.add('is-ruled');
      });
      return null;
    }

    // Stagger siblings sharing a [data-reveal-group] parent.
    toArray(document.querySelectorAll('[data-reveal-group]')).forEach(function (group) {
      var step = parseInt(group.getAttribute('data-reveal-group'), 10) || 70;
      toArray(group.children).forEach(function (kid, idx) {
        if (kid.hasAttribute('data-reveal')) {
          kid.style.setProperty('--reveal-delay', idx * step + 'ms');
        }
      });
    });

    return function updateReveals() {
      var vh = window.innerHeight || document.documentElement.clientHeight;

      if (pending.length) {
        var still = [];
        for (var i = 0; i < pending.length; i++) {
          var el = pending[i];
          var rect = el.getBoundingClientRect();
          if (rect.top < vh * 0.92 && rect.bottom > 0) el.classList.add('is-in');
          else still.push(el);
        }
        pending = still;
      }

      if (rules.length) {
        var left = [];
        for (var j = 0; j < rules.length; j++) {
          var sec = rules[j];
          var r = sec.getBoundingClientRect();
          if (r.top < vh * 0.95 && r.bottom > 0) sec.classList.add('is-ruled');
          else left.push(sec);
        }
        rules = left;
      }
    };
  }

  /* ------------------------------------------------------------- COUNTERS */
  function initCounters() {
    var pending = toArray(document.querySelectorAll('[data-count]'));
    if (!pending.length) return null;

    if (reduceMotion) {
      pending.forEach(function (n) {
        n.textContent = n.getAttribute('data-count');
      });
      return null;
    }

    pending.forEach(function (n) {
      n.textContent = '0';
    });

    function run(node) {
      var raw = node.getAttribute('data-count');
      var target = parseFloat(raw);
      if (isNaN(target)) {
        node.textContent = raw;
        return;
      }
      var decimals = (raw.split('.')[1] || '').length;
      var suffix = node.getAttribute('data-count-suffix') || '';
      var duration = 1100;
      var start = null;
      var settled = false;

      function settle() {
        if (settled) return;
        settled = true;
        node.textContent = raw + suffix;
      }

      function frame(ts) {
        if (settled) return;
        if (start === null) start = ts;
        var p = Math.min((ts - start) / duration, 1);
        if (p === 1) {
          settle();
          return;
        }
        var eased = 1 - Math.pow(2, -10 * p); // easeOutExpo
        node.textContent = (target * eased).toFixed(decimals) + suffix;
        requestAnimationFrame(frame);
      }

      requestAnimationFrame(frame);
      // rAF is paused in background tabs; without this the number could be
      // left frozen part-way through the count.
      setTimeout(settle, duration + 150);
    }

    return function updateCounters() {
      if (!pending.length) return;
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var still = [];
      for (var i = 0; i < pending.length; i++) {
        var node = pending[i];
        var rect = node.getBoundingClientRect();
        if (rect.top < vh * 0.88 && rect.bottom > 0) run(node);
        else still.push(node);
      }
      pending = still;
    };
  }

  /* ----------------------------------------------------------------- RAIL */
  function initRail() {
    var rail = document.querySelector('.rail');
    var bar = document.querySelector('.case-bar');
    var groups = [];

    if (rail) groups.push(rail);
    if (bar) groups.push(bar);
    if (!groups.length) return null;

    var sets = groups
      .map(function (root) {
        var pairs = toArray(root.querySelectorAll('a'))
          .map(function (a) {
            var t = document.querySelector(a.getAttribute('href'));
            return t ? { link: a, target: t } : null;
          })
          .filter(Boolean);
        return pairs.length ? { pairs: pairs, active: null } : null;
      })
      .filter(Boolean);

    if (!sets.length) return null;

    return function updateRail() {
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var line = vh * 0.4;

      sets.forEach(function (set) {
        var best = null;
        var bestDist = Infinity;

        for (var i = 0; i < set.pairs.length; i++) {
          var rect = set.pairs[i].target.getBoundingClientRect();
          if (rect.bottom < 0 || rect.top > vh) continue;
          var dist =
            rect.top > line ? rect.top - line : rect.bottom < line ? line - rect.bottom : 0;
          if (dist < bestDist) {
            bestDist = dist;
            best = set.pairs[i];
          }
        }

        if (!best || best === set.active) return;
        set.active = best;
        for (var j = 0; j < set.pairs.length; j++) {
          set.pairs[j].link.classList.toggle('is-active', set.pairs[j] === best);
        }
      });
    };
  }

  /* -------------------------------------------------------- CONSTELLATION */
  /* Deliberately small: <= 46 points, short link radius, stops when the hero
     leaves the viewport or the tab is hidden. No image, no video, no WebGL. */
  function initConstellation() {
    var canvas = document.getElementById('constellation');
    if (!canvas || reduceMotion) return;

    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0;
    var h = 0;
    var points = [];
    var running = false;
    var rafId = 0;
    var linkDist = 132;

    function resize() {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var count = Math.max(18, Math.min(46, Math.round((w * h) / 26000)));
      points = [];
      for (var i = 0; i < count; i++) {
        points.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.16,
          vy: (Math.random() - 0.5) * 0.16,
          r: Math.random() * 1.2 + 0.5
        });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);

      for (var i = 0; i < points.length; i++) {
        var p = points[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < -20) p.x = w + 20;
        if (p.x > w + 20) p.x = -20;
        if (p.y < -20) p.y = h + 20;
        if (p.y > h + 20) p.y = -20;

        for (var j = i + 1; j < points.length; j++) {
          var q = points[j];
          var dx = p.x - q.x;
          var dy = p.y - q.y;
          var d2 = dx * dx + dy * dy;
          if (d2 > linkDist * linkDist) continue;
          var alpha = (1 - Math.sqrt(d2) / linkDist) * 0.16;
          ctx.strokeStyle = 'rgba(125, 211, 252, ' + alpha.toFixed(3) + ')';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(148, 197, 232, 0.55)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    }

    function start() {
      if (running) return;
      running = true;
      rafId = requestAnimationFrame(draw);
    }

    function stop() {
      if (!running) return;
      running = false;
      cancelAnimationFrame(rafId);
    }

    resize();
    start();

    var resizeTimer;
    window.addEventListener(
      'resize',
      function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(resize, 180);
      },
      { passive: true }
    );

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else start();
    });

    window.addEventListener(
      'scroll',
      function () {
        var rect = canvas.getBoundingClientRect();
        if (rect.bottom <= 0) stop();
        else if (!document.hidden) start();
      },
      { passive: true }
    );
  }

  /* ========================================================================
     BOOT SEQUENCE
     Built entirely in JS so it never exists without it. Plays once per tab
     session, skippable with the button or Esc.
     ==================================================================== */
  var BOOT_LINES = [
    ['Loading profile', 'Lakshya Agarwal'],
    ['Scanning projects', '4 documented'],
    ['Resolving contributions', '2 open-source platforms'],
    ['Checking academic record', 'CGPA 8.38 · LPU'],
    ['Reading limitations', '4 stated, 0 omitted'],
    ['Verifying contact channels', '3 ok']
  ];

  function initBoot(done) {
    var host = document.querySelector('[data-boot]');
    if (!host || reduceMotion) return done();

    var seen = false;
    try {
      seen = sessionStorage.getItem('boot-seen') === '1';
    } catch (e) {
      seen = false;
    }
    if (seen) return done();

    var boot = document.createElement('div');
    boot.className = 'boot';
    boot.setAttribute('role', 'status');
    boot.setAttribute('aria-label', 'Loading portfolio');

    var inner = document.createElement('div');
    inner.className = 'boot-inner';

    var bar = document.createElement('div');
    bar.className = 'boot-bar';
    var barFill = document.createElement('span');
    bar.appendChild(barFill);

    var skip = document.createElement('button');
    skip.className = 'boot-skip';
    skip.type = 'button';
    skip.innerHTML = 'Skip <kbd>esc</kbd>';

    boot.appendChild(inner);
    boot.appendChild(skip);
    inner.appendChild(bar);
    document.body.appendChild(boot);
    document.body.classList.add('is-booting');

    var step = 240;
    var timers = [];
    var finished = false;

    BOOT_LINES.forEach(function (pair, idx) {
      timers.push(
        setTimeout(function () {
          var line = document.createElement('div');
          line.className = 'boot-line';
          line.innerHTML =
            '<span class="lead"></span><span class="fill"></span><span class="val"></span>';
          line.querySelector('.lead').textContent = pair[0];
          line.querySelector('.val').textContent = pair[1];
          inner.insertBefore(line, bar);
          barFill.style.width = ((idx + 1) / (BOOT_LINES.length + 1)) * 100 + '%';
        }, idx * step)
      );
    });

    timers.push(
      setTimeout(function () {
        var line = document.createElement('div');
        line.className = 'boot-line final';
        line.innerHTML = '<span class="lead">Ready</span>';
        inner.insertBefore(line, bar);
        barFill.style.width = '100%';
      }, BOOT_LINES.length * step)
    );

    timers.push(setTimeout(finish, BOOT_LINES.length * step + 700));

    function finish() {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);

      try {
        sessionStorage.setItem('boot-seen', '1');
      } catch (e) {
        /* private mode - just replay next time */
      }

      document.removeEventListener('keydown', onKey);
      boot.classList.add('is-done');
      document.body.classList.remove('is-booting');
      done();

      setTimeout(function () {
        if (boot.parentNode) boot.parentNode.removeChild(boot);
      }, 1000);
    }

    function onKey(e) {
      if (e.key === 'Escape') finish();
    }

    skip.addEventListener('click', finish);
    document.addEventListener('keydown', onKey);

    // Never trap the visitor if a timer is dropped.
    setTimeout(finish, 6000);
  }

  /* ------------------------------------------------------------ FOOT YEAR */
  function initStamp() {
    toArray(document.querySelectorAll('[data-year]')).forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
  }

  /* ------------------------------------------------------------------ GO  */
  function boot() {
    initWordReveals();
    initConstellation();
    initStamp();

    var tasks = [initNav(), initReveals(), initCounters(), initRail()].filter(Boolean);

    if (!tasks.length) {
      initSmoothScroll(null);
      return;
    }

    function runAll() {
      for (var i = 0; i < tasks.length; i++) tasks[i]();
    }

    // rAF gives frame-aligned updates when the document is being painted, but
    // it is fully suspended in some contexts (hidden tabs, embedded previews)
    // — and scroll-driven state must not freeze there. Queue both; whichever
    // fires first runs the pass and the other no-ops.
    var queued = false;

    function flush() {
      if (!queued) return;
      queued = false;
      runAll();
    }

    function schedule() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(flush);
      setTimeout(flush, 60);
    }

    initSmoothScroll(schedule);

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('load', runAll);
    document.addEventListener('visibilitychange', runAll);

    // Web fonts land after first paint and shift layout; re-measure once.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(runAll).catch(function () {});
    }

    // Hold the first reveal pass until the boot readout clears, so the hero
    // animates in rather than being already settled behind the overlay.
    initBoot(function () {
      runAll();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
