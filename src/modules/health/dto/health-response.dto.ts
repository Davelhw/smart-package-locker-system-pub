import { ApiProperty } from '@nestjs/swagger';

export class HealthDataDto {
  @ApiProperty({
    enum: ['ok'],
  })
  status!: 'ok';
}

export class HealthResponseDto {
  @ApiProperty({
    type: Boolean,
    example: true,
  })
  success!: true;

  @ApiProperty({
    type: HealthDataDto,
  })
  data!: HealthDataDto;
}
