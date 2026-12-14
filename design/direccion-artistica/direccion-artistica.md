# Dirección artística de Ecorex — borrador v0.1 (2026-11-24)

Estado: **borrador para revisión**. Es el texto que el Art Studio guardará versionado y usará en lugar del `BASE_STYLE` de `tools/species/generate-species-art.mjs`.

Cómo leerlo: lo marcado **[Samuel]** lo has dicho tú o lo has elegido en las pruebas. Lo marcado **[Propuesta]** es mío y está pendiente de tu visto bueno. Lo marcado **[Pendiente]** no se ha probado o choca con algo.

---

## 1. Intención

Criaturas **adultas, serias y en cierto punto oscuras (según el Fractae)**. Sin llegar al fotorrealismo, y lejos de la carta tipo Pokémon: ni anime, ni infantil, ni trazo negro marcado. **[Samuel]**

Referencias elegidas (en `referencias/`): **4** (natural y diurno), **2** y **5** (criatura luminosa sobre fondo oscuro), **1** (crepúsculo dramático). La **6** se descartó. **[Samuel]**

Las referencias se usan de dos formas: para extraer esta dirección escrita y como **imágenes de referencia en el generador**. **[Samuel]**

## 2. Núcleo común (todas las criaturas y fases)

1. **Pintura digital de concept art con pincelada visible**, sin contorno negro. La forma sale del volumen, la luz y el contraste de valores. Debe leerse como pintada a mano, **ni foto ni render 3D**. **[Samuel]** (la prueba G se pasó al fotorrealismo; la H lo corrigió)
2. **Realismo intermedio**: anatomía verosímil, masa creíble, con una idea de diseño propia. **[Samuel]**
3. **Textura distinta por material**: piel, roca, cielo, agua y vegetación se pintan con pincelada propia. Prohibida una sola textura repetida en toda la imagen. Era el defecto principal de las generaciones anteriores. **[Samuel]**
4. **Criatura como lo más nítido, saturado y luminoso del encuadre**; el fondo, más frío, apagado y suave, con perspectiva atmosférica. Es la separación figura/fondo de la referencia 4 (el naranja saturado sobre azul oscuro desaturado). **[Samuel]**
5. **Una fuente de luz dominante**, luz de contorno y valores muy contrastados. La criatura se lee primero en silueta. **[Samuel]**
6. **Tono serio y adulto**: cara neutra de animal salvaje, sin sonrisa ni expresión de mascota. **[Samuel]**
7. **Color local fiel a la ficha**: la luz cálida o fría tiñe como luz de contorno y de clave, pero **no cambia el color base de la especie** (en la prueba F la piel se fue a amarillo). **[Propuesta]**
8. **Entorno anclado al hábitat de la ficha** (`habitatSlug`), no un paisaje fantástico genérico. **[Propuesta]**
9. **Encuadre**: panorámico 1536×1024; criatura entera con margen; cámara algo baja y más cercana; a tres cuartos. **[Propuesta]** (el formato 1536×1024 ya es canon, World Bible v7 §15.4)
10. Sin texto, marcos, marca de agua ni interfaz.

## 3. Por fase

| Fase | Idea | Estado |
|---|---|---|
| **Balance** | Forma estable, postura serena, mirada al espectador, luz natural con un punto de fantasía, brillo de la criatura contenido pero claro. Más cercano a la ref. 4. **[Samuel]** | **Probada** con el diplodocus (`pruebas-diplodocus/I-final-balance.png`). |
| **Exceso** | Forma intensificada, postura agresiva, brillo ardiente, grietas de energía (World Bible v7 §15.3). Pose y encuadre distintos de Balance. | **[Pendiente]** No lo has descrito ni se ha probado en el estilo nuevo. |
| **Eco** | El Fractae llevado a su extremo emocional, a través de la anatomía y el hábitat de *esa* especie. Más cercano a las refs. 2 y 5: criatura luminosa sobre fondo oscuro. **[Samuel]** | **[Pendiente]** Ver §6, punto 1. |

Eco y Exceso se generan **sobre el ancla Balance** (imagen a imagen). Como el ancla ya estará en el estilo nuevo, el estilo se hereda; esto resuelve el problema que vimos de que el ancla antigua arrastraba el estilo viejo.

## 4. Parámetros por Fractae

