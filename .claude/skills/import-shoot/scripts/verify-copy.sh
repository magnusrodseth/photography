#!/usr/bin/env bash
# verify-copy.sh <src-dir> <dest-dir>
# Verifies every file in src-dir has a byte-identical copy in dest-dir
# (or dest-dir/_Utkast). Exit 0 = all verified, 1 = mismatch, 2 = missing only.
set -u

SRC="${1:?usage: verify-copy.sh <src-dir> <dest-dir>}"
DEST="${2:?usage: verify-copy.sh <src-dir> <dest-dir>}"

ok=0 missing=0 mismatch=0

for f in "$SRC"/*; do
  [ -f "$f" ] || continue
  name=$(basename "$f")
  if [ -f "$DEST/$name" ]; then
    t="$DEST/$name"
  elif [ -f "$DEST/_Utkast/$name" ]; then
    t="$DEST/_Utkast/$name"
  else
    echo "MISSING: $name"
    missing=$((missing + 1))
    continue
  fi
  if [ "$(md5 -q "$f")" = "$(md5 -q "$t")" ]; then
    ok=$((ok + 1))
  else
    echo "MISMATCH: $name"
    mismatch=$((mismatch + 1))
  fi
done

echo "verified-identical:$ok missing:$missing mismatch:$mismatch"
[ "$mismatch" -gt 0 ] && exit 1
[ "$missing" -gt 0 ] && exit 2
exit 0
