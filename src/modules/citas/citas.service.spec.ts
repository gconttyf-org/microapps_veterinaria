import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CitasService } from './citas.service.js';

describe('CitasService', () => {
  let service: CitasService;

  const txMock = {
    mascota: {
      findFirst: vi.fn(),
    },
    cita: {
      create: vi.fn(),
    },
  };

  const prismaMock = {
    $transaction: vi.fn((cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
    $queryRaw: vi.fn(),
    cita: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CitasService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<CitasService>(CitasService);
  });

  it('creates an appointment when pet belongs to the clinic', async () => {
    txMock.mascota.findFirst.mockResolvedValue({ id: 10n });
    txMock.cita.create.mockResolvedValue({
      id: 1n,
      veterinariaId: 1n,
      mascotaId: 10n,
      servicioId: 2n,
      veterinarioId: 3n,
      promocionId: null,
      fecha: new Date('2026-12-10T00:00:00.000Z'),
      hora: new Date('1970-01-01T09:30:00.000Z'),
      estado: 'pendiente',
      motivo: 'Vacuna anual',
    });

    const result = await service.create(1, {
      mascotaId: 10,
      servicioId: 2,
      veterinarioId: 3,
      fecha: '2026-12-10',
      hora: '09:30',
      motivo: 'Vacuna anual',
    });

    expect(result).toEqual({
      id: '1',
      veterinariaId: '1',
      mascotaId: '10',
      servicioId: '2',
      veterinarioId: '3',
      promocionId: null,
      fecha: '2026-12-10',
      hora: '09:30',
      estado: 'pendiente',
      motivo: 'Vacuna anual',
    });
  });

  it('throws NotFoundException if pet does not belong to clinic', async () => {
    txMock.mascota.findFirst.mockResolvedValue(null);

    await expect(
      service.create(1, {
        mascotaId: 99,
        fecha: '2026-12-10',
        hora: '09:30',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('maps P2002 unique slot violation to ConflictException', async () => {
    txMock.mascota.findFirst.mockResolvedValue({ id: 10n });
    txMock.cita.create.mockRejectedValue({
      code: 'P2002',
      message: 'Unique constraint failed',
    });

    await expect(
      service.create(1, {
        mascotaId: 10,
        fecha: '2026-12-10',
        hora: '09:30',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('formats available slots returned by obtener_horarios_disponibles', async () => {
    prismaMock.$queryRaw.mockResolvedValue([
      {
        veterinario_id: 1n,
        veterinario_nombre: 'Dra. María López',
        hora: '09:00:00',
      },
    ]);

    const slots = await service.getDisponibilidad(1, { fecha: '2026-12-10' });

    expect(slots).toEqual([
      {
        veterinarioId: '1',
        veterinarioNombre: 'Dra. María López',
        hora: '09:00',
      },
    ]);
  });
});
