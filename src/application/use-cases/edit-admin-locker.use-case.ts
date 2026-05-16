import { AppError } from '../errors/app-error';
import { AppErrorCode } from '../errors/app-error-code';
import { TransactionManager } from '../persistence/transaction-manager';
import { LockerRepository } from '../repositories/locker-repository';
import { StationContext } from '../station/station-context';
import { LockerStatus } from '../../domain/shared/locker-status';
import { SizeCode } from '../../domain/shared/size-code';
import { LockerId, StationId } from '../../domain/shared/type-aliases';

export interface EditAdminLockerInput {
  stationContext: StationContext;
  lockerId: LockerId;
  lockerCode?: string;
  sizeCode?: string;
}

export interface EditAdminLockerResult {
  stationId: StationId;
  lockerId: LockerId;
  lockerCode: string;
  sizeCode: SizeCode;
  status: LockerStatus;
  isDecommissioned: boolean;
}

export class EditAdminLockerUseCase {
  constructor(
    private readonly lockerRepository: LockerRepository,
    private readonly transactionManager: TransactionManager,
  ) {}

  async execute(input: EditAdminLockerInput): Promise<EditAdminLockerResult> {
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

      if (
        input.lockerCode &&
        input.lockerCode !== locker.lockerCode
      ) {
        const existingLocker = await this.lockerRepository.findByLockerCode(
          input.lockerCode,
        );

        if (existingLocker && existingLocker.id !== locker.id) {
          throw new AppError(
            AppErrorCode.LOCKER_CODE_ALREADY_EXISTS,
            'Locker code already exists.',
          );
        }
      }

      const updatedLocker = {
        ...locker,
        lockerCode: input.lockerCode ?? locker.lockerCode,
        sizeCode:
          input.sizeCode !== undefined
            ? this.parseSizeCode(input.sizeCode)
            : locker.sizeCode,
      };

      await this.lockerRepository.save(updatedLocker);

      return {
        stationId: updatedLocker.stationId,
        lockerId: updatedLocker.id,
        lockerCode: updatedLocker.lockerCode,
        sizeCode: updatedLocker.sizeCode,
        status: updatedLocker.status,
        isDecommissioned: updatedLocker.isDecommissioned,
      };
    });
  }

  private parseSizeCode(value: string): SizeCode {
    switch (value) {
      case 'SMALL':
        return SizeCode.SMALL;
      case 'MEDIUM':
        return SizeCode.MEDIUM;
      case 'LARGE':
        return SizeCode.LARGE;
      default:
        throw new AppError(
          AppErrorCode.UNSUPPORTED_PARCEL_SIZE,
          'Locker size is not supported.',
        );
    }
  }
}
