#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${PORT:-3000}"
PIDFILE="$SCRIPT_DIR/server.pid"

# 1. Bring up tailscale
echo "Bringing up Tailscale..."
sudo tailscale up

# 2. Start the Node server in the background
if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
  echo "Server already running (PID $(cat "$PIDFILE"))"
else
  echo "Starting server on port $PORT..."
  cd "$SCRIPT_DIR"
  nohup node server.js > server.log 2>&1 &
  echo $! > "$PIDFILE"
  echo "Server started (PID $(cat "$PIDFILE"))"
fi

# Wait briefly for the server to be ready
sleep 2

# 3. Set up tailscale serve (tailnet-only HTTPS -> local HTTP)
echo "Configuring Tailscale serve (port $PORT)..."
sudo tailscale serve --bg "$PORT"

# Show status
HOSTNAME=$(tailscale status --json | python3 -c "import sys,json; print(json.load(sys.stdin)['Self']['DNSName'].rstrip('.'))")
echo ""
echo "=== Ready ==="
echo "URL: https://$HOSTNAME/chaptermarker.html"
echo "Server log: $SCRIPT_DIR/server.log"
