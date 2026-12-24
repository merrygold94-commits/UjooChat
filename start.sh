#!/data/data/com.termux/files/usr/bin/bash
set -u
cd "$HOME/UjooChat" || exit 1
mkdir -p data/images

if ! curl -fsS http://127.0.0.1:7864/api/health 2>/dev/null | grep -q "$HOME/UjooChat/data"; then
  nohup bun run server.ts >> data/server.log 2>&1 &
  echo $! > data/server.pid
  for i in $(seq 1 30); do
    if curl -fsS http://127.0.0.1:7864/api/health 2>/dev/null | grep -q "$HOME/UjooChat/data"; then break; fi
    sleep 1
  done
fi

if curl -fsS http://127.0.0.1:7864/api/health 2>/dev/null | grep -q "$HOME/UjooChat/data"; then
  termux-open-url "http://127.0.0.1:7864"
else
  echo "UjooChat server failed to start. Check ~/UjooChat/data/server.log"
fi
