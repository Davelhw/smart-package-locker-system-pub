# Domain Model

## Purpose

This document defines the core domain model for the Smart Package Locker Management System submission.

It describes:

- core entities
- enums and shared value sets
- aggregate boundaries
- entity relationships
- lifecycle states
- business invariants
- domain service responsibilities

This domain model is intentionally limited to the challenge core scope and aligns with the following locked decisions:

- backend-first NestJS modular monolith
- terminal is bound to one station
- locker assignment is automatic within station context
- parcel retrieval requires `lockerId + pickupCode`
- no pre-booking in core scope
- no persisted user model, registration flow, refresh token, or RBAC implementation
- pricing is handled by a configurable pricing engine
- `Locker.status` remains `AVAILABLE | OCCUPIED`; decommissioning is modeled separately via `isDecommissioned`

---

## Domain Scope

The core business flow is simple:

1. a parcel is stored at a station terminal
2. the system automatically assigns an available locker within that station
3. the system generates a pickup code for the stored parcel
4. the parcel remains stored until collected
5. retrieval is performed using `lockerId + pickupCode`
6. applicable charges are calculated by a pricing engine at retrieval or preview time
7. once collected, the parcel is completed and the locker becomes available again

---

## Core Design Principles

### 1. Station-Scoped Operation

All storage and retrieval operations happen within a resolved station context.

A terminal is bound to exactly one station.

The client does not operate across arbitrary stations in core scope.

### 2. Automatic Locker Assignment

Locker selection is not user-driven in core scope.

The system chooses an eligible available locker within the active station.

### 3. Shared Size Vocabulary

`parcelSize` and `lockerSize` represent the same domain vocabulary and should share the same value set.

### 4. Separate Status Enums

`Parcel.status` and `Locker.status` must be modeled separately because they describe different domain concepts.

### 5. Pricing as a Domain Service

Charge calculation must not be hardcoded into the parcel or locker entities.

It belongs behind a pricing domain service / policy evaluation boundary.

That pricing boundary is also responsible for free-period handling, tier evaluation, and optional offer-code evaluation.

---

# Ubiquitous Language

## Station

A physical locker station containing multiple lockers.

A terminal is bound to exactly one station.

## Terminal

An operational client endpoint at a station.

In core scope, terminal behavior is represented as station-bound execution context rather than a full domain entity with lifecycle.

## Locker

A physical storage compartment inside a station.

A locker has a size and an availability state.

## Parcel

A stored package currently assigned to a locker, or one that has already been collected.

A parcel has a lifecycle independent from locker availability semantics.

## Pickup Code

A generated code used together with `lockerId` to authorize retrieval.

## Offer Code

An optional pricing input supplied during charge preview or retrieval.

It is not part of parcel identity and must be evaluated only through the pricing boundary.

## Pricing Engine

A business-defined calculation component that determines applicable charges from policy, timing, and context.

---

# Enums and Shared Value Sets

## Shared Size Value Set

Parcel size and locker size share the same value set.

