# DataShadow Web

**Zero-Trust Personal Data Architecture · SNH-WD-03**

A hackathon prototype exploring browser-first handling of personal information. This repository implements **Phases 1 and 2**: application foundation, in-memory data entry, local preview, backend health checks, and browser-side sensitive-data classification. The project name describes the intended architecture; this phase is not a complete zero-trust security system.

## Original problem statement

Traditional web applications often send user data to servers simply because the architecture was designed around centralized processing. Build a web application where sensitive computation happens locally whenever possible, while the server receives only the minimum representation required.

The final application should demonstrate sensitive-data classification, local and remote computation, automatic execution decisions, data minimization, functionality under restricted connectivity, and reconstruction of server-side results without unnecessary raw-data transmission. Sensitive-data classification is implemented locally. Computation, routing, minimization, reconstruction and offline reload remain future work. Data entry and classification work after loading even when the backend is unavailable.

## Technology stack

- Frontend: React, TypeScript, Vite, Tailwind CSS, Lucide React
- Backend: Python, FastAPI, Uvicorn
- Verification: ESLint, TypeScript, Vitest, React Testing Library, Python unittest, Ruff

## Folder structure

```text
frontend/
  src/
    components/             Shared memory notice
    pages/                  Overview, Data Input and Data Classification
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
    App.tsx                 Navigation and in-memory state owner
    App.test.tsx            Form and privacy-boundary checks
    styles.css              Tailwind entry and responsive styles
  .env.example
backend/
  app/
    main.py                 App and CORS configuration
    routes/                 Root-independent health route
    services/               Reserved for future services; no engine yet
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

Only these two application endpoints exist. No endpoint accepts personal information. CORS permits `http://localhost:5173` and `http://127.0.0.1:5173` by default. For another development origin, set the comma-separated `FRONTEND_ORIGINS` environment variable before launching Uvicorn. `backend/.env.example` documents that variable; the backend does not automatically load `.env` files. API documentation routes are disabled to retain the two-endpoint scope.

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

The form state lives in `App`, separate from the health service. The health function accepts only an AbortSignal and sends an empty GET with no credentials or referrer. It runs when Overview mounts and when explicitly retried. Input editing triggers no network requests. There is no submit-to-server action, database, localStorage, sessionStorage, analytics, or third-party script.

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

Future, separately scoped phases may implement a local computation engine, minimal remote execution and reconstruction, automatic execution decisions and data minimization, and offline operation with privacy auditing. Their order and design remain to be agreed. No Phase 3 implementation is included.

## Current privacy limitations

- Use synthetic information. Memory-only handling is not encryption or isolation: browser extensions, developer tools, injected scripts, and anyone viewing the screen can see input. Clearing state does not guarantee secure erasure from browser memory.
- The backend sees ordinary request metadata for health checks, such as IP address and HTTP headers. CORS is a browser access rule, not authentication.
- Assets and development tooling make normal network requests; Vite uses a development hot-reload WebSocket. The application sends no form data through these mechanisms.
- Form autocomplete is disabled as a hint; browsers and extensions may ignore it. The app itself does not persist input.
- After initial loading, data entry works without the backend. Offline reload is not guaranteed: there is no service worker or asset caching strategy.
- No execution engine, minimization, encryption, authentication, persistent storage, external AI, or privacy score is implemented.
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

Pure functions are `classifyField`, `classifyDataset`, `generateClassificationSummary` and `maskSensitiveValue`. The masking function accepts a category and optional masking kind; classification supplies the selected rule's masking kind. Future engines can consume the typed results, but no execution or routing is implemented.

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
- No Phase 3 engine, routing, encryption, minimization or persistence was added.
