import { StationContext } from '../../application/station/station-context';

const DEFAULT_STATION_ID = 'station-a';

export function resolveStationContext(terminalId?: string): StationContext {
  if (terminalId) {
    return {
      stationId: DEFAULT_STATION_ID,
      terminalId,
    };
  }

  return {
    stationId: DEFAULT_STATION_ID,
  };
}
