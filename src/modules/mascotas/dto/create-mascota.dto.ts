import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateMascotaDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @IsPositive()
  clienteId: number;

  @ApiProperty({ example: 'Firulais' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre: string;

  @ApiProperty({ example: 'perro' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  especie: string;

  @ApiPropertyOptional({ example: 'Golden Retriever' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  raza?: string;

  @ApiPropertyOptional({ example: '2023-05-10' })
  @IsOptional()
  @IsDateString()
  fechaNacimiento?: string;

  @ApiPropertyOptional({ enum: ['macho', 'hembra'], example: 'macho' })
  @IsOptional()
  @IsIn(['macho', 'hembra'])
  sexo?: 'macho' | 'hembra';

  @ApiPropertyOptional({ example: 24.5 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  pesoKg?: number;

  @ApiPropertyOptional({ example: 'Alérgico al pollo' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notas?: string;
}
