# Mawaru

Editor web de mockups 3D de dispositivos: timeline con keyframes, varios dispositivos, fondos, HDRI y exportación a MP4/PNG.

Al abrirlo, el lienzo está vacío y aparece una pantalla de inicio para elegir el dispositivo, con filtros por tipo (iPhone, Phone, Multi, Tablet, Laptop, Watch…) y un buscador. Cada proyecto arranca con un giro suave que encuadra el dispositivo completo, con el timeline en pausa. Se puede cambiar el modelo de cualquier dispositivo y mezclar varios en la misma escena, a su tamaño real relativo.

Si no hay una carpeta `local-models/` (ver más abajo), la app ofrece sus modelos procedurales: iPhone 15 Pro, iPad Pro 11" y MacBook Pro 14" con tapa abatible. A estos se suman los modelos `.glb` que importes desde la propia app.

## Arrancar

```bash
npm install
npm run dev        # http://127.0.0.1:5173
```

- `npm run build`: genera `dist/` para producción.
- `npm run preview`: sirve `dist/` en http://127.0.0.1:4173.
- `npm start`: compila y sirve `dist/` junto con `local-models/` en http://127.0.0.1:4317. Lo abre en una ventana propia de Chrome o, si no está instalado, en el navegador por defecto.

### Como app de escritorio (Electron)

```bash
npm run desktop       # compila y abre Mawaru en su propia ventana
npm run desktop:dev   # igual, pero cargando el servidor de Vite (antes, npm run dev)
npm run desktop:update  # recompila y sustituye ~/Desktop/Mawaru.app (añade -- --open para abrirla)
npm run dist:mac      # genera release/Mawaru-<versión>-universal.dmg (Apple Silicon + Intel, ~230 MB)
npm run dist:mac:arm64  # solo Apple Silicon, ~120 MB: más rápido para probar
npm run icon          # vuelve a generar build/icon.png desde build/icon.svg
```

- **`npm run desktop:update`** ([tools/update-desktop-app.sh](tools/update-desktop-app.sh)) genera la app solo para el procesador de este Mac y la copia al Escritorio. Funciona desde cualquier carpeta y usa las versiones de Vite y electron-builder del proyecto, sin `npx`. Si la app está abierta, la cierra y la vuelve a abrir al terminar. Si el enlace a los modelos falta o está roto, lo rehace hacia `local-models/`. Para otra carpeta de destino: `MAWARU_APP_DIR=~/Applications npm run desktop:update`.
- La app carga `dist/` desde un esquema propio (`app://mawaru`), registrado como contexto seguro, así que la exportación con WebCodecs funciona igual que en `127.0.0.1`. El código está en `electron/main.cjs`.
- **Modelos:** el `.dmg` no incluye `local-models/`. La app los busca, en orden, en `$MAWARU_MODELS`, en `~/Library/Application Support/Mawaru/local-models` y, sin empaquetar, en el `local-models/` del repo. `npm run desktop:link-models` enlaza el del repo a la carpeta de la app. **Archivo → Mostrar carpeta de modelos** abre esa carpeta.
- Guardar y exportar abren el diálogo nativo de «Guardar como». El menú **Archivo** tiene Nuevo (⌘N), Abrir (⌘O) y Guardar (⌘S).
- El icono se dibuja en `build/icon.svg`. `npm run icon` lo exporta a `build/icon.png` (1024 px), y electron-builder genera el `.icns` a partir de él.
- El `.dmg` muestra la app junto a un acceso a Aplicaciones para arrastrarla. La app requiere macOS 12 o posterior.
- El `.dmg` está firmado ad hoc, sin cuenta de Apple Developer. Al abrir la app descargada, Gatekeeper avisa de que no puede verificarla. La primera vez hay que permitirla en **Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente**. Desde macOS 15, «clic derecho → Abrir» ya no la desbloquea. Para distribuirla sin avisos hay que firmarla con un Developer ID y notarizarla.

### Lanzador local (sin Electron)

```bash
npm run app
```

Crea `~/Applications/Mawaru.app`, que se abre desde Launchpad, Spotlight o el Dock sin usar la terminal:
- Al abrirla, levanta el servidor de `npm start` en segundo plano. Si las fuentes cambiaron desde la última compilación, recompila antes.
- Apunta a esta carpeta y al Node con el que se creó. Si mueves el repositorio o cambias de Node, vuelve a ejecutar `npm run app`.
- El registro está en `~/Library/Logs/Mawaru.log`.
- El servidor sigue activo hasta cerrar sesión. Para pararlo: `pkill -f tools/serve.mjs`.

