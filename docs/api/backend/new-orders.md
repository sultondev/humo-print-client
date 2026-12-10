# New orders API (backend → frontend)

> Generated from print-erp-back source on 2026-12-09 by the frontend-api-explainer skill.

## Summary

A "new order" is a request from the website's order form. Staff then accept it (which creates a real ERP order) or reject it.
The public site uses only `POST /api/v1/new-orders`. The other routes are for the ERP admin and need a JWT.

## POST /api/v1/new-orders

**Auth:** public  ·  **Rate limit:** 5/min per IP, plus a 60 s lock per visitor after a successful submit  ·  **Encoding:** `multipart/form-data` (website) or `application/json` (no file)
**Headers:** `X-Fingerprint: <FingerprintJS visitorId>` (required)

### Request

| Field | In | Type | Required | Rules | Example |
|---|---|---|---|---|---|
| `name` | body | string | yes | trimmed, 1–100 chars | `Ali Valiyev` |
| `phone` | body | string | yes | spaces/dashes/parentheses removed, then must match `^\+998\d{9}$` | `+998901234567` |
| `productType` | body | string | yes | canonical value (`Business Card`, `Catalogue`, `Banner`, `Flyer`, `Sticker`, `Mug / Souvenir`, `Packaging`, `Other`) **or** any uz/ru/en label from the website's `order.product_options`, case-insensitive. Stored as canonical | `Vizitka` |
| `quantity` | body | integer (a string in multipart) | yes | 1–1 000 000, whole number | `500` |
| `requiredDate` | body | string | no | `YYYY-MM-DD`, a real date, not before today (Asia/Tashkent). Omit when empty | `2026-12-20` |
| `note` | body | string | no | trimmed, ≤ 2000 chars. Omit when empty | `Matte paper` |
| `file` | multipart part | file | no | one file, extension `.pdf .ai .jpg .jpeg .png`, ≤ 50 MB | `logo.pdf` |

Any other field (including `fileUrl` and `status`) → 400.

### Response 201
```json
{
  "success": true,
  "data": {
    "id": "0b6f1c1e-6a3e-4c55-9a51-1d9b8f2f4c10",
    "name": "Ali Valiyev",
    "phone": "+998901234567",
    "productType": "Business Card",
    "quantity": 500,
    "requiredDate": "2026-12-20",
    "note": "Matte paper",
    "fileUrl": null,
    "fileName": "logo.pdf",
    "status": "new",
    "createdAt": "2026-12-09T10:00:00.000Z",
    "updatedAt": "2026-12-09T10:00:00.000Z"
  }
}
```
- `productType` comes back canonical (English), whatever label was sent.
- `fileName` is the original upload name, or `null`.
- The file itself is private, and the public site has no way to fetch it.

### Errors

| Status | When | message |
|---|---|---|
| 400 | Any field invalid | e.g. `phone must be +998 followed by 9 digits`, `productType must be one of the following values: …`, `requiredDate cannot be in the past` (several are joined with `, `) |
| 400 | Bad file type | `Unsupported file type. Allowed: .pdf, .ai, .jpg, .jpeg, .png` |
| 400 | File > 50 MB | `File is larger than 50 MB` |
| 400 | No `X-Fingerprint` | `Missing X-Fingerprint header.` |
| 429 | Repeat within 60 s / > 5 per min | `You have already submitted a request. Please wait before trying again.` or `ThrottlerException: Too Many Requests` |
| 503 | File storage unavailable | `File uploads are temporarily unavailable.` / `File upload failed. Please try again later.` |

### Example
```bash
curl -X POST "$API/api/v1/new-orders" \
  -H "X-Fingerprint: a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6" \
  -F name="Ali Valiyev" -F phone="+998901234567" -F productType="Vizitka" \
  -F quantity="500" -F requiredDate="2026-12-20" -F file=@logo.pdf
```

## Admin routes (ERP admin; `Authorization: Bearer <jwt>`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/new-orders?page&limit&search&status` | Paginated list (`status`: `new`, `in_progress`, `done`, `cancelled`) |
| GET | `/api/v1/new-orders/:id` | One order |
| GET | `/api/v1/new-orders/:id/file` | **New.** Returns `{ "success": true, "data": { "url", "fileName", "expiresIn": 3600 } }`, a 1-hour signed download URL that saves the file under its original name. 404 if there's no file; 400 if `id` isn't a UUID |
| PATCH | `/api/v1/new-orders/:id` | Update. Same rules as create, plus `status` and an external `fileUrl` |
| POST | `/api/v1/new-orders/:id/accept` | Create an ERP order from it |
| POST | `/api/v1/new-orders/:id/reject` | Reject it, with an optional reason |
| DELETE | `/api/v1/new-orders/:id` | Delete it, including the stored file (204) |

## Changes since last version
- First version of this file.
- Compared with the previous API: multipart and file upload are now supported, localized `productType` labels are accepted, `phone`, `quantity` and `requiredDate` are strictly validated, and `fileUrl` can no longer be set on create. Failed submits no longer lock the visitor out, and the lock is now per route.

## Frontend notes
<!-- Owned by the frontend team/agent. Not overwritten by regeneration. -->
