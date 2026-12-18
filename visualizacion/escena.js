/* Sirius 8135 · Escena 3D de la página de visualización
   Un proyecto de ejemplo (torre + basamento) dentro de una ciudad al atardecer.
   El estado { volumen, material, sol, crecer } lleva la escena del plano al render. */
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

/* Recursos fotográficos (CC0): cielos HDRI y texturas PBR de Poly Haven, hojas de ambientCG.
   Promedios lineales medidos al preparar los archivos: la textura aporta estructura y
   matiz, y el color de cada superficie lo sigue dando la escena. */
const RECURSOS = new URL('./recursos/', import.meta.url).href;
const PROMEDIO = {
  asfalto: [0.112, 0.1104, 0.0983], pasto: [0.1582, 0.119, 0.0492], pavimento: [0.2165, 0.1781, 0.1362],
  valle: [0.1707, 0.1228, 0.0281], roca: [0.1734, 0.1227, 0.0521], concreto: [0.1476, 0.1265, 0.0991]
};
// u del sol en cada panorama (0..1) y color del horizonte (sRGB) para empatar la niebla con el cielo
const CIELOS = [
  { nombre: 'dia', u: 0.60303, horizonte: [0.6036, 0.6211, 0.678] },
  { nombre: 'ocaso', u: 0.605, horizonte: [0.6372, 0.6116, 0.589] },
  { nombre: 'noche', u: 0.6131, horizonte: [0.559, 0.5766, 0.5406] }
];
const RECORTE_CIELO = 0.56; // los JPG de fondo guardan solo la mitad superior del panorama
const BRILLO_NOCHE = 0.12;  // el panorama nocturno viene revelado muy claro

// Inversa del ACES de three.js: el cielo fotográfico se ve tal cual, aunque la escena pase por el tonemapping
const ACES_ENTRADA_INV = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.07600, 0.90834, 0.01566, 0.02840, 0.13383, 0.83777).invert();
const ACES_SALIDA_INV = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602).invert();
function sinTonos(c, exposicion) {
  const v = new THREE.Vector3(c.r, c.g, c.b).applyMatrix3(ACES_SALIDA_INV);
  const r = [v.x, v.y, v.z].map((y) => {
    y = Math.min(0.985, Math.max(0, y));
    const A = 0.983729 * y - 1, B = 0.432951 * y - 0.0245786, C = 0.238081 * y + 0.000090537;
    return (-B - Math.sqrt(Math.max(B * B - 4 * A * C, 0))) / (2 * A);
  });
  const x = new THREE.Vector3(...r).applyMatrix3(ACES_ENTRADA_INV).multiplyScalar(0.6 / exposicion);
  return c.setRGB(Math.max(0, x.x), Math.max(0, x.y), Math.max(0, x.z));
}

const CIELO_VERT = `varying vec3 vDir;
void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); gl_Position = p.xyww; }`;
const CIELO_FRAG = `uniform sampler2D t0; uniform sampler2D t1; uniform sampler2D t2;
uniform vec3 uPesos; uniform vec3 uGiro; uniform float uRecorte; uniform float uNoche; uniform float uOpacidad;
uniform float uExposicion; uniform mat3 uInvEntrada; uniform mat3 uInvSalida;
varying vec3 vDir;
vec3 muestra( sampler2D t, vec3 d, float giro ) {
  float u = fract( atan( d.z, d.x ) * 0.15915494 + 0.5 + giro );
  float v = asin( clamp( d.y, -1.0, 1.0 ) ) * 0.31830989 + 0.5;
  v = max( ( v - ( 1.0 - uRecorte ) ) / uRecorte, 0.002 );
  return texture2D( t, vec2( u, v ) ).rgb;
}
vec3 sinTonos( vec3 y ) {
  vec3 w = clamp( uInvSalida * clamp( y, 0.0, 1.0 ), 0.0, 0.94 );
  vec3 A = 0.983729 * w - 1.0, B = 0.432951 * w - 0.0245786, C = 0.238081 * w + 0.000090537;
  vec3 v = ( - B - sqrt( max( B * B - 4.0 * A * C, 0.0 ) ) ) / ( 2.0 * A );
  return max( uInvEntrada * v, 0.0 ) * 0.6 / uExposicion;
}
void main() {
  vec3 d = normalize( vDir );
  vec3 c = uPesos.x * muestra( t0, d, uGiro.x ) + uPesos.y * muestra( t1, d, uGiro.y ) + uPesos.z * muestra( t2, d, uGiro.z ) * uNoche;
  #ifdef FONDO
    gl_FragColor = vec4( sinTonos( c ), uOpacidad );
  #else
    gl_FragColor = vec4( min( c, vec3( 14.0 ) ), 1.0 ); // sin el pico del sol: ese lo pone la luz direccional
  #endif
}`;

// Detalle fotográfico normalizado: estructura de la foto con parte de su matiz
const GLSL_DETALLE = `
vec3 detalleFoto( vec3 c, vec3 prom, float matiz ) {
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) / max( dot( prom, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-3 );
  return mix( vec3( l ), c / max( prom, vec3( 1e-3 ) ), matiz );
}`;

/* Niebla exponencial de altura con dispersión del sol (al estilo de los motores de juego):
   el fondo del valle se llena de bruma, las cumbres se recortan y el aire se tiñe hacia el sol. */
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth;\n varying vec3 vFogMundo;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z;\n vFogMundo = ( inverse( viewMatrix ) * vec4( mvPosition.xyz, 1.0 ) ).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogMundo;
  uniform vec3 uSolDir;
  uniform vec3 uSolColor;
  uniform float uNieblaCaida;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    vec3 rayo = vFogMundo - cameraPosition;
    float dist = length( rayo );
    vec3 dir = rayo / max( dist, 1e-4 );
    float k = dir.y * dist * uNieblaCaida;
    float integral = abs( k ) > 1e-4 ? ( 1.0 - exp( - k ) ) / k : 1.0;
    float fogFactor = 1.0 - exp( - dist * fogDensity * exp( - cameraPosition.y * uNieblaCaida ) * integral );
    float haciaSol = pow( max( dot( dir, uSolDir ), 0.0 ), 6.0 );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor + uSolColor * haciaSol, fogFactor );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
  #endif
#endif`;

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const suave = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mezcla = (a, b, t) => a + (b - a) * t;

export function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 1 unidad de escena ≈ 3,15 m (un piso)
export const METROS = 3.15;
const AZ_SOL = Math.PI + 0.35; // el sol se pone detrás de la torre, visto desde la plaza

