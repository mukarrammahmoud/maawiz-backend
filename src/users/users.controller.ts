import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Role } from '../generated/prisma/client.js';
import { UsersService } from './users.service.js';
import { AssignFactoryDto } from './dto/assign-factory.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import type { JwtPayload as RequestUser } from '../auth/types/jwt-payload.js';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) { }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Post()
  create(@Req() req: Request & { user: RequestUser }, @Body() dto: CreateUserDto) {
    return this.usersService.create(req.user, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Get()
  findAll(@Req() req: Request & { user: RequestUser }) {
    return this.usersService.findAll(req.user);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get(':id')
  findOne(@Req() req: Request & { user: RequestUser }, @Param('id') id: string) {
    return this.usersService.findOne(req.user, id);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Patch(':id')
  update(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.update(req.user, id, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER)
  @Post(':id/assign-factory')
  assignFactory(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Body() dto: AssignFactoryDto,
  ) {
    return this.usersService.assignFactory(req.user, id, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Post(':id/offboard')
  offboard(@Req() req: Request & { user: RequestUser }, @Param('id') id: string) {
    return this.usersService.offboard(req.user, id);
  }

  @Roles(Role.SUPER_ADMIN, Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Get(':id/employment-history')
  getEmploymentHistory(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.usersService.getEmploymentHistory(req.user, id);
  }
}
