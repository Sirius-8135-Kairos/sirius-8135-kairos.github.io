# Diagnóstico inicial del portal Sirius 8135

Fecha: 17 de diciembre de 2026
Alcance: `index.html`, `nosotros/`, `servicios/`, `contacto/` (estado de la rama `main` antes del rediseño). La sección `visualizacion/` se creó justo antes y sirve como referencia de estilo.
Método: lectura del código fuente, revisión en navegador de escritorio (1568 px) y en una vista móvil de 390 px, y medición de recursos cargados.

---

## 1. Resumen

El portal comunica bien la propuesta de valor. Tiene una estructura clara de cuatro páginas, textos sólidos y una identidad reconocible (azul marino `#121f32`, cian `#05c3dd`, tipografía Barlow). Sus problemas no están en el mensaje, sino en la **ejecución técnica y visual**:

1. **No funciona bien en celulares**: el menú se sale de la pantalla y el titular principal desborda el ancho.
2. **No tiene título, descripción ni idioma declarado** en ninguna página. Para Google y para quien comparte el enlace, el sitio aparece "sin título".
3. **Depende de un runtime que descarga React desde un CDN externo** para mostrar contenido que es estático.
4. **Visualmente es correcto pero genérico**: tarjetas blancas redondeadas, íconos tipográficos (◇ ◎ ✓) y bloques numerados 01/02/03. Se parece a una plantilla, no a una empresa de tecnología de alto nivel.
5. **Hay un respaldo del sitio publicado** (`/sirius-backup.zip`) que cualquiera puede descargar.

---

## 2. Identidad y diseño

| Aspecto | Estado | Comentario |
|---|---|---|
| Paleta | Bien | Azul marino, cian y un verde azulado secundario (`#3f6f66`). Coherente en las cuatro páginas. |
| Tipografía | Bien | Barlow + Barlow Semi Condensed. Buena elección técnica, pero se usa casi siempre en semibold (600) y pierde elegancia en titulares grandes. |
| Motivo gráfico | Débil | La "constelación" de nodos cian (SVG estático) se repite igual en el hero de cada página y no comunica nada específico. |
| Imágenes | Débil | Una imagen de stock en el hero (`hero.jpg`) y fotos de sectores sin tratamiento común. |
| Interactividad | Ausente | La única interacción es el acordeón de preguntas frecuentes. No hay nada que demuestre capacidad técnica. |
| Ritmo | Correcto | Alterna secciones claras y oscuras, aunque con la misma receta de tarjetas en casi todas. |

**Conclusión:** el sitio se ve "correcto", pero no transmite la calidad de una empresa que vende IA, Industria 4.0 y experiencias inmersivas. La página de visualización demostró que el mismo sistema de marca puede verse mucho más sofisticado.

---

## 3. Arquitectura técnica

- **Runtime "dc-runtime" (`support.js`, 59 KB).** Cada página es una plantilla dentro de `<x-dc>` que un script interpreta en el navegador. Para hacerlo descarga **React 18 y ReactDOM desde unpkg.com** y, si hace falta, **Babel Standalone**, un compilador de JavaScript de más de 1 MB.
  - Riesgo: si unpkg falla o está lento, el sitio no funciona bien.
  - Es carga innecesaria: el contenido es estático salvo el acordeón y el formulario.
- **Estilos en línea**: 162 atributos `style=""` solo en la página de inicio, y no hay hoja de estilos compartida. Cambiar un color o un tamaño exige editar cientos de líneas en cuatro archivos.
- **Cabecera y pie duplicados** en cada página, con diferencias: en Contacto el menú usa 15 px en vez de 14 px.
- **Efectos hover implementados con un atributo propio** (`style-hover`) que depende del runtime.

## 4. SEO y presencia al compartir

- Ninguna página tiene `<title>`, `<meta name="description">` ni `lang="es"`.
- No hay favicon, ni etiquetas Open Graph para que el enlace se vea bien en WhatsApp o LinkedIn.
- Hay un único `<h1>` por página (correcto).

