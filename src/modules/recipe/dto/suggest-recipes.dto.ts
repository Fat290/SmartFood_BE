import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';

export class SuggestRecipesQueryDto {
  /** Scope nguồn nguyên liệu */
  @IsOptional()
  @IsIn(['PERSONAL', 'FAMILY', 'ALL'])
  scope?: 'PERSONAL' | 'FAMILY' | 'ALL';

  /** Force call Gemini (bỏ qua cache) */
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  refresh?: boolean;
}
