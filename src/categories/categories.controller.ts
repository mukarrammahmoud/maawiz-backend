import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CategoriesService, type RequestUser } from './categories.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import type { UpdateCategoryDto } from './dto/update-category.dto.js';

@UseGuards(JwtAuthGuard)
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) { }

  @Post()
  create(
    @Req() req: Request & { user: RequestUser },
    @Body() dto: CreateCategoryDto,
  ) {
    return this.categoriesService.create(req.user, dto);
  }

  @Get()
  findAll(@Req() req: Request & { user: RequestUser }) {
    return this.categoriesService.findAll(req.user);
  }

  @Get(':id')
  findOne(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.categoriesService.findOne(req.user, id);
  }

  @Patch(':id')
  update(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(req.user, id, dto);
  }

  @Get(':id/price-history')
  getPriceHistory(
    @Req() req: Request & { user: RequestUser },
    @Param('id') id: string,
  ) {
    return this.categoriesService.getPriceHistory(req.user, id);
  }
}
