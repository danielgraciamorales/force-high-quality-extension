# Calidad de vídeo · Mediaset e Instagram

Extensión para Chrome (Manifest V3) que permite controlar la selección de calidad del reproductor. Versión 2.2.1. Proyecto independiente, sin afiliación con Meta ni Mediaset.

## Funciones

- Mediaset Infinity España: resoluciones disponibles con casillas y preferencias por episodio.
- Instagram: filtro experimental de manifiestos DASH para conservar la mayor resolución y, dentro de una misma familia de códec, el mayor bitrate.
- Panel contextual, resolución en reproducción e interruptores independientes por sitio.

## Instalación

1. Descarga y descomprime el repositorio.
2. Abre `chrome://extensions` y activa **Modo desarrollador**.
3. Pulsa **Cargar descomprimida** y selecciona la carpeta que contiene `manifest.json`.
4. Desactiva las versiones independientes anteriores y los Overrides de DevTools que modificaban manifiestos.
5. Recarga las páginas de Instagram o Mediaset.

En Mediaset, marca las resoluciones deseadas y pulsa **Aplicar selección y recargar**. Los cambios de interruptor también requieren recargar.

## Estado y límites

Instagram es experimental: no se ha validado la extensión instalada en Chrome. Si indica «Sin confirmar» o «Esperando», no se ha confirmado el filtrado. En Instagram se compara el vídeo visible con las pistas por duración y dimensiones. La coincidencia es orientativa. Si es ambigua, elige manualmente el vídeo en la lista de descargas. No se garantiza calidad máxima desde el primer fotograma.

Forzar una pista puede aumentar el consumo de datos y provocar esperas o cortes. Cambios en los reproductores pueden romper la integración. Desactivar y recargar elimina las modificaciones de la página.

La modificación de funciones JavaScript es detectable por la página. Este proyecto no garantiza aceptación por las plataformas ni ausencia de restricciones de cuenta.

## Privacidad y permisos

Sin telemetría ni servidores propios. Preferencias almacenadas localmente mediante `storage`. El permiso `scripting` registra los filtros al cargar cada sitio. El acceso está limitado a Instagram y Mediaset Infinity España. No automatiza interacciones sociales ni modifica DRM.

## Estructura

- `background.js`: registro de scripts y preferencias.
- `core.js`, `intercept.js`, `bridge.js`: filtro y comunicación de Mediaset.
- `instagram.js`, `instagram-status.js`: filtro experimental y estado de Instagram.
- `popup.html`, `popup.css`, `popup.js`: interfaz.

## Validación

Se realizaron pruebas locales del filtrado y pruebas con mocks del panel para ambos sitios y de los interruptores independientes. Estas comprobaciones no sustituyen una prueba de reproducción con la extensión instalada.

## Aviso de contenido protegido (2.1.0)

El panel muestra un aviso cuando detecta señales EME (`encrypted` o `mediaKeys`) en el vídeo visible seleccionado. Incluye un botón que abre `chrome://settings/system`. Cambiar la aceleración gráfica y reiniciar Chrome son pasos manuales; no eliminan DRM ni garantizan la captura.

La detección funciona independientemente del filtro de calidad. La ausencia de aviso no certifica que el contenido esté libre de DRM. La detección del panel se limita al documento principal y puede no cubrir reproductores incrustados en otros marcos. No se consultan licencias ni claves.


## Descargas (2.2.0)

Pulsa **Descargar vídeo…** y mantén abierta la pestaña de procesamiento. Reproduce primero el vídeo con el filtro activado y recarga la web después de actualizar la extensión. Si hay precargas, selecciona el candidato por duración/resolución; no se garantiza la asociación automática al vídeo visible.

- Archivos HTTPS directos: descarga del archivo original.
- DASH estático de un periodo: archivos completos SegmentBase, SegmentTemplate (duración o timeline) y SegmentList sin rangos. Se elige la mayor resolución y bitrate; esta elección es independiente de las casillas de reproducción.
- Audio y vídeo se unen sin recomprimir en MKV mediante FFmpeg.wasm incluido localmente. No requiere instalar programas ni usar servidores de conversión.
- Máximo 250 MiB de datos de entrada y 10.000 fragmentos por pista. El uso de memoria real puede ser varias veces mayor. Se puede cancelar durante la descarga y el procesamiento.
- Se rechazan manifiestos con ContentProtection, directos, varios periodos y estructuras no compatibles. No se descifra DRM. La detección no garantiza reconocer todos los formatos de protección.
- Solo se aceptan recursos HTTPS de fbcdn.net, cdninstagram.com, mediasetinfinity.es y mitele.es (incluidos subdominios). Otros CDN se indican como no compatibles. Las descargas procesadas admiten redirecciones dentro de los dominios permitidos.
- Chrome solicita permiso para los orígenes multimedia concretos al pulsar Descargar. `optional_host_permissions` permite solicitar estos permisos; no concede acceso a todas las webs al instalar.
- Un manifiesto puede caducar; errores HTTP o cookies requeridas pueden impedir la descarga. No se añaden cookies manualmente.

Validación: pruebas locales del analizador y ejecución real del WASM para remultiplexar un vídeo de prueba. El flujo completo con la extensión instalada no se ha verificado en Chrome.

## Componentes de terceros

`vendor/ffmpeg.js` y `vendor/814.ffmpeg.js`: @ffmpeg/ffmpeg 0.12.15, MIT.
`vendor/ffmpeg-core.js` y `vendor/ffmpeg-core.wasm`: @ffmpeg/core 0.12.10, GPL-2.0-or-later.
Consulta THIRD_PARTY.md y las licencias incluidas.
