import { ParcelStatus } from '../shared/parcel-status';
import { SizeCode } from '../shared/size-code';
import {
  EpochSec,
  LockerId,
  ParcelId,
  PickupCode,
  StationId,
} from '../shared/type-aliases';

export interface Parcel {
  id: ParcelId;
  stationId: StationId;
  lockerId: LockerId;
  pickupCode: PickupCode;
  parcelSize: SizeCode;
  status: ParcelStatus;
  storedAtEpochSec: EpochSec;
  retrievedAtEpochSec?: EpochSec;
}
