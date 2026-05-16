import { Injectable, LoggerService } from '@nestjs/common';
import { mkdirSync } from 'fs';
import { join } from 'path';

import pino from 'pino';
import { createStream } from 'rotating-file-stream';

type LogContext = Record<string, unknown>;
type PinoInstance = ReturnType<typeof pino>;
type SystemLogLevel = 'debug' | 'error' | 'info' | 'trace' | 'warn';

@Injectable()
export class AppLoggerService implements LoggerService {
  private readonly actionsLogger: PinoInstance;
  private readonly exceptionsLogger: PinoInstance;
  private readonly systemLogger: PinoInstance;

  constructor() {
    const logsRootDirectory = join(process.cwd(), 'logs');

    this.actionsLogger = this.createLogger('actions', join(logsRootDirectory, 'actions'));
    this.exceptionsLogger = this.createLogger('exceptions', join(logsRootDirectory, 'exceptions'));
    this.systemLogger = this.createLogger('system', join(logsRootDirectory, 'system'));
  }

  private toDate(value: number | Date | undefined): Date {
    if (value instanceof Date) {
      return value;
    }

    if (typeof value === 'number') {
      return new Date(value);
    }

    return new Date();
  }

  logAction(event: string, payload: LogContext = {}): void {
    this.actionsLogger.info({
      event,
      ...payload,
    });
  }

  logException(exception: unknown, context: LogContext = {}): void {
    this.exceptionsLogger.error({
      event: 'exception',
      ...context,
      exception: this.serializeUnknown(exception),
    });
  }

  logSystemError(message: string, error?: unknown, context: LogContext = {}): void {
    const payload: LogContext = {
      event: 'system_error',
      message,
      ...context,
    };

    if (error !== undefined) {
      payload.error = this.serializeUnknown(error);
    }

    this.systemLogger.error(payload);
  }

  log(message: unknown, ...optionalParams: unknown[]): void {
    this.writeSystemLog('info', message, optionalParams);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    this.writeSystemErrorLog(message, optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.writeSystemLog('warn', message, optionalParams);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.writeSystemLog('debug', message, optionalParams);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.writeSystemLog('trace', message, optionalParams);
  }

  private createLogger(logName: string, directoryPath: string): PinoInstance {
    mkdirSync(directoryPath, { recursive: true });

    const stream = createStream(
      (time: number | Date | undefined) => {
        const date = this.toDate(time);

        return `${logName}-${this.formatDate(date)}.log`;
      },
      {
        interval: '1d',
        path: directoryPath,
      },
    );

    return pino(
      {
        base: {
          logName,
          service: 'smart-package-locker-system',
        },
        level: 'trace',
        messageKey: 'message',
        timestamp: pino.stdTimeFunctions.isoTime,
      },
      stream,
    );
  }

  private writeSystemLog(level: SystemLogLevel, message: unknown, optionalParams: unknown[]): void {
    const payload: LogContext = {
      event: 'nest_logger',
      message: this.extractMessage(message),
    };

    if (message instanceof Error) {
      payload.error = this.serializeError(message);
    } else if (message !== null && typeof message === 'object' && !Array.isArray(message)) {
      payload.data = this.serializeUnknown(message);
    }

    if (optionalParams.length > 0) {
      payload.details = optionalParams.map((value) => this.serializeUnknown(value));
    }

    switch (level) {
      case 'debug':
        this.systemLogger.debug(payload);
        return;
      case 'error':
        this.systemLogger.error(payload);
        return;
      case 'trace':
        this.systemLogger.trace(payload);
        return;
      case 'warn':
        this.systemLogger.warn(payload);
        return;
      case 'info':
      default:
        this.systemLogger.info(payload);
    }
  }

  private writeSystemErrorLog(message: unknown, optionalParams: unknown[]): void {
    const payload: LogContext = {
      event: 'nest_logger',
      message: this.extractMessage(message),
    };

    if (message instanceof Error) {
      payload.error = this.serializeError(message);

      if (message.stack) {
        payload.stack = message.stack;
      }
    } else if (message !== null && typeof message === 'object' && !Array.isArray(message)) {
      payload.data = this.serializeUnknown(message);
    }

    const [firstParam, secondParam, ...remainingParams] = optionalParams;
    const details: unknown[] = [];

    if (typeof firstParam === 'string' && this.looksLikeStack(firstParam)) {
      payload.stack = firstParam;

      if (typeof secondParam === 'string') {
        payload.context = secondParam;
      } else if (secondParam !== undefined) {
        details.push(this.serializeUnknown(secondParam));
      }
    } else {
      if (typeof firstParam === 'string') {
        payload.context = firstParam;
      } else if (firstParam !== undefined) {
        details.push(this.serializeUnknown(firstParam));
      }

      if (typeof secondParam === 'string' && this.looksLikeStack(secondParam)) {
        payload.stack = secondParam;
      } else if (secondParam !== undefined) {
        details.push(this.serializeUnknown(secondParam));
      }
    }

    if (remainingParams.length > 0) {
      details.push(...remainingParams.map((value) => this.serializeUnknown(value)));
    }

    if (details.length > 0) {
      payload.details = details;
    }

    this.systemLogger.error(payload);
  }

  private extractMessage(message: unknown): string {
    if (typeof message === 'string') {
      return message;
    }

    if (message instanceof Error) {
      return message.message;
    }

    return 'Structured system log';
  }

  private looksLikeStack(value: string): boolean {
    return value.includes('\n') || value.trimStart().startsWith('at ');
  }

  private serializeUnknown(value: unknown): unknown {
    if (
      value === null ||
      typeof value === 'boolean' ||
      typeof value === 'number' ||
      typeof value === 'string'
    ) {
      return value;
    }

    if (value instanceof Error) {
      return this.serializeError(value);
    }

    if (Array.isArray(value)) {
      return value.map((item) => this.serializeUnknown(item));
    }

    if (typeof value === 'object') {
      const serializedObject: LogContext = {};

      for (const [key, nestedValue] of Object.entries(value as Record<string, unknown>)) {
        serializedObject[key] = this.serializeUnknown(nestedValue);
      }

      return serializedObject;
    }

    if (typeof value === 'symbol') {
      return value.toString();
    }

    if (typeof value === 'function') {
      return value.name ? `[Function: ${value.name}]` : '[Function]';
    }

    return Object.prototype.toString.call(value);
  }

  private serializeError(error: Error): LogContext {
    const serializedError: LogContext = {
      name: error.name,
      message: error.message,
    };
    const errorWithCause = error as Error & { cause?: unknown };

    if (error.stack) {
      serializedError.stack = error.stack;
    }

    if (errorWithCause.cause !== undefined) {
      serializedError.cause = this.serializeUnknown(errorWithCause.cause);
    }

    for (const [key, value] of Object.entries(error)) {
      if (!(key in serializedError)) {
        serializedError[key] = this.serializeUnknown(value);
      }
    }

    return serializedError;
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }
}
