# Assumptions
## Smart Package Locker Management System

## 1. Purpose

This document captures the implementation assumptions used for this submission.

The challenge statement leaves several operational and modeling details open to interpretation.  
To keep the solution clear, deterministic, and reviewable, the following assumptions are explicitly adopted.

These assumptions apply to the implementation described in this submission, including the minimal mocked admin extension added before deployment.

---

## 2. Station and Terminal Assumptions

### 2.1 Multiple Locker Stations May Exist

A physical site such as a mall, office complex, or residential development may contain multiple locker stations.

Examples:

- different floors in a mall
- different wings in a residential complex
- multiple blocks in a condominium or apartment area

### 2.2 Each Locker Belongs to Exactly One Station

Every locker is assumed to belong to one and only one locker station.

The system does not support shared lockers across stations.

### 2.3 Terminal Is Bound to One Station

For this submission, the terminal-style web application is assumed to be pre-configured for one specific locker station.

This means:

- requests handled through that terminal already have station context
- users do not need to manually select a locker station during the normal storage or retrieval flow
- locker allocation happens only within the locker inventory of the bound station

### 2.4 Station Context Is Trusted Input for Core Flow

The station context is assumed to be known by the system at request time.

For the core submission, the solution does not implement advanced terminal registration, terminal authentication, or station-binding management workflows.

---

## 3. Locker Inventory Assumptions

### 3.1 Supported Locker Sizes

The system supports three locker sizes only:

- `SMALL`
- `MEDIUM`
- `LARGE`

### 3.2 Supported Parcel Sizes

The system supports three parcel sizes only:

- `SMALL`
- `MEDIUM`
- `LARGE`

### 3.3 Shared Size Vocabulary

Parcel size and locker size are assumed to use the same value set.

This keeps size-fit validation simple and explicit for the challenge scope.

### 3.4 Locker Capacity Model

A locker can store at most one parcel at a time.

The implementation does not support:

- multiple parcels in one locker
- sub-compartments
- partial occupancy
- weight-based capacity rules
- shape-based fit rules beyond size category

### 3.5 Core Locker Status Model

For the core submission, locker status is limited to:

- `AVAILABLE`
- `OCCUPIED`

No additional locker states are used in the core implementation.

### 3.6 No Out-of-Service Status in Core Scope

The core implementation does **not** include an `OUT_OF_SERVICE`, `UNAVAILABLE`, or maintenance-related locker status.

Reason:

- the challenge does not explicitly require damaged-locker or maintenance workflows
- adding such states would introduce additional lifecycle and exception handling beyond the core business flow

This may be added in future extensions.

### 3.7 Minimal Decommission Flag Extension

This build adds `lockers.isDecommissioned` as a minimal operational control flag.

Assumptions:

- it is separate from `Locker.status`
- it excludes the locker from storage allocation
- it excludes the locker from station availability counts
- only `AVAILABLE` lockers may be decommissioned

---

## 4. Storage Flow Assumptions

### 4.1 Allocation Happens at Storage Time

Locker allocation happens when the delivery agent submits a parcel storage request.

The system then:

- searches the current station inventory
- finds a suitable available locker
- prefers the smallest suitable available locker
- assigns the selected locker immediately

### 4.2 No Pre-Booking in Core Scope

The core implementation does **not** support prior locker reservation or pre-booking.

This means the system does not include:

- reserving a locker before the delivery agent arrives
- temporary holds
- booking expiry timeouts
- `BOOKED` or `RESERVED` locker states

Reason:

- the challenge wording describes allocation during parcel storage
- pre-booking adds additional state complexity not required for the base solution

Reservation workflows may be considered as future enhancements.

### 4.3 Automatic Allocation, Not Manual Selection

The delivery agent does not manually select a locker in the core submission.

Instead, the system performs automatic locker assignment according to the defined fit and preference rules.

Reason:

- the challenge states that the system should find an available locker
- the challenge explicitly requires preferring the smallest suitable available locker

### 4.4 Deterministic Tie-Breaking

If more than one locker of the same preferred size is available, the implementation will use a deterministic tie-breaker.

