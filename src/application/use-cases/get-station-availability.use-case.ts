import { LockerRepository } from '../repositories/locker-repository';
import { StationContext } from '../station/station-context';
import { AppError } from '../errors/app-error';
import { AppErrorCode } from '../errors/app-error-code';
import { LockerStatus } from '../../domain/shared/locker-status';
import { SizeCode } from '../../domain/shared/size-code';
import { StationId } from '../../domain/shared/type-aliases';

export interface SizeAvailabilitySummary {
  available: number;
  occupied: number;
}

export interface StationAvailabilitySummary {
  [SizeCode.SMALL]: SizeAvailabilitySummary;
  [SizeCode.MEDIUM]: SizeAvailabilitySummary;
  [SizeCode.LARGE]: SizeAvailabilitySummary;
}

export interface StationAvailabilityTotals {
  available: number;
  occupied: number;
}

export interface GetStationAvailabilityResult {
  stationId: StationId;
  summary: StationAvailabilitySummary;
  totals: StationAvailabilityTotals;
}

export class GetStationAvailabilityUseCase {
  constructor(private readonly lockerRepository: LockerRepository) {}

  async execute(
    stationContext: StationContext,
  ): Promise<GetStationAvailabilityResult> {
    if (!stationContext.stationId) {
      throw new AppError(
        AppErrorCode.STATION_CONTEXT_MISSING,
        'Station context is required.',
      );
    }

    const lockers = await this.lockerRepository.listByStation(
      stationContext.stationId,
    );
    const activeLockers = lockers.filter((locker) => !locker.isDecommissioned);
    const summary = Object.values(SizeCode).reduce<StationAvailabilitySummary>(
      (result, sizeCode) => {
        const sizeLockers = activeLockers.filter(
          (locker) => locker.sizeCode === sizeCode,
        );
        const available = sizeLockers.filter(
          (locker) => locker.status === LockerStatus.AVAILABLE,
        ).length;
        const occupied = sizeLockers.filter(
          (locker) => locker.status === LockerStatus.OCCUPIED,
        ).length;

        result[sizeCode] = {
          available,
          occupied,
        };

        return result;
      },
      {
        [SizeCode.SMALL]: { available: 0, occupied: 0 },
        [SizeCode.MEDIUM]: { available: 0, occupied: 0 },
        [SizeCode.LARGE]: { available: 0, occupied: 0 },
      },
    );

    const totals = {
      available: activeLockers.filter(
        (locker) => locker.status === LockerStatus.AVAILABLE,
      ).length,
      occupied: activeLockers.filter(
        (locker) => locker.status === LockerStatus.OCCUPIED,
      ).length,
    };

    return {
      stationId: stationContext.stationId,
      summary,
      totals,
    };
  }
}
