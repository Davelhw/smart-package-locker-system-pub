import { ApiProperty } from '@nestjs/swagger';

import { LockerStatus } from '../../../domain/shared/locker-status';
import { ParcelStatus } from '../../../domain/shared/parcel-status';
import { ChargeBreakdownDto } from './charge-breakdown.dto';

export class RetrieveParcelDataDto {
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

  @ApiProperty({
    enum: LockerStatus,
    enumName: 'LockerStatus',
  })
  lockerStatus!: LockerStatus;

  @ApiProperty()
  pickupConfirmed!: boolean;

  @ApiProperty()
  storedAtEpochSec!: number;

  @ApiProperty()
  retrievedAtEpochSec!: number;

  @ApiProperty({
    type: ChargeBreakdownDto,
  })
  chargeBreakdown!: ChargeBreakdownDto;
}

export class RetrieveParcelResponseDto {
  @ApiProperty({
    type: Boolean,
    example: true,
  })
  success!: true;

  @ApiProperty({
    type: RetrieveParcelDataDto,
  })
  data!: RetrieveParcelDataDto;
}
