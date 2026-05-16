# Use Cases

## Purpose

This document defines the use cases covered by the Smart Package Locker Management System submission.

It describes:

- actors
- triggers
- preconditions
- inputs
- main success flows
- alternate and error flows
- postconditions
- scope boundaries

This document reflects the current implementation and these locked decisions:

- backend-first NestJS modular monolith
- terminal bound to one station
- automatic locker assignment within station context
- retrieval by `lockerId + pickupCode`
- no pre-booking in core scope
- no persisted user model, registration flow, refresh token, or RBAC implementation
- pricing engine with business-defined charge policy
- `Locker.status` remains `AVAILABLE | OCCUPIED`
- locker decommissioning is modeled separately via `isDecommissioned`
- a minimal mocked admin slice is included for guarded locker administration only

---

## Scope Overview

### Core Operational Capabilities

1. store parcel
2. preview retrieval charges
3. retrieve parcel
4. view station availability
5. check service health

### Minimal Supporting Admin Capabilities

6. mocked admin login
7. guarded locker administration for listing, creating, editing, and decommission / recommission flows

### Main Business Use Cases

The primary business use cases are:

- Store Parcel
- Preview Charges
- Retrieve Parcel

The remaining use cases are supporting operational capabilities:

- View Station Availability
- Health Check
- Mocked Admin Login
- Admin Locker Management

---

## Actors

### Primary Actor: Terminal User

For this challenge, the main operational actor is represented through terminal-driven interaction.

The exact human role is intentionally abstracted because:

- the terminal is the main interaction point
- the challenge focuses on backend behavior rather than personnel hierarchy
- full identity and role modeling are outside the current scope

This actor may represent:

- a delivery agent storing a parcel
- a customer collecting a parcel
- a station user checking availability

### Supporting Actor: Mocked Admin User

A minimal mocked admin actor is included only for the guarded locker administration slice.

This actor can:

- obtain a JWT using one hardcoded credential
- list lockers in the current station context
- create a locker in the current station context
- edit locker code and size in the current station context
- decommission or recommission eligible lockers

This actor does **not** represent a full admin or RBAC model.

### Supporting System Actors

#### Terminal Context Resolver

Provides trusted station context for the current request.

#### Locker Allocation Service

Finds the smallest suitable available locker in the current station.

#### Pricing Engine

Calculates applicable charges using business-defined policy.

#### Persistence Layer

Stores and retrieves station, locker, and parcel data.

#### Mocked Admin Token Verifier

Validates the JWT used by guarded admin endpoints.

---

## Use Case List

### UC-01 Store Parcel

Store a parcel and automatically assign a suitable available locker within the current station.

### UC-02 Preview Charges

Preview current charges for a stored parcel before retrieval.

### UC-03 Retrieve Parcel

Retrieve a parcel using `lockerId + pickupCode`.

### UC-04 View Station Availability

Show locker availability summary for the current station.

### UC-05 Health Check

Verify backend service availability.

### UC-06 Mocked Admin Login

Obtain a JWT for the hardcoded admin credential.

### UC-07 Admin Locker Management

List lockers in station context, create lockers, edit locker code or size, and keep decommission / recommission as separate flows.

---

# UC-01 Store Parcel

## Goal

Store a parcel into a suitable locker automatically selected within the terminal’s station context.

## Primary Actor

Terminal User

## Trigger

The actor initiates a parcel storage operation and provides parcel size.

## Preconditions

1. terminal context is available
2. station context is successfully resolved
3. parcel size is provided and valid
4. at least one suitable locker is available in the current station

## Input

- `parcelSize`

## Main Success Flow

1. actor starts parcel storage flow
2. system resolves terminal station context
3. actor provides parcel size
4. system validates parcel size
5. system searches for a suitable available locker in the current station
6. system excludes lockers that are decommissioned
7. system selects the smallest suitable available locker
8. system generates a pickup code
9. system creates a parcel record with status `STORED`
10. system records `storedAtEpochSec`
11. system updates the assigned locker status to `OCCUPIED`
12. system returns parcel storage result including:
    - parcel id
    - station id
    - locker id
    - locker size
    - pickup code
    - stored timestamp
    - parcel status

## Success Postconditions

1. parcel exists in status `STORED`
2. parcel is linked to exactly one locker
3. locker is updated to `OCCUPIED`
4. pickup code is available for later retrieval

## Alternate / Error Flows

### A1. Station Context Missing

