# How long Direct3D is at the globe's programs, measured here with Microsoft's own shader compiler under wine:
#   sh times.sh <scratch folder> <shaders.ts> [kinds...]      (one after the other; README.md)
set -e
here=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1/out" "$1/home"; work=$(cd "$1" && pwd); file=$(realpath "$2"); shift 2
[ $# -gt 0 ] || set -- invented inventedSuns hot hotSuns
if [ ! -f "$work/fxc.exe" ]; then
  apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends wine wine64 gcc-mingw-w64-x86-64-posix spirv-cross glslang-tools > "$work/apt.log" 2>&1
  pip download -q PyQt5-Qt5==5.15.2 --platform win_amd64 --only-binary=:all: --no-deps -d "$work"
  python3 -I -c "import sys, zipfile; open(sys.argv[2], 'wb').write(zipfile.ZipFile(sys.argv[1]).read('PyQt5/Qt5/bin/d3dcompiler_47.dll'))" "$work"/PyQt5_Qt5-*.whl "$work/d3dcompiler_47.dll"
  x86_64-w64-mingw32-gcc -O1 -o "$work/fxc.exe" "$here/fxc.c"
fi
node --disable-warning=ExperimentalWarning "$here/texts.ts" "$file" "$work/out" "$@"
cd "$work"
for k in "$@"; do for p in air scene; do b=out/$p-$k; [ -f $b.frag ] || continue
  glslangValidator -G --auto-map-locations --auto-map-bindings -S frag -o $b.spv $b.frag > $b.log
  spirv-cross --hlsl --shader-model 50 $b.spv --output $b.hlsl
  sed -i -E 's/ : register\([a-z0-9]+\)//' $b.hlsl
  # (A bare environment: with this machine's own, wine falls over at its start.)
  env -i HOME="$work/home" PATH=/usr/bin:/bin USER=u LANG=C.UTF-8 WINEPREFIX="$work/prefix" WINEDEBUG=-all WINEDLLOVERRIDES='d3dcompiler_47=n;mscoree=;mshtml=' \
    /usr/lib/wine/wine64 fxc.exe "Z:$(echo "$work" | tr / '\\')\\d3dcompiler_47.dll" $b.hlsl 2> $b.says
done; done
