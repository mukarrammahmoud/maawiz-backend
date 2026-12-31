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
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { JwtPayload as RequestUser } from '../auth/types/jwt-payload.js';
import { Role } from '../generated/prisma/client.js';
import { CategoriesService } from './categories.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { PreviewPriceImpactDto } from './dto/preview-price-impact.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@ApiTags('Categories')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) { }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Post()
  @ApiOperation({ summary: 'إنشاء صنف جديد' })
  create(
    @Req() req: Request & { user: RequestUser },
    @Body() dto: CreateCategoryDto,
  ) {
    return this.categoriesService.create(req.user, dto);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get()
  @ApiOperation({ summary: 'عرض الأصناف المتاحة للمعمل' })
  findAll(@Req() req: Request & { user: RequestUser }) {
    return this.categoriesService.findAll(req.user);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get(':id')
  @ApiOperation({ summary: 'عرض تفاصيل صنف' })
  findOne(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.categoriesService.findOne(req.user, id);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Patch(':id')
  @ApiOperation({ summary: 'تحديث صنف أو سعره' })
  update(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(req.user, id, dto);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Get(':id/price-impact')
  @ApiOperation({ summary: 'معاينة أثر تغيير السعر بأثر رجعي (Dry-Run)' })
  @ApiQuery({ name: 'proposedPrice', type: Number, example: 1800 })
  previewPriceImpact(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Query() query: PreviewPriceImpactDto,
  ) {
    return this.categoriesService.previewPriceImpact(
      req.user,
      id,
      query.proposedPrice,
    );
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Get(':id/price-history')
  @ApiOperation({ summary: 'عرض سجل تغييرات الأسعار' })
  getPriceHistory(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.categoriesService.getPriceHistory(req.user, id);
  }
}
