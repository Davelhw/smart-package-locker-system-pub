import { StationId } from '../../domain/shared/type-aliases';

export interface StationContext {
  stationId: StationId;
  terminalId?: string;
}
