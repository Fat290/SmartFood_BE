import {
  Body,
  Controller,
  Delete,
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
import { CreateFridgeItemDto } from './dto/create-fridge-item.dto';
import { UpdateFridgeItemDto } from './dto/update-fridge-item.dto';
import { ListFridgeItemsQueryDto } from './dto/list-fridge-items.dto';
import { FridgeService } from './fridge.service';

type AuthedRequest = Request & { user: { id: string } };

@Controller('fridge-items')
@UseGuards(JwtAuthGuard)
export class FridgeController {
  constructor(private readonly fridgeService: FridgeService) {}

  /** GET /api/fridge-items — list + filter + sort + paginate */
  @Get()
  list(@Req() req: AuthedRequest, @Query() query: ListFridgeItemsQueryDto) {
    return this.fridgeService.list(req.user.id, query);
  }

  /** GET /api/fridge-items/summary — thống kê cho Home screen */
  @Get('summary')
  summary(@Req() req: AuthedRequest) {
    return this.fridgeService.summary(req.user.id);
  }

  /** GET /api/fridge-items/:id */
  @Get(':id')
  getOne(
    @Req() req: AuthedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.fridgeService.getOne(req.user.id, id);
  }

  /** POST /api/fridge-items — thêm tay */
  @Post()
  create(@Req() req: AuthedRequest, @Body() dto: CreateFridgeItemDto) {
    return this.fridgeService.create(req.user.id, dto);
  }

  /** PATCH /api/fridge-items/:id */
  @Patch(':id')
  update(
    @Req() req: AuthedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateFridgeItemDto,
  ) {
    return this.fridgeService.update(req.user.id, id, dto);
  }

  /** POST /api/fridge-items/:id/consume — đánh dấu đã dùng */
  @Post(':id/consume')
  consume(
    @Req() req: AuthedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.fridgeService.markAs(req.user.id, id, 'CONSUMED');
  }

  /** POST /api/fridge-items/:id/trash — đánh dấu đã vứt (hỏng) */
  @Post(':id/trash')
  trash(
    @Req() req: AuthedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.fridgeService.markAs(req.user.id, id, 'TRASHED');
  }

  /** DELETE /api/fridge-items/:id — xoá hẳn khỏi DB */
  @Delete(':id')
  delete(
    @Req() req: AuthedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.fridgeService.hardDelete(req.user.id, id);
  }
}
