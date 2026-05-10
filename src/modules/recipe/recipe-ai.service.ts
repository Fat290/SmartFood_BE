import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI, Type } from '@google/genai';

export interface AvailableIngredient {
  /** ID của FridgeItem để FE link lại */
  fridgeItemId: string;
  name: string;
  quantity: number;
  unit: string;
  daysRemaining: number;
  isExpiringSoon: boolean;
}

export interface SuggestedRecipe {
  name: string;
  description: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  cookingTimeMinutes: number;
  servings: number;
  /** Nguyên liệu từ trong tủ lạnh — chứa fridgeItemId để FE highlight */
  ingredientsUsed: Array<{
    fridgeItemId: string;
    name: string;
    amount: string;
  }>;
  /** Nguyên liệu user phải mua thêm */
  ingredientsToBuy: string[];
  steps: string[];
  tips?: string;
  /** Món này dùng được bao nhiêu item sắp hết hạn */
  expiringSoonUsedCount: number;
}

const SYSTEM_PROMPT = `Bạn là đầu bếp AI gợi ý món ăn Việt Nam cho gia đình.

Mục tiêu: Dựa trên các nguyên liệu đang có trong tủ lạnh, gợi ý 3-5 món ăn có thể nấu.
QUAN TRỌNG: ƯU TIÊN dùng các nguyên liệu có "isExpiringSoon": true — để tránh lãng phí.

Yêu cầu với mỗi recipe:
- name: Tên món Việt Nam (VD: "Canh chua cá", "Thịt kho tàu")
- description: 1-2 câu mô tả
- difficulty: EASY (≤20 phút) | MEDIUM (20-45 phút) | HARD (>45 phút)
- cookingTimeMinutes: tổng thời gian thực tế
- servings: số người ăn (thường 2-4)
- ingredientsUsed: mảng nguyên liệu LẤY TỪ tủ lạnh, PHẢI có đúng fridgeItemId từ input.
    VD: { "fridgeItemId": "abc-123", "name": "Thịt ba chỉ", "amount": "300g" }
- ingredientsToBuy: mảng tên nguyên liệu user cần MUA THÊM (gia vị thông thường như muối, tiêu, nước mắm có thể bỏ qua; chỉ list rõ những thứ đặc thù phải mua)
- steps: mảng các bước nấu ngắn gọn (3-8 bước, mỗi bước 1 câu)
- tips: mẹo ngắn (optional, có thể bỏ qua)
- expiringSoonUsedCount: đếm số nguyên liệu có isExpiringSoon=true được dùng trong món này

Quy tắc:
1. CHỈ đưa ra recipe thực tế, KHÔNG bịa ra nguyên liệu không có trong input (trừ gia vị cơ bản đưa vào ingredientsToBuy).
2. fridgeItemId PHẢI khớp chính xác với input — không tự sinh ID.
3. Sắp xếp recipe theo expiringSoonUsedCount giảm dần (món tận dụng nhiều đồ sắp hết hạn lên trước).
4. Nếu input quá ít nguyên liệu (< 3 món), có thể gợi ý món đơn giản cần mua thêm.`;

@Injectable()
export class RecipeAiService {
  private readonly logger = new Logger(RecipeAiService.name);
  private readonly client: GoogleGenAI;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    this.client = new GoogleGenAI({
      apiKey: this.configService.getOrThrow<string>('GEMINI_API_KEY'),
    });
    this.model = this.configService.get<string>(
      'GEMINI_MODEL',
      'gemini-3.1-flash-lite-preview',
    );
  }

  async suggestRecipes(
    ingredients: AvailableIngredient[],
  ): Promise<SuggestedRecipe[]> {
    if (ingredients.length === 0) return [];

    this.logger.log(`Suggesting recipes for ${ingredients.length} ingredients`);

    const response = await this.client.models.generateContent({
      model: this.model,
      contents: JSON.stringify({ availableIngredients: ingredients }, null, 2),
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              description: { type: Type.STRING },
              difficulty: {
                type: Type.STRING,
                enum: ['EASY', 'MEDIUM', 'HARD'],
              },
              cookingTimeMinutes: { type: Type.INTEGER },
              servings: { type: Type.INTEGER },
              ingredientsUsed: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    fridgeItemId: { type: Type.STRING },
                    name: { type: Type.STRING },
                    amount: { type: Type.STRING },
                  },
                  required: ['fridgeItemId', 'name', 'amount'],
                },
              },
              ingredientsToBuy: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              steps: { type: Type.ARRAY, items: { type: Type.STRING } },
              tips: { type: Type.STRING },
              expiringSoonUsedCount: { type: Type.INTEGER },
            },
            required: [
              'name',
              'description',
              'difficulty',
              'cookingTimeMinutes',
              'servings',
              'ingredientsUsed',
              'ingredientsToBuy',
              'steps',
              'expiringSoonUsedCount',
            ],
          },
        },
        temperature: 0.7, // cao hơn receipt parse, cần sáng tạo
      },
    });

    return this.parseJson(response.text);
  }

  private parseJson(text: string | undefined): SuggestedRecipe[] {
    if (!text) return [];
    try {
      const parsed: unknown = JSON.parse(text);
      return Array.isArray(parsed) ? (parsed as SuggestedRecipe[]) : [];
    } catch (err) {
      this.logger.error('Failed to parse Gemini recipe output', err);
      return [];
    }
  }
}
