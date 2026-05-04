# Implementation Plan — Job Application Platform

A staged, end-to-end plan to build the multi-service architecture from scratch. Each phase is independently demoable.

---

## Phase 0 — Foundation (½ day)

**Goal:** Repo skeleton, shared tooling, infra running locally.

### Tasks
1. **Monorepo skeleton**
   ```
   jobs_platform/
   ├── services/{gateway,auth,jobs,notification}/
   ├── consumers/{logger,email,analytics}/
   ├── libs/events/
   ├── infra/{docker-compose.yml, kafka-init.sh}
   ├── scripts/{dev.sh, migrate.sh, seed.sh}
   ├── .env.example
   ├── pyproject.toml      (uv / poetry workspace)
   ├── Makefile
   └── architecture.md
   ```
2. **Tooling**
   - `uv` or `poetry` for Python deps
   - `ruff` + `black` + `mypy`
   - `pytest` + `pytest-asyncio`
   - `pre-commit` hooks
3. **Infra `docker-compose.yml`** — Kafka, Zookeeper, Redis, postgres-auth (5433), postgres-jobs (5434).
4. **`make dev`** — brings infra up, waits for healthy, runs `kafka-init.sh` to create topics.

**Exit criteria:** `make dev` boots cleanly; `kafka-topics --list` returns the three event topics.

---

## Phase 1 — Shared Events Library (½ day)

**Goal:** Single source of truth for event schemas — every service imports from here.

### Files (`libs/events/`)
- `topics.py` — topic name constants
- `schemas.py` — Pydantic models for each event:
  - `UserRegistered`
  - `JobApplicationSubmitted`
  - `JobApplicationStatusChanged`
- `envelope.py` — common wrapper: `event_id`, `trace_id`, `timestamp`, `event_type`, `payload`
- `producer.py` — typed Kafka producer wrapper (`publish(event)`)
- `consumer.py` — typed Kafka consumer wrapper with deserialization + DLQ helper

**Exit criteria:** unit tests round-trip an envelope through producer→consumer with a fake Kafka.

---

## Phase 2 — Auth Service (1–1.5 days)

**Goal:** Standalone register/login service publishing `user.registered`.

### Files (`services/auth/`)
```
app/
├── main.py            # FastAPI app, lifespan, routers
├── config.py          # pydantic-settings
├── db.py              # async SQLAlchemy engine
├── models/user.py
├── schemas/auth.py    # Pydantic request/response
├── routers/auth.py    # /register, /login, /refresh, /me
├── services/
│   ├── password.py    # bcrypt hash/verify
│   └── tokens.py      # JWT RS256 issue/verify
└── events.py          # publishes user.registered
alembic/               # migrations
tests/                 # unit + integration
Dockerfile
```

### Steps
1. Generate RSA keypair; load private key in Auth, expose JWKS at `/auth/.well-known/jwks.json` for downstream verification.
2. Implement Alembic migration for `users` table.
3. `POST /auth/register` → hash password → insert → publish `user.registered` (via outbox stub now, full outbox later).
4. `POST /auth/login` → verify password → issue access (15 min) + refresh (30 day) JWTs.
5. `POST /auth/refresh`, `GET /auth/me`.
6. Tests: register, login, duplicate email, invalid creds, JWT expiry.

**Exit criteria:** curl flow works; `user.registered` event lands in Kafka and is visible via `kafka-console-consumer`.

---

## Phase 3 — Jobs Service (1–1.5 days)

**Goal:** Job CRUD + applications, publishing application events.

### Files (`services/jobs/`)
- Same shape as Auth.
- `models/{job,application}.py`, `routers/{jobs,applications}.py`, `events.py`.

### Steps
1. Migration for `jobs`, `applications`.
2. JWT verification middleware — fetch JWKS from Auth on startup, cache, verify on each request. Inject `request.state.user_id`.
3. `GET /jobs`, `POST /jobs` (admin role check), `GET /jobs/{id}`.
4. `POST /jobs/{id}/apply` → insert application → publish `job.application.submitted`.
5. `GET /applications` — current user's applications.
6. Admin endpoint to change status → publish `job.application.status_changed`.
7. Seed script: 5 sample jobs.
8. Tests: apply with/without JWT, duplicate apply, status transitions.

**Exit criteria:** end-to-end register → login → list jobs → apply → event observed in Kafka.

