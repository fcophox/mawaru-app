#!/bin/bash
# Recompila la app de escritorio (Electron) y sustituye la copia del Escritorio.
#   npm run desktop:update            → ~/Desktop/Mawaru.app
#   npm run desktop:update -- --open  → y la abre al terminar
#   MAWARU_APP_DIR=~/Applications npm run desktop:update   → otra carpeta de destino
# Se puede lanzar desde cualquier carpeta: trabaja siempre en la del proyecto.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST_DIR="${MAWARU_APP_DIR:-$HOME/Desktop}"
DEST="$DEST_DIR/Mawaru.app"
BUNDLE_ID="app.mawaru.desktop"   # build.appId en package.json
OPEN_AFTER=0
for arg in "$@"; do
  case "$arg" in
    --open) OPEN_AFTER=1 ;;
    *) echo "Opción desconocida: $arg (solo se admite --open)" >&2; exit 2 ;;
  esac
done

cd "$ROOT"

# Solo el procesador de este Mac: más rápido y la mitad de tamaño que la universal
case "$(uname -m)" in
  arm64)  ARCH_FLAG="--arm64"; OUT="release/mac-arm64/Mawaru.app" ;;
  x86_64) ARCH_FLAG="--x64";   OUT="release/mac/Mawaru.app" ;;
  *) echo "Arquitectura no soportada: $(uname -m)" >&2; exit 1 ;;
esac

# Sin dependencias, npx descargaría versiones distintas a las del proyecto
if [ ! -x node_modules/.bin/vite ] || [ ! -x node_modules/.bin/electron-builder ]; then
  echo "→ Instalando dependencias (npm ci)…"
  npm ci
fi

echo "→ Compilando la interfaz…"
node_modules/.bin/vite build --logLevel warn

echo "→ Empaquetando Mawaru.app ($(uname -m))…"
node_modules/.bin/electron-builder --mac "$ARCH_FLAG" --dir >/dev/null
[ -d "$OUT" ] || { echo "No se generó $OUT" >&2; exit 1; }

# Cerrar la app si está abierta: no se puede sustituir mientras corre
WAS_OPEN=0
is_running() { pgrep -f "$DEST/Contents/MacOS/Mawaru" >/dev/null; }
if is_running; then
  WAS_OPEN=1
  echo "→ Cerrando Mawaru…"
  osascript -e "tell application id \"$BUNDLE_ID\" to quit" >/dev/null 2>&1 || true
  for _ in $(seq 1 10); do is_running || break; sleep 1; done
  if is_running; then
    echo "Mawaru sigue abierta (¿hay cambios sin guardar?). Ciérrala y vuelve a ejecutar el script." >&2
    exit 1
  fi
fi

echo "→ Copiando a $DEST…"
mkdir -p "$DEST_DIR"
rm -rf "$DEST"
ditto "$OUT" "$DEST"
codesign --verify --deep "$DEST"

# La app busca los modelos importados a través de este enlace. Si falta o apunta a una
# carpeta que ya no existe (p. ej. tras mover el repo), se rehace hacia este proyecto.
LINK="$HOME/Library/Application Support/Mawaru/local-models"
if [ -d local-models ] && { [ ! -e "$LINK" ] || { [ -L "$LINK" ] && [ ! -d "$LINK" ]; }; }; then
  echo "→ Enlazando los modelos de local-models/…"
  mkdir -p "$(dirname "$LINK")"
  ln -sfn "$ROOT/local-models" "$LINK"
fi

echo "✓ Mawaru.app actualizada en $DEST_DIR"
if [ "$OPEN_AFTER" = 1 ] || [ "$WAS_OPEN" = 1 ]; then
  open "$DEST"
fi
