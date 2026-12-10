import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { handlePrismaError } from '../../common/filters/prisma-exception.helper.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateClienteDto } from './dto/create-cliente.dto.js';
import { UpdateClienteDto } from './dto/update-cliente.dto.js';

export interface ClienteResponse {
  id: string;
  veterinariaId: string;
  nombre: string;
  telefonoMovil: string;
  correo: string;
  fechaRegistro: string;
}

const CLIENTE_SELECT = {
  id: true,
  veterinariaId: true,
  nombre: true,
  telefonoMovil: true,
  correo: true,
  fechaRegistro: true,
} as const;

interface ClienteRecord {
  id: bigint;
  veterinariaId: bigint;
  nombre: string;
  telefonoMovil: string;
  correo: string;
  fechaRegistro: Date;
}

@Injectable()
export class ClientesService {
  private readonly logger = new Logger(ClientesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(
    veterinariaId: number,
    dto: CreateClienteDto,
  ): Promise<ClienteResponse> {
    try {
      const created = await this.prisma.cliente.create({
        data: {
          veterinariaId: BigInt(veterinariaId),
          nombre: dto.nombre,
          telefonoMovil: dto.telefonoMovil,
          correo: dto.correo.toLowerCase(),
        },
        select: CLIENTE_SELECT,
      });
      return this.toResponse(created);
    } catch (error: unknown) {
      handlePrismaError(error, 'crear cliente', this.logger);
    }
  }

  async findAllByVeterinaria(veterinariaId: number): Promise<ClienteResponse[]> {
    const rows = await this.prisma.cliente.findMany({
      where: { veterinariaId: BigInt(veterinariaId) },
      select: CLIENTE_SELECT,
      orderBy: { fechaRegistro: 'desc' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findOne(veterinariaId: number, id: number): Promise<ClienteResponse> {
    const row = await this.prisma.cliente.findFirst({
      where: { id: BigInt(id), veterinariaId: BigInt(veterinariaId) },
      select: CLIENTE_SELECT,
    });
    if (!row) {
      throw new NotFoundException(`Cliente ${id} no encontrado en veterinaria ${veterinariaId}`);
    }
    return this.toResponse(row);
  }

  async update(
    veterinariaId: number,
    id: number,
    dto: UpdateClienteDto,
  ): Promise<ClienteResponse> {
    await this.findOne(veterinariaId, id);
    try {
      const updated = await this.prisma.cliente.update({
        where: {
          id_veterinariaId: {
            id: BigInt(id),
            veterinariaId: BigInt(veterinariaId),
          },
        },
        data: {
          ...(dto.nombre !== undefined ? { nombre: dto.nombre } : {}),
          ...(dto.telefonoMovil !== undefined ? { telefonoMovil: dto.telefonoMovil } : {}),
          ...(dto.correo !== undefined ? { correo: dto.correo.toLowerCase() } : {}),
        },
        select: CLIENTE_SELECT,
      });
      return this.toResponse(updated);
    } catch (error: unknown) {
      handlePrismaError(error, 'actualizar cliente', this.logger);
    }
  }

  private toResponse(row: ClienteRecord): ClienteResponse {
    return {
      id: row.id.toString(),
      veterinariaId: row.veterinariaId.toString(),
      nombre: row.nombre,
      telefonoMovil: row.telefonoMovil,
      correo: row.correo,
      fechaRegistro: row.fechaRegistro.toISOString(),
    };
  }
}
