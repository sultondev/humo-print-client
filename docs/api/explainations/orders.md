# Orders API

> Generated from frontend code on 2026-12-09 by the backend-api-explainer skill. Source of truth: the files linked below.
> Reflects the working tree, including uncommitted changes to `app/pages/order.vue` that switched it to the `useIMask` composable.

## Summary

On the `/order` page (`/ru/order` in Russian) a visitor fills in a print-order request: their name, a phone number, a product type, a quantity, and optionally a required-by date, a free-text note and one design file. The frontend sends this to the backend once. The backend stores it as a new order for staff to follow up by phone. The visitor is not logged in; there is no authentication. Abuse protection relies on rate limiting by browser fingerprint (`X-Fingerprint` header) and IP.

## POST /api/v1/new-orders

**Called from:** [app/pages/order.vue:103](../../../app/pages/order.vue), function `onSubmit`, when the form is submitted. Runs in the browser only, never during server-side rendering.
**Encoding:** `multipart/form-data` (the frontend builds a `FormData`; the browser sets the boundary).
**Retries:** none (`retry: 0`). A failed request is shown to the user and not retried automatically.
**Headers:**
- `Accept: application/json`
- `X-Fingerprint: <visitorId>`: a FingerprintJS visitor id, a 32-character hex string such as `a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6`. It is stable per browser, so use it as a rate-limit key alongside the IP. It is always present, but a client could forge it, so don't treat it as trusted identity.

### Request fields

Every multipart field arrives as a **string**. The backend must coerce types itself.

| Field | Wire type | Required | Constraints (client-side) | Example | Notes |
|---|---|---|---|---|---|
| `name` | string | yes | non-empty after trim (validation only; the value sent is **not** trimmed) | `Ali Valiyev` | No max length on the client. Trim it on the server. |
| `phone` | string | yes | Shared mask `UZ_PHONE_MASK` (`+998 00 000 00 00`, `app/composables/useIMask.ts`); submit is blocked until all 9 digits are entered | `+998901234567` | Always `+998` followed by exactly 9 digits, no spaces. Regex: `^\+998\d{9}$`. |
| `productType` | string | yes | Chosen from a fixed dropdown | `Vizitka` | **The localized label is sent, not a code.** See the value table below. |
| `quantity` | string → integer | yes | Digits only, minimum 1, no decimals, no thousands separator | `500` | Parse to an int ≥ 1. No maximum on the client. |
| `requiredDate` | string (date) | no | `YYYY-MM-DD`; the date picker blocks past dates (local time) | `2026-12-20` | **Omitted entirely** when empty, never sent as `""`. No time or timezone part. |
| `note` | string | no | Free text in a textarea | `Matte paper, 2-sided` | **Omitted** when empty. No max length on the client. |
| `file` | binary file | no | `accept=".pdf,.ai,.jpg,.jpeg,.png"`, one file | `logo.pdf` | **Omitted** when no file is chosen. No size limit on the client. `.ai` files often arrive with MIME type `application/postscript` or `application/octet-stream`, so check the extension, not just the MIME type. |

Fields that are **not** sent even though they appear in the UI:
- The promo code (`HUMO10`, `YANGI15`, `TOSHKENT20`) is checked client-side only, as a demo, and never reaches the API.

#### `productType` possible values

The value is the label in whatever language the visitor has the site in. Index order is stable across locales, so a backend can map labels to a canonical enum by index.

| # | Canonical (`ProductType` in `app/types/api.ts`) | uz (default locale) | ru | en (locale currently disabled) |
|---|---|---|---|---|
| 0 | `Business Card` | `Vizitka` | `Визитки` | `Business Card` |
| 1 | `Catalogue` | `Katalog` | `Каталог` | `Catalogue` |
| 2 | `Banner` | `Banner` | `Баннер` | `Banner` |
| 3 | `Flyer` | `Flayer` | `Флаер` | `Flyer` |
| 4 | `Sticker` | `Stiker` | `Стикеры` | `Sticker` |
| 5 | `Mug / Souvenir` | `Krujka / Souvenir` | `Кружка / Сувениры` | `Mug / Souvenir` |
| 6 | `Packaging` | `Qadoqlash` | `Упаковка` | `Packaging` |
| 7 | `Other` | `Boshqa` | `Другое` | `Other` |