```ts
export enum SizeCode {
  SMALL = 'SMALL',
  MEDIUM = 'MEDIUM',
  LARGE = 'LARGE',
}
````

### Meaning

* `SMALL`: fits small parcels and small lockers
* `MEDIUM`: fits medium parcels and medium lockers
* `LARGE`: fits large parcels and large lockers

This shared value set keeps fit validation simple and explicit.

---

## Parcel Status Enum

```ts
export enum ParcelStatus {
  STORED = 'STORED',
  COLLECTED = 'COLLECTED',
}
```

### Meaning

* `STORED`: parcel is currently in a locker and is retrievable
* `COLLECTED`: parcel has already been collected and is no longer active

---

## Locker Status Enum

```ts
export enum LockerStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
}
```

### Meaning

* `AVAILABLE`: locker can be assigned to a new parcel
* `OCCUPIED`: locker is currently holding an active stored parcel

---

# Core Entities

## 1. Station

### Purpose

Represents a physical locker station that contains multiple lockers.

### Responsibilities

* defines the physical and operational boundary for storage and retrieval
* owns locker inventory
* scopes allocation and validation rules

### Suggested Shape

```ts
export type Station = {
  id: string;
  code: string;
  name: string;
  createdAtEpochSec: bigint;
  updatedAtEpochSec: bigint;
};
```

### Notes

In this challenge, `Station` remains intentionally small.

It is not overloaded with address, maintenance, operator, or business-hours concerns.

---

## 2. Locker

### Purpose

Represents a physical locker compartment inside a station.

### Responsibilities

* belongs to exactly one station
* exposes a size category
* exposes whether it is available or occupied
* participates in automatic locker allocation

### Suggested Shape

```ts
export type Locker = {
  id: string;
  stationId: string;
  lockerCode: string;
  sizeCode: SizeCode;
  status: LockerStatus;
  isDecommissioned: boolean;
  createdAtEpochSec: bigint;
  updatedAtEpochSec: bigint;
};
```

### Notes

A locker is a resource that becomes occupied when a parcel is stored and becomes available again after that parcel is collected.

This build also allows a locker to be decommissioned independently of `Locker.status`.
That flag removes the locker from assignment and station availability while preserving the locked `AVAILABLE | OCCUPIED` status enum.

---

## 3. Parcel

### Purpose

Represents a parcel stored in a locker for later customer collection.

### Responsibilities

* belongs to one station
* is assigned to one locker
* carries one parcel size
* owns the pickup code used for retrieval
* records storage and collection timestamps
* participates in charge calculation inputs

### Suggested Shape

```ts
export type Parcel = {
  id: string;
  stationId: string;
  lockerId: string;
  parcelSize: SizeCode;
  pickupCode: string;
  status: ParcelStatus;
  storedAtEpochSec: bigint;
  retrievedAtEpochSec: bigint | null;
  createdAtEpochSec: bigint;
  updatedAtEpochSec: bigint;
};
```

### Notes

A parcel is the main business object in the system.

It is created when storage succeeds and remains active until collected.

Offer codes are intentionally not modeled as parcel identity fields in the core entity because they are optional pricing inputs rather than parcel lifecycle attributes.

---

# Aggregate Boundaries

## Station Aggregate Boundary

`Station` is primarily a boundary and scoping concept.

For this challenge, it does not need heavy aggregate behavior beyond identifying the active locker inventory context.

---

## Locker Aggregate Boundary

`Locker` can be modeled as its own aggregate root for persistence and availability state changes.

However, locker assignment and release behavior are orchestrated by application/domain services rather than by exposing rich locker-side workflows.

Reason:

* locker assignment depends on station inventory queries
* locker state changes are tightly coupled to parcel storage and collection operations
* allocation logic is better centralized than spread across entities

---

## Parcel Aggregate Boundary

`Parcel` is the main business aggregate for the storage and retrieval lifecycle.

It owns:

* retrieval identity via `pickupCode`
* parcel status
* storage time
* retrieval time

The retrieval process is centered around the active parcel identified by:

* `lockerId`
* `pickupCode`
* current station context

---

# Entity Relationships

## Station to Locker

One station has many lockers.

A locker belongs to exactly one station.

```text
Station 1 ---- * Locker
```

## Station to Parcel

One station has many parcels over time.

A parcel belongs to exactly one station.

```text
Station 1 ---- * Parcel
```

## Locker to Parcel

One locker can be associated with many parcel records over time.

However, only one active stored parcel may occupy a locker at any given moment.

```text
Locker 1 ---- * Parcel (historically)
Locker 1 ---- 0..1 active STORED Parcel
```

---

# Fit Rules

## Allowed Size Fits

Because locker and parcel use the same size vocabulary, fit rules are simple:

* `SMALL` parcel -> `SMALL`, `MEDIUM`, `LARGE`
* `MEDIUM` parcel -> `MEDIUM`, `LARGE`
* `LARGE` parcel -> `LARGE`

## Invalid Fits

* `MEDIUM` parcel -> `SMALL`
* `LARGE` parcel -> `SMALL`
* `LARGE` parcel -> `MEDIUM`

---

# Lifecycle States

## Locker Lifecycle

Core locker lifecycle:

```text
AVAILABLE -> OCCUPIED -> AVAILABLE
```

### Transition Meaning

* `AVAILABLE -> OCCUPIED`

  * happens when a parcel is successfully stored into the locker

* `OCCUPIED -> AVAILABLE`

  * happens when the stored parcel is successfully collected

No other locker states exist in core scope.

---

## Parcel Lifecycle

Core parcel lifecycle:

```text
STORED -> COLLECTED
```

### Transition Meaning

* `STORED`

  * parcel has been placed in a locker
  * pickup code exists
  * locker is occupied
  * parcel is retrievable

* `COLLECTED`

  * parcel has been successfully collected
  * retrieval timestamp is recorded
  * locker has been released

No reverse transition exists in core scope.

---

# Business Invariants

## 1. Station Consistency Invariant

A parcel, its assigned locker, and the active request context must all belong to the same station.

This prevents cross-station storage or retrieval inconsistencies.

---

## 2. Single Active Occupancy Invariant

At most one active stored parcel may be associated with a locker at any given time.

This is equivalent to saying:

* one locker cannot hold two active parcels
* one active parcel occupies exactly one locker

---

## 3. Locker Availability Invariant

A locker may be assigned only when its status is `AVAILABLE`.

A locker in `OCCUPIED` status must not be assigned again until the current parcel is collected.

---

## 4. Parcel Retrieval Identity Invariant

A parcel is retrievable only when all of the following are true:

* the locker belongs to the current station
* the pickup code matches
* the parcel status is `STORED`

---

## 5. Status Alignment Invariant

When a parcel is `STORED`, its locker should be `OCCUPIED`.

When a parcel becomes `COLLECTED`, its locker should become `AVAILABLE`.

---

## 6. Timestamp Invariant

For a collected parcel:

* `storedAtEpochSec` must exist
* `retrievedAtEpochSec` must exist
* `retrievedAtEpochSec >= storedAtEpochSec`

For a stored parcel:

* `retrievedAtEpochSec` should be `null`

---

## 7. Pickup Code Immutability Invariant

Once assigned to a parcel, the pickup code must not change.

---

## 8. Active Pickup Code Uniqueness Invariant

A pickup code should be unique across all actively stored parcels.

This reduces ambiguity and supports safe retrieval validation.

---

# Domain Services

## 1. LockerAllocationService

### Purpose

Selects the smallest suitable available locker within the active station.

### Responsibilities

* filter lockers by station
* filter lockers by `AVAILABLE` status
* enforce size-fit rules
* prefer the smallest suitable locker
* apply deterministic tie-breaking when more than one candidate exists

### Example Responsibility Boundary

This service decides **which locker should be assigned**, but does not itself persist parcel creation.

---

## 2. PickupCodeGenerator

### Purpose

Generates retrieval codes for newly stored parcels.

### Responsibilities

* generate a pickup code
* support uniqueness expectations for active stored parcels
* keep generation logic outside entity constructors if desired

---

## 3. RetrievalValidationService

### Purpose

Validates whether a retrieval request is valid.

### Responsibilities

* validate locker existence in current station
* validate pickup code
* validate locker and pickup-code pairing
* validate parcel is still in `STORED` status
* reject already collected parcels

---

## 4. PricingEngine

### Purpose

Calculates storage charges based on business-defined charge policy.

### Responsibilities

* receive timing inputs such as:

  * `storedAtEpochSec`
  * retrieval time or preview time
* derive chargeable days after any configured free period
* evaluate tiered day-based pricing
* validate and apply an optional offer code
* apply configured policy rules
* return deterministic charge output
* guarantee non-negative results

### Important Boundary

The pricing engine is not the parcel entity.

This keeps volatile pricing logic outside the core parcel state model.

For the pricing change in scope, the engine must be able to support at least:

* first 5 chargeable days at RM2 per day
* next 5 chargeable days at RM4 per day

The exact free-period length, partial-day rounding rule, and any pricing beyond the first 10 chargeable days remain policy configuration concerns.

### Pricing Output Expectation

The pricing result should make these concepts explicit:

* base amount before offer application
* discount amount, if any
* final payable amount
* policy code or version used
* tier and chargeable-day breakdown as needed for explanation

---

# Domain Events

Formal event-driven architecture is out of scope for the challenge, but conceptually the following domain events exist:

* `ParcelStored`
* `ParcelCollected`
* `LockerOccupied`
* `LockerReleased`

These do not require an event bus in the core submission, but they help describe business transitions clearly.

---

# Application Flow Ownership

Although the domain model defines entities and invariants, the main operational flows are orchestrated in application/use-case layer services such as:

* `StoreParcelUseCase`
* `PreviewChargesUseCase`
* `RetrieveParcelUseCase`

Reason:

* these flows coordinate multiple entities and repositories
* they enforce transaction boundaries
* they call domain services such as locker allocation and pricing

---

# Out-of-Scope Concepts

The following concepts are intentionally excluded from the core domain model:

* reservation / booking
* admin users
* RBAC / permissions
* maintenance / out-of-service locker lifecycle
* hardware door control
* notification delivery
* payment settlement
* audit history and workflow approvals

These may be added later without changing the core parcel-locker-station model.

---

# Minimal Conceptual Diagram

```text
Station
  ├── Locker (AVAILABLE | OCCUPIED)
  └── Parcel (STORED | COLLECTED)

Parcel
  ├── belongs to one Station
  ├── assigned to one Locker
  ├── has one SizeCode
  ├── has one PickupCode
  ├── has storedAtEpochSec
  └── may have retrievedAtEpochSec

Locker
  ├── belongs to one Station
  ├── has one SizeCode
  └── has one LockerStatus
```

---

# Summary

The core domain model is built around three primary entities:

* `Station`
* `Locker`
* `Parcel`

The most important modeling decisions are:

* station-scoped operation
* automatic locker assignment
* shared size vocabulary
* separate parcel and locker status enums
* pricing isolated behind a domain service boundary

This model is intentionally simple, but it is strong enough to support:

* parcel storage
* retrieval by `lockerId + pickupCode`
* charge preview
* charge calculation at collection time
* locker availability tracking
* clean transactional consistency