Lo que cambia de un Fractae a otro, sin tocar el núcleo común: **(a) oscuridad** del mundo, **(b) paleta y luz del Fractae**, **(c) atmósfera del entorno**. **[Samuel]** definió que la oscuridad depende del Fractae; los valores concretos son **[Propuesta]** míos y hay que revisarlos uno a uno.

Colores canónicos (de `shared/species-spec/prompt.mjs`):

| Fractae | Color canónico | Oscuridad (propuesta, 1 = natural/diurno … 5 = muy oscuro) | Atmósfera (propuesta) |
|---|---|---|---|
| Alegría (Lumen) | amarillo/dorado | 1–2 | amanecer, rayos de luz, calidez |
| Confianza (Fides) | verde | 2 | luz limpia y estable, cielo despejado con nubes |
| Curiosidad (Spes) | lila | 2–3 | bruma suave, luz de crepúsculo |
| Sorpresa (Stupor) | naranja | 3 | luz cambiante, contraste brusco |
| Tristeza (Tristitia) | azul | 3–4 | lluvia o niebla fría, luz plomiza |
| Furia (Ira) | rojo | 4 | brasas, humo, cielo de ceniza |
| Miedo (Pavor) | morado | 4–5 | penumbra, bruma densa, luz mínima |
| Asco (Fastidium) | verde oscuro | 4 | humedad, descomposición, luz enfermiza |

El Balance del diplodocus (Alegría) cae en el 2: dorado y dramático, pero legible.

## 5. Cómo se convierte en prompt

Principio **[Propuesta]**, apoyado en las pruebas: **prompts cortos que se apoyan en las imágenes de referencia**, en vez de describir un estilo largo. Bloques, en este orden:

1. **Dirección** (§2, texto fijo y versionado) + las imágenes de referencia.
2. **Criatura**: la anatomía, tomada de la ficha-spec aprobada (rasgos, silueta, paleta). **Sin imagen de ancla en Balance**: en la prueba, cuando el ancla antigua iba como imagen, el estilo viejo se copiaba entero.
3. **Escena**: hábitat de la ficha + parámetros del Fractae (§4) + fase (§3).
4. **Restricciones**: encuadre, cara neutra, sin texto.

Lo aprendido y que debe quedar en el diseño:
- Pedir «sin textura fina repetida» o «piel rugosa» empuja a foto/render; funciona mejor pedir **«planos de pincelada visibles, formas simplificadas, bordes suaves»**.
- Pedir cristales «grandes» da joyas; pedir «pequeños y uniformes» los apaga. La I salió de un **retoque dirigido** (imagen base + imagen de referencia solo del detalle): el estudio debe tener ese paso.
- La calidad `low` y el estilo del prompt antiguo (`GRAPHIC ANIME/MANGA…`) explican el estilo y la textura de las generaciones previas.

Hay una segunda vía además de la API: el **«paquete para ChatGPT»** (prompt listo para copiar + referencias descargables), porque en tu flujo actual el Balance se hace a mano en ChatGPT. El resultado no es idéntico al de la API. **[Samuel]** (lo preguntó) / diseño **[Propuesta]**

## 6. Pendiente de decidir

1. **Eco: ¿más luminoso o más oscuro?** Tú lo quieres cerca de las refs. 2 y 5 (luminoso sobre oscuro). La World Bible v7 §15.3 dice que la dirección **depende del arquetipo del Fractae** y no es «más brillo» por defecto (p. ej. en Miedo, Eco debe ser más tenue que las otras fases). Hay que reconciliarlo: ¿vale como regla general con excepciones por Fractae?
2. **Exceso**: no tienes referencia ni descripción en el estilo nuevo. Habrá que probarlo.
3. **Tabla de §4**: revisar oscuridad y atmósfera de cada Fractae.
4. **Cara del Balance**: la I sigue en el límite entre neutra y ligeramente sonriente.
5. **Referencias de terceros**: son de autoría desconocida; solo uso interno. Decidir si `design/direccion-artistica/referencias/` se ignora en Git.
6. **Especies ya publicadas** (6 con arte en el estilo antiguo): decidir si se regeneran o conviven con el nuevo estilo.
7. **Coste**: la prueba usó `high`; falta medir cuánto cuesta una especie completa (3 fases) antes de generar en serie.
