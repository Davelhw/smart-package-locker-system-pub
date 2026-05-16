import { ApiProperty } from '@nestjs/swagger';

export class PreviewChargesRequestDto {
  @ApiProperty()
  lockerId?: string;

  @ApiProperty()
  pickupCode?: string;
}
