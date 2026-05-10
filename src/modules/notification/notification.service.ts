import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from 'src/prisma/prisma.service';
import { computeFreshness } from '../fridge/fridge.constants';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ──────────────── CRON: quét đồ sắp hết hạn ────────────────

  /**
   * Chạy mỗi ngày lúc 8:00 sáng (giờ server).
   * Quét tất cả FridgeItem ACTIVE → tạo notification cho item:
   *   - Hết hạn trong 1-3 ngày (EXPIRING_SOON)
   *   - Đã hết hạn hôm nay (vừa chuyển sang EXPIRED)
   * Tránh spam: chỉ tạo 1 notification / item / ngày.
   */
  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async scanExpiringItems() {
    this.logger.log('Cron: scanning expiring fridge items...');

    const now = new Date();
    const threshold = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);

    const items = await this.prisma.fridgeItem.findMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { lte: threshold },
      },
      include: {
        family: { select: { id: true, members: { select: { id: true } } } },
      },
    });

    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );

    let created = 0;
    for (const item of items) {
      const { freshness, daysRemaining } = computeFreshness(
        item.expiresAt,
        now,
      );
      if (freshness === 'FRESH') continue;

      // Xác định target user: tủ cá nhân → 1 user, tủ family → tất cả member
      const targetUserIds = item.family
        ? item.family.members.map((m) => m.id)
        : [item.userId];

      for (const userId of targetUserIds) {
        // Check: đã có notification cho item này hôm nay chưa?
        const existing = await this.prisma.notification.findFirst({
          where: {
            userId,
            type: 'EXPIRY_ALERT',
            createdAt: { gte: startOfToday },
            metadata: { path: ['fridgeItemId'], equals: item.id },
          },
        });
        if (existing) continue;

        const title =
          freshness === 'EXPIRED'
            ? 'Thực phẩm đã hết hạn'
            : 'Thực phẩm sắp hết hạn';

        const body =
          freshness === 'EXPIRED'
            ? `"${item.name}" đã hết hạn, nên kiểm tra và bỏ đi nếu hỏng.`
            : daysRemaining === 0
              ? `"${item.name}" hết hạn hôm nay, nên dùng ngay.`
              : `"${item.name}" còn ${daysRemaining} ngày, ưu tiên dùng trước.`;

        await this.prisma.notification.create({
          data: {
            userId,
            type: 'EXPIRY_ALERT',
            title,
            body,
            metadata: {
              fridgeItemId: item.id,
              daysRemaining,
              freshness,
            },
          },
        });
        created++;
      }
    }

    this.logger.log(`Cron: created ${created} notifications`);
    return { scanned: items.length, created };
  }

  /**
   * Manual trigger (để test): gọi endpoint POST /api/notifications/scan-now
   */
  triggerScanNow() {
    return this.scanExpiringItems();
  }

  // ──────────────── USER-FACING ────────────────

  /** List notifications của user, mới nhất trước */
  async list(userId: string, onlyUnread = false) {
    return this.prisma.notification.findMany({
      where: {
        userId,
        ...(onlyUnread && { isRead: false }),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async unreadCount(userId: string) {
    const count = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });
    return { unread: count };
  }

  async markAsRead(userId: string, notificationId: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!notification || notification.userId !== userId) {
      throw new ForbiddenException('Notification not found or not yours');
    }
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  }

  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { markedAsRead: result.count };
  }
}
