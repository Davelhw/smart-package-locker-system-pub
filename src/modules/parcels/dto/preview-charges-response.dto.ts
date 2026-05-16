import { ApiProperty } from '@nestjs/swagger';

import { ParcelStatus } from '../../../domain/shared/parcel-status';
import { ChargeBreakdownDto } from './charge-breakdown.dto';

export class PreviewChargesDataDto {
  @ApiProperty()
  parcelId!: string;

  @ApiProperty()
  lockerId!: string;

  @ApiProperty()
  stationId!: string;

  @ApiProperty({
    enum: ParcelStatus,
    enumName: 'ParcelStatus',
  })
  parcelStatus!: ParcelStatus;

  @ApiProperty()
  storedAtEpochSec!: number;

  @ApiProperty()
  previewedAtEpochSec!: number;

  @ApiProperty({
    type: ChargeBreakdownDto,
  })
  chargeBreakdown!: ChargeBreakdownDto;
}

export class PreviewChargesResponseDto {
  @ApiProperty({
    type: Boolean,
    example: true,
  })
  success!: true;

  @ApiProperty({
    type: PreviewChargesDataDto,
  })
  data!: PreviewChargesDataDto;
}
