import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FridgeItem, Prisma, StorageLocation } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateFridgeItemDto } from './dto/create-fridge-item.dto';
import { UpdateFridgeItemDto } from './dto/update-fridge-item.dto';
import {
  FreshnessFilter,
  FridgeScope,
  ListFridgeItemsQueryDto,
} from './dto/list-fridge-items.dto';
import {
  EXPIRING_SOON_THRESHOLD_DAYS,
  computeFreshness,
  FreshnessInfo,
} from './fridge.constants';

export type FridgeItemWithFreshness = FridgeItem & FreshnessInfo;

@Injectable()
export class FridgeService {
  constructor(private readonly prisma: PrismaService) {}

  // ──────────────── LIST ────────────────

  async list(userId: string, query: ListFridgeItemsQueryDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { familyId: true },
    });
    const familyId = user?.familyId ?? null;

    const scope = query.scope ?? FridgeScope.ALL;
    const where = this.buildWhereClause(userId, familyId, scope, query);

    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize =
      query.pageSize && query.pageSize > 0 && query.pageSize <= 100
        ? query.pageSize
        : 20;

    const orderBy: Prisma.FridgeItemOrderByWithRelationInput = {
      [query.sortBy ?? 'expiresAt']: query.sortOrder ?? 'asc',
    };

    const [items, total] = await Promise.all([
      this.prisma.fridgeItem.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          category: { select: { id: true, name: true, iconUrl: true } },
        },
      }),
      this.prisma.fridgeItem.count({ where }),
    ]);

    return {
      data: items.map((it) => this.withFreshness(it)),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  /** Thống kê nhanh cho Home screen: số lượng theo freshness */
  async summary(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { familyId: true },
    });
    const familyId = user?.familyId ?? null;

    const items = await this.prisma.fridgeItem.findMany({
      where: {
        status: 'ACTIVE',
        OR: familyId
          ? [{ userId }, { familyId }]
          : [{ userId, familyId: null }],
      },
      select: { expiresAt: true, storageLocation: true, categoryId: true },
    });

    const now = new Date();
    let fresh = 0,
      expiring = 0,
      expired = 0;
    const byLocation: Record<string, number> = {};
    const byCategory: Record<string, number> = {};

    for (const it of items) {
      const { freshness } = computeFreshness(it.expiresAt, now);
      if (freshness === 'FRESH') fresh++;
      else if (freshness === 'EXPIRING_SOON') expiring++;
      else expired++;

      byLocation[it.storageLocation] =
        (byLocation[it.storageLocation] ?? 0) + 1;
      if (it.categoryId) {
        byCategory[it.categoryId] = (byCategory[it.categoryId] ?? 0) + 1;
      }
    }

    return {
      totalActive: items.length,
      freshness: { fresh, expiring, expired },
      byLocation,
      byCategory,
    };
  }

  // ──────────────── GET ────────────────

  async getOne(userId: string, itemId: string) {
    const item = await this.prisma.fridgeItem.findUnique({
      where: { id: itemId },
      include: {
        category: { select: { id: true, name: true, iconUrl: true } },
      },
    });
    if (!item) throw new NotFoundException('Fridge item not found');
    await this.ensureAccessible(userId, item);
    return this.withFreshness(item);
  }

  // ──────────────── CREATE ────────────────

  async create(userId: string, dto: CreateFridgeItemDto) {
    let familyId: string | null = null;
    if (dto.saveToFamily) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { familyId: true },
      });
      if (!user?.familyId) {
        throw new BadRequestException(
          'Bạn chưa thuộc family nào, không thể thêm vào tủ chung',
        );
      }
      familyId = user.familyId;
    }

    // Nếu user không truyền storageLocation/expiresAt nhưng có categoryId
    // → suy ra từ Category (gợi ý thông minh)
    let expiresAt = new Date(dto.expiresAt);
    let storageLocation: StorageLocation =
      (dto.storageLocation as StorageLocation) ?? 'REFRIGERATOR';

    if (dto.categoryId) {
      const cat = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });
      if (cat) {
        if (!dto.storageLocation) storageLocation = cat.defaultStorageLocation;
        if (!dto.expiresAt && cat.defaultShelfLifeDays) {
          const now = new Date();
          expiresAt = new Date(
            now.getTime() + cat.defaultShelfLifeDays * 24 * 60 * 60 * 1000,
          );
        }
      }
    }

    const item = await this.prisma.fridgeItem.create({
      data: {
        name: dto.name,
        quantity: dto.quantity,
        unit: dto.unit,
        enteredAt: dto.enteredAt ? new Date(dto.enteredAt) : new Date(),
        expiresAt,
        storageLocation,
        categoryId: dto.categoryId ?? null,
        imageUrl: dto.imageUrl ?? null,
        userId,
        familyId,
      },
      include: {
        category: { select: { id: true, name: true, iconUrl: true } },
      },
    });
    return this.withFreshness(item);
  }

  // ──────────────── UPDATE ────────────────

  async update(userId: string, itemId: string, dto: UpdateFridgeItemDto) {
    const item = await this.prisma.fridgeItem.findUnique({
      where: { id: itemId },
    });
    if (!item) throw new NotFoundException('Fridge item not found');
    await this.ensureAccessible(userId, item);

    const updated = await this.prisma.fridgeItem.update({
      where: { id: itemId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.quantity !== undefined && { quantity: dto.quantity }),
        ...(dto.unit !== undefined && { unit: dto.unit }),
        ...(dto.expiresAt && { expiresAt: new Date(dto.expiresAt) }),
        ...(dto.enteredAt && { enteredAt: new Date(dto.enteredAt) }),
        ...(dto.storageLocation && { storageLocation: dto.storageLocation }),
        ...(dto.categoryId !== undefined && { categoryId: dto.categoryId }),
        ...(dto.imageUrl !== undefined && { imageUrl: dto.imageUrl }),
        ...(dto.status && { status: dto.status }),
      },
      include: {
        category: { select: { id: true, name: true, iconUrl: true } },
      },
    });
    return this.withFreshness(updated);
  }

  // ──────────────── DELETE ────────────────

  /**
   * Soft delete: đánh dấu CONSUMED (dùng hết) hoặc TRASHED (vứt)
   * để thống kê sau. Nếu muốn xoá thật → dùng hardDelete.
   */
  async markAs(
    userId: string,
    itemId: string,
    newStatus: 'CONSUMED' | 'TRASHED',
  ) {
    const item = await this.prisma.fridgeItem.findUnique({
      where: { id: itemId },
    });
    if (!item) throw new NotFoundException('Fridge item not found');
    await this.ensureAccessible(userId, item);

    return this.prisma.fridgeItem.update({
      where: { id: itemId },
      data: { status: newStatus },
    });
  }

  async hardDelete(userId: string, itemId: string) {
    const item = await this.prisma.fridgeItem.findUnique({
      where: { id: itemId },
    });
    if (!item) throw new NotFoundException('Fridge item not found');
    await this.ensureAccessible(userId, item);

    await this.prisma.fridgeItem.delete({ where: { id: itemId } });
    return { success: true };
  }

  // ──────────────── INTERNAL ────────────────

  private async ensureAccessible(userId: string, item: FridgeItem) {
    if (item.userId === userId) return;
    if (item.familyId) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { familyId: true },
      });
      if (user?.familyId === item.familyId) return;
    }
    throw new ForbiddenException('You do not have access to this item');
  }

  private withFreshness<T extends FridgeItem>(
    item: T,
  ): T & FreshnessInfo {
    return { ...item, ...computeFreshness(item.expiresAt) };
  }

  private buildWhereClause(
    userId: string,
    familyId: string | null,
    scope: FridgeScope,
    query: ListFridgeItemsQueryDto,
  ): Prisma.FridgeItemWhereInput {
    const where: Prisma.FridgeItemWhereInput = {
      status: query.status ?? 'ACTIVE',
    };

    // Scope filter
    if (scope === FridgeScope.PERSONAL) {
      where.userId = userId;
      where.familyId = null;
    } else if (scope === FridgeScope.FAMILY) {
      if (!familyId) {
        // Không có family → empty result
        where.id = 'no-family';
      } else {
        where.familyId = familyId;
      }
    } else {
      where.OR = familyId
        ? [{ userId, familyId: null }, { familyId }]
        : [{ userId, familyId: null }];
    }

    // Filter freshness dùng khoảng expiresAt
    if (query.freshness) {
      const now = new Date();
      const threshold = new Date(
        now.getTime() + EXPIRING_SOON_THRESHOLD_DAYS * 24 * 60 * 60 * 1000,
      );
      if (query.freshness === FreshnessFilter.EXPIRED) {
        where.expiresAt = { lt: now };
      } else if (query.freshness === FreshnessFilter.EXPIRING_SOON) {
        where.expiresAt = { gte: now, lte: threshold };
      } else {
        where.expiresAt = { gt: threshold };
      }
    }

    if (query.storageLocation) where.storageLocation = query.storageLocation;
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
    }

    return where;
  }
}
