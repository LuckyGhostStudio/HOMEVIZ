#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
scheme=${2:-oak}
node tools/oak.mjs "$scheme"
g++ -std=c++17 -O3 -fopenmp tools/oak.cpp -l:libembree4.so.4 -o .generated/oak
OMP_NUM_THREADS=${OMP_NUM_THREADS:-4} .generated/oak "${1:-192}" "$scheme" < ".generated/$scheme.bin" > ".generated/$scheme.ppm"
convert ".generated/$scheme.ppm" -define webp:lossless=true "src/assets/$scheme-light.webp"
