# Smart Package Locker Management System

## Overview

This repository contains a **backend-first Smart Package Locker Management System**.

The submission focuses on delivering a clean, coherent, and realistic core backend rather than simulating a full production platform.

The system supports the main operational flows of a locker station terminal:

- store a parcel into a suitable locker
- preview retrieval charges
- retrieve a parcel using `lockerId + pickupCode`
- view station availability
- perform health checks

This build also includes a **minimal mocked admin slice** for demonstration purposes:

- hardcoded admin login with JWT
- guarded admin locker endpoints
- locker decommission / recommission support through `isDecommissioned`

The design intentionally favors a **small NestJS modular monolith** over premature distributed architecture, because the challenge scope is better served by clear domain boundaries, simple operational behavior, and safe transactional consistency.

---

## Documentation Guide

Supporting design and decision documents are available under [`docs/`](docs/).

Recommended reading order:

- [Swagger API Docs](https://spapi.davelhw.com/api/v1/docs#/)
  Interactive API documentation for quick review without local setup

- [`docs/testing-guide.md`](docs/testing-guide.md)
  System testing options, scope, and reviewer guidance for API evaluation

- [`docs/hld.md`](docs/hld.md)  
  High-level system design, request flow, and architecture shape

- [`docs/business-rules.md`](docs/business-rules.md)  
  Core storage, retrieval, allocation, and charging rules

- [`docs/assumptions.md`](docs/assumptions.md)  
  Explicit assumptions and scope constraints used in this submission

- [`docs/domain-model.md`](docs/domain-model.md)  
  Main entities, enums, states, and relationships

- [`docs/data-model.md`](docs/data-model.md)  
  Conceptual persistence model and storage structure overview

- [`docs/module-structure.md`](docs/module-structure.md)  
  Internal backend module boundaries and responsibility split

- [`docs/use-cases.md`](docs/use-cases.md)  
  Business and supporting operational flows covered by this build

- [`docs/api-contracts.md`](docs/api-contracts.md)  
  Request and response contract documentation for the API

- [`docs/trade-offs.md`](docs/trade-offs.md)  
  Engineering choices, simplifications, and deferred areas

- [`docs/future-evolution.md`](docs/future-evolution.md)  
  Safe next-step extension ideas beyond the challenge scope

### Reviewer Note

`README.md` is the primary entry point for this submission.

The `docs/` folder exists to provide deeper detail for reviewers who want to inspect architecture decisions, domain boundaries, assumptions, and future evolution.

---

## Architecture Choice

## Why Modular Monolith

This solution uses a **NestJS modular monolith** because it provides:

- strong internal module boundaries
- low operational overhead
- fast implementation and reviewability
- simpler local development and testing
- a clean path for future extraction if scaling or ownership boundaries later justify it

For the challenge scope, a modular monolith is the most practical and maintainable choice.

## Why NestJS

NestJS is used as a thin application framework for:

- module organization
- dependency injection
- request validation
- controller exposure
- testing support

NestJS is not treated as the architecture itself. Business rules remain separated from transport and framework concerns.

---

## Core Scope

### Included

- terminal-driven parcel storage
- automatic locker assignment within station context
- retrieval by `lockerId + pickupCode`
- retrieval charge preview
- pricing engine boundary for charge calculation
- station locker availability view
- health endpoint
- minimal mocked admin login with JWT
- guarded admin locker APIs
- locker decommission / recommission support
- minimal persistence model using:
  - `stations`
  - `lockers`
  - `parcels`

### Excluded from Core Scope

- pre-booking / reservations
- admin portal UI
- persisted user management
- registration flow
- refresh tokens
- RBAC / permission system
- payment processing
- notification delivery
- audit history tables
- advanced multi-terminal management workflows
- event-driven architecture or microservices decomposition

These exclusions are intentional. The submission aims to stay focused, coherent, and challenge-appropriate.

---

## Locked Design Decisions

- backend-first NestJS modular monolith
- terminal is bound to one station
- locker assignment is automatic
- retrieval requires `lockerId + pickupCode`
- no pre-booking in core scope
- no persisted user model, registration flow, refresh token, or RBAC implementation
- pricing is handled by a configurable pricing engine boundary
- `parcelSize` and `lockerSize` share the same value set
- `Parcel.status` and `Locker.status` are separate enums
- `Locker.status` remains `AVAILABLE | OCCUPIED`
- locker decommissioning is modeled separately via `isDecommissioned`

---

## Domain Model Summary

### Main Entities

- `Station`
- `Locker`
- `Parcel`

### Shared Size Enum

```ts
export enum SizeCode {
  SMALL = 'SMALL',
  MEDIUM = 'MEDIUM',
  LARGE = 'LARGE',
}
```

### Separate Status Enums

```ts
export enum ParcelStatus {
  STORED = 'STORED',
  COLLECTED = 'COLLECTED',
}

export enum LockerStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
}
```

### Lifecycle Summary

- locker: `AVAILABLE -> OCCUPIED -> AVAILABLE`
- parcel: `STORED -> COLLECTED`
- locker decommissioning: `isDecommissioned = true` excludes a locker from assignment and station availability counts

---

## Operating Model

The system is assumed to be used through an on-site terminal-style web application or similar interface.

Each terminal is bound to **one physical locker station**.

This means:

- one site may contain multiple locker stations
- each locker station has its own inventory
- each terminal operates within one station context
- parcel storage and retrieval are processed within that station context

Clients do not choose the station during the normal flow when the terminal is already bound to that station.

For this submission, station context is currently resolved server-side and defaults to seeded station `station-a`.

---

## Main API Endpoints

- `POST /api/v1/parcels/store`
- `POST /api/v1/parcels/retrieval/charges-preview`
- `POST /api/v1/parcels/retrieve`
- `GET /api/v1/station/availability`
- `GET /api/v1/health`
- `POST /api/v1/admin/auth/login`
- `GET /api/v1/admin/lockers`
- `POST /api/v1/admin/lockers`
- `PATCH /api/v1/admin/lockers/:lockerId`
- `PATCH /api/v1/admin/lockers/:lockerId/decommission`
- `PATCH /api/v1/admin/lockers/:lockerId/recommission`

### API Notes

- station context is resolved server-side
- clients do not choose lockers during storage
- retrieval identity is `lockerId + pickupCode`
- timestamps are represented as Unix epoch seconds
- monetary values should use the smallest currency unit where practical
- admin endpoints require `Authorization: Bearer <token>`
- admin locker endpoints operate within the current server-resolved station context
- `POST /api/v1/admin/lockers` creates a locker with `lockerCode` and `sizeCode`
- `PATCH /api/v1/admin/lockers/:lockerId` updates `lockerCode` and/or `sizeCode`
- `Locker.status` is not edited through these admin locker endpoints
- decommission / recommission remain separate admin flows
- mocked admin auth is scoped only to the admin demonstration slice, not platform-wide authentication

### Mocked Admin Credential

- username: `admin`
- password: `P@ssw0rd123`

This is intentionally a **minimal mocked authentication mechanism** for guarded admin demonstration endpoints only.

This build does **not** include:

- a user table
- registration
- refresh tokens
- RBAC
- production-grade identity lifecycle management

### Example Requests

```http
POST /api/v1/parcels/store
Content-Type: application/json
X-Terminal-Id: terminal-1

{
  "parcelSize": "SMALL"
}
```

```http
POST /api/v1/parcels/retrieve
Content-Type: application/json
X-Terminal-Id: terminal-1

{
  "lockerId": "locker-s1",
  "pickupCode": "123456"
}
```

```http
POST /api/v1/admin/lockers
Authorization: Bearer <token>
Content-Type: application/json

{
  "lockerCode": "A-101",
  "sizeCode": "SMALL"
}
```

```http
PATCH /api/v1/admin/lockers/locker-s1
Authorization: Bearer <token>
Content-Type: application/json

{
  "lockerCode": "A-102",
  "sizeCode": "MEDIUM"
}
```

Postman collection:

[`docs/postman/Smart-Package-Locker.postman_collection.json`](docs/postman/Smart-Package-Locker.postman_collection.json)

It uses these collection variables:

- `baseUrl`
- `terminalId`
- `lockerId`
- `pickupCode`

Suggested happy path:

1. run `Store Parcel`
2. copy `lockerId` and `pickupCode` from the response into collection variables
3. run `Preview Retrieval Charges`
4. run `Retrieve Parcel`

---

## Module Structure

Suggested backend structure:

```text
src/
  application/
  domain/
  infrastructure/
  modules/
```

### Module Roles

- `application`
  Use cases, application services, error model, repository contracts, pricing contract, time contract, and station context contract

- `domain`
  Core domain records, enums, and shared type aliases

- `infrastructure`
  Prisma/PostgreSQL repositories, persistence wiring, default pricing engine, and system clock implementation

- `modules`
  NestJS HTTP modules, controllers, provider wiring, filters, interceptors, auth slice, and health endpoint

---

## Main Use Cases

### Store Parcel

Store a parcel into the smallest suitable available locker within the current station.

### Preview Charges

Preview storage charges for a stored parcel before retrieval.

### Retrieve Parcel

Retrieve a parcel using `lockerId + pickupCode`, calculate final charges, and release the locker.

### View Station Availability

Return current availability summary for the active station.

### Health Check

Return service health status for readiness or monitoring.

### Mocked Admin Login

The admin demonstration endpoints use a minimal mocked JWT login flow.

Use the Swagger login endpoint here:

- [Swagger API Docs](https://spapi.davelhw.com/api/v1/docs#/)

The default login request body in Swagger already contains the demonstration username and password.

This is intentionally a **minimal mocked authentication mechanism** for guarded admin demonstration endpoints only.

This build does **not** include:

- a user table
- registration
- refresh tokens
- RBAC
- production-grade identity lifecycle management

### Admin Locker Management

List station lockers, create lockers within the current station context, update `lockerCode` and/or `sizeCode`, and handle decommission / recommission through separate flows.

---

## Persistence Model

The conceptual persistence model consists of only:

- `stations`
- `lockers`
- `parcels`

### Why This Is Sufficient

These three logical entities are enough to support:

- station-scoped allocation
- locker availability tracking
- parcel lifecycle management
- retrieval validation
- pricing input calculation
- mocked admin locker management without adding a user table

### Current Implementation Note

This build uses **Prisma-backed PostgreSQL repositories** behind repository interfaces.

That keeps the architecture boundary intact while placing persistence in the infrastructure layer.

### Intentionally Excluded from Persistence Scope

- users
- roles and permissions
- reservations / pre-booking
- notification logs
- payment records
- audit history tables

The locker table does include `isDecommissioned` as a minimal operational control flag. This is intentionally not a broader maintenance workflow model.

---

## Transaction Boundaries

### Store Parcel

The following should succeed together:

- select locker
- create parcel record
- persist pickup code
- record `storedAtEpochSec`
- update locker to `OCCUPIED`

### Retrieve Parcel

The following should succeed together:

- validate locker and pickup code
- calculate charge
- update parcel to `COLLECTED`
- record `retrievedAtEpochSec`
- update locker to `AVAILABLE`

### Preview Charges

This is read-only and does not require a write transaction.

---

## Assumptions

Key assumptions used in this build:

- each terminal is bound to one locker station
- locker allocation happens within that station context
- no pre-booking is supported in core scope
- admin authentication is mocked with one hardcoded credential and JWT
- no persisted users, registration, refresh tokens, or RBAC are included
- locker decommissioning is supported through `isDecommissioned`, while `Locker.status` stays `AVAILABLE | OCCUPIED`
- pickup notifications are external to the system
- storage charge is calculated by a pricing engine using business-defined policy
- any default tariff used for demonstration is configuration, not permanent domain truth

---

## Trade-offs

### Chosen

- modular monolith over microservices
- terminal-bound station context over free station selection
- automatic locker assignment over manual selection
- pricing isolated behind a service boundary instead of hardcoded retrieval logic
- minimal entity set over broader enterprise modeling
- minimal mocked admin guard over full identity system
- separate decommission flag over expanding `Locker.status`

### Deferred

- reservations
- persisted authentication and RBAC
- full maintenance workflows
- hardware integration
- notifications
- payment integration
- audit/event history
- alternative persistence backends

---

## Testing Approach

Implemented testing includes:

### Unit Tests

- locker allocation chooses the smallest suitable available locker
- store parcel flow persists the parcel and marks the locker occupied
- retrieve parcel flow marks the parcel collected and releases the locker
- retrieval validation rejects already collected parcel access
- decommissioned lockers are excluded from assignment
- unit tests do not require PostgreSQL

### End-to-End Tests

- successful health check
- successful parcel storage
- successful charge preview
- successful retrieval with valid `lockerId + pickupCode`
- retrieval rejection for already collected parcel
- station availability response shape verification
- admin login success and failure
- guarded admin locker API rejection without JWT
- decommissioned lockers excluded from assignment and station availability
- decommission rejection for occupied lockers
- e2e tests require PostgreSQL running and reachable at `localhost:5433`

### Recommended Additional Evolution

If extended further, the test strategy should continue to cover:

- storage failure when no suitable locker exists
- invalid pickup code rejection
- locker/pickup mismatch rejection
- persistence-backed transaction behavior

---

## How to Run

### Prerequisites

- Node.js 20+ (`22.x` recommended)
- pnpm
- Docker and Docker Compose

---

## Local Development Flow

### Quick Start

```bash
cp .env.example .env
pnpm install
docker compose up -d postgres
pnpm prisma:generate
pnpm prisma:migrate:dev
pnpm prisma:seed
pnpm start:dev
```

This is the recommended reviewer flow for local development.

### Local Environment Notes

`.env.example` is configured for host-side Prisma and NestJS commands:

```text
DATABASE_URL=postgresql://postgres:postgres@localhost:5433/smart_package_locker?schema=public
ADMIN_JWT_SECRET=smart-locker-admin-secret
ADMIN_JWT_EXPIRES_IN_SEC=3600
```

### Start PostgreSQL Only

```bash
docker compose up -d postgres
```

Stop it later if needed:

```bash
docker compose stop postgres
```

### Prisma Workflow

Generate Prisma client:

```bash
pnpm prisma:generate
```

Apply development migrations:

```bash
pnpm prisma:migrate:dev
```

Seed the baseline station and lockers:

```bash
pnpm prisma:seed
```

Open Prisma Studio if needed:

```bash
pnpm prisma:studio
```

### Start the App on Host

```bash
pnpm start:dev
```

If `pnpm build` fails because `dist/` contains stale artifacts owned by another user, clear or fix ownership of `dist/` before rebuilding.

### Local URLs

Application base URL:

```text
http://localhost:3330
```

API base path:

```text
/api/v1
```

Swagger UI:

```text
http://localhost:3330/api/v1/docs
```

OpenAPI JSON:

```text
http://localhost:3330/api/v1/docs-json
```

---

## Docker Runtime Flow

### Full Docker Startup

If you want both the app and PostgreSQL in Docker:

```bash
cp .env.example .env
docker compose up --build
```

This uses the built image as the runtime container.

The app container starts by applying:

```bash
pnpm prisma migrate deploy
```

and then launches:

```bash
node dist/main.js
```

### Docker Runtime Notes

- host PostgreSQL port: `localhost:5433`
- app container PostgreSQL host: `postgres:5432`
- app URL: `http://localhost:3330`

### Seeding Note

The Docker app startup applies migrations automatically, but it does **not** automatically run the seed script.

If you want seeded sample data for reviewer checks, seed separately using the local Prisma workflow before or after container startup, depending on how you are operating the environment.

---

## Build and Run Compiled App

```bash
pnpm build
pnpm start
```

---

## Run Tests

```bash
pnpm test:unit
pnpm test:e2e
pnpm test
```

Testing notes:

- `pnpm test:unit` does not require PostgreSQL
- `pnpm test:e2e` requires PostgreSQL running on `localhost:5433`
- if you use Docker Postgres for tests, start it first with `docker compose up -d postgres`

---

## Final Verification Checklist

```bash
pnpm prisma:generate
pnpm prisma:migrate:dev
pnpm prisma:seed
pnpm test:unit
pnpm test:e2e
pnpm start:dev
```

Then confirm:

- Swagger UI loads at `http://localhost:3330/api/v1/docs`
- OpenAPI JSON loads at `http://localhost:3330/api/v1/docs-json`

---

## Logging and Error Handling

This build includes:

- global exception handling through a Nest exception filter
- minimal structured HTTP logging through a Nest interceptor
- file-based logging for:
  - actions
  - exceptions
  - system errors

This keeps controller code cleaner while centralizing transport-level error mapping and request logging behavior.

---

## Implementation Notes

This submission currently uses:

- Prisma-backed PostgreSQL repositories
- seeded station `station-a`
- seeded lockers for `SMALL`, `MEDIUM`, and `LARGE`, including two `SMALL` lockers
- Docker Compose scaffolding for local database and container runtime
- global exception handling via a Nest exception filter
- minimal structured HTTP logging via a Nest interceptor
- JSON-safe number serialization for epoch second response fields
- mocked admin authentication for admin demonstration endpoints only

This submission intentionally does **not** include:

- persisted user identities
- registration flows
- refresh token lifecycle
- RBAC / permission management
- production-grade authentication / authorization platform
- background jobs
- notifications
- payment flows

---

## Future Evolution

Possible future additions include:

- customer notifications
- payment integration
- parcel expiry and return handling
- richer admin management
- delivery partner integration
- configurable pricing by station
- audit logging
- observability
- multi-station operational management
- persisted identities and RBAC
- maintenance workflow expansion beyond `isDecommissioned`

If future scale or ownership boundaries require it, candidate extraction areas may include:

- locker inventory
- parcel management
- pricing
- notification
- payment
- partner integration

Microservices are not justified by default for the current challenge scope.

---

## Submission Notes

This submission intentionally prioritizes:

- clear domain boundaries
- readable APIs
- realistic operational behavior
- safe transactional consistency
- maintainable architecture
- focused challenge scope without unnecessary complexity

The goal is not to simulate every real-world feature, but to produce a coherent, senior-level core design that can be implemented, tested, and extended safely.

For convenience during review, a hosted Swagger UI is also available at:
https://spapi.davelhw.com/api/v1/docs#/
