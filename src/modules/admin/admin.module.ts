import { Module } from '@nestjs/common';

import { AdminAuthModule } from '../auth/auth.module';
import { CoreModule } from '../core/core.module';
import { AdminLockersController } from './admin-lockers.controller';

@Module({
  imports: [CoreModule, AdminAuthModule],
  controllers: [AdminLockersController],
})
export class AdminModule {}
