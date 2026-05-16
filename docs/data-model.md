# Data Model

## Purpose

This document defines the persistence-oriented data model for the Smart Package Locker Management System submission.

It translates the domain model and core use cases into a practical backend data design for a backend-first NestJS modular monolith.

This data model is intentionally limited to the challenge core scope and aligns with these locked decisions:

- terminal bound to one station
- automatic locker assignment within station context
- retrieval by `lockerId + pickupCode`
- no pre-booking in core scope
- no persisted user model, registration flow, refresh token, or RBAC implementation
- pricing engine with business-defined charge policy
- `Locker.status` remains `AVAILABLE | OCCUPIED`; decommissioning is modeled separately via `isDecommissioned`

---

## Design Goals

The data model should support these goals:

- keep the schema minimal and easy to understand
- support the core store / preview / retrieve flows cleanly
- preserve strong consistency between parcel and locker states
- avoid introducing fields or tables that belong to out-of-scope features
- stay extensible for future enhancements without polluting the challenge submission

---

## Persistence Scope

The minimal persistence scope includes:

- stations
- lockers
- parcels

That is enough to support:

- station-scoped locker allocation
- parcel storage lifecycle
- parcel retrieval validation
- station availability queries

This model intentionally excludes:

- users
- roles / permissions
- reservations / bookings
- payment transactions
- notification logs
- audit / event history tables

For the offer-aware pricing change, finalized pricing audit persistence is recommended, but the exact table shape remains intentionally open until implementation.

It does include one minimal locker-level operational flag:

- `lockers.isDecommissioned`

---

# Core Tables

## 1. stations

Represents a physical locker station.

### Purpose

- groups lockers under one station
- provides the station boundary for allocation and retrieval validation
- supports terminal-bound station context

### Suggested Fields

| Field | Type | Required | Notes |
|---|---|---:|---|
| id | string | yes | primary key |
| code | string | yes | business identifier, unique |
| name | string | yes | station name |
| created_at_epoch_sec | bigint | yes | creation timestamp |
| updated_at_epoch_sec | bigint | yes | update timestamp |

### Notes

For this challenge, station is intentionally small.

Do not add fields such as:

- address
- latitude / longitude
- maintenance flags
- operator ownership
- business hours

unless explicitly required.

### Example Shape

```ts
type StationRecord = {
  id: string;
  code: string;
  name: string;
  createdAtEpochSec: bigint;
  updatedAtEpochSec: bigint;
};
````

---

## 2. lockers

Represents a physical locker compartment belonging to one station.

### Purpose

* stores locker inventory within a station
* provides the resource pool for automatic allocation
* tracks current availability

### Locker Size Values

Locker size shares the same value set as parcel size:

* `SMALL`
* `MEDIUM`
* `LARGE`

### Locker Status Values

For core scope, locker status is limited to:

* `AVAILABLE`
* `OCCUPIED`

### Suggested Fields

| Field                | Type        | Required | Notes                                    |
| -------------------- | ----------- | -------: | ---------------------------------------- |
| id                   | string      |      yes | primary key                              |
| station_id           | string      |      yes | foreign key to `stations.id`             |
| locker_code          | string      |      yes | human/business identifier within station |
| size_code            | enum/string |      yes | `SMALL`, `MEDIUM`, `LARGE`               |
| status               | enum/string |      yes | `AVAILABLE`, `OCCUPIED`                  |
| is_decommissioned    | boolean     |      yes | excludes locker from assignment/availability when `true` |
| created_at_epoch_sec | bigint      |      yes | creation timestamp                       |
| updated_at_epoch_sec | bigint      |      yes | update timestamp                         |

### Recommended Uniqueness

At minimum:

* unique `(station_id, locker_code)`

This allows the same locker code format to exist in different stations if needed, while keeping each station inventory internally unique.

### Example Shape

```ts
type LockerSizeCode = 'SMALL' | 'MEDIUM' | 'LARGE';
type LockerStatus = 'AVAILABLE' | 'OCCUPIED';

