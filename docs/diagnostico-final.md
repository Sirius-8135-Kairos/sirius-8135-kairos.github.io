# Diagnóstico posterior al rediseño del portal Sirius 8135

Fecha: 17 de diciembre de 2026
Rama: `rediseno-portal` (fusionada en `main`)
Referencia: [diagnostico-inicial.md](diagnostico-inicial.md)

---

## 1. Resumen

Se rediseñó el portal completo (Inicio, Nosotros, Servicios, Contacto) con el lenguaje visual que estrenó la sección de Visualización. Se conservaron la identidad de marca, los textos, los servicios y la estructura de cada página. Los problemas críticos del diagnóstico inicial quedaron resueltos:

| Problema inicial | Estado |
|---|---|
| Menú inutilizable en celular | **Resuelto.** Botón "Menú" con panel a pantalla completa, cierre con Escape. |
| Titular que desborda en móvil | **Resuelto.** Tipografía fluida; ninguna página excede el ancho de 390 px. |
| Sin título, descripción, idioma ni favicon | **Resuelto** en las 5 páginas, con Open Graph incluido. |
| Dependencia de React y Babel desde unpkg | **Eliminada.** HTML estático; `support.js` se retiró. |
| 162 estilos en línea por página y cabecera duplicada con diferencias | **Resuelto.** Una hoja de estilos compartida; cabecera y pie idénticos en todas las páginas. |
| Preguntas frecuentes sin teclado | **Resuelto.** Acordeón nativo (`<details>`). |
| Formulario con `alert()` y etiquetas sin asociar | **Resuelto.** Mensajes dentro de la página, campos marcados y foco en el primer error. |
| Sin respeto a "movimiento reducido" | **Resuelto.** Todas las animaciones se detienen o quedan estáticas. |
| `sirius-backup.zip` publicado | **Mitigado.** `_config.yml` lo excluye de la publicación. Sigue en el repositorio (ver pendientes). |

---

## 2. Sistema visual

- **Marca intacta**: azul marino `#121f32`, cian `#05c3dd`, verde azulado `#3f6f66`, Barlow y Barlow Semi Condensed.
- **Titulares** en Barlow Semi Condensed ligera (300) y de gran tamaño: más elegante que el semibold anterior.
- **El cian tiene un papel fijo**: interfaz, señal y acción (botones, rótulos, datos). El ámbar se reserva para alertas y para la luz física en Visualización.
- **Detalles tipo visor (HUD)**: marcos de esquinas, lecturas en vivo y rótulos técnicos en mayúsculas espaciadas, como ya usaba la marca.
- **Fuera las tarjetas genéricas**: las rejillas usan líneas finas; los íconos tipográficos (◇ ◎ ✓) se retiraron y en Nosotros se reemplazaron por íconos de línea.
- Se mantiene la alternancia de secciones claras y oscuras para dar ritmo de lectura.

## 3. Una pieza interactiva por página

Cada página tiene un elemento que demuestra capacidad técnica y se relaciona con su contenido:

| Página | Pieza | Qué comunica |
|---|---|---|
| Inicio | **Campo de señales**: 34 canales de datos en perspectiva. El cursor perturba la señal y, cada pocos segundos, un canal desarrolla una anomalía que el sistema marca como "anomalía anticipada". | El lema "La señal que anticipa el cambio" y el negocio de monitoreo predictivo. |
| Nosotros | **La brecha**: gráfico que se dibuja con el scroll. El cursor mide la distancia entre la velocidad del cambio tecnológico y la capacidad de adopción. Se identifica como esquema ilustrativo. | La razón de ser de Sirius. |
| Servicios | **Simulación de monitoreo predictivo** de un motor: forma de onda, espectro, salud del activo, lecturas y registro de eventos. Los botones de falla mecánica, eléctrica y térmica muestran la alerta temprana. | El producto en acción, útil en reuniones comerciales. |
| Servicios | **Flujo del agente de IA**: pulsos que viajan desde correo, ERP, CRM y datos hacia el agente, y de él hacia decisiones, tareas e información. | "Un agente de Sirius no vive fuera del proceso, vive dentro". |
| Nosotros, Servicios, Contacto | **Constelación** en el héroe: Sirius brilla y, cerca del cursor, las estrellas se conectan como la red de nodos de la marca. | Continuidad con el motivo de la marca. |
| Visualización | Escena 3D en tiempo real y vista VR (ya existente). | Capacidad de realidad virtual y renderizado. |

