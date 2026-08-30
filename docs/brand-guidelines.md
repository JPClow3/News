# Signal Ledger brand guidelines v1.0

Signal Ledger is a calm, source-aware way to follow stories as they develop. The brand turns a noisy stream into a readable record: what happened, what changed, and how the reporting lines up.

## Quick reference

| Item | Direction |
|---|---|
| Name | Signal Ledger |
| Descriptor | A living record of what changed. |
| Primary color | Ink Navy `#22344A` |
| Signal color | Signal Blue `#318CAF` |
| Marker color | Coral Marker `#D47C6D` |
| Display type | Georgia, Times New Roman, serif |
| Interface type | ui-sans-serif, system-ui, sans-serif |
| Voice | Clear, measured, curious |

## 1. Brand idea

### Mission

Make ongoing events easier to understand by showing what changed, who reported it, and how the evidence lines up.

### Vision

A world where following a story feels like reading a clear record, not sorting through a feed.

### Value proposition

For people who follow complex subjects over time, Signal Ledger is a living briefing workspace that combines the day's situation, meaningful changes, clustered developments, and transparent source context. Unlike a headline feed, it keeps the thread of the story visible.

### Primary message

Follow the story. See the change. Keep the record.

### Supporting messages

- Start with the situation, not a pile of headlines.
- See what moved since the last update.
- Compare how different outlets frame the same development.
- Keep evidence and confidence close to every conclusion.

## 2. Voice and tone

Signal Ledger is:

- **Clear:** Plain language, concrete labels, useful summaries.
- **Measured:** Evidence before certainty; confidence is visible.
- **Curious:** Open to context, nuance, and what is still changing.

Signal Ledger is not breathless, smug, sensational, jargon-heavy, or written like a surveillance console.

### Brand Personality

| Trait | Meaning |
|---|---|
| **Clear** | Plain language, concrete labels, useful summaries. |
| **Measured** | Evidence before certainty; confidence is visible. |
| **Curious** | Open to context, nuance, and what is still changing. |

### Preferred language

Use “briefing,” “story,” “report,” “development,” “signal,” “source context,” and “what changed.” Prefer “reviewed” and “developing” when the evidence is incomplete.

Avoid making “AI,” “intelligence,” “automated,” or “model” the headline of the experience. Those details belong in provenance and technical disclosure areas.

### Tone by context

| Context | Tone | Example |
|---|---|---|
| Homepage | Inviting and direct | “A living record of what changed.” |
| Briefing | Concise and grounded | “Here is the clearest picture so far.” |
| Low confidence | Honest and calm | “The signal is still developing.” |
| Error | Helpful and human | “We could not load this briefing yet.” |
| Success | Quietly affirmative | “Saved for your next reading.” |

## 3. Visual identity

### Concept: the ledger line

The visual signature is a thin editorial rule interrupted by a small signal mark. It appears in the logo, section eyebrows, dividers, and selected states. The gesture suggests both a written record and a live change without becoming a dashboard motif.

### Color palette

### Primary Colors

| Name | Hex | Usage |
|---|---|---|
| Ink Navy | `#22344A` | Primary text, wordmark, headings |
| Signal Blue | `#318CAF` | Links, active states, primary actions |
| Deep Signal | `#176B8D` | Button fills, strong accents, reversed mark |

### Secondary Colors

| Name | Hex | Usage |
|---|---|---|
| Coral Marker | `#D47C6D` | New developments, warm emphasis, signal dots |
| Sage Check | `#4F8967` | Freshness, verified, saved, positive state |
| Ledger Amber | `#BD853D` | Caution and incomplete context |

### Neutral Colors

| Name | Hex | Usage |
|---|---|---|
| Paper | `#F6F4EF` | Page background |
| Bright Paper | `#FFFDF9` | Cards, sheets, logo background |
| Ledger Line | `#E2DDD4` | Borders and rules |
| Quiet Ink | `#6E7784` | Secondary text and metadata |

