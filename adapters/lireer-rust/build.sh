#!/bin/sh
set -eu
cd "$(dirname "$0")"

PIN=f67f810e4825b2bd101744c649d7db63997ba623
if [ ! -d vendor/ricochet-robot-solver ]; then
	git clone -q https://github.com/Lireer/ricochet-robot-solver vendor/ricochet-robot-solver
	git -C vendor/ricochet-robot-solver checkout -q "$PIN"
fi

cargo build --release --quiet
