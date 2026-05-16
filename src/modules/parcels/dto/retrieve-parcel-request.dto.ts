import { ApiProperty } from '@nestjs/swagger';

export class RetrieveParcelRequestDto {
  @ApiProperty()
  lockerId?: string;

  @ApiProperty()
  pickupCode?: string;
}
