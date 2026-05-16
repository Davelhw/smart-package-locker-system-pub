# API Contracts

## Purpose

This document defines the external API contracts for the Smart Package Locker Management System core scope.

It is intentionally limited to the backend-first submission scope and reflects these locked decisions:

- modular monolith using NestJS
- terminal is bound to exactly one station
- locker assignment is automatic within station context
- parcel retrieval requires `lockerId + pickupCode`
- no pre-booking in core scope
- no persisted user model, registration flow, refresh token, or RBAC implementation
- pricing is handled by a configurable pricing engine, not fixed in API rules
- `Locker.status` remains `AVAILABLE | OCCUPIED`; decommissioning is modeled separately via `isDecommissioned`

---

## API Style

- REST JSON APIs
- UTF-8 request/response bodies
- timestamps should be returned as Unix epoch seconds
- monetary values should be returned in the smallest currency unit where practical, to avoid floating-point issues
- all APIs are station-aware by execution context, not by freely supplied public client input

---

## Scope Boundary

This contract covers only core operational APIs:

- store parcel
- preview retrieval charges
- retrieve parcel
- query locker availability within station
- health/readiness support endpoint

It also includes the minimal deployment-ready extension present in this build:

- mocked admin login
- guarded locker admin APIs for create, edit, decommission, and recommission

This document still does **not** include:

- persisted user account management
- role-based access control
- pricing policy management UI
- reservation or pre-booking APIs
- payment gateway integration APIs

---

## Context Model

### Station Context

A terminal belongs to one station only.

The backend must resolve the active station context from trusted server-side configuration or authenticated terminal identity.

Clients in core scope should not be allowed to arbitrarily act on another station.

### Locker Assignment

Locker allocation is automatic within the resolved station context.

The client does not choose a specific locker during parcel storage.

### Retrieval Identity

A parcel retrieval request must provide:

- `lockerId`
- `pickupCode`

Both must be valid within the same station context.

---

## Common Conventions

### Headers

#### Required

