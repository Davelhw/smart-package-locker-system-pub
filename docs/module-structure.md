# Module Structure

## Purpose

This document defines the proposed backend module structure for the Smart Package Locker Management System submission.

It is designed for a:

- backend-first implementation
- NestJS modular monolith
- challenge-friendly scope
- clean separation of responsibilities
- future-safe expansion without premature complexity

This structure aligns with the locked decisions:

- terminal bound to one station
- automatic locker assignment within station context
- retrieval by `lockerId + pickupCode`
- no pre-booking in core scope
- no full admin/RBAC platform in core scope
- no out-of-service handling in core scope
- pricing engine is business-defined and isolated behind a service boundary

---

## Architecture Style

The system is implemented as a **modular monolith**.

This means:

- one deployable backend application
- clear internal module boundaries
- shared database within the monolith
- business logic separated by domain and use-case ownership
- no forced microservice complexity for the challenge submission

### Why This Is the Right Fit

For this challenge, a modular monolith is the best balance of:

- simplicity
- maintainability
- clarity
- speed of implementation
- future extensibility

It allows the codebase to remain small and readable while still showing strong engineering structure.

---

## Design Principles

### 1. Thin Controllers

Controllers should only:

- receive request input
- validate DTOs
- resolve station or terminal context when needed
- call application services
- map results to API responses

Controllers should not contain business rules.

This includes keeping tiered pricing, free-period handling, and offer-code evaluation out of controllers.

### 2. Use-Case-Oriented Application Layer

Business flows should live in application services such as:

- store parcel
- preview charges
- retrieve parcel
- get station availability

This keeps orchestration logic explicit and testable.

### 3. Domain Logic Behind Services

Important domain logic such as:

- locker allocation
- pickup code generation
- pricing calculation
- retrieval validation

should live behind domain services, not be scattered across controllers or repositories.

### 4. Persistence Is Infrastructure

Database access should be isolated behind repositories or persistence adapters.

Business rules should not depend directly on ORM-specific behavior.

### 5. Station Context Is a First-Class Concern

Station context should be consistently resolved and propagated through use-case execution.

It must not be treated as an optional afterthought.

### 6. Keep Scope Tight

Only modules required by the challenge core scope should exist in the submission.

Do not introduce speculative modules for:

- admin management
- reservations
- hardware integration
- payment
- notifications

unless explicitly required.

---

# Proposed Top-Level Modules

Recommended backend module structure:

```text
src/
  app.module.ts
  common/
  terminal/
  station/
  locker/
  parcel/
  pricing/
  health/
````

---

## Top-Level Module Overview

### `common`

Shared cross-cutting building blocks used by multiple modules.

Typical contents:

* shared enums
* common types
* base error classes
* response envelopes
* validation helpers
* time abstractions if needed
* shared constants

This module should stay small and generic.

It should not become a dumping ground for unrelated logic.

---

### `terminal`

Handles terminal-specific execution context.

Typical responsibilities:

* resolve the active station context
* validate trusted terminal identity if implemented
* expose terminal-context helper services to use cases

Why this module exists:

The system operates through station-bound terminal context, so that concern should be explicit instead of hidden inside controllers.

---

### `station`

Handles station-scoped read behavior and station-level coordination concerns.

Typical responsibilities:

* station lookup
* station existence validation
* station availability summary queries
* station-level read models

This module should remain light in core scope because terminal binding already limits station ambiguity.

---

### `locker`

Owns locker inventory access and locker state persistence.

Typical responsibilities:

* locker lookup
* locker persistence
* available-locker queries
* locker state update to `AVAILABLE` or `OCCUPIED`

This module provides the inventory foundation used by storage and collection flows.

---

### `parcel`

Owns the main business lifecycle of stored parcels.

Typical responsibilities:

* store parcel flow
* preview charges flow
* retrieve parcel flow
* parcel lookup and persistence
* pickup-code-linked retrieval validation
* parcel lifecycle state changes

This is the most important business module in the system.

It should contain the primary application use cases.

---

### `pricing`

Encapsulates business-defined charge calculation.

Typical responsibilities:

* pricing engine contract
* active pricing policy evaluation
* charge preview calculation
* final charge calculation at collection time
* chargeable-day derivation
* optional offer-code validation and application
* pricing breakdown generation for auditability

This module should isolate volatile pricing behavior from parcel lifecycle orchestration.

---

### `health`

Provides operational liveness or readiness checks.

Typical responsibilities:

* health endpoint
* basic service readiness response

This module is operational, not domain-heavy.

---

# Suggested Internal Structure per Module

A practical internal pattern for each business module is:

```text id="d63y9u"
<module>/
  controllers/
  application/
    use-cases/
    dto/
  domain/
    entities/
    services/
    value-objects/
    repositories/
  infrastructure/
    persistence/
    mappers/
