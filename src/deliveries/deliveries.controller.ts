import {
  Body,
  Controller,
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
import { DeliveriesService } from './deliveries.service.js';
import { CreateDeliveryDto } from './dto/create-delivery.dto.js';
import { QueryDeliveriesDto } from './dto/query-deliveries.dto.js';
import { ReviewDeliveryDto } from './dto/review-delivery.dto.js';

@ApiTags('Deliveries')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly deliveriesService: DeliveriesService) { }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Post()
  @ApiOperation({ summary: 'تسجيل تسليم إنتاج جديد' })
  create(
    @Req() req: Request & { user: RequestUser },
    @Body() dto: CreateDeliveryDto,
  ) {
    return this.deliveriesService.create(req.user, dto);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get()
  @ApiOperation({ summary: 'عرض قائمة التسليمات مع الفلترة' })
  findAll(
    @Req() req: Request & { user: RequestUser },
    @Query() query: QueryDeliveriesDto,
  ) {
    return this.deliveriesService.findAll(req.user, query);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get(':id')
  @ApiOperation({ summary: 'عرض تفاصيل تسليم محدد' })
  findOne(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.deliveriesService.findOne(req.user, id);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Patch(':id/review')
  @ApiOperation({ summary: 'اعتماد أو رفض تسليم إنتاج' })
  review(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Body() dto: ReviewDeliveryDto,
  ) {
    return this.deliveriesService.review(req.user, id, dto);
  }
}
