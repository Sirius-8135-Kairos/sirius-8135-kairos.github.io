/* Sirius 8135 · Comportamiento compartido del portal */
(() => {
  const doc = document.documentElement;
  doc.classList.add('js');
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const punteroFino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const S = (window.Sirius = { reducido, punteroFino, lenis: null });

  /* Desplazamiento suave */
  if (!reducido && window.Lenis) {
    S.lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true });
    const bucle = (t) => { S.lenis.raf(t); requestAnimationFrame(bucle); };
    requestAnimationFrame(bucle);
  }
  S.irA = (destino, duracion = 1.6) => {
    if (S.lenis) S.lenis.scrollTo(destino, { duration: duracion, offset: typeof destino === 'number' ? 0 : -20 });
    else if (typeof destino === 'number') scrollTo({ top: destino, behavior: reducido ? 'auto' : 'smooth' });
    else destino.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth' });
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute('href') === '#') return;
    const destino = document.querySelector(a.getAttribute('href'));
    if (destino) { e.preventDefault(); cerrarMenu(); S.irA(destino); }
  });

  /* Cabecera */
  const cabecera = document.querySelector('.cabecera');
  const alDesplazar = () => cabecera && cabecera.classList.toggle('is-solida', scrollY > 40);
  addEventListener('scroll', alDesplazar, { passive: true });
  alDesplazar();

  /* Menú móvil */
  const boton = document.querySelector('.cabecera__menu');
  const nav = document.querySelector('.cabecera__nav');
  function cerrarMenu() {
    if (!doc.classList.contains('menu-abierto')) return;
    doc.classList.remove('menu-abierto');
    boton?.setAttribute('aria-expanded', 'false');
    if (boton) boton.querySelector('em').textContent = 'Menú';
    S.lenis?.start();
  }
  boton?.addEventListener('click', () => {
    const abrir = !doc.classList.contains('menu-abierto');
    if (!abrir) return cerrarMenu();
    doc.classList.add('menu-abierto');
    boton.setAttribute('aria-expanded', 'true');
    boton.querySelector('em').textContent = 'Cerrar';
    S.lenis?.stop();
    nav?.querySelector('a')?.focus();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarMenu(); });
  nav?.addEventListener('click', (e) => { if (e.target.closest('a')) cerrarMenu(); });

  /* Entrada del héroe */
  const entra = document.querySelector('.heroe-entra');
  if (entra) requestAnimationFrame(() => requestAnimationFrame(() => entra.classList.add('is-lista')));

  /* Filas con vista previa flotante: [data-flotante] contiene filas [data-imagen] */
  document.querySelectorAll('[data-flotante]').forEach((lista) => {
    if (!punteroFino) return;
    const flot = document.createElement('div');
    flot.className = 'flotante';
    flot.setAttribute('aria-hidden', 'true');
    flot.innerHTML = '<div class="flotante__media"></div>';
    document.body.appendChild(flot);
    const media = flot.firstChild;
    const filas = [...lista.querySelectorAll('[data-imagen]')];
    const raton = { x: innerWidth / 2, y: innerHeight / 2 }, pos = { ...raton };
    let activo = false, actual = '';
    filas.forEach((f) => f.addEventListener('mouseenter', () => {
      lista.classList.add('is-hover');
      filas.forEach((x) => x.classList.toggle('is-activa', x === f));
      if (actual !== f.dataset.imagen) { actual = f.dataset.imagen; media.innerHTML = `<img src="${actual}" alt="">`; }
      flot.classList.add('is-visible');
      if (!activo) { activo = true; pos.x = raton.x; pos.y = raton.y; requestAnimationFrame(seguir); }
    }));
    lista.addEventListener('mouseleave', () => {
      lista.classList.remove('is-hover');
      filas.forEach((x) => x.classList.remove('is-activa'));
      flot.classList.remove('is-visible');
      setTimeout(() => { if (!flot.classList.contains('is-visible')) activo = false; }, 400);
    });
    addEventListener('pointermove', (e) => { raton.x = e.clientX; raton.y = e.clientY; }, { passive: true });
    function seguir() {
      if (!activo) return;
      const k = reducido ? 1 : 0.14, dx = raton.x - pos.x;
      pos.x += dx * k; pos.y += (raton.y - pos.y) * k;
      const w = flot.offsetWidth, h = flot.offsetHeight;
      const x = Math.min(Math.max(pos.x + 36, 16), innerWidth - w - 16);
      const y = Math.min(Math.max(pos.y - h / 2, 90), innerHeight - h - 16);
      const giro = reducido ? 0 : Math.max(-4, Math.min(4, dx * 0.02));
      flot.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${giro}deg)`;
      requestAnimationFrame(seguir);
    }
  });

  /* Progreso ligado al scroll: [data-progreso] recibe --p entre 0 y 1 */
  const progresivos = [...document.querySelectorAll('[data-progreso]')];
  if (progresivos.length) {
    const medir = () => {
      progresivos.forEach((el) => {
        const r = el.getBoundingClientRect();
        const inicio = innerHeight * 0.8, fin = innerHeight * 0.35;
        const p = Math.min(1, Math.max(0, (inicio - r.top) / (r.height + inicio - fin)));
        el.style.setProperty('--p', reducido ? 1 : p.toFixed(4));
      });
    };
    addEventListener('scroll', medir, { passive: true });
    addEventListener('resize', medir);
    medir();
  }

  /* Año actual en el pie */
  document.querySelectorAll('[data-anio]').forEach((n) => { n.textContent = new Date().getFullYear(); });
})();
