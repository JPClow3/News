# Product Specification

> Signal Ledger topic-briefing app — product documentation and interaction contract.

## Vision

Signal Ledger helps people follow complex subjects without losing the thread of the story.

The core interaction is not *"show me news about Ukraine."* It is:

> **"I want to understand what is happening in Ukraine right now."**

For every topic a user follows, the app continuously builds an **evolving model** of that topic:

- A live **situation summary** of where things stand today
- A **delta view**: what changed since yesterday, with direction
- Clustered **major developments** (events), each showing how many sources cover it and the political spread of that coverage
- The underlying **articles**, each with transparent, multi-dimensional bias and quality analysis

The result should be substantially more useful than Google News for staying informed about a subject over time.

## Personas

| Persona | Need |
|---|---|
| **The Follower** | Checks 2–3 ongoing topics daily; wants a 30-second answer to "what changed?" |
| **The Skeptic** | Distrusts single outlets; wants to see the same event through left/center/right lenses |
| **The Researcher** | Wants source-quality and language evidence, not just verdicts |

## Core Concepts

- **Topic** — an ongoing subject a user follows (e.g., *Russia–Ukraine War*). Has a slug, icon, and continuously updated state.
- **Briefing** — the AI-generated "today's situation" narrative for a topic on a given date.
- **Delta** — one directional change since the previous day (`↑` increased, `→` unchanged, `↓` decreased, `NEW`).
- **Event** — a cluster of articles describing the same development (e.g., "Russian drone attack"), with source count and coverage split.
- **Analysis** — the multi-dimensional assessment attached to each article (see [bias-scoring.md](./bias-scoring.md)).

## Feature 1: Topic Page

Canonical layout, using Russia–Ukraine War as the reference example:

```
🇺🇦 Russia–Ukraine War                                    Updated 14 min ago

TODAY'S SITUATION
Russia launched 73 drones overnight, primarily targeting western
Ukrainian infrastructure. Ukraine claims 61 were intercepted.
Negotiations over a potential ceasefire remain stalled after...

WHAT'S CHANGED SINCE YESTERDAY
 ↑  Russian drone activity increased
 →  Front line around Pokrovsk largely unchanged
 ↑  European discussion about additional air-defense systems
 ↓  Ceasefire negotiations appear less likely
 NEW  Ukraine reported attacks on Russian logistics infrastructure

TODAY'S MAJOR DEVELOPMENTS
 Event                          Sources   Coverage
 Russian drone attack              43     L 31% · C 41% · R 28%
 New EU weapons package            27     L 49% · C 38% · R 13%
 Russian territorial gains         16     L 12% · C 44% · R 44%

[ Articles ... ]
```

### Requirements

1. **Situation summary** regenerates as significant new coverage arrives; shows relative freshness ("Updated 14 minutes ago").
2. **Deltas** are human-readable statements with explicit direction; `NEW` marks items absent from yesterday's model. Every delta must be traceable to the articles supporting it.
3. **Event table** rows expand to show the clustered articles; coverage split (L·C·R) aggregates the outlet baselines and article analyses within the cluster.
4. **Articles** render beneath, grouped by event, newest first.

## Feature 2: Multi-Dimensional Article Analysis

Clicking any article card opens the analysis panel. Reference example — NYT coverage of a Russian assault:

```
POLITICAL FRAMING
LEFT ───────────●──────────── RIGHT
Lean Left · 64% confidence

Publication baseline: Lean Left
This article:        Slightly Left
Difference: More neutral than NYT's typical political coverage

LANGUAGE                    Mostly neutral
 · Low emotional language
 · Moderate attribution language
 · No significant loaded terminology detected

SOURCE QUALITY              High
 ✓ Named sources
 ✓ Links to primary documents
 ✓ Multiple sides quoted
 △ One significant claim based on anonymous officials

FRAMING ANALYSIS
The article emphasizes the humanitarian and logistical consequences
for Ukraine more heavily than Russian strategic objectives.

COMPARED WITH OTHER REPORTING
Reuters and AP focus more heavily on battlefield developments.
Russian outlets emphasize territorial gains that receive comparatively
little attention in this article.
```

### Requirements

1. **Never a single meter.** The naive `LEFT ███████░░░ 72%` presentation is explicitly rejected — it grants the AI false epistemic authority. Four separate panels are required.
2. **Framing panel** shows: position on the left–right axis, a confidence value, the **publication baseline**, the **article-specific** score, and a plain-language difference statement.
3. **Language panel** reports emotional load, attribution style, and detected loaded terminology.
4. **Source quality panel** is an itemized checklist (named sources, primary documents, multiple sides, anonymous sourcing) with an overall grade.
5. **Framing analysis** is prose explaining emphasis choices, grounded in the article text.
6. **Comparison** situates the article against peer coverage of the same event.

## Design Principles

1. **Explainability over verdicts** — every score ships with its reasoning.
2. **Epistemic humility** — confidence is always visible; low-confidence analyses look different from high ones.
3. **Article ≠ outlet** — always distinguish the publication's baseline lean from this piece's lean, and say which direction the deviation goes.
4. **Evidence over authority** — claims cite the textual signals (wording, sourcing, emphasis) that produced them.
5. **Comparisons ground judgment** — showing how peers covered the same event teaches media literacy better than any absolute score.

## Non-Goals (v1)

- Social features (comments, shares)
- Native mobile apps (PWA covers mobile)
- Real-time push breaking-news alerts
- Non-English coverage (English-first; i18n later)

## Success Metrics

- Daily retained followers who open ≥1 topic briefing
- Median time-to-understanding: briefing + deltas read in <60 seconds
- Analysis panel open rate on article cards (target >40%)
- User-reported trust score on analysis helpfulness (in-app survey)
