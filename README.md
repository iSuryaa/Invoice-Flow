# QuickBook Admin Panels

A multi-panel admin system for **QuickBook** — a multi-category slot booking platform. Includes a Provider Admin Panel for business owners and a Super Admin Panel for platform operators.

---

## Overview

| Panel | URL | Role |
|---|---|---|
| Provider Admin Panel | `/admin/` | Business owners managing their own bookings, services, staff |
| Super Admin Panel | `/super-admin/` | Platform operators with full visibility and control |
| API Server | `/api/` | Shared REST backend |

---

## Getting Started

### Prerequisites
- Node.js 24+
- pnpm
- PostgreSQL (provisioned automatically by Replit)

### Setup

```bash
# Install dependencies
pnpm install

# Push database schema
pnpm --filter @workspace/db run push

# Regenerate API hooks from OpenAPI spec (if spec changes)
pnpm --filter @workspace/api-spec run codegen
```

### Development

Workflows are managed by Replit. To run manually:

```bash
# API server
pnpm --filter @workspace/api-server run dev

# Provider Admin Panel
pnpm --filter @workspace/admin-panel run dev

# Super Admin Panel
pnpm --filter @workspace/super-admin run dev
```

---

## Architecture

```
artifacts/
  api-server/          — Express 5 REST API (port from $PORT, path /api)
  admin-panel/         — Provider admin React + Vite app (/admin/)
  super-admin/         — Super admin React + Vite app (/super-admin/)
  mockup-sandbox/      — Canvas component preview server

lib/
  api-spec/            — OpenAPI 3.1 spec (source of truth)
  api-client-react/    — Generated React Query hooks
  api-zod/             — Generated Zod validation schemas
  db/                  — Drizzle ORM schema + migrations
```

### Auth
- JWT-based authentication stored in `localStorage`
- Tokens issued on `/api/auth/login` with a `role` field (`provider` | `super_admin`)
- `SESSION_SECRET` env var is used to sign tokens
- Provider routes validate `role === "provider"` and scope all data to the provider's ID
- Super admin routes validate `role === "super_admin"`

### Database (PostgreSQL + Drizzle ORM)

Tables:
- `admin_users` — Provider admins and super admins (hashed passwords)
- `providers` — Business profiles with status, fee config, compensation split
- `provider_settings` — Per-provider operating hours, booking window, notifications
- `users` — End customers with strike/no-show counts
- `services` — Provider services with duration and price
- `resources` — Staff/chairs/rooms that can be assigned to services
- `service_resources` — Many-to-many between services and resources
- `bookings` — All bookings with status, platform fee, refund, compensation
- `walkins` — Walk-in customers logged by providers
- `slot_blocks` — Manually blocked time slots or full days
- `disputes` — Customer dispute claims with resolution tracking
- `transactions` — Financial ledger (platform fees, refunds, compensations)
- `platform_fees` — Per-category or per-provider fee overrides
- `system_config` — Global platform configuration (single row)
- `audit_logs` — Immutable log of all super admin actions

### API Contract
See `lib/api-spec/openapi.yaml` — this is the source of truth. All hooks and Zod schemas are generated from it. Never edit generated files directly.

---

## Provider Admin Panel Features

- **Dashboard** — Today's bookings, walk-ins, no-shows, compensation earned, pending arrivals
- **Bookings** — List with status/date/search filters, mark arrived, mark no-show
- **Walk-ins** — Log walk-in customers, update status (completed/cancelled)
- **Services** — Create/edit/delete services with duration, price, and assigned staff
- **Resources** — Manage staff/chairs/rooms, assign to services
- **Availability** — Calendar view of slots; block/unblock time slots
- **No-Show Report** — Summary of no-show incidents and compensation earned
- **Profile** — Edit business name, address, contact info
- **Settings** — Operating hours, booking window, walk-in capacity, notifications

## Super Admin Panel Features

- **Dashboard** — Platform-wide KPIs, revenue trend chart, category performance
- **Users** — Paginated list with filters; suspend/activate/adjust strikes/issue refunds
- **Providers** — Approve/reject/suspend providers; edit fee config and compensation split
- **Bookings** — All platform bookings with override controls (cancel, force-refund)
- **Disputes** — Open dispute queue with grant-refund or reject actions
- **Financials** — Revenue summary, transaction ledger, platform fee configuration
- **System Config** — Grace period, strike thresholds, refund %, compensation split, reminder settings
- **Audit Logs** — Searchable log of all admin actions
- **Admins** — Create and list super admin accounts

---

## Default Credentials

After seeding the database, you can log in with:

| Role | Email | Password |
|---|---|---|
| Super Admin | `superadmin@quickbook.com` | `admin123` |
| Provider Admin | `haircraft@quickbook.com` | `provider123` |

---

## Development Notes

- The `pnpm-workspace` skill has authoritative guidance on package management and routing
- All route handlers use Zod schemas from `@workspace/api-zod` for input validation
- Server logging uses `pino` — never use `console.log` in server code
- The global reverse proxy routes `/api` → API server, `/admin` → admin panel, `/super-admin` → super admin
- Schema changes: edit `lib/db/src/schema/`, then run `pnpm --filter @workspace/db run push`
- API changes: edit `lib/api-spec/openapi.yaml`, then run `pnpm --filter @workspace/api-spec run codegen`
