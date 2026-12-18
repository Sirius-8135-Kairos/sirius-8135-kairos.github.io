/* Sirius 8135 · La brecha (Nosotros): el abismo y el puente
   Escena ligada al scroll, en perspectiva:
   1. Entre la plataforma de las empresas y la de la tecnología se abre un abismo.
      La tecnología acelera hacia el horizonte; las empresas avanzan lento y se detienen en el borde.
   2. Se construye un puente en tres tramos: Estrategia, Integración y Adopción humana.
   3. La tecnología cruza el puente e ilumina el lado de las empresas. */
(() => {
  const raiz = document.querySelector('[data-abismo]');
  if (!raiz) return;
  const lienzo = raiz.querySelector('canvas');
  const ctx = lienzo.getContext('2d');
  const pasos = [...raiz.querySelectorAll('[data-paso]')];
  const indice = [...raiz.querySelectorAll('.abismo__indice li')];
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const suave = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mezcla = (a, b, t) => a + (b - a) * t;
  const fuente = (peso, px) => `${peso} ${px}px "Barlow Semi Condensed", sans-serif`;

  let W = 0, H = 0, dpr = 1, f = 0, hor = 0, cx = 0, angosto = false;
  function medir() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = lienzo.clientWidth; H = lienzo.clientHeight;
    lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    angosto = W < 860;
    f = angosto ? Math.max(W * 1.05, H * 0.62) : Math.max(W * 0.5, H * 0.95);
    hor = H * (angosto ? 0.2 : 0.3);
    cx = angosto ? W * 0.5 : W * 0.5;
  }
  medir();
  addEventListener('resize', medir);

  // Cámara
  const ALTO_CAM = 1.2;
  let camX = 0, camY = 0;
  const P = (x, y, z) => [cx + ((x - camX) * f) / z, hor + ((ALTO_CAM + camY - y) * f) / z];

  const raton = { x: 0, y: 0, sx: 0, sy: 0 };
  raiz.addEventListener('pointermove', (e) => { raton.x = e.clientX / innerWidth - 0.5; raton.y = e.clientY / innerHeight - 0.5; }, { passive: true });

  // Geometría
  const Z_CERCA = 0.9, Z_BORDE = 2.6, Z_FONDO = 26;
  const COLUMNAS = [];
  for (let x = -4.2; x <= 4.21; x += 0.42) COLUMNAS.push(+x.toFixed(2));
  const COLUMNAS_LEJOS = [];
  for (let x = -9.6; x <= 9.61; x += 0.6) COLUMNAS_LEJOS.push(+x.toFixed(2));
  const rampa = (z, zB) => Math.min(1.25, 0.055 * (Math.exp(0.19 * (z - zB)) - 1)); // la tecnología se eleva y acelera
  const TRAMOS = ['Estrategia', 'Integración', 'Adopción humana'];
  const ANCHO_PUENTE = 0.36;

  // Partículas
  const estelas = Array.from({ length: 70 }, (_, i) => ({ col: COLUMNAS[(i * 7) % COLUMNAS.length], fase: (i * 0.618) % 1, vel: 0.16 + ((i * 37) % 11) / 60 }));
  const pasantes = Array.from({ length: 90 }, (_, i) => ({ col: COLUMNAS[(i * 5) % COLUMNAS.length], fase: (i * 0.381) % 1, vel: 0.05 + ((i * 13) % 7) / 220 }));
  const cruces = Array.from({ length: 26 }, (_, i) => ({ fase: i / 26, lado: ((i * 7) % 5) / 4 - 0.5 }));

  function linea(puntos, estilo, ancho) {
    ctx.strokeStyle = estilo; ctx.lineWidth = ancho;
    ctx.beginPath();
    puntos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }

  function rotulo(texto, x, y, color, alinear = 'left', tam = 15) {
    ctx.font = fuente(500, tam);
    ctx.textAlign = alinear;
    ctx.fillStyle = color;
    // que el rótulo nunca se salga del lienzo
    if (alinear === 'left') x = Math.max(12, Math.min(x, W - ctx.measureText(texto).width - 14));
    ctx.fillText(texto, x, y);
    ctx.textAlign = 'left';
  }

  function cuadro(p, t) {
    raton.sx += (raton.x - raton.sx) * 0.05; raton.sy += (raton.y - raton.sy) * 0.05;
    camX = (angosto ? -0.35 : -0.9) + raton.sx * 0.5; // vista en tres cuartos: el puente se lee en escorzo
    camY = -raton.sy * 0.25 + 0.15 * suave(0.82, 1, p);

    const abre = suave(0.02, 0.17, p);
    const zB = Z_BORDE + 0.12 + 2.5 * abre;                 // borde lejano: el abismo se abre
    const tramo = TRAMOS.map((_, k) => suave(0.2 + k * 0.2, 0.36 + k * 0.2, p));
    const cierre = suave(0.82, 0.97, p);                     // la tecnología cruza

    // Fondo y cielo
    const fondo = ctx.createLinearGradient(0, 0, 0, H);
    fondo.addColorStop(0, '#0b131c'); fondo.addColorStop(0.3, '#10202f'); fondo.addColorStop(1, '#0b131c');
    ctx.fillStyle = fondo; ctx.fillRect(0, 0, W, H);
    const halo = ctx.createRadialGradient(cx, hor, 0, cx, hor, W * 0.6);
    halo.addColorStop(0, `rgba(5, 195, 221, ${0.16 + 0.08 * cierre})`); halo.addColorStop(1, 'rgba(5, 195, 221, 0)');
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);

    // ---- Plataforma de la tecnología ----
    const filasLejos = [];
    for (let k = 0; k < 26; k++) filasLejos.push(zB + (Z_FONDO - zB) * (k / 25) ** 1.8);
    COLUMNAS_LEJOS.forEach((x) => {
      const pts = filasLejos.map((z) => P(x, rampa(z, zB), z));
      linea(pts, `rgba(5, 195, 221, ${0.1 + 0.28 * Math.max(0, 1 - Math.abs(x) / 7)})`, 1);
    });
    filasLejos.forEach((z, k) => {
      const y = rampa(z, zB);
      const a = P(-9.6, y, z), b = P(9.6, y, z);
      linea([a, b], `rgba(5, 195, 221, ${0.08 + 0.3 * (1 - k / 25)})`, 1);
    });
    // estelas que aceleran hacia el horizonte
    estelas.forEach((e) => {
      const u = reducido ? e.fase : (e.fase + t * e.vel) % 1;
      const z0 = zB + 0.2 + (Z_FONDO - zB) * u ** 2.2;
      const z1 = z0 + 0.4 + 4 * u ** 2;
      const a = P(e.col, rampa(z0, zB) + 0.01, z0), b = P(e.col, rampa(z1, zB) + 0.01, z1);
      const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      g.addColorStop(0, 'rgba(140, 240, 255, 0)'); g.addColorStop(1, `rgba(170, 245, 255, ${0.9 * (1 - u) ** 0.5})`);
      ctx.strokeStyle = g; ctx.lineWidth = 1.6 * (1 - u) + 0.4;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    });

    // ---- El abismo ----
    const [, yLejos] = P(0, 0, zB);
    const [, yCerca] = P(0, 0, Z_BORDE);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, yLejos, W, Math.max(0, yCerca - yLejos)); ctx.clip();
    const vacio = ctx.createLinearGradient(0, yLejos, 0, yCerca);
    vacio.addColorStop(0, '#07101a'); vacio.addColorStop(1, '#020509');
    ctx.fillStyle = vacio; ctx.fillRect(0, yLejos, W, yCerca - yLejos);
    // pared del lado tecnológico, hundiéndose en la oscuridad
    COLUMNAS_LEJOS.forEach((x) => {
      const a = P(x, 0, zB), b = P(x, -5, zB);
      const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      g.addColorStop(0, 'rgba(5, 195, 221, .35)'); g.addColorStop(0.35, 'rgba(5, 195, 221, 0)');
      ctx.strokeStyle = g; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    });
    for (let k = 1; k < 6; k++) {
      const y = -k * 0.35;
      linea([P(-9.6, y, zB), P(9.6, y, zB)], `rgba(5, 195, 221, ${0.22 * (1 - k / 6) ** 2})`, 1);
    }
    ctx.restore();
    linea([P(-9.6, 0, zB), P(9.6, 0, zB)], 'rgba(5, 195, 221, .85)', 1.4);

    // ---- Plataforma de las empresas ----
    const tinta = (a) => `rgba(${Math.round(mezcla(233, 5, cierre))}, ${Math.round(mezcla(238, 195, cierre))}, ${Math.round(mezcla(242, 221, cierre))}, ${a})`;
    ctx.fillStyle = '#0d1823';
    const c0 = P(-6, 0, Z_BORDE), c1 = P(6, 0, Z_BORDE);
    ctx.fillRect(0, c0[1], W, H - c0[1]);
    const filasCerca = [];
    for (let z = Z_BORDE; z >= Z_CERCA - 0.01; z -= 0.28) filasCerca.push(z);
    COLUMNAS.forEach((x) => linea([P(x, 0, Z_BORDE), P(x, 0, Z_CERCA * 0.6)], tinta(0.1 + 0.16 * cierre), 1));
    filasCerca.forEach((z) => linea([P(-6, 0, z), P(6, 0, z)], tinta(0.08 + 0.14 * cierre), 1));
    linea([c0, c1], 'rgba(233, 238, 242, .7)', 1.4);
    // las empresas avanzan despacio y se detienen en el borde
    pasantes.forEach((e) => {
      const u = reducido ? e.fase : (e.fase + t * e.vel) % 1;
      const z = mezcla(Z_CERCA * 0.7, Z_BORDE - 0.04, u);
      const [x, y] = P(e.col, 0, z);
      const alfa = (1 - u ** 6) * 0.6 * (1 - cierre);
      if (alfa < 0.02) return;
      ctx.fillStyle = `rgba(233, 238, 242, ${alfa})`;
      ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
    });

    // ---- El puente ----
    const zDe = (u) => mezcla(Z_BORDE, zB, u);
    tramo.forEach((s, k) => {
      if (s <= 0.001) return;
      const u0 = k / 3, u1 = u0 + s / 3;
      const activo = p >= 0.2 + k * 0.2 && p < 0.4 + k * 0.2;
      const rgb = activo ? '5, 195, 221' : '200, 236, 244';
      const color = (a) => `rgba(${rgb}, ${a})`;
      const N = 18;
      [-ANCHO_PUENTE, ANCHO_PUENTE].forEach((lx) => {
        const tablero = [], arco = [];
        for (let i = 0; i <= N; i++) {
          const u = mezcla(u0, u1, i / N), loc = (u - u0) * 3;
          tablero.push(P(lx, 0, zDe(u)));
          arco.push(P(lx, 0.2 * Math.sin(Math.PI * loc), zDe(u)));
        }
        linea(tablero, color(0.95), 1.6);
        linea(arco, color(0.8), 1);
        for (let i = 1; i < N; i += 2) {
          const u = mezcla(u0, u1, i / N), loc = (u - u0) * 3;
          linea([P(lx, 0, zDe(u)), P(lx, 0.2 * Math.sin(Math.PI * loc), zDe(u))], color(0.4), 1);
        }
      });
      // tablero
      const t0 = zDe(u0), t1 = zDe(u1);
      ctx.fillStyle = color(0.08);
      ctx.beginPath();
      [P(-ANCHO_PUENTE, 0, t0), P(ANCHO_PUENTE, 0, t0), P(ANCHO_PUENTE, 0, t1), P(-ANCHO_PUENTE, 0, t1)].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.fill();
      for (let i = 0; i <= N; i += 2) {
        const z = zDe(mezcla(u0, u1, i / N));
        linea([P(-ANCHO_PUENTE, 0, z), P(ANCHO_PUENTE, 0, z)], color(0.5), 1);
      }
      // punta en construcción
      if (s < 0.999) {
        const [x, y] = P(0, 0, zDe(u1));
        const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
        g.addColorStop(0, 'rgba(160, 240, 255, .9)'); g.addColorStop(1, 'rgba(5, 195, 221, 0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
      }
      // nombre del tramo
      const zm = zDe(u0 + 1 / 6);
      const [ax, ay] = P(ANCHO_PUENTE + 0.08, 0.02, zm);
      const alfa = suave(0.5, 1, s);
      const lx = ax + (angosto ? 30 : 96);
      ctx.strokeStyle = `rgba(233, 238, 242, ${0.4 * alfa})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(lx - 8, ay); ctx.stroke();
      rotulo(TRAMOS[k], lx, ay + 5, activo ? `rgba(5, 195, 221, ${alfa})` : `rgba(233, 238, 242, ${0.8 * alfa})`, 'left', angosto ? 13 : 16);
    });

    // la tecnología cruza hacia las empresas
    if (cierre > 0.001) {
      cruces.forEach((c) => {
        const u = reducido ? c.fase : (c.fase + t * 0.22) % 1;
        const z = mezcla(zB + 1.5, Z_CERCA * 0.7, u);
        const x = c.lado * ANCHO_PUENTE * 1.2 * (z < Z_BORDE ? 1 + (Z_BORDE - z) * 3 : 1);
        const [px, py] = P(x, 0.02, z);
        const g = ctx.createRadialGradient(px, py, 0, px, py, 9);
        g.addColorStop(0, `rgba(170, 245, 255, ${cierre})`); g.addColorStop(1, 'rgba(5, 195, 221, 0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fill();
      });
    }

    // ---- Rótulos de la escena ----
    const fueraDeTexto = (x) => (angosto ? x : Math.max(x, W * 0.42));
    const rot = 1 - suave(0.86, 0.95, p);
    const [tx, ty] = P(1.4, rampa(9, zB), 9);
    rotulo('Velocidad del cambio tecnológico', fueraDeTexto(tx), ty - 14, `rgba(5, 195, 221, ${0.9 * suave(0, 0.1, p)})`, 'left', angosto ? 13 : 16);
    const [ex, ey] = P(-1.2, 0, 1.45);
    rotulo('Capacidad de adopción de las empresas', fueraDeTexto(ex), Math.min(H - 24, ey), `rgba(233, 238, 242, ${0.75 * suave(0, 0.1, p) * rot})`, 'left', angosto ? 13 : 16);
    const nombre = suave(0.08, 0.17, p) * (1 - suave(0.2, 0.3, p));
    if (nombre > 0.01) {
      const [nx] = P(-1.6, -0.6, (Z_BORDE + zB) / 2);
      ctx.font = fuente(300, angosto ? 26 : 38);
      ctx.fillStyle = `rgba(242, 179, 94, ${nombre})`;
      ctx.textAlign = 'center';
      ctx.fillText('La brecha', angosto ? W * 0.5 : fueraDeTexto(nx), (yLejos + yCerca) / 2 + 12);
      ctx.textAlign = 'left';
    }

    // legibilidad del texto en móvil
    if (angosto) {
      const v = ctx.createLinearGradient(0, H * 0.5, 0, H);
      v.addColorStop(0, 'rgba(11, 19, 28, 0)'); v.addColorStop(0.45, 'rgba(11, 19, 28, .9)'); v.addColorStop(1, 'rgba(11, 19, 28, .97)');
      ctx.fillStyle = v; ctx.fillRect(0, H * 0.5, W, H * 0.5);
    }
  }

  // Progreso del scroll y paso activo
  let pasoActual = -1;
  function progreso() {
    const r = raiz.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - innerHeight));
  }
  function actualizarPaso(p) {
    const k = p < 0.2 ? 0 : p < 0.4 ? 1 : p < 0.6 ? 2 : p < 0.8 ? 3 : 4;
    if (k === pasoActual) return;
    pasoActual = k;
    pasos.forEach((el) => el.classList.toggle('is-activo', +el.dataset.paso === k));
    indice.forEach((el, i) => el.classList.toggle('is-activo', i <= k));
  }

  let visible = false, corriendo = false, pSuave = progreso();
  const inicio = performance.now();
  const bucle = (ahora) => {
    if (!visible) { corriendo = false; return; }
    const p = progreso();
    pSuave += (p - pSuave) * (reducido ? 1 : 0.12);
    actualizarPaso(p);
    cuadro(pSuave, (ahora - inicio) / 1000);
    requestAnimationFrame(bucle);
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !corriendo) { corriendo = true; requestAnimationFrame(bucle); }
  }, { rootMargin: '100px 0px' }).observe(raiz);
  actualizarPaso(progreso());
})();
