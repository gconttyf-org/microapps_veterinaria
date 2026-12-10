import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { SupabaseAdminService } from '../../modules/auth/supabase-admin.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  veterinariaId?: string;
  rol?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

/**
 * Global guard requiring a valid Supabase Bearer JWT on all routes
 * except those decorated with @Public(), and enforcing clinic membership
 * whenever :veterinariaId is present in route params.
 */
@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  private readonly logger = new Logger(SupabaseAuthGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly supabaseAdmin: SupabaseAdminService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractBearerToken(request);

    if (!token) {
      throw new UnauthorizedException(
        'Se requiere cabecera Authorization: Bearer <token>',
      );
    }

    let authUser: { id: string; email: string };
    try {
      authUser = await this.supabaseAdmin.getUserFromToken(token);
    } catch {
      this.logger.warn(`Token JWT inválido o expirado en ${request.method} ${request.url}`);
      throw new UnauthorizedException('Token inválido o expirado');
    }

    const vetParam = request.params?.veterinariaId;
    if (vetParam !== undefined) {
      const vetId = Number(vetParam);
      if (!Number.isInteger(vetId) || vetId <= 0) {
        throw new ForbiddenException('Identificador de veterinaria inválido');
      }

      const membership = await this.prisma.veterinariaUsuario.findFirst({
        where: {
          userId: authUser.id,
          veterinariaId: BigInt(vetId),
          activo: true,
          veterinaria: { activo: true },
        },
        select: { rol: true },
      });

      if (!membership) {
        this.logger.warn(
          `Acceso denegado: usuario ${authUser.id} sin membresía activa en veterinaria ${vetId}`,
        );
        throw new ForbiddenException(
          'No tienes acceso activo a esta veterinaria',
        );
      }

      request.user = {
        userId: authUser.id,
        email: authUser.email,
        veterinariaId: String(vetId),
        rol: membership.rol,
      };
      return true;
    }

    request.user = {
      userId: authUser.id,
      email: authUser.email,
    };
    return true;
  }

  private extractBearerToken(request: Request): string | null {
    const authHeader = request.headers.authorization;
    if (!authHeader) {
      return null;
    }
    const [scheme, token] = authHeader.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      return null;
    }
    return token.trim();
  }
}
