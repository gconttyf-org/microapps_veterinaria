import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

interface PrismaKnownErrorLike {
  code: string;
  message: string;
}

function isPrismaKnownError(error: unknown): error is PrismaKnownErrorLike {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  );
}

/**
 * Maps known Prisma error codes (P2002, P2025, P2003) to standard NestJS HTTP exceptions.
 */
export function handlePrismaError(
  error: unknown,
  operation: string,
  logger: Logger,
): never {
  if (isPrismaKnownError(error)) {
    switch (error.code) {
      case 'P2002':
        throw new ConflictException(
          `Conflicto de unicidad al ejecutar: ${operation}`,
        );
      case 'P2025':
        throw new NotFoundException(
          `Registro no encontrado al ejecutar: ${operation}`,
        );
      case 'P2003':
        throw new BadRequestException(
          `Referencia inválida (clave foránea) al ejecutar: ${operation}`,
        );
    }
  }

  logger.error(
    `Error inesperado en ${operation}`,
    error instanceof Error ? error.stack : undefined,
  );
  throw new InternalServerErrorException(`Error interno al ejecutar: ${operation}`);
}
