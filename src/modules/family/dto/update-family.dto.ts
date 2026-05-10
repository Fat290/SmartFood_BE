import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateFamilyDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;
}
