COMPOSE = docker compose

.PHONY: up down reset logs ps seed build sast-target

## Build images and start the full stack
up:
	$(COMPOSE) up --build -d
	@echo "Ledgerly is starting. App: http://localhost:8080  Mail: http://localhost:8025"

## Stop and remove containers (keeps volumes)
down:
	$(COMPOSE) down

## Drop all data volumes and re-seed from scratch
reset:
	$(COMPOSE) down -v
	$(COMPOSE) up --build -d
	@echo "Reset complete. Databases dropped, volumes recreated, seed re-run."

## Re-run the one-shot seed container
seed:
	$(COMPOSE) run --rm seed

## Build images without starting
build:
	$(COMPOSE) build

## Tail logs for all services
logs:
	$(COMPOSE) logs -f

## Show running services
ps:
	$(COMPOSE) ps

## Export app/ into a clean folder for SAST tools
sast-target:
	./scripts/export-sast-target.sh
