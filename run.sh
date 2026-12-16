#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if [ ! -x "venv/bin/python" ]; then
  echo "Virtual environment not found. Run: python3 -m venv venv && venv/bin/pip install -r requirements.txt"
  exit 1
fi

echo "Starting TruthLens server at http://127.0.0.1:5000 ..."
(sleep 2 && { command -v xdg-open >/dev/null && xdg-open http://127.0.0.1:5000 || command -v open >/dev/null && open http://127.0.0.1:5000; }) >/dev/null 2>&1 &
exec venv/bin/python server.py
