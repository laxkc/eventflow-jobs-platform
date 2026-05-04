# System Design of User Signup & Job Application App

## Overview
A multi-service web platform where users register/login and apply for jobs. The backend is split into independent **FastAPI** services behind an **API Gateway**, each owning its own data, communicating synchronously via REST and asynchronously via **Kafka**. **PostgreSQL** is the system of record (one DB per service). **Redis** powers WebSocket fan-out for real-time UI updates.

## Architecture Diagram
```
                              ┌─────────────────┐
   Client ─────────────────►  │  API Gateway    │  (routing, JWT verify, rate limit, CORS)
                              └────────┬────────┘
            ┌──────────────────────────┼─────────────────────────┐
            ▼                          ▼                         ▼
      ┌───────────┐             ┌─────────────┐           ┌──────────────┐
      │   Auth    │             │    Jobs     │           │ Notification │
      │  Service  │             │   Service   │           │   Service    │
      └─────┬─────┘             └──────┬──────┘           └──────┬───────┘
            │                          │                         │
            ▼                          ▼                         ▼
       postgres-auth             postgres-jobs              Redis pub/sub
            │                          │                         ▲
            └─────────────► Kafka (event bus) ────────────────────┤
                                       │                         │
                       ┌───────────────┼───────────────┐         │
                       ▼               ▼               ▼         │
                   Logger          Email           Analytics     │
                                                                 │
                              WebSocket (UI ◄── live updates) ───┘
```

## What We're Building
**Scenario**
1. Client hits the **API Gateway**, which verifies the JWT and routes the request.
2. **Auth Service** handles register/login and issues JWTs.
3. **Jobs Service** lists jobs and accepts applications, writing to its own Postgres.
4. On every state change, the owning service publishes a domain event to **Kafka**.
5. **Logger / Email / Analytics** consumers process events independently.
6. **Notification Service** holds the WebSocket connections and pushes events to the right user via **Redis pub/sub**.

## Services

### 0. API Gateway
- Single public entry point. Terminates TLS, routes by path, verifies JWT once, forwards verified claims downstream as headers (`X-User-Id`, `X-User-Email`).
- Rate-limit, CORS, request logging, basic WAF.
- Options: Traefik, Kong, NGINX, or a thin FastAPI gateway.

### 1. Auth Service
- **Endpoints**
  - `POST /auth/register` — create user
  - `POST /auth/login` — issue JWT (access + refresh)
  - `POST /auth/refresh` — refresh access token
  - `GET  /auth/me` — current user from JWT
- **Owns**: `users` table (in `postgres-auth`)
- **Publishes**: `user.registered`
- **Auth**: bcrypt/`passlib` password hashing; signs JWT with private key (RS256) so other services can verify with the public key without calling Auth.

### 2. Jobs Service
- **Endpoints**
  - `GET  /jobs`
  - `POST /jobs` (admin)
  - `POST /jobs/{id}/apply` — submit application
  - `GET  /applications` — current user's applications
- **Owns**: `jobs`, `applications` tables (in `postgres-jobs`)
- **Stores** `user_id` as opaque reference (no FK across DBs).
- **Publishes**: `job.application.submitted`, `job.application.status_changed`
- **Subscribes**: `user.profile_updated` (optional cache of user display data)

### 3. Notification Service
- **Endpoints**
  - `WS /ws/updates` — authenticated WebSocket per user
- **Subscribes** to Kafka: `user.registered`, `job.application.submitted`, `job.application.status_changed`
- **Connection registry**: Redis pub/sub maps `user_id → channel`, so any Notification Service replica can deliver to the user's open socket.
- **Side effects**: dispatches email/SMS via providers (SendGrid, SES, Twilio).
- Heartbeats keep idle sockets alive; clients auto-reconnect with exponential backoff.

### 4. Analytics Service *(later)*
- Read-only metrics, dashboards.
- Consumes Kafka into a warehouse (BigQuery / Postgres analytics schema).

## Frontend (Client)
- Login / Register form
- Job listing + Apply button
- WebSocket client (required) for live updates ("application received", "email sent", "status changed")

## Data Ownership
- **One DB per service**, no cross-service joins.
- Auth owns `users`. Jobs stores only `user_id`. If Jobs needs profile data, either call Auth synchronously or cache via the `user.profile_updated` event.

```sql
-- postgres-auth
users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
)

-- postgres-jobs
jobs (
  id UUID PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
)

applications (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,           -- opaque reference to Auth
  job_id UUID REFERENCES jobs(id),
  status TEXT DEFAULT 'submitted',
  created_at TIMESTAMPTZ DEFAULT NOW()
)
```

## Kafka (Event Bus)

### Topics
| Topic                            | Producer            | Consumers                                    |
|----------------------------------|---------------------|----------------------------------------------|
| `user.registered`                | Auth                | Notification, Analytics, Logger              |
| `job.application.submitted`      | Jobs                | Notification, Analytics, Logger              |
| `job.application.status_changed` | Jobs                | Notification, Analytics, Logger              |
| `notifications.dlq`              | (any failed sends)  | Ops/alerting                                 |

### Example Event (JSON)
```json
{
  "event_type": "job.application.submitted",
  "event_id": "uuid",
  "trace_id": "uuid",
  "user_id": "uuid",
  "job_id": "uuid",
  "application_id": "uuid",
  "timestamp": "2026-05-01T10:15:00Z"
}
```

Use Avro/Protobuf + Schema Registry once events stabilize.

## Communication Rules
- **Sync (REST)** — only when the caller needs an immediate answer (e.g., Gateway → Auth for token introspection on edge cases).
- **Async (Kafka)** — for everything else. Each service publishes domain events; others subscribe.
- **No service reads another service's database.** Ever.

