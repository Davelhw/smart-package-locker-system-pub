import { Controller, Get, Headers, HttpStatus, Res } from '@nestjs/common';
import { ApiHeader, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';

import { GetStationAvailabilityUseCase } from '../../application/use-cases/get-station-availability.use-case';
import { successResponse } from '../common/http-response';
import { resolveStationContext } from '../common/station-context';
import { StationAvailabilityResponseDto } from './dto/station-availability-response.dto';

@ApiTags('Station')
@ApiHeader({
  name: 'x-terminal-id',
  required: false,
  description: 'Terminal identifier for the active station context.',
})
@Controller('station')
export class StationController {
  constructor(
    private readonly getStationAvailabilityUseCase: GetStationAvailabilityUseCase,
  ) {}

  @Get('availability')
  @ApiOperation({ summary: 'Get current locker availability for the station' })
  @ApiOkResponse({
    description:
      'Station availability summary returned with AVAILABLE and OCCUPIED counts for SMALL, MEDIUM, and LARGE lockers.',
    type: StationAvailabilityResponseDto,
  })
  async getAvailability(
    @Headers('x-terminal-id') terminalId: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const result = await this.getStationAvailabilityUseCase.execute(
      resolveStationContext(terminalId),
    );

    response.status(HttpStatus.OK).json(successResponse(result));
  }
}
