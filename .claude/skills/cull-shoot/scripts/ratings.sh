#!/usr/bin/env bash
# ratings.sh <shoot-dir>
# Prints per-frame rating and edit status from RapidRAW .rrdata sidecars.
# Output: <frame>\t<rating>\t<edited|clean>
set -u

DIR="${1:?usage: ratings.sh <shoot-dir>}"

for f in "$DIR"/*.rrdata; do
  [ -f "$f" ] || continue
  base=$(basename "$f" .rrdata)
  rating=$(jq -r '.rating // 0' "$f" 2>/dev/null)
  edited=$(jq -r 'if ((.adjustments.masks | length) > 0) or (.adjustments.crop != null) then "edited" else "clean" end' "$f" 2>/dev/null)
  printf '%s\t%s\t%s\n' "$base" "$rating" "$edited"
done
