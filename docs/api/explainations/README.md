# humoprint — backend API explanations

> Generated from frontend code on 2026-12-09 by the backend-api-explainer skill
> (`.claude/skills/backend-api-explainer`). Regenerate after frontend API changes; only `## Backend notes`
> sections are preserved.

These documents tell the backend developer or agent (NestJS) exactly what the Nuxt frontend in this repo sends and expects, so the API can be built to work with the current frontend unchanged. The frontend code is the source of truth. Each resource file also lists **mismatches**: places where the frontend and its own declared types (`app/types/api.ts`) disagree, or where the frontend has a bug.

### The other direction: backend → frontend

When the backend changes or adds endpoints, it describes them either in that resource's `## Backend notes`
section or in a file under `docs/api/backend/`. The frontend then implements them with the
`frontend-api-implementer` skill (`.claude/skills/frontend-api-implementer`). That skill also regenerates
these files afterwards.

## Endpoints

| Resource | Method | Path | Status | Spec |
|---|---|---|---|---|
| Orders | POST | `/api/v1/new-orders` | implemented in frontend | [orders.md](./orders.md) |
| Contacts | POST | `/api/v1/contacts` | implemented in frontend | [contacts.md](./contacts.md) |
| Logo pack | GET | `/api/v1/logo-pack` | candidate (not called yet) | [logo-pack.md](./logo-pack.md) |
| Services | GET | `/api/v1/services` | candidate (not called) | see below |
| Portfolio | GET | `/api/v1/portfolio` | candidate (not called) | see below |
| Promo codes | POST | `/api/v1/promo-codes/validate` | candidate (not called) | see below |

## Conventions shared by all endpoints

### Base URL

The frontend reads `runtimeConfig.public.apiUrl`, set from the `NUXT_PUBLIC_API_URL` env var, with these fallbacks from `nuxt.config.ts`:

| Env | API base URL |
|---|---|
| development | `http://localhost:3001` |
| staging | `https://api-staging.humoprint.uz` |
| production | `https://api.humoprint.uz` |

All paths are prefixed with `/api/v1` (a NestJS global prefix of `api` plus URI versioning `v1`).

### Requests

- Every request sends `Accept: application/json`.
- JSON bodies get `Content-Type: application/json` automatically. File uploads use `multipart/form-data`, and every field in them is a string.
- Public form endpoints send `X-Fingerprint: <FingerprintJS visitorId>`, a 32-char hex string that is stable per browser. Use it, together with the IP, as the rate-limit key. A client can forge it, so never use it for auth.
- There is no authentication today. `app/composables/useApi.ts` has a commented-out `Authorization: Bearer <token>` hook (token read from cookie `auth_token`) for future admin use.

### Retries

The shared client retries **once** after 400 ms on `408, 429, 503, 504`. Both current endpoints opt out (`retry: 0`), so a POST is never sent twice by the client. Any future GET endpoint will be retried, so keep GETs idempotent.

### Error body (required for every non-2xx)

```ts
{
  statusCode: number
  message: string                     // human-readable, safe to show the end user
  errors?: Record<string, string[]>   // per-field messages, used with 422
}
```

Parsed by `app/utils/apiError.ts`. Important:
- `message` **must be a string**. Some UI paths display it verbatim to users who read Uzbek or Russian. Don't return NestJS `ValidationPipe`'s default array `message`; flatten it, or use an `exceptionFactory`.
- The frontend currently treats `429` (rate limit) and `400` (generic invalid data) specially. Anything else displays `message`.
- For 422, the frontend has a helper (`isValidationError`) that expects `errors` keyed by request field name, but no page uses it yet.

### Rate limiting

Return `429` with the standard error body. The UI then disables the submit button for 60 s. Suggested: `@nestjs/throttler`, keyed by `X-Fingerprint` + IP.

### CORS

Browser origins that call the API:
- dev: `http://localhost:3009` (the Nuxt dev server port is set in `nuxt.config.ts`)
- staging and production: the frontend domains of each environment (not in this repo; it uses `@vercel/analytics`, so it is likely deployed on Vercel). Ask DevOps for the exact list.

Allow methods `GET, POST, OPTIONS`; headers `Content-Type, Accept, X-Fingerprint` (add `Authorization` later). `X-Fingerprint` makes every POST a preflighted request, so `OPTIONS` must return 2xx.

### Locales

The site is in Uzbek (`uz`, default) and Russian (`ru`); English exists but is disabled. Some fields carry **localized labels** (see `productType` in [orders.md](./orders.md)). The frontend doesn't send a locale header. If the backend ever returns user-facing text, ask for a locale parameter to be added.

### Timezone

Dates are sent as plain `YYYY-MM-DD` with no time zone. Interpret them in `Asia/Tashkent`.

## Candidate endpoints (data the frontend hardcodes today)

None of these are called yet. They're listed so the backend can plan for them; build them only on request.

- **Services:** `app/data/services.ts` (`SERVICE_STATIC`: icon + image URL per service). Titles, descriptions and product lists live in `i18n/locales/*.json` under `services`.
- **Portfolio:** `app/data/portfolio.ts` (`PORTFOLIO_IMGS`: 12 image URLs). Titles, categories and filters live in the locale files under `portfolio`.
- **Promo codes:** `app/pages/order.vue` checks `HUMO10` (10%), `YANGI15` (15%) and `TOSHKENT20` (20%) entirely client-side, and the UI marks it "coming soon". A real version would need a validate endpoint and a `promoCode` field on the order.
- **Testimonials and FAQ:** these exist only in the locale files.

## Backend notes
<!-- Owned by the backend team/agent. Not overwritten by regeneration. -->
