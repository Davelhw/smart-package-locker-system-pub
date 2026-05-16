import { Module } from '@nestjs/common';

import { CoreModule } from '../core/core.module';
import { StationController } from './station.controller';

@Module({
  imports: [CoreModule],
  controllers: [StationController],
})
export class StationModule {}
