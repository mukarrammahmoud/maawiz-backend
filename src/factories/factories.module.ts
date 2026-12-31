import { Module } from '@nestjs/common';
import { FactoriesService } from './factories.service.js';
import { FactoriesController } from './factories.controller.js';

@Module({
  controllers: [FactoriesController],
  providers: [FactoriesService],
})
export class FactoriesModule {}
