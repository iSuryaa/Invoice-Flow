# QuickBook Admin Panels

Multi-category slot booking platform with a Provider Admin Panel and Super Admin Panel for managing bookings, users, providers, disputes, and platform configuration.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, proxied at /api/)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` (Postgres), `SESSION_SECRET` (JWT signing)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5, JWT auth (jsonwebtoken + bcryptjs)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (OpenAPI → React Query hooks + Zod schemas)
- Frontend: React + Vite + shadcn/ui + Tailwind + Wouter + TanStack Query
- Build: esbuild (API CJS bundle)

## Where things live

- `lib/db/src/schema/index.ts` — Drizzle schema (source of truth for DB)
- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for API contract)
- `lib/api-client-react/src/` — generated React Query hooks (from codegen)
- `lib/api-zod/src/` — generated Zod schemas (from codegen)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/admin-panel/src/` — Provider Admin Panel (React)
- `artifacts/super-admin/src/` — Super Admin Panel (React)
- `scripts/seed.ts` — DB seed script

## Architecture decisions

- Contract-first: OpenAPI spec → codegen → frontend hooks + server validation. Never hand-write types that can be generated.
- JWT stored in localStorage; auth middleware checks `Authorization: Bearer <token>` header on all protected routes.
- Single shared Express API at `/api/`; both panels use it. Provider routes need `role=provider` token, super-admin routes need `role=super_admin`.
- DB uses integer (0/1) for booleans and JSON strings for complex fields (operatingHours, holidays) due to Drizzle SQLite-style compatibility layer on Postgres.
- Path-based reverse proxy: `/admin/` → port 20130, `/super-admin/` → port 20029, `/api/` → port 8080.

## Product

- **Provider Admin Panel** (`/admin/`): Dashboard, Services, Resources, Bookings, Walk-ins, Availability/Slot Blocking, No-Show Report, Profile & Settings
- **Super Admin Panel** (`/super-admin/`): Platform Dashboard, User Management, Provider Management, All Bookings, Dispute Resolution, Financials & Fee Config, System Configuration, Audit Logs, Admin Accounts

## User preferences

- Desktop-first (Windows-focused) UI for both panels
- Seed credentials: `superadmin@quickbook.com` / `admin123` (super admin), `haircraft@quickbook.com` / `provider123` (provider)

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after changing `openapi.yaml` before editing frontend pages
- DB booleans are integer 0/1 — use `== 1` not `=== true` when reading from DB in raw SQL
- `pnpm run dev` at workspace root does NOT work — use workflow restart or individual `--filter` commands

## Pointers

- See `pnpm-workspace` skill for workspace structure and TypeScript setup
- See `artifacts` skill for artifact lifecycle management
- README.md at repo root has full feature list and architecture overview
