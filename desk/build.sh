#!/bin/sh
# Makes the Windows installer. Run ../build.sh first. dl/ holds the official Electron zip named in package.json.
set -e; cd "$(dirname "$0")"; cp ../src/update.js app/update.js; cp ../dist/app.cjs engine.cjs
npx electron-builder --win nsis --x64 --publish never