- system cannot resolve terminal station context
- storage request is rejected

Expected result:

- error: `STATION_CONTEXT_MISSING`

### A2. Invalid Parcel Size

- actor provides invalid parcel size
- request is rejected

Expected result:

- error: `INVALID_REQUEST` or `UNSUPPORTED_PARCEL_SIZE`

### A3. No Suitable Locker Available

- system cannot find an eligible locker in the current station
- request is rejected

Expected result:

- error: `NO_SUITABLE_LOCKER_AVAILABLE`

### A4. Persistence Failure During Store

- parcel creation or locker update fails
- operation must not leave inconsistent state

Expected result:

- transaction rollback or equivalent consistency protection
- error: `INTERNAL_ERROR`

## Business Rules Applied

- storage is station-scoped
- locker assignment is automatic
- client does not choose the locker
- locker must be available before assignment
- locker must not be decommissioned
- locker must be suitable for the parcel size
- the smallest suitable available locker must be preferred
- parcel and locker state changes should remain consistent

---

# UC-02 Preview Charges

## Goal

Preview the charges currently applicable to a stored parcel before retrieval.

## Primary Actor

Terminal User

## Trigger

The actor requests charge preview using `lockerId + pickupCode`.

## Preconditions

1. terminal context is available
2. station context is successfully resolved
3. `lockerId` is provided
4. `pickupCode` is provided
5. locker belongs to the current station
6. an active stored parcel exists for the given retrieval identity

## Input

- `lockerId`
- `pickupCode`
- `offerCode` (optional)

## Main Success Flow

1. actor starts charge preview flow
2. system resolves terminal station context
3. actor provides `lockerId` and `pickupCode`
4. system validates request fields
5. system verifies locker exists in the current station
6. system finds the active stored parcel associated with that locker
7. system validates pickup code against the active parcel
8. if provided, system passes `offerCode` to pricing evaluation
9. system calls pricing engine with the current evaluation context
10. pricing engine validates and applies the configured pricing policy
11. system returns:
    - parcel id
    - station id
    - locker id
    - parcel status
    - stored timestamp
    - preview timestamp
    - charge breakdown

## Success Postconditions

1. no parcel state is changed
2. no locker state is changed
3. a charge result is returned based on current policy
4. supplied offer code, when valid, is reflected in the pricing breakdown

## Alternate / Error Flows

### A1. Station Context Missing

- system cannot resolve station context
- request is rejected

Expected result:

- error: `STATION_CONTEXT_MISSING`

### A2. Locker Not Found in Station Context

- locker does not belong to the current station or does not exist
- request is rejected

Expected result:

- error: `INVALID_LOCKER_ID`

### A3. Invalid Pickup Code

- pickup code does not match the active parcel for the locker
- request is rejected

Expected result:

- error: `INVALID_PICKUP_CODE` or `LOCKER_PICKUP_CODE_MISMATCH`

### A4. Parcel Already Collected

- parcel is no longer active
- preview cannot proceed

Expected result:

- error: `PARCEL_ALREADY_COLLECTED`

### A5. Charge Calculation Failure

- pricing engine cannot return a valid result
- request is rejected

Expected result:

- error: `INTERNAL_ERROR`

### A6. Invalid or Inapplicable Offer Code

- actor supplies an offer code
- the offer is invalid, expired, disabled, or not applicable to the pricing context
- preview cannot proceed

Expected result:

- error: `INVALID_OFFER_CODE`, `OFFER_CODE_EXPIRED`, or `OFFER_CODE_NOT_APPLICABLE`

## Business Rules Applied

- preview is station-scoped
- retrieval identity uses `lockerId + pickupCode`
- preview is read-only
- pricing behavior is driven by business-defined policy, not fixed API logic
- offer code is optional and participates only through the pricing engine boundary

---

# UC-03 Retrieve Parcel

## Goal

Retrieve a stored parcel using `lockerId + pickupCode`, calculate applicable charges, and release the locker.

## Primary Actor

Terminal User

## Trigger

The actor initiates parcel retrieval with `lockerId + pickupCode`.

## Preconditions

1. terminal context is available
2. station context is successfully resolved
3. `lockerId` is provided
4. `pickupCode` is provided
5. locker exists in the current station
6. an active stored parcel exists in that locker
7. pickup code matches that parcel
8. parcel status is `STORED`

## Input

- `lockerId`
- `pickupCode`
- `offerCode` (optional)