Use Paper and Bright Paper as the default surfaces. Ink Navy carries most text. Signal Blue and Coral Marker are accents, not competing backgrounds. Keep large color fields quiet so stories remain the focus.

### Accessibility

- Body text must meet WCAG 2.1 AA contrast of at least 4.5:1.
- Large text must meet at least 3:1.
- Never use color as the only indication of direction, confidence, or status.
- Focus states use a visible Deep Signal ring or border.

## 4. Typography

| Role | Font | Weight | Desktop / mobile |
|---|---|---:|---:|
| Display | Georgia, Times New Roman, serif | 600 | `48px / 34px` |
| Section heading | Georgia, Times New Roman, serif | 600 | `30px / 25px` |
| Interface | system sans | 400–700 | `16px / 16px` |
| Metadata | system sans | 500–700 | `12px / 11px` |
| Numeric/detail | ui-monospace | 500 | `12px / 11px` |

Use sentence case. Let the serif display face carry editorial character; keep controls and dense evidence UI in the sans face for legibility.

### Font Stack

```css
--font-heading: "Georgia", "Times New Roman", serif;
--font-body: "ui-sans-serif", system-ui, sans-serif;
--font-mono: "ui-monospace", SFMono-Regular, Menlo, monospace;
```

## 5. Logo usage

![Signal Ledger full lockup](../apps/web/public/brand/signal-ledger-lockup.svg)

### Variants

- **Full lockup:** `apps/web/public/brand/signal-ledger-lockup.svg` for headers and documents.
- **Mark:** `apps/web/public/brand/signal-ledger-mark.svg` for favicons, app icons, and compact UI.
- **Reversed mark:** `apps/web/public/brand/signal-ledger-mark-reversed.svg` for Deep Signal or Ink Navy surfaces.

### Construction

The mark combines two ledger pages with a single rising signal line and a coral marker dot. The page shape must stay intact and the signal line must remain horizontal-to-rising, never decorative noise.

### Clear space and minimum size

Clear space equals the height of the mark on all sides. The full lockup should not be rendered below `120px` wide; the mark should not be rendered below `24px` digitally.

### Do

- Use the full-color mark on Paper, Bright Paper, and quiet photography.
- Use the reversed mark on Deep Signal or Ink Navy.
- Keep the mark and wordmark optically aligned.
- Preserve the built-in proportions and clear space.

### Do not

- Stretch, rotate, crop, or redraw the mark.
- Add gradients, shadows, outlines, or glow effects.
- Place the full lockup over a busy image.
- Recolor the mark outside this palette.
- Use the wordmark as a generic label for unrelated infrastructure.

## 6. Imagery and iconography

Prefer documentary, daylight, paper, maps, desks, public records, and human-scale details. Images should feel observed rather than staged. Use restrained crops and low-contrast overlays so headlines stay readable.

Icons are simple outlined Lucide-style forms on a 24px grid. Use a consistent stroke and pair icons with text where meaning matters. Avoid sparkle, robot, magic-wand, neon, and sci-fi control-room motifs.

## 7. Implementation tokens

The machine-readable token files live at:

- [`assets/design-tokens.json`](../assets/design-tokens.json)
- [`assets/design-tokens.css`](../assets/design-tokens.css)

The live Next.js surface maps the same palette into CSS variables in [`apps/web/src/app/globals.css`](../apps/web/src/app/globals.css).

## 8. Brand consistency checklist

- [ ] The user-facing name is Signal Ledger.
- [ ] The lockup or mark uses the approved asset.
- [ ] Page surfaces use Paper/Bright Paper with Ink Navy text.
- [ ] Signal Blue, Coral Marker, and Sage Check have semantic meaning.
- [ ] Briefings lead with what changed, not implementation jargon.
- [ ] Technical identifiers such as `news`, `@news/*`, and Worker names are treated as infrastructure, not visible brand copy.
- [ ] New documentation links back to this guide when introducing a visual or language change.