Recommended tie-breaker:

- lowest locker identifier first

This assumption is made to keep behavior predictable and tests stable.

---

## 5. Retrieval Flow Assumptions

### 5.1 Retrieval Uses Locker Identifier and Pickup Code

Parcel retrieval requires both:

- locker identifier
- pickup code

This matches the challenge statement in Level 2.

### 5.2 Retrieval Happens Within Station Context

The retrieval request is processed within the station context of the terminal.

This means:

- the locker identifier must belong to the current station
- the pickup code must match a stored parcel associated with that locker in that station

### 5.3 Logical Retrieval, Not Real Hardware Control

The requirement that the locker should “open” is interpreted as a successful logical retrieval outcome in the software system.

The core implementation does **not** include:

- hardware door controllers
- IoT integration
- physical lock/unlock device commands
- real-time hardware status polling

Hardware integration may be added in future extensions.

---

## 6. Notification Assumptions

### 6.1 Notification Delivery Is External

Pickup code delivery to the customer is assumed to happen through an external notification mechanism such as SMS or email.

### 6.2 Notification Is Out of Scope

The core implementation does **not** include:

- SMS integration
- email integration
- retry logic for notifications
- message templates
- customer contact management

The system only generates and returns the pickup code as part of the storage outcome.

---

## 7. Administrative and Access Control Assumptions

### 7.1 Minimal Mocked Admin Scope

This build includes:

- one hardcoded admin login
- JWT access token issuance
- guarded locker admin APIs

It still does **not** include:

- a user table
- registration flow
- refresh tokens
- role-based access control
- separate operator/admin/customer access policies

### 7.2 Locker Creation Is a System Capability

The challenge requires support for creating lockers in different sizes.

For this submission, locker creation is treated as a backend system capability rather than a fully modeled admin product workflow.

### 7.3 Locker Listing Is a System Capability

Viewing the list of lockers and their availability is treated as a backend capability.

The core implementation does not assume or require a separate admin UI.

---

## 8. Storage Charge Assumptions

### 8.1 Charge Is Calculated at Retrieval Time

The total storage charge is calculated when the parcel is successfully collected.

### 8.2 Storage Duration Basis

Storage duration is measured using:

- `storedAtEpochSec`
- `retrievedAtEpochSec`

### 8.3 Duration-Based Charging

The challenge indicates that charging depends on how long the parcel remains in the locker, using elapsed time from when the parcel was stored.

Therefore, the pricing engine is designed around duration-based calculation rather than calendar-date boundaries.

### 8.4 Pricing Policy Is Business-Defined

The core implementation does not treat one fixed tariff structure as a permanent domain rule.

Instead, locker charges are calculated using a business-defined pricing policy.

The active pricing policy may define:

- grace period
- duration unit interpretation
- tier thresholds
- rate per tier
- partial-period charging behavior
- offer eligibility and offer application behavior

### 8.4A Free-Period Assumption

If a free period exists, it is treated as part of the active pricing policy rather than a fixed controller rule.

The exact free-period length is intentionally left configurable by business.

### 8.4B Chargeable Day Assumption

Tier evaluation is based on chargeable days, not raw elapsed days.

Chargeable days are derived by:

- measuring elapsed storage duration from `storedAtEpochSec` to pricing evaluation time
- subtracting any configured free period
- converting the remaining duration into chargeable days using the configured partial-day rule

The exact partial-day rule remains configurable by business.

For planning and documentation purposes, the active day-based example assumes partial chargeable days round up to the next full chargeable day unless business configuration states otherwise.

### 8.4C Tiered Day Pricing Assumption

The active pricing model to be supported can express at least these tiers:

- first 5 chargeable days: RM2 per day
- next 5 chargeable days: RM4 per day

This is treated as a business policy example supported by the pricing engine.

Pricing behavior after the first 10 chargeable days is intentionally left configurable because no further business rule is specified yet.

### 8.4D Offer Code Assumption

An offer code is an optional pricing input, not part of parcel identity.

To preserve backward compatibility and keep storage unchanged:

- parcel storage does not require an offer code
- charge preview may accept an optional offer code
- parcel retrieval may accept an optional offer code