Otras interacciones:
- En Inicio, las líneas de servicio muestran una imagen que sigue al cursor.
- El proceso "De la señal al resultado" se ilumina con el scroll.
- En Nosotros, los cinco compromisos tienen una línea de progreso.

## 4. Textos

No se reescribieron. Solo hubo estos cambios:
- Corrección: "la mejor tecnología **del según** lo que…" → "la mejor tecnología **según** lo que…".
- Se quitó la flecha "→" de botones y enlaces: ahora es un detalle gráfico.
- Rótulos nuevos y mínimos, solo dentro de las piezas interactivas: nombres de canales, fallas y nodos del flujo del agente, y avisos como "Simulación ilustrativa".

## 5. Mediciones

Medidas en servidor local, así que solo sirven como comparación relativa:

| Indicador (Inicio) | Antes | Después |
|---|---|---|
| Dominios externos de scripts | unpkg.com (React, ReactDOM) | cdn.jsdelivr.net (Lenis, 1 archivo pequeño) |
| Primer contenido visible (FCP, local) | 288 ms | 132 ms |
| `lang`, descripción, favicon, Open Graph | No | Sí |
| Preguntas accesibles por teclado | 0 de 6 | 6 de 6 |
| Imágenes sin texto alternativo | — | 0 |

Imágenes:
- `sector-manufactura.png` (468 KB) se reemplazó en el sitio por `sector-manufactura.jpg` (218 KB).
- Se agregó `visualizacion-recorrido.jpg` (130 KB), un render de la escena 3D propia, para la línea de experiencias inmersivas.

## 6. Verificación realizada

- Escritorio (1568 px) y móvil (390 px) en las cinco páginas: sin desbordes horizontales.
- Menú móvil: abre, cierra con el botón, con Escape y al elegir un enlace.
- Formulario: la validación marca los campos y lleva el foco. **No se hizo un envío real** para no mandar correos de prueba. Conviene enviar uno desde producción.
- Consola del navegador sin errores en las páginas revisadas.

## 7. Pendientes y recomendaciones

1. **Borrar `sirius-backup.zip` del repositorio.** Ya no se publica, pero sigue en el historial de GitHub y contiene archivos de un servidor WordPress anterior.
2. **Imágenes sin uso** que se pueden borrar: `sector-edificios.jpg`, `sector-edificios.png`, `sector-energia.jpg`, `logo-color.png` y `sector-manufactura.png` (reemplazado por el JPG).
3. **Imagen para compartir** (`og:image`): falta una imagen de 1200×630 y la URL definitiva del dominio.
4. **Mayúsculas en los textos**: "compañía Colombiana", "contexto Nacional", "la Región". No se tocaron por respeto al contenido; se recomienda corregirlas.
5. **Contenido duplicado**: las tres razones de "El problema" (Inicio) y de "La brecha" (Nosotros) son casi iguales. Podría variarse una de las dos.
6. **Casos reales**: el portal ganaría mucho con clientes, logos o métricas reales. Las piezas interactivas son ilustrativas.
7. **Visualización**: cargar los videos reales en `visualizacion/proyectos.js`.

## 8. Mantenimiento

- `assets/css/sirius.css`: sistema compartido (colores, tipografía, botones, cabecera, pie, secciones).
- `assets/css/<página>.css`: estilos propios de cada página.
- `assets/js/sirius.js`: scroll suave, cabecera, menú móvil y filas con vista previa.
- `assets/js/senal.js`, `brecha.js`, `servicios.js`, `constelacion.js`, `contacto.js`: piezas de cada página.
- **La cabecera y el pie están copiados en las cinco páginas y en la página de error.** Si cambias un enlace del menú, cámbialo en todas: `index.html`, `nosotros/`, `servicios/`, `contacto/`, `visualizacion/` y `404.html`.

