import { PricingEngine } from '../pricing/pricing-engine';
import { AppError } from '../errors/app-error';
import { AppErrorCode } from '../errors/app-error-code';
import { LockerRepository } from '../repositories/locker-repository';
import { ParcelRepository } from '../repositories/parcel-repository';
import { RetrieveParcelValidationService } from '../services/retrieve-parcel-validation.service';
import { StationContext } from '../station/station-context';
import { Clock } from '../time/clock';
import { TransactionManager } from '../persistence/transaction-manager';
import { LockerStatus } from '../../domain/shared/locker-status';
import { ParcelStatus } from '../../domain/shared/parcel-status';
import {
  LockerId,
  ParcelId,
  PickupCode,
  StationId,
} from '../../domain/shared/type-aliases';

export interface RetrieveParcelInput {
  stationContext: StationContext;
  lockerId: LockerId;
  pickupCode: PickupCode;
}

export interface RetrieveParcelResult {
  parcelId: ParcelId;
  stationId: StationId;
  lockerId: LockerId;
  parcelStatus: ParcelStatus.COLLECTED;
  lockerStatus: LockerStatus.AVAILABLE;
  pickupConfirmed: true;
  storedAtEpochSec: bigint;
  retrievedAtEpochSec: bigint;
  chargeBreakdown: ReturnType<PricingEngine['quote']>;
}

export class RetrieveParcelUseCase {
  constructor(
    private readonly retrieveParcelValidationService: RetrieveParcelValidationService,
    private readonly parcelRepository: ParcelRepository,
    private readonly lockerRepository: LockerRepository,
    private readonly pricingEngine: PricingEngine,
    private readonly clock: Clock,
    private readonly transactionManager: TransactionManager,
  ) {}

  async execute(input: RetrieveParcelInput): Promise<RetrieveParcelResult> {
    return this.transactionManager.runInTransaction(async () => {
      const parcel =
        await this.retrieveParcelValidationService.validateActiveStoredParcel(
          input.stationContext,
          input.lockerId,
          input.pickupCode,
        );
      const retrievedAtEpochSec = this.clock.nowEpochSec();
      const charge = this.pricingEngine.quote(parcel, retrievedAtEpochSec);
      const locker = await this.lockerRepository.findById(
        input.stationContext.stationId,
        input.lockerId,
      );

      if (!locker) {
        throw new AppError(
          AppErrorCode.INTERNAL_ERROR,
          'Locker must exist after retrieval validation.',
        );
      }

      await this.parcelRepository.save({
        ...parcel,
        status: ParcelStatus.COLLECTED,
        retrievedAtEpochSec,
      });
      await this.lockerRepository.save({
        ...locker,
        status: LockerStatus.AVAILABLE,
      });

      return {
        parcelId: parcel.id,
        stationId: parcel.stationId,
        lockerId: parcel.lockerId,
        parcelStatus: ParcelStatus.COLLECTED,
        lockerStatus: LockerStatus.AVAILABLE,
        pickupConfirmed: true,
        storedAtEpochSec: parcel.storedAtEpochSec,
        retrievedAtEpochSec,
        chargeBreakdown: charge,
      };
    });
  }
}
