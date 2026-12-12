// Traces a request through the Project Z board: a pulse of current runs along
// each copper trace in order and lights the chip it arrives at.
(() => {
  const svg = document.querySelector('.pcb');
  if (!svg) return;

  const FLOWS = {
    login: {
      start: 'u4',
      steps: [['dash-auth'], ['auth-fs'], ['auth-fs', true], ['dash-auth', true]],
      text: 'The dashboard sends credentials to the Auth service, which checks the bcrypt hash in Firestore and returns a refreshable JWT. Ten attempts a minute, then HTTP 429. The other services verify the token themselves.',
    },
    chat: {
      start: 'u5',
      steps: [['widget-chat'], ['chat-gemini'], ['chat-gemini', true], ['chat-fs'], ['widget-chat', true]],
      text: "A visitor types in the widget. The Chat service streams Gemini's reply back token by token over SSE and saves both sides to Firestore. If a model is busy, it falls back through four tiers.",
    },
    lead: {
      start: 'u5',
      steps: [['widget-chat'], ['chat-fs']],
      text: 'A regex pass (under 0.5 ms) plus an intent gate pulls a name, email and phone number out of the conversation. Only the Chat service may create a lead; Analysis can only update one.',
    },
    handover: {
      start: 'u2',
      steps: [['chat-gemini'], ['chat-gemini', true], ['chat-redis'], ['redis-dash']],
      text: "When Gemini calls the request_human_agent tool, Chat publishes on Redis Pub/Sub and the merchant's dashboard gets a live alert to take the conversation over.",
    },
    analysis: {
      start: 'u4',
      steps: [['dash-analysis'], ['analysis-gemini'], ['analysis-gemini', true], ['analysis-fs']],
      text: 'After 10 closed chats, or a click on "Run AI Analysis", the Analysis service claims the job in a Firestore transaction, asks Gemini 3.1 Pro for sentiment, intent and a lead score, then partially updates the lead. With nothing to analyze it exits in about 36 ms with no Gemini calls.',
    },
  };

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pulses = svg.querySelector('.pulses');
  const caption = document.getElementById('flow-caption');
  const buttons = [...document.querySelectorAll('.switches button')];
  const trace = (id) => svg.querySelector('#t-' + id);
  const chip = (id) => svg.querySelector('#' + id);
  let run = 0;

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function light(id) {
    const c = chip(id);
    c.classList.remove('lit');
    void c.getBBox();
    c.classList.add('lit');
    setTimeout(() => c.classList.remove('lit'), 900);
  }

  function pulse(path, reverse, id) {
    const len = path.getTotalLength();
    const seg = 34;
    const p = path.cloneNode();
    p.removeAttribute('id');
    p.setAttribute('class', 'pulse');
    p.style.strokeDasharray = `${seg} ${len + seg}`;
    pulses.appendChild(p);
    const from = reverse ? -len : seg;
    const to = reverse ? seg : -len;
    const anim = p.animate(
      [{ strokeDashoffset: from }, { strokeDashoffset: to }],
      { duration: Math.min(900, Math.max(320, len * 2.6)), easing: 'cubic-bezier(.45,0,.25,1)' }
    );
    const w = path.cloneNode();
    w.removeAttribute('id');
    w.setAttribute('class', 'wake');
    w.style.strokeDasharray = `${len} ${len}`;
    pulses.insertBefore(w, pulses.firstChild);
    w.animate(
      [{ strokeDashoffset: reverse ? -len : len }, { strokeDashoffset: 0 }],
      { duration: anim.effect.getTiming().duration, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' }
    );
    return anim.finished.then(() => {
      p.remove();
      if (id === run) path.classList.add('on');
      w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)' })
        .finished.then(() => w.remove(), () => w.remove());
    }, () => p.remove());
  }

  async function play(name) {
    const flow = FLOWS[name];
    const id = ++run;
    pulses.replaceChildren();
    svg.querySelectorAll('.trace').forEach((t) => t.classList.remove('on'));
    svg.querySelectorAll('.chip').forEach((c) => c.classList.remove('in-flow', 'lit'));
    caption.textContent = flow.text;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flow === name)));

    const touched = new Set([flow.start]);
    flow.steps.forEach(([t]) => {
      const el = trace(t);
      touched.add(el.dataset.a).add(el.dataset.b);
    });
    touched.forEach((c) => chip(c).classList.add('in-flow'));
    if (reduce.matches) {
      flow.steps.forEach(([t]) => trace(t).classList.add('on'));
      return;
    }

    light(flow.start);
    for (const [t, reverse] of flow.steps) {
      await wait(120);
      if (id !== run) return;
      const el = trace(t);
      await pulse(el, reverse, id);
      if (id !== run) return;
      light(reverse ? el.dataset.a : el.dataset.b);
    }
  }

  let touchedByUser = false;
  buttons.forEach((b) => b.addEventListener('click', () => {
    touchedByUser = true;
    play(b.dataset.flow);
  }));

  svg.querySelectorAll('.chip').forEach((c) => {
    const near = [...svg.querySelectorAll(`.trace[data-a="${c.id}"], .trace[data-b="${c.id}"]`)];
    c.addEventListener('pointerenter', () => near.forEach((t) => t.classList.add('near')));
    c.addEventListener('pointerleave', () => near.forEach((t) => t.classList.remove('near')));
  });

  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      io.disconnect();
      setTimeout(() => { if (!touchedByUser) play('chat'); }, 450);
    }
  }, { threshold: 0.45 });
  io.observe(svg);
})();

