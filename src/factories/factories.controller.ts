import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { JwtPayload as RequestUser } from '../auth/types/jwt-payload.js';
import { Role } from '../generated/prisma/client.js';
import { CreateFactoryDto } from './dto/create-factory.dto.js';
import { UpdateFactoryDto } from './dto/update-factory.dto.js';
import { FactoriesService } from './factories.service.js';

@ApiTags('Factories')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('factories')
export class FactoriesController {
  constructor(private readonly factoriesService: FactoriesService) { }

  @Roles(Role.SUPER_ADMIN)
  @Post()
  @ApiOperation({ summary: 'إنشاء معمل جديد' })
  create(@Body() dto: CreateFactoryDto) {
    return this.factoriesService.create(dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get()
  @ApiOperation({ summary: 'عرض المعامل المتاحة للمستخدم' })
  findAll(@Req() req: Request & { user: RequestUser }) {
    return this.factoriesService.findAll(req.user);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get(':id')
  @ApiOperation({ summary: 'عرض بيانات معمل محدد' })
  findOne(@Req() req: Request & { user: RequestUser }, @Param('id') id: string) {
    return this.factoriesService.findOne(req.user, id);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER)
  @Patch(':id')
  @ApiOperation({ summary: 'تحديث بيانات المعمل أو حالته' })
  update(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Body() dto: UpdateFactoryDto,
  ) {
    return this.factoriesService.update(req.user, id, dto);
  }
}
