# EventFlow Jobs Platform

A production-grade event-driven job application system with real-time updates and distributed architecture.

![Roleup demo walkthrough](media/roleup-demo.gif)

[▶ Watch full-quality MP4](media/roleup-demo.mp4)

## Overview

- [Problem](#problem)
- [Solution](#solution)
- [Architecture](#architecture)
- [Core Engineering Concepts](#core-engineering-concepts)
- [Example Flow: Job Application](#example-flow-job-application)
- [Tech Stack](#tech-stack)
- [Repository Structure](#repository-structure)
- [Run Locally](#run-locally)
- [API Overview](#api-overview)
- [Design Decisions](#design-decisions)
- [Trade-offs](#trade-offs)
- [Current Status](#current-status)
- [Future Work](#future-work)
- [Summary](#summary)

## Problem

Traditional job platforms are often built as monoliths:

- Tight coupling between services
- Synchronous workflows for side effects
- Poor scalability under uneven load
- No real-time feedback for users

This creates:

- Slow user experience
- Fragile deployments
- Difficult scaling
- Low fault isolation across domains

## Solution

This project implements a distributed, event-driven system where:

- Each service owns its data and logic
- State changes are published as Kafka events
- Side effects are handled asynchronously by independent consumers
- Users receive real-time updates via WebSockets

The system is designed for:

- Scalability
- Fault tolerance
- Service isolation
- Real-time user experience

## Architecture

```text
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

Client traffic enters through the API Gateway, which verifies JWTs and routes requests to the appropriate backend service.

- REST handles synchronous request-response operations
- Kafka handles asynchronous communication between services
- Redis provides WebSocket fan-out for live notifications
- PostgreSQL is isolated per service, with no shared database

## Core Engineering Concepts

### Event-Driven Architecture

All important state changes are emitted as domain events and consumed independently by downstream services.

### Outbox Pattern

Database writes and event creation happen atomically, preventing data-event inconsistency.

### Service Isolation

Each service owns its schema and persistence layer. No service reads another service's database directly.

### Real-Time Updates

The notification layer uses WebSockets and Redis pub/sub to push updates instantly to connected clients.

### Observability

Trace IDs propagate across HTTP and Kafka so distributed flows can be followed end to end.

### JWT Trust Boundary

Authentication is handled by the Auth service, while other services verify signed tokens without synchronous auth lookups.

## Example Flow: Job Application

1. A user applies for a job
2. Jobs Service writes the application to Postgres
3. An outbox record is written in the same transaction
4. The outbox relay publishes the event to Kafka
5. Notification Service consumes the event
6. Redis broadcasts it to the user's WebSocket channel
7. The client receives the update in real time
8. Logger, Email, and Analytics consumers process the same event independently

## Tech Stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | Next.js, React, Tailwind | User interface |
| Gateway | FastAPI | Routing, JWT verification, edge concerns |
| Auth | FastAPI, PostgreSQL | Registration, login, token issuing |
| Jobs | FastAPI, PostgreSQL | Jobs and applications |
| Notifications | FastAPI, Redis, WebSockets | Live updates |
| Event Bus | Kafka | Async event transport |
| Consumers | Python workers | Logging, email, analytics |
| Observability | OpenTelemetry, Jaeger, Prometheus | Traces and metrics |
| Tooling | `uv`, Alembic, Docker Compose, Make | Dev workflow and infrastructure |

## Repository Structure

```text
jobs_platform/
├── services/
│   ├── gateway/         FastAPI gateway
│   ├── auth/            Auth service
│   ├── jobs/            Jobs and applications service
│   └── notification/    WebSocket notification service
├── consumers/
│   ├── logger/          Event logging consumer
│   ├── email/           Email side-effect consumer
│   └── analytics/       Analytics consumer
├── libs/
│   ├── events/          Shared event schemas and wrappers
│   ├── auth/            JWT/JWKS verification helpers
│   └── outbox/          Outbox helpers and relay logic
├── infra/               Local infrastructure setup
├── web/                 Next.js frontend
└── scripts/             Utility scripts
```

## Run Locally

```bash
make dev
make keys
make sync
make migrate-auth
make migrate-jobs
make seed
```

Run services in separate terminals:

```bash
make run-auth
make run-jobs
make run-notification
make run-gateway
```

Run consumers:

```bash
make run-logger
make run-email
make run-analytics
```

## API Overview

Auth:
- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`

Jobs:
- `GET /jobs`
- `POST /jobs/{id}/apply`
- `GET /applications`

Notification:
- `WS /ws/updates`

## Design Decisions

Why Kafka?  
It decouples producers from consumers and allows side effects to scale independently.

Why separate databases?  
It enforces service ownership and prevents tight coupling through shared persistence.

Why WebSockets + Redis?  
It supports real-time UX while still allowing multiple notification replicas to serve connections.

Why Outbox pattern?  
It ensures DB state and published events remain consistent even during failures.

Why JWT with RS256?  
It lets Auth sign tokens once while other services verify them safely using the public key.

## Trade-offs

- Higher system complexity than a monolith
- Eventual consistency instead of immediate cross-service coordination
- More operational overhead from Kafka, Redis, and multiple databases
- Harder debugging without strong tracing and metrics

## Current Status

Implemented:

- Foundation and local infrastructure
- Shared events library
- Auth service
- Jobs service
- Background consumers
- Notification service
- API gateway
- Outbox pattern
- Frontend
- Observability

Remaining:

- CI/CD hardening
- Production deployment

## Future Work

- Schema Registry with Avro or Protobuf
- Kubernetes deployment
- Stronger CI/CD pipelines
- Additional security hardening
- Persistent notification inbox workflows
- Recruiter and admin capabilities
- Recommendation and relevance features

## Summary

This project is designed to reflect real-world backend architecture: distributed systems, event-driven workflows, service isolation, and real-time user interaction.

It is not a CRUD demo.
