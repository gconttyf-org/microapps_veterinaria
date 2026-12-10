import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Token de recuperación emitido por Supabase Auth',
  })
  @IsString()
  @IsNotEmpty()
  accessToken: string;

  @ApiProperty({ example: 'NuevaClaveSegura456', minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'La nueva clave debe tener al menos 8 caracteres' })
  @MaxLength(128)
  nuevaClave: string;
}
