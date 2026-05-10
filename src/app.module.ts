import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import cors from 'cors';
import helmet from 'helmet';
import { PrismaModule } from './prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthModule } from './modules/auth/auth.module';
import { UserModule } from './modules/user/user.module';
import { FamilyModule } from './modules/family/family.module';
import { ReceiptModule } from './modules/receipt/receipt.module';
import { FridgeModule } from './modules/fridge/fridge.module';
import { NotificationModule } from './modules/notification/notification.module';
import { RecipeModule } from './modules/recipe/recipe.module';
import { StatsModule } from './modules/stats/stats.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    UserModule,
    FamilyModule,
    ReceiptModule,
    FridgeModule,
    NotificationModule,
    RecipeModule,
    StatsModule,
  ],
})
export class AppModule implements NestModule{
  configure(consumer: MiddlewareConsumer) {
      consumer
      .apply(cors(),helmet())
      .forRoutes('*')
  }
}
