import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateFamilyDto } from './dto/create-family.dto';
import { UpdateFamilyDto } from './dto/update-family.dto';

const FAMILY_SELECT = {
  id: true,
  name: true,
  ownerId: true,
  owner: { select: { id: true, email: true, fullName: true } },
  members: { select: { id: true, email: true, fullName: true, avatarUrl: true } },
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class FamilyService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Tạo nhóm gia đình ───────────────────────────────────────────────────────

  async create(userId: string, dto: CreateFamilyDto) {
    const existing = await this.prisma.family.findUnique({
      where: { ownerId: userId },
    });
    if (existing) {
      throw new ConflictException('You already own a family group');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user?.familyId) {
      throw new ConflictException('You are already a member of another family. Leave first.');
    }

    const family = await this.prisma.family.create({
      data: {
        name: dto.name,
        ownerId: userId,
        members: { connect: { id: userId } },
      },
      select: FAMILY_SELECT,
    });

    return family;
  }

  // ─── Xem thông tin nhóm ──────────────────────────────────────────────────────

  async getMyFamily(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { familyId: true },
    });

    if (!user?.familyId) {
      return null;
    }

    return this.prisma.family.findUnique({
      where: { id: user.familyId },
      select: FAMILY_SELECT,
    });
  }

  // ─── Cập nhật tên nhóm (chỉ owner) ───────────────────────────────────────────

  async update(userId: string, dto: UpdateFamilyDto) {
    const family = await this.findOwnedFamily(userId);

    return this.prisma.family.update({
      where: { id: family.id },
      data: dto,
      select: FAMILY_SELECT,
    });
  }

  // ─── Thêm thành viên bằng email (chỉ owner) ─────────────────────────────────

  async addMember(ownerId: string, memberEmail: string) {
    const family = await this.findOwnedFamily(ownerId);

    const member = await this.prisma.user.findUnique({
      where: { email: memberEmail },
    });
    if (!member) {
      throw new NotFoundException('User with this email not found');
    }

    if (member.id === ownerId) {
      throw new BadRequestException('You are already the owner of this family');
    }

    if (member.familyId) {
      throw new ConflictException('This user is already a member of a family');
    }

    await this.prisma.user.update({
      where: { id: member.id },
      data: { familyId: family.id },
    });

    return this.prisma.family.findUnique({
      where: { id: family.id },
      select: FAMILY_SELECT,
    });
  }

  // ─── Xóa thành viên (chỉ owner, không tự xóa mình) ──────────────────────────

  async removeMember(ownerId: string, memberId: string) {
    const family = await this.findOwnedFamily(ownerId);

    if (memberId === ownerId) {
      throw new BadRequestException('Cannot remove yourself. Use "delete family" or "transfer ownership" instead.');
    }

    const member = await this.prisma.user.findUnique({ where: { id: memberId } });
    if (!member || member.familyId !== family.id) {
      throw new NotFoundException('This user is not a member of your family');
    }

    await this.prisma.user.update({
      where: { id: memberId },
      data: { familyId: null },
    });

    return this.prisma.family.findUnique({
      where: { id: family.id },
      select: FAMILY_SELECT,
    });
  }

  // ─── Rời nhóm (member tự rời, owner không được rời) ──────────────────────────

  async leave(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { familyId: true, ownedFamily: { select: { id: true } } },
    });

    if (!user?.familyId) {
      throw new BadRequestException('You are not a member of any family');
    }

    if (user.ownedFamily) {
      throw new BadRequestException(
        'Owner cannot leave. Transfer ownership or delete the family instead.',
      );
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { familyId: null },
    });

    return { message: 'You have left the family' };
  }

  // ─── Xóa nhóm gia đình (chỉ owner) ──────────────────────────────────────────

  async delete(userId: string) {
    const family = await this.findOwnedFamily(userId);

    // Xóa familyId của tất cả members trước
    await this.prisma.user.updateMany({
      where: { familyId: family.id },
      data: { familyId: null },
    });

    await this.prisma.family.delete({ where: { id: family.id } });

    return { message: 'Family deleted successfully' };
  }

  // ─── Helper ───────────────────────────────────────────────────────────────────

  private async findOwnedFamily(userId: string) {
    const family = await this.prisma.family.findUnique({
      where: { ownerId: userId },
    });

    if (!family) {
      throw new ForbiddenException('You do not own a family group');
    }

    return family;
  }
}
