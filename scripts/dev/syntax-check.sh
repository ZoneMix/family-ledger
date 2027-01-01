#!/usr/bin/env bash
# syntax-check: node --check on every JavaScript file of the project, without an install.
# The pre-push hook and CI run it as `npm run lint:syntax`.
set -euo pipefail

cd "$(dirname "$0")/../.."
count=0
while IFS= read -r file; do
  node --check "$file"
  count=$((count + 1))
done < <(find server.js src public demo scripts test -type f \( -name '*.js' -o -name '*.mjs' \))
[ "$count" -gt 0 ]
echo "syntax-check: $count files ok"
