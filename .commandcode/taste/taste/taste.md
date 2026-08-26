# Taste
- Wants working implementations, not documentation-only deliverables — rejected a complete docs/spec set as an end result and required the system itself to be built. When asked to build, deliver runnable code. Confidence: 0.7
- Comfortable with long autonomous execution toward stated goals; gives brief directives ("continue") and expects the agent to plan, track todos, verify, and report evidence. Confidence: 0.5
- Frontend stack of choice: Next.js (App Router) + React 19 + TypeScript + Tailwind CSS, with shadcn/ui primitives built on Radix, ReactBits-style animated components, and Motion/framer-motion for animation. Confidence: 0.85
- Project tooling: pnpm workspaces + Turborepo monorepo; Vitest for unit tests, Playwright for e2e. Confidence: 0.7
- Data & infra preferences seen on projects: PostgreSQL + pgvector on Neon with Drizzle ORM, Neon Auth, Cloudflare R2 storage, hosting via Cloudflare Workers & Pages (OpenNext), Serwist for PWA, Sentry for observability. Confidence: 0.65
- Prefers polished, modern dark-themed interfaces with rich motion throughout — explicitly requested elevating a functional app to a "fully designed, modern UI/UX" using spring physics, staggered entrances, spotlight/glow hover effects, gradient text, and glass headers. Confidence: 0.9
- Expects SSR correctness even with client-side animation libs: server-rendered HTML must show real values, never placeholder states (e.g. counters rendering 0 before hydration is treated as a bug). Confidence: 0.6
