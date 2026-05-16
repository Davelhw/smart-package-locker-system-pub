import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { HealthResponseDto } from './dto/health-response.dto';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Check API health status' })
  @ApiOkResponse({
    description: 'Health status returned successfully.',
    type: HealthResponseDto,
  })
  getHealth(): { success: true; data: { status: 'ok' } } {
    return {
      success: true,
      data: {
        status: 'ok',
      },
    };
  }
}
