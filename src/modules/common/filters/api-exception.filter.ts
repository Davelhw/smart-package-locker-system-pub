import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  Injectable,
} from '@nestjs/common';
import { Request, Response } from 'express';

import { AppLoggerService } from '../../logging/app-logger.service';
import {
  buildErrorResponseBody,
  resolveErrorStatus,
} from '../http-response';

@Catch()
@Injectable()
export class ApiExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: AppLoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();
    const statusCode = resolveErrorStatus(exception);
    const body = buildErrorResponseBody(exception);
    const terminalIdHeader = request.headers['x-terminal-id'];
    const terminalId = Array.isArray(terminalIdHeader)
      ? terminalIdHeader[0]
      : terminalIdHeader;

    this.logger.logException(exception, {
      event: 'http_request_failed',
      method: request.method,
      path: request.originalUrl ?? request.url,
      statusCode,
      terminalId,
      errorCode: body.error.code,
      message: body.error.message,
    });

    response.status(statusCode).json(body);
  }
}
