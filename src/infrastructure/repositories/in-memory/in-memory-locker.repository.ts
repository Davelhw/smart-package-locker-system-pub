import { LockerRepository } from '../../../application/repositories/locker-repository';
import { Locker } from '../../../domain/lockers/locker';
import { LockerStatus } from '../../../domain/shared/locker-status';
import { SizeCode } from '../../../domain/shared/size-code';
import { LockerId, StationId } from '../../../domain/shared/type-aliases';

const SEED_LOCKERS: Locker[] = [
  {
    id: 'locker-s1',
    stationId: 'station-a',
    lockerCode: 'A-01',
    sizeCode: SizeCode.SMALL,
    status: LockerStatus.AVAILABLE,
    isDecommissioned: false,
  },
  {
    id: 'locker-s2',
    stationId: 'station-a',
    lockerCode: 'A-02',
    sizeCode: SizeCode.SMALL,
    status: LockerStatus.AVAILABLE,
    isDecommissioned: false,
  },
  {
    id: 'locker-m1',
    stationId: 'station-a',
    lockerCode: 'B-01',
    sizeCode: SizeCode.MEDIUM,
    status: LockerStatus.AVAILABLE,
    isDecommissioned: false,
  },
  {
    id: 'locker-l1',
    stationId: 'station-a',
    lockerCode: 'C-01',
    sizeCode: SizeCode.LARGE,
    status: LockerStatus.AVAILABLE,
    isDecommissioned: false,
  },
];

export class InMemoryLockerRepository implements LockerRepository {
  private readonly lockers = new Map<LockerId, Locker>(
    SEED_LOCKERS.map((locker) => [locker.id, { ...locker }]),
  );

  findById(
    stationId: StationId,
    lockerId: LockerId,
  ): Promise<Locker | null> {
    const locker = this.lockers.get(lockerId);

    if (!locker || locker.stationId !== stationId) {
      return Promise.resolve(null);
    }

    return Promise.resolve({ ...locker });
  }

  findByLockerCode(lockerCode: string): Promise<Locker | null> {
    const locker = Array.from(this.lockers.values()).find(
      (entry) => entry.lockerCode === lockerCode,
    );

    return Promise.resolve(locker ? { ...locker } : null);
  }

  listByStation(stationId: StationId): Promise<Locker[]> {
    return Promise.resolve(
      Array.from(this.lockers.values())
        .filter((locker) => locker.stationId === stationId)
        .map((locker) => ({ ...locker })),
    );
  }

  nextId(sizeCode: SizeCode): Promise<LockerId> {
    const sizeSegment = sizeCode[0]?.toLowerCase() ?? 'x';
    const prefix = `locker-${sizeSegment}`;
    const nextSequence =
      Array.from(this.lockers.keys()).reduce((maxSequence, lockerId) => {
        const match = new RegExp(`^${prefix}(\\d+)$`).exec(lockerId);

        if (!match) {
          return maxSequence;
        }

        const sequence = Number.parseInt(match[1], 10);

        return Number.isNaN(sequence) ? maxSequence : Math.max(maxSequence, sequence);
      }, 0) + 1;

    return Promise.resolve(`${prefix}${nextSequence}`);
  }

  save(locker: Locker): Promise<void> {
    this.lockers.set(locker.id, { ...locker });

    return Promise.resolve();
  }
}