type LockerRecord = {
  id: string;
  stationId: string;
  lockerCode: string;
  sizeCode: LockerSizeCode;
  status: LockerStatus;
  isDecommissioned: boolean;
  createdAtEpochSec: bigint;
  updatedAtEpochSec: bigint;
};
```

### Notes

This build intentionally uses one boolean operational flag instead of introducing a broader maintenance state machine.

---

## 3. parcels

Represents a parcel stored in a locker for later customer collection.

### Purpose

* captures the parcel storage lifecycle
* links retrieval identity to locker and station
* supports pricing calculation using storage duration

### Parcel Size Values

Parcel size shares the same value set as locker size:

* `SMALL`
* `MEDIUM`
* `LARGE`

### Parcel Status Values

For aligned core scope, parcel status is limited to:

* `STORED`
* `COLLECTED`

### Suggested Fields

| Field                  | Type        | Required | Notes                                |
| ---------------------- | ----------- | -------: | ------------------------------------ |
| id                     | string      |      yes | primary key                          |
| station_id             | string      |      yes | foreign key to `stations.id`         |
| locker_id              | string      |      yes | foreign key to `lockers.id`          |
| parcel_size            | enum/string |      yes | `SMALL`, `MEDIUM`, `LARGE`           |
| pickup_code            | string      |      yes | retrieval secret/code                |
| status                 | enum/string |      yes | `STORED`, `COLLECTED`                |
| stored_at_epoch_sec    | bigint      |      yes | storage time                         |
| retrieved_at_epoch_sec | bigint      |       no | set only after successful collection |
| created_at_epoch_sec   | bigint      |      yes | creation timestamp                   |
| updated_at_epoch_sec   | bigint      |      yes | update timestamp                     |

### Recommended Uniqueness

Recommended business/data integrity rule:

* unique active pickup code across stored parcels

This can be implemented in different ways depending on the database:

* partial unique index on `pickup_code` where `status = 'STORED'`
* or application + transaction enforcement where partial indexes are not available

### Example Shape

```ts
type ParcelSizeCode = 'SMALL' | 'MEDIUM' | 'LARGE';
type ParcelStatus = 'STORED' | 'COLLECTED';

type ParcelRecord = {
  id: string;
  stationId: string;
  lockerId: string;
  parcelSize: ParcelSizeCode;
  pickupCode: string;
  status: ParcelStatus;
  storedAtEpochSec: bigint;
  retrievedAtEpochSec: bigint | null;
  createdAtEpochSec: bigint;
  updatedAtEpochSec: bigint;
};
```

### Notes

Do not add fields such as:

* customer_id
* sms_delivery_status
* payment_status
* reservation_id
* parcel_weight
* parcel_length_cm
* parcel_width_cm
* parcel_height_cm

unless explicitly required.

Offer code is intentionally not added to the core `parcels` table in this documentation change because it is an optional pricing input for preview/retrieval rather than part of parcel identity.

---

# Relationships

## stations -> lockers

One station has many lockers.

* `lockers.station_id -> stations.id`

## stations -> parcels

One station has many parcels.

* `parcels.station_id -> stations.id`

## lockers -> parcels

One locker may be associated with many parcel records over time, but only one active stored parcel at a time.

* `parcels.locker_id -> lockers.id`

This is a historical one-to-many relationship over time, constrained by business rules for active occupancy.

---

# Entity Relationship Summary

```text
stations (1) ----< lockers (many)
stations (1) ----< parcels (many)
lockers  (1) ----< parcels (many over time)
```

---

# Key Business Invariants

## 1. Station Consistency

For every parcel:

* `parcels.station_id` must match the station of `parcels.locker_id`

A parcel must never reference a locker from another station.

---

## 2. Single Active Occupancy

At any moment:

* one locker may have at most one parcel in `STORED` status

This is a core business invariant.

---

## 3. Locker / Parcel State Alignment

When a parcel is `STORED`:

* its locker should be `OCCUPIED`

When a parcel is successfully `COLLECTED`:

* its locker should become `AVAILABLE`

---

## 4. Retrieval Timestamp Consistency

If parcel status is `COLLECTED`:

* `retrieved_at_epoch_sec` must exist
* `retrieved_at_epoch_sec >= stored_at_epoch_sec`

If parcel status is `STORED`:

* `retrieved_at_epoch_sec` should be `NULL`

---

## 5. Pickup Code Stability

Once a parcel is created with a pickup code:

* the pickup code must not change

---

# Suggested Indexes

## stations

* primary key on `id`
* unique index on `code`

## lockers

* primary key on `id`
* unique index on `(station_id, locker_code)`
* index on `(station_id, status, size_code)`

Reason:

* supports efficient search for the smallest suitable available locker in a station
* supports availability summary queries

## parcels

* primary key on `id`
* index on `(locker_id, pickup_code, status)`
* index on `(station_id, status)`
* index on `(pickup_code, status)`

Reason:

* supports retrieval lookup by `lockerId + pickupCode`
* supports active stored parcel validation
* supports station-scoped operational queries

If supported by the selected database, consider:

* partial unique index on `pickup_code` where `status = 'STORED'`
* partial unique index on `locker_id` where `status = 'STORED'`

These help enforce active retrieval and occupancy rules safely.

---

# Suggested Constraints

## lockers.status constraint

Allowed values:

* `AVAILABLE`
* `OCCUPIED`

## lockers.size_code constraint

Allowed values:

* `SMALL`
* `MEDIUM`
* `LARGE`

## parcels.status constraint

Allowed values:

* `STORED`
* `COLLECTED`

## parcels.parcel_size constraint

Allowed values:

* `SMALL`
* `MEDIUM`
* `LARGE`

## timestamp constraint

If `retrieved_at_epoch_sec` is not null, then:

* `retrieved_at_epoch_sec >= stored_at_epoch_sec`

---

# Pricing and Offer Audit Recommendation

To support explainable finalized charges without polluting the core parcel entity, the implementation may add a dedicated pricing audit record for successful retrieval.

Recommended captured fields:

| Field | Type | Required | Notes |
|---|---|---:|---|
| id | string | yes | primary key |
| parcel_id | string | yes | foreign key to `parcels.id` |
| policy_code | string | yes | applied pricing policy identifier |
| policy_version | string | no | optional policy version |
| evaluation_time_epoch_sec | bigint | yes | pricing evaluation time |
| duration_seconds | bigint | yes | elapsed duration used |
| free_period_seconds | bigint | yes | free period deducted |
| chargeable_days | integer | yes | derived chargeable days |
| base_amount | integer | yes | amount before offer application |
| discount_amount | integer | yes | total discount from offer/rule |
| final_amount | integer | yes | final payable amount |
| submitted_offer_code | string | no | code provided by client |
| offer_result_code | string | no | normalized applied/rejected outcome |
| tier_breakdown_json | json/text | no | tier allocation detail for audit |
| created_at_epoch_sec | bigint | yes | creation timestamp |

Notes:

* this recommendation is for finalized retrieval charges, not mandatory preview persistence
* the exact storage form may be a table, append-only event, or equivalent audit-grade record
* if no offer code is supplied, `submitted_offer_code` may be null and `discount_amount` should be zero

---

# Transaction Recommendations

## Store Parcel Transaction

The following operations should happen in one transaction:

1. select eligible locker
2. lock or reserve that locker row for update if needed
3. create parcel record with:

   * station_id
   * locker_id
   * parcel_size
   * pickup_code
   * status = `STORED`
   * stored_at_epoch_sec
4. update locker status to `OCCUPIED`

This prevents duplicate allocation and state mismatch.

---

## Retrieve Parcel Transaction

The following operations should happen in one transaction:

1. find active stored parcel by:

   * locker_id
   * pickup_code
   * status = `STORED`
2. validate parcel belongs to current station context
3. calculate charge
4. update parcel:

   * status = `COLLECTED`
   * retrieved_at_epoch_sec
5. update locker status to `AVAILABLE`

If pricing audit persistence is implemented, it should be written in the same transaction or through an equivalent consistency-safe mechanism for finalized retrieval.

This keeps parcel collection and locker release consistent.

---

# Minimal SQL-Oriented Sketch

```sql
CREATE TABLE stations (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  created_at_epoch_sec BIGINT NOT NULL,
  updated_at_epoch_sec BIGINT NOT NULL
);

