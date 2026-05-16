import { Locker } from '../../domain/lockers/locker';
import { SizeCode } from '../../domain/shared/size-code';
import { LockerId, StationId } from '../../domain/shared/type-aliases';

export interface LockerRepository {
  findById(stationId: StationId, lockerId: LockerId): Promise<Locker | null>;
  findByLockerCode(lockerCode: string): Promise<Locker | null>;
  listByStation(stationId: StationId): Promise<Locker[]>;
  nextId(sizeCode: SizeCode): Promise<LockerId>;
  save(locker: Locker): Promise<void>;
}
