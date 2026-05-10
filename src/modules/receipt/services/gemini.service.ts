import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI, Type } from '@google/genai';

export type StorageLocationHint =
  | 'REFRIGERATOR'
  | 'FREEZER'
  | 'PANTRY';

export interface ParsedItem {
  name: string;
  quantity: number;
  unit: string;
  categoryHint: string;
  estimatedShelfLifeDays: number;
  storageLocation: StorageLocationHint;
}

export interface ParsedReceipt {
  /** Raw text đọc được từ hoá đơn (để debug khi parse sai) */
  rawText: string;
  items: ParsedItem[];
}

const SYSTEM_PROMPT_RECEIPT = `Bạn là AI phân tích hoá đơn siêu thị Việt Nam từ ảnh.

Nhiệm vụ:
1. Đọc toàn bộ text trên ảnh hoá đơn (OCR).
2. Từ text đó, lọc ra các mặt hàng LÀ THỰC PHẨM/ĐỒ UỐNG có thể bảo quản trong tủ lạnh hoặc tủ bếp.

Bỏ qua hoàn toàn:
- Túi nilon, phí vận chuyển, phí giao dịch
- Thuế, mã giảm giá, voucher
- Đồ gia dụng, mỹ phẩm, đồ dùng cá nhân, 
- Các dòng tổng tiền / subtotal / payment

Với mỗi item hợp lệ:
- name: tên rõ ràng, bỏ mã SKU và ký tự rác
- quantity: số lượng (số thực, mặc định 1)
- unit: "kg" | "g" | "hộp" | "chai" | "lon" | "bó" | "gói" | "quả" | ...
- categoryHint: CHÍNH XÁC một trong: "Thịt cá" | "Rau củ" | "Trái cây" | "Sữa" | "Đồ khô" | "Đông lạnh" | "Đồ uống" | "Gia vị" | "Khác"
- estimatedShelfLifeDays: số ngày HSD hợp lý (VD: rau 5, thịt tươi 3, sữa 7, đồ đông lạnh 30, đồ khô 180)
- storageLocation: CHÍNH XÁC một trong:
    "REFRIGERATOR" — ngăn mát (rau, thịt tươi, sữa, đồ uống mở nắp)
    "FREEZER"      — ngăn đông (thịt cá đông lạnh, kem, đồ đông lạnh)
    "PANTRY"       — tủ khô (gia vị, mì gói, đồ hộp, đồ khô)

Trả về một object gồm:
- rawText: toàn bộ text OCR được (giữ nguyên xuống dòng, để dev debug khi sai)
- items: mảng các item thực phẩm (có thể rỗng nếu ảnh không phải hoá đơn hoặc không có thực phẩm)

KHÔNG được bịa thêm item không có trong ảnh. Không chắc thì bỏ qua.`;

