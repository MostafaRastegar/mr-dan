# Plan: UI Redesign — warm & educational, light-only, phased

Goal: make the whole product look like one designed system (warm, lively, education-brand feel — Duolingo/Saramad direction) and fix navigation IA, using antd 6 tokens as the single source of visual truth. Light theme only. RTL preserved. No dark mode.

## Current-state findings (concrete)

- `src/components/providers.tsx` defines 7 ad-hoc tokens; brand color `#1f7a4d` fights with `teal-600/700` Tailwind classes used in nav, chat bubbles, home, focus rings.
- Color/spacing hard-coded per page: `slate-*` neutrals, mixed `rounded-lg/xl/2xl`, hand-rolled cards in dashboard widgets, chat (`h-[62dvh]` bubbles), plain login form, centered `max-w-md` home.
- IA: advising nav heading "تنظیمات" is a misc bucket (chat, nutrition, homework, profile); admin header renders 11 links in one wrapping row (9 catalog links ungrouped).
- Mock infra already exists: `UI_MOCK=1` (+`UI_MOCK_EMPTY`, `UI_MOCK_FAIL`) swaps fakes in `src/server/container.ts`; fakes cover advising, counselor, admin, catalog. Backend stage = adapter swap only.

Prior findings: none

## Design-token contract (written once, applied everywhere)

Antd 6 root tokens in `src/components/providers.tsx` (the only theme source):

```ts
token: {
  fontFamily: "var(--font-vazirmatn), Vazirmatn, Tahoma, ui-sans-serif, system-ui, sans-serif",
  colorPrimary: "#16a34a",      // lively green (green-600); all teal-* classes migrate here
  colorInfo: "#2e7cd6",
  colorWarning: "#d97706",      // warm amber (was #b7791f)
  colorError: "#dc2626",        // was #d6455d
  colorTextBase: "#232b45",
  colorBgLayout: "#faf8f3",     // warm cream, unchanged
  colorBgContainer: "#ffffff",
  colorBorderSecondary: "#eee9df", // warm hairline
  colorLink: "#16a34a",
  borderRadius: 12, borderRadiusLG: 16, borderRadiusSM: 8,
  controlHeight: 36,            // friendlier tap density (SM stays 32 for tables)
  fontSize: 14,
},
components: {
  Menu: { itemSelectedBg: "#e6f4ec", itemSelectedColor: "#15803d" },
  Button: { fontWeight: 600 },
  Card: { paddingLG: 24 },
}
```

Tailwind 4 interplay — `src/app/globals.css` gains an `@theme` block mirroring the antd palette so views use token classes, never raw hex:

```css
@theme {
  --color-brand-50: #f0fdf4;  --color-brand-100: #dcfce7; --color-brand-600: #16a34a;
  --color-brand-700: #15803d; --color-brand-800: #166534;
  --color-accent-400: #fbbf24; --color-accent-500: #f59e0b;   /* amber highlights, sparing */
  --color-cream: #faf8f3; --color-ink: #232b45; --color-hairline: #eee9df;
  --radius-card: 16px;
}
```

Rules: `bg-brand-600`, `text-ink`, `bg-cream`, `border-hairline`, `rounded-2xl` (= 16px). Slate only for body text shades (`slate-500/600/700`). No `text-teal-*` / `bg-teal-*` / raw hex outside `providers.tsx` and `globals.css`. Accent amber: max one focus accent per view (grading rings, streak marks).

## Stage UI (mock) — all phases below run under `UI_MOCK=1` (plus `UI_MOCK_EMPTY=1`, `UI_MOCK_FAIL=1` state demos). No DB writes, no real Server Actions, no schema change. Data flows through the existing ports/types; fakes already wired in `container.ts`.

### Phase 0 — tokens + app shell (first dispatch, blocks everything)

Files:
- Edit `src/components/providers.tsx` — full token set above + component tokens.
- Edit `src/app/globals.css` — `@theme` block, warm focus ring, font stack.
- Edit `src/app/(advising)/advising-nav.config.ts` — regroup IA: داشبورد / مطالعه (برنامه هفتگی، تکالیف، نمرات، آزمون‌ها) / مشاور هوشمند (chat) / زندگی (تغذیه، وقت آزاد، بودجه) / حساب (پروفایل) / مشاور (counselor*) / مدیریت. Same hrefs, labels, testIds, roles/capabilities (architecture test syncs roles — do not touch them).
- Edit `src/app/(advising)/advising-nav.view.tsx`, `advising-bottom-bar.view.tsx` — brand block "mr-dan." top of rail, token-colored active state (`bg-brand-600`), grouped headings, icons per group.
- Edit `src/app/(advising)/layout.tsx`, `src/app/admin/layout.tsx` — shell chrome: cream canvas, warm header, admin catalog links folded into one "کاتالوگ" dropdown (antd `Dropdown`) with the 4 non-catalog links inline.
- Edit `src/app/layout.tsx` — `viewport.themeColor` stays `#faf8f3`.

