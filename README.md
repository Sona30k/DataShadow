# DataShadow Web

**Zero-Trust Personal Data Architecture · SNH-WD-03**

A hackathon prototype exploring browser-first handling of personal information. This repository implements **Phases 1–7**: application foundation, in-memory data entry, local preview, backend health checks, browser-side sensitive-data classification, local computation, explicit remote reference benchmarks, deterministic automatic execution decisions, task-specific data minimization, guarded API transmission, production offline caching, optional encrypted local workspaces, and reviewed deferred remote tasks. The project name describes the intended architecture; this phase is not a complete zero-trust security system.

## Original problem statement

Traditional web applications often send user data to servers simply because the architecture was designed around centralized processing. Build a web application where sensitive computation happens locally whenever possible, while the server receives only the minimum representation required.

The final application should demonstrate sensitive-data classification, local and remote computation, automatic execution decisions, data minimization, functionality under restricted connectivity, and reconstruction of server-side results without unnecessary raw-data transmission. Sensitive-data classification is implemented locally. Automatic routing is now implemented for registered tasks. Task-specific minimization is implemented. Production offline reload is available after the public application cache is installed. Personalized reconstruction remains future work. Remote benchmarks receive only approved allowlisted categories (selected explicitly or derived locally), never the personal profile. Data entry, classification and local computation work after loading even when the backend is unavailable.

## Technology stack

- Frontend: React, TypeScript, Vite, Tailwind CSS, Lucide React
- Backend: Python, FastAPI, Uvicorn
- Verification: ESLint, TypeScript, Vitest, React Testing Library, Python unittest, Ruff

## Folder structure

```text
frontend/
  src/
    components/             Shared memory notice
    pages/                  Overview, Data Input, Data Classification, Execution Engine
    hooks/                  Backend health lifecycle
    services/               Central guarded API client and health adapter
    types/                  PersonalData interface
    utils/                  Pure input validation
    features/data-input/    Field definitions and synthetic sample
    features/classification/
      types.ts              Result, category and rule contracts
      rules.ts              Central field-policy registry and aliases
      patterns.ts           Context-aware format detection and Luhn
      classifier.ts         Pure field and dataset classification
      masking.ts            Display transformations
      summary.ts            Populated category counts
      components/           Category badge and independent playground
      tests/                Unit and integration coverage
    features/computation/
      types.ts              Typed task, output, result and worker contracts
      taskRegistry.ts       Six local task definitions
      validation.ts         Required-field extraction and minor-unit parsing
      financialComputations.ts  Pure financial formulas
      localExecutor.ts      Measured execution and sanitized errors
      workerProtocol.ts     Worker message validation
      workerClient.ts       Worker lifecycle, timeout and local fallback
      useLocalComputations.ts  Session results, invalidation and history
      workers/              Module Web Worker entry point
      components/           Task cards, results, metadata and history
      tests/                Formula, worker, integration and lifecycle tests
    App.tsx                 Navigation and in-memory state owner
    App.test.tsx            Form and privacy-boundary checks
    styles.css              Tailwind entry and responsive styles
  .env.example
backend/
  app/
    main.py                 App and CORS configuration
    routes/                 Root-independent health route
    services/               Remote task registry and benchmark statistics
    data/                   Server-only synthetic reference JSON
    schemas/                Health response schema
  tests/                    Endpoint and CORS tests
  requirements.txt
  requirements-dev.txt
  .env.example
```

## Installation

Use Node.js 22.12+ (or Node 20.19+) and Python 3.10+.

Run from the repository root:

```sh
npm ci --prefix frontend
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -r backend/requirements-dev.txt
```

For backend runtime dependencies only, install `backend/requirements.txt` instead. The frontend lockfile pins JavaScript dependencies; Python requirements use compatible version ranges.

## Start the frontend

In terminal 1, from the repository root:

```sh
npm run dev --prefix frontend -- --port 5173 --strictPort
```

Open http://127.0.0.1:5173. The default API address is http://127.0.0.1:8000. To override it, copy `frontend/.env.example` to `frontend/.env`, edit `VITE_API_BASE_URL`, and restart Vite. Vite variables are public configuration, never secrets. Use a base URL without query parameters or credentials.

## Start the backend

In terminal 2, from the repository root:

```sh
cd backend
.venv/bin/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Routes:

- `GET /`: service identity and health route location
- `GET /api/health`: `{"status":"ok","service":"datashadow-api"}`

Phase 4 additionally exposes `GET /api/computations/remote/tasks` and `POST /api/computations/remote/execute`. Their strict contracts accept only registered task IDs and, where required, explicit allowlisted categories. Categories can be sensitive or personal; raw personal profiles are rejected. CORS permits `http://localhost:5173` and `http://127.0.0.1:5173` by default. For another development origin, set the comma-separated `FRONTEND_ORIGINS` environment variable before launching Uvicorn. `backend/.env.example` documents that variable; the backend does not automatically load `.env` files. API documentation routes remain disabled. CORS now permits POST and Content-Type for JSON execution requests; origins and credential policy are unchanged.

## Implemented features

- Responsive dashboard and mobile navigation; Overview and Data Input pages
- Clearly labeled upcoming sections, without fabricated analytics
- Controlled inputs for name, email, phone, age, income, expenses, occupation, city, and account reference
- Synthetic sample profile using an example.com email and fictional reference
- Required-field, email, phone, age, length and non-negative amount validation
- Immediate local preview, local validation, and clear action
- In-memory state preserved across page navigation and cleared on refresh
- Backend availability, timeout, retry, and graceful unavailable state
- Accessible labels, error associations, keyboard focus styles, and skip link

Numeric form values remain strings until validation, preserving blank values. All fields are required for the optional **Validate locally** action; partial entries can still be previewed. Amounts are unitless in this phase. Validation is not classification or financial computation.

The form state lives in `App`, separate from the health service. The health function accepts only an AbortSignal and sends an empty GET with no credentials or referrer. It runs when Overview mounts and when explicitly retried. Input editing triggers no network requests. There is no profile submit-to-server action, database, localStorage, sessionStorage, analytics, or third-party script. The separate Remote Computation section sends only explicit task requests.

## Verification

From the repository root:

```sh
npm run lint --prefix frontend
npm run typecheck --prefix frontend
npm test --prefix frontend
npm run build --prefix frontend
cd backend
.venv/bin/ruff check app tests
.venv/bin/python -m unittest discover -s tests -v
```

With the backend running:

```sh
curl http://127.0.0.1:8000/api/health
```

Automated frontend tests exercise loading, editing, validation, navigation persistence, clearing, usability during backend failure, no storage writes, no additional fetch calls during form interaction, and the exact health request shape. Backend tests check responses, route scope, rejected POST, and allowed/disallowed CORS origins.

For manual browser verification: open developer tools → Network; load the page; open Data Input; load, edit, validate, and clear a sample. No form operation should add a request. Return to Overview to observe the independent bodyless health request. Refresh to confirm entries disappear. Stop the backend, retry its health check, and confirm data entry remains usable. Resize to a narrow mobile viewport and use the navigation menu.

## Upcoming phases

Phases 3 and 4 add local computations and remote reference benchmarks. General data minimization, personalized reconstruction, restricted-connectivity features and privacy auditing remain future work.

## Current privacy limitations

- Use synthetic information. Memory-only handling is not encryption or isolation: browser extensions, developer tools, injected scripts, and anyone viewing the screen can see input. Clearing state does not guarantee secure erasure from browser memory.
- The backend sees ordinary request metadata for health checks, such as IP address and HTTP headers. CORS is a browser access rule, not authentication.
- Assets and development tooling make normal network requests; Vite uses a development hot-reload WebSocket. The application sends no form data through these mechanisms.
- Form autocomplete is disabled as a hint; browsers and extensions may ignore it. The app itself does not persist input.
- After initial loading, data entry works without the backend. Offline reload is not guaranteed: there is no service worker or asset caching strategy.
- Remote benchmarks are available; general minimization, encryption, authentication, persistent storage, external AI and privacy scoring are not implemented.
- This is a local development prototype, not a production-hardened application.

## Phase 1 verification results

- Dependencies installed successfully after npm registry timeout retries.
- ESLint, TypeScript checking, Vite production build, and Ruff passed.
- All 4 frontend tests and all 3 backend tests passed.
- Live HTTP checks returned 200 for the frontend and the expected health JSON for the backend.
- Browser checks confirmed sample loading, editing, local validation, clearing, empty state after refresh, backend available/unavailable states, and navigation at a 390 px mobile viewport.
- The privacy boundary was verified by automated fetch/storage assertions and source review: the only application network call is the bodyless health GET. A browser-wide packet capture was not performed; browser extensions and development tooling are outside those assertions.
- The installed Starlette version emits a deprecation warning for its httpx TestClient adapter; all endpoint tests still pass.
- Temporary verification servers were stopped after checking. Use the startup commands above to run the application again.


## Phase 2: Sensitive Data Classification

Data Classification is now active in the sidebar. It shows actual populated-profile counts, accessible distribution meters, a category filter, masked values, detection methods, and expandable explanations with matched rule IDs. Overview reports the current classified-field count and Phase 2 availability. Empty fields contribute nothing to counts. The sample profile produces **9 fields: 0 non-sensitive, 4 personal, 3 sensitive, 2 critical, 0 unknown**.

