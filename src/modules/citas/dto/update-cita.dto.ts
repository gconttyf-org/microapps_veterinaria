import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { CreateCitaDto } from './create-cita.dto.js';

export const CITA_ESTADOS = [
  'pendiente',
  'confirmada',
  'en_curso',
  'completada',
  'cancelada',
  'no_asistio',
] as const;

export type CitaEstado = (typeof CITA_ESTADOS)[number];

export class UpdateCitaDto extends PartialType(
  OmitType(CreateCitaDto, ['mascotaId'] as const),
) {
  @ApiPropertyOptional({ enum: CITA_ESTADOS, example: 'confirmada' })
  @IsOptional()
  @IsIn(CITA_ESTADOS)
  estado?: CitaEstado;
}
