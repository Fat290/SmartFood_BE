import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { StorageLocationDto } from './create-fridge-item.dto';

export enum ItemStatusDto {
  ACTIVE = 'ACTIVE',
  CONSUMED = 'CONSUMED',
  TRASHED = 'TRASHED',
}

export class UpdateFridgeItemDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  quantity?: number;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsOptional()
  @IsDateString()
  enteredAt?: string;

  @IsOptional()
  @IsEnum(StorageLocationDto)
  storageLocation?: StorageLocationDto;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsEnum(ItemStatusDto)
  status?: ItemStatusDto;
}
