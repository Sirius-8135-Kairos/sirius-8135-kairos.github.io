# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Portal web de Sirius 8135 (IA e Industria 4.0, Colombia), en español (es-CO). Es un sitio estático en HTML, CSS y JS, sin paso de build. GitHub Pages lo publica desde `main` en https://sirius-8135-kairos.github.io/.

- No hay `package.json`, linter ni pruebas.
- Se evaluó migrar a Next.js y se descartó: el sitio se queda estático.

## Preferencias del usuario

- **Idioma:** responder siempre en español. El código también usa identificadores y comentarios en español (`crearMundo`, `reducido`, `colocarHero`); seguir esa convención.
- **Ramas: todo el trabajo va en `dev`.** No se crean ramas por tarea. Ahí se hacen los cambios y los experimentos, y `main` solo recibe lo que el usuario aprueba.
  1. Trabajar siempre en `dev`.
  2. Al terminar cada cambio, hacer commit y push de `dev`.
  3. No llevar nada a `main` sin una aprobación explícita del usuario. Que un cambio esté terminado o funcione no cuenta como aprobación.
  4. Con la aprobación, integrar `dev` en `main`: `git checkout main`, luego `git merge --ff-only dev`, luego `git push origin main`, y volver a `dev`. Después, verificar que Pages publicó el commit (ver Comandos).
  5. Si el usuario aprueba solo una parte de lo que hay en `dev`, preguntarle cómo llevar esa parte antes de tocar `main`; por ejemplo, con `cherry-pick`.
- **`main` nunca recibe commits directos.** Así, integrar `dev` siempre es un avance rápido (fast-forward).
- **Mensajes de commit:** en español. El título sigue el formato `Área: qué cambia` (p. ej. `Visualización: cielos HDRI y texturas reales en el valle`). El cuerpo explica el porqué y, si aplica, las mediciones.
- **Documentación:** tras un cambio importante, agregar una sección fechada al final de `docs/diagnostico-final.md` con lo que se hizo, las mediciones de antes y después y lo que se descartó. `docs/diagnostico-inicial.md` es el punto de partida del rediseño.
- **Evaluar antes de ejecutar:** si el usuario pide valorar un enfoque, primero medir y responder con datos y un plan. Implementar solo cuando lo confirme.
- **Calidad en Visualización:** el objetivo es un realismo tipo Lumen de Unreal sostenido a ~60 fps. Un cambio de rendimiento no debe degradar la imagen: compararla con la versión anterior usando las mismas cámaras.
- **Preguntar antes de:**
  - borrar `sirius-backup.zip` (implica reescribir el historial);
  - corregir mayúsculas o textos del cliente.
- **Pendientes acordados:** están en `docs/diagnostico-final.md` §7.
- **Clave de Web3Forms:** la de `assets/js/contacto.js` es una clave pública de cliente; no es un secreto.

## Comandos

```sh
python -m http.server 8000   # desde la raíz del repo → http://localhost:8000/
```

- **Servir siempre desde la raíz.** Las páginas usan rutas absolutas (`/assets/...`) y Visualización carga módulos ES con importmap, así que abrir los archivos con `file://` no funciona.
- **Revisar la sintaxis de un módulo:** `node --check` falla con `import.meta` en un `.js` suelto. Copiar el archivo a `.mjs` en una carpeta temporal y revisar esa copia.
- **Verificar el despliegue:**
  - `gh api repos/Sirius-8135-Kairos/sirius-8135-kairos.github.io/pages/builds/latest --jq '.status + " " + .commit'` debe responder `built <sha>`.
  - Luego, `curl -s https://sirius-8135-kairos.github.io/<ruta> | grep ...` confirma que el archivo publicado trae el cambio.
- **Verificación visual en Chrome:**
  - Revisar que la consola no tenga errores y tomar capturas.
  - Para la vista móvil sin redimensionar la ventana, cargar la página dentro de un `<iframe>` del mismo origen de ~400 px de ancho.

## Arquitectura

### Portal (Inicio, Nosotros, Servicios, Contacto, Visualización)

- **Páginas:** cada una es `<carpeta>/index.html`; Inicio está en la raíz. **La cabecera y el pie están copiados en las cinco páginas y en `404.html`**: un cambio de menú o de pie se replica en todas.
- **`404.html`** (raíz): GitHub Pages la sirve en cualquier dirección que no exista, a cualquier profundidad, así que solo usa rutas absolutas. `assets/js/extravio.js` muestra la dirección pedida, sugiere la sección que más se le parece (tabla `SECCIONES`; si se agrega una página, hay que sumarla ahí y a la lista de `404.html`) y dibuja la señal que se apaga. `python -m http.server` no sirve esta página en rutas inexistentes; para probarla así hace falta un servidor que responda con `404.html`. Ojo: en Windows las rutas no distinguen mayúsculas, así que `/Servicios/` existe en local pero no en Pages.
- **Carga común:** todas cargan, en este orden:
  1. Barlow y Barlow Semi Condensed (Google Fonts).
  2. Lenis (jsDelivr).
  3. `assets/css/sirius.css`: tokens y componentes compartidos.
  4. `assets/js/sirius.js`.
  5. Lo propio de cada página: `assets/css/<página>.css` y su pieza interactiva en `assets/js/` (`senal.js`, `brecha.js`, `servicios.js`, `constelacion.js`), dibujada en canvas 2D sin librerías.
