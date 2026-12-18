/* Sirius 8135 · Servicios
   1) Simulación ilustrativa del monitoreo predictivo de un motor.
   2) Flujo animado de un agente de IA entre sistemas. */
(() => {
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dec = (n, d = 1) => new Intl.NumberFormat('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);

  /* ---------- 1. Monitoreo predictivo ---------- */
  const monitor = document.getElementById('monitor');
  if (monitor) {
    const onda = document.getElementById('monitor-onda');
    const espectro = document.getElementById('monitor-espectro');
    const co = onda.getContext('2d'), ce = espectro.getContext('2d');
    const el = (id) => document.getElementById(id);
    const salud = el('monitor-salud'), arco = el('monitor-arco');
    const rms = el('m-rms'), temp = el('m-temp'), corr = el('m-corr');
    const alerta = el('monitor-alerta'), eventos = el('monitor-eventos');
    const botones = [...monitor.querySelectorAll('[data-modo]')];
    const F1 = 29.7; // 1.780 rpm
    const MODOS = {
      normal: { texto: '' },
      mecanica: { texto: 'Patrón de falla mecánica (rodamiento y desbalance)' },
      electrica: { texto: 'Patrón de falla eléctrica en el estator' },
      termica: { texto: 'Sobretemperatura progresiva del devanado' }
    };
    const sev = { mecanica: 0, electrica: 0, termica: 0 };
    let modo = 'normal', alertado = false, t0 = 0, barras = [];

    const hora = () => new Date().toLocaleTimeString('es-CO', { hour12: false });
    function evento(texto, tipo = '') {
      const li = document.createElement('li');
      li.className = tipo;
      li.innerHTML = `<time>${hora()}</time><span>${texto}</span>`;
      eventos.prepend(li);
      while (eventos.children.length > 4) eventos.lastChild.remove();
    }
    evento('Activo conectado. Monitoreo 24/7 en curso.');

    botones.forEach((b) => b.addEventListener('click', () => {
      modo = b.dataset.modo;
      botones.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (modo === 'normal') evento('Condición normal restablecida.');
      else evento(`Simulando: ${b.textContent.toLowerCase()}.`);
      if (reducido) Object.keys(sev).forEach((k) => { sev[k] = k === modo ? 1 : 0; });
    }));

    const ajustar = (c) => {
      const d = Math.min(devicePixelRatio || 1, 2);
      c.width = Math.round(c.clientWidth * d); c.height = Math.round(c.clientHeight * d);
      c.getContext('2d').setTransform(d, 0, 0, d, 0, 0);
    };
    const medir = () => { ajustar(onda); ajustar(espectro); };
    medir();
    addEventListener('resize', medir);

    function senal(t) {
      const m = sev.mecanica, e = sev.electrica, th = sev.termica;
      let y = (1 + 2.2 * m + 0.3 * th) * Math.sin(2 * Math.PI * F1 * t) + 0.3 * Math.sin(4 * Math.PI * F1 * t + 1);
      // ruido fijo en el tiempo: la traza se desplaza sin titilar
      const q = Math.sin(t * 91731.7) * 43758.5453;
      y += (q - Math.floor(q) - 0.5) * 0.25;
      if (m > 0) {
        const T = 1 / (3.58 * F1), fase = t % T;
        y += m * 1.8 * Math.exp(-fase / 0.0016) * Math.sin(2 * Math.PI * 1900 * t);
      }
      if (e > 0) y += e * (0.9 * Math.sin(2 * Math.PI * 120 * t) + 0.35 * Math.sin(2 * Math.PI * (F1 - 1.2) * t));
      return y;
    }
    const picos = () => {
      const m = sev.mecanica, e = sev.electrica, th = sev.termica;
      return [
        [F1, 1 + 2.2 * m + 0.3 * th], [2 * F1, 0.3 + 0.4 * m], [3 * F1, 0.12 + 0.3 * m],
        [120, 0.06 + 0.9 * e], [240, 0.03 + 0.35 * e], [F1 * 3.58, 0.05 + 0.8 * m], [F1 * 7.16, 0.03 + 0.45 * m],
        [60, 0.05 + 0.2 * e]
      ];
    };

    function rejilla(c, w, h) {
      c.strokeStyle = 'rgba(159, 176, 192, .1)'; c.lineWidth = 1;
      for (let i = 1; i < 8; i++) { const x = (w * i) / 8; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
      for (let i = 1; i < 4; i++) { const y = (h * i) / 4; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    }

    function cuadro(dt) {
      // severidad: sube en la falla elegida y baja en las demás
      Object.keys(sev).forEach((k) => {
        const objetivo = k === modo ? 1 : 0;
        sev[k] += (objetivo - sev[k]) * Math.min(1, dt * (objetivo ? 0.22 : 0.9));
      });
      const maxSev = Math.max(sev.mecanica, sev.electrica, sev.termica);
      const enAlerta = maxSev > 0.35;
      const color = enAlerta ? '#f2b35e' : '#05c3dd';

      // forma de onda
      const w = onda.clientWidth, h = onda.clientHeight;
      co.clearRect(0, 0, w, h); rejilla(co, w, h);
      t0 += reducido ? 0 : dt * 0.035; // desplazamiento lento: acompaña la lectura sin distraer
      co.strokeStyle = color; co.lineWidth = 1.3; co.beginPath();
      const N = Math.round(w / 1.5), ventana = 0.2;
      for (let i = 0; i <= N; i++) {
        const t = t0 + (ventana * i) / N;
        const y = h / 2 - (senal(t) / 6.5) * (h / 2) * 0.9;
        i ? co.lineTo((w * i) / N, y) : co.moveTo(0, y);
      }
      co.stroke();

      // espectro
      const we = espectro.clientWidth, he = espectro.clientHeight;
      ce.clearRect(0, 0, we, he); rejilla(ce, we, he);
      const B = Math.max(40, Math.round(we / 7)), FMAX = 300, ps = picos();
      if (barras.length !== B) barras = new Array(B).fill(0);
      for (let b = 0; b < B; b++) {
        const f = (FMAX * (b + 0.5)) / B;
        let a = 0.02 + Math.random() * 0.02;
        ps.forEach(([fp, ap]) => { a += ap * Math.exp(-(((f - fp) / 3) ** 2)); });
        barras[b] += (a - barras[b]) * Math.min(1, dt * 2.5);
        a = barras[b];
        const alto = Math.min(1, a / 3.6) * (he - 18);
        ce.fillStyle = a > 0.8 && enAlerta ? '#f2b35e' : 'rgba(5, 195, 221, .85)';
        ce.fillRect((we * b) / B + 1, he - 16 - alto, we / B - 2, alto);
      }
      ce.fillStyle = 'rgba(159, 176, 192, .7)'; ce.font = '11px Barlow, sans-serif';
      [0, 100, 200, 300].forEach((f) => ce.fillText(`${f} Hz`, (we * f) / FMAX + (f === 300 ? -36 : f ? -18 : 2), he - 3));

      // lecturas
      const s = Math.round(98 - 57 * maxSev);
      salud.textContent = s;
      arco.style.strokeDashoffset = String(1 - s / 100);
      arco.style.stroke = s < 70 ? '#f2b35e' : '#05c3dd';
      rms.textContent = `${dec(1.4 + 5.7 * sev.mecanica + 1.5 * sev.electrica + 0.6 * sev.termica)} mm/s`;
      temp.textContent = `${dec(62 + 33 * sev.termica + 6 * sev.mecanica + 9 * sev.electrica, 0)} °C`;
      corr.textContent = `${dec(88 + 11 * sev.electrica + 4 * sev.termica + (reducido ? 0 : Math.sin(performance.now() / 300) * 0.6 * (1 + 3 * sev.electrica)), 1)} A`;

      if (enAlerta && !alertado) {
        alertado = true;
        alerta.innerHTML = `<strong>Alerta temprana</strong><span>${MODOS[modo].texto}</span>`;
        monitor.classList.add('is-alerta');
        evento(MODOS[modo].texto, 'alerta');
        setTimeout(() => alertado && evento('Notificación enviada a la app móvil.'), 900);
        setTimeout(() => alertado && evento('Mantenimiento preventivo sugerido.'), 1900);
      } else if (!enAlerta && alertado && maxSev < 0.2) {
        alertado = false;
        alerta.innerHTML = '';
        monitor.classList.remove('is-alerta');
      }
    }

    let visible = false, corriendo = false, previo = 0;
    const bucle = (a) => {
      if (!visible) { corriendo = false; return; }
      const dt = previo ? Math.min(0.1, (a - previo) / 1000) : 0.016; previo = a;
      cuadro(dt);
      requestAnimationFrame(bucle);
    };
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !corriendo) { corriendo = true; previo = 0; requestAnimationFrame(bucle); }
    }, { rootMargin: '100px 0px' }).observe(monitor);
  }

  /* ---------- Subencabezado de la línea de servicio actual ---------- */
  const sub = document.querySelector('[data-subcabecera]');
  if (sub) {
    const secciones = [...document.querySelectorAll('[data-linea]')];
    const lineas = [...new Set(secciones.map((x) => x.dataset.linea))];
    const titulos = [...sub.querySelectorAll('.subcabecera__titulo')];
    const enlaces = [...sub.querySelectorAll('.subcabecera__lineas a')];
    let actual = null;
    const marcar = (id) => {
      if (id === actual) return;
      const ahora = lineas.indexOf(id);
      actual = id;
      sub.classList.toggle('is-visible', !!id);
      titulos.forEach((t) => {
        const k = lineas.indexOf(t.dataset.para);
        t.classList.toggle('is-actual', k === ahora);
        // las líneas ya leídas salen hacia arriba; las siguientes esperan abajo
        t.classList.toggle('is-pasado', k < ahora);
        t.setAttribute('aria-hidden', String(k !== ahora));
      });
      enlaces.forEach((a) => (a.dataset.para === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    };
    const revisar = () => {
      const tope = 74 + 54;
      let id = null, inicio = 0, fin = 0;
      for (const l of lineas) {
        const de = secciones.filter((x) => x.dataset.linea === l);
        const a = de[0].getBoundingClientRect().top, b = de[de.length - 1].getBoundingClientRect().bottom;
        if (a <= tope && b > tope) { id = l; inicio = a; fin = b; }
      }
      marcar(id);
      if (id) sub.style.setProperty('--avance', Math.min(1, Math.max(0, (tope - inicio) / (fin - inicio))).toFixed(4));
    };
    addEventListener('scroll', revisar, { passive: true });
    addEventListener('resize', revisar);
    revisar();
  }

  /* ---------- 2. Flujo del agente ---------- */
  const flujo = document.getElementById('flujo');
  if (flujo) {
    const rutas = [...flujo.querySelectorAll('.flujo__ruta')];
    const capa = flujo.querySelector('.flujo__pulsos');
    const NS = 'http://www.w3.org/2000/svg';
    const pulsos = rutas.map((ruta, i) => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', '3.5');
      capa.appendChild(c);
      return { ruta, c, largo: ruta.getTotalLength(), fase: (i * 0.23) % 1, salida: ruta.classList.contains('flujo__ruta--salida') };
    });
    flujo.querySelectorAll('[data-nodo]').forEach((n) => {
      n.addEventListener('mouseenter', () => flujo.classList.add('is-foco', `foco-${n.dataset.nodo}`));
      n.addEventListener('mouseleave', () => flujo.setAttribute('class', flujo.getAttribute('class').replace(/\s?(is-foco|foco-\S+)/g, '')));
    });
    let visible = false, corriendo = false;
    const inicio = performance.now();
    const bucle = (a) => {
      if (!visible) { corriendo = false; return; }
      const t = (a - inicio) / 1000;
      pulsos.forEach((p) => {
        // entradas primero, luego el agente responde por las salidas
        let u = ((t * 0.32 + p.fase) % 1);
        if (p.salida) u = ((t * 0.32 + p.fase + 0.5) % 1);
        const pt = p.ruta.getPointAtLength(u * p.largo);
        p.c.setAttribute('cx', pt.x); p.c.setAttribute('cy', pt.y);
        p.c.setAttribute('opacity', String(Math.sin(u * Math.PI)));
      });
      requestAnimationFrame(bucle);
    };
    if (!reducido) new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !corriendo) { corriendo = true; requestAnimationFrame(bucle); }
    }).observe(flujo);
  }
})();