CREATE TABLE lockers (
  id VARCHAR(64) PRIMARY KEY,
  station_id VARCHAR(64) NOT NULL,
  locker_code VARCHAR(64) NOT NULL,
  size_code VARCHAR(16) NOT NULL,
  status VARCHAR(16) NOT NULL,
  created_at_epoch_sec BIGINT NOT NULL,
  updated_at_epoch_sec BIGINT NOT NULL,
  CONSTRAINT fk_lockers_station
    FOREIGN KEY (station_id) REFERENCES stations(id),
  CONSTRAINT uq_lockers_station_code
    UNIQUE (station_id, locker_code)
);

CREATE TABLE parcels (
  id VARCHAR(64) PRIMARY KEY,
  station_id VARCHAR(64) NOT NULL,
  locker_id VARCHAR(64) NOT NULL,
  parcel_size VARCHAR(16) NOT NULL,
  pickup_code VARCHAR(64) NOT NULL,
  status VARCHAR(16) NOT NULL,
  stored_at_epoch_sec BIGINT NOT NULL,
  retrieved_at_epoch_sec BIGINT NULL,
  created_at_epoch_sec BIGINT NOT NULL,
  updated_at_epoch_sec BIGINT NOT NULL,
  CONSTRAINT fk_parcels_station
    FOREIGN KEY (station_id) REFERENCES stations(id),
  CONSTRAINT fk_parcels_locker
    FOREIGN KEY (locker_id) REFERENCES lockers(id),
  CONSTRAINT chk_parcels_retrieval_time
    CHECK (
      retrieved_at_epoch_sec IS NULL
      OR retrieved_at_epoch_sec >= stored_at_epoch_sec
    )
);
```

---

# Why This Model Is Minimal but Sufficient

This design is intentionally small.

It is sufficient because it supports:

* automatic locker assignment inside one station
* retrieval by `lockerId + pickupCode`
* parcel lifecycle tracking
* locker availability tracking
* duration-based pricing inputs
* clean transactional boundaries

It avoids over-modeling concerns that the challenge does not require.

---

# Out-of-Scope Extensions

The following are valid future additions, but are intentionally excluded from this core submission:

* users and roles
* terminal registration table
* locker maintenance / out-of-service state
* reservation / booking table
* pricing policy configuration tables
* offer code management tables
* payment and invoice tables
* notification delivery tables
* audit / event sourcing tables

---

# Summary

The core data model consists of only three tables:

* `stations`
* `lockers`
* `parcels`

That is enough to implement the main business flows while keeping the submission:

* simple
* coherent
* strongly consistent
* easy to test
* easy to extend later

The most important integrity guarantees are:

* station consistency
* one active stored parcel per locker
* synchronized parcel and locker state transitions
* deterministic retrieval and pricing inputs
