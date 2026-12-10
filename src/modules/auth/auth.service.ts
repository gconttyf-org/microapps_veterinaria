import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { handlePrismaError } from '../../common/filters/prisma-exception.helper.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginVeterinariaUserDto } from './dto/login-veterinaria-user.dto.js';
import {
  RegisterVeterinariaUserDto,
  type VeterinariaRol,
} from './dto/register-veterinaria-user.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import {
  SupabaseAdminService,
  type SupabaseSessionResult,
} from './supabase-admin.service.js';

export interface RegisterVeterinariaUserResponse {
  id: string;
  userId: string;
  veterinariaId: string;
  veterinariaNombre: string;
  correo: string;
  rol: VeterinariaRol;
  activo: boolean;
  createdAt: string;
}

export interface LoginVeterinariaUserResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: 'bearer';
  usuario: {
    userId: string;
    correo: string;
    veterinariaId: string;
    veterinariaNombre: string;
    rol: VeterinariaRol;
  };
}

export interface MessageResponse {
  message: string;
}

interface SupabaseAuthErrorLike {
  message?: string;
  status?: number;
  code?: string;
}

function isSupabaseAuthError(error: unknown): error is SupabaseAuthErrorLike {
  return typeof error === 'object' && error !== null && 'message' in error;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabaseAdmin: SupabaseAdminService,
  ) {}

  async registerVeterinariaUser(
    dto: RegisterVeterinariaUserDto,
  ): Promise<RegisterVeterinariaUserResponse> {
    const correoNormalizado = dto.correo.trim().toLowerCase();
    const rol: VeterinariaRol = dto.rol ?? 'recepcion';

    const veterinaria = await this.prisma.veterinaria.findFirst({
      where: { id: BigInt(dto.veterinariaId), activo: true },
      select: { id: true, nombre: true },
    });

    if (!veterinaria) {
      throw new NotFoundException(
        `Veterinaria ${dto.veterinariaId} no encontrada o inactiva`,
      );
    }

    const authUser = await this.createSupabaseUserOrThrow({
      email: correoNormalizado,
      password: dto.clave,
      veterinariaId: dto.veterinariaId,
      rol,
    });

    try {
      const membership = await this.prisma.veterinariaUsuario.create({
        data: {
          veterinariaId: veterinaria.id,
          userId: authUser.id,
          rol,
          activo: true,
        },
        select: {
          id: true,
          userId: true,
          veterinariaId: true,
          rol: true,
          activo: true,
          createdAt: true,
        },
      });

      this.logger.log(
        `Usuario ${authUser.id} registrado en veterinaria ${dto.veterinariaId} con rol ${rol}`,
      );

      return {
        id: membership.id.toString(),
        userId: membership.userId,
        veterinariaId: membership.veterinariaId.toString(),
        veterinariaNombre: veterinaria.nombre,
        correo: authUser.email,
        rol: membership.rol as VeterinariaRol,
        activo: membership.activo,
        createdAt: membership.createdAt.toISOString(),
      };
    } catch (error: unknown) {
      await this.rollbackAuthUser(authUser.id);
      handlePrismaError(error, 'asociar usuario a veterinaria', this.logger);
    }
  }

  async loginVeterinariaUser(
    dto: LoginVeterinariaUserDto,
  ): Promise<LoginVeterinariaUserResponse> {
    const correoNormalizado = dto.correo.trim().toLowerCase();
    const session = await this.signInOrThrow(correoNormalizado, dto.clave);

    const memberships = await this.prisma.veterinariaUsuario.findMany({
      where: {
        userId: session.userId,
        activo: true,
        ...(dto.veterinariaId !== undefined
          ? { veterinariaId: BigInt(dto.veterinariaId) }
          : {}),
        veterinaria: { activo: true },
      },
      select: {
        veterinariaId: true,
        rol: true,
        veterinaria: {
          select: { nombre: true },
        },
      },
      take: 2,
    });

    if (memberships.length === 0) {
      throw new ForbiddenException(
        'El usuario no tiene acceso activo a la veterinaria indicada',
      );
    }

    if (memberships.length > 1) {
      throw new BadRequestException(
        'El usuario pertenece a múltiples veterinarias; especifique veterinariaId',
      );
    }

    const membership = memberships[0];
    this.logger.log(
      `Inicio de sesión exitoso para usuario ${session.userId} en veterinaria ${membership.veterinariaId.toString()}`,
    );

    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresIn: session.expiresIn,
      tokenType: 'bearer',
      usuario: {
        userId: session.userId,
        correo: session.email,
        veterinariaId: membership.veterinariaId.toString(),
        veterinariaNombre: membership.veterinaria.nombre,
        rol: membership.rol as VeterinariaRol,
      },
    };
  }

  async requestPasswordRecovery(
    dto: ForgotPasswordDto,
  ): Promise<MessageResponse> {
    const correoNormalizado = dto.correo.trim().toLowerCase();

    try {
      await this.supabaseAdmin.resetPasswordForEmail(
        correoNormalizado,
        dto.redirectTo,
      );
    } catch (error: unknown) {
      // Log internally without leaking whether the email exists (anti-enumeration)
      this.logger.warn(
        `Fallo al solicitar recuperación de clave: ${
          error instanceof Error ? error.message : 'error desconocido'
        }`,
      );
    }

    return {
      message:
        'Si el correo está registrado, recibirás instrucciones para restablecer tu contraseña',
    };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<MessageResponse> {
    let user: { id: string; email: string };
    try {
      user = await this.supabaseAdmin.getUserFromToken(dto.accessToken);
    } catch {
      throw new UnauthorizedException(
        'Token de recuperación inválido o expirado',
      );
    }

    try {
      await this.supabaseAdmin.updateUserPassword(user.id, dto.nuevaClave);
      this.logger.log(`Contraseña actualizada para usuario ${user.id}`);
      return { message: 'Contraseña actualizada correctamente' };
    } catch (error: unknown) {
      if (isSupabaseAuthError(error) && error.status !== undefined && error.status < 500) {
        throw new BadRequestException(
          error.message ?? 'No se pudo actualizar la contraseña',
        );
      }
      this.logger.error(
        `Error actualizando contraseña para usuario ${user.id}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException(
        'Error interno al actualizar la contraseña',
      );
    }
  }

  private async signInOrThrow(
    email: string,
    password: string,
  ): Promise<SupabaseSessionResult> {
    try {
      return await this.supabaseAdmin.signInWithPassword({ email, password });
    } catch (error: unknown) {
      if (isSupabaseAuthError(error)) {
        if (error.status !== undefined && error.status >= 400 && error.status < 500) {
          throw new UnauthorizedException('Credenciales inválidas');
        }
      }
      this.logger.error(
        'Error autenticando usuario en Supabase Auth',
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException(
        'Error al autenticar con Supabase Auth',
      );
    }
  }

  private async createSupabaseUserOrThrow(params: {
    email: string;
    password: string;
    veterinariaId: number;
    rol: VeterinariaRol;
  }): Promise<{ id: string; email: string }> {
    try {
      return await this.supabaseAdmin.createAuthUser(params);
    } catch (error: unknown) {
      if (isSupabaseAuthError(error)) {
        const msg = error.message ?? '';
        if (
          error.code === 'email_exists' ||
          msg.toLowerCase().includes('already')
        ) {
          throw new ConflictException(
            'Ya existe un usuario registrado con ese correo',
          );
        }
        if (error.status !== undefined && error.status >= 400 && error.status < 500) {
          throw new BadRequestException(msg || 'Datos de registro inválidos');
        }
      }

      this.logger.error(
        'Error creando usuario en Supabase Auth',
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException(
        'No se pudo registrar el usuario en Supabase Auth',
      );
    }
  }

  private async rollbackAuthUser(userId: string): Promise<void> {
    try {
      await this.supabaseAdmin.deleteAuthUser(userId);
      this.logger.warn(
        `Rollback ejecutado: usuario ${userId} eliminado de Supabase Auth`,
      );
    } catch (rollbackError: unknown) {
      this.logger.error(
        `Fallo al revertir usuario ${userId} en Supabase Auth`,
        rollbackError instanceof Error ? rollbackError.stack : undefined,
      );
    }
  }
}