Verification: `pnpm typecheck && pnpm lint && pnpm test -k architecture && pnpm build`; demo `UI_MOCK=1 pnpm dev`.

### Phase 1 — advising area (batched dispatches)

- 1a: dashboard + `_components/*` widgets (greeting hero on brand-600 with subtle accent, antd `Card` + `Skeleton` loading, `Empty` states) — `src/app/(advising)/dashboard/**`.
- 1b: chat — `src/app/(advising)/chat/**`: token bubbles (user = brand-600, assistant = white + hairline), antd `Input.Button` composer, source list styling, streaming indicator token-colored. Keep `data-testid`s and SSE contract untouched.
- 1c: exams, grades, schedule, homework — `src/app/(advising)/{exams,grades,schedule,homework}/**`: antd `Table`/`Card`, token pagination, consistent page heading (`Typography.Title` level 3 + Persian subtitle).
- 1d: nutrition, leisure, budget, profile — same card system.
- 1e: counselor — `src/app/(advising)/counselor{,/requests,/students/**}/**`.

### Phase 2 — admin (batched)

- 2a: `src/app/admin/{dashboard,users,knowledge}/**`.
- 2b: 9 catalog pages + `exams/[examId]` — `src/app/admin/catalog/**`. These already share a list+modal pattern; restyle once, apply identically.

### Phase 3 — auth + home

- `src/app/(auth)/{login,register}/**`: split card — brand panel (warm gradient brand-600→brand-800, logo, one Persian tagline) + form card; keep all testIds, `useFormAction` bridge untouched.
- `src/app/page.tsx` + `src/app/_components/**`: warm hero, `SampleDayCard` restyled, CTAs on token buttons.

### Phase 4 — api-docs polish (last)

- `src/app/api-docs/**`: reuse doc-site styling, dark code blocks allowed only inside code samples.

### Phase 5 — Backend gate (STUB — gated on written human UI approval)

After demo approval: replace nothing structural — `UI_MOCK=1` stays a dev flag; verify real adapters render identically (`container.ts` already swaps). Then e2e (`pnpm test:e2e` behind `E2E_ENABLED=true`) against real data. No schema/migration anticipated; if a field is discovered missing, stop and re-plan.

## Files summary

Modify: `providers.tsx`, `globals.css`, `src/app/layout.tsx`, `(advising)/layout.tsx`, `advising-nav.{config,view}.tsx`, `advising-bottom-bar.view.tsx`, `admin/layout.tsx`, `admin/admin-nav.*`, all page `.view.tsx` files across the 5 areas (~31 routes, mostly view-layer; `page.tsx`/vm files untouched except where props change). Create: none required (see Open questions). No prisma/schema change.

Tests that may break: `test/architecture.test.ts` (nav role-sync, vm/view split, 40-line pages — keep roles arrays and testIds intact); Playwright e2e (TEST_IDS must not change); `container.test.ts` unaffected.

## Acceptance Criteria

