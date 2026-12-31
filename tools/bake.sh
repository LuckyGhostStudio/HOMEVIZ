#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
node tools/export.mjs
g++ -O3 -fopenmp -std=c++17 tools/daylight.cpp -o .generated/daylight
OMP_NUM_THREADS=${OMP_NUM_THREADS:-4} .generated/daylight "${1:-128}" < .generated/geometry.txt > .generated/atlas.ppm
convert .generated/atlas.ppm -quality 96 src/assets/daylight.webp
