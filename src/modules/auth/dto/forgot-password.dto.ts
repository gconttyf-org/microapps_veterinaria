import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsUrl, MaxLength } from 'class-validator';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'dra.lopez@sanroque.vet' })
  @IsEmail()
  @MaxLength(200)
  correo: string;

  @ApiPropertyOptional({
    example: 'http://localhost:5173/reset-password',
    description: 'URL de redirección tras abrir el enlace de recuperación',
  })
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(500)
  redirectTo?: string;
}