```

Not every module must contain every folder.

Use only what is actually needed.

For this challenge, many modules can stay lean.

---

## Example Expanded Structure

```text id="4j9z6m"
src/
  app.module.ts

  common/
    enums/
    errors/
    types/
    utils/

  terminal/
    application/
      services/
    domain/
      services/
    terminal.module.ts

  station/
    application/
      use-cases/
    domain/
      repositories/
    infrastructure/
      persistence/
    station.module.ts

  locker/
    application/
      services/
    domain/
      repositories/
      services/
    infrastructure/
      persistence/
    locker.module.ts

  parcel/
    controllers/
    application/
      dto/
      use-cases/
        store-parcel.use-case.ts
        preview-charges.use-case.ts
        retrieve-parcel.use-case.ts
    domain/
      repositories/
      services/
    infrastructure/
      persistence/
    parcel.module.ts

  pricing/
    application/
      services/
    domain/
      services/
    pricing.module.ts

  health/
    controllers/
    health.module.ts
```

---

# Use-Case Ownership

The main business flows should be centered in the `parcel` module because parcel lifecycle is the core of the challenge.

## `StoreParcelUseCase`

Responsibilities:

* resolve station context
* validate parcel size
* request smallest suitable available locker
* generate pickup code
* create parcel record
* mark locker as occupied
* return storage result

## `PreviewChargesUseCase`

Responsibilities:

* resolve station context
* validate `lockerId + pickupCode`
* load active stored parcel
* pass optional `offerCode` to pricing evaluation
* call pricing engine
* return preview result without changing state

## `RetrieveParcelUseCase`

Responsibilities:

* resolve station context
* validate `lockerId + pickupCode`
* load active stored parcel
* pass optional `offerCode` to pricing evaluation
* calculate final charge
* mark parcel as `COLLECTED`
* record `retrievedAtEpochSec`
* mark locker as `AVAILABLE`
* return collection result

## `GetStationAvailabilityUseCase`

This may live in `station` or `locker`, depending on preferred ownership.

Recommended placement: `station`, because it is a station-scoped read concern.

Responsibilities:

* resolve station context
* query locker counts grouped by size and availability
* return station availability summary

---

# Domain Services

The following domain services are good candidates in this structure.

## `LockerAllocationService`

Recommended home: `locker/domain/services`

Responsibilities:

* find the smallest suitable available locker
* apply deterministic tie-breaking
* remain independent from HTTP or controller concerns

## `PickupCodeGenerator`

Recommended home: `parcel/domain/services`

Responsibilities:

* generate pickup codes
* support uniqueness expectations for active stored parcels

## `RetrievalValidationService`

Recommended home: `parcel/domain/services`

Responsibilities:

* validate locker existence in station context
* validate pickup code match
* reject already collected parcels

## `PricingEngine`

Recommended home: `pricing/domain/services`

Responsibilities:

* evaluate business-defined pricing policy
* calculate deterministic storage charges
* support preview and final calculation
* derive chargeable days after any configured free period
* support at least first 5 chargeable days at RM2/day and next 5 chargeable days at RM4/day
* validate and apply optional offer-code-aware pricing

---

# Repository Boundaries

Repositories should be defined close to domain ownership, while implementations remain in infrastructure.

## `StationRepository`

Recommended home: `station/domain/repositories`

Example responsibilities:

* find station by id
* validate station existence
* return station-related read data

## `LockerRepository`

Recommended home: `locker/domain/repositories`

Example responsibilities:

* find available lockers by station and size
* find locker by id
* update locker status
* produce availability summaries if owned by locker queries

## `ParcelRepository`

Recommended home: `parcel/domain/repositories`

Example responsibilities:

* create stored parcel
* find active stored parcel by `lockerId + pickupCode`
* update parcel to `COLLECTED`
* lookup parcel by id if needed

---

# Transaction Boundaries in Module Design

The module structure should support explicit transactional orchestration.

## Store Parcel Transaction

Should coordinate:

* locker selection
* parcel creation
* pickup code persistence
* locker status update to `OCCUPIED`

## Retrieve Parcel Transaction

Should coordinate:

* retrieval validation
* pricing calculation
* parcel status update to `COLLECTED`
* retrieval timestamp update
* locker status update to `AVAILABLE`

If finalized pricing audit persistence is added, it should be coordinated here as part of the same retrieval orchestration.

This orchestration should happen in application-layer use cases, not in controllers.

---

# Dependency Direction

Recommended dependency direction:

```text id="l4x3w5"
controllers -> application -> domain -> infrastructure
```

Interpretation:

* controllers depend on application services
* application services depend on domain contracts and services
* infrastructure implements persistence and external concerns
* domain should remain independent from transport and framework details as much as practical

In a NestJS monolith, some wiring will still happen at module level, but logical ownership should follow this direction.

---

# Module Interaction Rules

To keep boundaries clean:

* controllers should call their own module application services
* one module should not reach directly into another module’s persistence internals
* cross-module collaboration should happen through explicit service or repository contracts
* pricing logic should not be embedded inside parcel repositories
* locker allocation logic should not be duplicated in parcel controllers
* offer-code validation should not be embedded inside controllers when it is part of pricing behavior

These rules help prevent a monolith from becoming tangled.

---

# Why `parcel` Is the Central Module

The challenge is fundamentally about parcel lifecycle orchestration:

* storing a parcel
* retrieving a parcel
* computing parcel-related charges

That is why `parcel` becomes the central business module.

Other modules support it:

* `terminal` provides station context
* `locker` provides locker inventory and state handling
* `pricing` provides charge calculation
* `station` provides station-scoped summaries

This creates a clear center of gravity for the codebase.

---

# Out-of-Scope Modules Not Included

The following modules are intentionally not part of the core submission:

* `admin`
* `auth`
* `rbac`
* `reservation`
* `notification`
* `payment`
* `audit`
* `hardware-integration`

These are valid future modules, but including them now would dilute the challenge scope.

Current implementation note:

* the build does include a minimal guarded admin locker slice rather than a standalone `admin` platform module
* that slice currently supports listing lockers, creating lockers, editing locker code or size, and decommission / recommission flows in station context

---

# Evolution Path

This structure supports future growth without forcing early microservices.

Likely future module additions include:

* `notification`
* `payment`
* `auth`
* `admin`
* `audit`
* `partner-integration`

Possible future service extraction candidates include:

* pricing
* notifications
* partner integration
* payment

The current modular monolith keeps those future paths open while keeping the current submission focused.

---

# Summary

The proposed module structure is intentionally simple, explicit, and aligned to the challenge core scope.

Its main characteristics are:

* backend-first
* modular monolith
* parcel-centered business orchestration
* station-aware execution
* thin controllers
* isolated pricing boundary
* repository-based persistence access

This structure is strong enough for the current submission and clean enough to evolve later without major redesign.
