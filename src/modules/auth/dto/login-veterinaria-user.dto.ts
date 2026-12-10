import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
} from 'class-validator';

export class LoginVeterinariaUserDto {
  @ApiProperty({ example: 'dra.lopez@sanroque.vet' })
  @IsEmail()
  @MaxLength(200)
  correo: string;

  @ApiProperty({ example: 'MiClaveSegura123' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  clave: string;

  @ApiPropertyOptional({
    example: 1,
    description: 'Opcional si el usuario solo pertenece a una veterinaria',
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  veterinariaId?: number;
}
