import { ApiProperty } from '@nestjs/swagger';

import { AppErrorCode } from '../../../application/errors/app-error-code';

export class ApiErrorDto {
  @ApiProperty({
    enum: AppErrorCode,
    enumName: 'AppErrorCode',
  })
  code!: AppErrorCode;

  @ApiProperty()
  message!: string;
}

export class ApiErrorResponseDto {
  @ApiProperty({
    type: Boolean,
    example: false,
  })
  success!: false;

  @ApiProperty({
    type: ApiErrorDto,
  })
  error!: ApiErrorDto;
}
