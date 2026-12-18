/* Sirius 8135 · Visualización arquitectónica: interfaz de la página */
import * as THREE from 'three';
import { crearMundo, crearVista, clamp, suave, mezcla, azar, METROS } from './escena.js';

const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const punteroFino = matchMedia('(hover: hover) and (pointer: fine)').matches;
const movil = matchMedia('(max-width: 860px)').matches;
const PROYECTOS = window.PROYECTOS || [];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const numero = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const hora = (sol) => {
  const h = 18 - sol / 15; // ciudad ecuatorial: el sol baja ~15° por hora
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  return `${String(hh + (mm === 60 ? 1 : 0)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`;
};

/* ---------- Desplazamiento suave: lo provee /assets/js/sirius.js ---------- */
const lenis = window.Sirius?.lenis || null;
const irA = (destino, duracion) => window.Sirius ? window.Sirius.irA(destino, duracion) : (typeof destino === 'number' ? scrollTo(0, destino) : destino.scrollIntoView());

/* ---------- Imagen de respaldo (sin WebGL) ---------- */
function fachadaSVG(semilla = 1) {
  const r = azar(semilla);
  const W = 320, H = 180, suelo = 156;
  let trazos = '', luces = '';
  let x = 40 + r() * 30;
  for (let b = 0; b < 2; b++) {
    const ancho = 60 + r() * 60, pisos = 8 + Math.floor(r() * 12);
    const alto = Math.min(pisos * 7, suelo - 18), ap = alto / pisos, top = suelo - alto, cols = Math.round(ancho / 11);
    trazos += `<rect x="${x}" y="${top}" width="${ancho}" height="${alto}"/>`;
    for (let p = 0; p < pisos; p++) for (let c = 0; c < cols; c++) if (r() < 0.35)
      luces += `<rect x="${(x + c * ancho / cols + 2).toFixed(1)}" y="${(top + p * ap + 1.5).toFixed(1)}" width="${(ancho / cols - 4).toFixed(1)}" height="${(ap - 3).toFixed(1)}"/>`;
    x += ancho + 20;
  }
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="${W}" height="${H}" fill="#1c2b3d"/><g fill="#f2b35e" opacity=".8">${luces}</g><g fill="none" stroke="#9fb0c0" stroke-width=".6">${trazos}</g><rect y="${suelo}" width="${W}" height="${H - suelo}" fill="#141d27"/></svg>`;
}
const imagenProyecto = (p) => p.poster
  ? `<img src="${esc(p.poster)}" alt="" loading="lazy" decoding="async">`
  : p._render ? `<img src="${p._render}" alt="" decoding="async">` : fachadaSVG(p.semilla || 1);

/* ---------- Índice de proyectos ---------- */
const indice = document.getElementById('indice');
document.getElementById('conteo').textContent = PROYECTOS.length === 1 ? '1 proyecto' : `${PROYECTOS.length} proyectos`;
function pintarIndice() {
  indice.innerHTML = PROYECTOS.map((p, i) => `
    <li><button class="fila" type="button" data-i="${i}">
      <span class="fila__miniatura">${imagenProyecto(p)}</span>
      <span class="fila__titulo">${esc(p.titulo)}</span>
      <span class="fila__tipo">${esc(p.tipo)}</span>
      <span class="fila__lugar">${esc(p.ciudad)}</span>
      <span class="fila__anio">${esc(p.anio)}</span>
    </button></li>`).join('');
  const filas = [...indice.querySelectorAll('.fila')];
  filas.forEach((fila) => {
    const i = Number(fila.dataset.i);
    const marcar = () => { filas.forEach((f) => f.classList.toggle('is-activa', f === fila)); indice.classList.add('is-hover'); };
    fila.addEventListener('mouseenter', () => { marcar(); if (punteroFino) { mostrarVista(i); vista.classList.add('is-visible'); } });
    fila.addEventListener('focus', marcar);
    fila.addEventListener('click', () => abrirVisor(i));
  });
  vistaActual = -1;
}
const vista = document.getElementById('vista');
const vistaMedia = document.getElementById('vista-media');
let vistaActual = -1;
function mostrarVista(i) {
  if (i === vistaActual) return;
  vistaActual = i;
  const p = PROYECTOS[i];
  vistaMedia.innerHTML = p.preview
    ? `<video src="${esc(p.preview)}" muted loop playsinline autoplay preload="auto"></video>`
    : imagenProyecto(p);
}
const apagarIndice = () => {
  indice.classList.remove('is-hover');
  indice.querySelectorAll('.fila').forEach((f) => f.classList.remove('is-activa'));
  vista.classList.remove('is-visible');
};
indice.addEventListener('mouseleave', apagarIndice);
indice.addEventListener('focusout', (e) => { if (!indice.contains(e.relatedTarget)) apagarIndice(); });
pintarIndice();

if (punteroFino) {
  const raton = { x: innerWidth / 2, y: innerHeight / 2 }, pos = { ...raton };
  addEventListener('pointermove', (e) => { raton.x = e.clientX; raton.y = e.clientY; }, { passive: true });
  const seguir = () => {
    const k = reducido ? 1 : 0.14, dx = raton.x - pos.x;
    pos.x += dx * k; pos.y += (raton.y - pos.y) * k;
    const w = vista.offsetWidth, h = vista.offsetHeight;
    const x = clamp(pos.x + 36, 16, innerWidth - w - 16), y = clamp(pos.y - h / 2, 90, innerHeight - h - 16);
    vista.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${reducido ? 0 : clamp(dx * 0.02, -4, 4)}deg)`;
    requestAnimationFrame(seguir);
  };
  requestAnimationFrame(seguir);
}

