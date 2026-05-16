import { Module } from '@nestjs/common';

import { CoreModule } from '../core/core.module';
import { ParcelsController } from './parcels.controller';

@Module({
  imports: [CoreModule],
  controllers: [ParcelsController],
})
export class ParcelsModule {}
