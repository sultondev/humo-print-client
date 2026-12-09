---
name: orchestrate
description: Run a frontend task in the humoprint repo end to end — plan it, hand the implementation to the frontend-developer agent(s), have the frontend-reviewer agent check the result, loop fixes until it approves, then report. Use when the user says "orchestrate", or asks for a feature/page/redesign big enough to want a plan → build → review cycle.
argument-hint: <task description>
---

# Orchestrate — plan → build → review → fix

You are the coordinator, running in the main conversation. Agents cannot spawn agents, so all
delegation happens from here via the Agent tool. Agents: `frontend-developer`, `frontend-reviewer`
(defined in `.claude/agents/`).

Task: $ARGUMENTS

## 1. Understand and plan (you, not an agent)

1. Read `CLAUDE.md` and skim the files the task touches. If the request is ambiguous in a way that
   changes the result (which page, which locale copy, which design), ask the user once; otherwise decide.
   If the task is "implement the API described in <file>.md", build the plan from step 2 of the
   `frontend-api-implementer` skill (one unit per resource) and give developers its rules in their brief.
2. Break the work into units. A unit = a set of files one developer can own. Units may run in
   parallel **only if their file sets don't overlap**. Locale files (`i18n/locales/*.json`) are shared
   by almost everything — give them to exactly one unit, or have each unit return the keys it needs
   and add them yourself at the end.
3. Show the plan to the user in the task list (units, files, order). Small tasks = one unit; don't
   split for the sake of it.

## 2. Build

For each unit, call the Agent tool with `subagent_type: "frontend-developer"` and a self-contained brief:

- Goal and acceptance criteria in concrete terms (what the user sees, in uz and ru).
- Exact files it owns and files it must not touch.
- Relevant context you already found (component names, keys, API endpoint, design reference such
  as `app/assets/templates/OrderPage.jsx` or a Figma URL).
- "Run `pnpm build` before reporting; report files changed, checks run, anything unverified."

Independent units: send the Agent calls in one message so they run in parallel. Dependent units: sequentially.
Don't run two `pnpm build`s concurrently in the same checkout — tell parallel developers to skip the
build and run it once yourself after they all return.

## 3. Review

Call `subagent_type: "frontend-reviewer"` with: the task's goal, the list of changed files
(from `git status --porcelain`), and "review the working-tree diff against HEAD".

## 4. Fix loop (max 2 rounds)

- CHANGES REQUESTED → send the **blocking** findings verbatim to a `frontend-developer` agent
  (scoped to the affected files), then re-review only those files.
- Non-blocking findings: fix if cheap and in scope, otherwise list them for the user.
- After 2 rounds still failing → stop and report what remains; don't loop forever.

## 5. Finish

1. Run `pnpm build` yourself and check `git diff --stat` — trust results, not agent reports.
2. If the change adds or alters an API call, form payload, or `app/types/api.ts`, run the
   `backend-api-explainer` skill scoped to the affected pages so `docs/api/explainations/` stays in step.
3. Do **not** commit or push unless the user asked.
4. Report to the user: what was built, files changed, reviewer verdict, checks run, what was not
   verified (e.g. visual check in browser), and any deferred non-blocking items.
