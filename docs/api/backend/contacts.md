# Contacts API (backend → frontend)

> Generated from print-erp-back source on 2026-12-09 by the frontend-api-explainer skill.

## Summary

A contact message comes from the website's contact form. Staff read it in the ERP admin. The public site uses only `POST /api/v1/contacts`.

## POST /api/v1/contacts

**Auth:** public  ·  **Rate limit:** 5/min per IP, plus a 60 s lock per visitor after a successful submit (independent of the order form)  ·  **Encoding:** `application/json`
**Headers:** `X-Fingerprint: <FingerprintJS visitorId>` (required)

### Request

| Field | In | Type | Required | Rules | Example |
|---|---|---|---|---|---|
| `name` | body | string | yes | trimmed, 1–100 chars | `Ali Valiyev` |
| `phone` | body | string | yes | spaces/dashes/parentheses removed, and `+998998XXXXXXXXX` repaired to `+998XXXXXXXXX`; must then match `^\+998\d{9}$` | `+998901234567` |
| `message` | body | string | yes | trimmed, 1–2000 chars | `Salom` |

### Response 201
```json
{ "success": true, "data": { "id": "…", "name": "Ali Valiyev", "phone": "+998901234567", "message": "Salom", "isRead": false, "createdAt": "…", "updatedAt": "…" } }
```

### Errors

| Status | When | message |
|---|---|---|
| 400 | Invalid field | e.g. `phone must be +998 followed by 9 digits`, `message should not be empty` |
| 400 | No `X-Fingerprint` | `Missing X-Fingerprint header.` |
| 429 | Repeat within 60 s / > 5 per min | `You have already submitted a request. Please wait before trying again.` |

### Example
```bash
curl -X POST "$API/api/v1/contacts" -H "Content-Type: application/json" \
  -H "X-Fingerprint: a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6" \
  -d '{"name":"Ali Valiyev","phone":"+998901234567","message":"Salom"}'
```

## Admin routes (JWT)
`GET /api/v1/contacts?page&limit&search&isRead`, `GET /:id`, `PATCH /:id`, `PATCH /:id/read`, `DELETE /:id` (204).

## Changes since last version
- First version of this file. Compared with the previous API: phone, name and message are now validated and trimmed, the doubled country code is repaired, and a failed submit no longer locks the visitor out.

## Frontend notes
<!-- Owned by the frontend team/agent. Not overwritten by regeneration. -->