Existing profile state remains owned by `App`. Classification results are derived with `useMemo` from that state, so loading, editing and clearing update results without a second raw-data store. Navigation retains profile input; refresh clears it. The playground has independent component state and is cleared on navigation away or refresh. No dependencies or backend endpoints were added.

### Application policy

These are application-specific privacy labels, not universal legal or regulatory classifications.

| Level | Category | Fields |
| --- | --- | --- |
| L0 | NON_SENSITIVE | Website theme, display preference, UI language, layout preference |
| L1 | PERSONAL | Full/first/last name, email, age, city |
| L2 | SENSITIVE | Income/salary, expenses, occupation, debt, balance, medical information |
| L3 | CRITICAL | Password, PIN, OTP, phone, bank account, account reference, payment card, Aadhaar, government ID/PAN, API key, authentication token |
| UNKNOWN | UNKNOWN | Unrecognized or ambiguous values; never defaulted to non-sensitive |

The centralized registry includes common aliases. Normalization ignores case, spaces, underscores and hyphens, allowing camelCase and snake_case names to match the same policy. Matching is exact after normalization, not unrestricted substring matching.

### Algorithm and supported patterns

1. Detect empty values (`null`, `undefined`, empty/whitespace strings) separately. Zero and false are populated values.
2. Normalize the field key and look up its known policy.
3. Apply local, whole-value format rules. Email and potential Indian PAN use constrained patterns. PAN requires five letters, four digits, a final letter and a recognized entity-type letter in position four.
4. Numeric age, income, expenses, debt and balance contexts suppress phone, Aadhaar and card detection. This prevents ordinary amounts from being relabeled as identifiers.
5. Potential phones need a known phone field or explicit international/grouped formatting and 7–15 digits. A bare arbitrary numeric string is not assumed to be a phone.
6. Potential Aadhaar detection requires 12 digits starting 2–9 and either grouping (`2345 6789 0123`) or an Aadhaar field context. It does **not** validate Aadhaar checksums or issuance.
7. Potential payment cards require 13–19 digits, supported space/hyphen separators and a valid Luhn checksum. Repeated identical digits are rejected. A matching checksum does not establish that a card exists.
8. Choose the most restrictive supported category among field and pattern evidence. A known critical field stays critical even if its value has an invalid format. Unsupported complex values remain unknown unless a known restrictive field policy applies; nested objects are not recursively scanned.
9. Produce a result with field key/label, category/level, explanation, detection method, matched rule IDs, masked display value and empty flag. Results do not carry a raw-value property.

Pure functions are `classifyField`, `classifyDataset`, `generateClassificationSummary` and `maskSensitiveValue`. The masking function accepts a category and optional masking kind; classification supplies the selected rule's masking kind. The local computation engine consumes classification metadata; automatic routing remains future work.

### Masking and privacy scope

- Secrets (passwords, PINs, OTPs, keys and tokens) always use a fixed mask, even if their value also matches another pattern.
- Financial amounts display `Hidden financial value`. Other sensitive text is fully concealed.
- Email masks retain the domain and, for a multi-character local part, one initial. Identifier masks retain only the last four characters when the original is longer than eight characters. Short values are fully concealed.
- Unknown values display `Hidden unclassified value`. Recognized non-sensitive preferences can remain visible.
- Masking is a display transformation, **not encryption or guaranteed anonymization**. Domains, initials and suffixes can still be identifying. The original Data Input preview intentionally remains visible as in Phase 1.
- Classification makes no fetch calls, writes no persistent storage, logs no raw inputs and requires no backend. The health client remains unchanged and accepts no personal data.
- These rules can produce false positives and false negatives. Unknown aliases, free-form text containing embedded identifiers, unrecognized secret formats and nested values may need additional rules. A non-sensitive label is not permission to transmit data. No transmission firewall or complete security guarantee is provided.

### Using and manually checking Phase 2

Start the frontend from the repository root:

```sh
npm run dev --prefix frontend -- --port 5173 --strictPort
```

Optionally start the existing backend in another terminal:

