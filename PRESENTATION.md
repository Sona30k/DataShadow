# DataShadow Web — SNH-WD-03

## Slide 1 — Basic Information

- DataShadow Web: Zero-Trust Personal Data Architecture
- Track: Web Development
- A browser-first workspace for sensitive personal and financial data
- Stack: React, TypeScript, Vite, FastAPI and Web Crypto

## Slide 2 — Problem and Context

- Traditional web applications send personal data to servers by default.
- Exact income, expenses, age and identifiers expose more than a task needs.
- DataShadow keeps supported computation local and makes every remote representation visible.
- Reference results are synthetic demonstration data, never presented as financial advice.

## Slide 3 — Solution Overview and Architecture

- User Data → Sensitive Data Classifier → Privacy-Aware Execution
- Local path: Web Worker computation → browser result
- Remote path: task-specific minimization → explicit approval → Transmission Guard → FastAPI synthetic reference dataset
- Hybrid path: local financial result + remote statistics → browser-side personalized comparison
- Supporting modules: connectivity manager, public offline cache, optional encrypted IndexedDB workspace and Privacy Audit

## Slide 4 — Web Development Track Technical Implementation

- Six local financial tasks and six guarded remote benchmark tasks
- Four hybrid workflows: savings, expenses, income-band and age-group comparisons
- PBKDF2-SHA-256 (600,000 iterations) + AES-GCM-256 for opt-in local workspace storage
- Deferred remote tasks retain metadata only and always require current-input review and fresh approval
- Sanitized in-memory audit counters and timeline; no raw profile, passphrase, key or request body persistence
- Verified: 226 frontend tests, 22 backend tests, lint, TypeScript and production build

## Slide 5 — Impact, Innovation and Demo Summary

- Demonstrate Sample Data → classification → local computation → Personalized Insights.
- Show the exact minimized income-band request and confirm raw values are absent.
- Inspect the reconstructed comparison, then open Privacy Audit for event and byte counters.
- Stop FastAPI: local and partial hybrid results remain available; no request is replayed.
- Restore FastAPI: deferred work is reviewed, regenerated and approved before one request.
- Innovation: privacy is a visible execution property users can inspect, not an invisible server promise.
