import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UpdateVeterinariaUserDto } from './dto/update-veterinaria-user.dto.js';
import {
  UsuariosService,
  type VeterinariaUsuarioResponse,
} from './usuarios.service.js';

@ApiTags('Usuarios')
@ApiBearerAuth()
@Controller('veterinarias/:veterinariaId/usuarios')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar usuarios de la veterinaria' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiResponse({ status: 200, description: 'Listado de usuarios' })
  findAll(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
  ): Promise<VeterinariaUsuarioResponse[]> {
    return this.usuariosService.findAllByVeterinaria(veterinariaId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener detalle de un usuario de veterinaria' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiParam({ name: 'id', example: 1 })
  @ApiResponse({ status: 200, description: 'Detalle del usuario' })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado' })
  findOne(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<VeterinariaUsuarioResponse> {
    return this.usuariosService.findOne(veterinariaId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar usuario de veterinaria' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiParam({ name: 'id', example: 1 })
  @ApiResponse({ status: 200, description: 'Usuario actualizado' })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado' })
  @ApiResponse({ status: 409, description: 'Correo ya en uso' })
  update(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateVeterinariaUserDto,
  ): Promise<VeterinariaUsuarioResponse> {
    return this.usuariosService.update(veterinariaId, id, dto);
  }

  @Patch(':id/bloquear')
  @ApiOperation({ summary: 'Bloquear usuario de veterinaria (en lugar de eliminar)' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiParam({ name: 'id', example: 1 })
  @ApiResponse({ status: 200, description: 'Usuario bloqueado' })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado' })
  bloquear(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<VeterinariaUsuarioResponse> {
    return this.usuariosService.bloquear(veterinariaId, id);
  }

  @Patch(':id/desbloquear')
  @ApiOperation({ summary: 'Desbloquear usuario de veterinaria' })
  @ApiParam({ name: 'veterinariaId', example: 1 })
  @ApiParam({ name: 'id', example: 1 })
  @ApiResponse({ status: 200, description: 'Usuario desbloqueado' })
  @ApiResponse({ status: 404, description: 'Usuario no encontrado' })
  desbloquear(
    @Param('veterinariaId', ParseIntPipe) veterinariaId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<VeterinariaUsuarioResponse> {
    return this.usuariosService.desbloquear(veterinariaId, id);
  }
}
