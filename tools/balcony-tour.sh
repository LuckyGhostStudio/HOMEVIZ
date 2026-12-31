#!/bin/bash
# Alternate 4K stations use the same tripod, lens and light solve.
set -eu
cd "$(dirname "$0")/.."
export OMP_NUM_THREADS=${OMP_NUM_THREADS:-3}
for scheme in minimal oak;do
 mode=open
 if [ "$scheme" = oak ];then mode=glazed;fi
 node tools/tour.mjs "$scheme" "$mode"
 for id in 2 3 13 14;do
   .generated/tour "$scheme" "$id" 4096 > ".generated/$scheme-$id-alt.ppm"
   convert ".generated/$scheme-$id-alt.ppm" -quality 89 "public/tour/$scheme-$id-alt.webp"
 done
done
