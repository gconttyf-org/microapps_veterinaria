import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  VETERINARIA_ROLES,
  type VeterinariaRol,
} from '../../auth/dto/register-veterinaria-user.dto.js';

export class UpdateVeterinariaUserDto {
  @ApiPropertyOptional({ example: 'nuevo.correo@sanroque.vet' })
  @IsOptional()
  @IsEmail()
  @MaxLength(200)
  correo?: string;

  @ApiPropertyOptional({ example: 'NuevaClaveSegura789', minLength: 8 })
  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'La clave debe tener al menos 8 caracteres' })
  @MaxLength(128)
  clave?: string;

  @ApiPropertyOptional({ enum: VETERINARIA_ROLES, example: 'admin' })
  @IsOptional()
  @IsIn(VETERINARIA_ROLES)
  rol?: VeterinariaRol;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
