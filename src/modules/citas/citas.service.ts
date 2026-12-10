import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { handlePrismaError } from '../../common/filters/prisma-exception.helper.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateCitaDto } from './dto/create-cita.dto.js';
import { QueryDisponibilidadDto } from './dto/query-disponibilidad.dto.js';
import { UpdateCitaDto } from './dto/update-cita.dto.js';

export interface CitaResponse {
  id: string;
  veterinariaId: string;
  mascotaId: string;
  servicioId: string | null;
  veterinarioId: string | null;
  promocionId: string | null;
  fecha: string;
  hora: string;
  estado: string;
  motivo: string | null;
}

export interface SlotDisponible {
  veterinarioId: string;
  veterinarioNombre: string;
  hora: string;
}

const CITA_SELECT = {
  id: true,
  veterinariaId: true,
  mascotaId: true,
  servicioId: true,
  veterinarioId: true,
  promocionId: true,
  fecha: true,
  hora: true,
  estado: true,
  motivo: true,
} as const;

interface CitaRecord {
  id: bigint;
  veterinariaId: bigint;
  mascotaId: bigint;
  servicioId: bigint | null;
  veterinarioId: bigint | null;
  promocionId: bigint | null;
  fecha: Date;
  hora: Date;
  estado: string;
  motivo: string | null;
}

interface RawSlotRow {
  veterinario_id: bigint;
  veterinario_nombre: string;
  hora: string;
}

@Injectable()
export class CitasService {
  private readonly logger = new Logger(CitasService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getDisponibilidad(
    veterinariaId: number,
    query: QueryDisponibilidadDto,
  ): Promise<SlotDisponible[]> {
    const vetFilter =
      query.veterinarioId !== undefined ? BigInt(query.veterinarioId) : null;

    const rows = await this.prisma.$queryRaw<RawSlotRow[]>`
      SELECT veterinario_id, veterinario_nombre, hora::text AS hora
      FROM public.obtener_horarios_disponibles(
        ${BigInt(veterinariaId)}::bigint,
        ${query.fecha}::date,
        ${vetFilter}::bigint
      )
    `;

    return rows.map((row) => ({
      veterinarioId: row.veterinario_id.toString(),
      veterinarioNombre: row.veterinario_nombre,
      hora: row.hora.slice(0, 5),
    }));
  }

  async create(
    veterinariaId: number,
    dto: CreateCitaDto,
  ): Promise<CitaResponse> {
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const mascota = await tx.mascota.findFirst({
          where: {
            id: BigInt(dto.mascotaId),
            veterinariaId: BigInt(veterinariaId),
            activo: true,
          },
          select: { id: true },
        });

        if (!mascota) {
          throw new NotFoundException(
            `Mascota ${dto.mascotaId} no encontrada en veterinaria ${veterinariaId}`,
          );
        }

        return tx.cita.create({
          data: {
            veterinariaId: BigInt(veterinariaId),
            mascotaId: BigInt(dto.mascotaId),
            servicioId: dto.servicioId !== undefined ? BigInt(dto.servicioId) : null,
            veterinarioId:
              dto.veterinarioId !== undefined ? BigInt(dto.veterinarioId) : null,
            promocionId:
              dto.promocionId !== undefined ? BigInt(dto.promocionId) : null,
            fecha: new Date(`${dto.fecha.slice(0, 10)}T00:00:00.000Z`),
            hora: this.parseTimeToDate(dto.hora),
            motivo: dto.motivo ?? null,
            notas: dto.notas ?? null,
          },
          select: CITA_SELECT,
        });
      });

      return this.toResponse(created);
    } catch (error: unknown) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      handlePrismaError(error, 'reservar cita', this.logger);
    }
  }

  async findAllByVeterinaria(veterinariaId: number): Promise<CitaResponse[]> {
    const rows = await this.prisma.cita.findMany({
      where: { veterinariaId: BigInt(veterinariaId) },
      select: CITA_SELECT,
      orderBy: [{ fecha: 'asc' }, { hora: 'asc' }],
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findOne(veterinariaId: number, id: number): Promise<CitaResponse> {
    const row = await this.prisma.cita.findFirst({
      where: { id: BigInt(id), veterinariaId: BigInt(veterinariaId) },
      select: CITA_SELECT,
    });
    if (!row) {
      throw new NotFoundException(
        `Cita ${id} no encontrada en veterinaria ${veterinariaId}`,
      );
    }
    return this.toResponse(row);
  }

  async update(
    veterinariaId: number,
    id: number,
    dto: UpdateCitaDto,
  ): Promise<CitaResponse> {
    await this.findOne(veterinariaId, id);
    try {
      const updated = await this.prisma.cita.update({
        where: {
          id_veterinariaId: {
            id: BigInt(id),
            veterinariaId: BigInt(veterinariaId),
          },
        },
        data: {
          ...(dto.servicioId !== undefined
            ? { servicioId: BigInt(dto.servicioId) }
            : {}),
          ...(dto.veterinarioId !== undefined
            ? { veterinarioId: BigInt(dto.veterinarioId) }
            : {}),
          ...(dto.promocionId !== undefined
            ? { promocionId: BigInt(dto.promocionId) }
            : {}),
          ...(dto.fecha !== undefined
            ? { fecha: new Date(`${dto.fecha.slice(0, 10)}T00:00:00.000Z`) }
            : {}),
          ...(dto.hora !== undefined ? { hora: this.parseTimeToDate(dto.hora) } : {}),
          ...(dto.estado !== undefined ? { estado: dto.estado } : {}),
          ...(dto.motivo !== undefined ? { motivo: dto.motivo } : {}),
          ...(dto.notas !== undefined ? { notas: dto.notas } : {}),
        },
        select: CITA_SELECT,
      });
      return this.toResponse(updated);
    } catch (error: unknown) {
      handlePrismaError(error, 'actualizar cita', this.logger);
    }
  }

  private parseTimeToDate(hora: string): Date {
    const normalized = hora.length === 5 ? `${hora}:00` : hora;
    return new Date(`1970-01-01T${normalized}.000Z`);
  }

  private toResponse(row: CitaRecord): CitaResponse {
    return {
      id: row.id.toString(),
      veterinariaId: row.veterinariaId.toString(),
      mascotaId: row.mascotaId.toString(),
      servicioId: row.servicioId ? row.servicioId.toString() : null,
      veterinarioId: row.veterinarioId ? row.veterinarioId.toString() : null,
      promocionId: row.promocionId ? row.promocionId.toString() : null,
      fecha: row.fecha.toISOString().slice(0, 10),
      hora: row.hora.toISOString().slice(11, 16),
      estado: row.estado,
      motivo: row.motivo,
    };
  }
}
