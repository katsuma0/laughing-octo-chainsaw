#!/bin/bash
# Double-click this to start the party on a Mac. (It works on Linux too.)
cd "$(dirname "$0")" || exit 1

stop() { echo; echo "  $1"; echo; read -r -p "  Press Return to close this window. "; exit 1; }

if ! command -v node >/dev/null 2>&1; then
  command -v open >/dev/null 2>&1 && open "https://nodejs.org/en/download"
  stop "Rumpus needs Node.js, which is free. Install it from nodejs.org, then double-click this again."
fi
node -e 'process.exit(parseInt(process.versions.node) < 18 ? 1 : 0)' || stop "This Node.js is too old. Install the latest from nodejs.org, then try again."

if [ ! -d node_modules ]; then
  echo "  First time here, fetching a few bits..."
  npm install --no-audit --no-fund || stop "Couldn't download everything. Check the internet connection and try again."
fi
npm start || stop "Rumpus stopped. The message above should say why."