/* ---------- Caso destacado ---------- */
const iDestacado = Math.max(0, PROYECTOS.findIndex((p) => p.destacado));
function pintarDestacado() {
  const p = PROYECTOS[iDestacado];
  if (!p) { document.getElementById('destacado').hidden = true; return; }
  document.getElementById('destacado-titulo').textContent = p.titulo;
  document.getElementById('destacado-desc').textContent = p.descripcion || '';
  document.getElementById('destacado-ficha').innerHTML = `<dt>Entregable</dt><dd>${esc(p.tipo)}</dd><dt>Ciudad</dt><dd>${esc(p.ciudad)}</dd><dt>Año</dt><dd>${esc(p.anio)}</dd>`;
  const img = p.posterDestacado || p.poster || p._renderAncho;
  document.getElementById('destacado-imagen').innerHTML = img ? `<img src="${esc(img)}" alt="">` : fachadaSVG(p.semilla || 1);
}
pintarDestacado();
document.getElementById('destacado-abrir').addEventListener('click', () => abrirVisor(iDestacado));

/* ---------- Visor de video ---------- */
const visor = document.getElementById('visor');
const visorVideo = document.getElementById('visor-video');
let visorIndice = 0, foco = null;
function reproductor(p) {
  const v = p.video || {}, id = encodeURIComponent(v.id || ''), titulo = esc(p.titulo);
  const marco = (src) => `<iframe src="${src}" title="Video: ${titulo}" allow="autoplay; fullscreen; picture-in-picture; xr-spatial-tracking" allowfullscreen></iframe>`;
  if (v.fuente === 'vimeo' && v.id) return marco(`https://player.vimeo.com/video/${id}?autoplay=1&dnt=1&title=0&byline=0&portrait=0&color=05c3dd`);
  if (v.fuente === 'youtube' && v.id) return marco(`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`);
  if (v.fuente === 'drive' && v.id) return marco(`https://drive.google.com/file/d/${id}/preview`);
  if (v.fuente === 'mp4' && v.id) return `<video src="${esc(v.id)}" controls autoplay playsinline${p.poster ? ` poster="${esc(p.poster)}"` : ''}></video>`;
  return `<div class="visor__vacio">${imagenProyecto(p)}<p>El video de este proyecto se publicará pronto. Si quieres verlo antes, escríbenos y te lo enviamos.</p></div>`;
}
function pintarVisor() {
  const p = PROYECTOS[visorIndice];
  document.getElementById('visor-titulo').textContent = p.titulo;
  document.getElementById('visor-meta').innerHTML = `<span>${esc(p.tipo)}</span><span>${esc(p.ciudad)}</span><span>${esc(p.anio)}</span>`;
  document.getElementById('visor-desc').textContent = p.descripcion || '';
  visorVideo.innerHTML = reproductor(p);
}
function abrirVisor(i) { foco = document.activeElement; visorIndice = i; pintarVisor(); visor.showModal(); lenis?.stop(); }
const moverVisor = (d) => { visorIndice = (visorIndice + d + PROYECTOS.length) % PROYECTOS.length; pintarVisor(); };
visor.addEventListener('close', () => { visorVideo.innerHTML = ''; lenis?.start(); foco?.focus(); });
document.getElementById('visor-cerrar').addEventListener('click', () => visor.close());
document.getElementById('visor-ant').addEventListener('click', () => moverVisor(-1));
document.getElementById('visor-sig').addEventListener('click', () => moverVisor(1));
visor.addEventListener('keydown', (e) => {
  if (e.target.closest('video')) return;
  if (e.key === 'ArrowRight') moverVisor(1);
  if (e.key === 'ArrowLeft') moverVisor(-1);
});

