# Calidad de vídeo · Mediaset e Instagram

Extensión para Chrome (Manifest V3) que permite controlar la selección de calidad del reproductor. Versión 2.1.0. Proyecto independiente, sin afiliación con Meta ni Mediaset.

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

Instagram es experimental: no se ha validado la extensión instalada en Chrome. Si indica «Sin confirmar» o «Esperando», no se ha confirmado el filtrado. El estado puede corresponder a un vídeo precargado. No se garantiza calidad máxima desde el primer fotograma.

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