## Ajustes posteriores a las animaciones (diciembre 2026)

| Página | Cambio | Motivo |
|---|---|---|
| Inicio | La lectura superior pasa de "Canales / Estado / Lectura" a "Análisis: En tiempo real / Estado". La etiqueta "Anomalía anticipada" se ancla a la envolvente de la onda y se desliza con suavidad; aparece y desaparece con un fundido. | Evitar una referencia demasiado literal a señales de vibración y hacer legible la etiqueta. |
| Nosotros | El gráfico de dos curvas se reemplaza por una escena ligada al scroll: se abre un abismo entre la plataforma de las empresas y la de la tecnología, y se construye un puente en tres tramos (Estrategia, Integración y Adopción humana) por el que la tecnología cruza al final. Los tres textos de las razones estructurales se leen dentro de la escena, sin cambios de redacción. | El gráfico anterior era básico y no transmitía con fuerza el mensaje de la brecha ni el papel de Sirius. |
| Servicios | La forma de onda del monitor avanza unas siete veces más lento y ya no titila; el espectro se suaviza. Se agrega un subencabezado fijo bajo la cabecera con la línea de servicio actual, su avance de lectura y accesos a las otras dos líneas. | La onda distraía al lector; el subencabezado orienta en una página larga. |
| Visualización | El contexto urbano pasa a ser una ciudad en un valle: relieve con cerros y montañas, bosque en las laderas, un lago, cultivos, barrios bajos que suben por las laderas, cubiertas verdes y a dos aguas, lotes ajardinados y un núcleo de torres más bajo que el proyecto. | Menos "cajas con ventanas" y más armonía entre ciudad y naturaleza, con más realismo. |

Pendiente relacionado: la imagen `/img/visualizacion-recorrido.jpg` (usada en Inicio y Servicios) es una captura del entorno anterior; conviene regenerarla con el nuevo valle.

## Realismo del valle en Visualización (diciembre 2026)

Lumen (iluminación global de Unreal Engine 5) no existe en el navegador. La escena WebGL reproduce sus rasgos visibles con técnicas de tiempo real:

- **Oclusión ambiental (GTAO)**: sombras de contacto en esquinas, bajo los árboles y en la unión de los edificios con el suelo.
- **Luz de rebote**: una luz cálida opuesta al sol simula la luz que devuelven el suelo y las fachadas a las caras en sombra.
- **Niebla exponencial de altura con dispersión solar**: la bruma se acumula en el fondo del valle, las cumbres se recortan y el aire se tiñe de cálido hacia el sol.
- **Materiales físicos**: vidrio liso y reflectivo, marcos mates y ventanas rehundidas (mapas de rugosidad, metalicidad y relieve); asfalto y terreno con desgaste; lago con reflejo de Fresnel y oleaje.
- **Vegetación con volumen**: copas de varios lóbulos con oclusión horneada y variación de follaje; coníferas por pisos; bosque denso con versión liviana para la distancia.
- **Imagen**: antialiasing multimuestra, sombras de 4096 px sobre un área mayor, viñeta, aberración cromática leve, grano y un etalonaje suave.
- **Rendimiento**: en móvil se omiten la oclusión ambiental y el antialiasing multimuestra; la resolución del héroe se limita a 1,5×.

Para un acabado idéntico a Unreal, la vía es renderizar el recorrido en Unreal Engine 5 y llevarlo al sitio como secuencia de video controlada por el scroll.

## Texturas y cielos reales en Visualización (diciembre 2026)

La escena pasó de materiales procedurales a recursos fotográficos con licencia CC0 (detalle en `visualizacion/recursos/CREDITOS.md`, 11 MB en total):

