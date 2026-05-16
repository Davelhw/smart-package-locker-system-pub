import { Clock } from '../../application/time/clock';
import { EpochSec } from '../../domain/shared/type-aliases';

export class SystemClock implements Clock {
  nowEpochSec(): EpochSec {
    return BigInt(Math.floor(Date.now() / 1000));
  }
}
