import { Module } from '@nestjs/common';

import { GetStationAvailabilityUseCase } from '../../application/use-cases/get-station-availability.use-case';
import { CreateAdminLockerUseCase } from '../../application/use-cases/create-admin-locker.use-case';
import { EditAdminLockerUseCase } from '../../application/use-cases/edit-admin-locker.use-case';
import { ListAdminLockersUseCase } from '../../application/use-cases/list-admin-lockers.use-case';
import { PreviewChargesUseCase } from '../../application/use-cases/preview-charges.use-case';
import { RetrieveParcelUseCase } from '../../application/use-cases/retrieve-parcel.use-case';
import { SetLockerDecommissionStateUseCase } from '../../application/use-cases/set-locker-decommission-state.use-case';
import { StoreParcelUseCase } from '../../application/use-cases/store-parcel.use-case';
import { PrismaModule } from '../../infrastructure/persistence/prisma/prisma.module';
import { coreProviders } from './core.providers';

@Module({
  imports: [PrismaModule],
  providers: [...coreProviders],
  exports: [
    StoreParcelUseCase,
    PreviewChargesUseCase,
    RetrieveParcelUseCase,
    GetStationAvailabilityUseCase,
    CreateAdminLockerUseCase,
    EditAdminLockerUseCase,
    ListAdminLockersUseCase,
    SetLockerDecommissionStateUseCase,
  ],
})
export class CoreModule {}
