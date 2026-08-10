#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${PORT:-3000}"

echo "Opening browser in 2s (server starting in foreground)..."
(sleep 2 && xdg-open "http://localhost:${PORT}/chaptermarker.html" >/dev/null 2>&1) &

echo "Server running on http://localhost:${PORT} — press Ctrl+C to stop"
cd "$SCRIPT_DIR"
exec node server.js
