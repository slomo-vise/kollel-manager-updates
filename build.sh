#!/bin/sh
# Makes dist/KollelManager.exe (Windows, needs nothing installed). Run on Linux with the Node version named below.
set -e; cd "$(dirname "$0")"; V=v22.24.0; mkdir -p dist cache
npx esbuild src/main.js --bundle --platform=node --target=node22 --loader:.html=text --outfile=dist/app.cjs --log-level=warning
echo '{"main":"dist/app.cjs","output":"dist/app.blob","disableExperimentalSEAWarning":true}' > dist/sea.json
node --experimental-sea-config dist/sea.json
[ -f cache/node.exe ] || curl -sSf -o cache/node.exe https://nodejs.org/dist/$V/win-x64/node.exe
curl -sSf https://nodejs.org/dist/$V/SHASUMS256.txt | grep ' win-x64/node.exe$' | sed 's# win-x64/# cache/#' | sha256sum -c
cp cache/node.exe dist/KollelManager.exe
npx postject dist/KollelManager.exe NODE_SEA_BLOB dist/app.blob --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2
