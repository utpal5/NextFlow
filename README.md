# NextFlow — Magica Workflow Builder Clone

A pixel-faithful clone of the [Galaxy.ai / Magica](https://magica.com) workflow builder, focused on LLM workflows. Build visual DAG workflows with image and LLM nodes, run them with real parallel execution, and persist everything per user.

Built as a take-home project.

## Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript (strict)
- **Canvas:** [@xyflow/react](https://reactflow.dev) v12 (React Flow)
- **Auth:** Clerk
- **Database:** PostgreSQL (Neon) via Prisma
- **Execution:** Trigger.dev v3 (background tasks with `wait.for` + FFmpeg)
- **LLM:** Google Gemini (`@google/generative-ai`)
- **Uploads:** Transloadit (via Uppy)
- **Validation:** Zod

## Features

- **Auth** — Clerk sign-in/sign-up; all routes protected; unauthenticated traffic redirected to sign-in. No marketing pages.
- **Dashboard** — list, create, open, rename, and delete workflows (scoped to the signed-in user), with an empty state and run-status badges.
- **Canvas** — four node types matching the reference:
  - **Request-Inputs** (pre-placed, non-deletable) — dynamic `text_field` / `image_field`, each with its own typed output handle; image upload via Transloadit.
  - **Crop Image** — percentage-based crop (X/Y/W/H) via FFmpeg, with a mandatory 30-second delay.
  - **Gemini 3.1 Pro** — model selector, prompt / system prompt / vision image / video / audio inputs, collapsible settings, inline response.
  - **Response** (pre-placed, non-deletable) — collects final workflow outputs.
- **Type-safe connections** — handles are colour-coded by type (text / image / video / audio / file); invalid connections are rejected; cycles are prevented (DAG-only).
- **Parallel execution engine** — independent nodes run concurrently; each node starts the moment *its own* upstreams finish (never blocking on unrelated siblings). Supports full / multi-select / single-node runs. Pulsating glow on executing nodes.
- **Trigger.dev tasks** — all crop and LLM executions run as Trigger.dev v3 tasks.
- **Run history** — per-run status (success / failed / partial), scope, duration; expand to per-node detail.
- **Persistence** — workflows and run history saved to PostgreSQL.
- **JSON export / import** of workflows.
- **Canvas tooling** — dot grid, MiniMap, pan / zoom / fit-view.

## Prerequisites

- **Node.js 20+** (check with `node -v`)
- Accounts (all free tier): [Clerk](https://clerk.com), [Neon](https://neon.tech), [Google AI Studio](https://aistudio.google.com), [Trigger.dev](https://trigger.dev), [Transloadit](https://transloadit.com)

## Environment Variables

Create a `.env.local` file in the project root (and copy it to `.env` for the Prisma CLI: `cp .env.local .env`):

```bash
# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

# Neon Postgres
DATABASE_URL=postgresql://...-pooler.../neondb?sslmode=require
DATABASE_URL_UNPOOLED=postgresql://.../neondb?sslmode=require

# Google AI Studio (Gemini) — key starts with AIzaSy...
GOOGLE_GENERATIVE_AI_API_KEY=AIzaSy...

# Trigger.dev v3
TRIGGER_SECRET_KEY=tr_dev_...
TRIGGER_PROJECT_REF=proj_...

# Transloadit
NEXT_PUBLIC_TRANSLOADIT_KEY=...
TRANSLOADIT_SECRET=...
TRANSLOADIT_TEMPLATE_ID=
```

> See `SETUP.md` for step-by-step instructions on obtaining each key.

## Getting Started

```bash
# 1. Install dependencies (also runs `prisma generate`)
npm install

# 2. Create the database tables
npm run db:migrate

# 3. Start the app (terminal 1)
npm run dev

# 4. Start the Trigger.dev task worker (terminal 2)
npm run trigger:dev
```

Open [http://localhost:3000](http://localhost:3000). Sign in, then from the dashboard use **Seed sample** to create the pre-built Trial Task Workflow, open it, and press **Run**.

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start the Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Run the production build |
| `npm run trigger:dev` | Start the Trigger.dev task worker (local) |
| `npm run db:migrate` | Create / update database tables |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run typecheck` | Type-check with `tsc --noEmit` |

## Project Structure

```
src/
  app/
    api/                  # Zod-validated, Clerk-protected API routes
      workflows/          #   CRUD + run history
      run/                #   execute a workflow
      transloadit-params/ #   signed upload params
    dashboard/            # workflow list
    workflow/[id]/        # canvas for a saved workflow
    sign-in/ sign-up/     # Clerk auth pages
  components/
    canvas/               # React Flow canvas, edges, history panel
    nodes/                # the four node types + shared chrome + upload
    picker/               # the + node picker
    shell/                # Magica app shell (sidebar, header, banner)
    dashboard/            # dashboard UI
  lib/
    engine.ts             # parallel DAG execution engine
    graph.ts              # cycle detection + topological levelize
    serialize.ts          # graph (de)serialization, import/export
    schemas.ts            # Zod schemas
    prisma.ts             # Prisma client singleton
  trigger/                # Trigger.dev v3 tasks (crop-image, gemini)
  types/                  # shared types
prisma/
  schema.prisma           # Workflow / Run / NodeRun models
trigger.config.ts         # Trigger.dev config (FFmpeg + Prisma extensions)
```

## Deployment (Vercel)

1. Push to a **private** GitHub repo (ensure `.env` / `.env.local` are gitignored).
2. Import the repo into [Vercel](https://vercel.com); it auto-detects Next.js.
3. Add all environment variables from `.env.local` in the Vercel project settings. Use **production** Trigger.dev keys (`tr_prod_...`).
4. Deploy.
5. Deploy the Trigger.dev tasks to their cloud so the live app can run them:
```bash
   npx trigger.dev@latest deploy
```
6. Add your Vercel domain to Clerk's allowed domains.

## Notes

- The Crop Image task includes a deliberate 30-second delay (a project requirement), so runs take at least that long.
- Trigger.dev must be running (`npm run trigger:dev` locally, or deployed in production) for executions to work.
- Undo/redo is not yet implemented.

## License

Private