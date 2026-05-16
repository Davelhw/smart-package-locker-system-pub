import { PricingEngine, ChargeQuote } from '../../application/pricing/pricing-engine';
import { Parcel } from '../../domain/parcels/parcel';
import { EpochSec } from '../../domain/shared/type-aliases';

export class DefaultPricingEngine implements PricingEngine {
  quote(parcel: Parcel, evaluationTime: EpochSec): ChargeQuote {
    return {
      durationSeconds: Number(evaluationTime - parcel.storedAtEpochSec),
      totalAmount: 0,
      currency: 'MYR',
      policyCode: 'DEFAULT_POLICY',
    };
  }
}
