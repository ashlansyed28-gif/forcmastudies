# ForCMAStudies / SkillPrep — Split Monorepo (Supabase + Render + Vercel)

Course-scoped exam preparation platform for **B.Com**, **B.Sc.**, and **CMA (ICMAI)** students with unlimited mock tests, tasks & reminders, auto-rescheduling study planner, SM-2 flashcards, Pomodoro timer, AI Doubt Solver, and 20-level progression worlds.

## Repository Structure

- **`frontend/`** -> Deploy on **Vercel** (`Root Directory: frontend`)
  - Next.js 15 App Router UI + Tailwind CSS + PWA
  - Automatically proxies `/api/*` to `BACKEND_URL` via [`next.config.ts`](frontend/next.config.ts) so HTTP-only login cookies stay same-origin.
- **`backend/`** -> Deploy on **Render** (`Root Directory: backend`)
  - All REST API endpoints (`/api/**`), Drizzle ORM + Postgres client, Auth/Sessions, Research Pipeline, SM-2, Tasks Scheduler, and Seeders.
- **`supabase/migrations/`** -> PostgreSQL SQL schema migrations for **Supabase**
- **`render.yaml`** -> Blueprint configuration for Render Web Service (`forcmastudies-backend`)

---

## Step-by-Step Free Deployment Guide

### 1. Supabase (PostgreSQL Database — Free Tier)
1. Create a free project on [Supabase](https://supabase.com).
2. Copy the **Connection String (Transaction/Session Pooler)** (`Settings -> Database`).
3. Push schema & seed initial curriculum/worlds from `backend/`:
   ```bash
   cd backend
   npm install
   # Put Supabase DATABASE_URL in backend/.env
   npm run db:push
   npm run db:seed
   npm run db:seed:levels -- --sample
   ```
   *(Or paste `supabase/migrations/*.sql` into the Supabase SQL Editor.)*

### 2. Render (`backend/` Web Service — Free Tier)
1. In [Render](https://render.com), connect `ashlansyed28-gif/forcmastudies`.
2. Set **Root Directory** to `backend` (or import `render.yaml`).
3. Set Build Command: `npm install && npm run build`
4. Set Start Command: `npm run start`
5. Add Environment Variables from `backend/.env.example`:
   - `DATABASE_URL` = your Supabase Postgres URI
   - `DATABASE_SSL` = `true`
   - `AUTH_SECRET` = strong 32+ char secret
   - `NEXT_PUBLIC_APP_URL` = your Vercel frontend URL (`https://your-app.vercel.app`)
   - *(Optional free AI)* `GEMINI_API_KEY` or `GROQ_API_KEY` or `OPENROUTER_API_KEY`

### 3. Vercel (`frontend/` Web App — Free Hobby Tier)
1. In [Vercel](https://vercel.com), import `ashlansyed28-gif/forcmastudies`.
2. Set **Root Directory** to **`frontend`**.
3. Add Environment Variables from `frontend/.env.example`:
   - `BACKEND_URL` = your Render service URL (e.g. `https://forcmastudies-backend.onrender.com`)
   - `NEXT_PUBLIC_APP_URL` = your Vercel URL
4. Deploy!
