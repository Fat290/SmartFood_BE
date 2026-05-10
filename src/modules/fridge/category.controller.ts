import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PrismaService } from 'src/prisma/prisma.service';

@Controller('categories')
@UseGuards(JwtAuthGuard)
export class CategoryController {
  constructor(private readonly prisma: PrismaService) {}

  /** GET /api/categories — list danh mục cho FE dropdown */
  @Get()
  list() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
    });
  }
}