### 8.4E Offer Effect Assumption

An accepted offer code participates only through the pricing engine boundary.

The business may configure an offer to:

- produce a discount amount
- influence pricing rule selection
- affect the final payable amount

The externally visible pricing result should still make base amount, discount amount, and final amount clear.

### 8.4F Invalid Offer Assumption

If an offer code is supplied but is invalid, expired, disabled, or not applicable, the request should fail with a clear business error instead of silently ignoring the supplied code.

### 8.5 Pricing Engine Responsibility

The pricing engine is responsible for:

- computing elapsed storage duration
- deriving chargeable days from the configured policy
- evaluating the active charge policy
- validating and applying the supplied offer code, if any
- calculating the final charge amount deterministically

### 8.6 Policy Determinism

Given the same:

- stored time
- retrieval time
- pricing policy

the system must always produce the same total charge.

### 8.7 Non-Negative Guarantee

The calculated charge must never be negative.

### 8.8 Submission Policy Note

For this submission, the implementation may include one active default charge policy for demonstration and testing purposes.

However, that default policy is treated as configuration used by the pricing engine, not as a hardcoded domain truth.

Backward compatibility assumption:

- requests that do not send an offer code must continue to work
- a zero-charge or no-offer policy remains a valid configuration of the pricing engine

### 8.9 Time Validity Assumption

It is assumed that:

- `retrievedAtEpochSec` is never earlier than `storedAtEpochSec`
- the system clock used in the test/runtime environment is sufficiently reliable for this challenge

---

## 9. Data and Consistency Assumptions

### 9.1 Station Consistency

A stored parcel, its assigned locker, and the terminal request context must remain consistent with the same locker station.

### 9.2 Atomicity Expectation

The following operations are expected to behave atomically from a business perspective.

#### Storage

- select locker
- create parcel record
- persist pickup code
- mark locker as occupied
- record storage time

#### Retrieval

- validate locker and pickup code
- calculate charge
- mark parcel as `COLLECTED`
- record retrieval time
- release locker

If offer-aware pricing is implemented, finalized retrieval should also persist or otherwise auditably capture the pricing decision details needed to explain the charged amount.

### 9.2A Pricing Audit Assumption

The exact persistence shape for pricing audit data is intentionally left open in this documentation task.

However, the system is expected to make finalized retrieval charges explainable through either persisted records or equivalent audit-grade logging that captures at least:

- pricing policy code or version
- evaluation timestamp
- free-period interpretation used
- derived chargeable days
- tier breakdown used
- supplied offer code, if any
- resolved offer outcome
- discount amount
- final payable amount

### 9.3 Single Active Occupancy

A locker may be associated with at most one actively stored parcel at any time.

---

## 10. Concurrency Assumptions

### 10.1 Level 4 Is Optional

Concurrent storage handling is treated as optional and is not part of the core Level 1–3 submission unless explicitly implemented.

### 10.2 Core Assumption for Base Implementation

The base submission focuses on correctness of the main storage and retrieval flow first.

If concurrency is implemented later, the system must ensure:

- two requests never receive the same locker
- locker availability remains correct
- excess requests fail cleanly when inventory is exhausted

---

## 11. Future Extension Notes

The following ideas are intentionally excluded from the core implementation, but are valid future extensions:

- prior locker reservation / booking
- `BOOKED` status
- `OUT_OF_SERVICE` or maintenance status
- admin/operator login and RBAC
- physical locker hardware integration
- notification integration
- richer parcel dimensions or weight rules
- configurable pricing policy management
- configurable offer code management
- multi-terminal registration and management
- optional Level 4 concurrent request handling

---

## 12. Summary

The core assumptions for this submission are:

- each terminal is bound to one locker station
- locker allocation happens within that station context
- no pre-booking is supported in core scope
- no admin or RBAC model is included in core scope
- no out-of-service locker state is included in core scope
- retrieval requires locker identifier and pickup code
- pickup notifications are external to the system
- storage charge is calculated by a pricing engine using business-defined policy
- any default tariff used for demonstration is configuration, not permanent domain truth