- [ ] AC-0.1: When `pnpm dev` runs with `UI_MOCK=1`, every advising/admin route renders on the cream canvas with the green brand, 12px controls, 16px cards — no page uses raw teal classes. — verify: `grep -rn "teal-" src/app src/components | wc -l` returns 0 after Phase 0 onward
- [ ] AC-0.2: When the nav config is regrouped, every link keeps its href, label, testId and roles array; `pnpm test -k architecture` passes. — verify: `pnpm test architecture`
- [ ] AC-0.3: Admin header shows ≤5 inline links plus one "کاتالوگ" dropdown containing the 9 catalog entries. — verify: manual: open /admin with UI_MOCK=1 and inspect header
- [ ] AC-1: When dashboard/chat/exams/grades/schedule/homework/nutrition/leisure/budget/profile/counselor pages load under `UI_MOCK=1`, each shows token-styled cards with heading + empty + loading states. — verify: `UI_MOCK=1 pnpm dev` walkthrough (manual: screenshot each route)
- [ ] AC-2: When admin pages load under `UI_MOCK=1` (incl. `UI_MOCK_EMPTY=1`, `UI_MOCK_FAIL=1`), tables/cards use the token system and demo honest empty and per-block failed states. — verify: `UI_MOCK=1 UI_MOCK_EMPTY=1 pnpm dev` walkthrough (manual)
- [ ] AC-3: When login/register render, they show the split brand-panel card and all existing `TEST_IDS.AUTH.*` still resolve. — verify: manual: open /login and /register; `pnpm test -k auth` if spec exists
- [ ] AC-4: When the home page renders, it shows the warm hero + restyled sample-day card with token classes only. — verify: manual: open / logged out
- [ ] AC-5: When api-docs renders, it matches the token system while keeping code-sample styling readable. — verify: manual: open /api-docs
- [ ] AC-6: When all gates run, `pnpm typecheck && pnpm lint && pnpm test && pnpm build` exits 0. — verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`
- [ ] AC-7: When the human demos `pnpm dev` at the end of the UI stage, they explicitly approve appearance before Phase 5 starts. — verify: manual: written approval recorded in session (UI READY FOR DEMO gate)

Manual criteria count: AC-0.3, AC-1, AC-2, AC-3, AC-4, AC-5, AC-7 = 7 manual — exceeds the 2-manual guideline because the deliverable IS a visual demo; the screenshot walkthrough is the only way to verify look. Flagged for the human: automated coverage is architecture test + full suite; everything visual is verified by the demo walkthrough.

## Contract: ui-redesign

- Invariant: data always flows through the existing ports/types via `container.ts`; `UI_MOCK=1` is a dev-only adapter swap and stays rejected in production (`container.test.ts`). No page, vm or view imports Prisma, an adapter, or calls a real Server Action during this stage.
- Invariant: every `data-testid` and nav `roles`/`capability` mapping is unchanged — this is a visual + IA-regroup change, not a routing or permission change.
- Edge case: `UI_MOCK_EMPTY=1` → pages render the honest empty state (antd `Empty`, Persian text), not a skeleton forever. — verify: `pnpm test -k mock` + manual walkthrough
- Edge case: 360px viewport → no horizontal overflow on any redesigned route (tables scroll internally via `scroll={{x}}`). — verify: manual: 360px walkthrough
- Edge case: reduced motion → streaming indicator/pulse uses `motion-reduce:animate-none` as today. — verify: manual walkthrough
- review_level: reviewed (no auth/db/payment/migration; >200 lines restyle; focused review of nav config + providers tokens)

## Manual Smoke Test Scenario

`UI_MOCK=1 pnpm dev` → log in as seeded student → check dashboard hero/cards → open chat, send message (mock), check bubbles → open /admin as admin, open کاتالوگ dropdown → open /login logged out. Expected: cream canvas, green brand, one radius system, RTL intact, no dead buttons. verify: manual: the walkthrough above; this is the UI READY FOR DEMO gate.

## Documentation impact

- `README.md`: update the UI/theming section (or add one) — token source (`providers.tsx`), Tailwind `@theme` mapping, `UI_MOCK`/`UI_MOCK_EMPTY`/`UI_MOCK_FAIL` dev flags (already exist; document them in the run section if not already).
- No new env keys; no `docs/behaviors/` file (pure visual change, no behavior change). If the IA regroup changes what users see in menus, note it in one line in the README usage section.
- CHANGELOG entry draft (write after final approval): "UI redesign: warm educational theme, single antd token source, nav IA regroup (advising + admin), auth/home/api-docs restyle."

## Open questions (return to Orchestrator/human)

1. Architecture skill says "Shared React kit: `src/components/providers.tsx` only". A `PageHeading` primitive would remove duplication across ~31 pages; default plan respects the rule (antd `Typography` inline per view) but a one-line rule change could add `src/components/page-heading.tsx`. Decide at demo or now.
2. Phase batching: implementer dispatches = Phase 0 (1), Phase 1 (5 batches 1a–1e), Phase 2 (2 batches), Phase 3 (1), Phase 4 (1) — 10 dispatches total. Acceptable, or collapse 1c+1d?
3. Reference screenshots for "Saramad feel" not provided — implementing from the written brief (lively green, cream, amber accents, 16px cards, rounded friendly controls). Human may attach refs at the demo gate.
