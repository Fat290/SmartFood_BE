import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { NotificationService } from './notification.service';

type AuthedRequest = Request & { user: { id: string } };

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  /** GET /api/notifications?unread=true */
  @Get()
  list(
    @Req() req: AuthedRequest,
    @Query('unread') unread?: string,
  ) {
    return this.notificationService.list(req.user.id, unread === 'true');
  }

  /** GET /api/notifications/unread-count — cho badge */
  @Get('unread-count')
  unreadCount(@Req() req: AuthedRequest) {
    return this.notificationService.unreadCount(req.user.id);
  }

  /** PATCH /api/notifications/:id/read */
  @Patch(':id/read')
  markAsRead(
    @Req() req: AuthedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notificationService.markAsRead(req.user.id, id);
  }

  /** PATCH /api/notifications/read-all */
  @Patch('read-all')
  markAllAsRead(@Req() req: AuthedRequest) {
    return this.notificationService.markAllAsRead(req.user.id);
  }

  /**
   * POST /api/notifications/scan-now — manual trigger cron (dev only)
   * Ở production nên xoá hoặc gắn @Roles('admin')
   */
  @Post('scan-now')
  scanNow() {
    return this.notificationService.triggerScanNow();
  }
}
