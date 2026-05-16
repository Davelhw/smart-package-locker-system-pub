import { ApiProperty } from '@nestjs/swagger';

import { LockerStatus } from '../../../domain/shared/locker-status';
import { SizeCode } from '../../../domain/shared/size-code';

export class AdminLockerDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  lockerCode!: string;

  @ApiProperty({
    enum: SizeCode,
    enumName: 'SizeCode',
  })
  sizeCode!: SizeCode;

  @ApiProperty({
    enum: LockerStatus,
    enumName: 'LockerStatus',
  })
  status!: LockerStatus;

  @ApiProperty()
  isDecommissioned!: boolean;
}

export class AdminLockerListDataDto {
  @ApiProperty()
  stationId!: string;

  @ApiProperty({
    type: [AdminLockerDto],
  })
  lockers!: AdminLockerDto[];
}

export class AdminLockerListResponseDto {
  @ApiProperty({
    type: Boolean,
    example: true,
  })
  success!: true;

  @ApiProperty({
    type: AdminLockerListDataDto,
  })
  data!: AdminLockerListDataDto;
}

export class AdminLockerMutationDataDto {
  @ApiProperty()
  stationId!: string;

  @ApiProperty()
  lockerId!: string;

  @ApiProperty()
  lockerCode!: string;

  @ApiProperty({
    enum: LockerStatus,
    enumName: 'LockerStatus',
  })
  status!: LockerStatus;

  @ApiProperty()
  isDecommissioned!: boolean;
}

export class AdminLockerMutationResponseDto {
  @ApiProperty({
    type: Boolean,
    example: true,
  })
  success!: true;

  @ApiProperty({
    type: AdminLockerMutationDataDto,
  })
  data!: AdminLockerMutationDataDto;
}

export class AdminCreateLockerDataDto {
  @ApiProperty()
  stationId!: string;

  @ApiProperty()
  lockerId!: string;

  @ApiProperty()
  lockerCode!: string;

  @ApiProperty({
    enum: SizeCode,
    enumName: 'SizeCode',
  })
  sizeCode!: SizeCode;

  @ApiProperty({
    enum: LockerStatus,
    enumName: 'LockerStatus',
  })
  status!: LockerStatus;

  @ApiProperty()
  isDecommissioned!: boolean;
}

export class AdminCreateLockerResponseDto {
  @ApiProperty({
    type: Boolean,
    example: true,
  })
  success!: true;

  @ApiProperty({
    type: AdminCreateLockerDataDto,
  })
  data!: AdminCreateLockerDataDto;
}
