import { AppError } from '../errors/app-error';
import { AppErrorCode } from '../errors/app-error-code';
import { LockerRepository } from '../repositories/locker-repository';
import { ParcelRepository } from '../repositories/parcel-repository';
import { StationContext } from '../station/station-context';
import { Parcel } from '../../domain/parcels/parcel';
import { ParcelStatus } from '../../domain/shared/parcel-status';
import { LockerId, PickupCode } from '../../domain/shared/type-aliases';

export class RetrieveParcelValidationService {
  constructor(
    private readonly lockerRepository: LockerRepository,
    private readonly parcelRepository: ParcelRepository,
  ) {}

  async validateActiveStoredParcel(
    stationContext: StationContext,
    lockerId: LockerId,
    pickupCode: PickupCode,
  ): Promise<Parcel> {
    if (!stationContext.stationId) {
      throw new AppError(
        AppErrorCode.STATION_CONTEXT_MISSING,
        'Station context is required.',
      );
    }

    if (!lockerId) {
      throw new AppError(
        AppErrorCode.INVALID_LOCKER_ID,
        'Locker id is required.',
      );
    }

    if (!pickupCode) {
      throw new AppError(
        AppErrorCode.INVALID_PICKUP_CODE,
        'Pickup code is required.',
      );
    }

    const locker = await this.lockerRepository.findById(
      stationContext.stationId,
      lockerId,
    );

    if (!locker) {
      throw new AppError(
        AppErrorCode.INVALID_LOCKER_ID,
        'Locker does not exist in this station.',
      );
    }

    const parcel =
      await this.parcelRepository.findActiveStoredParcelByLockerAndPickupCode(
        stationContext.stationId,
        lockerId,
        pickupCode,
      );

    if (parcel) {
      return parcel;
    }

    const matchingLockerHistory =
      await this.parcelRepository.findByLockerAndPickupCode(
        stationContext.stationId,
        lockerId,
        pickupCode,
      );

    if (matchingLockerHistory?.status === ParcelStatus.COLLECTED) {
      throw new AppError(
        AppErrorCode.PARCEL_ALREADY_COLLECTED,
        'Parcel has already been collected.',
      );
    }

    const pickupCodeMatch =
      await this.parcelRepository.findActiveStoredParcelByPickupCode(
        stationContext.stationId,
        pickupCode,
      );

    if (pickupCodeMatch) {
      throw new AppError(
        AppErrorCode.LOCKER_PICKUP_CODE_MISMATCH,
        'Pickup code does not match the active parcel in this locker.',
      );
    }

    throw new AppError(
      AppErrorCode.INVALID_PICKUP_CODE,
      'Pickup code does not match an active parcel in this station.',
    );
  }
}