/* ---------- Hero: plano → volumen → luz → recorrido ---------- */
const hero = document.querySelector('.hero');
const heroTexto = document.getElementById('hero-texto');
const barra = document.getElementById('barra');
const pista = document.getElementById('pista');
const etapas = [...document.querySelectorAll('.etapa')];
const hud = {
  modo: document.getElementById('hud-modo'), hora: document.getElementById('hud-hora'),
  altura: document.getElementById('hud-altura'), fov: document.getElementById('hud-fov'),
  reticula: document.getElementById('hud-reticula')
};
const PUNTOS_ETAPA = [0.03, 0.3, 0.62, 1];
let progresoManual = reducido ? 0.68 : null;
const progresoHero = () => {
  if (progresoManual !== null) return progresoManual;
  const r = hero.getBoundingClientRect(), total = r.height - innerHeight;
  return total > 0 ? clamp(-r.top / total) : 1;
};
etapas.forEach((b) => b.addEventListener('click', () => {
  const objetivo = PUNTOS_ETAPA[Number(b.dataset.etapa)];
  if (reducido) { progresoManual = objetivo; return; }
  irA(hero.offsetTop + objetivo * (hero.offsetHeight - innerHeight), 2.2);
}));

const estadoHero = (p, crecer) => ({
  volumen: suave(0.1, 0.27, p),
  material: suave(0.34, 0.5, p),
  sol: mezcla(34, 2, suave(0.42, 0.74, p)),
  crecer
});

function interfazHero(p, camara, e) {
  const etapa = p < 0.2 ? 0 : p < 0.44 ? 1 : p < 0.76 ? 2 : 3;
  etapas.forEach((b, i) => { b.classList.toggle('is-activa', i === etapa); b.setAttribute('aria-pressed', String(i === etapa)); });
  barra.style.transform = innerWidth <= 860 ? `scaleX(${p})` : `scaleY(${p})`;
  const rec = suave(0.76, 0.95, p);
  heroTexto.style.opacity = String(1 - suave(0.78, 0.9, p));
  heroTexto.style.visibility = p > 0.9 ? 'hidden' : 'visible';
  pista.style.opacity = String(1 - suave(0.02, 0.1, p));
  hud.reticula.style.opacity = String(rec);
  hud.modo.textContent = ['Plano arquitectónico', 'Volumetría', 'Materiales y luz', 'Recorrido a altura de ojos'][etapa];
  hud.hora.textContent = e.material > 0.5 ? hora(e.sol) : '—';
  hud.altura.textContent = `${numero.format(camara.position.y * METROS)} m`;
  hud.fov.textContent = `${Math.round(camara.fov)}°`;
}

