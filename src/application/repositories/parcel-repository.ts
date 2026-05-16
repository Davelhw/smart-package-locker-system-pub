import { Parcel } from '../../domain/parcels/parcel';
import {
  LockerId,
  ParcelId,
  PickupCode,
  StationId,
} from '../../domain/shared/type-aliases';

export interface ParcelRepository {
  findById(parcelId: ParcelId): Promise<Parcel | null>;
  findLatestByLockerId(
    stationId: StationId,
    lockerId: LockerId,
  ): Promise<Parcel | null>;
  findActiveStoredParcelByLockerAndPickupCode(
    stationId: StationId,
    lockerId: LockerId,
    pickupCode: PickupCode,
  ): Promise<Parcel | null>;
  findByLockerAndPickupCode(
    stationId: StationId,
    lockerId: LockerId,
    pickupCode: PickupCode,
  ): Promise<Parcel | null>;
  findActiveStoredParcelByPickupCode(
    stationId: StationId,
    pickupCode: PickupCode,
  ): Promise<Parcel | null>;
  listByStation(stationId: StationId): Promise<Parcel[]>;
  nextId(): Promise<ParcelId>;
  save(parcel: Parcel): Promise<void>;
}