```sh
cd backend
.venv/bin/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

1. Open http://127.0.0.1:5173. In Data Input select **Load Sample Data**.
2. Open **Data Classification**. Confirm the nine-field distribution above and masked values. Expand an explanation to inspect its rule IDs.
3. Choose **CRITICAL**: only phone and account reference should remain. Choose **UNKNOWN**: the sample has no matches. Select **All fields** to restore the table.
4. Return to Data Input, edit the email to `updated@example.com`, then return to classification. Its masked value should be `u***@example.com`.
5. In **Classification Playground**, enter a synthetic field name and value and press **Classify Field**. Try `theme` / `dark` (L0), `custom` / `synthetic@example.com` (L1), `salary` / `5000` (L2), `password` / `demo-secret` (L3, fixed mask), or `custom` / `unrecognized` (UNKNOWN). The password-style value input conceals what you type. Playground actions must not change the profile counts. **Clear playground** clears both custom inputs and the result.
6. Use **Clear Data** on Data Input. Classification should show zero populated fields and its empty state. Reload after loading a profile to confirm memory state disappears.
7. Stop the backend with Ctrl+C. Overview should report unavailability; sample loading and classification should continue working.
8. For a live network check, open browser DevTools → Network, let initial assets finish, clear the request list, and perform classification, filtering and playground actions. These should create no new requests. Returning to Overview makes only the existing bodyless health GET. Inspect requests for absence of entered profile/playground values. Development hot reload can generate unrelated asset/WebSocket activity.

### Phase 2 verification results

- 54 frontend tests pass: the original 4 tests plus 48 classification unit cases and 2 integration cases. The original navigation assertion was updated only to remove the newly activated section's `Soon` label.
- All 3 unchanged backend tests pass; Ruff, ESLint, TypeScript checking and the production build pass.
- Unit coverage includes every registry rule and alias, normalization, patterns, context, conflicts, unknown/empty values, short-value and secret masking, Luhn and summaries.
- Integration coverage exercises sample load, edits, clearing, navigation, filters, independent playground use and operation with an unavailable backend. Mocked fetch assertions confirm these actions initiate no requests; storage assertions and source review confirm no personal-data persistence was added.
- Browser observations confirmed the real sample distribution, responsive presentation, category filtering and playground secret masking while the backend was unavailable.
- Live browser Network-panel capture was **not completed**. The in-app browser API did not expose resource timing, and automatic approval review blocked the Chrome Network-panel action because the account usage limit had been reached. Automated request assertions and source review are not browser-wide network verification. The manual procedure above remains available.
- At the end of Phase 2, no computation engine, routing, encryption, minimization or persistence had been added.


## Phase 3: Local Computation Engine

Execution Engine is active in the sidebar. It provides six real calculations, masked required-input previews, sensitivity metadata, individual and batch execution, results, and session history. Overview shows the registered task count and actual executed-task count. All tasks are explicitly LOCAL; no automatic execution decision or remote processing is implemented.

### Tasks and financial representation

`I` is monthly income and `E` is monthly expenses. Fields use the existing `monthlyIncome` and `monthlyExpenses` names.

| Task | Required inputs | Formula | Sample result (I=5000, E=2800) |
| --- | --- | --- | --- |
| Monthly Savings | I, E | I − E | 2,200.00 CU |
| Savings Rate | I, E | (I − E) / I × 100 | 44.00% |
| Expense Ratio | I, E | E / I × 100 | 56.00% |
| Annual Income Projection | I | I × 12 | 60,000.00 CU |
| Annual Savings Projection | I, E | (I − E) × 12 | 26,400.00 CU |
| Financial Summary | I, E | Reuses the five functions above | Income, expenses and all five outputs |

CU means currency units: inputs must use the same currency, and no conversion is performed. Annual projections assume unchanged monthly values; they are not forecasts.

Validation accepts nonnegative ordinary decimal strings or finite numbers. Missing/empty values, negative values, NaN, Infinity, exponent strings, grouping separators and malformed numbers are rejected. Input values are never modified. Decimal amounts are rounded half-up to integer minor units (two decimal places), using BigInt parsing and arithmetic to avoid binary floating-point formula errors. Numeric callers have already undergone JavaScript number conversion; the form supplies strings. The input ceiling is `floor(Number.MAX_SAFE_INTEGER / 12)` minor units, and outputs are separately checked for safe integer representation. Unsupported magnitude produces a sanitized error. Rates use integer basis points (two decimal places), rounding ties away from zero.

Expenses above income produce negative savings. Zero income produces structured unavailable percentage results, never Infinity or NaN. A financial summary still displays its valid monetary values and unavailable-rate explanations.

### Architecture and lifecycle

The centralized registry declares IDs, labels, descriptions, required/optional fields, output types, validation requirements, LOCAL support and pure compute functions. Discriminated result/output types associate each task with its supported output. The executor is independent of React and reused by the worker and fallback.

The application-owned hook extracts only required fields. The worker client validates them and attaches Phase 2 classifications for those selected inputs. Workers receive only a request ID, registered task ID and validated minor-unit inputs; names, email, phone and account references are excluded. Input metadata contains field names and sensitivity categories, not raw values. Derived financial results remain SENSITIVE.

Each request gets an isolated module Web Worker and a unique request ID. A ready handshake distinguishes initialization failures from execution failures. Unsupported workers, construction/startup errors or a five-second startup timeout use the same pure functions on the main thread. Errors or timeouts after startup return sanitized failures; there is no remote fallback. Protocol validation rejects unknown task IDs, malformed payloads and extra input fields. Responses are checked, stale request IDs ignored, and termination removes timers and listeners.

Changing dependent input values invalidates completed results and cancels pending work. Changing an unrelated identifier preserves completed financial results. Navigating away cancels pending work; completed results and history remain in application memory. Clear Results preserves profile input and history. Clear History removes only history. Refresh clears all session state. History retains at most 50 metadata-only entries with no input values or financial outputs. Cancelled/stale requests are discarded. Overview's cumulative execution count includes repeated computations but excludes validation failures and discarded requests; clearing results or history does not reset it.

Displayed duration measures only execution using `performance.now()`, not worker startup or round-trip time. Clock resolution can legitimately produce 0 ms. Validation failures have no measured duration and display “Not executed.” These lightweight tasks do not establish a worker performance advantage; the architecture supports future heavier computations, and starting one worker per request has overhead.

### Adding a local task

1. Add the task ID and its output mapping in `types.ts`.
2. Implement a pure function and register its input fields, output type, validation description and LOCAL execution support in `taskRegistry.ts`.
3. Extend input validation and extraction types if the task needs new fields. The current concrete schema handles financial inputs; non-financial tasks need an appropriate schema rather than currency parsing.
4. For a new output shape, extend the worker response validator and result renderer. The worker transport itself dispatches through the registry without duplicating formulas.
5. Add formula, invalid-input, protocol and UI tests. Keep metadata free of raw values and derived outputs conservatively classified.

### Privacy and backend independence

The local executor and worker contain no fetch/API calls, telemetry, console logging or persistent storage writes. Phase 4 adds a separate remote client. Worker `postMessage` payloads stay inside the browser. Browser loading of worker scripts and development modules still makes ordinary asset requests. The existing health check remains separate and unchanged; Phase 3 itself added no backend endpoints.

An already-loaded frontend can calculate with FastAPI stopped. This does not promise offline reload or unavailable frontend assets: there is no service worker or cache strategy. Local computation reduces unnecessary server exposure but does not protect against compromised devices, extensions, injected scripts or screen access. Results intentionally reveal financial information to the person using the app. No transmission firewall or comprehensive network monitor is provided.

### Manual Phase 3 checks

1. Start the frontend and optional backend using the commands above. Load Sample Data in Data Input, then open Execution Engine.
2. Inspect masked required inputs and excluded fields. Run an individual task, then Run All Computations. Compare results with the table above.
3. Expand execution metadata: verify actual Web Worker/Main Thread method, measured duration, timestamp and selected-field sensitivity. Inspect history and Overview's execution count.
4. Set income to zero: rates become unavailable. Set expenses above positive income: savings become negative. Clear a required field: its tasks show validation errors. Existing dependent results disappear when their input changes.
5. Change only expenses: annual income remains valid. Change only a name: financial results remain valid. Clear Results: the original form and history remain. Clear History: results remain. Refresh: session state disappears.
6. Stop FastAPI and repeat calculations in the loaded frontend. Health status may be unavailable while computations continue. Restart FastAPI afterward if needed.
7. In DevTools Network, let assets finish loading, clear the log, and run computations. Inspect URLs, request bodies and backend filters for entered data. Worker assets can appear, especially in Vite development mode. A separate return to Overview may perform its existing health GET. Do not interpret ordinary asset requests as financial-data transmission.

### Phase 3 verification

Run from the repository root:

```sh
npm run test --prefix frontend
npm run lint --prefix frontend
npm run typecheck --prefix frontend
npm run build --prefix frontend
PYTHONPATH=backend backend/.venv/bin/python -m unittest discover -s backend/tests
backend/.venv/bin/ruff check backend
```

- All 92 frontend tests pass across seven files, including existing Phase 1/2 coverage and 38 computation tests. All three unchanged backend tests pass. ESLint, Ruff, TypeScript and the production build pass; Vite emits a separate worker bundle.
- Unit/protocol tests cover formulas, rounding, range errors, zero income, invalid inputs, selected-field extraction, classifications, worker execution, fallback, sanitized errors, timeout, cancellation and malformed/stale responses. Integration/lifecycle tests cover navigation, actual results, input invalidation, clearing, history, unmounting and a mocked unavailable backend.
- Mocked fetch/storage assertions and source review verify no computation-triggered application requests or persistence. These are distinct from browser observations.
- Live browser interaction with synthetic sample data confirmed all six outputs and actual Web Worker execution metadata/history.
- A real Chrome DevTools Network capture during Run All recorded 72 worker/development-module asset requests. Filtering for backend port 8000 showed **0 of 72 requests**. This is a scoped observation of that run, not a browser-wide packet capture or proof against every possible future transmission. Separate fetch/XHR-filter verification was not completed.
- The existing Starlette TestClient deprecation warning remains; backend tests pass. These Phase 3 observations predate the Phase 4 implementation below.


## Phase 4: Remote Computation Engine

Phase 4 adds explicit server-side benchmark computations over **synthetic demonstration data**. The six local financial tasks and Web Worker path remain intact. No task automatically switches execution locations, and remote results are not personalized or combined with local results. Generic currency units (CU) are preserved.

### Server-owned reference resources

`backend/app/data/reference_dataset.json` contains 48 deterministic fictional records: four occupation categories × four fictional regions × three records per combination. Each record contains monthly income, monthly expenses and a housing/food/transport/other expense breakdown. The metadata declares dataset ID `synthetic-finance-v1`, version `1.0.0`, name, synthetic flag and provenance. There are no real people or downloaded financial records. The JSON is loaded by the backend and is not bundled in frontend assets.

Records were constructed deterministically: for occupation index `o`, region index `r` and record index `n`, income is `1500 + 1200o + 325r + 225n` CU; expense ratio is `0.45 + ((7o + 3r + 5n) mod 40) / 100`. Expenses are rounded to two decimals. Housing, food and transport use 40%, 25% and 15% of expenses, with other as the remainder. These choices demonstrate aggregate calculations, not real population patterns.

| Remote task | Permitted parameters | Backend output |
| --- | --- | --- |
| `savings_benchmark` | `{}` | Mean, median, Q1 and Q3 savings rates |
| `expense_benchmark` | `{}` | Mean, median, Q1 and Q3 expense ratios |
| `occupation_benchmark` | `occupation_category`: `student`, `salaried`, `self_employed`, `other` | Savings-rate and expense-ratio statistics for that category |
| `regional_benchmark` | `region_category`: `demo_north`, `demo_south`, `demo_east`, `demo_west` | Monthly expense statistics in CU and mean expense breakdown |

Rates are computed per record, then aggregated with equal record weights. Percentiles use sorted values and linear interpolation at `(n−1) × p` (Hyndman–Fan type 7), including median at p=0.5 and quartiles at p=0.25/0.75. Statistics use Python floating-point arithmetic, rounded to two decimal places with Python's round-to-nearest/ties-to-even behavior. Regional breakdown means may differ slightly from the displayed total due to independent rounding. Fewer than four records returns an explicit unavailable result. Current all-record tasks use 48 records and category tasks use 12. This threshold is a demonstration rule, not an anonymity guarantee.

### Contracts and architecture

- `schemas/computations.py` defines strict Pydantic request unions and output models. `services/computation_registry.py` maps allowed IDs to request schemas, handlers, output schemas and dataset dependency. `benchmark_computations.py` contains actual aggregate functions; final statistics are not hardcoded.
- `GET /api/computations/remote/tasks` returns the supported catalog, parameter allowlists, output kinds, server-execution reason and dataset provenance. It never returns individual reference records.
- `POST /api/computations/remote/execute` accepts only `task_id` and `parameters`. Nested parameter models also forbid extras. Missing or unknown tasks, invalid categories, complete profiles, nested objects and extra values receive HTTP 422 with a fixed message that does not echo input values or keys. Server failures return HTTP 500 with a sanitized message; successful and insufficient-sample results use HTTP 200. No request-body logging was added.
- Frontend `remoteTaskRegistry.ts` defines the client contract and offline labels, while the retrieved server catalog supplies live provenance and is checked against that contract. `remoteValidation.ts` builds fresh task-specific payloads without spreading caller data and validates responses. `remoteExecutor.ts` uses the existing API base URL and is independent of React.
- Remote cards receive a task ID, safe catalog metadata and history callback, never the profile or local results. Selectors start empty and require explicit category selection. Opening Remote Computation fetches its catalog; only Run or Retry sends an execution request. Personal form edits never trigger remote computation.
- Request preview and execution both call the same validated payload builder and JSON serializer. Body byte counts use TextEncoder. All requests omit credentials, referrers and cache use, and put parameters in the POST body rather than query strings.
- An eight-second AbortController timeout bounds normal fetch/body-reading operations. Cancellation, HTTP errors, unavailable backend, invalid JSON and schema mismatches produce sanitized messages. Category changes and unmounting abort pending work; generation checks prevent stale results overwriting new ones. Retry is explicit. There is no remote-to-local benchmark fallback or persistent queue. Aborting a client request does not guarantee stopping work already received by the server.

Example request:

```http
POST /api/computations/remote/execute
Content-Type: application/json

