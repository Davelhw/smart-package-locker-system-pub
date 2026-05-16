import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module';
import { ApiExceptionFilter } from './modules/common/filters/api-exception.filter';
import { HttpLoggingInterceptor } from './modules/common/interceptors/http-logging.interceptor';
import { AppLoggerService } from './modules/logging/app-logger.service';
import { MOCK_ADMIN_BEARER_AUTH_SCHEME } from './modules/auth/auth.constants';

function registerProcessErrorHandlers(logger: AppLoggerService): void {
  process.on('uncaughtException', (error, origin) => {
    logger.logSystemError('Uncaught exception', error, {
      event: 'process_uncaught_exception',
      origin,
    });
  });

  process.on('unhandledRejection', (reason) => {
    logger.logSystemError('Unhandled promise rejection', reason, {
      event: 'process_unhandled_rejection',
    });
  });
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });
  const port = Number.parseInt(process.env.PORT ?? '3330', 10);
  const logger = app.get(AppLoggerService);

  app.useLogger(logger);
  registerProcessErrorHandlers(logger);

  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(app.get(ApiExceptionFilter));
  app.useGlobalInterceptors(app.get(HttpLoggingInterceptor));

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Smart Package Locker System API')
    .setDescription('OpenAPI documentation for the Smart Package Locker System API.')
    .setVersion('0.1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Mocked admin JWT used only for admin demonstration endpoints.',
      },
      MOCK_ADMIN_BEARER_AUTH_SCHEME,
    )
    .build();
  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);

  SwaggerModule.setup('docs', app, swaggerDocument, {
    useGlobalPrefix: true,
    jsonDocumentUrl: 'docs-json',
  });

  await app.listen(Number.isNaN(port) ? 3330 : port);
}

void bootstrap();