function lienzo(w, h, dibujar, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  dibujar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* encuadres: lista de THREE.Frustum con todo lo que la página puede llegar a mostrar.
   Lo que no cae en ninguno no se modela; sin lista, todo cuenta como visible. */
export function crearMundo({ movil = false, encuadres = null } = {}) {
  const r = azar(8135);

  const cajaVista = new THREE.Box3(), centroVista = new THREE.Vector3();
  function seVe(caja) {
    if (!encuadres) return true;
    // margen que crece con la distancia: cubre el paso entre un encuadre muestreado y el siguiente
    caja.getCenter(centroVista);
    cajaVista.copy(caja).expandByScalar(6 + 0.03 * Math.hypot(centroVista.x, centroVista.z));
    return encuadres.some((f) => f.intersectsBox(cajaVista));
  }
  // Agrupa elementos por parcelas cuadradas del plano: cada parcela es una malla con su propia
  // esfera envolvente, y el motor deja de dibujar las que quedan fuera de cámara en cada cuadro.
  function enParcelas(lista, tam) {
    const grupos = new Map();
    lista.forEach((el) => {
      const clave = `${Math.floor(el.x / tam)},${Math.floor(el.z / tam)}`;
      if (!grupos.has(clave)) grupos.set(clave, []);
      grupos.get(clave).push(el);
    });
    return [...grupos.values()];
  }

  /* ---------- Recursos fotográficos ---------- */
  const fotos = { value: 0 }; // 0 hasta que todo cargue: los shaders se quedan con lo procedural
  let avisarListo;
  const listo = new Promise((ok) => { avisarListo = ok; });
  const gestor = new THREE.LoadingManager(() => { fotos.value = 1; avisarListo(true); }, undefined, (u) => console.warn('No se pudo cargar', u));
  const cargador = new THREE.TextureLoader(gestor);
  const imagen = (nombre, { srgb = false, repetir = true } = {}) => {
    const t = cargador.load(RECURSOS + nombre);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  const pbr = (n) => ({ c: imagen(`${n}_color.jpg`, { srgb: true }), n: imagen(`${n}_normal.jpg`), arm: imagen(`${n}_arm.jpg`), prom: new THREE.Vector3(...PROMEDIO[n]) });
  const FOTO = {
    asfalto: pbr('asfalto'), pasto: pbr('pasto'), pavimento: pbr('pavimento'),
    valle: pbr('valle'), roca: pbr('roca'), concreto: pbr('concreto'),
    hojas: { c: imagen('follaje_color.jpg', { srgb: true, repetir: false }), n: imagen('follaje_normal.jpg', { repetir: false }), a: imagen('follaje_alfa.png', { repetir: false }) }
  };
  const cieloFondo = CIELOS.map((c) => {
    const t = imagen(`cielo_${c.nombre}.jpg`, { srgb: true, repetir: false });
    t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1;
    return t;
  });
  const rgbe = new RGBELoader(gestor);
  const cieloHDR = CIELOS.map((c) => rgbe.load(`${RECURSOS}cielo_${c.nombre}.hdr`, (t) => { t.wrapS = THREE.RepeatWrapping; }));
  // encadenar modificaciones de shader sin pisar las anteriores; cada material compila su propio programa
  function encadenar(m, fn) {
    const previo = m.onBeforeCompile;
    m.onBeforeCompile = (sh, ren) => { previo.call(m, sh, ren); fn(sh); };
    m.customProgramCacheKey = () => 'sirius-' + m.uuid;
  }
  const escena = new THREE.Scene();
  const azulPlano = new THREE.Color(0x0c1a29);
  escena.background = azulPlano.clone();
  escena.fog = new THREE.FogExp2(0x59667a, 0);
  const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1000);

  /* ---------- Texturas procedurales ---------- */
  const texVentana = lienzo(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.18, '#f4efe6'); gr.addColorStop(1, '#6f6356');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, w, 7);           // cielo raso
    g.fillStyle = 'rgba(40,30,20,.35)'; g.fillRect(w * 0.62, 10, w * 0.3, h); // cortina
  });

  const BAHIAS = 16;
  const texFachada = lienzo(512, 512, (g, w, h) => {
    const c = w / BAHIAS;
    g.fillStyle = '#a9adb0'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < BAHIAS; y++) for (let x = 0; x < BAHIAS; x++) {
      g.fillStyle = r() < 0.5 ? '#2c343d' : '#353f49';
      g.fillRect(x * c + 8, y * c + 6, c - 14, c - 12);
    }
  });
  texFachada.wrapS = texFachada.wrapT = THREE.RepeatWrapping;
  const texLuces = lienzo(512, 512, (g, w, h) => {
    const c = w / BAHIAS;
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < BAHIAS; y++) for (let x = 0; x < BAHIAS; x++) {
      const q = r();
      if (q > 0.3) continue;
      g.fillStyle = q < 0.2 ? '#ffc57a' : q < 0.26 ? '#dfe8ff' : '#a8763f';
      g.fillRect(x * c + 8, y * c + 6, c - 14, c - 12);
    }
  });
  texLuces.wrapS = texLuces.wrapT = THREE.RepeatWrapping;

  // Vivienda contemporánea: losas claras, ventanería corrida y barandas
  const texBandas = lienzo(512, 512, (g, w, h) => {
    const c = h / BAHIAS;
    g.fillStyle = '#d4cfc5'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < BAHIAS; y++) {
      const y0 = y * c;
      g.fillStyle = '#323a42'; g.fillRect(0, y0 + 8, w, c - 12);
      g.fillStyle = 'rgba(210,205,195,.55)';
      for (let x = 0; x < w; x += 42 + Math.floor(r() * 3) * 21) g.fillRect(x, y0 + 8, 3, c - 12);
      g.fillStyle = 'rgba(230,226,218,.5)'; g.fillRect(0, y0 + c - 9, w, 2); // baranda
      for (let x = 0; x < w; x += 64) if (r() < 0.3) { g.fillStyle = '#6d5e4c'; g.fillRect(x + 6, y0 + 10, 26, c - 16); } // persianas
    }
  });
  texBandas.wrapS = texBandas.wrapT = THREE.RepeatWrapping;
  const texLucesBandas = lienzo(512, 512, (g, w, h) => {
    const c = h / BAHIAS;
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < BAHIAS; y++) for (let x = 0; x < w; x += 64) {
      const q = r();
      if (q > 0.32) continue;
      g.fillStyle = q < 0.22 ? '#ffc27a' : '#b88550';
      g.fillRect(x + 2, y * c + 8, 60, c - 12);
    }
  });
  texLucesBandas.wrapS = texLucesBandas.wrapT = THREE.RepeatWrapping;

  // Mapas de material: el vidrio es liso y refleja el cielo; marcos y losas son mates; el vidrio va rehundido.
  // Canal G = rugosidad, canal B = metalicidad (convención de three.js).
  function mapasFachada(vidrio) {
    const orm = lienzo(512, 512, (g, w, h) => {
      g.fillStyle = 'rgb(255,205,0)'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgb(255,16,235)'; vidrio(g, w, h);
    }, false);
    const relieve = lienzo(512, 512, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#000'; vidrio(g, w, h);
    }, false);
    [orm, relieve].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
    return { orm, relieve };
  }
  const mapasOficina = mapasFachada((g, w) => {
    const c = w / BAHIAS;
    for (let y = 0; y < BAHIAS; y++) for (let x = 0; x < BAHIAS; x++) g.fillRect(x * c + 8, y * c + 6, c - 14, c - 12);
  });
  const mapasVivienda = mapasFachada((g, w, h) => {
    const c = h / BAHIAS;
    for (let y = 0; y < BAHIAS; y++) g.fillRect(0, y * c + 8, w, c - 12);
  });


  // Oleaje fino del lago: mapa de normales a partir de ruido
  const texOlas = lienzo(256, 256, (g, w, h) => {
    const alt = (x, y) => Math.sin(x * 0.19 + Math.sin(y * 0.07) * 2) * 0.5 + Math.sin(y * 0.23 + x * 0.05) * 0.35 + Math.sin((x + y) * 0.41) * 0.15;
    const id = g.createImageData(w, h), d = id.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = alt(x + 1, y) - alt(x - 1, y), dy = alt(x, y + 1) - alt(x, y - 1);
      const i = (y * w + x) * 4;
      d[i] = 128 - dx * 60; d[i + 1] = 128 - dy * 60; d[i + 2] = 255; d[i + 3] = 255;
    }
    g.putImageData(id, 0, 0);
  }, false);
  texOlas.wrapS = texOlas.wrapT = THREE.RepeatWrapping;
  texOlas.repeat.set(10, 8);

  /* ---------- Relieve: un valle abierto, cerros con bosque y un lago ---------- */
  const hash = (i, j) => {
    let k = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + 8135) | 0;
    k = Math.imul(k ^ (k >>> 13), 1274126177);
    return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
  };
  const ruidoV = (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
    const u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz);
    const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  };
  const fbm = (x, z, oct = 5) => {
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let k = 0; k < oct; k++) { s += a * ruidoV(x * f + k * 17.3, z * f - k * 9.1); n += a; a *= 0.5; f *= 2.03; }
    return s / n;
  };
  const LAGO = { x: -205, z: 14, r: 46 };
  const distValle = (x, z) => Math.hypot(x * 0.62, z);
  function relieve(x, z) {
    const d = distValle(x, z);
    const n = fbm(x * 0.0032, z * 0.0032, 5);
    const cresta = 1 - Math.abs(2 * fbm(x * 0.0021 + 40, z * 0.0021 - 12, 4) - 1);
    let h = suave(120, 560, d) * (14 + 175 * suave(280, 1150, d) * (0.35 + cresta)) * (0.4 + n);
    h += suave(112, 190, d) * (fbm(x * 0.018, z * 0.018, 3) - 0.3) * 9;
    const dl = Math.hypot(x - LAGO.x, (z - LAGO.z) * 1.45) * (0.6 + 0.8 * fbm(x * 0.025, z * 0.025, 3));
    h = mezcla(-2.6, h, suave(LAGO.r * 0.62, LAGO.r * 1.2, dl));
    return h - 0.08;
  }
  const bosque = (x, z) => suave(0.4, 0.56, fbm(x * 0.007 + 100, z * 0.007 - 30, 4));

  const SEG = movil ? 200 : 300, MEDIO = 1600, CURVA = 1.75;
  const geoTerreno = new THREE.PlaneGeometry(2, 2, SEG, SEG);
  geoTerreno.rotateX(-Math.PI / 2);
  {
    const pos = geoTerreno.attributes.position;
    // malla más densa en el centro del valle y más abierta hacia las montañas
    const estirar = (u) => Math.sign(u) * MEDIO * Math.abs(u) ** CURVA;
    for (let i = 0; i < pos.count; i++) {
      const x = estirar(pos.getX(i)), z = estirar(pos.getZ(i));
      pos.setXYZ(i, x, relieve(x, z), z);
    }
  }
  // altura sobre la malla (no sobre la función), para que nada flote
  function sueloEn(x, z) {
    const pos = geoTerreno.attributes.position;
    const aGrid = (v) => ((Math.sign(v) * (Math.abs(v) / MEDIO) ** (1 / CURVA)) + 1) / 2 * SEG;
    const gx = clamp(aGrid(x), 0, SEG - 1e-6), gz = clamp(aGrid(z), 0, SEG - 1e-6);
    const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
    const y = (a, b) => pos.getY(b * (SEG + 1) + a);
    const a0 = y(i, j), a1 = y(i + 1, j), b0 = y(i, j + 1), b1 = y(i + 1, j + 1);
    // misma diagonal que PlaneGeometry: triángulos (a0, b0, a1) y (b0, b1, a1)
    return fx + fz <= 1 ? a0 + (a1 - a0) * fx + (b0 - a0) * fz : b1 + (b0 - b1) * (1 - fx) + (a1 - b1) * (1 - fz);
  }

  // Calles, andenes, parques y plaza: 240 × 240 unidades
  const CALLES = [-110, -80, -50, -20, 20, 50, 80, 110];
  const centrosManzana = [];
  const LIMITE_CIUDAD = 104;
  const esParque = (cx, cz) => (Math.abs(cx) < 1 && Math.abs(cz) === 35) || (Math.abs(cz) < 1 && Math.abs(cx) === 35) ||
    (Math.hypot(cx, cz) > 40 && Math.hypot(cx, cz) <= LIMITE_CIUDAD && hash(Math.round(cx), Math.round(cz)) < 0.2);
  const esCampo = (cx, cz) => Math.hypot(cx, cz) > LIMITE_CIUDAD;
  const texSuelo = lienzo(2048, 2048, (g, w) => {
    const k = w / 240, P = (v) => (v + 120) * k;
    g.fillStyle = '#2c3034'; g.fillRect(0, 0, w, w);
    const bordes = [-120, ...CALLES.flatMap((c) => [c - 2.5, c + 2.5]), 120];
    for (let i = 0; i < bordes.length; i += 2) for (let j = 0; j < bordes.length; j += 2) {
      const x0 = bordes[i], x1 = bordes[i + 1], z0 = bordes[j], z1 = bordes[j + 1];
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      g.fillStyle = '#77797a'; g.fillRect(P(x0), P(z0), (x1 - x0) * k, (z1 - z0) * k);
      const ix0 = x0 + 1.5, iz0 = z0 + 1.5, iw = x1 - x0 - 3, ih = z1 - z0 - 3;
      if (Math.abs(cx) < 1 && Math.abs(cz) < 1) {
        g.fillStyle = '#8b8b86'; g.fillRect(P(ix0), P(iz0), iw * k, ih * k);
        g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1;
        for (let a = ix0; a < ix0 + iw; a += 1.2) { g.beginPath(); g.moveTo(P(a), P(iz0)); g.lineTo(P(a), P(iz0 + ih)); g.stroke(); }
        g.fillStyle = '#3b4a37'; g.fillRect(P(-15), P(10), 9 * k, 5 * k); g.fillRect(P(6), P(10), 9 * k, 5 * k);
        g.fillStyle = '#24465a'; g.fillRect(P(-4), P(9.5), 8 * k, 3 * k); // espejo de agua
      } else if (esParque(cx, cz)) {
        g.fillStyle = '#34412f'; g.fillRect(P(ix0), P(iz0), iw * k, ih * k);
        g.strokeStyle = '#6e6b62'; g.lineWidth = 1.4 * k;
        g.beginPath(); g.moveTo(P(ix0), P(iz0)); g.lineTo(P(ix0 + iw), P(iz0 + ih)); g.moveTo(P(ix0 + iw), P(iz0)); g.lineTo(P(ix0), P(iz0 + ih)); g.stroke();
      } else if (esCampo(cx, cz)) {
        g.fillStyle = '#4c583c'; g.fillRect(P(ix0), P(iz0), iw * k, ih * k);
      } else {
        // lote ajardinado: los edificios se asientan sobre verde, con un patio duro
        g.fillStyle = '#44503a'; g.fillRect(P(ix0), P(iz0), iw * k, ih * k);
        g.fillStyle = 'rgba(120,118,110,.55)'; g.fillRect(P(ix0 + iw * 0.3), P(iz0), iw * 0.12 * k, ih * k);
      }
      if (x1 - x0 > 10 && z1 - z0 > 10) centrosManzana.push({ cx, cz, w: x1 - x0, d: z1 - z0 });
    }
    // líneas de carril y cebras
    g.strokeStyle = '#bdb7a6'; g.lineWidth = 0.15 * k; g.setLineDash([2 * k, 2 * k]);
    CALLES.forEach((c) => {
      g.beginPath(); g.moveTo(0, P(c)); g.lineTo(w, P(c)); g.stroke();
      g.beginPath(); g.moveTo(P(c), 0); g.lineTo(P(c), w); g.stroke();
    });
    g.setLineDash([]); g.fillStyle = 'rgba(220,216,205,.75)';
    CALLES.forEach((a) => CALLES.forEach((b) => {
      for (let s = -2; s <= 2; s += 0.8) {
        g.fillRect(P(a + s) - 0.2 * k, P(b - 4.5), 0.4 * k, 1.6 * k);
        g.fillRect(P(a - 4.5), P(b + s) - 0.2 * k, 1.6 * k, 0.4 * k);
      }
    }));
    // la trama urbana se disuelve en la pradera del valle
    const borde = g.createRadialGradient(w / 2, w / 2, 98 * k, w / 2, w / 2, 119 * k);
    borde.addColorStop(0, 'rgba(76,88,60,0)'); borde.addColorStop(1, 'rgba(76,88,60,1)');
    g.fillStyle = borde; g.fillRect(0, 0, w, w);
    // desgaste: grano fino y manchas, para que el asfalto y los andenes no se vean planos
    for (let k = 0; k < 2600; k++) {
      const x = r() * w, y = r() * w, rad = 6 + r() * 60;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.04)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    const id = g.getImageData(0, 0, w, w), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(id, 0, 0);
  });

  /* ---------- Materiales ---------- */
  const mat = {
    linea: new THREE.LineBasicMaterial({ color: 0xb4c6d4, transparent: true, clippingPlanes: [corte] }),
    sitio: new THREE.LineBasicMaterial({ color: 0x6f8aa1, transparent: true }),
    losa: new THREE.MeshStandardMaterial({ color: 0xecebe7, roughness: 0.7, transparent: true, opacity: 0, clippingPlanes: [corte] }),
    vidrio: new THREE.MeshStandardMaterial({ color: 0xe9eaec, roughness: 0.85, metalness: 0, transparent: true, opacity: 0, clippingPlanes: [corte] }),
    ventana: new THREE.MeshBasicMaterial({ map: texVentana, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, clippingPlanes: [corte], side: THREE.DoubleSide }),
    ciudad: new THREE.MeshStandardMaterial({ color: 0xffffff, map: texFachada, emissiveMap: texLuces, emissive: 0xffffff, emissiveIntensity: 0,
      roughness: 1, metalness: 1, roughnessMap: mapasOficina.orm, metalnessMap: mapasOficina.orm, bumpMap: mapasOficina.relieve, bumpScale: 2,
      vertexColors: true, transparent: true, opacity: 0 }),
    vivienda: new THREE.MeshStandardMaterial({ color: 0xffffff, map: texBandas, emissiveMap: texLucesBandas, emissive: 0xffffff, emissiveIntensity: 0,
      roughness: 1, metalness: 0.85, roughnessMap: mapasVivienda.orm, metalnessMap: mapasVivienda.orm, bumpMap: mapasVivienda.relieve, bumpScale: 2,
      vertexColors: true, transparent: true, opacity: 0 }),
    suelo: new THREE.MeshStandardMaterial({ map: texSuelo, normalMap: FOTO.asfalto.n, roughness: 0.92, transparent: true, opacity: 0 }),
    terreno: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, vertexColors: true, transparent: true, opacity: 0 }),
    hojas: new THREE.MeshStandardMaterial({ color: 0xffffff, map: FOTO.hojas.c, alphaMap: FOTO.hojas.a, normalMap: FOTO.hojas.n, normalScale: new THREE.Vector2(0.7, 0.7),
      alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.72, transparent: true, opacity: 0 }),
    agua: new THREE.MeshStandardMaterial({ color: 0x0a1a20, roughness: 0.04, metalness: 0, normalMap: texOlas, normalScale: new THREE.Vector2(0.35, 0.35), transparent: true, opacity: 0 }),
    bosque: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, vertexColors: true, transparent: true, opacity: 0 }),
    copa: new THREE.MeshStandardMaterial({ color: 0x3d4d39, roughness: 0.92, vertexColors: true, transparent: true, opacity: 0 }),
    tronco: new THREE.MeshStandardMaterial({ color: 0x3a3029, roughness: 1, transparent: true, opacity: 0 }),
    poste: new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.5, metalness: 0.6, transparent: true, opacity: 0 }),
    farol: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 2.2), transparent: true, opacity: 0 }),
    trazo: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  };
  const conCorte = [mat.losa, mat.vidrio];

  // En la etapa de volumen todo es greda blanca: el color propio (vértices o instancias) entra con el material
  const tinte = { value: 0 };
  [mat.ciudad, mat.vivienda, mat.terreno, mat.bosque].forEach((m) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTinte = tinte;
      sh.fragmentShader = 'uniform float uTinte;\n' + sh.fragmentShader.replace('#include <color_fragment>',
        '#if defined( USE_COLOR )\n diffuseColor.rgb *= mix( vec3( 1.0 ), vColor.rgb, uTinte );\n#endif');
    };
  });

  /* ---------- Superficies fotográficas ---------- */
  const u = (v) => ({ value: v });
  // Suelo urbano: el plano de colores dice qué es cada zona (asfalto, prado o pavimento)
  // y cada zona recibe su textura real, mezclada en dos escalas para que no se note la repetición.
  encadenar(mat.suelo, (sh) => {
    Object.assign(sh.uniforms, {
      uFotos: fotos,
      tAsfC: u(FOTO.asfalto.c), tAsfN: u(FOTO.asfalto.n), tAsfM: u(FOTO.asfalto.arm), pAsf: u(FOTO.asfalto.prom),
      tPasC: u(FOTO.pasto.c), tPasN: u(FOTO.pasto.n), tPasM: u(FOTO.pasto.arm), pPas: u(FOTO.pasto.prom),
      tPavC: u(FOTO.pavimento.c), tPavN: u(FOTO.pavimento.n), tPavM: u(FOTO.pavimento.arm), pPav: u(FOTO.pavimento.prom)
    });
    sh.fragmentShader = `uniform float uFotos;
uniform sampler2D tAsfC; uniform sampler2D tAsfN; uniform sampler2D tAsfM; uniform vec3 pAsf;
uniform sampler2D tPasC; uniform sampler2D tPasN; uniform sampler2D tPasM; uniform vec3 pPas;
uniform sampler2D tPavC; uniform sampler2D tPavN; uniform sampler2D tPavM; uniform vec3 pPav;
${GLSL_DETALLE}
vec3 dosEscalas( sampler2D t, vec2 a, vec2 b ) { return mix( texture2D( t, a ).rgb, texture2D( t, b ).rgb, 0.35 ); }
` + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
  vec3 baseS = diffuseColor.rgb;
  float lumS = dot( baseS, vec3( 0.2126, 0.7152, 0.0722 ) );
  float wPas = smoothstep( 0.004, 0.02, baseS.g - max( baseS.r, baseS.b ) * 0.95 );
  float wAsf = ( 1.0 - wPas ) * ( 1.0 - smoothstep( 0.035, 0.075, lumS ) );
  float wPav = max( 0.0, 1.0 - wPas - wAsf );
  vec2 uvS = vMapUv * 200.0, uvS2 = vMapUv * 47.3 + 0.37, uvP = vMapUv * 150.0;
  vec3 dS = wAsf * detalleFoto( dosEscalas( tAsfC, uvS, uvS2 ), pAsf, 0.3 )
          + wPas * detalleFoto( dosEscalas( tPasC, uvS * 1.4, uvS2 ), pPas, 0.55 )
          + wPav * detalleFoto( dosEscalas( tPavC, uvP, uvS2 ), pPav, 0.3 );
  vec3 armS = wAsf * texture2D( tAsfM, uvS ).rgb + wPas * texture2D( tPasM, uvS * 1.4 ).rgb + wPav * texture2D( tPavM, uvP ).rgb;
  diffuseColor.rgb = baseS * mix( vec3( 1.0 ), dS * mix( 1.0, armS.r, 0.6 ), uFotos );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( roughness, clamp( armS.g * 1.05, 0.3, 1.0 ), uFotos );')
      .replace('#include <normal_fragment_maps>', `
  vec3 nS = wAsf * ( texture2D( tAsfN, uvS ).xyz * 2.0 - 1.0 ) + wPas * ( texture2D( tPasN, uvS * 1.4 ).xyz * 2.0 - 1.0 ) + wPav * ( texture2D( tPavN, uvP ).xyz * 2.0 - 1.0 );
  nS = normalize( mix( vec3( 0.0, 0.0, 1.0 ), nS, uFotos * 0.9 ) );
  normal = normalize( tbn * nS );`);
  });

  // Terreno: pradera aérea en lo plano y roca en lo empinado, con coordenadas del mundo (sin estirarse)
  encadenar(mat.terreno, (sh) => {
    Object.assign(sh.uniforms, {
      uFotos: fotos,
      tValC: u(FOTO.valle.c), tValN: u(FOTO.valle.n), pVal: u(FOTO.valle.prom),
      tRocC: u(FOTO.roca.c), tRocN: u(FOTO.roca.n), pRoc: u(FOTO.roca.prom)
    });
    sh.vertexShader = 'varying vec3 vMundoT;\nvarying vec3 vNormT;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  vMundoT = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  vNormT = normalize( mat3( modelMatrix ) * objectNormal );`);
    sh.fragmentShader = `uniform float uFotos;
uniform sampler2D tValC; uniform sampler2D tValN; uniform vec3 pVal;
uniform sampler2D tRocC; uniform sampler2D tRocN; uniform vec3 pRoc;
varying vec3 vMundoT; varying vec3 vNormT;
${GLSL_DETALLE}
` + sh.fragmentShader
      .replace('#include <alphamap_fragment>', `
  vec3 nWT = normalize( vNormT );
  float wRoca = smoothstep( 0.2, 0.45, 1.0 - nWT.y );
  vec2 uvT = vMundoT.xz / 5.0, uvT2 = vMundoT.xz / 41.0 + 0.5;
  float lejosT = smoothstep( 260.0, 1100.0, length( vMundoT - cameraPosition ) );
  vec3 dV = detalleFoto( mix( texture2D( tValC, uvT ).rgb, texture2D( tValC, uvT2 ).rgb, 0.45 ), pVal, 0.3 );
  vec3 dR = detalleFoto( mix( texture2D( tRocC, uvT ).rgb, texture2D( tRocC, uvT2 ).rgb, 0.45 ), pRoc, 0.3 );
  float fuerzaT = uFotos * uTinte * ( 1.0 - 0.55 * lejosT );
  diffuseColor.rgb *= mix( vec3( 1.0 ), mix( dV, dR, wRoca ), fuerzaT );
#include <alphamap_fragment>`)
      .replace('#include <normal_fragment_maps>', `
  vec3 nTx = mix( texture2D( tValN, uvT ).xyz, texture2D( tRocN, uvT ).xyz, wRoca ) * 2.0 - 1.0;
  vec3 tT = normalize( vec3( 1.0, 0.0, 0.0 ) - nWT * nWT.x );
  vec3 bT = cross( tT, nWT );
  vec3 nP = normalize( tT * nTx.x + bT * nTx.y + nWT * nTx.z );
  nP = normalize( mix( nWT, nP, fuerzaT * 0.85 ) );
  normal = normalize( ( viewMatrix * vec4( nP, 0.0 ) ).xyz );`);
  });

  // Fachadas: los marcos y losas reciben concreto real; el vidrio sigue liso y reflectivo
  [mat.ciudad, mat.vivienda].forEach((m) => encadenar(m, (sh) => {
    Object.assign(sh.uniforms, { uFotos: fotos, tConC: u(FOTO.concreto.c), pCon: u(FOTO.concreto.prom) });
    sh.fragmentShader = `uniform float uFotos; uniform sampler2D tConC; uniform vec3 pCon;
${GLSL_DETALLE}
` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  float marcoF = 1.0 - texture2D( metalnessMap, vMetalnessMapUv ).b;
  vec3 dF = detalleFoto( texture2D( tConC, vMapUv * 6.5 ).rgb, pCon, 0.25 );
  diffuseColor.rgb *= mix( vec3( 1.0 ), dF, marcoF * uFotos * uTinte * 0.95 );`);
  }));

  // Follaje: racimos de hojas reales en tarjetas; luz de volumen y transluminiscencia a contraluz
  const tinteHojas = { value: 0 };
  encadenar(mat.hojas, (sh) => {
    sh.uniforms.uTinteH = tinteHojas;
    sh.fragmentShader = 'uniform float uTinteH;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb = mix( diffuse * 0.9, diffuseColor.rgb, uTinteH );`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  #ifdef USE_FOG
    float trasluz = pow( max( dot( normalize( vFogMundo - cameraPosition ), uSolDir ), 0.0 ), 3.0 );
    totalEmissiveRadiance += diffuseColor.rgb * uSolColor * trasluz * 2.6 * uTinteH;
  #endif`);
  });

  /* ---------- Proyecto: basamento + dos torres ---------- */
  const lineas = [];
  const paneles = [];
  const proyecto = new THREE.Group();
  escena.add(proyecto);

  function caja(w, h, d, x, y, z, m) {
    const g = new THREE.BoxGeometry(w, h, d);
    const malla = new THREE.Mesh(g, m);
    malla.position.set(x, y + h / 2, z);
    malla.castShadow = malla.receiveShadow = true;
    proyecto.add(malla);
    const a = new THREE.EdgesGeometry(g).attributes.position;
    for (let i = 0; i < a.count; i++) lineas.push(a.getX(i) + x, a.getY(i) + y + h / 2, a.getZ(i) + z);
  }

  function piso(cx, cz, w, d, y, alto, losa, comercial = false) {
    caja(w + losa.w, 0.14, d + losa.d, cx + losa.x, y, cz + losa.z, mat.losa);
    const yv = y + 0.14, hv = alto - 0.14;
    caja(w, hv, d, cx, yv, cz, mat.vidrio);
    const caras = [
      { largo: w, eje: 'x', fijo: cz + d / 2 + 0.02, rot: 0 },
      { largo: w, eje: 'x', fijo: cz - d / 2 - 0.02, rot: Math.PI },
      { largo: d, eje: 'z', fijo: cx + w / 2 + 0.02, rot: Math.PI / 2 },
      { largo: d, eje: 'z', fijo: cx - w / 2 - 0.02, rot: -Math.PI / 2 }
    ];
    caras.forEach((c) => {
      const n = Math.max(1, Math.round(c.largo / (comercial ? 1.6 : 1.05)));
      const paso = c.largo / n;
      for (let k = 0; k < n; k++) {
        const t = -c.largo / 2 + paso * (k + 0.5);
        paneles.push({
          x: c.eje === 'x' ? cx + t : c.fijo, y: yv + hv / 2, z: c.eje === 'x' ? c.fijo : cz + t,
          rot: c.rot, ancho: paso * 0.84, alto: hv * 0.86, comercial
        });
        if (k > 0) {
          const t0 = -c.largo / 2 + paso * k;
          const lx = c.eje === 'x' ? cx + t0 : c.fijo, lz = c.eje === 'x' ? c.fijo : cz + t0;
          lineas.push(lx, yv, lz, lx, yv + hv, lz);
        }
      }
    });
  }

  piso(0, 0, 15, 9, 0, 3.2, { w: 1.2, d: 1.2, x: 0, z: 0 }, true);
  caja(16.2, 0.3, 10.2, 0, 3.2, 0, mat.losa);
  const pisosA = 20, altoPiso = 0.95;
  for (let i = 0; i < pisosA; i++) piso(-2.2, -0.6, 5.2, 4.4, 3.5 + i * altoPiso, altoPiso, { w: 1.3, d: 1.4, x: Math.sin(i * 0.55) * 0.55, z: 0.45 });
  const techoA = 3.5 + pisosA * altoPiso;
  caja(6.6, 0.3, 5.8, -2.2, techoA, -0.4, mat.losa);
  caja(2.2, 1.1, 1.8, -3, techoA + 0.3, -1, mat.losa);
  const pisosB = 12;
  for (let i = 0; i < pisosB; i++) piso(4.6, 1.3, 3.8, 3.8, 3.5 + i * altoPiso, altoPiso, { w: 0.6, d: 0.6, x: 0, z: 0 });
  caja(4.6, 0.3, 4.6, 4.6, 3.5 + pisosB * altoPiso, 1.3, mat.losa);
  const alturaTotal = techoA + 1.6;

  const geoLineas = new THREE.BufferGeometry();
  geoLineas.setAttribute('position', new THREE.Float32BufferAttribute(lineas, 3));
  proyecto.add(new THREE.LineSegments(geoLineas, mat.linea));

  const ventanas = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat.ventana, paneles.length);
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), eY = new THREE.Vector3(0, 1, 0);
    paneles.forEach((p, i) => {
      q.setFromAxisAngle(eY, p.rot); s.set(p.ancho, p.alto, 1); v.set(p.x, p.y, p.z);
      ventanas.setMatrixAt(i, m4.compose(v, q, s));
      p.enc = p.comercial ? r() < 0.9 : r() < 0.46;
      p.umbral = r(); p.calidez = r();
    });
    ventanas.setColorAt(0, new THREE.Color(0, 0, 0));
  }
  proyecto.add(ventanas);
  const cTibia = new THREE.Color(), cTmp = new THREE.Color();
  let ultimaLuz = -1;
  function encender(luz) {
    if (Math.abs(luz - ultimaLuz) < 0.003) return;
    ultimaLuz = luz;
    paneles.forEach((p, i) => {
      const k = p.enc ? clamp((luz - p.umbral * 0.8) / 0.2) : 0;
      if (p.comercial) cTibia.setRGB(1.3, 1.1, 0.85);
      else cTibia.setRGB(2.2, 1.35 + p.calidez * 0.4, 0.6 + p.calidez * 0.45).multiplyScalar(0.35 + p.calidez * 0.5);
      ventanas.setColorAt(i, cTmp.copy(cTibia).multiplyScalar(k));
    });
    ventanas.instanceColor.needsUpdate = true;
  }

  /* ---------- Ciudad de contexto ---------- */
  // Torres de oficinas y vivienda en el fondo del valle, y barrios bajos que suben por las laderas
  const geosOficina = [], geosVivienda = [];
  const sitio = [];
  const cTinte = new THREE.Color();
  function edificio(destino, x, z, w, d, h, { y0 = 0, color = 0xffffff, techo = null, contorno = true } = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y0 + h / 2, z);
    const uv = g.attributes.uv;
    const ou = r(), ov = r();
    const anchos = [d, d, 0, 0, w, w];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      if (anchos[f] === 0) { uv.setXY(i, 0.003, 0.003); continue; }
      uv.setXY(i, uv.getX(i) * (anchos[f] / 17.6) + ou, uv.getY(i) * (h / 15.2) + ov);
    }
    const col = new Float32Array(24 * 3);
    cTinte.set(color);
    for (let i = 0; i < 24; i++) {
      const c = i >= 8 && i < 12 && techo !== null ? cTinte.clone().set(techo) : cTinte;
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    destino.push(g);
    if (!contorno) return;
    const y = 0.03;
    sitio.push(x - w / 2, y, z - d / 2, x + w / 2, y, z - d / 2, x + w / 2, y, z - d / 2, x + w / 2, y, z + d / 2,
      x + w / 2, y, z + d / 2, x - w / 2, y, z + d / 2, x - w / 2, y, z + d / 2, x - w / 2, y, z - d / 2);
  }
  // cubierta a dos aguas, indexada como BoxGeometry para poder fusionarla
  function tejado(destino, x, z, w, d, y0, alto, color) {
    const largoX = w >= d, L = (largoX ? w : d) / 2 + 0.12, A = (largoX ? d : w) / 2 + 0.12;
    const P = (l, a, y) => (largoX ? [x + l, y0 + y, z + a] : [x + a, y0 + y, z + l]);
    const v = [
      P(-L, -A, 0), P(L, -A, 0), P(L, 0, alto), P(-L, 0, alto), // faldón 1
      P(L, A, 0), P(-L, A, 0), P(-L, 0, alto), P(L, 0, alto),   // faldón 2
      P(-L, A, 0), P(-L, -A, 0), P(-L, 0, alto), P(-L, 0, alto), // hastial
      P(L, -A, 0), P(L, A, 0), P(L, 0, alto), P(L, 0, alto)      // hastial
    ].flat();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    const idx = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 12, 13, 14];
    // asegurar caras hacia afuera en ambas orientaciones
    g.setIndex(!largoX ? idx : idx.map((n, i) => (i % 3 === 1 ? idx[i + 1] : i % 3 === 2 ? idx[i - 1] : n)));
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(32).fill(0.003), 2));
    const c = new THREE.Color(color), col = [];
    for (let i = 0; i < 16; i++) col.push(c.r, c.g, c.b);
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    destino.push(g);
  }
  const tejas = [0x8a5643, 0x7a4b3b, 0x4f5357, 0x95634d];

  const tonosOficina = [0xd9dde0, 0xc3ccd3, 0xb9c3c9, 0xe4ddd2, 0xaab4bb, 0xcfd6d8];
  const tonosVivienda = [0xf2ede4, 0xe9e1d3, 0xdcd3c4, 0xf6f3ee, 0xd8cbb8, 0xe6d9c6];
  const elegir = (a) => a[Math.floor(r() * a.length)];
  const VERDE_TECHO = 0x5d7146;

  const manzanas = [];
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
    const cx = i === 0 ? 0 : Math.sign(i) * (35 + (Math.abs(i) - 1) * 30);
    const cz = j === 0 ? 0 : Math.sign(j) * (35 + (Math.abs(j) - 1) * 30);
    manzanas.push({ cx, cz, w: i === 0 ? 35 : 25, d: j === 0 ? 35 : 25 });
  }
  const CENTRO = { x: 62, z: -72 }; // pequeño núcleo de torres, detrás del proyecto
  manzanas.forEach((m) => {
    const dist = Math.hypot(m.cx, m.cz);
    if (dist < 1 || esParque(m.cx, m.cz) || esCampo(m.cx, m.cz)) return;
    const nucleo = Math.exp(-((m.cx - CENTRO.x) ** 2 + (m.cz - CENTRO.z) ** 2) / (42 * 42));
    const borde = suave(60, LIMITE_CIUDAD, dist); // hacia el borde baja la densidad y la altura
    const div = m.w > 30 ? 3 : 2; // lotes de escala humana, nunca una manzana entera
    const lw = (m.w - 3) / div, ld = (m.d - 3) / div;
    for (let a = 0; a < div; a++) for (let b = 0; b < div; b++) {
      if (r() < 0.12 + borde * 0.35) continue; // patios y jardines
      const w = lw - 1.6 - r() * 2.8, d = ld - 1.6 - r() * 2.8;
      const x = m.cx - (m.w - 3) / 2 + lw * (a + 0.5), z = m.cz - (m.d - 3) / 2 + ld * (b + 0.5);
      const cercania = suave(30, 70, dist);
      let h = (1.6 + r() * 5 + (r() < 0.12 ? r() * 8 : 0)) * mezcla(0.55, 1, cercania) * (1 - borde * 0.55) + nucleo * (8 + r() * 13);
      if (h > 11) {
        // torre: fuste de vidrio con remate retranqueado
        const h1 = h * (0.72 + r() * 0.12);
        edificio(geosOficina, x, z, w, d, h1, { color: elegir(tonosOficina) });
        edificio(geosOficina, x + (r() - 0.5) * w * 0.2, z + (r() - 0.5) * d * 0.2, w * (0.6 + r() * 0.15), d * (0.6 + r() * 0.15), h - h1,
          { y0: h1, color: elegir(tonosOficina), techo: r() < 0.4 ? VERDE_TECHO : null, contorno: false });
      } else if (h > 3.2) {
        edificio(r() < 0.35 ? geosOficina : geosVivienda, x, z, w, d, h,
          { color: elegir(tonosVivienda), techo: r() < 0.45 ? VERDE_TECHO : null });
      } else {
        // casas: varias unidades pequeñas por lote, con cubierta verde o a dos aguas
        const nx = Math.max(1, Math.round(w / 4.5)), nz = Math.max(1, Math.round(d / 5));
        for (let qx = 0; qx < nx; qx++) for (let qz = 0; qz < nz; qz++) {
          if (r() < 0.22) continue;
          const cw = (w / nx) * (0.55 + r() * 0.25), cd = (d / nz) * (0.5 + r() * 0.25);
          const px = x - w / 2 + (w / nx) * (qx + 0.5), pz = z - d / 2 + (d / nz) * (qz + 0.5);
          const ch = 0.9 + r() * 1.1;
          const verde = r() < 0.35;
          edificio(geosVivienda, px, pz, cw, cd, ch, { color: elegir(tonosVivienda), techo: verde ? VERDE_TECHO : 0x9a958c });
          if (!verde) tejado(geosVivienda, px, pz, cw, cd, ch, 0.5 + r() * 0.3, elegir(tejas));
        }
      }
    }
  });

  // Barrios en las laderas: casas pequeñas siguiendo el terreno, fuera del bosque
  const casas = movil ? 260 : 520;
  for (let k = 0, intentos = 0; k < casas && intentos < 40000; intentos++) {
    const ang = r() * Math.PI * 2, rad = 128 + r() * 180;
    const x = (Math.cos(ang) * rad) / 0.62, z = Math.sin(ang) * rad;
    if (Math.hypot(x - LAGO.x, (z - LAGO.z) * 1.45) < LAGO.r * 1.4) continue;
    const y = sueloEn(x, z);
    if (y < 0.4 || y > 34 || bosque(x, z) > 0.35 || fbm(x * 0.02 - 50, z * 0.02, 2) < 0.5) continue;
    const w = 1.6 + r() * 1.8, d = 1.4 + r() * 1.3, h = 0.9 + r() * 1.1;
    const verde = r() < 0.3;
    edificio(geosVivienda, x, z, w, d, h + 0.7, { y0: y - 0.7, color: elegir(tonosVivienda), techo: verde ? VERDE_TECHO : 0x8a6f5c, contorno: false });
    if (!verde) tejado(geosVivienda, x, z, w, d, y + h, 0.45 + r() * 0.3, elegir(tejas));
    k++;
  }

  const ciudad = new THREE.Mesh(mergeGeometries(geosOficina), mat.ciudad);
  const vivienda = new THREE.Mesh(mergeGeometries(geosVivienda), mat.vivienda);
  ciudad.castShadow = ciudad.receiveShadow = vivienda.castShadow = vivienda.receiveShadow = true;
  escena.add(ciudad, vivienda);
  const geoSitio = new THREE.BufferGeometry();
  geoSitio.setAttribute('position', new THREE.Float32BufferAttribute(sitio, 3));
  escena.add(new THREE.LineSegments(geoSitio, mat.sitio));

  /* ---------- Suelo urbano, valle y lago ---------- */
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), mat.suelo);
  suelo.rotation.x = -Math.PI / 2;
  suelo.receiveShadow = true;
  escena.add(suelo);

  {
    const g = geoTerreno;
    const pos = g.attributes.position;
    g.computeVertexNormals();
    const nor = g.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color(), tmp = new THREE.Color();
    const pasto = new THREE.Color(0x4c583c), pastoSeco = new THREE.Color(0x6b6a49), cultivo = new THREE.Color(0x5d6b3f);
    const monte = new THREE.Color(0x1f2f1b), roca = new THREE.Color(0x6a645b), rocaAlta = new THREE.Color(0x8a857c), orilla = new THREE.Color(0x4d473d);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const d = distValle(x, z);
      c.copy(pasto).lerp(pastoSeco, suave(0.45, 0.75, fbm(x * 0.012, z * 0.012, 3)) * 0.7);
      // mosaico de cultivos en el fondo del valle, lejos de la ciudad
      if (d > 170 && y < 6) c.lerp(tmp.copy(cultivo).lerp(pastoSeco, hash(Math.floor(x / 26), Math.floor(z / 18))), 0.55 * (1 - suave(3, 6, y)));
      c.lerp(monte, bosque(x, z) * suave(0.6, 5, y) * (1 - suave(120, 170, y)));
      const pendiente = 1 - nor.getY(i);
      c.lerp(roca, suave(0.34, 0.6, pendiente) * 0.85);
      c.lerp(rocaAlta, suave(170, 260, y) * 0.7);
      c.lerp(orilla, 1 - suave(-1.4, -0.1, y));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // El terreno va por parcelas de la malla: el motor descarta las que quedan fuera de cámara
    // y las que ningún encuadre de la página muestra ni siquiera se crean.
    // (geoTerreno completo se conserva para sueloEn: los árboles y las casas se apoyan en él)
    const PARCELA = SEG / 10, n = PARCELA + 1;
    const tri = [];
    for (let j = 0; j < PARCELA; j++) for (let i = 0; i < PARCELA; i++) {
      const a = j * n + i, b = a + n;
      tri.push(a, b, a + 1, b, b + 1, a + 1); // misma diagonal que PlaneGeometry
    }
    const indice = new THREE.Uint16BufferAttribute(tri, 1); // un solo índice para todas las parcelas
    for (let pj = 0; pj < SEG; pj += PARCELA) for (let pi = 0; pi < SEG; pi += PARCELA) {
      const sub = new THREE.BufferGeometry();
      ['position', 'normal', 'color'].forEach((nombre) => {
        const fuente = g.attributes[nombre].array, datos = new Float32Array(n * n * 3);
        for (let j = 0; j < n; j++) {
          const k = ((pj + j) * (SEG + 1) + pi) * 3;
          datos.set(fuente.subarray(k, k + n * 3), j * n * 3);
        }
        sub.setAttribute(nombre, new THREE.BufferAttribute(datos, 3));
      });
      sub.setIndex(indice);
      sub.computeBoundingBox();
      sub.computeBoundingSphere();
      if (!seVe(sub.boundingBox)) continue;
      const parcela = new THREE.Mesh(sub, mat.terreno);
      parcela.receiveShadow = true;
      // la oclusión ambiental es de contacto: en las montañas lejanas no aporta y se ahorra ese pase
      const bb = sub.boundingBox;
      if (Math.hypot(Math.max(0, bb.min.x, -bb.max.x), Math.max(0, bb.min.z, -bb.max.z)) > 260) parcela.userData.sinAO = true;
      escena.add(parcela);
    }
  }
  const lago = new THREE.Mesh(new THREE.PlaneGeometry(LAGO.r * 3.2, LAGO.r * 2.4), mat.agua);
  lago.rotation.x = -Math.PI / 2;
  lago.position.set(LAGO.x, -0.75, LAGO.z);
  escena.add(lago);

  const reticula = new THREE.GridHelper(240, 80, 0x5d7488, 0x2a3d4e);
  reticula.material.transparent = true;
  escena.add(reticula);

  /* ---------- Vegetación: copas con volumen y oclusión horneada en los vértices ---------- */
  // Copa frondosa: varios lóbulos deformados con ruido, sombreado suave; altura 0..1, ancho ~1
  function geoFrondoso(semilla, detalle = 3) {
    const q = azar(semilla), partes = [];
    const lobulos = [[0, 0.5, 0, 0.5]];
    for (let k = 0; k < 6; k++) lobulos.push([(q() - 0.5) * 0.55, 0.42 + q() * 0.38, (q() - 0.5) * 0.55, 0.26 + q() * 0.14]);
    lobulos.forEach(([x, y, z, rad]) => {
      const g = new THREE.IcosahedronGeometry(rad, detalle);
      g.deleteAttribute('uv'); g.deleteAttribute('normal');
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const n = 1 + (ruidoV(vx * 9 + semilla, vy * 9 + vz * 7) - 0.5) * 0.3 + (ruidoV(vx * 38 - vz * 31, vy * 38) - 0.5) * 0.14;
        pos.setXYZ(i, vx * n + x, vy * n * 0.92 + y, vz * n + z);
      }
      partes.push(mergeVertices(g));
    });
    return terminarCopa(mergeGeometries(partes), 0.32);
  }
  // Conífera: pisos de ramas cónicos, cada vez más estrechos
  function geoConifera(semilla, radiales = 10, alturas = 2) {
    const q = azar(semilla), partes = [];
    const pisos = 5;
    for (let k = 0; k < pisos; k++) {
      const u = k / pisos, rad = 0.5 * (1 - u * 0.78), alto = 0.36;
      const g = new THREE.ConeGeometry(rad, alto, radiales, alturas);
      g.deleteAttribute('uv'); g.deleteAttribute('normal');
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vz = pos.getZ(i), j = 1 + (q() - 0.5) * 0.25;
        pos.setXYZ(i, vx * j, pos.getY(i), vz * j);
      }
      g.translate(0, 0.14 + u * 0.68, 0);
      partes.push(mergeVertices(g));
    }
    return terminarCopa(mergeGeometries(partes), 0.38);
  }
  // Oclusión ambiental horneada: oscuro abajo y adentro, claro arriba y en el borde
  function terminarCopa(g, minimo) {
    g.computeVertexNormals();
    g.computeBoundingBox();
    const b = g.boundingBox, pos = g.attributes.position, col = [];
    for (let i = 0; i < pos.count; i++) {
      const alt = (pos.getY(i) - b.min.y) / (b.max.y - b.min.y);
      const borde = Math.min(1, Math.hypot(pos.getX(i), pos.getZ(i)) / 0.5);
      // racimos de hojas: variación fina de tono además de la oclusión
      const racimo = 0.78 + 0.22 * hash(Math.round(pos.getX(i) * 40), Math.round((pos.getY(i) + pos.getZ(i)) * 40));
      const ao = (minimo + (1 - minimo) * (0.55 * alt + 0.45 * borde ** 1.5)) * racimo;
      col.push(ao * 0.98, ao * 1.03, ao * 0.9);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.translate(0, -b.min.y, 0);
    return g;
  }
  const GEO_FRONDOSO_LEJOS = geoFrondoso(17, 1), GEO_CONIFERA = geoConifera(29);
  // misma silueta con menos caras, para los árboles a cientos de metros (ahí la niebla ya suaviza el detalle)
  const GEO_FRONDOSO_MIN = geoFrondoso(17, 0), GEO_CONIFERA_MIN = geoConifera(29, 6, 1);

  // Copa de tarjetas: racimos de hojas fotográficas repartidos en un elipsoide.
  // Las normales apuntan hacia afuera de la copa (luz de volumen, no de plano) y el color guarda la oclusión.
  function geoCopaHojas(semilla, tarjetas) {
    const q = azar(semilla);
    const pos = [], nor = [], uvs = [], col = [], idx = [];
    const centro = new THREE.Vector3(0, 0.55, 0), p = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3();
    const tA = new THREE.Vector3(), bA = new THREE.Vector3(), fuera = new THREE.Vector3(), esquina = new THREE.Vector3();
    for (let k = 0; k < tarjetas; k++) {
      const th = q() * Math.PI * 2, ph = Math.acos(2 * q() - 1), rr = 0.5 + 0.5 * Math.cbrt(q());
      p.set(Math.sin(ph) * Math.cos(th) * 0.5 * rr, 0.55 + Math.cos(ph) * 0.44 * rr, Math.sin(ph) * Math.sin(th) * 0.5 * rr);
      fuera.copy(p).sub(centro).normalize();
      n.copy(fuera).add(t.set(q() - 0.5, q() - 0.5, q() - 0.5).multiplyScalar(1.1)).normalize();
      t.set(0, 1, 0).cross(n); if (t.lengthSq() < 1e-4) t.set(1, 0, 0); t.normalize();
      b.copy(n).cross(t).normalize();
      const giro = (q() - 0.5) * 1.6, tam = 0.36 + q() * 0.2;
      tA.copy(t).multiplyScalar(Math.cos(giro)).addScaledVector(b, Math.sin(giro)).multiplyScalar(tam / 2);
      bA.copy(b).multiplyScalar(Math.cos(giro)).addScaledVector(t, -Math.sin(giro)).multiplyScalar(tam / 2);
      const cuad = Math.floor(q() * 4), u0 = (cuad % 2) * 0.5, v0 = cuad < 2 ? 0.5 : 0;
      const ao = 0.42 + 0.58 * clamp((p.y - 0.12) / 0.85) * (0.55 + 0.45 * rr);
      const base = pos.length / 3;
      [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].forEach(([sx, sy, uu, vv]) => {
        esquina.copy(p).addScaledVector(tA, sx).addScaledVector(bA, sy);
        pos.push(esquina.x, esquina.y, esquina.z);
        const nn = fuera.clone().multiplyScalar(0.75).addScaledVector(n, 0.25).normalize();
        nor.push(nn.x, nn.y, nn.z);
        uvs.push(u0 + uu * 0.5, v0 + vv * 0.5);
        col.push(ao * 0.97, ao, ao * 0.92);
      });
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }
  const GEO_COPA_HOJAS = geoCopaHojas(23, movil ? 46 : 72);

  /* ---------- Árboles ---------- */
  const OJOS = [new THREE.Vector3(8, 0, 28), new THREE.Vector3(-12, 0, 25)];
  const arboles = [];
  const libre = (x, z) => !OJOS.some((o) => Math.hypot(o.x - x, o.z - z) < 8) && !(x > 1 && x < 15 && z > 22 && z < 60);
  const sembrar = (x, z) => { if (libre(x, z)) arboles.push({ x, z, s: 0.8 + r() * 0.7 }); };
  manzanas.filter((m) => esParque(m.cx, m.cz)).forEach((m) => {
    for (let k = 0; k < 22; k++) sembrar(m.cx + (r() - 0.5) * (m.w - 5), m.cz + (r() - 0.5) * (m.d - 5));
  });
  // arboledas en los bordes del valle, donde la ciudad se abre al campo
  for (let k = 0; k < 260; k++) {
    const ang = r() * Math.PI * 2, rad = 100 + r() * 22;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (Math.abs(x) < 118 && Math.abs(z) < 118 && !CALLES.some((c) => Math.abs(c - x) < 4 || Math.abs(c - z) < 4)) sembrar(x, z);
  }
  for (let t = -15; t <= 15; t += 3.4) { sembrar(t, -16.2); sembrar(16.2, t); sembrar(-16.2, t); }
  CALLES.filter((c) => Math.abs(c) <= 50).forEach((c) => {
    for (let t = -70; t <= 70; t += 6) { if (Math.abs(t) > 23 && !(c === 20 && Math.abs(t) < 40)) { sembrar(t, c + 3.6); sembrar(c - 3.6, t); } }
  });
  // Árboles urbanos por parcelas de 60 unidades: a la altura de los ojos, la mayoría queda fuera de cámara
  const GEO_TRONCO = new THREE.CylinderGeometry(0.06, 0.1, 1, 6);
  {
    const q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), eY = new THREE.Vector3(0, 1, 0);
    arboles.forEach((a) => {
      const alto = 1.9 * a.s;
      a.tronco = new THREE.Matrix4().compose(v.set(a.x, alto / 2, a.z), q.identity(), s.set(1, alto, 1));
      const ancho = (2.4 + r() * 0.6) * a.s;
      q.setFromAxisAngle(eY, r() * 6.28);
      a.copa = new THREE.Matrix4().compose(v.set(a.x, alto * 0.62, a.z), q, s.set(ancho, (2 + r() * 0.5) * a.s, ancho));
      a.color = new THREE.Color().setRGB(0.62 + r() * 0.3, 0.64 + r() * 0.26, 0.52 + r() * 0.26);
    });
    enParcelas(arboles, 60).forEach((grupo) => {
      const copas = new THREE.InstancedMesh(GEO_COPA_HOJAS, mat.hojas, grupo.length);
      const troncos = new THREE.InstancedMesh(GEO_TRONCO, mat.tronco, grupo.length);
      grupo.forEach((a, i) => { copas.setMatrixAt(i, a.copa); copas.setColorAt(i, a.color); troncos.setMatrixAt(i, a.tronco); });
      copas.userData.sinAO = true; // las tarjetas no deben oscurecer la oclusión ambiental como si fueran sólidas
      copas.castShadow = troncos.castShadow = copas.receiveShadow = true;
      escena.add(copas, troncos);
    });
  }

  /* ---------- Bosque en los cerros ---------- */
  // Solo se plantan los árboles que algún encuadre de la página llega a mostrar. Se dibujan por
  // parcelas de 160 unidades, con dos niveles de detalle según la distancia a la cámara.
  {
    const N = movil ? 6000 : 22000;
    const pinos = [], frondosos = [];
    for (let k = 0, intentos = 0; pinos.length + frondosos.length < N && intentos < N * 12; intentos++) {
      const ang = r() * Math.PI * 2, rad = 118 + r() ** 1.5 * 600;
      const x = (Math.cos(ang) * rad) / 0.62, z = Math.sin(ang) * rad;
      const y = sueloEn(x, z);
      if (y < 0.3 || y > 150) continue;
      if (r() > bosque(x, z)) continue;
      (y > 45 || r() < 0.45 ? pinos : frondosos).push([x, y, z, 0.8 + r() * 0.9]);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), eY = new THREE.Vector3(0, 1, 0);
    const c = new THREE.Color();
    const verdes = [0x2a3a24, 0x31452a, 0x26351f, 0x3a4a2c, 0x2e3f2f];
    const ESPECIES = [
      { cerca: GEO_CONIFERA, lejos: GEO_CONIFERA_MIN, alto: 5.6, ancho: 2.6 },
      { cerca: GEO_FRONDOSO_LEJOS, lejos: GEO_FRONDOSO_MIN, alto: 3.8, ancho: 4.4 }
    ];
    // giro y color en el mismo orden de siempre: la semilla del resto de la escena no cambia
    const plantar = (lista, especie) => lista.map(([x, y, z, k]) => ({ x, y, z, k, especie, giro: r() * 6.28, verde: verdes[Math.floor(r() * verdes.length)], tono: 0.8 + r() * 0.4 }));
    const todos = [...plantar(pinos, 0), ...plantar(frondosos, 1)];
    // 1) fuera los árboles que ningún encuadre ve, juzgados por celdas de 40 unidades
    const caja = new THREE.Box3();
    const visibles = enParcelas(todos, 40).filter((celda) => {
      caja.makeEmpty();
      celda.forEach((a) => {
        const e = ESPECIES[a.especie], radio = (e.ancho * a.k) / 2;
        caja.expandByPoint(v.set(a.x - radio, a.y - 0.4, a.z - radio));
        caja.expandByPoint(v.set(a.x + radio, a.y - 0.4 + e.alto * a.k, a.z + radio));
      });
      return seVe(caja);
    }).flat();
    // 2) parcelas de dibujo: cerca, la copa completa; lejos, la misma silueta con menos caras
    const DETALLE = 340;
    enParcelas(visibles, 160).forEach((grupo) => {
      const centro = new THREE.Vector3();
      grupo.forEach((a) => centro.add(v.set(a.x, a.y, a.z)));
      centro.divideScalar(grupo.length);
      const lod = new THREE.LOD();
      lod.position.copy(centro);
      lod.userData.sinAO = true; // a esta distancia la oclusión de contacto no se aprecia
      const cerca = new THREE.Group(), lejos = new THREE.Group();
      ESPECIES.forEach((e, especie) => {
        const lista = grupo.filter((a) => a.especie === especie);
        if (!lista.length) return;
        const im = new THREE.InstancedMesh(e.cerca, mat.bosque, lista.length);
        lista.forEach((a, i) => {
          q.setFromAxisAngle(eY, a.giro);
          im.setMatrixAt(i, m4.compose(v.set(a.x - centro.x, a.y - 0.4 - centro.y, a.z - centro.z), q, s.set(e.ancho * a.k, e.alto * a.k, e.ancho * a.k)));
          im.setColorAt(i, c.set(a.verde).multiplyScalar(a.tono));
        });
        const min = new THREE.InstancedMesh(e.lejos, mat.bosque, lista.length);
        min.instanceMatrix = im.instanceMatrix; // mismos árboles, mismos búferes en la GPU
        min.instanceColor = im.instanceColor;
        cerca.add(im); lejos.add(min);
      });
      lod.addLevel(cerca, 0);
      lod.addLevel(lejos, DETALLE);
      escena.add(lod);
    });
    // el bosque está fuera del alcance de las sombras del sol: recibe luz y niebla, no proyecta
  }

  /* ---------- Faroles ---------- */
  const faroles = [];
  CALLES.filter((c) => Math.abs(c) <= 50).forEach((c) => {
    for (let t = -66; t <= 66; t += 8.5) {
      if (CALLES.some((k) => Math.abs(k - t) < 4)) continue;
      [[t, c + 3.1], [t, c - 3.1], [c + 3.1, t], [c - 3.1, t]].forEach(([x, z]) => {
        if (!OJOS.some((o) => Math.hypot(o.x - x, o.z - z) < 9)) faroles.push([x, z]);
      });
    }
  });
  const postes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.05, 1.6, 5), mat.poste, faroles.length);
  const cabezas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 10, 8), mat.farol, faroles.length);
  {
    const m4 = new THREE.Matrix4();
    faroles.forEach(([x, z], i) => {
      postes.setMatrixAt(i, m4.makeTranslation(x, 0.8, z));
      cabezas.setMatrixAt(i, m4.makeTranslation(x, 1.62, z));
    });
  }
  escena.add(postes, cabezas);

  /* ---------- Tráfico: estelas de luz ---------- */
  const autos = [];
  CALLES.filter((c) => Math.abs(c) <= 80).forEach((c) => {
    for (let k = 0; k < (Math.abs(c) <= 50 ? 7 : 4); k++) {
      const dir = k % 2 ? 1 : -1;
      autos.push({ eje: 'x', fijo: c + dir * 1.2, dir, vel: 5 + r() * 4, fase: r() * 240 });
      autos.push({ eje: 'z', fijo: c - dir * 1.2, dir, vel: 5 + r() * 4, fase: r() * 240 });
    }
  });
  const estelas = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.05, 2.6), mat.trazo, autos.length);
  autos.forEach((a, i) => estelas.setColorAt(i, a.dir > 0 ? new THREE.Color(3.2, 3.1, 3) : new THREE.Color(3.4, 0.22, 0.12)));
  escena.add(estelas);
  const m4a = new THREE.Matrix4(), qa = new THREE.Quaternion(), va = new THREE.Vector3(), sa = new THREE.Vector3(1, 1, 1), eYa = new THREE.Vector3(0, 1, 0);
  function moverAutos(t) {
    autos.forEach((a, i) => {
      const s = ((((a.fase + t * a.vel * a.dir) % 240) + 240) % 240) - 120;
      if (a.eje === 'x') { va.set(s, 0.32, a.fijo); qa.setFromAxisAngle(eYa, Math.PI / 2); }
      else { va.set(a.fijo, 0.32, s); qa.identity(); }
      estelas.setMatrixAt(i, m4a.compose(va, qa, sa));
    });
    estelas.instanceMatrix.needsUpdate = true;
  }
  moverAutos(0);

  /* ---------- Cielo y luz ---------- */
  const cielo = new Sky();
  cielo.scale.setScalar(10000);
  cielo.material.fragmentShader = 'uniform float uOpacidad;\n' + cielo.material.fragmentShader.replace('vec4( retColor, 1.0 )', 'vec4( retColor, uOpacidad )');
  cielo.material.uniforms.uOpacidad = { value: 0 };
  cielo.material.transparent = true;
  escena.add(cielo);

  const hemi = new THREE.HemisphereLight(0xbcd2ea, 0x2a2622, 1);
  const sol = new THREE.DirectionalLight(0xffffff, 2);
  sol.castShadow = true;
  sol.shadow.mapSize.set(movil ? 2048 : 4096, movil ? 2048 : 4096);
  Object.assign(sol.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 480 });
  sol.shadow.bias = -0.0003;
  sol.shadow.normalBias = 0.04;
  // rebote: la luz que devuelven el suelo y las fachadas iluminadas hacia las caras en sombra
  const rebote = new THREE.DirectionalLight(0xb59a78, 0);
  escena.add(hemi, sol, sol.target, rebote);

  // Cielo aparte, opaco, solo para generar reflejos (mapas de entorno)
  const cieloEntorno = new Sky();
  cieloEntorno.scale.setScalar(10000);
  const escenaEntorno = new THREE.Scene();
  escenaEntorno.add(cieloEntorno);

  // Cielo fotográfico: tres panoramas (día, ocaso, noche) que se funden según la altura del sol,
  // girados para que el sol de la foto quede donde está la luz direccional.
  const uSolEscena = ((Math.PI / 2 - AZ_SOL) / (Math.PI * 2) + 0.5 + 10) % 1;
  const giros = new THREE.Vector3(...CIELOS.map((c) => c.u - uSolEscena));
  const uniformesCielo = (texturas, recorte, noche) => ({
    t0: { value: texturas[0] }, t1: { value: texturas[1] }, t2: { value: texturas[2] },
    uPesos: { value: new THREE.Vector3(0, 1, 0) }, uGiro: { value: giros }, uRecorte: { value: recorte }, uNoche: { value: noche },
    uOpacidad: { value: 0 }, uExposicion: { value: 1 }, uInvEntrada: { value: ACES_ENTRADA_INV }, uInvSalida: { value: ACES_SALIDA_INV }
  });
  const cieloFoto = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({
    uniforms: uniformesCielo(cieloFondo, RECORTE_CIELO, BRILLO_NOCHE), vertexShader: CIELO_VERT, fragmentShader: CIELO_FRAG,
    defines: { FONDO: '' }, side: THREE.BackSide, depthWrite: false, transparent: true, fog: false
  }));
  cieloFoto.frustumCulled = false;
  cieloFoto.renderOrder = -10; // primero entre los transparentes: lo demás se dibuja encima
  cieloFoto.visible = false;
  cieloFoto.userData.sinAO = true;
  cieloFoto.onBeforeRender = (ren, esc, cam) => { cieloFoto.position.copy(cam.position); cieloFoto.updateMatrixWorld(); };
  escena.add(cieloFoto);
  // el mismo panorama en alto rango dinámico, para la luz ambiental y los reflejos
  const cieloLuz = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({
    uniforms: uniformesCielo(cieloHDR, 1, 1), vertexShader: CIELO_VERT, fragmentShader: CIELO_FRAG, side: THREE.BackSide, depthWrite: false
  }));
  const escenaLuz = new THREE.Scene();
  escenaLuz.add(cieloLuz);
  const pesosCielo = (sol, destino) => {
    const dia = suave(9, 30, sol), noche = 1 - suave(-4.5, 0.5, sol);
    return destino.set(dia, Math.max(0, 1 - dia - noche), noche);
  };

  const dirSol = new THREE.Vector3();
  function ajustarCielo(sky, elev) {
    const u = sky.material.uniforms;
    dirSol.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), AZ_SOL);
    u.sunPosition.value.copy(dirSol);
    u.turbidity.value = 3.2;
    u.rayleigh.value = mezcla(3.2, 1.4, suave(4, 30, elev));
    u.mieCoefficient.value = 0.0028;
    u.mieDirectionalG.value = 0.86;
  }

  const cBlanco = new THREE.Color(0xffffff), cAtardecer = new THREE.Color(0xff9c5c), cTmpN = new THREE.Color();
  const nieblaDia = new THREE.Color(0x9fb2c6), nieblaOcaso = new THREE.Color(0x4a5568), nieblaNoche = new THREE.Color(0x0d1219);
  const lineaPlano = new THREE.Color(0xb4c6d4), lineaOscura = new THREE.Color(0x1a1f25);
  const greda = new THREE.Color(0xecebe7), cNoche = new THREE.Color(0x070d16);
  const cVidrio = new THREE.Color(0x1c2732), cLosa = new THREE.Color(0xd9d5cd), cCopa = new THREE.Color(0x34452f);

  function opacar(m, o) {
    m.opacity = o;
    m.visible = o > 0.005;
    m.transparent = o < 0.995 || m.blending === THREE.AdditiveBlending;
  }

  // Niebla de altura: uniformes compartidos por todos los materiales de la escena
  const niebla = { uSolDir: { value: new THREE.Vector3(0, 1, 0) }, uSolColor: { value: new THREE.Color(0) }, uNieblaCaida: { value: 0.022 } };
  const vistos = new Set();
  escena.traverse((o) => {
    if (!o.material) return;
    [].concat(o.material).forEach((mt) => {
      if (vistos.has(mt)) return;
      vistos.add(mt);
      const previo = mt.onBeforeCompile;
      mt.onBeforeCompile = (sh, ren) => { previo.call(mt, sh, ren); Object.assign(sh.uniforms, niebla); };
    });
  });

  function aplicar(e) {
    const v = e.volumen, m = e.material;
    const luz = (1 - suave(3, 14, e.sol)) * m;
    corte.constant = -0.5 + (e.crecer ?? 1) * (alturaTotal + 1);

    mat.linea.color.copy(lineaPlano).lerp(lineaOscura, v);
    opacar(mat.linea, mezcla(0.9, mezcla(0.35, 0.55, m), v));
    opacar(mat.sitio, 0.45 * (1 - v));
    reticula.material.opacity = 0.35 * (1 - v);
    reticula.visible = v < 0.995;

    opacar(mat.losa, v);
    mat.losa.color.copy(greda).lerp(cLosa, m);
    opacar(mat.vidrio, v);
    mat.vidrio.color.copy(greda).lerp(cVidrio, m);
    mat.vidrio.metalness = 0.95 * m;
    mat.vidrio.roughness = mezcla(0.85, 0.05, m);
    opacar(mat.ventana, m);
    encender(luz);

    opacar(mat.ciudad, v);
    mat.ciudad.emissiveIntensity = luz * 0.75;
    opacar(mat.vivienda, v);
    mat.vivienda.emissiveIntensity = luz * 0.7;
    tinte.value = m;
    opacar(mat.suelo, v);
    opacar(mat.terreno, v);
    opacar(mat.agua, v * m);
    opacar(mat.bosque, v);
    opacar(mat.copa, v);
    mat.copa.color.copy(greda).lerp(cCopa, m);
    opacar(mat.hojas, v);
    tinteHojas.value = m;
    opacar(mat.tronco, v);
    opacar(mat.poste, v);
    opacar(mat.farol, luz);
    opacar(mat.trazo, luz);

    ajustarCielo(cielo, e.sol);
    const noche = 1 - suave(-4.5, 1.5, e.sol);
    const conFoto = fotos.value > 0;
    cielo.material.uniforms.uOpacidad.value = m * mezcla(1, 0.28, noche); // de noche se impone el azul profundo
    cielo.visible = m > 0.005 && !conFoto;
    const uc = cieloFoto.material.uniforms;
    pesosCielo(e.sol, uc.uPesos.value);
    uc.uOpacidad.value = m;
    uc.uExposicion.value = exposicion(e);
    cieloFoto.visible = conFoto && m > 0.005;
    escena.background.copy(azulPlano).lerp(cNoche, m);

    const alto = suave(-2, 25, e.sol);
    sol.position.copy(dirSol).multiplyScalar(170);
    sol.intensity = mezcla(2.2, 3.4 * suave(-1.5, 18, e.sol), m);
    sol.color.copy(cBlanco).lerp(cAtardecer, (1 - suave(2, 26, e.sol)) * m);
    // con panorama HDR la luz ambiental viene del cielo real: la hemisférica queda como apoyo
    hemi.intensity = mezcla(0.9, (fotos.value > 0 ? 0.05 + 0.15 * alto : 0.06 + 0.5 * alto), m);
    if (fotos.value > 0) sol.intensity *= 1.25;
    // rebote: opuesto al sol en planta, rasante, sin sombras
    rebote.position.set(-dirSol.x, 0.35, -dirSol.z).normalize().multiplyScalar(100);
    rebote.intensity = 0.55 * suave(-2, 12, e.sol) * m;

    escena.fog.density = 0.0017 * m * (fotos.value > 0 ? mezcla(1, 0.5, suave(9, 30, e.sol)) : 1);
    niebla.uSolDir.value.copy(dirSol);
    niebla.uSolColor.value.copy(sol.color).multiplyScalar(0.55 * suave(-3, 6, e.sol) * m);
    if (conFoto) {
      // la niebla toma el color real del horizonte de la foto, para que las montañas se fundan con el cielo
      const w = uc.uPesos.value, ex = uc.uExposicion.value;
      escena.fog.color.setRGB(0, 0, 0);
      CIELOS.forEach((c, i) => {
        const peso = [w.x, w.y, w.z][i] * (i === 2 ? BRILLO_NOCHE : 1);
        if (peso > 0) escena.fog.color.add(sinTonos(cTmpN.setRGB(...c.horizonte, THREE.SRGBColorSpace).multiplyScalar(i === 2 ? 1 : 1), ex).multiplyScalar(peso));
      });
      escena.fog.color.multiplyScalar(0.92);
    } else if (e.sol > 3) escena.fog.color.copy(nieblaOcaso).lerp(nieblaDia, suave(3, 25, e.sol));
    else escena.fog.color.copy(nieblaNoche).lerp(nieblaOcaso, suave(-4, 3, e.sol));
    return luz;
  }

  function exposicion(e) {
    const s = e.sol;
    const f = s > 10 ? 0.52 : s > 1 ? mezcla(0.68, 0.52, (s - 1) / 9) : mezcla(0.85, 0.68, clamp((s + 4) / 5));
    return mezcla(0.62, f, e.material);
  }

  return {
    escena, aplicar, exposicion, moverAutos, alturaTotal, listo,
    get conFotos() { return fotos.value > 0; },
    entorno(elev) {
      if (fotos.value > 0) { pesosCielo(elev, cieloLuz.material.uniforms.uPesos.value); return escenaLuz; }
      ajustarCielo(cieloEntorno, elev); return escenaEntorno;
    }
  };
}

