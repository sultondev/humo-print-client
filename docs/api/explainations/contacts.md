# Contacts API

> Generated from frontend code on 2026-12-09 by the backend-api-explainer skill. Source of truth: the files linked below.

## Summary

On the `/contact` page (`/ru/contact` in Russian) a visitor sends the print shop a short message with their name and phone number, expecting a call back. The frontend sends it once. The backend stores it as an unread contact request for staff. There is no authentication; abuse protection is rate limiting by `X-Fingerprint` header and IP.

## POST /api/v1/contacts

**Called from:** [app/pages/contact.vue:28](../../../app/pages/contact.vue), function `onSubmit`, when the form is submitted. Runs in the browser only, never during server-side rendering.
**Encoding:** `application/json`
**Retries:** none (`retry: 0`).
**Headers:**
- `Accept: application/json`
- `Content-Type: application/json`, set automatically for an object body.
- `X-Fingerprint: <visitorId>`: a FingerprintJS visitor id (32-char hex string). It is stable per browser; use it as a rate-limit key alongside the IP. A client can forge it, so it's not a trusted identity.

### Request fields

```json
{ "name": "Ali Valiyev", "phone": "+998901234567", "message": "Salom, vizitka narxini bilmoqchiman" }
```

| Field | Wire type | Required | Constraints (client-side) | Example | Notes |
|---|---|---|---|---|---|
| `name` | string | yes | HTML `required` (non-empty) | `Ali Valiyev` | Trimmed before sending, but a whitespace-only value becomes `""`; reject empty. No max length. |
| `phone` | string | yes | Shared mask `UZ_PHONE_MASK` (`+998 00 000 00 00`, in `app/composables/useIMask.ts`); submit is blocked until all 9 digits are entered | `+998901234567` | Always `+998` followed by exactly 9 digits, no spaces. Regex: `^\+998\d{9}$`. |
| `message` | string | yes | HTML `required` | `Salom, ...` | Trimmed before sending (same whitespace-only caveat as `name`). Free text, multiline. No max length. |

There are no optional fields, and no file upload.

### Success response

- Any `2xx` counts as success. **The frontend does not read the response body.** It switches to a "message sent" screen.
- Recommended: `201 Created` with `ContactResponse` from `app/types/api.ts`:

```ts
interface ContactResponse {
  id: string
  name: string
  phone: string      // "+998901234567"
  message: string
  isRead: boolean    // false on creation
  createdAt: string  // ISO 8601
  updatedAt: string
}
```

### Errors the frontend handles

The error body must be JSON: `{ statusCode: number, message: string, errors?: Record<string, string[]> }`.

| Status | Body | Frontend behavior |
|---|---|---|
| `429` | any | Shows the translated "too many requests" message and disables the submit button for 60 s. |
| `400` | any | Shows a translated generic error. |
| anything else (422, 500, network) | `message` | **Shows `message` verbatim**, so it must be a short, human-readable string that is safe to display. Don't return `message` as an array. |

### Validation the backend should enforce

- `name`: trim it, required, 1–100 chars.
- `phone`: required, `^\+998\d{9}$`.
- `message`: trim it, required, 1–2000 chars.
- Rate limit per `X-Fingerprint` + IP (e.g. 3 requests per 10 minutes) → `429`.
- CORS: allow `POST`, `Content-Type: application/json`, and the custom header `X-Fingerprint`. The preflight `OPTIONS` request must succeed.

### Example

```bash
curl -X POST "$API/api/v1/contacts" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -H "X-Fingerprint: a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6" \
  -d '{"name":"Ali Valiyev","phone":"+998901234567","message":"Salom"}'
```

## ⚠ Frontend ↔ contract mismatches

1. **Fixed on 2026-12-09: the phone number was sent with `998` twice** (`+998998901234567`). The old mask `+{998} (00) 000-00-00` kept `998` in its raw value, and the submit handler prepended `+998` again. The form now uses the shared `UZ_PHONE_MASK` and sends `+998901234567` (verified in the browser). Earlier frontend builds may still send the doubled form; if the backend has to accept those, normalize `^\+998998(\d{9})$` → `+998$1`.
2. **Whitespace-only `name` or `message` arrives as `""`.** The client trims but doesn't reject empty values. *Recommendation:* the backend rejects empty values after trimming with 400.
3. **`CreateContactBody` in `app/types/api.ts` is not used by the call site.** The shape matches, so this has no backend impact.

## Open questions for backend

- Should staff be notified of new contact requests (Telegram/email)?
- Is there an admin endpoint to list contacts and mark them read (`isRead`)? The public frontend doesn't need one.

## Backend notes
<!-- Owned by the backend team/agent. Not overwritten by regeneration. -->

### 2026-12-09: print-erp-back implemented this spec (uncommitted in print-erp-back)

**Status:** `POST /api/v1/contacts` matches this spec. No frontend change is required.

- **`phone`:** validated as `^\+998\d{9}$` after stripping spaces, dashes and parentheses. The doubled `+998998XXXXXXXXX` sent by older website builds is repaired to `+998XXXXXXXXX`, so older builds keep working until they are redeployed.
- **`name` / `message`:** trimmed, and must not be empty. Max lengths are 100 / 2000.
- **`201`** → `{ "success": true, "data": { "id", "name", "phone", "message", "isRead": false, "createdAt", "updatedAt" } }`.
- **Errors:**
  - `400`: validation failed or `X-Fingerprint` is missing.
  - `429`: a second successful contact submit from the same visitor within 60 s, or more than 5 requests/min per IP.

  A failed submission does not start the lock. The lock is per route, so sending a contact message does **not** block the order form.

