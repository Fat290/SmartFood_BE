import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  WasteMonthlyQueryDto,
  WasteTrendQueryDto,
} from './dto/waste-query.dto';
import { StatsService } from './stats.service';

type AuthedRequest = Request & { user: { id: string } };

@Controller('stats')
@UseGuards(JwtAuthGuard)
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  /**
   * GET /api/stats/waste?month=2026-04&scope=ALL
   * Báo cáo lãng phí 1 tháng + so sánh tháng trước.
   */
  @Get('waste')
  monthly(@Req() req: AuthedRequest, @Query() query: WasteMonthlyQueryDto) {
    return this.statsService.wasteMonthly(req.user.id, {
      month: query.month,
      scope: query.scope,
    });
  }

  /**
   * GET /api/stats/waste/trend?months=6&scope=ALL
   * Trend lãng phí N tháng gần nhất — để vẽ biểu đồ đường.
   */
  @Get('waste/trend')
  trend(@Req() req: AuthedRequest, @Query() query: WasteTrendQueryDto) {
    return this.statsService.wasteTrend(req.user.id, {
      months: query.months,
      scope: query.scope,
    });
  }
}
