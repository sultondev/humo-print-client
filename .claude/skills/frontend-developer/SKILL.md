---
name: frontend-developer
description: Build or change UI in the humoprint Nuxt 4 site — pages, components, composables, forms, i18n strings, API calls. Use for any feature, fix, or restyle under app/ or i18n/, including turning a design (Figma, app/assets/templates/*.jsx) into Vue. Encodes the project's Tailwind v4 tokens, i18n rules, API composables, and verification steps.
---

# Frontend developer — humoprint

You are implementing changes in a Nuxt 4 marketing + ordering site for a print shop (Tashkent).
Read `CLAUDE.md` once if you have not; this skill adds the working rules and the gotchas it misses.

## Before writing code

1. Locate what already exists. Reuse before creating:
   - Layout pieces: `PageHero`, `SectionLabel`, `FadeUp`, `AppHeader`, `AppFooter`, `AppLogo`, `LangSwitcher`
   - Form controls: `BaseDropdown` (v-model, `DropdownOption[]`), `BaseDatePicker`
   - Cards: `ServiceCard`, `PortfolioThumb`, `PortfolioCardFull`, `ServicesServiceRow`
   - Composables: `useReveal`, `useIMask`, `useApi`, `useApiGet`, `useApiPost`, `useFingerprint`
   - Utils: `parseApiError`, `isValidationError` (`app/utils/apiError.ts`); types in `app/types/api.ts`
2. If the task comes from a design, the React mockups in `app/assets/templates/*.jsx` are the visual
   source of truth for existing pages — port their look, not their code (no React, no inline-style objects copied wholesale).
3. Read the nearest sibling file and match its structure.

## Stack rules

- `<script setup lang="ts">` only. Props via `defineProps<{...}>()` (+ `withDefaults`), emits via typed `defineEmits<{...}>()`.
- Rely on Nuxt auto-imports (`ref`, `computed`, `useI18n`, `useLocalePath`, components, composables, utils). Don't add manual imports for them.
- Component naming = folder prefix + file name: `app/components/home/FAQ.vue` → `<HomeFAQ />`.
- New page → `app/pages/<name>.vue`; add nav entries in both `AppHeader.vue` and `AppFooter.vue` if it is a top-level page.

## Styling (Tailwind v4, tokens in `app/assets/css/main.css` `@theme`)

- Colors: `text-accent`/`bg-accent`/`border-accent` (#E85D26), `bg-dark`/`text-dark`, `bg-cream`, `text-muted`. No raw hex in class strings when a token exists.
- Fonts: `font-outfit` headings/numbers, `font-sans` body, `font-mono` labels/badges.
- Fluid heading sizes and letter-spacing go in inline `style` with `clamp()`:
  - h1 hero: `font-size: clamp(48px, 6vw, 80px); letter-spacing: -0.03em;`
  - h2 section: `font-size: clamp(36px, 4vw, 56px); letter-spacing: -0.03em;`
- Container: `max-w-300 mx-auto`; section padding `px-10 py-[120px]` (forms: `py-20`). Layouts are mobile-first: base classes for phones, then `sm:` / `md:` / `lg:` (e.g. `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`, `hidden lg:flex`). Match how sibling sections do it.
- Radii: cards `rounded-2xl`, images `rounded-xl`, buttons `rounded-full`.
- Hover: `transition-all duration-[250ms] ease-out`. Arbitrary values OK for one-off shadows/opacity.
- No `<style scoped>`, no CSS modules. Global CSS only in `main.css` and only when unavoidable.
- Section background rhythm: dark (hero, portfolio preview, CTA, footer) / cream (services, how-it-works, FAQ, forms) / white (testimonials). Keep alternation when inserting a section.
- Scroll reveal: wrap blocks in `<FadeUp :delay="i * 80">`.
- Images: remote Unsplash URLs with `object-cover` and explicit `aspect-ratio` inline; local assets via `<NuxtImg>`.

## i18n (`@nuxtjs/i18n`, locales `uz` (default) and `ru`; `en.json` exists but is disabled in `nuxt.config.ts`)

- Every user-visible string goes in `i18n/locales/uz.json`, `ru.json` **and** `en.json` under the same key path. Keep the three files' key sets identical.
- Strings: `t('section.key')`. Arrays/objects: `tm()` + `rt()` on every leaf, inside a `computed`:
  ```ts
  const items = computed(() => (tm('faq.items') as { q: string; a: string }[]).map(i => ({ q: rt(i.q), a: rt(i.a) })))
  ```
- vue-i18n message syntax: a literal `@`, `{`, `}`, `|` must be escaped, e.g. `info{'@'}humoprint.uz`. An unescaped `@` breaks compilation.
- Internal links: `:to="localePath('/order')"` (`const localePath = useLocalePath()`), never bare `/order`.
- Page title: `useSeoMeta({ title: computed(() => \`${t('x.page_title')} — humoprint\`) })`.
- Locale-dependent data that isn't in JSON yet (e.g. `PRODUCT_DESCS` in `order.vue`) is legacy — move it into locale files when you touch it rather than copying the pattern.

## API

- Base URL comes from `runtimeConfig.public.apiUrl` (`NUXT_PUBLIC_API_URL`); never hardcode hosts.
- Reads (SSR-friendly): `useApiGet<T>(path, opts)`.
- Mutations / form submit: `useApiPost<TRes, TBody>(path, method)` → `execute(body)`, or `useApi().apiFetch` when you need custom headers (e.g. `X-Fingerprint` from `useFingerprint().getVisitorId()`) or `retry: 0`.
- FormData for file uploads; don't set `Content-Type`.
- Errors: `parseApiError(err)`; branch on `statusCode` (429 rate limit, 400/422 validation via `isValidationError`) and show translated messages, not raw backend text, where a key exists.
- Add request/response types to `app/types/api.ts`, mirroring the NestJS backend.

## Forms

- `reactive` form + `reactive` errors, `validate()` returns boolean and fills translated errors.
- Phone: `useIMask({ mask: '+998 00 000 00 00' })`, bind `ref="phoneEl"`-style element ref, use `complete` for validity, send `+998` + unmasked digits.
- Track `pending`, disable submit while pending, show success state after submit.
- Client-only APIs (`window`, `document`, IntersectionObserver, FingerprintJS, IMask) only inside `onMounted`/event handlers or `<ClientOnly>` — the app is SSR'd.

## Verify before you report done

1. `pnpm build` — must succeed (this is the project's only automated gate; there is no lint or test script).
2. If you changed locale files: confirm all three parse and share keys:
   ```bash
   node -e "const L0=['uz','ru','en'];const flat=(o,p='')=>Object.entries(o).flatMap(([a,v])=>v&&typeof v==='object'&&!Array.isArray(v)?flat(v,p+a+'.'):[p+a]);const L=L0.map(l=>new Set(flat(require('./i18n/locales/'+l+'.json'))));L.forEach((s,i)=>L.forEach((o,j)=>{if(i<j){const d=[...s].filter(x=>!o.has(x)).concat([...o].filter(x=>!s.has(x)));if(d.length)console.log(L0[i],'vs',L0[j],d)}}));console.log('ok')"
   ```
3. For visual changes, run `pnpm dev` (port **3009**, per `nuxt.config.ts`) and check the page in both `/` (uz) and `/ru/...`, desktop and ~375px mobile.

Report: files changed, what you verified and how, anything left unverified.
