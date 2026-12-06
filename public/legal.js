/* Dekorative 3D-Sucherrahmen und Fokusmarken im Hintergrund (pausiert bei reduced-motion / hidden tab) */
{
  const space = document.getElementById('finder-space');
  if (space) {
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let seed = 42;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const shapes = [
      // Sucherrahmen mit Ecken
      '<svg viewBox="0 0 80 54" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 16V2h14M64 2h14v14M78 38v14H64M16 52H2V38"/><circle cx="40" cy="27" r="2.2" fill="currentColor" stroke="none"/></svg>',
      // Fokus-Fadenkreuz
      '<svg viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="28" cy="28" r="14" stroke-dasharray="3 4"/><path d="M28 6v10M28 40v10M6 28h10M40 28h10"/></svg>',
      // 40°-Bogen mit 5 Kamera-Marken
      '<svg viewBox="0 0 96 44" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M12 30 A64 64 0 0 1 84 30" stroke-opacity=".75"/><circle cx="14" cy="28" r="2.1" fill="currentColor" stroke="none"/><circle cx="31" cy="20" r="2.1" fill="currentColor" stroke="none"/><circle cx="48" cy="17" r="2.1" fill="currentColor" stroke="none"/><circle cx="65" cy="20" r="2.1" fill="currentColor" stroke="none"/><circle cx="82" cy="28" r="2.1" fill="currentColor" stroke="none"/></svg>',
      // Kompakte Sucher-Klammer
      '<svg viewBox="0 0 64 44" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 14V2h12M50 2h12v12M62 30v12H50M14 42H2V30"/><path d="M27 22h10M32 17v10" stroke-opacity=".8"/></svg>',
    ];

    const items = Array.from({ length: 34 }, (_, i) => {
      const el = document.createElement('span');
      const depth = random();
      const col = i % 7;
      const row = Math.floor(i / 7);
      const item = {
        el,
        x: (col + random() * 0.8) / 7,
        y: (row + random() * 0.8) / 5,
        depth,
        phase: random() * Math.PI * 2,
        speed: 0.1 + random() * 0.12,
        angle: random() * 36 - 18,
      };
      const w = Math.round(38 + depth * 64);
      const h = Math.round(w * 0.68);
      el.className = 'floating-finder';
      el.innerHTML = shapes[i % shapes.length];
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.opacity = String((0.08 + depth * 0.19).toFixed(3));
      el.style.filter = `blur(${((1 - depth) * 2.1).toFixed(2)}px)`;
      space.append(el);
      return item;
    });

    let width = innerWidth;
    let height = innerHeight;
    let frame = 0;
    let lastTime = 0;
    let elapsed = 0;

    function render() {
      const moving = !reducedMotion.matches;
      for (const item of items) {
        const { el, x, y, phase, speed, angle } = item;
        const wave = elapsed * speed + phase;
        const floatX = moving ? Math.sin(wave) * 20 : 0;
        const floatY = moving ? Math.cos(wave * 0.8) * 26 : 0;
        const px = x * width + floatX;
        const py = y * height + floatY;
        const z = moving ? Math.sin(wave * 0.6) * 32 : 0;
        const turn = angle + (moving ? Math.sin(wave * 0.7) * 8 : 0);
        el.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,${z.toFixed(1)}px) rotate(${turn.toFixed(2)}deg)`;
      }
    }

    function animate(time) {
      elapsed += lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0;
      lastTime = time;
      render();
      frame = requestAnimationFrame(animate);
    }

    function syncMotion() {
      cancelAnimationFrame(frame);
      lastTime = 0;
      render();
      if (!reducedMotion.matches && !document.hidden) {
        frame = requestAnimationFrame(animate);
      }
    }

    addEventListener('resize', () => {
      width = innerWidth;
      height = innerHeight;
      render();
    }, { passive: true });
    reducedMotion.addEventListener('change', syncMotion);
    document.addEventListener('visibilitychange', syncMotion);
    syncMotion();
  }
}

/* Kontaktdaten dynamisch aus /api/settings bzw. content/kontakt.txt synchronisieren */
{
  const applyContact = (email, phone) => {
    document.querySelectorAll('[data-bind="email"]').forEach((el) => {
      if (!email) return;
      if (el.tagName === 'A') {
        el.href = 'mailto:' + email;
        const textNode = el.querySelector('[data-val]') || el;
        textNode.textContent = email;
      } else {
        el.textContent = email;
      }
    });
    document.querySelectorAll('[data-bind="phone"]').forEach((el) => {
      if (!phone) return;
      if (el.tagName === 'A') {
        el.href = 'tel:' + phone.replace(/[^+\d]/g, '');
        const textNode = el.querySelector('[data-val]') || el;
        textNode.textContent = phone;
      } else {
        el.textContent = phone;
      }
    });
  };

  if (window.ZS_STATIC) {
    fetch('content/kontakt.txt', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.text() : ''))
      .then((txt) => {
        if (!txt) return;
        let email = '';
        let phone = '';
        txt.split(/\r?\n/).forEach((line) => {
          if (/^\s*#/.test(line)) return;
          const m = line.match(/^\s*([^:]+?)\s*:\s*(.*)$/);
          if (!m) return;
          const k = m[1].trim().toLowerCase();
          const v = m[2].trim();
          if ((k === 'e-mail' || k === 'email') && v) email = v;
          if (k === 'telefon' && v) phone = v;
        });
        applyContact(email, phone);
      })
      .catch(() => {});
  } else {
    fetch('/api/settings', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) applyContact(d.email, d.phone);
      })
      .catch(() => {});
  }
}