- **Cielo fotográfico**: tres panoramas HDRI de Poly Haven (día con cúmulos, atardecer y noche con Vía Láctea) que se funden según la hora y giran para que el sol de la foto coincida con el de las sombras. Los mismos panoramas, en alto rango dinámico, iluminan la escena y se reflejan en el vidrio.
- **Suelo urbano**: asfalto, prado y pavimento reales, asignados automáticamente según el plano de la ciudad y mezclados en dos escalas para que no se note la repetición.
- **Valle**: textura aérea de pradera en lo plano y roca en las pendientes, proyectada en coordenadas del mundo.
- **Fachadas**: concreto real en marcos y losas; el vidrio sigue liso y reflectivo.
- **Árboles urbanos**: copas hechas de racimos de hojas fotográficas (ambientCG) con transparencia, normales de hoja y transluminiscencia a contraluz.
- La niebla toma el color real del horizonte de cada panorama, para que las montañas se fundan con el cielo.
- Mientras cargan los recursos, la escena se ve con los materiales procedurales; las imágenes de los proyectos se generan cuando ya cargó todo.

## Optimización de rendimiento en Visualización (diciembre 2026)

Medición previa en el navegador (AMD Radeon 780M integrada, imagen interna de 1897 × 914 px): cada cuadro costaba 21–25 ms y la página mostraba 40–46 cuadros por segundo. El costo no estaba en los polígonos sino en los pases por píxel:

| Componente | Costo por cuadro |
|---|---|
| Antialiasing multimuestra 4× sobre búfer de media precisión | ~7,8 ms |
| Oclusión ambiental (redibujaba toda la escena, bosque incluido) | ~6,8 ms |
| Bosque (7,6 millones de triángulos, 96 % del total) | ~3,2 ms |
| Resplandor (bloom) | ~2,5 ms |
| Sombras (se recalculaban dos veces por cuadro) | ~2,3 ms |

Visibilidad: en 3763 encuadres (el héroe en cuatro tipos de pantalla con el ratón en los extremos, el visor RV y las capturas), el 74 % del bosque aparece en algún momento, pero cada cuadro muestra en promedio solo el 4 %. Por eso la ganancia está en descartar por cuadro, no solo en eliminar de una vez lo que nunca se ve.

Cambios:

- **Lo que nunca se ve no se modela**: `encuadresPosibles()` (en `app.js`) arma la lista de encuadres con las mismas funciones que mueven la cámara, y `crearMundo` descarta los árboles y las parcelas de terreno que no caen en ninguno (de 22 000 árboles quedan 17 343; de 100 parcelas de terreno, 80). El giro lento de la órbita ahora va y vuelve dentro de ±0,35 rad para que esa lista sea finita.
- **Lo que no está en cámara no se dibuja**: bosque, terreno y árboles urbanos van por parcelas, y el motor descarta en cada cuadro las que quedan fuera.
- **Detalle según la distancia**: más allá de 340 unidades el bosque usa la misma silueta con menos caras.
- **Sombras en caché**: se recalculan solo cuando cambian el sol, los volúmenes, el edificio que crece o llegan las texturas.
- **Oclusión ambiental solo donde se nota**: limitada a la ciudad y sus laderas; el bosque y las montañas lejanas no entran en ese pase.
- **SMAA en lugar de multimuestreo 4×**: la diferencia solo se aprecia ampliando la imagen (bordes de losas algo menos suaves). El móvil, que antes no tenía antialiasing, ahora lo tiene.
- **Resolución adaptativa**: si el equipo no sostiene ~55 cuadros por segundo, la imagen interna baja por pasos hasta 72 % y vuelve a subir cuando hay margen. Con el temporizador de la GPU disponible no baja por lentitudes ajenas al dibujo. Las capturas de proyectos siempre salen a resolución completa.

Resultado (mismo equipo, comparación directa con la versión anterior):

