import { LockerStatus } from '../../domain/shared/locker-status';
import { SizeCode } from '../../domain/shared/size-code';
import { InMemoryLockerRepository } from '../../infrastructure/repositories/in-memory/in-memory-locker.repository';
import { TransactionManager } from '../persistence/transaction-manager';
import { AppErrorCode } from '../errors/app-error-code';
import { EditAdminLockerUseCase } from './edit-admin-locker.use-case';

class NoOpTransactionManager implements TransactionManager {
  runInTransaction<T>(operation: () => Promise<T>): Promise<T> {
    return operation();
  }
}

describe('EditAdminLockerUseCase', () => {
  it('updates only the provided locker fields', async () => {
    const lockerRepository = new InMemoryLockerRepository();
    const useCase = new EditAdminLockerUseCase(
      lockerRepository,
      new NoOpTransactionManager(),
    );

    const result = await useCase.execute({
      stationContext: { stationId: 'station-a', terminalId: 'terminal-1' },
      lockerId: 'locker-s1',
      lockerCode: 'A-10',
      sizeCode: 'MEDIUM',
    });

    expect(result).toEqual({
      stationId: 'station-a',
      lockerId: 'locker-s1',
      lockerCode: 'A-10',
      sizeCode: SizeCode.MEDIUM,
      status: LockerStatus.AVAILABLE,
      isDecommissioned: false,
    });
    await expect(
      lockerRepository.findById(result.stationId, result.lockerId),
    ).resolves.toEqual({
      id: 'locker-s1',
      stationId: 'station-a',
      lockerCode: 'A-10',
      sizeCode: SizeCode.MEDIUM,
      status: LockerStatus.AVAILABLE,
      isDecommissioned: false,
    });
  });

  it('rejects duplicate locker codes owned by another locker', async () => {
    const useCase = new EditAdminLockerUseCase(
      new InMemoryLockerRepository(),
      new NoOpTransactionManager(),
    );

    await expect(
      useCase.execute({
        stationContext: { stationId: 'station-a', terminalId: 'terminal-1' },
        lockerId: 'locker-s1',
        lockerCode: 'A-02',
      }),
    ).rejects.toMatchObject({
      code: AppErrorCode.LOCKER_CODE_ALREADY_EXISTS,
      message: 'Locker code already exists.',
    });
  });
});
