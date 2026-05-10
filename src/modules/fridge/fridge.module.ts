import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { FridgeController } from './fridge.controller';
import { FridgeService } from './fridge.service';
import { CategoryController } from './category.controller';

@Module({
  imports: [PrismaModule],
  controllers: [FridgeController, CategoryController],
  providers: [FridgeService],
  exports: [FridgeService],
})
export class FridgeModule {}
