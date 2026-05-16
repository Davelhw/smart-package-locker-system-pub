import { AppError } from '../errors/app-error';
import { AppErrorCode } from '../errors/app-error-code';
import { LockerRepository } from '../repositories/locker-repository';
import { ParcelRepository } from '../repositories/parcel-repository';
import { LockerAllocationService } from '../services/locker-allocation.service';
import { StationContext } from '../station/station-context';
import { Clock } from '../time/clock';
import { TransactionManager } from '../persistence/transaction-manager';
import { Parcel } from '../../domain/parcels/parcel';
import { LockerStatus } from '../../domain/shared/locker-status';
import { ParcelStatus } from '../../domain/shared/parcel-status';
import { SizeCode } from '../../domain/shared/size-code';
import {
  LockerId,
  ParcelId,
  PickupCode,
  StationId,
} from '../../domain/shared/type-aliases';

export interface StoreParcelInput {
  stationContext: StationContext;
  parcelSize: SizeCode;
}

export interface StoreParcelResult {
  parcelId: ParcelId;
  lockerId: LockerId;
  lockerCode: string;
  pickupCode: PickupCode;
  parcelStatus: ParcelStatus.STORED;
  storedAtEpochSec: bigint;
}

export class StoreParcelUseCase {
  private static readonly PICKUP_CODE_MAX_ATTEMPTS = 5;
  private pickupCodeSequence = 0;

  constructor(
    private readonly lockerRepository: LockerRepository,
    private readonly parcelRepository: ParcelRepository,
    private readonly clock: Clock,
    private readonly lockerAllocationService: LockerAllocationService,
    private readonly transactionManager: TransactionManager,
  ) {}

  async execute(input: StoreParcelInput): Promise<StoreParcelResult> {
    if (!input.stationContext.stationId) {
      throw new AppError(
        AppErrorCode.STATION_CONTEXT_MISSING,
        'Station context is required.',
      );
    }

    if (!Object.values(SizeCode).includes(input.parcelSize)) {
      throw new AppError(
        AppErrorCode.UNSUPPORTED_PARCEL_SIZE,
        'Parcel size is not supported.',
      );
    }

    return this.transactionManager.runInTransaction(async () => {
      const stationLockers = await this.lockerRepository.listByStation(
        input.stationContext.stationId,
      );

      const allocatedLocker =
        this.lockerAllocationService.findSmallestSuitableLocker(
          stationLockers,
          input.parcelSize,
        );

      if (!allocatedLocker) {
        throw new AppError(
          AppErrorCode.NO_SUITABLE_LOCKER_AVAILABLE,
          'No suitable locker is available.',
        );
      }

      const storedAtEpochSec = this.clock.nowEpochSec();
      const pickupCode = await this.generateUniquePickupCode(
        input.stationContext.stationId,
        storedAtEpochSec,
      );
      const parcel: Parcel = {
        id: await this.parcelRepository.nextId(),
        stationId: input.stationContext.stationId,
        lockerId: allocatedLocker.id,
        pickupCode,
        parcelSize: input.parcelSize,
        status: ParcelStatus.STORED,
        storedAtEpochSec,
      };

      await this.parcelRepository.save(parcel);
      await this.lockerRepository.save({
        ...allocatedLocker,
        status: LockerStatus.OCCUPIED,
      });

      return {
        parcelId: parcel.id,
        lockerId: allocatedLocker.id,
        lockerCode: allocatedLocker.lockerCode,
        pickupCode: parcel.pickupCode,
        parcelStatus: ParcelStatus.STORED,
        storedAtEpochSec,
      };
    });
  }

  private async generateUniquePickupCode(
    stationId: StationId,
    currentEpochSec: bigint,
  ): Promise<PickupCode> {
    for (
      let attempt = 0;
      attempt < StoreParcelUseCase.PICKUP_CODE_MAX_ATTEMPTS;
      attempt += 1
    ) {
      const pickupCode = this.generatePickupCode(currentEpochSec);
      const activeParcel =
        await this.parcelRepository.findActiveStoredParcelByPickupCode(
          stationId,
          pickupCode,
        );

      if (!activeParcel) {
        return pickupCode;
      }
    }

    throw new AppError(
      AppErrorCode.INTERNAL_ERROR,
      'Unable to generate a unique pickup code.',
    );
  }

  private generatePickupCode(currentEpochSec: bigint): PickupCode {
    this.pickupCodeSequence = (this.pickupCodeSequence + 1) % 1000000;

    const seed = Number(currentEpochSec % 1000000n);
    const code = (seed + this.pickupCodeSequence) % 1000000;

    return code.toString().padStart(6, '0');
  }
}
