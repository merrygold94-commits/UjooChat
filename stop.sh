#!/data/data/com.termux/files/usr/bin/bash
cd "$HOME/UjooChat" || exit 1
if [ -f data/server.pid ]; then
  PID="$(cat data/server.pid)"
  kill "$PID" 2>/dev/null || true
  rm -f data/server.pid
  echo "UjooChat stop signal sent."
else
  echo "No UjooChat PID file. Use the install updater to restart the service."
fi
