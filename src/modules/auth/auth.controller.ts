import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator.js';
import {
  AuthService,
  type LoginVeterinariaUserResponse,
  type MessageResponse,
  type RegisterVeterinariaUserResponse,
} from './auth.service.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginVeterinariaUserDto } from './dto/login-veterinaria-user.dto.js';
import { RegisterVeterinariaUserDto } from './dto/register-veterinaria-user.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';

@ApiTags('Auth')
@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('registro')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registrar usuario de veterinaria en Supabase Auth' })
  @ApiResponse({ status: 201, description: 'Usuario registrado y asociado' })
  @ApiResponse({ status: 404, description: 'Veterinaria no encontrada' })
  @ApiResponse({ status: 409, description: 'Correo ya registrado' })
  register(
    @Body() dto: RegisterVeterinariaUserDto,
  ): Promise<RegisterVeterinariaUserResponse> {
    return this.authService.registerVeterinariaUser(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Iniciar sesión de usuario de veterinaria' })
  @ApiResponse({ status: 200, description: 'Sesión iniciada correctamente' })
  @ApiResponse({ status: 401, description: 'Credenciales inválidas' })
  @ApiResponse({ status: 403, description: 'Usuario bloqueado o sin clínica activa' })
  login(
    @Body() dto: LoginVeterinariaUserDto,
  ): Promise<LoginVeterinariaUserResponse> {
    return this.authService.loginVeterinariaUser(dto);
  }

  @Post('recuperar-clave')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Solicitar correo de recuperación de contraseña' })
  @ApiResponse({ status: 200, description: 'Instrucciones enviadas si el correo existe' })
  requestPasswordRecovery(
    @Body() dto: ForgotPasswordDto,
  ): Promise<MessageResponse> {
    return this.authService.requestPasswordRecovery(dto);
  }

  @Post('restablecer-clave')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Actualizar contraseña con token de recuperación' })
  @ApiResponse({ status: 200, description: 'Contraseña actualizada correctamente' })
  @ApiResponse({ status: 401, description: 'Token inválido o expirado' })
  resetPassword(@Body() dto: ResetPasswordDto): Promise<MessageResponse> {
    return this.authService.resetPassword(dto);
  }
}
