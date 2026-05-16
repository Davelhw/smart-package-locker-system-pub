import { ApiProperty } from '@nestjs/swagger';

export class LoginResponseDataDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty({
    example: 'Bearer',
  })
  tokenType!: 'Bearer';

  @ApiProperty({
    example: 3600,
  })
  expiresInSec!: number;

  @ApiProperty({
    example: 'admin',
  })
  username!: string;
}

export class LoginResponseDto {
  @ApiProperty({
    type: Boolean,
    example: true,
  })
  success!: true;

  @ApiProperty({
    type: LoginResponseDataDto,
  })
  data!: LoginResponseDataDto;
}
