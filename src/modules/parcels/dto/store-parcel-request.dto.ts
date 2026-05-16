import { ApiProperty } from '@nestjs/swagger';

import { SizeCode } from '../../../domain/shared/size-code';

export class StoreParcelRequestDto {
  @ApiProperty({
    enum: SizeCode,
    enumName: 'SizeCode',
  })
  parcelSize?: string;
}
