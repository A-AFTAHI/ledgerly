# Architecture

Ledgerly is a small multi-tenant invoicing and expense-management application.
"Multi-tenant" here means a shared database partitioned by `org_id`; tenants are
selected at login, not by DNS.

## Services

| Service        | Stack                         | Role                                             |
| -------------- | ----------------------------- | ------------------------------------------------ |
| `nginx`        | Nginx                         | Reverse proxy; the only published port (`:8080`) |
| `web`          | React + Vite + Tailwind       | Single-page frontend, served as static assets    |
| `api`          | Node + Express + Apollo       | REST (`/api/v1`) and GraphQL (`/graphql`)         |
| `worker`       | Node + BullMQ                 | Background jobs (email, PDF, imports)            |
| `pdf-renderer` | Node                          | Internal-only rendering service                  |
| `postgres`     | PostgreSQL                    | Primary relational data (Prisma + SQL)           |
| `mongodb`      | MongoDB                       | Notifications and activity logs                  |
| `redis`        | Redis                         | Sessions, cache, queues, rate limiting           |
| `mailpit`      | Mailpit                       | Captures outgoing email locally                  |

## Request flow

Browser → `nginx:8080` → static SPA, or proxied to `api`. The `api` reads and
writes Postgres/Mongo/Redis and enqueues BullMQ jobs on Redis. The `worker`
consumes those jobs, calls `pdf-renderer` over the internal network, and sends
mail to Mailpit.

## Networking

All services share one internal Docker bridge network. Only `nginx` (and the
Mailpit UI) bind a host port, on `127.0.0.1`. Databases, Redis, the worker and
the PDF renderer are not reachable from the host.

## Code layout

Application code lives under `app/` (`api`, `web`, `worker`, `pdf-renderer`),
each service with its own `package.json`. The database schema and migrations
belong to `app/api`. Infrastructure (`infra/`), seed data (`seed/`), tests
(`tests/`) and scripts (`scripts/`) are kept separate from shipped code.
