import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { handlePrismaError } from '../../common/filters/prisma-exception.helper.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateMascotaDto } from './dto/create-mascota.dto.js';
import { UpdateMascotaDto } from './dto/update-mascota.dto.js';

export interface MascotaResponse {
  id: string;
  veterinariaId: string;
  clienteId: string;
  nombre: string;
  especie: string;
  raza: string | null;
  fechaNacimiento: string | null;
  sexo: string | null;
  activo: boolean;
}

const MASCOTA_SELECT = {
  id: true,
  veterinariaId: true,
  clienteId: true,
  nombre: true,
  especie: true,
  raza: true,
  fechaNacimiento: true,
  sexo: true,
  activo: true,
} as const;

interface MascotaRecord {
  id: bigint;
  veterinariaId: bigint;
  clienteId: bigint;
  nombre: string;
  especie: string;
  raza: string | null;
  fechaNacimiento: Date | null;
  sexo: string | null;
  activo: boolean;
}

@Injectable()
export class MascotasService {
  private readonly logger = new Logger(MascotasService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(
    veterinariaId: number,
    dto: CreateMascotaDto,
  ): Promise<MascotaResponse> {
    try {
      const created = await this.prisma.mascota.create({
        data: {
          veterinariaId: BigInt(veterinariaId),
          clienteId: BigInt(dto.clienteId),
          nombre: dto.nombre,
          especie: dto.especie,
          raza: dto.raza ?? null,
          fechaNacimiento: dto.fechaNacimiento
            ? new Date(dto.fechaNacimiento)
            : null,
          sexo: dto.sexo ?? null,
          pesoKg: dto.pesoKg ?? null,
          notas: dto.notas ?? null,
        },
        select: MASCOTA_SELECT,
      });
      return this.toResponse(created);
    } catch (error: unknown) {
      handlePrismaError(error, 'crear mascota', this.logger);
    }
  }

  async findAllByVeterinaria(veterinariaId: number): Promise<MascotaResponse[]> {
    const rows = await this.prisma.mascota.findMany({
      where: { veterinariaId: BigInt(veterinariaId), activo: true },
      select: MASCOTA_SELECT,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findOne(veterinariaId: number, id: number): Promise<MascotaResponse> {
    const row = await this.prisma.mascota.findFirst({
      where: { id: BigInt(id), veterinariaId: BigInt(veterinariaId) },
      select: MASCOTA_SELECT,
    });
    if (!row) {
      throw new NotFoundException(`Mascota ${id} no encontrada en veterinaria ${veterinariaId}`);
    }
    return this.toResponse(row);
  }

  async update(
    veterinariaId: number,
    id: number,
    dto: UpdateMascotaDto,
  ): Promise<MascotaResponse> {
    await this.findOne(veterinariaId, id);
    try {
      const updated = await this.prisma.mascota.update({
        where: {
          id_veterinariaId: {
            id: BigInt(id),
            veterinariaId: BigInt(veterinariaId),
          },
        },
        data: {
          ...(dto.nombre !== undefined ? { nombre: dto.nombre } : {}),
          ...(dto.especie !== undefined ? { especie: dto.especie } : {}),
          ...(dto.raza !== undefined ? { raza: dto.raza } : {}),
          ...(dto.fechaNacimiento !== undefined
            ? { fechaNacimiento: new Date(dto.fechaNacimiento) }
            : {}),
          ...(dto.sexo !== undefined ? { sexo: dto.sexo } : {}),
          ...(dto.pesoKg !== undefined ? { pesoKg: dto.pesoKg } : {}),
          ...(dto.notas !== undefined ? { notas: dto.notas } : {}),
        },
        select: MASCOTA_SELECT,
      });
      return this.toResponse(updated);
    } catch (error: unknown) {
      handlePrismaError(error, 'actualizar mascota', this.logger);
    }
  }

  private toResponse(row: MascotaRecord): MascotaResponse {
    return {
      id: row.id.toString(),
      veterinariaId: row.veterinariaId.toString(),
      clienteId: row.clienteId.toString(),
      nombre: row.nombre,
      especie: row.especie,
      raza: row.raza,
      fechaNacimiento: row.fechaNacimiento
        ? row.fechaNacimiento.toISOString().slice(0, 10)
        : null,
      sexo: row.sexo,
      activo: row.activo,
    };
  }
}
