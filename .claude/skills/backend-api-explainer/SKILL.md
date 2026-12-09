---
name: backend-api-explainer
description: Derive what the backend API must provide from the humoprint Nuxt frontend code, and write it up as a spec for a backend AI agent (NestJS) in docs/api/explainations/. Use when frontend code adds or changes an API call, form, or data shape; when asked to "explain the API for backend", "write the endpoint spec", or "what does the backend need"; or for a specific page/endpoint (pass it as the argument).
argument-hint: "[page, file, or endpoint — default: all API calls]"
---

# Backend API explainer — humoprint

Goal: a backend developer (usually another AI agent building the NestJS API) reads one file per
resource and can implement the endpoints **so the current frontend works unchanged**. The frontend
code is the source of truth; describe what it actually sends and expects, not what would be nice.

Scope: $ARGUMENTS (empty → every API call in `app/`).

## 1. Find every API touchpoint

```bash
grep -rnE "apiFetch|useApiGet|useApiPost|\\\$fetch|useFetch|/api/" app --include=*.vue --include=*.ts
```

Then read, for each call site, the whole file plus what it relies on:
- `app/composables/useApi.ts` — base URL (`runtimeConfig.public.apiUrl`), default headers, retry policy (retries on 408/429/503/504 unless the call sets `retry: 0`).
- `app/utils/apiError.ts` — the error body the frontend parses: `{ statusCode, message, errors? }`, `errors` = `Record<field, string[]>` on 422.
- `app/types/api.ts` — declared request/response types (may be stale; see step 3).
- `app/composables/useFingerprint.ts` — source of the `X-Fingerprint` header.
- `i18n/locales/uz.json` — when the frontend sends a translated label (e.g. product type from `order.product_options`), list the exact possible values per locale.

Also note data the frontend *hardcodes* that should probably come from an API (e.g. `app/data/services.ts`, `app/data/portfolio.ts`, promo codes in `order.vue`) — list these under "Candidate endpoints" and mark them as not yet called.

## 2. Extract, per endpoint

- Method + path exactly as called (incl. `/api/v1` prefix), and which page/component/function calls it (`file:line`).
- Trigger (form submit, page load SSR, user action) and whether it runs server-side (`useApiGet`/`useFetch` in setup → SSR, so the backend must be reachable from the Nuxt server too) or browser-only.
- Headers the frontend sends (`Accept: application/json`, `X-Fingerprint`, future `Authorization`).
- Body encoding: JSON object vs `FormData` (multipart). For multipart, every field is a **string** on the wire — say so, and state how the backend must coerce (e.g. `quantity` → int).
- Every field: name, wire type, required?, format/constraints the frontend enforces (mask, min, regex), example value, and what the frontend does when it's empty (omitted vs empty string).
- File fields: field name, accepted types (`accept=` attribute), size limits if any (note "none enforced client-side" if so).
- Response: what the frontend reads from it. If it ignores the body, say "any 2xx; body unused" and suggest the shape from `app/types/api.ts`.
- Error handling the frontend implements, per status code, and the user-facing effect (e.g. 429 → rate-limit message + 60s disabled button; 400 → generic error; other → shows `message` raw, so `message` must be human-readable and safe to display).
- CORS: origin(s) the browser calls from (dev `http://localhost:3009`, staging/prod domains from `nuxt.config.ts`), plus custom headers that need `Access-Control-Allow-Headers` (e.g. `X-Fingerprint`).

## 3. Flag mismatches — this is the most valuable part

Compare the call site against `app/types/api.ts` and against itself. Call out explicitly, e.g.:
- Field names or types differ between `CreateXBody` and what is actually sent.
- Enum in types (`ProductType`) vs the localized label actually sent.
- Values double-prefixed or double-formatted (e.g. a phone that already includes `+998` getting it prepended again) — check the mask/watch logic carefully.
- Types declared but no call uses them, or calls with no declared type.

Put these in a "⚠ Frontend ↔ contract mismatches" section with `file:line`, and a recommendation:
"backend should accept X" or "frontend should change Y". Don't edit frontend code from this skill.

## 4. Write the docs

Output folder: `docs/api/explainations/` (create if missing).

- One file per resource: `docs/api/explainations/<resource>.md` (e.g. `orders.md`, `contacts.md`).
- Index: `docs/api/explainations/README.md` — conventions shared by all endpoints (base URLs per env,
  `/api/v1` prefix, error body shape, retry behavior, fingerprint/rate-limit expectations, CORS) and a
  table: resource | method | path | status (implemented-in-frontend / candidate) | file link.
- Re-running updates files in place: keep anything under a `## Backend notes` heading untouched
  (that section belongs to the backend side), regenerate the rest.

Per-resource template:

````markdown
# <Resource> API

> Generated from frontend code on <YYYY-MM-DD> by the backend-api-explainer skill. Source of truth: the files linked below.

## Summary
One paragraph: what the user does on the site and why this endpoint exists.

## POST /api/v1/<path>
**Called from:** [app/pages/x.vue:105](../../../app/pages/x.vue) — on form submit, browser only.
**Encoding:** multipart/form-data | application/json
**Headers:** `X-Fingerprint: <visitorId>` (FingerprintJS visitor id, used for rate limiting)

### Request fields
| Field | Wire type | Required | Constraints (client-side) | Example | Notes |
|---|---|---|---|---|---|

### Success response
Status, body shape (TypeScript interface), and which fields the frontend reads.

### Errors the frontend handles
| Status | Body | Frontend behavior |
|---|---|---|

### Validation the backend should enforce
Server-side rules (never trust the client): lengths, formats, enums, file type/size, rate limits.

### Example
```bash
curl -X POST "$API/api/v1/<path>" -H "X-Fingerprint: abc123" -F name=Ali -F phone=+998901234567 ...
```

## ⚠ Frontend ↔ contract mismatches
- ...

## Open questions for backend
- ...

## Backend notes
<!-- Owned by the backend team/agent. Not overwritten by regeneration. -->
````

## 5. Finish

- Verify every `file:line` you cite exists (re-grep), and every example matches the code.
- Write for an AI reader: explicit, no "see the code", no assumptions left implicit. English.
- Report to the user: files written, endpoints covered, mismatches found (these may be frontend bugs worth fixing).
