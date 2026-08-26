# @news/core

> Domain types, Zod validation schemas, and bias/quality scoring algorithms for the Topic Intelligence platform.

## Overview

`@news/core` is a zero-dependency (other than `zod`) domain logic package shared between frontend client components, server components, and pipeline workers.

## Exports

### 1. Scoring & Categorization Algorithms
- `computeCoverageSplit(members)`: Blends article-level framing scores (weight 2) with outlet baselines (weight 1) into left / center / right distribution percentages.
- `coverageBucket(score)`: Maps scores on the `[-100, 100]` axis into `"left" | "center" | "right"`.
- `framingLabel(score)`: Converts numerical framing positions into human-readable labels (`"Far Left"`, `"Left"`, `"Lean Left"`, `"Center"`, `"Lean Right"`, `"Right"`, `"Far Right"`).
- `baselineDifference(articleScore, baselineScore)`: Computes whether an article is `"more_neutral"`, `"same"`, or `"more_pronounced"` relative to the publication's historical baseline.
- `differenceStatement(articleScore, baselineScore, outletName)`: Produces transparent, plain-English comparative statements (e.g., *"More neutral than The New York Times' typical political coverage"*).

### 2. Domain Types & Zod Schemas
- `coverageSplitSchema` / `CoverageSplit`
- `languageFindingsSchema` / `LanguageFindings`
- `qualityChecklistSchema` / `QualityChecklist`
- `analysisSchema` / `Analysis`
- `deltaSchema` / `Delta`
- `topicOverviewSchema` / `TopicOverview`

## Usage

```typescript
import {
  computeCoverageSplit,
  differenceStatement,
  framingLabel,
} from "@news/core";

const label = framingLabel(-20); // "Lean Left"
const diff = differenceStatement(-10, -35, "The New York Times");
// "More neutral than The New York Times' typical political coverage"
```

## Testing

Unit tests run with Vitest:

```bash
pnpm --filter @news/core test
```
