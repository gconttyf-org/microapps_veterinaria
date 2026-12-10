import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateClienteDto {
  @ApiProperty({ example: 'Carlos Pérez' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre: string;

  @ApiProperty({ example: '+51 987654321' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  telefonoMovil: string;

  @ApiProperty({ example: 'carlos.perez@example.com' })
  @IsEmail()
  @MaxLength(200)
  correo: string;
}
