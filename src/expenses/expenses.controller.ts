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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { JwtPayload as RequestUser } from '../auth/types/jwt-payload.js';
import { Role } from '../generated/prisma/client.js';
import { CreateExpenseDto } from './dto/create-expense.dto.js';
import { QueryExpensesDto } from './dto/query-expenses.dto.js';
import { UpdateExpenseDto } from './dto/update-expense.dto.js';
import { ExpensesService } from './expenses.service.js';

@ApiTags('Expenses')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) { }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Post()
  @ApiOperation({ summary: 'إضافة مصروف أو سلفة لعامل' })
  create(
    @Req() req: Request & { user: RequestUser },
    @Body() dto: CreateExpenseDto,
  ) {
    return this.expensesService.create(req.user, dto);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get()
  @ApiOperation({ summary: 'عرض قائمة المصروفات مع الفلترة' })
  findAll(
    @Req() req: Request & { user: RequestUser },
    @Query() query: QueryExpensesDto,
  ) {
    return this.expensesService.findAll(req.user, query);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get(':id')
  @ApiOperation({ summary: 'عرض تفاصيل مصروف محدد' })
  findOne(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.expensesService.findOne(req.user, id);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Patch(':id')
  @ApiOperation({ summary: 'تعديل مصروف غير مصفّى' })
  update(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.expensesService.update(req.user, id, dto);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Delete(':id')
  @ApiOperation({ summary: 'حذف مصروف غير مصفّى' })
  remove(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.expensesService.remove(req.user, id);
  }
}
