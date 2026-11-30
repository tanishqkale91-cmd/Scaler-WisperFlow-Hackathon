#!/usr/bin/env bash
set -u

BASE_URL="${BASE_URL:-http://localhost:${WEB_PORT:-8080}}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
failures=0

pass() { printf 'PASS %s\n' "$1"; }
fail() { printf 'FAIL %s\n' "$1"; failures=$((failures + 1)); }

request() {
  local name="$1" path="$2" expected="$3" body_file="$4" header_file="$5"
  local code
  code="$(curl -sS -D "$header_file" -o "$body_file" -w '%{http_code}' "$BASE_URL$path" 2>/dev/null)" || code="000"
  [[ "$code" == "$expected" ]]
}

if request 'home' '/' '200' "$TMP_DIR/home" "$TMP_DIR/home.headers" && grep -q 'id="root"' "$TMP_DIR/home"; then
  pass 'GET / serves the application root'
else
  fail 'GET / serves the application root'
fi

if request 'deep route' '/negotiation/abc/review' '200' "$TMP_DIR/deep" "$TMP_DIR/deep.headers" && grep -q 'id="root"' "$TMP_DIR/deep"; then
  pass 'SPA deep route serves index.html'
else
  fail 'SPA deep route serves index.html'
fi

missing_code="$(curl -sS -o "$TMP_DIR/missing" -w '%{http_code}' "$BASE_URL/assets/does-not-exist.js" 2>/dev/null || true)"
if [[ "$missing_code" == '404' ]] && ! grep -q 'id="root"' "$TMP_DIR/missing"; then
  pass 'missing asset returns 404 rather than HTML'
else
  fail 'missing asset returns 404 rather than HTML'
fi

if request 'service worker' '/sw.js' '200' "$TMP_DIR/sw" "$TMP_DIR/sw.headers" \
  && grep -Eiq '^Content-Type:[[:space:]]*application/javascript' "$TMP_DIR/sw.headers" \
  && grep -Eiq '^Cache-Control:.*no-cache' "$TMP_DIR/sw.headers"; then
  pass '/sw.js has JavaScript type and no-cache'
else
  fail '/sw.js has JavaScript type and no-cache'
fi

if request 'manifest' '/manifest.webmanifest' '200' "$TMP_DIR/manifest" "$TMP_DIR/manifest.headers" \
  && grep -Eiq '^Content-Type:[[:space:]]*application/manifest\+json' "$TMP_DIR/manifest.headers"; then
  pass 'manifest has application/manifest+json type'
else
  fail 'manifest has application/manifest+json type'
fi

health_code="$(curl -sS -D "$TMP_DIR/health.headers" -o "$TMP_DIR/health" -w '%{http_code}' "$BASE_URL/api/health" 2>/dev/null || true)"
mode="$(grep -Eo '"mode"[[:space:]]*:[[:space:]]*"(demo|sarvam)"' "$TMP_DIR/health" 2>/dev/null | head -n 1 | sed -E 's/.*"(demo|sarvam)"/\1/' || true)"
if [[ "$health_code" == '200' ]] \
  && grep -Eq '"status"[[:space:]]*:[[:space:]]*"ok"' "$TMP_DIR/health" \
  && [[ "$mode" == 'demo' || "$mode" == 'sarvam' ]] \
  && ! grep -Eiq '"(api_?key|key|secret|token)"[[:space:]]*:' "$TMP_DIR/health"; then
  pass 'health response reports ok, mode, and no key-like fields'
  printf 'Detected AI mode: %s\n' "$mode"
else
  fail 'health response reports ok, mode, and no key-like fields'
fi

cat > "$TMP_DIR/known.json" <<'JSON'
{"messageId":"smoke-test","speaker":"buyer","text":"मैं 20 रुपये प्रति किलो देता हूँ।","sourceLanguageCode":"hi-IN","targetLanguageCode":"mr-IN","session":{"product":"onions","quantity":10,"unit":"kg","startingPrice":null},"recentMessages":[]}
JSON
known_code="$(curl -sS -H 'Content-Type: application/json' --data-binary "@$TMP_DIR/known.json" -o "$TMP_DIR/known" -w '%{http_code}' "$BASE_URL/api/analyze-message" 2>/dev/null || true)"
if [[ "$known_code" == '200' ]] && grep -Eq '"status"[[:space:]]*:[[:space:]]*"done"' "$TMP_DIR/known"; then
  if [[ "$mode" != 'demo' ]] || grep -Eq '"simulated"[[:space:]]*:[[:space:]]*true' "$TMP_DIR/known"; then
    pass 'known demo phrase returns a translation and simulated demo result'
  else
    fail 'known demo phrase returns a translation and simulated demo result'
  fi
else
  fail 'known demo phrase returns a translation and simulated demo result'
fi

cat > "$TMP_DIR/invalid.json" <<'JSON'
{"messageId":"smoke-test-invalid","speaker":"buyer","text":"Hello.","sourceLanguageCode":"xx-XX","targetLanguageCode":"mr-IN","session":{"product":"onions","quantity":10,"unit":"kg","startingPrice":null},"recentMessages":[]}
JSON
invalid_code="$(curl -sS -H 'Content-Type: application/json' --data-binary "@$TMP_DIR/invalid.json" -o "$TMP_DIR/invalid" -w '%{http_code}' "$BASE_URL/api/analyze-message" 2>/dev/null || true)"
if [[ "$invalid_code" =~ ^4[0-9][0-9]$ ]]; then
  pass 'invalid language code returns a 4xx validation error'
else
  fail 'invalid language code returns a 4xx validation error'
fi

api_root_code="$(curl -sS -D "$TMP_DIR/api.headers" -o "$TMP_DIR/api.body" -w '%{http_code}' "$BASE_URL/api/" 2>/dev/null || true)"
if [[ "$api_root_code" =~ ^[1-5][0-9][0-9]$ ]] \
  && ! grep -Eiq '^Cache-Control:.*public|^Cache-Control:.*max-age=([1-9][0-9]{3,})' "$TMP_DIR/api.headers"; then
  pass 'GET /api/ is not publicly or long-term cached'
else
  fail 'GET /api/ is not publicly or long-term cached'
fi

if (( failures > 0 )); then
  printf 'Smoke test failed: %d check(s).\n' "$failures"
  exit 1
fi
printf 'All smoke checks passed.\n'
