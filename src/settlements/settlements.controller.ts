import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Role } from '../generated/prisma/client.js';
import { SettlementsService } from './settlements.service.js';
import { CreateSettlementDto } from './dto/create-settlement.dto.js';
import { QuerySettlementsDto } from './dto/query-settlements.dto.js';
import type { JwtPayload as RequestUser } from '../auth/types/jwt-payload.js';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('settlements')
export class SettlementsController {
  constructor(private readonly settlementsService: SettlementsService) { }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Post()
  open(
    @Req() req: Request & { user: RequestUser },
    @Body() dto: CreateSettlementDto,
  ) {
    return this.settlementsService.open(req.user, dto);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get()
  findAll(
    @Req() req: Request & { user: RequestUser },
    @Query() query: QuerySettlementsDto,
  ) {
    return this.settlementsService.findAll(req.user, query);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get(':id')
  findOne(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.settlementsService.findOne(req.user, id);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Post(':id/recalculate')
  recalculate(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.settlementsService.recalculate(req.user, id);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Post(':id/settle')
  settle(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.settlementsService.settle(req.user, id);
  }
}