La exportación de vídeo usa WebCodecs, que solo funciona en un contexto seguro (`localhost`/`127.0.0.1` o HTTPS) y en navegadores Chromium.

## Estructura

```
index.html              maquetación de la interfaz (sin lógica)
src/
  main.js               orden de arranque, bucle de render y hooks de depuración (window.*)
  state.js              estado mutable compartido (timeline, selección, formato, exportando…)
  styles.css
  core/                 lógica sin interfaz
    scene.js            renderer, escena, luces, receptor de sombra, rig de cámara
    easing.js           curvas Bézier y tipos de easing
    presets.js          presets de cámara (opcionales, desde local-models/presets.json) → keyframes
    device-model.js     modelos procedurales (iPhone, iPad, MacBook Pro) y sus pantallas
    framing.js          encuadre automático (todo el dispositivo en cuadro) y tomas de plantilla
    local-models.js     modelos importados: registro, carga GLB, pantalla/carcasa/cristal por dispositivo
    user-models.js      modelos .glb importados desde la app: análisis, miniatura y almacenamiento en IndexedDB
    configs-store.js    configuraciones guardadas con nombre, en IndexedDB
    status-bar.js       barra de estado de los teléfonos (hora e iconos) compuesta sobre la imagen de la pantalla
    animation.js        interpolación de cámara y dispositivos en un instante t
  ui/                   cada panel con su función init…()
    devices.js          lista de dispositivos, añadir/duplicar/eliminar, selección por clic
    transform.js        gizmo de mover/rotar, campos X/Y/Z, vista de edición, centrar vista
    camera-controls.js  orbitar / desplazar / zoom de la cámara, FOV, encuadrar todo
    timeline.js         keyframes, easing por segmento, playhead, atajos
    look.js             HDRI, sombra, reflejos, color de carcasa
    frame.js            formato (16:9, 9:16, 1:1, 4:5) y fondo
    media.js            imagen o vídeo en pantalla, sincronizado con el timeline
    project.js          guardar/abrir .mawaru.json, autoguardado, deshacer/rehacer, proyecto nuevo
    configs.js          pestaña «Guardadas»: guardar, listar, aplicar, renombrar y eliminar configuraciones
    splash.js           pantalla de inicio: filtros, buscador, elección del dispositivo e importación de .glb
  export/
    exporter.js         render por fotograma (supersampling + jitter) → MP4 / PNG / ZIP
    audio.js            mezcla y codificación AAC del audio de los vídeos
electron/main.cjs       app de escritorio: ventana, esquema app://, menú y descargas
build/                  icono de la app (icon.svg → icon.png) para electron-builder
tools/                  importación local de presets y modelos, y visor de comprobación
```

Convención: al importarse, los módulos solo declaran cosas; el DOM se conecta en los `init…()`, que `main.js` llama en orden. Así los imports circulares entre paneles son seguros.

## Barra de estado en los teléfonos

Al poner una imagen en un teléfono, la pantalla muestra arriba una barra de estado: la hora a la izquierda y la cobertura, el Wi-Fi y la batería a la derecha.
- La franja toma el color del borde superior del diseño, y el diseño empieza debajo de ella. Si el diseño es más alto que el espacio que queda, el control **Scroll pantalla** lo desplaza bajo la barra, que se queda fija.
- **Barra de estado** (pestaña Dispositivos): una casilla la activa o la desactiva en cada teléfono. Está activada por defecto; desactívala en los diseños que ya traen la suya.
- **Estilo**: *Automático* usa el de Android en los modelos Android y el de iPhone en el resto. En los iPhone con botón de inicio (8, SE) la hora va centrada.
- **Hora** es editable (9:41 por defecto). **Iconos**: *Automático* los pone blancos sobre fondos oscuros y negros sobre claros.
- Es por dispositivo y se guarda en el proyecto y en las configuraciones. Solo se aplica a imágenes, no a vídeos, ni a tablets u otros dispositivos.

## Configuraciones guardadas

La pestaña **Guardadas** del panel lateral guarda la configuración actual con un nombre y la vuelve a aplicar con un clic:
- **Qué guarda:** los dispositivos (modelo, posición, rotación, escala, color de carcasa y tapa), la cámara y la animación (keyframes y duración), el formato, el fondo (con su imagen, si la tiene) y la apariencia.
- **Qué no guarda:** las imágenes y vídeos de las pantallas. Al aplicarla, los diseños que tienes cargados pasan a sus dispositivos, en orden. Si la configuración tiene más dispositivos que diseños, los diseños se repiten. El nombre del proyecto no cambia.
- Aplicar se puede deshacer (⌘Z). Con escenas, se aplica a la escena activa; con **Mismo estilo en todas las escenas** activado, el estilo pasa al resto como con cualquier otro cambio.
- Guardar con un nombre que ya existe pide confirmación y la reemplaza. Para renombrar o eliminar, pasa el ratón por la tarjeta.
- Se guardan en el navegador o en la app (IndexedDB, base `mawaru-configs`), así que son de este equipo y de este navegador.

