import { PricingEngine } from '../pricing/pricing-engine';
import { RetrieveParcelValidationService } from '../services/retrieve-parcel-validation.service';
import { StationContext } from '../station/station-context';
import { Clock } from '../time/clock';
import { ParcelStatus } from '../../domain/shared/parcel-status';
import {
  LockerId,
  ParcelId,
  PickupCode,
  StationId,
} from '../../domain/shared/type-aliases';

export interface PreviewChargesInput {
  stationContext: StationContext;
  lockerId: LockerId;
  pickupCode: PickupCode;
}

export interface PreviewChargesResult {
  parcelId: ParcelId;
  stationId: StationId;
  lockerId: LockerId;
  parcelStatus: ParcelStatus.STORED;
  storedAtEpochSec: bigint;
  previewedAtEpochSec: bigint;
  chargeBreakdown: ReturnType<PricingEngine['quote']>;
}

export class PreviewChargesUseCase {
  constructor(
    private readonly retrieveParcelValidationService: RetrieveParcelValidationService,
    private readonly pricingEngine: PricingEngine,
    private readonly clock: Clock,
  ) {}

  async execute(input: PreviewChargesInput): Promise<PreviewChargesResult> {
    const parcel = await this.retrieveParcelValidationService.validateActiveStoredParcel(
      input.stationContext,
      input.lockerId,
      input.pickupCode,
    );
    const previewedAtEpochSec = this.clock.nowEpochSec();

    return {
      parcelId: parcel.id,
      stationId: parcel.stationId,
      lockerId: parcel.lockerId,
      parcelStatus: ParcelStatus.STORED,
      storedAtEpochSec: parcel.storedAtEpochSec,
      previewedAtEpochSec,
      chargeBreakdown: this.pricingEngine.quote(parcel, previewedAtEpochSec),
    };
  }
}
