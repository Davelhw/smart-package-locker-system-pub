# Sequence Diagrams

This document illustrates the main operational flows in the Smart Package Locker Management System.

---

## 1. Store Parcel

```mermaid
sequenceDiagram
    actor TerminalUser as Terminal User
    participant Terminal as Terminal API
    participant ParcelUC as StoreParcelUseCase
    participant TerminalCtx as TerminalContextService
    participant LockerSvc as LockerAllocationService
    participant ParcelRepo as ParcelRepository
    participant LockerRepo as LockerRepository

    TerminalUser->>Terminal: Store parcel request (parcelSize)
    Terminal->>ParcelUC: execute(request)
    ParcelUC->>TerminalCtx: resolveStationContext()
    TerminalCtx-->>ParcelUC: stationId
    ParcelUC->>LockerSvc: findAvailableLocker(stationId, parcelSize)
    LockerSvc->>LockerRepo: query suitable AVAILABLE locker
    LockerRepo-->>LockerSvc: locker
    LockerSvc-->>ParcelUC: assigned locker
    ParcelUC->>ParcelUC: generate pickupCode
    ParcelUC->>ParcelRepo: create parcel(STORED)
    ParcelUC->>LockerRepo: update locker(OCCUPIED)
    ParcelRepo-->>ParcelUC: parcel saved
    LockerRepo-->>ParcelUC: locker updated
    ParcelUC-->>Terminal: store result (parcelId, lockerId, pickupCode)
  ```
```Notes
station context is server-resolved from terminal binding
locker selection is automatic
parcel and locker updates should be committed transactionally
```

## Preview Retrieval Charges

```mermaid
sequenceDiagram
    actor TerminalUser as Terminal User
    participant Terminal as Terminal API
    participant ParcelUC as PreviewChargesUseCase
    participant ParcelRepo as ParcelRepository
    participant Pricing as PricingEngine

    TerminalUser->>Terminal: Charges preview request (lockerId, pickupCode)
    Terminal->>ParcelUC: execute(request)
    ParcelUC->>ParcelRepo: findActiveStoredParcel(lockerId, pickupCode)
    ParcelRepo-->>ParcelUC: parcel
    ParcelUC->>Pricing: calculate(parcel)
    Pricing-->>ParcelUC: chargeBreakdown
    ParcelUC-->>Terminal: preview response
```

```Notes
preview does not change parcel or locker state
pricing logic is delegated to the pricing engine boundary
pricing policy remains configurable
```

## Retrieve Parcel

```mermaid
sequenceDiagram
    actor TerminalUser as Terminal User
    participant Terminal as Terminal API
    participant ParcelUC as RetrieveParcelUseCase
    participant ParcelRepo as ParcelRepository
    participant LockerRepo as LockerRepository
    participant Pricing as PricingEngine
    participant Validation as RetrievalValidationService

    TerminalUser->>Terminal: Retrieve request (lockerId, pickupCode)
    Terminal->>ParcelUC: execute(request)
    ParcelUC->>ParcelRepo: findActiveStoredParcel(lockerId, pickupCode)
    ParcelRepo-->>ParcelUC: parcel
    ParcelUC->>Validation: validateRetrieval(parcel)
    Validation-->>ParcelUC: valid
    ParcelUC->>Pricing: calculate(parcel)
    Pricing-->>ParcelUC: chargeBreakdown
    ParcelUC->>ParcelRepo: update parcel(COLLECTED)
    ParcelUC->>LockerRepo: update locker(AVAILABLE)
    ParcelRepo-->>ParcelUC: parcel updated
    LockerRepo-->>ParcelUC: locker updated
    ParcelUC-->>Terminal: retrieval result + chargeBreakdown
```

```Notes
retrieval requires valid lockerId + pickupCode
parcel collection and locker release should be atomic
already collected or invalid parcels must be rejected
```

## View Station Availability

```mermaid
sequenceDiagram
    actor TerminalUser as Terminal User
    participant Terminal as Terminal API
    participant StationSvc as StationAvailabilityService
    participant TerminalCtx as TerminalContextService
    participant LockerRepo as LockerRepository

    TerminalUser->>Terminal: View availability
    Terminal->>StationSvc: getAvailability()
    StationSvc->>TerminalCtx: resolveStationContext()
    TerminalCtx-->>StationSvc: stationId
    StationSvc->>LockerRepo: count lockers by size and status
    LockerRepo-->>StationSvc: availability summary
    StationSvc-->>Terminal: station availability response
```
