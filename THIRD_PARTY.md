# Componentes redistribuidos sin modificaciones

- @ffmpeg/ffmpeg 0.12.15 (MIT): https://www.npmjs.com/package/@ffmpeg/ffmpeg/v/0.12.15
- @ffmpeg/core 0.12.10 (GPL-2.0-or-later): https://www.npmjs.com/package/@ffmpeg/core/v/0.12.10
- Código fuente, historial y scripts de compilación upstream: https://github.com/ffmpegwasm/ffmpeg.wasm
- Scripts de compilación upstream (rama de desarrollo): https://github.com/ffmpegwasm/ffmpeg.wasm/tree/main/build

Los archivos de vendor se copiaron de dist/umd de los paquetes npm indicados. Las licencias se incluyen en esta carpeta. No se cargan scripts ni WASM remotos durante la ejecución de la extensión.
