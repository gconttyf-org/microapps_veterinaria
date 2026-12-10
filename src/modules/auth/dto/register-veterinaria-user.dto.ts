import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export const VETERINARIA_ROLES = ['admin', 'veterinario', 'recepcion'] as const;
export type VeterinariaRol = (typeof VETERINARIA_ROLES)[number];

export class RegisterVeterinariaUserDto {
  @ApiProperty({ example: 1, description: 'ID de la veterinaria asociada' })
  @IsInt()
  @IsPositive()
  veterinariaId: number;

  @ApiProperty({ example: 'dra.lopez@sanroque.vet' })
  @IsEmail()
  @MaxLength(200)
  correo: string;

  @ApiProperty({ example: 'MiClaveSegura123', minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'La clave debe tener al menos 8 caracteres' })
  @MaxLength(128)
  clave: string;

  @ApiPropertyOptional({
    enum: VETERINARIA_ROLES,
    default: 'recepcion',
    example: 'veterinario',
  })
  @IsOptional()
  @IsIn(VETERINARIA_ROLES)
  rol?: VeterinariaRol;
}
