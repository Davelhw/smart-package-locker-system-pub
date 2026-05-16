import { Body, Controller, HttpStatus, Post, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Response } from 'express';

import { AppError } from '../../application/errors/app-error';
import { AppErrorCode } from '../../application/errors/app-error-code';
import { ApiErrorResponseDto } from '../common/dto/api-error-response.dto';
import { successResponse } from '../common/http-response';
import { AdminAuthService } from './admin-auth.service';
import { LoginRequestDto } from './dto/login-request.dto';
import { LoginResponseDto } from './dto/login-response.dto';

@ApiTags('Admin')
@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  @Post('login')
  @ApiOperation({
    summary:
      'Get a mocked admin JWT for admin-only demonstration endpoints',
  })
  @ApiOkResponse({
    description:
      'JWT access token returned for the mocked admin account used by admin-only endpoints.',
    type: LoginResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'The request body is missing username or password.',
    type: ApiErrorResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'The supplied admin credential is invalid.',
    type: ApiErrorResponseDto,
  })
  login(
    @Body() body: LoginRequestDto,
    @Res() response: Response,
  ): void {
    if (!body || typeof body.username !== 'string' || body.username.length === 0) {
      throw new AppError(
        AppErrorCode.INVALID_REQUEST,
        'username is required.',
      );
    }

    if (!body || typeof body.password !== 'string' || body.password.length === 0) {
      throw new AppError(
        AppErrorCode.INVALID_REQUEST,
        'password is required.',
      );
    }

    response.status(HttpStatus.OK).json(
      successResponse(
        this.adminAuthService.login(body.username, body.password),
      ),
    );
  }
}
