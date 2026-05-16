import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';

import { AppError } from '../../application/errors/app-error';
import { AppErrorCode } from '../../application/errors/app-error-code';
import { MockAdminJwtService } from './jwt.service';

type AuthenticatedRequest = Request & {
  admin?: {
    sub: string;
    username: string;
    iat: number;
    exp: number;
  };
};

@Injectable()
export class AdminJwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: MockAdminJwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorizationHeader = request.headers.authorization;

    if (!authorizationHeader) {
      throw new AppError(
        AppErrorCode.UNAUTHORIZED,
        'Admin authentication is required.',
      );
    }

    const [scheme, token] = authorizationHeader.trim().split(/\s+/, 2);

    if (scheme !== 'Bearer' || !token) {
      throw new AppError(
        AppErrorCode.UNAUTHORIZED,
        'Bearer token is required.',
      );
    }

    request.admin = this.jwtService.verify(token);

    return true;
  }
}
