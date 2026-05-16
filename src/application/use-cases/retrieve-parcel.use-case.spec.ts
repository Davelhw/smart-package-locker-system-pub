import { DefaultPricingEngine } from '../../infrastructure/pricing/default-pricing-engine';
import { InMemoryLockerRepository } from '../../infrastructure/repositories/in-memory/in-memory-locker.repository';
import { InMemoryParcelRepository } from '../../infrastructure/repositories/in-memory/in-memory-parcel.repository';
import { LockerStatus } from '../../domain/shared/locker-status';
import { ParcelStatus } from '../../domain/shared/parcel-status';
import { SizeCode } from '../../domain/shared/size-code';
import { LockerAllocationService } from '../services/locker-allocation.service';
import { RetrieveParcelValidationService } from '../services/retrieve-parcel-validation.service';
import { TransactionManager } from '../persistence/transaction-manager';
import { Clock } from '../time/clock';
import { RetrieveParcelUseCase } from './retrieve-parcel.use-case';
import { StoreParcelUseCase } from './store-parcel.use-case';

class SequenceClock implements Clock {
  private index = 0;

  constructor(private readonly values: bigint[]) {}

  nowEpochSec(): bigint {
    const value = this.values[this.index] ?? this.values[this.values.length - 1];
    this.index += 1;

    return value;
  }
}

class NoOpTransactionManager implements TransactionManager {
  runInTransaction<T>(operation: () => Promise<T>): Promise<T> {
    return operation();
  }
}

describe('RetrieveParcelUseCase', () => {
  it('collects the parcel and releases the locker', async () => {
    const lockerRepository = new InMemoryLockerRepository();
    const parcelRepository = new InMemoryParcelRepository();
    const storeParcelUseCase = new StoreParcelUseCase(
      lockerRepository,
      parcelRepository,
      new SequenceClock([1700000000n]),
      new LockerAllocationService(),
      new NoOpTransactionManager(),
    );
    const storedParcel = await storeParcelUseCase.execute({
      stationContext: { stationId: 'station-a', terminalId: 'terminal-1' },
      parcelSize: SizeCode.SMALL,
    });
    const retrieveParcelUseCase = new RetrieveParcelUseCase(
      new RetrieveParcelValidationService(lockerRepository, parcelRepository),
      parcelRepository,
      lockerRepository,
      new DefaultPricingEngine(),
      new SequenceClock([1700003600n]),
      new NoOpTransactionManager(),
    );

    const result = await retrieveParcelUseCase.execute({
      stationContext: { stationId: 'station-a', terminalId: 'terminal-1' },
      lockerId: storedParcel.lockerId,
      pickupCode: storedParcel.pickupCode,
    });

    expect(result).toMatchObject({
      parcelId: storedParcel.parcelId,
      stationId: 'station-a',
      lockerId: storedParcel.lockerId,
      parcelStatus: ParcelStatus.COLLECTED,
      lockerStatus: LockerStatus.AVAILABLE,
      pickupConfirmed: true,
      storedAtEpochSec: 1700000000n,
      retrievedAtEpochSec: 1700003600n,
    });
    expect(result.chargeBreakdown).toEqual({
      durationSeconds: 3600,
      totalAmount: 0,
      currency: 'MYR',
      policyCode: 'DEFAULT_POLICY',
    });

    await expect(
      parcelRepository.findById(storedParcel.parcelId),
    ).resolves.toMatchObject({
      id: storedParcel.parcelId,
      status: ParcelStatus.COLLECTED,
      retrievedAtEpochSec: 1700003600n,
    });
    await expect(
      lockerRepository.findById('station-a', storedParcel.lockerId),
    ).resolves.toMatchObject({
      id: storedParcel.lockerId,
      status: LockerStatus.AVAILABLE,
    });
  });
});
