import { AppError } from '../errors/app-error';
import { AppErrorCode } from '../errors/app-error-code';
import { InMemoryLockerRepository } from '../../infrastructure/repositories/in-memory/in-memory-locker.repository';
import { InMemoryParcelRepository } from '../../infrastructure/repositories/in-memory/in-memory-parcel.repository';
import { SizeCode } from '../../domain/shared/size-code';
import { LockerAllocationService } from './locker-allocation.service';
import { TransactionManager } from '../persistence/transaction-manager';
import { Clock } from '../time/clock';
import { RetrieveParcelValidationService } from './retrieve-parcel-validation.service';
import { RetrieveParcelUseCase } from '../use-cases/retrieve-parcel.use-case';
import { StoreParcelUseCase } from '../use-cases/store-parcel.use-case';
import { DefaultPricingEngine } from '../../infrastructure/pricing/default-pricing-engine';

class SequenceClock implements Clock {
  private index = 0;

  constructor(private readonly values: bigint[]) { }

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

describe('RetrieveParcelValidationService', () => {
  it('rejects a parcel that was already collected', async () => {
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

    await retrieveParcelUseCase.execute({
      stationContext: { stationId: 'station-a', terminalId: 'terminal-1' },
      lockerId: storedParcel.lockerId,
      pickupCode: storedParcel.pickupCode,
    });

    const validationService = new RetrieveParcelValidationService(
      lockerRepository,
      parcelRepository,
    );

    await expect(
      validationService.validateActiveStoredParcel(
        { stationId: 'station-a', terminalId: 'terminal-1' },
        storedParcel.lockerId,
        storedParcel.pickupCode,
      ),
    ).rejects.toBeInstanceOf(AppError);

    await expect(
      validationService.validateActiveStoredParcel(
        { stationId: 'station-a', terminalId: 'terminal-1' },
        storedParcel.lockerId,
        storedParcel.pickupCode,
      ),
    ).rejects.toMatchObject({
      code: AppErrorCode.PARCEL_ALREADY_COLLECTED,
    });
  });
});
