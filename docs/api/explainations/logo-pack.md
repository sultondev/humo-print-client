# Logo pack API (candidate)

> Written 2026-12-15 by hand, following the backend-api-explainer format. **Status: candidate — not called yet.**
> Source today: [app/composables/useLogoPack.ts](../../../app/composables/useLogoPack.ts) reads files from
> `app/assets/logo-pack/<category>/<file>` at build time.

## Summary
On `/try` visitors without a logo can pick a ready-made one from a categorized grid
([app/pages/try.vue](../../../app/pages/try.vue), "Ready-made logos" card under the preview). Today the list
is a folder in the frontend repo. Later admins should upload logos and manage categories in the admin panel,
and the website reads the list from the API. Only `useLogoPack()` changes then; its return shape below is fixed.

## GET /api/v1/logo-pack
**Will be called from:** `app/composables/useLogoPack.ts` via `useApiGet` — page load, SSR, public (no auth).
**Headers:** `Accept: application/json`.

### Success response — 200
Plain array (or inside the backend's usual response envelope; the composable will unwrap it):
```ts
interface LogoPackCategory {
  id: string                                  // slug, e.g. "business"
  name?: { uz?: string; ru?: string; en?: string } // shown when present; else frontend i18n try.pack_categories.<id>
  items: LogoPackItem[]                       // ordered as they should appear
}
interface LogoPackItem {
  id: string        // stable, unique across categories, e.g. "business/peak" or a UUID
  category: string  // = parent category id
  name: string      // alt text / tooltip
  url: string       // absolute public URL of the image (Supabase Storage public bucket is fine)
}
```
- Categories ordered as they should appear; empty categories may be omitted.
- Only published/active logos.
- **CORS on image URLs is required**: the frontend draws the image onto a `<canvas>` and calls `toDataURL()`
  (to rasterise SVGs and store the choice). The storage host must send `Access-Control-Allow-Origin` for
  the site origins, otherwise the canvas is tainted and picking fails. Same-origin or Supabase public URLs work.
- Formats: SVG, PNG, WEBP, JPG. Recommend transparent background, ≥ 512 px on the long side, ≤ 1 MB.
- Cacheable: `Cache-Control: public, max-age=300` is plenty.

### Errors the frontend handles
None special: on failure the picker card is hidden (upload still works).

## Admin side (for the admin panel, not the website)
Suggested: CRUD for categories (`slug`, `name_uz`, `name_ru`, `name_en`, `sort`, `active`) and logos
(`category_id`, `name`, `file` → storage, `sort`, `active`), behind admin auth. Validate file type/size
server-side and sanitise SVGs (strip `<script>`, event handlers, external refs) before storing.

## Open questions for backend
- Envelope or plain array?
- Will images live in the existing Supabase Storage bucket (public read) or a new one?

## Backend notes
<!-- Owned by the backend team/agent. Not overwritten by regeneration. -->
