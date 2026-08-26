# Bias & Quality Scoring Methodology

> How the app decides what an article's framing is, how it communicates that to users, and the guardrails that keep scores honest. The design goal: **explainability over verdicts** — never a single `LEFT ███████░░░ 72%` bar.

## Guiding Principles

1. **Never one meter.** A single number grants the model false epistemic authority. Analysis always ships as four separate panels.
2. **Confidence is always shown.** Low-confidence output must *look* low-confidence in the UI.
3. **Article ≠ outlet.** The publication's baseline lean and this specific article's lean are always displayed together, with the direction of deviation stated.
4. **Scores cite evidence.** Every verdict references the textual signals (loaded terms, sourcing pattern, emphasis) that produced it.
5. **Comparisons ground judgment.** Peer coverage of the same event contextualizes any absolute score.

## Panel 1 — Political Framing

Axis position plus confidence, always paired with baseline and difference:

| Field | Example | Source |
|---|---|---|
| Position | `Lean Left` on −100…+100 axis | LLM analysis of article text |
| Confidence | `64%` | Model self-report + cross-check consistency |
| Publication baseline | `Lean Left` (NYT) | Pre-computed outlet baseline (below) |
| This article | `Slightly Left` | Article-level score |
| Difference statement | "More neutral than NYT's typical political coverage" | Derived: sign & magnitude of article − baseline |

Rendering rules:

- Marker on a continuous axis; confidence rendered as marker opacity/size, not hidden.
- If confidence < 50%, panel displays "Insufficient signal" state instead of a firm position.
- Difference statement vocabulary is fixed: *more neutral / same / more pronounced than* + baseline.

### Outlet Baselines

Each publication has a stored baseline lean with provenance (aggregator ratings such as AllSides/Ad Fontes Media, reviewed periodically). Baselines are starting priors, never final answers: the article score may deviate, and the UI says so explicitly. Outlets without a known baseline show "No established baseline" and rely purely on textual analysis.

## Panel 2 — Language

Structured findings, each with severity:

- **Emotional language**: low / moderate / high, with detected examples
- **Attribution style**: how claims are sourced ("according to", anonymous officials, official statements)
- **Loaded terminology**: flagged phrases with why they were flagged
- Overall label (`Mostly neutral` in the reference example) derived from sub-findings

## Panel 3 — Source Quality

Itemized checklist, not a vibe:

- ✓ Named sources
- ✓ Links to primary documents
- ✓ Multiple sides quoted
- △ Anonymous sourcing (counted, with context)
- ✗ Unverified claims presented as fact

Overall grade (`High`/`Medium`/`Low`) computed from checklist outcomes — the grade is explainable because every contributing item is visible above it.

## Panel 4 — Framing Analysis & Comparison

- **Framing prose**: what the article emphasizes and de-emphasizes (e.g., humanitarian consequences vs. strategic objectives), grounded in quotes from the text.
- **Peer comparison**: for articles belonging to an event cluster, compare against sibling articles' analyses: which outlets foreground different aspects. This is generated from cluster data, so it improves automatically as coverage grows.

## Pipeline & Data Contract

1. Analysis runs once per canonical article during the Analyze step ([architecture.md](./architecture.md)); raw text comes from R2 snapshots.
2. Output is validated structured JSON matching the `Analysis` domain type; malformed outputs are retried, then marked `failed` — never silently dropped.
3. Each analysis stores: all four panels' data, model id, prompt version, timestamp.
4. Re-analysis (prompt/model upgrades) creates a new versioned row; history is kept for auditability.

## Event Coverage Splits

For "Today's major developments," each event shows `L x% · C y% · R z%`:

- Computed from member articles: blend of outlet baselines and article-level scores (article score weighted higher when present).
- Buckets: Left < −33, Center −33…+33, Right > +33 on the −100…+100 axis (calibration TBD after first real data).
- Requires ≥5 analyzed articles before displaying; below that, show source count only.

## Known Limitations & Guardrails

- LLM bias detection is imperfect; we mitigate with baselines, confidence display, evidence citation, and versioned prompts — and we say so in-product.
- English-first analysis; idiomatic/non-English sources are lower confidence.
- Scores describe *framing*, not truth. A factually rigorous article can still lean; the panels deliberately keep those judgments separate.
- Periodic human spot-checks against a labeled sample are planned post-MVP ([roadmap.md](./roadmap.md)).
