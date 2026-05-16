# High-Level Design (HLD)
## Smart Package Locker Management System

## 1. Overview

The Smart Package Locker Management System manages the storage and collection of customer parcels using self-service locker stations.

The system supports:

- managing locker stations and lockers of different sizes
- viewing lockers together with their current availability
- allowing delivery agents to store parcels for customers
- automatically assigning the smallest suitable available locker
- generating a pickup code when a parcel is stored
- allowing customers to collect parcels using the locker identifier and pickup code
- recording parcel storage time
- calculating storage charges based on how long the parcel remained in the locker
- supporting tiered day-based pricing through the pricing engine
- accepting an optional offer code during charge preview and retrieval
- releasing the locker after successful collection

For this submission, the system is implemented primarily as a backend API.

A terminal-style web application may exist as a thin presentation layer, but the backend remains the core deliverable.

---

## 2. Scope

### Core Scope

This submission covers the functional requirements described in:

- Level 1: Basic Locker and Parcel Storage
- Level 2: Parcel Retrieval and Locker Management
- Level 3: Extended Storage Charges

### Optional Scope

The following is treated as optional and not part of the core implementation unless explicitly added later:

- Level 4: Handling Concurrent Requests

---

## 3. Architecture Choice

### Chosen Architecture

- **Style:** Modular Monolith
- **Framework:** NestJS
- **Exposure:** REST API
- **Design Approach:** Domain and application logic separated from framework and transport concerns

### Why Modular Monolith

A modular monolith is the best fit for this challenge because it:

- keeps the solution easy to run and review
- keeps the business logic centralized and understandable
- avoids premature distributed-system complexity
- supports clean separation of concerns
- remains easy to extend later

### Why NestJS

NestJS is used as a thin application framework for:

- module organization
- dependency injection
- request validation
- controller exposure
- testing support

NestJS is not treated as the architecture itself.

Business rules remain independent from controllers and transport details.

---

## 4. Operating Model Assumption

For this submission, the system is assumed to be used through an on-site terminal-style web application or similar interface.

Each terminal is assumed to be pre-configured for **one physical locker station**.

This means:

- one mall, residential complex, or site may contain multiple locker stations
- each locker station has its own locker inventory
- each terminal operates within one locker station context
- parcel storage and collection requests are processed within that station context

The delivery agent or customer does not need to manually choose a station during the normal flow if the terminal is already bound to that station.

This station-aware design keeps the workflow realistic without introducing unnecessary complexity.

---

## 5. High-Level Domain Model

### Station

A physical locker location containing multiple lockers.

Suggested conceptual fields:

- `stationId`
- `stationCode`
- `name`

### Locker

A physical locker belonging to one locker station.

Suggested conceptual fields:

- `lockerId`
- `stationId`
- `lockerCode`
- `size` (`SMALL | MEDIUM | LARGE`)
- `status` (`AVAILABLE | OCCUPIED`)

### Parcel

A parcel stored for customer collection.

Suggested conceptual fields:

- `parcelId`
- `stationId`
- `lockerId`
- `parcelSize` (`SMALL | MEDIUM | LARGE`)
- `pickupCode`
- `status` (`STORED | COLLECTED`)
- `storedAtEpochSec`
- `retrievedAtEpochSec | null`

### Locker Charge Policy

A business-defined pricing policy used by the pricing engine to calculate storage charges.

Suggested concepts:

- policy identifier or version
- grace period definition if applicable
- duration unit definition
- tier definitions
- rate per tier
- partial-period interpretation
- offer evaluation rules

For the pricing change currently in scope, the active policy must be able to express at least:

- first 5 chargeable days at RM2 per day
- next 5 chargeable days at RM4 per day

The free period, partial-day rounding behavior, and any pricing beyond the first 10 chargeable days remain business-configurable policy concerns.

### Storage Charge

A calculated amount returned during preview or collection.

Suggested conceptual fields:

- `baseAmount`
- `discountAmount`
- `finalAmount`
- `currency`
- `policyCode`
- optional offer code resolution details
- optional tier breakdown if needed by implementation

---

## 6. Core Business Rules Summary

The high-level design assumes the following core rules:

- all operations are processed within one resolved station context
- locker assignment is automatic
- the smallest suitable available locker must be preferred
- a locker can hold only one active stored parcel at a time
- retrieval requires `lockerId + pickupCode`
- parcel and locker state changes must remain synchronized
- pricing is determined by a configurable pricing engine, not fixed directly in controller logic
- free period, day-tier thresholds, and offer behavior remain policy concerns inside the pricing engine
- core scope excludes pre-booking, RBAC, maintenance states, and hardware integration

---

## 7. Module Breakdown

A suggested backend module structure is:

