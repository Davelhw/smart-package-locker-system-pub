import {
  Body,
  Controller,
  Headers,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Response } from 'express';

import { AppError } from '../../application/errors/app-error';
import { AppErrorCode } from '../../application/errors/app-error-code';
import { PreviewChargesUseCase } from '../../application/use-cases/preview-charges.use-case';
import { RetrieveParcelUseCase } from '../../application/use-cases/retrieve-parcel.use-case';
import { StoreParcelUseCase } from '../../application/use-cases/store-parcel.use-case';
import { LockerStatus } from '../../domain/shared/locker-status';
import { SizeCode } from '../../domain/shared/size-code';
import { ApiErrorResponseDto } from '../common/dto/api-error-response.dto';
import { successResponse } from '../common/http-response';
import { resolveStationContext } from '../common/station-context';
import { PreviewChargesResponseDto } from './dto/preview-charges-response.dto';
import { PreviewChargesRequestDto } from './dto/preview-charges-request.dto';
import { RetrieveParcelResponseDto } from './dto/retrieve-parcel-response.dto';
import { RetrieveParcelRequestDto } from './dto/retrieve-parcel-request.dto';
import { StoreParcelRequestDto } from './dto/store-parcel-request.dto';
import { StoreParcelResponseDto } from './dto/store-parcel-response.dto';

@ApiTags('Parcels')
@ApiHeader({
  name: 'x-terminal-id',
  required: false,
  description: 'Terminal identifier for the active station context.',
})
@Controller('parcels')
export class ParcelsController {
  constructor(
    private readonly storeParcelUseCase: StoreParcelUseCase,
    private readonly previewChargesUseCase: PreviewChargesUseCase,
    private readonly retrieveParcelUseCase: RetrieveParcelUseCase,
  ) {}

  @Post('store')
  @ApiOperation({ summary: 'Store a parcel in the smallest suitable locker' })
  @ApiCreatedResponse({
    description:
      'Parcel stored successfully with STORED parcel status and OCCUPIED locker status.',
    type: StoreParcelResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'The request is invalid or the parcel size is not one of SMALL, MEDIUM, or LARGE.',
    type: ApiErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'No suitable locker is available for the requested parcel size.',
    type: ApiErrorResponseDto,
  })
  async storeParcel(
    @Body() body: StoreParcelRequestDto,
    @Headers('x-terminal-id') terminalId: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const parcelSize = this.parseParcelSize(body);
    const stationContext = resolveStationContext(terminalId);
    const result = await this.storeParcelUseCase.execute({
      stationContext,
      parcelSize,
    });

    response.status(HttpStatus.CREATED).json(
      successResponse({
        parcelId: result.parcelId,
        lockerId: result.lockerId,
        stationId: stationContext.stationId,
        parcelSize,
        pickupCode: result.pickupCode,
        parcelStatus: result.parcelStatus,
        lockerStatus: LockerStatus.OCCUPIED,
        storedAtEpochSec: Number(result.storedAtEpochSec),
      }),
    );
  }

  @Post('retrieval/charges-preview')
  @ApiOperation({ summary: 'Preview retrieval charges for a stored parcel' })
  @ApiOkResponse({
    description:
      'Charge preview returned for a parcel that is still in STORED status.',
    type: PreviewChargesResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'The request is invalid, the pickup code is invalid, or the pickup code does not match the locker.',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'The locker does not exist in this station.',
    type: ApiErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'The parcel has already been COLLECTED.',
    type: ApiErrorResponseDto,
  })
  async previewCharges(
    @Body() body: PreviewChargesRequestDto,
    @Headers('x-terminal-id') terminalId: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const request = this.parseRetrievalRequest(body);
    const result = await this.previewChargesUseCase.execute({
      stationContext: resolveStationContext(terminalId),
      lockerId: request.lockerId,
      pickupCode: request.pickupCode,
    });

    response.status(HttpStatus.OK).json(
      successResponse({
        parcelId: result.parcelId,
        lockerId: result.lockerId,
        stationId: result.stationId,
        parcelStatus: result.parcelStatus,
        storedAtEpochSec: Number(result.storedAtEpochSec),
        previewedAtEpochSec: Number(result.previewedAtEpochSec),
        chargeBreakdown: result.chargeBreakdown,
      }),
    );
  }

  @Post('retrieve')
  @ApiOperation({ summary: 'Retrieve a stored parcel from its locker' })
  @ApiOkResponse({
    description:
      'Parcel retrieved successfully with COLLECTED parcel status and AVAILABLE locker status.',
    type: RetrieveParcelResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'The request is invalid, the pickup code is invalid, or the pickup code does not match the locker.',
    type: ApiErrorResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'The locker does not exist in this station.',
    type: ApiErrorResponseDto,
  })
  @ApiConflictResponse({
    description: 'The parcel has already been COLLECTED.',
    type: ApiErrorResponseDto,
  })
  async retrieveParcel(
    @Body() body: RetrieveParcelRequestDto,
    @Headers('x-terminal-id') terminalId: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const request = this.parseRetrievalRequest(body);
    const result = await this.retrieveParcelUseCase.execute({
      stationContext: resolveStationContext(terminalId),
      lockerId: request.lockerId,
      pickupCode: request.pickupCode,
    });

    response.status(HttpStatus.OK).json(
      successResponse({
        parcelId: result.parcelId,
        lockerId: result.lockerId,
        stationId: result.stationId,
        parcelStatus: result.parcelStatus,
        lockerStatus: result.lockerStatus,
        pickupConfirmed: result.pickupConfirmed,
        storedAtEpochSec: Number(result.storedAtEpochSec),
        retrievedAtEpochSec: Number(result.retrievedAtEpochSec),
        chargeBreakdown: result.chargeBreakdown,
      }),
    );
  }

  private parseParcelSize(body: StoreParcelRequestDto): SizeCode {
    if (!body || typeof body.parcelSize !== 'string' || body.parcelSize.length === 0) {
      throw new AppError(
        AppErrorCode.INVALID_REQUEST,
        'parcelSize is required.',
      );
    }

    return body.parcelSize as SizeCode;
  }

  private parseRetrievalRequest(
    body: PreviewChargesRequestDto | RetrieveParcelRequestDto,
  ): { lockerId: string; pickupCode: string } {
    if (!body || typeof body.lockerId !== 'string' || body.lockerId.length === 0) {
      throw new AppError(
        AppErrorCode.INVALID_REQUEST,
        'lockerId is required.',
      );
    }

    if (
      !body ||
      typeof body.pickupCode !== 'string' ||
      body.pickupCode.length === 0
    ) {
      throw new AppError(
        AppErrorCode.INVALID_REQUEST,
        'pickupCode is required.',
      );
    }

    return {
      lockerId: body.lockerId,
      pickupCode: body.pickupCode,
    };
  }
}
