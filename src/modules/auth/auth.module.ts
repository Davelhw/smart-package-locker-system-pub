import { Module } from '@nestjs/common';

import { AdminAuthController } from './auth.controller';
import { AdminAuthService } from './admin-auth.service';
import { AdminJwtAuthGuard } from './jwt-auth.guard';
import { MockAdminJwtService } from './jwt.service';

@Module({
  controllers: [AdminAuthController],
  providers: [AdminAuthService, MockAdminJwtService, AdminJwtAuthGuard],
  exports: [MockAdminJwtService, AdminJwtAuthGuard],
})
export class AdminAuthModule {}
