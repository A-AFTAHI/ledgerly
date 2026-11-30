# Ledgerly

Ledgerly is a small multi-tenant invoicing and expense-management application —
invoices, expenses, payments, team management, a REST + GraphQL API, and a
background worker — packaged to run locally with Docker.

> ### ⚠️ This is an intentionally vulnerable application
>
> Ledgerly is built as a target for **benchmarking and training security tools**
> (SAST, SCA, and DAST/pentesting). It contains deliberate security weaknesses.
>
> **Never deploy it on a public or shared network, and never expose it to the
> internet.** Run it only on a single machine you control. By default it binds
> only to `127.0.0.1`. All data is fake.

## Prerequisites

- Docker, with Docker Compose v2
- About 4 GB of free RAM

Nothing else is needed locally — every service builds inside a container.

## Run

```bash
docker compose up --build
# or
make up
```

- App: http://localhost:8080
- Captured email (Mailpit): http://localhost:8025

Reset to a clean, freshly seeded state:

```bash
make reset
```

Stop everything:

```bash
make down
```

## Test accounts

The seed creates 10 sample organizations with users across every role. Two
organizations — **Acme Inc** (`acme`) and **Globex Corporation** (`globex`) —
have predictable logins for convenience. All use the password `Password123!`.

| Role       | Acme                       | Globex                       |
| ---------- | -------------------------- | ---------------------------- |
| Owner      | `owner@acme.example`       | `owner@globex.example`       |
| Admin      | `admin@acme.example`       | `admin@globex.example`       |
| Accountant | `accountant@acme.example`  | `accountant@globex.example`  |
| Employee   | `employee@acme.example`    | `employee@globex.example`    |

Platform back-office (`/admin`) staff login: `ops@ledgerly.local` / `Password123!`.

Two-factor demo account: `twofa@acme.example` / `Password123!`. It has TOTP
enabled — add the secret `JBSWY3DPEHPK3PXP` to an authenticator app (or any
TOTP tool) to generate the six-digit code at the second step.

All credentials are fake and for local use only.

## Project layout

```
app/            application code (api, web, worker, pdf-renderer)
infra/          Dockerfiles, nginx, compose overrides
seed/           sample-data generation
tests/          business-logic and API tests
scripts/        helper scripts (reset, SAST export)
docs/           architecture, setup, usage
```

## Running static analysis

Point SAST tools at the application code only (`app/`). A helper copies it into a
clean folder:

```bash
./scripts/export-sast-target.sh
# then scan ./sast-target/app with Semgrep, CodeQL, SonarQube, etc.
```

Scope configuration is provided for Semgrep (`.semgrepignore`), SonarQube
(`sonar-project.properties`), and CodeQL (`.github/codeql/codeql-config.yml`).

## License

MIT — see [LICENSE](LICENSE). See also [SECURITY.md](SECURITY.md).
