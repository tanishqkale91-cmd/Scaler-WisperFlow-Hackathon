#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
declare -A TOTALS=()
TOTAL=0

count_file() {
  local category="$1" file="$2" lines
  lines="$(awk '
    {
      line = $0
      sub(/^[[:space:]]+/, "", line)
      sub(/[[:space:]]+$/, "", line)
      if (line == "" || line ~ /^\/\// || line ~ /^#/ || line ~ /^\*/ || line ~ /^<!--/ || line ~ /^--/) next
      count++
    }
    END { print count + 0 }
  ' "$file")"
  TOTALS["$category"]=$(( ${TOTALS["$category"]:-0} + lines ))
  TOTAL=$((TOTAL + lines))
}

while IFS= read -r -d '' file; do
  case "$file" in
    *.ts|*.tsx|*.js) count_file 'TypeScript/JavaScript' "$file" ;;
    *.css) count_file 'CSS' "$file" ;;
    *.py) count_file 'Python' "$file" ;;
    *.sh) count_file 'Shell' "$file" ;;
    */Dockerfile|*/nginx.conf|*/docker-compose.yml) count_file 'Docker/nginx/Compose' "$file" ;;
  esac
done < <(find "$ROOT" \
  -type d \( -name .git -o -name node_modules -o -name dist -o -name .venv -o -name __pycache__ -o -name prompts \) -prune -o \
  -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.js' -o -name '*.css' -o -name '*.py' -o -name '*.sh' -o -name Dockerfile -o -name nginx.conf -o -name docker-compose.yml \) -print0)

for category in 'TypeScript/JavaScript' 'CSS' 'Python' 'Shell' 'Docker/nginx/Compose'; do
  printf '%-24s %d\n' "$category" "${TOTALS[$category]:-0}"
done
printf '%-24s %d\n' 'Total' "$TOTAL"
