import { HttpStatus } from '@nestjs/common';
import { Response } from 'express';

import { AppError } from '../../application/errors/app-error';
import { AppErrorCode } from '../../application/errors/app-error-code';

export const APP_ERROR_STATUS_MAP: Record<AppErrorCode, number> = {
  [AppErrorCode.UNAUTHORIZED]: HttpStatus.UNAUTHORIZED,
  [AppErrorCode.INVALID_REQUEST]: HttpStatus.BAD_REQUEST,
  [AppErrorCode.UNSUPPORTED_PARCEL_SIZE]: HttpStatus.BAD_REQUEST,
  [AppErrorCode.NO_SUITABLE_LOCKER_AVAILABLE]: HttpStatus.CONFLICT,
  [AppErrorCode.INVALID_LOCKER_ID]: HttpStatus.NOT_FOUND,
  [AppErrorCode.LOCKER_CODE_ALREADY_EXISTS]: HttpStatus.CONFLICT,
  [AppErrorCode.INVALID_PICKUP_CODE]: HttpStatus.BAD_REQUEST,
  [AppErrorCode.LOCKER_PICKUP_CODE_MISMATCH]: HttpStatus.BAD_REQUEST,
  [AppErrorCode.LOCKER_DECOMMISSION_REQUIRES_AVAILABLE]: HttpStatus.CONFLICT,
  [AppErrorCode.PARCEL_ALREADY_COLLECTED]: HttpStatus.CONFLICT,
  [AppErrorCode.PARCEL_NOT_FOUND]: HttpStatus.NOT_FOUND,
  [AppErrorCode.INTERNAL_ERROR]: HttpStatus.INTERNAL_SERVER_ERROR,
  [AppErrorCode.STATION_CONTEXT_MISSING]: HttpStatus.BAD_REQUEST,
};

export type ApiErrorBody = {
  success: false;
  error: {
    code: AppErrorCode;
    message: string;
  };
};

export function successResponse<T>(data: T): { success: true; data: T } {
  return {
    success: true,
    data,
  };
}

export function resolveErrorStatus(error: unknown): number {
  if (error instanceof AppError) {
    return APP_ERROR_STATUS_MAP[error.code];
  }

  return HttpStatus.INTERNAL_SERVER_ERROR;
}

export function buildErrorResponseBody(error: unknown): ApiErrorBody {
  if (error instanceof AppError) {
    return {
      success: false,
      error: {
        code: error.code,
        message: error.message,
      },
    };
  }

  return {
    success: false,
    error: {
      code: AppErrorCode.INTERNAL_ERROR,
      message: 'Internal server error.',
    },
  };
}

export function writeErrorResponse(response: Response, error: unknown): void {
  response.status(resolveErrorStatus(error)).json(buildErrorResponseBody(error));
}
