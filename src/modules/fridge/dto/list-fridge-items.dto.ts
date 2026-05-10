import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { StorageLocationDto } from './create-fridge-item.dto';
import { ItemStatusDto } from './update-fridge-item.dto';

export enum FreshnessFilter {
  FRESH = 'FRESH',
  EXPIRING_SOON = 'EXPIRING_SOON',
  EXPIRED = 'EXPIRED',
}

export enum FridgeScope {
  /** Item cá nhân (familyId = null) */
  PERSONAL = 'PERSONAL',
  /** Item tủ chung family của user */
  FAMILY = 'FAMILY',
  /** Cả hai (default) */
  ALL = 'ALL',
}

export class ListFridgeItemsQueryDto {
  /** Lọc theo trạng thái thủ công (mặc định chỉ show ACTIVE) */
  @IsOptional()
  @IsEnum(ItemStatusDto)
  status?: ItemStatusDto;

  /** Lọc theo freshness (tính động từ expiresAt) */
  @IsOptional()
  @IsEnum(FreshnessFilter)
  freshness?: FreshnessFilter;

  @IsOptional()
  @IsEnum(StorageLocationDto)
  storageLocation?: StorageLocationDto;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  /** Tìm theo tên (case-insensitive, contains) */
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(FridgeScope)
  scope?: FridgeScope;

  /** Sort field */
  @IsOptional()
  @IsIn(['expiresAt', 'enteredAt', 'name', 'createdAt'])
  sortBy?: 'expiresAt' | 'enteredAt' | 'name' | 'createdAt';

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';

  @IsOptional()
  @Transform(({ value }) => parseInt(value as string, 10))
  page?: number;

  @IsOptional()
  @Transform(({ value }) => parseInt(value as string, 10))
  pageSize?: number;
}
