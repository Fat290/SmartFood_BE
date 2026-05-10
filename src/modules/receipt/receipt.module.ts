import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrismaModule } from 'src/prisma/prisma.module';
import { ReceiptController } from './receipt.controller';
import { ReceiptService } from './receipt.service';
import { ReceiptProcessor } from './receipt.processor';
import { CloudinaryService } from './services/cloudinary.service';
import { GeminiService } from './services/gemini.service';
import { RECEIPT_QUEUE } from './receipt.constants';

@Module({
  imports: [
    PrismaModule,
    // Connection chung tới Redis
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.getOrThrow<string>('REDIS_HOST'),
          port: parseInt(config.getOrThrow<string>('REDIS_PORT'), 10),
          password: config.get<string>('REDIS_PASSWORD') || undefined,
        },
      }),
    }),
    BullModule.registerQueue({ name: RECEIPT_QUEUE }),
  ],
  controllers: [ReceiptController],
  providers: [
    ReceiptService,
    ReceiptProcessor,
    CloudinaryService,
    GeminiService,
  ],
})
export class ReceiptModule {}