## Main Success Flow

1. actor starts retrieval flow
2. system resolves terminal station context
3. actor provides `lockerId` and `pickupCode`
4. system validates request fields
5. system verifies locker exists in the current station
6. system finds the active stored parcel in that locker
7. system validates pickup code
8. if provided, system passes `offerCode` to pricing evaluation
9. system calls pricing engine to calculate applicable charges
10. system marks parcel as `COLLECTED`
11. system sets `retrievedAtEpochSec`
12. system updates locker status from `OCCUPIED` to `AVAILABLE`
13. finalized pricing outcome is made auditable
14. system returns:
    - parcel id
    - station id
    - locker id
    - parcel status `COLLECTED`
    - stored timestamp
    - retrieved timestamp
    - charge breakdown

## Success Postconditions

1. parcel status becomes `COLLECTED`
2. parcel has `retrievedAtEpochSec`
3. locker becomes `AVAILABLE`
4. the retrieval identity is no longer valid for a future active retrieval
5. finalized pricing inputs and outputs are auditable

## Alternate / Error Flows

### A1. Station Context Missing

- system cannot resolve station context
- request is rejected

Expected result:

- error: `STATION_CONTEXT_MISSING`

### A2. Locker Not Found in Station Context

- locker is not found in the current station
- request is rejected

Expected result:

- error: `INVALID_LOCKER_ID`

### A3. Invalid Pickup Code

- pickup code does not match the active parcel in the locker
- request is rejected

Expected result:

- error: `INVALID_PICKUP_CODE` or `LOCKER_PICKUP_CODE_MISMATCH`

### A4. Parcel Already Collected

- parcel is already collected
- retrieval must not repeat

Expected result:

- error: `PARCEL_ALREADY_COLLECTED`

### A5. Charge Calculation Failure

- pricing engine fails
- retrieval is rejected before final state transition

Expected result:

- error: `INTERNAL_ERROR`

### A6. State Update Failure During Retrieval

- parcel update or locker release fails
- operation must not leave inconsistent state

Expected result:

- transaction rollback or equivalent consistency protection
- error: `INTERNAL_ERROR`

### A7. Invalid or Inapplicable Offer Code

- actor supplies an offer code
- the offer is invalid, expired, disabled, or not applicable to the retrieval pricing context
- retrieval is rejected before final state transition

Expected result:

- error: `INVALID_OFFER_CODE`, `OFFER_CODE_EXPIRED`, or `OFFER_CODE_NOT_APPLICABLE`

## Business Rules Applied

- retrieval is station-scoped
- retrieval identity is `lockerId + pickupCode`
- only active stored parcels may be collected
- charges are calculated by the pricing engine
- offer code is optional and is evaluated only by the pricing engine boundary
- parcel collection and locker release should remain consistent

---

# UC-04 View Station Availability

## Goal

View a snapshot of current locker availability in the terminal’s station.

## Primary Actor

Terminal User

## Trigger

The actor requests station availability.

## Preconditions

1. terminal context is available
2. station context is resolved

## Input

No business input is required beyond execution context.

## Main Success Flow

1. actor requests station availability
2. system resolves station context
3. system queries lockers in the current station
4. system excludes lockers that are decommissioned from the summary
5. system groups locker counts by size and status
6. system returns station availability summary

## Success Postconditions

- no state changes occur

## Alternate / Error Flows

### A1. Station Context Missing

- system cannot resolve station context
- request is rejected

Expected result:

- error: `STATION_CONTEXT_MISSING`

---

# UC-05 Health Check

## Goal

Allow clients or infrastructure to verify service availability.

## Primary Actor

System / Monitoring Client

## Trigger

Health endpoint is called.

## Preconditions

None.

## Input

None.

## Main Success Flow

1. caller invokes health endpoint
2. system returns service status `ok`

## Success Postconditions

- no state changes occur

---

# UC-06 Mocked Admin Login

## Goal

Return a JWT for the hardcoded admin credential so guarded admin endpoints can be accessed.

## Primary Actor

Mocked Admin User

## Trigger

The actor submits admin login credentials.

## Preconditions

1. login endpoint is reachable
2. actor provides username and password

## Input

- `username`
- `password`

## Main Success Flow

1. actor calls mocked admin login endpoint
2. system validates request fields
3. system verifies the submitted credential against the hardcoded admin credential
4. system generates a JWT
5. system returns:
   - access token
   - token type
   - expiry duration
   - username