{"task_id":"savings_benchmark","parameters":{}}
```

Example result from executing the current dataset in-process (timing and timestamp vary per run; this is not a live network capture):

```json
{
  "task_id": "savings_benchmark",
  "status": "completed",
  "location": "REMOTE",
  "output": {
    "kind": "rate",
    "metric": "savings_rate",
    "statistics": {"mean": 35.83, "median": 35.5, "q1": 28.75, "q3": 42.25, "unit": "percent"}
  },
  "error": null,
  "server_duration_ms": 0.6427910411730409,
  "timestamp": "2026-12-03T14:13:32.777437+00:00",
  "sample_size": 48,
  "dataset": {
    "id": "synthetic-finance-v1",
    "name": "DataShadow fictional financial reference",
    "version": "1.0.0",
    "provenance": "Deterministic fictional records authored for DataShadow demonstration; no real individuals or population statistics.",
    "synthetic": true
  }
}
```

Category request examples:

```json
{"task_id":"occupation_benchmark","parameters":{"occupation_category":"student"}}
{"task_id":"regional_benchmark","parameters":{"region_category":"demo_north"}}
```

### Timing, state and privacy scope

Server duration uses `perf_counter()` around dataset loading, filtering, computation and output validation; it excludes HTTP transport and response serialization. Client duration uses `performance.now()` around fetch, body reading and JSON parsing. It is not pure network latency. Request sizes measure serialized UTF-8 JSON; response sizes measure decoded UTF-8 response text. Neither includes HTTP headers, transport overhead or compressed transfer size.

The existing history now supports LOCAL and REMOTE records together, bounded to 50 entries. Remote records include task, method, timestamp, status, server duration when available, client duration and request-body size. They exclude parameters, categories, request bodies and outputs. Clear History clears both locations. Remote results/selectors live in the remote panel and clear when leaving it; history and local results remain in application memory. Refresh clears session state. The Overview session execution count still describes local executions; separate task counts show six local and four remote registrations.

The server receives no Phase 1 raw profile, local financial outputs or classification results. Explicit occupation categories can be sensitive and coarse regions can be personal; they are not anonymous or risk-free. The server also sees ordinary request metadata. These endpoint allowlists reduce exposure but are not a browser-wide transmission firewall. CORS is not authentication. Phase 4 added no database, persistent sensitive-data storage, encryption, external API, telemetry, automatic routing, transformation/minimization engine or personalized reconstruction. Phase 5 routing is documented below.

When FastAPI is unavailable, a loaded frontend retains profile input, classification and local computation. Remote tasks show errors without clearing those local states. Frontend asset availability remains necessary; offline reload and full offline support are not implemented.

### Testing and manual verification

Use the existing test/lint/build commands above. If the backend was running without reload before Phase 4, stop and restart it with the documented Uvicorn command to load the new routes.

1. Start frontend and backend. Open `http://127.0.0.1:5173/`, load the synthetic sample, then open Execution Engine → Local Computation. Run all six tasks and confirm the Phase 3 results.
2. In DevTools Network, distinguish frontend assets/WebSockets, `/api/health`, `/remote/tasks` and `/remote/execute`. Running local tasks must not call remote computation endpoints.
3. Open Remote Computation. Confirm the catalog loads, four tasks display synthetic provenance, and category selectors are empty. No benchmark should run just from opening the section.
4. Inspect each exact JSON preview and UTF-8 byte count. Run Savings and Expense; explicitly choose `student` for Occupation and `demo_north` for Region before running them.
5. Inspect each actual POST body in DevTools and compare it with the corresponding preview. Only task IDs and allowed parameters should appear. Savings should show mean 35.83%, median 35.50%, Q1 28.75%, Q3 42.25%, and sample size 48. Compare each displayed result with the actual response body and inspect measured timings.
6. Confirm combined history contains metadata but no categories, request bodies or outputs. Clear History. Switch to Local Computation and confirm prior personal results remain available.
7. Stop FastAPI. Run a remote task and confirm an unavailable/error state; retry should require a click. Use data input, classification and all six local tasks with the already-loaded frontend. Personal inputs and local results must remain intact. Restart FastAPI and retry.
8. To test cancellation, use DevTools network throttling, start a remote request, then cancel it or change a selected category. A delayed result must not replace the new selection's results. Cancellation cannot recall a request already delivered to the backend.

### Phase 4 verification status

- Backend: 17 tests pass, including the original three. The original endpoint inventory assertion was extended for the two authorized routes. Coverage includes all tasks/categories, fixed-data aggregates, percentile arithmetic, sample counts, strict extra-field rejection, sanitized errors, empty/insufficient datasets, metadata, schemas and POST CORS preflight.
- Frontend: 107 tests pass, preserving all 92 existing tests and adding 15 remote service/UI cases. Coverage includes catalog retrieval, preview/body equality, byte measurement, raw-profile exclusion, response guards, timeout, cancellation, stale-response protection, retries, combined history and local results surviving remote failures. Fetch calls in these tests are mocked; they are not live network inspection.
- ESLint, Ruff, TypeScript checking and the Vite production build pass. The production build emits a separate local worker bundle.
- Live in-app browser checks confirmed sample loading, all six local outputs using Web Workers, and all four remote tasks using the running FastAPI server. Savings returned mean 35.83% over 48 records; Expense returned mean 64.17%; the student occupation returned mean savings 45.50% and mean expense ratio 54.50% over 12 records; demo north returned mean monthly expenses 2,245.12 CU over 12 records. The displayed category previews contained only the chosen category and task ID. Measured server/client timings and body-size metadata were visible.
- With FastAPI actually stopped, remote execution displayed the backend-unavailable message and a manual Retry control. Sample loading, nine-field classification and all six local Web Worker computations remained usable. FastAPI was restarted afterward and is left running.
- The initial live API check found that the old server process lacked Phase 4 routes; restarting the backend loaded them successfully. A temporary usage-limit approval block was resolved after its reported reset time. Chrome tab attachment remained unavailable in this desktop runtime, so live UI checks used the in-app browser.
- Actual browser POST-body inspection and browser response-body comparison were not completed. Exact preview/body equality and raw-profile exclusion were verified in mocked fetch tests and source review, not by a live browser Network capture. Server access-log observation during a local Run All showed only a health GET and no computation endpoint requests; access logs do not inspect request bodies. The earlier Phase 3 capture is historical evidence, not verification of Phase 4 traffic.
- No browser-wide packet capture was performed. Follow the manual steps above for independent live POST-body and response inspection. The existing Starlette TestClient deprecation warning remains; tests pass.


## Phase 5: Automatic Execution Decision Engine

Automatic Execution is the recommended default in Execution Engine. It adapts all six local tasks and four remote tasks from their existing registries, evaluates deterministic browser-side rules and delegates to the existing executors. No formulas or backend handlers were duplicated; no backend changes or dependencies were needed. This is rule-based routing, not machine learning or a complete privacy firewall.

### Capability model and source organization

`frontend/src/features/decision-engine/` contains:

- `types.ts`: capabilities, connectivity, sanitized field metadata, privacy constraints, reason codes, traces, decisions, execution snapshots and history records.
- `capabilityRegistry.ts`: adapters over existing local and remote registries. Descriptors expose implementations, required fields, supported locations, worker/main-thread support, server resources and permitted parameter names. Current tasks have one location each; the capability type and policy support future tasks with both locations, preferring local when no server resource is required.
- `decisionPolicy.ts`: pure deterministic policy, independent of React, clocks, network and raw inputs.
- `decisionEngine.ts`: converts selected inputs into availability/classification metadata, checks remote contracts, then wraps the policy result with a UUID, timestamp and measured decision duration.
- `approval.ts`: exact task/payload approval matching in memory. Approval payloads are never copied to decision metadata or history.
- `executionOrchestrator.ts`: reevaluation, fresh bodyless backend health check when remote execution is otherwise permitted, and dispatch through existing local/remote executors.
- `decisionHistory.ts`: last 50 production decisions and a cumulative session count, owned by App.
- `components/`: automatic workflow, environment status, decision explanations/trace, and isolated simulator.

Execution Engine, Overview, App, manual remote category controls and styles were extended. Existing manual tests now select their respective manual section and explicitly approve category transmission. All previous test cases remain.

### Policy order and outcomes

