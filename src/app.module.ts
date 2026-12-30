import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AppController } from "./app.controller.js";
import { AuthModule } from "./auth/auth.module.js";
import { PrismaModule } from "./prisma.module.js";
import { CategoriesModule } from './categories/categories.module.js';
import { DeliveriesModule } from './deliveries/deliveries.module.js';
import { ExpensesModule } from './expenses/expenses.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    CategoriesModule,
    DeliveriesModule,
    ExpensesModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
