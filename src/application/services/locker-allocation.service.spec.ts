import { LockerAllocationService } from './locker-allocation.service';
import { Locker } from '../../domain/lockers/locker';
import { LockerStatus } from '../../domain/shared/locker-status';
import { SizeCode } from '../../domain/shared/size-code';

describe('LockerAllocationService', () => {
  it('chooses the smallest suitable available locker', () => {
    const service = new LockerAllocationService();
    const lockers: Locker[] = [
      {
        id: 'locker-large',
        stationId: 'station-a',
        lockerCode: 'C-01',
        sizeCode: SizeCode.LARGE,
        status: LockerStatus.AVAILABLE,
        isDecommissioned: false,
      },
      {
        id: 'locker-medium',
        stationId: 'station-a',
        lockerCode: 'B-01',
        sizeCode: SizeCode.MEDIUM,
        status: LockerStatus.AVAILABLE,
        isDecommissioned: false,
      },
      {
        id: 'locker-small-occupied',
        stationId: 'station-a',
        lockerCode: 'A-01',
        sizeCode: SizeCode.SMALL,
        status: LockerStatus.OCCUPIED,
        isDecommissioned: false,
      },
    ];

    const allocatedLocker = service.findSmallestSuitableLocker(
      lockers,
      SizeCode.MEDIUM,
    );

    expect(allocatedLocker).toMatchObject({
      id: 'locker-medium',
      lockerCode: 'B-01',
      sizeCode: SizeCode.MEDIUM,
      status: LockerStatus.AVAILABLE,
    });
  });

  it('ignores decommissioned lockers during allocation', () => {
    const service = new LockerAllocationService();
    const lockers: Locker[] = [
      {
        id: 'locker-small-decommissioned',
        stationId: 'station-a',
        lockerCode: 'A-01',
        sizeCode: SizeCode.SMALL,
        status: LockerStatus.AVAILABLE,
        isDecommissioned: true,
      },
      {
        id: 'locker-small-active',
        stationId: 'station-a',
        lockerCode: 'A-02',
        sizeCode: SizeCode.SMALL,
        status: LockerStatus.AVAILABLE,
        isDecommissioned: false,
      },
    ];

    const allocatedLocker = service.findSmallestSuitableLocker(
      lockers,
      SizeCode.SMALL,
    );

    expect(allocatedLocker).toMatchObject({
      id: 'locker-small-active',
      lockerCode: 'A-02',
      isDecommissioned: false,
    });
  });
});
