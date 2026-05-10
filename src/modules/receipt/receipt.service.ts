import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from 'src/prisma/prisma.service';
import { CloudinaryService } from './services/cloudinary.service';
import {
  PROCESS_RECEIPT_JOB,
  PROCESS_FOOD_IMAGE_JOB,
  ProcessReceiptJobData,
  RECEIPT_QUEUE,
} from './receipt.constants';

@Injectable()
export class ReceiptService {
  private readonly logger = new Logger(ReceiptService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
    @InjectQueue(RECEIPT_QUEUE)
    private readonly receiptQueue: Queue<ProcessReceiptJobData>,
  ) {}

  /**
   * Upload ảnh + tạo Receipt (PROCESSING) + enqueue worker
   * Trả về ngay → client polling status sau
   */
  async uploadAndEnqueue(
    userId: string,
    file: Express.Multer.File,
    options: { saveToFamily?: boolean } = {},
  ) {
    if (!file) {
      throw new BadRequestException('Image file is required');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { familyId: true },
    });

    const familyId =
      options.saveToFamily && user?.familyId ? user.familyId : null;

    // 1. Upload ảnh lên Cloudinary
    const uploadResult = await this.cloudinary.uploadImage(file.buffer);
    this.logger.log(`Uploaded image: ${uploadResult.secure_url}`);

    // 2. Tạo record Receipt ở trạng thái PROCESSING
    const receipt = await this.prisma.receipt.create({
      data: {
        imageUrl: uploadResult.secure_url,
        userId,
        status: 'PROCESSING',
      },
    });

    // 3. Đẩy job vào queue để worker xử lý async
    await this.receiptQueue.add(
      PROCESS_RECEIPT_JOB,
      { receiptId: receipt.id, userId, familyId, mode: 'receipt' },
      {
        attempts: 3,
        // Exponential: 30s → 60s → 120s (đủ vượt retry-after 31s của Gemini 429)
        backoff: { type: 'exponential', delay: 30_000 },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    );

    return {
      receiptId: receipt.id,
      status: receipt.status,
      imageUrl: receipt.imageUrl,
    };
  }

  /**
   * Upload ảnh thực phẩm (không phải hoá đơn) + tạo Receipt (PROCESSING) + enqueue worker
   * Trả response giống quét hoá đơn để client polling chung 1 API detail.
   */
  async uploadFoodImageAndEnqueue(
    userId: string,
    file: Express.Multer.File,
    options: { saveToFamily?: boolean } = {},
  ) {
    if (!file) {
      throw new BadRequestException('Image file is required');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { familyId: true },
    });

    const familyId =
      options.saveToFamily && user?.familyId ? user.familyId : null;

    // 1) Upload ảnh
    const uploadResult = await this.cloudinary.uploadImage(file.buffer, 'food');
    this.logger.log(`Uploaded food image: ${uploadResult.secure_url}`);

    // 2) Tạo record Receipt dùng chung làm "scan session"
    const receipt = await this.prisma.receipt.create({
      data: {
        imageUrl: uploadResult.secure_url,
        userId,
        status: 'PROCESSING',
      },
    });

    // 3) Enqueue job
    await this.receiptQueue.add(
      PROCESS_FOOD_IMAGE_JOB,
      { receiptId: receipt.id, userId, familyId, mode: 'food-image' },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 30_000 },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    );

    return {
      receiptId: receipt.id,
      status: receipt.status,
      imageUrl: receipt.imageUrl,
    };
  }

  /**
   * Client polling: lấy trạng thái + danh sách item (nếu đã xong)
   */
  async getReceipt(userId: string, receiptId: string) {
    const receipt = await this.prisma.receipt.findUnique({
      where: { id: receiptId },
      include: {
        items: {
          select: {
            id: true,
            name: true,
            quantity: true,
            unit: true,
            enteredAt: true,
            expiresAt: true,
            status: true,
          },
        },
      },
    });

    if (!receipt) {
      throw new NotFoundException('Receipt not found');
    }
    if (receipt.userId !== userId) {
      throw new ForbiddenException('You do not have access to this receipt');
    }

    return receipt;
  }

  /**
   * Liệt kê receipts của user (mới nhất trước)
   */
  async listReceipts(userId: string) {
    return this.prisma.receipt.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        imageUrl: true,
        status: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    });
  }
}
