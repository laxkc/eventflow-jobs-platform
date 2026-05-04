.PHONY: help sync dev down logs ps topics keys migrate-auth migrate-jobs seed \
        run-auth run-jobs run-notification run-gateway \
        run-logger run-email run-analytics \
        test lint format clean

UV ?= uv

help:
	@echo "Targets:"
	@echo "  sync             - install Python deps via uv"
	@echo "  dev              - bring up infra (Kafka, Redis, Postgres) + create topics"
	@echo "  down             - stop and remove infra containers"
	@echo "  logs / ps        - infra logs / status"
	@echo "  topics           - list Kafka topics"
	@echo "  keys             - generate JWT RSA keypair"
	@echo "  migrate-auth     - run Alembic migrations for Auth"
	@echo "  migrate-jobs     - run Alembic migrations for Jobs"
	@echo "  seed             - seed sample jobs"
	@echo "  run-auth/jobs/notification/gateway"
	@echo "  run-logger/email/analytics"
	@echo "  test / lint / format"

sync:
	$(UV) sync --all-groups

dev:
	docker compose -f infra/docker-compose.yml up -d zookeeper kafka redis postgres-auth postgres-jobs jaeger prometheus
	docker compose -f infra/docker-compose.yml run --rm kafka-init

down:
	docker compose -f infra/docker-compose.yml down

logs:
	docker compose -f infra/docker-compose.yml logs -f

ps:
	docker compose -f infra/docker-compose.yml ps

topics:
	docker compose -f infra/docker-compose.yml exec kafka kafka-topics --bootstrap-server localhost:9092 --list

keys:
	./scripts/gen_keys.sh

migrate-auth:
	cd services/auth && $(UV) run alembic upgrade head

migrate-jobs:
	cd services/jobs && $(UV) run alembic upgrade head

seed:
	$(UV) run python -m scripts.seed_jobs

run-auth:
	$(UV) run uvicorn services.auth.app.main:app --host 0.0.0.0 --port 8001 --reload

run-jobs:
	$(UV) run uvicorn services.jobs.app.main:app --host 0.0.0.0 --port 8002 --reload

run-notification:
	$(UV) run uvicorn services.notification.app.main:app --host 0.0.0.0 --port 8003 --reload

run-gateway:
	$(UV) run uvicorn services.gateway.app.main:app --host 0.0.0.0 --port 8080 --reload

run-logger:
	$(UV) run python -m consumers.logger

run-email:
	$(UV) run python -m consumers.email

run-analytics:
	$(UV) run python -m consumers.analytics

test:
	$(UV) run pytest

lint:
	$(UV) run ruff check .
	$(UV) run mypy libs services consumers

format:
	$(UV) run ruff format .
	$(UV) run ruff check --fix .

clean:
	docker compose -f infra/docker-compose.yml down -v
	rm -rf keys/*.pem .venv uv.lock