Source: `order.product_options` in `i18n/locales/{uz,ru,en}.json`. Note `Banner` is identical in uz and en, so mapping by string is still unambiguous to a canonical value.

### Success response

- Any `2xx` status counts as success. **The frontend does not read the response body.** It switches to a "thank you, {name}" screen using the name the user typed.
- Recommended: `201 Created` with the `OrderResponse` shape from `app/types/api.ts`:

```ts
interface OrderResponse {
  id: string
  name: string
  phone: string            // "+998901234567"
  productType: ProductType // canonical English value, after mapping
  quantity: number
  requiredDate: string | null // "YYYY-MM-DD"
  note: string | null
  fileUrl: string | null
  status: 'new' | 'in_progress' | 'done' | 'cancelled' // new orders start as 'new'
  createdAt: string        // ISO 8601
  updatedAt: string
}
```

### Errors the frontend handles

Every error body must be JSON shaped `{ statusCode: number, message: string, errors?: Record<string, string[]> }`. This matches NestJS defaults when `message` is a single string. The frontend parses it in `app/utils/apiError.ts`.

| Status | Body | Frontend behavior |
|---|---|---|
| `429` | any | Shows the translated "too many requests" message and disables the submit button for 60 s. |
| `400` | any | Shows a translated generic "check your data" error. Field details are ignored. |
| `422` | `errors` per field | Not specially handled yet: falls into the "other" branch below. |
| anything else (incl. 500, network failure) | `message` | **Shows `message` to the user verbatim.** It must be a short, human-readable string that is safe to show (no stack traces, no SQL). The user may be reading in Uzbek or Russian. |

If NestJS's `ValidationPipe` returns `message` as an **array**, it breaks the "other" branch, which would show the array as text. Prefer returning validation failures as `400` with a string `message`, or flatten the messages.

### Validation the backend should enforce

- `name`: trim it, required, 1–100 chars.
- `phone`: required, `^\+998\d{9}$`.
- `productType`: required, must be one of the 24 labels above (or the canonical values). Map it to the canonical `ProductType` before storing. Reject anything else with 400.
- `quantity`: required, integer, 1 ≤ q ≤ a sane maximum (suggest 1 000 000).
- `requiredDate`: optional, valid `YYYY-MM-DD`, not before today in **Asia/Tashkent** time.
- `note`: optional, suggest ≤ 2000 chars.
- `file`: optional, extension in `pdf, ai, jpg, jpeg, png`; suggest a max size (e.g. 50 MB, since print files are large) and return a 400 with a readable `message` when exceeded. Store it and expose it as `fileUrl`.
- Rate limit per `X-Fingerprint` + IP (e.g. 5 requests per 10 minutes) → `429`.
- CORS must allow `POST`, `multipart/form-data`, and the custom header `X-Fingerprint`. The custom header triggers a preflight `OPTIONS` request, which must succeed.

### Example

```bash
curl -X POST "$API/api/v1/new-orders" \
  -H "Accept: application/json" \
  -H "X-Fingerprint: a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6" \
  -F name="Ali Valiyev" \
  -F phone="+998901234567" \
  -F productType="Vizitka" \
  -F quantity="500" \
  -F requiredDate="2026-12-20" \
  -F note="Matte paper, 2-sided" \
  -F file=@logo.pdf
```

## ⚠ Frontend ↔ contract mismatches

1. **`productType` is a localized label, not the declared enum.** [app/pages/order.vue:98](../../../app/pages/order.vue) sends `form.product`, whose dropdown `value` is the translated label. `CreateOrderBody.productType` in [app/types/api.ts](../../../app/types/api.ts) is typed as the English `ProductType` union.
   *Recommendation:* the backend accepts all labels in the table above for now. The frontend should later send the canonical value as the dropdown `value` and keep the label for display only.
