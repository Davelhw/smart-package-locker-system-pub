import { AppError } from '../errors/app-error';
import { AppErrorCode } from '../errors/app-error-code';
import { TransactionManager } from '../persistence/transaction-manager';
import { LockerRepository } from '../repositories/locker-repository';
import { StationContext } from '../station/station-context';
import { Locker } from '../../domain/lockers/locker';
import { LockerStatus } from '../../domain/shared/locker-status';
import { SizeCode } from '../../domain/shared/size-code';
import { LockerId, StationId } from '../../domain/shared/type-aliases';

export interface CreateAdminLockerInput {
  stationContext: StationContext;
  lockerCode: string;
  sizeCode: string;
}

export interface CreateAdminLockerResult {
  stationId: StationId;
  lockerId: LockerId;
  lockerCode: string;
  sizeCode: SizeCode;
  status: LockerStatus;
  isDecommissioned: boolean;
}

export class CreateAdminLockerUseCase {
  constructor(
    private readonly lockerRepository: LockerRepository,
    private readonly transactionManager: TransactionManager,
  ) {}

  async execute(
    input: CreateAdminLockerInput,
  ): Promise<CreateAdminLockerResult> {
    if (!input.stationContext.stationId) {
      throw new AppError(
        AppErrorCode.STATION_CONTEXT_MISSING,
        'Station context is required.',
      );
    }

    const sizeCode = this.parseSizeCode(input.sizeCode);

    return this.transactionManager.runInTransaction(async () => {
      const existingLocker = await this.lockerRepository.findByLockerCode(
        input.lockerCode,
      );

      if (existingLocker) {
        throw new AppError(
          AppErrorCode.LOCKER_CODE_ALREADY_EXISTS,
          'Locker code already exists.',
        );
      }

      const locker: Locker = {
        id: await this.lockerRepository.nextId(sizeCode),
        stationId: input.stationContext.stationId,
        lockerCode: input.lockerCode,
        sizeCode,
        status: LockerStatus.AVAILABLE,
        isDecommissioned: false,
      };

      await this.lockerRepository.save(locker);

      return {
        stationId: locker.stationId,
        lockerId: locker.id,
        lockerCode: locker.lockerCode,
        sizeCode: locker.sizeCode,
        status: locker.status,
        isDecommissioned: locker.isDecommissioned,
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