## Success Postconditions

1. actor receives a valid JWT
2. token can be used on guarded admin endpoints until expiry

## Alternate / Error Flows

### A1. Missing Username or Password

- request body is incomplete
- login request is rejected

Expected result:

- error: `INVALID_REQUEST`

### A2. Invalid Credential

- supplied credential does not match the hardcoded admin credential
- login request is rejected

Expected result:

- error: `UNAUTHORIZED`

## Business Rules Applied

- this is a mocked admin-only authentication slice
- there is no persisted user identity
- there is no registration flow
- there is no refresh token lifecycle
- there is no RBAC model behind this login

---

# UC-07 Admin Locker Management

## Goal

Allow the mocked admin to inspect lockers in station context, create lockers, edit locker code or size, and toggle decommission state through separate flows.

## Primary Actor

Mocked Admin User

## Trigger

The actor calls a guarded admin locker endpoint using a valid bearer token.

## Preconditions

1. actor has a valid admin JWT
2. station context is resolved
3. target locker exists in the current station for mutation flows

## Input

### Listing

- bearer token
- optional terminal context header

### Create

- bearer token
- `lockerCode`
- `sizeCode`
- optional terminal context header

### Edit

- bearer token
- locker id
- `lockerCode` and/or `sizeCode`
- optional terminal context header

### Decommission / Recommission

- bearer token
- locker id
- optional terminal context header

## Main Success Flow A: List Lockers

1. actor calls the guarded locker listing endpoint
2. system validates bearer token
3. system resolves station context
4. system loads lockers in the current station
5. system returns locker data including:
   - locker id
   - size
   - status
   - decommission state

## Main Success Flow B: Create Locker

1. actor calls create locker endpoint
2. system validates bearer token
3. system resolves station context
4. system validates `lockerCode`
5. system validates `sizeCode`
6. system verifies `lockerCode` does not already exist
7. system creates the locker in the current station
8. system returns the created locker including:
   - station id
   - locker id
   - locker code
   - size
   - status
   - decommission state

## Main Success Flow C: Edit Locker

1. actor calls edit locker endpoint for a locker
2. system validates bearer token
3. system resolves station context
4. system verifies locker exists in the current station
5. system validates that at least one editable field is present
6. system validates provided `lockerCode` and/or `sizeCode`
7. system verifies updated `lockerCode` does not conflict with another locker
8. system updates only the provided editable fields
9. system returns updated locker result

## Main Success Flow D: Decommission Locker

1. actor calls decommission endpoint for a locker
2. system validates bearer token
3. system resolves station context
4. system verifies locker exists in the current station
5. system verifies locker is currently `AVAILABLE`
6. system sets `isDecommissioned = true`
7. system returns updated locker result

## Main Success Flow E: Recommission Locker

1. actor calls recommission endpoint for a locker
2. system validates bearer token
3. system resolves station context
4. system verifies locker exists in the current station
5. system sets `isDecommissioned = false`
6. system returns updated locker result

## Success Postconditions

1. listing returns station locker state without changing data
2. newly created lockers belong to the current station
3. edit changes affect only `lockerCode` and/or `sizeCode`
4. decommissioned lockers are excluded from future assignment
5. decommissioned lockers are excluded from station availability summary
6. recommissioned lockers may participate in assignment again when otherwise eligible

## Alternate / Error Flows

### A1. Missing or Invalid Bearer Token

- token is missing, malformed, or invalid
- request is rejected

Expected result:

- error: `UNAUTHORIZED`

### A2. Locker Not Found in Station Context

- target locker does not exist in the current station
- request is rejected

Expected result:

- error: `INVALID_LOCKER_ID` or equivalent station-scoped not-found error

### A3. Invalid Create or Edit Request

- create request omits `lockerCode` or `sizeCode`
- edit request omits all editable fields
- provided `lockerCode` is empty
- provided `sizeCode` is unsupported
- request is rejected

Expected result:

- error: `INVALID_REQUEST` or `UNSUPPORTED_PARCEL_SIZE`

### A4. Duplicate Locker Code

- create or edit request uses a locker code that already exists
- request is rejected

Expected result:

- error: `LOCKER_CODE_ALREADY_EXISTS`

### A5. Decommission Requested for Occupied Locker

- target locker is not `AVAILABLE`
- request is rejected

Expected result:

- error: `LOCKER_DECOMMISSION_REQUIRES_AVAILABLE`

