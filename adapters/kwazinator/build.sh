#!/bin/sh
set -eu
cd "$(dirname "$0")"

PIN=08c987aced3bb5ded9e5657b1d02f63362c82bba
if [ ! -f vendor/RobotSolver/ricochet.c ]; then
	git clone -q https://github.com/Kwazinator/RobotSolver vendor/RobotSolver
	git -C vendor/RobotSolver checkout -q "$PIN"
fi

mkdir -p bin
cc -O2 -std=gnu99 -o bin/kwazinator adapter.c
