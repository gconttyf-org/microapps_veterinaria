import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SupabaseAdminService } from '../auth/supabase-admin.service.js';
import { UsuariosService } from './usuarios.service.js';

describe('UsuariosService', () => {
  let service: UsuariosService;

  const prismaMock = {
    veterinariaUsuario: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
  };

  const supabaseAdminMock = {
    updateAuthUser: vi.fn(),
    setUserBanStatus: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsuariosService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: SupabaseAdminService, useValue: supabaseAdminMock },
      ],
    }).compile();

    service = module.get<UsuariosService>(UsuariosService);
  });

  it('updates email, password, and role for a clinic user', async () => {
    prismaMock.veterinariaUsuario.findFirst.mockResolvedValue({
      id: 5n,
      userId: '11111111-1111-1111-1111-111111111111',
      veterinariaId: 1n,
      rol: 'recepcion',
      activo: true,
      createdAt: new Date('2026-12-10T04:00:00.000Z'),
    });
    supabaseAdminMock.updateAuthUser.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'nuevo@sanroque.vet',
    });
    prismaMock.veterinariaUsuario.update.mockResolvedValue({
      id: 5n,
      userId: '11111111-1111-1111-1111-111111111111',
      veterinariaId: 1n,
      rol: 'admin',
      activo: true,
      createdAt: new Date('2026-12-10T04:00:00.000Z'),
    });

    const result = await service.update(1, 5, {
      correo: 'Nuevo@SanRoque.vet',
      clave: 'NuevaClave123!',
      rol: 'admin',
    });

    expect(supabaseAdminMock.updateAuthUser).toHaveBeenCalledWith({
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'nuevo@sanroque.vet',
      password: 'NuevaClave123!',
      veterinariaId: 1,
      rol: 'admin',
    });
    expect(result).toEqual({
      id: '5',
      userId: '11111111-1111-1111-1111-111111111111',
      veterinariaId: '1',
      correo: 'nuevo@sanroque.vet',
      rol: 'admin',
      activo: true,
      createdAt: '2026-12-10T04:00:00.000Z',
    });
  });

  it('throws ConflictException if updated email already exists in Supabase Auth', async () => {
    prismaMock.veterinariaUsuario.findFirst.mockResolvedValue({
      id: 5n,
      userId: '11111111-1111-1111-1111-111111111111',
      veterinariaId: 1n,
      rol: 'recepcion',
      activo: true,
      createdAt: new Date('2026-12-10T04:00:00.000Z'),
    });
    supabaseAdminMock.updateAuthUser.mockRejectedValue({
      code: 'email_exists',
      status: 422,
      message: 'Email already registered',
    });

    await expect(
      service.update(1, 5, { correo: 'duplicado@sanroque.vet' }),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks user in clinic and bans in Supabase Auth when no active clinics remain', async () => {
    prismaMock.veterinariaUsuario.findFirst.mockResolvedValue({
      id: 5n,
      userId: '11111111-1111-1111-1111-111111111111',
      veterinariaId: 1n,
      rol: 'veterinario',
      activo: true,
      createdAt: new Date('2026-12-10T04:00:00.000Z'),
    });
    prismaMock.veterinariaUsuario.update.mockResolvedValue({
      id: 5n,
      userId: '11111111-1111-1111-1111-111111111111',
      veterinariaId: 1n,
      rol: 'veterinario',
      activo: false,
      createdAt: new Date('2026-12-10T04:00:00.000Z'),
    });
    prismaMock.veterinariaUsuario.count.mockResolvedValue(0);

    const result = await service.bloquear(1, 5);

    expect(result.activo).toBe(false);
    expect(supabaseAdminMock.setUserBanStatus).toHaveBeenCalledWith(
      '11111111-1111-1111-1111-111111111111',
      true,
    );
  });

  it('blocks user in clinic without global Auth ban if user still has another active clinic', async () => {
    prismaMock.veterinariaUsuario.findFirst.mockResolvedValue({
      id: 5n,
      userId: '11111111-1111-1111-1111-111111111111',
      veterinariaId: 1n,
      rol: 'veterinario',
      activo: true,
      createdAt: new Date('2026-12-10T04:00:00.000Z'),
    });
    prismaMock.veterinariaUsuario.update.mockResolvedValue({
      id: 5n,
      userId: '11111111-1111-1111-1111-111111111111',
      veterinariaId: 1n,
      rol: 'veterinario',
      activo: false,
      createdAt: new Date('2026-12-10T04:00:00.000Z'),
    });
    prismaMock.veterinariaUsuario.count.mockResolvedValue(1);

    const result = await service.bloquear(1, 5);

    expect(result.activo).toBe(false);
    expect(supabaseAdminMock.setUserBanStatus).not.toHaveBeenCalled();
  });

  it('unblocks user and lifts Supabase Auth ban', async () => {
    prismaMock.veterinariaUsuario.findFirst.mockResolvedValue({
      id: 5n,
      userId: '11111111-1111-1111-1111-111111111111',
      veterinariaId: 1n,
      rol: 'veterinario',
      activo: false,
      createdAt: new Date('2026-12-10T04:00:00.000Z'),
    });
    prismaMock.veterinariaUsuario.update.mockResolvedValue({
      id: 5n,
      userId: '11111111-1111-1111-1111-111111111111',
      veterinariaId: 1n,
      rol: 'veterinario',
      activo: true,
      createdAt: new Date('2026-12-10T04:00:00.000Z'),
    });

    const result = await service.desbloquear(1, 5);

    expect(result.activo).toBe(true);
    expect(supabaseAdminMock.setUserBanStatus).toHaveBeenCalledWith(
      '11111111-1111-1111-1111-111111111111',
      false,
    );
  });

  it('throws NotFoundException when user does not belong to clinic', async () => {
    prismaMock.veterinariaUsuario.findFirst.mockResolvedValue(null);

    await expect(service.bloquear(2, 5)).rejects.toThrow(NotFoundException);
  });
});
