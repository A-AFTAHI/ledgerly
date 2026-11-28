# Setup

## Prerequisites

- Docker (with Docker Compose v2)
- ~4 GB free RAM

No other local tooling is required — everything builds inside containers.

## Start

```bash
docker compose up --build
# or
make up
```

The app comes up at http://localhost:8080 and captured email at
http://localhost:8025.

## Reset

```bash
make reset
```

This drops all data volumes, rebuilds, and re-seeds from scratch.

## Stop

```bash
make down
```

## Configuration

Defaults live in `.env.example` and are applied automatically. Copy it to `.env`
only if you want to override a value. All secrets are fake and for local use.
