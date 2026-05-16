import { Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';

import { AppError } from '../../application/errors/app-error';
import { AppErrorCode } from '../../application/errors/app-error-code';
import { MOCK_ADMIN_SUBJECT, MOCK_ADMIN_USERNAME } from './auth.constants';

type JwtHeader = {
  alg: 'HS256';
  typ: 'JWT';
};

type JwtPayload = {
  sub: string;
  username: string;
  iat: number;
  exp: number;
};

export type AdminJwtPayload = JwtPayload;

@Injectable()
export class MockAdminJwtService {
  readonly expiresInSec = this.parseExpiresInSec();

  private readonly secret = process.env.ADMIN_JWT_SECRET ?? 'smart-locker-admin-secret';

  sign(payload: { sub: string; username: string }): string {
    const nowEpochSec = Math.floor(Date.now() / 1000);
    const fullPayload: JwtPayload = {
      ...payload,
      iat: nowEpochSec,
      exp: nowEpochSec + this.expiresInSec,
    };

    const encodedHeader = this.encodeSegment({
      alg: 'HS256',
      typ: 'JWT',
    } satisfies JwtHeader);
    const encodedPayload = this.encodeSegment(fullPayload);
    const signature = this.signSegments(encodedHeader, encodedPayload);

    return `${encodedHeader}.${encodedPayload}.${signature}`;
  }

  verify(token: string): AdminJwtPayload {
    const segments = token.split('.');

    if (segments.length !== 3) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, 'Invalid admin token.');
    }

    const [encodedHeader, encodedPayload, signature] = segments;
    const expectedSignature = this.signSegments(encodedHeader, encodedPayload);

    if (!this.signaturesMatch(signature, expectedSignature)) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, 'Invalid admin token.');
    }

    const header = this.decodeSegment<JwtHeader>(encodedHeader);
    const payload = this.decodeSegment<JwtPayload>(encodedPayload);

    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      throw new AppError(AppErrorCode.UNAUTHORIZED, 'Invalid admin token.');
    }

    if (!this.isValidPayload(payload)) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, 'Invalid admin token.');
    }

    const nowEpochSec = Math.floor(Date.now() / 1000);

    if (payload.exp <= nowEpochSec) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, 'Admin token has expired.');
    }

    return payload;
  }

  private encodeSegment(value: object): string {
    return Buffer.from(JSON.stringify(value)).toString('base64url');
  }

  private parseExpiresInSec(): number {
    const parsedValue = Number.parseInt(process.env.ADMIN_JWT_EXPIRES_IN_SEC ?? '3600', 10);

    if (!Number.isInteger(parsedValue) || parsedValue <= 0) {
      throw new AppError(
        AppErrorCode.INTERNAL_ERROR,
        'ADMIN_JWT_EXPIRES_IN_SEC must be a positive integer.',
      );
    }

    return parsedValue;
  }

  private decodeSegment<T>(value: string): T {
    try {
      return JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as T;
    } catch {
      throw new AppError(AppErrorCode.UNAUTHORIZED, 'Invalid admin token.');
    }
  }

  private signSegments(header: string, payload: string): string {
    return createHmac('sha256', this.secret).update(`${header}.${payload}`).digest('base64url');
  }

  private isValidPayload(payload: JwtPayload): boolean {
    return (
      payload.sub === MOCK_ADMIN_SUBJECT &&
      payload.username === MOCK_ADMIN_USERNAME &&
      Number.isInteger(payload.iat) &&
      Number.isInteger(payload.exp) &&
      payload.iat > 0 &&
      payload.exp > payload.iat
    );
  }

  private signaturesMatch(signature: string, expectedSignature: string): boolean {
    const actualBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (actualBuffer.length !== expectedBuffer.length) {
      return false;
    }

    return timingSafeEqual(actualBuffer, expectedBuffer);
  }
}
