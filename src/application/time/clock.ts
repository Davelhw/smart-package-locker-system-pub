import { EpochSec } from '../../domain/shared/type-aliases';

export interface Clock {
  nowEpochSec(): EpochSec;
}
