/*
  PROYECTOS DEL PORTAFOLIO DE VISUALIZACIÓN
  ------------------------------------------
  Este es el único archivo que hay que editar para cargar los videos reales.

  Para cada proyecto:
  - titulo, tipo, ciudad, anio, descripcion: textos que se muestran en la página.
  - video.fuente: 'vimeo' | 'youtube' | 'drive' | 'mp4' | '' (vacío = aún sin video)
  - video.id:     el identificador del video:
        vimeo   → el número de la URL (vimeo.com/123456789 → '123456789')
        youtube → el código de la URL (youtu.be/AbCdEf → 'AbCdEf')
        drive   → el ID del archivo (drive.google.com/file/d/ESTE_ID/view)
                  El archivo debe estar compartido como "Cualquier persona con el enlace".
        mp4     → la ruta del archivo dentro del sitio, p. ej. '/visualizacion/media/torre.mp4'
  - poster:  imagen fija (JPG/WebP 16:9) que se muestra en el índice. Opcional.
  - preview: clip corto MP4 (5–8 s, sin audio, < 3 MB) que se reproduce al pasar
             el cursor sobre el proyecto. Opcional.
  - destacado: true en UN proyecto (el mejor recorrido VR) para mostrarlo en grande
               en la sección de realidad virtual.
  - posterDestacado: imagen panorámica (21:9) para ese caso destacado. Opcional.
  - semilla: número de respaldo para navegadores sin 3D.

  Mientras no haya poster, la página genera una imagen provisional renderizando
  su propia escena 3D.

  Los títulos y datos de abajo son provisionales: reemplázalos por los reales.
*/
window.PROYECTOS = [
  {
    titulo: 'Torre residencial',
    destacado: true,
    tipo: 'Recorrido de realidad virtual',
    ciudad: 'Cali',
    anio: 2026,
    descripcion: 'Recorrido inmersivo por zonas comunes y apartamento modelo, pensado para sala de ventas con gafas VR.',
    video: { fuente: '', id: '' },
    poster: '',
    preview: '',
    posterDestacado: '',
    semilla: 7
  },
  {
    titulo: 'Conjunto campestre',
    tipo: 'Video de presentación',
    ciudad: 'Jamundí',
    anio: 2026,
    descripcion: 'Pieza de lanzamiento: ubicación, implantación, casas tipo y amenidades del conjunto.',
    video: { fuente: '', id: '' },
    poster: '',
    preview: '',
    semilla: 21
  },
  {
    titulo: 'Edificio de oficinas',
    tipo: 'Renders y animación',
    ciudad: 'Bogotá',
    anio: 2025,
    descripcion: 'Fachada, lobby y plantas libres con iluminación de día y de atardecer.',
    video: { fuente: '', id: '' },
    poster: '',
    preview: '',
    semilla: 42
  },
  {
    titulo: 'Hotel boutique',
    tipo: 'Recorrido virtual 360°',
    ciudad: 'Cartagena',
    anio: 2025,
    descripcion: 'Habitaciones, terraza y piscina para preventa de unidades hoteleras.',
    video: { fuente: '', id: '' },
    poster: '',
    preview: '',
    semilla: 88
  },
  {
    titulo: 'Proyecto de uso mixto',
    tipo: 'Experiencia interactiva',
    ciudad: 'Medellín',
    anio: 2026,
    descripcion: 'Maqueta digital para explorar torres, comercio y tipologías de vivienda en tiempo real.',
    video: { fuente: '', id: '' },
    poster: '',
    preview: '',
    semilla: 133
  }
];
