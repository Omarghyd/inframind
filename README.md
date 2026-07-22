# InfraMind

InfraMind is an AI-powered knowledge continuity platform for utility companies. It helps water, wastewater,
and energy operators identify institutional knowledge that's at risk of walking out the door (retirement,
attrition, contractor turnover), capture it from experts through AI-guided interviews, validate it before
it's trusted, and make it searchable through a sourced-only Q&A assistant.

## What it does

- **Knowledge Risk Register** — score and rank operational knowledge by criticality, safety/regulatory
  impact, expert availability, and departure urgency, so the riskiest gaps get attention first.
- **AI-guided expert interviews** — Claude conducts a structured, 15-stage interview with a subject-matter
  expert, one question at a time, adapting follow-ups to what the expert says.
- **Knowledge extraction & validation** — completed interviews are distilled into discrete, reviewable
  knowledge records that go through an approval workflow (draft → expert-approved → peer-validated →
  manager-approved) before they're trusted.
- **Ask InfraMind** — a retrieval-augmented Q&A assistant that answers only from validated knowledge
  records and says so explicitly when it doesn't have an approved answer, rather than guessing.
- **Contribution tracking & governance** — points-based recognition for experts who contribute knowledge,
  plus admin pages for managing organisation members, roles, and security settings.

## Tech stack

- [Next.js](https://nextjs.org) (App Router, React 19, TypeScript, strict mode)
- [Supabase](https://supabase.com) — Postgres, Auth, Row Level Security, pgvector
- [Anthropic Claude API](https://console.anthropic.com) — interview conduct, knowledge extraction, Q&A
- [Voyage AI](https://www.voyageai.com) — embeddings for vector search (optional; falls back to keyword
  search without it)
- Zod, react-hook-form, shadcn/ui, Tailwind CSS
- Vitest (unit tests), Playwright (e2e tests)

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Set up Supabase

Create a project at [supabase.com](https://supabase.com), then run the migrations in
`supabase/migrations/` in order (via the Supabase SQL editor or the Supabase CLI). They set up the full
schema, RLS policies, triggers, and RPC functions.

### 3. Configure environment variables

```bash
cp .env.example .env.local
```

Fill in:

- `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` — from your Supabase project settings
- `SUPABASE_SERVICE_ROLE_KEY` — server-only, used by AI routes, the seed script, and system-generated
  writes (contribution events, audit log). Never expose this to the browser.
- `ANTHROPIC_API_KEY` — from the Anthropic console
- `VOYAGE_API_KEY` — optional; without it, Ask InfraMind uses keyword search instead of vector similarity
- `NEXT_PUBLIC_DEMO_MODE=true` — required to run the seed script

### 4. Seed demo data (optional but recommended)

```bash
npm run db:seed
```

This populates a full demo organisation ("Northbridge Water") with sites, assets, experts, knowledge
risks, programmes, completed interview transcripts, knowledge records, validations, and contribution
history. It prints demo login credentials (one shared password) for 9 seeded users spanning every role
when it finishes. The script is idempotent — re-running it deletes and recreates the demo organisation.

### 5. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Testing

```bash
npm test           # unit tests (Vitest) — domain logic, Zod schemas, utils
npm run test:watch # unit tests in watch mode
npm run test:e2e   # e2e tests (Playwright) — landing page + auth forms
```

The Playwright suite is intentionally scoped to pages that don't require a live Supabase session
(landing page, login/signup forms — client-side validation only). Full authenticated journeys
(org setup → risk register → interview → knowledge extraction → Ask InfraMind) need a seeded project
and are best exercised against a real Supabase instance.

## Other scripts

```bash
npm run build      # production build
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit
```

## Project structure

```
src/app/                  Next.js App Router routes
  (app)/                  authenticated app shell: dashboard, risks, programmes,
                           interviews, library, ask, contributions, admin
  login/ signup/ join/ org-setup/   auth & onboarding flows
src/lib/
  ai/                     Claude + Voyage integration (interview conduct, extraction, retrieval, Q&A)
  auth/                   session & permission helpers
  db/                     typed data-access helpers
  domain/                 pure business logic (risk scoring, contribution scoring, permissions)
  supabase/               Supabase client factories (browser, server, admin)
  types/                  shared domain types
  validation/             Zod schemas (entities + AI output validation)
supabase/migrations/      SQL schema, RLS policies, triggers, RPC functions
scripts/seed.ts           demo data seed script
e2e/                      Playwright specs
```
