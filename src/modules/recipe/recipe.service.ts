import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { computeFreshness } from '../fridge/fridge.constants';
import {
  AvailableIngredient,
  RecipeAiService,
  SuggestedRecipe,
} from './recipe-ai.service';

interface CacheEntry {
  recipes: SuggestedRecipe[];
  ingredientIds: string[];
  generatedAt: Date;
}

const CACHE_TTL_MS = 2 * 60 * 60 * 1000; // 2h

@Injectable()
export class RecipeService {
  private readonly logger = new Logger(RecipeService.name);
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: RecipeAiService,
  ) {}

  async suggest(
    userId: string,
    options: { scope?: 'PERSONAL' | 'FAMILY' | 'ALL'; refresh?: boolean } = {},
  ) {
    const scope = options.scope ?? 'ALL';
    const cacheKey = `${userId}:${scope}`;

    // 1. Check cache nếu không force refresh
    if (!options.refresh) {
      const cached = this.cache.get(cacheKey);
      if (cached && Date.now() - cached.generatedAt.getTime() < CACHE_TTL_MS) {
        this.logger.log(`[${userId}] Returning cached recipes`);
        return {
          recipes: cached.recipes,
          generatedAt: cached.generatedAt,
          fromCache: true,
          usedIngredientIds: cached.ingredientIds,
        };
      }
    }

    // 2. Lấy ingredients available từ tủ
    const ingredients = await this.getAvailableIngredients(userId, scope);
    if (ingredients.length === 0) {
      return {
        recipes: [],
        generatedAt: new Date(),
        fromCache: false,
        usedIngredientIds: [],
        message: 'Tủ lạnh trống, chưa có gì để gợi ý món',
      };
    }

    // 3. Gọi Gemini
    const recipes = await this.ai.suggestRecipes(ingredients);

    // 4. Cache + return
    const entry: CacheEntry = {
      recipes,
      ingredientIds: ingredients.map((i) => i.fridgeItemId),
      generatedAt: new Date(),
    };
    this.cache.set(cacheKey, entry);

    return {
      recipes,
      generatedAt: entry.generatedAt,
      fromCache: false,
      usedIngredientIds: entry.ingredientIds,
    };
  }

  /**
   * Gợi ý món ưu tiên nguyên liệu sắp hết hạn (EXPIRING_SOON, 0..3 ngày).
   * Cache tách riêng để tránh lẫn với suggestions thường.
   */
  async suggestExpiringSoon(
    userId: string,
    options: { scope?: 'PERSONAL' | 'FAMILY' | 'ALL'; refresh?: boolean } = {},
  ) {
    const scope = options.scope ?? 'ALL';
    const cacheKey = `${userId}:${scope}:expiring-soon`;

    if (!options.refresh) {
      const cached = this.cache.get(cacheKey);
      if (cached && Date.now() - cached.generatedAt.getTime() < CACHE_TTL_MS) {
        this.logger.log(`[${userId}] Returning cached expiring-soon recipes`);
        return {
          recipes: cached.recipes,
          generatedAt: cached.generatedAt,
          fromCache: true,
          usedIngredientIds: cached.ingredientIds,
          mode: 'EXPIRING_SOON' as const,
        };
      }
    }

    const ingredients = await this.getExpiringSoonIngredients(userId, scope);
    if (ingredients.length === 0) {
      return {
        recipes: [],
        generatedAt: new Date(),
        fromCache: false,
        usedIngredientIds: [],
        mode: 'EXPIRING_SOON' as const,
        message: 'Không có thực phẩm sắp hết hạn để gợi ý món',
      };
    }

    const recipes = await this.ai.suggestRecipes(ingredients);

    const entry: CacheEntry = {
      recipes,
      ingredientIds: ingredients.map((i) => i.fridgeItemId),
      generatedAt: new Date(),
    };
    this.cache.set(cacheKey, entry);

    return {
      recipes,
      generatedAt: entry.generatedAt,
      fromCache: false,
      usedIngredientIds: entry.ingredientIds,
      mode: 'EXPIRING_SOON' as const,
    };
  }

  private async getAvailableIngredients(
    userId: string,
    scope: 'PERSONAL' | 'FAMILY' | 'ALL',
  ): Promise<AvailableIngredient[]> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { familyId: true },
    });
    const familyId = user?.familyId ?? null;

    // Build scope filter
    const scopeFilter =
      scope === 'PERSONAL'
        ? { userId, familyId: null }
        : scope === 'FAMILY' && familyId
          ? { familyId }
          : familyId
            ? { OR: [{ userId, familyId: null }, { familyId }] }
            : { userId, familyId: null };

    const items = await this.prisma.fridgeItem.findMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { gte: new Date() }, // bỏ qua item đã hết hạn
        ...scopeFilter,
      },
      orderBy: { expiresAt: 'asc' },
      take: 30, // cap input để tiết kiệm token Gemini
      select: {
        id: true,
        name: true,
        quantity: true,
        unit: true,
        expiresAt: true,
      },
    });

    const now = new Date();
    return items.map((it) => {
      const { daysRemaining, freshness } = computeFreshness(it.expiresAt, now);
      return {
        fridgeItemId: it.id,
        name: it.name,
        quantity: it.quantity,
        unit: it.unit,
        daysRemaining,
        isExpiringSoon: freshness === 'EXPIRING_SOON',
      };
    });
  }

  private async getExpiringSoonIngredients(
    userId: string,
    scope: 'PERSONAL' | 'FAMILY' | 'ALL',
  ): Promise<AvailableIngredient[]> {
    const all = await this.getAvailableIngredients(userId, scope);
    // Chỉ lấy item EXPIRING_SOON (0..3 ngày) theo logic computeFreshness
    return all.filter((i) => i.isExpiringSoon && i.daysRemaining >= 0);
  }

  /** Cleanup cache cũ định kỳ nếu cần — có thể gắn cron sau */
  clearStaleCache() {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.generatedAt.getTime() > CACHE_TTL_MS) {
        this.cache.delete(key);
      }
    }
  }
}
