# Business Rules
## Smart Package Locker Management System

## 1. Purpose

This document defines the core business rules governing locker allocation, package storage, package retrieval, locker management, and storage charge calculation.

These rules are written to make the expected system behavior explicit, consistent, and testable.

---

## 2. Core Domain Terms

### Locker Station
A physical locker location containing multiple lockers.

### Locker
A physical compartment in a locker station that can store exactly one package at a time.

### Package
An item delivered by a delivery agent and stored for customer retrieval.

### Pickup Code
A system-generated code associated with a stored package and used for retrieval.

### Offer Code
An optional business-defined code supplied during charge preview or retrieval so the pricing engine can apply offer-specific pricing behavior.

### Locker Charge Policy
A business-defined pricing policy that determines how storage charges are calculated from storage duration.

### Storage Charge
The amount calculated at retrieval time based on how long the package remained stored and the active locker charge policy.

---

## 3. Station Context Rules

### 3.1 Station-Scoped Operation Rule
All storage and retrieval operations must happen within a locker station context.

### 3.2 Station Inventory Rule
A locker may only be assigned from the inventory belonging to the current locker station.

### 3.3 Station-Bound Terminal Assumption
For this submission, the interface is assumed to operate in the context of one pre-configured locker station.

This means station context is known by the system when processing requests.

### 3.4 Cross-Station Isolation Rule
A locker in one station must not be assigned for a storage request belonging to another station.

---

## 4. Size Rules

### 4.1 Package Size Types
Supported package sizes:

- `SMALL`
- `MEDIUM`
- `LARGE`

### 4.2 Locker Size Types
Supported locker sizes:

- `SMALL`
- `MEDIUM`
- `LARGE`

### 4.3 Locker Fit Rule
A package may only be assigned to a locker of equal or larger size.

Allowed fits:

- `SMALL` package → `SMALL`, `MEDIUM`, `LARGE`
- `MEDIUM` package → `MEDIUM`, `LARGE`
- `LARGE` package → `LARGE`

Invalid fits:

- `MEDIUM` package → `SMALL`
- `LARGE` package → `SMALL`
- `LARGE` package → `MEDIUM`

---

## 5. Locker State Rules

### 5.1 Locker Status Values
Each locker must have one of the following statuses:

- `AVAILABLE`
- `OCCUPIED`

### 5.1A Locker Decommission Flag
Each locker may also carry a separate boolean operational flag:

- `isDecommissioned = false`
- `isDecommissioned = true`

This flag is not a replacement for `Locker.status`.

### 5.2 Single Occupancy Rule
A locker can store only one package at a time.

### 5.3 Availability Rule
Only lockers in `AVAILABLE` status may be assigned for storage.

### 5.3A Decommissioned Locker Exclusion Rule
Lockers with `isDecommissioned = true` must not be assigned during storage and must not be counted in the station availability summary.

### 5.4 Release Rule
After successful package retrieval, the locker must become `AVAILABLE` again.

### 5.5 Decommission Preconditions
Only lockers already in `AVAILABLE` status may be decommissioned.

---

## 6. Package State Rules

### 6.1 Package Status Values
Each package must have one of the following statuses:

- `STORED`
- `COLLECTED`

### 6.2 Initial Stored State Rule
A successfully stored package must be created with status `STORED`.

### 6.3 Retrieval Transition Rule
A successfully collected package must transition from `STORED` to `COLLECTED`.

### 6.4 No Double Retrieval Rule
A package in `COLLECTED` status cannot be collected again.

---

## 7. Locker Listing Rules

### 7.1 Locker Listing Capability
The system must support viewing the list of lockers together with their current availability.

### 7.2 Listing Scope Rule
Locker listing must be available within the locker station context relevant to the request.

### 7.3 Role Modeling Rule
The challenge requires locker listing as a system capability, but does not require RBAC or separate admin semantics in the core solution.

### 7.4 Minimal Guarded Admin Rule
This implementation adds a mocked admin guard layer for locker listing and locker decommission / recommission APIs only.

