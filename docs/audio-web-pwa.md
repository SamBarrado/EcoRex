# Audio en juegos web / PWA (documentación de referencia)

Notas para cuando Ecorex tenga sonido. Extraídas de la guía *Web Game Audio* de Abratabia
(<https://www.abratabia.com/web-game-audio/>, «Updated July 2026», sin autor), consultada el 2026-12-05.
Lo escrito es paráfrasis, no copia literal. Al final van las cifras dudosas que hay que comprobar y lo que aplica a Ecorex.

Capítulos leídos: índice, *Web Audio API Basics*, *Howler.js Tutorial*, *Mobile Browser Audio*, *Audio Sprites*, *Sound Effects in JavaScript*.
**Sin leer en detalle** (solo el resumen del índice): rendimiento, música y bucles, audio espacial, música dinámica.

---

## 1. Por dónde empezar

- Si hay motor (Phaser, Babylon, PlayCanvas) → su audio. Si no → **Howler.js** (~10 KB gzip según la guía).
- Web Audio API a pelo solo para DSP propio, síntesis procedural o secuenciadores. Se pueden mezclar: `Howler.ctx` da el `AudioContext` que usa Howler.
- Orden si se hace a pelo: contexto → `fetch` → `decodeAudioData` → fuente → ganancia → `start()`; luego paneo, fundidos y sprites.
- Otras librerías: Tone.js (síntesis musical), PixiSound (con PixiJS), Three.js (`THREE.AudioListener`, `THREE.PositionalAudio`).
- Bancos de sonido citados: Freesound.org, Kenney, OpenGameArt, Kevin MacLeod, Free Music Archive, Sonniss, A Sound Effect, Epidemic Sound (revisar licencia de cada uno).

## 2. Web Audio API: lo básico

**Un solo `AudioContext`** para toda la vida de la app.

```js
const ctx = new AudioContext();   // nace "suspended" por la política de autoplay
// en el manejador del primer toque / botón "Empezar":
await ctx.resume();
```

- `ctx.currentTime` (reloj del hilo de audio, en s), `ctx.sampleRate` (44100 o 48000), `ctx.destination`.
- Nodos: `createBufferSource()`, `createGain()`, `createBiquadFilter()`, `createPanner()`, `createConvolver()`; o constructores (`new GainNode(ctx, { gain: 0.5 })`).

**Carga**: `fetch` → `ArrayBuffer` → `ctx.decodeAudioData()` → guardar en un `Map` por nombre. Decodificar **durante la carga**, nunca en mitad del juego (efectos cortos: ms; música: cientos de ms). Música de más de 1–2 min: no decodificar entera, usar `<audio>` + `MediaElementAudioSourceNode` (streaming).

**Grafo recomendado**:

```
fuente → ganancia de categoría (música / SFX / UI) → ganancia maestra → destination
```

Volumen efectivo = producto (SFX 0,5 × maestra 0,8 = 40 %). Encaja con deslizadores Maestro/Música/Efectos guardados en `localStorage`.

**Reproducir**:

```js
function play(name, { rate = 1, volume = 1 } = {}) {
  const buffer = buffers.get(name);
  if (!buffer) return null;                 // si falló la carga, se calla sin romper
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const g = new GainNode(ctx, { gain: volume });
  src.connect(g).connect(sfxGain);
  src.start();                              // start(when, offset, duration)
  return { src, gain: g };
}
```

- Los `AudioBufferSourceNode` son **de un solo uso** (baratos); los buffers se comparten. Un nodo parado no se puede reiniciar: se crea otro.
- `start(when, offset, duration)`: `when` en tiempo del contexto (`ctx.currentTime + 0.5` = dentro de 500 ms); `offset`/`duration` sirven para sprites.

**Volumen sin chasquidos**: no asignar `gain.value` en plena reproducción; usar rampas.

```js
g.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.1);
```

`setValueAtTime`, `linearRampToValueAtTime`, `exponentialRampToValueAtTime` (más natural para volumen; no admite 0 como destino), `setTargetAtTime`. Deslizadores: rampa de 50–100 ms.

**Tiempo**: el reloj del contexto es independiente de `requestAnimationFrame`/`setTimeout`. La música se programa solo con él, con *lookahead* de 100–200 ms. Fundido cruzado: la nueva pista 0→1 y la vieja 1→0 en ~2 s sobre el mismo reloj.

## 3. Howler.js

```js
import { Howl, Howler } from 'howler';   // npm install howler

Howler.volume(0.8);      // maestro
Howler.mute(true);       // silencio total
Howler.usingWebAudio;    // false = ha caído a HTML5 Audio

const sounds = {
  jump:  new Howl({ src: ['/audio/jump.webm', '/audio/jump.mp3'] }),     // se prueban en orden
  music: new Howl({ src: ['/audio/theme.mp3'], loop: true, html5: true, volume: 0.4 }),
};
sounds.jump.play();
```

- Una `Howl` por sonido en un objeto por clave. `preload: true` por defecto; `preload: false` + `sound.load()` para cargar después. Esperar evento `load` (o `Promise.all`) para la pantalla de carga.
- Música y ambientes largos: `html5: true` (streaming, menos memoria, timing algo menos preciso).
- Fundidos: `fade(desde, hasta, ms, id)`; cruce: `actual.fade(1, 0, 2000); nueva.fade(0, 1, 2000)`.
- Eventos: `onplay`, `onend` (para encadenar), `onpause`, `onstop`, `onfade`, `onloaderror`, `onplayerror`.
- Espacial: `pannerAttr` (`distanceModel`, `refDistance`, `maxDistance`, `rolloffFactor`); `const id = s.play(); s.pos(x, y, z, id)`; oyente con `Howler.pos()` / `Howler.orientation()`. En 2D basta `s.stereo(-0.5, id)` (−1 izquierda … 1 derecha).
- **No limita la polifonía**: hay que contar los sonidos activos uno mismo.
- `sound.unload()` libera el buffer; `load()` después vuelve a descargar y decodificar.

## 4. Móvil (lo más importante para una PWA)

**Autoplay**: nada suena hasta un gesto del usuario (click, tap, `touchstart`, `keydown`). No cuentan: `click()` programático, eventos sintéticos ni algunos dentro de iframes (estos necesitan `allow="autoplay"`).

- Un **punto de desbloqueo deliberado** (botón Empezar / primer toque), no `resume()` en todos los eventos.
- Patrón robusto: manejador de un solo uso en `document` que hace `resume()`; si el estado no queda en `"running"`, reintentar en los siguientes gestos (en iOS a veces falla el primero).

```js
function unlock() {
  ctx.resume().then(() => {
    if (ctx.state === 'running') {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    }
  });
}
document.addEventListener('pointerdown', unlock);
document.addEventListener('keydown', unlock);
```

**iOS Safari**:
- El **interruptor de silencio** del iPhone silencia todo Web Audio y **no hay API para detectarlo**. Hay que contar con que muchos jugadores lo tendrán puesto.
- Llamadas, Siri, alarmas → el contexto pasa a `"interrupted"`. Escuchar `statechange` y reanudar.
- WKWebView (PWAs instaladas) tiene restricciones extra: **probar en modo pantalla de inicio**, no solo en Safari.

```js
ctx.addEventListener('statechange', () => {
  if (ctx.state === 'interrupted' || ctx.state === 'suspended') { /* reanudar en el próximo gesto */ }
});
```

**Pestaña oculta**: suspender al ocultar y reanudar al volver (la guía propone `ctx.suspend()` o, con Howler, `Howler.mute(true)`; suspender además ahorra batería).

```js
document.addEventListener('visibilitychange', () => {
  document.hidden ? ctx.suspend() : ctx.resume();
});
```

**Batería/temperatura**: lo caro es HRTF, convolución con IR largas, muchas fuentes y 48 kHz. En móvil: `panningModel: "equalpower"`, 16–20 sonidos simultáneos (32–64 en escritorio), IR < 1 s, desconectar nodos terminados.

**Bluetooth**: 100–300 ms de latencia, no compensable desde JS (`baseLatency`/`outputLatency` no lo reflejan fiablemente en iOS). Irrelevante salvo para juegos de ritmo (ahí: calibración manual).

**Pruebas**: solo dispositivos reales (emuladores/simulador de iOS no sirven). Matriz mínima: Chrome Android, Safari iOS, Samsung Internet. Casos: primera carga sin tocar (debe estar en silencio), segundo plano y vuelta, llamada a mitad, interruptor de silencio, poca memoria, conectar/desconectar Bluetooth, bloquear/desbloquear. Depuración remota: Chrome DevTools (Android, USB) y Safari Web Inspector (iOS).

## 5. Efectos de sonido en la práctica

- **Gestor de audio central**: contexto + ganancias + mapa de buffers + `play(name)`.
- Carga en paralelo (`Promise.all`); si un fichero falla, registrar, guardar `null` y que `play` lo ignore («mejor un juego sin un sonido que un juego que no arranca»).
- **Variación** para que no canse: 3–5 tomas por sonido frecuente (`jump_1…jump_5`) elegidas al azar, `playbackRate` entre 0,9 y 1,1, volumen × (0,8–1,0).
- **Prioridad y polifonía**: crítico (daño, fin de partida) > alto > medio > bajo (ambiente, pasos). Al superar el límite, descartar el nuevo si es de menor prioridad. Contar activos con el evento `ended` (también salta con `stop()`). Máx. 3–5 instancias simultáneas del mismo sonido.
- **Sincronía**: sonar en el instante de la acción (despegue del salto, impacto), no al empezar la animación. Sonidos continuos (pasos) por distancia/tiempo, no por fotograma.

## 6. Sprites de audio y formatos

**Sprite** = varios sonidos en un fichero con huecos, más un JSON con inicio y duración. Una petición en vez de 30 (cada una cuesta 50–200 ms en móvil) y un único buffer compartido.

```bash
npm install -g audiosprite
audiosprite --output sounds --format howler --export mp3,ogg sounds/*.mp3
# genera sounds.mp3, sounds.ogg y sounds.json; --gap ajusta el silencio entre sonidos
```

```js
// Howler: milisegundos [inicio, duración, bucle?]
const sfx = new Howl({ src: ['sounds.webm', 'sounds.mp3'],
  sprite: { jump: [0, 500], coin: [600, 300], hit: [1000, 400, true] } });
sfx.play('jump');

// Web Audio a pelo: SEGUNDOS
src.start(0, offsetS, durationS);
src.loop = true; src.loopStart = offsetS; src.loopEnd = offsetS + durationS;  // bucle de una región
```

- Conviene a partir de ~20 efectos cortos. Agrupar: sprite núcleo (pantalla de carga), sprites por nivel, sprite de UI. Pega: cambiar un sonido obliga a regenerar el sprite.

**Formatos y bitrates** (recomendación de la guía: **Opus primero, MP3 de respaldo**, Opus el primero en `src`):

| Uso | Bitrate |
|---|---|
| SFX simples | 48–64 kbps |
| SFX complejos | 96–128 kbps |
| Voz | 64–96 kbps |
| Música | 128–192 kbps |

- Efectos < 3 s: el formato apenas importa (MP3 vale). Ambientes/bucles 3–30 s: Opus 96–128 kbps.
- **Mono** para casi todos los SFX; estéreo para música, ambientes y sonidos cinematográficos. 22,05 kHz vale para efectos sordos o lejanos; 44,1 kHz para música y voz.
- **Trampa**: `decodeAudioData` remuestrea a la frecuencia del contexto. Un fichero a 22 kHz ocupa en memoria lo mismo que uno a 44,1 kHz: el ahorro es solo de descarga y decodificación.

## 7. Memoria

- Buffers decodificados = float32: **1 s estéreo a 44,1 kHz ≈ 350 KB** (44 100 × 2 canales × 4 bytes). 10 s ≈ 3,5 MB; 100 efectos de 2 s ≈ 70 MB. Mono la mitad.
- Estrategias: carga por nivel/pantalla (descargar lo anterior, mantener UI y comunes), caché LRU con presupuesto (p. ej. 30 MB), carga perezosa de lo cosmético, streaming para música y ambientes largos.
- Si la memoria sube sin parar en DevTools: buffers sin liberar o nodos desconectados que siguen referenciados.

## 8. Música, espacial y audio dinámico (solo resumen; capítulos sin leer)

- Música < 2–3 min: decodificar entera con `loop = true`; bucles perfectos con `loopStart`/`loopEnd`. Más larga: streaming.
- Capas (*stems*) con fundido individual; re-secuenciación horizontal; parámetros que reaccionan al estado (paso bajo con poca vida, más reverb); *ducking* (bajar música cuando suena algo importante); síntesis con `OscillatorNode` y ruido.
- Espacial: `PannerNode` + `AudioListener`; en 2D `StereoPannerNode`. Modelos de distancia lineal/inverso/exponencial. Reverb con `ConvolverNode` e IR < 2 s.
- Rendimiento: el audio va en su propio hilo; el coste principal es el número de nodos activos; reutilizar nodos de ganancia reduce presión del GC.

---

## Cifras sin fuente en la guía (comprobar antes de fiarse)

1. La guía dice en dos capítulos que 10 s estéreo ≈ 1,7 MB decodificados; es incorrecto (≈ 3,5 MB, ver §7). El capítulo de móvil sí da 350 KB/s.
2. «Safari usa un único `AudioContext` compartido» por debajo: sin fuente. Usar uno igualmente.
3. «Opus en Safari desde la 15»: comprobar en caniuse (el soporte en Safari ha dependido del contenedor: WebM/Ogg/CAF). Por eso conviene **mantener siempre el respaldo MP3/AAC**.
4. Hueco por defecto de `audiosprite` (1 s): comprobar en su README.
5. Tamaño de Howler, RAM típica de Android, límites de polifonía: estimaciones de la guía.

## Qué implica para Ecorex (cuando se añada audio)

- **Desbloqueo natural**: los toques del sobre en Percibir (y «Añadir al EcoDex») son gestos válidos; el primer toque de la sesión puede hacer `ctx.resume()`. Nada debe sonar antes de un toque (Inicio, onboarding sin interacción).
- **Silencio por defecto razonable**: el interruptor de silencio de iOS lo apaga todo sin aviso; el feedback del juego (revelado, logros, subida de nivel) no puede depender solo del sonido. Añadir un ajuste de sonido en Perfil (guardado en `localStorage`) y respetar el estado al volver.
- **PWA iOS**: probar en modo instalado; recordar que tras un deploy la PWA puede ejecutar el JS anterior hasta el segundo arranque (ver CLAUDE.md).
- **Service worker / caché**: si se precachea audio (`globPatterns` en `vite.config.ts`) cuenta en la descarga inicial; mejor precachear solo un sprite pequeño de UI y servir el resto con caché en tiempo de ejecución. Si va en `public/` con `Cache-Control: immutable` (como `/cards/*`), **cambiar el nombre del fichero** al regenerarlo.
- Sonidos candidatos de bajo coste: toques del sobre (con variación de tono creciente por grieta), revelado por tier de rareza (`rarityTierIndex`), orbes de XP al llegar al anillo, campana de notificaciones, medallas. Encajan en un único sprite pequeño de UI.
- Pausar/suspender en `visibilitychange` (el cron de push no necesita audio).
