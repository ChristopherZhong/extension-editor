# extension-editor

Local LLM browser extension (WXT + TypeScript + Lit) providing
Grammarly-style writing assistance via a local Ollama server.
See `REQUIREMENTS.md` for the specification.

## Developing

```sh
npm ci
npm run dev:chrome     # or dev:firefox
npm run compile        # typecheck
npm test               # unit tests (fetch mocked; *.test.ts sits beside the code)
```

## Real smoke testing with Docker Compose

To test against a real Ollama + model without installing Ollama on
the host, use the Compose setup (the extension still runs in your
host browser and reaches Ollama via the published `localhost:11434`):

```sh
docker compose up -d               # Ollama server + one-shot model pull
docker compose logs -f ollama-pull # wait for the llama3.2 download (first run ~2 GB)
./scripts/smoke-ollama.sh          # REAL API checks: /api/tags, grammar, rewrite
npm run dev:chrome                 # extension in Chrome against real Ollama
```

Notes:

- The host port comes from `OLLAMA_PORT` (default `11434`, container port
  unchanged): `OLLAMA_PORT=11435 docker compose up -d`. If you change it,
  also point the smoke script (`OLLAMA_BASE_URL=http://localhost:11435
  ./scripts/smoke-ollama.sh`) and the extension's Options Base URL at it.
- `docker compose up -d ollama` starts just the server (skips the pull).
- Models persist in the `ollama-data` volume; `docker compose down -v`
  deletes them.
- The smoke script checks response *shape* (a real model's exact wording
  varies); it accepts `OLLAMA_BASE_URL` / `OLLAMA_MODEL` overrides.
- CPU-only by default; GPU passthrough is not configured.