It does not introduce a user table, registration flow, refresh token, or RBAC model.

---

## 8. Locker Assignment Rules

### 8.1 Assignment Trigger
Locker assignment must happen during the package storage operation.

### 8.2 Assignment Eligibility
A locker is eligible for assignment only when:

- it belongs to the current locker station
- it is `AVAILABLE`
- it is equal to or larger than the package size

### 8.3 Automatic Assignment Rule
Locker assignment is performed automatically by the system.

The core submission does not support manual locker selection by the delivery agent.

### 8.4 Assignment Strategy Rule
The system must prefer assigning the smallest available locker that fits the package.

Examples:

- `SMALL` package → prefer `SMALL`, else `MEDIUM`, else `LARGE`
- `MEDIUM` package → prefer `MEDIUM`, else `LARGE`
- `LARGE` package → `LARGE`

### 8.5 No Suitable Locker Rule
If no suitable available locker exists in the current station for the given package size, the system must reject the storage request.

### 8.6 Deterministic Tie-Breaker Rule
If multiple lockers of the same suitable size are available, the system should use a deterministic tie-breaker so results remain predictable and testable.

Examples:

- lowest locker identifier first
- fixed ordering within the station

---

## 9. Pickup Code Rules

### 9.1 Generation Rule
A pickup code must be generated when a package is successfully stored.

### 9.2 Association Rule
Each stored package must have exactly one pickup code.

### 9.3 Global Active Uniqueness Rule
A pickup code should be unique across all actively stored packages.

### 9.4 Immutability Rule
Once assigned to a stored package, the pickup code must not change.

### 9.5 Notification Boundary Rule
The pickup code is assumed to be sent to the customer via an external notification system such as SMS or email.

Notification delivery itself is outside the scope of this challenge.

---

## 10. Storage Rules

### 10.1 Storage Preconditions
A package may be stored only when:

- the request is valid
- the package size is supported
- a suitable available locker exists in the current station

### 10.2 Storage Record Rule
When a package is successfully stored, the system must persist at minimum:

- package identifier
- station identifier
- locker identifier
- package size
- pickup code
- package status
- `storedAtEpochSec`

### 10.3 Storage Time Rule
When a package is successfully stored, the time it was placed in the locker must be recorded.

### 10.4 Locker Occupation Rule
When a package is successfully stored, the assigned locker must become `OCCUPIED`.

### 10.5 Storage Response Rule
A successful storage result must return:

- locker identifier
- pickup code

### 10.6 Atomic Storage Rule
The following must succeed together as one consistent operation:

- locker selection
- package record creation
- pickup code persistence
- locker status update to `OCCUPIED`
- storage timestamp recording

---

## 11. Retrieval Rules

### 11.1 Retrieval Request Inputs
A package retrieval request must include:

- locker identifier
- pickup code

It may also include:

- offer code

### 11.2 Retrieval Station Scope Rule
The locker identifier provided for retrieval must belong to the current station context.

### 11.3 Retrieval Match Rule
A retrieval request is valid only when:

- the locker exists in the current station
- the pickup code exists
- the locker identifier and pickup code match the same stored package
- the package status is `STORED`

### 11.4 Invalid Locker Rule
If the locker identifier is invalid in the current station context, retrieval must be rejected.

### 11.5 Invalid Pickup Code Rule
If the pickup code is invalid, retrieval must be rejected.

### 11.6 Locker and Pickup Mismatch Rule
If the locker identifier and pickup code do not belong to the same active stored package, retrieval must be rejected.

### 11.7 Already Collected Rule
If the package has already been collected, the request must be rejected.

### 11.8 Successful Retrieval Effects
When a retrieval succeeds:

- the package is considered collected
- `retrievedAtEpochSec` must be recorded
- storage charges must be calculated by the pricing engine using the active locker charge policy
- the locker must become `AVAILABLE`

### 11.9 Retrieval Response Rule
A successful retrieval result must include at minimum:

- locker identifier
- pickup confirmation
- storage charge amount
- `storedAtEpochSec`
- `retrievedAtEpochSec`

