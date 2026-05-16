import { Parcel } from '../../domain/parcels/parcel';
import { EpochSec, Money } from '../../domain/shared/type-aliases';

export interface ChargeQuote {
  durationSeconds: number;
  totalAmount: Money;
  currency: 'MYR';
  policyCode: 'DEFAULT_POLICY';
}

export interface PricingEngine {
  quote(parcel: Parcel, evaluationTime: EpochSec): ChargeQuote;
}
