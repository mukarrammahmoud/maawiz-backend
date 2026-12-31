import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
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
import { ExpensesService } from './expenses.service.js';
import { CreateExpenseDto } from './dto/create-expense.dto.js';
import { QueryExpensesDto } from './dto/query-expenses.dto.js';
import { UpdateExpenseDto } from './dto/update-expense.dto.js';
import type { JwtPayload as RequestUser } from '../auth/types/jwt-payload.js';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) { }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Post()
  create(
    @Req() req: Request & { user: RequestUser },
    @Body() dto: CreateExpenseDto,
  ) {
    return this.expensesService.create(req.user, dto);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get()
  findAll(
    @Req() req: Request & { user: RequestUser },
    @Query() query: QueryExpensesDto,
  ) {
    return this.expensesService.findAll(req.user, query);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get(':id')
  findOne(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.expensesService.findOne(req.user, id);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Patch(':id')
  update(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.expensesService.update(req.user, id, dto);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Delete(':id')
  remove(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.expensesService.remove(req.user, id);
  }
}
