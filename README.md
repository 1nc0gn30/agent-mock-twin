<div align="center">

# Agent Mock Twin `v2.8.0`

Offline API mock server and deterministic LLM/REST network twin for AI agents — `$0` token spend in CI/CD.

[![version](https://img.shields.io/badge/version-2.8.0-blue?style=flat-square)](package.json)
[![license](https://img.shields.io/badge/license-MIT-green?style=flat-square)](package.json)
[![python](https://img.shields.io/badge/python-3.10%2B-3776AB?style=flat-square)](server.py)
[![port](https://img.shields.io/badge/loopback-127.0.0.1%3A8097-lightgrey?style=flat-square)](server.py)

![Agent Mock Twin Hero Banner](public/assets/banner.png)

![Agent Mock Twin Hero Banner alternate](assets/hero-banner.svg)

| Default endpoint | Storage | Token cost | Dependencies |
| :--- | :--- | :--- | :--- |
| `http://127.0.0.1:8097` | SQLite WAL (`agent_mock.db`) | `$0.00` per replay | Zero pip packages |

</div>

- **Canonical URL**: [https://agent-mock-twin.nullai.tech/](https://agent-mock-twin.nullai.tech/)
- **Zoth Studio v2 Dossier**: [https://zoth.nullai.tech/tools/agent-mock-twin](https://zoth.nullai.tech/tools/agent-mock-twin)
- **Repository**: [https://github.com/1nc0gn30/agent-mock-twin](https://github.com/1nc0gn30/agent-mock-twin)
- **Default Loopback Endpoint**: `http://127.0.0.1:8097`

---

## 30-Second Quickstart

```bash
git clone https://github.com/1nc0gn30/agent-mock-twin.git
cd agent-mock-twin

# Start the offline mock twin and web dashboard on 127.0.0.1:8097
python3 server.py --host 127.0.0.1 --port 8097
# or via CLI shim:
./bin/agent-mock-twin serve --host 127.0.0.1 --port 8097 --latency 25 --jitter 15
```

Open `http://127.0.0.1:8097` (append `?theme=light`, `?theme=dark`, or `?embed=1` as needed).

```mermaid
flowchart LR
    A[HAR 1.2 / OpenAPI 3.0] --> B[HarParser / OpenAPIParser]
    B --> C[MockStorage\nSQLite WAL]
    C --> D[MockServer\n127.0.0.1:8097]
    D --> E[RequestMatcher\n exact / fuzzy / {param} / fallback ]
    E --> F[Agent SDK / CLI / MCP client]
    D --> G[Web UI + SSE /api/stream]
    D --> H[stdio MCP server\nagent-mock-twin mcp]
```

---

## What It Does

- **HAR 1.2 & OpenAPI 3.0 Ingestion (`HarParser`, `OpenAPIParser`)**: Converts captured network traces or OpenAPI 3.0 specs into indexed SQLite WAL mock routes with RFC 7230 CRLF header validation.
- **4-Tier Deterministic Request Matcher (`RequestMatcher`)**:
  1. **Tier 1 (`exact`)**: Method + Path + SHA-256 request body hash.
  2. **Tier 2 (`fuzzy`)**: Exact Method + Path with JSON key Jaccard & model similarity.
  3. **Tier 2b (`template`)**: Safe literal-segment OpenAPI `{param}` path-template matching (e.g., `/v1/users/{id}` matches `/v1/users/42`, zero arbitrary user regex — ReDoS-proof).
  4. **Tier 3 (`fallback`)**: Deterministic hash-derived synthetic responses for OpenAI, Anthropic, Ollama, and custom REST paths.
- **LLM Endpoint Coverage**: Replays `/v1/chat/completions`, `/v1/messages`, `/v1/embeddings`, and `/api/generate` plus any custom REST path (`/*`, including `/v1/users/{id}` templates).
- **Live Latency, Jitter & Chaos Controls**: Configure `base_latency_ms` (`0..10000`), `jitter_ms` (`0..5000`), `chaos_rate` (`0.0..1.0`), and `chaos_type` (`429_rate_limit`, `500_internal_error`, `503_service_unavailable`, `timeout_hang`) via `/api/config` or the web UI.
- **Loopback Security Hardening**: Strict `Origin` regex + port validation (`1..65535`), `Vary: Origin`, DNS rebinding `Host` guard, 2 MiB body cap (`413`), upload + emission CRLF header guards, and `Path.resolve().is_relative_to()` static containment.
- **Zero-Code Process Wrapper (`agent-mock-twin run`)**: Wraps child test commands with `OPENAI_BASE_URL`, `OPENAI_API_BASE`, and `ANTHROPIC_BASE_URL` pointed to `http://127.0.0.1:8097`.
- **Dual-Theme Telemetry Workstation**: Dashboard (`public/index.html`, served at `/` with zero `ACAO`) follows Google Material 3 tonal roles for its `light` / `dark` themes (`?theme=light|dark`, `?embed=1`), with a real-time SSE intercept stream (`/api/stream`) and a live terminal monitor (`agent-mock-twin-tui`).

---

## CLI & API

### ZothOS CLI, Live TUI & MCP Commands

```bash
# Inspect daemon health, version, and cumulative token/USD savings
agent-mock-twin --version
agent-mock-twin --status
agent-mock-twin --json
agent-mock-twin stats --port 8097 --json

# Import a HAR 1.2 archive or OpenAPI 3.0 JSON file into SQLite WAL storage
agent-mock-twin import path/to/agent-traffic.har

# Execute an agent test suite redirected to the local mock twin
agent-mock-twin run --port 8097 -- pytest tests/

# Launch live terminal monitor (queries :8097 with offline SQLite fallback)
agent-mock-twin-tui --once
agent-mock-twin-tui --json

# Launch 4-tool JSON-RPC 2.0 stdio MCP server (Model Context Protocol)
agent-mock-twin mcp --port 8097
```

| Command | Purpose |
| :--- | :--- |
| `agent-mock-twin --version` | Print `agent-mock-twin 2.8.0` |
| `agent-mock-twin --status [--json]` | Daemon status + token/USD savings |
| `agent-mock-twin serve --host 127.0.0.1 --port 8097 --latency 25 --jitter 15 --chaos 0.0 [--data FILE]` | Start server + dashboard (npm `start`/`serve` run `python3 server.py --port 8097`) |
| `agent-mock-twin import FILE [--db agent_mock.db]` | Ingest HAR 1.2 / OpenAPI 3.0 into SQLite WAL |
| `agent-mock-twin stats|status --port 8097 [--json]` | Telemetry from daemon or SQLite fallback |
| `agent-mock-twin run --port 8097 -- <cmd>` | Run `<cmd>` with LLM base URLs pointed at the twin |
| `agent-mock-twin mcp --port 8097` | Model Context Protocol stdio server (4 tools) |
| `agent-mock-twin-tui --once [--json]` | One-shot terminal monitor; omit `--once` for live view |

### MCP Tools (`agent-mock-twin mcp`, Model Context Protocol over stdio, JSON-RPC 2.0)

| Tool Name | Purpose |
| :--- | :--- |
| `mock_replay_query` | Execute a mock replay query (`method`, `path`, `body`) against `:8097` or local SQLite |
| `mock_list_routes` | List indexed mock routes (optional `provider` filter & `limit`) |
| `mock_import_spec` | Ingest HAR 1.2, OpenAPI 3.0, or route list (`spec` JSON or `file_path`) |
| `mock_get_stats` | Fetch live daemon or SQLite telemetry (`total_hits`, `total_tokens_saved`, `total_usd_saved`, `routes_count`) |

### REST API Reference

Control-plane routes enforce loopback `Host` validation and strict local `Origin` CSRF checks (`127.0.0.1`, `localhost`, `[::1]`, `https://zoth.nullai.tech`, or non-browser CLI/SDK clients). Unknown `/api/*` paths return JSON `404` without polluting `mock_hits`.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Dual-theme Web Dashboard (`public/index.html`, zero `ACAO`) |
| `GET` | `/health`, `/api/health`, `/status` | Service health, `version: "2.8.0"`, `routes_count`, `total_hits`, `saved_dollars` |
| `GET` | `/api/stats` | Detailed hit counters, saved tokens, USD saved, providers, match-tier breakdown |
| `GET` | `/api/routes` | List active mock routes stored in SQLite WAL |
| `GET` | `/api/hits?limit=50` | Recent intercepted hits (`limit` strictly integer, clamped `1..500`) |
| `GET` | `/api/config` | Current latency, jitter, chaos rate, and chaos type |
| `GET` | `/api/stream` | Real-time Server-Sent Events (SSE) intercept stream |
| `POST` | `/api/upload` | Ingest HAR 1.2, OpenAPI 3.0, or route list (with CRLF header validation, 2 MiB cap) |
| `POST` | `/api/config` | Update `base_latency_ms` (`0..10000`), `jitter_ms` (`0..5000`), `chaos_rate` (`0..1`), `chaos_type` |
| `POST` | `/api/test` | Execute a live playground replay and broadcast hit over SSE |
| `POST` | `/api/clear` | Clear all stored routes and hits |
| `ANY` | `/v1/chat/completions`, `/v1/messages`, `/v1/users/{id}`, `/*` | Deterministic mock replay endpoints |

---

## Testing & Verification

```bash
PYTHONPATH=src python3 -m pytest -q tests
agent-mock-twin --version
agent-mock-twin-tui --once
```

---

<details>
<summary>Repository tree</summary>

```text
agent-mock-twin/
├── assets/hero-banner.svg        # hero banner art (also public/assets/banner.png)
├── banner.png                    # social / banner source
├── bin/
│   ├── agent-mock                # ZothOS/host shim (python3 -m agent_mock_twin.cli)
│   ├── agent-mock-twin -> agent-mock
│   └── agent-mock-twin-tui       # live terminal monitor (:8097 + SQLite fallback)
├── electron/main.cjs             # desktop shell entry
├── package.json                  # scripts: start, serve (server.py :8097), test (pytest)
├── prompts/motion_graphics_showreel.md
├── public/
│   ├── index.html                # dual-theme dashboard (?theme=light|dark, ?embed=1)
│   ├── assets/banner.png, banner.svg, icon.png
│   ├── mock_engine.js, snapshot_share.js, sovereign_tutorial.js
│   └── robots.txt, sitemap.xml, wave.css, wave-states.css
├── scripts/verify_ui.py
├── server.py                     # production daemon (--host 127.0.0.1 --port 8097)
├── src/agent_mock_twin/
│   ├── cli.py                    # serve/import/stats/status/mcp/run
│   ├── mcp_server.py             # 4-tool Model Context Protocol stdio server
│   ├── mock_server.py            # MockServer + RequestMatcher (exact/fuzzy/template/fallback)
│   ├── parser.py                 # HarParser / OpenAPIParser
│   └── storage.py                # SQLite WAL storage (agent_mock.db)
└── tests/                        # pytest suite (bind host, matcher, origin guard, MCP, snapshot, traversal)
```

</details>

---

## Support & License

100% free, open-access, and unlocked by default under the MIT License (zero paywalls or blur locks).

- ☕ **Buy Us a Coffee (Stripe)**: [https://buy.stripe.com/3cIfZg27PdKo2D64Ocfw40X](https://buy.stripe.com/3cIfZg27PdKo2D64Ocfw40X)
- ◎ **Solana Tip Address**: `GG2eQbVh8ut1BK6j1A2tz7pSySdLpD38BgyEhGcxdXoK` (`solana:GG2eQbVh8ut1BK6j1A2tz7pSySdLpD38BgyEhGcxdXoK`)
- Engineered by **Neal Frazier Tech** (`@1nc0gn30`) • **NullAI Platform** ([https://nullai.tech](https://nullai.tech))