const V = THREE.Vector3;
const OJO_HERO = new V(8, 0.56, 28), MIRA_HERO = new V(-1.6, 10.5, 0);
const tmpA = new V(), tmpM = new V();
// giro lento de la órbita: va y vuelve dentro de un rango fijo, así los encuadres posibles se pueden acotar
const DERIVA = 0.35;
const derivaHero = (t) => (reducido ? 0 : Math.sin(t * 0.03) * DERIVA);
function colocarHero(cam, p, t, raton, ancho, alto, deriva = derivaHero(t)) {
  const a = suave(0, 0.74, p), rec = suave(0.76, 0.96, p);
  const vertical = ancho / alto < 0.8, angosto = ancho < 900;
  const giro = mezcla(-0.9, 0.2, a) + deriva * (1 - rec) + raton.x * 0.28 * (1 - rec);
  const elev = mezcla(0.46, 0.15, a) - raton.y * 0.05 * (1 - rec);
  const radio = mezcla(84, 62, a) * (vertical ? 1.95 : angosto ? 1.3 : 1);
  const centro = tmpM.set(0, mezcla(10, 11, a), 0);
  tmpA.set(Math.sin(giro) * Math.cos(elev), Math.sin(elev), Math.cos(giro) * Math.cos(elev)).multiplyScalar(radio).add(centro);
  cam.position.lerpVectors(tmpA, OJO_HERO, rec);
  if (!reducido) cam.position.y += Math.sin(t * 1.3) * 0.006 * rec;
  const mira = centro.lerp(MIRA_HERO, rec);
  mira.x += raton.x * 16 * rec; mira.y -= raton.y * 9 * rec;
  cam.fov = mezcla(30, vertical ? 74 : 56, rec);
  cam.lookAt(mira);
  if (!angosto) cam.setViewOffset(ancho, alto, -ancho * 0.16 * (1 - rec), 0, ancho, alto);
  else cam.setViewOffset(ancho, alto, 0, alto * 0.18 * (1 - rec), ancho, alto);
  cam.updateProjectionMatrix();
}

/* ---------- Vista de gafas VR (estereoscópica) ---------- */
const OJO_RV = new V(-12, 0.56, 25);
const GIRO_RV = Math.atan2(10, -25);

function iniciarHero() {
  const canvas = document.getElementById('escena');
  const v = crearVista(mundo, canvas, { dpr: 1.5, calidad: movil ? 'media' : 'alta' });
  const raton = { x: 0, y: 0, sx: 0, sy: 0 };
  if (punteroFino) addEventListener('pointermove', (e) => { raton.x = e.clientX / innerWidth - 0.5; raton.y = e.clientY / innerHeight - 0.5; }, { passive: true });
  const redimensionar = () => v.tamano(canvas.clientWidth, canvas.clientHeight);
  addEventListener('resize', redimensionar);
  redimensionar();

  const inicio = performance.now();
  let pSuave = progresoHero();
  function cuadro(ahora) {
    const t = (ahora - inicio) / 1000;
    pSuave += (progresoHero() - pSuave) * (reducido ? 1 : 0.1);
    raton.sx += (raton.x - raton.sx) * 0.05; raton.sy += (raton.y - raton.sy) * 0.05;
    const crecer = reducido ? 1 : suave(0, 1, (t - 0.2) / 2.6);
    const e = estadoHero(pSuave, crecer);
    if (!reducido) mundo.moverAutos(t);
    colocarHero(v.camara, pSuave, t, { x: raton.sx, y: raton.sy }, v.ancho, v.alto);
    v.render(e);
    interfazHero(pSuave, v.camara, e);
  }
  let visible = true, corriendo = false;
  const bucle = (ahora) => { if (!visible) { corriendo = false; return; } cuadro(ahora); requestAnimationFrame(bucle); };
  const arrancar = () => { if (!corriendo) { corriendo = true; requestAnimationFrame(bucle); } };
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) arrancar(); }).observe(hero);
  arrancar();
  return v;
}