| Etapa | Antes | Después |
|---|---|---|
| Volumetría | 22,5 ms · 44 fps | 12,1 ms · 60 fps |
| Materiales y luz | 25,1 ms · 40 fps | 11,7 ms · 60 fps |
| Recorrido | 21,1 ms · 46 fps | 9,9 ms · 60 fps |

Triángulos por cuadro: de 15,9 millones a 1,0–1,4 millones. La comparación píxel a píxel con cámaras idénticas da una diferencia media de ~3/255 (del orden del grano de película) y menos de 0,2 % de píxeles con diferencias notorias, concentradas en el resplandor de faroles y estelas de autos. Costo de arranque del descarte: ~85 ms una sola vez.

Descartado: que la oclusión ambiental reutilice la profundidad del pase principal (ahorraba ~2 ms, pero generaba vetas visibles en las montañas por falta de precisión a distancia).

## Página de error 404 (diciembre 2026)

Antes, una dirección inexistente mostraba la página genérica de GitHub Pages, sin marca ni navegación. Ahora `404.html` mantiene la cabecera, el pie y el lenguaje visual del portal:

- **Señal perdida**: un canal de monitoreo barre la pantalla como un osciloscopio. La señal llega viva hasta el punto donde debía estar la página, se vuelve errática (ámbar, el color de anomalía de la portada) y queda plana, con la marca "Sin señal". El cursor perturba la línea. Con movimiento reducido la señal se muestra fija.
- **Dirección y sugerencia**: la página muestra la dirección pedida y, si se parece a una sección (`/contactenos`, `/Servicios/`, `/quienes-somos`, `/portafolio`…), sugiere esa sección y cambia el botón principal a "Ir a …".
- **Páginas del sitio**: las cinco secciones con una línea de descripción cada una.
- No se indexa (`noindex`) y todas sus rutas son absolutas, porque GitHub Pages la sirve en cualquier profundidad.

Verificado en escritorio (1568 px), en móvil (390 px), con movimiento reducido y con direcciones largas; sin errores en consola.

## Revisión de diseño del portal (diciembre 2026)

Revisión con capturas automáticas a 1440, 1024, 768, 390 y 320 px de Inicio, Nosotros, Servicios y Contacto. No se cambió ningún texto del cliente; solo su ubicación y su presentación.

- **Portada de Inicio en un solo grupo de lectura**: el aviso "Empresas líderes ya rediseñan…" flotaba arriba a la izquierda, lejos del titular. Ahora va debajo de los botones, separado por una línea fina. Se quitó el rótulo sobre el titular, que repetía el lema del pie. Se mantienen el marco de visor y la lectura de estado, que reaccionan a la señal.
- **Atributos que parecían cifras**: "100 %", "LATAM", "A la medida" y "Garantizada" se mostraban en cian grande, como si fueran métricas. Ahora usan tamaño de titular breve y blanco.
- **Líneas de servicio sin "01/02/03"**: los números no aportaban orden real.
- **Menos resplandor**: se quitaron las sombras luminosas de los botones cian, de los puntos de lista y del recorrido. El cian sigue marcando acción y señal.
- **Titular del problema** en dos líneas en escritorio (antes tres), con un ancho propio para esa cabecera.
- **Correcciones**: desborde horizontal a 320 px (4 px en el pie de todas las páginas; 39 px en Servicios por un botón largo, que ahora pasa a dos líneas); contraste de los títulos y la línea inferior del pie de 4,31:1 a más de 4,5:1; en móvil la columna de contacto del pie ocupa todo el ancho para que el correo no se corte.

Antes: 4 páginas con desborde a 320 px y contraste bajo en el pie. Después: ninguna.

Propuesto, pendiente de aprobación (afecta textos o estructura):

- Un titular de portada que diga qué se ofrece (el actual, "Anticipamos el futuro de las organizaciones", no lo dice en los primeros segundos).
- Quitar la franja de atributos de Inicio: repite lo que ya dicen "Lo que nos hace diferentes" y los sellos del llamado final.
- Mostrar en Inicio una muestra de Visualización, la prueba de trabajo más fuerte del sitio, que hoy solo aparece en el menú.
