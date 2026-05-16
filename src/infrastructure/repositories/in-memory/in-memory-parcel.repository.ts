import { ParcelRepository } from '../../../application/repositories/parcel-repository';
import { Parcel } from '../../../domain/parcels/parcel';
import { ParcelStatus } from '../../../domain/shared/parcel-status';
import {
  LockerId,
  ParcelId,
  PickupCode,
  StationId,
} from '../../../domain/shared/type-aliases';

export class InMemoryParcelRepository implements ParcelRepository {
  private readonly parcels = new Map<ParcelId, Parcel>();
  private sequence = 0;

  findById(parcelId: ParcelId): Promise<Parcel | null> {
    const parcel = this.parcels.get(parcelId);

    return Promise.resolve(parcel ? { ...parcel } : null);
  }

  findLatestByLockerId(
    stationId: StationId,
    lockerId: LockerId,
  ): Promise<Parcel | null> {
    const parcel = Array.from(this.parcels.values())
      .filter((entry) => entry.stationId === stationId && entry.lockerId === lockerId)
      .sort((left, right) => Number(right.storedAtEpochSec - left.storedAtEpochSec))[0];

    return Promise.resolve(parcel ? { ...parcel } : null);
  }

  findActiveStoredParcelByLockerAndPickupCode(
    stationId: StationId,
    lockerId: LockerId,
    pickupCode: PickupCode,
  ): Promise<Parcel | null> {
    const parcel = Array.from(this.parcels.values())
      .filter(
        (entry) =>
          entry.stationId === stationId &&
          entry.lockerId === lockerId &&
          entry.pickupCode === pickupCode &&
          entry.status === ParcelStatus.STORED,
      )
      .sort((left, right) => Number(right.storedAtEpochSec - left.storedAtEpochSec))[0];

    return Promise.resolve(parcel ? { ...parcel } : null);
  }

  findByLockerAndPickupCode(
    stationId: StationId,
    lockerId: LockerId,
    pickupCode: PickupCode,
  ): Promise<Parcel | null> {
    const parcel = Array.from(this.parcels.values())
      .filter(
        (entry) =>
          entry.stationId === stationId &&
          entry.lockerId === lockerId &&
          entry.pickupCode === pickupCode,
      )
      .sort((left, right) => Number(right.storedAtEpochSec - left.storedAtEpochSec))[0];

    return Promise.resolve(parcel ? { ...parcel } : null);
  }

  findActiveStoredParcelByPickupCode(
    stationId: StationId,
    pickupCode: PickupCode,
  ): Promise<Parcel | null> {
    const parcel = Array.from(this.parcels.values())
      .filter(
        (entry) =>
          entry.stationId === stationId &&
          entry.pickupCode === pickupCode &&
          entry.status === ParcelStatus.STORED,
      )
      .sort((left, right) => Number(right.storedAtEpochSec - left.storedAtEpochSec))[0];

    return Promise.resolve(parcel ? { ...parcel } : null);
  }

  listByStation(stationId: StationId): Promise<Parcel[]> {
    return Promise.resolve(
      Array.from(this.parcels.values())
        .filter((parcel) => parcel.stationId === stationId)
        .map((parcel) => ({ ...parcel })),
    );
  }

  nextId(): Promise<ParcelId> {
    this.sequence += 1;

    return Promise.resolve(`parcel-${this.sequence}`);
  }

  save(parcel: Parcel): Promise<void> {
    this.parcels.set(parcel.id, { ...parcel });

    return Promise.resolve();
  }
}