1. **A — Registered task:** unsupported IDs produce BLOCKED. Arbitrary code, expressions and URLs are not accepted. Unsupported caller-provided IDs are not echoed in metadata.
2. **B — Requirements:** missing or invalid required inputs produce UNAVAILABLE. Values are not included in explanations. Local validation/classification uses only required financial fields; remote selectors use separate allowlisted categories.
3. **C — Prefer local:** if a registered local implementation can satisfy the task without a server resource, select local processing. SENSITIVE, CRITICAL and UNKNOWN inputs may be processed locally. They are not transmission permissions.
4. **D — Local method:** prefer detected Web Worker support, otherwise use available main-thread fallback. If neither is supported, return UNAVAILABLE. A local failure does not authorize a remote fallback. Worker initialization may fall back locally as in Phase 3; the result/history records the actual method separately from the proposed method.
5. **E — Server resources:** a server-dependent task requires a registered remote implementation. Synthetic reference benchmarks have no invented local replacement.
6. **F — Remote contract:** reuse the existing strict payload builder. Unknown or unauthorized fields, extra nested data and unsupported values cause BLOCKED. Unknown classification of a proposed remote field is not treated as safe.
7. **G — Category approval:** occupation and region requests require explicit approval bound to the exact validated JSON payload, including task ID. Category edits, task changes and leaving the panel clear approval. Switching back to a previously selected value does not restore it. Approval is session memory only. The manual Remote Computation cards enforce this requirement too.
8. **H — Connectivity:** `navigator.onLine` and online/offline events are advisory. Backend status comes from the existing bodyless health check, with a manual refresh control. Remote execution rechecks health with a four-second timeout immediately before dispatch. A missing/unreachable backend causes UNAVAILABLE; it never fabricates benchmark output.
9. **I — Final decision:** LOCAL, REMOTE, BLOCKED or UNAVAILABLE, with stable reason codes and a trace of checks actually evaluated. Irrelevant local/remote checks are marked not applicable; short-circuited later rules are not represented as performed.

The pure policy returns identical outcomes, reasons and traces for identical metadata. Decision IDs, timestamps and measured durations intentionally vary. Decision duration uses `performance.now()` and includes browser-side metadata preparation and policy evaluation; it excludes execution and health-request time. No confidence scores are generated.

Examples: valid monthly savings → LOCAL even with the backend unavailable; savings benchmark with reachable backend → REMOTE; a chosen occupation without approval → BLOCKED; approved remote benchmark with unreachable backend → UNAVAILABLE. A task requiring a server resource cannot necessarily run locally when disconnected.

### Orchestration, approvals and state

Evaluate Execution runs the browser-side policy without a computation API request. Opening Automatic Execution may independently perform a bodyless health check. Execute Automatically reads current context and reevaluates instead of using an old decision as authorization. For a permitted remote route, it checks health, reads context again, revalidates approval/parameters, then constructs the exact allowlisted request. The complete profile is never passed to this service or serialized remotely. Local execution extracts required financial fields again before calling the worker client.

Task/category/approval/input changes and unmounting cancel pending work and invalidate stale UI results. Generation checks reject late responses. Requests retain the existing executor timeout and AbortController handling. Cancellation cannot recall data already sent to the server or guarantee that server work stops. Failures can be retried only by user action; retries reevaluate permissions. Decisions use a snapshot of actual observations, not a promise that a backend or worker cannot fail later.

Local inputs/results remain separate from remote request parameters. Exact approved category values necessarily appear in the request preview, but never in decision traces/history. Decisions carry required field names, classifications, resource names, reason codes, restrictions and permitted parameter names only. History stores decision ID/task/status/time/duration/reasons and actual execution status/method when available, never raw inputs, outputs or request bodies. Clear Decision History clears rows without resetting the cumulative session count; refresh resets both. Automatic results are panel-local and clear on leaving the workflow; manual results retain their prior behavior. The existing manual execution history remains separate from decision history.

### Simulator isolation

Decision Simulator uses synthetic descriptors and metadata with the same pure policy. It has no executor, fetch, profile access, approval binding or production-state override. Settings cover local implementation, worker/main-thread support, backend status, server resources, missing inputs, contract validity, unknown remote data and category approval. Eight named scenarios demonstrate sensitive local routing, local fallback, remote resource needs, unavailable backend, unauthorized parameters, missing inputs, unknown data and local preference for dual-location tasks. Simulator results do not increment production decision counts or enter history.

### Extending the system

Register implementation and input/output contracts in the existing engine first, then extend its capability adapter for new browser/resource requirements or dual-location support. Reuse task-specific validation; do not authorize a generic object payload. Add classification and exact-approval requirements for any new remote parameters. Extend the policy only with documented ordered rules and tests for privacy precedence. New input domains need their own validation instead of financial parsing. Hybrid execution, transformations, minimization and result reconstruction are outside Phase 5.

### Manual Phase 5 demonstration

1. Start frontend and backend with the commands above. Load Sample Data and open Execution Engine → Automatic Execution.
2. Select Monthly Savings. Evaluate Execution should show LOCAL with SENSITIVE income/expenses metadata. Execute Automatically should show 2,200.00 CU and the actual worker/fallback method.
3. Select Savings Benchmark. Evaluate should show REMOTE when health is available, without a computation POST. Execute should show mean savings 35.83% from the synthetic reference data.
4. Select Occupation Benchmark and choose student. Execute without approval should be BLOCKED. Check the explicit approval checkbox, inspect the exact JSON preview, and execute. Student mean savings should be 45.50% over 12 synthetic records.
5. Change student to salaried. Approval and prior result should clear; executing should be blocked until the new payload is approved. Switching tasks also clears approval. Test the same restriction in the manual Remote Computation section.
6. Stop FastAPI. Execute a remote task or refresh backend availability: it should become UNAVAILABLE. Local tasks should remain executable with the loaded frontend. Restart FastAPI afterward.
7. Use Decision Simulator's unauthorized-field and unknown-data scenarios. Both should show BLOCKED without network activity. The dual-location scenario should choose LOCAL. Simulator controls must not change the production selection or approval.
8. Inspect decision history, actual execution methods and Overview's session decision count. Clear history; no raw values or categories should be recorded.
9. In browser Network tools, distinguish assets, bodyless health requests, catalog requests and computation POSTs. Compare the approved JSON preview with the POST body. Evaluation, blocked decisions, and simulator actions should create no computation POST. This is not a browser-wide packet capture.

### Phase 5 automated verification

- 132 frontend tests pass across 11 files: all 107 existing cases plus 25 decision-policy, orchestration, approval and UI cases. Coverage includes all requested decision outcomes, sensitive/critical/unknown local processing, dual-location local preference, local fallback, no remote downgrade, fresh state after health checks, blocked/unavailable dispatch prevention, exact approved preview/body matching, cancellation/retry, history and simulator isolation.
- All 17 unchanged backend tests pass. ESLint, Ruff, TypeScript and production build pass. The existing Starlette TestClient deprecation warning remains.
- Unit/integration network assertions use mocked fetch and are distinct from the live verification report below.


### Phase 5 live browser and network verification

An isolated real headless Google Chrome session exercised the running frontend and FastAPI backend with synthetic data. Browser request/response events were inspected directly; these checks did not mock fetch. This is page-scoped browser inspection, **not browser-wide packet capture**.

- Automatic Monthly Savings selected LOCAL, executed using the real browser executor and returned 2,200.00 CU. No API request occurred during that local execution.
- Evaluating Savings Benchmark selected REMOTE without a computation POST. Executing sent exactly `{"task_id":"savings_benchmark","parameters":{}}`. It matched the displayed preview byte-for-byte. The actual response and displayed mean both equaled 35.83%.
- Student Occupation Benchmark was BLOCKED without approval and produced no POST. After approval, the actual body was exactly `{"task_id":"occupation_benchmark","parameters":{"occupation_category":"student"}}`, matching the preview. The actual response and displayed savings mean both equaled 45.50%.
- Changing student to salaried cleared approval; execution was blocked without another POST. Neither captured POST contained profile data, local results or classifications.
- The unauthorized-field simulator scenario produced BLOCKED with zero new API requests. Simulator settings did not authorize production execution.
- After actually stopping FastAPI, automatic Savings Benchmark returned UNAVAILABLE with no computation POST. Automatic Monthly Savings still returned 2,200.00 CU. The backend was restarted afterward and remains running.
- The browser reported no page JavaScript errors. A 390 px viewport had no horizontal document overflow; desktop and mobile screenshots were inspected. An exact accessible-label mismatch found during initial browser testing was corrected by giving selectors explicit accessible names.

The live capture covered Savings and Occupation automatic requests, not every task/parameter combination, browser extension or transport layer. Existing unit/integration tests cover the other contract and lifecycle cases. Endpoint allowlists and consent checks reduce exposure but do not protect against arbitrary injected scripts, compromised devices or users deliberately modifying the application. No service worker, persistent consent store, general minimization, hybrid reconstruction or Phase 6 feature was added.

## Phase 6 — Data minimization, transformation and transmission guard

Phase 6 adds six registered transformations (including omission), six remote tasks alongside the six existing local tasks, an exact-payload review workflow, and in-memory application API activity. Earlier phase sections above describe their historical checkpoints; this section describes the current API and approval requirements. No authentication, database, service worker, persistent queue, personal-data storage, external API or personalized reconstruction was added.

### Architecture and implementation files

```text
Sensitive Data Classifier → Automatic Decision Engine
                           ├─ Local Computation (no API request)
                           └─ Data Minimization → exact approval → Transmission Guard → Backend
                                                                      └─ safe activity metadata
```

New modules:

