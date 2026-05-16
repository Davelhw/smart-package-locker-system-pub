import { ApiProperty } from '@nestjs/swagger';

import { LockerStatus } from '../../../domain/shared/locker-status';
import { ParcelStatus } from '../../../domain/shared/parcel-status';
import { SizeCode } from '../../../domain/shared/size-code';

export class StoreParcelDataDto {
  @ApiProperty()
  parcelId!: string;

  @ApiProperty()
  lockerId!: string;

  @ApiProperty()
  stationId!: string;

  @ApiProperty({
    enum: SizeCode,
    enumName: 'SizeCode',
  })
  parcelSize!: SizeCode;

  @ApiProperty()
  pickupCode!: string;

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
  storedAtEpochSec!: number;
}

export class StoreParcelResponseDto {
  @ApiProperty({
    type: Boolean,
    example: true,
  })
  success!: true;

  @ApiProperty({
    type: StoreParcelDataDto,
  })
  data!: StoreParcelDataDto;
}