// Navigation drawer, category filter pills, media switchers/viewer, copy email, local clock.
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;

  // Mobile nav drawer
  const navToggle = document.getElementById('nav-toggle');
  const navDrawer = document.getElementById('nav-drawer');
  if (navToggle && navDrawer) {
    const setDrawer = (open) => {
      navDrawer.hidden = !open;
      navToggle.setAttribute('aria-expanded', String(open));
    };
    navToggle.addEventListener('click', () => setDrawer(navDrawer.hidden));
    navDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setDrawer(false));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !navDrawer.hidden) {
        setDrawer(false);
        navToggle.focus();
      }
    });
    document.addEventListener('click', (e) => {
      if (!navDrawer.hidden && !e.target.closest('.nav-shell')) setDrawer(false);
    });
  }

  // Work category filter pills
  const filterButtons = [...document.querySelectorAll('.filter-pill')];
  const projectCards = [...document.querySelectorAll('.project-card')];
  const gridCards = [...document.querySelectorAll('#showcase-grid .card')];

  function applyFilter(cat) {
    filterButtons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.filter === cat)));
    projectCards.forEach((card) => {
      const show = cat === 'all' || card.dataset.category === cat;
      card.hidden = !show;
      if (!show) {
        const vid = card.querySelector('.preview-video');
        if (vid) vid.pause();
        const btn = card.querySelector('.shot-open');
        if (btn) btn.classList.remove('is-playing');
      }
    });
    const visibleGrid = gridCards.filter((c) => !c.hidden);
    gridCards.forEach((c) => c.classList.toggle('is-solo-visible', visibleGrid.length === 1 && !c.hidden));
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => applyFilter(btn.dataset.filter));
  });

  // Media switchers, hover video preview, and multi-item viewer (<dialog> with prev/next + sound).
  const viewer = document.getElementById('viewer');
  const viewerImg = document.getElementById('viewer-img');
  const viewerVid = document.getElementById('viewer-video');
  const viewerTitle = document.getElementById('viewer-title');
  const viewerStep = document.getElementById('viewer-step');
  const viewerCap = document.getElementById('viewer-cap');
  const viewerPills = document.getElementById('viewer-pills');
  const viewerPrev = document.getElementById('viewer-prev');
  const viewerNext = document.getElementById('viewer-next');

  let activeGallery = null;
  let viewerIndex = 0;
  let viewerToken = 0;

  function stopViewerVideo() {
    viewerToken++;
    viewerVid.pause();
  }

  function renderViewerItem(idx, startAt = 0) {
    if (!activeGallery) return;
    const token = ++viewerToken;
    const { title, items } = activeGallery;
    const len = items.length;
    viewerIndex = ((idx % len) + len) % len;
    const item = items[viewerIndex];

    viewerTitle.textContent = title || 'Preview';
    viewerStep.textContent = len > 1 ? `${viewerIndex + 1} / ${len} · ${item.label}` : item.label;
    viewerCap.textContent = item.alt || '';
    viewerPrev.hidden = len <= 1;
    viewerNext.hidden = len <= 1;

    [...viewerPills.children].forEach((p, i) => {
      p.setAttribute('aria-pressed', String(i === viewerIndex));
    });

    if (item.type === 'video') {
      viewerImg.hidden = true;
      viewerVid.hidden = false;
      viewerVid.poster = item.poster || '';
      if (viewerVid.getAttribute('src') !== item.video) {
        viewerVid.src = item.video;
      }
      viewerVid.muted = false;
      const seekAndPlay = () => {
        if (token !== viewerToken || !viewer.open || viewerVid.hidden) return;
        if (startAt > 0.25 && Number.isFinite(viewerVid.duration) && startAt < viewerVid.duration - 0.5) {
          viewerVid.currentTime = startAt;
        } else if (startAt === 0) {
          viewerVid.currentTime = 0;
        }
        viewerVid.play().catch(() => {
          if (token !== viewerToken || !viewer.open || viewerVid.hidden) return;
          viewerVid.muted = true;
          viewerVid.play().catch(() => {});
        });
      };
      if (viewerVid.readyState >= 1) seekAndPlay();
      else viewerVid.addEventListener('loadedmetadata', seekAndPlay, { once: true });
    } else {
      viewerVid.pause();
      viewerVid.hidden = true;
      viewerImg.hidden = false;
      viewerImg.src = item.src;
      viewerImg.alt = item.alt;
    }
  }

  function openViewer(galleryObj, idx, startAt = 0) {
    activeGallery = galleryObj;
    viewerPills.replaceChildren();
    if (galleryObj.items.length > 1) {
      viewerPills.hidden = false;
      galleryObj.items.forEach((it, i) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.textContent = it.label;
        pill.setAttribute('aria-pressed', String(i === idx));
        pill.addEventListener('click', () => renderViewerItem(i));
        viewerPills.appendChild(pill);
      });
    } else {
      viewerPills.hidden = true;
    }
    renderViewerItem(idx, startAt);
    if (!viewer.open) viewer.showModal();
  }

  viewerPrev.addEventListener('click', () => renderViewerItem(viewerIndex - 1));
  viewerNext.addEventListener('click', () => renderViewerItem(viewerIndex + 1));
  viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener('close', stopViewerVideo);
  document.addEventListener('keydown', (e) => {
    if (!viewer.open || !activeGallery || activeGallery.items.length <= 1) return;
    if (document.activeElement === viewerVid) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); renderViewerItem(viewerIndex - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); renderViewerItem(viewerIndex + 1); }
  });

  const formatTime = (s) => `0:${String(Math.min(59, Math.max(0, Math.floor(s)))).padStart(2, '0')}`;

  document.querySelectorAll('.gallery').forEach((g) => {
    const shotOpen = g.querySelector('.shot-open');
    const shot = shotOpen.querySelector('img');
    const previewVid = shotOpen.querySelector('.preview-video');
    const durChip = shotOpen.querySelector('.yt-dur');
    const barSpan = shotOpen.querySelector('.yt-bar span');
    const buttons = [...g.querySelectorAll('.switcher button')];
    const title = g.dataset.title || g.closest('article')?.querySelector('h3')?.textContent?.trim() || '';

    const items = buttons.length
      ? buttons.map((b) => ({
          label: b.textContent.trim(),
          type: b.dataset.type === 'video' ? 'video' : 'image',
          video: b.dataset.video || '',
          poster: b.dataset.poster || b.dataset.src,
          src: b.dataset.src,
          srcset: b.dataset.srcset || '',
          alt: b.dataset.alt || '',
        }))
      : [{
          label: title,
          type: 'image',
          src: shot.getAttribute('src'),
          srcset: shot.getAttribute('srcset') || '',
          alt: shot.alt || '',
        }];

    const galleryObj = { title, items };
    let activeIndex = Math.max(0, buttons.findIndex((b) => b.getAttribute('aria-pressed') === 'true'));
    let hoverTimer = 0;

    function stopPreview(reset = true) {
      clearTimeout(hoverTimer);
      hoverTimer = 0;
      if (!previewVid) return;
      previewVid.pause();
      shotOpen.classList.remove('is-playing');
      if (reset) {
        if (barSpan) barSpan.style.width = '0%';
        if (durChip) durChip.textContent = 'DEMO · 0:16';
      }
    }

    function startPreview() {
      const current = items[activeIndex];
      if (!previewVid || current.type !== 'video' || !fine || reduce) return;
      if (!previewVid.getAttribute('src')) {
        previewVid.src = previewVid.dataset.src;
      }
      previewVid.muted = true;
      previewVid.play().then(() => {
        if (!shotOpen.matches(':hover') || viewer.open) { previewVid.pause(); return; }
        shotOpen.classList.add('is-playing');
      }).catch(() => {});
    }

    if (previewVid) {
      previewVid.addEventListener('timeupdate', () => {
        if (!shotOpen.classList.contains('is-playing') || !previewVid.duration) return;
        const pct = Math.min(100, (previewVid.currentTime / previewVid.duration) * 100);
        if (barSpan) barSpan.style.width = `${pct}%`;
        if (durChip) durChip.textContent = `PREVIEW · ${formatTime(previewVid.currentTime)}`;
      });

      shotOpen.addEventListener('pointerenter', () => {
        if (items[activeIndex].type !== 'video' || !fine || reduce) return;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(startPreview, 130);
      });
      shotOpen.addEventListener('pointerleave', () => stopPreview(true));
    }

    buttons.forEach((b, idx) => b.addEventListener('click', () => {
      stopPreview(true);
      activeIndex = idx;
      const item = items[idx];
      shot.src = item.src;
      shot.srcset = item.srcset;
      shot.alt = item.alt;
      shotOpen.dataset.mode = item.type === 'video' ? 'video' : 'screen';
      shotOpen.setAttribute('aria-label', item.type === 'video' ? `Play ${title} demo video or enlarge` : `Enlarge ${title} ${item.label} screenshot`);
      buttons.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    }));

    shotOpen.addEventListener('click', () => {
      const resumeAt = previewVid && shotOpen.classList.contains('is-playing') ? previewVid.currentTime : 0;
      stopPreview(true);
      openViewer(galleryObj, activeIndex, resumeAt);
    });
  });

  // Copy email
  const copy = document.getElementById('copy-email');
  const status = document.getElementById('copy-status');
  if (copy && status) {
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(copy.dataset.email);
        copy.textContent = 'Copied!';
        status.textContent = 'Email address copied';
      } catch {
        copy.textContent = 'Copy failed';
        status.textContent = 'Could not copy. Select the address to copy it.';
      }
      setTimeout(() => { copy.textContent = 'Copy Email'; }, 2000);
    });
  }

  // Local clock (Asia/Bangkok, GMT+7)
  const time = document.getElementById('bkk-time');
  if (time) {
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' });
    const tick = () => {
      const now = new Date();
      time.textContent = fmt.format(now);
      time.dateTime = now.toISOString();
    };
    tick();
    setInterval(tick, 15000);
  }
})();

