import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { handlePrismaError } from '../../common/filters/prisma-exception.helper.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { type VeterinariaRol } from '../auth/dto/register-veterinaria-user.dto.js';
import { SupabaseAdminService } from '../auth/supabase-admin.service.js';
import { UpdateVeterinariaUserDto } from './dto/update-veterinaria-user.dto.js';

export interface VeterinariaUsuarioResponse {
  id: string;
  userId: string;
  veterinariaId: string;
  correo?: string;
  rol: VeterinariaRol;
  activo: boolean;
  createdAt: string;
}

const USUARIO_SELECT = {
  id: true,
  userId: true,
  veterinariaId: true,
  rol: true,
  activo: true,
  createdAt: true,
} as const;

interface UsuarioRecord {
  id: bigint;
  userId: string;
  veterinariaId: bigint;
  rol: string;
  activo: boolean;
  createdAt: Date;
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
export class UsuariosService {
  private readonly logger = new Logger(UsuariosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabaseAdmin: SupabaseAdminService,
  ) {}

  async findAllByVeterinaria(
    veterinariaId: number,
  ): Promise<VeterinariaUsuarioResponse[]> {
    const rows = await this.prisma.veterinariaUsuario.findMany({
      where: { veterinariaId: BigInt(veterinariaId) },
      select: USUARIO_SELECT,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findOne(
    veterinariaId: number,
    id: number,
  ): Promise<VeterinariaUsuarioResponse> {
    const row = await this.findMembershipOrThrow(veterinariaId, id);
    return this.toResponse(row);
  }

  async update(
    veterinariaId: number,
    id: number,
    dto: UpdateVeterinariaUserDto,
  ): Promise<VeterinariaUsuarioResponse> {
    const existing = await this.findMembershipOrThrow(veterinariaId, id);

    let updatedEmail: string | undefined;
    const needsAuthUpdate =
      dto.correo !== undefined ||
      dto.clave !== undefined ||
      dto.rol !== undefined;

    if (needsAuthUpdate) {
      const authResult = await this.updateSupabaseAuthOrThrow({
        userId: existing.userId,
        email: dto.correo?.trim().toLowerCase(),
        password: dto.clave,
        veterinariaId,
        rol: dto.rol,
      });
      if (dto.correo !== undefined) {
        updatedEmail = authResult.email;
      }
    }

    const needsDbUpdate = dto.rol !== undefined || dto.activo !== undefined;
    if (!needsDbUpdate) {
      return this.toResponse(existing, updatedEmail);
    }

    try {
      const updated = await this.prisma.veterinariaUsuario.update({
        where: { id: existing.id },
        data: {
          ...(dto.rol !== undefined ? { rol: dto.rol } : {}),
          ...(dto.activo !== undefined ? { activo: dto.activo } : {}),
        },
        select: USUARIO_SELECT,
      });

      if (dto.activo === false) {
        await this.syncAuthBanIfNoActiveClinics(existing.userId);
      } else if (dto.activo === true) {
        await this.supabaseAdmin.setUserBanStatus(existing.userId, false);
      }

      this.logger.log(
        `Usuario ${existing.userId} actualizado en veterinaria ${veterinariaId}`,
      );
      return this.toResponse(updated, updatedEmail);
    } catch (error: unknown) {
      handlePrismaError(error, 'actualizar usuario de veterinaria', this.logger);
    }
  }

  async bloquear(
    veterinariaId: number,
    id: number,
  ): Promise<VeterinariaUsuarioResponse> {
    const existing = await this.findMembershipOrThrow(veterinariaId, id);

    try {
      const blocked = await this.prisma.veterinariaUsuario.update({
        where: { id: existing.id },
        data: { activo: false },
        select: USUARIO_SELECT,
      });

      await this.syncAuthBanIfNoActiveClinics(existing.userId);

      this.logger.warn(
        `Usuario ${existing.userId} bloqueado en veterinaria ${veterinariaId}`,
      );
      return this.toResponse(blocked);
    } catch (error: unknown) {
      handlePrismaError(error, 'bloquear usuario de veterinaria', this.logger);
    }
  }

  async desbloquear(
    veterinariaId: number,
    id: number,
  ): Promise<VeterinariaUsuarioResponse> {
    const existing = await this.findMembershipOrThrow(veterinariaId, id);

    try {
      const unblocked = await this.prisma.veterinariaUsuario.update({
        where: { id: existing.id },
        data: { activo: true },
        select: USUARIO_SELECT,
      });

      await this.supabaseAdmin.setUserBanStatus(existing.userId, false);

      this.logger.log(
        `Usuario ${existing.userId} desbloqueado en veterinaria ${veterinariaId}`,
      );
      return this.toResponse(unblocked);
    } catch (error: unknown) {
      handlePrismaError(error, 'desbloquear usuario de veterinaria', this.logger);
    }
  }

  private async findMembershipOrThrow(
    veterinariaId: number,
    id: number,
  ): Promise<UsuarioRecord> {
    const row = await this.prisma.veterinariaUsuario.findFirst({
      where: {
        id: BigInt(id),
        veterinariaId: BigInt(veterinariaId),
      },
      select: USUARIO_SELECT,
    });

    if (!row) {
      throw new NotFoundException(
        `Usuario ${id} no encontrado en veterinaria ${veterinariaId}`,
      );
    }
    return row;
  }

  private async syncAuthBanIfNoActiveClinics(userId: string): Promise<void> {
    const activeMemberships = await this.prisma.veterinariaUsuario.count({
      where: { userId, activo: true },
    });
    if (activeMemberships === 0) {
      await this.supabaseAdmin.setUserBanStatus(userId, true);
    }
  }

  private async updateSupabaseAuthOrThrow(params: {
    userId: string;
    email?: string;
    password?: string;
    veterinariaId: number;
    rol?: VeterinariaRol;
  }): Promise<{ id: string; email: string }> {
    try {
      return await this.supabaseAdmin.updateAuthUser(params);
    } catch (error: unknown) {
      if (isSupabaseAuthError(error)) {
        const msg = error.message ?? '';
        if (
          error.code === 'email_exists' ||
          msg.toLowerCase().includes('already')
        ) {
          throw new ConflictException(
            'Ya existe otro usuario registrado con ese correo',
          );
        }
        if (error.status !== undefined && error.status >= 400 && error.status < 500) {
          throw new BadRequestException(
            msg || 'Datos inválidos al actualizar usuario',
          );
        }
      }
      this.logger.error(
        `Error actualizando usuario ${params.userId} en Supabase Auth`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException(
        'No se pudo actualizar el usuario en Supabase Auth',
      );
    }
  }

  private toResponse(
    row: UsuarioRecord,
    correo?: string,
  ): VeterinariaUsuarioResponse {
    return {
      id: row.id.toString(),
      userId: row.userId,
      veterinariaId: row.veterinariaId.toString(),
      ...(correo !== undefined ? { correo } : {}),
      rol: row.rol as VeterinariaRol,
      activo: row.activo,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
