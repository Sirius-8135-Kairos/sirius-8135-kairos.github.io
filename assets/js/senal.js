/* Sirius 8135 · Campo de señales de la portada
   Canales de datos en perspectiva. El cursor perturba la señal y, cada tanto,
   un canal desarrolla una anomalía que el sistema detecta antes de que crezca. */
(() => {
  const lienzo = document.getElementById('senal');
  if (!lienzo) return;
  const ctx = lienzo.getContext('2d');
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const datos = { estado: document.getElementById('senal-estado') };
  const pista = document.querySelector('.portada__pista');

  const CANALES = 34;
  const X_MIN = -1.6, X_MAX = 1.6;
  const Z_CERCA = 1.15, Z_LEJOS = 7.5;
  const ALTURA_CAMARA = 0.62;

  let W = 0, H = 0, dpr = 1, foco = 0, horizonte = 0, cx = 0, pasos = 0;
  function medir() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = lienzo.clientWidth; H = lienzo.clientHeight;
    lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ancho = W > 900;
    foco = Math.max(W, H * 1.2) * 0.62;
    horizonte = H * (ancho ? 0.36 : 0.3);
    cx = ancho ? W * 0.66 : W * 0.5;
    pasos = Math.round(Math.min(220, Math.max(90, W / 7)));
  }
  medir();
  addEventListener('resize', medir);

  const proyectar = (x, y, z) => [cx + (x * foco) / z, horizonte + ((ALTURA_CAMARA - y) * foco) / z];

  // Ratón en coordenadas del suelo de la escena
  const raton = { x: 99, z: 99, sx: 99, sz: 99, activo: false, px: 0, py: 0 };
  function alMover(e) {
    const r = lienzo.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    raton.px = px; raton.py = py;
    if (py <= horizonte + 4) { raton.activo = false; return; }
    const z = (ALTURA_CAMARA * foco) / (py - horizonte);
    raton.z = Math.min(Z_LEJOS, Math.max(Z_CERCA, z));
    raton.x = ((px - cx) * z) / foco;
    raton.activo = true;
    if (pista) pista.style.opacity = '0';
  }
  lienzo.closest('section').addEventListener('pointermove', alMover, { passive: true });
  lienzo.closest('section').addEventListener('pointerleave', () => { raton.activo = false; });

  // Anomalía: un canal empieza a desviarse; el sistema la marca cuando cruza el umbral
  const anomalia = { canal: -1, x: 0, inicio: 0, fuerza: 0, detectada: false };
  // la etiqueta no sigue la oscilación: se ancla a la envolvente y se desliza con suavidad
  const etiqueta = { x: 0, y: 0, opacidad: 0, lista: false };
  let proxima = 2.5;
  function nuevaAnomalia(t) {
    anomalia.canal = 6 + Math.floor(Math.random() * (CANALES - 14));
    anomalia.x = (Math.random() - 0.3) * 1.6;
    anomalia.inicio = t;
    anomalia.detectada = false;
  }

  const ruido = (x, z, t, k) =>
    Math.sin(x * 7.1 + t * 1.7 + k * 1.3) * 0.012 +
    Math.sin(x * 15.3 - t * 2.9 + k * 0.7) * 0.007 +
    Math.sin(x * 31 + t * 5.1 + k * 2.1) * 0.0035 +
    Math.sin(x * 2.3 + z * 0.8 - t * 0.6) * 0.02;

  function altura(x, z, t, k) {
    let y = ruido(x, z, t, k);
    if (raton.sx < 90) {
      const d2 = (x - raton.sx) ** 2 + ((z - raton.sz) * 0.55) ** 2;
      const campana = Math.exp(-d2 / 0.045);
      y += campana * (0.16 + Math.sin(Math.sqrt(d2) * 38 - t * 9) * 0.035);
    }
    if (k === anomalia.canal) {
      const d = x - anomalia.x;
      const env = Math.exp(-(d * d) / 0.02);
      y += env * anomalia.fuerza * (0.55 + 0.45 * Math.sin(x * 60 + t * 14));
    }
    return y;
  }

  const fondo = () => {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#132438'); g.addColorStop(0.45, '#0f1c2c'); g.addColorStop(1, '#0b131c');
    return g;
  };

  let ultimoEstado = '';
  function cuadro(t) {
    raton.sx += ((raton.activo ? raton.x : 99) - raton.sx) * (raton.activo && raton.sx < 90 ? 0.12 : 1);
    raton.sz += ((raton.activo ? raton.z : 99) - raton.sz) * (raton.activo && raton.sz < 90 ? 0.12 : 1);

    if (!reducido) {
      if (anomalia.canal < 0 && t > proxima) nuevaAnomalia(t);
      if (anomalia.canal >= 0) {
        const e = t - anomalia.inicio;
        anomalia.fuerza = e < 4 ? 0.12 * (e / 4) ** 2 : e < 7 ? 0.12 : 0.12 * Math.max(0, 1 - (e - 7) / 1.5);
        if (!anomalia.detectada && anomalia.fuerza > 0.03) anomalia.detectada = true;
        if (e > 8.5) { anomalia.canal = -1; anomalia.fuerza = 0; proxima = t + 3 + Math.random() * 3; }
      }
    }

    const relleno = fondo();
    ctx.fillStyle = relleno;
    ctx.fillRect(0, 0, W, H);

    // Línea de horizonte
    ctx.strokeStyle = 'rgba(5, 195, 221, .18)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, horizonte); ctx.lineTo(W, horizonte); ctx.stroke();

    let marca = null;
    const puntos = new Float32Array((pasos + 1) * 2);
    for (let k = CANALES - 1; k >= 0; k--) {
      const f = k / (CANALES - 1);
      const z = Z_CERCA + (Z_LEJOS - Z_CERCA) * f ** 1.35;
      const prof = 1 - f;
      for (let i = 0; i <= pasos; i++) {
        const x = X_MIN + ((X_MAX - X_MIN) * i) / pasos;
        const y = altura(x, z, t, k);
        const [sx, sy] = proyectar(x, y, z);
        puntos[i * 2] = sx; puntos[i * 2 + 1] = sy;
        if (k === anomalia.canal && anomalia.detectada && Math.abs(x - anomalia.x) < (X_MAX - X_MIN) / pasos) marca = z;
      }
      // ocultar las líneas de atrás
      ctx.beginPath();
      ctx.moveTo(puntos[0], puntos[1]);
      for (let i = 1; i <= pasos; i++) ctx.lineTo(puntos[i * 2], puntos[i * 2 + 1]);
      const [, base] = proyectar(0, -0.08, z);
      ctx.lineTo(puntos[pasos * 2], base); ctx.lineTo(puntos[0], base); ctx.closePath();
      ctx.fillStyle = relleno; ctx.fill();
      // trazo
      ctx.beginPath();
      ctx.moveTo(puntos[0], puntos[1]);
      for (let i = 1; i <= pasos; i++) ctx.lineTo(puntos[i * 2], puntos[i * 2 + 1]);
      const alerta = k === anomalia.canal && anomalia.detectada;
      ctx.strokeStyle = alerta ? `rgba(242, 179, 94, ${0.5 + 0.5 * prof})` : `rgba(5, 195, 221, ${0.12 + 0.7 * prof ** 1.4})`;
      ctx.lineWidth = alerta ? 1.6 : 0.6 + prof * 0.9;
      ctx.stroke();
    }

    // Marca de anomalía: anclada a la envolvente de la onda (sin la oscilación rápida)
    if (marca !== null) {
      const [ax, ay] = proyectar(anomalia.x, anomalia.fuerza * 0.55, marca);
      if (!etiqueta.lista) { etiqueta.x = ax; etiqueta.y = ay; etiqueta.lista = true; }
      etiqueta.x += (ax - etiqueta.x) * 0.06;
      etiqueta.y += (ay - etiqueta.y) * 0.06;
    }
    etiqueta.opacidad += ((marca !== null ? 1 : 0) - etiqueta.opacidad) * 0.06;
    if (marca === null && etiqueta.opacidad < 0.01) etiqueta.lista = false;
    if (etiqueta.lista && etiqueta.opacidad > 0.01) {
      const mx = etiqueta.x, my = etiqueta.y, o = etiqueta.opacidad;
      const pulso = reducido ? 0 : (t * 0.8) % 1;
      ctx.strokeStyle = `rgba(242, 179, 94, ${(0.9 - pulso * 0.8) * o})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(mx, my, 10 + pulso * 22, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(242, 179, 94, ${o})`;
      ctx.beginPath(); ctx.arc(mx, my, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(242, 179, 94, ${0.6 * o})`;
      ctx.beginPath(); ctx.moveTo(mx, my - 14); ctx.lineTo(mx, my - 54); ctx.lineTo(mx + 14, my - 54); ctx.stroke();
      ctx.font = '500 14px "Barlow Semi Condensed", sans-serif';
      ctx.fillStyle = `rgba(242, 179, 94, ${o})`;
      ctx.fillText('Anomalía anticipada', mx + 20, my - 49);
    }

    // Retícula del cursor
    if (raton.activo && raton.sx < 90) {
      const [rx, ry] = proyectar(raton.sx, 0, raton.sz);
      ctx.strokeStyle = 'rgba(233, 238, 242, .55)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(rx, ry, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rx - 26, ry); ctx.lineTo(rx - 20, ry); ctx.moveTo(rx + 20, ry); ctx.lineTo(rx + 26, ry);
      ctx.moveTo(rx, ry - 26); ctx.lineTo(rx, ry - 20); ctx.moveTo(rx, ry + 20); ctx.lineTo(rx, ry + 26);
      ctx.stroke();
    }

    const estado = anomalia.detectada && anomalia.canal >= 0 ? 'Anomalía anticipada' : 'Estable';
    if (estado !== ultimoEstado && datos.estado) {
      datos.estado.textContent = estado;
      datos.estado.classList.toggle('is-alerta', estado !== 'Estable');
      ultimoEstado = estado;
    }
  }

  let visible = true, corriendo = false;
  const inicio = performance.now();
  const bucle = (ahora) => {
    if (!visible) { corriendo = false; return; }
    cuadro(reducido ? 0 : (ahora - inicio) / 1000);
    requestAnimationFrame(bucle);
  };
  const arrancar = () => { if (!corriendo) { corriendo = true; requestAnimationFrame(bucle); } };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) arrancar(); }).observe(lienzo);
  arrancar();
})();
