# Smart Pharmacy OS

Mobile-first pharmacy inventory, POS and owner control for Bangladesh. Next.js 16 + Supabase.

> Status: **Phase 1 (foundation)**. Identity, roles, permissions, invitations, audit log, app shell and the first Control Studio areas. Catalog, stock, POS and finance arrive in later phases — see [docs/progress.md](docs/progress.md) and [docs/requirements.md](docs/requirements.md).

## Run locally

```bash
cp .env.example .env.local      # fill in the Supabase URL + publishable key
npm install
npm run dev                      # http://localhost:3000
```

The first account you create can set up a pharmacy and becomes its owner. Invite staff from **Control Studio → Team & access**; they join automatically when they sign up with the invited e-mail.

## Checks

```bash
npm run check                    # lint + typecheck + unit tests
DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres npm run test:db   # rebuild DB from migrations + SQL tests
npm run build
```

CI (`.github/workflows/ci.yml`) runs all of the above on every pull request and on `main`.

## Database

Migrations live in `supabase/migrations/` (forward-only). Apply to a Supabase project with the Supabase CLI (`supabase link` then `supabase db push`) after review. Never point tests at a shared database.

## Docs

Architecture, ERD, security/role matrix, integrations, design system, acceptance criteria and decisions are in [`docs/`](docs/). Project rules for AI assistants are in [`CLAUDE.md`](CLAUDE.md).
