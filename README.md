# DataShadow Web

**Zero-Trust Personal Data Architecture · SNH-WD-03 · Web Development**

DataShadow is a browser-first workspace for sensitive personal and financial data. It classifies inputs locally, prefers browser computation, minimizes approved remote requests, and reconstructs hybrid comparisons in the browser.

## What it supports

- Sensitive-data classification and masked local preview.
- Six local financial computations using Web Workers with a safe main-thread fallback.
- Six remote synthetic benchmark tasks protected by the Transmission Guard.
- Four hybrid workflows: savings, expenses, income-band and age-group comparisons.
- Exact minimized payload preview, explicit approval and stale-input invalidation.
- Offline application cache and local computation under restricted connectivity.
- Optional AES-GCM encrypted IndexedDB workspace storage.
- Metadata-only deferred remote tasks requiring fresh review after recovery.
- Session Privacy Audit with counters, filters and sanitized JSON export.

## Privacy model

Profile data, local results, approvals, passphrases and keys remain in browser memory unless the user explicitly saves an encrypted workspace. Remote computation sends only registered task parameters, such as:

```json
{"task_id":"income_band_benchmark","parameters":{"income_band":"4000_6000"}}
```

Exact income, expenses, age, identifiers and local financial results are excluded. Reference data is synthetic demonstration data, not financial advice. The Transmission Guard controls application-mediated API requests; it is not a browser-wide firewall and cannot protect against malicious scripts, extensions or compromised devices.

## Architecture

```text
User data → Local classifier → Privacy-aware execution
                         ├─ Local computation → Browser result
                         └─ Minimization → Approval → Guard → FastAPI reference task
                                                   └→ Browser-side reconstruction
```

The frontend is React, TypeScript and Vite. The backend is FastAPI and Uvicorn. Web Crypto uses AES-GCM-256 with PBKDF2-SHA-256 (600,000 iterations). Offline caching stores only versioned public application assets; API responses and workspace data are never cached.

## Run locally

Install Node.js 20.19+ or 22.12+, Python 3.10+, and dependencies:

```sh
npm ci --prefix frontend
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements-dev.txt
```

Start the backend:

```sh
cd backend
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In another terminal, start the frontend:

```sh
cd frontend
npm run dev -- --port 5173 --strictPort
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/). For offline verification, use `npm run build` followed by `npm run preview`, wait for the Offline Workspace readiness message, then disable network access in Chrome DevTools and reload.

## Demonstration flow

1. Load Sample Data and inspect Sensitive Data Classification.
2. Run a local computation from Browser-Side Computation.
3. Open Personalized Insights and prepare the Income Band comparison.
4. Review the exact request, approve it, and run the comparison.
5. Confirm the minimized POST in Network Activity and the browser-reconstructed result.
6. Open Privacy Audit to inspect sanitized counters and events.
7. Stop FastAPI to demonstrate local and partial offline behavior; restart it to review deferred work.

## Verification

The current implementation passes:

- **226 frontend tests** across 19 files.
- **22 backend tests**.
- ESLint, TypeScript, Ruff, production build and `git diff --check`.
- Chrome production smoke test covering navigation, phase-label removal, classification, local computation, hybrid Income Band execution, minimized POST validation, browser reconstruction, Privacy Audit, mobile layout and console errors.
- Production Service Worker offline reload with all six local computations available.

## Limitations

Synthetic benchmarks are not population statistics. Derived categories may remain sensitive. Encrypted storage has no recovery or synchronization. First-time offline visits require a successful online cache installation, and browser storage may be cleared or evicted. No authentication, cloud backup, external analytics, personalized cloud reconstruction or automatic deferred transmission is included.

See [PRESENTATION.md](PRESENTATION.md) for the five-slide hackathon summary.
