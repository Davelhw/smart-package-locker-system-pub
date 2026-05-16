import { LockerStatus } from '../shared/locker-status';
import { SizeCode } from '../shared/size-code';
import { LockerId, StationId } from '../shared/type-aliases';

export interface Locker {
  id: LockerId;
  stationId: StationId;
  lockerCode: string;
  sizeCode: SizeCode;
  status: LockerStatus;
  isDecommissioned: boolean;
}
