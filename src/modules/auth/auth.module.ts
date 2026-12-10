import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { SupabaseAdminService } from './supabase-admin.service.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, SupabaseAdminService],
  exports: [AuthService, SupabaseAdminService],
})
export class AuthModule {}
