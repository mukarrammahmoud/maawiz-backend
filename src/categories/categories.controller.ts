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
import type { Request } from 'express';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Role } from '../generated/prisma/client.js';
import { CategoriesService, } from './categories.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';
import type { PreviewPriceImpactDto } from './dto/preview-price-impact.dto.js';
import type { JwtPayload as RequestUser } from '../auth/types/jwt-payload.js';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) { }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Post()
  create(
    @Req() req: Request & { user: RequestUser },
    @Body() dto: CreateCategoryDto,
  ) {
    return this.categoriesService.create(req.user, dto);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get()
  findAll(@Req() req: Request & { user: RequestUser }) {
    return this.categoriesService.findAll(req.user);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER, Role.WORKER)
  @Get(':id')
  findOne(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.categoriesService.findOne(req.user, id);
  }

  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Patch(':id')
  update(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(req.user, id, dto);
  }
  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Get(':id/price-impact')
  previewPriceImpact(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Query() query: PreviewPriceImpactDto,
  ) {
    return this.categoriesService.previewPriceImpact

      (
        req.user,
        id,
        query.proposedPrice,
      );
  }


  @Roles(Role.FACTORY_OWNER, Role.FACTORY_MANAGER)
  @Get(':id/price-history')
  getPriceHistory(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.categoriesService.getPriceHistory(req.user, id);
  }
}
