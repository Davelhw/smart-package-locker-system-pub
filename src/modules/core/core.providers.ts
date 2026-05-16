import { Provider } from '@nestjs/common';

import { TransactionManager } from '../../application/persistence/transaction-manager';
import { PricingEngine } from '../../application/pricing/pricing-engine';
import { LockerRepository } from '../../application/repositories/locker-repository';
import { ParcelRepository } from '../../application/repositories/parcel-repository';
import { RetrieveParcelValidationService } from '../../application/services/retrieve-parcel-validation.service';
import { LockerAllocationService } from '../../application/services/locker-allocation.service';
import { Clock } from '../../application/time/clock';
import { GetStationAvailabilityUseCase } from '../../application/use-cases/get-station-availability.use-case';
import { CreateAdminLockerUseCase } from '../../application/use-cases/create-admin-locker.use-case';
import { EditAdminLockerUseCase } from '../../application/use-cases/edit-admin-locker.use-case';
import { ListAdminLockersUseCase } from '../../application/use-cases/list-admin-lockers.use-case';
import { PreviewChargesUseCase } from '../../application/use-cases/preview-charges.use-case';
import { RetrieveParcelUseCase } from '../../application/use-cases/retrieve-parcel.use-case';
import { SetLockerDecommissionStateUseCase } from '../../application/use-cases/set-locker-decommission-state.use-case';
import { StoreParcelUseCase } from '../../application/use-cases/store-parcel.use-case';
import { PrismaTransactionManager } from '../../infrastructure/persistence/prisma/prisma-transaction-manager';
import { DefaultPricingEngine } from '../../infrastructure/pricing/default-pricing-engine';
import { PrismaLockerRepository } from '../../infrastructure/repositories/prisma/prisma-locker.repository';
import { PrismaParcelRepository } from '../../infrastructure/repositories/prisma/prisma-parcel.repository';
import { SystemClock } from '../../infrastructure/time/system-clock';
import {
  CLOCK,
  LOCKER_REPOSITORY,
  PARCEL_REPOSITORY,
  PRICING_ENGINE,
  TRANSACTION_MANAGER,
} from './core.tokens';

export const coreProviders: Provider[] = [
  {
    provide: LOCKER_REPOSITORY,
    useClass: PrismaLockerRepository,
  },
  {
    provide: PARCEL_REPOSITORY,
    useClass: PrismaParcelRepository,
  },
  {
    provide: CLOCK,
    useClass: SystemClock,
  },
  {
    provide: PRICING_ENGINE,
    useClass: DefaultPricingEngine,
  },
  {
    provide: TRANSACTION_MANAGER,
    useClass: PrismaTransactionManager,
  },
  {
    provide: LockerAllocationService,
    useFactory: () => new LockerAllocationService(),
  },
  {
    provide: RetrieveParcelValidationService,
    useFactory: (
      lockerRepository: LockerRepository,
      parcelRepository: ParcelRepository,
    ) =>
      new RetrieveParcelValidationService(lockerRepository, parcelRepository),
    inject: [LOCKER_REPOSITORY, PARCEL_REPOSITORY],
  },
  {
    provide: StoreParcelUseCase,
    useFactory: (
      lockerRepository: LockerRepository,
      parcelRepository: ParcelRepository,
      clock: Clock,
      lockerAllocationService: LockerAllocationService,
      transactionManager: TransactionManager,
    ) =>
      new StoreParcelUseCase(
        lockerRepository,
        parcelRepository,
        clock,
        lockerAllocationService,
        transactionManager,
      ),
    inject: [
      LOCKER_REPOSITORY,
      PARCEL_REPOSITORY,
      CLOCK,
      LockerAllocationService,
      TRANSACTION_MANAGER,
    ],
  },
  {
    provide: PreviewChargesUseCase,
    useFactory: (
      retrieveParcelValidationService: RetrieveParcelValidationService,
      pricingEngine: PricingEngine,
      clock: Clock,
    ) =>
      new PreviewChargesUseCase(
        retrieveParcelValidationService,
        pricingEngine,
        clock,
      ),
    inject: [RetrieveParcelValidationService, PRICING_ENGINE, CLOCK],
  },
  {
    provide: RetrieveParcelUseCase,
    useFactory: (
      retrieveParcelValidationService: RetrieveParcelValidationService,
      parcelRepository: ParcelRepository,
      lockerRepository: LockerRepository,
      pricingEngine: PricingEngine,
      clock: Clock,
      transactionManager: TransactionManager,
    ) =>
      new RetrieveParcelUseCase(
        retrieveParcelValidationService,
        parcelRepository,
        lockerRepository,
        pricingEngine,
        clock,
        transactionManager,
      ),
    inject: [
      RetrieveParcelValidationService,
      PARCEL_REPOSITORY,
      LOCKER_REPOSITORY,
      PRICING_ENGINE,
      CLOCK,
      TRANSACTION_MANAGER,
    ],
  },
  {
    provide: GetStationAvailabilityUseCase,
    useFactory: (lockerRepository: LockerRepository) =>
      new GetStationAvailabilityUseCase(lockerRepository),
    inject: [LOCKER_REPOSITORY],
  },
  {
    provide: CreateAdminLockerUseCase,
    useFactory: (
      lockerRepository: LockerRepository,
      transactionManager: TransactionManager,
    ) =>
      new CreateAdminLockerUseCase(lockerRepository, transactionManager),
    inject: [LOCKER_REPOSITORY, TRANSACTION_MANAGER],
  },
  {
    provide: ListAdminLockersUseCase,
    useFactory: (lockerRepository: LockerRepository) =>
      new ListAdminLockersUseCase(lockerRepository),
    inject: [LOCKER_REPOSITORY],
  },
  {
    provide: EditAdminLockerUseCase,
    useFactory: (
      lockerRepository: LockerRepository,
      transactionManager: TransactionManager,
    ) =>
      new EditAdminLockerUseCase(lockerRepository, transactionManager),
    inject: [LOCKER_REPOSITORY, TRANSACTION_MANAGER],
  },
  {
    provide: SetLockerDecommissionStateUseCase,
    useFactory: (
      lockerRepository: LockerRepository,
      transactionManager: TransactionManager,
    ) =>
      new SetLockerDecommissionStateUseCase(
        lockerRepository,
        transactionManager,
      ),
    inject: [LOCKER_REPOSITORY, TRANSACTION_MANAGER],
  },
];
