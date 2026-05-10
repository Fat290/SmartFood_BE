import { Injectable } from '@nestjs/common';
import { ItemStatus, Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';

type Scope = 'PERSONAL' | 'FAMILY' | 'ALL';

interface MonthRange {
  period: string; // "2026-04"
  start: Date;
  end: Date; // exclusive
}

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  // ──────────────── MONTHLY WASTE REPORT ────────────────

  async wasteMonthly(
    userId: string,
    options: { month?: string; scope?: Scope } = {},
  ) {
    const scope = options.scope ?? 'ALL';
    const range = this.parseMonthRange(options.month);
    const prevRange = this.getPreviousMonthRange(range);

    const whereScope = await this.buildScopeFilter(userId, scope);

    const [currentStats, previousStats] = await Promise.all([
      this.computeStatsForRange(whereScope, range),
      this.computeStatsForRange(whereScope, prevRange),
    ]);

    const [trashedByCategory, topWastedItems] = await Promise.all([
      this.breakdownTrashedByCategory(whereScope, range),
      this.topWastedItems(whereScope, range),
    ]);

    return {
      period: range.period,
      summary: currentStats,
      trashedByCategory,
      topWastedItems,
      comparedToPreviousMonth: {
        previousPeriod: prevRange.period,
        trashedDiff: currentStats.trashedCount - previousStats.trashedCount,
        consumedDiff: currentStats.consumedCount - previousStats.consumedCount,
        wastePercentageDiff:
          currentStats.wastePercentage - previousStats.wastePercentage,
      },
    };
  }

  // ──────────────── TREND (last N months) ────────────────

  async wasteTrend(
    userId: string,
    options: { months?: number; scope?: Scope } = {},
  ) {
    const scope = options.scope ?? 'ALL';
    const nMonths = options.months ?? 6;
    const whereScope = await this.buildScopeFilter(userId, scope);

    const now = new Date();
    const ranges: MonthRange[] = [];
    for (let i = nMonths - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      ranges.push(this.parseMonthRange(this.formatPeriod(d)));
    }

    const data = await Promise.all(
      ranges.map(async (r) => ({
        period: r.period,
        ...(await this.computeStatsForRange(whereScope, r)),
      })),
    );

    return { months: data };
  }

  // ──────────────── HELPERS ────────────────

  private async computeStatsForRange(
    whereScope: Prisma.FridgeItemWhereInput,
    range: MonthRange,
  ) {
    // updatedAt dùng làm mốc: khi user đánh dấu CONSUMED/TRASHED
    const where: Prisma.FridgeItemWhereInput = {
      ...whereScope,
      updatedAt: { gte: range.start, lt: range.end },
      status: { in: [ItemStatus.CONSUMED, ItemStatus.TRASHED] },
    };

    const grouped = await this.prisma.fridgeItem.groupBy({
      by: ['status'],
      where,
      _count: { _all: true },
    });

    let consumedCount = 0;
    let trashedCount = 0;
    for (const g of grouped) {
      if (g.status === 'CONSUMED') consumedCount = g._count._all;
      if (g.status === 'TRASHED') trashedCount = g._count._all;
    }

    const total = consumedCount + trashedCount;
    const wastePercentage =
      total === 0 ? 0 : Math.round((trashedCount / total) * 1000) / 10;

    return {
      trashedCount,
      consumedCount,
      totalHandled: total,
      wastePercentage,
    };
  }

  private async breakdownTrashedByCategory(
    whereScope: Prisma.FridgeItemWhereInput,
    range: MonthRange,
  ) {
    const items = await this.prisma.fridgeItem.findMany({
      where: {
        ...whereScope,
        status: 'TRASHED',
        updatedAt: { gte: range.start, lt: range.end },
      },
      select: {
        categoryId: true,
        category: { select: { name: true } },
      },
    });

    const map = new Map<
      string,
      { categoryId: string | null; categoryName: string; count: number }
    >();
    for (const item of items) {
      const key = item.categoryId ?? 'UNCATEGORIZED';
      const entry = map.get(key) ?? {
        categoryId: item.categoryId,
        categoryName: item.category?.name ?? 'Khác',
        count: 0,
      };
      entry.count++;
      map.set(key, entry);
    }

    return [...map.values()].sort((a, b) => b.count - a.count);
  }

  private async topWastedItems(
    whereScope: Prisma.FridgeItemWhereInput,
    range: MonthRange,
    limit = 5,
  ) {
    const grouped = await this.prisma.fridgeItem.groupBy({
      by: ['name'],
      where: {
        ...whereScope,
        status: 'TRASHED',
        updatedAt: { gte: range.start, lt: range.end },
      },
      _count: { _all: true },
      orderBy: { _count: { name: 'desc' } },
      take: limit,
    });

    return grouped.map((g) => ({
      name: g.name,
      count: g._count._all,
    }));
  }

  private async buildScopeFilter(
    userId: string,
    scope: Scope,
  ): Promise<Prisma.FridgeItemWhereInput> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { familyId: true },
    });
    const familyId = user?.familyId ?? null;

    if (scope === 'PERSONAL') {
      return { userId, familyId: null };
    }
    if (scope === 'FAMILY') {
      return familyId ? { familyId } : { id: '__no_family__' };
    }
    return familyId
      ? { OR: [{ userId, familyId: null }, { familyId }] }
      : { userId, familyId: null };
  }

  // ──────────────── DATE UTILS ────────────────

  private parseMonthRange(month?: string): MonthRange {
    const now = new Date();
    let year: number;
    let monthIdx: number; // 0-based

    if (month) {
      const [y, m] = month.split('-').map(Number);
      year = y;
      monthIdx = m - 1;
    } else {
      year = now.getFullYear();
      monthIdx = now.getMonth();
    }

    const start = new Date(year, monthIdx, 1, 0, 0, 0);
    const end = new Date(year, monthIdx + 1, 1, 0, 0, 0);
    return {
      period: this.formatPeriod(start),
      start,
      end,
    };
  }

  private getPreviousMonthRange(current: MonthRange): MonthRange {
    const prev = new Date(current.start);
    prev.setMonth(prev.getMonth() - 1);
    return this.parseMonthRange(this.formatPeriod(prev));
  }

  private formatPeriod(d: Date): string {
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${d.getFullYear()}-${mm}`;
  }
}
