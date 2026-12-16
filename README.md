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

## Adding it to your browser

The extension isn't published to browser stores yet, so load a local
build unpacked. Chromium browsers (Opera, Chrome, Edge, Brave) use
the MV3 build; Firefox uses the MV2 build.

### Opera

1. Build the extension:

   ```sh
   npm run build:chrome   # writes .output/chrome-mv3/
   ```

2. In Opera, go to `opera://extensions` (or Menu → Extensions → Manage extensions).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `chrome-mv3` folder inside
   `.output` — the folder containing `manifest.json`; select the folder
   itself, not a file inside it.
5. Keep that folder in place: Opera loads the extension from there on
   every start. To update, rebuild (step 1) and click **Reload** on the
   extension's card in `opera://extensions`. Unpacked extensions don't
   update automatically.
6. Open the extension's **Options** (from its card, or right-click its
   toolbar icon → Options) and set the Ollama server Base URL if Ollama
   isn't running at the default `http://localhost:11434` (see the Docker
   Compose section below to run one).

For a development loop, `npm run dev:chrome` rebuilds
`.output/chrome-mv3/` on every change — click **Reload** on the
extension's card after edits to pick them up in Opera.

### Chrome, Edge, Brave

Same MV3 build and **Load unpacked** flow: go to `chrome://extensions`
(`edge://extensions` / `brave://extensions`), enable **Developer mode**,
click **Load unpacked**, and select `.output/chrome-mv3`.

### Firefox

```sh
npm run build:firefox   # writes .output/firefox-mv2/
```

Go to `about:debugging#/runtime/this-firefox` → **Load Temporary
Add-on…** → select `.output/firefox-mv2/manifest.json`. Temporary
add-ons are removed when Firefox restarts; repeat after a restart or
rebuild.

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