---

## Phase 4 — Background Consumers (1 day)

**Goal:** Side-effect workers running independently.

### `consumers/logger/`
- Subscribes to all three topics, group_id `logger`.
- Structured JSON log per event.

### `consumers/email/`
- Subscribes to `user.registered` (welcome) and `job.application.submitted` (confirmation).
- Pluggable provider interface; default `ConsoleEmailProvider` for dev, `SendGridProvider` later.
- Idempotency: dedupe by `event_id` (in-memory LRU now, Redis SET later).
- Failed sends → `notifications.dlq`.

### `consumers/analytics/`
- Subscribes to all topics, group_id `analytics`.
- Writes to a `events_raw` table in `postgres-jobs` (or its own DB later).

**Exit criteria:** triggering a register/apply causes log lines, console emails, and analytics rows.

---

## Phase 5 — Notification Service + WebSocket (1.5 days)

**Goal:** Real-time UI updates over WebSocket, multi-replica safe.

### Files (`services/notification/`)
- `app/main.py` — FastAPI with WebSocket route.
- `app/ws/manager.py` — local in-process registry: `user_id → {socket}`.
- `app/ws/redis_bus.py` — Redis pub/sub: each replica subscribes to `ws:user:{user_id}` channels for its locally connected users.
- `app/kafka_bridge.py` — Kafka consumer (group_id `notification`) reading `user.registered`, `job.application.submitted`, `job.application.status_changed`. For each event, `redis.publish("ws:user:{user_id}", payload)`.
- `app/ws/router.py` — `WS /ws/updates`:
  1. Verify JWT (query param or `Sec-WebSocket-Protocol`).
  2. Register socket locally, subscribe to user's Redis channel.
  3. Forward Redis messages to socket.
  4. Heartbeat ping every 30 s; close on miss.

### Client expectations
- Connect with `?token=<jwt>`.
- Auto-reconnect with exponential backoff (1s → 30s).
- Render incoming events as toasts / inline updates.

**Exit criteria:** open two browser tabs (same user), apply for a job, both tabs receive the event in <1 s. Kill one notification replica — other replica still delivers.

---

## Phase 6 — API Gateway (½ day)

**Goal:** Single entry point with edge concerns.

### Choice
- Dev: thin **FastAPI gateway** for full control.
- Prod: **Traefik** (declarative, less code).

### Responsibilities
- Path routing: `/auth/*` → auth, `/jobs/*` & `/applications/*` → jobs, `/ws/*` → notification.
- JWT verification using cached JWKS from Auth.
- Forward `X-User-Id`, `X-User-Email`, `X-Trace-Id` headers.
- Rate limit per IP and per user (Redis token bucket).
- CORS, request logging.

**Exit criteria:** all client traffic flows through `:8080`; downstream services no longer publicly exposed.

---

## Phase 7 — Outbox Pattern (1 day)

**Goal:** Atomic DB write + event publish — no lost or phantom events.

### Per service (Auth, Jobs)
1. Add `outbox` table:
   ```sql
   outbox (
     id UUID PRIMARY KEY,
     topic TEXT, key TEXT, payload JSONB,
     created_at TIMESTAMPTZ, published_at TIMESTAMPTZ NULL
   )
   ```
2. Write to `outbox` in the **same transaction** as the domain write.
3. **Outbox relay** background task per service: `SELECT … WHERE published_at IS NULL FOR UPDATE SKIP LOCKED LIMIT 100`, publish to Kafka, mark published.
4. Replace direct `producer.send()` calls with outbox inserts.

**Exit criteria:** kill Kafka mid-request; events still publish on recovery; no events lost.

---

## Phase 8 — Frontend (1.5 days, can parallelize)

**Goal:** A minimal but real client.

### Stack
- **Next.js** (React) + **TanStack Query** + **Tailwind** + **shadcn/ui**.

### Pages
- `/register`, `/login` — POST to gateway, store JWT (httpOnly cookie via gateway).
- `/jobs` — list + apply.
- `/applications` — current user's applications.
- Global toast component fed by a `useNotifications()` hook (WebSocket connection).

**Exit criteria:** full flow demonstrable in a browser — register → login → apply → live toast.

---

## Phase 9 — Observability (½ day)

**Goal:** See what's happening across services.