- `frontend/src/features/data-minimization/transformationRegistry.ts`: pure transformation functions, validation, aliases, output sensitivities, policy version, and value-free lineage.
- `frontend/src/features/data-minimization/minimizationEngine.ts`: centralized policies derived from existing remote contracts, controlled required-field access, canonical plans and UTF-8 metrics.
- `frontend/src/features/data-minimization/components/MinimizationPanel.tsx`: review, masked field treatment, metrics, generation, approval and execution. The same component serves the dedicated section and new manual/automatic tasks.
- `frontend/src/features/transmission-guard/transmissionGuard.ts`: default-deny pure validation and exact approval binding.
- `frontend/src/features/transmission-guard/TransmissionGuardPlayground.tsx`: nine synthetic examples that call the same policy without executing or recording API requests.
- `frontend/src/services/controlledApi.ts`: the only application `fetch` call site; fixed endpoint mapping, guard, cancellation, response validation and safe activity updates.
- `frontend/src/features/network-activity/activityStore.ts` and `NetworkActivity.tsx`: bounded memory history, counters, filters and clearing.
- `frontend/src/features/data-minimization/tests/`: transformation, guard, orchestrator and UI tests.
- `backend/app/data/transformation_dataset.json`: separate deterministic synthetic reference dataset, version 2.0.0.
- `backend/tests/test_transformations.py`: new category aggregates and strict rejection tests.

Modified existing modules: remote task registry/types/validation/executor/cards/panel, decision capability registry/context/orchestrator/approval/automatic UI, health API adapter, App navigation, Execution Engine, Overview, styles, backend schemas/registry/dataset loader, existing catalog/remote tests and this README. Phase 5 changes remain present. No changes were committed or pushed.

### Transformation registry and exact boundaries

| Transformation | Required source | Output / validation | Derived treatment |
| --- | --- | --- | --- |
| `age_group` | `age` | Whole age 0–120 inclusive; 0–17 `under_18`, 18–25 `18_25`, 26–40 `26_40`, 41–60 `41_60`, 61–120 `61_plus` | PERSONAL |
| `income_band` | `monthlyIncome` | Decimal CU: [0,2000) `below_2000`, [2000,4000) `2000_4000`, [4000,6000) `4000_6000`, [6000,10000) `6000_10000`, [10000, supported maximum] `10000_plus` | SENSITIVE |
| `occupation_group` | `occupation` | Explicit aliases below; unrecognized descriptions require manual category selection and approval | SENSITIVE |
| `savings_rate` | `monthlyIncome`, `monthlyExpenses` | Existing Phase 3 savings-rate function; zero income unavailable | SENSITIVE, local only |
| `expense_ratio` | Same | Existing Phase 3 expense-ratio function; zero income unavailable | SENSITIVE, local only |
| `field_exclusion` | None | Complete omission of unrelated inputs; no outgoing representation | No derived value |

Income lower boundaries are inclusive and upper boundaries exclusive. Band selection compares the exact decimal CU before rounding to cents: 1999.999 is below 2000. The existing amount validator bounds supported magnitude (`MAX_MINOR_UNITS = floor(Number.MAX_SAFE_INTEGER / 12)` after cent conversion), rejects missing, negative, non-finite, non-decimal and unreasonable inputs. Ratios reuse the existing cent rounding and basis-point arithmetic; no duplicate formula and no remote ratio permission exist.

Occupation normalization trims, lowercases, collapses whitespace and treats `_` and `-` as spaces. Supported aliases: student/pupil/undergraduate → student; salaried/employee/software engineer → salaried; self employed/freelancer/entrepreneur → self_employed; other/retired/unemployed → other. These are application demonstration policies, not universal employment classifications. For example, “Product designer” is deliberately ambiguous and requires explicit category selection. Every proposed category still needs review and approval. Cities are never mapped to demonstration regions.

Lineage stores only source field identifiers and classifications, transformation ID, derived field/classification, explanation and version `6.0.0`. Raw source values are not copied into lineage. Classification is resolved through the existing Phase 2 classifier; unknown or critical sources are not accepted for these transformations. The guard checks registered provenance and sensitivity metadata. Bucketing and masking do not guarantee anonymity.

### Task-specific minimization policies

| Remote task | Permitted parameter | Permitted profile source / transformation | Approval |
| --- | --- | --- | --- |
| Savings Benchmark | None | None; exclude all fields | No category approval needed |
| Expense Benchmark | None | None; exclude all fields | No category approval needed |
| Occupation Benchmark | `occupation_category` from existing four-category allowlist | Optional occupation grouping, or preserved explicit manual selector | Required |
| Regional Benchmark | `region_category` from existing four demo regions | No profile source; explicit selection only | Required |
| Income Band Benchmark | `income_band` from the five-band allowlist | Only monthlyIncome → income_band | Required, including source revision |
| Age Group Benchmark | `age_group` from the five-group allowlist | Only age → age_group | Required, including source revision |

The minimizer receives a controlled field reader and reads only the selected transformation’s required fields. It constructs a fresh allowlisted object and returns a browser-memory plan. Unknown task IDs, parameters and unsupported transformations are rejected. Original data is unchanged. The UI separately reads local profile fields for masked treatment and the hypothetical size comparison; that comparison is never handed to the API client.

### Guard ordering and approval lifecycle

1. Match an exact registered endpoint path; reject arbitrary destinations and query strings.
2. Operational health/catalog endpoints allow only bodyless GET. Computation allows POST only.
3. Parse the exact serialized body and require only `task_id` and `parameters`.
4. Resolve a registered task and validate exact parameter keys, string types and fixed categorical values using the shared remote contract builder.
5. Require canonical serialization to exactly match the proposed body.
6. Validate plan task, endpoint and current policy version, and required or optional registered transformation provenance/source categories. Ratios and unrelated fields have no remote permission.
7. Require approval bound to canonical body, endpoint, policy version and source revision where applicable.
8. Only after success does the centralized client call `fetch`, using that same body. Validate the returned JSON against the endpoint’s response contract and record metadata.

The original manual cards and automatic execution both use this client, including retries. Manual category approval is now checked inside the executor’s API boundary as well as the UI. A direct category executor call without approval is blocked. New transformed tasks additionally require a valid plan. No production guard-disable setting or generic destination proxy exists. There is no global fetch/XMLHttpRequest monkey patch.

Generation and approval remain in memory. Task/category changes, source changes, regeneration and navigation discard or invalidate approval. A source revision changes even if the derived category stays the same (5000 → 5100). Unrelated profile fields do not authorize new parameters. The orchestrator re-reads current state after its bodyless backend-health check, reevaluates the decision, and the guard validates again immediately before dispatch. Changes cancel pending work and stale results are ignored; cancellation cannot undo bytes already sent. Retries require the current approval. No silent sensitive-request retry exists.

### New API examples and synthetic dataset

Both use `POST /api/computations/remote/execute`:

```json
{"task_id":"income_band_benchmark","parameters":{"income_band":"4000_6000"}}
```

```json
{"task_id":"age_group_benchmark","parameters":{"age_group":"26_40"}}
```

An illustrative response shape (duration and timestamp below are placeholders; production measures them):

```json
{
  "task_id": "income_band_benchmark",
  "status": "completed",
  "location": "REMOTE",
  "output": {
    "kind": "occupation",
    "savings_rate": {"mean":43.5,"median":43.5,"q1":39.75,"q3":47.25,"unit":"percent"},
    "expense_ratio": {"mean":56.5,"median":56.5,"q1":52.75,"q3":60.25,"unit":"percent"}
  },
  "error": null,
  "server_duration_ms": 0.0,
  "timestamp": "2026-12-05T00:00:00Z",
  "sample_size": 20,
  "dataset": {
    "id": "synthetic-transform-v2",
    "name": "Synthetic transformation reference",
    "version": "2.0.0",
    "provenance": "100 deterministic fictional demonstration records; not population statistics. Five income bands crossed with five age groups and four records per cell.",
    "synthetic": true
  }
}
```

The new tasks reuse the existing two-statistic response shape (`kind: occupation`) for compatibility, displaying savings-rate and expense-ratio means, medians and quartiles. Statistics are actually calculated from filtered server records, never hardcoded outputs. The new 100-record dataset crosses five income bands × five age groups × four fictional records per cell, giving 20 records per category. Income bases are 1500, 3000, 5000, 8000 and 12000 CU, plus 50 CU per within-cell index; expense fraction is `0.45 + (incomeBandIndex*3 + ageGroupIndex*2 + withinCellIndex)/100`. Ages are representative fictional integers. Existing four benchmarks retain their original 48-record dataset and version 1.0.0. Fewer than four matching records yields `unavailable` with no output.

Strict Pydantic schemas forbid extra keys at both envelope and parameter levels and reject wrong types, raw age/income, identifiers, nested objects and invalid categories. Validation responses remain sanitized; request bodies are not logged. Schemas are defense in depth: they cannot prove a submitted band truthfully represents a user’s original income or age. This is not cryptographic verification or a zero-knowledge proof.

### Comparison metrics and Network Activity

