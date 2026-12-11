import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/filters/http-exception.filter.js';
import { buildCorsOptions } from './config/cors.config.js';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);
  const nodeEnv = configService.get<string>('NODE_ENV') ?? 'development';
  const corsConfig = buildCorsOptions(
    configService.get<string>('CORS_ORIGINS'),
    nodeEnv,
  );
  app.enableCors(corsConfig.options);

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Veterinaria Multi-Tenant API')
    .setDescription(
      'API REST para gestión de citas, mascotas, clientes y personal de veterinarias con Supabase Auth y Prisma 7.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addTag('Health', 'Estado del servicio')
    .addTag('Auth', 'Registro, login y recuperación de clave en Supabase Auth')
    .addTag('Usuarios', 'Actualización y bloqueo de personal por veterinaria')
    .addTag('Clientes', 'Gestión de clientes por veterinaria')
    .addTag('Mascotas', 'Gestión de mascotas por veterinaria')
    .addTag('Citas', 'Disponibilidad y reserva de citas por veterinaria')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  const port = configService.get<number>('PORT') ?? 3000;

  await app.listen(port);
  logger.log(`Veterinaria API listening on port ${port}`);
  logger.log(`CORS configured (${corsConfig.description})`);
  logger.log(`Swagger UI available at http://localhost:${port}/api/docs`);
}

void bootstrap();
