import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CreateMascotaDto } from './dto/create-mascota.dto.js';
import { UpdateMascotaDto } from './dto/update-mascota.dto.js';
import { MascotasService, type MascotaResponse } from './mascotas.service.js';

@ApiTags('Mascotas')
@ApiBearerAuth()
@Controller('veterinarias/:veterinariaId/mascotas')
export class MascotasController {
  constructor(private readonly mascotasService: MascotasService) {}

  @Post()
  @ApiOperation({ summary: 'Registrar mascota en la veterinaria' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiResponse({ status: 201, description: 'Mascota registrada' })
  @ApiResponse({ status: 400, description: 'Cliente inválido para la veterinaria' })
  create(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Body() dto: CreateMascotaDto,
  ): Promise<MascotaResponse> {
    return this.mascotasService.create(veterinariaId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar mascotas activas de la veterinaria' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiResponse({ status: 200, description: 'Listado de mascotas' })
  findAll(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
  ): Promise<MascotaResponse[]> {
    return this.mascotasService.findAllByVeterinaria(veterinariaId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener detalle de una mascota' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiParam({ name: 'id', example: 1 })
  @ApiResponse({ status: 200, description: 'Detalle de la mascota' })
  @ApiResponse({ status: 404, description: 'Mascota no encontrada' })
  findOne(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<MascotaResponse> {
    return this.mascotasService.findOne(veterinariaId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar datos de una mascota' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiParam({ name: 'id', example: 1 })
  @ApiResponse({ status: 200, description: 'Mascota actualizada' })
  @ApiResponse({ status: 404, description: 'Mascota no encontrada' })
  update(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMascotaDto,
  ): Promise<MascotaResponse> {
    return this.mascotasService.update(veterinariaId, id, dto);
  }
}