Both comparison envelopes use compact `JSON.stringify({task_id, parameters})`, measured with `TextEncoder` UTF-8 bytes. The hypothetical baseline puts the local profile in `parameters`; only the minimized envelope is eligible for transmission. Counts report populated original fields, populated required source fields, unrelated populated exclusions, and derived parameters. Reduction is `(baselineBytes - minimizedBytes) / baselineBytes * 100`, guarded for a zero baseline; negative reduction is not clamped or mislabeled as a benefit. Empty profiles remain well-defined. Headers, transport overhead and compression are excluded. Byte reduction is not the percentage of sensitive information made anonymous.

Network Activity records the last 100 API events, without raw request/response bodies, values or approval tokens. It shows endpoint/task identifiers, method, timestamp, operational/computation/blocked classification, guard decision, pending/completed/failed/cancelled/blocked status, HTTP status where available, decoded body sizes and measured duration. Responses failing JSON/schema validation count as failed. Rejected attempts never count as initiated requests or sent bytes. Cancelled calls are distinct from failures. Counters last until Clear Activity or reload; clearing also prevents later completion of an older pending request from incrementing freshly reset counters. All history and counters are in browser memory.

“Computation body bytes” means bytes handed to the browser fetch API, not proof of delivery. Failed/cancelled calls may have sent some or all of a body. The view excludes application assets and does not monitor all browser/device traffic or total bandwidth. Health/catalog requests are counted separately by endpoint and have zero request-body bytes. Clear Activity resets history and counters, not the personal form.

### Verification and demonstration

Automated checks on 2026-12-05:

- **194 frontend tests across 13 files**, including all prior phase scenarios, 56 transformation/guard/service tests and 4 new UI integration scenarios. The remote executor parameterized tests now also cover both new tasks.
- **22 backend tests**, including all prior 17 tests and 5 new tests with subcases for every new category, aggregate results, extra keys, raw values, invalid/nested types, sanitized errors and insufficient groups.
- ESLint, Ruff, TypeScript, production build and `git diff --check` passed. Build produced a 331.36 kB JavaScript bundle (101.40 kB gzip) and 11.30 kB worker. The existing Starlette/httpx TestClient deprecation warning remains; it does not fail tests.
- Run from repository root:

```sh
npm run test --prefix frontend
npm run lint --prefix frontend
npm run typecheck --prefix frontend
npm run build --prefix frontend
PYTHONPATH=backend backend/.venv/bin/python -m unittest discover -s backend/tests
backend/.venv/bin/ruff check backend
git diff --check
```

Actual isolated headless Chrome verification (no API mocks): sample classification displayed, local savings returned 2200 CU, income-band and age-group POST bodies matched the exact previews above, both returned 20 synthetic records/version 2.0.0 and mean savings 43.50%. Unapproved attempts produced zero computation POSTs. The automatic age and manual income paths also executed successfully; four total computation requests were observed. Source edits required fresh approval, the synthetic playground emitted zero API requests, and activity displayed two blocked attempts separately. With FastAPI stopped, local savings still returned 2200 CU and the approved remote task became UNAVAILABLE without a computation POST. FastAPI was restored. No page JavaScript errors were observed. Final Chrome rechecks passed after guard and styling changes. Both Network Activity and Data Minimization had no document overflow at 390px width; desktop and mobile screenshots were inspected. Same-band changes while the component remains mounted, stale source changes during health checks, guard rejection without `fetch`, retry consent and cancellation are additionally covered by automated tests.

This is page-scoped request/response observation, not browser-wide packet capture. Browser verification sampled the new categories and existing savings computation; exhaustive new category coverage is automated backend testing, not a claim that every combination was manually inspected. Temporary browser report/screenshots were written under `/tmp/datashadow-phase6-*`, not shipped as application data.

Manual demo:

1. Start FastAPI and Vite using the existing setup instructions; open `http://127.0.0.1:5173/`.
2. **Data Input → Load Sample Data**. Optionally inspect **Data Classification**.
3. **Execution Engine → Data Minimization → Income Band Benchmark → Generate Minimized Payload**. Review masked rows, 8 excluded fields, SENSITIVE income-band lineage and exact request. Exact income is absent.
4. Click **Validate and Execute** before approval: BLOCKED, zero computation request. Check **Network Activity** for the blocked attempt. Returning to execution requires regeneration/approval.
5. Generate again, check **Approve Transmission**, then **Validate and Execute**. Review synthetic results; inspect Chrome DevTools Network if desired. Only task ID and income band are in the POST body.
6. Choose **Age Group Benchmark**, generate, review and approve. Sample age 29 becomes `26_40`; exact age remains local.
7. Edit income to 5100 or age to 30 in Data Input, return and regenerate. Prior approval is unavailable even though the category is unchanged.
8. Test **Automatic Execution** with either new task; test **Remote Computation** with its new task cards. Both reuse the same minimization UI, orchestrator and guard.
9. In Data Minimization, try Occupation Benchmark with local proposal enabled. The sample “Product designer” is ambiguous: choose a category explicitly, review and approve. Region always requires explicit demo-region selection.
10. Try the **Transmission Guard Playground** raw-field, invalid-category and stale-approval scenarios. They block locally and create no API activity.
11. Inspect **Network Activity**, filter blocked/failed/computation/health events and **Clear Activity**. Counts reflect controlled API requests since last clear.
12. Stop FastAPI. Already-loaded local computation still works; approved remote execution becomes unavailable. Restart FastAPI afterward. Reload while fully offline is still outside this phase.

### Privacy limits and deferred work

Minimizing transmission reduces exposure but does not guarantee anonymity or complete security. Derived bands, age groups, occupation and region can remain identifying or sensitive, especially when combined. The application guard covers application-mediated backend calls only; a malicious script, compromised dependency, extension, device or modified client can bypass application code or fabricate lineage. It is not a browser-wide firewall, an authorization server or a cryptographic attestation. User data and approval are memory-only but not protected from scripts running in the same page. Backend schemas validate format and allowlists, not truthfulness or user consent. Development transport is localhost HTTP; no production transport/security deployment was introduced.

Synthetic references are fictional demonstration data, not population statistics or financial advice. The original user data is never needed by the backend for these tasks. Full offline caching, encrypted persistence, personalized hybrid reconstruction and comprehensive Privacy Audit remain future phases. No Git commit or push is part of Phase 6.


## Phase 7 — Offline and restricted connectivity

This section supersedes earlier checkpoints that describe offline reload and encrypted persistence as future work. Phase 7 adds restricted-connectivity operation without changing the six local formulas, six remote contracts, classification policies or transmission guard. Personalized hybrid reconstruction and the comprehensive Privacy Audit remain deferred. The default profile, approvals, results and queues remain in memory; encrypted profile persistence requires explicit opt-in and Save.

### Implementation map and architecture

- `frontend/src/features/connectivity/`: shared health manager, React subscription, separate session events and deterministic connectivity tests. `hooks/useBackendHealth.ts` adapts existing views to this shared manager.
- `frontend/scripts/offlinePlugin.ts`, `frontend/vite.config.ts`: production build generates a versioned public-resource manifest and `dist/sw.js`. `frontend/package.json` adds the fixed-port preview command.
- `frontend/src/features/offline/`: cache policy, worker registration/readiness, deferred-task manager, review panel, deferral button and tests.
- `frontend/src/features/local-storage/`: Web Crypto encryption, IndexedDB ciphertext store, workspace lifecycle/context/UI, actual cryptography tests and UI lifecycle tests.
- Existing `App.tsx`, Overview, Execution Engine, MemoryNotice, automatic execution/orchestrator, remote task cards, minimization UI, Network Activity and styles integrate those modules. Earlier Phase 5/6 changes remain included. Phase 7 introduces no backend endpoint or persistence change.

The installed Service Worker loads public application code, including the computation Worker. React holds the current profile in memory. Local classification, validation, minimization and computations use local code. Only explicitly saved encrypted profile records enter IndexedDB. Remote execution still goes through current-input evaluation, task-specific minimization, applicable fresh approval, the default-deny Transmission Guard and the controlled API client. There is no background sync or request replay.

### Connectivity detection

One reference-counted manager shares polling among subscribers. States are `CHECKING`, `ONLINE`, `DEGRADED`, `BACKEND_UNAVAILABLE` and `OFFLINE`. Browser online/offline events are advisory; a user-triggered real health check may establish backend reachability despite an offline browser hint. Going offline aborts pending health work and suspends automatic polling. Going online triggers a real bodyless health request.

`GET /api/health` has a 4-second timeout. A successful response taking at least 1500 ms, or success within 60 seconds of a failure, is DEGRADED. Normal polling is every 30 seconds; degraded polling is every 60 seconds. Failures back off from 5 seconds exponentially to 120 seconds. Concurrent checks coalesce, elapsed time is measured with `performance.now()`, and stale completions are ignored. Overview exposes the actual latest check, duration and an explicit Check connectivity action. These signals describe this backend, not universal Internet reachability or predictive monitoring.

Connection and deferred-task events have a separate bounded, in-memory history of 100 events. They never inflate API request/byte counters. Operational health/catalog requests remain distinguishable from computation POSTs in Network Activity.

### Cache privacy and readiness

