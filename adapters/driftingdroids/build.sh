#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
upstream="$here/vendor/DriftingDroids"
commit=1a0864ca3b2e1206f9f22c7fe93c58a972c09984

if [ ! -d "$upstream/.git" ]; then
  git clone --quiet --filter=blob:none --no-checkout https://github.com/smack42/DriftingDroids.git "$upstream"
fi
git -C "$upstream" checkout --quiet "$commit" -- src/driftingdroids/model src/resource

rm -rf "$here/build"
mkdir -p "$here/build"
javac --release 17 -encoding UTF-8 -d "$here/build" "$upstream"/src/driftingdroids/model/*.java "$here"/src/*.java
cp -R "$upstream/src/resource" "$here/build/"
