#!/usr/bin/env bash
set -euo pipefail
export SHELL=/usr/bin/bash
if [[ "$(uname -s)" != Linux ]]; then
  echo "Run this repository in WSL/Linux, or double-click run.cmd on Windows." >&2
  exit 1
fi
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
command -v node >/dev/null || { echo 'Node.js 20+ is required.' >&2; exit 1; }
command -v npm >/dev/null || { echo 'npm is required.' >&2; exit 1; }
node -e 'if (Number(process.versions.node.split(".")[0]) < 20) { console.error("Node.js 20+ is required."); process.exit(1); }'
if [[ ! -d node_modules/playwright ]]; then
  npm ci --ignore-scripts --no-audit --no-fund
fi
for argument in "$@"; do
  if [[ "$argument" == '--help' || "$argument" == '-h' || "$argument" == '--list' ]]; then
    node run.cjs "$@"
    exit 0
  fi
done
if ! command -v ffmpeg >/dev/null || ! command -v ffprobe >/dev/null; then
  echo 'Installing Linux ffmpeg for a single run video.'
  if [[ "$(id -u)" -eq 0 ]]; then
    apt-get update
    apt-get install -y --no-install-recommends ffmpeg
  else
    sudo apt-get update
    sudo apt-get install -y --no-install-recommends ffmpeg
  fi
fi
if node scripts/check-browser.cjs; then
  :
else
  browser_status=$?
  if [[ "$browser_status" -ne 1 ]]; then exit "$browser_status"; fi
  node node_modules/playwright/cli.js install chromium
fi
browser_path=$(node -e 'console.log(require("./lib/browser.cjs").findBrowser(process.env.BROWSER_PATH))')
browser_dependencies=$(ldd "$browser_path" 2>&1 || true)
if [[ "$browser_dependencies" == *'not found'* ]]; then
  echo 'Installing Linux browser system dependencies (sudo may ask for your Linux password).'
  node node_modules/playwright/cli.js install-deps chromium
fi
node node_modules/playwright/cli.js install ffmpeg
node run.cjs "$@"