/* Acabado de cámara: viñeta, aberración cromática leve en los bordes y grano fino */
const ACABADO = {
  uniforms: { tDiffuse: { value: null }, uGrano: { value: 0 }, uSemilla: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uGrano; uniform float uSemilla; varying vec2 vUv;
    float azar( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
    void main() {
      vec2 d = vUv - 0.5;
      vec2 desvio = d * dot( d, d ) * 0.0045;
      vec3 c = vec3( texture2D( tDiffuse, vUv - desvio ).r, texture2D( tDiffuse, vUv ).g, texture2D( tDiffuse, vUv + desvio ).b );
      float vineta = smoothstep( 0.92, 0.28, length( d * vec2( 1.0, 0.82 ) ) );
      c *= mix( 0.74, 1.0, vineta );
      float luma = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
      c = mix( vec3( luma ), c, 1.1 );          // un poco más de saturación
      c = ( c - 0.5 ) * 1.06 + 0.5;             // y de contraste, como un etalonaje suave
      c += ( azar( vUv * 913.7 + uSemilla ) - 0.5 ) * uGrano;
      gl_FragColor = vec4( c, 1.0 );
    }`
};

/* Una vista = un renderizador con su propia cámara, posproceso y reflejos.
   calidad 'alta': oclusión ambiental (GTAO). Ambas calidades usan antialiasing SMAA: sobre el
   búfer de media precisión cuesta una fracción del multimuestreo y el borde se ve casi igual.
   La resolución interna se adapta para sostener unos 60 cuadros por segundo. */
export function crearVista(mundo, canvas, { dpr = 2, calidad = 'alta' } = {}) {
  const alta = calidad === 'alta';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  const ratioBase = Math.min(devicePixelRatio, dpr);
  renderer.setPixelRatio(ratioBase);
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // el mapa de sombras se recalcula solo cuando cambia algo que lo afecta (ver render)
  renderer.shadowMap.autoUpdate = false;

  const camara = new THREE.PerspectiveCamera(30, 1, 0.1, 3000);
  const destino = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, destino);
  composer.addPass(new RenderPass(mundo.escena, camara));
  let gtao = null;
  if (alta) {
    gtao = new GTAOPass(mundo.escena, camara, 1, 1);
    gtao.updateGtaoMaterial({ radius: 1.1, distanceExponent: 1.6, thickness: 1.2, scale: 1.25, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
    // la oclusión es de contacto: se calcula en la ciudad y sus laderas, no en las montañas lejanas
    gtao.setSceneClipBox(new THREE.Box3(new THREE.Vector3(-300, -4, -230), new THREE.Vector3(300, 100, 230)));
    // el cielo, las hojas, el bosque y el terreno lejano no entran en ese pase
    const ocultar = gtao.overrideVisibility.bind(gtao);
    gtao.overrideVisibility = () => { ocultar(); mundo.escena.traverse((o) => { if (o.userData.sinAO) o.visible = false; }); };
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.4, 0.6, 0.85);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  // antialiasing sobre la imagen ya revelada y antes del grano, que confundiría la detección de bordes
  composer.addPass(new SMAAPass(1, 1));
  const acabado = new ShaderPass(ACABADO);
  composer.addPass(acabado);

  const ELEVACIONES = [38, 24, 14, 6, 2, -1, -4];
  const generarEntornos = () => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const lista = ELEVACIONES.map((el) => ({ el, tex: pmrem.fromScene(mundo.entorno(el), 0, 0.1, 100).texture }));
    pmrem.dispose();
    return lista;
  };
  let entornos = generarEntornos();
  // al llegar los panoramas HDR, la luz ambiental y los reflejos pasan a ser fotográficos
  mundo.listo.then(() => {
    const viejos = entornos;
    entornos = generarEntornos();
    viejos.forEach((x) => x.tex.dispose());
  });

  let ancho = 1, alto = 1;
  function tamano(w, h) {
    ancho = Math.max(1, Math.round(w)); alto = Math.max(1, Math.round(h));
    renderer.setSize(ancho, alto, false);
    composer.setSize(ancho, alto);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
  }

  /* Resolución adaptativa: si el equipo no sostiene ~55 cuadros por segundo, la imagen interna baja
     por pasos (hasta 72 % por lado) y vuelve a subir cuando hay margen; el lienzo no cambia de tamaño
     en pantalla. Si el navegador expone el temporizador de la GPU, se usa para no bajar por lentitudes
     ajenas al dibujo y para subir solo cuando el costo previsto cabe en el cuadro. */
  const ESCALAS = [1, 0.9, 0.8, 0.72];
  let nivel = 0;
  const ritmo = { ultimo: 0, intervalos: [], gpu: [], espera: 0, castigo: 8000, subida: -1e9 };
  const gl = renderer.getContext();
  const reloj = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const consultas = [];
  const mediana = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1];
  function fijarRatio(pr) { renderer.setPixelRatio(pr); composer.setPixelRatio(pr); }
  function fijarNivel(n) {
    nivel = n;
    fijarRatio(ratioBase * ESCALAS[n]);
    tamano(ancho, alto);
  }
  function leerReloj() {
    while (consultas.length && gl.getQueryParameter(consultas[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = consultas.shift();
      if (!gl.getParameter(reloj.GPU_DISJOINT_EXT)) ritmo.gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
  }
  function adaptar(ahora) {
    const dt = ahora - ritmo.ultimo;
    ritmo.ultimo = ahora;
    if (dt > 0 && dt < 120) ritmo.intervalos.push(dt); // las pausas (sección fuera de vista) no cuentan
    if (ritmo.intervalos.length < 40) return;
    const intervalo = mediana(ritmo.intervalos), gpu = ritmo.gpu.length >= 10 ? mediana(ritmo.gpu) : null;
    ritmo.intervalos = []; ritmo.gpu = [];
    if (intervalo > 19.5 && (gpu === null || gpu > 14) && nivel < ESCALAS.length - 1) {
      // si hay que bajar justo después de haber subido, esa subida no cabía: la próxima espera el doble
      if (ahora - ritmo.subida < 6000) ritmo.castigo = Math.min(ritmo.castigo * 2, 120000);
      fijarNivel(nivel + 1);
      ritmo.espera = ahora + ritmo.castigo;
    } else if (nivel > 0 && intervalo < 17.6 && ahora > ritmo.espera) {
      const k = ESCALAS[nivel - 1] / ESCALAS[nivel];
      if (gpu === null || gpu * k * k < 13) { fijarNivel(nivel - 1); ritmo.subida = ahora; } // el costo crece con los píxeles
    }
  }

  let claveSombras = '';
  function render(e, medir = true) {
    const luz = mundo.aplicar(e);
    // sombras: cambian con el sol, con la aparición de los volúmenes, con el edificio que crece
    // y cuando llegan las texturas (las hojas proyectan su recorte)
    const clave = `${e.sol.toFixed(2)}|${e.volumen.toFixed(3)}|${(e.crecer ?? 1).toFixed(3)}|${mundo.conFotos}`;
    if (clave !== claveSombras) { renderer.shadowMap.needsUpdate = true; claveSombras = clave; }
    let mejor = entornos[0];
    entornos.forEach((x) => { if (Math.abs(x.el - e.sol) < Math.abs(mejor.el - e.sol)) mejor = x; });
    mundo.escena.environment = mejor.tex;
    // de noche el panorama (con contaminación lumínica) ilumina menos de lo que aparenta
    mundo.escena.environmentIntensity = mezcla(0.3, 0.85, e.material) * mezcla(1, 0.3, 1 - suave(-4.5, 0.5, e.sol));
    renderer.toneMappingExposure = mundo.exposicion(e);
    // con cielo fotográfico el umbral sube: solo florecen el sol, los faroles y las ventanas encendidas
    bloom.strength = (mundo.conFotos ? 0.1 : 0.16) + 0.5 * luz;
    bloom.threshold = mundo.conFotos ? 1.6 : 0.82;
    if (gtao) {
      // la oclusión solo cuando hay volúmenes completos (el corte del edificio que crece no pasa por el GTAO)
      gtao.enabled = e.volumen > 0.4 && (e.crecer ?? 1) > 0.999;
      gtao.blendIntensity = suave(0.4, 1, e.volumen);
    }
    acabado.enabled = e.material > 0.02;
    acabado.uniforms.uGrano.value = 0.035 * e.material;
    acabado.uniforms.uSemilla.value = (acabado.uniforms.uSemilla.value + 0.137) % 1;
    const q = reloj && medir && consultas.length < 4 ? gl.createQuery() : null;
    if (q) gl.beginQuery(reloj.TIME_ELAPSED_EXT, q);
    composer.render();
    if (q) { gl.endQuery(reloj.TIME_ELAPSED_EXT); consultas.push(q); }
    if (medir) {
      if (reloj) leerReloj();
      adaptar(performance.now());
    }
  }

  function captura(e, colocar, w, h) {
    const prev = [ancho, alto];
    const vo = camara.view ? { ...camara.view } : null;
    camara.clearViewOffset();
    if (nivel) fijarRatio(ratioBase); // las capturas siempre a resolución completa
    tamano(w, h);
    colocar(camara);
    camara.updateProjectionMatrix();
    render(e, false);
    const url = canvas.toDataURL('image/jpeg', 0.86);
    if (nivel) fijarRatio(ratioBase * ESCALAS[nivel]);
    tamano(prev[0], prev[1]);
    if (vo && vo.enabled) camara.setViewOffset(vo.fullWidth, vo.fullHeight, vo.offsetX, vo.offsetY, vo.width, vo.height);
    return url;
  }

  return { renderer, camara, tamano, render, captura, get ancho() { return ancho; }, get alto() { return alto; }, get escala() { return ESCALAS[nivel]; } };
}
