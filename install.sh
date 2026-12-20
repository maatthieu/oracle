#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

check_cmd() {
  local cmd="$1"
  local hint="$2"
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "[ERROR] Missing required tool: $cmd" >&2
    echo "        $hint" >&2
    exit 1
  fi
}

echo "[oracle] Checking root prerequisites..."
check_cmd make "Install GNU Make (macOS: 'xcode-select --install' or 'brew install make'; Debian/Ubuntu: 'sudo apt-get install -y make')."
check_cmd node "Install Node.js >= 20 (macOS: 'brew install node'; or visit https://nodejs.org/)."
check_cmd npm "Install npm (bundled with Node.js)."

echo "[oracle] Installing backend component..."
"$ROOT_DIR/backend/install.sh"

echo "[oracle] Installing frontend component..."
"$ROOT_DIR/frontend/install.sh"

echo "[oracle] All components installed successfully."