```http
Content-Type: application/json
Accept: application/json
````

#### Optional

```http
X-Terminal-Id: terminal-a01
X-Request-Id: 9f6f44cb-4f0d-4c9e-a1b3-f7a8f2f88411
```

> Note: exact terminal identity handling is implementation-specific.
> For this challenge, station context is assumed to be trusted and already known by the backend.

---

## Common Data Types

### SizeCode

Shared value set used by both parcel size and locker size.

```ts
type SizeCode = 'SMALL' | 'MEDIUM' | 'LARGE';
```

### ParcelStatus

```ts
type ParcelStatus = 'STORED' | 'COLLECTED';
```

### LockerStatus

```ts
type LockerStatus = 'AVAILABLE' | 'OCCUPIED';
```

### Locker Admin State

```ts
type LockerAdminState = {
  isDecommissioned: boolean;
};
```

### Money

Monetary values are represented in the smallest currency unit.

Example:

* `0` = zero charge
* `150` = RM 1.50, if MYR cents are used

```ts
type Money = number;
```

### OfferCode

Offer code is an optional pricing input for charge preview and retrieval.

```ts
type OfferCode = string;
```

### Epoch Seconds

All timestamps are Unix epoch seconds.

```ts
type EpochSec = number;
```

---

## Standard Response Shape

### Success Envelope

```json
{
  "success": true,
  "data": {}
}
```

### Error Envelope

```json
{
  "success": false,
  "error": {
    "code": "STRING_CODE",
    "message": "Human-readable explanation"
  }
}
```

---

## Error Code Conventions

Representative business error codes:

* `UNAUTHORIZED`
* `INVALID_REQUEST`
* `UNSUPPORTED_PARCEL_SIZE`
* `NO_SUITABLE_LOCKER_AVAILABLE`
* `INVALID_LOCKER_ID`
* `LOCKER_CODE_ALREADY_EXISTS`
* `INVALID_PICKUP_CODE`
* `LOCKER_PICKUP_CODE_MISMATCH`
* `LOCKER_DECOMMISSION_REQUIRES_AVAILABLE`
* `PARCEL_ALREADY_COLLECTED`
* `INVALID_OFFER_CODE`
* `OFFER_CODE_EXPIRED`
* `OFFER_CODE_NOT_APPLICABLE`
* `PARCEL_NOT_FOUND`
* `INTERNAL_ERROR`

---

## 1. Store Parcel

### Endpoint

`POST /api/v1/parcels/store`

### Purpose

Store a parcel into the smallest suitable available locker within the current station context.

### Request Body

```json
{
  "parcelSize": "SMALL"
}
```

### Request Fields

* `parcelSize`: required, one of `SMALL | MEDIUM | LARGE`

### Processing Rules

* station context is resolved server-side
* the system finds the smallest suitable available locker in the current station
* lockers with `isDecommissioned = true` must be excluded from assignment
* the client does not choose a locker
* if no suitable locker exists, the request must fail
* on success:

  * a parcel record is created
  * a pickup code is generated
  * the assigned locker becomes `OCCUPIED`
  * `storedAtEpochSec` is recorded

### Success Response

**HTTP 201 Created**

```json
{
  "success": true,
  "data": {
    "parcelId": "PARCEL-0001",
    "lockerId": "LCK-S-001",
    "stationId": "STATION-01",
    "parcelSize": "SMALL",
    "pickupCode": "483921",
    "parcelStatus": "STORED",
    "lockerStatus": "OCCUPIED",
    "storedAtEpochSec": 1775097600
  }
}
```

### Error Responses

#### No suitable locker

**HTTP 409 Conflict**

```json
{
  "success": false,
  "error": {
    "code": "NO_SUITABLE_LOCKER_AVAILABLE",
    "message": "No suitable available locker exists in the current station."
  }
}
```

#### Unsupported size

**HTTP 400 Bad Request**

```json
{
  "success": false,
  "error": {
    "code": "UNSUPPORTED_PARCEL_SIZE",
    "message": "Parcel size is not supported."
  }
}
```

---

## 2. Preview Retrieval Charges

### Endpoint

`POST /api/v1/parcels/retrieval/charges-preview`

### Purpose

Preview the storage charge for a stored parcel before retrieval.

### Request Body

```json
{
  "lockerId": "LCK-S-001",
  "pickupCode": "483921",
  "offerCode": "PROMO5"
}
```

### Processing Rules

* station context is resolved server-side
* the system validates that:

  * the locker belongs to the current station
  * the pickup code matches the active stored parcel in that locker
* `offerCode` is optional
* when `offerCode` is supplied:

  * it must be validated by the pricing engine or pricing application boundary
  * invalid, expired, disabled, or inapplicable codes must fail explicitly
* the pricing engine calculates the charge using:

  * `storedAtEpochSec`
  * current retrieval preview time
  * active pricing policy
  * supplied offer code, if any
* this endpoint is read-only and does not change parcel or locker state

### Success Response

**HTTP 200 OK**

```json
{
  "success": true,
  "data": {
    "parcelId": "PARCEL-0001",
    "lockerId": "LCK-S-001",
    "stationId": "STATION-01",
    "parcelStatus": "STORED",
    "storedAtEpochSec": 1775097600,
    "previewedAtEpochSec": 1775616000,
    "chargeBreakdown": {
      "baseAmount": 800,
      "discountAmount": 300,
      "totalAmount": 500,
      "currency": "MYR",
      "policyCode": "DEFAULT_POLICY",
      "durationSeconds": 518400,
      "chargeableDays": 4,
      "freePeriodDays": 2,
      "tierBreakdown": [
        {
          "tierName": "DAY_1_TO_5",
          "days": 4,
          "ratePerDay": 200,
          "amount": 800
        }
      ],
      "offer": {
        "submittedCode": "PROMO5",
        "applied": true,
        "discountAmount": 300
      }
    }
  }
}
```

### Error Responses

#### Invalid locker

**HTTP 404 Not Found**

```json
{
  "success": false,
  "error": {
    "code": "INVALID_LOCKER_ID",
    "message": "Locker was not found in the current station."
  }
}
```

#### Invalid pickup code or mismatch

**HTTP 400 Bad Request**

```json
{
  "success": false,
  "error": {
    "code": "LOCKER_PICKUP_CODE_MISMATCH",
    "message": "Locker identifier and pickup code do not match an active stored parcel."
  }
}
```

#### Already collected

**HTTP 409 Conflict**

```json
{
  "success": false,
  "error": {
    "code": "PARCEL_ALREADY_COLLECTED",
    "message": "The parcel has already been collected."
  }
}
```

#### Invalid or inapplicable offer code

**HTTP 400 Bad Request**

```json
{
  "success": false,
  "error": {
    "code": "OFFER_CODE_NOT_APPLICABLE",
    "message": "The supplied offer code cannot be applied to this parcel charge preview."
  }
}
```

---

## 3. Retrieve Parcel

### Endpoint

`POST /api/v1/parcels/retrieve`

### Purpose

Retrieve a stored parcel using `lockerId + pickupCode`, calculate storage charges, and release the locker.

### Request Body

```json
{
  "lockerId": "LCK-S-001",
  "pickupCode": "483921",
  "offerCode": "PROMO5"
}
```

### Processing Rules

* station context is resolved server-side
* the locker must belong to the current station
* the locker identifier and pickup code must match the same active stored parcel
* the parcel must still be in `STORED` status
* `offerCode` is optional
* when `offerCode` is supplied:

  * it must be validated by the pricing engine or pricing application boundary
  * invalid, expired, disabled, or inapplicable codes must fail explicitly
* on success:

  * storage charge is calculated by the pricing engine
  * parcel status becomes `COLLECTED`
  * `retrievedAtEpochSec` is recorded
  * locker becomes `AVAILABLE`
  * finalized pricing outcome should be auditable

### Success Response

**HTTP 200 OK**

```json
{
  "success": true,
  "data": {
    "parcelId": "PARCEL-0001",
    "lockerId": "LCK-S-001",
    "stationId": "STATION-01",
    "parcelStatus": "COLLECTED",
    "lockerStatus": "AVAILABLE",
    "pickupConfirmed": true,
    "storedAtEpochSec": 1775097600,
    "retrievedAtEpochSec": 1775616000,
    "chargeBreakdown": {
      "baseAmount": 800,
      "discountAmount": 300,
      "totalAmount": 500,
      "currency": "MYR",
      "policyCode": "DEFAULT_POLICY",
      "durationSeconds": 518400,
      "chargeableDays": 4,
      "freePeriodDays": 2,
      "tierBreakdown": [
        {
          "tierName": "DAY_1_TO_5",
          "days": 4,
          "ratePerDay": 200,
          "amount": 800
        }
      ],
      "offer": {
        "submittedCode": "PROMO5",
        "applied": true,
        "discountAmount": 300
      }
    }
  }
}
```

### Error Responses

#### Invalid locker

**HTTP 404 Not Found**

```json
{
  "success": false,
  "error": {
    "code": "INVALID_LOCKER_ID",
    "message": "Locker was not found in the current station."
  }
}
```

#### Invalid pickup code

**HTTP 400 Bad Request**

```json
{
  "success": false,
  "error": {
    "code": "INVALID_PICKUP_CODE",
    "message": "Pickup code is invalid."
  }
}
```

#### Locker and pickup code mismatch

**HTTP 400 Bad Request**

```json
{
  "success": false,
  "error": {
    "code": "LOCKER_PICKUP_CODE_MISMATCH",
    "message": "Locker identifier and pickup code do not match an active stored parcel."
  }
}
```

#### Already collected

**HTTP 409 Conflict**

```json
{
  "success": false,
  "error": {
    "code": "PARCEL_ALREADY_COLLECTED",
    "message": "The parcel has already been collected."
  }
}
```

#### Invalid or inapplicable offer code

**HTTP 400 Bad Request**

```json
{
  "success": false,
  "error": {
    "code": "INVALID_OFFER_CODE",
    "message": "The supplied offer code is invalid or cannot be applied."
  }
}
```

---

## 4. View Station Availability

### Endpoint

`GET /api/v1/station/availability`

### Purpose

Return locker availability summary for the current station context.

### Processing Rules

* station context is resolved server-side
* result is limited to the current station only
* counts should be grouped by locker size and status
* lockers with `isDecommissioned = true` are excluded from the availability summary

### Success Response

**HTTP 200 OK**

```json
{
  "success": true,
  "data": {
    "stationId": "STATION-01",
    "summary": {
      "SMALL": {
        "available": 8,
        "occupied": 2
      },
      "MEDIUM": {
        "available": 5,
        "occupied": 1
      },
      "LARGE": {
        "available": 2,
        "occupied": 1
      }
    },
    "totals": {
      "available": 15,
      "occupied": 4
    }
  }
}
```

---

## 5. Health Check

### Endpoint

`GET /api/v1/health`

### Purpose

Provide a basic liveness/readiness check for the service.

### Success Response

**HTTP 200 OK**

```json
{
  "success": true,
  "data": {
    "status": "ok"
  }
}
```

---

## 6. Admin Login

### Endpoint

`POST /api/v1/admin/auth/login`

### Purpose

Return a JWT access token for the mocked hardcoded admin credential.

### Request Body

```json
{
  "username": "admin",
  "password": "P@ssw0rd123"
}
```

### Success Response

**HTTP 200 OK**

```json
{
  "success": true,
  "data": {
    "accessToken": "jwt-token",
    "tokenType": "Bearer",
    "expiresInSec": 3600,
    "username": "admin"
  }
}
```

### Error Response

**HTTP 401 Unauthorized**

```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid admin credentials."
  }
}
```

---

## 7. Admin Locker APIs

### Authentication

```http
Authorization: Bearer <jwt>
```

### Locker Listing

`GET /api/v1/admin/lockers`

Returns station lockers with:

* `id`
* `lockerCode`
* `sizeCode`
* `status`
* `isDecommissioned`

### Create Locker

`POST /api/v1/admin/lockers`

Creates a new locker in the current station context.

Request body:

```json
{
  "lockerCode": "A-101",
  "sizeCode": "SMALL"
}
```

Request fields:

* `lockerCode`: required, non-empty string
* `sizeCode`: required, one of `SMALL | MEDIUM | LARGE`

Processing rules:

* station context is resolved through the existing trusted admin station-aware flow
* the new locker is created in the current station only
* `lockerCode` must be unique
* invalid `sizeCode` must be rejected using the existing size enum rules
* on success, the created locker is returned with:
  * `stationId`
  * `lockerId`
  * `lockerCode`
  * `sizeCode`
  * `status`
  * `isDecommissioned`
* newly created lockers start as:
  * `status = AVAILABLE`
  * `isDecommissioned = false`

Error responses:

* **HTTP 400 Bad Request**
  * missing `lockerCode`
  * missing `sizeCode`
  * unsupported `sizeCode`
* **HTTP 409 Conflict**
  * `lockerCode` already exists

### Edit Locker

`PATCH /api/v1/admin/lockers/:lockerId`

Updates editable locker fields in the current station context.

Path params:

* `lockerId`: required locker identifier

Request body:

```json
{
  "lockerCode": "A-102",
  "sizeCode": "MEDIUM"
}
```

Request fields:

* at least one editable field is required
* editable fields are:
  * `lockerCode`: optional, non-empty string when provided
  * `sizeCode`: optional, one of `SMALL | MEDIUM | LARGE` when provided

Processing rules:

* station context is resolved through the existing trusted admin station-aware flow
* locker lookup is scoped to the current station
* only `lockerCode` and `sizeCode` are editable here
* `Locker.status` is not edited through this endpoint
* decommission / recommission remain separate admin flows
* invalid `sizeCode` must be rejected using the existing size enum rules
* duplicate `lockerCode` must be rejected as a conflict

Error responses:

* **HTTP 400 Bad Request**
  * missing `lockerId`
  * no editable field provided
  * empty `lockerCode` when provided
  * empty or unsupported `sizeCode` when provided
* **HTTP 404 Not Found**
  * locker does not exist in the current station
* **HTTP 409 Conflict**
  * `lockerCode` already exists

### Decommission Locker

`PATCH /api/v1/admin/lockers/:lockerId/decommission`

Processing rules:

* locker must belong to the current station
* locker must be `AVAILABLE`
* successful update sets `isDecommissioned = true`
* decommissioned lockers must be excluded from automatic assignment and station availability counts

### Recommission Locker

`PATCH /api/v1/admin/lockers/:lockerId/recommission`

Processing rules:

* locker must belong to the current station
* successful update sets `isDecommissioned = false`

---

## Transaction Expectations

The following operations must behave atomically from a business perspective.

### Store Parcel

* select locker
* create parcel
* generate and persist pickup code
* mark locker as `OCCUPIED`
* record `storedAtEpochSec`

### Retrieve Parcel

* validate locker and pickup code
* calculate charge
* mark parcel as `COLLECTED`
* record `retrievedAtEpochSec`
* mark locker as `AVAILABLE`

If pricing audit persistence is implemented, it should capture the finalized pricing decision as part of the retrieval transaction or through an equivalent consistency-safe mechanism.

Charges preview is read-only and non-transactional.

---

## Notes for Implementation

* exact DTO classes, validation decorators, and controller wiring are implementation details
* exact persistence model is covered in `data-model.md`
* pricing formula details are intentionally abstracted behind the pricing engine
* the active pricing policy should support:
  * a configurable free period
  * chargeable-day derivation
  * first 5 chargeable days at RM2/day
  * next 5 chargeable days at RM4/day
  * optional offer-code-aware pricing
* requests that omit `offerCode` remain valid for backward compatibility
* terminal identity and station resolution may be implemented later as stronger infrastructure concerns without changing the core API meaning

---

## Summary

The API contracts are designed to keep the challenge submission:

* station-aware
* backend-controlled
* deterministic
* simple to test
* aligned with the locked business scope

The most important behaviors are:

* automatic locker assignment at storage time
* retrieval by `lockerId + pickupCode`
* consistent locker and parcel state transitions
* pricing handled through a configurable policy boundary
