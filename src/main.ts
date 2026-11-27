import { AllExceptionFilter } from './middleware/exeption-middleware';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { HttpCode, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import * as basicAuth from 'express-basic-auth';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.getHttpAdapter().getInstance().set('trust proxy', 'loopback');
  app.enableCors({ origin: (process.env.CORS_ORIGINS || 'https://support.jetsim.ru').split(','), credentials: true });
  app.setGlobalPrefix('chat');
  app.useGlobalFilters(new AllExceptionFilter());
  app.use((_req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin'); next(); });

  app.use(
    '/api/docs',
    basicAuth({
      challenge: true,
      users: { [process.env.DOCS_USER || 'disabled']: process.env.DOCS_PASS || require('crypto').randomBytes(32).toString('hex') },
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Support Chat jetsim.ru')
    .setDescription('The Support chat jetsim.ru API description')
    .addBearerAuth(
      {
        description: 'Please enter token in following format: Bearer <JWT>',
        type: 'http',
        scheme: 'Bearer',
        bearerFormat: 'Bearer',
        in: 'Header',
      },
      'access_token',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  await app.listen(3000);
}
bootstrap();
