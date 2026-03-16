#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PIDFILE="$SCRIPT_DIR/server.pid"

# 1. Turn off serve
echo "Stopping Tailscale serve..."
sudo tailscale serve reset 2>/dev/null || true

# 2. Stop the Node server
if [ -f "$PIDFILE" ]; then
  PID=$(cat "$PIDFILE")
  if kill -0 "$PID" 2>/dev/null; then
    echo "Stopping server (PID $PID)..."
    kill "$PID"
    # Wait for clean shutdown
    for i in {1..10}; do
      kill -0 "$PID" 2>/dev/null || break
      sleep 0.5
    done
    # Force kill if still running
    if kill -0 "$PID" 2>/dev/null; then
      echo "Force killing server..."
      kill -9 "$PID"
    fi
    echo "Server stopped."
  else
    echo "Server not running (stale PID file)."
  fi
  rm -f "$PIDFILE"
else
  echo "No PID file found. Server may not be running."
fi

# 3. Bring down tailscale
echo "Bringing down Tailscale..."
sudo tailscale down

echo "All stopped."
