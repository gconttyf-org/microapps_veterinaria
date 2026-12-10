import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateMascotaDto } from './create-mascota.dto.js';

export class UpdateMascotaDto extends PartialType(
  OmitType(CreateMascotaDto, ['clienteId'] as const),
) {}