## 5. Responsive (vista móvil de 390 px)

- **El menú no colapsa**: los cinco enlaces y el botón quedan en una fila que se sale por la derecha, así que en el celular no se puede navegar.
- **El titular del hero desborda**: "organizaciones" en 62 px se corta.
- Los tamaños de letra son fijos (px) y no escalan con la pantalla.

## 6. Accesibilidad

- Las preguntas frecuentes son `<div onClick>`: no se pueden abrir con teclado ni las anuncia un lector de pantalla.
- Las etiquetas del formulario no están asociadas a sus campos (`<label>` sin `for`).
- No hay estilos de foco visibles.
- Los errores del formulario se muestran con `window.alert()`.
- No se respeta la preferencia de "movimiento reducido".

## 7. Contenido

Los textos son claros y bien estructurados. Solo hay detalles menores:

- Inicio, "Tecnología agnóstica": "Elegimos la mejor tecnología **del según** lo que mejor resuelve…" (sobra "del").
- Mayúsculas innecesarias: "compañía **Colombiana**", "contexto **Nacional**", "la **Región**".
- Las tres razones de "El problema" (Inicio) y "La brecha" (Nosotros) repiten casi el mismo texto. No es un error, pero la segunda lectura pierde impacto.
- En Servicios, la imagen de IA tiene el texto alternativo "Agente de IA — chip Ai".

## 8. Imágenes y archivos

| Archivo | Peso | Uso |
|---|---|---|
| `sector-manufactura.png` | 468 KB | Usado. Es el más pesado y debería ser WebP o JPG. |
| `sector-edificios.webp` | 204 KB | Usado |
| `sector-alimentaria.jpg` | 192 KB | Usado |
| `hero.jpg` | 152 KB | Usado en el hero de Inicio |
| `sector-edificios.jpg/.png`, `sector-energia.jpg`, `sector-manufactura.jpg`, `logo-color.png` | 4 a 68 KB | **Sin uso** |
| `sirius-backup.zip` | 2,2 MB | **Publicado en el sitio** |

**Importante:** `sirius-backup.zip` contiene una copia completa del sitio y carpetas de un servidor WordPress anterior (`wp-content/imunify-security/…`). Al estar en la raíz del repositorio, cualquiera puede descargarlo en `/sirius-backup.zip`. Recomendamos sacarlo del repositorio.

## 9. Conversión

- La llamada principal, "Agenda un diagnóstico", aparece de forma consistente. Bien.
- El formulario usa Web3Forms (bien, sin servidor propio). Si falla, solo muestra un `alert`.
- En Contacto, el botón final "Agenda un diagnóstico" solo sube al inicio de la página, sin llevar al formulario.

---

## 10. Prioridades para el rediseño

1. **Base técnica**: HTML estático sin runtime externo, una hoja de estilos y un script compartidos, cabecera y pie únicos.
2. **Móvil**: menú desplegable y tipografía fluida.
3. **SEO básico**: título, descripción, idioma, favicon y Open Graph en cada página.
4. **Identidad visual elevada**, con el lenguaje de la página de visualización: titulares ligeros, cian como color de "interfaz", detalles tipo visor (HUD) y fondos profundos.
5. **Una pieza interactiva por página que demuestre capacidad**, no decoración:
   - Inicio: un campo de señales en vivo, por "la señal que anticipa el cambio".
   - Nosotros: la brecha entre la velocidad del cambio tecnológico y la capacidad de adopción.
   - Servicios: una simulación del monitoreo predictivo de motores y un flujo de agente de IA.
   - Contacto: un formulario claro, accesible y con mensajes de error útiles.
6. **Accesibilidad**: acordeones nativos, foco visible, etiquetas asociadas y movimiento reducido.
7. **Respetar los textos**: solo corregir los errores puntuales de la sección 7.
