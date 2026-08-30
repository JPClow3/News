# Design QA

## Reference

- Signal Ledger identity: warm paper surfaces, Ink Navy typography, the ledger-line gesture, and the two-page signal mark.
- Hybrid briefing direction: editorial topic image, publication thumbnails, concise situation message, confidence cue, and evidence actions.
- Reference render: generated hybrid concept shown in the current task.

Brand source of truth: [`docs/brand-guidelines.md`](docs/brand-guidelines.md).

## Local proof

- `pnpm.cmd --filter @news/web typecheck` passed.
- `pnpm.cmd --filter @news/web test` passed: 5 files, 15 tests.
- `pnpm.cmd --filter @news/web build` passed.
- Local page returned HTTP 200.
- The lead image and publication image assets returned HTTP 200 with `image/png`.
- Server-rendered HTML included the hero asset reference and evidence messaging.
- Browser QA passed at 320px, 390px, and 1280px: no horizontal overflow, no console errors, and the desktop/mobile layouts remain readable.
- Verified `Why this changed`, `See supporting reports`, publication imagery, follow/share controls, the event details accordion, audio transcript dialog, article analysis sheet, and bias map navigation.
- Compact mobile controls now expose usable touch targets and `aria-pressed` / `aria-expanded` state semantics.

## Result

final result: passed

The rendered desktop and mobile experience was inspected in the local browser preview at `http://localhost:3000/`; the required disclosure, anchor, imagery, follow/share controls, article/event dialogs, and audio transcript interaction all behaved as expected.
