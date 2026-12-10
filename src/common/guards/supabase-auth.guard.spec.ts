import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { SupabaseAdminService } from '../../modules/auth/supabase-admin.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  type AuthenticatedRequest,
  SupabaseAuthGuard,
} from './supabase-auth.guard.js';

function createMockContext(request: Partial<AuthenticatedRequest>): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('SupabaseAuthGuard', () => {
  let guard: SupabaseAuthGuard;

  const reflectorMock = {
    getAllAndOverride: vi.fn(),
  };

  const supabaseAdminMock = {
    getUserFromToken: vi.fn(),
  };

  const prismaMock = {
    veterinariaUsuario: {
      findFirst: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupabaseAuthGuard,
        { provide: Reflector, useValue: reflectorMock },
        { provide: SupabaseAdminService, useValue: supabaseAdminMock },
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    guard = module.get<SupabaseAuthGuard>(SupabaseAuthGuard);
  });

  it('allows @Public() routes without Authorization header', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(true);
    const ctx = createMockContext({ headers: {} });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(supabaseAdminMock.getUserFromToken).not.toHaveBeenCalled();
  });

  it('rejects requests without Authorization header', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(false);
    const ctx = createMockContext({ headers: {}, params: {} });

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects requests with non-Bearer Authorization scheme', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(false);
    const ctx = createMockContext({
      headers: { authorization: 'Basic abc123' },
      params: {},
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects requests with invalid or expired JWT', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(false);
    supabaseAdminMock.getUserFromToken.mockRejectedValue(new Error('Invalid JWT'));
    const ctx = createMockContext({
      headers: { authorization: 'Bearer invalid-token' },
      params: {},
      method: 'GET',
      url: '/api/health',
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('allows valid JWT with active membership in :veterinariaId', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(false);
    supabaseAdminMock.getUserFromToken.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'dra.lopez@sanroque.vet',
    });
    prismaMock.veterinariaUsuario.findFirst.mockResolvedValue({ rol: 'veterinario' });

    const req: Partial<AuthenticatedRequest> = {
      headers: { authorization: 'Bearer valid-jwt' },
      params: { veterinariaId: '1' },
    };
    const ctx = createMockContext(req);

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.user).toEqual({
      userId: '11111111-1111-1111-1111-111111111111',
      email: 'dra.lopez@sanroque.vet',
      veterinariaId: '1',
      rol: 'veterinario',
    });
  });

  it('throws ForbiddenException if user has no active membership in :veterinariaId', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(false);
    supabaseAdminMock.getUserFromToken.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'dra.lopez@sanroque.vet',
    });
    prismaMock.veterinariaUsuario.findFirst.mockResolvedValue(null);

    const ctx = createMockContext({
      headers: { authorization: 'Bearer valid-jwt' },
      params: { veterinariaId: '2' },
      method: 'GET',
      url: '/api/veterinarias/2/clientes',
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });
});
