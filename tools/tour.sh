#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
mkdir -p .generated public/tour
export OMP_NUM_THREADS=${OMP_NUM_THREADS:-4}
g++ -std=c++17 -O3 -ffast-math -fopenmp tools/tour.cpp -l:libembree4.so.4 -o .generated/tour
for name in city grey_plaster_02 rough_linen laminate_floor_02 white_oak_veneer; do
 convert "src/assets/$name.webp" -depth 8 ".generated/$name.ppm"
done
for scheme in minimal oak; do
 node tools/tour.mjs "$scheme"
 convert "src/assets/$scheme-light.webp" -depth 8 ".generated/$scheme.ppm"
 for id in 2 13 14 3 11 4 5 6 9 10 12 1 8 0 7; do
   name="$scheme-$id"
   echo "$(date +%T) $name"
   width=4096
   if [[ $scheme == minimal && $id =~ ^(2|3|13|14)$ ]];then width=8192;fi
   .generated/tour "$scheme" "$id" "$width" > ".generated/$name.ppm"
   if [[ $width == 8192 ]]; then
      convert ".generated/$name.ppm" -quality 90 "public/tour/$name-hd.webp"
   fi
   convert ".generated/$name.ppm" -resize 4096x -quality 89 "public/tour/$name.webp"
 done
done
