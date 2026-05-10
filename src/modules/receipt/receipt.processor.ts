import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from 'src/prisma/prisma.service';
import { GeminiService, ParsedItem } from './services/gemini.service';
import {
  PROCESS_FOOD_IMAGE_JOB,
  PROCESS_RECEIPT_JOB,
  ProcessReceiptJobData,
  RECEIPT_QUEUE,
} from './receipt.constants';

@Processor(RECEIPT_QUEUE)
export class ReceiptProcessor extends WorkerHost {
  private readonly logger = new Logger(ReceiptProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiService,
  ) {
    super();
  }

  async process(job: Job<ProcessReceiptJobData>): Promise<void> {
    if (![PROCESS_RECEIPT_JOB, PROCESS_FOOD_IMAGE_JOB].includes(job.name as any))
      return;

    const { receiptId, userId, familyId } = job.data;
    this.logger.log(`[${receiptId}] Worker started`);

    try {
      const receipt = await this.prisma.receipt.findUnique({
        where: { id: receiptId },
      });
      if (!receipt) {
        this.logger.warn(`[${receiptId}] Receipt not found, skipping`);
        return;
      }

      // 1. Gemini: tuỳ mode (receipt vs food-image)
      const mode = job.data.mode ?? (job.name === PROCESS_FOOD_IMAGE_JOB ? 'food-image' : 'receipt');
      const { rawText, items } =
        mode === 'food-image'
          ? await this.gemini.parseFoodItemsFromImage(receipt.imageUrl)
          : await this.gemini.parseReceiptFromImage(receipt.imageUrl);
      this.logger.log(
        `[${receiptId}] Gemini done — rawText: ${rawText.length} chars, items: ${items.length}`,
      );

      // 2. Lưu raw text để debug
      await this.prisma.receipt.update({
        where: { id: receiptId },
        data: { ocrRawText: rawText || null },
      });

      // 3. Tạo FridgeItem
      if (items.length > 0) {
        await this.createFridgeItems(receiptId, userId, familyId, items);
      }

      // 4. Đánh dấu hoàn tất
      await this.prisma.receipt.update({
        where: { id: receiptId },
        data: { status: 'COMPLETED' },
      });

      this.logger.log(`[${receiptId}] COMPLETED`);
    } catch (error) {
      this.logger.error(`[${receiptId}] FAILED`, error);
      await this.prisma.receipt.update({
        where: { id: receiptId },
        data: { status: 'FAILED' },
      });
      throw error; // để BullMQ retry theo config
    }
  }

  private async createFridgeItems(
    receiptId: string,
    userId: string,
    familyId: string | null | undefined,
    items: ParsedItem[],
  ) {
    const now = new Date();

    // Map categoryHint (name) → categoryId qua bảng Category đã seed
    const categoryNames = [...new Set(items.map((i) => i.categoryHint))];
    const categories = await this.prisma.category.findMany({
      where: { name: { in: categoryNames } },
      select: { id: true, name: true },
    });
    const nameToId = new Map(categories.map((c) => [c.name, c.id]));

    await this.prisma.fridgeItem.createMany({
      data: items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        enteredAt: now,
        expiresAt: new Date(
          now.getTime() + item.estimatedShelfLifeDays * 24 * 60 * 60 * 1000,
        ),
        status: 'ACTIVE' as const,
        storageLocation: item.storageLocation,
        categoryId: nameToId.get(item.categoryHint) ?? null,
        userId,
        familyId: familyId ?? null,
        receiptId,
      })),
    });
  }
}
