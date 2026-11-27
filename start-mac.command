#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [ -f "$SCRIPT_DIR/koi-pond/package.json" ]; then
  cd "$SCRIPT_DIR/koi-pond"
else
  cd "$SCRIPT_DIR"
fi

if [ ! -f "package.json" ]; then
  echo "[ERROR] package.json not found in $(pwd)"
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "[ERROR] Node.js / npm not found. Install Node.js LTS (https://nodejs.org or brew install node)."
  read -r -p "Press Enter to close..."
  exit 1
fi

echo "=================================================="
echo "  3D Koi Pond Simulation - macOS Launch"
echo "  Directory: $(pwd)"
echo "=================================================="

if [ ! -d "node_modules" ]; then
  echo "Installing npm dependencies..."
  npm install
fi

if curl -s -o /dev/null "http://127.0.0.1:5173/"; then
  echo "Server already running on http://127.0.0.1:5173/ - opening browser..."
  open "http://127.0.0.1:5173/"
  exit 0
fi

(
  for _ in $(seq 1 30); do
    sleep 0.4
    if curl -s -o /dev/null "http://127.0.0.1:5173/"; then
      open "http://127.0.0.1:5173/"
      break
    fi
  done
) &

npm run dev