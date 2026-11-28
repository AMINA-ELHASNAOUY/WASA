#!/usr/bin/env bash
# Start the backend from any folder: creates the Python environment on first run, then starts the API on port 8000.
set -e
cd "$(dirname "$0")"
if [ ! -d .venv ]; then python3 -m venv .venv; fi
.venv/bin/pip install -q -r requirements.txt
if [ ! -f .env ]; then cp .env.example .env && echo "Created backend/.env. Add your AI_API_KEY there to turn on the AI."; fi
exec .venv/bin/python main.py
