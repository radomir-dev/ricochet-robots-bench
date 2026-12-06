#!/bin/sh
set -eu
cd "$(dirname "$0")"

PIN=b571f46d35e04f1582acd0043661cd2fca7b260e
if [ ! -f vendor/Ricochet/ricochet.c ]; then
	git clone -q https://github.com/fogleman/Ricochet vendor/Ricochet
	git -C vendor/Ricochet checkout -q "$PIN"
fi

mkdir -p bin
cc -O2 -std=gnu99 -o bin/fogleman adapter.c
