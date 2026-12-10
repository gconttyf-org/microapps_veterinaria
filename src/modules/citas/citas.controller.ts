import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  CitasService,
  type CitaResponse,
  type SlotDisponible,
} from './citas.service.js';
import { CreateCitaDto } from './dto/create-cita.dto.js';
import { QueryDisponibilidadDto } from './dto/query-disponibilidad.dto.js';
import { UpdateCitaDto } from './dto/update-cita.dto.js';

@ApiTags('Citas')
@ApiBearerAuth()
@Controller('veterinarias/:veterinariaId/citas')
export class CitasController {
  constructor(private readonly citasService: CitasService) {}

  @Get('disponibilidad')
  @ApiOperation({ summary: 'Consultar horarios libres disponibles por fecha' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiResponse({ status: 200, description: 'Horarios libres encontrados' })
  getDisponibilidad(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Query() query: QueryDisponibilidadDto,
  ): Promise<SlotDisponible[]> {
    return this.citasService.getDisponibilidad(veterinariaId, query);
  }

  @Post()
  @ApiOperation({ summary: 'Reservar una cita en un horario disponible' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiResponse({ status: 201, description: 'Cita reservada' })
  @ApiResponse({ status: 404, description: 'Mascota no encontrada en la veterinaria' })
  @ApiResponse({ status: 409, description: 'Horario ya ocupado' })
  create(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Body() dto: CreateCitaDto,
  ): Promise<CitaResponse> {
    return this.citasService.create(veterinariaId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar citas de la veterinaria' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiResponse({ status: 200, description: 'Listado de citas' })
  findAll(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
  ): Promise<CitaResponse[]> {
    return this.citasService.findAllByVeterinaria(veterinariaId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener detalle de una cita' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiParam({ name: 'id', example: 1 })
  @ApiResponse({ status: 200, description: 'Detalle de la cita' })
  @ApiResponse({ status: 404, description: 'Cita no encontrada' })
  findOne(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<CitaResponse> {
    return this.citasService.findOne(veterinariaId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar o cancelar una cita' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiParam({ name: 'id', example: 1 })
  @ApiResponse({ status: 200, description: 'Cita actualizada' })
  @ApiResponse({ status: 404, description: 'Cita no encontrada' })
  @ApiResponse({ status: 409, description: 'Nuevo horario ya ocupado' })
  update(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCitaDto,
  ): Promise<CitaResponse> {
    return this.citasService.update(veterinariaId, id, dto);
  }
}
