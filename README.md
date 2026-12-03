# DataShadow Web

**Zero-Trust Personal Data Architecture · SNH-WD-03**

A hackathon prototype exploring browser-first handling of personal information. This repository implements **Phases 1–4**: application foundation, in-memory data entry, local preview, backend health checks, browser-side sensitive-data classification, local computation, and explicit remote reference benchmarks. The project name describes the intended architecture; this phase is not a complete zero-trust security system.

## Original problem statement

Traditional web applications often send user data to servers simply because the architecture was designed around centralized processing. Build a web application where sensitive computation happens locally whenever possible, while the server receives only the minimum representation required.

The final application should demonstrate sensitive-data classification, local and remote computation, automatic execution decisions, data minimization, functionality under restricted connectivity, and reconstruction of server-side results without unnecessary raw-data transmission. Sensitive-data classification is implemented locally. Automatic routing, general minimization, reconstruction and offline reload remain future work. Remote benchmarks use separate user-selected categories, never the personal profile. Data entry, classification and local computation work after loading even when the backend is unavailable.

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
    services/               Read-only API client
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

Phases 3 and 4 add local computations and remote reference benchmarks. Automatic execution decisions, general data minimization, personalized reconstruction, restricted-connectivity features and privacy auditing remain future work.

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

The server receives no Phase 1 raw profile, local financial outputs or classification results. Explicit occupation categories can be sensitive and coarse regions can be personal; they are not anonymous or risk-free. The server also sees ordinary request metadata. These endpoint allowlists reduce exposure but are not a browser-wide transmission firewall. CORS is not authentication. There is no database, persistent sensitive-data storage, encryption, external API, telemetry, automatic routing, transformation/minimization engine or personalized reconstruction in this phase.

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
