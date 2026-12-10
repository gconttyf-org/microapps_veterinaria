import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import { SupabaseAdminService } from './supabase-admin.service.js';

describe('AuthService', () => {
  let service: AuthService;

  const prismaMock = {
    veterinaria: {
      findFirst: vi.fn(),
    },
    veterinariaUsuario: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
  };

  const supabaseAdminMock = {
    createAuthUser: vi.fn(),
    deleteAuthUser: vi.fn(),
    signInWithPassword: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    getUserFromToken: vi.fn(),
    updateUserPassword: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: SupabaseAdminService, useValue: supabaseAdminMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('registers a clinic user in Supabase Auth and associates them to the clinic', async () => {
    prismaMock.veterinaria.findFirst.mockResolvedValue({
      id: 1n,
      nombre: 'Veterinaria San Roque',
    });
    supabaseAdminMock.createAuthUser.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'dra.lopez@sanroque.vet',
    });
    prismaMock.veterinariaUsuario.create.mockResolvedValue({
      id: 5n,
      userId: '11111111-1111-1111-1111-111111111111',
      veterinariaId: 1n,
      rol: 'veterinario',
      activo: true,
      createdAt: new Date('2026-12-10T04:00:00.000Z'),
    });

    const result = await service.registerVeterinariaUser({
      veterinariaId: 1,
      correo: 'Dra.Lopez@SanRoque.vet',
      clave: 'Password123!',
      rol: 'veterinario',
    });

    expect(result.veterinariaId).toBe('1');
    expect(result.rol).toBe('veterinario');
  });

  it('throws NotFoundException when veterinaria does not exist or is inactive', async () => {
    prismaMock.veterinaria.findFirst.mockResolvedValue(null);

    await expect(
      service.registerVeterinariaUser({
        veterinariaId: 999,
        correo: 'user@vet.com',
        clave: 'Password123!',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rolls back Supabase Auth user if saving veterinaria_usuarios fails', async () => {
    prismaMock.veterinaria.findFirst.mockResolvedValue({
      id: 1n,
      nombre: 'Veterinaria San Roque',
    });
    supabaseAdminMock.createAuthUser.mockResolvedValue({
      id: '22222222-2222-2222-2222-222222222222',
      email: 'rollback@sanroque.vet',
    });
    prismaMock.veterinariaUsuario.create.mockRejectedValue({
      code: 'P2002',
      message: 'Unique constraint failed',
    });

    await expect(
      service.registerVeterinariaUser({
        veterinariaId: 1,
        correo: 'rollback@sanroque.vet',
        clave: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);

    expect(supabaseAdminMock.deleteAuthUser).toHaveBeenCalledWith(
      '22222222-2222-2222-2222-222222222222',
    );
  });

  it('logs in a clinic user and returns session + clinic metadata', async () => {
    supabaseAdminMock.signInWithPassword.mockResolvedValue({
      accessToken: 'jwt-access',
      refreshToken: 'jwt-refresh',
      expiresIn: 3600,
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'dra.lopez@sanroque.vet',
    });
    prismaMock.veterinariaUsuario.findMany.mockResolvedValue([
      {
        veterinariaId: 1n,
        rol: 'veterinario',
        veterinaria: { nombre: 'Veterinaria San Roque' },
      },
    ]);

    const result = await service.loginVeterinariaUser({
      correo: 'Dra.Lopez@SanRoque.vet',
      clave: 'Password123!',
    });

    expect(result).toEqual({
      accessToken: 'jwt-access',
      refreshToken: 'jwt-refresh',
      expiresIn: 3600,
      tokenType: 'bearer',
      usuario: {
        userId: '11111111-1111-1111-1111-111111111111',
        correo: 'dra.lopez@sanroque.vet',
        veterinariaId: '1',
        veterinariaNombre: 'Veterinaria San Roque',
        rol: 'veterinario',
      },
    });
  });

  it('throws UnauthorizedException on invalid login credentials', async () => {
    supabaseAdminMock.signInWithPassword.mockRejectedValue({
      status: 400,
      message: 'Invalid login credentials',
    });

    await expect(
      service.loginVeterinariaUser({
        correo: 'dra.lopez@sanroque.vet',
        clave: 'WrongPassword',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('throws ForbiddenException when authenticated user has no active clinic membership', async () => {
    supabaseAdminMock.signInWithPassword.mockResolvedValue({
      accessToken: 'jwt-access',
      refreshToken: 'jwt-refresh',
      expiresIn: 3600,
      userId: '33333333-3333-3333-3333-333333333333',
      email: 'orphan@vet.com',
    });
    prismaMock.veterinariaUsuario.findMany.mockResolvedValue([]);

    await expect(
      service.loginVeterinariaUser({
        correo: 'orphan@vet.com',
        clave: 'Password123!',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('throws BadRequestException when user belongs to multiple clinics and omits veterinariaId', async () => {
    supabaseAdminMock.signInWithPassword.mockResolvedValue({
      accessToken: 'jwt-access',
      refreshToken: 'jwt-refresh',
      expiresIn: 3600,
      userId: '44444444-4444-4444-4444-444444444444',
      email: 'multi@vet.com',
    });
    prismaMock.veterinariaUsuario.findMany.mockResolvedValue([
      { veterinariaId: 1n, rol: 'admin', veterinaria: { nombre: 'Vet 1' } },
      { veterinariaId: 2n, rol: 'admin', veterinaria: { nombre: 'Vet 2' } },
    ]);

    await expect(
      service.loginVeterinariaUser({
        correo: 'multi@vet.com',
        clave: 'Password123!',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns generic message on password recovery even if Supabase throws (anti-enumeration)', async () => {
    supabaseAdminMock.resetPasswordForEmail.mockRejectedValue(
      new Error('User not found'),
    );

    const result = await service.requestPasswordRecovery({
      correo: 'noexiste@vet.com',
    });

    expect(result.message).toContain('Si el correo está registrado');
  });

  it('updates password when recovery accessToken is valid', async () => {
    supabaseAdminMock.getUserFromToken.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'dra.lopez@sanroque.vet',
    });
    supabaseAdminMock.updateUserPassword.mockResolvedValue(undefined);

    const result = await service.resetPassword({
      accessToken: 'valid-recovery-jwt',
      nuevaClave: 'NuevaClaveSegura123!',
    });

    expect(supabaseAdminMock.updateUserPassword).toHaveBeenCalledWith(
      '11111111-1111-1111-1111-111111111111',
      'NuevaClaveSegura123!',
    );
    expect(result.message).toBe('Contraseña actualizada correctamente');
  });

  it('throws UnauthorizedException when recovery accessToken is invalid or expired', async () => {
    supabaseAdminMock.getUserFromToken.mockRejectedValue(
      new Error('JWT expired'),
    );

    await expect(
      service.resetPassword({
        accessToken: 'expired-token',
        nuevaClave: 'NuevaClaveSegura123!',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
