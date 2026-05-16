import { AppError } from '../errors/app-error';
import { AppErrorCode } from '../errors/app-error-code';
import { TransactionManager } from '../persistence/transaction-manager';
import { LockerRepository } from '../repositories/locker-repository';
import { StationContext } from '../station/station-context';
import { LockerStatus } from '../../domain/shared/locker-status';
import { LockerId, StationId } from '../../domain/shared/type-aliases';

export interface SetLockerDecommissionStateInput {
  stationContext: StationContext;
  lockerId: LockerId;
  isDecommissioned: boolean;
}

export interface SetLockerDecommissionStateResult {
  stationId: StationId;
  lockerId: LockerId;
  lockerCode: string;
  status: LockerStatus;
  isDecommissioned: boolean;
}

export class SetLockerDecommissionStateUseCase {
  constructor(
    private readonly lockerRepository: LockerRepository,
    private readonly transactionManager: TransactionManager,
  ) {}

  async execute(
    input: SetLockerDecommissionStateInput,
  ): Promise<SetLockerDecommissionStateResult> {
    if (!input.stationContext.stationId) {
      throw new AppError(
        AppErrorCode.STATION_CONTEXT_MISSING,
        'Station context is required.',
      );
    }

    return this.transactionManager.runInTransaction(async () => {
      const locker = await this.lockerRepository.findById(
        input.stationContext.stationId,
        input.lockerId,
      );

      if (!locker) {
        throw new AppError(
          AppErrorCode.INVALID_LOCKER_ID,
          'Locker does not exist in this station.',
        );
      }

      if (input.isDecommissioned && locker.status !== LockerStatus.AVAILABLE) {
        throw new AppError(
          AppErrorCode.LOCKER_DECOMMISSION_REQUIRES_AVAILABLE,
          'Only AVAILABLE lockers can be decommissioned.',
        );
      }

      if (locker.isDecommissioned !== input.isDecommissioned) {
        await this.lockerRepository.save({
          ...locker,
          isDecommissioned: input.isDecommissioned,
        });
      }

      return {
        stationId: locker.stationId,
        lockerId: locker.id,
        lockerCode: locker.lockerCode,
        status: locker.status,
        isDecommissioned: input.isDecommissioned,
      };
    });
  }
}
