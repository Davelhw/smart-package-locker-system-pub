import { Module } from '@nestjs/common';

import { ApiExceptionFilter } from './modules/common/filters/api-exception.filter';
import { AdminModule } from './modules/admin/admin.module';
import { AdminAuthModule } from './modules/auth/auth.module';
import { HttpLoggingInterceptor } from './modules/common/interceptors/http-logging.interceptor';
import { HealthModule } from './modules/health/health.module';
import { LoggingModule } from './modules/logging/logging.module';
import { ParcelsModule } from './modules/parcels/parcels.module';
import { StationModule } from './modules/station/station.module';

@Module({
  imports: [
    LoggingModule,
    HealthModule,
    AdminAuthModule,
    ParcelsModule,
    StationModule,
    AdminModule,
  ],
  providers: [ApiExceptionFilter, HttpLoggingInterceptor],
})
export class AppModule {}