## Cross-Cutting Concerns
| Concern             | Approach                                                                 |
|---------------------|--------------------------------------------------------------------------|
| AuthN/AuthZ         | JWT signed by Auth (RS256). Gateway verifies; downstream trusts headers. |
| Service discovery   | Docker Compose DNS in dev; Kubernetes Services in prod.                  |
| Config / secrets    | `.env` per service in dev; Vault / AWS Secrets Manager in prod.          |
| Observability       | OpenTelemetry traces with `trace_id` propagated via HTTP + Kafka headers.|
| Schema              | Shared `libs/events` repo with typed event definitions.                  |
| Resilience          | Retries with backoff, circuit breaker, DLQ topics in Kafka.              |
| Atomic writes       | **Outbox pattern** — DB write + event row in same transaction; relay process publishes to Kafka. |

## Repo Layout (Monorepo)
```
user_signup_app/
├── services/
│   ├── gateway/
│   ├── auth/
│   ├── jobs/
│   └── notification/
├── consumers/
│   ├── logger/
│   ├── email/
│   └── analytics/
├── libs/
│   └── events/          # shared event schemas
├── infra/
│   └── docker-compose.yml
└── architecture.md
```

## Setup (docker-compose, dev)
```yaml
version: '3'
services:
  zookeeper:
    image: confluentinc/cp-zookeeper
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181

  kafka:
    image: confluentinc/cp-kafka
    ports: ["9092:9092"]
    environment:
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://localhost:9092

  redis:
    image: redis:7
    ports: ["6379:6379"]

  postgres-auth:
    image: postgres:16
    ports: ["5433:5432"]
    environment:
      POSTGRES_USER: auth
      POSTGRES_PASSWORD: auth
      POSTGRES_DB: auth

  postgres-jobs:
    image: postgres:16
    ports: ["5434:5432"]
    environment:
      POSTGRES_USER: jobs
      POSTGRES_PASSWORD: jobs
      POSTGRES_DB: jobs

  api-gateway:
    build: ./services/gateway
    ports: ["8080:8080"]
    depends_on: [auth-service, jobs-service, notification-service]

  auth-service:
    build: ./services/auth
    ports: ["8001:8000"]
    depends_on: [postgres-auth, kafka]

  jobs-service:
    build: ./services/jobs
    ports: ["8002:8000"]
    depends_on: [postgres-jobs, kafka]

  notification-service:
    build: ./services/notification
    ports: ["8003:8000"]
    depends_on: [kafka, redis]
```

## Create Topics
```
docker exec -it <kafka-container> kafka-topics \
  --create --topic user.registered \
  --bootstrap-server localhost:9092 \
  --partitions 3 --replication-factor 1

docker exec -it <kafka-container> kafka-topics \
  --create --topic job.application.submitted \
  --bootstrap-server localhost:9092 \
  --partitions 3 --replication-factor 1

docker exec -it <kafka-container> kafka-topics \
  --create --topic job.application.status_changed \
  --bootstrap-server localhost:9092 \
  --partitions 3 --replication-factor 1
```

## Run the App
```
1. docker-compose up                       # Kafka, Zookeeper, Redis, both Postgres
2. alembic upgrade head                    # per-service migrations (auth, jobs)
3. uvicorn services.auth.main:app          --port 8001
4. uvicorn services.jobs.main:app          --port 8002
5. uvicorn services.notification.main:app  --port 8003
6. start API Gateway                       (port 8080)
7. python -m consumers.logger
8. python -m consumers.email
9. python -m consumers.analytics
```

## Migration Path (from current monolith)
1. **Extract events** into `libs/events` (topic names + payload schemas).
2. **Carve out Auth** — move `/auth/*` and `users` into `services/auth`.
3. **Carve out Notification** — move `/ws/updates` + bridge consumer into `services/notification`; add Redis.
4. **Add API Gateway** in front of all routes.
5. **Carve out Jobs** — move remaining routes; original monolith retires.
6. **Split databases** — give Auth and Jobs their own Postgres instances.
7. **Add Analytics** as a greenfield Kafka consumer.

## Tech Stack
| Layer       | Choice                                |
|-------------|----------------------------------------|
| Gateway     | Traefik / Kong / FastAPI               |
| Services    | FastAPI + Uvicorn (per service)        |
| Auth        | JWT RS256 (`python-jose`), `passlib`   |
| ORM         | SQLAlchemy 2.x + Alembic               |
| DB          | PostgreSQL 16 (one per service)        |
| Event bus   | Kafka (confluent-kafka-python)         |
| Realtime    | FastAPI WebSockets + Redis pub/sub     |
| Infra (dev) | Docker Compose                         |
| Infra (prod)| Kubernetes + Helm                      |
| Observability | OpenTelemetry, Prometheus, Grafana   |

## Trade-offs
- **More moving parts** — 4 services + Redis + gateway. Worth it only if team or scale demands it.
- **Distributed transactions** — addressed via the **outbox pattern**.
- **Latency** — gateway hop + service-to-service calls add ~5–20 ms. Keep sync chains shallow.
- **Local dev friction** — provide `make dev` and per-service "run alone with mocks" mode.

## Future Considerations
- Replace Zookeeper with **KRaft** mode.
- Add **Schema Registry** + Avro/Protobuf.
- Move secrets to a vault.
- Implement the **outbox pattern** end-to-end.
- Add **rate limiting** and **CAPTCHA** on register/login.
- OpenTelemetry traces across Gateway → Service → Kafka → Consumers.
- Per-service CI/CD pipelines and independent deploys.
