/* Sirius 8135 · Página no encontrada: la señal perdida
   Un canal de monitoreo barre la pantalla como un osciloscopio. La señal llega viva hasta el
   punto donde debía estar la página, se vuelve errática y queda plana: el sistema marca la falla.
   Aparte, la página sugiere la sección que más se parece a la dirección pedida. */
(() => {
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const punteroFino = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- Dirección pedida y sugerencia ---------- */
  // Se revisan en orden y gana la primera que coincide (sobre la ruta en minúsculas y sin tildes).
  const SECCIONES = [
    { nombre: 'Contacto', url: '/contacto/', claves: /contact|cotiz|diagnost|escrib|ubicacion|whatsapp/ },
    { nombre: 'Visualización', url: '/visualizacion/', claves: /visuali|render|recorrido|realidad|\bvr\b|arquitect|portafolio|portfolio|proyecto/ },
    { nombre: 'Nosotros', url: '/nosotros/', claves: /nosotr|quienes|about|empresa|equipo|historia|mision|vision/ },
    { nombre: 'Servicios', url: '/servicios/', claves: /servic|solucion|industria|analit|automat|agente|mantenim|predict|inmers|\bxr\b|\bia\b|\bai\b/ },
    { nombre: 'Inicio', url: '/', claves: /^\/(inicio|home|index)\b/ }
  ];
  let pedida = location.pathname;
  try { pedida = decodeURIComponent(pedida); } catch (e) { /* se muestra tal cual */ }
  const propia = /^\/404(\.html)?$/.test(pedida); // abierta directamente: no hay dirección que mostrar
  const normal = pedida.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const sugerida = propia ? null : SECCIONES.find((s) => s.claves.test(normal));

  const texto = document.getElementById('extravio-texto');
  if (texto && !propia) {
    const ruta = document.createElement('span');
    ruta.className = 'extravio__ruta';
    ruta.textContent = pedida.length > 52 ? `${pedida.slice(0, 24)}…${pedida.slice(-24)}` : pedida;
    if (pedida.length > 52) ruta.title = pedida;
    texto.replaceChildren('La dirección ', ruta, ' no lleva a ninguna página del sitio. ');
    if (sugerida) {
      const enlace = document.createElement('a');
      enlace.className = 'extravio__sugerida';
      enlace.href = sugerida.url;
      enlace.textContent = sugerida.nombre;
      texto.append('Por cómo está escrita, quizá buscabas ', enlace, '.');
    } else {
      texto.append('Puede que el enlace esté mal escrito o que la página haya cambiado de lugar.');
    }
  }
  if (sugerida) {
    const principal = document.getElementById('extravio-principal');
    const secundaria = document.getElementById('extravio-secundaria');
    if (sugerida.url !== '/' && principal && secundaria) {
      principal.textContent = `Ir a ${sugerida.nombre}`;
      principal.href = sugerida.url;
      secundaria.textContent = 'Ir al inicio';
      secundaria.href = '/';
    }
    document.querySelector(`.ruta[href="${sugerida.url}"]`)?.classList.add('is-sugerida');
  }

  /* ---------- Señal perdida ---------- */
  const lienzo = document.getElementById('senal-perdida');
  if (!lienzo) return;
  const ctx = lienzo.getContext('2d');
  const seccion = lienzo.closest('section');
  const contenido = seccion.querySelector('.heroe__contenido');

  const PASO = 3;      // px entre muestras
  const VUELTA = 4.8;  // segundos por barrido
  const HUECO = 10;    // muestras borradas delante del barrido
  const TRAMO = 6;     // muestras por trazo (cada trazo lleva una sola opacidad)
  // FALLA: px de señal errática antes del corte (se ajusta al ancho en medir)
  const CIAN = '5, 195, 221', AMBAR = '242, 179, 94', GRIS = '159, 176, 192';

  const inicio = performance.now();
  const reloj = () => (reducido ? 0 : (performance.now() - inicio) / 1000);

  let W = 0, H = 0, y0 = 0, xc = 0, amp = 0, n = 0, iFalla = 0, iCorte = 0, cabeza = -1, FALLA = 120;
  let muestras = new Float32Array(0);

  // Valor de la señal (px sobre la línea base) en la posición x cuando el barrido pasa por ella
  function senal(x, t) {
    if (x >= xc) return Math.sin(x * 0.9 + t * 13) * 0.6 + Math.sin(x * 2.3 - t * 21) * 0.35; // piso de ruido
    const u = x / 38;
    let s = Math.sin(u + t * 2.1) * 0.5 + Math.sin(u * 2.7 - t * 3.3) * 0.26 +
            Math.sin(u * 6.1 + t * 7) * 0.12 + Math.sin(u * 0.31 - t * 0.7) * 0.18;
    const falla = Math.max(0, 1 - (xc - x) / FALLA); // 0 lejos del corte, 1 justo antes
    s = s * (1 + falla * 0.5) + Math.sin(x * 0.55 + t * 31) * falla * 0.4;
    return s * amp;
  }

  function medir() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = lienzo.clientWidth; H = lienzo.clientHeight;
    lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // la señal ocupa la franja libre entre el marco superior y el texto
    const arriba = 104;
    const texto = contenido ? contenido.offsetTop + (contenido.firstElementChild?.offsetTop || 0) : H * 0.6;
    const franja = Math.max(60, texto - arriba - 24);
    y0 = Math.round(arriba + franja * 0.5) + 0.5;
    amp = Math.max(12, Math.min(50, franja / 5));
    xc = Math.round(W * 0.62);
    FALLA = Math.max(50, Math.min(120, W * 0.08));
    n = Math.ceil(W / PASO) + 1;
    iFalla = Math.max(0, Math.floor((xc - FALLA) / PASO));
    iCorte = Math.min(n - 1, Math.ceil(xc / PASO));
    muestras = new Float32Array(n);
    const t = reloj();
    for (let i = 0; i < n; i++) muestras[i] = senal(i * PASO, t);
    cabeza = -1;
  }

  // Escribe las muestras por las que pasó el barrido desde el cuadro anterior. Cada una lleva el
  // tiempo interpolado entre los dos cuadros: si el navegador se salta cuadros, la línea no se quiebra.
  let tPrevio = 0;
  function escribir(t) {
    const h = Math.floor(((t / VUELTA) % 1) * n);
    if (cabeza >= 0) {
      const cuenta = (h - cabeza + n) % n, desde = Math.max(tPrevio, t - 0.25);
      for (let k = 1; k <= cuenta; k++) {
        const i = (cabeza + k) % n;
        muestras[i] = senal(i * PASO, desde + ((t - desde) * k) / cuenta);
      }
    }
    cabeza = h; tPrevio = t;
  }
  const edad = (i) => (cabeza - i + n) % n; // 0 = recién escrita

  // El cursor cerca de la línea la perturba; la parte apagada apenas responde
  const raton = { x: 0, y: 0, k: 0, activo: false };
  function desvio(x, t) {
    if (raton.k < 0.01) return 0;
    const d = x - raton.x;
    return raton.k * Math.exp(-(d * d) / 4000) * amp * 0.55 * Math.sin(d * 0.16 - t * 10) * (x < xc ? 1 : 0.25);
  }
  if (punteroFino && !reducido) {
    seccion.addEventListener('pointermove', (e) => {
      const r = lienzo.getBoundingClientRect();
      raton.x = e.clientX - r.left; raton.y = e.clientY - r.top;
      raton.activo = Math.abs(raton.y - y0) < amp * 3;
    }, { passive: true });
    seccion.addEventListener('pointerleave', () => { raton.activo = false; });
  }

  function trazo(desde, hasta, color, alfa, t) {
    ctx.beginPath();
    for (let i = desde; i <= hasta; i++) {
      const x = i * PASO, y = y0 - muestras[i] - desvio(x, t);
      if (i === desde) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(${color}, ${alfa})`;
    ctx.stroke();
  }

  function dibujar(t) {
    ctx.clearRect(0, 0, W, H);

    // Retícula: línea base y escala de tiempo
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(${CIAN}, .12)`;
    ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(W, y0); ctx.stroke();
    const escala = Math.round(y0 + amp * 2.2) + 0.5;
    ctx.strokeStyle = `rgba(${CIAN}, .2)`;
    ctx.beginPath();
    for (let x = 30.5; x < W; x += 60) { ctx.moveTo(x, escala); ctx.lineTo(x, escala + 5); }
    ctx.stroke();

    // Señal: viva (cian), errática (ámbar) y apagada (gris)
    ctx.lineJoin = 'round';
    const cortes = [0, iFalla, iCorte, n - 1];
    for (let r = 0; r < 3; r++) {
      const color = r === 0 ? CIAN : r === 1 ? AMBAR : GRIS;
      ctx.lineWidth = r === 2 ? 1 : 1.4;
      for (let s = cortes[r]; s < cortes[r + 1]; s += TRAMO) {
        let e = Math.min(s + TRAMO, cortes[r + 1]);
        let alfa = 0.9;
        if (!reducido) {
          if (edad(e) > edad(s)) e = cabeza;       // el trazo cruza el barrido: se corta ahí
          if (e <= s || edad(s) > n - HUECO) continue; // hueco delante del barrido
          alfa = 0.14 + 0.86 * Math.exp((-edad((s + e) >> 1) / n) * 2.6);
        }
        trazo(s, e, color, r === 2 ? alfa * 0.7 : alfa, t);
      }
    }

    // Punto que escribe
    if (!reducido && cabeza >= 0) {
      const x = cabeza * PASO, y = y0 - muestras[cabeza] - desvio(x, t);
      const color = cabeza < iFalla ? CIAN : cabeza < iCorte ? AMBAR : GRIS;
      ctx.save();
      ctx.shadowColor = `rgba(${color}, .9)`; ctx.shadowBlur = 14;
      ctx.fillStyle = `rgb(${color})`;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Marca de la falla en el punto del corte
    const pulso = reducido ? 0.3 : (t * 0.8) % 1;
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(${AMBAR}, ${0.9 - pulso * 0.8})`;
    ctx.beginPath(); ctx.arc(xc, y0, 10 + pulso * 22, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = `rgb(${AMBAR})`;
    ctx.beginPath(); ctx.arc(xc, y0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(${AMBAR}, .6)`;
    ctx.beginPath(); ctx.moveTo(xc + 8, y0 + 8); ctx.lineTo(xc + 30, y0 + 30); ctx.lineTo(xc + 44, y0 + 30); ctx.stroke();
    ctx.font = '500 14px "Barlow Semi Condensed", sans-serif';
    ctx.fillStyle = `rgb(${AMBAR})`;
    ctx.fillText('Sin señal', xc + 50, y0 + 35);
  }

  medir();
  new ResizeObserver(() => { medir(); if (reducido) dibujar(0); }).observe(seccion);
  document.fonts?.ready.then(() => { medir(); dibujar(reloj()); });
  if (reducido) { dibujar(0); return; }

  let visible = true, corriendo = false;
  const bucle = () => {
    if (!visible) { corriendo = false; return; }
    const t = reloj();
    raton.k += ((raton.activo ? 1 : 0) - raton.k) * 0.08;
    escribir(t);
    dibujar(t);
    requestAnimationFrame(bucle);
  };
  const arrancar = () => { if (!corriendo) { corriendo = true; requestAnimationFrame(bucle); } };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) arrancar(); }).observe(lienzo);
  arrancar();
})();
