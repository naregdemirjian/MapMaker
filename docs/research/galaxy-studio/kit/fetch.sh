#!/bin/sh
# The judging kit's four photographs downloaded again from ESA/Hubble (D903) and checked against twins.json's checksums.
#   sh docs/research/galaxy-studio/kit/fetch.sh <folder>
set -e
out="${1:?a folder to download into}"
mkdir -p "$out"
for id in heic0506a heic0602a opo0501a opo9925a; do
  curl -sS --fail --max-time 120 -o "$out/$id.jpg" "https://cdn.esahubble.org/archives/images/screen/$id.jpg"
done
cd "$out"
sha256sum -c <<'EOF'
626f7d6ba30d186a87b834c089b449e3b77c8defce4fe85ab7edf2078e3633e2  heic0506a.jpg
a9eb72f086a910bdea0848651034b947f2ab832a31a6b437bd66c6cc7ce4d60e  heic0602a.jpg
e13b4de1971bb6331bd80c0de34cd3ad9074784477a4a8f03b8b9a863fe0b9c2  opo0501a.jpg
aa703cd59200a78d891aa033f4092f2b5d76f3bd8a50e9318ca8cad9b4e94bf9  opo9925a.jpg
EOF
