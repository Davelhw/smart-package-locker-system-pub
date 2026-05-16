import { ApiProperty } from '@nestjs/swagger';

export class ChargeBreakdownDto {
  @ApiProperty()
  durationSeconds!: number;

  @ApiProperty()
  totalAmount!: number;

  @ApiProperty({
    enum: ['MYR'],
  })
  currency!: 'MYR';

  @ApiProperty({
    enum: ['DEFAULT_POLICY'],
  })
  policyCode!: 'DEFAULT_POLICY';
}
