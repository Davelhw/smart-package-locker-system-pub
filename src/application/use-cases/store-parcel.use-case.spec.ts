import { InMemoryLockerRepository } from '../../infrastructure/repositories/in-memory/in-memory-locker.repository';
import { InMemoryParcelRepository } from '../../infrastructure/repositories/in-memory/in-memory-parcel.repository';
import { LockerStatus } from '../../domain/shared/locker-status';
import { ParcelStatus } from '../../domain/shared/parcel-status';
import { SizeCode } from '../../domain/shared/size-code';
import { AppErrorCode } from '../errors/app-error-code';
import { LockerAllocationService } from '../services/locker-allocation.service';
import { TransactionManager } from '../persistence/transaction-manager';
import { Clock } from '../time/clock';
import { StoreParcelUseCase } from './store-parcel.use-case';

class FixedClock implements Clock {
  constructor(private readonly epochSec: bigint) {}

  nowEpochSec(): bigint {
    return this.epochSec;
  }
}

class NoOpTransactionManager implements TransactionManager {
  runInTransaction<T>(operation: () => Promise<T>): Promise<T> {
    return operation();
  }
}

describe('StoreParcelUseCase', () => {
  it('stores the parcel and marks the locker occupied', async () => {
    const lockerRepository = new InMemoryLockerRepository();
    const parcelRepository = new InMemoryParcelRepository();
    const useCase = new StoreParcelUseCase(
      lockerRepository,
      parcelRepository,
      new FixedClock(1700000000n),
      new LockerAllocationService(),
      new NoOpTransactionManager(),
    );

    const result = await useCase.execute({
      stationContext: { stationId: 'station-a', terminalId: 'terminal-1' },
      parcelSize: SizeCode.SMALL,
    });

    expect(result).toMatchObject({
      parcelId: 'parcel-1',
      lockerId: 'locker-s1',
      lockerCode: 'A-01',
      parcelStatus: ParcelStatus.STORED,
      storedAtEpochSec: 1700000000n,
    });
    expect(result.pickupCode).toHaveLength(6);

    await expect(parcelRepository.findById(result.parcelId)).resolves.toMatchObject({
      id: 'parcel-1',
      stationId: 'station-a',
      lockerId: 'locker-s1',
      parcelSize: SizeCode.SMALL,
      status: ParcelStatus.STORED,
      storedAtEpochSec: 1700000000n,
      pickupCode: result.pickupCode,
    });
    await expect(
      lockerRepository.findById('station-a', result.lockerId),
    ).resolves.toMatchObject({
      id: 'locker-s1',
      status: LockerStatus.OCCUPIED,
    });
  });

  it('throws when no suitable locker is available', async () => {
    const lockerRepository = new InMemoryLockerRepository();
    const parcelRepository = new InMemoryParcelRepository();
    const useCase = new StoreParcelUseCase(
      lockerRepository,
      parcelRepository,
      new FixedClock(1700000000n),
      new LockerAllocationService(),
      new NoOpTransactionManager(),
    );

    await useCase.execute({
      stationContext: { stationId: 'station-a', terminalId: 'terminal-1' },
      parcelSize: SizeCode.LARGE,
    });

    await expect(
      useCase.execute({
        stationContext: { stationId: 'station-a', terminalId: 'terminal-1' },
        parcelSize: SizeCode.LARGE,
      }),
    ).rejects.toMatchObject({
      code: AppErrorCode.NO_SUITABLE_LOCKER_AVAILABLE,
      message: 'No suitable locker is available.',
    });
  });
});
