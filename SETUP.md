# NextFlow / Magica — Full Setup Guide

This is the complete app: auth, dashboard, canvas, persistence, and the parallel
execution engine. Follow these steps in order. Each external service has a free tier.

> **Prerequisite: Node 20+.** Check with `node -v`. If you're below 20, use nvm:
> `nvm install 20 && nvm use 20`.

---

## 0. Install

```bash
npm install
```
This also runs `prisma generate` automatically (via the `postinstall` script).
If you ever see a Prisma "did you forget to run generate" error, run `npm run db:generate`.

---

## 1. Clerk (authentication) — REQUIRED

1. Create an app at https://dashboard.clerk.com → **API Keys**.
2. Add to `.env.local`:
   ```
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
   CLERK_SECRET_KEY=sk_test_...
   ```

You can already run `npm run dev` now — auth + canvas work. The dashboard and
runs need the database (next step).

---

## 2. Neon (Postgres database) — REQUIRED for dashboard + saving + history

1. Create a free project at https://neon.tech.
2. In the Neon dashboard, copy the connection string. Neon gives you a **pooled**
   and a **direct** URL. Add both to `.env.local`:
   ```
   DATABASE_URL=postgresql://...-pooler.../neondb?sslmode=require
   DATABASE_URL_UNPOOLED=postgresql://...(direct, no -pooler).../neondb?sslmode=require
   ```
   (If Neon only shows one string, use it for both — the direct one is only used
   for migrations.)
3. Create the tables:
   ```bash
   npm run db:migrate     # prisma migrate dev — name it e.g. "init"
   ```
   This creates the Workflow / Run / NodeRun tables.

Now `npm run dev` gives you the full dashboard: create / open / rename / delete,
saving, JSON export/import, and run history.

---

## 3. Google AI Studio (Gemini) — REQUIRED for real LLM output

1. Get a free key at https://aistudio.google.com/apikey.
2. Add to `.env.local`:
   ```
   GOOGLE_GENERATIVE_AI_API_KEY=...
   ```

**Without Trigger.dev (step 4), the app still runs Gemini directly from the
server** using this key, and the Crop node still honors the mandatory 30-second
delay (it passes the image through after waiting). This means you can demo the
full run flow — parallel execution, glow, history — with just steps 1–3.

---

## 4. Trigger.dev (background tasks) — for the spec-compliant execution path

The spec requires all executions to run as Trigger.dev tasks (with FFmpeg crop +
the 30s wait). The code supports this fully; to enable it:

1. Create a project at https://cloud.trigger.dev → copy your **project ref**
   (`proj_...`) and your **dev secret key**.
2. Add to `.env.local`:
   ```
   TRIGGER_SECRET_KEY=tr_dev_...
   TRIGGER_PROJECT_REF=proj_...
   ```
   (Also paste the project ref into `trigger.config.ts` `project:` field.)
3. Run the Trigger dev server in a SECOND terminal alongside `npm run dev`:
   ```bash
   npm run trigger:dev
   ```
   This registers `crop-image` and `gemini` tasks. When `TRIGGER_SECRET_KEY` is
   set, the engine dispatches to these tasks instead of the local fallback.

> **How the engine chooses:** if `TRIGGER_SECRET_KEY` is present it uses
> Trigger.dev; otherwise it uses the local fallback. The parallel-DAG logic
> (concurrent fan-out, per-node dependency gating) is identical either way.

---

## 5. Transloadit (image upload) — for uploading product photos

Not yet wired into the Request-Inputs image_field UI (the upload button is a
placeholder). When you add Transloadit keys they'll go here:
```
NEXT_PUBLIC_TRANSLOADIT_KEY=
TRANSLOADIT_SECRET=
```
For now you can test image flows by pasting a public image URL or a data URL.

---

## Running it

```bash
# terminal 1
npm run dev
# terminal 2 (only if using Trigger.dev)
npm run trigger:dev
```
Open http://localhost:3000 → sign in → dashboard → "Seed sample" creates the
required Trial Task Workflow → open it → press the purple Run button.

## Verify the build
```bash
npm run typecheck
npm run build
```

## What works at each stage
| You've done | You get |
|---|---|
| Clerk only | Auth + full canvas UI (no saving/running) |
| + Neon | Dashboard, save, JSON import/export, history |
| + Google AI key | Real Gemini output + 30s crop delay (local engine) |
| + Trigger.dev | Spec-compliant task execution (FFmpeg crop, checkpointed 30s wait) |
| + Transloadit | (after you wire the upload) image uploads |
| + Vercel | Deployed live demo |

## Deploy to Vercel (last)
1. Push to a private GitHub repo.
2. Import into Vercel, add all the env vars from `.env.local`.
3. Set build command to default (`next build`); Vercel runs `postinstall` →
   `prisma generate` automatically.
4. For Trigger.dev in prod: `npx trigger.dev@latest deploy`.
