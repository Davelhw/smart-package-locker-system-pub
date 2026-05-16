import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

import { AppLoggerService } from '../../logging/app-logger.service';

@Injectable()
export class HttpLoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: AppLoggerService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const startedAt = Date.now();
    const terminalIdHeader = request.headers['x-terminal-id'];
    const terminalId = Array.isArray(terminalIdHeader)
      ? terminalIdHeader[0]
      : terminalIdHeader;
    const method = request.method;
    const path = request.originalUrl ?? request.url;

    return next.handle().pipe(
      tap(() => {
        this.logger.logAction('http_request_completed', {
          method,
          path,
          statusCode: response.statusCode,
          durationMs: Date.now() - startedAt,
          terminalId,
        });
      }),
    );
  }
}
