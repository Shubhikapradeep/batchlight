#!/bin/sh
# Starts the local API and the web app. Ctrl+C stops both.
cd "$(dirname "$0")" || exit 1
(cd backend && .venv/bin/python -m uvicorn batchlight_api.main:app --port 8000) &
API=$!
trap 'kill $API' EXIT INT TERM
NEXT_PUBLIC_BATCHLIGHT_API_URL=http://localhost:8000/v1 npm run dev
