# DataShadow

**Zero-Trust Personal Data Architecture** · **SNH-WD-03** · Web Development

> **Your information. On your side.**

DataShadow is a browser-first privacy workspace. It classifies sensitive fields, chooses local or remote execution, sends only approved derived parameters, and reconstructs hybrid results in the browser. Financial analytics is the demonstration use case; the execution and minimization architecture is reusable across domains.

**Repository:** [Sona30k/DataShadow](https://github.com/Sona30k/DataShadow) · **Demo:** local-only (`http://127.0.0.1:5173/`)

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=20232a)](https://react.dev/) [![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=fff)](https://www.typescriptlang.org/) [![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=fff)](https://fastapi.tiangolo.com/)

## Contents

- [Why DataShadow](#why-datashadow)
- [Architecture](#architecture)
- [Implemented features](#implemented-features)
- [How the hybrid flow works](#how-the-hybrid-flow-works)
- [Supported computations](#supported-computations)
- [Technology](#technology)
- [Run locally](#run-locally)
- [API](#api)
- [Privacy and offline model](#privacy-and-offline-model)
- [Testing](#testing)
- [Hackathon mapping](#hackathon-mapping)
- [Limitations](#limitations)

## Why DataShadow

Traditional applications often send personal data to a server because centralized processing is the default. DataShadow challenges that default: sensitive computation stays in the browser where possible, and a server receives only the minimum representation required.

> Most applications focus on protecting personal data after collecting it. DataShadow focuses on avoiding unnecessary data collection in the first place.

The architecture identifies sensitive fields, classifies computation, selects a route, transforms data before transmission, continues local work under restricted connectivity, and reconstructs server-backed results locally.

## Architecture

```mermaid
flowchart LR
  U[User input] --> C[Sensitive-data classifier]
  C --> R[Task registry]
  R --> D[Automatic decision engine]
  subgraph B[Private browser]
    D --> L[Local computation engine]
    L --> W[Web Worker / main-thread fallback]
    W --> LR[Local result]
    D --> M[Data minimization + transformation]
    M --> A[Exact-payload approval]
    A --> G[Transmission Guard]
    LR --> X[Browser-side reconstruction]
    G -->|permitted payload| S
    S --> RR[Remote result]
    RR --> X
    X --> I[Personalized insights]
    K[Connectivity manager + Service Worker cache] -.-> D
    E[Encrypted IndexedDB workspace] -.-> U
    N[Network Activity + Privacy Audit] -.-> G
  end
  subgraph S[FastAPI backend]
    V[Strict Pydantic request validation]
    T[Server-owned synthetic reference dataset]
    V --> T
  end
```

The browser owns profile data, local calculations, approvals and reconstruction. The backend exposes health and guarded synthetic benchmark routes; it does not receive the full profile.

## Implemented features

- **Classification:** field-name and pattern rules, five sensitivity categories, masking and an interactive playground.
- **Local computation:** six financial tasks in a Web Worker with a main-thread fallback and input validation.
- **Remote computation:** six guarded benchmark tasks backed by synthetic server-owned datasets and strict schemas.
- **Automatic execution:** `LOCAL`, `REMOTE`, `BLOCKED` and `UNAVAILABLE` decisions, hybrid plans, explainable traces and a simulator.
- **Minimization:** income bands, age groups, occupation groups, local ratios, excluded fields, lineage and payload-size comparison.
- **Transmission Guard:** default-deny request contracts, exact-payload approval, stale-approval invalidation and blocked unauthorized payloads.
- **Offline and storage:** versioned Service Worker assets, connectivity detection, deferred metadata-only tasks, optional encrypted IndexedDB workspace and Web Crypto encryption.
- **Insights and audit:** local result reconstruction, personalized comparisons, request monitoring, session counters, filters and sanitized JSON export.

## How the hybrid flow works

With the synthetic profile **income 5,000 CU** and **expenses 2,800 CU**, the browser calculates **savings 2,200 CU** and **savings rate 44%** locally. For an income-band comparison it derives `4000_6000`, excludes exact income, expenses, identifiers and local results, then requires approval before the guard permits this request:

```json
{
  "task_id": "income_band_benchmark",
  "parameters": { "income_band": "4000_6000" }
}
```

The backend returns synthetic reference statistics. The browser combines them with the local result and renders the personalized comparison.

## Supported computations

| Route | Tasks | Purpose |
|---|---|---|
| Local browser | Monthly Savings, Savings Rate, Expense Ratio, Annual Income Projection, Annual Savings Projection, Financial Summary | Personal financial calculations; Worker or main thread |
| Remote backend | Savings, Expense, Occupation, Regional, Income Band and Age Group Benchmark | Synthetic reference statistics; approved minimized parameters |
| Hybrid browser | Personalized Savings/Expense Benchmark, Income Band Financial Comparison, Age Group Financial Comparison | Combine local result and remote reference in the browser |

## Technology

| Area | Actual technologies |
|---|---|
| Frontend | React 19, TypeScript 5.9, Vite 7, CSS, `lucide-react` |
| Backend | Python, FastAPI, Pydantic, Uvicorn |
| Browser platform | Web Workers, Service Worker, Cache API, IndexedDB, Web Crypto API |
| Quality | Vitest + Testing Library, ESLint, TypeScript, Pytest/httpx, Ruff |

## Run locally

Prerequisites: Node.js 20.19+ or 22.12+, Python 3.10+, and two terminals.

```sh
git clone https://github.com/Sona30k/DataShadow.git
cd DataShadow
npm ci --prefix frontend
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements-dev.txt
```

Terminal 1 (API):

```sh
cd backend
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Terminal 2 (frontend):

```sh
cd frontend
npm run dev -- --port 5173 --strictPort
```

Open `http://127.0.0.1:5173/`. Health: `http://127.0.0.1:8000/api/health`.

Production/offline preview:

```sh
cd frontend
npm run build
npm run preview
```

Load the app once online so the Service Worker caches public assets, then use Chrome DevTools Network → Offline and reload. Local tasks remain available; remote tasks require connectivity and fresh approval after recovery.

## Configuration

| Variable | File | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `frontend/.env` | API base URL; defaults to `http://127.0.0.1:8000` |
| `FRONTEND_ORIGINS` | `backend/.env` | Comma-separated CORS origins; defaults to localhost and `127.0.0.1` on port 5173 |

Copy the provided `.env.example` files only when overriding defaults. No secrets are required.

## API

Interactive OpenAPI docs are disabled in the current app. The implemented routes are:

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Returns `{ "status": "ok", "service": "datashadow-api" }` |
| `GET` | `/api/computations/remote/tasks` | Lists the six remote task contracts and synthetic dataset metadata |
| `POST` | `/api/computations/remote/execute` | Executes one registered benchmark task |

Example request:

```sh
curl -X POST http://127.0.0.1:8000/api/computations/remote/execute \
  -H 'Content-Type: application/json' \
  -d '{"task_id":"income_band_benchmark","parameters":{"income_band":"4000_6000"}}'
```

Pydantic discriminated schemas reject unknown task IDs, extra fields and invalid parameter values. Validation errors do not echo submitted data.

## Privacy and offline model

Profile values, local results, approvals, passphrases and reconstruction stay in the browser unless the user explicitly saves an encrypted workspace. Only task-specific derived parameters may cross the API boundary. The Transmission Guard is application-level enforcement, not a browser-wide firewall; it cannot defend against malicious extensions, scripts or compromised devices. Derived categories can still reveal information.

The Service Worker caches versioned public application assets, never API responses or workspace data. Offline use requires one successful online cache installation. Deferred remote work stores metadata and requires fresh review; sensitive requests are not automatically replayed.

## Testing

Previously recorded verification (not rerun for this README-only change): **226 frontend tests** across 19 files and **22 backend tests**; TypeScript, ESLint, Ruff, production build, minimized POST, browser reconstruction, audit, mobile and offline smoke checks passed.

```sh
cd frontend && npm test && npm run typecheck && npm run lint && npm run build
cd ../backend && PYTHONPATH=. .venv/bin/pytest -q tests && .venv/bin/ruff check .
```

## Hackathon mapping

| Challenge requirement | Implementation | Evidence |
|---|---|---|
| Identify and classify sensitive fields | Classifier rules, masking and categories | Classification page and frontend tests |
| Choose local or remote execution | Task registry and decision engine | Execution Engine and decision tests |
| Transform before transmission | Minimization/transformation registries | Exact income-band payload test |
| Restricted connectivity | Service Worker, connectivity manager and deferred metadata | Production offline smoke check |
| Reconstruct results privately | Hybrid engine and browser-side reconstruction | Personalized Insights smoke check |
| Demonstrate local, remote and automatic work | Local Worker tasks, FastAPI benchmarks and routing policies | 226 frontend + 22 backend tests |
| Avoid unnecessary raw-data transmission | Approval plus default-deny Transmission Guard | Observed POST contains only `income_band` |

## Repository structure

```text
frontend/src/features/   classification, computation, minimization, decisions,
                          hybrid, offline, storage, network and audit modules
frontend/src/pages/      Overview, input, classification and execution pages
backend/app/routes/      health and remote computation endpoints
backend/app/services/    task registry and synthetic benchmark services
backend/app/data/        synthetic reference datasets
*/tests/                 frontend Vitest and backend Pytest suites
```

## Demo sequence

Load Sample Data → inspect classification → run a local computation → open Execution Engine → prepare and approve the income-band plan → inspect the minimized POST in Network Activity → view browser-reconstructed Personalized Insights → stop the API for local/offline behavior → review Privacy Audit.

## Deploy to Render

The repository includes [`render.yaml`](render.yaml), which defines two services:

- `datashadow-api`: Python web service running FastAPI on Render's `$PORT`, with `/api/health` as its health check.
- `datashadow-web`: Vite static site published from `frontend/dist`, with an SPA rewrite to `/index.html`.

To deploy, open Render, choose **New → Blueprint**, connect this repository, and select `main`. Render wires the public API URL into `VITE_API_BASE_URL` at the frontend build and restricts `FRONTEND_ORIGINS` to the deployed frontend URL. No secrets are required. The generated `onrender.com` URLs become available after the first sync; no public deployment URL is committed here.

For a custom domain, update the frontend and API origins in Render and redeploy so the built `VITE_API_BASE_URL` and backend CORS policy match the final HTTPS origins.

## Limitations

- Reference data is synthetic demonstration data, not financial advice.
- Rule-based classification may have false positives or false negatives.
- Derived bands and categories can remain sensitive.
- Application-level guard is not a network firewall.
- First-time offline use needs a successful online cache install.
- Encrypted local storage does not protect a compromised device and has no recovery or sync service.
- Audit history is session-based; server-dependent tasks need connectivity.
