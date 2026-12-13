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
  const projectTiles = [...document.querySelectorAll('.project-tile')];

  function applyFilter(cat) {
    filterButtons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.filter === cat)));
    projectTiles.forEach((tile) => {
      const show = cat === 'all' || tile.dataset.category === cat;
      tile.hidden = !show;
      if (!show) {
        const vid = tile.querySelector('.preview-video');
        if (vid) vid.pause();
        tile.classList.remove('is-playing');
      }
    });
    const visibleTiles = projectTiles.filter((t) => !t.hidden);
    projectTiles.forEach((t) => t.classList.toggle('is-solo-visible', visibleTiles.length === 1 && !t.hidden));
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => applyFilter(btn.dataset.filter));
  });

  // Case-study data (synced with Dec 12-13, 2026 READMEs and PRODUCT.md)
  const PROJECTS = [
    {
      id: 'morplan',
      kicker: 'Flagship · Solo · Nov–Dec 2026',
      title: 'MorPlan',
      tagline: 'Timetable planner, curriculum tracker, and cited Thai regulation Q&A for any university in Thailand.',
      readings: [
        { value: '90.3%', label: 'of 145 answerable Thai rule questions find the right page in the top 5' },
        { value: '78.8%', label: 'right call between answering and "not found" on a held\u2011out split' },
      ],
      bullets: [
        'Drag courses onto the week grid or place from the keyboard; flags class, midterm, final, and duplicate clashes at once, compares plans A\u2013E side by side, and exports .ics or PNG.',
        'Covers 77 TCAS universities and 859 faculties for degree\u2011audit tracking, and parses pasted registration tables in the browser without asking for passwords.',
        'Regulation Q&A cites document title and page using BM25 (~1 ms/query, 97.9% R@10) after hybrid search exceeded Vercel function limits; isolated morplan.* Postgres schema with RLS, nonce CSP, SSRF .ac.th/.edu guard, and PDPA erasure.',
        'Static landing/about routes serve from Vercel Edge with client session sync, a 5 s DB pool timeout, and offline CMU corpus fallback if the DB stalls.',
      ],
      tags: ['Next.js 16', 'TypeScript', 'Tailwind 4', 'dnd-kit', 'Supabase (morplan.*)', 'Drizzle', 'Vitest + fast-check', 'Playwright'],
      status: 'live, no real users yet. Scanned regulation PDFs can misread Thai digits under OCR, so every answer links straight to the original PDF page.',
      links: [
        { label: 'Open morplan.vercel.app', href: 'https://morplan.vercel.app', primary: true },
        { label: 'Source on GitHub', href: 'https://github.com/Vector033/MorPlan' },
      ],
      media: [
        { label: 'Demo · 0:16', type: 'video', video: 'video/morplan-showcase.mp4', poster: 'img/morplan-planner-1600.webp', alt: 'MorPlan interactive demo: drag-and-drop course scheduling, clash detection, Thai rule Q&A, and curriculum setup.' },
        { label: 'Planner', src: 'img/morplan-planner-1600.webp', alt: 'MorPlan week grid with 4 courses and 12 credits; 2 clashes are marked in red and an alert names the overlapping courses.' },
        { label: 'Drag', src: 'img/morplan-drag-1600.webp', alt: 'Dragging a course in MorPlan: every section shows as a slot on the grid, and conflicting slots appear in red.' },
        { label: 'Compare', src: 'img/morplan-compare-1600.webp', alt: 'MorPlan comparing plans A and B side by side by credits, clashes, free days, and earliest/latest class.' },
        { label: 'Import', src: 'img/morplan-import-1600.webp', alt: 'MorPlan import: a course table pasted as text and parsed in the browser into courses, sections, and times.' },
        { label: 'Rule Q&A', src: 'img/morplan-ask-1600.webp', alt: 'MorPlan answering a question about CMU regulations in Thai, citing the document title and page.' },
        { label: 'Curriculum', src: 'img/morplan-curriculum-1600.webp', alt: 'MorPlan curriculum setup: pick university, faculty, major, and entry year from TCAS lists.' },
      ],
    },
    {
      id: 'pingkhana',
      kicker: 'Flagship · Solo · Web + LINE · Nov–Dec 2026',
      title: 'PingKhana',
      tagline: 'Collects Thai university scholarships, co\u2011op calls, and job posts with closing\u2011date reminders on web and LINE.',
      readings: [
        { value: '94.1%', label: 'closing dates read right on 34 real held\u2011out passages, first blind run' },
        { value: '611', label: 'announcements collected across 13 public sources (22 Nov eval run)' },
      ],
      bullets: [
        'FastAPI collector polls 13 CMU and education sites hourly, obeys robots.txt, retries on 5xx/429, deduplicates cross\u2011posts, and accepts SSRF\u2011checked community source links.',
        'Gemini extracts Thai summaries and dates from text, posters, and PDFs with an offline rule fallback; on the blind held\u2011out set, rules beat Gemini 94.1% to 91.2%.',
        'Migrated from Neon to Supabase Postgres (ap-southeast-1, Session Pooler :5432, RLS) with Vercel Blob snapshot fallback + revalidateTag so public feeds survive DB outages.',
        'Singapore\u2011pinned CDN caching, Vercel Edge Firewall + robots.ts blocking 16 AI crawlers, and 3\u2011day / 1\u2011day LINE OA (@524osura) reminders inside the 300\u2011push free quota.',
      ],
      tags: ['Python 3.12', 'FastAPI', 'SQLAlchemy 2', 'Supabase (Postgres)', 'Vercel Blob', 'Next.js 16', 'LINE LIFF', 'Gemini', 'pytest'],
      status: 'live, not opened to real users yet.',
      links: [
        { label: 'Open pingkhana.vercel.app', href: 'https://pingkhana.vercel.app', primary: true },
        { label: 'Source on GitHub', href: 'https://github.com/Vector033/PingKhana' },
      ],
      media: [
        { label: 'Demo · 0:16', type: 'video', video: 'video/pingkhana-showcase.mp4', poster: 'img/pingkhana-home-1280.webp', alt: 'PingKhana interactive demo: dark mode toggle, tag filtering, announcement poster drawer, and LINE QR reminder.' },
        { label: 'Home', src: 'img/pingkhana-home-1280.webp', alt: 'PingKhana home page: open scholarships, co-op calls, and jobs with live countdown on the soonest deadline.' },
        { label: 'Drawer', src: 'img/pingkhana-drawer-1280.webp', alt: 'PingKhana quick-preview drawer in dark mode with Thai summary, poster, Google Calendar / .ics, and LINE reminder.' },
        { label: 'Grid Dark', src: 'img/pingkhana-dark-1280.webp', alt: 'PingKhana poster grid in dark mode with 2-row filter bar and urgent count badge.' },
        { label: 'Teacher News', src: 'img/pingkhana-teacher-1280.webp', alt: 'PingKhana news zone filtered to the teacher and education pack.' },
        { label: 'Add Source', src: 'img/pingkhana-addsource-1280.webp', alt: 'PingKhana community source submission form with SSRF URL checks.' },
        { label: 'LINE Bot', src: 'img/pingkhana-line-1280.webp', alt: 'PingKhana LINE Official Account replying with a carousel of open announcements and reminder buttons.' },
      ],
    },
    {
      id: 'proofmycv',
      kicker: 'Solo · Applied AI · Nov–Dec 2026',
      title: 'ProofMyCV',
      tagline: 'Tailors a r\u00e9sum\u00e9 to each job posting without inventing facts. Formerly FactFit.',
      readings: [
        { value: '164/172', label: 'made\u2011up claims blocked on a blind held\u2011out set' },
        { value: '24/30', label: 'honest bullets accepted on the same set' },
      ],
      bullets: [
        'Deterministic code guard blocks any draft bullet whose numbers, units, or tools cannot be traced to your cited facts, with 1\u2011click revert and A4 ATS PDF export.',
        'Imports .docx/.pdf r\u00e9sum\u00e9s in memory or reads job postings from text, SSRF\u2011checked links, or poster photos; Gemini reached 82.8% required\u2011skill recall vs 70.5% rule\u2011based.',
        'Static public landing and /privacy pages on Vercel Edge, cookie\u2011gated session proxy, cached /api/health, and daily keepalive cron.',
        'Isolated factfit schema with Postgres RLS, strict CSP/HSTS headers, <untrusted_*> prompt delimiters, HMAC rate limits, and self\u2011serve PDPA data export and erasure.',
      ],
      tags: ['Next.js 16', 'TypeScript', 'Supabase', 'Drizzle', 'Gemini', 'React PDF', 'Vitest'],
      status: 'live with a shared fictional demo account ("Try Live Demo"). Every eval case is fictional; I use it for my own applications.',
      links: [
        { label: 'Open proofmycv.vercel.app', href: 'https://proofmycv.vercel.app', primary: true },
        { label: 'Source on GitHub', href: 'https://github.com/Vector033/ProofMyCV' },
      ],
      media: [
        { label: 'Demo · 0:16', type: 'video', video: 'video/proofmycv-showcase.mp4', poster: 'img/proofmycv-landing-1280.webp', alt: 'ProofMyCV interactive demo: adding a verified fact, guard blocking an unsupported claim, reverting, and previewing the resume.' },
        { label: 'Landing', src: 'img/proofmycv-landing-1280.webp', alt: 'ProofMyCV landing page comparing an unchecked AI draft against a traceable bullet backed by the Fact Bank.' },
        { label: 'Bullet Studio', src: 'img/proofmycv-studio-1280.webp', alt: 'ProofMyCV bullet studio showing traceable bullets vs a blocked draft claiming unverified tools or metrics.' },
        { label: 'Fit Score', src: 'img/proofmycv-application-1280.webp', alt: 'ProofMyCV application view mapping weighted required and preferred job skills against verified facts.' },
        { label: 'Fact Bank', src: 'img/proofmycv-factbank-1280.webp', alt: 'ProofMyCV fact bank listing concrete projects, numbers, and tools.' },
        { label: 'Guard Sandbox', src: 'img/proofmycv-guard-1280.webp', alt: 'ProofMyCV live guard sandbox blocking a draft mentioning MongoDB when it is absent from cited facts.' },
        { label: 'ATS Preview', src: 'img/proofmycv-preview-1280.webp', alt: 'ProofMyCV single-column A4 resume preview modal with Education-first toggle.' },
      ],
    },
    {
      id: 'harnkan',
      kicker: 'Solo · FinTech & PWA · Nov–Dec 2026',
      title: 'HarnKan',
      tagline: 'Splits trip costs in real time, settles with the fewest transfers, and checks Thai bank slips.',
      readings: [
        { value: '92%', label: 'of 60 synthetic slips ticked as paid automatically' },
        { value: '0', label: 'wrong auto\u2011ticks on the same 60 slips' },
      ],
      bullets: [
        'Exact satang math and subset\u2011DP settlement minimize transfer count (verified against brute force), paired with pre\u2011filled EMVCo PromptPay QR and 1\u2011tap receiver confirmation.',
        'Client\u2011only interactive /demo sandbox (zero DB, zero Auth) lets anyone test trip splitting immediately; backed by 152 unit tests plus a DB RLS and PDPA test suite.',
        'Offline PWA queue in IndexedDB with side\u2011by\u2011side edit conflict resolution and Supabase Realtime sync across phones.',
        'Edge CSP + nonce proxy, single\u2011use jti HMAC slip\u2011claim tokens, salted slip ref hashes (images stay in RAM only), 3\u2011layer keepalive, and PDPA erasure preserving trip_bans and rate limits.',
      ],
      tags: ['Next.js 16', 'Supabase Realtime + RLS', 'PWA', 'IndexedDB', 'Vitest', 'Playwright'],
      status: 'live and installable, with a client-only /demo sandbox. Not used on a real trip yet.',
      links: [
        { label: 'Open harnkan-ten.vercel.app', href: 'https://harnkan-ten.vercel.app', primary: true },
        { label: 'Try /demo', href: 'https://harnkan-ten.vercel.app/demo' },
        { label: 'Source on GitHub', href: 'https://github.com/Vector033/HarnKan' },
      ],
      media: [
        { label: 'Demo · 0:16', type: 'video', video: 'video/harnkan-showcase.mp4', poster: 'img/harnkan-desktop-1280.webp', alt: 'HarnKan interactive demo: adding an expense, collapsing pairwise debts, reading a transfer slip, and PromptPay QR.' },
        { label: 'Desktop', src: 'img/harnkan-desktop-1280.webp', alt: 'HarnKan split desktop layout: expense list on the left and fewest-transfer settlement on the right.' },
        { label: '/demo Sandbox', src: 'img/harnkan-demo-1280.webp', alt: 'HarnKan client-only /demo sandbox running offline in the browser with sample Chiang Mai trip expenses.' },
        { label: 'PromptPay QR', src: 'img/harnkan-qr-1280.webp', alt: 'HarnKan mobile PromptPay QR code pre-filled with 220 baht.' },
        { label: 'Slip Check', src: 'img/harnkan-slip-1280.webp', alt: 'HarnKan transfer slip verification matching amount, time, and payee before receiver confirmation.' },
        { label: 'Conflict', src: 'img/harnkan-conflict-1280.webp', alt: 'HarnKan versioned edit conflict picker showing two simultaneous edits side by side.' },
      ],
    },
    {
      id: 'slipjot',
      kicker: 'Solo · OCR & FinTech · Nov–Dec 2026',
      title: 'SlipJot',
      tagline: 'Reads Thai bank transfer slips with on\u2011device OCR or Gemini and logs expenses into the right category.',
      readings: [
        { value: '93%', label: 'of held\u2011out synthetic slips fully correct with on\u2011device OCR' },
        { value: '0%', label: 'silent errors: unsure slips go to a review queue' },
      ],
      bullets: [
        'On\u2011device Thai OCR (~0.75 s) or Gemini Vision reads slips and routes uncertain fields to a split review queue; learned payee rules handled 96.6% of 381 synthetic slips (only 13 needed an LLM).',
        '4\u2011layer duplicate check (SHA\u2011256, QR/ref, dHash, same\u2011minute collision), 31\u2011day spending & category charts, budget pace alerts, and UTF\u20118 BOM CSV export.',
        'Static public landing and /privacy routes, CDN\u2011cached /api/health (4 s DB timeout), weekly keepalive cron resetting a 90\u2011day demo dataset, and 1\u2011click demo login.',
        'Isolated slipjot schema on shared Supabase with RLS, per\u2011request nonce CSP, EXIF stripping, and immediate slip image deletion on confirm (PDPA).',
      ],
      tags: ['Next.js 16', 'Supabase (slipjot)', 'Drizzle', 'tesseract.js', 'Gemini', 'Recharts', 'Playwright'],
      status: 'live with a 1-click rolling 90-day demo account. Every accuracy number comes from fictional synthetic slips.',
      links: [
        { label: 'Open slipjot.vercel.app', href: 'https://slipjot.vercel.app', primary: true },
        { label: 'Source on GitHub', href: 'https://github.com/Vector033/SlipJot' },
      ],
      media: [
        { label: 'Demo · 0:16', type: 'video', video: 'video/slipjot-showcase.mp4', poster: 'img/slipjot-desktop-1280.webp', alt: 'SlipJot interactive demo: uploading a bank slip, reviewing an unsure item, monthly spending dashboard, and instant search.' },
        { label: 'Desktop', src: 'img/slipjot-desktop-1280.webp', alt: 'SlipJot desktop dashboard with monthly total, daily bar chart, category donut, and top payees.' },
        { label: 'Mobile Home', src: 'img/slipjot-landing-1280.webp', alt: 'SlipJot mobile landing page showing slip-to-expense preview and bank accuracy benchmarks.' },
        { label: 'Dashboard', src: 'img/slipjot-dashboard-1280.webp', alt: 'SlipJot mobile spending dashboard for one month.' },
        { label: 'Review Queue', src: 'img/slipjot-review-1280.webp', alt: 'SlipJot review queue highlighting an uncertain OCR field for confirmation before deleting the slip image.' },
        { label: 'Expenses', src: 'img/slipjot-expenses-1280.webp', alt: 'SlipJot mobile expense list grouped by day with category badges.' },
      ],
    },
    {
      id: 'bmiprint',
      kicker: 'Side project · built for a teacher · Nov 2026',
      title: 'BMI Print',
      tagline: 'Fitness report slips for a school, printed from the sheet teachers already keep.',
      intro: 'A PE teacher at Sacred Heart College Chiang Mai asked for it to replace copying test results onto slips by hand. Teachers there now use it to print the slips for their classes.',
      bullets: [
        'Paste one Google Sheets link, or drop an Excel file, and pick any class tab from a list.',
        'Works out BMI and scores each fitness test 1 to 5 against the ThaiHealth (\u0e2a\u0e2a\u0e2a.) benchmark.',
        'Prints two A5 slips per A4 sheet with a cut line, so it uses half the paper.',
        'Student data stays in the browser. A blank template is there to download instead of sharing a filled one.',
      ],
      tags: ['HTML + JavaScript', 'SheetJS', 'jsPDF', 'Vercel function'],
      status: 'used by PE teachers at Sacred Heart College Chiang Mai.',
      links: [
        { label: 'Open bmiprint.vercel.app', href: 'https://bmiprint.vercel.app', primary: true },
        { label: 'Source on GitHub', href: 'https://github.com/Vector033/BMI_print' },
      ],
      media: [
        { label: 'App Preview', src: 'img/bmiprint-app-1280.webp', alt: 'BMI Print with a sample class loaded: class list on the left and an A5 report slip on the right with weight, height, BMI, and ThaiHealth scores. Student names are placeholders.' },
      ],
    },
  ];

  const PROJECT_MAP = new Map(PROJECTS.map((p) => [p.id, p]));
  const ALIASES = { factfit: 'proofmycv' };

  // Liquid Glass Split-Pane Case-Study Modal (<dialog id="case-modal">)
  const modal = document.getElementById('case-modal');
  const caseBody = document.getElementById('case-body');
  const caseKicker = document.getElementById('case-kicker');
  const caseTitle = document.getElementById('case-title');
  const caseIndex = document.getElementById('case-index');
  const casePrev = document.getElementById('case-prev');
  const caseNext = document.getElementById('case-next');
  const caseImg = document.getElementById('case-img');
  const caseVid = document.getElementById('case-video');
  const caseZoom = document.getElementById('case-zoom');
  const caseCap = document.getElementById('case-cap');
  const caseMediaPills = document.getElementById('case-media-pills');
  const caseDetail = document.getElementById('case-detail');
  const caseTagline = document.getElementById('case-tagline');
  const caseReadings = document.getElementById('case-readings');
  const caseIntro = document.getElementById('case-intro');
  const caseBullets = document.getElementById('case-bullets');
  const caseTags = document.getElementById('case-tags');
  const caseStatus = document.getElementById('case-status');
  const caseLinks = document.getElementById('case-links');

  const extSvg = '<svg class="ext" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 9l6-6M4 3h5v5"/></svg>';
  let activeProjectIdx = 0;
  let activeMediaIdx = 0;
  let mediaToken = 0;
  let lastTriggerEl = null;

  function setZoom(on) {
    if (!caseBody || !caseZoom) return;
    caseBody.classList.toggle('is-zoomed', on);
    caseZoom.setAttribute('aria-pressed', String(on));
  }

  function renderCaseMedia(idx, startAt = 0) {
    const project = PROJECTS[activeProjectIdx];
    if (!project) return;
    const token = ++mediaToken;
    const items = project.media;
    activeMediaIdx = ((idx % items.length) + items.length) % items.length;
    const item = items[activeMediaIdx];

    caseCap.textContent = item.alt || '';
    [...caseMediaPills.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === activeMediaIdx)));

    if (item.type === 'video') {
      setZoom(false);
      caseZoom.hidden = true;
      caseImg.hidden = true;
      caseVid.hidden = false;
      caseVid.poster = item.poster || '';
      if (caseVid.getAttribute('src') !== item.video) {
        caseVid.src = item.video;
      }
      caseVid.muted = false;
      const seekAndPlay = () => {
        if (token !== mediaToken || !modal.open || caseVid.hidden) return;
        if (startAt > 0.25 && Number.isFinite(caseVid.duration) && startAt < caseVid.duration - 0.5) {
          caseVid.currentTime = startAt;
        } else if (startAt === 0) {
          caseVid.currentTime = 0;
        }
        caseVid.play().catch(() => {
          if (token !== mediaToken || !modal.open || caseVid.hidden) return;
          caseVid.muted = true;
          caseVid.play().catch(() => {});
        });
      };
      if (caseVid.readyState >= 1) seekAndPlay();
      else caseVid.addEventListener('loadedmetadata', seekAndPlay, { once: true });
    } else {
      caseVid.pause();
      caseVid.hidden = true;
      caseImg.hidden = false;
      caseZoom.hidden = false;
      caseImg.src = item.src;
      caseImg.alt = item.alt || project.title;
    }
  }

  function renderCaseProject(projectIdx, startAt = 0, dir = 0) {
    activeProjectIdx = ((projectIdx % PROJECTS.length) + PROJECTS.length) % PROJECTS.length;
    const p = PROJECTS[activeProjectIdx];
    setZoom(false);

    if (dir !== 0 && !reduce) {
      caseBody.classList.remove('is-slide-next', 'is-slide-prev');
      void caseBody.offsetWidth;
      caseBody.classList.add(dir > 0 ? 'is-slide-next' : 'is-slide-prev');
    }

    caseKicker.textContent = p.kicker;
    caseTitle.textContent = p.title;
    caseIndex.textContent = `${activeProjectIdx + 1} / ${PROJECTS.length}`;
    caseTagline.textContent = p.tagline;

    if (p.readings && p.readings.length) {
      caseReadings.hidden = false;
      caseReadings.replaceChildren(...p.readings.map((r) => {
        const div = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = r.label;
        dd.textContent = r.value;
        div.append(dt, dd);
        return div;
      }));
    } else {
      caseReadings.hidden = true;
      caseReadings.replaceChildren();
    }

    if (p.intro) {
      caseIntro.hidden = false;
      caseIntro.textContent = p.intro;
    } else {
      caseIntro.hidden = true;
      caseIntro.textContent = '';
    }

    caseBullets.replaceChildren(...p.bullets.map((text) => {
      const li = document.createElement('li');
      li.textContent = text;
      return li;
    }));

    caseTags.replaceChildren(...p.tags.map((tag) => {
      const li = document.createElement('li');
      li.textContent = tag;
      return li;
    }));

    caseStatus.innerHTML = '';
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.setAttribute('aria-hidden', 'true');
    const span = document.createElement('span');
    const strong = document.createElement('strong');
    strong.textContent = 'Status: ';
    span.append(strong, document.createTextNode(p.status));
    caseStatus.append(dot, span);

    caseLinks.replaceChildren(...p.links.map((lk) => {
      const a = document.createElement('a');
      a.className = lk.primary ? 'btn btn-pink small' : 'btn btn-dark-ghost small';
      a.href = lk.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = lk.label;
      a.insertAdjacentHTML('beforeend', extSvg);
      return a;
    }));

    caseMediaPills.replaceChildren();
    if (p.media.length > 1) {
      caseMediaPills.hidden = false;
      p.media.forEach((m, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = m.label;
        btn.setAttribute('aria-pressed', String(i === 0));
        btn.addEventListener('click', () => renderCaseMedia(i));
        caseMediaPills.appendChild(btn);
      });
    } else {
      caseMediaPills.hidden = true;
    }

    if (caseDetail) caseDetail.scrollTop = 0;
    renderCaseMedia(0, startAt);
  }

  function openCaseModal(rawId, triggerEl = null, startAt = 0) {
    const id = ALIASES[rawId] || rawId;
    const idx = PROJECTS.findIndex((p) => p.id === id);
    if (idx === -1 || !modal) return;
    lastTriggerEl = triggerEl || document.activeElement;
    renderCaseProject(idx, startAt, 0);
    if (!modal.open) modal.showModal();
  }

  if (modal) {
    casePrev.addEventListener('click', () => renderCaseProject(activeProjectIdx - 1, 0, -1));
    caseNext.addEventListener('click', () => renderCaseProject(activeProjectIdx + 1, 0, 1));
    if (caseZoom) {
      caseZoom.addEventListener('click', () => {
        if (!caseImg.hidden) setZoom(!caseBody.classList.contains('is-zoomed'));
      });
    }
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.close();
    });
    modal.addEventListener('close', () => {
      mediaToken++;
      caseVid.pause();
      setZoom(false);
      if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
        lastTriggerEl.focus({ preventScroll: true });
      }
      lastTriggerEl = null;
    });
    document.addEventListener('keydown', (e) => {
      if (!modal.open || document.activeElement === caseVid) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); renderCaseProject(activeProjectIdx - 1, 0, -1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); renderCaseProject(activeProjectIdx + 1, 0, 1); }
    });
  }

  // Tile hover video previews + click to open Case-Study Modal
  const formatTime = (s) => `0:${String(Math.min(59, Math.max(0, Math.floor(s)))).padStart(2, '0')}`;

  projectTiles.forEach((tile) => {
    const trigger = tile.querySelector('.tile-trigger');
    const previewVid = tile.querySelector('.preview-video');
    const durChip = tile.querySelector('.tile-dur');
    const barSpan = tile.querySelector('.tile-progress span');
    const projectId = tile.dataset.project;
    let hoverTimer = 0;

    function stopPreview(reset = true) {
      clearTimeout(hoverTimer);
      hoverTimer = 0;
      if (!previewVid) return;
      previewVid.pause();
      tile.classList.remove('is-playing');
      if (reset) {
        if (barSpan) barSpan.style.width = '0%';
        if (durChip) durChip.textContent = 'DEMO · 0:16';
      }
    }

    function startPreview() {
      if (!previewVid || !fine || reduce || (modal && modal.open)) return;
      if (!previewVid.getAttribute('src')) {
        previewVid.src = previewVid.dataset.src;
      }
      previewVid.muted = true;
      previewVid.play().then(() => {
        if (!tile.matches(':hover') || (modal && modal.open)) { previewVid.pause(); return; }
        tile.classList.add('is-playing');
      }).catch(() => {});
    }

    if (previewVid) {
      previewVid.addEventListener('timeupdate', () => {
        if (!tile.classList.contains('is-playing') || !previewVid.duration) return;
        const pct = Math.min(100, (previewVid.currentTime / previewVid.duration) * 100);
        if (barSpan) barSpan.style.width = `${pct}%`;
        if (durChip) durChip.textContent = `PREVIEW · ${formatTime(previewVid.currentTime)}`;
      });

      tile.addEventListener('pointerenter', () => {
        if (!fine || reduce) return;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(startPreview, 130);
      });
      tile.addEventListener('pointerleave', () => stopPreview(true));
    }

    if (trigger) {
      trigger.addEventListener('click', () => {
        const resumeAt = previewVid && tile.classList.contains('is-playing') ? previewVid.currentTime : 0;
        stopPreview(true);
        openCaseModal(projectId, trigger, resumeAt);
      });
    }
  });

  // Hero proof chips open matching solo case-study modal directly (Project Z keeps #project-z anchor)
  document.querySelectorAll('.proof-chip[data-project]').forEach((chip) => {
    chip.addEventListener('click', (e) => {
      e.preventDefault();
      openCaseModal(chip.dataset.project, chip, 0);
    });
  });

  // Deep-link support (?project=morplan)
  const initialParam = new URLSearchParams(window.location.search).get('project');
  if (initialParam && PROJECT_MAP.has(ALIASES[initialParam] || initialParam)) {
    openCaseModal(initialParam, null, 0);
  }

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
    if (el.parentElement.matches('.fan-grid, .studio-grid, .pz-grid, .about-grid')) {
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
  const caseDialog = document.getElementById('case-modal');
  if (fine) {
    document.querySelectorAll('.tilt').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        if (caseDialog && caseDialog.open) return;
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