- **`sirius.js`** expone `window.Sirius = { reducido, punteroFino, lenis, irA }`, que usan las demás piezas, y activa comportamientos por atributo:
  - `[data-progreso]` recibe `--p` (de 0 a 1) según el scroll;
  - `[data-flotante]`, con filas `[data-imagen]`, muestra una imagen que sigue al cursor;
  - `[data-anio]` recibe el año actual;
  - `.heroe-entra` recibe `is-lista` al cargar.

  Aparte, `constelacion.js` dibuja todo `canvas[data-constelacion]`.
- **Movimiento:** todo respeta `prefers-reduced-motion` mostrando el estado final estático. Los efectos de cursor solo se activan con puntero fino.
- **Color:**
  - cian `--cian #05c3dd`: interfaz y señal digital;
  - ámbar `--luz #f2b35e`: luz física, solo en Visualización;
  - fondo `--fondo #0b131c`.
- **Jekyll:** GitHub Pages procesa el sitio con Jekyll. `_config.yml` solo excluye archivos internos. Todo archivo interno nuevo debe agregarse a `exclude`, en especial los `.md`, que Pages convertiría en páginas.

### Visualización (`visualizacion/`)

Escena 3D en tiempo real con Three.js 0.170. El importmap está en `index.html`, y los addons deben ser de la misma versión que `three`.

- **`proyectos.js`** (script clásico) define `window.PROYECTOS`. Es el único archivo que hay que editar para cargar videos, pósters y datos reales. Si un proyecto no tiene póster, la página genera una captura de la propia escena.
- **`escena.js`:**
  - `crearMundo({ movil, encuadres })` construye la escena una sola vez.
  - `mundo.aplicar(e)` la lleva del plano al render según el estado `{ volumen, material, sol, crecer }`.
  - `crearVista(mundo, canvas, { dpr, calidad })` crea un renderizador con su propia cámara y posproceso. Las vistas del héroe, del visor RV y de las capturas comparten el mismo mundo.
- **`app.js`:**
  - interfaz;
  - cámara del héroe ligada al scroll (`colocarHero`, etapas en `PUNTOS_ETAPA`);
  - visor RV estereoscópico (`iniciarLente`);
  - capturas (`TOMAS`, `TOMA_DESTACADA`);
  - respaldo en SVG cuando no hay WebGL (`html.sin-webgl`).
- **`recursos/`:**
  - Texturas PBR y cielos HDRI con licencia CC0 (Poly Haven, ambientCG); los créditos están en `CREDITOS.md`.
  - `recursos.json` guarda los promedios de color y la posición del sol medidos en cada archivo. `escena.js` los usa para empatar niebla, cielo y luz.
  - Si se reemplaza un recurso, hay que actualizar `recursos.json` y `CREDITOS.md`.

#### Acoplamientos que no se ven en un solo archivo

- **Recorte por encuadres.** `encuadresPosibles()` en `app.js` arma unos 3.760 frustums con las mismas funciones de cámara de la página (héroe, visor RV, tomas). `crearMundo` no modela el bosque ni el terreno que queden fuera de todos ellos.
  - Toda cámara, toma o rango de mirada nuevo debe agregarse ahí; si no, faltarán árboles y terreno en pantalla.
  - Por eso la órbita del héroe oscila dentro de `±DERIVA` en lugar de girar sin límite.
- **Aleatoriedad determinista.** Todo sale de `azar(8135)`, y el orden de las llamadas a `r()` fija la posición de cada edificio y árbol. Al refactorizar hay que conservar ese orden; si no, la ciudad cambia.
- **Sombras en caché.** Con `shadowMap.autoUpdate = false`, `render()` recalcula las sombras solo cuando cambia la clave `sol | volumen | crecer | conFotos`. Lo nuevo que proyecte sombra y se mueva debe entrar en esa clave.
- **Calidad por dispositivo.**
  - `movil` (≤ 860 px) usa `calidad: 'media'`, sin GTAO. También reduce la escena: 6.000 árboles de bosque en lugar de 22.000, la mitad de las casas, y terreno y mapa de sombras con menos resolución.
  - En `'alta'`, el GTAO se limita a una caja alrededor de la ciudad y excluye las mallas con `userData.sinAO = true`.
- **Posproceso.** Corre sobre un búfer HalfFloat sin MSAA, en este orden: RenderPass → GTAO (solo `'alta'`) → Bloom → OutputPass → SMAA → `ACABADO` (viñeta, aberración y grano).
- **Resolución adaptativa.** Si el equipo no sostiene ~55 fps, la resolución interna baja por pasos hasta 72 % (`ESCALAS`) y vuelve a subir cuando hay margen.
  - Se mide por el intervalo entre cuadros y, si está disponible, con `EXT_disjoint_timer_query_webgl2`.
  - `captura()` siempre renderiza a resolución completa.
- **Parcelas y detalle por distancia.** Bosque, terreno y árboles urbanos van en parcelas: mallas instanciadas, cada una con su esfera envolvente, para que el motor descarte por cuadro lo que está fuera de cámara.
  - El bosque es un `THREE.LOD` por parcela.
  - Su nivel lejano comparte los búferes de instancia con el cercano.

#### Medir rendimiento

Para medir el costo de un cuadro:

- renderizar de forma síncrona (`vista.render(e)` seguido de `gl.readPixels` de 1 px);
- tomar la mediana de ~20 cuadros;
- comparar con la versión anterior, servida en otro puerto, alternando las mediciones.

El realismo se valida con una comparación píxel a píxel en las mismas cámaras. Las cifras de referencia están en `docs/diagnostico-final.md`, sección "Optimización de rendimiento en Visualización".
