import { ApiProperty } from '@nestjs/swagger';

export class LoginRequestDto {
  @ApiProperty({
    example: 'admin',
  })
  username!: string;

  @ApiProperty({
    example: 'P@ssw0rd123',
  })
  password!: string;
}
