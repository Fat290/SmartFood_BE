import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { FamilyService } from './family.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateFamilyDto } from './dto/create-family.dto';
import { UpdateFamilyDto } from './dto/update-family.dto';
import { AddMemberDto } from './dto/add-member.dto';
import type { Request } from 'express';

type AuthRequest = Request & { user: { id: string } };

@UseGuards(JwtAuthGuard)
@Controller('families')
export class FamilyController {
  constructor(private readonly familyService: FamilyService) {}

  // Tạo nhóm gia đình mới
  @Post()
  create(@Req() req: AuthRequest, @Body() dto: CreateFamilyDto) {
    return this.familyService.create(req.user.id, dto);
  }

  // Xem nhóm gia đình của mình
  @Get('me')
  getMyFamily(@Req() req: AuthRequest) {
    return this.familyService.getMyFamily(req.user.id);
  }

  // Cập nhật tên nhóm (chỉ owner)
  @Patch()
  update(@Req() req: AuthRequest, @Body() dto: UpdateFamilyDto) {
    return this.familyService.update(req.user.id, dto);
  }

  // Thêm thành viên bằng email (chỉ owner)
  @Post('members')
  addMember(@Req() req: AuthRequest, @Body() dto: AddMemberDto) {
    return this.familyService.addMember(req.user.id, dto.email);
  }

  // Xóa thành viên (chỉ owner)
  @Delete('members/:memberId')
  removeMember(@Req() req: AuthRequest, @Param('memberId') memberId: string) {
    return this.familyService.removeMember(req.user.id, memberId);
  }

  // Rời nhóm (member tự rời)
  @Post('leave')
  leave(@Req() req: AuthRequest) {
    return this.familyService.leave(req.user.id);
  }

  // Xóa nhóm (chỉ owner)
  @Delete()
  delete(@Req() req: AuthRequest) {
    return this.familyService.delete(req.user.id);
  }
}
