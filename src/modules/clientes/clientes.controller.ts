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
import { ClientesService, type ClienteResponse } from './clientes.service.js';
import { CreateClienteDto } from './dto/create-cliente.dto.js';
import { UpdateClienteDto } from './dto/update-cliente.dto.js';

@ApiTags('Clientes')
@ApiBearerAuth()
@Controller('veterinarias/:veterinariaId/clientes')
export class ClientesController {
  constructor(private readonly clientesService: ClientesService) {}

  @Post()
  @ApiOperation({ summary: 'Crear cliente en la veterinaria' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiResponse({ status: 201, description: 'Cliente creado' })
  @ApiResponse({ status: 409, description: 'Correo duplicado en la veterinaria' })
  create(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Body() dto: CreateClienteDto,
  ): Promise<ClienteResponse> {
    return this.clientesService.create(veterinariaId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar clientes de la veterinaria' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiResponse({ status: 200, description: 'Listado de clientes' })
  findAll(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
  ): Promise<ClienteResponse[]> {
    return this.clientesService.findAllByVeterinaria(veterinariaId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener detalle de un cliente' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiParam({ name: 'id', example: 1 })
  @ApiResponse({ status: 200, description: 'Detalle del cliente' })
  @ApiResponse({ status: 404, description: 'Cliente no encontrado' })
  findOne(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ClienteResponse> {
    return this.clientesService.findOne(veterinariaId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar datos de un cliente' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiParam({ name: 'id', example: 1 })
  @ApiResponse({ status: 200, description: 'Cliente actualizado' })
  @ApiResponse({ status: 404, description: 'Cliente no encontrado' })
  update(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateClienteDto,
  ): Promise<ClienteResponse> {
    return this.clientesService.update(veterinariaId, id, dto);
  }
}
