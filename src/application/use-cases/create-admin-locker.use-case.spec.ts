import { LockerStatus } from '../../domain/shared/locker-status';
import { SizeCode } from '../../domain/shared/size-code';
import { InMemoryLockerRepository } from '../../infrastructure/repositories/in-memory/in-memory-locker.repository';
import { TransactionManager } from '../persistence/transaction-manager';
import { AppErrorCode } from '../errors/app-error-code';
import { CreateAdminLockerUseCase } from './create-admin-locker.use-case';

class NoOpTransactionManager implements TransactionManager {
  runInTransaction<T>(operation: () => Promise<T>): Promise<T> {
    return operation();
  }
}

describe('CreateAdminLockerUseCase', () => {
  it('creates an AVAILABLE locker with the requested size', async () => {
    const lockerRepository = new InMemoryLockerRepository();
    const useCase = new CreateAdminLockerUseCase(
      lockerRepository,
      new NoOpTransactionManager(),
    );

    const result = await useCase.execute({
      stationContext: { stationId: 'station-a', terminalId: 'terminal-1' },
      lockerCode: 'A-03',
      sizeCode: SizeCode.SMALL,
    });

    expect(result).toEqual({
      stationId: 'station-a',
      lockerId: 'locker-s3',
      lockerCode: 'A-03',
      sizeCode: SizeCode.SMALL,
      status: LockerStatus.AVAILABLE,
      isDecommissioned: false,
    });
    await expect(
      lockerRepository.findById(result.stationId, result.lockerId),
    ).resolves.toEqual({
      id: 'locker-s3',
      stationId: 'station-a',
      lockerCode: 'A-03',
      sizeCode: SizeCode.SMALL,
      status: LockerStatus.AVAILABLE,
      isDecommissioned: false,
    });
  });

  it('rejects duplicate locker codes', async () => {
    const useCase = new CreateAdminLockerUseCase(
      new InMemoryLockerRepository(),
      new NoOpTransactionManager(),
    );

    await expect(
      useCase.execute({
        stationContext: { stationId: 'station-a', terminalId: 'terminal-1' },
        lockerCode: 'A-01',
        sizeCode: SizeCode.SMALL,
      }),
    ).rejects.toMatchObject({
      code: AppErrorCode.LOCKER_CODE_ALREADY_EXISTS,
      message: 'Locker code already exists.',
    });
  });
});
