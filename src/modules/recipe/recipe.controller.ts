import {
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SuggestRecipesQueryDto } from './dto/suggest-recipes.dto';
import { RecipeService } from './recipe.service';

type AuthedRequest = Request & { user: { id: string } };

@Controller('recipes')
@UseGuards(JwtAuthGuard)
export class RecipeController {
  constructor(private readonly recipeService: RecipeService) {}

  /**
   * GET /api/recipes/suggestions
   * Query:
   *   scope=PERSONAL|FAMILY|ALL (default ALL)
   *   refresh=true (force call Gemini, bỏ cache 2h)
   */
  @Get('suggestions')
  suggest(
    @Req() req: AuthedRequest,
    @Query() query: SuggestRecipesQueryDto,
  ) {
    return this.recipeService.suggest(req.user.id, {
      scope: query.scope,
      refresh: query.refresh,
    });
  }

  /**
   * GET /api/recipes/expiring-suggestions
   * Gợi ý món ưu tiên các thực phẩm sắp hết hạn (0..3 ngày).
   *
   * Query:
   *   scope=PERSONAL|FAMILY|ALL (default ALL)
   *   refresh=true (force call Gemini, bỏ cache 2h)
   */
  @Get('expiring-suggestions')
  suggestExpiringSoon(
    @Req() req: AuthedRequest,
    @Query() query: SuggestRecipesQueryDto,
  ) {
    return this.recipeService.suggestExpiringSoon(req.user.id, {
      scope: query.scope,
      refresh: query.refresh,
    });
  }
}