## Importar tus propios modelos (.glb)

En la pantalla de inicio, **Crear dispositivos → Importar modelo .glb…** (en la app de escritorio también en **Archivo → Importar modelo .glb…**):
- Acepta glTF binario (`.glb`) con las texturas incluidas. Un `.gltf` con archivos aparte no sirve: expórtalo como `.glb` desde Blender u otra herramienta.
- La app propone:
  - la **pantalla**: la malla cuyo nombre, el de un nodo padre o el de su material contiene *screen*, *display*, *pantalla*, *lcd* u *oled*. Si la malla no tiene UV, la imagen se proyecta sobre su plano;
  - el **material de la carcasa**, que se podrá recolorear;
  - el **tamaño real**: deduce si el modelo está en metros, centímetros o milímetros. Puedes corregir el lado más largo en cm.
- Los modelos se guardan en el navegador o en la app (IndexedDB), con una miniatura. Para quitar uno, pasa el ratón por su tarjeta y pulsa ×.
- Un proyecto guardado no incluye el modelo. Si lo abres en otro equipo sin ese modelo, se usa el iPhone procedural.

## Importar presets y modelos (uso personal)

Los presets de cámara y los modelos 3D de dispositivos no están en el repositorio. Si tienes Rotato instalado en macOS, puedes importar los tuyos **solo en tu máquina**. Ambos comandos escriben en `local-models/`, que está en `.gitignore`: no publiques ni subas ese contenido.

```bash
npm run presets                                  # presets de cámara: /Applications/Rotato.app → local-models/presets.json
npm run models                                   # modelos: ~/Library/Application Support/Rotato/Scenes/*.rotato → local-models/*.glb
python3 tools/rotato2glb.py "iPhone 15 Pro"      # solo los modelos que contengan ese texto
```

- **Requisitos:** macOS, porque el conversor usa `compression_tool` para descomprimir LZFSE. Solo usa la biblioteca estándar de Python.
- **Salida de `npm run models`:** un `.glb` por modelo, su miniatura `.png` y `manifest.json` con el tamaño de pantalla, los nodos de pantalla y los materiales coloreables.
- **Visor de comprobación:** con `npm run dev`, abre http://127.0.0.1:5173/tools/model-viewer.html. Pone un patrón de prueba en la pantalla para verificar su orientación.
- **En el editor:** si existe `local-models/manifest.json`, los modelos importados sustituyen a los procedurales en la pantalla de inicio y en el selector **Modelo**. Cada dispositivo tiene su propia pantalla para imagen o vídeo y su color de carcasa. Al abrir un proyecto se precargan sus modelos; si alguno no está en esta máquina, se usa el iPhone procedural. El build de producción no incluye `local-models/`.
- **Escala real:** los modelos están en centímetros reales y se usa un único factor para todos, procedurales incluidos. Por eso un MacBook sale 2,1 veces más ancho que la altura de un iPhone.
- **Qué convierte:**
  - nodos y transformaciones;
  - mallas: triángulos, strips, polígonos, índices multicanal, `SCNPlane` y `SCNBox`;
  - materiales PBR con sus texturas. El mapa `transparent` se combina en el alfa del color base, y el cristal de pantalla aditivo se marca en `extras.rotato.blendMode = "add"`.
- **Qué omite:** etiquetas de texto, marcas, placeholders, luces, cámaras y nodos ocultos. Los mapas de metal/rugosidad se convierten en factores.

## Atajos

| Tecla | Acción |
|---|---|
| Espacio | Reproducir / pausa |
| K | Añadir o actualizar keyframe |
| Supr | Eliminar keyframe |
| ← / → | Keyframe anterior / siguiente |
| W / E | Gizmo: mover / rotar |
| V | Vista de edición |
| F | Encuadrar todos los dispositivos |
| C | Centrar vista: restablece el dispositivo y lo encuadra de frente |
| ⌘/Ctrl + Z, ⌘/Ctrl + Mayús + Z | Deshacer / rehacer |
| ⌘/Ctrl + S, ⌘/Ctrl + O | Guardar / abrir proyecto |

## Créditos

- three.js, mp4-muxer y fflate (npm).
- HDRIs de [Poly Haven](https://polyhaven.com) (CC0), incluidos en `public/hdri/` (1k) para que funcionen sin conexión.