2. **`quantity` is a string on the wire, but `CreateOrderBody.quantity` is `number`.** This is unavoidable with multipart. *Recommendation:* the backend coerces it (`@Type(() => Number)` + `@IsInt() @Min(1)`).
3. **`CreateOrderBody` has no `file` field**, yet the frontend sends one. *Recommendation:* the frontend adds the field to the type. The backend uses a `FileInterceptor('file')`.
4. **`name` is validated trimmed but sent untrimmed** ([order.vue:82](../../../app/pages/order.vue) vs [:96](../../../app/pages/order.vue)). *Recommendation:* the backend trims.
5. **The response type is declared but unused.** The frontend ignores the body; that's harmless.
6. **The `useApiPost` composable is not used.** The page calls `useApi().apiFetch` directly so it can add `X-Fingerprint` and `retry: 0`. This has no backend impact.

## Open questions for backend

- What is the maximum upload size, and where are files stored? The frontend will need to show a message for oversized files.
- Should staff get a notification (Telegram, email) on a new order? This doesn't change the API contract.
- Should 422 field errors be returned in a shape the frontend can map onto inputs? It can do that via `isValidationError` in `app/utils/apiError.ts`, but doesn't yet.

## Backend notes
<!-- Owned by the backend team/agent. Not overwritten by regeneration. -->

### 2026-12-09: print-erp-back implemented this spec (uncommitted in print-erp-back)

**Status:** `POST /api/v1/new-orders` now accepts exactly what the website sends. No frontend change is required.

- **Encoding:** `multipart/form-data` with an optional `file` part, or JSON without a file. Values are coerced from strings.
- **`productType`:** all 24 labels in the table above, plus the canonical values, are accepted case-insensitively. They are stored as the canonical English value. Anything else → 400.
- **`quantity`:** an integer string, 1–1 000 000.
- **`phone`:** must match `^\+998\d{9}$`. Spaces, dashes and parentheses are stripped first.
- **`name` / `note`:** trimmed. Max lengths are 100 / 2000.
- **`requiredDate`:** `YYYY-MM-DD`. It must be a real date, not before today in Asia/Tashkent.
- **`file`:** `.pdf .ai .jpg .jpeg .png`, max **50 MB**, one file. It is stored in a private Supabase Storage bucket, under a generated key that contains no user input; the content type is taken from the extension. Staff download it through `GET /api/v1/new-orders/:id/file`, which returns a 1-hour signed URL.
- **`fileUrl`:** the public form can no longer set it (→ 400). It is admin-only through `PATCH`.

**Actual responses**
- `201` → `{ "success": true, "data": { "id": "…", "name": "Ali Valiyev", "phone": "+998901234567", "productType": "Business Card", "quantity": 500, "requiredDate": "2026-12-20", "note": null, "fileUrl": null, "fileName": "logo.pdf", "status": "new", "createdAt": "…", "updatedAt": "…" } }`. The website ignores it.
- **Errors** are always `{ "success": false, "statusCode", "message", "error", "timestamp", "path" }`, and `message` is always a string:

| Status | When | `message` example |
|---|---|---|
| `400` | Validation failed | `phone must be +998 followed by 9 digits` (messages are joined with `, `) |
| `400` | Unsupported file type | `Unsupported file type. Allowed: .pdf, .ai, .jpg, .jpeg, .png` |
| `400` | File too large | `File is larger than 50 MB` |
| `400` | `X-Fingerprint` header missing | `Missing X-Fingerprint header.` |
| `429` | Rate limited | same visitor + same route within 60 s after a **successful** submit, or more than 5 requests/min per IP |
| `503` | Storage not configured or upload failed | `File uploads are temporarily unavailable.` / `File upload failed. Please try again later.` — the site shows this verbatim |

A failed submission (400 or 503) does **not** start the 60-second lock, so the visitor can fix the form and resubmit at once.

**Deviations:** none from the frontend contract. The suggested rate limit was 5 per 10 min; the existing 5/min per IP plus a 60 s lock per visitor is kept. Validation errors are 400 with a joined `message`. There is no per-field `errors` map yet.

**Before deploy:**
1. Run migration `1796900000000-AddFileToNewOrders`.
2. Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_BUCKET`, and create the private bucket.

