# humoprint backend API, explained for the frontend

> Generated from print-erp-back source on 2026-12-09 by its frontend-api-explainer skill. This reflects
> uncommitted print-erp-back changes that make the API accept the website's forms. The frontend implements these
> docs with its `frontend-api-implementer` skill.

## Routes the website uses

| Resource | Method | Path | Auth | Spec |
|---|---|---|---|---|
| New orders (order form) | POST | `/api/v1/new-orders` | public + `X-Fingerprint` | [new-orders.md](./new-orders.md) |
| Contacts (contact form) | POST | `/api/v1/contacts` | public + `X-Fingerprint` | [contacts.md](./contacts.md) |

All other routes (`/auth`, `/users`, `/clients`, `/orders`, `/payments`, `/production`, `/notifications`, and the admin
routes of `/new-orders` and `/contacts`) need a JWT and are for the ERP admin, not the public site.

## Global behavior

**Base URL:** the prefix is `/api/v1`.
- dev: `http://localhost:<PORT>` (the backend default is 3000; the website's `.env` sets the actual URL)
- staging: `https://api-staging.humoprint.uz`
- prod: `https://api.humoprint.uz`

In non-production environments, Swagger UI is at `/api/docs`.

**Success envelope.** Every 2xx JSON body is wrapped like this:
```json
{ "success": true, "data": <payload> }
```
Paginated lists look like this:
```json
{ "success": true, "data": [ … ], "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 } }
```
**Read `response.data`, not the body root.** `DELETE` returns `204` with no body.

**Errors.** Every non-2xx body looks like this:
```json
{ "success": false, "statusCode": 400, "message": "phone must be +998 followed by 9 digits", "error": "Bad Request", "timestamp": "2026-12-09T10:00:00.000Z", "path": "/api/v1/contacts" }
```
- `message` is always a **string**; several validation failures are joined with `, `.
- Validation errors are **400**. There is no 422 and no per-field `errors` map. If the UI needs field-level errors, ask the backend to add them.
- Unknown body fields are rejected with 400.

**JSON types to watch for:**
- `Date` columns come back as ISO-8601 strings; `date` columns as `YYYY-MM-DD`.
- `decimal` money fields come back as **strings** (`"125000.00"`).
- Nullable fields are `null`, never omitted.
- Fields marked `@Exclude` (password hashes, internal storage keys) never appear.

**Rate limiting on the public form routes:**
- At most 5 requests per minute per IP, which returns **429**.
- A `FingerprintGuard` per route:
  - A request without `X-Fingerprint` is rejected with **400**.
  - After a **successful** submission, the same fingerprint on the same route gets **429** for 60 s.
  - Failed submissions (400, 503) don't start the 60 s lock.
  - Contact and order locks are independent.
- Every other route is limited to 60 requests per minute per IP.

**CORS.**
- Allowed origins come from `CORS_ORIGIN` (default `*`).
- Requested headers are reflected, so `X-Fingerprint` and `Content-Type` pass the preflight.
- Don't send cookies or credentials from the public site.

**Auth (admin only).** `POST /api/v1/auth/login` returns a JWT; send it as `Authorization: Bearer <token>`. Roles are numeric: 1 admin, 2 manager, 3 worker.

## Frontend notes
<!-- Owned by the frontend team/agent. Not overwritten by regeneration. -->
