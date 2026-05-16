import { Locker } from '../../domain/lockers/locker';
import { LockerStatus } from '../../domain/shared/locker-status';
import { SizeCode } from '../../domain/shared/size-code';

const SIZE_ORDER: Record<SizeCode, number> = {
  [SizeCode.SMALL]: 1,
  [SizeCode.MEDIUM]: 2,
  [SizeCode.LARGE]: 3,
};

export class LockerAllocationService {
  findSmallestSuitableLocker(
    lockers: Locker[],
    parcelSize: SizeCode,
  ): Locker | null {
    const suitableLockers = lockers
      .filter((locker) => !locker.isDecommissioned)
      .filter((locker) => locker.status === LockerStatus.AVAILABLE)
      .filter((locker) => SIZE_ORDER[locker.sizeCode] >= SIZE_ORDER[parcelSize])
      .sort((left, right) => {
        const sizeDelta = SIZE_ORDER[left.sizeCode] - SIZE_ORDER[right.sizeCode];

        if (sizeDelta !== 0) {
          return sizeDelta;
        }

        return left.lockerCode.localeCompare(right.lockerCode);
      });

    return suitableLockers[0] ?? null;
  }
}
