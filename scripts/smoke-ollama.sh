#!/usr/bin/env bash
# Smoke-test a real Ollama server the same way OllamaProvider uses it:
#   GET  /api/tags        (health check + model list)
#   POST /api/generate    (grammar check, JSON mode)
#   POST /api/generate    (rewrite)
#
# Works against the Docker Compose Ollama (default) or any other server:
#   docker compose up -d && ./scripts/smoke-ollama.sh
#   OLLAMA_BASE_URL=http://localhost:11435 OLLAMA_MODEL=mistral ./scripts/smoke-ollama.sh
#
# Assertions are about response *shape*, not LLM output content — a real
# model's wording varies run to run. Requires curl; uses python3 for JSON
# parsing when available, with a grep fallback.

set -euo pipefail

BASE_URL="${OLLAMA_BASE_URL:-http://localhost:11434}"
MODEL="${OLLAMA_MODEL:-llama3.2}"

fail() { echo "FAIL: $*" >&2; exit 1; }
pass() { echo "PASS: $*"; }

command -v curl >/dev/null 2>&1 || fail "curl is required but not found"

# --- 1. Wait for /api/tags (server may still be starting) -------------------
TAGS=""
for _ in $(seq 1 30); do
  if TAGS=$(curl -s -m 3 "$BASE_URL/api/tags" 2>/dev/null) && [ -n "$TAGS" ]; then
    break
  fi
  TAGS=""
  sleep 1
done
[ -n "$TAGS" ] || fail "Ollama not reachable at $BASE_URL/api/tags after 30s — is it running? (docker compose up -d)"
pass "GET /api/tags reachable at $BASE_URL"

# --- 2. Model present in list ----------------------------------------------
if command -v python3 >/dev/null 2>&1; then
  printf '%s' "$TAGS" | MODEL="$MODEL" python3 -c '
import json, os, sys
model = os.environ["MODEL"]
data = json.load(sys.stdin)
names = [m.get("name", "") for m in data.get("models", [])]
ok = any(n == model or n.startswith(model + ":") for n in names)
print("models:", ", ".join(names) or "(none)")
sys.exit(0 if ok else 1)
' || fail "model '$MODEL' not in /api/tags — pull it first (docker compose up -d, or: ollama pull $MODEL)"
else
  printf '%s' "$TAGS" | grep -q "$MODEL" || fail "model '$MODEL' not found in /api/tags output: $TAGS"
fi
pass "model '$MODEL' available"

# --- 3. Grammar check (JSON mode, same shape OllamaProvider sends) ----------
GRAMMAR_PAYLOAD=$(cat <<EOF
{
  "model": "$MODEL",
  "prompt": "Text to check:\\n\\"I will recieve the email.\\"",
  "system": "You are a strict, precise grammar and spelling checker. Return ONLY a valid JSON object matching this schema: {\\"suggestions\\": [{\\"category\\": \\"grammar\\", \\"explanation\\": \\"...\\", \\"original\\": {\\"text\\": \\"...\\"}, \\"suggested\\": {\\"text\\": \\"...\\"}}]}. If no errors are found, return: { \\"suggestions\\": [] }",
  "stream": false,
  "format": "json"
}
EOF
)

GRAMMAR_RESPONSE=$(curl -s -m 120 -X POST "$BASE_URL/api/generate" \
  -H 'Content-Type: application/json' -d "$GRAMMAR_PAYLOAD") \
  || fail "POST /api/generate (grammar) failed"

if command -v python3 >/dev/null 2>&1; then
  printf '%s' "$GRAMMAR_RESPONSE" | python3 -c '
import json, sys
outer = json.load(sys.stdin)
inner = json.loads(outer.get("response", "{}"))
suggestions = inner.get("suggestions")
assert isinstance(suggestions, list), "missing suggestions list"
print(f"suggestions: {len(suggestions)}")
for s in suggestions[:3]:
    print("  %r -> %r" % ((s.get("original") or {}).get("text"), (s.get("suggested") or {}).get("text")))
' || fail "grammar response was not {suggestions: [...]} JSON: $GRAMMAR_RESPONSE"
else
  printf '%s' "$GRAMMAR_RESPONSE" | grep -q 'suggestions' \
    || fail "grammar response contains no 'suggestions': $GRAMMAR_RESPONSE"
fi
pass "POST /api/generate grammar check returned parseable suggestions JSON"

# --- 4. Rewrite --------------------------------------------------------------
REWRITE_PAYLOAD=$(cat <<EOF
{
  "model": "$MODEL",
  "prompt": "Text to rewrite:\\nhey whats up with the project",
  "system": "You are an expert AI editor. Rewrite the text to sound polished, professional, and formal. Output ONLY the final revised text.",
  "stream": false
}
EOF
)

REWRITE_RESPONSE=$(curl -s -m 120 -X POST "$BASE_URL/api/generate" \
  -H 'Content-Type: application/json' -d "$REWRITE_PAYLOAD") \
  || fail "POST /api/generate (rewrite) failed"

if command -v python3 >/dev/null 2>&1; then
  printf '%s' "$REWRITE_RESPONSE" | python3 -c '
import json, sys
outer = json.load(sys.stdin)
text = (outer.get("response") or "").strip()
assert text, "empty response"
print(f"rewrite: {text!r}")
' || fail "rewrite response had no non-empty 'response' field: $REWRITE_RESPONSE"
else
  printf '%s' "$REWRITE_RESPONSE" | grep -Eq '"response":"[^"]' \
    || fail "rewrite response had no non-empty 'response' field: $REWRITE_RESPONSE"
fi
pass "POST /api/generate rewrite returned non-empty text"

echo
echo "All smoke checks passed against $BASE_URL (model: $MODEL)."
echo "Next: npm run dev:chrome  (extension default Ollama URL is http://localhost:11434)"