### 11.10 Simulated Open Rule
The requirement that the locker should open is treated in this submission as a successful logical retrieval outcome.

No real hardware door-control integration is required.

### 11.11 Atomic Retrieval Rule
The following must succeed together as one consistent operation:

- retrieval validation
- storage charge calculation
- package status update to `COLLECTED`
- retrieval timestamp recording
- locker release

---

## 12. Storage Charge Rules

### 12.1 Charge Trigger Rule
Storage charges must be calculated during successful package retrieval.

### 12.2 Duration Basis Rule
Storage charge must be based on how long the package remained in the locker.

### 12.3 Time Inputs Rule
Charge calculation must use:

- `storedAtEpochSec`
- `retrievedAtEpochSec`

### 12.4 Duration-Based Evaluation Rule
The pricing engine must evaluate elapsed storage duration rather than relying on calendar-date boundaries.

### 12.5 Policy-Driven Calculation Rule
Storage charge calculation must be driven by the active locker charge policy.

The locker charge policy may define, for example:

- grace period
- duration unit interpretation
- tier thresholds
- rate per tier
- partial-period charging behavior
- offer rule eligibility and application behavior

### 12.6 Tier Support Rule
The pricing engine must support tiered charging behavior when required by business policy.

### 12.6A Tiered Day Pricing Rule
For the pricing change in scope, the active pricing policy must support a tiered day-based schedule where:

- the first 5 chargeable days are charged at RM2 per day
- the next 5 chargeable days are charged at RM4 per day

This rule is evaluated by the pricing engine, not by controller logic.

### 12.6B Free-Period Preservation Rule
If the active pricing policy defines a free period, that free period remains part of pricing evaluation.

Chargeable days must be derived only after subtracting the configured free period from the elapsed storage duration.

### 12.6C Chargeable Day Derivation Rule
Chargeable days must be derived from:

- `storedAtEpochSec`
- pricing evaluation time
- configured free period
- configured partial-day charging behavior

The exact free-period length and partial-day interpretation remain business-configurable policy inputs.

### 12.6D Tier Evaluation Order Rule
The pricing engine must evaluate day tiers in order after chargeable days are derived.

For example:

- chargeable days 1 through 5 use the first tier
- chargeable days 6 through 10 use the second tier

Any pricing behavior beyond the documented 10 chargeable days must remain configurable through policy rather than implied in controller logic.

### 12.6E Offer Code Participation Rule
When an offer code is supplied, the pricing engine must evaluate it as part of charge calculation.

The offer code may:

- be ignored when not supplied
- reduce the final fee through a business-defined discount
- select or modify a business-defined pricing rule

The pricing engine output must make the resulting discount amount and final fee explicit.

### 12.6F Offer Code Optionality Rule
Offer code entry is optional for charge preview and parcel retrieval.

Offer code is not required for parcel storage.

### 12.6G Offer Validation Rule
If an offer code is supplied, the system must validate it against business-defined offer rules before finalizing the quote.

Representative invalid cases include:

- code does not exist
- code is expired
- code is disabled
- code is not applicable to the current pricing context

### 12.6H Invalid Offer Handling Rule
If a supplied offer code fails validation, preview or retrieval must be rejected with a clear pricing-related error outcome rather than silently applying an unexpected result.

### 12.7 Deterministic Charge Rule
Given the same:

- stored time
- collected time
- active locker charge policy
- supplied offer code, if any

the system must always produce the same total charge.

### 12.8 Non-Negative Charge Rule
The calculated storage charge must never be negative.

### 12.9 Charge Response Rule
When retrieval succeeds, the total storage charge must be returned together with pickup confirmation.

The response should make it possible to distinguish:

- charge before offer application
- offer discount amount, if any
- final payable amount

### 12.10 Auditability Rule
Finalized charge calculation must be auditable.

At minimum, the system should be able to reconstruct or persist:

