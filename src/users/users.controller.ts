import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { JwtPayload as RequestUser } from '../auth/types/jwt-payload.js';
import { Role } from '../generated/prisma/client.js';
import { AssignFactoryDto } from './dto/assign-factory.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) { }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Post()
  @ApiOperation({ summary: 'إنشاء مستخدم أو عامل جديد' })
  create(@Req() req: Request & { user: RequestUser }, @Body() dto: CreateUserDto) {
    return this.usersService.create(req.user, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Get()
  @ApiOperation({ summary: 'عرض قائمة المستخدمين ضمن النطاق المسموح' })
  findAll(@Req() req: Request & { user: RequestUser }) {
    return this.usersService.findAll(req.user);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get(':id')
  @ApiOperation({ summary: 'عرض بيانات مستخدم محدد' })
  findOne(@Req() req: Request & { user: RequestUser }, @Param('id') id: string) {
    return this.usersService.findOne(req.user, id);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Patch(':id')
  @ApiOperation({ summary: 'تحديث بيانات أو دور مستخدم' })
  update(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.update(req.user, id, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER)
  @Post(':id/assign-factory')
  @ApiOperation({ summary: 'نقل أو تعيين مستخدم في معمل' })
  assignFactory(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Body() dto: AssignFactoryDto,
  ) {
    return this.usersService.assignFactory(req.user, id, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Post(':id/offboard')
  @ApiOperation({ summary: 'إنهاء خدمة مستخدم وإغلاق سجل التوظيف' })
  offboard(@Req() req: Request & { user: RequestUser }, @Param('id') id: string) {
    return this.usersService.offboard(req.user, id);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Get(':id/employment-history')
  @ApiOperation({ summary: 'عرض سجل التوظيف للمستخدم' })
  getEmploymentHistory(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.usersService.getEmploymentHistory(req.user, id);
  }
}
