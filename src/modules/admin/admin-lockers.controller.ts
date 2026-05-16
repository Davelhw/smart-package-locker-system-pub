import {
  Body,
  Controller,
  Get,
  Headers,
  HttpStatus,
  Param,
  Patch,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
  ApiConflictResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { Response } from 'express';

import { CreateAdminLockerUseCase } from '../../application/use-cases/create-admin-locker.use-case';
import { EditAdminLockerUseCase } from '../../application/use-cases/edit-admin-locker.use-case';
import { ListAdminLockersUseCase } from '../../application/use-cases/list-admin-lockers.use-case';
import { SetLockerDecommissionStateUseCase } from '../../application/use-cases/set-locker-decommission-state.use-case';
import { AppError } from '../../application/errors/app-error';
import { AppErrorCode } from '../../application/errors/app-error-code';
import { SizeCode } from '../../domain/shared/size-code';
import { MOCK_ADMIN_BEARER_AUTH_SCHEME } from '../auth/auth.constants';
import { AdminJwtAuthGuard } from '../auth/jwt-auth.guard';
import { ApiErrorResponseDto } from '../common/dto/api-error-response.dto';
import { successResponse } from '../common/http-response';
import { resolveStationContext } from '../common/station-context';
import {
  AdminCreateLockerResponseDto,
  AdminLockerListResponseDto,
  AdminLockerMutationResponseDto,
} from './dto/admin-locker-response.dto';
import { CreateAdminLockerRequestDto } from './dto/create-admin-locker.dto';
import { EditAdminLockerRequestDto } from './dto/edit-admin-locker.dto';

@ApiTags('Admin')
@ApiBearerAuth(MOCK_ADMIN_BEARER_AUTH_SCHEME)
@ApiHeader({
  name: 'x-terminal-id',
  required: false,
  description: 'Terminal identifier for the active station context.',
})
@ApiUnauthorizedResponse({
  description: 'A valid admin bearer token is required.',
  type: ApiErrorResponseDto,
})
@UseGuards(AdminJwtAuthGuard)
@Controller('admin/lockers')
export class AdminLockersController {
  constructor(
    private readonly createAdminLockerUseCase: CreateAdminLockerUseCase,
    private readonly editAdminLockerUseCase: EditAdminLockerUseCase,
    private readonly listAdminLockersUseCase: ListAdminLockersUseCase,
    private readonly setLockerDecommissionStateUseCase: SetLockerDecommissionStateUseCase,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a locker for the current station admin view' })
  @ApiCreatedResponse({
    description: 'Locker created successfully for the current station.',
    type: AdminCreateLockerResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'The request is invalid or the locker size is not one of SMALL, MEDIUM, or LARGE.',
    type: ApiErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'Locker code already exists.',
    type: ApiErrorResponseDto,
  })
  async createLocker(
    @Body() body: CreateAdminLockerRequestDto,
    @Headers('x-terminal-id') terminalId: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const request: { lockerCode: string; sizeCode: SizeCode } =
      this.parseCreateLockerRequest(body);

    response.status(HttpStatus.CREATED).json(
      successResponse(
        await this.createAdminLockerUseCase.execute({
          stationContext: resolveStationContext(terminalId),
          lockerCode: request.lockerCode,
          sizeCode: request.sizeCode,
        }),
      ),
    );
  }

  @Get()
  @ApiOperation({ summary: 'List lockers for the current station admin view' })
  @ApiOkResponse({
    description:
      'Locker list returned with locker status and decommission state for the current station.',
    type: AdminLockerListResponseDto,
  })
  async listLockers(
    @Headers('x-terminal-id') terminalId: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const result = await this.listAdminLockersUseCase.execute(
      resolveStationContext(terminalId),
    );

    response.status(HttpStatus.OK).json(successResponse(result));
  }

  @Patch(':lockerId')
  @ApiOperation({ summary: 'Edit a locker for the current station admin view' })
  @ApiParam({
    name: 'lockerId',
    description: 'Locker identifier within the current station.',
  })
  @ApiOkResponse({
    description: 'Locker updated successfully for the current station.',
    type: AdminCreateLockerResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'The request is invalid or the locker size is not one of SMALL, MEDIUM, or LARGE.',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'The locker does not exist in this station.',
    type: ApiErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'Locker code already exists.',
    type: ApiErrorResponseDto,
  })
  async editLocker(
    @Param('lockerId') lockerId: string,
    @Body() body: EditAdminLockerRequestDto,
    @Headers('x-terminal-id') terminalId: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const request = this.parseEditLockerRequest(body);

    response.status(HttpStatus.OK).json(
      successResponse(
        await this.editAdminLockerUseCase.execute({
          stationContext: resolveStationContext(terminalId),
          lockerId: this.parseLockerId(lockerId),
          lockerCode: request.lockerCode,
          sizeCode: request.sizeCode,
        }),
      ),
    );
  }

  @Patch(':lockerId/decommission')
  @ApiOperation({
    summary: 'Decommission an AVAILABLE locker so it is excluded from assignment',
  })
  @ApiParam({
    name: 'lockerId',
    description: 'Locker identifier within the current station.',
  })
  @ApiOkResponse({
    description: 'Locker decommission state updated successfully.',
    type: AdminLockerMutationResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'The locker does not exist in this station.',
    type: ApiErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'Only AVAILABLE lockers can be decommissioned.',
    type: ApiErrorResponseDto,
  })
  async decommissionLocker(
    @Param('lockerId') lockerId: string,
    @Headers('x-terminal-id') terminalId: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    response.status(HttpStatus.OK).json(
      successResponse(
        await this.setLockerDecommissionStateUseCase.execute({
          stationContext: resolveStationContext(terminalId),
          lockerId: this.parseLockerId(lockerId),
          isDecommissioned: true,
        }),
      ),
    );
  }

  @Patch(':lockerId/recommission')
  @ApiOperation({
    summary: 'Recommission a locker so it can participate in assignment again',
  })
  @ApiParam({
    name: 'lockerId',
    description: 'Locker identifier within the current station.',
  })
  @ApiOkResponse({
    description: 'Locker decommission state updated successfully.',
    type: AdminLockerMutationResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'The locker does not exist in this station.',
    type: ApiErrorResponseDto,
  })
  async recommissionLocker(
    @Param('lockerId') lockerId: string,
    @Headers('x-terminal-id') terminalId: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    response.status(HttpStatus.OK).json(
      successResponse(
        await this.setLockerDecommissionStateUseCase.execute({
          stationContext: resolveStationContext(terminalId),
          lockerId: this.parseLockerId(lockerId),
          isDecommissioned: false,
        }),
      ),
    );
  }

  private parseLockerId(lockerId: string): string {
    if (!lockerId) {
      throw new AppError(
        AppErrorCode.INVALID_REQUEST,
        'lockerId is required.',
      );
    }

    return lockerId;
  }

  private parseCreateLockerRequest(
    body: CreateAdminLockerRequestDto,
  ): { lockerCode: string; sizeCode: SizeCode } {
    if (
      !body ||
      typeof body.lockerCode !== 'string' ||
      body.lockerCode.trim().length === 0
    ) {
      throw new AppError(
        AppErrorCode.INVALID_REQUEST,
        'lockerCode is required.',
      );
    }

    if (
      !body ||
      typeof body.sizeCode !== 'string' ||
      body.sizeCode.length === 0
    ) {
      throw new AppError(
        AppErrorCode.INVALID_REQUEST,
        'sizeCode is required.',
      );
    }

    return {
      lockerCode: body.lockerCode.trim(),
      sizeCode: body.sizeCode as SizeCode,
    };
  }

  private parseEditLockerRequest(
    body: EditAdminLockerRequestDto,
  ): { lockerCode?: string; sizeCode?: string } {
    if (!body || (body.lockerCode === undefined && body.sizeCode === undefined)) {
      throw new AppError(
        AppErrorCode.INVALID_REQUEST,
        'At least one editable locker field is required.',
      );
    }

    if (
      body.lockerCode !== undefined &&
      (typeof body.lockerCode !== 'string' || body.lockerCode.trim().length === 0)
    ) {
      throw new AppError(
        AppErrorCode.INVALID_REQUEST,
        'lockerCode must be a non-empty string when provided.',
      );
    }

    if (
      body.sizeCode !== undefined &&
      (typeof body.sizeCode !== 'string' || body.sizeCode.length === 0)
    ) {
      throw new AppError(
        AppErrorCode.INVALID_REQUEST,
        'sizeCode must be a non-empty string when provided.',
      );
    }

    return {
      lockerCode: body.lockerCode?.trim(),
      sizeCode: body.sizeCode,
    };
  }
}
