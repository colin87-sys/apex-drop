#!/usr/bin/env bash
# Refresh the combined build: fetch every branch in BRANCHES.txt and merge it again (git skips what is already in).
# Stops at the first conflict so it can be resolved by hand, then run this again.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
list=tools/integration/BRANCHES.txt
while read -r first second _; do
  [[ -z "$first" || "$first" == \#* ]] && continue
  if [[ "$first" == base ]]; then ref="$second"; elif [[ "$first" == pick ]]; then
    if git merge-base --is-ancestor "$second" HEAD 2>/dev/null || git log --format=%B HEAD | grep -q "cherry picked from commit $second"; then continue; fi
    echo "== cherry-pick $second"; git cherry-pick -x "$second"; continue
  else ref="$first"; fi
  echo "== $ref"; git fetch -q origin "$ref"; git merge --no-edit "origin/$ref"
done < "$list"
echo "Merged. Next: (cd prototypes/junkyard && npm test) then node prototypes/junkyard/tools/combined-build.mjs"
