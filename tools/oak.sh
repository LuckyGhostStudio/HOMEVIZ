#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
node tools/oak.mjs
g++ -std=c++17 -O3 -fopenmp tools/oak.cpp -l:libembree4.so.4 -o .generated/oak
OMP_NUM_THREADS=${OMP_NUM_THREADS:-4} .generated/oak "${1:-192}" < .generated/oak.bin > .generated/oak.ppm
convert .generated/oak.ppm -define webp:lossless=true src/assets/oak-light.webp
