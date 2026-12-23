# Doblaje para YouTube

**Español** · [English](README.en.md)

Extensión para Brave y Chrome en macOS que **lee en voz alta los subtítulos de YouTube, en español o en inglés,** con las voces del sistema. Baja el audio original y puede cambiar sola entre una voz de hombre y una de mujer según quién hable.

<p align="center"><img src="capturas/panel-es.png" width="318" alt="Panel de ajustes de la extensión"></p>

## Qué hace

- **Dobla vídeos en otros idiomas:** si no hay subtítulos en el idioma elegido, usa la traducción automática de YouTube.
- **Modo Auto:** mide el tono de la voz original y elige voz de hombre o de mujer en cada frase.
- **Baja el audio original** mientras dobla y lo restaura al terminar.
- **Se ajusta al vídeo:** acelera la voz si una frase no cabe, y respeta pausas, saltos y anuncios.
- **Aprende el ritmo de cada voz** y lo recuerda, para calcular mejor desde la primera frase.
- **Ralentizar un poco el vídeo** (opcional): si una frase no cabe ni a la velocidad máxima, frena el vídeo hasta 0,8×.
- **Subtítulos siempre en tu idioma** (opcional), aunque no uses el doblaje.
- **Menú en español e inglés**, según el idioma del navegador.

## Requisitos

- macOS con Brave, Chrome u otro navegador basado en Chromium (versión 111 o posterior).
- Recomendado: descargar las voces **Mónica (mejorada)** y **Jorge (mejorada)** para español, y voces mejoradas como **Samantha** y **Daniel** para inglés.

En macOS 27: Ajustes del Sistema → Accesibilidad → Lectura y voz → ⓘ de «Voz del sistema» → Español → Voz. Después, cierra el navegador con ⌘Q y vuelve a abrirlo.

## Instalación

1. Descarga este repositorio (**Code → Download ZIP**) y descomprímelo en una carpeta fija.
2. Abre `brave://extensions` o `chrome://extensions` y activa el **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y elige la carpeta.
4. Recarga YouTube.

## Uso

Pulsa el botón **ES** (o **EN**) de los controles del vídeo. Se pone amarillo cuando el doblaje está activo. Los ajustes están en el icono de la extensión:

| Ajuste | Qué hace |
|---|---|
| Doblar al | Español o inglés |
| Quién habla | Mujer, Hombre o Auto |
| Velocidad normal | Ritmo habitual de la voz |
| Velocidad máxima si no cabe | Tope al que puede acelerar en las frases largas |
| Volumen del audio original | Cuánto se oye el vídeo mientras se dobla |
| Ralentizar un poco el vídeo si no cabe | Frena el vídeo, como mucho a 0,8×, en las frases que no caben |
| Ocultar los subtítulos al doblar | Quita los subtítulos de la pantalla con el doblaje activo |
| Subtítulos siempre en español / inglés | Traduce los subtítulos de cada vídeo si CC está encendido |

Si las conversaciones suenan aceleradas, prueba con 1,10× de velocidad normal y 1,30× de máxima.

## Limitaciones

- Si el vídeo no tiene subtítulos, no hay doblaje.
- La calidad depende de los subtítulos y de la traducción de YouTube.
- El modo Auto solo distingue voces graves y agudas, no personas. Puede fallar con música fuerte, voces intermedias o niños.
- Un cambio en el reproductor de YouTube puede romper la extensión.

## Privacidad

No recoge datos, no tiene servidores propios y no usa el micrófono. El audio del vídeo se analiza en tu Mac y no se graba. Los ajustes se guardan en el navegador. Las únicas peticiones que hace son a YouTube, para obtener los subtítulos.

## Cómo está hecha

- `inject.js`: recoge los subtítulos que carga el reproductor y pide la pista en el idioma elegido.
- `core.js`: une los subtítulos en frases, calcula la velocidad y mide el tono (método YIN).
- `content.js`: sincroniza la voz con el vídeo y controla el volumen.
- `popup.html` y `popup.js`: ajustes.
- `_locales/`: textos en español e inglés.

## Licencia

[MIT](LICENSE). Proyecto personal, sin relación con YouTube, Google ni Apple.
