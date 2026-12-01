# Worldcast — Scenario Workflow Lab

A JavaScript integration project by **Cheng Wui Sum (Wilson Cheng)** connecting an event feed, asynchronous simulation jobs, structured reports and watch-signal notifications.

**Scope:** a working local software demonstration. The bundled event and simulation services are scripted fixtures. This is not a validated prediction service or a production integration with WorldMonitor or MiroFish.

## Run locally

Install **Node.js 22 or newer** and npm, then:

```bash
git clone https://github.com/wilson-cheng1110/Worldcast
cd Worldcast
npm ci
npm run quickstart
```

Open **http://127.0.0.1:3333** after the `READY` message. No credentials, model downloads, environment file, or manually created storage directories are required. All four servers bind to loopback: UI `3333`, bridge `4000`, mock feed `5173`, mock simulation `5001`. These ports must be free; override them with `UI_PORT`, `BRIDGE_PORT`, `WM_PORT` and `MF_PORT` if needed. `WATCHLIST_PATH` can select a separate local store. Ctrl-C shuts down the quickstart's child services.

1. Choose **Run scenario** on an example event.
2. Watch job progress and inspect the report and watch signals.
3. Choose **Inject demo match** beside a watch signal.
4. See the in-app notification and the updated **Signal history**.

Signals persist in ignored `bridge/data/watchlist.json`; stop the server and delete that file to reset the local demo. Reports are session-local. Offline follow-ups reuse the scripted fixture and do not reason about the entered question.

## Optional local Ollama

Install and start Ollama separately, with a suitable text model already available. To summarize the fixture report with local inference:

```bash
WORLDCAST_MODE=ollama LLM_MODEL_NAME=qwen2.5:7b-instruct npm run quickstart
```

PowerShell equivalent:

```powershell
$env:WORLDCAST_MODE='ollama'
$env:LLM_MODEL_NAME='qwen2.5:7b-instruct'
npm run quickstart
```

The default Ollama endpoint is `http://127.0.0.1:11434/v1`; `LLM_BASE_URL` may point to another loopback endpoint. Remote providers and HTTP redirects are rejected. A missing or malformed model response appears as a failed job rather than an empty successful report. Model calls have a two-minute timeout. This mode still uses mock feed and simulation services.

Offline mode is the default: deterministic sentence extraction and exact-text matching, explicitly labelled in the dashboard. A synthetic match tests routing, not whether a prediction became true.

## Validation

```bash
npm test
npm run test:integration
```

The integration runner always starts and stops an isolated offline quickstart using freshly allocated loopback ports and a temporary watchlist. It never reuses the visible demo or writes to its history. Temporary fixture data is removed after the run. They require nonempty signals and cover the HTTP/WebSocket job loop, matching notification, mock job lifecycle, local proxy, invalid requests, origin restrictions and static-file confinement. They do not contact real upstreams.

Verified on Node.js 24: **16 unit checks and 12 integration checks**, no skips. `npm audit` reported zero vulnerabilities. An isolated local `qwen2.5:7b-instruct` smoke completed the full bridge job → fixture report → three watch signals → model matcher → WebSocket confirmation loop. This checks inference plumbing, not factual or predictive quality.

## Architecture and limitations

- `bridge/`: job orchestration, structured summaries, persistent watch signals and WebSocket notifications.
- `ui/`: responsive, keyboard-accessible feed, report, history and scope explanation.
- `test/`: local fixtures and regression checks.
- `scripts/quickstart.mjs`: readiness checks, same-origin API proxy and process lifecycle.

Real WorldMonitor and MiroFish contracts and the full upstream simulation lifecycle remain unverified. The legacy Docker Compose file is an integration sketch, not a supported deployment path. See [ROADMAP.md](ROADMAP.md).

## Attribution and licence

Built around the ideas and integration targets of [WorldMonitor](https://github.com/koala73/worldmonitor) and [MiroFish](https://github.com/666ghj/MiroFish), independent upstream projects not authored here. See [LICENSE](LICENSE) and respect upstream terms.

[GitHub](https://github.com/wilson-cheng1110) · [LinkedIn](https://www.linkedin.com/in/wui-sum-cheng/)
