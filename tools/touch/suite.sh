#!/bin/bash
# The thumb suite on one page: all 12 lessons, ten foods and every trick by real touch, three browsers at a time.
# bash tools/touch/suite.sh [page inside the project folder] [tag]   -> tools/touch/out/suite-<tag>.txt, totals at the end
P=${1:-index.html}; T=${2:-now}; cd "$(dirname "$0")"; mkdir -p out; X=$(mktemp -d); export X
{ for p in iphoneP smallL; do
    echo "$p-1-lessons-a|lessons.js $p $P 1 ab 0 6"; echo "$p-1-lessons-b|lessons.js $p $P 1 ab 6 12"
    echo "$p-2-foods-a|foods.js $p $P $T egg,onion,shrimp,steak,rice 3 5"; echo "$p-2-foods-b|foods.js $p $P $T noodles,gyoza,scallop,zucchini,lobster 3 5"
  done; echo "iphoneP-3-tricks|tricks.js iphoneP $P $T all 3 1"; } |
  xargs -d '\n' -P 3 -I{} bash -c 'n=${1%%|*}; nice timeout 400 node ${1#*|} > "$X/$n" 2>&1 || echo "FAILED $n" >> "$X/$n"' _ {}
{ for f in "$X"/*; do echo "## $(basename "$f")"; cut -c1-300 "$f"; done
  for p in iphoneP smallL; do cat "$X/$p"-2-foods-* | grep -oE 'steps [0-9]+/[0-9]+' | tr '/' ' ' | awk -v p=$p '{a += $2; b += $3} END {printf "%s: %d of %d food steps, %.1f %%\n", p, a, b, b ? 100 * a / b : 0}'; done
  grep -h "ALL TRICK STEPS" "$X"/*; grep -h "FAILED" "$X"/* || echo "every part ended normally"; } > out/suite-$T.txt
rm -r "$X"; tail -4 out/suite-$T.txt
