import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateCitaDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @IsPositive()
  mascotaId: number;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @IsInt()
  @IsPositive()
  servicioId?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @IsPositive()
  veterinarioId?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @IsPositive()
  promocionId?: number;

  @ApiProperty({ example: '2026-12-10' })
  @IsDateString()
  fecha: string;

  @ApiProperty({ example: '09:30', description: 'Formato HH:mm o HH:mm:ss' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'hora debe tener formato HH:mm o HH:mm:ss',
  })
  hora: string;

  @ApiPropertyOptional({ example: 'Vacuna anual' })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  motivo?: string;

  @ApiPropertyOptional({ example: 'Primera visita' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notas?: string;
}
