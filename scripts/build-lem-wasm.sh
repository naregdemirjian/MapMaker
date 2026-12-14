#!/bin/sh
# Makes src/planet/detail/wasm/lem-wasm.ts from lem.c (D345): the landscape model's heavy parts as WebAssembly, kept in
# the repository as text so that building the app needs no C compiler. Needs clang with the wasm32 target and wasm-ld.
# Run after any change to lem.c; `npm test` then proves it gives what lem.ts gives.
set -e
D=$(cd "$(dirname "$0")/../src/planet/detail/wasm" && pwd)
clang --target=wasm32 -O3 -ffp-contract=off -fno-builtin -nostdlib -fvisibility=hidden \
  -Wl,--no-entry -Wl,--export-dynamic -Wl,--import-memory -Wl,--export=__heap_base -Wl,--strip-all -o "$D/lem.wasm" "$D/lem.c"
node -e "
const fs = require('fs'), b = fs.readFileSync('$D/lem.wasm');
fs.writeFileSync('$D/lem-wasm.ts', '// Made by scripts/build-lem-wasm.sh from lem.c (' + b.length + ' bytes of WebAssembly): do not edit.\n/* eslint-disable */\nexport const LEM_WASM =\n  \'' + b.toString('base64') + '\';\n');
console.log('lem-wasm.ts:', b.length, 'bytes');
"
rm -f "$D/lem.wasm"
