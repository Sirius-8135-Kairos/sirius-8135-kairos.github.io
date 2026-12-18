# Créditos de los recursos fotográficos

Todos los recursos de esta carpeta tienen licencia **CC0 (dominio público)**: se pueden usar, modificar y publicar sin restricciones ni atribución obligatoria. Se listan por buena práctica.

## Poly Haven — https://polyhaven.com

| Archivo | Recurso original |
|---|---|
| `cielo_dia.jpg`, `cielo_dia.hdr` | HDRI *Kloofendal 48d Partly Cloudy (Pure Sky)* |
| `cielo_ocaso.jpg`, `cielo_ocaso.hdr` | HDRI *Kloppenheim 06 (Pure Sky)* |
| `cielo_noche.jpg`, `cielo_noche.hdr` | HDRI *Qwantani Night (Pure Sky)* |
| `asfalto_*` | Textura *Asphalt 02* |
| `pasto_*` | Textura *Grass Ground* |
| `pavimento_*` | Textura *Concrete Pavement* |
| `valle_*` | Textura *Aerial Grass Rock* |
| `roca_*` | Textura *Aerial Rocks 02* |
| `concreto_*` | Textura *Brushed Concrete* |

## ambientCG — https://ambientcg.com

| Archivo | Recurso original |
|---|---|
| `follaje_color.jpg`, `follaje_normal.jpg`, `follaje_alfa.png` | Racimos compuestos a partir de las hojas de *LeafSet024* |

## Preparación

- Texturas PBR a 1K (color, normal OpenGL y ARM: oclusión, rugosidad y metalicidad), recomprimidas en JPG.
- Cielos de fondo: el JPG tonemapeado de cada HDRI, reducido a 6144 px de ancho y recortado a la mitad superior más un margen bajo el horizonte. Los `.hdr` a 1K se usan para la luz ambiental y los reflejos.
- `recursos.json` guarda los promedios de color y la posición del sol medidos al preparar los archivos.
