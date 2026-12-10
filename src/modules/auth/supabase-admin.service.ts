import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseSessionResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  userId: string;
  email: string;
}

/**
 * Encapsulates Supabase Auth clients:
 * - adminClient (SUPABASE_SECRET_KEY) for user provisioning & password updates
 * - publicClient (SUPABASE_PUBLISHABLE_KEY) for sign-in & recovery email flows
 */
@Injectable()
export class SupabaseAdminService {
  private readonly adminClient: SupabaseClient;
  private readonly publicClient: SupabaseClient;

  constructor(configService: ConfigService) {
    const url = configService.getOrThrow<string>('SUPABASE_URL');
    const secretKey = configService.getOrThrow<string>('SUPABASE_SECRET_KEY');
    const publishableKey = configService.getOrThrow<string>(
      'SUPABASE_PUBLISHABLE_KEY',
    );

    const clientOptions = {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    };

    this.adminClient = createClient(url, secretKey, clientOptions);
    this.publicClient = createClient(url, publishableKey, clientOptions);
  }

  async createAuthUser(params: {
    email: string;
    password: string;
    veterinariaId: number;
    rol: string;
  }): Promise<{ id: string; email: string }> {
    const { data, error } = await this.adminClient.auth.admin.createUser({
      email: params.email,
      password: params.password,
      email_confirm: true,
      app_metadata: {
        veterinaria_id: params.veterinariaId,
        rol: params.rol,
      },
    });

    if (error || !data.user) {
      throw error ?? new Error('No se pudo crear el usuario en Supabase Auth');
    }

    return {
      id: data.user.id,
      email: data.user.email ?? params.email,
    };
  }

  async deleteAuthUser(userId: string): Promise<void> {
    const { error } = await this.adminClient.auth.admin.deleteUser(userId);
    if (error) {
      throw error;
    }
  }

  async signInWithPassword(params: {
    email: string;
    password: string;
  }): Promise<SupabaseSessionResult> {
    const { data, error } = await this.publicClient.auth.signInWithPassword({
      email: params.email,
      password: params.password,
    });

    if (error || !data.session || !data.user) {
      throw error ?? new Error('Credenciales inválidas');
    }

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresIn: data.session.expires_in,
      userId: data.user.id,
      email: data.user.email ?? params.email,
    };
  }

  async resetPasswordForEmail(
    email: string,
    redirectTo?: string,
  ): Promise<void> {
    const { error } = await this.publicClient.auth.resetPasswordForEmail(
      email,
      redirectTo ? { redirectTo } : undefined,
    );
    if (error) {
      throw error;
    }
  }

  async getUserFromToken(accessToken: string): Promise<{ id: string; email: string }> {
    const { data, error } = await this.adminClient.auth.getUser(accessToken);
    if (error || !data.user) {
      throw error ?? new Error('Token inválido o expirado');
    }
    return {
      id: data.user.id,
      email: data.user.email ?? '',
    };
  }

  async updateUserPassword(userId: string, newPassword: string): Promise<void> {
    const { error } = await this.adminClient.auth.admin.updateUserById(userId, {
      password: newPassword,
    });
    if (error) {
      throw error;
    }
  }

  async updateAuthUser(params: {
    userId: string;
    email?: string;
    password?: string;
    veterinariaId: number;
    rol?: string;
  }): Promise<{ id: string; email: string }> {
    const { data, error } = await this.adminClient.auth.admin.updateUserById(
      params.userId,
      {
        ...(params.email !== undefined ? { email: params.email, email_confirm: true } : {}),
        ...(params.password !== undefined ? { password: params.password } : {}),
        ...(params.rol !== undefined
          ? {
              app_metadata: {
                veterinaria_id: params.veterinariaId,
                rol: params.rol,
              },
            }
          : {}),
      },
    );

    if (error || !data.user) {
      throw error ?? new Error('No se pudo actualizar el usuario en Supabase Auth');
    }

    return {
      id: data.user.id,
      email: data.user.email ?? params.email ?? '',
    };
  }

  async setUserBanStatus(userId: string, blocked: boolean): Promise<void> {
    const { error } = await this.adminClient.auth.admin.updateUserById(userId, {
      ban_duration: blocked ? '876000h' : 'none',
    });
    if (error) {
      throw error;
    }
  }
}
