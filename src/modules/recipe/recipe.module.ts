import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { RecipeController } from './recipe.controller';
import { RecipeService } from './recipe.service';
import { RecipeAiService } from './recipe-ai.service';

@Module({
  imports: [PrismaModule],
  controllers: [RecipeController],
  providers: [RecipeService, RecipeAiService],
  exports: [RecipeService],
})
export class RecipeModule {}
