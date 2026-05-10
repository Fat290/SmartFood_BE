import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export enum StorageLocationDto {
  REFRIGERATOR = 'REFRIGERATOR',
  FREEZER = 'FREEZER',
  PANTRY = 'PANTRY',
  COUNTER = 'COUNTER',
}

export class CreateFridgeItemDto {
  @IsString()
  name!: string;

  @IsNumber()
  @Min(0)
  quantity!: number;

  @IsString()
  unit!: string;

  @IsDateString()
  expiresAt!: string;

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

  /** Nếu true: thêm vào tủ family (yêu cầu user đã vào family) */
  @IsOptional()
  saveToFamily?: boolean;
}
