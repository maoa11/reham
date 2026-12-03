/* Reham Studios — app.js */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const D = window.SITE || { cats: [], clients: [] };
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  let lang = 'ar';
  try { lang = localStorage.getItem('rs-lang') || 'ar'; } catch (e) {}
  const t = (o, k) => (lang === 'en' ? o[k + 'En'] || o[k] : o[k]);
  const body = document.body;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) scrollTo(0, 0);

  /* ---------- DATA HELPERS ---------- */
  const withCat = c => c.items.map(i => ({ ...i, cat: c }));
  function interleaved(filter = () => true) {
    const pools = D.cats.filter(c => c.items.length && filter(c)).map(withCat);
    const out = []; let k = 0;
    while (pools.some(p => p.length)) { const p = pools[k % pools.length]; if (p.length) out.push(p.shift()); k++; }
    return out;
  }
  const RING_ITEMS = interleaved(c => c.id !== 'design').slice(0, 16);
  const ARC_ITEMS = (() => {
    const all = interleaved(c => c.id !== 'design' && c.id !== 'content');
    const tall = all.filter(i => i.t === 'img' && i.h > i.w * 1.05);
    const rest = all.filter(i => !tall.includes(i) && i.t === 'img');
    return tall.concat(rest).slice(0, 18);
  })();
  const imgOf = i => i.t === 'vid' ? i.poster : i.thumb;

  /* ================= LIGHTBOX ================= */
  const lb = $('#lb'), stage = $('#lbStage');
  let lbList = [], li = 0;
  function show(i) {
    li = (i + lbList.length) % lbList.length;
    const it = lbList[li];
    stage.innerHTML = it.t === 'vid'
      ? `<video src="${it.src}" poster="${it.poster}" controls autoplay playsinline></video>`
      : `<img src="${it.src}" alt="${t(it.cat, 'name')}">`;
    $('#lbCat').textContent = t(it.cat, 'name');
    $('#lbCount').textContent = `${li + 1} / ${lbList.length}`;
    const nx = lbList[(li + 1) % lbList.length]; if (nx && nx.t === 'img') { const p = new Image(); p.src = nx.src; }
  }
  function openLB(list, i) { lbList = list; lb.hidden = false; body.classList.add('lb-open'); requestAnimationFrame(() => lb.classList.add('open')); show(i); }
  function closeLB() { lb.classList.remove('open'); body.classList.remove('lb-open'); setTimeout(() => { lb.hidden = true; stage.innerHTML = ''; }, 300); }
  const rtl = () => document.documentElement.dir === 'rtl';
  $('#lbClose').addEventListener('click', closeLB);
  $('#lbNext').addEventListener('click', () => show(li + 1));
  $('#lbPrev').addEventListener('click', () => show(li - 1));
  lb.addEventListener('click', e => { if (e.target === lb || e.target === stage) closeLB(); });
  addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') closeLB();
    if (e.key === 'ArrowLeft') show(li + (rtl() ? 1 : -1));
    if (e.key === 'ArrowRight') show(li + (rtl() ? -1 : 1));
  });
  let sx = 0;
  lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(li + (((dx < 0) !== rtl()) ? 1 : -1)); });

  /* ================= DRAG HELPER ================= */
  function draggable(el, onMove, onEnd) {
    let down = false, x0 = 0, moved = false, lastDrag = 0, lx = 0, lt = 0, vel = 0;
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0 || body.classList.contains('intro')) return;
      down = true; moved = false; x0 = lx = e.clientX; lt = performance.now(); vel = 0; onMove(0, true);
    });
    addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - x0, now = performance.now();
      if (Math.abs(dx) > 5 && !moved) { moved = true; el.classList.add('dragging'); }
      if (now > lt) { vel = vel * .6 + ((e.clientX - lx) / (now - lt)) * .4; lx = e.clientX; lt = now; }
      if (moved) onMove(dx, false);
    }, { passive: true });
    const end = () => { if (!down) return; down = false; el.classList.remove('dragging'); if (moved) lastDrag = performance.now(); onEnd && onEnd(performance.now() - lt < 80 ? vel : 0); };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    el.addEventListener('click', e => { if (performance.now() - lastDrag < 80) { e.preventDefault(); e.stopPropagation(); } }, true);
    return () => down;
  }

  /* ================= HERO RING ================= */
  const ring = $('#ring'), lens = $('#ringLens'), center = $('#ringCenter');
  const N = RING_ITEMS.length;
  const cards = RING_ITEMS.map((it, i) => {
    const a = document.createElement('a');
    a.className = 'rc'; a.href = '#'; a.setAttribute('aria-label', t(it.cat, 'name'));
    a.innerHTML = `<div class="rc__tilt"><span class="rc__frame"></span><div class="rc__face">
      <img src="${imgOf(it)}" alt="" decoding="async">
      <span class="rc__chip"><i></i>No. ${String(i + 1).padStart(2, '0')}</span>
      <span class="rc__bar"><b></b><span>↗</span></span></div></div>`;
    a.addEventListener('click', e => { e.preventDefault(); openLB(RING_ITEMS, i); });
    const tilt = a.firstElementChild;
    const tl = { rx: 0, ry: 0, z: 0 };
    if (FINE) {
      a.addEventListener('pointermove', e => {
        const r = a.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        tilt.style.transform = `translateZ(40px) rotateX(${-18 * y}deg) rotateY(${22 * x}deg)`;
      });
      a.addEventListener('pointerleave', () => { tilt.style.transform = ''; });
    }
    center.appendChild(a);
    return { el: a, it, tl };
  });
  function labelRing() { cards.forEach(c => { c.el.querySelector('.rc__bar b').textContent = t(c.it.cat, 'name'); }); }

  let G = {};
  function geom() {
    const W = innerWidth, H = $('#hero').offsetHeight || innerHeight;
    const mob = W < 700;
    const R = mob ? W * .82 : Math.max(W * .68, 250);
    const P = mob ? R * 1.05 : R * .82;
    const cardH = mob ? clamp(W * .25, 84, 130) : clamp(W * .125, 105, 200);
    // final ring height = across her head, so the cards pass behind her
    let finalTop = 34;
    const cut = $('#cutImg');
    if (cut && cut.offsetHeight) {
      const r = cut.getBoundingClientRect(), hr = $('#hero').getBoundingClientRect();
      finalTop = clamp((r.top - hr.top + r.height * (mob ? .2 : .19)) / H * 100, 16, 60);
    }
    G = { W, H, R, P, cardH, cardW: cardH * 1.6, finalTop };
    cards.forEach(c => { c.el.style.width = G.cardW + 'px'; c.el.style.height = G.cardH + 'px'; c.el.style.left = -G.cardW / 2 + 'px'; c.el.style.top = -G.cardH / 2 + 'px'; });
  }
  geom();
  let rzT = 0; addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { geom(); arcGeom(); }, 120); });
  $('#cutImg').addEventListener('load', geom);

  let m = 0, g = 0, E = 1, f = 0, ex = 0, introDone = false, hoverCard = false, heroOn = true;
  ring.addEventListener('pointerover', e => { hoverCard = !!e.target.closest('.rc'); });
  ring.addEventListener('pointerleave', () => { hoverCard = false; });
  let m0 = 0;
  let mv = 0, amv = 0;
  const ringDown = draggable(ring, (dx, start) => { if (start) { m0 = m; mv = 0; } else m = m0 - dx * .16; }, v => { mv = clamp(-v * .16 * 16.67, -9, 9); });
  let lastSY = scrollY;
  addEventListener('scroll', () => { if (introDone && heroOn) m += (scrollY - lastSY) * .12; lastSY = scrollY; }, { passive: true });
  new IntersectionObserver(([e]) => { heroOn = e.isIntersecting; }).observe($('#hero'));

  function placeRing() {
    const e = ex;
    const radius = G.R * (.42 + .58 * e);
    const tilt = -20 * (1 - e), roll = -14 * (1 - e);
    const topPct = 46 + (G.finalTop - 46) * e;
    const sc = .62 + .38 * e;
    lens.style.perspective = G.P + 'px';
    lens.style.perspectiveOrigin = `50% ${topPct}%`;
    center.style.top = topPct + '%';
    center.style.transform = `translateX(${Math.sin(roll * Math.PI / 180) * 120}px) rotateZ(${roll}deg) rotateX(${tilt}deg)`;
    const ct = Math.cos(tilt * Math.PI / 180);
    for (let i = 0; i < N; i++) {
      const c = cards[i];
      let th = ((((360 * i / N + g + 180) % 360) + 360) % 360) - 180;
      const a = (th + 180) / 360;
      const fi = clamp((f - .7 * a) / .3, 0, 1);
      const s = 1 - Math.pow(1 - fi, 3);
      const yaw = -180 + (th + 180) * s;
      const rr = radius - (1 - s) * a * 24;
      const z = -Math.cos(yaw * Math.PI / 180) * rr;
      let op = Math.min(1, 2.5 * fi);
      if (z * ct >= G.P - 70) op = 0;
      if (introDone) op *= clamp((100 - Math.abs(yaw)) / 18, 0, 1);
      c.el.style.opacity = op.toFixed(3);
      c.el.style.visibility = op <= 0.01 ? 'hidden' : 'visible';
      if (op > 0.01) c.el.style.transform = `rotateY(${yaw.toFixed(2)}deg) translateZ(${(-rr).toFixed(1)}px) scale(${sc})`;
    }
  }

  /* ================= ARC (curved gallery) ================= */
  const arc = $('#arc'), arcCenter = $('#arcCenter'), arcLens = $('.arc__lens');
  const AN = ARC_ITEMS.length;
  const acs = ARC_ITEMS.map((it, i) => {
    const d = document.createElement('div'); d.className = 'ac';
    d.innerHTML = `<img data-src="${it.thumb}" alt="" decoding="async">`;
    d.addEventListener('click', () => openLB(ARC_ITEMS, i));
    arcCenter.appendChild(d); return d;
  });
  let A = {}, am = 0, ag = 0, aE = 1, arcOn = false, aHover = false;
  function arcGeom() {
    const W = innerWidth;
    const R = Math.max(W * .72, 330), P = R * .4;
    const w = clamp(W * .24, 120, 360), h = w * 1.7;
    A = { R, P, w, h };
    arcLens.style.perspective = P + 'px';
    acs.forEach(d => { d.style.width = w + 'px'; d.style.height = h + 'px'; d.style.left = -w / 2 + 'px'; d.style.top = -h / 2 + 'px'; });
  }
  arcGeom();
  new IntersectionObserver(([e]) => {
    arcOn = e.isIntersecting;
    if (arcOn) $$('img[data-src]', arc).forEach(im => { im.src = im.dataset.src; im.removeAttribute('data-src'); });
  }, { rootMargin: '300px' }).observe(arc);
  arc.addEventListener('pointerover', e => { aHover = !!e.target.closest('.ac'); });
  arc.addEventListener('pointerleave', () => { aHover = false; });
  let am0 = 0;
  draggable(arc, (dx, start) => { if (start) { am0 = am; amv = 0; } else am = am0 - dx * .09; }, v => { amv = clamp(-v * .09 * 16.67, -6, 6); });
  function placeArc() {
    for (let i = 0; i < AN; i++) {
      const th = ((((360 * i / AN + ag + 180) % 360) + 360) % 360) - 180;
      const d = acs[i];
      const vis = Math.abs(th) < 88;
      d.style.visibility = vis ? 'visible' : 'hidden';
      if (!vis) continue;
      d.style.opacity = clamp((88 - Math.abs(th)) / 10, 0, 1).toFixed(3);
      d.style.transform = `rotateY(${th.toFixed(2)}deg) translateZ(${-A.R}px)`;
    }
  }

  /* ================= MAIN LOOP ================= */
  let last = performance.now();
  function frame(now) {
    const k = Math.min(3, (now - last) / 16.67); last = now;
    if (heroOn || !introDone) {
      E += ((hoverCard ? .2 : 1) - E) * Math.min(1, .08 * k);
      if (Math.abs(mv) > .01) { m += mv * k; mv *= Math.pow(.94, k); }
      if (!ringDown() && !RM) {
        if (introDone) m += .12 * E * k;
        else m += .3 * (.5 + .5 * ex) * clamp((78 - m) / 20, 0, 1) * k;
      }
      g = RM ? m : g + (m - g) * Math.min(1, .09 * k);
      placeRing();
    }
    if (arcOn) {
      aE += ((aHover ? .15 : 1) - aE) * Math.min(1, .08 * k);
      if (Math.abs(amv) > .01) { am += amv * k; amv *= Math.pow(.94, k); }
      if (!RM) am += .045 * aE * k;
      ag = RM ? am : ag + (am - ag) * Math.min(1, .09 * k);
      placeArc();
    }
    requestAnimationFrame(frame);
  }

  /* ================= INTRO ================= */
  const loader = $('#loader'), fly = $('#fly'), numEl = $('#loaderNum');
  let loaded = 0, shown = 0, shownTarget = 0, revealed = false;
  const total = N + 2;
  function bump() { loaded++; shownTarget = Math.round(loaded / total * 100); }
  RING_ITEMS.forEach(it => { const im = new Image(); im.onload = im.onerror = bump; im.src = imgOf(it); });
  ['assets/reham-stage.jpg', $('#cutImg').currentSrc || 'assets/reham-cut.webp'].forEach(src => { const im = new Image(); im.onload = im.onerror = bump; im.src = src; });
  setTimeout(() => { shownTarget = 100; }, 5000);

  function finishIntro(instant) {
    if (revealed) return; revealed = true;
    f = 1; loader.classList.add('out'); body.classList.remove('is-loading');
    setTimeout(() => loader.remove(), 1000);
    // fly name into the nav wordmark
    const wm = $('#wm');
    const fr = fly.getBoundingClientRect(), tr = wm.getBoundingClientRect();
    const first5 = $$('span', fly).slice(0, 5); const fw = first5[4].getBoundingClientRect().right - fr.left;
    const s = tr.width / fw;
    fly.classList.add('go');
    fly.style.transform = `translate(${tr.left - fr.left}px,${tr.top - fr.top - (fr.height * s - tr.height) / 2}px) scale(${s})`;
    const dur = instant ? 0 : 1900, t0 = performance.now();
    (function grow(now) { const p = dur ? clamp((now - t0) / dur, 0, 1) : 1; ex = ease(p); if (p < 1) requestAnimationFrame(grow); })(t0);
    setTimeout(() => body.classList.add('entered'), instant ? 0 : 900);
    setTimeout(() => { introDone = true; body.classList.remove('intro'); fly.classList.add('gone'); }, instant ? 50 : 1950);
    setTimeout(geom, instant ? 60 : 2000);
  }
  function startIntro() {
    if (RM) { f = 1; ex = 1; loaded = total; finishIntro(true); return; }
    requestAnimationFrame(() => fly.classList.add('in'));
    const cap = 'LOADING WORK'; let ci = 0;
    setTimeout(function typeC() { $('#loaderCap').textContent = cap.slice(0, ++ci); if (ci < cap.length) setTimeout(typeC, 45); }, 350);
    const t0 = performance.now() + 300;
    (function form(now) {
      f = clamp((now - t0) / 2400, 0, 1);
      shown += (shownTarget - shown) * .12; numEl.textContent = Math.round(shown);
      if (f >= 1 && shownTarget >= 100 && shown > 99) { numEl.textContent = 100; setTimeout(() => finishIntro(false), 250); return; }
      if (!revealed) requestAnimationFrame(form);
    })(performance.now());
  }
  $('#skipBtn').addEventListener('click', () => finishIntro(true));
  addEventListener('keydown', e => { if (!revealed && (e.key === 'Escape' || e.key === 'Tab')) finishIntro(true); });

  /* ================= LANGUAGE ================= */
  const i18nEls = $$('[data-en]');
  i18nEls.forEach(el => { el.dataset.ar = el.innerHTML; });
  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    i18nEls.forEach(el => { el.innerHTML = lang === 'en' ? el.dataset.en : el.dataset.ar; });
    $('#langBtn').textContent = lang === 'ar' ? 'EN' : 'ع';
    labelRing(); renderServices(); renderFilters(); renderGrid(true); renderTrusted(); askReset();
  }
  $('#langBtn').addEventListener('click', () => {
    lang = lang === 'ar' ? 'en' : 'ar';
    try { localStorage.setItem('rs-lang', lang); } catch (e) {}
    applyLang();
  });

  /* ================= NAV ================= */
  const nav = $('#nav'); let lastY = 0;
  addEventListener('scroll', () => {
    const y = scrollY;
    nav.classList.toggle('scrolled', y > 60);
    nav.classList.toggle('hide', y > 600 && y > lastY && !body.classList.contains('menu-open'));
    lastY = y;
  }, { passive: true });
  $('#burger').addEventListener('click', () => body.classList.toggle('menu-open'));
  $$('#menu a').forEach(a => a.addEventListener('click', () => body.classList.remove('menu-open')));
  const navObs = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) $$('.nav__links a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  ['about', 'services', 'work', 'contact'].forEach(id => navObs.observe(document.getElementById(id)));

  /* ================= CURSOR ================= */
  const cur = $('.cursor'), curLabel = $('.cursor__label');
  if (FINE) {
    let mx = 0, my = 0, x = 0, y = 0;
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; cur.classList.add('on'); });
    (function f2() { x += (mx - x) * .2; y += (my - y) * .2; cur.style.transform = `translate(${x}px,${y}px)`; requestAnimationFrame(f2); })();
    document.addEventListener('pointerover', e => {
      const el = e.target.closest('[data-cursor], .tile, .svc, .rc, .ac');
      if (el) {
        cur.classList.add('big');
        curLabel.textContent = el.dataset.cursor || (el.classList.contains('tile--vid') ? (lang === 'ar' ? 'شغّل' : 'Play') : el.classList.contains('svc') ? (lang === 'ar' ? 'استكشف' : 'Explore') : (lang === 'ar' ? 'افتح' : 'View'));
      } else cur.classList.remove('big');
    });
  }

  /* ================= REVEAL ================= */
  const rev = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rev.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal-up, .reveal').forEach(el => rev.observe(el));

  /* ================= COUNTERS ================= */
  $('#statPhotos').dataset.count = D.cats.reduce((n, c) => n + c.items.filter(i => i.t === 'img').length, 0);
  $('#statVideos').dataset.count = D.cats.reduce((n, c) => n + c.items.filter(i => i.t === 'vid').length, 0);
  const cObs = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; cObs.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, t0 = performance.now();
    (function step(now) { const p = Math.min((now - t0) / 1600, 1); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + (p === 1 && end > 20 ? '+' : ''); if (p < 1) requestAnimationFrame(step); })(t0);
  }), { threshold: .6 });
  $$('[data-count]').forEach(el => cObs.observe(el));

  /* ================= TRUSTED + ASK ================= */
  function renderTrusted() {
    $('#trusted').innerHTML = (D.clients || []).map(c => c.logo
      ? `<img class="brand" src="${c.logo}" alt="${c.name}" style="height:30px;width:auto">`
      : `<span class="brand" title="${c.sub || ''}">${c.name}</span>`).join('');
  }
  const ASKS = {
    ar: ['صوّر لي منيو مطعمي كامل بستايل داكن…', 'فيديو درون لمشروع سكني قبل التسليم…', 'ريلز إطلاق مجموعة عبايات جديدة…', 'تغطية زواج بالدرون والفيديو…', 'إعلان ٣٠ ثانية لعطر فاخر…'],
    en: ['Shoot my full restaurant menu, dark and moody…', 'Drone film of a housing project before handover…', 'Reels for a new abaya collection launch…', 'Wedding coverage with drone and video…', 'A 30-second film for a luxury fragrance…'],
  };
  const askTxt = $('#askTxt'), ask = $('#ask');
  let aI = 0, aC = 0, aDel = false, aTimer = 0;
  function askTick() {
    const list = ASKS[lang], s = list[aI % list.length];
    if (!aDel) { aC++; askTxt.textContent = s.slice(0, aC); if (aC >= s.length) { aDel = true; ask.href = 'https://wa.me/966500701841?text=' + encodeURIComponent(s.replace('…', '')); aTimer = setTimeout(askTick, 2200); return; } aTimer = setTimeout(askTick, 45); }
    else { aC -= 2; askTxt.textContent = s.slice(0, Math.max(0, aC)); if (aC <= 0) { aDel = false; aC = 0; aI++; } aTimer = setTimeout(askTick, 22); }
  }
  function askReset() { clearTimeout(aTimer); aC = 0; aDel = false; if (RM) { askTxt.textContent = ASKS[lang][0]; return; } askTick(); }

  /* ================= SERVICES ================= */
  const SERVICES = [
    { n: '01', name: 'التصوير الفوتوغرافي', nameEn: 'Photography', cat: 'food',
      desc: 'منتجات، أطعمة، أزياء، شركات، زواجات وبورتريه — بإضاءة مدروسة وريتاتش احترافي.',
      descEn: 'Products, food, fashion, corporate, weddings and portraits — crafted lighting and pro retouching.',
      tags: ['منتجات', 'أزياء', 'زواجات', 'شركات'], tagsEn: ['Product', 'Fashion', 'Weddings', 'Corporate'] },
    { n: '02', name: 'الفيديو والإنتاج', nameEn: 'Video Production', cat: 'promo',
      desc: 'فيديوهات ترويجية من تطوير الفكرة وكتابة المحتوى إلى المونتاج والتسليم النهائي.',
      descEn: 'Promotional films from concept and script to edit and final delivery.',
      tags: ['ترويجي', 'إعلاني', 'مونتاج'], tagsEn: ['Promo', 'Ads', 'Editing'] },
    { n: '03', name: 'التصوير الجوي', nameEn: 'Aerial Drone', cat: 'drone',
      desc: 'تصوير جوي وفيديو درون بأكثر من درون، لزوايا مذهلة ومشاهد ديناميكية للمشاريع والمناسبات.',
      descEn: 'Aerial photo and video with multiple drones — striking angles for projects and events.',
      tags: ['مقاولات', 'مناسبات', 'عقار'], tagsEn: ['Construction', 'Events', 'Real estate'] },
    { n: '04', name: 'السوشيال ميديا والتصميم', nameEn: 'Social & Design', cat: 'content',
      desc: 'ريلز ومحتوى قصير، تصميم جرافيك، هوية بصرية، وإدارة حسابات التواصل.',
      descEn: 'Reels and short content, graphic design, visual identity and account management.',
      tags: ['ريلز', 'تصميم', 'إدارة حسابات'], tagsEn: ['Reels', 'Design', 'Management'] },
  ];
  function coverFor(id) { const c = D.cats.find(c => c.id === id); if (!c) return ''; const i = c.items.find(i => i.t === 'img') || c.items[0]; return i ? imgOf(i) : ''; }
  function renderServices() {
    $('#svcGrid').innerHTML = SERVICES.map(s => `
      <a class="svc reveal-up" href="#work" data-go="${s.cat}">
        <img src="${coverFor(s.cat)}" alt="" loading="lazy" decoding="async">
        <span class="svc__n">${s.n}</span>
        <h3>${t(s, 'name')}</h3>
        <p>${t(s, 'desc')}</p>
        <ul>${(lang === 'en' ? s.tagsEn : s.tags).map(x => `<li>${x}</li>`).join('')}</ul>
      </a>`).join('');
    $$('#svcGrid .svc').forEach(el => { rev.observe(el); el.addEventListener('click', () => setTimeout(() => select(el.dataset.go), 50)); });
  }

  /* ================= WORK GRID ================= */
  const PAGE = 24;
  let current = 'all', shownN = PAGE, list = [];
  function renderFilters() {
    const total = D.cats.reduce((n, c) => n + c.items.length, 0);
    const btns = [{ id: 'all', name: 'الكل', nameEn: 'All', n: total }].concat(D.cats.filter(c => c.items.length).map(c => ({ id: c.id, name: c.name, nameEn: c.nameEn, n: c.items.length })));
    $('#filters').innerHTML = btns.map(b => `<button class="filter${b.id === current ? ' active' : ''}" role="tab" data-id="${b.id}" type="button">${t(b, 'name')}<sup>${b.n}</sup></button>`).join('');
    $$('#filters .filter').forEach(b => b.addEventListener('click', () => select(b.dataset.id)));
  }
  function select(id) {
    current = id; shownN = PAGE;
    $$('#filters .filter').forEach(b => b.classList.toggle('active', b.dataset.id === id));
    const a = $(`#filters .filter[data-id="${id}"]`); a && a.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    renderGrid(true);
  }
  const tileObs = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const im = e.target.querySelector('img[data-src]');
    if (im) { im.onload = () => e.target.classList.add('in'); im.src = im.dataset.src; im.removeAttribute('data-src'); setTimeout(() => e.target.classList.add('in'), 1200); }
    else e.target.classList.add('in');
    tileObs.unobserve(e.target);
  }), { rootMargin: '400px 0px 200px 0px' });
  function renderGrid(reset) {
    const cat = D.cats.find(c => c.id === current);
    list = current === 'all' ? interleaved() : withCat(cat);
    $('#workDesc').textContent = current === 'all'
      ? (lang === 'en' ? 'Every frame from every category — photography, video, drone and design.' : 'كل الأعمال من كل التصنيفات — تصوير، فيديو، درون، وتصميم.')
      : t(cat, 'desc');
    const grid = $('#grid');
    const from = reset ? 0 : grid.children.length;
    if (reset) grid.innerHTML = '';
    const frag = document.createDocumentFragment();
    list.slice(from, shownN).forEach((it, idx) => {
      const i = from + idx;
      const el = document.createElement('figure');
      el.className = 'tile' + (it.t === 'vid' ? ' tile--vid' : '');
      const img = document.createElement('img');
      img.decoding = 'async'; img.dataset.src = imgOf(it);
      if (it.w) { img.width = it.w; img.height = it.h; }
      img.alt = t(it.cat, 'name');
      el.appendChild(img);
      const cap = document.createElement('figcaption'); cap.className = 'tile__cap'; cap.textContent = t(it.cat, 'name');
      el.appendChild(cap);
      if (it.t === 'vid' && FINE) {
        el.addEventListener('mouseenter', () => {
          let v = el.querySelector('video');
          if (!v) { v = document.createElement('video'); v.src = it.src; v.muted = true; v.loop = true; v.playsInline = true; el.insertBefore(v, cap); }
          v.play().then(() => el.classList.add('playing')).catch(() => {});
        });
        el.addEventListener('mouseleave', () => { const v = el.querySelector('video'); if (v) { v.pause(); el.classList.remove('playing'); } });
      }
      el.addEventListener('click', () => openLB(list, i));
      frag.appendChild(el); tileObs.observe(el);
    });
    grid.appendChild(frag);
    $('.work__more').hidden = shownN >= list.length;
  }
  $('#moreBtn').addEventListener('click', () => { shownN += PAGE; renderGrid(false); });

  /* ================= MAGNETIC ================= */
  if (FINE) $$('.btn, .pill').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px,${(e.clientY - r.top - r.height / 2) * .35}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });

  $('#year').textContent = new Date().getFullYear();
  applyLang();
  requestAnimationFrame(frame);
  startIntro();
})();