- pricing policy identifier or version used
- elapsed storage duration used
- free-period/grace-period interpretation used
- derived chargeable days
- tier allocation used in the calculation
- supplied offer code, if any
- resolved offer outcome
- discount amount
- final payable amount

---

## 13. Invalid Scenario Rules

### 13.1 Storage Invalid Scenarios
The system must reject storage requests for cases such as:

- unsupported package size
- no suitable available locker in the current station
- invalid request payload

### 13.2 Retrieval Invalid Scenarios
The system must reject retrieval requests for cases such as:

- invalid locker identifier
- invalid pickup code
- locker and pickup code mismatch
- already collected package
- no retrievable package associated with the supplied inputs
- invalid, expired, or inapplicable offer code when supplied

### 13.3 Clear Error Rule
Business-rule violations should return clear and meaningful outcomes.

Examples:

- `NO_SUITABLE_LOCKER_AVAILABLE`
- `INVALID_LOCKER_ID`
- `INVALID_PICKUP_CODE`
- `LOCKER_PICKUP_CODE_MISMATCH`
- `PARCEL_ALREADY_COLLECTED`
- `INVALID_OFFER_CODE`
- `OFFER_CODE_EXPIRED`
- `OFFER_CODE_NOT_APPLICABLE`
- `UNSUPPORTED_PACKAGE_SIZE`

---

## 14. Consistency Rules

### 14.1 Stored Package Consistency
A package in `STORED` status must be associated with exactly one locker in `OCCUPIED` status within the same station.

### 14.2 Collected Package Consistency
A package in `COLLECTED` status must no longer block locker availability.

### 14.3 Timestamp Consistency
For a collected package:

- `storedAtEpochSec` must exist
- `retrievedAtEpochSec` must exist
- `retrievedAtEpochSec` must not be earlier than `storedAtEpochSec`

### 14.4 Single Active Occupancy Rule
At any time, one locker may be linked to at most one actively stored package.

### 14.5 Station Consistency Rule
A package, its assigned locker, and the request station context must remain consistent with one another.

---

## 15. Optional Concurrency Rule

### 15.1 Optional Level 4 Scope
Concurrent storage handling is treated as an optional enhancement, not a core requirement of the base submission.

### 15.2 If Implemented
If Level 4 is implemented, the system must ensure:

- one locker is assigned to only one package at a time
- two concurrent requests never receive the same locker
- locker availability remains correct and up to date
- excess requests receive a no-suitable-locker outcome

---

## 16. Recommended Test Scenarios

### Storage
- list lockers and availability in a station
- store `SMALL` package into `SMALL` locker in the current station
- store `SMALL` package into `MEDIUM` locker when no `SMALL` locker is available in the station
- reject storage when no suitable locker exists in the station
- confirm locker becomes `OCCUPIED`
- confirm pickup code is generated
- confirm `storedAtEpochSec` is recorded

### Retrieval
- retrieve successfully using correct lockerId + pickupCode
- reject invalid locker id
- reject invalid pickup code
- reject lockerId + pickupCode mismatch
- reject second retrieval of the same package
- confirm charge is returned
- confirm `retrievedAtEpochSec` is recorded
- confirm locker becomes `AVAILABLE`

### Pricing
- confirm pricing engine applies configured policy consistently
- confirm different valid policies can produce expected charges for the same duration
- confirm non-negative charge behavior
- confirm free period is deducted before chargeable days are counted
- confirm first 5 chargeable days use RM2/day
- confirm next 5 chargeable days use RM4/day
- confirm optional offer code can change discount amount and final fee through pricing policy
- reject invalid or expired offer code when supplied

### Optional concurrency
- ensure simultaneous requests do not receive the same locker
- ensure remaining requests fail correctly when lockers are exhausted

---

## 17. Summary

The core rules of this system are:

- operations are processed within a locker station context
- packages may only be stored in suitable available lockers in that station
- the system automatically chooses the smallest suitable available locker
- each stored package must receive a pickup code
- customers retrieve packages using locker identifier and pickup code
- storage charges are calculated by a pricing engine using business-defined policy
- locker and package states must remain synchronized and consistent
