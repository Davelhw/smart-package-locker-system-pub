import { ApiProperty } from '@nestjs/swagger';

import { SizeCode } from '../../../domain/shared/size-code';

export class CreateAdminLockerRequestDto {
  @ApiProperty()
  lockerCode?: string;

  @ApiProperty({
    enum: SizeCode,
    enumName: 'SizeCode',
  })
  sizeCode?: string;
}