### Wiring
- **OpenTelemetry SDK** in each FastAPI app.
- Inject `trace_id` into outbox rows and Kafka headers.
- Consumers extract `trace_id` and continue the span.
- Export to **OTLP collector** → **Jaeger** (traces) and **Prometheus** (metrics).
- Grafana dashboards: request rate/latency, Kafka lag per consumer, DLQ depth.

**Exit criteria:** one trace shows `Gateway → Jobs → Outbox → Kafka → Email Consumer → SendGrid`.

---

## Phase 10 — CI/CD & Hardening (1 day)

### CI (GitHub Actions per service)
- Path-filtered: only build/test the changed service.
- `lint → test → build image → push → deploy` pipeline.
- Contract test: each service publishes events still match `libs/events` schemas.

### Hardening
- Secrets via `.env` in dev, Vault / AWS Secrets Manager in prod.
- TLS everywhere (Traefik ACME in prod).
- Rate limit + CAPTCHA on `/auth/register` and `/auth/login`.
- Schema Registry + Avro/Protobuf migration.
- Replace Zookeeper with **KRaft**.

---

## Phase 11 — Production Deploy (1–2 days)

### Target: Kubernetes (any flavor)
- Helm chart per service (`charts/{auth,jobs,notification,gateway}`).
- Managed Postgres (RDS / Cloud SQL) — one instance per service.
- Managed Kafka (MSK / Confluent Cloud).
- Managed Redis (ElastiCache / Memorystore).
- Ingress = Traefik or cloud LB → Gateway service.
- HPA on services by CPU + Kafka consumer lag.

---

## File Manifest (final)

```
jobs_platform/
├── architecture.md
├── implementation_plan.md
├── Makefile
├── pyproject.toml
├── .env.example
├── infra/
│   ├── docker-compose.yml
│   ├── kafka-init.sh
│   └── k8s/                       (Phase 11)
├── libs/events/
│   ├── topics.py
│   ├── schemas.py
│   ├── envelope.py
│   ├── producer.py
│   └── consumer.py
├── services/
│   ├── gateway/
│   ├── auth/      (app/, alembic/, tests/, Dockerfile)
│   ├── jobs/      (app/, alembic/, tests/, Dockerfile)
│   └── notification/
├── consumers/
│   ├── logger/
│   ├── email/
│   └── analytics/
├── frontend/      (Next.js)
└── scripts/
    ├── dev.sh
    ├── migrate.sh
    └── seed.sh
```

---

## Timeline

| Phase | Effort | Cumulative |
|-------|--------|------------|
| 0 — Foundation         | 0.5d | 0.5d  |
| 1 — Events lib         | 0.5d | 1.0d  |
| 2 — Auth service       | 1.5d | 2.5d  |
| 3 — Jobs service       | 1.5d | 4.0d  |
| 4 — Consumers          | 1.0d | 5.0d  |
| 5 — Notification + WS  | 1.5d | 6.5d  |
| 6 — Gateway            | 0.5d | 7.0d  |
| 7 — Outbox             | 1.0d | 8.0d  |
| 8 — Frontend           | 1.5d | 9.5d  (parallel from P5) |
| 9 — Observability      | 0.5d | 10.0d |
| 10 — CI/CD + hardening | 1.0d | 11.0d |
| 11 — Prod deploy       | 1.5d | 12.5d |

**Solo dev: ~2.5 weeks. Two devs in parallel (backend + frontend): ~1.5 weeks.**

---

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Distributed transactions split DB and Kafka | Outbox pattern (Phase 7) |
| WebSocket sticky sessions on multi-replica | Redis pub/sub fan-out (Phase 5) |
| Event schema drift breaks consumers | `libs/events` + contract tests in CI (Phase 10) |
| JWT key rotation breaks downstream | JWKS endpoint + caching with TTL (Phases 2, 3) |
| Local dev painful with 6+ services | `make dev` + per-service "run alone" mode (Phase 0) |
| Kafka lag invisible | Prometheus consumer lag metrics + Grafana alerts (Phase 9) |

---

## Definition of Done (MVP)

A new visitor can:
1. Register → receive welcome email (console).
2. Log in → see jobs list.
3. Apply to a job → see live toast confirming it.
4. Reconnect later → see application in `/applications`.
5. Admin updates status → user sees live toast.
All three Postgres + Kafka topics show consistent state; one trace per user action visible in Jaeger.
