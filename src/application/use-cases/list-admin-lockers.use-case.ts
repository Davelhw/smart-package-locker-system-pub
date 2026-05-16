import { AppError } from '../errors/app-error';
import { AppErrorCode } from '../errors/app-error-code';
import { LockerRepository } from '../repositories/locker-repository';
import { StationContext } from '../station/station-context';
import { Locker } from '../../domain/lockers/locker';
import { StationId } from '../../domain/shared/type-aliases';

export interface ListAdminLockersResult {
  stationId: StationId;
  lockers: Locker[];
}

export class ListAdminLockersUseCase {
  constructor(private readonly lockerRepository: LockerRepository) {}

  async execute(stationContext: StationContext): Promise<ListAdminLockersResult> {
    if (!stationContext.stationId) {
      throw new AppError(
        AppErrorCode.STATION_CONTEXT_MISSING,
        'Station context is required.',
      );
    }

    const lockers = await this.lockerRepository.listByStation(
      stationContext.stationId,
    );

    return {
      stationId: stationContext.stationId,
      lockers,
    };
  }
}
