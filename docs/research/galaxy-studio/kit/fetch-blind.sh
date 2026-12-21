#!/bin/sh
# Step 5c's photographs (D907) downloaded again from ESA/Hubble, full size as published, and checked: the six of the
# blind sheet (blind.json, photographs the user had not seen) and Hubble's full M51 and M101 for the 1:1 kit (onetoone.py).
# About 180 MB.
#   sh docs/research/galaxy-studio/kit/fetch-blind.sh <folder>
set -e
out="${1:?a folder to download into}"
mkdir -p "$out"
for id in opo0607a potw1619a opo0324a heic1513a potw1429a heic1202a heic0506a heic0602a; do
  [ -s "$out/$id.jpg" ] || curl -sS --fail --max-time 900 -o "$out/$id.jpg" "https://cdn.esahubble.org/archives/images/large/$id.jpg"
done
cd "$out"
sha256sum -c <<'SUMS'
632990fac483e632d1e5b150bdc2c74cd9fc26bcc23890a7c4f17afdd45affc8  opo0607a.jpg
98d0964ad407ee5121da2cce53330817151034ea99998f7cc0d19ba279914145  potw1619a.jpg
198b74f48dc5d7677fce78074d9b80ba5290be72d9c1ec277a62e286f3738dfc  opo0324a.jpg
b9ced693067693a652411a3e9d325585c8941788e04e68877e42ffb7d4ef1e41  heic1513a.jpg
5b83cba098e0863793bdc7dff49eb45e50cd6d28b67473b2a1546fe31488a4c2  potw1429a.jpg
b763860423982f3105e444dd6a9080d233c0745f44562fdfba742d120b67c4e7  heic1202a.jpg
4a49356ad7183250df0be0d9daab32fdb066ee7cf96168f394346a6a7602e7a7  heic0506a.jpg
2c0a4fc320dd9f0986db74530260b850e0228b4b259bef8c3f77d7ecf73a86b5  heic0602a.jpg
SUMS