```text
src/
  common/
  terminal/
  station/
  locker/
  parcel/
  pricing/
  health/
````

### Module Responsibilities

#### `common`

Shared types, enums, error handling, and cross-cutting utilities.

#### `terminal`

Resolves terminal-bound station context and related request execution context.

#### `station`

Handles station-level queries such as availability summaries.

#### `locker`

Handles locker inventory access, locker lookup, and locker state persistence.

#### `parcel`

Owns the main storage and collection use cases, parcel lifecycle, and retrieval validation.

#### `pricing`

Encapsulates pricing policy evaluation and charge calculation.

#### `health`

Provides operational health or readiness endpoints.

---

## 8. Application Layer Use Cases

The main operational flows should be orchestrated in explicit application services or use cases.

Suggested use cases:

* `StoreParcelUseCase`
* `PreviewChargesUseCase`
* `RetrieveParcelUseCase`
* `GetStationAvailabilityUseCase`

### Reasoning

This keeps:

* business flow orchestration out of controllers
* transaction handling explicit
* domain rules centralized and testable
* framework code thin

---

## 9. High-Level Request Flows

### 9.1 Store Parcel Flow

1. terminal request arrives with parcel size
2. station context is resolved from terminal binding
3. system finds the smallest suitable available locker in that station
4. system generates a pickup code
5. parcel record is created with status `STORED`
6. assigned locker is updated to `OCCUPIED`
7. response returns locker identifier and pickup code

### 9.2 Preview Charges Flow

1. terminal request arrives with `lockerId + pickupCode`
2. station context is resolved
3. system validates that the parcel is an active stored parcel in the current station
4. optional offer code is passed to pricing evaluation when supplied
5. pricing engine calculates the preview amount
6. response returns charge breakdown without changing parcel or locker state

### 9.3 Collect Parcel Flow

1. terminal request arrives with `lockerId + pickupCode`
2. station context is resolved
3. system validates locker and pickup-code pairing
4. optional offer code is passed to pricing evaluation when supplied
5. pricing engine calculates final charge
6. parcel is updated to `COLLECTED`
7. `retrievedAtEpochSec` is recorded
8. locker is updated to `AVAILABLE`
9. finalized pricing outcome is made auditable
10. response returns collection confirmation and charge details

---

## 10. API Surface

The core API surface is intentionally small.

Suggested endpoints:

* `POST /api/v1/parcels/store`
* `POST /api/v1/parcels/retrieval/charges-preview`
* `POST /api/v1/parcels/retrieve`
* `GET /api/v1/station/availability`
* `GET /api/v1/health`

### API Design Notes

* station context is resolved server-side
* clients do not choose lockers during storage
* retrieval identity is `lockerId + pickupCode`
* charge preview and retrieval may accept an optional `offerCode`
* timestamps are represented as Unix epoch seconds
* monetary values should use the smallest currency unit where practical

---

## 11. Persistence Overview

The minimal persistence model consists of only:

* `stations`
* `lockers`
* `parcels`

### Why this is sufficient

These three tables are enough to support:

* station-scoped allocation
* locker availability tracking
* parcel lifecycle management
* retrieval validation
* pricing input calculation

If offer-aware pricing audit persistence is required, the implementation may add a dedicated pricing-audit store without changing the parcel and locker lifecycle boundaries.

### Intentionally excluded from core persistence scope

* users
* roles and permissions
* reservations or pre-booking
* maintenance or out-of-service state tracking
* notification logs
* payment records
* audit history tables

Pricing audit persistence for finalized retrieval is recommended, but the exact schema shape remains an implementation decision at this documentation stage.

---

## 12. State Model

### Locker States

* `AVAILABLE`
* `OCCUPIED`

Lifecycle:

```text
AVAILABLE -> OCCUPIED -> AVAILABLE
```

### Parcel States

* `STORED`
* `COLLECTED`

Lifecycle:

```text
STORED -> COLLECTED
```

### Important Alignment Rule

When a parcel is `STORED`, its locker should be `OCCUPIED`.

When a parcel is `COLLECTED`, its locker should become `AVAILABLE`.

---

## 13. Transaction Boundaries

### Store Parcel Transaction

The following should succeed together:

* select locker
* create parcel record
* persist pickup code
* record `storedAtEpochSec`
* update locker to `OCCUPIED`

### Collect Parcel Transaction

The following should succeed together:

* validate locker and pickup code
* calculate charge
* update parcel to `COLLECTED`
* record `retrievedAtEpochSec`
* update locker to `AVAILABLE`

If implemented, pricing audit persistence should occur in the same retrieval transaction or through an equivalent consistency-safe mechanism.

### Preview Charges

This is read-only and does not require a write transaction.

---

## 14. Non-Functional Design Considerations

### Simplicity

The solution should remain easy to understand, run, test, and review.

### Maintainability

Business rules should be expressed in clear use cases and domain services, not scattered across controllers.

### Testability

Core flows should be verifiable through:

* unit tests for allocation and pricing logic
* integration tests for persistence behavior
* end-to-end tests for main user flows

Pricing tests should cover:

* free-period handling
* chargeable-day derivation
* first-tier and second-tier day charging
* offer-code validation and application

### Extensibility

The modular monolith structure should allow future extraction of bounded contexts if justified later.

### Determinism

Allocation, validation, and pricing outcomes should be deterministic for the same inputs and active business policy.

---

## 15. Out-of-Scope Items

The following are intentionally excluded from the current challenge core scope:

* pre-booking or reservation flows
* admin portal or admin product workflows
* authentication and RBAC
* out-of-service or maintenance locker states
* physical hardware door-control integration
* SMS or email notification delivery
* payment gateway processing
* advanced multi-terminal management workflows
* event-driven architecture or microservices decomposition

These may be added later without changing the core design foundations.

---

## 16. Evolution Path

The chosen modular monolith structure is also a safe starting point for future growth.

Possible future additions include:

* customer notifications
* payment integration
* parcel expiry and return handling
* admin management
* delivery partner integration
* configurable pricing by station
* configurable offer management
* audit logging
* observability
* multi-station operational management

If future scale or ownership boundaries require it, candidate service extraction areas may include:

* locker inventory
* parcel management
* pricing
* notification
* payment
* partner integration

However, microservices are not justified by default for the current challenge scope.

---

## 17. Summary

This high-level design intentionally favors a **simple, backend-first, modular monolith** that is easy to understand and strong enough to support the required challenge scope.

The key design choices are:

* terminal bound to one station
* automatic locker assignment within station context
* retrieval by `lockerId + pickupCode`
* synchronized parcel and locker state transitions
* pricing handled by a configurable pricing engine
* minimal persistence model focused on `stations`, `lockers`, and `parcels`

This produces a solution that is:

* realistic
* maintainable
* testable
* extensible
* not over-engineered