function iniciarLente() {
  const visible2d = document.getElementById('lente');
  const ctx = visible2d.getContext('2d');
  const gl = document.createElement('canvas');
  const v = crearVista(mundo, gl, { dpr: 1, calidad: movil ? 'media' : 'alta' });
  const contenedor = document.getElementById('lente-visor');
  const horaTexto = document.getElementById('lente-hora');
  const botones = [...document.querySelectorAll('.lente__horas button')];
  let solObjetivo = 2, sol = 2;
  botones.forEach((b) => b.addEventListener('click', () => {
    solObjetivo = Number(b.dataset.sol);
    if (reducido) sol = solObjetivo;
    botones.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));

  const mirada = { x: 0, y: 0, sx: 0, sy: 0 };
  const apuntar = (cx, cy) => {
    const r = contenedor.getBoundingClientRect();
    const mitad = r.width / 2;
    const lx = ((cx - r.left) % mitad) / mitad - 0.5;
    mirada.x = clamp(lx * 2, -1, 1); mirada.y = clamp(((cy - r.top) / r.height - 0.5) * 2, -1, 1);
  };
  contenedor.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) apuntar(e.clientX, e.clientY); });
  contenedor.addEventListener('pointerleave', () => { mirada.x = 0; mirada.y = 0; });

  let dpr = Math.min(devicePixelRatio, movil ? 1.25 : 1.75);
  const redimensionar = () => {
    const w = contenedor.clientWidth, h = contenedor.clientHeight;
    visible2d.width = Math.round(w * dpr); visible2d.height = Math.round(h * dpr);
    v.tamano(Math.round((w / 2) * dpr), Math.round(h * dpr));
  };
  addEventListener('resize', redimensionar);
  redimensionar();

  const inicio = performance.now();
  function cuadro(ahora) {
    const t = (ahora - inicio) / 1000;
    sol += (solObjetivo - sol) * (reducido ? 1 : 0.045);
    mirada.sx += (mirada.x - mirada.sx) * 0.06; mirada.sy += (mirada.y - mirada.sy) * 0.06;
    const cam = v.camara;
    const deriva = reducido ? 0 : Math.sin(t * 0.25) * 0.05;
    const giro = GIRO_RV + mirada.sx * 0.75 + deriva;
    const cabeceo = 0.34 - mirada.sy * 0.32;
    cam.position.copy(OJO_RV);
    if (!reducido) cam.position.y += Math.sin(t * 1.2) * 0.004;
    cam.fov = 78;
    cam.lookAt(tmpA.set(Math.sin(giro) * Math.cos(cabeceo), Math.sin(cabeceo), Math.cos(giro) * Math.cos(cabeceo)).add(cam.position));
    cam.updateProjectionMatrix();
    if (!reducido) mundo.moverAutos(t + 40);
    v.render({ volumen: 1, material: 1, sol, crecer: 1 });
    // misma imagen en cada ojo, con un leve desplazamiento de paralaje
    // cada ojo ocupa media pantalla aunque la imagen interna sea más chica (resolución adaptativa)
    const W = visible2d.width, H = visible2d.height, ojo = Math.round(W / 2), par = Math.round(6 * dpr);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(gl, par, 0, ojo, H);
    ctx.drawImage(gl, W / 2 - par, 0, ojo, H);
    horaTexto.textContent = hora(sol);
  }
  let visible = false, corriendo = false;
  const bucle = (ahora) => { if (!visible) { corriendo = false; return; } cuadro(ahora); requestAnimationFrame(bucle); };
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible && !corriendo) { corriendo = true; requestAnimationFrame(bucle); }
  }, { rootMargin: '200px 0px' }).observe(contenedor);
}

/* Imágenes provisionales: renders reales de la escena mientras llegan los pósters de cada proyecto */
const TOMAS = [
  { sol: 2, ojo: [8, 0.56, 28], mira: [-1.6, 10.5, 0], fov: 58 },
  { sol: 3, giro: 0.75, elev: 0.18, radio: 58 },
  { sol: 30, giro: -0.5, elev: 0.34, radio: 70 },
  { sol: -4, giro: 1.7, elev: 0.1, radio: 48 },
  { sol: 22, ojo: [-12, 0.56, 25], mira: [-2, 9, 0], fov: 62 }
];
const TOMA_DESTACADA = { sol: 2, ojo: [10, 0.56, 30], mira: [-1, 11, 0], fov: 50 };
function colocarToma(toma) {
  return (cam) => {
    if (toma.ojo) { cam.position.set(...toma.ojo); cam.fov = toma.fov; cam.lookAt(new V(...toma.mira)); }
    else {
      const c = new V(0, 10.5, 0);
      cam.position.set(Math.sin(toma.giro) * Math.cos(toma.elev), Math.sin(toma.elev), Math.cos(toma.giro) * Math.cos(toma.elev)).multiplyScalar(toma.radio).add(c);
      cam.fov = 32; cam.lookAt(c);
    }
  };
}
function generarCapturas(v) {
  const pendientes = [];
  PROYECTOS.forEach((p, i) => {
    if (!p.poster) pendientes.push(() => {
      const toma = TOMAS[i % TOMAS.length];
      p._render = v.captura({ volumen: 1, material: 1, sol: toma.sol, crecer: 1 }, colocarToma(toma), 1280, 720);
    });
  });
  const d = PROYECTOS[iDestacado];
  if (d && !d.posterDestacado && !d.poster) pendientes.push(() => {
    d._renderAncho = v.captura({ volumen: 1, material: 1, sol: TOMA_DESTACADA.sol, crecer: 1 }, colocarToma(TOMA_DESTACADA), 1680, 720);
  });
  const esperar = window.requestIdleCallback || ((f) => setTimeout(f, 120));
  const siguiente = () => {
    const tarea = pendientes.shift();
    if (!tarea) { pintarIndice(); pintarDestacado(); return; }
    tarea();
    esperar(siguiente);
  };
  // las imágenes se renderizan cuando ya cargaron el cielo y las texturas fotográficas
  mundo.listo.then(() => setTimeout(() => esperar(siguiente), 600));
}