## Business Rules Applied

- admin locker endpoints are guarded
- admin behavior is still station-scoped
- create locker uses `lockerCode` and `sizeCode`
- edit locker requires a locker id and at least one of `lockerCode` or `sizeCode`
- only `lockerCode` and `sizeCode` are editable through the edit flow
- decommissioning is a separate operational flag, not a locker status enum expansion
- create and edit do not change `Locker.status`
- only `AVAILABLE` lockers may be decommissioned
- recommissioning restores locker eligibility without changing `Locker.status`

---

## Use Case Relationships

### Store Parcel Depends On

- station context resolution
- locker allocation
- pickup code generation
- parcel persistence
- locker state update

### Preview Charges Depends On

- station context resolution
- retrieval validation
- pricing engine

### Retrieve Parcel Depends On

- station context resolution
- retrieval validation
- pricing engine
- parcel state transition
- locker state transition

### View Station Availability Depends On

- station context resolution
- locker inventory query or station summary query

### Mocked Admin Login Depends On

- request validation
- mocked credential verification
- JWT issuance

### Admin Locker Management Depends On

- bearer token validation
- station context resolution
- locker lookup
- locker create / edit validation
- locker decommission state update

---

## Key Business Decision Mapping

### Terminal Bound to One Station

Reflected in all main flows:

- station context must be resolved first
- operations are not cross-station by default

### Automatic Locker Assignment

Reflected in UC-01:

- actor provides parcel size only
- system chooses locker automatically

### Retrieval by `lockerId + pickupCode`

Reflected in UC-02 and UC-03:

- both values are required
- both are validated within station context

### No Pre-Booking

Reflected by omission:

- no reserve locker use case
- no booking lifecycle
- no reserved locker state

### Minimal Mocked Admin Slice, Not Full Identity Platform

Reflected in UC-06 and UC-07:

- one hardcoded admin credential exists
- JWT is used only for guarded admin demonstration endpoints
- admin locker flows remain station-scoped
- there is no persisted user lifecycle
- there is no registration flow
- there is no refresh token flow
- there is no RBAC or permission hierarchy

### No Out-of-Service Status Expansion

Reflected by the decommission modeling choice:

- no `OUT_OF_SERVICE` status was added to `Locker.status`
- locker operational exclusion is modeled through `isDecommissioned`

### Pricing Engine with Business-Defined Policy

Reflected in UC-02 and UC-03:

- charges are calculated through the pricing engine
- use cases depend on a policy contract, not a fixed formula embedded into controller logic
- tiered day-based charging and offer-code handling remain inside that pricing boundary

---

## Suggested Sequence Summaries

### Store Parcel

```text
Actor
  -> submit parcel size
System
  -> resolve station context
  -> allocate smallest suitable available locker
  -> generate pickup code
  -> create parcel record
  -> mark locker occupied
  -> return store result
```

### Preview Charges

```text
Actor
  -> submit lockerId + pickupCode
System
  -> resolve station context
  -> validate retrieval identity
  -> load active stored parcel
  -> calculate preview charge
  -> return preview result
```

### Retrieve Parcel

```text
Actor
  -> submit lockerId + pickupCode
System
  -> resolve station context
  -> validate retrieval identity
  -> load active stored parcel
  -> calculate final charge
  -> mark parcel collected
  -> release locker
  -> return collection result
```

### Admin Locker Management

```text
Admin
  -> obtain JWT
  -> call guarded locker endpoint
System
  -> validate token
  -> resolve station context
  -> list lockers, create locker, edit locker, or update decommission state
  -> return result
```

---

## Boundaries and Omissions

This use-case document intentionally excludes:

- locker reservation use cases
- persisted user management use cases
- registration use cases
- refresh token lifecycle use cases
- RBAC and permission-administration use cases
- hardware-control use cases
- payment processing use cases
- notification-delivery use cases
- richer maintenance workflows beyond the current decommission flag

These are valid future extensions but are not required in the current submission scope.

---

## Summary

The core business behavior of this system remains centered around parcel lifecycle within one station-bound terminal context.

The most important flows are:

- storing a parcel
- previewing charges
- retrieving a parcel

The build also includes a minimal mocked admin slice for guarded locker management without expanding into a full identity or RBAC platform.

Together, these use cases keep the submission:

- focused
- deterministic
- testable
- station-aware
- extensible without unnecessary scope expansion
