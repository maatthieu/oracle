#!/usr/bin/env bash
set -euo pipefail

COMPONENT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$COMPONENT_DIR"

check_cmd() {
  local cmd="$1"
  local hint="$2"
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "[ERROR] Missing required tool: $cmd" >&2
    echo "        $hint" >&2
    exit 1
  fi
}

echo "[oracle-frontend] Checking prerequisites..."
check_cmd make "Install GNU Make (macOS: 'xcode-select --install' or 'brew install make'; Debian/Ubuntu: 'sudo apt-get install -y make')."
check_cmd node "Install Node.js >= 20 (macOS: 'brew install node'; or visit https://nodejs.org/)."
check_cmd npm "Install npm (bundled with Node.js)."

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "[ERROR] Node.js >= 20 is required (found v$(node -v))." >&2
  exit 1
fi

echo "[oracle-frontend] Installing dependencies..."
npm install

echo "[oracle-frontend] Installation complete."
