// GASPACHO project page. Behaviour adapted from the AvatarAnyone page (assets/app.js there):
// theme switch, nav highlight, lazy videos, synced video pairs, lightbox, reveal-on-scroll, the hero player.
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;

  const themeBtn = $('#theme-btn');
  if (themeBtn) themeBtn.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('gp-theme', next); } catch (e) { }
  });

  const nav = $('.nav');
  const links = $$('.nav-links a');
  const sections = links.map(a => $(a.getAttribute('href'))).filter(Boolean);
  const onScroll = () => {
    nav.classList.toggle('scrolled', window.scrollY > 20);
    let cur = null;
    sections.forEach(s => { if (s.getBoundingClientRect().top < window.innerHeight * 0.35) cur = s.id; });
    links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + cur));
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // videos load when they come near the view and pause when they leave it
  const vio = new IntersectionObserver(entries => {
    entries.forEach(e => {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.src && v.dataset.src) { v.src = v.dataset.src; }
        const p = v.play(); if (p && p.catch) p.catch(() => {});
      } else if (!v.paused) { v.pause(); }
    });
  }, { rootMargin: '200px 0px' });
  $$('video.lazy').forEach(v => vio.observe(v));

  // the two videos of a pair play in step
  setInterval(() => {
    $$('[data-sync]').forEach(g => {
      const vs = $$('video', g).filter(v => v.readyState >= 2 && !v.paused);
      if (vs.length < 2) return;
      const t = vs[0].currentTime;
      vs.slice(1).forEach(v => {
        const d = Math.abs(v.currentTime - t);
        if (d > 0.12 && d < (v.duration || 12) - 0.5) v.currentTime = t;
      });
    });
  }, 1000);

  const lb = $('#lightbox'), lbBody = $('.lb-body', lb), lbCap = $('.lb-cap', lb);
  const close = () => { lb.classList.remove('open'); lbBody.innerHTML = ''; };
  $('.lb-close', lb).addEventListener('click', close);
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  document.addEventListener('click', e => {
    const card = e.target.closest('[data-lightbox]');
    if (!card) return;
    lbBody.innerHTML = `<img src="${card.dataset.img}" alt="">`;
    lbCap.textContent = card.dataset.caption || '';
    lb.classList.add('open');
  });

  const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { threshold: 0.08 });
  $$('.reveal').forEach(el => rio.observe(el));

  $$('.cite-copy').forEach(b => b.addEventListener('click', () => {
    navigator.clipboard.writeText(b.parentNode.querySelector('pre').textContent)
      .then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500); });
  }));
})();

// the hero: play / pause and a seek bar; the title starts large in the middle and settles in the corner as the video starts
(() => {
  const stage = document.querySelector('.hero-stage');
  const v = stage && stage.querySelector('video.hero-video');
  if (!v) return;
  const nativePlay = HTMLMediaElement.prototype.play;
  let userPaused = false, seeking = false;
  v.muted = true;
  v.play = function () { this.muted = true; return userPaused ? Promise.resolve() : nativePlay.call(this); };
  const ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>'
  };
  const bar = document.createElement('div');
  bar.className = 'hero-controls';
  bar.innerHTML = '<button class="hc-btn hc-play" type="button" aria-label="Pause"></button>' +
    '<input class="hc-seek" type="range" min="0" max="1000" step="1" value="0" aria-label="Seek">' +
    '<span class="hc-time">0:00 / 0:00</span>';
  stage.appendChild(bar);
  const playBtn = bar.querySelector('.hc-play'), seek = bar.querySelector('.hc-seek'), time = bar.querySelector('.hc-time');
  const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  let shownPaused = null;
  const tick = () => {
    const paused = v.paused || userPaused;
    if (paused !== shownPaused) {
      playBtn.innerHTML = paused ? ICON.play : ICON.pause; playBtn.setAttribute('aria-label', paused ? 'Play' : 'Pause');
      stage.classList.toggle('paused', paused); shownPaused = paused;
    }
    if (!seeking && v.duration) seek.value = String(Math.round(1000 * v.currentTime / v.duration));
    time.textContent = fmt(v.currentTime) + ' / ' + fmt(v.duration);
  };
  playBtn.addEventListener('click', () => {
    if (v.paused || userPaused) { userPaused = false; nativePlay.call(v).catch(() => {}); }
    else { userPaused = true; v.pause(); }
    tick();
  });
  seek.addEventListener('input', () => { seeking = true; if (v.duration) v.currentTime = (+seek.value / 1000) * v.duration; tick(); });
  seek.addEventListener('change', () => { seeking = false; tick(); });
  ['timeupdate', 'play', 'pause', 'loadedmetadata', 'seeked'].forEach(ev => v.addEventListener(ev, tick));
  v.addEventListener('playing', () => stage.classList.add('started'), { once: true });

  const hero = stage.closest('.hero'), cap = hero && hero.querySelector('.hero-caption');
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (hero && cap && !reduce && window.scrollY < 40) {
    let hold = true;
    const wrapped = v.play;
    v.play = function () { return hold ? Promise.resolve() : wrapped.call(this); };
    v.pause();
    hero.classList.add('intro');
    const go = () => {
      const base = getComputedStyle(cap).transform;
      const b = cap.getBoundingClientRect(), h = hero.getBoundingClientRect();
      const sc = Math.max(1, Math.min(2.6, (0.82 * h.width) / b.width, (0.42 * h.height) / b.height));
      const dx = (h.left + h.width / 2) - (b.left + b.width / 2), dy = (h.top + h.height * 0.46) - (b.top + b.height / 2);
      cap.style.transition = 'none';
      cap.style.transform = `translate(${dx}px, ${dy}px) scale(${sc})` + (base && base !== 'none' ? ' ' + base : '');
      cap.classList.add('big');
      void cap.offsetWidth;
      setTimeout(() => {
        cap.style.transition = 'transform 1.5s cubic-bezier(.65, 0, .35, 1)';
        cap.style.transform = '';
        hold = false;
        v.currentTime = 0;
        if (!userPaused) nativePlay.call(v).catch(() => {});
        hero.classList.remove('intro');
        setTimeout(() => { cap.style.transition = ''; }, 1600);
      }, 500);
    };
    Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 800))]).then(go);
  } else {
    nativePlay.call(v).catch(() => {});
  }
  tick();
})();
