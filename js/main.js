/* BDC · Brianna Design & Construction — interacciones
   Sin librerías. Todo lo que se mueve usa transform/opacity
   y un único bucle requestAnimationFrame para el scroll. */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const hasIO = 'IntersectionObserver' in window;

  /* ---------- Entrada del hero (espera a la fuente, máx. 700 ms) ---------- */
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(r => setTimeout(r, 700))]).then(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('ready')));
  });

  /* ---------- Revelado al entrar en pantalla ---------- */
  const revealIO = hasIO ? new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }) : null;
  $$('.rv').forEach(el => (revealIO ? revealIO.observe(el) : el.classList.add('in')));

  /* ---------- Frase que se "rellena" palabra a palabra ---------- */
  const statement = $('#statement');
  let words = [];
  if (statement) {
    const split = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const s = document.createElement('span');
            s.className = 'w';
            s.textContent = part;
            frag.appendChild(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) split(n);
      });
    };
    split(statement);
    words = $$('.w', statement);
    if (reduce) words.forEach(w => w.classList.add('on'));
  }

  /* ---------- Cabecera + menú móvil ---------- */
  const hdr = $('#hdr');
  const burger = $('.burger');
  const menu = $('#menu');
  let menuOpen = false;
  const setMenu = open => {
    menuOpen = open;
    root.classList.toggle('menu-open', open);
    root.classList.toggle('lock', open);
    burger.setAttribute('aria-expanded', String(open));
    $('.burger__label', burger).textContent = open ? 'Cerrar' : 'Menú';
    menu.setAttribute('aria-hidden', String(!open));
    if (open) hdr.classList.remove('hdr--hide');
  };
  burger.addEventListener('click', () => setMenu(!menuOpen));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && menuOpen) setMenu(false); });

  /* ---------- Medidas cacheadas (nunca se leen en el scroll) ---------- */
  const hero = $('.hero, .dhero');
  const slats = $$('.slat');
  const speeds = [0.15, 0.06, 0.21, 0.1, 0.18, 0.04, 0.12];
  const steps = $('#steps');
  const stepsFill = $('.steps__fill');
  const stepItems = $$('.step');
  const fab = $('#fab');
  const contact = $('#contacto');
  const navLinks = $$('.nav a');
  const sections = navLinks.map(a => (a.getAttribute('href')[0] === '#' ? $(a.getAttribute('href')) : null));
  const pars = reduce ? [] : $$('[data-par]');
  const m = { vh: 0, heroH: 0, desk: false, stepAt: [], secs: [], par: [] };
  const docTop = el => el.getBoundingClientRect().top + window.scrollY;

  function measure() {
    m.vh = window.innerHeight;
    m.heroH = hero.offsetHeight;
    m.desk = window.matchMedia('(min-width: 900px)').matches;
    if (statement) { m.stTop = docTop(statement); m.stH = statement.offsetHeight; }
    if (steps) {
      m.spTop = docTop(steps);
      m.spH = steps.offsetHeight;
      m.stepAt = stepItems.map(s => (m.desk
        ? s.offsetLeft / steps.clientWidth
        : (s.offsetTop + 1) / Math.max(1, steps.clientHeight - 16)));
    }
    if (contact) m.ctTop = docTop(contact);
    m.par = pars.map(el => {
      const box = el.parentNode;
      return { el, top: docTop(box), h: box.offsetHeight, k: Number(el.dataset.par) || 0.1 };
    });
    m.secs = sections.map(s => (s ? { top: docTop(s), bottom: docTop(s) + s.offsetHeight } : null));
  }

  /* ---------- Bucle de scroll ---------- */
  let ticking = false;
  let lastY = window.scrollY;
  let lastN = -1;
  let lastP = -1;
  let lastAct = -2;

  function frame() {
    ticking = false;
    const y = window.scrollY;

    // cabecera: se esconde al bajar, vuelve al subir
    const dy = y - lastY;
    if (!menuOpen && Math.abs(dy) > 6) {
      hdr.classList.toggle('hdr--hide', dy > 0 && y > m.heroH * 0.55);
      lastY = y;
    }
    hdr.classList.toggle('hdr--line', y > 8);

    // lamas del hero: cada una a su velocidad
    if (!reduce && y < m.heroH + 40) {
      const k = m.desk ? 1 : 0.55;
      for (let i = 0; i < slats.length; i++) {
        slats[i].style.transform = 'translate3d(0,' + (-y * speeds[i] * k).toFixed(2) + 'px,0)';
      }
    }

    // fotos con parallax suave dentro de su marco
    for (let i = 0; i < m.par.length; i++) {
      const it = m.par[i];
      if (y + m.vh < it.top - 60 || y > it.top + it.h + 60) continue;
      const d = (y + m.vh / 2) - (it.top + it.h / 2);
      const lim = it.h * 0.11;
      it.el.style.transform = 'translate3d(0,' + clamp(-d * it.k, -lim, lim).toFixed(2) + 'px,0)';
    }

    // frase palabra a palabra
    if (words.length && !reduce) {
      const p = clamp((y - (m.stTop - m.vh * 0.82)) / (m.stH + m.vh * 0.38), 0, 1);
      const n = Math.round(p * words.length);
      if (n !== lastN) {
        for (let i = 0; i < words.length; i++) words[i].classList.toggle('on', i < n);
        lastN = n;
      }
    }

    // línea del proceso
    if (steps) {
      const start = m.spTop - m.vh * 0.8;
      const end = m.spTop + m.spH - m.vh * 0.45;
      const p = reduce ? 1 : clamp((y - start) / Math.max(1, end - start), 0, 1);
      if (Math.abs(p - lastP) > 0.0005) {
        stepsFill.style.setProperty('--p', p.toFixed(4));
        for (let i = 0; i < stepItems.length; i++) stepItems[i].classList.toggle('on', p >= m.stepAt[i] - 0.002);
        lastP = p;
      }
    }

    // botón flotante: visible tras el hero y oculto en contacto
    if (fab) fab.classList.toggle('show', y > m.heroH * 0.7 && y + m.vh < m.ctTop + 140);

    // enlace activo del menú
    const mid = y + m.vh * 0.35;
    let act = -1;
    for (let i = 0; i < m.secs.length; i++) {
      const s = m.secs[i];
      if (s && mid >= s.top && mid < s.bottom) act = i;
    }
    if (act !== lastAct) {
      navLinks.forEach((a, i) => a.classList.toggle('is-active', i === act));
      lastAct = act;
    }
  }

  const onScroll = () => {
    if (!ticking) { ticking = true; requestAnimationFrame(frame); }
  };
  let rRaf = 0;
  const remeasure = () => {
    cancelAnimationFrame(rRaf);
    rRaf = requestAnimationFrame(() => { measure(); lastN = -1; lastP = -1; frame(); syncLB(); });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', remeasure);
  window.addEventListener('load', remeasure);
  fontsReady.then(remeasure);
  if ('ResizeObserver' in window) new ResizeObserver(remeasure).observe(document.body);
  measure();
  frame();

  /* ---------- Plaquita → departamento ----------
     La foto que se toca pasa a llamarse igual que la de la página de destino:
     el navegador la hace crecer hasta su sitio. Si no lo admite, enlace normal. */
  const ownFig = $('.dhero__media');
  let moved = null;
  $$('[data-vt]').forEach(a => a.addEventListener('click', () => {
    if (ownFig) ownFig.style.viewTransitionName = 'none';
    moved = $('.plate__media, .other__media', a);
    moved.style.viewTransitionName = 'dep';
  }));
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    if (ownFig) ownFig.style.viewTransitionName = '';
    if (moved && ownFig) moved.style.viewTransitionName = '';
    moved = null;
    setMenu(false);
  });

  /* ---------- Antes / después difuminado ----------
     Sigue al cursor o al dedo con un poco de inercia. El recorrido pasa
     de los bordes para poder ver cada foto entera. */
  const fuseIO = hasIO ? new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { fuseIO.unobserve(e.target); e.target._intro(); }
  }), { threshold: 0.45 }) : null;

  $$('.fuse').forEach((el, n) => {
    let cur = 50;
    let aim = 50;
    let raf = 0;
    let prev = 0;
    let mode = 0; // 0 nada · 1 decidiendo (táctil) · 2 arrastrando
    let sx = 0;
    let sy = 0;
    let used = false;

    const show = v => {
      el.style.setProperty('--x', v.toFixed(2) + '%');
      const a = Math.round(clamp(v, 0, 100));
      el.setAttribute('aria-valuenow', String(a));
      el.setAttribute('aria-valuetext', 'Antes ' + a + ' %, después ' + (100 - a) + ' %');
      el.classList.toggle('hide-a', v < 16);
      el.classList.toggle('hide-d', v > 84);
    };
    // la inercia depende del tiempo, no de los fotogramas: igual de suave en un móvil lento
    const tick = now => {
      const dt = Math.min(now - prev, 100);
      prev = now;
      cur += (aim - cur) * (1 - Math.exp(-dt / 85));
      if (Math.abs(aim - cur) < 0.03) { cur = aim; raf = 0; } else raf = requestAnimationFrame(tick);
      show(cur);
    };
    const go = v => {
      aim = clamp(v, -8, 108);
      used = true;
      if (reduce) { cur = aim; show(cur); return; }
      if (!raf) { prev = performance.now(); raf = requestAnimationFrame(tick); }
    };
    const follow = e => {
      const r = el.getBoundingClientRect();
      go(((e.clientX - r.left) / r.width) * 116 - 8);
    };

    el.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      sx = e.clientX; sy = e.clientY;
      if (e.pointerType === 'mouse') { mode = 2; el.setPointerCapture(e.pointerId); follow(e); }
      else mode = 1; // esperamos a ver si el gesto es horizontal o es scroll
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') { follow(e); return; }
      if (!mode) return;
      if (mode === 1) {
        const dx = Math.abs(e.clientX - sx);
        const dy = Math.abs(e.clientY - sy);
        if (dx <= 4 || dx <= dy) { if (dy > 10) mode = 0; return; }
        mode = 2;
        try { el.setPointerCapture(e.pointerId); } catch (_) { /* ok */ }
      }
      follow(e);
    });
    el.addEventListener('pointerup', e => { if (mode === 1) follow(e); mode = 0; }); // toque simple: va hasta ahí
    el.addEventListener('pointercancel', () => { mode = 0; });
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('keydown', e => {
      const st = e.shiftKey ? 12 : 4;
      const step = { ArrowLeft: -st, ArrowDown: -st, ArrowRight: st, ArrowUp: st }[e.key];
      if (step) { e.preventDefault(); go(clamp(aim, 0, 100) + step); }
      else if (e.key === 'Home') { e.preventDefault(); go(-8); }
      else if (e.key === 'End') { e.preventDefault(); go(108); }
    });

    // la primera vez que se ve, un barrido corto para que se entienda el gesto
    el._intro = () => {
      if (reduce || used) return;
      const t0 = performance.now() + 450 + (n % 3) * 160;
      const swing = n % 2 ? -18 : 18;
      const run = now => {
        if (used) return;
        const k = clamp((now - t0) / 1900, 0, 1);
        cur = aim = k >= 1 ? 50 : 50 + Math.sin(k * Math.PI * 2) * swing * (1 - k * 0.35);
        show(cur);
        if (k < 1) requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
    };
    show(50);
    if (fuseIO) fuseIO.observe(el);
  });

  /* ---------- Vídeos: solo se reproducen cuando se ven ---------- */
  const vids = $$('video[data-autoplay]');
  if (vids.length && hasIO && !reduce) {
    const vio = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target;
      if (e.isIntersecting) {
        const pr = v.play();
        if (pr && pr.catch) pr.catch(() => {});
      } else if (!v.paused) v.pause();
    }), { threshold: 0.35 });
    vids.forEach(v => { v.muted = true; vio.observe(v); });
  }

  /* ---------- Galería ---------- */
  const G = {
    oficina: {
      t: 'Oficina Brianna · De local a oficina',
      i: [
        ['video/oficina.mp4', 'La oficina terminada, en vídeo.', 'img/oficina-video-poster.jpg'],
        ['img/oficina-lamas-1600.jpg', 'Pared de lamas de madera entre dos muros verdes con flores.'],
        ['img/oficina-despues-1400.jpg', 'Después: zona de trabajo con la sala de reuniones al fondo.'],
        ['img/oficina-antes-1400.jpg', 'Antes: el local comercial tal y como lo encontramos.'],
        ['img/oficina-fachada-antes.jpg', 'Antes: la fachada del local.'],
        ['img/oficina-puerta.jpg', 'Puerta de vidrio con los departamentos de Brianna.']
      ]
    },
    comunidad: {
      t: 'Comunidad de propietarios · Barcelona',
      i: [
        ['img/comunidad-lavadero.jpg', 'Baño y lavadero comunitario, totalmente terminado.'],
        ['img/comunidad-cubierta.jpg', 'Sustitución de la cubierta del trastero y remate del muro.'],
        ['img/comunidad-bano.jpg', 'Falso techo liso con focos empotrados y alicatado completo.'],
        ['img/comunidad-lucernario.jpg', 'Lucernario del portal limpio: vuelve la luz natural.']
      ]
    },
    masia: {
      t: 'Mas Flassià · Vidreres (Girona)',
      i: [['img/mas-flassia.jpg', 'Comienza la remodelación de un lugar con historia, sin perder su esencia.']]
    },
    jardines: {
      t: 'Muro verde · Oficina Brianna',
      i: [
        ['video/oficina.mp4', 'El muro verde de la oficina, en vídeo.', 'img/oficina-video-poster.jpg'],
        ['img/jardin-muro-flores.jpg', 'Hojas, helechos y flores de cerca.'],
        ['img/oficina-lamas-1600.jpg', 'Dos paños verdes a los lados de la pared de lamas.']
      ]
    },
    melianta: {
      t: 'Habitaciones Melianta',
      i: [
        ['img/melianta-dormitorio.jpg', 'Render: así será el dormitorio.'],
        ['img/melianta-salon.jpg', 'Render: salón comedor con cocina abierta.']
      ]
    }
  };

  const lb = $('#lb');
  const track = $('#lb-track');
  const lbTitle = $('#lb-title');
  const lbCount = $('.lb__count', lb);
  const prevBtn = $('.lb__nav--prev', lb);
  const nextBtn = $('.lb__nav--next', lb);
  const closeBtn = $('.lb__close', lb);
  let cur = null;
  let idx = 0;
  let lastFocus = null;
  let sRaf = 0;
  let closeT = 0;

  function updateLB() {
    const n = cur.i.length;
    lbCount.textContent = (idx + 1) + ' / ' + n;
    lbCount.hidden = n < 2;
    prevBtn.hidden = nextBtn.hidden = n < 2;
    prevBtn.disabled = idx === 0;
    nextBtn.disabled = idx === n - 1;
    $$('video', track).forEach(v => {
      if (v.parentNode === track.children[idx]) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } else v.pause();
    });
  }
  function openLB(key, start) {
    const g = G[key];
    if (!g) return;
    clearTimeout(closeT);
    cur = g;
    idx = clamp(start || 0, 0, g.i.length - 1);
    lastFocus = document.activeElement;
    lbTitle.textContent = g.t;
    track.textContent = '';
    g.i.forEach(([src, cap, poster]) => {
      const fig = document.createElement('figure');
      fig.className = 'lb__slide';
      const img = document.createElement(poster ? 'video' : 'img');
      if (poster) {
        img.className = 'ok';
        img.poster = poster;
        img.muted = img.loop = img.playsInline = true;
        img.setAttribute('playsinline', '');
        img.setAttribute('aria-label', cap);
      } else {
        img.decoding = 'async';
        img.alt = cap;
        img.addEventListener('load', () => img.classList.add('ok'));
      }
      img.src = src;
      const fc = document.createElement('figcaption');
      fc.textContent = cap;
      fc.setAttribute('aria-hidden', 'true');
      fig.append(img, fc);
      track.appendChild(fig);
    });
    lb.hidden = false;
    root.classList.add('lock');
    track.scrollLeft = idx * track.clientWidth;
    updateLB();
    requestAnimationFrame(() => requestAnimationFrame(() => lb.classList.add('open')));
    closeBtn.focus({ preventScroll: true });
  }
  function closeLB() {
    if (lb.hidden) return;
    lb.classList.remove('open');
    root.classList.remove('lock');
    closeT = setTimeout(() => { lb.hidden = true; track.textContent = ''; cur = null; }, reduce ? 0 : 420);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  function syncLB() { if (cur && !lb.hidden) track.scrollLeft = idx * track.clientWidth; }
  const go = d => {
    if (!cur) return;
    const n = clamp(idx + d, 0, cur.i.length - 1);
    track.scrollTo({ left: n * track.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
  };

  track.addEventListener('scroll', () => {
    if (sRaf) return;
    sRaf = requestAnimationFrame(() => {
      sRaf = 0;
      if (!cur) return;
      const n = clamp(Math.round(track.scrollLeft / Math.max(1, track.clientWidth)), 0, cur.i.length - 1);
      if (n !== idx) { idx = n; updateLB(); }
    });
  }, { passive: true });
  prevBtn.addEventListener('click', () => go(-1));
  nextBtn.addEventListener('click', () => go(1));
  closeBtn.addEventListener('click', closeLB);
  track.addEventListener('click', e => { if (e.target.classList.contains('lb__slide')) closeLB(); });
  lb.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeLB();
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Tab') {
      const f = $$('button', lb).filter(b => !b.hidden && !b.disabled && b.offsetParent !== null);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    }
  });
  $$('[data-gallery]').forEach(b => b.addEventListener('click', () => openLB(b.dataset.gallery, Number(b.dataset.index || 0))));

  /* ---------- Formulario → mensaje directo de Instagram ---------- */
  const form = $('#brief');
  const DEP = { construction: 'Construction', comunidades: 'Comunidades', jardines: 'Jardines' }[document.body.dataset.dep];
  const toastEl = $('#toast');
  let toastT = 0;
  const toast = (msg, ms) => {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), ms || 4200);
  };
  const legacyCopy = text => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;pointer-events:none';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    ta.remove();
    return ok;
  };
  const copy = text => {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true, () => legacyCopy(text));
    }
    return Promise.resolve(legacyCopy(text));
  };

  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const tipos = $$('input[name="tipo"]:checked', form).map(i => i.value);
      const nombre = form.elements.nombre.value.trim();
      const lugar = form.elements.lugar.value.trim();
      const msg = form.elements.mensaje.value.trim();
      if (!tipos.length && !msg) {
        form.classList.remove('shake');
        void form.offsetWidth;
        form.classList.add('shake');
        toast('Marca qué necesitas o cuéntanos un poco el proyecto.');
        return;
      }
      const text = [
        'Hola BDC, me gustaría pedir presupuesto' + (DEP ? ' a Brianna ' + DEP : '') + '.',
        tipos.length ? 'Tipo de trabajo: ' + tipos.join(', ') : '',
        lugar ? 'Población: ' + lugar : '',
        msg ? 'Proyecto: ' + msg : '',
        nombre ? 'Mi nombre: ' + nombre : ''
      ].filter(Boolean).join('\n');
      const url = 'https://ig.me/m/_bdcconstruction';

      copy(text).then(ok => toast(ok
        ? 'Mensaje copiado ✓ Pégalo en el chat de Instagram y envíalo.'
        : 'Se abre Instagram: escríbenos allí tu mensaje.', 6500));

      const w = window.open(url, '_blank');
      if (w) { try { w.opener = null; } catch (_) { /* ok */ } }
      else setTimeout(() => { window.location.href = url; }, 900);
    });
  }
})();
