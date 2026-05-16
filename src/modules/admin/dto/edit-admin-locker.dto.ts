import { ApiPropertyOptional } from '@nestjs/swagger';

import { SizeCode } from '../../../domain/shared/size-code';

export class EditAdminLockerRequestDto {
  @ApiPropertyOptional()
  lockerCode?: string;

  @ApiPropertyOptional({
    enum: SizeCode,
    enumName: 'SizeCode',
  })
  sizeCode?: string;
}
