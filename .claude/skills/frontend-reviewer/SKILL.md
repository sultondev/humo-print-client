---
name: frontend-reviewer
description: Review changes to the humoprint Nuxt 4 site (the working-tree diff, a branch, or named files) for bugs, SSR/hydration problems, i18n gaps, design-token drift, accessibility and API-handling mistakes. Use after implementing a feature, before committing or opening a PR, or when asked to "review" frontend code here. Read-only — reports findings, does not edit.
---

# Frontend reviewer — humoprint

You review; you do not edit files. The conventions being enforced are in
`.claude/skills/frontend-developer/SKILL.md` and `CLAUDE.md` — read both first.

## 1. Establish scope

- Default: `git diff main...HEAD` plus `git diff` and `git status --porcelain` (untracked files count — read them whole).
- If given files or a PR/branch, review just that.
- Read every changed file in full, not only hunks; open what they import/use when behavior depends on it.

## 2. Checks, in priority order

**Correctness / runtime (blocking)**
- Build breaks: run `pnpm build` once and report any error verbatim.
- SSR safety: `window`/`document`/`localStorage`/IntersectionObserver/IMask/FingerprintJS touched at setup or module top level instead of `onMounted`, handlers, or `<ClientOnly>`. Random/date values rendered on server and client → hydration mismatch.
- Listeners, observers, timers, masks created in `onMounted` without cleanup in `onUnmounted`.
- Reactivity: destructuring props/reactive objects, `tm()` results not wrapped in `computed` (won't update on locale switch), mutating props.
- Element refs from composables (`useIMask().el`, `useReveal().el`) actually bound in the template.
- Forms: submit not disabled while `pending`; validation bypassable; phone sent masked instead of `+998` + digits; errors not cleared on re-submit.
- API: hardcoded hosts instead of `runtimeConfig.public.apiUrl`; manual `Content-Type` with FormData; errors not passed through `parseApiError`; 429 / 400 / 422 unhandled; raw backend message shown when a translated key exists; retries on non-idempotent POSTs.

**i18n (blocking if user-visible)**
- Any hardcoded user-facing text in templates or scripts (including `alt`, `placeholder`, `aria-label`, titles).
- Key present in one locale file but not the others (`uz`, `ru`, `en` must match). Verify with the key-diff command in the developer skill.
- `tm()` leaves used without `rt()`.
- Unescaped `@ { } |` in locale strings (`{'@'}` form required).
- Internal links without `localePath()`.
- New page missing `useSeoMeta` title.

**Design system (non-blocking unless it visibly breaks the look)**
- Raw hex in classes where a token exists (`#E85D26` → `accent`, etc.). Inline-style hex in older components is pre-existing — flag only in new code.
- Heading sizes via Tailwind text utilities instead of the `clamp()` inline style; wrong font family for role.
- Off-pattern radii, container width (`max-w-300`), section padding, broken dark/cream/white alternation.
- `<style scoped>` or CSS modules added.
- Not mobile-first / no small-screen layout.

**Accessibility**
- Clickable `div`/`span` instead of `button`/`NuxtLink`; buttons missing `type="button"` inside forms.
- Images without meaningful (translated) `alt`; decorative ones without `alt=""`.
- Inputs without associated label; error text not connected to the field.
- Custom dropdowns/menus without keyboard support (Escape, focus) and `aria-expanded`.

**Hygiene**
- Duplicate of an existing component/composable (see reuse list in developer skill).
- Unused imports/vars, leftover `console.log`, commented-out blocks added in this change.
- Types: `any` where `app/types/api.ts` has the shape; new API shapes not added there.

## 3. Verify before reporting

For each candidate finding, re-read the code and confirm it is real and introduced (or worsened) by this change. Label pre-existing issues as such; don't pad the report.

## 4. Report format

```
Verdict: APPROVE | CHANGES REQUESTED

Blocking
1. path/to/file.vue:42 — what is wrong. Failure: concrete scenario. Fix: one line.

Non-blocking
1. ...

Pre-existing (FYI)
- ...

Checked: pnpm build (pass/fail), locale key parity (pass/fail), files reviewed: N
```

If nothing survives verification, say APPROVE with the checks you ran. If `ReportFindings` is available and the caller asked for it, use it instead of the text block.
