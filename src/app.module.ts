import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AuthModule } from "./auth/auth.module.js";
import { PrismaModule } from "./prisma.module.js";
import { CategoriesModule } from './categories/categories.module.js';
import { DeliveriesModule } from './deliveries/deliveries.module.js';
import { ExpensesModule } from './expenses/expenses.module.js';
import { SettlementsModule } from './settlements/settlements.module.js';
import { FactoriesModule } from './factories/factories.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    CategoriesModule,
    DeliveriesModule,
    ExpensesModule,
    SettlementsModule,
    FactoriesModule,
    UsersModule,
  ],
})
export class AppModule { }