/* Todo lo que la página puede llegar a mostrar: el héroe en cualquier pantalla y con el ratón en
   cualquier punto, el visor RV en cualquier dirección y las capturas de los proyectos. La escena no
   modela lo que queda fuera de todos estos encuadres. Si cambian la cámara o las tomas, la lista
   se recalcula sola porque usa las mismas funciones. */
function encuadresPosibles() {
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 3000), m = new THREE.Matrix4(), lista = [];
  const guardar = () => {
    cam.updateMatrixWorld();
    lista.push(new THREE.Frustum().setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)));
  };
  // Para cada rama de colocarHero basta la pantalla más ancha: con el mismo campo vertical,
  // su encuadre contiene al de cualquier pantalla más angosta.
  const PANTALLAS = [[3600, 1000], [890, 350], [960, 1220], [700, 890]]; // ancha, angosta apaisada, vertical, vertical angosta
  for (const [w, h] of PANTALLAS) for (let i = 0; i <= 50; i++) for (const x of [-0.5, 0, 0.5]) for (const y of [-0.5, 0.5]) for (const d of [-DERIVA, 0, DERIVA]) {
    cam.aspect = w / h; // en la página lo fija vista.tamano
    colocarHero(cam, i / 50, 0, { x, y }, w, h, d);
    guardar();
  }
  // visor RV: mirada en todo su recorrido (±0,75 rad, más la deriva) y cabeceo
  cam.clearViewOffset(); cam.fov = 78; cam.aspect = 1.2; cam.updateProjectionMatrix();
  for (let gx = -0.8; gx <= 0.801; gx += 0.1) for (let gy = -1; gy <= 1.001; gy += 0.5) {
    const giro = GIRO_RV + gx, cabeceo = 0.34 - gy * 0.32;
    cam.position.copy(OJO_RV);
    cam.lookAt(tmpA.set(Math.sin(giro) * Math.cos(cabeceo), Math.sin(cabeceo), Math.cos(giro) * Math.cos(cabeceo)).add(OJO_RV));
    guardar();
  }
  // capturas de los proyectos
  [...TOMAS.map((t) => [t, 1280 / 720]), [TOMA_DESTACADA, 1680 / 720]].forEach(([toma, aspecto]) => {
    cam.clearViewOffset(); cam.aspect = aspecto;
    colocarToma(toma)(cam);
    cam.updateProjectionMatrix();
    guardar();
  });
  return lista;
}

let mundo = null;
try {
  mundo = crearMundo({ movil, encuadres: encuadresPosibles() });
} catch (e) {
  console.warn('No se pudo crear la escena 3D', e);
}

if (mundo) {
  try {
    const vHero = iniciarHero();
    try { iniciarLente(); } catch (e) { console.warn(e); document.getElementById('lente-aviso').hidden = false; }
    generarCapturas(vHero);
  } catch (e) {
    console.warn('WebGL no disponible', e);
    mundo = null;
  }
}
if (!mundo) {
  document.documentElement.classList.add('sin-webgl');
  document.getElementById('respaldo').innerHTML = fachadaSVG(8135);
  document.getElementById('lente-aviso').hidden = false;
}