const SYSTEM_PROMPT_FOOD_IMAGE = `Bạn là AI nhận diện thực phẩm từ ẢNH CHỤP THỰC TẾ (không phải hoá đơn).

Nhiệm vụ:
1. Nhìn ảnh và liệt kê các thực phẩm/đồ uống nhìn thấy rõ ràng.
2. Nếu không chắc chắn 100% (ảnh mờ, bị che, khó phân biệt) → BỎ QUA item đó.

Với mỗi item hợp lệ:
- name: tên thực phẩm ngắn gọn, rõ ràng (VD: "Thịt bò", "Trứng gà", "Sữa tươi", "Cà chua", "Táo")
- quantity: số lượng ước lượng hợp lý (số thực). Nếu không chắc → dùng 1.
- unit: đơn vị (VD: "kg" | "g" | "hộp" | "chai" | "lon" | "quả" | "vỉ" | "gói" | ...)
- categoryHint: CHÍNH XÁC một trong: "Thịt cá" | "Rau củ" | "Trái cây" | "Sữa" | "Đồ khô" | "Đông lạnh" | "Đồ uống" | "Gia vị" | "Khác"
- estimatedShelfLifeDays: số ngày HSD hợp lý tính từ hôm nay (VD: rau 5, thịt tươi 3, sữa 7, đồ đông lạnh 30, đồ khô 180)
- storageLocation: CHÍNH XÁC một trong:
    "REFRIGERATOR" — tủ mát (rau, thịt tươi, sữa, đồ uống)
    "FREEZER"      — tủ đông (thịt cá đông lạnh, kem, đồ đông lạnh)
    "PANTRY"       — tủ khô (gia vị, mì gói, đồ hộp, đồ khô)

Trả về một object gồm:
- rawText: mô tả ngắn những gì thấy trong ảnh (để debug)
- items: mảng các item thực phẩm (có thể rỗng nếu ảnh không có thực phẩm)`;

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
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

  /**
   * Gửi ảnh hoá đơn cho Gemini → OCR + parse JSON trong 1 call.
   * Không cần Google Vision riêng.
   */
  async parseReceiptFromImage(imageUrl: string): Promise<ParsedReceipt> {
    this.logger.log(`Fetching image ${imageUrl}`);
    const { base64, mimeType } = await this.fetchImageAsBase64(imageUrl);

    this.logger.log(`Calling Gemini multimodal (${mimeType})`);
    const response = await this.client.models.generateContent({
      model: this.model,
      contents: [
        { inlineData: { mimeType, data: base64 } },
        { text: 'Phân tích hoá đơn này theo yêu cầu.' },
      ],
      config: {
        systemInstruction: SYSTEM_PROMPT_RECEIPT,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            rawText: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  quantity: { type: Type.NUMBER },
                  unit: { type: Type.STRING },
                  categoryHint: { type: Type.STRING },
                  estimatedShelfLifeDays: { type: Type.INTEGER },
                  storageLocation: {
                    type: Type.STRING,
                    enum: ['REFRIGERATOR', 'FREEZER', 'PANTRY'],
                  },
                },
                required: [
                  'name',
                  'quantity',
                  'unit',
                  'categoryHint',
                  'estimatedShelfLifeDays',
                  'storageLocation',
                ],
              },
            },
          },
          required: ['rawText', 'items'],
        },
        temperature: 0.2,
      },
    });

    return this.parseJsonSafely(response.text);
  }

  /**
   * Nhận diện thực phẩm trực tiếp từ ảnh chụp (không phải hoá đơn).
   * Trả cùng schema để tái sử dụng worker tạo FridgeItem.
   */
  async parseFoodItemsFromImage(imageUrl: string): Promise<ParsedReceipt> {
    this.logger.log(`Fetching image ${imageUrl}`);
    const { base64, mimeType } = await this.fetchImageAsBase64(imageUrl);

    this.logger.log(`Calling Gemini food image (${mimeType})`);
    const response = await this.client.models.generateContent({
      model: this.model,
      contents: [
        { inlineData: { mimeType, data: base64 } },
        { text: 'Nhận diện các thực phẩm trong ảnh này theo yêu cầu.' },
      ],
      config: {
        systemInstruction: SYSTEM_PROMPT_FOOD_IMAGE,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            rawText: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  quantity: { type: Type.NUMBER },
                  unit: { type: Type.STRING },
                  categoryHint: { type: Type.STRING },
                  estimatedShelfLifeDays: { type: Type.INTEGER },
                  storageLocation: {
                    type: Type.STRING,
                    enum: ['REFRIGERATOR', 'FREEZER', 'PANTRY'],
                  },
                },
                required: [
                  'name',
                  'quantity',
                  'unit',
                  'categoryHint',
                  'estimatedShelfLifeDays',
                  'storageLocation',
                ],
              },
            },
          },
          required: ['rawText', 'items'],
        },
        temperature: 0.2,
      },
    });

    return this.parseJsonSafely(response.text);
  }

  private async fetchImageAsBase64(
    url: string,
  ): Promise<{ base64: string; mimeType: string }> {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(
        `Failed to fetch image: ${res.status} ${res.statusText}`,
      );
    }
    const mimeType = res.headers.get('content-type') ?? 'image/jpeg';
    const arrayBuffer = await res.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    return { base64, mimeType };
  }

  private parseJsonSafely(text: string | undefined): ParsedReceipt {
    const empty: ParsedReceipt = { rawText: '', items: [] };
    if (!text) {
      this.logger.warn('Gemini returned empty text');
      return empty;
    }

    try {
      const parsed: unknown = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object') return empty;

      const obj = parsed as Record<string, unknown>;
      const rawText = typeof obj.rawText === 'string' ? obj.rawText : '';
      const rawItems = Array.isArray(obj.items) ? obj.items : [];
      const items = rawItems.filter(this.isValidItem);
      return { rawText, items };
    } catch (err) {
      this.logger.error('Failed to parse Gemini output as JSON', err);
      return empty;
    }
  }

  private isValidItem(obj: unknown): obj is ParsedItem {
    if (!obj || typeof obj !== 'object') return false;
    const o = obj as Record<string, unknown>;
    const validLocations: StorageLocationHint[] = [
      'REFRIGERATOR',
      'FREEZER',
      'PANTRY',
    ];
    return (
      typeof o.name === 'string' &&
      typeof o.quantity === 'number' &&
      typeof o.unit === 'string' &&
      typeof o.categoryHint === 'string' &&
      typeof o.estimatedShelfLifeDays === 'number' &&
      typeof o.storageLocation === 'string' &&
      validLocations.includes(o.storageLocation as StorageLocationHint)
    );
  }
}
