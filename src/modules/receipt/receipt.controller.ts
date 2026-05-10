import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ReceiptService } from './receipt.service';

type AuthedRequest = Request & { user: { id: string } };

@Controller('receipts')
@UseGuards(JwtAuthGuard)
export class ReceiptController {
  constructor(private readonly receiptService: ReceiptService) {}

  /**
   * POST /api/receipts
   * multipart/form-data: image=<file>
   * query: ?saveToFamily=true để gắn item vào tủ chung family
   */
  @Post()
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    }),
  )
  upload(
    @Req() req: AuthedRequest,
    @UploadedFile() file: Express.Multer.File,
    @Query('saveToFamily') saveToFamily?: string,
  ) {
    return this.receiptService.uploadAndEnqueue(req.user.id, file, {
      saveToFamily: saveToFamily === 'true',
    });
  }

  /**
   * POST /api/receipts/scan-food
   * multipart/form-data: image=<file>
   * Nhận diện thực phẩm trong ảnh (không cần hoá đơn).
   * query: ?saveToFamily=true để gắn item vào tủ chung family
   *
   * Response giống POST /api/receipts để client polling dùng chung:
   *   { receiptId, status, imageUrl }
   */
  @Post('scan-food')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    }),
  )
  scanFood(
    @Req() req: AuthedRequest,
    @UploadedFile() file: Express.Multer.File,
    @Query('saveToFamily') saveToFamily?: string,
  ) {
    return this.receiptService.uploadFoodImageAndEnqueue(req.user.id, file, {
      saveToFamily: saveToFamily === 'true',
    });
  }

  @Get()
  list(@Req() req: AuthedRequest) {
    return this.receiptService.listReceipts(req.user.id);
  }

  @Get(':id')
  detail(
    @Req() req: AuthedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.receiptService.getReceipt(req.user.id, id);
  }
}
