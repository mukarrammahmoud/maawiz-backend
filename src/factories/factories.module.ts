import { Module } from '@nestjs/common';
import { FactoriesService } from './factories.service.js';
import { FactoriesController } from './factories.controller.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [FactoriesController],
  providers: [FactoriesService],
  exports: [FactoriesService],

})
export class FactoriesModule { }

