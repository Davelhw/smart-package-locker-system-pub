# Future Evolution

## Purpose

This document describes how the Smart Package Locker Management System can evolve beyond the current challenge submission without changing the core design foundations.

It assumes the current locked scope remains:

- backend-first NestJS modular monolith
- terminal bound to one station
- automatic locker assignment within station context
- retrieval by `lockerId + pickupCode`
- no pre-booking in core scope
- no admin/RBAC in core scope
- no out-of-service in core scope
- pricing engine with business-defined charge policy
- `Parcel.status = STORED | COLLECTED`
- `Locker.status = AVAILABLE | OCCUPIED`
- shared size values = `SMALL | MEDIUM | LARGE`

---

## Evolution Principle

The current design is intentionally small and stable.

Future changes should follow these principles:

- preserve core parcel-locker-station consistency
- keep transactional correctness for storage and retrieval
- add new capabilities as separate bounded concerns
- avoid polluting the core model with speculative fields
- evolve from real operational requirements, not assumptions

---

## 1. Operational Product Expansion

### 1.1 Admin and Operations Portal

A future version may introduce an admin or operator-facing application for:

- managing stations
- managing locker inventory
- viewing parcel history
- viewing operational dashboards
- monitoring station utilization
- investigating failed or disputed retrievals

This is intentionally excluded from the current scope because the challenge focuses on the terminal-driven core flow.

### 1.2 Authentication and RBAC

Once an admin or operations portal exists, authentication and authorization can be added.

Typical future roles may include:

- Super Admin
- Station Operator
- Support Staff
- Read-Only Auditor

This should be introduced only when user-facing administrative workflows become real requirements.

### 1.3 Multi-Terminal Registration

Today, terminal context is assumed to be trusted and pre-bound to one station.

A future version may explicitly model:

- terminal registration
- terminal identity
- terminal-to-station binding
- terminal activation/deactivation
- terminal health and heartbeat reporting

This would strengthen operational control without changing the parcel lifecycle design.

---

## 2. Locker Lifecycle Expansion

### 2.1 Maintenance and Out-of-Service States

The current locker lifecycle is intentionally minimal:

```text
AVAILABLE -> OCCUPIED -> AVAILABLE
````

A future version may expand locker status to include states such as:

* `OUT_OF_SERVICE`
* `MAINTENANCE`
* `RESERVED`
* `DISABLED`

This should only be added when maintenance workflows, damage handling, or technician operations become explicit business requirements.

### 2.2 Hardware Integration

The current solution treats retrieval as a successful logical business operation.

A future hardware-aware version may include:

* door unlock commands
* lock state verification
* door-open timeout handling
* hardware fault reporting
* controller retry logic
* locker controller identity mapping

This should remain behind a dedicated integration boundary and should not leak hardware concerns into the core parcel model.

---

## 3. Parcel Lifecycle Expansion

### 3.1 Expiry and Return Handling

The current parcel lifecycle is intentionally simple:

```text
STORED -> COLLECTED
```

A future operational model may require additional parcel outcomes such as:

* expiry after maximum holding duration
* return-to-sender processing
* manual recovery
* abandoned parcel workflows
* dispute or exception handling

That could lead to future parcel states such as:

* `EXPIRED`
* `RETURN_PENDING`
* `RETURNED`
* `CANCELLED`

These should be introduced only when business rules for overdue parcels are clearly defined.

### 3.2 Richer Parcel Attributes

The current solution uses only size class.

Future versions may need additional parcel dimensions such as:

* weight
* length / width / height
* delivery reference number
* courier identifier
* customer reference
* fragile or restricted handling flags

These attributes should be added only when they affect business rules, reporting, or integrations.

---

## 4. Pricing Evolution

### 4.1 Policy Management

The current system uses a pricing engine boundary with business-defined policy.

A future version may add explicit pricing policy management for:

* policy versioning
* activation windows
* station-specific pricing
* size-based pricing differences
* promotional fee waivers
* grace periods
* partial-duration rounding rules
* fee caps and minimum charges

This is one of the safest future expansions because pricing is already isolated behind a service boundary.

### 4.2 Payment Integration

The current scope calculates charges but does not process payment.

A future version may include:

* payment-required retrieval flow
* cashless payment integration
* payment confirmation before locker release
* receipt generation
* settlement reporting

This should be added only when the business requires payment collection as part of retrieval.

---

## 5. Notification and Communication

The current solution assumes pickup code delivery is handled externally.

A future version may add notification capabilities such as:

* SMS delivery
* email delivery
* push notifications
* reminder notifications
* expiry warnings
* failed-delivery retries
* localized message templates

This should be isolated as its own module or integration boundary.

---

## 6. Audit and Observability

### 6.1 Audit Trail

The challenge scope excludes audit history tables.

A future version may need durable audit records for:

* parcel stored
* parcel retrieved
* locker state changes
* pricing policy used
* operator/admin actions
* terminal activity
* exception handling

This is especially valuable once operational support, finance, or compliance requirements grow.

### 6.2 Observability

A production-ready platform may also require:

* structured logs
* request correlation ids
* metrics
* station utilization dashboards
* alerting
* tracing for integration failures

These do not change the domain model but improve operational maturity.

---

## 7. Scalability and Architecture Evolution

### 7.1 Stay Modular Monolith First

The current modular monolith is the right starting point for the challenge and likely remains the right design for an early real-world version.

Reasons:

* flows are tightly related
* transactional consistency is important
* operational complexity should stay low
* team ownership is likely still small

### 7.2 Possible Future Extraction Candidates

If scale, ownership boundaries, or operational needs justify it later, candidate extraction areas may include:

* pricing
* notifications
* payment
* hardware integration
* partner integration
* reporting / analytics

These should be extracted only when there is a clear reason such as:

* separate team ownership
* very different scaling needs
* independent deployment pressure
* external integration isolation needs

### 7.3 Event-Driven Side Effects

Even if the core remains transactional, future side effects may be emitted asynchronously, for example:

* `ParcelStored`
* `ParcelCollected`
* `LockerReleased`
* `ChargeCalculated`

These events can support notifications, analytics, or downstream integrations without weakening core consistency.

---

## 8. Data Model Evolution Guidance

When extending the data model in future:

* do not add fields early “just in case”
* add new tables for new bounded concerns
* preserve the clean core of:

  * `stations`
  * `lockers`
  * `parcels`
* avoid mixing operational concerns into parcel or locker records unless they directly affect the core flow

Preferred examples of future additions:

* `pricing_policies`
* `terminal_registrations`
* `notifications`
* `payments`
* `audit_logs`
* `locker_maintenance_records`

Less preferred approach:

* stuffing unrelated future concerns directly into the existing core tables

---

## 9. Suggested Roadmap Order

A sensible evolution order would be:

### Phase 1: Production Hardening

* validation tightening
* stronger error handling
* better test coverage
* observability
* request tracing

### Phase 2: Operational Readiness

* admin portal
* authentication
* RBAC
* terminal registration
* audit logging

### Phase 3: Business Expansion

* notification integration
* pricing policy management
* parcel expiry / return handling
* station-level configuration

### Phase 4: Platform Expansion

* hardware integration
* payment integration
* partner integration
* analytics and reporting
* selective service extraction if justified

---

## 10. Summary

The current submission is intentionally small, but it is not a dead-end design.

It is a stable core that can evolve safely because it already has:

* clear station boundary
* parcel-centered lifecycle ownership
* separate locker and parcel state models
* isolated pricing boundary
* explicit transaction-sensitive flows
* modular monolith structure

The most important future design rule is simple:

build outward from the clean core, not inward from speculative enterprise complexity.
