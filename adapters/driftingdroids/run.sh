#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
if [ ! -f "$here/build/RrbAdapter.class" ] ||
   [ -n "$(find "$here/src" -newer "$here/build/RrbAdapter.class" -print -quit)" ]; then
  sh "$here/build.sh" >&2
fi
exec java -Xmx2g -cp "$here/build" RrbAdapter
