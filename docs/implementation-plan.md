# Implementation Plan

This document proposes a practical implementation order for the Smart Package Locker Management System.

The goal is to build the system incrementally while preserving clarity, transactional safety, and testability.

---

## 1. Delivery Priorities

Implementation should follow this order:

1. project scaffold and module structure
2. domain model and persistence model
3. core repositories and services
4. parcel storage flow
5. pricing preview flow
6. parcel retrieval flow
7. station availability flow
8. health endpoint
9. tests, seed data, and documentation polish

---

## 2. Module Build Order

Suggested module build sequence:

### 1. `common`
Build shared primitives first:
- enums
- shared errors
- base response types
- validation helpers
- time abstraction if needed

### 2. `station`
Build station read model and station lookup support.

### 3. `locker`
Build locker entity, repository, and availability queries.

### 4. `parcel`
Build parcel entity, repository, and core use cases.

### 5. `pricing`
Build pricing interface and initial default implementation.

### 6. `terminal`
Build terminal context resolution for station binding.

### 7. `health`
Add health endpoint last because it is operational but not domain-critical.

---

## 3. Entity / Model Build Order

Suggested persistence order:

### 1. `stations`
Reason:
- foundational parent entity
- needed to scope lockers and terminal context

### 2. `lockers`
Reason:
- depends on station
- required for allocation and availability

### 3. `parcels`
Reason:
- depends on station and locker flows
- represents the main business object

---

## 4. Repository Contracts

Define repository interfaces before implementation:

### StationRepository
- `findById(stationId)`
- `getAvailabilitySummary(stationId)`

### LockerRepository
- `findAvailableLockerForSize(stationId, sizeCode)`
- `markOccupied(lockerId)`
- `markAvailable(lockerId)`
- `findById(lockerId)`

### ParcelRepository
- `createStoredParcel(data)`
- `findActiveStoredParcelByLockerIdAndPickupCode(lockerId, pickupCode)`
- `markCollected(parcelId)`
- `findById(parcelId)`

This keeps use cases independent from storage details.

---

## 5. Service / Domain Logic Build Order

### 1. `LockerAllocationService`
- size-compatible locker selection
- station-aware allocation logic

### 2. `PickupCodeGenerator`
- generate pickup code
- optionally enforce uniqueness policy if required

### 3. `PricingEngine`
- define interface first
- add default policy implementation later

### 4. `RetrievalValidationService`
- validate parcel status
- validate retrievability rules

---

## 6. API Implementation Order

### Step 1 — `POST /api/v1/parcels/store`
Why first:
- most central flow
- proves station context + locker allocation + transactional consistency

### Step 2 — `POST /api/v1/parcels/retrieval/charges-preview`
Why second:
- simpler read-heavy flow
- validates parcel lookup and pricing boundary

### Step 3 — `POST /api/v1/parcels/retrieve`
Why third:
- builds on parcel lookup and pricing
- adds final state transition complexity

### Step 4 — `GET /api/v1/station/availability`
Why fourth:
- useful read model once lockers and parcels are working

### Step 5 — `GET /api/v1/health`
Why last:
- trivial operational endpoint
- not a blocker for business flow validation

---

## 7. Transaction Boundaries

The following use cases should be transactional:

### Store Parcel
Atomic actions:
- find and reserve available locker
- create parcel as `STORED`
- update locker as `OCCUPIED`

### Retrieve Parcel
Atomic actions:
- validate active parcel
- mark parcel as `COLLECTED`
- update locker as `AVAILABLE`

Charges preview is non-transactional because it is read-only.

---

## 8. Seed Data Setup

Recommended seed dataset:

### Stations
- 1 station minimum
- optional 2nd station for cross-station safety verification

### Lockers
For one station:
- 2 x `S`
- 2 x `M`
- 2 x `L`

Suggested initial states:
- mostly `AVAILABLE`
- optionally 1 pre-occupied locker with linked stored parcel

### Parcels
- 1 stored parcel for charges preview and retrieval tests
- 1 collected parcel for negative retrieval test

Seed data should make it easy to test both happy paths and rejection paths.

---

## 9. Testing Order

### Unit tests first
- size compatibility logic
- pickup code generation behavior
- pricing engine calculation contract
- retrieval validation rules

### Integration tests second
- store parcel transaction
- retrieve parcel transaction
- availability consistency

### End-to-end tests last
- store success
- store failure when no matching locker exists
- charges preview success
- retrieve success
- retrieve failure for wrong code
- retrieve failure for already collected parcel

---

## 10. Submission-Grade Priorities

If time is limited, prioritize:

### Must-have
- clean module structure
- store parcel flow
- retrieve parcel flow
- charges preview flow
- minimal tests
- clear README
- consistent docs

### Nice-to-have
- richer validation messages
- more complete seed scenarios
- additional negative tests
- API examples
- Swagger / OpenAPI generation

### Avoid if time-constrained
- speculative advanced features
- event-driven extras
- admin scope
- unused abstractions
- premature microservice concerns

---

## 11. Suggested Folder Direction

```text
src/
  common/
  terminal/
  station/
  locker/
  parcel/
  pricing/
  health/
docs/
  hld.md
  assumptions.md
  business-rules.md
  api-contracts.md
  domain-model.md
  module-structure.md
  use-cases.md
  data-model.md
  sequence-diagrams.md
  trade-offs.md
  implementation-plan.md