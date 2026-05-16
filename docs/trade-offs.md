# Trade-offs

This document explains the main engineering trade-offs chosen for the Smart Package Locker Management System.

---

## 1. Modular Monolith vs Microservices

### Chosen
Modular monolith.

### Why
For this challenge, the domain is small, the flows are tightly related, and the main goal is correctness, clarity, and maintainability.

A modular monolith gives:

- lower delivery complexity
- simpler local development
- easier debugging
- fewer infrastructure concerns
- strong logical separation without operational overhead

### Trade-off accepted
This gives less deployment independence than microservices, but that is acceptable because the challenge does not require independent scaling or distributed ownership.

### Future path
If the system grows, pricing, notifications, or station operations could later be extracted behind existing boundaries.

---

## 2. Terminal-Bound Station Context vs Free Station Selection

### Chosen
Each terminal is bound to one station, and station context is resolved from trusted backend context.

### Why
This matches realistic physical deployment and reduces request ambiguity. It also simplifies API design because callers do not need to supply or manipulate station identity during every operation.

### Trade-off accepted
This is less flexible than allowing a terminal to act across multiple stations, but it keeps the core model simpler and avoids accidental cross-station behavior.

### Future path
A future admin or multi-station control layer could support cross-station operations explicitly.

---

## 3. Automatic Locker Assignment vs Manual Locker Selection

### Chosen
The system assigns a suitable locker automatically.

### Why
Automatic allocation centralizes business rules, prevents inconsistent operator decisions, and keeps the terminal workflow fast and predictable.

It also ensures that size-fit rules and availability checks remain controlled in one place.

### Trade-off accepted
Users or operators lose the ability to choose a specific locker manually, but this is acceptable because manual selection is not required for the core challenge.

### Future path
Manual override could later be introduced as a privileged operational feature.

---

## 4. Configurable Pricing Engine vs Hardcoded Pricing Rules

### Chosen
Pricing is isolated behind a pricing engine boundary.

### Why
The submission should support business-defined charge policy without embedding one fixed interpretation into the system core.

This keeps pricing logic replaceable and protects the rest of the domain flow from policy churn.

### Trade-off accepted
This adds one more abstraction boundary compared to embedding pricing directly into retrieval logic, but the abstraction is worth it because pricing is expected to change more often than retrieval mechanics.

### Future path
The pricing engine can later support:
- station-specific pricing
- promotional rules
- grace windows
- fee caps
- versioned policies

---

## 5. Minimal Entity Set vs Broader Enterprise Model

### Chosen
Only three core persisted entities are modeled:
- `stations`
- `lockers`
- `parcels`

### Why
These are sufficient to support the required core flows. Avoiding extra tables keeps the solution easier to reason about and avoids inventing scope that the challenge does not ask for.

### Trade-off accepted
This means some concerns are intentionally deferred, including:
- users
- roles
- reservations
- payments
- notifications
- audit history

### Future path
These can be introduced later once real requirements justify them.

---

## 6. Separate Parcel and Locker Status Enums vs Shared Status Enum

### Chosen
Separate enums:
- `ParcelStatus`
- `LockerStatus`

### Why
Although both entities have state, they represent different domain concepts and evolve under different business rules.

A parcel being `STORED` is not semantically equivalent to a locker being `OCCUPIED`.

### Trade-off accepted
This creates slightly more model surface area, but the gain in clarity and domain correctness is worth it.

---

## 7. Shared Size Value Set vs Independent Size Definitions

### Chosen
`parcelSize` and `lockerSize` share the same size code set.

### Why
The compatibility rule between parcel and locker sizes becomes clearer and easier to validate when both sides speak the same size language.

### Trade-off accepted
This assumes the business uses the same classification system for both parcel intake and locker capability, which is appropriate for the current scope.

### Future path
If business later differentiates physical parcel attributes from locker classes, the model can split those definitions with an explicit mapping layer.

---

## 8. Transactional State Change vs Eventual Consistency

### Chosen
Core storage and retrieval flows should be transactional.

### Why
Parcel and locker state must stay aligned. A parcel marked as stored without its locker becoming occupied, or a collected parcel without the locker being released, would be a core integrity failure.

### Trade-off accepted
This makes the implementation slightly stricter, but core inventory integrity matters more than looser eventual consistency for this use case.

### Future path
Async/event-driven patterns can be added later for side effects such as notifications or analytics, while preserving transactional core updates.

---

## 9. Mocked Admin Guard vs Full Identity System

### Chosen
Use one hardcoded admin credential with locally signed JWTs for guarded admin endpoints.

### Why
The immediate goal is to demonstrate the guarded admin endpoint concept before deployment without expanding the scope into a user table, registration, refresh tokens, or RBAC.

### Trade-off accepted
This is intentionally not a production-grade identity model. It is suitable only as a minimal extension to protect the admin slice conceptually.

### Future path
Replace the mocked credential with persisted identities, stronger secret management, token rotation, and role/permission enforcement when the product scope justifies it.

## 10. Separate Decommission Flag vs Expanding LockerStatus

### Chosen
Add `isDecommissioned` instead of changing `Locker.status`.

### Why
`Locker.status` was already locked to `AVAILABLE | OCCUPIED`. A separate flag preserves the existing business model and avoids widening parcel-flow behavior.

### Trade-off accepted
The locker now has two related state concepts instead of one enum, but the change is smaller, migration-safe, and less disruptive to the existing use cases.

### Future path
If maintenance workflows grow, the model can evolve into a richer operational state machine with explicit rules.

## 11. Scope Discipline vs Feature Breadth

### Chosen
Keep challenge scope tight.

### Why
A focused design is more credible than a broad but shallow design. This submission aims to demonstrate engineering judgment: knowing what to include, what to defer, and why.

### Trade-off accepted
The result is intentionally incomplete relative to a full production platform, but stronger as a coherent challenge submission.

---

## Conclusion

The core philosophy of this design is:

- keep the model small
- make the main flows correct
- isolate volatile policies
- avoid pretending challenge scope is enterprise scope
- leave clean extension points for future growth

This produces a solution that is simple without being naive, and extensible without being over-engineered.