Production builds precache only the root HTML and generated same-origin public JS/CSS/image/font assets, including the computation Worker. This build contains four resources: HTML, app JS, CSS and Worker JS. The allowlist rejects API paths, non-GET requests, foreign origins and query-bearing resource URLs. Profile data, API responses, results, approvals, keys and deferred requests are never written to CacheStorage. The application contains a public fictional sample fixture; public bundled fixtures are distinct from user-entered profile data.

A SHA-256 digest of build contents versions the `datashadow-public-v7-*` cache. Installation must cache the complete manifest; partial installation is discarded. New versions wait for old tabs to close, avoiding forced reload of an unlocked workspace. Activation cleans older DataShadow public caches. Readiness is confirmed by a message to the active worker that verifies every manifest entry and browser control; it is not a hardcoded success badge. Existing installed workers can report readiness after an offline reload without fetching an update. If required resources are missing during an offline navigation, the worker returns a small reconnect message instead of an incomplete application shell.

Service Workers require a supported browser and secure context (HTTPS or localhost). Development mode deliberately reports that production caching is unavailable. First-time offline visits are not guaranteed; install and verify readiness online first. Browser eviction, user clearing storage or private-browsing restrictions can remove cached code or saved ciphertext. Deployments under a subpath require adapting the current root scope and paths. Installed-PWA packaging is outside this phase.

### Optional encrypted workspace

Local Workspace starts in Memory-only mode. Enable encrypted local workspace and explicitly Save to persist a profile; editing afterward does not autosave. Refresh clears memory and requires Unlock to restore saved data. Clear Data clears the form; it does not delete the saved encrypted record. Lock clears decrypted data, dependent results/history, approvals and deferred tasks and cancels pending UI execution. Delete saved workspace removes the encrypted record while leaving current memory data available. A pending unlock cannot restore data after a subsequent Lock.

Encryption uses browser Web Crypto: AES-GCM with a 256-bit non-extractable key, fresh 96-bit IV, 128-bit authentication tag, fresh 128-bit salt, and PBKDF2-HMAC-SHA-256 with 600,000 iterations. Passphrases must be 12–1024 characters. Authenticated additional data binds the format/KDF metadata. The saved record contains only version, cipher, KDF, iteration count, salt, IV and ciphertext; neither the passphrase nor key is persisted. Profile and record schemas are validated before restoration; incorrect passphrases, malformed records and tampering produce a sanitized failure without partial profile restoration. IndexedDB database `datashadow-encrypted-workspace-v1`, store `encrypted`, holds the single `workspace` record. An empty database may be opened to detect an existing record even in memory-only mode.

References: [Web Crypto specification](https://www.w3.org/TR/webcrypto-1/) and [OWASP PBKDF2 guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). Encryption protects a stored record within a limited threat model. It does not protect an unlocked profile or typed passphrase from malicious same-origin scripts, extensions or a compromised device. Weak passphrases remain susceptible to offline guessing. JavaScript cannot guarantee immediate erasure of strings from memory; clearing state and byte buffers is best effort. There is no passphrase recovery, cloud backup, authentication or cross-device synchronization. Missing Web Crypto or IndexedDB leaves memory-only operation available.

### Deferred remote tasks and reconnection

Only otherwise valid remote work unavailable because of connectivity can be deferred. Guard/policy failures cannot use deferral to bypass validation. Up to 50 entries store only task identifiers/names, timestamps, status, reason, required resource, source-field identifiers and policy version. They contain no profile values, payload, minimized category, result, passphrase or approval. The queue is memory-only and disappears on refresh or workspace lock.

Lifecycle: `DEFERRED → READY_FOR_REVIEW → EXECUTING → COMPLETED`, with `BLOCKED`, `FAILED`, `CANCELLED` and renewed `DEFERRED` outcomes where appropriate. Recovery only changes readiness; it sends no computation POST. Review regenerates the plan from current inputs, checks the current policy, shows the exact outgoing body and requires fresh approval where the task requires it. A changed policy blocks stale work. Changes to sources or approval invalidate pending execution. Atomic begin handling prevents duplicate execution from repeated clicks. Cancel/clear discards review and aborts pending UI work; cancellation cannot retract bytes already sent. Server-dependent benchmarks remain unavailable offline and are never fabricated locally.

### Verification results — 2026-12-06

Automated verification: **210 frontend tests in 17 files**, **22 backend tests**, ESLint, Ruff, TypeScript checking, production build and whitespace validation passed. The 16 new frontend tests cover measured connectivity/backoff, cache policy/versioning, metadata-only deferral and current-input guarded replay, real AES-GCM/PBKDF2 round trips/tampering, workspace opt-in/lock/delete and pending-unlock invalidation. Existing test coverage remains present. The production build emits a 353.26 kB application JS bundle (108.55 kB gzip), 25.55 kB CSS and 11.30 kB Worker. The existing Starlette/httpx deprecation warning does not fail backend tests.

Actual isolated headless Google Chrome production verification used real Service Workers, CacheStorage, IndexedDB, computation Workers and FastAPI, without API mocks:

- **A — Offline refresh:** the four public resources were installed and readiness verified. After browser network was disabled, reload and readiness worked, classification displayed, all six local computations ran in real Workers with zero API requests. Outputs included 2200 CU savings, 44% savings rate, 56% expense ratio, 60000 CU annual income and 26400 CU annual savings. Automatic local execution, transformation and the synthetic guard playground also worked offline.
- **B — Backend unavailable:** with browser connectivity restored and FastAPI actually stopped, health reported backend unavailable. Local savings still returned 2200 CU; reviewed remote work became unavailable and could be deferred with zero computation POSTs.
- **C — Recovery:** FastAPI was restored. Reconnection sent no computation request. Changing income to 8100 regenerated `6000_10000`; approval began unchecked. An unapproved attempt was blocked. After fresh approval, double-clicking execute produced exactly one POST: `{"task_id":"income_band_benchmark","parameters":{"income_band":"6000_10000"}}`. It matched the displayed preview and the task completed with a real backend response.
- **D — Encryption:** a synthetic profile was saved while offline. IndexedDB inspection found only the seven ciphertext/metadata fields, no plaintext profile, passphrase or key. Cache inspection found no user-entered synthetic marker. Offline refresh required unlock; a wrong passphrase failed, the correct passphrase restored the profile, local calculation returned 2200 CU, Lock cleared it and Delete removed the saved record.

The browser reported no page JavaScript errors. The 390 px viewport had no horizontal document overflow after the mobile layout correction. Connectivity/deferred events appeared independently of API counters. The backend was restored after the outage test. Temporary evidence lives under `/tmp/datashadow-phase7-*`; it is not application data or committed user data.

Browser verification is page-scoped request observation, not packet capture or browser-wide security testing. Source review covers static cache filtering and update lifecycle; cache-version policy has automated tests. Destructive cache eviction/update activation across multiple old tabs, browser storage quotas/private-mode behavior, non-Chrome browsers and production HTTPS hosting were not exercised end to end. Missing-cache fallback is implemented but not claimed as a full browser-tested eviction scenario. The browser run sampled the income-band remote path; all remote contracts remain covered by automated tests. Local main-thread fallback has existing automated coverage; the offline browser scenario used actual Workers.

### Exact offline demonstration commands

Stop any Vite development server already using port 5173. In terminal 1, from this checkout:

```sh
cd /Users/sonakerketta/Documents/ChatGPT/DataShadow/backend
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In terminal 2:

```sh
cd /Users/sonakerketta/Documents/ChatGPT/DataShadow/frontend
npm run build
npm run preview
```

1. Open `http://127.0.0.1:5173/` in Chrome while online. Wait for **Ready for offline refresh** in Overview. If an update is waiting, close other tabs for this origin and reopen before testing the new build.
2. In Chrome DevTools → Network, enable Offline and reload. Load Sample Data, inspect classification and run all six local computations. Local tasks must continue without API requests; remote benchmarks require connectivity.
3. In Local Workspace, enable persistence, enter a test passphrase of at least 12 characters, Save, inspect IndexedDB, refresh offline and Unlock. Try a wrong passphrase, then the correct one; Lock and Delete afterward.
4. Restore the browser Network setting. Stop FastAPI with Ctrl-C in terminal 1, then use Overview → Check connectivity. Local computation must still work. Generate/review an income-band payload, approve and execute to see UNAVAILABLE, then Defer remote task.
5. Restart FastAPI with the same command. Use Check connectivity or wait for the bounded health backoff. Change income, open Deferred Tasks, Review, Generate, review the new exact payload and approve again. Execute and inspect DevTools for one minimized POST. Recovery alone must not send it.
6. Network Activity shows health/API activity separately from connection/deferred events. Clear Activity and Clear Events act on their respective session histories.

Run the full checks from the repository root:

```sh
npm run test --prefix frontend
npm run lint --prefix frontend
npm run typecheck --prefix frontend
npm run build --prefix frontend
PYTHONPATH=backend backend/.venv/bin/python -m unittest discover -s backend/tests
backend/.venv/bin/ruff check backend
git diff --check
```

Phase 7 preserves the earlier privacy limits: derived categories may remain sensitive, synthetic benchmarks are not population statistics, and client-side validation cannot establish a trustworthy client against malicious code. No raw-profile network transmission, automatic deferred transmission, persistent consent, external APIs, reconstruction or comprehensive audit page was added.