// Scroll motion: hero readings count up, toolkit drop physics, sections rise in.
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ease = (k) => 1 - Math.pow(1 - k, 3);

  const countUp = (el) => {
    const m = el.textContent.match(/^(\d+(?:\.\d+)?)(.*)$/);
    if (!m || parseFloat(m[1]) === 0) return;
    const end = parseFloat(m[1]), dec = (m[1].split('.')[1] || '').length, rest = m[2], t0 = performance.now();
    el.style.minWidth = `${el.offsetWidth}px`;
    (function tick(now) {
      const k = Math.min(1, (now - t0) / 1100);
      el.textContent = (end * ease(k)).toFixed(dec) + rest;
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  };
  const counter = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { counter.unobserve(e.target); countUp(e.target); }
  }), { threshold: 0.5 });
  document.querySelectorAll('.g-num').forEach((n) => counter.observe(n));

  // Toolkit sticker drop physics
  const stage = document.getElementById('sticker-stage');
  if (stage) {
    const stickers = [...stage.querySelectorAll('.sticker')];
    stickers.forEach((tile, i) => {
      tile.style.transitionDelay = `${i * 45}ms`;
    });
    stage.classList.add('is-armed');
    const dropObserver = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      dropObserver.disconnect();
      stage.classList.add('is-dropped');
      setTimeout(() => {
        stickers.forEach((tile) => { tile.style.transitionDelay = '0ms'; });
      }, stickers.length * 45 + 600);
    }, { threshold: 0.2 });
    dropObserver.observe(stage);
  }

  // Gentle scroll reveal for editorial sections (never traps elements above viewport)
  const targets = [...document.querySelectorAll('.section-head-light, .fan-card, .work-header, .project-card, .pz > .kicker, .pz > h2, .pz > .lede, .circuit, .pz-grid > *, .toolkit-head, .about-card')];
  const markRevealed = (el) => {
    if (el.classList.contains('revealed')) return;
    el.classList.add('revealed');
    el.addEventListener('transitionend', () => el.style.removeProperty('--d'), { once: true });
  };
  const reveal = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    reveal.unobserve(e.target);
    markRevealed(e.target);
  }), { rootMargin: '0px 0px -4% 0px' });
  const flushVisibleOrPassed = () => {
    const cutoff = window.innerHeight * 0.98;
    targets.forEach((el) => {
      if (!el.classList.contains('revealed') && el.getBoundingClientRect().top < cutoff) {
        reveal.unobserve(el);
        markRevealed(el);
      }
    });
  };
  targets.forEach((el) => {
    const i = [...el.parentElement.children].indexOf(el);
    if (el.parentElement.matches('.fan-grid, .showcase-grid, .pz-grid, .about-grid')) {
      el.style.setProperty('--d', `${Math.min(i, 3) * 65}ms`);
    }
    el.classList.add('reveal');
    reveal.observe(el);
  });
  flushVisibleOrPassed();
  window.addEventListener('scroll', flushVisibleOrPassed, { passive: true });
  window.addEventListener('hashchange', () => setTimeout(flushVisibleOrPassed, 60));

  // Motion.dev-style zero-dependency scroll choreography (RAF-throttled)
  const progressBar = document.getElementById('scroll-progress');
  const heroBand = document.querySelector('.hero-band');
  const heroWatermark = document.querySelector('.hero-watermark');
  const heroPortrait = document.querySelector('.hero-portrait');
  const fanGrid = document.querySelector('.fan-grid');
  const darkBand = document.querySelector('.dark-band');
  let scrollRaf = 0;

  const updateScrollMotion = () => {
    scrollRaf = 0;
    const y = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, y / maxScroll));

    if (progressBar) {
      progressBar.style.transform = `scaleX(${p.toFixed(4)})`;
    }

    // Hero dual-speed parallax scrub (desktop + mobile safe)
    if (heroBand && y < heroBand.offsetHeight + 120) {
      const hp = Math.min(1, Math.max(0, y / Math.max(1, heroBand.offsetHeight)));
      if (heroWatermark) {
        heroWatermark.style.transform = `translate(-50%, calc(-50% + ${(y * 0.16).toFixed(1)}px)) scale(${(1 + hp * 0.045).toFixed(4)})`;
      }
      if (heroPortrait) {
        heroPortrait.style.transform = `translate3d(0, ${(y * 0.055).toFixed(1)}px, 0)`;
      }
    }

    // 4 Fanned capability cards unfold smoothly as section enters viewport (desktop)
    if (fanGrid && window.innerWidth > 1024) {
      const r = fanGrid.getBoundingClientRect();
      const fanP = Math.min(1, Math.max(0, (window.innerHeight - r.top) / (window.innerHeight * 0.62)));
      fanGrid.style.setProperty('--fan-p', fanP.toFixed(3));
    } else if (fanGrid) {
      fanGrid.style.setProperty('--fan-p', '1');
    }

    // Dark-band top corner radius unfolds smoothly into full-bleed dark viewport
    if (darkBand) {
      const r = darkBand.getBoundingClientRect();
      const baseRad = Math.min(44, Math.max(24, window.innerWidth * 0.035));
      const unfold = Math.min(1, Math.max(0, r.top / (window.innerHeight * 0.45)));
      darkBand.style.setProperty('--band-rad', `${(baseRad * unfold).toFixed(1)}px`);
    }
  };

  const scheduleScroll = () => {
    if (!scrollRaf) scrollRaf = requestAnimationFrame(updateScrollMotion);
  };
  updateScrollMotion();
  window.addEventListener('scroll', scheduleScroll, { passive: true });
  window.addEventListener('resize', scheduleScroll, { passive: true });

  // Liquid Glass 3D cursor tilt + specular spotlight (.dark-band cards) & Magnetic CTAs
  const fine = window.matchMedia('(pointer: fine) and (hover: hover)').matches;
  const viewerDialog = document.getElementById('viewer');
  if (fine) {
    document.querySelectorAll('.tilt').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        if (viewerDialog && viewerDialog.open) return;
        const r = el.getBoundingClientRect();
        const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
        el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
        el.style.transition = 'transform 110ms linear, border-color 240ms ease, box-shadow 260ms ease';
        el.style.transform = `perspective(1100px) rotateX(${((0.5 - py) * 4.4).toFixed(2)}deg) rotateY(${((px - 0.5) * 4.4).toFixed(2)}deg)`;
      });
      el.addEventListener('pointerleave', () => {
        el.style.transition = '';
        el.style.transform = '';
      });
    });

    // Subtle magnetic pull on primary CTA pills
    document.querySelectorAll('.nav-cta, .hero-actions .btn, .cta-actions .btn').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const dx = Math.max(-7, Math.min(7, (e.clientX - (r.left + r.width / 2)) * 0.16));
        const dy = Math.max(-5, Math.min(5, (e.clientY - (r.top + r.height / 2)) * 0.18));
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }
})();
