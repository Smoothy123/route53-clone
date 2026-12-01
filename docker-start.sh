#!/bin/sh
# Start FastAPI on an internal port, wait for it, then run Next.js in the foreground.
set -e
cd /app/backend
/app/venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 &
API_PID=$!

for i in $(seq 1 30); do
  if /app/venv/bin/python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health')" 2>/dev/null; then
    break
  fi
  sleep 0.5
done

cd /app/frontend
node server.js &
WEB_PID=$!

# Exit (so the platform restarts us) if either process dies.
while kill -0 "$API_PID" 2>/dev/null && kill -0 "$WEB_PID" 2>/dev/null; do
  sleep 5
done
exit 1
