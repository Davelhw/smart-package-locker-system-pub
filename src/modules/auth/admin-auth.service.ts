import { Injectable } from '@nestjs/common';

import { AppError } from '../../application/errors/app-error';
import { AppErrorCode } from '../../application/errors/app-error-code';
import { MOCK_ADMIN_SUBJECT, MOCK_ADMIN_USERNAME } from './auth.constants';
import { MockAdminJwtService } from './jwt.service';

export interface AdminLoginResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresInSec: number;
  username: string;
}

@Injectable()
export class AdminAuthService {
  private static readonly USERNAME = MOCK_ADMIN_USERNAME;
  private static readonly PASSWORD = 'P@ssw0rd123';

  constructor(private readonly jwtService: MockAdminJwtService) {}

  login(username: string, password: string): AdminLoginResult {
    if (
      username !== AdminAuthService.USERNAME ||
      password !== AdminAuthService.PASSWORD
    ) {
      throw new AppError(
        AppErrorCode.UNAUTHORIZED,
        'Invalid admin credentials.',
      );
    }

    return {
      accessToken: this.jwtService.sign({
        sub: MOCK_ADMIN_SUBJECT,
        username: AdminAuthService.USERNAME,
      }),
      tokenType: 'Bearer',
      expiresInSec: this.jwtService.expiresInSec,
      username: AdminAuthService.USERNAME,
    };
  }
}
